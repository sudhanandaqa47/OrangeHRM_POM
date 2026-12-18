import { test, Page } from '@playwright/test';
import { ActionError, FrameworkError, errorText } from './errors';
import { log } from './logger';
import { formatDate } from './dateUtils';

/**
 * @step() decorator for page object methods (business steps like "add employee").
 *
 * 1. Report step: every decorated method is a named step in the Playwright and
 *    Allure reports, nested the way methods call each other:
 *      PimPage: add employee ({"id":"123","firstName":"Auto kxq",...})
 *        Fill "First Name" with "Auto kxq"
 *        BasePage: save
 * 2. Log: start, end and duration go to the execution log (utils/logger.ts).
 * 3. Errors: one central place.
 *      - Failed expect() checks pass through unchanged (they are test failures,
 *        and their message already says what was expected).
 *      - Framework errors (ActionError, NavigationError...) pass through: they
 *        already carry their context.
 *      - Any other error becomes an ActionError naming the step and the URL,
 *        with the original as its cause.
 * 4. Evidence: after each top-level step a screenshot is attached to it.
 *    Turn off with STEP_SCREENSHOTS=off (end-of-test screenshot, video and trace stay).
 *
 * Custom title, with {0}, {1}... for the arguments:  @step('Log in as {0}')
 * A custom title is also how to keep a secret argument out of the report.
 */

const STEP_SCREENSHOTS = process.env.STEP_SCREENSHOTS !== 'off';

// How deep we are in nested steps; only the outermost one takes a screenshot.
let depth = 0;

/** "addEmployee" -> "add employee" */
function humanize(name: string): string {
  return name.replace(/([A-Z])/g, ' $1').toLowerCase();
}

/** Short, readable text for an argument. Password fields are masked. */
function describe(arg: unknown): string {
  if (typeof arg === 'string') return `"${arg}"`;
  if (arg instanceof Date) return formatDate(arg);
  if (arg === null || arg === undefined || typeof arg !== 'object') return String(arg);
  if ((arg as object).constructor?.name === 'Locator') return String(arg);
  return JSON.stringify(arg, function (this: Record<string, unknown>, key, value) {
    if (/password/i.test(key)) return '*****';
    return this[key] instanceof Date ? formatDate(this[key] as Date) : value;
  });
}

function title(custom: string | undefined, className: string, method: string, args: unknown[]): string {
  if (custom) return custom.replace(/\{(\d+)\}/g, (_, i: string) => describe(args[Number(i)]));
  const shown = args.length ? ` (${args.map(describe).join(', ')})` : '';
  return `${className}: ${humanize(method)}${shown}`;
}

/** True for a failed expect() check (Playwright marks those with matcherResult). */
function isAssertion(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'matcherResult' in error;
}

export function step(customTitle?: string) {
  return function <This extends { page: Page }, Args extends unknown[], Return>(
    target: (this: This, ...args: Args) => Promise<Return>,
    context: ClassMethodDecoratorContext<This, (this: This, ...args: Args) => Promise<Return>>,
  ) {
    return async function (this: This, ...args: Args): Promise<Return> {
      const name = title(customTitle, this.constructor.name, String(context.name), args);

      // box: true makes a failure point at the test line that called the step.
      return test.step(name, async () => {
        depth++;
        const started = Date.now();
        log.info(`${'  '.repeat(depth - 1)}▶ ${name}`);
        try {
          const result = await target.call(this, ...args);
          log.info(`${'  '.repeat(depth - 1)}✔ ${name} (${Date.now() - started} ms)`);
          return result;
        } catch (error) {
          log.error(`${'  '.repeat(depth - 1)}✖ ${name} (${Date.now() - started} ms): ${errorText(error)}`);
          if (isAssertion(error) || error instanceof FrameworkError) throw error;
          throw new ActionError(`Step "${name}" failed on ${this.page.url()}\n  Cause: ${errorText(error)}`, { cause: error });
        } finally {
          depth--;
          if (depth === 0 && STEP_SCREENSHOTS) await screenshot(this.page, name);
        }
      }, { box: true });
    };
  };
}

async function screenshot(page: Page, name: string) {
  if (page.isClosed()) return;
  try {
    const body = await page.screenshot({ timeout: 5_000 });
    await test.info().attach(`Screenshot: ${name}`, { body, contentType: 'image/png' });
  } catch {
    // Evidence only: a screenshot that fails (page navigating, closing) must not fail the test.
  }
}
