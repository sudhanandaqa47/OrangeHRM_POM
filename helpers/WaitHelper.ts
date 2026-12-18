import { expect, Locator, Page, Response, test } from '@playwright/test';
import { TIMEOUTS } from '../config/timeouts';
import { NavigationError, SessionExpiredError } from '../utils/errors';
import { log } from '../utils/logger';

/**
 * Waits and landing checks. No fixed sleeps anywhere: every wait is for a
 * condition, with a time limit from config/timeouts.ts.
 */
export class WaitHelper {
  /** OrangeHRM's loading spinners (page, form and table loaders). */
  private readonly loaders: Locator;
  /** Red messages under form fields, e.g. "Required", "Already exists". */
  private readonly fieldErrors: Locator;

  /** requiresLogin: false only for the login page. */
  constructor(private readonly page: Page, private readonly requiresLogin = true) {
    this.loaders = page.locator('.oxd-loading-spinner, .oxd-form-loader');
    this.fieldErrors = page.locator('.oxd-input-field-error-message');
  }

  onLoginPage(): boolean {
    return this.page.url().includes('/auth/login');
  }

  /**
   * Check before any event: the session is still active and the page has
   * finished loading. A spinner that never goes is logged, not thrown: the
   * event itself then fails with its own, more precise error if it can't run.
   */
  async forPageReady({ checkSession = true } = {}) {
    if (checkSession && this.requiresLogin && this.onLoginPage()) {
      throw new SessionExpiredError(
        'The session ended: the browser is on the login page. The OrangeHRM demo site resets its data '
        + 'and sessions now and then; rerun the tests.',
      );
    }
    try {
      await expect(this.loaders).toHaveCount(0, { timeout: TIMEOUTS.ready });
    } catch {
      log.warn(`Page still showing a loading spinner after ${TIMEOUTS.ready} ms (${this.page.url()}); continuing.`);
    }
  }

  /**
   * Check after an action: the browser is on the expected screen.
   * On failure the error says where the browser is instead, and lists any form
   * validation messages (the usual reason a Save did not move on).
   */
  async forUrl(url: string | RegExp, timeout: number = TIMEOUTS.navigation) {
    const pattern = typeof url === 'string' ? new RegExp(url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) : url;
    await test.step(`Check the page is ${pattern}`, async () => {
      try {
        await expect(this.page).toHaveURL(pattern, { timeout });
      } catch (error) {
        if (this.requiresLogin && this.onLoginPage()) {
          throw new SessionExpiredError(`Expected ${pattern}, but the session ended (login page shown).`, { cause: error });
        }
        const formErrors = (await this.fieldErrors.allInnerTexts()).map((t) => t.trim()).filter(Boolean);
        throw new NavigationError(
          `Expected to be on ${pattern}, but the page is ${this.page.url()}`
          + (formErrors.length ? `\n  The form shows: ${formErrors.join(', ')}` : ''),
          { cause: error },
        );
      }
    }, { box: true });
  }

  /** Runs an action and waits for the API response it triggers (whose URL contains urlPart). */
  async forResponse(urlPart: string, action: () => Promise<unknown>): Promise<Response> {
    return test.step(`Wait for the "${urlPart}" response`, async () => {
      const response = this.page.waitForResponse((res) => res.url().includes(urlPart), { timeout: TIMEOUTS.navigation });
      await action();
      try {
        return await response;
      } catch (error) {
        throw new NavigationError(`No "${urlPart}" response within ${TIMEOUTS.navigation} ms`, { cause: error });
      }
    }, { box: true });
  }

  /**
   * Runs an action and returns the text of the toast message it shows
   * (e.g. "Success Successfully Saved"), or '' if none appeared.
   * Toasts disappear after a few seconds, so this listens while the action runs
   * instead of looking afterwards (which misses them on a slow site).
   */
  async toastDuring(action: () => Promise<unknown>): Promise<string> {
    // Most screens use .oxd-toast; some (e.g. Buzz) show the same message in another element.
    const toasts = this.page.locator('.oxd-toast')
      .or(this.page.getByText(/^\s*Successfully (Saved|Updated|Deleted)\s*$/));
    // An old toast still on screen would be mistaken for the new one: let it go first.
    if (await toasts.count()) await toasts.last().waitFor({ state: 'detached', timeout: TIMEOUTS.short }).catch(() => undefined);

    const seen = toasts.first().waitFor({ state: 'visible', timeout: TIMEOUTS.navigation })
      .then(async () => (await toasts.first().innerText()).replace(/\s+/g, ' ').trim())
      .catch(() => '');
    await action();
    const text = await seen;
    log.info(`Toast: ${text || '(none)'}`);
    return text;
  }

  async forVisible(el: Locator, timeout: number = TIMEOUTS.action) {
    await el.waitFor({ state: 'visible', timeout });
  }

  async forHidden(el: Locator, timeout: number = TIMEOUTS.action) {
    await el.waitFor({ state: 'hidden', timeout });
  }
}
