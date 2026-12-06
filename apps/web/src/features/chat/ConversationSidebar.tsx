import React, { useState } from 'react';
import type { Conversation } from '../../lib/api/types.js';
import { PlusIcon, TrashIcon } from '../../components/Icons.js';
import { Modal } from '../../components/Modal.js';
import { Button } from '../../components/Button.js';

interface ConversationSidebarProps {
  conversations: Conversation[];
  activeId?: string;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => Promise<void>;
  isLoading?: boolean;
  isLoadingMore?: boolean;
  hasMore?: boolean;
  onLoadMore?: () => void;
  isGenerationActive?: boolean;
  isOpenOnMobile?: boolean;
}

export const ConversationSidebar: React.FC<ConversationSidebarProps> = ({
  conversations,
  activeId,
  onSelect,
  onCreate,
  onDelete,
  onRename,
  isLoading = false,
  isLoadingMore = false,
  hasMore = false,
  onLoadMore,
  isGenerationActive = false,
  isOpenOnMobile = false,
}) => {
  const [search, setSearch] = useState('');
  const [deleteCandidate, setDeleteCandidate] = useState<Conversation | null>(null);
  const [renameCandidate, setRenameCandidate] = useState<Conversation | null>(null);
  const [renameTitle, setRenameTitle] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [isRenaming, setIsRenaming] = useState(false);
  const filteredConversations = conversations.filter((conv) => conv.title.toLowerCase().includes(search.trim().toLowerCase()));

  const submitRename = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!renameCandidate || isRenaming) return;
    const title = renameTitle.trim();
    if (!title) {
      setRenameError('Enter a conversation name.');
      return;
    }
    if (title.length > 120) {
      setRenameError('Conversation names can be up to 120 characters.');
      return;
    }
    setIsRenaming(true);
    setRenameError(null);
    try {
      await onRename(renameCandidate.id, title);
      setRenameCandidate(null);
    } catch (error) {
      setRenameError(error instanceof Error ? error.message : 'Could not rename the conversation.');
    } finally {
      setIsRenaming(false);
    }
  };

  return (
    <aside
      className={`giga-chat-sidebar ${isOpenOnMobile ? 'is-mobile-open' : ''}`.trim()}
      style={{
        width: '280px',
        backgroundColor: 'var(--giga-surface, #111C2D)',
        borderRight: '1px solid var(--giga-border, #1E293B)',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        flexShrink: 0,
      }}
    >
      {/* Header with New Chat CTA */}
      <div
        style={{
          padding: '16px',
          borderBottom: '1px solid var(--giga-border, #1E293B)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <h2 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--giga-text, #F8FAFC)', margin: 0 }}>
          Your space
        </h2>
        <Button size="sm" variant="primary" onClick={onCreate} icon={<PlusIcon size={16} />}>
          New Chat
        </Button>
      </div>

      <div className="g-history-search"><input aria-label="Search conversations" aria-describedby="conversation-search-scope" placeholder="Search loaded conversations" value={search} onChange={event => setSearch(event.target.value)} /></div>
      <p id="conversation-search-scope" className="g-history-no-results">Searches loaded conversations only.</p>
      <p className="g-history-label">YOUR CONVERSATIONS</p>
      {/* List Area */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
        {isLoading && (
          <div style={{ padding: '16px', textAlign: 'center', color: 'var(--giga-text-muted, #94A3B8)', fontSize: '13px' }}>
            Loading conversations...
          </div>
        )}

        {!isLoading && conversations.length === 0 && (
          <div style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--giga-text-muted, #94A3B8)', fontSize: '13px' }}>
            No discussions yet. Click "New Chat" to begin.
          </div>
        )}

        {!isLoading &&
          filteredConversations.map((conv) => {
            const isActive = conv.id === activeId;
            return (
              <div
                className={`g-history-row ${isActive ? 'is-active' : ''}`}
                key={conv.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: 'var(--giga-radius-md, 8px)',
                  backgroundColor: isActive ? 'var(--giga-surface-muted, #18263A)' : 'transparent',
                  color: isActive ? 'var(--giga-text, #F8FAFC)' : 'var(--giga-text-secondary, #94A3B8)',
                  fontSize: '13px',
                  cursor: 'pointer',
                  marginBottom: '2px',
                  transition: 'background-color 0.15s ease',
                  border: `1px solid ${isActive ? 'var(--giga-border, #334155)' : 'transparent'}`,
                }}
              >
                <button className="g-history-title" onClick={() => onSelect(conv.id)} aria-current={isActive ? 'page' : undefined} title={conv.title}>{conv.title}</button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setRenameCandidate(conv);
                    setRenameTitle(conv.title);
                    setRenameError(null);
                  }}
                  className="g-history-action"
                  title={`Rename ${conv.title}`}
                  aria-label={`Rename ${conv.title}`}
                >
                  Rename
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeleteCandidate(conv);
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--giga-text-muted, #94A3B8)',
                    cursor: 'pointer',
                    padding: '2px',
                    borderRadius: 'var(--giga-radius-sm, 4px)',
                    display: 'flex',
                  }}
                  title="Delete conversation"
                  aria-label={`Delete ${conv.title}`}
                  disabled={isGenerationActive && isActive}
                  aria-disabled={isGenerationActive && isActive}
                >
                  <TrashIcon size={14} />
                </button>
              </div>
            );
          })}
      </div>

      {!isLoading && search && filteredConversations.length === 0 && <p className="g-history-no-results">No loaded conversations match your search.{hasMore ? ' Load more history to search older conversations.' : ''}</p>}
      {!isLoading && hasMore && (
        <Button size="sm" variant="ghost" onClick={onLoadMore} disabled={isLoadingMore}>
          {isLoadingMore ? 'Loading…' : 'Load more conversations'}
        </Button>
      )}
      <div className="g-sidebar-footnote"><span aria-hidden="true">✦</span> A little room for big ideas.</div>
      {/* Delete Confirmation Dialog */}
      <Modal
        isOpen={Boolean(deleteCandidate)}
        onClose={() => setDeleteCandidate(null)}
        title="Delete Discussion"
      >
        <p style={{ fontSize: '14px', color: 'var(--giga-text-secondary, #94A3B8)', marginBottom: '20px', lineHeight: 1.5 }}>
          Are you sure you want to delete <strong>"{deleteCandidate?.title}"</strong>? All messages will be permanently removed.
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <Button variant="ghost" onClick={() => setDeleteCandidate(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={Boolean(deleteCandidate && isGenerationActive && deleteCandidate.id === activeId)}
            onClick={() => {
              if (deleteCandidate) {
                onDelete(deleteCandidate.id);
                setDeleteCandidate(null);
              }
            }}
          >
            Delete Permanently
          </Button>
        </div>
      </Modal>
      <Modal
        isOpen={Boolean(renameCandidate)}
        onClose={() => { if (!isRenaming) setRenameCandidate(null); }}
        title="Rename conversation"
      >
        <form onSubmit={submitRename}>
          <label htmlFor="conversation-rename-title" style={{ display: 'block', marginBottom: '8px', fontSize: '13px' }}>Name</label>
          <input
            autoFocus
            id="conversation-rename-title"
            value={renameTitle}
            maxLength={120}
            onChange={(event) => setRenameTitle(event.target.value)}
            disabled={isRenaming}
            className="g-input"
          />
          {renameError && <p role="alert" className="g-form-error">{renameError}</p>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
            <Button type="button" variant="ghost" onClick={() => setRenameCandidate(null)} disabled={isRenaming}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={isRenaming || !renameTitle.trim()}>{isRenaming ? 'Saving…' : 'Save name'}</Button>
          </div>
        </form>
      </Modal>
    </aside>
  );
};
