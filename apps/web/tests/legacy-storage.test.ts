import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearLegacyFixtureStorage } from '../src/app/legacy-storage.js';

describe('retired fixture storage cleanup', () => {
  afterEach(() => vi.restoreAllMocks());

  it('removes the four identified keys and preserves unrelated user data', () => {
    const keys = ['giga_api_mode', 'giga_demo_workspaces_v1', 'giga_demo_runs_v1'];
    for (const key of keys) localStorage.setItem(key, 'legacy');
    sessionStorage.setItem('giga_mock_auth_active', 'true');
    localStorage.setItem('giga_theme', 'light');
    localStorage.setItem('user-preferences', 'keep');
    sessionStorage.setItem('unrelated-session', 'keep');
    clearLegacyFixtureStorage();
    clearLegacyFixtureStorage();
    for (const key of keys) expect(localStorage.getItem(key)).toBeNull();
    expect(sessionStorage.getItem('giga_mock_auth_active')).toBeNull();
    expect(localStorage.getItem('giga_theme')).toBe('light');
    expect(localStorage.getItem('user-preferences')).toBe('keep');
    expect(sessionStorage.getItem('unrelated-session')).toBe('keep');
  });

  it('continues session cleanup when local storage is blocked', () => {
    sessionStorage.setItem('giga_mock_auth_active', 'true');
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new DOMException('Blocked'); });
    expect(() => clearLegacyFixtureStorage()).not.toThrow();
    expect(sessionStorage.getItem('giga_mock_auth_active')).toBeNull();
  });

  it('permits startup when both storage areas are blocked', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new DOMException('Blocked'); });
    vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => { throw new DOMException('Blocked'); });
    expect(() => clearLegacyFixtureStorage()).not.toThrow();
  });
});
