import React, { useRef, useState } from 'react';
import { useAuth } from '../../app/context/AuthContext.js';
import { useApiMode } from '../../app/context/ApiModeContext.js';
import { useRouter } from '../../app/router.js';
import { cloudDemo } from '../../app/release-config.js';
import { Card } from '../../components/Card.js';
import { Badge } from '../../components/Badge.js';
import { Button } from '../../components/Button.js';
import { Modal } from '../../components/Modal.js';
import { ShieldIcon, LogoutIcon, KeyIcon, SlidersIcon, SunIcon } from '../../components/Icons.js';

interface AccountSettingsPanelProps {
  onSelectSection: (section: 'account' | 'providers' | 'personalization' | 'appearance') => void;
}

export const AccountSettingsPanel: React.FC<AccountSettingsPanelProps> = ({ onSelectSection }) => {
  const { user, logout } = useAuth();
  const { mode } = useApiMode();
  const { navigate } = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const signingOutRef = useRef(false);
  const signOutTriggerRef = useRef<HTMLButtonElement>(null);

  const handleCloseModal = () => {
    if (signingOutRef.current) return;
    setConfirmOpen(false);
    signOutTriggerRef.current?.focus();
  };

  const handleSignOut = async () => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    setSigningOut(true);
    try {
      await logout();
      setConfirmOpen(false);
      // Clear any private returnTo route on explicit voluntary sign-out.
      navigate('/login', true);
    } finally {
      signingOutRef.current = false;
      setSigningOut(false);
    }
  };

  return (
    <div className="g-settings-stack" data-testid="settings-panel-account">
      <Card className="g-settings-card" data-testid="account-identity-card">
        <div className="g-settings-card__head">
          <div>
            <h2 id="account-settings-heading">Account identity</h2>
            <p>Signed-in workspace profile and active session metadata.</p>
          </div>
          <Badge status={mode === 'real' ? 'real' : 'demo'} data-testid="account-session-mode-badge">
            {cloudDemo || mode === 'real' ? 'Real API Session' : 'Demo Mock Session'}
          </Badge>
        </div>

        {user ? (
          <dl className="g-settings-dl" data-testid="account-identity-details">
            <div>
              <dt>Display name</dt>
              <dd data-testid="account-display-name">{user.displayName}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd data-testid="account-email">{user.email}</dd>
            </div>
            <div>
              <dt>Session status</dt>
              <dd data-testid="account-session-status">Authenticated via HttpOnly session cookie</dd>
            </div>
          </dl>
        ) : (
          <p className="g-settings-muted" role="status">
            No active session found. Sign in to view account identity.
          </p>
        )}

        <div className="g-settings-quick-links" aria-label="Quick settings shortcuts">
          <Button
            size="sm"
            variant="secondary"
            icon={<KeyIcon size={14} />}
            onClick={() => onSelectSection('providers')}
            data-testid="account-goto-providers-btn"
          >
            AI Providers & Credentials
          </Button>
          <Button
            size="sm"
            variant="secondary"
            icon={<SlidersIcon size={14} />}
            onClick={() => onSelectSection('personalization')}
            data-testid="account-goto-personalization-btn"
          >
            Personalization
          </Button>
          <Button
            size="sm"
            variant="secondary"
            icon={<SunIcon size={14} />}
            onClick={() => onSelectSection('appearance')}
            data-testid="account-goto-appearance-btn"
          >
            Appearance
          </Button>
        </div>
      </Card>

      <Card className="g-settings-card" data-testid="account-session-security-card">
        <div className="g-settings-card__head">
          <div className="g-settings-card__title-row">
            <ShieldIcon size={18} />
            <div>
              <h3>Session security & sign-out</h3>
              <p>
                If your session expires (HTTP 401), Giga redirects you to sign in and restores safe navigation
                without automatically replaying interrupted state-changing requests.
              </p>
            </div>
          </div>
        </div>

        <div className="g-settings-card__actions">
          <Button
            ref={signOutTriggerRef}
            variant="outline"
            size="sm"
            icon={<LogoutIcon size={15} />}
            onClick={() => setConfirmOpen(true)}
            disabled={!user || signingOut}
            data-testid="settings-signout-btn"
          >
            Sign out
          </Button>
        </div>
      </Card>

      <Modal isOpen={confirmOpen} onClose={handleCloseModal} title="Sign out of Giga?">
        <div className="g-settings-modal-body" data-testid="settings-signout-modal">
          <p>
            Sign out of your Giga account on this device? Any unsaved changes will not be submitted automatically.
          </p>
          <div className="g-dialog-actions">
            <Button variant="ghost" disabled={signingOut} onClick={handleCloseModal} data-testid="settings-signout-cancel">
              Cancel
            </Button>
            <Button variant="danger" loading={signingOut} onClick={handleSignOut} data-testid="settings-signout-confirm">
              Sign out
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
