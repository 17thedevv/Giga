import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from '../src/app/App.js';
import type { Message } from '../src/lib/api/types.js';

const conversation = {
  id: '10000000-0000-4000-8000-000000000001',
  title: 'First conversation',
  createdAt: '2026-12-07T00:00:00.000Z',
  updatedAt: '2026-12-07T00:00:00.000Z',
};
const userMessageId = '20000000-0000-4000-8000-000000000001';
const generationId = '30000000-0000-4000-8000-000000000001';
const prompt = 'Send my first message';
const answer = 'First response continues across the route change and completes.';
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), {
  status, headers: { 'content-type': 'application/json' },
});

/** HTTP/SSE fixtures only: production App, Auth, Router, client and Chat stay real. */
function freshAccountHttp() {
  let created = false;
  let resolveCreation!: (response: Response) => void;
  const creation = new Promise<Response>(resolve => { resolveCreation = resolve; });
  const history: Message[] = [];
  let streamSignal: AbortSignal | undefined;
  let controller: ReadableStreamDefaultController<Uint8Array> | undefined;
  let streamClosed = false;
  const requests: { path: string; method: string; body?: string; credentials?: RequestCredentials }[] = [];
  const encoder = new TextEncoder();
  const emit = (event: string, data: Record<string, unknown>) => {
    if (streamClosed) return;
    controller!.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
  };
  const fetchFixture = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const path = new URL(String(input), 'http://giga.test').pathname;
    const method = init?.method ?? 'GET';
    requests.push({ path, method, body: init?.body as string | undefined, credentials: init?.credentials });
    if (path === '/api/v1/auth/me') return json({ user: {
      id: 'fresh-user', displayName: 'Fresh Account', email: 'fresh@example.invalid',
    } });
    if (path === '/api/v1/models') return json({ models: [{
      id: 'giga-chat-default', capabilities: ['text', 'streaming'],
      reasoning: { supported: false, efforts: [] },
    }] });
    if (path === '/api/v1/skills') return json({ items: [], nextCursor: null });
    if (path === '/api/v1/conversations') {
      if (method === 'POST') return creation;
      return json({ items: created ? [conversation] : [], nextCursor: null });
    }
    if (path === `/api/v1/conversations/${conversation.id}`) {
      return json({ conversation, messages: [...history] });
    }
    if (path === `/api/v1/conversations/${conversation.id}/messages/${userMessageId}/generations`) {
      return json({ userMessageId, selectedGenerationId: null, items: [] });
    }
    if (path === `/api/v1/conversations/${conversation.id}/messages:stream`) {
      streamSignal = init?.signal ?? undefined;
      history.push({ id: userMessageId, conversationId: conversation.id, role: 'user',
        content: JSON.parse(init!.body as string).content, createdAt: conversation.createdAt });
      const stream = new ReadableStream<Uint8Array>({
        start(value) { controller = value; },
        cancel() { streamClosed = true; },
      });
      const abort = () => {
        if (!streamClosed) {
          streamClosed = true;
          controller!.error(new DOMException('Request aborted', 'AbortError'));
        }
      };
      streamSignal?.addEventListener('abort', abort, { once: true });
      if (streamSignal?.aborted) abort();
      return new Response(stream, { headers: { 'content-type': 'text/event-stream' } });
    }
    throw new Error(`Unexpected fixture request: ${method} ${path}`);
  });
  vi.stubGlobal('fetch', fetchFixture);
  return {
    requests, history,
    get signal() { return streamSignal; },
    create() { created = true; resolveCreation(json({ conversation }, 201)); },
    started() { emit('message.started', { conversationId: conversation.id, messageId: generationId, generationId }); },
    delta(text: string) { emit('message.delta', { messageId: generationId, generationId, text }); },
    complete() {
      history.push({ id: generationId, conversationId: conversation.id, role: 'assistant',
        content: answer, status: 'completed', createdAt: conversation.createdAt });
      emit('message.completed', { messageId: generationId, generationId, createdAt: conversation.createdAt });
      controller!.close();
      streamClosed = true;
    },
  };
}

async function firstSubmission(fixture: ReturnType<typeof freshAccountHttp>, route = '/chat') {
  window.history.replaceState({}, '', route);
  const view = render(<App />);
  const composer = await screen.findByRole('textbox', { name: 'Message Giga' });
  await waitFor(() => expect((composer as HTMLTextAreaElement).disabled).toBe(false));
  expect(screen.getByText('No discussions yet. Click "New Chat" to begin.')).toBeDefined();
  fireEvent.change(composer, { target: { value: prompt } });
  fireEvent.click(screen.getByRole('button', { name: 'Send Message' }));
  await waitFor(() => expect(fixture.requests.filter(r => r.path === '/api/v1/conversations' && r.method === 'POST')).toHaveLength(1));
  expect(window.location.pathname).toBe(route);
  await act(async () => { fixture.create(); });
  await waitFor(() => expect(window.location.pathname).toBe(`/chat/${conversation.id}`));
  await waitFor(() => expect(fixture.signal).toBeDefined());
  expect(fixture.signal!.aborted).toBe(false);
  return view;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('CHAT-FIRST-SEND-ROUTE-REMOUNT: full production App', () => {
  it.each(['/chat', '/'])('streams a fresh account first submission from %s and restores persisted history after refresh', async route => {
    const fixture = freshAccountHttp();
    const view = await firstSubmission(fixture, route);
    await act(async () => { fixture.started(); fixture.delta('First response '); });
    expect(await screen.findByText('First response')).toBeDefined();
    expect(fixture.signal!.aborted).toBe(false);
    await act(async () => { fixture.delta('continues across the route change '); });
    expect(await screen.findByText('First response continues across the route change')).toBeDefined();
    await act(async () => { fixture.delta('and completes.'); fixture.complete(); });
    expect(await screen.findByText(answer)).toBeDefined();
    await waitFor(() => expect(fixture.requests.some(r => r.path.endsWith(`/messages/${userMessageId}/generations`))).toBe(true));
    expect(fixture.signal!.aborted).toBe(false);
    expect(fixture.history.filter(m => m.role === 'assistant')).toHaveLength(1);
    const streamRequests = () => fixture.requests.filter(r => r.path.endsWith('/messages:stream'));
    expect(streamRequests()).toHaveLength(1);
    expect(JSON.parse(streamRequests()[0].body!)).toMatchObject({ content: prompt });
    expect(fixture.requests.every(r => r.credentials === 'include')).toBe(true);

    // A refresh discards all React state and restores through authenticated HTTP.
    view.unmount();
    render(<App />);
    expect(await screen.findByText(answer)).toBeDefined();
    expect(screen.getAllByText(answer)).toHaveLength(1);
    expect(screen.getAllByText(prompt)).toHaveLength(1);
    expect(streamRequests()).toHaveLength(1);
    expect(fixture.requests.filter(r => r.path === '/api/v1/conversations' && r.method === 'POST')).toHaveLength(1);
  });

  it('still cancels the active request when the user leaves Chat', async () => {
    const fixture = freshAccountHttp();
    await firstSubmission(fixture);
    await act(async () => { fixture.started(); fixture.delta('First response '); });
    expect(await screen.findByText('First response')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Skills & Personalization' }));
    expect(await screen.findByRole('heading', { name: 'Skills & Personalization' })).toBeDefined();
    expect(window.location.pathname).toBe('/skills');
    expect(fixture.signal!.aborted).toBe(true);
    expect(screen.queryByText(answer)).toBeNull();
  });
});
