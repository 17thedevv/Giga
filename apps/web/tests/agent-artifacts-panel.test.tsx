import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { AgentArtifactsPanel } from '../src/features/agent/AgentArtifactsPanel.js';
import { isValidArtifactItem, type AgentArtifactItem } from '../src/features/agent/workspace-fixtures.js';

function artifact(overrides: Partial<AgentArtifactItem> = {}): AgentArtifactItem {
  return {
    id: 'demo-report',
    name: 'build-summary.md',
    type: 'Verification Report',
    size: '3.2 KB',
    isDemo: true,
    summary: 'A simulated build report.',
    status: 'ready',
    mediaType: 'text/markdown',
    previewText: '# Build summary\n<img src=x onerror=alert(1)>',
    ...overrides,
  };
}

describe('Agent artifact gallery (17T-57)', () => {
  it('renders only Demo metadata and safely previews supported text as text', () => {
    const { container } = render(<AgentArtifactsPanel isDemo artifacts={[artifact()]} />);

    expect(screen.getByRole('heading', { name: 'Generated Artifacts' })).toBeDefined();
    expect(screen.getByTestId('demo-artifacts-notice').textContent).toContain('No artifact files are stored');
    expect(screen.getByRole('list').getAttribute('data-testid')).toBe('artifacts-list');
    expect(screen.getByText('build-summary.md')).toBeDefined();

    fireEvent.click(screen.getByText('Preview (Demo)'));
    const preview = screen.getByTestId('artifact-preview-demo-report').querySelector('pre');
    expect(preview?.textContent).toBe('# Build summary\n<img src=x onerror=alert(1)>');
    expect(preview?.querySelector('img')).toBeNull();
    expect(container.querySelector('script, img[src="x"]')).toBeNull();

    const download = screen.getByRole('button', { name: 'Download build-summary.md unavailable in Demo mode' }) as HTMLButtonElement;
    expect(download.disabled).toBe(true);
    expect(container.querySelector('a[href]')).toBeNull();
  });

  it('keeps active HTML and untrusted MIME out of the preview surface', () => {
    render(<AgentArtifactsPanel isDemo artifacts={[artifact({ mediaType: 'text/html' })]} />);

    expect(screen.queryByText('Preview (Demo)')).toBeNull();
    expect(screen.getByTestId('artifact-preview-unavailable-demo-report').textContent).toContain('Safe preview is unavailable');
    expect(screen.getByText('text/html')).toBeDefined();
  });

  it('shows explicit pending, failed, and expired states without enabling downloads', () => {
    const artifacts = [
      artifact({ id: 'pending', name: 'pending.zip', status: 'pending', mediaType: 'application/zip', previewText: undefined }),
      artifact({ id: 'failed', name: 'failed.zip', status: 'failed', mediaType: 'application/zip', previewText: undefined }),
      artifact({ id: 'expired', name: 'expired.zip', status: 'expired', mediaType: 'application/zip', previewText: undefined }),
    ];
    render(<AgentArtifactsPanel isDemo artifacts={artifacts} />);

    expect(screen.getByText('Preparing (Demo)')).toBeDefined();
    expect(screen.getByText('Failed (Demo)')).toBeDefined();
    expect(screen.getByText('Expired (Demo)')).toBeDefined();
    for (const id of ['pending', 'failed', 'expired']) {
      expect((screen.getByTestId(`download-artifact-${id}`) as HTMLButtonElement).disabled).toBe(true);
    }
  });

  it('rejects oversized previews and active-content MIME previews from persisted fixtures', () => {
    expect(isValidArtifactItem(artifact())).toBe(true);
    expect(isValidArtifactItem(artifact({ previewText: 'x'.repeat(8193) }))).toBe(false);
    expect(isValidArtifactItem(artifact({ mediaType: 'text/html' }))).toBe(false);
    expect(isValidArtifactItem(artifact({ status: 'pending' }))).toBe(false);
  });

  it('renders an honest empty state for a Demo run', () => {
    render(<AgentArtifactsPanel isDemo artifacts={[]} />);
    expect(screen.getByTestId('empty-artifacts-message').textContent).toContain('No artifacts produced');
  });

  it('keeps Real mode unavailable and ignores any supplied Demo artifact fixture', () => {
    const { container } = render(<AgentArtifactsPanel isDemo={false} artifacts={[artifact()]} />);

    expect(screen.getByTestId('real-artifacts-unavailable').textContent).toContain('unavailable in Real mode');
    expect(screen.queryByText('build-summary.md')).toBeNull();
    expect(container.querySelector('a[href], button:not([disabled])')).toBeNull();
  });
});
