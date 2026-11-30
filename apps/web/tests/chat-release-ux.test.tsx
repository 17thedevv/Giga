import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ConversationSidebar } from '../src/features/chat/ConversationSidebar.js';
import { MessageBubble } from '../src/features/chat/MessageBubble.js';
import { RealApiClient } from '../src/lib/api/client.js';

const conversation = {
  id: 'conversation-1',
  title: 'First name',
  createdAt: '2026-10-19T00:00:00.000Z',
  updatedAt: '2026-10-19T00:00:00.000Z',
};

afterEach(() => vi.restoreAllMocks());

describe('Chat release controls', () => {
  it('renames conversations and requests the next history page', async () => {
    const rename = vi.fn().mockResolvedValue(undefined);
    const loadMore = vi.fn();
    render(<ConversationSidebar
      conversations={[conversation]}
      onCreate={() => {}}
      onDelete={() => {}}
      onRename={rename}
      onSelect={() => {}}
      hasMore
      onLoadMore={loadMore}
    />);

    fireEvent.click(screen.getByRole('button', { name: 'Rename First name' }));
    const input = screen.getByRole('textbox', { name: 'Name' });
    fireEvent.change(input, { target: { value: 'New conversation name' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save name' }));
    await waitFor(() => expect(rename).toHaveBeenCalledWith('conversation-1', 'New conversation name'));
    fireEvent.click(screen.getByRole('button', { name: 'Load more conversations' }));
    expect(loadMore).toHaveBeenCalledOnce();
  });

  it('renders safe Markdown and rejects executable link protocols', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    render(<MessageBubble message={{
      id: 'answer-1',
      conversationId: 'conversation-1',
      role: 'assistant',
      content: '**Bold** and [safe](https://example.test/docs) plus [bad](javascript:alert(1)).\n\n```ts\nconst answer = 42;\n```',
      createdAt: '2026-10-19T00:00:00.000Z',
    }} />);

    expect(screen.getByText('Bold').tagName).toBe('STRONG');
    expect((screen.getByRole('link', { name: 'safe' }) as HTMLAnchorElement).href).toBe('https://example.test/docs');
    expect(screen.queryByRole('link', { name: 'bad' })).toBeNull();
    expect(screen.getByText('const answer = 42;')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Copy code' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('const answer = 42;'));
  });

  it('serializes selected Chat skills and supports conversation pagination and rename', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ items: [], nextCursor: 'cursor/value' }), { headers: { 'content-type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ conversation }), { headers: { 'content-type': 'application/json' } }))
      .mockResolvedValueOnce(new Response('', { headers: { 'content-type': 'text/event-stream' } }));
    const client = new RealApiClient();

    await client.listConversations({ limit: 20, cursor: 'cursor/value' });
    expect(String(fetch.mock.calls[0][0])).toContain('?limit=20&cursor=cursor%2Fvalue');
    await client.renameConversation('conversation-1', 'Renamed');
    expect(fetch.mock.calls[1][1]?.method).toBe('PATCH');
    expect(JSON.parse(fetch.mock.calls[1][1]?.body as string)).toEqual({ title: 'Renamed' });
    await client.streamMessage('conversation-1', 'Use a skill', () => {}, {
      idempotencyKey: 'skill-test-key',
      modelId: 'giga-chat-default',
      skillIds: ['11111111-1111-4111-8111-111111111111'],
    });
    expect(JSON.parse(fetch.mock.calls[2][1]?.body as string)).toEqual({
      content: 'Use a skill',
      modelId: 'giga-chat-default',
      skillIds: ['11111111-1111-4111-8111-111111111111'],
    });
  });
});
