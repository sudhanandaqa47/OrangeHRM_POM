/**
 * The framework's error types. Each one says what kind of problem it is, so a
 * failure can be read (and grouped in Allure) without opening the trace:
 *
 *   ActionError         a UI step failed (click, fill, select...), with the step and URL
 *   NavigationError     an action did not land on the expected screen
 *   AuthError           login was refused (wrong or deleted user)
 *   SessionExpiredError the session ended mid-test (OrangeHRM demo resets)
 *   TestDataError       a CSV file, row, column or value is wrong or missing
 *   EnvironmentError    the site is down or setup output is missing
 *   DatabaseError       a database connection or query failed
 */
export class FrameworkError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class ActionError extends FrameworkError {}
export class NavigationError extends FrameworkError {}
export class AuthError extends FrameworkError {}
export class SessionExpiredError extends FrameworkError {}
export class TestDataError extends FrameworkError {}
export class EnvironmentError extends FrameworkError {}
export class DatabaseError extends FrameworkError {}

/**
 * Errors no retry or fallback can fix: bad data, a refused login or an ended
 * session. Helpers rethrow these at once instead of trying an alternate action.
 */
export function isFatal(error: unknown): boolean {
  return error instanceof TestDataError
    || error instanceof AuthError
    || error instanceof SessionExpiredError
    || error instanceof EnvironmentError;
}

/** Errors that may pass if the same action is simply tried again (slow or flaky network). */
export function isTransient(error: unknown): boolean {
  return /Timeout \d+ms exceeded|net::ERR_|ECONNRESET|ECONNREFUSED|ETIMEDOUT|socket hang up|\b50[234]\b/i.test(errorText(error));
}

/** An error's first line, for logs and messages. */
export function errorText(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text.split('\n')[0].trim();
}
