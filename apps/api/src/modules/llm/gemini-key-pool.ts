import { ProviderCredential } from './provider-credential.js';
import type { ProviderTransport } from './providers/gemini/gemini-provider.js';
import { geminiCredentialRejected } from './providers/gemini/credential-response.js';

/** Backend-only pool. No retries after accepting a successful HTTP stream. */
export class GeminiKeyPool {
  #entries: { credential: ProviderCredential; disabled: boolean }[];
  #cursor = 0;
  #readyAt = 0;
  constructor(keys: readonly string[], private readonly now: () => number = Date.now) {
    if (!keys.length || keys.length > 8) throw new Error('Invalid Gemini key pool configuration');
    this.#entries = [...new Set(keys)].map(key => ({ credential: new ProviderCredential(key, 'platform'), disabled: false }));
  }
  toJSON(): object { return { configured: true }; }

  async request(transport: ProviderTransport, url: string, init: RequestInit, beforeAttempt: () => Promise<void>): Promise<Response> {
    const attempted = new Set<number>();
    while (attempted.size < this.#entries.length) {
      init.signal?.throwIfAborted();
      const now = this.now();
      if (this.#readyAt > now) {
        return new Response(null, { status: 429, headers: { 'Retry-After': String(Math.ceil((this.#readyAt - now) / 1000)) } });
      }
      let selected = -1;
      for (let offset = 0; offset < this.#entries.length; offset++) {
        const index = (this.#cursor + offset) % this.#entries.length;
        const entry = this.#entries[index]!;
        if (!attempted.has(index) && !entry.disabled) { selected = index; break; }
      }
      if (selected < 0) break;
      const entry = this.#entries[selected]!;
      this.#cursor = (selected + 1) % this.#entries.length;
      attempted.add(selected);
      const headers = new Headers(init.headers);
      for (const [name, value] of Object.entries(entry.credential.transportHeaders())) headers.set(name, value);
      // Transport exceptions propagate to the adapter's sanitization boundary;
      // they are not replayed because the upstream may have accepted the request.
      await beforeAttempt();
      init.signal?.throwIfAborted();
      const response = await transport(url, { ...init, headers });
      if (init.signal?.aborted) { void response.body?.cancel().catch(() => {}); init.signal.throwIfAborted(); }
      if (response.status === 429) {
        const raw = response.headers.get('retry-after');
        const receivedAt = this.now();
        const delay = raw === null ? 30000 : /^\d+(?:\.\d+)?$/.test(raw) ? Number(raw) * 1000 : Date.parse(raw) - receivedAt;
        // Limits may apply to the entire provider project. Never try another key after a 429.
        this.#readyAt = Math.max(this.#readyAt, receivedAt + (Number.isFinite(delay) ? Math.max(1000, delay) : 30000));
        return response; // The adapter disposes of the error body without reading it.
      }
      const rejected = await geminiCredentialRejected(response, init.signal ?? undefined);
      if (init.signal?.aborted) { void response.body?.cancel().catch(() => {}); init.signal.throwIfAborted(); }
      if (!rejected) return response;
      entry.disabled = true;
      void response.body?.cancel().catch(() => {});
    }
    init.signal?.throwIfAborted();
    return new Response(null, { status: 403 });
  }
}
