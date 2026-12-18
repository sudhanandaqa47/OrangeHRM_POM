import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { step } from '../utils/step';
import { ROUTES } from '../config/routes';

export class TimePage extends BasePage {
  // ---------- Locators ----------
  readonly nameInput: Locator;
  readonly descriptionInput: Locator;

  constructor(page: Page) {
    super(page);
    this.nameInput = this.inputByLabel('Name');
    this.descriptionInput = page.getByPlaceholder('Type description here');
  }

  // ---------- Actions ----------

  @step()
  async openCustomers() {
    await this.openMenu('Time');
    await this.openTopMenu('Project Info', 'Customers', ROUTES.customers);
  }

  @step()
  async addCustomer(name: string, description: string) {
    await this.clickAdd();
    await this.ui.fill(this.nameInput, name, 'Name');
    await this.ui.fill(this.descriptionInput, description, 'Description');
    await this.saveAndExpect(ROUTES.customers);
  }
}
