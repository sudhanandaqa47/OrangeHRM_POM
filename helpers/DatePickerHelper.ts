import { expect, Locator, Page, test } from '@playwright/test';
import { TIMEOUTS } from '../config/timeouts';
import { ActionError } from '../utils/errors';
import { tryOrFallback } from '../utils/resilience';
import { formatDate, monthName, parseDate } from '../utils/dateUtils';
import { UiActions } from './UiActions';

/**
 * OrangeHRM date fields. The date format comes from the field's placeholder
 * (e.g. "yyyy-dd-mm" on the demo site, but admins can change it), so this works
 * whatever format the site is set to.
 *
 * setDate:  types the date and checks the field shows it.
 *           Fallback: opens the calendar and picks year -> month -> day.
 */
export class DatePickerHelper {
  private readonly calendar: Locator;

  constructor(private readonly page: Page, private readonly ui: UiActions) {
    this.calendar = page.locator('.oxd-calendar-wrapper');
  }

  /** The date input of a form field, found by its exact label, e.g. 'Date of Birth'. */
  inputByLabel(label: string): Locator {
    return this.page.locator('.oxd-input-group', { has: this.page.getByText(label, { exact: true }) })
      .locator('.oxd-date-input input');
  }

  /** The field's date format, read from its placeholder. */
  async formatOf(input: Locator): Promise<string> {
    const placeholder = (await this.ui.getAttribute(input, 'placeholder')) ?? '';
    if (!/yyyy/.test(placeholder) || !/mm/.test(placeholder) || !/dd/.test(placeholder)) {
      throw new ActionError(`Cannot tell the date format of ${input}: placeholder is "${placeholder}"`);
    }
    return placeholder;
  }

  async setDate(input: Locator, date: Date, name?: string) {
    const format = await this.formatOf(input);
    const text = formatDate(date, format);

    await test.step(`Set date ${name ? `"${name}"` : input} to ${text}`, async () => {
      await tryOrFallback(`type date ${text}`,
        async () => {
          await this.ui.fill(input, text, name);
          await this.ui.press('Tab'); // closes the calendar popup the field opens
          await expect(input).toHaveValue(text, { timeout: TIMEOUTS.short });
        },
        async () => {
          await this.ui.clear(input, name);
          await this.pickInCalendar(input, date);
          await expect(input).toHaveValue(text, { timeout: TIMEOUTS.short });
        });
    }, { box: true });
  }

  /** Reads the field's date (as a Date), using the field's own format. */
  async getDate(input: Locator, name?: string): Promise<Date> {
    const format = await this.formatOf(input);
    return parseDate(await this.ui.getValue(input, name), format);
  }

  /** Opens the calendar and picks the year, then the month, then the day. */
  private async pickInCalendar(input: Locator, date: Date) {
    await this.ui.click(input, 'date field');
    await expect(this.calendar).toBeVisible({ timeout: TIMEOUTS.action });

    await this.ui.click(this.calendar.locator('.oxd-calendar-selector-year'), 'year selector');
    await this.ui.click(this.calendar.locator('.oxd-calendar-dropdown--option', { hasText: String(date.getFullYear()) }),
      `year ${date.getFullYear()}`);

    await this.ui.click(this.calendar.locator('.oxd-calendar-selector-month'), 'month selector');
    await this.ui.click(this.calendar.locator('.oxd-calendar-dropdown--option', { hasText: monthName(date) }),
      `month ${monthName(date)}`);

    await this.ui.click(
      this.calendar.locator('.oxd-calendar-date', { hasText: new RegExp(`^${date.getDate()}$`) }),
      `day ${date.getDate()}`,
    );
  }
}
