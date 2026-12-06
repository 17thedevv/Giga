import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { AuthService } from '../auth/auth-service.js';
import { createAuthMiddleware } from '../auth/auth-middleware.js';
import { ValidationError } from '../auth/auth-validation.js';
import { parseMemorySettingsPatch, type MemoryConsentRepository } from './consent.js';

export function createMemorySettingsRoutes(repository: MemoryConsentRepository, authService: AuthService): Hono {
  const router = new Hono();
  router.use('*', createAuthMiddleware(authService));
  router.use('*', bodyLimit({ maxSize: 4096, onError: () => { throw new ValidationError('Memory settings body is too large'); } }));
  router.get('/settings', async c => {
    if (Object.keys(c.req.queries()).length) throw new ValidationError('Unexpected Memory settings query parameter');
    c.header('Cache-Control', 'private, no-store');
    return c.json({ settings: await repository.get(c.get('user').id) });
  });
  router.patch('/settings', async c => {
    if (Object.keys(c.req.queries()).length) throw new ValidationError('Unexpected Memory settings query parameter');
    c.header('Cache-Control', 'private, no-store');
    const body: unknown = await c.req.json().catch(() => { throw new ValidationError('Invalid JSON payload'); });
    return c.json({ settings: await repository.patch(c.get('user').id, parseMemorySettingsPatch(body)) });
  });
  return router;
}
