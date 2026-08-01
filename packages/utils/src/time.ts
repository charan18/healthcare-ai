/**
 * Time helpers. All platform timestamps are UTC ISO-8601 strings;
 * rendering to local time is a presentation-layer concern (i18n-ready).
 */

export function nowIso(): string {
  return new Date().toISOString();
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Returns true when `date` is in the past relative to `reference` (defaults to now). */
export function isPast(date: Date, reference: Date = new Date()): boolean {
  return date.getTime() < reference.getTime();
}
