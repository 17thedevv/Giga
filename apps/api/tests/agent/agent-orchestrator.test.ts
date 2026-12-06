import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createTestDatabase, type TestDbInstance } from '../test-db-helper.js';
import { AgentRepository } from '../../src/modules/agent/repository.js';
import { createDefaultToolRegistry } from '../../src/modules/agent/tool-registry.js';
import { DeterministicFakeExecutionRuntime } from '../../src/modules/agent/execution-runtime.js';
import { DeterministicDecisionProvider } from '../../src/modules/agent/decision-provider.js';
import { AgentOrchestrator } from '../../src/modules/agent/orchestrator.js';
import type { AgentRun, AgentMode } from '../../src/modules/agent/types.js';

describe('GigaAgent Durable Orchestrator & Deterministic Fake Runtime', () => {
  let db: TestDbInstance;
  let owner: string;
  let other: string;
  let workspaceId: string;
  let repository: AgentRepository;

  before(async () => {
    db = await createTestDatabase();
  });

  after(async () => {
    await db.cleanup();
    await db.pool.end();
  });

  beforeEach(async () => {
    await db.cleanup();
    owner = randomUUID();
    other = randomUUID();
    for (const id of [owner, other]) {
      await db.pool.query(
        "INSERT INTO users (id, email, display_name, password_hash) VALUES ($1, $2, 'User', 'unused')",
        [id, `${id}@example.com`]
      );
    }
    repository = new AgentRepository(db.pool);
    const ws = await repository.createWorkspace(owner, 'Test Workspace');
    workspaceId = ws.id;
  });

  async function enqueue(mode: AgentMode = 'execute', task = 'Build React app'): Promise<AgentRun> {
    const key = randomUUID();
    const result = await repository.enqueueRun(
      owner,
      { workspaceId, task, mode, runtime: 'cloud', modelId: 'giga-agent-default' },
      key,
      'f'.repeat(64)
    );
    return result.run;
  }

  it('executes queued -> running -> completed with one-step success and verified check', async () => {
    const run = await enqueue('execute', 'Run tests and finish');
    assert.equal(run.status, 'queued');

    const runtime = new DeterministicFakeExecutionRuntime();
    const decisionProvider = new DeterministicDecisionProvider({ scenario: 'one-step-success' });
    const registry = createDefaultToolRegistry();
    const orchestrator = new AgentOrchestrator(repository, registry, decisionProvider, runtime);

    const outcome = await orchestrator.executeRun(owner, run.id);
    assert.equal(outcome.status, 'completed');
    if (outcome.status === 'completed') {
      assert.equal(outcome.run.status, 'completed');
      assert.ok(outcome.run.finishedAt);
      assert.equal(outcome.run.result?.summary, 'Task completed: tests verified successfully');
      assert.equal(outcome.run.result?.verifiedChecks.length, 1);
      assert.equal(outcome.run.result?.verifiedChecks[0]!.name, 'run_tests');
      assert.equal(outcome.run.result?.verifiedChecks[0]!.outcome, 'passed');
    }

    // Verify persisted steps
    const steps = await repository.listSteps(owner, run.id);
    assert.equal(steps.length, 1);
    assert.equal(steps[0]!.stepNumber, 1);
    assert.equal(steps[0]!.toolName, 'run_tests');
    assert.equal(steps[0]!.status, 'completed');

    // Verify persisted events sequence
    const { items: events } = await repository.events(owner, run.id, 0);
    assert.deepEqual(
      events.map((e) => e.type),
      ['run.status', 'run.status', 'tool.started', 'tool.completed', 'run.completed']
    );
    assert.equal(events[0]!.sequence, 1);
    assert.equal(events[1]!.sequence, 2);
    assert.equal(events[4]!.sequence, 5);
  });

  it('completes multi-step execution: plan.updated -> write_file -> run_build -> run_tests -> completed', async () => {
    const run = await enqueue('execute', 'Create React task manager');

    const runtime = new DeterministicFakeExecutionRuntime();
    const decisionProvider = new DeterministicDecisionProvider({ scenario: 'multi-step-success' });
    const registry = createDefaultToolRegistry();
    const orchestrator = new AgentOrchestrator(repository, registry, decisionProvider, runtime);

    const outcome = await orchestrator.executeRun(owner, run.id);
    assert.equal(outcome.status, 'completed');

    // Verify in-memory runtime file was written
    const fileContent = runtime.getFile(`fake-session-${run.id}`, 'src/App.tsx');
    assert.equal(fileContent, 'export const App = () => <div>Task Manager</div>;');

    const savedFiles = await repository.listWorkspaceFiles(owner, workspaceId, {});
    assert.equal(savedFiles.revision, 2);
    assert.deepEqual(savedFiles.items.map((file) => file.path), ['src/App.tsx']);
    const savedFile = await repository.getWorkspaceFileContent(owner, workspaceId, {
      path: ['src/App.tsx'], revision: [String(savedFiles.revision)],
    });
    assert.equal(savedFile.content, fileContent);
    const history = await repository.listPublicSteps(owner, run.id, {});
    assert.equal(history.snapshotRevision, savedFiles.revision);
    assert.equal(history.verification.state, 'current');

    // Verify steps
    const steps = await repository.listSteps(owner, run.id);
    assert.equal(steps.length, 3);
    assert.equal(steps[0]!.toolName, 'write_file');
    assert.equal(steps[0]!.status, 'completed');
    assert.equal(steps[1]!.toolName, 'run_build');
    assert.equal(steps[1]!.status, 'completed');
    assert.equal(steps[2]!.toolName, 'run_tests');
    assert.equal(steps[2]!.status, 'completed');

    // Verify event ordering
    const { items: events } = await repository.events(owner, run.id, 0);
    const types = events.map((e) => e.type);
    assert.deepEqual(types, [
      'run.status', // queued
      'run.status', // running
      'plan.updated',
      'tool.started', // write_file
      'tool.completed',
      'tool.started', // run_build
      'tool.completed',
      'tool.started', // run_tests
      'tool.completed',
      'run.completed',
    ]);
  });

  it('Ask mode denies write and execution tools before runtime dispatch', async () => {
    const run = await enqueue('ask', 'Attempt to write files in ask mode');
    const runtime = new DeterministicFakeExecutionRuntime();
    const decisionProvider = new DeterministicDecisionProvider({
      decisions: [
        {
          kind: 'tool_call',
          toolCall: {
            toolCallId: 'call-ask-write',
            toolName: 'write_file',
            arguments: { path: 'test.txt', content: 'forbidden' },
          },
        },
      ],
    });
    const registry = createDefaultToolRegistry();
    const orchestrator = new AgentOrchestrator(repository, registry, decisionProvider, runtime, { maxRepairs: 0 });

    const outcome = await orchestrator.executeRun(owner, run.id);
    assert.equal(outcome.status, 'failed');
    if (outcome.status === 'failed') {
      assert.equal(outcome.run.status, 'failed');
      assert.equal(outcome.run.error?.code, 'POLICY_VIOLATION');
    }

    // Verify runtime received no files
    assert.equal(runtime.getFile(`fake-session-${run.id}`, 'test.txt'), undefined);

    // Verify failed step was persisted with safe error
    const steps = await repository.listSteps(owner, run.id);
    assert.equal(steps.length, 1);
    assert.equal(steps[0]!.status, 'failed');
    assert.equal(steps[0]!.errorCode, 'POLICY_VIOLATION');
  });

  it('Plan mode allows read tools but denies write and execution tools', async () => {
    const run = await enqueue('plan', 'Inspect workspace without modifying');
    const runtime = new DeterministicFakeExecutionRuntime({
      initialFiles: { 'README.md': '# Project' },
    });
    const decisionProvider = new DeterministicDecisionProvider({
      decisions: [
        {
          kind: 'tool_call',
          toolCall: {
            toolCallId: 'call-plan-read',
            toolName: 'read_file',
            arguments: { path: 'README.md' },
          },
        },
        {
          kind: 'tool_call',
          toolCall: {
            toolCallId: 'call-plan-build',
            toolName: 'run_build',
            arguments: {},
          },
        },
      ],
    });
    const registry = createDefaultToolRegistry();
    const orchestrator = new AgentOrchestrator(repository, registry, decisionProvider, runtime, { maxRepairs: 0 });

    const outcome = await orchestrator.executeRun(owner, run.id);
    assert.equal(outcome.status, 'failed');
    if (outcome.status === 'failed') {
      assert.equal(outcome.run.status, 'failed');
      assert.equal(outcome.run.error?.code, 'POLICY_VIOLATION');
    }

    const steps = await repository.listSteps(owner, run.id);
    assert.equal(steps.length, 2);
    assert.equal(steps[0]!.toolName, 'read_file');
    assert.equal(steps[0]!.status, 'completed');
    assert.equal(steps[1]!.toolName, 'run_build');
    assert.equal(steps[1]!.status, 'failed');
    assert.equal(steps[1]!.errorCode, 'POLICY_VIOLATION');
  });

  it('rejects unknown tool name before execution runtime dispatch', async () => {
    const run = await enqueue('execute');
    const runtime = new DeterministicFakeExecutionRuntime();
    const decisionProvider = new DeterministicDecisionProvider({ scenario: 'unknown-tool' });
    const registry = createDefaultToolRegistry();
    const orchestrator = new AgentOrchestrator(repository, registry, decisionProvider, runtime, { maxRepairs: 0 });

    const outcome = await orchestrator.executeRun(owner, run.id);
    assert.equal(outcome.status, 'failed');
    if (outcome.status === 'failed') {
      assert.equal(outcome.run.error?.code, 'UNKNOWN_TOOL');
    }

    const steps = await repository.listSteps(owner, run.id);
    assert.equal(steps.length, 1);
    assert.equal(steps[0]!.status, 'failed');
    assert.equal(steps[0]!.errorCode, 'UNKNOWN_TOOL');
  });

  it('rejects malformed arguments before runtime dispatch', async () => {
    const run = await enqueue('execute');
    const runtime = new DeterministicFakeExecutionRuntime();
    const decisionProvider = new DeterministicDecisionProvider({ scenario: 'malformed-args' });
    const registry = createDefaultToolRegistry();
    const orchestrator = new AgentOrchestrator(repository, registry, decisionProvider, runtime, { maxRepairs: 0 });

    const outcome = await orchestrator.executeRun(owner, run.id);
    assert.equal(outcome.status, 'failed');
    if (outcome.status === 'failed') {
      assert.equal(outcome.run.error?.code, 'INVALID_ARGUMENTS');
    }

    const steps = await repository.listSteps(owner, run.id);
    assert.equal(steps.length, 1);
    assert.equal(steps[0]!.status, 'failed');
    assert.equal(steps[0]!.errorCode, 'INVALID_ARGUMENTS');
  });

  it('handles tool failure then repair then verified success', async () => {
    const run = await enqueue('execute', 'Write code and repair build error');
    const runtime = new DeterministicFakeExecutionRuntime();
    const decisionProvider = new DeterministicDecisionProvider({ scenario: 'tool-failure-repair' });
    const registry = createDefaultToolRegistry();
    const orchestrator = new AgentOrchestrator(repository, registry, decisionProvider, runtime);

    const outcome = await orchestrator.executeRun(owner, run.id);
    assert.equal(outcome.status, 'completed');

    const steps = await repository.listSteps(owner, run.id);
    assert.equal(steps.length, 4);
    assert.equal(steps[0]!.toolName, 'write_file');
    assert.equal(steps[0]!.status, 'completed');
    // First build failed!
    assert.equal(steps[1]!.toolName, 'run_build');
    assert.equal(steps[1]!.status, 'failed');
    assert.equal(steps[1]!.errorCode, 'BUILD_FAILED');
    // Repair write
    assert.equal(steps[2]!.toolName, 'write_file');
    assert.equal(steps[2]!.status, 'completed');
    // Second build passed!
    assert.equal(steps[3]!.toolName, 'run_build');
    assert.equal(steps[3]!.status, 'completed');
  });

  it('stops truthfully with permanent failure', async () => {
    const run = await enqueue('execute');
    const runtime = new DeterministicFakeExecutionRuntime();
    const decisionProvider = new DeterministicDecisionProvider({ scenario: 'permanent-failure' });
    const registry = createDefaultToolRegistry();
    const orchestrator = new AgentOrchestrator(repository, registry, decisionProvider, runtime);

    const outcome = await orchestrator.executeRun(owner, run.id);
    assert.equal(outcome.status, 'failed');
    if (outcome.status === 'failed') {
      assert.equal(outcome.run.status, 'failed');
      assert.equal(outcome.run.error?.code, 'PERMANENT_ERROR');
    }
  });

  it('enforces step/budget limit truthfully with STEP_LIMIT_EXCEEDED', async () => {
    const run = await enqueue('execute');
    const runtime = new DeterministicFakeExecutionRuntime();
    const decisionProvider = new DeterministicDecisionProvider({ scenario: 'step-limit' });
    const registry = createDefaultToolRegistry();
    const orchestrator = new AgentOrchestrator(repository, registry, decisionProvider, runtime, { maxSteps: 3 });

    const outcome = await orchestrator.executeRun(owner, run.id);
    assert.equal(outcome.status, 'failed');
    if (outcome.status === 'failed') {
      assert.equal(outcome.run.status, 'failed');
      assert.equal(outcome.run.error?.code, 'STEP_LIMIT_EXCEEDED');
    }

    const steps = await repository.listSteps(owner, run.id);
    assert.equal(steps.length, 3);
  });

  it('denies completion when fake runtime provides no passed verification evidence', async () => {
    const run = await enqueue('execute');
    const runtime = new DeterministicFakeExecutionRuntime();
    const decisionProvider = new DeterministicDecisionProvider({ scenario: 'unverified-completion' });
    const registry = createDefaultToolRegistry();
    const orchestrator = new AgentOrchestrator(repository, registry, decisionProvider, runtime);

    const outcome = await orchestrator.executeRun(owner, run.id);
    assert.equal(outcome.status, 'failed');
    if (outcome.status === 'failed') {
      assert.equal(outcome.run.status, 'failed');
      assert.equal(outcome.run.error?.code, 'VERIFICATION_FAILED');
    }
  });

  it('fails Execute completion closed when snapshot capture is unavailable', async () => {
    const run = await enqueue('execute', 'Run tests and save files');
    class SnapshotUnavailableRuntime extends DeterministicFakeExecutionRuntime {
      override async captureSnapshotFiles(): Promise<never> {
        throw new Error('snapshot provider unavailable');
      }
    }
    const orchestrator = new AgentOrchestrator(
      repository, createDefaultToolRegistry(),
      new DeterministicDecisionProvider({ scenario: 'one-step-success' }),
      new SnapshotUnavailableRuntime()
    );
    const outcome = await orchestrator.executeRun(owner, run.id);
    assert.equal(outcome.status, 'failed');
    const failedRun = await db.pool.query<{ status: string; error_code: string }>(
      'SELECT status,error_code FROM agent_runs WHERE owner_id=$1 AND id=$2', [owner, run.id]);
    assert.equal(failedRun.rows[0]?.status, 'failed');
    assert.equal(failedRun.rows[0]?.error_code, 'EXECUTION_FAILED');
    assert.equal((await repository.getWorkspace(owner, workspaceId)).revision, 1);
    const snapshots = await db.pool.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM agent_workspace_snapshots WHERE workspace_id=$1', [workspaceId]);
    assert.equal(snapshots.rows[0]?.count, 0);
  });

  it('aborts execution runtime and marks run cancelled upon AbortSignal', async () => {
    const run = await enqueue('execute');
    const runtime = new DeterministicFakeExecutionRuntime();
    const controller = new AbortController();
    const decisionProvider = new DeterministicDecisionProvider({
      custom: () => {
        controller.abort();
        return {
          kind: 'tool_call',
          toolCall: {
            toolCallId: 'call-during-abort',
            toolName: 'list_files',
            arguments: {},
          },
        };
      },
    });
    const registry = createDefaultToolRegistry();
    const orchestrator = new AgentOrchestrator(repository, registry, decisionProvider, runtime);

    const outcome = await orchestrator.executeRun(owner, run.id, controller.signal);
    assert.equal(outcome.status, 'cancelled');
    assert.equal((await repository.listSteps(owner, run.id)).length, 0, 'cancellation before dispatch must not persist a tool step');
    if (outcome.status === 'cancelled') {
      assert.equal(outcome.run.status, 'cancelled');
      assert.ok(outcome.run.finishedAt);
    }
  });

  it('fails repeated equivalent tool calls before dispatching beyond the server repeat budget', async () => {
    const run = await enqueue('execute', 'Do not repeat the same inspection indefinitely');
    const runtime = new DeterministicFakeExecutionRuntime();
    const originalInvoke = runtime.invoke.bind(runtime);
    let invokeCount = 0;
    runtime.invoke = async (...args) => {
      invokeCount++;
      return originalInvoke(...args);
    };
    let decisionCount = 0;
    const decisionProvider = new DeterministicDecisionProvider({
      custom: () => ({
        kind: 'tool_call',
        toolCall: { toolCallId: `repeat-${++decisionCount}`, toolName: 'list_files', arguments: {} },
      }),
    });
    const orchestrator = new AgentOrchestrator(repository, createDefaultToolRegistry(), decisionProvider, runtime, {
      maxIdenticalToolCalls: 2,
    });

    const outcome = await orchestrator.executeRun(owner, run.id);
    assert.equal(outcome.status, 'failed');
    assert.equal(invokeCount, 2);
    assert.equal(decisionCount, 3);
    if (outcome.status === 'failed') {
      assert.equal(outcome.run.error?.code, 'POLICY_VIOLATION');
      assert.match(outcome.run.error?.message ?? '', /Repeated equivalent/);
    }
  });

  it('bounds plan-only decision loops even when no tool steps are produced', async () => {
    const run = await enqueue('plan', 'Return a plan and stop');
    const runtime = new DeterministicFakeExecutionRuntime();
    let decisionCount = 0;
    const decisionProvider = new DeterministicDecisionProvider({
      custom: () => ({
        kind: 'plan',
        plan: { version: ++decisionCount, steps: ['Inspect the authorized context'] },
      }),
    });
    const orchestrator = new AgentOrchestrator(repository, createDefaultToolRegistry(), decisionProvider, runtime, {
      maxDecisions: 2,
    });

    const outcome = await orchestrator.executeRun(owner, run.id);
    assert.equal(outcome.status, 'failed');
    assert.equal(decisionCount, 2);
    if (outcome.status === 'failed') {
      assert.equal(outcome.run.error?.code, 'STEP_LIMIT_EXCEEDED');
      assert.match(outcome.run.error?.message ?? '', /decision limit/i);
    }
  });

  it('isolates steps and events between owners: User B cannot access User A steps', async () => {
    const run = await enqueue('execute');
    const runtime = new DeterministicFakeExecutionRuntime();
    const decisionProvider = new DeterministicDecisionProvider({ scenario: 'one-step-success' });
    const registry = createDefaultToolRegistry();
    const orchestrator = new AgentOrchestrator(repository, registry, decisionProvider, runtime);

    await orchestrator.executeRun(owner, run.id);

    // Owner can access steps
    const ownerSteps = await repository.listSteps(owner, run.id);
    assert.equal(ownerSteps.length, 1);

    // Other user cannot access steps (throws NotFoundError)
    await assert.rejects(repository.listSteps(other, run.id), { code: 'NOT_FOUND' });

    // Other user cannot read events
    await assert.rejects(repository.events(other, run.id, 0), { code: 'NOT_FOUND' });
  });

  it('durable SSE replay through plan, tool and completion', async () => {
    const run = await enqueue('execute');
    const runtime = new DeterministicFakeExecutionRuntime();
    const decisionProvider = new DeterministicDecisionProvider({ scenario: 'one-step-success' });
    const registry = createDefaultToolRegistry();
    const orchestrator = new AgentOrchestrator(repository, registry, decisionProvider, runtime);

    await orchestrator.executeRun(owner, run.id);

    // Replay from start (after = 0)
    const page0 = await repository.events(owner, run.id, 0);
    assert.equal(page0.items.length, 5);
    assert.deepEqual(
      page0.items.map((e) => e.type),
      ['run.status', 'run.status', 'tool.started', 'tool.completed', 'run.completed']
    );

    // Replay after sequence 3
    const page3 = await repository.events(owner, run.id, 3);
    assert.equal(page3.items.length, 2);
    assert.equal(page3.items[0]!.sequence, 4);
    assert.equal(page3.items[0]!.type, 'tool.completed');
    assert.equal(page3.items[1]!.sequence, 5);
    assert.equal(page3.items[1]!.type, 'run.completed');
  });

  it('completes Ask and Plan modes cleanly without sandbox build/test verification', async () => {
    // 1. Ask mode
    const askRun = await enqueue('ask', 'How do I configure Vite?');
    const runtime = new DeterministicFakeExecutionRuntime();
    const askDecisionProvider = new DeterministicDecisionProvider({
      custom: () => ({
        kind: 'complete',
        summary: 'To configure Vite, add vite.config.ts with plugins.',
      }),
    });
    const registry = createDefaultToolRegistry();
    const askOrchestrator = new AgentOrchestrator(repository, registry, askDecisionProvider, runtime);

    const askOutcome = await askOrchestrator.executeRun(owner, askRun.id);
    assert.equal(askOutcome.status, 'completed');
    if (askOutcome.status === 'completed') {
      assert.equal(askOutcome.run.status, 'completed');
      assert.equal(askOutcome.run.result?.summary, 'To configure Vite, add vite.config.ts with plugins.');
      assert.deepEqual(askOutcome.run.result?.verifiedChecks, []);
    }

    // 2. Plan mode
    const planRun = await enqueue('plan', 'Design auth architecture');
    const planDecisionProvider = new DeterministicDecisionProvider({
      custom: (input) => {
        if (!input.currentPlan) {
          return {
            kind: 'plan',
            plan: { version: 1, steps: ['Step 1: Evaluate JWT', 'Step 2: Define sessions'] },
          };
        }
        return {
          kind: 'complete',
          summary: 'Auth architecture plan designed successfully.',
        };
      },
    });
    const planOrchestrator = new AgentOrchestrator(repository, registry, planDecisionProvider, runtime);

    const planOutcome = await planOrchestrator.executeRun(owner, planRun.id);
    assert.equal(planOutcome.status, 'completed');
    if (planOutcome.status === 'completed') {
      assert.equal(planOutcome.run.status, 'completed');
      assert.equal(planOutcome.run.result?.summary, 'Auth architecture plan designed successfully.');
      assert.deepEqual(planOutcome.run.result?.verifiedChecks, []);
    }
  });

  it('rejects malformed decision provider outputs before persistence and fails truthfully', async () => {
    const registry = createDefaultToolRegistry();
    const runtime = new DeterministicFakeExecutionRuntime();

    // 1. Malformed toolCallId (contains spaces / special characters)
    const run1 = await enqueue('execute', 'Invalid toolCallId task');
    const invalidIdProvider = new DeterministicDecisionProvider({
      custom: () => ({
        kind: 'tool_call',
        toolCall: {
          toolCallId: 'invalid call id with spaces!',
          toolName: 'list_files',
          arguments: {},
        },
      }),
    });
    const orchestrator1 = new AgentOrchestrator(repository, registry, invalidIdProvider, runtime);
    const outcome1 = await orchestrator1.executeRun(owner, run1.id);
    assert.equal(outcome1.status, 'failed');
    if (outcome1.status === 'failed') {
      assert.equal(outcome1.run.error?.code, 'INVALID_ARGUMENTS');
      assert.match(outcome1.run.error?.message ?? '', /toolCallId/i);
    }

    // 2. Oversized plan step (> 256 characters)
    const run2 = await enqueue('plan', 'Oversized plan step task');
    const invalidPlanProvider = new DeterministicDecisionProvider({
      custom: () => ({
        kind: 'plan',
        plan: {
          version: 1,
          steps: ['x'.repeat(300)],
        },
      }),
    });
    const orchestrator2 = new AgentOrchestrator(repository, registry, invalidPlanProvider, runtime);
    const outcome2 = await orchestrator2.executeRun(owner, run2.id);
    assert.equal(outcome2.status, 'failed');
    if (outcome2.status === 'failed') {
      assert.equal(outcome2.run.error?.code, 'INVALID_ARGUMENTS');
      assert.match(outcome2.run.error?.message ?? '', /plan step/i);
    }

    // 3. Oversized plan steps count (> 20 steps)
    const run3 = await enqueue('plan', 'Too many plan steps task');
    const tooManyStepsProvider = new DeterministicDecisionProvider({
      custom: () => ({
        kind: 'plan',
        plan: {
          version: 1,
          steps: Array.from({ length: 25 }, (_, i) => `Step ${i + 1}`),
        },
      }),
    });
    const orchestrator3 = new AgentOrchestrator(repository, registry, tooManyStepsProvider, runtime);
    const outcome3 = await orchestrator3.executeRun(owner, run3.id);
    assert.equal(outcome3.status, 'failed');
    if (outcome3.status === 'failed') {
      assert.equal(outcome3.run.error?.code, 'INVALID_ARGUMENTS');
      assert.match(outcome3.run.error?.message ?? '', /1\.\.20/i);
    }
  });

  it('guarantees public AgentRun DTO does not leak leaseToken, workerId, or internal fencing credentials', async () => {
    const run = await enqueue('execute', 'Privacy DTO test');
    const runtime = new DeterministicFakeExecutionRuntime();
    const decisionProvider = new DeterministicDecisionProvider({ scenario: 'one-step-success' });
    const registry = createDefaultToolRegistry();
    const orchestrator = new AgentOrchestrator(repository, registry, decisionProvider, runtime);

    const outcome = await orchestrator.executeRun(owner, run.id);
    assert.equal(outcome.status, 'completed');

    // Check outcome.run
    const runFromOutcome = outcome.run as unknown as Record<string, unknown>;
    assert.equal(runFromOutcome.leaseToken, undefined);
    assert.equal(runFromOutcome.workerId, undefined);
    assert.equal(runFromOutcome.leaseExpiresAt, undefined);
    assert.equal(runFromOutcome.attemptCount, undefined);

    // Check getRun
    const fetchedRun = (await repository.getRun(owner, run.id)) as unknown as Record<string, unknown>;
    assert.equal(fetchedRun.leaseToken, undefined);
    assert.equal(fetchedRun.workerId, undefined);
    assert.equal(fetchedRun.leaseExpiresAt, undefined);
    assert.equal(fetchedRun.attemptCount, undefined);
  });
});
