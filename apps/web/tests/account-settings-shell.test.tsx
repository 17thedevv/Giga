import { buildDemoChatUsageFixture } from '../src/features/settings/chat-usage-model.js';
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { SettingsView, type SettingsViewProps } from '../src/features/settings/SettingsView.js';
import { describeChatError } from '../src/features/chat/ChatView.js';
import {
  classifySettingsApiError,
  formatUtcResetTimestamp,
  projectChatUsageResponse,
  type ChatUsageResponse,
} from '../src/features/settings/chat-usage-model.js';
import { SessionExpiredModal } from '../src/features/auth/SessionExpiredModal.js';
import { AppRoutes } from '../src/app/App.js';
import { Layout } from '../src/app/Layout.js';
import { ApiModeProvider } from '../src/app/context/ApiModeContext.js';
import { AuthProvider } from '../src/app/context/AuthContext.js';
import { RouterProvider, useRouter } from '../src/app/router.js';
import { ThemeProvider } from '../src/app/context/ThemeContext.js';
import { mockDataAdapter } from '../src/lib/api/mock-adapter.js';
import { realApiClient, ApiException, advanceSessionGeneration } from '../src/lib/api/client.js';
import type { User, ProviderCredential } from '../src/lib/api/types.js';

const MOCK_USER: User = {
  id: 'user-demo-thu',
  email: 'thu@demo.giga.dev',
  displayName: 'Thu Developer',
};

const VALID_CREDENTIAL: ProviderCredential = {
  id: 'cred_gemini_17t60',
  provider: 'gemini',
  displayHint: '••••4321',
  status: 'valid',
  lastValidatedAt: '2026-12-03T08:00:00.000Z',
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-03T08:00:00.000Z',
};

const SAMPLE_USAGE_AVAILABLE: ChatUsageResponse = {
  selectedMode: 'platform',
  credentialStatus: 'valid',
  platform: {
    availability: 'available',
    limit: 20,
    used: 7,
    remaining: 13,
  },
  byok: {
    used: 4,
  },
  demoProviderBudget: {
    availability: 'available',
    providerCalls: { limit: 20, used: 6, remaining: 14 },
    outputTokens: { limit: 20480, reserved: 4096, remaining: 16384 },
    maxOutputTokensPerAttempt: 1024,
  },
  resetAt: '2026-12-04T00:00:00.000Z',
};

const PathProbe: React.FC = () => <span data-testid="path-probe">{useRouter().path}</span>;

function renderSettingsShell(
  props: SettingsViewProps = {},
  options: {
    initialPath?: string;
    initialMode?: 'mock' | 'real';
    withLayout?: boolean;
  } = {}
) {
  const { initialPath = '/settings', initialMode = 'mock', withLayout = false } = options;
  if (initialMode === 'mock') {
    for (const method of ['getProviderCredentials', 'getChatCredentialPreference', 'saveProviderCredential', 'validateProviderCredential', 'deleteProviderCredential', 'setChatCredentialPreference', 'getPreferences', 'updatePreferences'] as const) {
      vi.spyOn(realApiClient, method).mockImplementation((...args: any[]) => (mockDataAdapter[method] as any)(...args));
    }
    vi.spyOn(realApiClient, 'getChatUsage').mockResolvedValue(buildDemoChatUsageFixture('platform', null));
  }
  const content = withLayout ? (
    <Layout>
      <SettingsView {...props} />
    </Layout>
  ) : (
    <SettingsView {...props} />
  );

  return render(
    <ThemeProvider>
      <ApiModeProvider initialMode={initialMode}>
        <AuthProvider>
          <RouterProvider initialPath={initialPath}>
            {content}
            <PathProbe />
          </RouterProvider>
        </AuthProvider>
      </ApiModeProvider>
    </ThemeProvider>
  );
}

