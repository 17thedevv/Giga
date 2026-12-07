import React, { useState, useRef, useEffect } from 'react';
import { SendIcon, StopIcon } from '../../components/Icons.js';
import { Button } from '../../components/Button.js';
import type { ModelMetadata, ReasoningEffort, SkillListItem } from '../../lib/api/types.js';
import { ReasoningSelector } from './ReasoningSelector.js';

export interface ComposerProps {
  onSend: (content: string) => void;
  onStop: () => void;
  isStreaming: boolean;
  isStopping?: boolean;
  canStop?: boolean;
  disabled?: boolean;
  models?: readonly ModelMetadata[];
  selectedModelId?: string;
  onSelectModel?: (modelId: string) => void;
  reasoningEffort?: ReasoningEffort;
  onSelectReasoningEffort?: (effort: ReasoningEffort | undefined) => void;
  skills?: readonly SkillListItem[];
  selectedSkillIds?: readonly string[];
  onToggleSkill?: (skillId: string) => void;
  onManageSkills?: () => void;
  skillsLoadFailed?: boolean;
  disabledMessage?: string;
}

export const Composer: React.FC<ComposerProps> = ({
  onSend,
  onStop,
  isStreaming,
  isStopping = false,
  canStop = true,
  disabled = false,
  models,
  selectedModelId,
  onSelectModel,
  reasoningEffort,
  onSelectReasoningEffort,
  skills = [],
  selectedSkillIds = [],
  onToggleSkill,
  onManageSkills,
  skillsLoadFailed = false,
  disabledMessage,
}) => {
  const [content, setContent] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const activeModel = models?.find((m) => m.id === selectedModelId);

  // Auto-resize textarea up to 200px
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [content]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!content.trim() || isStreaming || disabled) return;
    onSend(content.trim());
    setContent('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <form
      className="g-chat-composer"
      onSubmit={handleSubmit}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        padding: '12px 20px 16px',
        backgroundColor: 'var(--giga-surface, #111C2D)',
        borderTop: '1px solid var(--giga-border, #1E293B)',
      }}
    >
      <div className="g-composer-card">
      {/* Model & Reasoning Controls Toolbar */}
      <div
        className="g-composer-controls"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        {models && models.length > 0 && (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <label
              htmlFor="composer-model-select"
              style={{
                fontSize: '12px',
                fontWeight: 500,
                color: 'var(--giga-text-secondary, #94A3B8)',
                whiteSpace: 'nowrap',
                cursor: disabled || isStreaming ? 'not-allowed' : 'pointer',
              }}
            >
              Model:
            </label>
            <select
              id="composer-model-select"
              aria-label="Select model"
              value={selectedModelId || ''}
              onChange={(e) => onSelectModel?.(e.target.value)}
              disabled={disabled || isStreaming}
              className="g-select"
              style={{
                minHeight: '30px',
                height: '30px',
                padding: '3px 8px',
                fontSize: '12px',
                backgroundColor: 'var(--giga-surface-muted, #18263A)',
                color: 'var(--giga-text, #F8FAFC)',
                border: '1px solid var(--giga-border, #334155)',
                borderRadius: 'var(--giga-radius-md, 8px)',
                width: 'auto',
                cursor: disabled || isStreaming ? 'not-allowed' : 'pointer',
              }}
              data-testid="composer-model-select"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id}
                </option>
              ))}
            </select>
          </div>
        )}

        <ReasoningSelector
          model={activeModel}
          value={reasoningEffort}
          onChange={(effort) => onSelectReasoningEffort?.(effort)}
          disabled={disabled || isStreaming}
        />
      </div>

      <details className="g-composer-skills">
        <summary>Skills {selectedSkillIds.length ? `(${selectedSkillIds.length} selected)` : ''}</summary>
        <div className="g-composer-skills-panel">
          {skillsLoadFailed ? (
            <p role="status">Chat skills could not be loaded. Open Skills to try again.</p>
          ) : skills.length === 0 ? (
            <p>No enabled Chat skills are available.</p>
          ) : (
            <>
              <p>Choose up to three skills for this message.</p>
              {skills.map((skill) => (
                <label key={skill.id} className="g-composer-skill-option">
                  <input
                    type="checkbox"
                    checked={selectedSkillIds.includes(skill.id)}
                    onChange={() => onToggleSkill?.(skill.id)}
                    disabled={disabled || isStreaming || (!selectedSkillIds.includes(skill.id) && selectedSkillIds.length >= 3)}
                  />
                  <span><strong>{skill.title}</strong><small>{skill.description}</small></span>
                </label>
              ))}
            </>
          )}
          <button type="button" className="g-composer-manage-skills" onClick={onManageSkills}>Manage Skills</button>
        </div>
      </details>

      {/* Input Box and Action Buttons */}
      <div
        className="g-composer-input"
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: '10px',
        }}
      >
        <div style={{ flex: 1, position: 'relative' }}>
          <textarea
            aria-label="Message Giga"
            ref={textareaRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              disabled
                ? disabledMessage || 'Chat is disabled'
                : isStreaming
                  ? 'Generating response...'
                  : 'Message Giga...'
            }
            disabled={disabled || isStreaming}
            rows={1}
            className="g-textarea"
            style={{
              minHeight: '44px',
              maxHeight: '200px',
              resize: 'none',
              fontSize: '14px',
              lineHeight: 1.5,
              padding: '11px 14px',
              backgroundColor: 'var(--giga-surface-muted, #18263A)',
              borderColor: 'var(--giga-border, #334155)',
              color: 'var(--giga-text, #F8FAFC)',
              borderRadius: 'var(--giga-radius-md, 8px)',
            }}
          />
        </div>

        {isStreaming ? (
          <Button
            type="button"
            variant="danger"
            onClick={onStop}
            disabled={isStopping || !canStop}
            title="Stop Generating"
            aria-label="Stop Generating"
            icon={<StopIcon size={16} />}
          >
            {isStopping ? 'Stopping…' : 'Stop'}
          </Button>
        ) : (
          <Button
            type="submit"
            variant="primary"
            disabled={disabled || !content.trim()}
            title="Send Message"
            aria-label="Send Message"
            icon={<SendIcon size={16} />}
          >
            Send
          </Button>
        )}
      </div>
      </div>
      <p className="g-composer-hint">Giga can make mistakes. Give important details a second look.<span>Enter to send · Shift + Enter for a new line</span></p>
    </form>
  );
};
