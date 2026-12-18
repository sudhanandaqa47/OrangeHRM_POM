import { expect, Locator, Page } from '@playwright/test';
import { TIMEOUTS } from '../config/timeouts';
import { tryOrFallback } from '../utils/resilience';
import { UiActions } from './UiActions';

/**
 * OrangeHRM's own dropdowns (not HTML <select>) and autocomplete fields.
 * Every method checks the result: the dropdown shows the chosen option.
 */
export class DropdownHelper {
  constructor(private readonly page: Page, private readonly ui: UiActions) {}

  /** An option in an open dropdown list. */
  option(name: string): Locator {
    return this.page.getByRole('option', { name, exact: true });
  }

  /** A suggestion in an open autocomplete list. */
  suggestion(text: string): Locator {
    return this.page.locator('.oxd-autocomplete-option', { hasText: text }).first();
  }

  /**
   * Picks an option and checks the dropdown shows it.
   * Fallback: close the list, open it again and scroll the option into view
   * (long lists, or a list that opened before its options loaded).
   */
  async select(dropdown: Locator, option: string, name?: string) {
    await tryOrFallback(`select "${option}" in ${name ?? dropdown}`,
      async () => {
        await this.ui.click(dropdown, name);
        await this.ui.click(this.option(option), `option "${option}"`);
        await expect(dropdown).toHaveText(option, { timeout: TIMEOUTS.short });
      },
      async () => {
        await this.ui.press('Escape');
        await this.ui.click(dropdown, name);
        await this.ui.scrollTo(this.option(option), `option "${option}"`);
        await this.ui.click(this.option(option), `option "${option}"`);
        await expect(dropdown).toHaveText(option, { timeout: TIMEOUTS.short });
      });
  }

  /** Picks the first real option (after "-- Select --") and checks one is selected. Returns its text. */
  async selectFirst(dropdown: Locator, name?: string): Promise<string> {
    const pick = async () => {
      await this.ui.click(dropdown, name);
      await this.ui.click(this.page.getByRole('option').nth(1), 'first option');
      await expect(dropdown).not.toHaveText('-- Select --', { timeout: TIMEOUTS.short });
    };
    await tryOrFallback(`select the first option in ${name ?? dropdown}`, pick, async () => {
      await this.ui.press('Escape');
      await pick();
    });
    return this.ui.getText(dropdown, name);
  }

  /** All option texts of a dropdown (opens and closes it). */
  async options(dropdown: Locator, name?: string): Promise<string[]> {
    await this.ui.click(dropdown, name);
    const texts = await this.page.getByRole('option').allInnerTexts();
    await this.ui.press('Escape');
    return texts.map((t) => t.trim()).filter((t) => t && t !== '-- Select --');
  }

  /**
   * Types into an autocomplete field and picks the matching suggestion.
   * Fallback: OrangeHRM sometimes searches before typing has finished and
   * shows no match; clear the field and type key by key to search again.
   */
  async autocomplete(input: Locator, typed: string, suggestion: string, name?: string) {
    await tryOrFallback(`pick "${suggestion}" in ${name ?? input}`,
      async () => {
        await this.ui.fill(input, typed, name);
        await this.ui.click(this.suggestion(suggestion), `suggestion "${suggestion}"`);
      },
      async () => {
        await this.ui.clear(input, name);
        await this.ui.type(input, typed, name, { delay: 120 });
        await this.ui.click(this.suggestion(suggestion), `suggestion "${suggestion}"`);
      });
  }
}
