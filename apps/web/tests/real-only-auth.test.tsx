import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from '../src/app/context/AuthContext.js';
import { RouterProvider } from '../src/app/router.js';
import { LoginView } from '../src/features/auth/LoginView.js';
import { ApiException, SESSION_EXPIRED_EVENT, advanceSessionGeneration, realApiClient } from '../src/lib/api/client.js';

const user = { id: 'synthetic-owner', email: 'owner@example.invalid', displayName: 'Test Owner' };
function SessionState() {
  const auth = useAuth();
  return <><span data-testid="owner">{auth.user?.id ?? 'anonymous'}</span><span data-testid="expired">{String(auth.sessionExpired)}</span></>;
}
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.removeItem('giga_api_mode');
  sessionStorage.removeItem('giga_mock_auth_active');
});

describe('Real-only authentication release boundary', () => {
  it('does not authorize an old mock session or mode preference when the backend rejects it', async () => {
    localStorage.setItem('giga_api_mode', 'mock');
    sessionStorage.setItem('giga_mock_auth_active', 'true');
    const getMe = vi.spyOn(realApiClient, 'getMe').mockRejectedValue(new ApiException(401, 'UNAUTHORIZED', 'Sign in'));
    render(<AuthProvider><SessionState /></AuthProvider>);
    await waitFor(() => expect(getMe).toHaveBeenCalledOnce());
    expect(screen.getByTestId('owner').textContent).toBe('anonymous');
  });

  it('renders an empty login form without Demo credentials or a mode switch', async () => {
    vi.spyOn(realApiClient, 'getMe').mockRejectedValue(new Error('Backend unavailable'));
    render(<AuthProvider><RouterProvider initialPath="/login"><LoginView /></RouterProvider></AuthProvider>);
    expect((screen.getByLabelText('Email Address') as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('');
    expect(screen.queryByRole('button', { name: /toggle.*mode|switch.*mode/i })).toBeNull();
    expect(screen.queryByText(/Demo Environment/)).toBeNull();
    await act(async () => {});
  });

  it('uses the HTTP client login and clears the session on an expiry event', async () => {
    vi.spyOn(realApiClient, 'getMe').mockRejectedValue(new ApiException(401, 'UNAUTHORIZED', 'Sign in'));
    const login = vi.spyOn(realApiClient, 'login').mockImplementation(async () => {
      advanceSessionGeneration();
      return { user };
    });
    render(<AuthProvider><RouterProvider initialPath="/login"><LoginView /><SessionState /></RouterProvider></AuthProvider>);
    await act(async () => {});
    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: user.email } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'synthetic-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In to Workspace' }));
    await waitFor(() => expect(screen.getByTestId('owner').textContent).toBe(user.id));
    expect(login).toHaveBeenCalledWith(user.email, 'synthetic-password');
    await act(async () => {
      advanceSessionGeneration();
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
    });
    expect(screen.getByTestId('owner').textContent).toBe('anonymous');
    expect(screen.getByTestId('expired').textContent).toBe('true');
  });

  it('ignores a delayed initial session response after invalidation', async () => {
    let resolveSession!: (response: { user: typeof user }) => void;
    vi.spyOn(realApiClient, 'getMe').mockReturnValue(new Promise(resolve => { resolveSession = resolve; }));
    render(<AuthProvider><SessionState /></AuthProvider>);
    await act(async () => {
      advanceSessionGeneration();
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
      resolveSession({ user });
    });
    expect(screen.getByTestId('owner').textContent).toBe('anonymous');
  });
});
