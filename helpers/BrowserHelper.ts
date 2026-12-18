import { BrowserContext, Dialog, FrameLocator, Locator, Page, test } from '@playwright/test';
import { TIMEOUTS } from '../config/timeouts';
import { ActionError, EnvironmentError, errorText } from '../utils/errors';
import { retry } from '../utils/resilience';
import { log } from '../utils/logger';

/** Page-level events: navigation, reload, tabs, dialogs, frames, cookies. */
export class BrowserHelper {
  constructor(private readonly page: Page) {}

  /**
   * Opens a URL (absolute, or relative to baseURL). Retried on network errors
   * and timeouts: opening a page is safe to repeat.
   */
  async goto(url: string) {
    await test.step(`Open ${url}`, async () => {
      log.info(`Open ${url}`);
      try {
        await retry(`open ${url}`, () => this.page.goto(url, { timeout: TIMEOUTS.navigation }));
      } catch (error) {
        throw new EnvironmentError(`Could not open ${url}: ${errorText(error)}`, { cause: error });
      }
    }, { box: true });
  }

  async reload() {
    await test.step('Reload the page', async () => {
      log.info('Reload');
      await retry('reload', () => this.page.reload({ timeout: TIMEOUTS.navigation }));
    }, { box: true });
  }

  async goBack() {
    await test.step('Go back', async () => {
      log.info('Go back');
      await this.page.goBack({ timeout: TIMEOUTS.navigation });
    }, { box: true });
  }

  /** Clicks something that opens a new tab, and returns that tab once it has loaded. */
  async clickAndSwitchToNewTab(trigger: Locator, name?: string): Promise<Page> {
    return test.step(`Open a new tab from ${name ?? trigger}`, async () => {
      try {
        const [newPage] = await Promise.all([
          this.page.context().waitForEvent('page', { timeout: TIMEOUTS.action }),
          trigger.click(),
        ]);
        await newPage.waitForLoadState('domcontentloaded', { timeout: TIMEOUTS.navigation });
        log.info(`Switched to new tab ${newPage.url()}`);
        return newPage;
      } catch (error) {
        throw new ActionError(`No new tab opened from ${name ?? trigger}: ${errorText(error)}`, { cause: error });
      }
    }, { box: true });
  }

  /**
   * Accepts (or dismisses) the next browser dialog (alert/confirm/prompt) that
   * the action opens, and returns its message. Fails if no dialog appears.
   */
  async handleDialog(action: () => Promise<unknown>, { accept = true, promptText }: { accept?: boolean; promptText?: string } = {}): Promise<string> {
    return test.step(`${accept ? 'Accept' : 'Dismiss'} the browser dialog`, async () => {
      let message: string | undefined;
      const handler = async (dialog: Dialog) => {
        message = dialog.message();
        log.info(`Dialog (${dialog.type()}): ${message}`);
        await (accept ? dialog.accept(promptText) : dialog.dismiss());
      };
      this.page.once('dialog', handler);
      try {
        await action();
        if (message === undefined) {
          await this.page.waitForEvent('dialog', { timeout: TIMEOUTS.short }).catch(() => undefined);
        }
      } finally {
        this.page.off('dialog', handler);
      }
      if (message === undefined) throw new ActionError('Expected a browser dialog, but none appeared');
      return message;
    }, { box: true });
  }

  /** An iframe, to find elements inside it: frame('#editor').locator('p'). */
  frame(selector: string): FrameLocator {
    return this.page.frameLocator(selector);
  }

  context(): BrowserContext {
    return this.page.context();
  }

  async clearCookies() {
    await this.page.context().clearCookies();
  }
}
