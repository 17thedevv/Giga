import React, { useEffect, useState } from 'react';
import { useAuth } from '../../app/context/AuthContext.js';
import { Modal } from '../../components/Modal.js';
import { Input } from '../../components/Input.js';
import { Button } from '../../components/Button.js';
import { Alert } from '../../components/Alert.js';

export const SessionExpiredModal: React.FC = () => {
  const { user, sessionExpired, dismissSessionExpired, login } = useAuth();
  const [email, setEmail] = useState(user?.email ?? '');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user?.email) {
      setEmail(user.email);
    }
  }, [user?.email]);

  if (!sessionExpired) return null;

  const handleReauth = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetEmail = email.trim();
    if (!targetEmail || !password) {
      setErrorMsg('Please enter your email and password to restore session');
      return;
    }
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await login(targetEmail, password);
      dismissSessionExpired();
      setPassword('');
    } catch {
      setPassword('');
      setErrorMsg('Incorrect credentials. Please verify your email and password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={sessionExpired} onClose={dismissSessionExpired} title="Session Expired">
      <form onSubmit={handleReauth} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }} data-testid="session-expired-form">
        <p style={{ fontSize: '14px', color: 'var(--giga-text-secondary, #94A3B8)', lineHeight: 1.5, margin: 0 }}>
          Your authenticated session has expired. Sign in again to restore access. State-changing requests are never replayed automatically after recovery.
        </p>

        {errorMsg && <Alert type="error" message={errorMsg} />}

        <Input
          id="session-expired-email"
          type="email"
          label="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />

        <Input
          id="session-expired-password"
          type="password"
          label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter your password"
          autoFocus
        />

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
          <Button type="button" variant="ghost" onClick={dismissSessionExpired}>
            Dismiss
          </Button>
          <Button type="submit" variant="primary" loading={isSubmitting}>
            Restore Session
          </Button>
        </div>
      </form>
    </Modal>
  );
};
