import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { RouterProvider, useRouter } from '../src/app/router.js';
import { AppErrorBoundary } from '../src/components/AppErrorBoundary.js';

afterEach(() => {
  window.history.replaceState({}, '', '/');
});

const RouteProbe: React.FC = () => {
  const { path, params } = useRouter();
  return (
    <>
      <span data-testid="route-path">{path}</span>
      <span data-testid="route-params">{JSON.stringify(params)}</span>
    </>
  );
};

describe('Router deep links and history', () => {
  it('loads a deep link and keeps fragments out of route params', () => {
    render(
      <RouterProvider initialPath="/chat/conversation-42?view=messages#latest">
        <RouteProbe />
      </RouterProvider>
    );

    expect(screen.getByTestId('route-path').textContent).toBe('/chat/conversation-42?view=messages');
    expect(screen.getByTestId('route-params').textContent).toBe('{"conversationId":"conversation-42"}');
    expect(window.location.hash).toBe('');
  });

  it('updates route state from browser history events', () => {
    render(<RouterProvider initialPath="/chat/first"><RouteProbe /></RouterProvider>);

    act(() => {
      window.history.pushState({}, '', '/skills');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });

    expect(screen.getByTestId('route-path').textContent).toBe('/skills');
  });

  it('keeps login return paths same-origin and strips query and fragment state', () => {
    const Controls: React.FC = () => {
      const { path, requireLogin, returnAfterLogin } = useRouter();
      return (
        <>
          <span data-testid="route-path">{path}</span>
          <button onClick={() => requireLogin('/settings?token=private#panel')}>Require login</button>
          <button onClick={() => requireLogin('//attacker.example/collect')}>Require login for external path</button>
          <button onClick={returnAfterLogin}>Return after login</button>
        </>
      );
    };

    render(<RouterProvider initialPath="/chat/current"><Controls /></RouterProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Require login' }));
    expect(window.location.pathname).toBe('/login');
    expect(window.history.state.returnTo).toBe('/settings');

    fireEvent.click(screen.getByRole('button', { name: 'Return after login' }));
    expect(screen.getByTestId('route-path').textContent).toBe('/settings');

    fireEvent.click(screen.getByRole('button', { name: 'Require login for external path' }));
    expect(window.history.state.returnTo).toBe('/chat');
    fireEvent.click(screen.getByRole('button', { name: 'Return after login' }));
    expect(screen.getByTestId('route-path').textContent).toBe('/chat');
  });

  it('does not route an external URL through client-side navigation', () => {
    const Controls: React.FC = () => {
      const { path, navigate } = useRouter();
      return (
        <>
          <span data-testid="route-path">{path}</span>
          <button onClick={() => navigate('https://attacker.example/chat/private')}>Navigate external</button>
        </>
      );
    };

    render(<RouterProvider initialPath="/chat/current"><Controls /></RouterProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Navigate external' }));

    expect(screen.getByTestId('route-path').textContent).toBe('/chat/current');
    expect(window.location.pathname).toBe('/chat/current');
  });
});

describe('AppErrorBoundary', () => {
  it('shows a generic recovery message and retries by remounting the failed view', () => {
    const IntermittentView: React.FC<{ shouldThrow: boolean }> = ({ shouldThrow }) => {
      if (shouldThrow) {
        throw new Error('sensitive implementation detail');
      }
      return <span>Recovered view</span>;
    };
    const Harness: React.FC = () => {
      const [shouldThrow, setShouldThrow] = useState(true);
      return (
        <AppErrorBoundary onRetry={() => setShouldThrow(false)}>
          <IntermittentView shouldThrow={shouldThrow} />
        </AppErrorBoundary>
      );
    };
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const preventWindowError = (event: ErrorEvent) => event.preventDefault();
    window.addEventListener('error', preventWindowError);

    try {
      render(<Harness />);
      expect(screen.getByRole('alert').textContent).toContain('This view could not be displayed');
      expect(screen.queryByText('sensitive implementation detail')).toBeNull();

      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
      expect(screen.getByText('Recovered view')).toBeDefined();
    } finally {
      window.removeEventListener('error', preventWindowError);
      consoleError.mockRestore();
    }
  });
});
