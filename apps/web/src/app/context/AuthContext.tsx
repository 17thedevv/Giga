import React, { createContext, useContext, useState, useEffect, useLayoutEffect, useCallback } from 'react';
import type { User } from '../../lib/api/types.js';
import {
  realApiClient,
  ApiException,
  SESSION_EXPIRED_EVENT,
  advanceSessionGeneration,
  getSessionGeneration,
  isCurrentSessionGeneration,
} from '../../lib/api/client.js';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  error: string | null;
  sessionExpired: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  checkSession: () => Promise<void>;
  dismissSessionExpired: () => void;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState<boolean>(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const invalidateSession = () => {
      setUser(null);
      setIsLoading(false);
      setError(null);
      setSessionExpired(true);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, invalidateSession);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, invalidateSession);
  }, []);

  const checkSession = useCallback(async () => {
    const generation = getSessionGeneration();
    setIsLoading(true);
    setError(null);
    try {
      const res = await realApiClient.getMe();
      if (isCurrentSessionGeneration(generation)) setUser(res.user);
    } catch (err: unknown) {
      if (isCurrentSessionGeneration(generation)) {
        setUser(null);
        if (!(err instanceof ApiException && err.status === 401)) {
          setError('Could not verify your session. Check your connection and try again.');
        }
      }
    } finally {
      if (isCurrentSessionGeneration(generation)) setIsLoading(false);
    }
  }, []);

  useLayoutEffect(() => {
    let active = true;
    // Mount establishes a session generation; login/logout and 401 invalidate it.
    const generation = advanceSessionGeneration();
    setIsLoading(true);
    setError(null);
    const isCurrent = () => active && isCurrentSessionGeneration(generation);
    const run = async () => {
      try {
        const res = await realApiClient.getMe();
        if (isCurrent()) setUser(res.user);
      } catch {
        if (isCurrent()) setUser(null);
      } finally {
        if (isCurrent()) setIsLoading(false);
      }
    };
    run();
    return () => {
      active = false;
    };
  }, []);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    setError(null);
    const loginRequest = realApiClient.login(email, password);
    const generation = getSessionGeneration();
    try {
      const res = await loginRequest;
      if (isCurrentSessionGeneration(generation)) setUser(res.user);
      if (isCurrentSessionGeneration(generation)) setSessionExpired(false);
    } catch (err: unknown) {
      if (isCurrentSessionGeneration(generation)) {
        if (err instanceof ApiException) {
          setError(err.message || 'Authentication failed');
        } else if (err instanceof Error) {
          setError(err.message);
        } else {
          setError('Unexpected error during login');
        }
      }
      throw err;
    } finally {
      if (isCurrentSessionGeneration(generation)) setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    setSessionExpired(false);
    const logoutRequest = realApiClient.logout();
    const generation = getSessionGeneration();
    try {
      await logoutRequest;
    } catch {
      // Ignore logout errors and clear local state
    } finally {
      if (isCurrentSessionGeneration(generation)) {
        setUser(null);
        setIsLoading(false);
      }
    }
  };

  const dismissSessionExpired = () => {
    setSessionExpired(false);
  };

  const clearError = () => {
    setError(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        error,
        sessionExpired,
        login,
        logout,
        checkSession,
        dismissSessionExpired,
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
