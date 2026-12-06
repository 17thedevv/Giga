import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from '../src/app/context/ThemeContext.js';
import { ApiModeProvider } from '../src/app/context/ApiModeContext.js';
import { AuthProvider } from '../src/app/context/AuthContext.js';
import { RouterProvider } from '../src/app/router.js';
import { AppRoutes } from '../src/app/App.js';
import { mockDataAdapter } from '../src/lib/api/mock-adapter.js';
import { realApiClient } from '../src/lib/api/client.js';

const mockUser = {
  id: 'usr_integration',
  email: 'integration@example.test',
  displayName: 'Integration Fixture',
};

function renderApp(mode: 'mock' | 'real', initialPath: string) {
  return render(
    <ThemeProvider>
      <ApiModeProvider initialMode={mode}>
        <AuthProvider>
          <RouterProvider initialPath={initialPath}>
            <AppRoutes />
          </RouterProvider>
        </AuthProvider>
      </ApiModeProvider>
    </ThemeProvider>,
  );
}

describe('17T-43 application composition', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    mockDataAdapter.setMockSession(mockUser);
  });

  afterEach(() => {
    mockDataAdapter.setMockSession(null);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('mounts the authenticated Chat route in isolated Mock mode without network access', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const realModels = vi.spyOn(realApiClient, 'listModels');
    const realConversations = vi.spyOn(realApiClient, 'listConversations');

    renderApp('mock', '/chat');

    expect(await screen.findByRole('textbox', { name: 'Message Giga' })).toBeDefined();
    expect(screen.getByText(/Chat interactions are powered by local fixtures/i)).toBeDefined();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(realModels).not.toHaveBeenCalled();
    expect(realConversations).not.toHaveBeenCalled();
  });

  it('routes an authenticated Real settings session to Login on 401 without Mock fallback', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes('/auth/me')) {
        return new Response(JSON.stringify({ user: mockUser }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Session expired' } }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      });
    });
    vi.stubGlobal('fetch', fetchMock);
    const mockMe = vi.spyOn(mockDataAdapter, 'getMe');
    const mockCredentials = vi.spyOn(mockDataAdapter, 'getProviderCredentials');

    renderApp('real', '/settings');

    expect(await screen.findByLabelText(/Email Address/i)).toBeDefined();
    await waitFor(() => expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/provider-credentials'))).toBe(true));
    expect(mockMe).not.toHaveBeenCalled();
    expect(mockCredentials).not.toHaveBeenCalled();
    expect(screen.queryByText(/Account Settings/i)).toBeNull();
  });
});
