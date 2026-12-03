import { AppError } from '../auth/auth-validation.js';

export const CHAT_RATE_WINDOW_MS = 60_000;
const MAX_TRACKED_OWNERS = 4096;

export class ChatRateLimitError extends AppError {
  constructor(message: string, readonly retryAfterSeconds: number, code = 'RATE_LIMITED') {
    super(code, message, 429);
  }
}

/** Process-local safety control for all authenticated generation requests. */
export class ChatRequestLimiter {
  private readonly owners = new Map<string, { readonly expiresAt: number; used: number }>();

  constructor(private readonly limit: number, private readonly now: () => number = () => performance.now()) {}

  consume(ownerId: string): void {
    const now = this.now();
    for (const [owner, window] of this.owners) {
      // Windows have a fixed duration and enter the map in chronological order.
      if (window.expiresAt > now) break;
      this.owners.delete(owner);
    }
    const current = this.owners.get(ownerId);
    if (current) {
      if (current.used >= this.limit) {
        throw new ChatRateLimitError('Chat request limit reached. Wait before trying again.', Math.ceil((current.expiresAt - now) / 1000));
      }
      current.used++;
      return;
    }
    if (this.owners.size >= MAX_TRACKED_OWNERS) throw new ChatRateLimitError('Chat is busy. Try again shortly.', 60);
    this.owners.set(ownerId, { expiresAt: now + CHAT_RATE_WINDOW_MS, used: 1 });
  }
}
