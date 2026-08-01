/**
 * Injection token for the shared Redis client.
 *
 * A string token (not a Symbol) so tests, e2e harnesses and future
 * feature modules can reference the provider without importing module
 * internals — the same pattern used for provider tokens across NestJS.
 */
export const REDIS_CLIENT = "REDIS_CLIENT";
