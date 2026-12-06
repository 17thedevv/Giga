import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { AuthService } from '../auth/auth-service.js';
import { createAuthMiddleware } from '../auth/auth-middleware.js';
import { ValidationError } from '../auth/auth-validation.js';
import { MemoryItemsRepository } from './items.js';
import { parseCreateMemoryInput, parseMemoryId, parseMemoryIdempotencyKey, parseMemoryPageOptions, parsePatchMemoryInput } from './items-validation.js';

export function createMemoryItemRoutes(repository: MemoryItemsRepository, authService: AuthService): Hono {
  const router = new Hono();
  router.use('*', createAuthMiddleware(authService));
  router.use('*', bodyLimit({ maxSize: 16384, onError: () => { throw new ValidationError('Memory request body is too large'); } }));
  router.use('*', async (c, next) => {
    c.header('Cache-Control', 'private, no-store');
    await next();
  });

  router.get('/', async c => {
    const page = await repository.list(c.get('user').id, parseMemoryPageOptions(c.req.queries()));
    return c.json(page);
  });
  router.post('/', async c => {
    const body: unknown = await c.req.json().catch(() => { throw new ValidationError('Invalid JSON payload'); });
    const result = await repository.create(
      c.get('user').id,
      parseCreateMemoryInput(body),
      parseMemoryIdempotencyKey(c.req.header('Idempotency-Key')),
    );
    return c.json({ memory: result.item }, result.replayed ? 200 : 201);
  });
  router.get('/:id', async c => c.json({ memory: await repository.get(c.get('user').id, parseMemoryId(c.req.param('id'))) }));
  router.patch('/:id', async c => {
    const body: unknown = await c.req.json().catch(() => { throw new ValidationError('Invalid JSON payload'); });
    const memory = await repository.patch(c.get('user').id, parseMemoryId(c.req.param('id')), parsePatchMemoryInput(body));
    return c.json({ memory });
  });
  router.delete('/:id', async c => {
    await repository.delete(c.get('user').id, parseMemoryId(c.req.param('id')));
    return c.body(null, 204);
  });
  return router;
}
