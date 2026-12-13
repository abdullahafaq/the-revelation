import type { ReciteErrorKind } from './types.ts';

export function classifyReciteError(error: unknown, secureContext = true): ReciteErrorKind {
  if (!secureContext) return 'insecure-context';
  const name =
    error && typeof error === 'object' && 'name' in error ? String((error as { name?: unknown }).name) : '';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return 'mic-denied';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'NotReadableError':
    case 'OverconstrainedError':
      return 'mic-unavailable';
    case 'ModelIntegrityError':
      return 'integrity-failed';
    default:
      return 'download-failed';
  }
}
