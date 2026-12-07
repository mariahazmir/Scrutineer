/**
 * Resolver response envelope (contracts/resolvers.md): every response is either
 * `{ ok: true, data }` or `{ ok: false, error: { code, message, details? } }`.
 */
import { AppError, type ErrorCode, type ValidationDetail } from '../errors';

export interface EnvelopeError {
  code: ErrorCode;
  message: string;
  details?: ValidationDetail[];
}

export type Envelope<T> = { ok: true; data: T } | { ok: false; error: EnvelopeError };

export const UNEXPECTED_MESSAGE = 'Something went wrong while talking to Jira. Please try again.';

export function ok<T>(data: T): Envelope<T> {
  return { ok: true, data };
}

export function fail(
  code: ErrorCode,
  message: string,
  details?: ValidationDetail[],
): Envelope<never> {
  const error: EnvelopeError = { code, message };
  if (details && details.length > 0) error.details = details;
  return { ok: false, error };
}

/**
 * Turn a thrown error into a failure envelope. AppErrors keep their code and message.
 * Anything else becomes a generic UPSTREAM error so internal details never reach the UI.
 */
export function toFailure(error: unknown): Envelope<never> {
  if (error instanceof AppError) return fail(error.code, error.message, error.details);
  return fail('UPSTREAM', UNEXPECTED_MESSAGE);
}

/** Wrap a resolver function so it always returns an envelope and never throws. */
export function withEnvelope<Req, T>(
  fn: (req: Req) => Promise<T> | T,
): (req: Req) => Promise<Envelope<T>> {
  return async (req) => {
    try {
      return ok(await fn(req));
    } catch (error) {
      if (!(error instanceof AppError)) console.error('Unexpected resolver error', error);
      return toFailure(error);
    }
  };
}
