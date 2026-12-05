import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from './router.js';
import { useAuth } from './context/AuthContext.js';
import { useApiMode } from './context/ApiModeContext.js';
import { useTheme } from './context/ThemeContext.js';
import { GigaLogo } from '../components/GigaLogo.js';
import { ChatIcon, AgentIcon, WorkflowIcon, SettingsIcon, MenuIcon, XIcon, SunIcon, MoonIcon } from '../components/Icons.js';
import { Button } from '../components/Button.js';
import { Modal } from '../components/Modal.js';
import { cloudDemo } from './release-config.js';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { path, navigate } = useRouter();
  const { user, logout } = useAuth();
  const { mode, toggleMode } = useApiMode();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const accountPanel = useRef<HTMLDivElement>(null);
  const accountTrigger = useRef<HTMLButtonElement>(null);
  const signingOut = useRef(false);
  const [signingOutState, setSigningOutState] = useState(false);
  const items = [
    { path: '/chat', label: 'AI Chat', icon: ChatIcon },
    ...(!cloudDemo ? [{ path: '/agent', label: 'Coding Agent Workspace', icon: AgentIcon }] : []),
    { path: '/skills', label: 'Skills & Personalization', icon: WorkflowIcon, test: 'nav-skills' },
    { path: '/settings', label: 'Settings & AI Providers', icon: SettingsIcon, test: 'nav-settings' },
  ];
  const go = (destination: string) => { navigate(destination); setMenuOpen(false); setAccountOpen(false); };
  const themeLabel = `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`;
  useEffect(() => {
    if (!accountOpen) return;
    accountPanel.current?.querySelector('button')?.focus();
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !accountPanel.current?.contains(event.target) && !accountTrigger.current?.contains(event.target)) {
        setAccountOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setAccountOpen(false);
      accountTrigger.current?.focus();
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [accountOpen]);
  const avatar = user && (
    <button ref={accountTrigger} className="g-avatar" aria-label="Account menu" aria-expanded={accountOpen}
      aria-controls="g-account-panel" onClick={() => { setMenuOpen(false); setAccountOpen(open => !open); }}>
      {user.displayName.charAt(0).toUpperCase()}
    </button>
  );
  const closeSignOut = () => {
    if (signingOut.current) return;
    setConfirmSignOut(false);
    accountTrigger.current?.focus();
  };
  const signOut = async () => {
    if (signingOut.current) return;
    signingOut.current = true;
    setSigningOutState(true);
    try {
      await logout();
      setConfirmSignOut(false);
      // Voluntary sign-out returns cleanly to /login without retaining a prior user's returnTo route.
      navigate('/login', true);
    } finally {
      signingOut.current = false;
      setSigningOutState(false);
    }
  };
  return (
    <div className="g-shell">
      <aside className="g-rail desktop-nav" aria-label="Workspace navigation">
        <button className="g-rail-brand" aria-label="Giga Home" onClick={() => go('/chat')}><GigaLogo variant="mark" width={32} /></button>
        <nav>{items.map(item => <button key={item.path} className="g-rail-link" title={item.label} aria-label={item.label} data-testid={item.test}
          aria-current={path.startsWith(item.path) || item.path === '/skills' && path.startsWith('/personalization') ? 'page' : undefined}
          onClick={() => go(item.path)}><item.icon size={21} /><span>{item.path === '/chat' ? 'Chat' : item.path === '/agent' ? 'Agent' : item.path === '/skills' ? 'Skills' : 'Settings'}</span></button>)}</nav>
        <div className="g-rail-footer">
          <button className="g-iconbtn" onClick={toggleTheme} title={themeLabel} aria-label={themeLabel}>{theme === 'dark' ? <SunIcon size={19} /> : <MoonIcon size={19} />}</button>
          {!cloudDemo && <button className={`g-mode g-mode--${mode}`} onClick={toggleMode} title={`Active: ${mode.toUpperCase()} mode. Click to toggle.`}>{mode.toUpperCase()}</button>}
          {avatar}
        </div>
      </aside>
      <div className="g-shell-body">
        <header className="mobile-header g-mobile-header">
          <button className="g-iconbtn" aria-label="Toggle navigation drawer" aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <XIcon size={22} /> : <MenuIcon size={22} />}</button>
          <button className="g-wordmark" onClick={() => go('/chat')}>giga<span> / workspace</span></button>
          <div className="g-mobile-account">
            <button className="g-iconbtn" aria-label={themeLabel} onClick={toggleTheme}>{theme === 'dark' ? <SunIcon size={19} /> : <MoonIcon size={19} />}</button>
            {avatar}
          </div>
        </header>
        {menuOpen && <nav id="mobile-navigation" className="g-mobile-drawer" aria-label="Mobile workspace navigation" onKeyDown={event => { if (event.key === 'Escape') setMenuOpen(false); }}>
          {items.map(item => <button key={item.path} onClick={() => go(item.path)} data-testid={item.path === '/settings' ? 'mobile-nav-settings' : undefined}><item.icon size={20} />{item.label}</button>)}
          {!cloudDemo && <button onClick={toggleMode}>Switch Mode (Current: {mode.toUpperCase()})</button>}
        </nav>}
        <main className="g-shell-content">{children}</main>
      </div>
      {user && accountOpen && (
        <div id="g-account-panel" ref={accountPanel} className="g-account-panel g-card" aria-label="Account actions">
          <strong>{user.displayName}</strong>
          <span>{user.email}</span>
          <Button variant="ghost" onClick={() => go('/settings?section=account')}>Account settings</Button>
          <Button variant="ghost" onClick={() => go('/settings?section=providers')}>AI Providers & Keys</Button>
          <Button variant="ghost" onClick={() => { setAccountOpen(false); setConfirmSignOut(true); }}>Sign out</Button>
        </div>
      )}
      <Modal isOpen={confirmSignOut} onClose={closeSignOut} title="Sign out of Giga?">
        <p>Sign out of your Giga account on this device?</p>
        <div className="g-dialog-actions">
          <Button variant="ghost" disabled={signingOutState} onClick={closeSignOut}>Cancel</Button>
          <Button variant="danger" loading={signingOutState} onClick={signOut}>Sign out</Button>
        </div>
      </Modal>
    </div>
  );
};
