import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useApiMode } from '../../app/context/ApiModeContext.js';
import { realApiClient, ApiException } from '../../lib/api/client.js';
import { mockDataAdapter } from '../../lib/api/mock-adapter.js';
import type {
  ProviderCredential,
  ChatCredentialPreference,
  ChatCredentialMode,
} from '../../lib/api/types.js';
import { GeminiProviderCard } from './GeminiProviderCard.js';
import { SaveCredentialModal } from './SaveCredentialModal.js';
import { DeleteCredentialModal } from './DeleteCredentialModal.js';
import { AccountSettingsPanel } from './AccountSettingsPanel.js';
import { AppearanceSettingsPanel } from './AppearanceSettingsPanel.js';
import { GigaKeyUsageCard, type GigaKeyUsageState } from './GigaKeyUsageCard.js';
import {
  buildDemoChatUsageFixture,
  classifySettingsApiError,
  projectChatUsageResponse,
  type ChatUsageResponse,
} from './chat-usage-model.js';
import { sanitizeUntrustedText } from '../../lib/security/untrusted-content.js';
import { PersonalizationView } from '../skills/PersonalizationView.js';
import { Alert } from '../../components/Alert.js';
import { Button } from '../../components/Button.js';
import {
  SpinnerIcon,
  SettingsIcon,
  KeyIcon,
  RefreshCwIcon,
  ShieldIcon,
  SlidersIcon,
  SunIcon,
  MenuIcon,
  XIcon,
  WorkflowIcon,
} from '../../components/Icons.js';
import { useRouter, Link } from '../../app/router.js';

export type SettingsSection = 'account' | 'providers' | 'personalization' | 'appearance';

const SETTINGS_SECTIONS: ReadonlyArray<{
  readonly id: SettingsSection;
  readonly label: string;
  readonly shortLabel: string;
  readonly testId: string;
  readonly icon: React.ComponentType<{ size?: number; style?: React.CSSProperties }>;
}> = [
  { id: 'account', label: 'Account', shortLabel: 'Account', testId: 'tab-account', icon: ShieldIcon },
  { id: 'providers', label: 'AI Providers & Credentials', shortLabel: 'AI Providers', testId: 'tab-ai-providers', icon: KeyIcon },
  { id: 'personalization', label: 'Personalization', shortLabel: 'Personalization', testId: 'tab-personalization', icon: SlidersIcon },
  { id: 'appearance', label: 'Appearance', shortLabel: 'Appearance', testId: 'tab-appearance', icon: SunIcon },
];

function parseSettingsSectionFromPath(path: string): SettingsSection | null {
  const query = path.split('?')[1] ?? '';
  const match = query.match(/(?:^|&)section=(account|providers|personalization|appearance)(?:&|$)/);
  return (match?.[1] as SettingsSection | undefined) ?? null;
}

