import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { step } from '../utils/step';
import { ROUTES } from '../config/routes';

export class LeavePage extends BasePage {
  // ---------- Locators ----------
  readonly applyLink: Locator;
  readonly nameInput: Locator;

  constructor(page: Page) {
    super(page);
    this.applyLink = page.getByRole('link', { name: 'Apply' });
    this.nameInput = this.inputByLabel('Name');
  }

  // ---------- Admin: configuration ----------

  @step()
  async openLeaveTypes() {
    await this.openMenu('Leave');
    await this.openTopMenu('Configure', 'Leave Types', ROUTES.leaveTypes);
  }

  @step()
  async addLeaveType(name: string) {
    await this.clickAdd();
    await this.ui.fill(this.nameInput, name, 'Name');
    await this.saveAndExpect(ROUTES.leaveTypes);
  }

  // ---------- ESS: own leave ----------

  /** For an ESS user, Leave opens "My Leave List". */
  @step()
  async openMyLeave() {
    await this.openMenu('Leave');
    await this.wait.forUrl(/leave\/viewMyLeaveList/);
  }

  @step()
  async openApply() {
    await this.ui.click(this.applyLink, 'Apply tab');
    await this.wait.forUrl(/leave\/applyLeave/);
  }

  @step()
  async openMyEntitlements() {
    await this.openTopMenu('Entitlements', 'My Entitlements', ROUTES.myEntitlements);
  }
}
