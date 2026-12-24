export type LogLevel = 'info' | 'warn' | 'error';

export interface LogMetadata {
  [key: string]: unknown;
}

function serializeError(err: unknown): Record<string, unknown> {
  if (err instanceof Error) {
    return {
      errorName: err.name,
      errorMessage: err.message,
    };
  }
  if (typeof err === 'string') {
    return { errorMessage: err };
  }
  return { errorDetail: String(err) };
}

function emit(level: LogLevel, scope: string, message: string, meta?: LogMetadata): void {
  const payload = {
    ts: new Date().toISOString(),
    level,
    scope,
    message,
    ...(meta || {}),
  };
  const line = JSON.stringify(payload);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export function logInfo(scope: string, message: string, meta?: LogMetadata): void {
  emit('info', scope, message, meta);
}

export function logWarn(scope: string, message: string, meta?: LogMetadata): void {
  emit('warn', scope, message, meta);
}

export function logError(
  scope: string,
  message: string,
  error?: unknown,
  meta?: LogMetadata
): void {
  emit('error', scope, message, {
    ...(error !== undefined ? serializeError(error) : {}),
    ...(meta || {}),
  });
}
