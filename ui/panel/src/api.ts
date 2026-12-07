import { invoke } from '@forge/bridge';

/** Resolver response envelope (contracts/resolvers.md). */
export type Envelope<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };

type InvokePayload = Parameters<typeof invoke>[1];

/**
 * Calls a resolver and returns its envelope. `@forge/bridge` 7.x may wrap the result as
 * `{ body, metadata }`, so unwrap it here; components only ever see the envelope.
 */
export async function call<T>(name: string, payload?: InvokePayload): Promise<Envelope<T>> {
  const res = (await invoke<Envelope<T>>(name, payload)) as unknown;
  if (res && typeof res === 'object' && 'body' in res && !('ok' in res)) {
    return (res as { body: Envelope<T> }).body;
  }
  return res as Envelope<T>;
}
