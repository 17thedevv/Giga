import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatView } from '../src/features/chat/ChatView.js';
import { ApiModeProvider } from '../src/app/context/ApiModeContext.js';
import { RouterProvider } from '../src/app/router.js';
import { realApiClient } from '../src/lib/api/client.js';

const conversation = (id: string) => ({ id, title: `Conversation ${id}`, createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' });
function view() {
  render(<ApiModeProvider initialMode="real"><RouterProvider initialPath="/chat/a"><ChatView /></RouterProvider></ApiModeProvider>);
}
beforeEach(() => {
  vi.spyOn(realApiClient, 'listModels').mockResolvedValue({ models: [] });
  vi.spyOn(realApiClient, 'listSkills').mockResolvedValue({ items: [], nextCursor: null });
  vi.spyOn(realApiClient, 'getConversation').mockImplementation(async id => ({ conversation: conversation(id), messages: [] }));
});
afterEach(() => vi.restoreAllMocks());

describe('Chat sidebar pagination stabilization (17T-51)', () => {
  it('keeps opaque cursors across three pages and deduplicates existing and repeated page IDs', async () => {
    const list = vi.spyOn(realApiClient, 'listConversations')
      .mockResolvedValueOnce({ items: [conversation('a')], nextCursor: 'opaque:page/2' })
      .mockResolvedValueOnce({ items: [conversation('a'), conversation('b'), conversation('b')], nextCursor: 'opaque:page/3' })
      .mockResolvedValueOnce({ items: [conversation('b'), conversation('c')], nextCursor: null });
    view();
    fireEvent.click(await screen.findByRole('button', { name: 'Load more conversations' }));
    await screen.findByRole('button', { name: 'Conversation b' });
    expect(screen.getAllByRole('button', { name: 'Conversation b' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Load more conversations' }));
    await screen.findByRole('button', { name: 'Conversation c' });
    expect(list).toHaveBeenNthCalledWith(2, { cursor: 'opaque:page/2' });
    expect(list).toHaveBeenNthCalledWith(3, { cursor: 'opaque:page/3' });
    expect(screen.queryByRole('button', { name: 'Load more conversations' })).toBeNull();
    fireEvent.change(screen.getByLabelText('Search conversations'), { target: { value: 'Conversation c' } });
    expect(screen.getByText('Searches loaded conversations only.')).toBeDefined();
    expect(list).toHaveBeenCalledTimes(3);
    expect(screen.queryByRole('button', { name: 'Conversation a' })).toBeNull();
  });

  it('ignores a rejected old page after route navigation starts a new list request', async () => {
    let rejectOld!: (error: Error) => void;
    const oldPage = new Promise<never>((_resolve, reject) => { rejectOld = reject; });
    const list = vi.spyOn(realApiClient, 'listConversations').mockImplementation(async options => {
      if (options?.cursor) return oldPage;
      return { items: [conversation('a'), conversation('b')], nextCursor: 'next' };
    });
    view();
    fireEvent.click(await screen.findByRole('button', { name: 'Load more conversations' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conversation b' }));
    await waitFor(() => expect(list).toHaveBeenCalledTimes(3));
    await act(async () => { rejectOld(new Error('OLD PAGE FAILURE')); });
    expect(screen.queryByText(/OLD PAGE FAILURE/)).toBeNull();
    expect((screen.getByRole('button', { name: 'Load more conversations' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('keeps a replacement page locked when the previous request settles', async () => {
    let resolveOld!: (page: { items: ReturnType<typeof conversation>[]; nextCursor: string | null }) => void;
    let resolveNew!: (page: { items: ReturnType<typeof conversation>[]; nextCursor: string | null }) => void;
    const oldPage = new Promise<{ items: ReturnType<typeof conversation>[]; nextCursor: string | null }>(resolve => { resolveOld = resolve; });
    const newPage = new Promise<{ items: ReturnType<typeof conversation>[]; nextCursor: string | null }>(resolve => { resolveNew = resolve; });
    let pageCount = 0;
    vi.spyOn(realApiClient, 'listConversations').mockImplementation(async options => {
      if (options?.cursor) return ++pageCount === 1 ? oldPage : newPage;
      return { items: [conversation('a'), conversation('b')], nextCursor: 'next' };
    });
    view();
    fireEvent.click(await screen.findByRole('button', { name: 'Load more conversations' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conversation b' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Load more conversations' }));
    await act(async () => { resolveOld({ items: [conversation('stale')], nextCursor: null }); });
    expect((screen.getByRole('button', { name: 'Loading…' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Conversation stale' })).toBeNull();
    await act(async () => { resolveNew({ items: [conversation('c')], nextCursor: null }); });
    expect(screen.getByRole('button', { name: 'Conversation c' })).toBeDefined();
  });
});
