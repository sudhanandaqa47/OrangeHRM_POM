import { test } from '@playwright/test';
import { RETRY } from '../config/timeouts';
import { ActionError, errorText, isFatal, isTransient } from './errors';
import { log } from './logger';

/**
 * Retry and fallback, used by the helpers in helpers/ (and anything else).
 *
 * retry()          tries an action again; ONLY for actions that are safe to
 *                  repeat (opening a page). Never for actions that create data:
 *                  a retried "Save" can create the record twice.
 * tryOrFallback()  runs the main action; if it fails, runs an alternate way
 *                  to reach the same result.
 *
 * Both are visible in the reports: every retry and every fallback adds a step
 * (↻ / ⚠), a log line and, for fallbacks, a "fallback" annotation on the test.
 * So a test that passed through a workaround never looks like a clean pass.
 */

export function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function retry<T>(
  name: string,
  action: () => Promise<T>,
  options: { attempts?: number; delayMs?: number; retryIf?: (error: unknown) => boolean } = {},
): Promise<T> {
  const { attempts = RETRY.attempts, delayMs = RETRY.delayMs, retryIf = isTransient } = options;

  for (let attempt = 1; ; attempt++) {
    try {
      return await action();
    } catch (error) {
      if (attempt >= attempts || isFatal(error) || !retryIf(error)) throw error;
      log.warn(`${name}: attempt ${attempt} of ${attempts} failed (${errorText(error)}). Retrying in ${delayMs} ms.`);
      await test.step(`↻ Retry ${attempt}/${attempts - 1}: ${name}`, () => sleep(delayMs));
    }
  }
}

export async function tryOrFallback<T>(
  name: string,
  primary: () => Promise<T>,
  fallback: () => Promise<T>,
): Promise<T> {
  try {
    return await primary();
  } catch (primaryError) {
    if (isFatal(primaryError)) throw primaryError;

    const reason = errorText(primaryError);
    log.warn(`Fallback used for "${name}". Main action failed: ${reason}`);
    test.info().annotations.push({ type: 'fallback', description: `${name}: ${reason}` });

    return await test.step(`⚠ Fallback: ${name}`, async () => {
      try {
        return await fallback();
      } catch (fallbackError) {
        if (isFatal(fallbackError)) throw fallbackError;
        throw new ActionError(
          `"${name}" failed, and so did its fallback.\n  Main action: ${reason}\n  Fallback: ${errorText(fallbackError)}`,
          { cause: fallbackError },
        );
      }
    });
  }
}
