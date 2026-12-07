import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from '../src/app/context/ThemeContext.js';
import { AuthProvider } from '../src/app/context/AuthContext.js';
import { RouterProvider } from '../src/app/router.js';
import { AppRoutes } from '../src/app/App.js';
import { mockDataAdapter } from './fixtures/mock-adapter.js';
import { realApiClient } from '../src/lib/api/client.js';

const mockUser = {
  id: 'usr_integration',
  email: 'integration@example.test',
  displayName: 'Integration Fixture',
};

function renderApp(initialPath: string) {
  return render(
    <ThemeProvider>
        <AuthProvider>
          <RouterProvider initialPath={initialPath}>
            <AppRoutes />
          </RouterProvider>
        </AuthProvider>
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

  it('mounts authenticated Chat with explicit API-client fixtures and no source selector', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(realApiClient, 'getMe').mockResolvedValue({ user: mockUser });
    for (const method of ['listModels', 'listConversations', 'getConversation', 'getTurnVariants', 'listSkills'] as const) {
      vi.spyOn(realApiClient, method).mockImplementation((...args: any[]) => (mockDataAdapter[method] as any)(...args));
    }

    renderApp('/chat');

    expect(await screen.findByRole('textbox', { name: 'Message Giga' })).toBeDefined();
    expect(screen.queryByText(/Chat interactions are powered by local fixtures/i)).toBeNull();
    expect(document.querySelector('.g-mode')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(realApiClient.listModels).toHaveBeenCalled();
    expect(realApiClient.listConversations).toHaveBeenCalled();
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

    renderApp('/settings');

    expect(await screen.findByLabelText(/Email Address/i)).toBeDefined();
    await waitFor(() => expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/provider-credentials'))).toBe(true));
    expect(mockMe).not.toHaveBeenCalled();
    expect(mockCredentials).not.toHaveBeenCalled();
    expect(screen.queryByText(/Account Settings/i)).toBeNull();
  });
});
