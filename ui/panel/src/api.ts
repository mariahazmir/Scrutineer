import { invoke, requestJira } from '@forge/bridge';

/** Resolver response envelope (contracts/resolvers.md). */
export type Envelope<T> =
  { ok: true; data: T } | { ok: false; error: { code: string; message: string } };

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

/**
 * Display names for "Overridden by" (FR-031), read as the user. Returns what it can: missing
 * names fall back to a generic label in the UI rather than failing the panel.
 */
export async function displayNames(accountIds: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(accountIds)].filter((id) => /^[\w:-]+$/.test(id));
  if (unique.length === 0) return {};
  try {
    const query = unique.map((id) => `accountId=${encodeURIComponent(id)}`).join('&');
    const res = await requestJira(`/rest/api/3/user/bulk?${query}`);
    if (!res.ok) return {};
    const body = (await res.json()) as { values?: { accountId: string; displayName?: string }[] };
    const names: Record<string, string> = {};
    for (const user of body.values ?? []) {
      if (user.displayName) names[user.accountId] = user.displayName;
    }
    return names;
  } catch {
    return {};
  }
}
