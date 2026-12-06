import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SkillsView } from '../src/features/skills/SkillsView.js';
import { PersonalizationView } from '../src/features/skills/PersonalizationView.js';
import { SettingsView } from '../src/features/settings/SettingsView.js';
import { RouterProvider } from '../src/app/router.js';
import { realApiClient, ApiException } from '../src/lib/api/client.js';
import { buildDemoChatUsageFixture } from '../src/features/settings/chat-usage-model.js';
import { mockDataAdapter } from '../src/lib/api/mock-adapter.js';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}
const settings = (usageLoader: () => Promise<unknown>) => <RouterProvider initialPath="/settings"><SettingsView usageLoader={usageLoader} /></RouterProvider>;

describe('Real-only data boundaries', () => {
  beforeEach(() => {
    vi.spyOn(realApiClient, 'getProviderCredentials').mockResolvedValue({ items: [] });
    vi.spyOn(realApiClient, 'getChatCredentialPreference').mockResolvedValue({ mode: 'platform', credentialId: null });
  });
  afterEach(() => vi.restoreAllMocks());

  it('does not render fixture skills when the authenticated API fails', async () => {
    vi.spyOn(realApiClient, 'listSkills').mockRejectedValue(new ApiException(503, 'UNAVAILABLE', 'Skills unavailable'));
    const fallback = vi.spyOn(mockDataAdapter, 'listSkills');
    render(<SkillsView />);
    expect(await screen.findByText('Skills unavailable')).toBeDefined();
    expect(fallback).not.toHaveBeenCalled();
    expect(screen.queryByTestId('skill-card-giga-code-explainer')).toBeNull();
  });

  it('does not load local preferences after an API error', async () => {
    vi.spyOn(realApiClient, 'getPreferences').mockRejectedValue(new Error('Preferences request failed'));
    const fallback = vi.spyOn(mockDataAdapter, 'getPreferences');
    render(<PersonalizationView />);
    await waitFor(() => expect(realApiClient.getPreferences).toHaveBeenCalled());
    await waitFor(() => expect(document.body.textContent).toContain('Preferences request failed'));
    expect(fallback).not.toHaveBeenCalled();
  });

  it('ignores a superseded usage response and retains the newest authoritative response', async () => {
    const old = deferred<unknown>();
    const oldLoader = vi.fn(() => old.promise);
    const fresh = buildDemoChatUsageFixture('platform', null, { platform: { availability: 'available', limit: 20, used: 12, remaining: 8 } });
    const freshLoader = vi.fn(async () => fresh);
    const view = render(settings(oldLoader));
    await waitFor(() => expect(oldLoader).toHaveBeenCalledTimes(1));
    view.rerender(settings(freshLoader));
    await screen.findByTestId('usage-platform-counts');
    expect(screen.getByTestId('usage-platform-counts').textContent).toContain('12');
    await act(async () => old.resolve(buildDemoChatUsageFixture('platform', null)));
    expect(screen.getByTestId('usage-platform-counts').textContent).toContain('12');
  });

  it('shows an error instead of fabricated usage when the usage API fails', async () => {
    vi.spyOn(realApiClient, 'getChatUsage').mockRejectedValue(new Error('Usage request failed'));
    render(<RouterProvider initialPath="/settings"><SettingsView /></RouterProvider>);
    await waitFor(() => expect(realApiClient.getChatUsage).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Usage request failed')).toBeDefined();
    expect(screen.queryByTestId('usage-platform-counts')).toBeNull();
  });
});
