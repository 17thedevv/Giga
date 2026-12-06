// Dependency-free public response schemas. Keep declarations and fixtures in this directory.
export const AGENT_CAPABILITY_NAMES = Object.freeze([
  'workspaceManagement', 'runAdmission', 'runHistory', 'runExecution',
  'ask', 'plan', 'execute', 'durableMessages', 'followUp', 'eventReplay',
  'cancellation', 'sandboxFiles', 'artifacts', 'artifactDownload', 'externalApproval', 'cloudRuntime',
]);
const reasons = ['runtime_unavailable', 'not_implemented', 'unknown'];
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const record = (value) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('Invalid Agent response object');
  return value;
};
const string = (value) => {
  if (typeof value !== 'string') throw new TypeError('Invalid Agent response string');
  return value;
};
const oneOf = (value, values) => {
  if (!values.includes(value)) throw new TypeError('Invalid Agent response enum');
  return value;
};
const positiveInteger = (value) => {
  if (!Number.isSafeInteger(value) || value < 1) throw new TypeError('Invalid Agent response integer');
  return value;
};
const uuid = (value) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(string(value))) {
    throw new TypeError('Invalid Agent response ID');
  }
  return value;
};
const timestamp = (value) => {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(string(value)) ||
      !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) {
    throw new TypeError('Invalid Agent response timestamp');
  }
  return value;
};
const array = (value, parse) => {
  if (!Array.isArray(value)) throw new TypeError('Invalid Agent response array');
  return value.map(parse);
};
const check = (value) => {
  const v = record(value);
  return { name: string(v.name), outcome: oneOf(v.outcome, ['passed', 'failed', 'not_run']),
    ...(v.summary === undefined ? {} : { summary: string(v.summary) }) };
};
const nonNegativeInteger = (value) => {
  if (!Number.isSafeInteger(value) || value < 0 || value > 2147483647) throw new TypeError('Invalid Agent counter');
  return value;
};
export const agentStepHistorySchema = Object.freeze({ parse(value) {
  const v = record(value), evidence = record(v.verification);
  const state = oneOf(evidence.state, ['current', 'missing', 'stale', 'not_run']);
  const checks = array(evidence.checks, check);
  if (checks.length > 32 || (state !== 'current' && checks.length)) throw new TypeError('Invalid verification evidence');
  if (v.snapshotRevision !== null) throw new TypeError('Unsupported snapshot provenance');
  const throughStep = nonNegativeInteger(v.throughStep);
  const attempt = nonNegativeInteger(v.attempt), workspaceRevision = positiveInteger(v.workspaceRevision);
  let previous = 0;
  const items = array(v.items, value => {
    const s = record(value), stepNumber = positiveInteger(s.stepNumber);
    if (stepNumber <= previous || stepNumber > throughStep) throw new TypeError('Invalid step ordering');
    previous = stepNumber;
    if ((s.attempt === null) !== (s.workspaceRevision === null)) throw new TypeError('Incomplete step provenance');
    const stepAttempt = s.attempt === null ? null : positiveInteger(s.attempt);
    const revision = s.workspaceRevision === null ? null : positiveInteger(s.workspaceRevision);
    if (stepAttempt > attempt || revision > workspaceRevision || string(s.toolName).length > 64 || string(s.summary).length > 256) {
      throw new TypeError('Invalid step metadata');
    }
    return { stepNumber, toolName: s.toolName,
      status: oneOf(s.status, ['running', 'completed', 'failed', 'timed_out', 'interrupted']),
      durationMs: s.durationMs === null ? null : nonNegativeInteger(s.durationMs), summary: s.summary,
      errorCode: s.errorCode === null ? null : string(s.errorCode), attempt: stepAttempt, workspaceRevision: revision,
      createdAt: timestamp(s.createdAt), completedAt: s.completedAt === null ? null : timestamp(s.completedAt) };
  });
  if (items.length > 100 || (v.nextCursor !== null && !/^[A-Za-z0-9_-]{1,1024}$/.test(string(v.nextCursor)))) {
    throw new TypeError('Invalid step page');
  }
  return { runId: uuid(v.runId), workspaceId: uuid(v.workspaceId), attempt, workspaceRevision,
    snapshotRevision: null, throughStep, verification: { state, checks }, items, nextCursor: v.nextCursor };
} });
export const agentWorkspaceSchema = Object.freeze({ parse(value) {
  const v = record(value);
  return { id: uuid(v.id), name: string(v.name), sourceKind: oneOf(v.sourceKind, ['blank']),
    revision: positiveInteger(v.revision), createdAt: timestamp(v.createdAt), updatedAt: timestamp(v.updatedAt) };
} });
export const agentRunSchema = Object.freeze({ parse(value) {
  const v = record(value);
  const result = { id: uuid(v.id), workspaceId: uuid(v.workspaceId), task: string(v.task),
    mode: oneOf(v.mode, ['ask', 'plan', 'execute']), runtime: oneOf(v.runtime, ['cloud']), modelId: string(v.modelId),
    status: oneOf(v.status, ['queued', 'running', 'awaiting_approval', 'applying', 'completed', 'failed', 'cancelled']),
    createdAt: timestamp(v.createdAt), updatedAt: timestamp(v.updatedAt) };
  if (v.phase !== undefined) result.phase = oneOf(v.phase, ['waiting_runtime', 'planning', 'executing', 'observing', 'verifying']);
  if (v.finishedAt !== undefined) result.finishedAt = timestamp(v.finishedAt);
  if (v.error !== undefined) {
    const error = record(v.error);
    result.error = { code: string(error.code), message: string(error.message) };
  }
  if (v.result !== undefined) {
    const output = record(v.result);
    result.result = { summary: string(output.summary), artifactIds: array(output.artifactIds, uuid),
      verifiedChecks: array(output.verifiedChecks, check) };
  }
  return result;
} });
export const agentMessageSchema = Object.freeze({ parse(value) {
  const v = record(value);
  return { id: uuid(v.id), workspaceId: uuid(v.workspaceId), runId: uuid(v.runId), sequence: positiveInteger(v.sequence),
    role: oneOf(v.role, ['user', 'assistant', 'tool_summary']), content: string(v.content), createdAt: timestamp(v.createdAt) };
} });
export const agentApprovalMetadataSchema = Object.freeze({ parse(value) {
  const v = record(value);
  const effectType = oneOf(v.effectType, ['publish.preview']);
  const targetRef = string(v.targetRef);
  const p = record(v.parameters);
  const branch = string(p.branch);
  const visibility = oneOf(p.visibility, ['private']);
  const scope = array(v.authorizationScope, string);
  if (!/^repository:[A-Za-z0-9][A-Za-z0-9-]{0,62}\/[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(targetRef) ||
      !/^[A-Za-z0-9][A-Za-z0-9_/-]{0,95}$/.test(branch) || branch.endsWith('/') || branch.includes('//') ||
      Object.keys(p).length !== 2 || scope.length !== 1 || scope[0] !== 'repository:write:preview') {
    throw new TypeError('Invalid approval metadata');
  }
  return { effectType, targetRef, parameters: { branch, visibility }, authorizationScope: ['repository:write:preview'] };
} });
export const agentApprovalSchema = Object.freeze({ parse(value) {
  const v = record(value);
  const effectHash = string(v.effectHash);
  if (!/^[a-f0-9]{64}$/.test(effectHash)) throw new TypeError('Invalid approval effect hash');
  const approval = {
    id: uuid(v.id), runId: uuid(v.runId), ...agentApprovalMetadataSchema.parse(v),
    effectHash, policyRevision: string(v.policyRevision),
    status: oneOf(v.status, ['pending', 'approved', 'rejected', 'revoked', 'expired']),
    expiresAt: timestamp(v.expiresAt), createdAt: timestamp(v.createdAt),
  };
  if (!/^[a-z][a-z0-9-]{0,63}$/.test(approval.policyRevision)) throw new TypeError('Invalid approval metadata');
  if (v.decidedAt !== undefined) approval.decidedAt = timestamp(v.decidedAt);
  return approval;
} });

function capability(value) {
  const v = record(value);
  if (own(v, 'available') && v.available === true && v.reason === undefined) return { available: true };
  if (own(v, 'available') && v.available === false && own(v, 'reason') && reasons.includes(v.reason)) {
    return { available: false, reason: v.reason };
  }
  throw new TypeError('Invalid Agent capability metadata');
}

// Availability describes usable features, not interface existence. Do not let inconsistent
// metadata enable execution or dependents without their runtime/read prerequisites.
function dependencies(capabilities) {
  const unknown = () => ({ available: false, reason: 'unknown' });
  const require = (name, prerequisites) => {
    if (capabilities[name].available && prerequisites.some((key) => !capabilities[key].available)) {
      capabilities[name] = unknown();
    }
  };
  require('runExecution', ['cloudRuntime', 'runAdmission']);
  for (const name of ['ask', 'plan', 'execute']) require(name, ['runExecution']);
  require('followUp', ['runExecution', 'durableMessages']);
  require('artifactDownload', ['artifacts']);
  return capabilities;
}

export const agentCapabilitiesSchema = Object.freeze({ parse(value) {
  const v = record(value);
  if (v.schemaVersion !== 1) throw new TypeError('Unsupported Agent capability schema');
  const metadata = record(v.capabilities);
  const capabilities = Object.fromEntries(AGENT_CAPABILITY_NAMES.map((name) => {
    if (!own(metadata, name)) throw new TypeError('Missing Agent capability metadata');
    return [name, capability(metadata[name])];
  }));
  const normalized = dependencies(structuredClone(capabilities));
  if (JSON.stringify(normalized) !== JSON.stringify(capabilities)) throw new TypeError('Inconsistent Agent capabilities');
  return { schemaVersion: 1, capabilities };
} });

export function readAgentCapabilities(value) {
  let metadata = {};
  try {
    const v = record(value);
    if (v.schemaVersion === 1) metadata = record(v.capabilities);
  } catch { /* Unknown envelopes fail closed. */ }
  const capabilities = Object.fromEntries(AGENT_CAPABILITY_NAMES.map((name) => {
    try {
      if (!own(metadata, name)) throw new TypeError();
      return [name, capability(metadata[name])];
    } catch { return [name, { available: false, reason: 'unknown' }]; }
  }));
  return { schemaVersion: 1, capabilities: dependencies(capabilities) };
}

export function isAgentCapabilityAvailable(value, name) {
  return AGENT_CAPABILITY_NAMES.includes(name) && readAgentCapabilities(value).capabilities[name].available;
}
