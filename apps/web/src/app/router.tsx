import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

interface RouterContextType {
  path: string;
  navigate: (to: string, replace?: boolean) => void;
  requireLogin: (from: string) => void;
  returnAfterLogin: () => void;
  params: Record<string, string>;
}

const RouterContext = createContext<RouterContextType | undefined>(undefined);
const safeReturnPath = /^\/(?:chat(?:\/[\w-]+)?|skills|personalization|settings(?:\?section=(?:account|providers|personalization|appearance))?|agent(?:\/(?:runs|workspaces)\/[\w-]+)?)$/;

function sanitizeReturnTarget(from: string): string {
  const [rawPath = '', rawQuery = ''] = from.split('?');
  const normalizedPath = rawPath.replace(/\/+$/, '') || '/';
  const sectionMatch = rawQuery.match(/(?:^|&)section=(account|providers|personalization|appearance)(?:&|$)/);
  const candidate = normalizedPath === '/settings' && sectionMatch
    ? `/settings?section=${sectionMatch[1]}`
    : normalizedPath;
  return safeReturnPath.test(candidate) ? candidate : '/chat';
}

function normalizeInternalPath(value: string, origin: string): string | null {
  try {
    const target = new URL(value, `${origin}/`);
    if (target.origin !== origin) return null;
    return `${target.pathname}${target.search}`;
  } catch {
    return null;
  }
}

function currentBrowserPath(fallback = '/login'): string {
  if (typeof window === 'undefined') return fallback;
  return window.location.pathname + window.location.search || fallback;
}

// Pattern matcher for routes with parameters (e.g. /chat/:conversationId, /agent/runs/:runId)
function matchRoute(currentPath: string, pattern: string): Record<string, string> | null {
  const cleanPath = currentPath.split(/[?#]/, 1)[0];
  const currentParts = cleanPath.split('/').filter(Boolean);
  const patternParts = pattern.split('/').filter(Boolean);

  if (currentParts.length !== patternParts.length) {
    return null;
  }

  const params: Record<string, string> = {};

  for (let i = 0; i < patternParts.length; i++) {
    const patternPart = patternParts[i];
    const currentPart = currentParts[i];

    if (patternPart.startsWith(':')) {
      const paramName = patternPart.slice(1);
      try {
        params[paramName] = decodeURIComponent(currentPart);
      } catch {
        return null;
      }
    } else if (patternPart !== currentPart) {
      return null;
    }
  }

  return params;
}

export const RouterProvider: React.FC<{ children: React.ReactNode; initialPath?: string }> = ({
  children,
  initialPath,
}) => {
  const [path, setPath] = useState<string>(() => {
    if (initialPath && typeof window !== 'undefined') {
      const normalized = normalizeInternalPath(initialPath, window.location.origin);
      if (normalized) {
        window.history.replaceState(window.history.state ?? {}, '', normalized);
        return normalized;
      }
    }
    return currentBrowserPath();
  });

  useEffect(() => {
    const handlePopState = () => {
      setPath(currentBrowserPath('/'));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((to: string, replace = false) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://giga.local';
    const targetPath = normalizeInternalPath(to, origin);
    if (!targetPath) return;
    if (targetPath === currentBrowserPath()) {
      if (replace && typeof window !== 'undefined' && window.history.state && 'returnTo' in window.history.state) {
        window.history.replaceState({}, '', targetPath);
      }
      return;
    }
    if (typeof window !== 'undefined') {
      if (replace) window.history.replaceState({}, '', targetPath);
      else window.history.pushState({}, '', targetPath);
    }
    setPath(targetPath);
  }, []);
  const requireLogin = useCallback((from: string) => {
    const safePath = normalizeInternalPath(from, window.location.origin);
    const returnTo = safePath ? sanitizeReturnTarget(safePath) : '/chat';
    window.history.replaceState({ returnTo }, '', '/login');
    setPath('/login');
  }, []);
  const returnAfterLogin = useCallback(() => {
    const returnTo: unknown = window.history.state?.returnTo;
    const normalized = typeof returnTo === 'string'
      ? normalizeInternalPath(returnTo, window.location.origin)
      : null;
    navigate(normalized ? sanitizeReturnTarget(normalized) : '/chat', true);
  }, [navigate]);

  // Compute params for recognized route patterns
  let params: Record<string, string> = {};
  const chatMatch = matchRoute(path, '/chat/:conversationId');
  if (chatMatch) {
    params = chatMatch;
  }
  const runMatch = matchRoute(path, '/agent/runs/:runId');
  if (runMatch) {
    params = runMatch;
  }
  const workspaceMatch = matchRoute(path, '/agent/workspaces/:workspaceId');
  if (workspaceMatch) {
    params = workspaceMatch;
  }

  return (
    <RouterContext.Provider value={{ path, navigate, params, requireLogin, returnAfterLogin }}>
      {children}
    </RouterContext.Provider>
  );
};

export function useRouter(): RouterContextType {
  const context = useContext(RouterContext);
  if (!context) {
    throw new Error('useRouter must be used within a RouterProvider');
  }
  return context;
}

export const Link: React.FC<{
  to: string;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  onClick?: (e: React.MouseEvent) => void;
}> = ({ to, children, className, style, onClick }) => {
  const { navigate } = useRouter();

  const handleClick = (e: React.MouseEvent) => {
    if (onClick) onClick(e);
    if (e.defaultPrevented || e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (typeof window !== 'undefined' && !normalizeInternalPath(to, window.location.origin)) return;
    e.preventDefault();
    navigate(to);
  };

  return (
    <a href={to} onClick={handleClick} className={className} style={{ textDecoration: 'none', color: 'inherit', ...style }}>
      {children}
    </a>
  );
};
