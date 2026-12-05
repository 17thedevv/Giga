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

// Pattern matcher for routes with parameters (e.g. /chat/:conversationId, /agent/runs/:runId)
function matchRoute(currentPath: string, pattern: string): Record<string, string> | null {
  const cleanPath = currentPath.split('?')[0];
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
    if (initialPath) {
      if (typeof window !== 'undefined') {
        window.history.replaceState({}, '', initialPath);
      }
      return initialPath;
    }
    return typeof window !== 'undefined' ? (window.location.pathname + window.location.search || '/login') : '/login';
  });

  useEffect(() => {
    const handlePopState = () => {
      setPath(window.location.pathname + window.location.search || '/');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((to: string, replace = false) => {
    if (typeof window !== 'undefined') {
      const current = window.location.pathname + window.location.search;
      if (to === current) {
        if (replace && window.history.state && 'returnTo' in window.history.state) {
          window.history.replaceState({}, '', to);
        }
        return;
      }
      if (replace) window.history.replaceState({}, '', to);
      else window.history.pushState({}, '', to);
    }
    setPath(to);
  }, []);
  const requireLogin = useCallback((from: string) => {
    const returnTo = sanitizeReturnTarget(from);
    window.history.replaceState({ returnTo }, '', '/login');
    setPath('/login');
  }, []);
  const returnAfterLogin = useCallback(() => {
    const returnTo: unknown = window.history.state?.returnTo;
    navigate(typeof returnTo === 'string' && safeReturnPath.test(returnTo) ? returnTo : '/chat', true);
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
    e.preventDefault();
    navigate(to);
  };

  return (
    <a href={to} onClick={handleClick} className={className} style={{ textDecoration: 'none', color: 'inherit', ...style }}>
      {children}
    </a>
  );
};
