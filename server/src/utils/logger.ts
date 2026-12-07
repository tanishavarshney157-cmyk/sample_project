const SENSITIVE_KEYS = new Set([
  'password',
  'passwordHash',
  'token',
  'accessToken',
  'refreshToken',
  'secret',
  'authorization',
  'cookie',
  'privateKey',
  'apiKey',
  'otp',
  'resetToken',
]);

export function redactSensitive(value: unknown, depth = 0): unknown {
  if (depth > 5 || value === null || value === undefined) return value;
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => redactSensitive(item, depth + 1));

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(k) || /secret|token|password|key/i.test(k)) {
      out[k] = '[REDACTED]';
    } else {
      out[k] = redactSensitive(v, depth + 1);
    }
  }
  return out;
}

export const logger = {
  info(message: string, meta?: unknown) {
    console.log(
      JSON.stringify({
        level: 'info',
        timestamp: new Date().toISOString(),
        message,
        ...(meta !== undefined ? { meta: redactSensitive(meta) } : {}),
      })
    );
  },
  warn(message: string, meta?: unknown) {
    console.warn(
      JSON.stringify({
        level: 'warn',
        timestamp: new Date().toISOString(),
        message,
        ...(meta !== undefined ? { meta: redactSensitive(meta) } : {}),
      })
    );
  },
  error(message: string, meta?: unknown) {
    console.error(
      JSON.stringify({
        level: 'error',
        timestamp: new Date().toISOString(),
        message,
        ...(meta !== undefined ? { meta: redactSensitive(meta) } : {}),
      })
    );
  },
};
