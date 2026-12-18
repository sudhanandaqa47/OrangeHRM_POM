/**
 * All waits in one place. Each layer gets its own limit, so a hung step fails
 * in seconds (and its fallback or retry gets a chance) instead of using up the
 * whole test timeout.
 */
export const TIMEOUTS = {
  /** One test, all steps included. */
  test: 120_000,
  /** One click, fill, etc. (Playwright actionTimeout). */
  action: 15_000,
  /** One page load (Playwright navigationTimeout) and landing checks. */
  navigation: 30_000,
  /** expect() checks in tests. */
  expect: 10_000,
  /** Waiting for OrangeHRM's loading spinners to go. */
  ready: 15_000,
  /** Quick checks after an action, e.g. "did the value stick?". */
  short: 5_000,
} as const;

/** How often and how fast to retry actions that are safe to repeat. */
export const RETRY = {
  attempts: 3,
  delayMs: 2_000,
} as const;
