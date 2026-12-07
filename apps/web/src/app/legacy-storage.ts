/** Remove only retired fixture selectors/state; preserve user preferences. */
export function clearLegacyFixtureStorage(): void {
  try {
    for (const key of ['giga_api_mode', 'giga_demo_workspaces_v1', 'giga_demo_runs_v1']) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Storage can be unavailable. Authentication still comes from the server.
  }
  try {
    window.sessionStorage.removeItem('giga_mock_auth_active');
  } catch {
    // A blocked storage area must not prevent startup or authorize a session.
  }
}
