import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { step } from '../utils/step';

export class DirectoryPage extends BasePage {
  // ---------- Locators ----------
  readonly employeeNameInput: Locator;
  readonly cards: Locator;

  constructor(page: Page) {
    super(page);
    this.employeeNameInput = page.getByPlaceholder('Type for hints...');
    this.cards = page.locator('.orangehrm-directory-card');
  }

  // ---------- Actions ----------

  @step()
  async open() {
    await this.openMenu('Directory');
  }

  /** Types the name, picks the first matching suggestion and searches. */
  @step()
  async searchEmployee(name: string) {
    await this.dropdown.autocomplete(this.employeeNameInput, name, name, 'Employee Name');
    await this.search();
  }
}
