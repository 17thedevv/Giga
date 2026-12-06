import React, { useRef, useState } from 'react';
import { useAuth } from '../../app/context/AuthContext.js';
import { useRouter } from '../../app/router.js';
import { Input } from '../../components/Input.js';
import { Button } from '../../components/Button.js';
import { Alert } from '../../components/Alert.js';
import { realApiClient } from '../../lib/api/client.js';
import { GigaLogo } from '../../components/GigaLogo.js';

export const LoginView: React.FC = () => {
  const { login, error, clearError, sessionExpired } = useAuth();
  const { returnAfterLogin } = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [registrationError, setRegistrationError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [clientErrors, setClientErrors] = useState<{ email?: string; password?: string; displayName?: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitting = useRef(false);

  const switchForm = () => {
    setIsSignUp(!isSignUp); setClientErrors({}); setRegistrationError(null); setNotice(null); clearError(); setPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting.current) return;
    clearError();
    setRegistrationError(null);
    setNotice(null);

    const errors: { email?: string; password?: string; displayName?: string } = {};
    if (!email.trim()) {
      errors.email = 'Email address is required';
    } else if (!email.includes('@')) {
      errors.email = 'Please enter a valid email format';
    }

    if (!password) {
      errors.password = 'Password is required';
    } else if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters long';
    }

    if (password.length > 128) errors.password = 'Password must not exceed 128 characters';
    if (isSignUp && !displayName.trim()) errors.displayName = 'Display name is required';
    if (isSignUp && displayName.trim().length > 64) errors.displayName = 'Display name must not exceed 64 characters';

    if (Object.keys(errors).length > 0) {
      setClientErrors(errors);
      return;
    }
    setClientErrors({});
    submitting.current = true;
    setIsSubmitting(true);

    try {
      if (isSignUp) {
        await realApiClient.register(email.trim(), password, displayName.trim());
        setIsSignUp(false);
        setPassword('');
        setNotice('Account created. Sign in with your new password to begin.');
      } else {
        await login(email.trim(), password);
        returnAfterLogin();
      }
    } catch (error) {
      if (isSignUp) setRegistrationError(error instanceof Error ? error.message : 'Could not create account. Please try again.');
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="g-login-page"
      style={{
        display: 'flex',
        minHeight: '100vh',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        backgroundColor: 'var(--giga-bg, #0B1220)',
      }}
    >
      <div
        className="g-card g-login-card"
        style={{
          width: '100%',
          maxWidth: '440px',
          backgroundColor: 'var(--giga-surface, #111C2D)',
          border: '1px solid var(--giga-border, #1E293B)',
          borderRadius: 'var(--giga-radius-xl, 16px)',
          padding: '36px',
          boxShadow: 'var(--giga-shadow-md, 0 25px 50px -12px rgba(0, 0, 0, 0.5))',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
          <GigaLogo variant="horizontal" tone="color" width={140} />

        </div>

        <div style={{ marginBottom: '24px' }}>
          <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--giga-text, #F8FAFC)', margin: '0 0 6px' }}>
            {isSignUp ? 'Make room for your ideas.' : 'A little space for possibility.'}
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--giga-text-secondary, #94A3B8)', margin: 0 }}>
            {isSignUp ? 'Create your account and start a conversation.' : 'Sign in to think, create, and build with Giga.'}
          </p>
        </div>

        {notice && <div style={{ marginBottom: 16 }}><Alert type="success" message={notice} /></div>}
        {sessionExpired && !error && (
          <div style={{ marginBottom: 16 }} data-testid="login-session-expired-alert">
            <Alert
              type="info"
              message="Your session expired. Sign in again to continue. Interrupted changes were not replayed automatically."
            />
          </div>
        )}
        {registrationError && <div style={{ marginBottom: 16 }}><Alert type="error" message={registrationError} onDismiss={() => setRegistrationError(null)} /></div>}
        {error && (
          <div style={{ marginBottom: '16px' }}>
            <Alert type="error" message={error} onDismiss={clearError} />
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {isSignUp && <Input id="displayName" label="Display name" value={displayName} onChange={event => setDisplayName(event.target.value)} autoComplete="nickname" maxLength={64} disabled={isSubmitting} error={clientErrors.displayName} placeholder="What should we call you?" />}
          <Input
            id="email"
            type="email"
            label="Email Address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            error={clientErrors.email}
            autoComplete="email"
            disabled={isSubmitting}
          />

          <Input
            id="password"
            type="password"
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••••••"
            error={clientErrors.password}
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            maxLength={128}
            disabled={isSubmitting}
          />

          <Button type="submit" variant="primary" loading={isSubmitting} style={{ marginTop: '8px' }}>
            {isSignUp ? 'Create account' : 'Sign In to Workspace'}
          </Button>
        </form>
        <div className="g-auth-switch"><span>{isSignUp ? 'Already have an account?' : 'New to Giga?'}</span><button type="button" onClick={switchForm} disabled={isSubmitting}>{isSignUp ? 'Sign in' : 'Create account'}</button></div>

        <div style={{ marginTop: '28px', paddingTop: '16px', borderTop: '1px solid var(--giga-border, #1E293B)', textAlign: 'center' }}>
          <span style={{ fontSize: '12px', color: 'var(--giga-text-muted, #94A3B8)' }}>
            Your ideas, with room to grow.
          </span>
        </div>
      </div>
    </div>
  );
};
