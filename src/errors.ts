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

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
