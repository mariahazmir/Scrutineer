import { invoke } from '@forge/bridge';
import type { ValidationDetail } from './types';

type Envelope<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string; details?: ValidationDetail[] } };

type InvokePayload = Parameters<typeof invoke>[1];

/** A failed resolver call. `details` carries per-field problems for VALIDATION (FR-056). */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly details: ValidationDetail[] = [],
  ) {
    super(message);
  }
}

/**
 * Calls a resolver and returns its data, or throws ApiError. `@forge/bridge` 7.x may wrap the
 * result as `{ body, metadata }`, so unwrap it here.
 */
export async function call<T>(name: string, payload?: InvokePayload): Promise<T> {
  let res: unknown;
  try {
    res = await invoke(name, payload);
  } catch {
    throw new ApiError('UPSTREAM', 'Could not reach Scrutineer. Please try again.');
  }
  if (res && typeof res === 'object' && 'body' in res && !('ok' in res)) {
    res = (res as { body: unknown }).body;
  }
  const envelope = res as Envelope<T> | undefined;
  if (!envelope || typeof envelope !== 'object' || !('ok' in envelope)) {
    throw new ApiError('UPSTREAM', 'Scrutineer sent an unexpected response. Please try again.');
  }
  if (!envelope.ok) {
    throw new ApiError(envelope.error.code, envelope.error.message, envelope.error.details);
  }
  return envelope.data;
}

export function errorOf(error: unknown): ApiError {
  return error instanceof ApiError
    ? error
    : new ApiError('UPSTREAM', 'Something went wrong. Please try again.');
}

/** Index validation details by "checkId|field" (or "|field" for definition-level problems). */
export function detailMap(details: ValidationDetail[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const d of details) {
    const key = `${d.checkId ?? ''}|${d.field}`;
    if (!map.has(key)) map.set(key, d.message);
  }
  return map;
}