export interface SettingsViewProps {
  /** Optional initial section when rendered directly in tests or embedded routes. Defaults to 'providers'. */
  readonly initialSection?: SettingsSection;
  /**
   * Optional usage loader override for deterministic fixture tests.
   * When omitted in Real mode, calls authenticated GET /api/v1/me/chat-usage via realApiClient.
   */
  readonly usageLoader?: () => Promise<unknown>;
  /** Optional initial demo usage overrides for deterministic UI tests in Mock mode. */
  readonly demoUsageOverrides?: Partial<ChatUsageResponse>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  initialSection,
  usageLoader,
  demoUsageOverrides,
}) => {
  const { mode } = useApiMode();
  const { path, navigate, requireLogin } = useRouter();
  const activeModeRef = useRef(mode);
  const isMountedRef = useRef(true);

  const [activeSection, setActiveSection] = useState<SettingsSection>(
    () => parseSettingsSectionFromPath(path) ?? initialSection ?? 'providers'
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const tabButtonRefs = useRef<Record<SettingsSection, HTMLButtonElement | null>>({
    account: null,
    providers: null,
    personalization: null,
    appearance: null,
  });

  // Independently scoped operation IDs to prevent concurrent allowed actions from invalidating each other
  const loadOpIdRef = useRef(0);
  const validateOpIdRef = useRef(0);
  const modeOpIdRef = useRef(0);
  const saveOpIdRef = useRef(0);
  const deleteOpIdRef = useRef(0);
  const usageOpIdRef = useRef(0);

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [errorBannerTitle, setErrorBannerTitle] = useState<string | undefined>(undefined);
  const [errorBannerCategory, setErrorBannerCategory] = useState<'generic' | 'conflict' | 'session_expired'>('generic');
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const prevPathRef = useRef(path);

  // Authoritative Provider/BYOK State
  const [credential, setCredential] = useState<ProviderCredential | null>(null);
  const [preference, setPreference] = useState<ChatCredentialPreference>({
    mode: 'platform',
    credentialId: null,
  });
  const [hasLoaded, setHasLoaded] = useState(false);
  const [initialLoadFailed, setInitialLoadFailed] = useState(false);

  // Giga Key Usage State (17T-93 GET /api/v1/me/chat-usage)
  const [usageState, setUsageState] = useState<GigaKeyUsageState>({ kind: 'loading' });

  // Action / Modal States
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [isSavingMode, setIsSavingMode] = useState(false);
  const [validationFeedback, setValidationFeedback] = useState<{
    type: 'success' | 'error' | 'warning';
    message: string;
  } | null>(null);

  // Sync active section when URL query changes (e.g. clicking "Account settings" from Layout account menu or browser Back to /settings)
  useEffect(() => {
    const prevPath = prevPathRef.current;
    prevPathRef.current = path;
    const parsed = parseSettingsSectionFromPath(path);
    if (parsed) {
      setActiveSection(parsed);
      setMobileMenuOpen(false);
    } else if (prevPath !== path && path.split('?')[0].replace(/\/+$/, '') === '/settings') {
      setActiveSection('providers');
      setMobileMenuOpen(false);
    }
  }, [path]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const selectSection = useCallback(
    (section: SettingsSection) => {
      setActiveSection(section);
      setMobileMenuOpen(false);
      if (path.startsWith('/settings')) {
        const nextUrl = section === 'providers' ? '/settings' : `/settings?section=${section}`;
        if (path !== nextUrl) {
          navigate(nextUrl);
        }
      }
    },
    [navigate, path]
  );

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    const count = SETTINGS_SECTIONS.length;
    let targetIndex: number | null = null;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      targetIndex = (currentIndex + 1) % count;
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      targetIndex = (currentIndex - 1 + count) % count;
    } else if (event.key === 'Home') {
      targetIndex = 0;
    } else if (event.key === 'End') {
      targetIndex = count - 1;
    }
    if (targetIndex === null) return;
    event.preventDefault();
    const nextSection = SETTINGS_SECTIONS[targetIndex]!.id;
    selectSection(nextSection);
    tabButtonRefs.current[nextSection]?.focus();
  };

  // Operation identity and mode fencing helpers
  const isValidateOpActive = useCallback((opId: number, opMode: 'real' | 'mock'): boolean => {
    return isMountedRef.current && opId === validateOpIdRef.current && opMode === activeModeRef.current;
  }, []);

  const isModeOpActive = useCallback((opId: number, opMode: 'real' | 'mock'): boolean => {
    return isMountedRef.current && opId === modeOpIdRef.current && opMode === activeModeRef.current;
  }, []);

  const isLoadOpActive = useCallback((opId: number, opMode: 'real' | 'mock'): boolean => {
    return isMountedRef.current && opId === loadOpIdRef.current && opMode === activeModeRef.current;
  }, []);

  const isSaveOpActive = useCallback((opId: number, opMode: 'real' | 'mock'): boolean => {
    return isMountedRef.current && opId === saveOpIdRef.current && opMode === activeModeRef.current;
  }, []);

  const isDeleteOpActive = useCallback((opId: number, opMode: 'real' | 'mock'): boolean => {
    return isMountedRef.current && opId === deleteOpIdRef.current && opMode === activeModeRef.current;
  }, []);

  const isUsageOpActive = useCallback((opId: number, opMode: 'real' | 'mock'): boolean => {
    return isMountedRef.current && opId === usageOpIdRef.current && opMode === activeModeRef.current;
  }, []);

  const loadUsage = useCallback(
    async (
      targetMode: 'real' | 'mock',
      currentPref: ChatCredentialPreference,
      currentCred: ProviderCredential | null
    ) => {
      const opId = ++usageOpIdRef.current;

      if (usageLoader) {
        setUsageState({ kind: 'loading' });
        try {
          const raw = await usageLoader();
          if (!isUsageOpActive(opId, targetMode)) return;
          const projected = projectChatUsageResponse(raw);
          if (!projected) {
            setUsageState({
              kind: 'error',
              error: {
                category: 'generic',
                severity: 'error',
                retryable: true,
                requiresReauth: false,
                status: 502,
                code: 'INVALID_USAGE_RESPONSE',
                title: 'Invalid Usage Metadata',
                message: 'The server returned malformed Giga Key usage metadata.',
              },
            });
            return;
          }
          setUsageState({ kind: 'ready', usage: projected, isDemo: targetMode === 'mock' });
        } catch (err: unknown) {
          if (!isUsageOpActive(opId, targetMode)) return;
          setUsageState({
            kind: 'error',
            error: classifySettingsApiError(err, 'Unable to load Giga Key usage metadata.'),
          });
        }
        return;
      }

      if (targetMode === 'real') {
        setUsageState({ kind: 'loading' });
        try {
          const usage = await realApiClient.getChatUsage();
          if (!isUsageOpActive(opId, targetMode)) return;
          setUsageState({ kind: 'ready', usage, isDemo: false });
        } catch (err: unknown) {
          if (!isUsageOpActive(opId, targetMode)) return;
          setUsageState({
            kind: 'error',
            error: classifySettingsApiError(err, 'Unable to load Giga Key usage metadata.'),
          });
        }
        return;
      }

      // Mock/Demo mode shows clearly labeled synthetic usage aligned with the active mode and credential status.
      setUsageState({
        kind: 'ready',
        usage: buildDemoChatUsageFixture(currentPref.mode, currentCred?.status ?? null, demoUsageOverrides),
        isDemo: true,
      });
    },
    [usageLoader, demoUsageOverrides, isUsageOpActive]
  );

  // Helper to reconcile authoritative state from active API
  const reconcileState = useCallback(
    async (targetMode: 'real' | 'mock', opId: number) => {
      const currentApi = targetMode === 'real' ? realApiClient : mockDataAdapter;
      const [credsRes, prefRes] = await Promise.all([
        currentApi.getProviderCredentials(),
        currentApi.getChatCredentialPreference(),
      ]);

      // Check if stale, cancelled by newer load, or mode changed
      if (!isLoadOpActive(opId, targetMode)) {
        return null;
      }

      const activeCred = credsRes.items[0] || null;
      setCredential(activeCred);
      setPreference(prefRes);
      setHasLoaded(true);
      setInitialLoadFailed(false);
      void loadUsage(targetMode, prefRes, activeCred);
      return { credential: activeCred, preference: prefRes };
    },
    [isLoadOpActive, loadUsage]
  );

  // Load authoritative credentials and preference from active backend
  const loadSettings = useCallback(
    async (targetMode?: 'real' | 'mock') => {
      const opMode = targetMode ?? activeModeRef.current;
      const opId = ++loadOpIdRef.current;
      activeModeRef.current = opMode;

      setLoading(true);
      setErrorBanner(null);
      setErrorBannerTitle(undefined);
      setErrorBannerCategory('generic');

      try {
        await reconcileState(opMode, opId);
      } catch (err: unknown) {
        if (!isLoadOpActive(opId, opMode)) {
          return;
        }

        // On fetch failure, do not show stale credential or preference data as verified current state
        setCredential(null);
        setPreference({ mode: 'platform', credentialId: null });
        setHasLoaded(false);
        setInitialLoadFailed(true);

        const classified = classifySettingsApiError(err, 'Failed to load provider credentials');
        const safeServerMessage =
          err instanceof ApiException && err.message.trim().length > 0
            ? sanitizeUntrustedText(err.message)
            : classified.message;
        setErrorBannerTitle(classified.category !== 'generic' ? classified.title : undefined);
        setErrorBanner(safeServerMessage);
        setErrorBannerCategory(
          classified.category === 'session_expired'
            ? 'session_expired'
            : classified.category === 'conflict'
              ? 'conflict'
              : 'generic'
        );
      } finally {
        if (isLoadOpActive(opId, opMode)) {
          setLoading(false);
        }
      }
    },
    [reconcileState, isLoadOpActive]
  );

  // Mode change effect: invalidate pending operations and clear source-specific metadata immediately
  useEffect(() => {
    activeModeRef.current = mode;
    loadOpIdRef.current += 1;
    validateOpIdRef.current += 1;
    modeOpIdRef.current += 1;
    saveOpIdRef.current += 1;
    deleteOpIdRef.current += 1;
    usageOpIdRef.current += 1;

    // Clear source-specific credential metadata immediately when changing API mode
    setCredential(null);
    setPreference({ mode: 'platform', credentialId: null });
    setHasLoaded(false);
    setInitialLoadFailed(false);
    setValidationFeedback(null);
    setErrorBanner(null);
    setErrorBannerTitle(undefined);
    setErrorBannerCategory('generic');
    setSuccessBanner(null);
    setIsSavingMode(false);
    setIsValidating(false);
    setUsageState({ kind: 'loading' });

    loadSettings(mode);
  }, [mode, loadSettings, usageLoader]);

  // Handle Save / Replace API Key
  const handleSaveCredential = async (apiKey: string) => {
    const opId = ++saveOpIdRef.current;
    const opMode = activeModeRef.current;
    const currentApi = opMode === 'real' ? realApiClient : mockDataAdapter;

    try {
      setErrorBanner(null);
      setErrorBannerCategory('generic');
      const res = await currentApi.saveProviderCredential({
        provider: 'gemini',
        apiKey,
      });

      if (!isSaveOpActive(opId, opMode)) return;

      // Invalidate any pending validation on the replaced credential
      validateOpIdRef.current += 1;
      setIsValidating(false);

      // Refresh preference because saving may rebind BYOK preference
      let updatedPref: ChatCredentialPreference | null = null;
      let refreshFailed = false;
      try {
        updatedPref = await currentApi.getChatCredentialPreference();
      } catch {
        refreshFailed = true;
      }

      if (!isSaveOpActive(opId, opMode)) return;

      if (refreshFailed) {
        // Retain mode with updated credential ID if BYOK
        updatedPref = {
          mode: preference.mode,
          credentialId: preference.mode === 'byok' ? res.credential.id : null,
        };
        setErrorBanner('Gemini API key was saved, but failed to refresh preferences. Please refresh.');
      }

      setCredential(res.credential);
      if (updatedPref) {
        setPreference(updatedPref);
      }
      setValidationFeedback(null);
      setSuccessBanner(
        credential
          ? 'Gemini API key successfully replaced. Your active BYOK configuration has been updated.'
          : 'Gemini API key successfully saved.'
      );
      void loadUsage(opMode, updatedPref ?? preference, res.credential);
    } catch (err: unknown) {
      if (err instanceof ApiException && (err.status === 401 || err.status === 403 || err.status === 409)) {
        const classified = classifySettingsApiError(err, 'Failed to save credential');
        throw new ApiException(err.status, err.code, classified.message);
      }
      throw err; // propagate to modal to display inside form
    }
  };

  // Handle Validate Key
  const handleValidateCredential = async (id: string) => {
    const opId = ++validateOpIdRef.current;
    const opMode = activeModeRef.current;
    const currentApi = opMode === 'real' ? realApiClient : mockDataAdapter;

    try {
      setIsValidating(true);
      setValidationFeedback(null);
      const res = await currentApi.validateProviderCredential(id);

      if (!isValidateOpActive(opId, opMode)) return;

      setCredential(res.credential);
      void loadUsage(opMode, preference, res.credential);

      if (res.credential.status === 'valid') {
        setValidationFeedback({
          type: 'success',
          message: 'Gemini credential is valid and verified with Google API.',
        });
      } else {
        setValidationFeedback({
          type: 'error',
          message: 'Gemini API key was rejected by Google as invalid. Please check your key in Google AI Studio.',
        });
      }
    } catch (err: unknown) {
      if (!isValidateOpActive(opId, opMode)) return;

      const isAuthOrPermFailure = err instanceof ApiException && (err.status === 401 || err.status === 403);

      if (err instanceof ApiException) {
        if (err.status === 429 || err.code === 'PROVIDER_RATE_LIMIT') {
          setValidationFeedback({
            type: 'warning',
            message: 'Validation request was rate-limited by Google (HTTP 429). The credential retains its current validity status.',
          });
        } else if (err.status === 503 || err.code === 'PROVIDER_UNAVAILABLE') {
          setValidationFeedback({
            type: 'warning',
            message: 'Validation service is temporarily unavailable (HTTP 503). Prior validity status is preserved.',
          });
        } else {
          const classified = classifySettingsApiError(err, 'Validation request failed.');
          setValidationFeedback({
            type: classified.severity === 'warning' ? 'warning' : 'error',
            message: classified.message,
          });
        }
      } else {
        setValidationFeedback({
          type: 'error',
          message: err instanceof Error ? err.message : 'Validation failed.',
        });
      }

      // Never trigger secondary protected reads after 401/403.
      if (!isAuthOrPermFailure) {
        try {
          const credsRes = await currentApi.getProviderCredentials();
          if (isValidateOpActive(opId, opMode) && credsRes.items[0]) {
            setCredential(credsRes.items[0]);
          }
        } catch {
          // Ignore secondary refresh failure
        }
      }
    } finally {
      if (isValidateOpActive(opId, opMode)) {
        setIsValidating(false);
      }
    }
  };

  // Handle Delete Key
  const handleDeleteCredential = async () => {
    if (!credential) return;
    const opId = ++deleteOpIdRef.current;
    const opMode = activeModeRef.current;
    const currentApi = opMode === 'real' ? realApiClient : mockDataAdapter;
    const credentialId = credential.id;

    // Invalidate any pending validation for this credential so it cannot resurrect it
    validateOpIdRef.current += 1;
    setIsValidating(false);

    try {
      setErrorBanner(null);
      setErrorBannerCategory('generic');
      await currentApi.deleteProviderCredential(credentialId);

      if (!isDeleteOpActive(opId, opMode)) return;

      // Reconcile authoritative state after deletion
      let freshCred: ProviderCredential | null = null;
      let freshPref: ChatCredentialPreference | null = null;
      try {
        const [credsRes, prefRes] = await Promise.all([
          currentApi.getProviderCredentials(),
          currentApi.getChatCredentialPreference(),
        ]);
        freshCred = credsRes.items[0] || null;
        freshPref = prefRes;
      } catch {
        // Refresh failed after successful deletion; clear credential conservatively
        freshCred = null;
        freshPref = { mode: preference.mode, credentialId: null };
      }

      if (!isDeleteOpActive(opId, opMode)) return;

      setCredential(freshCred);
      if (freshPref) {
        setPreference(freshPref);
      }
      setValidationFeedback(null);
      setSuccessBanner('Gemini API key has been deleted.');
      void loadUsage(opMode, freshPref ?? preference, freshCred);
    } catch (err: unknown) {
      if (!isDeleteOpActive(opId, opMode)) return;

      if (err instanceof ApiException && (err.status === 401 || err.status === 403 || err.status === 409)) {
        const classified = classifySettingsApiError(err, 'Failed to delete credential');
        throw new ApiException(err.status, err.code, classified.message);
      }

      // Check if already deleted before failing
      try {
        const currentCreds = await currentApi.getProviderCredentials();
        if (!isDeleteOpActive(opId, opMode)) return;

        if (!currentCreds.items.some((item) => item.id === credentialId)) {
          setCredential(null);
          const nextPref = { ...preference, credentialId: null };
          setPreference(nextPref);
          setSuccessBanner('Gemini API key has been deleted.');
          void loadUsage(opMode, nextPref, null);
          return;
        }
      } catch {
        // Ignore check failure
      }

      if (!isDeleteOpActive(opId, opMode)) return;
      throw err;
    }
  };

  // Handle Mode Change (Platform vs BYOK)
  const handleModeChange = async (newMode: ChatCredentialMode) => {
    if (newMode === preference.mode) return;

    if (newMode === 'byok' && !credential) {
      setErrorBanner('Cannot switch to My Gemini Key without a saved credential. Please add an API key first.');
      setErrorBannerCategory('generic');
      return;
    }

    const opId = ++modeOpIdRef.current;
    const opMode = activeModeRef.current;
    const currentApi = opMode === 'real' ? realApiClient : mockDataAdapter;

    try {
      setIsSavingMode(true);
      setErrorBanner(null);
      setErrorBannerTitle(undefined);
      setErrorBannerCategory('generic');
      const updatedPref = await currentApi.setChatCredentialPreference({
        mode: newMode,
        credentialId: newMode === 'byok' ? credential?.id : null,
      });

      if (!isModeOpActive(opId, opMode)) return;

      setPreference(updatedPref);
      setSuccessBanner(
        newMode === 'byok'
          ? 'Switched to My Gemini Key (BYOK) for Chat.'
          : 'Switched to Giga Platform Key for Chat.'
      );
      void loadUsage(opMode, updatedPref, credential);
    } catch (err: unknown) {
      if (!isModeOpActive(opId, opMode)) return;

      const isNonReconcilableClientError =
        err instanceof ApiException && (err.status === 401 || err.status === 403 || err.status === 409);

      if (!isNonReconcilableClientError) {
        // Check if update succeeded on server despite lost transport response
        try {
          const currentPref = await currentApi.getChatCredentialPreference();
          if (!isModeOpActive(opId, opMode)) return;

          if (currentPref.mode === newMode) {
            setPreference(currentPref);
            setSuccessBanner(
              newMode === 'byok'
                ? 'Switched to My Gemini Key (BYOK) for Chat.'
                : 'Switched to Giga Platform Key for Chat.'
            );
            void loadUsage(opMode, currentPref, credential);
            return;
          }
        } catch {
          // Ignore check error
        }
      }

      if (!isModeOpActive(opId, opMode)) return;

      const classified = classifySettingsApiError(err, 'Failed to update Chat credential preference');
      setErrorBannerTitle(classified.category !== 'generic' ? classified.title : undefined);
      setErrorBanner(classified.message);
      setErrorBannerCategory(
        classified.category === 'session_expired'
          ? 'session_expired'
          : classified.category === 'conflict'
            ? 'conflict'
            : 'generic'
      );
    } finally {
      if (isModeOpActive(opId, opMode)) {
        setIsSavingMode(false);
      }
    }
  };

  const activeSectionMeta = SETTINGS_SECTIONS.find((item) => item.id === activeSection) ?? SETTINGS_SECTIONS[1]!;

  return (
    <div className="g-settings-page" data-testid="settings-view">
      <div className="g-settings-container">
        <header className="g-settings-header">
          <div className="g-settings-header__title">
            <SettingsIcon size={24} style={{ color: 'var(--giga-primary)' }} />
            <h1>Settings</h1>
          </div>
          <p>
            Manage account identity, AI provider credentials, Giga Key usage, response personalization, and workspace appearance.
          </p>
        </header>

        {/* Mobile Settings Menu */}
        <div
          className="g-settings-mobile-nav"
          onKeyDown={(event) => {
            if (event.key === 'Escape' && mobileMenuOpen) {
              setMobileMenuOpen(false);
            }
          }}
        >
          <button
            type="button"
            className="g-settings-mobile-toggle"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-settings-menu"
            onClick={() => setMobileMenuOpen((open) => !open)}
            data-testid="mobile-settings-menu-toggle"
          >
            <span className="g-settings-mobile-toggle__label">
              {mobileMenuOpen ? <XIcon size={17} /> : <MenuIcon size={17} />}
              <span>Settings section: <strong>{activeSectionMeta.label}</strong></span>
            </span>
            <span className="g-settings-mobile-toggle__hint">{mobileMenuOpen ? 'Close' : 'Menu'}</span>
          </button>

          {mobileMenuOpen && (
            <nav
              id="mobile-settings-menu"
              className="g-settings-mobile-drawer"
              aria-label="Mobile settings navigation"
              data-testid="mobile-settings-menu"
            >
              {SETTINGS_SECTIONS.map((section) => {
                const Icon = section.icon;
                const isSelected = activeSection === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    className={`g-settings-nav-item${isSelected ? ' is-active' : ''}`}
                    aria-current={isSelected ? 'page' : undefined}
                    onClick={() => selectSection(section.id)}
                    data-testid={`mobile-${section.testId}`}
                  >
                    <Icon size={17} />
                    <span>{section.label}</span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        <div className="g-settings-shell">
          {/* Desktop Unified Settings Navigation */}
          <nav
            className="g-settings-sidebar"
            role="tablist"
            aria-label="Settings sections"
            aria-orientation="vertical"
            data-testid="settings-tabs"
          >
            {SETTINGS_SECTIONS.map((section, index) => {
              const Icon = section.icon;
              const isSelected = activeSection === section.id;
              return (
                <button
                  key={section.id}
                  ref={(node) => {
                    tabButtonRefs.current[section.id] = node;
                  }}
                  type="button"
                  role="tab"
                  id={`settings-tab-${section.id}`}
                  aria-selected={isSelected}
                  aria-controls={`settings-tabpanel-${section.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  className={`g-settings-nav-item${isSelected ? ' is-active' : ''}`}
                  onClick={() => selectSection(section.id)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                  data-testid={section.testId}
                >
                  <Icon size={16} />
                  <span>{section.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Section Content */}
          <div
            className="g-settings-content"
            role="tabpanel"
            id={`settings-tabpanel-${activeSection}`}
            aria-labelledby={`settings-tab-${activeSection}`}
          >
            {activeSection === 'account' && (
              <AccountSettingsPanel onSelectSection={selectSection} />
            )}

            {activeSection === 'providers' && (
              <div className="g-settings-stack" data-testid="settings-panel-providers">
                {/* Global Notifications */}
                {errorBanner && (
                  <div data-testid="settings-error-banner">
                    <Alert
                      type={errorBannerCategory === 'conflict' ? 'warning' : errorBannerCategory === 'session_expired' ? 'info' : 'error'}
                      title={errorBannerTitle}
                      message={errorBanner}
                      onDismiss={() => {
                        setErrorBanner(null);
                        setErrorBannerTitle(undefined);
                      }}
                      action={
                        errorBannerCategory === 'conflict' ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => loadSettings()}
                            data-testid="settings-conflict-refresh-btn"
                          >
                            Refresh Settings
                          </Button>
                        ) : errorBannerCategory === 'session_expired' ? (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => requireLogin(path)}
                            data-testid="settings-reauth-btn"
                          >
                            Sign in again
                          </Button>
                        ) : undefined
                      }
                    />
                  </div>
                )}

                {successBanner && (
                  <div data-testid="settings-success-banner">
                    <Alert type="success" message={successBanner} onDismiss={() => setSuccessBanner(null)} />
                  </div>
                )}

                {/* Content Area */}
                {loading ? (
                  <div className="g-settings-loading" data-testid="settings-loading-state" role="status">
                    <SpinnerIcon size={24} />
                    <span>Loading provider credentials...</span>
                  </div>
                ) : initialLoadFailed || (!hasLoaded && errorBanner) ? (
                  <div className="g-settings-error-box" data-testid="settings-initial-error-state">
                    <p>Unable to load provider credentials. Please check your connection and try again.</p>
                    <Button
                      variant="primary"
                      onClick={() => loadSettings()}
                      icon={<RefreshCwIcon size={14} />}
                      data-testid="settings-load-retry-btn"
                    >
                      Retry Loading Settings
                    </Button>
                  </div>
                ) : hasLoaded ? (
                  <div className="g-settings-stack">
                    <GeminiProviderCard
                      credential={credential}
                      preference={preference}
                      onModeChange={handleModeChange}
                      onValidate={handleValidateCredential}
                      onOpenSaveModal={() => setIsSaveModalOpen(true)}
                      onOpenDeleteModal={() => setIsDeleteModalOpen(true)}
                      isValidating={isValidating}
                      isSavingMode={isSavingMode}
                      validationFeedback={validationFeedback}
                      onDismissValidationFeedback={() => setValidationFeedback(null)}
                    />
                    <GigaKeyUsageCard
                      state={usageState}
                      activeMode={preference.mode}
                      credentialStatus={credential?.status ?? null}
                      onRefresh={() => void loadUsage(activeModeRef.current, preference, credential)}
                      onRequireLogin={() => requireLogin(path)}
                    />
                  </div>
                ) : null}
              </div>
            )}

            {activeSection === 'personalization' && (
              <div className="g-settings-stack" data-testid="settings-panel-personalization">
                <div className="g-settings-inline-link-card">
                  <div>
                    <strong>Looking for My Skills Library?</strong>
                    <p>Install, publish, and toggle built-in or private skills in the dedicated Skills workspace.</p>
                  </div>
                  <Link to="/skills" className="g-btn g-btn--secondary g-btn--small">
                    <WorkflowIcon size={15} />
                    Open Skills Library
                  </Link>
                </div>
                <PersonalizationView />
              </div>
            )}

            {activeSection === 'appearance' && <AppearanceSettingsPanel />}
          </div>
        </div>
      </div>

      {/* Add / Replace Key Modal */}
      <SaveCredentialModal
        isOpen={isSaveModalOpen}
        onClose={() => setIsSaveModalOpen(false)}
        onSave={handleSaveCredential}
        existingCredential={credential}
      />

      {/* Delete Key Confirmation Modal */}
      <DeleteCredentialModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteCredential}
        credential={credential}
        activeMode={preference.mode}
      />
    </div>
  );
};
