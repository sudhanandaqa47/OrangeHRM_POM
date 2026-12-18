import fs from 'fs';
import { expect, Locator, Page, test } from '@playwright/test';
import { TIMEOUTS } from '../config/timeouts';
import { ActionError, FrameworkError, errorText } from '../utils/errors';
import { tryOrFallback } from '../utils/resilience';
import { log } from '../utils/logger';
import { WaitHelper } from './WaitHelper';

/**
 * Every element event goes through a method here. Pages never call
 * locator.click(), locator.fill() etc. directly.
 *
 * Each method:
 *   1. checks before: page ready, session active, element visible (and enabled)
 *   2. performs the event, with its own time limit (TIMEOUTS.action)
 *   3. checks after, where there is something to check (value, checked state)
 *   4. tries an alternate way if the main one fails (logged as "⚠ Fallback")
 *   5. on failure throws an ActionError naming the event, the element and the URL
 *   6. shows up as a named step in the reports, and in the execution log
 *
 * `name` is the element's readable name for logs and errors, e.g. 'Save button'.
 * Leave it out and the locator's selector is used.
 */
export class UiActions {
  private readonly wait: WaitHelper;

  /** requiresLogin: false only for the login page (no session check before events). */
  constructor(private readonly page: Page, requiresLogin = true) {
    this.wait = new WaitHelper(page, requiresLogin);
  }

  // ---------- The wrapper every event goes through ----------

  /**
   * Runs one event as a report step. Errors from the framework (already typed)
   * pass through; anything else becomes an ActionError with the event, the
   * element and the URL, keeping the original error as the cause.
   */
  private async perform<T>(event: string, name: string, action: () => Promise<T>): Promise<T> {
    const title = `${event} ${name}`;
    return test.step(title, async () => {
      log.info(title);
      try {
        return await action();
      } catch (error) {
        log.error(`${title} failed: ${errorText(error)}`);
        if (error instanceof FrameworkError) throw error;
        throw new ActionError(`Could not ${event.toLowerCase()} ${name} on ${this.page.url()}\n  Cause: ${errorText(error)}`, { cause: error });
      }
    }, { box: true });
  }

  /** Check before an event: page ready, and the element visible (and enabled, for inputs and buttons). */
  private async ready(el: Locator, { enabled = true } = {}) {
    await this.wait.forPageReady();
    await expect(el, 'element should be visible').toBeVisible({ timeout: TIMEOUTS.action });
    if (enabled) await expect(el, 'element should be enabled').toBeEnabled({ timeout: TIMEOUTS.short });
  }

  private label(el: Locator, name?: string) {
    return name ? `"${name}"` : String(el);
  }

  // ---------- Mouse ----------

  /** Click. Fallback: scroll the element into view and click again (covers sticky headers, toasts on top). */
  async click(el: Locator, name?: string) {
    await this.perform('Click', this.label(el, name), async () => {
      await this.ready(el);
      await tryOrFallback(`click ${this.label(el, name)}`,
        () => el.click(),
        async () => {
          await el.scrollIntoViewIfNeeded();
          await el.click({ timeout: TIMEOUTS.short });
        });
    });
  }

  async doubleClick(el: Locator, name?: string) {
    await this.perform('Double-click', this.label(el, name), async () => {
      await this.ready(el);
      await el.dblclick();
    });
  }

  async rightClick(el: Locator, name?: string) {
    await this.perform('Right-click', this.label(el, name), async () => {
      await this.ready(el);
      await el.click({ button: 'right' });
    });
  }

  async hover(el: Locator, name?: string) {
    await this.perform('Hover over', this.label(el, name), async () => {
      await this.ready(el, { enabled: false });
      await el.hover();
    });
  }

