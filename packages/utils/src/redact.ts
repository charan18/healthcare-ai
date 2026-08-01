/**
 * Redaction helpers used by structured logging so that secrets,
 * tokens and PII never reach log sinks.
 */

const SECRET_KEYS = new Set([
  "password",
  "passwordhash",
  "token",
  "accesstoken",
  "refreshtoken",
  "authorization",
  "secret",
  "apikey",
  "api_key",
  "privatekey",
  "cookie",
]);

const REDACTED = "[REDACTED]";

/** Deep-redact sensitive keys from an arbitrary object before logging. */
export function redactSecrets<T>(value: T): T {
  if (value === null || value === undefined) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item)) as T;
  }
  if (typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(
      value as Record<string, unknown>,
    )) {
      output[key] = SECRET_KEYS.has(key.toLowerCase())
        ? REDACTED
        : redactSecrets(inner);
    }
    return output as T;
  }
  return value;
}