describe('17T-60: Unified Account, Provider Settings & Session Expiry UX', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    mockDataAdapter.resetCredentials();
    mockDataAdapter.setMockSession(MOCK_USER);
    vi.spyOn(realApiClient, 'getMe').mockResolvedValue({ user: MOCK_USER });
    vi.spyOn(realApiClient, 'login').mockImplementation(async () => {
      advanceSessionGeneration();
      return { user: MOCK_USER };
    });
    vi.spyOn(realApiClient, 'logout').mockImplementation(async () => {
      advanceSessionGeneration();
    });
    window.history.replaceState({}, '', '/settings');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('Central Settings Navigation & Responsive Mobile Menu', () => {
    it('navigates cleanly across Account, AI Providers, Personalization, and Appearance with URL sync', async () => {
      renderSettingsShell({}, { initialPath: '/settings?section=account' });

      await waitFor(() => {
        expect(screen.getByTestId('settings-panel-account')).toBeDefined();
        expect(screen.getByTestId('account-display-name').textContent).toBe('Thu Developer');
      });
      expect(screen.getByTestId('account-email').textContent).toBe('thu@demo.giga.dev');
      expect(screen.getByTestId('tab-account').getAttribute('aria-selected')).toBe('true');

      // Quick link from Account -> AI Providers
      fireEvent.click(screen.getByTestId('account-goto-providers-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('settings-panel-providers')).toBeDefined();
        expect(screen.getByTestId('path-probe').textContent).toBe('/settings');
      });

      // Switch to Personalization
      fireEvent.click(screen.getByTestId('tab-personalization'));
      await waitFor(() => {
        expect(screen.getByTestId('settings-panel-personalization')).toBeDefined();
        expect(screen.getByTestId('personalization-view')).toBeDefined();
        expect(screen.getByTestId('path-probe').textContent).toBe('/settings?section=personalization');
      });

      // Personalization cards use semantic buttons with aria-pressed for keyboard accessibility
      const conciseBtn = screen.getByTestId('pref-length-concise');
      expect(conciseBtn.tagName).toBe('BUTTON');
      expect(conciseBtn.getAttribute('aria-pressed')).toBe('false');
      fireEvent.click(conciseBtn);
      expect(conciseBtn.getAttribute('aria-pressed')).toBe('true');

      // Switch to Appearance
      fireEvent.click(screen.getByTestId('tab-appearance'));
      await waitFor(() => {
        expect(screen.getByTestId('settings-panel-appearance')).toBeDefined();
        expect(screen.getByTestId('path-probe').textContent).toBe('/settings?section=appearance');
      });

      // Browser Back / navigating to /settings without ?section restores default AI Providers panel
      act(() => {
        window.history.pushState({}, '', '/settings');
        window.dispatchEvent(new PopStateEvent('popstate'));
      });
      await waitFor(() => {
        expect(screen.getByTestId('settings-panel-providers')).toBeDefined();
        expect(screen.getByTestId('tab-ai-providers').getAttribute('aria-selected')).toBe('true');
      });
    });

    it('supports keyboard navigation (ArrowDown, ArrowUp, Home, End) across Settings tabs', async () => {
      renderSettingsShell({}, { initialPath: '/settings?section=account' });

      const accountTab = screen.getByTestId('tab-account');
      const providersTab = screen.getByTestId('tab-ai-providers');
      const appearanceTab = screen.getByTestId('tab-appearance');

      accountTab.focus();
      fireEvent.keyDown(accountTab, { key: 'ArrowDown' });
      expect(providersTab.getAttribute('aria-selected')).toBe('true');
      expect(document.activeElement).toBe(providersTab);

      fireEvent.keyDown(providersTab, { key: 'End' });
      expect(appearanceTab.getAttribute('aria-selected')).toBe('true');
      expect(document.activeElement).toBe(appearanceTab);
      expect(screen.getByTestId('settings-panel-appearance')).toBeDefined();

      fireEvent.keyDown(appearanceTab, { key: 'Home' });
      expect(accountTab.getAttribute('aria-selected')).toBe('true');
      expect(document.activeElement).toBe(accountTab);

      fireEvent.keyDown(accountTab, { key: 'ArrowUp' });
      expect(appearanceTab.getAttribute('aria-selected')).toBe('true');
    });

    it('opens mobile Settings menu, switches section, and closes on selection or Escape', async () => {
      renderSettingsShell({}, { initialPath: '/settings' });

      const toggle = screen.getByTestId('mobile-settings-menu-toggle');
      expect(toggle.getAttribute('aria-expanded')).toBe('false');

      fireEvent.click(toggle);
      expect(toggle.getAttribute('aria-expanded')).toBe('true');
      expect(screen.getByTestId('mobile-settings-menu')).toBeDefined();

      // Switch to Account from mobile drawer -> drawer closes automatically
      fireEvent.click(screen.getByTestId('mobile-tab-account'));
      expect(screen.queryByTestId('mobile-settings-menu')).toBeNull();
      expect(screen.getByTestId('settings-panel-account')).toBeDefined();

      // Reopen and close via Escape
      fireEvent.click(toggle);
      expect(screen.getByTestId('mobile-settings-menu')).toBeDefined();
      fireEvent.keyDown(toggle, { key: 'Escape' });
      expect(screen.queryByTestId('mobile-settings-menu')).toBeNull();
    });

    it('switches Warm Light and Warm Dark themes cleanly in Appearance without storing secrets', () => {
      renderSettingsShell({}, { initialPath: '/settings?section=appearance' });

      const lightBtn = screen.getByTestId('appearance-theme-light');
      const darkBtn = screen.getByTestId('appearance-theme-dark');

      fireEvent.click(darkBtn);
      expect(darkBtn.getAttribute('aria-pressed')).toBe('true');
      expect(lightBtn.getAttribute('aria-pressed')).toBe('false');
      expect(document.documentElement.dataset.theme).toBe('dark');
      expect(localStorage.getItem('giga-theme')).toBe('dark');
      expect(screen.getByTestId('appearance-active-theme-badge').textContent).toContain('Dark');

      fireEvent.click(lightBtn);
      expect(lightBtn.getAttribute('aria-pressed')).toBe('true');
      expect(document.documentElement.dataset.theme).toBe('light');
      expect(localStorage.getItem('giga-theme')).toBe('light');
    });

    it('exposes Account settings and AI Providers & Keys links in Layout account menu', async () => {
      renderSettingsShell({}, { initialPath: '/settings', withLayout: true });

      const accountButtons = await screen.findAllByRole('button', { name: 'Account menu' });
      fireEvent.click(accountButtons[0]!);

      const accountSettingsLink = await screen.findByRole('button', { name: 'Account settings' });
      expect(screen.getByRole('button', { name: 'AI Providers & Keys' })).toBeDefined();

      fireEvent.click(accountSettingsLink);
      await waitFor(() => {
        expect(screen.getByTestId('settings-panel-account')).toBeDefined();
        expect(screen.getByTestId('path-probe').textContent).toBe('/settings?section=account');
      });
    });
  });

  describe('Voluntary Logout, Session Expiry (401), Auth Recovery & No Auto-Replay', () => {
    it('does not let a late Chat history response replace Settings navigation', async () => {
      type HistoryResponse = Awaited<ReturnType<typeof mockDataAdapter.listConversations>>;
      let resolveHistory!: (value: HistoryResponse) => void;
      const historyRequest = new Promise<HistoryResponse>(resolve => {
        resolveHistory = resolve;
      });
      const listSpy = vi.spyOn(mockDataAdapter, 'listConversations').mockReturnValue(historyRequest);
      const LeaveChat = () => {
        const { navigate } = useRouter();
        return <button onClick={() => navigate('/settings?section=account')}>Open account settings</button>;
      };
      render(
        <ThemeProvider>
          <ApiModeProvider initialMode="mock">
            <AuthProvider>
              <RouterProvider initialPath="/chat">
                <AppRoutes />
                <LeaveChat />
                <PathProbe />
              </RouterProvider>
            </AuthProvider>
          </ApiModeProvider>
        </ThemeProvider>
      );
      await waitFor(() => expect(listSpy).toHaveBeenCalled());
      fireEvent.click(screen.getByRole('button', { name: 'Open account settings' }));
      await waitFor(() => expect(screen.getByTestId('settings-panel-account')).toBeDefined());
      await act(async () => {
        resolveHistory({
          items: [{ id: 'late-history', title: 'Old chat', createdAt: '2026-12-05T00:00:00Z', updatedAt: '2026-12-05T00:00:00Z' }],
          nextCursor: null,
        });
        await historyRequest;
      });
      expect(screen.getByTestId('path-probe').textContent).toBe('/settings?section=account');
      expect(window.location.pathname + window.location.search).toBe('/settings?section=account');
      expect(screen.getByTestId('settings-panel-account')).toBeDefined();
    });

    it('signs out voluntarily from Account settings without showing session-expired banner or retaining private returnTo', async () => {
      render(
        <ThemeProvider>
          <ApiModeProvider initialMode="mock">
            <AuthProvider>
              <RouterProvider initialPath="/settings?section=account">
                <AppRoutes />
                <PathProbe />
              </RouterProvider>
            </AuthProvider>
          </ApiModeProvider>
        </ThemeProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('settings-signout-btn')).toBeDefined();
      });

      // Open confirmation modal and cancel first
      fireEvent.click(screen.getByTestId('settings-signout-btn'));
      expect(screen.getByTestId('settings-signout-modal')).toBeDefined();
      fireEvent.click(screen.getByTestId('settings-signout-cancel'));
      expect(screen.queryByTestId('settings-signout-modal')).toBeNull();

      // Confirm sign-out
      fireEvent.click(screen.getByTestId('settings-signout-btn'));
      fireEvent.click(screen.getByTestId('settings-signout-confirm'));

      await waitFor(() => {
        expect(screen.getByTestId('path-probe').textContent).toBe('/login');
      });
      // Voluntary logout must not display a false "session expired" alert or retain prior user's returnTo
      expect(screen.queryByTestId('login-session-expired-alert')).toBeNull();
      expect(window.history.state?.returnTo).toBeUndefined();

      // Re-signing in uses explicit credentials; there is no prefilled Demo login.
      fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: MOCK_USER.email } });
      fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'synthetic-password' } });
      fireEvent.click(screen.getByRole('button', { name: /Sign In to Workspace/i }));
      await waitFor(() => {
        expect(screen.getByTestId('path-probe').textContent).toBe('/chat');
      });
    });

    it('recovers from HTTP 401 session expiry on Settings, preserves safe section target, strips untrusted query params, and NEVER auto-replays interrupted mutations', async () => {
      let authenticated = true;
      let preferencePutCount = 0;

      const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = (init?.method || 'GET').toUpperCase();

        if (url.includes('/api/v1/auth/me')) {
          if (!authenticated) {
            return new Response(JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Session expired' } }), {
              status: 401,
              headers: { 'content-type': 'application/json' },
            });
          }
          return new Response(JSON.stringify({ user: MOCK_USER }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        }

        if (url.includes('/api/v1/auth/login') && method === 'POST') {
          authenticated = true;
          return new Response(JSON.stringify({ user: MOCK_USER }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        }

        if (url.includes('/api/v1/me/provider-credentials') && method === 'GET') {
          return new Response(JSON.stringify({ items: [VALID_CREDENTIAL] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        }

        if (url.includes('/api/v1/me/chat-credential-preference') && method === 'GET') {
          return new Response(JSON.stringify({ mode: 'platform', credentialId: null }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        }

        if (url.includes('/api/v1/me/chat-usage') && method === 'GET') {
          return new Response(JSON.stringify(SAMPLE_USAGE_AVAILABLE), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        }

        if (url.includes('/api/v1/me/chat-credential-preference') && method === 'PUT') {
          preferencePutCount += 1;
          authenticated = false;
          return new Response(JSON.stringify({ error: { code: 'SESSION_EXPIRED', message: 'Session expired' } }), {
            status: 401,
            headers: { 'content-type': 'application/json' },
          });
        }

        return new Response(JSON.stringify({ items: [], nextCursor: null }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      });

      vi.stubGlobal('fetch', fetchMock);

      // Start with an untrusted extra query parameter alongside valid section to verify sanitization
      render(
        <ThemeProvider>
          <ApiModeProvider initialMode="real">
            <AuthProvider>
              <RouterProvider initialPath="/settings?section=providers&apiKey=AIzaSyShouldBeStripped999">
                <AppRoutes />
                <PathProbe />
              </RouterProvider>
            </AuthProvider>
          </ApiModeProvider>
        </ThemeProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('radio-mode-byok')).toBeDefined();
      });

      // Trigger state-changing PUT that returns HTTP 401
      fireEvent.click(screen.getByTestId('radio-mode-byok'));

      await waitFor(() => {
        expect(screen.getByTestId('path-probe').textContent).toBe('/login');
      });

      // Login screen shows explicit session-expired / no-auto-replay alert
      const expiredAlert = screen.getByTestId('login-session-expired-alert');
      expect(expiredAlert.textContent).toMatch(/not replayed automatically/i);

      // Untrusted query parameter was stripped from returnTo history state
      expect(window.history.state?.returnTo).toBe('/settings?section=providers');
      expect(JSON.stringify(window.history.state)).not.toContain('AIzaSyShouldBeStripped999');

      // Re-authenticate on LoginView
      fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: MOCK_USER.email } });
      fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: 'RecoveredPass123!' } });
      fireEvent.click(screen.getByRole('button', { name: /Sign In to Workspace/i }));

      // Safely returns to Settings providers section
      await waitFor(() => {
        expect(screen.getByTestId('path-probe').textContent).toBe('/settings?section=providers');
        expect(screen.getByTestId('gemini-provider-card')).toBeDefined();
      });

      // Critical invariant: interrupted PUT was NEVER replayed automatically after recovery!
      expect(preferencePutCount).toBe(1);
    });

    it('SessionExpiredModal clears password on failure and restores session cleanly on valid submit', async () => {
      const loginSpy = vi
        .spyOn(realApiClient, 'login')
        .mockRejectedValueOnce(new ApiException(401, 'INVALID_CREDENTIALS', 'Invalid credentials'))
        .mockResolvedValueOnce({ user: MOCK_USER });
      vi.spyOn(realApiClient, 'getMe').mockResolvedValue({ user: MOCK_USER });

      render(
        <ApiModeProvider initialMode="real">
          <AuthProvider>
            <SessionExpiredModal />
          </AuthProvider>
        </ApiModeProvider>
      );

      await act(async () => {
        window.dispatchEvent(new Event('giga:session-expired'));
      });

      expect(await screen.findByTestId('session-expired-form')).toBeDefined();
      expect(screen.getByText(/never replayed automatically/i)).toBeDefined();

      const emailInput = screen.getByLabelText('Email') as HTMLInputElement;
      const passwordInput = screen.getByLabelText('Password') as HTMLInputElement;

      fireEvent.change(emailInput, { target: { value: MOCK_USER.email } });
      fireEvent.change(passwordInput, { target: { value: 'WrongPassword123!' } });
      fireEvent.click(screen.getByRole('button', { name: 'Restore Session' }));

      await waitFor(() => {
        expect(screen.getByText(/Incorrect credentials/i)).toBeDefined();
      });
      // Password must be cleared after failed attempt
      expect(passwordInput.value).toBe('');

      fireEvent.change(passwordInput, { target: { value: 'RightPassword123!' } });
      fireEvent.click(screen.getByRole('button', { name: 'Restore Session' }));

      await waitFor(() => {
        expect(screen.queryByTestId('session-expired-form')).toBeNull();
      });
      expect(loginSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('HTTP 403, HTTP 409 & Safe Failure Boundaries in Settings', () => {
    it('handles HTTP 403 on mode switch without issuing secondary reconciliation reads', async () => {
      vi.spyOn(realApiClient, 'getMe').mockResolvedValue({ user: MOCK_USER });
      vi.spyOn(realApiClient, 'getProviderCredentials').mockResolvedValue({ items: [VALID_CREDENTIAL] });
      vi.spyOn(realApiClient, 'getChatUsage').mockResolvedValue(SAMPLE_USAGE_AVAILABLE);
      const getPrefSpy = vi.spyOn(realApiClient, 'getChatCredentialPreference').mockResolvedValue({
        mode: 'platform',
        credentialId: null,
      });
      vi.spyOn(realApiClient, 'setChatCredentialPreference').mockRejectedValue(
        new ApiException(403, 'CSRF_MISMATCH', 'Origin check failed')
      );

      renderSettingsShell({}, { initialPath: '/settings', initialMode: 'real' });

      await waitFor(() => {
        expect(screen.getByTestId('radio-mode-byok')).toBeDefined();
      });
      expect(getPrefSpy).toHaveBeenCalledTimes(1);

      fireEvent.click(screen.getByTestId('radio-mode-byok'));

      await waitFor(() => {
        expect(screen.getByTestId('settings-error-banner')).toBeDefined();
      });
      expect(screen.getByTestId('settings-error-banner').textContent).toMatch(/Permission Denied \(HTTP 403\)/i);
      // No secondary read after 403
      expect(getPrefSpy).toHaveBeenCalledTimes(1);
    });

    it('handles HTTP 409 conflict on mode switch and offers Refresh Settings recovery', async () => {
      vi.spyOn(realApiClient, 'getMe').mockResolvedValue({ user: MOCK_USER });
      vi.spyOn(realApiClient, 'getChatUsage').mockResolvedValue(SAMPLE_USAGE_AVAILABLE);
      const getCredsSpy = vi.spyOn(realApiClient, 'getProviderCredentials').mockResolvedValue({
        items: [VALID_CREDENTIAL],
      });
      const getPrefSpy = vi
        .spyOn(realApiClient, 'getChatCredentialPreference')
        .mockResolvedValueOnce({ mode: 'platform', credentialId: null })
        .mockResolvedValueOnce({ mode: 'byok', credentialId: VALID_CREDENTIAL.id });
      vi.spyOn(realApiClient, 'setChatCredentialPreference').mockRejectedValueOnce(
        new ApiException(409, 'CONFLICT', 'Concurrent preference update')
      );

      renderSettingsShell({}, { initialPath: '/settings', initialMode: 'real' });

      await waitFor(() => {
        expect(screen.getByTestId('radio-mode-byok')).toBeDefined();
      });

      fireEvent.click(screen.getByTestId('radio-mode-byok'));

      await waitFor(() => {
        expect(screen.getByTestId('settings-conflict-refresh-btn')).toBeDefined();
      });
      expect(screen.getByTestId('settings-error-banner').textContent).toMatch(/HTTP 409/i);
      // Did not silently reconcile before user clicks Refresh Settings
      expect(getPrefSpy).toHaveBeenCalledTimes(1);

      fireEvent.click(screen.getByTestId('settings-conflict-refresh-btn'));

      await waitFor(() => {
        expect((screen.getByTestId('radio-mode-byok') as HTMLInputElement).checked).toBe(true);
      });
      expect(getCredsSpy).toHaveBeenCalledTimes(2);
      expect(getPrefSpy).toHaveBeenCalledTimes(2);
    });

    it('does not issue secondary getProviderCredentials after 401/403 on credential validation', async () => {
      vi.spyOn(realApiClient, 'getMe').mockResolvedValue({ user: MOCK_USER });
      vi.spyOn(realApiClient, 'getChatUsage').mockResolvedValue(SAMPLE_USAGE_AVAILABLE);
      const getCredsSpy = vi.spyOn(realApiClient, 'getProviderCredentials').mockResolvedValue({
        items: [VALID_CREDENTIAL],
      });
      vi.spyOn(realApiClient, 'getChatCredentialPreference').mockResolvedValue({
        mode: 'platform',
        credentialId: null,
      });
      vi.spyOn(realApiClient, 'validateProviderCredential').mockRejectedValueOnce(
        new ApiException(403, 'FORBIDDEN', 'Forbidden')
      );

      renderSettingsShell({}, { initialPath: '/settings', initialMode: 'real' });

      await waitFor(() => {
        expect(screen.getByTestId('validate-key-btn')).toBeDefined();
      });
      expect(getCredsSpy).toHaveBeenCalledTimes(1);

      fireEvent.click(screen.getByTestId('validate-key-btn'));

      await waitFor(() => {
        expect(screen.getByTestId('validation-feedback-alert')).toBeDefined();
      });
      expect(screen.getByTestId('validation-feedback-alert').textContent).toMatch(/HTTP 403/i);
      expect(getCredsSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('Giga Key Usage Integration (Merged 17T-93 GET /api/v1/me/chat-usage)', () => {
    it('loads authenticated GET /api/v1/me/chat-usage in Real mode, strips unknown fields, and never shows Demo fixture badge', async () => {
      const fetchSpy = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('/api/v1/auth/me')) {
          return new Response(JSON.stringify({ user: MOCK_USER }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        }
        if (url.includes('/api/v1/me/provider-credentials')) {
          return new Response(JSON.stringify({ items: [VALID_CREDENTIAL] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        }
        if (url.includes('/api/v1/me/chat-credential-preference')) {
          return new Response(JSON.stringify({ mode: 'platform', credentialId: null }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        }
        if (url.includes('/api/v1/me/chat-usage')) {
          expect(init?.credentials).toBe('include');
          return new Response(
            JSON.stringify({
              ...SAMPLE_USAGE_AVAILABLE,
              leakedSecret: 'AIzaSyMustNotLeakFromUsage999',
            }),
            {
              status: 200,
              headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
            }
          );
        }
        throw new Error(`Unexpected endpoint call: ${url}`);
      });
      vi.stubGlobal('fetch', fetchSpy);

      renderSettingsShell({}, { initialPath: '/settings', initialMode: 'real' });

      await waitFor(() => {
        expect(screen.getByTestId('usage-ready-state')).toBeDefined();
      });
      expect(screen.queryByTestId('usage-demo-badge')).toBeNull();
      expect(screen.queryByTestId('usage-pending-backend-state')).toBeNull();
      expect(screen.getByTestId('usage-platform-counts').textContent).toContain('7 / 20 used');
      expect(screen.getByTestId('usage-byok-counts').textContent).toContain('4 admitted requests today');
      expect(screen.getByTestId('usage-reset-time').textContent).toBe('2026-12-04 00:00 UTC');
      expect(document.body.innerHTML).not.toContain('AIzaSyMustNotLeakFromUsage999');

      const calledUrls = fetchSpy.mock.calls.map((call) => String(call[0]));
      expect(calledUrls.some((url) => url.includes('/api/v1/me/chat-usage'))).toBe(true);
    });

    it('fails closed on malformed Real GET /api/v1/me/chat-usage response and retries cleanly from HTTP 503', async () => {
      let usageCall = 0;
      const fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/api/v1/auth/me')) {
          return new Response(JSON.stringify({ user: MOCK_USER }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        }
        if (url.includes('/api/v1/me/provider-credentials')) {
          return new Response(JSON.stringify({ items: [VALID_CREDENTIAL] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        }
        if (url.includes('/api/v1/me/chat-credential-preference')) {
          return new Response(JSON.stringify({ mode: 'platform', credentialId: null }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        }
        if (url.includes('/api/v1/me/chat-usage')) {
          usageCall += 1;
          if (usageCall === 1) {
            return new Response(JSON.stringify({ error: { code: 'SERVICE_UNAVAILABLE', message: 'Policy mismatch' } }), {
              status: 503,
              headers: { 'content-type': 'application/json' },
            });
          }
          if (usageCall === 2) {
            return new Response(JSON.stringify({ bad: 'payload' }), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            });
          }
          return new Response(JSON.stringify(SAMPLE_USAGE_AVAILABLE), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        }
        throw new Error(`Unexpected endpoint call: ${url}`);
      });
      vi.stubGlobal('fetch', fetchSpy);

      renderSettingsShell({}, { initialPath: '/settings', initialMode: 'real' });

      // 1. 503 -> retryable error, never falls back to Demo fixture
      await waitFor(() => {
        expect(screen.getByTestId('usage-retry-btn')).toBeDefined();
      });
      expect(screen.getByTestId('usage-error-state').textContent).toMatch(/HTTP 503/i);
      expect(screen.queryByTestId('usage-demo-badge')).toBeNull();

      // 2. Malformed 200 DTO -> rejected as INVALID_RESPONSE (502), retryable, never falls back to Demo fixture
      fireEvent.click(screen.getByTestId('usage-retry-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('usage-error-state').textContent).toMatch(/invalid response/i);
      });
      expect(screen.queryByTestId('usage-demo-badge')).toBeNull();

      // 3. Valid 200 -> recovers cleanly to real usage
      fireEvent.click(screen.getByTestId('usage-retry-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('usage-ready-state')).toBeDefined();
      });
      expect(usageCall).toBe(3);
    });

    it('fences stale Account A GET /api/v1/me/chat-usage responses across logout/login so Account B is never contaminated', async () => {
      let resolveAccountAUsage!: (response: Response) => void;
      const pendingAccountAUsage = new Promise<Response>((resolve) => {
        resolveAccountAUsage = resolve;
      });
      let usageCalls = 0;

      const fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/api/v1/me/chat-usage')) {
          usageCalls += 1;
          if (usageCalls === 1) return pendingAccountAUsage;
          return new Response(
            JSON.stringify({
              ...SAMPLE_USAGE_AVAILABLE,
              platform: { availability: 'available', limit: 20, used: 1, remaining: 19 },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
          );
        }
        if (url.includes('/api/v1/auth/logout')) {
          return new Response(null, { status: 204 });
        }
        return new Response(JSON.stringify({ user: MOCK_USER }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      });
      vi.stubGlobal('fetch', fetchSpy);

      const accountARequest = realApiClient.getChatUsage();
      await realApiClient.logout();

      // Now Account A's delayed usage response arrives after session generation advanced
      resolveAccountAUsage(
        new Response(
          JSON.stringify({
            ...SAMPLE_USAGE_AVAILABLE,
            platform: { availability: 'user_quota_exhausted', limit: 20, used: 20, remaining: 0 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      );

      await expect(accountARequest).rejects.toMatchObject({ status: 401, code: 'SESSION_EXPIRED' });

      // Account B's fresh request resolves cleanly with Account B's counts (1 / 20)
      const accountBUsage = await realApiClient.getChatUsage();
      expect(accountBUsage.platform.used).toBe(1);
      expect(accountBUsage.platform.remaining).toBe(19);
    });

    it('renders authenticated usage without a fixture-mode badge', async () => {
      renderSettingsShell({}, { initialPath: '/settings', initialMode: 'mock' });

      await waitFor(() => {
        expect(screen.getByTestId('usage-ready-state')).toBeDefined();
      });
      expect(screen.queryByTestId('usage-demo-badge')).toBeNull();
      expect(screen.getByTestId('usage-platform-availability-badge').textContent).toContain('Available');
      expect(screen.getByTestId('usage-reset-time').textContent).toMatch(/UTC$/);
    });

    it('renders contract-fixture usage states: available, user/platform quota exhausted, unavailable null counters, and legacy omitted demoProviderBudget', async () => {
      vi.spyOn(realApiClient, 'getMe').mockResolvedValue({ user: MOCK_USER });
      vi.spyOn(realApiClient, 'getProviderCredentials').mockResolvedValue({ items: [VALID_CREDENTIAL] });
      vi.spyOn(realApiClient, 'getChatCredentialPreference').mockResolvedValue({
        mode: 'platform',
        credentialId: null,
      });

      // 1. Available with demoProviderBudget
      const first = renderSettingsShell(
        { usageLoader: async () => SAMPLE_USAGE_AVAILABLE },
        { initialPath: '/settings', initialMode: 'real' }
      );
      await waitFor(() => {
        expect(screen.getByTestId('usage-ready-state')).toBeDefined();
      });
      expect(screen.queryByTestId('usage-demo-badge')).toBeNull();
      expect(screen.getByTestId('usage-platform-counts').textContent).toContain('7 / 20 used');
      expect(screen.getByTestId('usage-platform-counts').textContent).toContain('13 remaining');
      expect(screen.getByTestId('usage-byok-counts').textContent).toContain('4 admitted requests today');
      expect(screen.getByTestId('usage-demo-budget-counts').textContent).toContain('6 / 20 used');
      expect(screen.getByTestId('usage-demo-budget-counts').textContent).toContain('4096 / 20480 reserved');
      expect(screen.getByTestId('usage-reset-time').textContent).toBe('2026-12-04 00:00 UTC');
      first.unmount();

      // 2. Exhausted platform user quota + unavailable demoProviderBudget (null counters must NOT render as 0)
      const second = renderSettingsShell(
        {
          usageLoader: async () => ({
            ...SAMPLE_USAGE_AVAILABLE,
            platform: { availability: 'user_quota_exhausted', limit: 20, used: 20, remaining: 0 },
            demoProviderBudget: {
              availability: 'unavailable',
              providerCalls: { limit: 20, used: null, remaining: null },
              outputTokens: { limit: 20480, reserved: null, remaining: null },
              maxOutputTokensPerAttempt: 1024,
            },
          }),
        },
        { initialPath: '/settings', initialMode: 'real' }
      );
      await waitFor(() => {
        expect(screen.getByTestId('usage-platform-availability-badge').textContent).toContain('User quota exhausted');
      });
      expect(screen.getByTestId('usage-demo-budget-badge').textContent).toContain('Unavailable');
      expect(screen.getByTestId('usage-demo-budget-unavailable')).toBeDefined();
      expect(screen.queryByTestId('usage-demo-budget-counts')).toBeNull();
      second.unmount();

      // 3. Exhausted demoProviderBudget + legacy platform_quota_exhausted
      const third = renderSettingsShell(
        {
          usageLoader: async () => ({
            ...SAMPLE_USAGE_AVAILABLE,
            platform: { availability: 'platform_quota_exhausted', limit: 20, used: 10, remaining: 10 },
            demoProviderBudget: {
              availability: 'exhausted',
              providerCalls: { limit: 20, used: 20, remaining: 0 },
              outputTokens: { limit: 20480, reserved: 20480, remaining: 0 },
              maxOutputTokensPerAttempt: 1024,
            },
          }),
        },
        { initialPath: '/settings', initialMode: 'real' }
      );
      await waitFor(() => {
        expect(screen.getByTestId('usage-platform-availability-badge').textContent).toContain('Platform quota exhausted');
      });
      expect(screen.getByTestId('usage-demo-budget-exhausted-alert')).toBeDefined();
      third.unmount();

      // 4. Legacy response omitting demoProviderBudget + not_configured platform state
      const { demoProviderBudget: _omitted, ...legacyPayload } = SAMPLE_USAGE_AVAILABLE;
      const fourth = renderSettingsShell(
        {
          usageLoader: async () => ({
            ...legacyPayload,
            platform: { availability: 'not_configured', limit: 0, used: 0, remaining: 0 },
          }),
        },
        { initialPath: '/settings', initialMode: 'real' }
      );
      await waitFor(() => {
        expect(screen.getByTestId('usage-platform-availability-badge').textContent).toContain('Not configured');
      });
      expect(screen.queryByTestId('usage-demo-budget-section')).toBeNull();
      fourth.unmount();
    });

    it('recovers from Personalization initial load failure via Retry and renders HTTP 403 cleanly', async () => {
      vi.spyOn(realApiClient, 'getMe').mockResolvedValue({ user: MOCK_USER });
      vi.spyOn(realApiClient, 'getProviderCredentials').mockResolvedValue({ items: [] });
      vi.spyOn(realApiClient, 'getChatCredentialPreference').mockResolvedValue({
        mode: 'platform',
        credentialId: null,
      });
      const getPrefsSpy = vi
        .spyOn(realApiClient, 'getPreferences')
        .mockRejectedValueOnce(new ApiException(403, 'FORBIDDEN', 'Origin mismatch'))
        .mockResolvedValueOnce({
          preferences: {
            revision: 2,
            preferredLanguage: 'vi',
            responseLength: 'concise',
            responseStyle: 'technical',
            customInstructions: 'Keep diffs minimal.',
          },
        });

      renderSettingsShell({}, { initialPath: '/settings?section=personalization', initialMode: 'real' });

      await waitFor(() => {
        expect(screen.getByTestId('personalization-load-error')).toBeDefined();
      });
      expect(screen.getByTestId('personalization-load-error').textContent).toMatch(/HTTP 403/i);

      fireEvent.click(screen.getByTestId('personalization-retry-btn'));

      await waitFor(() => {
        expect(screen.getByTestId('personalization-view')).toBeDefined();
      });
      expect(screen.getByTestId('pref-length-concise').getAttribute('aria-pressed')).toBe('true');
      expect(getPrefsSpy).toHaveBeenCalledTimes(2);
    });

    it('renders actionable usage errors for 401 session expiry, 429 concurrency/quota, and retryable 503 service unavailable', async () => {
      vi.spyOn(realApiClient, 'getMe').mockResolvedValue({ user: MOCK_USER });
      vi.spyOn(realApiClient, 'getProviderCredentials').mockResolvedValue({ items: [VALID_CREDENTIAL] });
      vi.spyOn(realApiClient, 'getChatCredentialPreference').mockResolvedValue({
        mode: 'platform',
        credentialId: null,
      });

      // 1. 401 session expired -> Sign in again action
      const unauthorizedMount = renderSettingsShell(
        {
          usageLoader: async () => {
            throw new ApiException(401, 'UNAUTHORIZED', 'Session expired');
          },
        },
        { initialPath: '/settings', initialMode: 'real' }
      );
      await waitFor(() => {
        expect(screen.getByTestId('usage-reauth-btn')).toBeDefined();
      });
      unauthorizedMount.unmount();

      // 2. 429 concurrency limit
      const concurrencyMount = renderSettingsShell(
        {
          usageLoader: async () => {
            throw new ApiException(429, 'CHAT_CONCURRENCY_LIMIT', 'Too many concurrent generations');
          },
        },
        { initialPath: '/settings', initialMode: 'real' }
      );
      await waitFor(() => {
        expect(screen.getByTestId('usage-error-state').textContent).toMatch(/Concurrency Limit Reached/i);
      });
      concurrencyMount.unmount();

      // 3. 503 service unavailable -> retryable -> recovers to ready
      let attempts = 0;
      const retryMount = renderSettingsShell(
        {
          usageLoader: async () => {
            attempts += 1;
            if (attempts === 1) {
              throw new ApiException(503, 'SERVICE_UNAVAILABLE', 'Policy storage unavailable');
            }
            return SAMPLE_USAGE_AVAILABLE;
          },
        },
        { initialPath: '/settings', initialMode: 'real' }
      );

      await waitFor(() => {
        expect(screen.getByTestId('usage-retry-btn')).toBeDefined();
      });
      expect(screen.getByTestId('usage-error-state').textContent).toMatch(/HTTP 503/i);

      fireEvent.click(screen.getByTestId('usage-retry-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('usage-ready-state')).toBeDefined();
      });
      expect(attempts).toBe(2);
      retryMount.unmount();
    });

    it('strictly projects ChatUsageResponse, strips unknown fields, and rejects malformed DTOs', () => {
      const projected = projectChatUsageResponse({
        ...SAMPLE_USAGE_AVAILABLE,
        secretKey: 'AIzaSyMustBeDropped123456',
        internalNote: 'private',
      });
      expect(projected).not.toBeNull();
      expect('secretKey' in (projected as unknown as Record<string, unknown>)).toBe(false);
      expect('internalNote' in (projected as unknown as Record<string, unknown>)).toBe(false);

      // Invalid counters / tampered caps / invalid resetAt must be rejected
      expect(
        projectChatUsageResponse({
          ...SAMPLE_USAGE_AVAILABLE,
          platform: { ...SAMPLE_USAGE_AVAILABLE.platform, used: -1 },
        })
      ).toBeNull();
      expect(
        projectChatUsageResponse({
          ...SAMPLE_USAGE_AVAILABLE,
          resetAt: 'not-a-date',
        })
      ).toBeNull();
      expect(
        projectChatUsageResponse({
          ...SAMPLE_USAGE_AVAILABLE,
          demoProviderBudget: {
            ...SAMPLE_USAGE_AVAILABLE.demoProviderBudget,
            maxOutputTokensPerAttempt: 999999,
          },
        })
      ).toBeNull();

      expect(formatUtcResetTimestamp('2026-12-04T00:00:00.000Z')).toBe('2026-12-04 00:00 UTC');
    });

    it('classifies all canonical Settings / BYOK / Quota error codes deterministically', () => {
      expect(classifySettingsApiError(new ApiException(401, 'UNAUTHORIZED', 'Expired')).category).toBe('session_expired');
      expect(classifySettingsApiError(new ApiException(403, 'FORBIDDEN', 'Denied')).category).toBe('forbidden');
      expect(classifySettingsApiError(new ApiException(409, 'CONFLICT', 'Stale')).category).toBe('conflict');
      expect(classifySettingsApiError(new ApiException(429, 'CHAT_USER_QUOTA_EXHAUSTED', 'User cap')).category).toBe('quota_exceeded');
      expect(classifySettingsApiError(new ApiException(429, 'CHAT_PLATFORM_QUOTA_EXHAUSTED', 'Platform cap')).category).toBe('quota_exceeded');
      expect(classifySettingsApiError(new ApiException(429, 'CHAT_CONCURRENCY_LIMIT', 'Busy')).category).toBe('concurrency_limit');
      expect(classifySettingsApiError(new ApiException(429, 'RATE_LIMITED', 'Slow down')).category).toBe('rate_limited');
      expect(classifySettingsApiError(new ApiException(503, 'SERVICE_UNAVAILABLE', 'Down')).category).toBe('service_unavailable');
      expect(classifySettingsApiError(new ApiException(400, 'BYOK_CREDENTIAL_INVALID', 'Bad key')).category).toBe('invalid_credential');
    });

    it('maps 17T-93 Chat quota, concurrency, demo budget, and provider failure codes to clear UX guidance', () => {
      expect(describeChatError(new ApiException(429, 'CHAT_USER_QUOTA_EXHAUSTED', 'User cap'))).toMatch(/daily Giga Platform Key quota/i);
      expect(describeChatError(new ApiException(429, 'CHAT_PLATFORM_QUOTA_EXHAUSTED', 'Platform cap'))).toMatch(/shared daily Giga Platform Key quota/i);
      expect(describeChatError(new ApiException(429, 'CHAT_CONCURRENCY_LIMIT', 'Busy'))).toMatch(/concurrent generation limit/i);
      expect(describeChatError(new ApiException(429, 'DEMO_PROVIDER_BUDGET_EXHAUSTED', 'Demo cap'))).toMatch(/demo budget has been exhausted/i);
      expect(describeChatError(new ApiException(503, 'DEMO_PROVIDER_BUDGET_UNAVAILABLE', 'Paused'))).toMatch(/demo budget is currently unavailable/i);
      expect(describeChatError(new ApiException(502, 'PROVIDER_FAILURE', 'Upstream error'))).toMatch(/provider returned an invalid or rejected response/i);
    });
  });

  describe('BYOK Secret Non-Exposure Invariants Across Unified Shell', () => {
    it('never exposes plaintext Gemini API key in DOM, URL, history.state, localStorage, or sessionStorage across tab switches', async () => {
      const secretKey = 'AIzaSy17T60NeverLeakPlaintextSecret7777';
      renderSettingsShell({}, { initialPath: '/settings', initialMode: 'mock' });

      await waitFor(() => {
        expect(screen.getByTestId('empty-add-key-btn')).toBeDefined();
      });

      fireEvent.click(screen.getByTestId('empty-add-key-btn'));
      fireEvent.change(screen.getByTestId('gemini-api-key-input'), { target: { value: secretKey } });
      fireEvent.click(screen.getByTestId('submit-save-credential-btn'));

      await waitFor(() => {
        expect(screen.getByTestId('masked-credential-hint').textContent).toBe('••••7777');
      });

      // Visit every unified Settings section after saving key
      for (const tabId of ['tab-account', 'tab-personalization', 'tab-appearance', 'tab-ai-providers']) {
        fireEvent.click(screen.getByTestId(tabId));
        expect(document.body.innerHTML).not.toContain(secretKey);
        expect(window.location.href).not.toContain(secretKey);
        expect(JSON.stringify(window.history.state)).not.toContain(secretKey);
      }

      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)!;
        expect(localStorage.getItem(key)).not.toContain(secretKey);
      }
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i)!;
        expect(sessionStorage.getItem(key)).not.toContain(secretKey);
      }
    });
  });
});
