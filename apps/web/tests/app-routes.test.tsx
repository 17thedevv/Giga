import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RouterProvider } from '../src/app/router.js';
import { AppRoutes } from '../src/app/App.js';

vi.mock('../src/app/Layout.js', () => ({
  Layout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('../src/features/auth/AuthGuard.js', () => ({
  AuthGuard: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('../src/features/chat/ChatView.js', () => ({ ChatView: () => <div>Chat home view</div> }));
vi.mock('../src/features/agent/AgentLauncherView.js', () => ({ AgentLauncherView: () => <div>Agent launcher</div> }));
vi.mock('../src/features/agent/AgentRunView.js', () => ({ AgentRunView: () => <div>Agent run</div> }));
vi.mock('../src/features/skills/SkillsView.js', () => ({ SkillsView: () => <div>Skills view</div> }));
vi.mock('../src/features/settings/SettingsView.js', () => ({ SettingsView: () => <div>Settings view</div> }));

describe('AppRoutes', () => {
  it('keeps the root path as the default Chat route', () => {
    render(<RouterProvider initialPath="/"><AppRoutes /></RouterProvider>);

    expect(screen.getByText('Chat home view')).toBeDefined();
    expect(screen.queryByText('Page not found')).toBeNull();
  });

  it('renders Not Found for unknown paths and malformed encoded IDs', () => {
    const { rerender } = render(<RouterProvider key="unknown" initialPath="/unknown"><AppRoutes /></RouterProvider>);
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeDefined();
    expect(screen.queryByText('Chat home view')).toBeNull();

    rerender(<RouterProvider key="malformed" initialPath="/chat/%E0%A4%A"><AppRoutes /></RouterProvider>);
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeDefined();
    expect(screen.queryByText('Chat home view')).toBeNull();
  });
});