  async dragAndDrop(source: Locator, target: Locator, sourceName?: string, targetName?: string) {
    await this.perform('Drag', `${this.label(source, sourceName)} to ${this.label(target, targetName)}`, async () => {
      await this.ready(source, { enabled: false });
      await expect(target).toBeVisible({ timeout: TIMEOUTS.action });
      await tryOrFallback('drag and drop',
        () => source.dragTo(target),
        async () => {
          // Fallback: move the mouse step by step (for apps that need real mouse moves).
          await source.hover();
          await this.page.mouse.down();
          const box = await target.boundingBox();
          if (!box) throw new Error('target has no size on screen');
          await this.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 10 });
          await this.page.mouse.up();
        });
    });
  }

  async scrollTo(el: Locator, name?: string) {
    await this.perform('Scroll to', this.label(el, name), () => el.scrollIntoViewIfNeeded());
  }

  // ---------- Keyboard and text ----------

  /**
   * Fill, then check the value stuck. OrangeHRM can overwrite a field when its
   * data loads late; the fallback clears the field and types key by key.
   * secret: true keeps the value out of logs and reports (passwords).
   */
  async fill(el: Locator, value: string, name?: string, { secret = false } = {}) {
    const shown = secret ? '*****' : `"${value}"`;
    await this.perform('Fill', `${this.label(el, name)} with ${shown}`, async () => {
      await this.ready(el);
      await tryOrFallback(`fill ${this.label(el, name)}`,
        async () => {
          await el.fill(value);
          await expect(el).toHaveValue(value, { timeout: TIMEOUTS.short });
        },
        async () => {
          await el.clear();
          await el.pressSequentially(value, { delay: 50 });
          await expect(el).toHaveValue(value, { timeout: TIMEOUTS.short });
        });
    });
  }

  /** Types key by key (for fields that react to each key, e.g. search-as-you-type). */
  async type(el: Locator, value: string, name?: string, { delay = 80, secret = false } = {}) {
    await this.perform('Type', `${secret ? '*****' : `"${value}"`} into ${this.label(el, name)}`, async () => {
      await this.ready(el);
      await el.pressSequentially(value, { delay });
    });
  }

  /** Clear, and check the field is empty. Fallback: select all + Delete. */
  async clear(el: Locator, name?: string) {
    await this.perform('Clear', this.label(el, name), async () => {
      await this.ready(el);
      await tryOrFallback(`clear ${this.label(el, name)}`,
        async () => {
          await el.clear();
          await expect(el).toHaveValue('', { timeout: TIMEOUTS.short });
        },
        async () => {
          await el.click();
          await el.press('ControlOrMeta+a');
          await el.press('Delete');
          await expect(el).toHaveValue('', { timeout: TIMEOUTS.short });
        });
    });
  }

  /** Presses a key on an element, e.g. 'Enter', or on the page when no element is given. */
  async press(key: string, el?: Locator, name?: string) {
    await this.perform('Press', `${key}${el ? ` on ${this.label(el, name)}` : ''}`, async () => {
      if (el) {
        await this.ready(el);
        await el.press(key);
      } else {
        await this.page.keyboard.press(key);
      }
    });
  }

  // ---------- Checkboxes, radios, switches ----------

  /** Checks a checkbox/radio and verifies it. Fallback: click it (custom styled inputs). */
  async check(el: Locator, name?: string) {
    await this.setChecked(el, true, name);
  }

  async uncheck(el: Locator, name?: string) {
    await this.setChecked(el, false, name);
  }

  private async setChecked(el: Locator, checked: boolean, name?: string) {
    await this.perform(checked ? 'Check' : 'Uncheck', this.label(el, name), async () => {
      await this.wait.forPageReady();
      await tryOrFallback(`${checked ? 'check' : 'uncheck'} ${this.label(el, name)}`,
        () => el.setChecked(checked),
        async () => {
          if ((await el.isChecked()) !== checked) await el.click({ force: true });
          await expect(el).toBeChecked({ checked, timeout: TIMEOUTS.short });
        });
    });
  }

  // ---------- Native <select> and files ----------

  /** For a real HTML <select>. (OrangeHRM's own dropdowns: use DropdownHelper.) */
  async selectOption(el: Locator, option: string, name?: string) {
    await this.perform('Select', `"${option}" in ${this.label(el, name)}`, async () => {
      await this.ready(el);
      await el.selectOption({ label: option });
    });
  }

  /** Uploads a file into a file input. Checks first that the file exists. */
  async uploadFile(el: Locator, filePath: string, name?: string) {
    await this.perform('Upload', `${filePath} to ${this.label(el, name)}`, async () => {
      if (!fs.existsSync(filePath)) throw new ActionError(`File to upload not found: ${filePath}`);
      await this.wait.forPageReady();
      await el.setInputFiles(filePath);
    });
  }

  // ---------- Reading (no change to the page) ----------

  async getText(el: Locator, name?: string): Promise<string> {
    return this.perform('Read text of', this.label(el, name), async () => {
      await this.ready(el, { enabled: false });
      return (await el.innerText()).trim();
    });
  }

  async getValue(el: Locator, name?: string): Promise<string> {
    return this.perform('Read value of', this.label(el, name), async () => {
      await this.ready(el, { enabled: false });
      return el.inputValue();
    });
  }

  async getAttribute(el: Locator, attribute: string, name?: string): Promise<string | null> {
    return this.perform(`Read "${attribute}" of`, this.label(el, name), async () => {
      await expect(el).toBeAttached({ timeout: TIMEOUTS.action });
      return el.getAttribute(attribute);
    });
  }

  async count(el: Locator, name?: string): Promise<number> {
    return this.perform('Count', this.label(el, name), async () => {
      await this.wait.forPageReady();
      return el.count();
    });
  }

  /** Never throws: for "if it is there, do X" logic. */
  async isVisible(el: Locator, timeout: number = TIMEOUTS.short): Promise<boolean> {
    try {
      await el.waitFor({ state: 'visible', timeout });
      return true;
    } catch {
      return false;
    }
  }
}
