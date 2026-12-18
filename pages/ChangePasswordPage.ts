import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { step } from '../utils/step';

export class ChangePasswordPage extends BasePage {
  // ---------- Locators ----------
  readonly currentPasswordInput: Locator;
  readonly newPasswordInput: Locator;
  readonly confirmPasswordInput: Locator;

  constructor(page: Page) {
    super(page);
    this.currentPasswordInput = page.locator('input[type="password"]').nth(0);
    this.newPasswordInput = page.locator('input[type="password"]').nth(1);
    this.confirmPasswordInput = page.locator('input[type="password"]').nth(2);
  }

  // ---------- Actions ----------

  /** Opens Change Password from the user menu (top right). */
  @step()
  async open() {
    await this.openUserMenu('Change Password');
    await this.wait.forUrl(/updatePassword/);
  }

  @step('Change password')
  async changePassword(currentPassword: string, newPassword: string) {
    await this.ui.fill(this.currentPasswordInput, currentPassword, 'Current Password', { secret: true });
    await this.ui.fill(this.newPasswordInput, newPassword, 'New Password', { secret: true });
    await this.ui.fill(this.confirmPasswordInput, newPassword, 'Confirm Password', { secret: true });
    await this.save();
  }
}
