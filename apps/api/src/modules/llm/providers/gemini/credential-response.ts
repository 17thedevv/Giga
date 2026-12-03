const MAX_ERROR_BYTES = 4096;

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

/** Classify Google auth failures without retaining or returning any provider error data. */
export async function geminiCredentialRejected(response: Response, signal?: AbortSignal): Promise<boolean> {
  if (response.status === 401 || response.status === 403) return true;
  if (response.status !== 400 || !response.body || !response.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    return false;
  }

  const reader = response.body.getReader();
  const cancel = (): void => { void reader.cancel().catch(() => {}); };
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let bytes = 0;
    let text = '';
    while (!signal?.aborted) {
      const chunk = await reader.read();
      if (signal?.aborted) return false;
      if (chunk.done) {
        const payload = record(JSON.parse(text + decoder.decode()));
        const details = record(payload?.error)?.details;
        return Array.isArray(details) && details.some((item: unknown) => {
          const info = record(item);
          return info?.['@type'] === 'type.googleapis.com/google.rpc.ErrorInfo' &&
            info.domain === 'googleapis.com' && info.reason === 'API_KEY_INVALID';
        });
      }
      bytes += chunk.value.byteLength;
      if (bytes > MAX_ERROR_BYTES) return false;
      text += decoder.decode(chunk.value, { stream: true });
    }
    return false;
  } catch {
    return false;
  } finally {
    signal?.removeEventListener('abort', cancel);
    cancel();
    reader.releaseLock();
  }
}
