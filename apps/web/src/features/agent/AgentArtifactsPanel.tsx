import React from 'react';
import type { AgentArtifactItem } from './workspace-fixtures.js';

type AgentArtifactsPanelProps = {
  readonly isDemo: boolean;
  readonly artifacts: readonly AgentArtifactItem[];
};

const SAFE_TEXT_MEDIA_TYPES = new Set(['text/plain', 'text/markdown']);
const MAX_DEMO_PREVIEW_LENGTH = 8_192;

const STATUS_LABELS: Record<NonNullable<AgentArtifactItem['status']>, string> = {
  ready: 'Ready (Demo)',
  pending: 'Preparing (Demo)',
  failed: 'Failed (Demo)',
  expired: 'Expired (Demo)',
};

function canShowTextPreview(artifact: AgentArtifactItem): boolean {
  return artifact.status !== 'pending' && artifact.status !== 'failed' && artifact.status !== 'expired'
    && typeof artifact.previewText === 'string'
    && artifact.previewText.length <= MAX_DEMO_PREVIEW_LENGTH
    && SAFE_TEXT_MEDIA_TYPES.has(artifact.mediaType ?? '');
}

function previewUnavailableMessage(artifact: AgentArtifactItem): string {
  if (artifact.mediaType?.startsWith('image/')) {
    return 'Image preview is unavailable until a verified artifact payload exists.';
  }
  return 'Safe preview is unavailable for this media type.';
}

export const AgentArtifactsPanel: React.FC<AgentArtifactsPanelProps> = ({ isDemo, artifacts }) => (
  <section className="g-agent-artifacts g-card" data-testid="artifacts-section" aria-labelledby="agent-artifacts-title">
    <header className="g-agent-artifacts__header">
      <h3 id="agent-artifacts-title">{isDemo ? 'Generated Artifacts' : 'Artifacts unavailable'}</h3>
      {isDemo && <span className="g-agent-artifacts__demo-badge">DEMO</span>}
    </header>

    {!isDemo ? (
      <div role="status" className="g-agent-artifacts__notice" data-testid="real-artifacts-unavailable">
        Artifact listing, previews, and downloads are unavailable in Real mode until the reviewed backend capability exists.
      </div>
    ) : (
      <>
        <p className="g-agent-artifacts__notice" data-testid="demo-artifacts-notice">
          Demo fixture metadata only. No artifact files are stored, fetched, or downloaded.
        </p>
        {artifacts.length === 0 ? (
          <div className="g-agent-artifacts__empty" data-testid="empty-artifacts-message">
            No artifacts produced by this Demo run.
          </div>
        ) : (
          <ul className="g-agent-artifacts__list" data-testid="artifacts-list">
            {artifacts.map((artifact) => {
              const status = artifact.status ?? 'ready';
              const hasPreview = canShowTextPreview(artifact);
              return (
                <li className="g-agent-artifact" key={artifact.id} data-testid={`artifact-item-${artifact.id}`}>
                  <div className="g-agent-artifact__content">
                    <div className="g-agent-artifact__title-row">
                      <code className="g-agent-artifact__name">{artifact.name}</code>
                      <span className="g-agent-artifacts__demo-badge">DEMO</span>
                    </div>
                    <p className="g-agent-artifact__metadata">
                      <span>{artifact.type}</span><span aria-hidden="true"> · </span>
                      <span>{artifact.size}</span><span aria-hidden="true"> · </span>
                      <span>{artifact.mediaType ?? 'Media type unavailable'}</span>
                    </p>
                    <p className="g-agent-artifact__summary">{artifact.summary}</p>
                    <p className="g-agent-artifact__status" role="status">{STATUS_LABELS[status]}</p>
                    {hasPreview ? (
                      <details className="g-agent-artifact__preview" data-testid={`artifact-preview-${artifact.id}`}>
                        <summary>Preview (Demo)</summary>
                        <pre>{artifact.previewText}</pre>
                      </details>
                    ) : (
                      <p className="g-agent-artifact__preview-unavailable" data-testid={`artifact-preview-unavailable-${artifact.id}`}>
                        {previewUnavailableMessage(artifact)}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    className="g-agent-artifact__download"
                    disabled
                    aria-label={`Download ${artifact.name} unavailable in Demo mode`}
                    data-testid={`download-artifact-${artifact.id}`}
                  >
                    {status === 'ready' ? 'Download (Demo)' : `${STATUS_LABELS[status]} — no download`}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </>
    )}
  </section>
);
