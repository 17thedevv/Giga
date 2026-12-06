import React from 'react';
import { ThemeProvider } from './context/ThemeContext.js';
import { ApiModeProvider } from './context/ApiModeContext.js';
import { AuthProvider } from './context/AuthContext.js';
import { RouterProvider, useRouter } from './router.js';
import { Layout } from './Layout.js';
import { AuthGuard } from '../features/auth/AuthGuard.js';
import { LoginView } from '../features/auth/LoginView.js';
import { ChatView } from '../features/chat/ChatView.js';
import { AgentLauncherView } from '../features/agent/AgentLauncherView.js';
import { AgentRunView } from '../features/agent/AgentRunView.js';
import { SkillsView } from '../features/skills/SkillsView.js';
import { SettingsView } from '../features/settings/SettingsView.js';
import { Button } from '../components/Button.js';
import { AppErrorBoundary } from '../components/AppErrorBoundary.js';
import { cloudDemo } from './release-config.js';

export const AppRoutes: React.FC = () => {
  const { path, params, navigate } = useRouter();
  const route = path.split('?')[0].replace(/\/+$/, '') || '/';

  if (route === '/login') {
    return <LoginView />;
  }

  const isChat = route === '/' || route === '/chat' || Boolean(params.conversationId);
  const isAgent = route === '/agent' || route.startsWith('/agent/');
  const isAgentLauncher = route === '/agent' || Boolean(params.workspaceId);
  const isAgentRun = Boolean(params.runId);
  const isSkills = route === '/skills';
  const isPersonalization = route === '/personalization';
  const isSettings = route === '/settings';
  const agentUnavailable = cloudDemo && isAgent;
  const notFound = !isChat && !isSkills && !isPersonalization && !isSettings && !isAgentLauncher && !isAgentRun;

  return (
    <AuthGuard>
      <Layout>
        {isChat && <ChatView />}
        {!cloudDemo && isAgentRun && <AgentRunView />}
        {!cloudDemo && isAgentLauncher && <AgentLauncherView />}
        {isSkills && <SkillsView initialTab="skills" />}
        {isPersonalization && <SkillsView initialTab="personalization" />}
        {isSettings && <SettingsView />}
        {(agentUnavailable || notFound) && (
          <section className="g-route-notice">
            <h1>{agentUnavailable ? 'GigaAgent is unavailable in this deployment' : 'Page not found'}</h1>
            <Button onClick={() => navigate('/chat')}>Go to Chat</Button>
          </section>
        )}
      </Layout>
    </AuthGuard>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <ApiModeProvider>
        <AuthProvider>
          <RouterProvider>
            <RouteErrorBoundary />
          </RouterProvider>
        </AuthProvider>
      </ApiModeProvider>
    </ThemeProvider>
  );
};

const RouteErrorBoundary: React.FC = () => {
  const { path } = useRouter();
  return (
    <AppErrorBoundary key={path}>
      <AppRoutes />
    </AppErrorBoundary>
  );
};
