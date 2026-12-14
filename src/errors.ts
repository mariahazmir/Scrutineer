import type { UnavailableSource } from './engine/types';

/** Error codes from contracts/resolvers.md. Shared by adapters, services and resolvers. */
export type ErrorCode = 'NOT_CONFIGURED' | 'FORBIDDEN' | 'NOT_FOUND' | 'VALIDATION' | 'UPSTREAM';

export interface ValidationDetail {
  checkId?: string;
  field: string;
  message: string;
}

/** An expected failure with a code the UI can act on. Messages are safe to show to users. */
export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: ValidationDetail[],
    /** The HTTP status that caused it, when it came from a product API. */
    readonly status?: number,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

/**
 * A whole product could not be used on this run (FR-080, FR-088): no Assets on the site, no role
 * on the Assets schema, or Scrutineer not installed on Confluence. The service turns it into
 * the snapshot's `unavailable` list so the checks can say why.
 */
export class SourceUnavailable extends Error {
  constructor(readonly source: UnavailableSource) {
    super(`Source unavailable: ${source}`);
    this.name = 'SourceUnavailable';
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
