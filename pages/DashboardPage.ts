import { Locator } from '@playwright/test';
import { BasePage } from './BasePage';
import { step } from '../utils/step';
import { ROUTES } from '../config/routes';

export class DashboardPage extends BasePage {
  // ---------- Locators that take a value ----------

  /** A dashboard widget, by its title, e.g. 'Time at Work'. */
  widget(title: string): Locator {
    return this.page.getByText(title, { exact: true });
  }

  /** A Quick Launch button, e.g. 'Assign Leave'. */
  quickLaunchButton(name: string): Locator {
    return this.page.getByRole('button', { name });
  }

  // ---------- Actions ----------

  /** Opens the dashboard. Doesn't check where it landed: the caller decides (it may be the login page). */
  @step()
  async goto() {
    await this.browser.goto(ROUTES.dashboard);
    await this.wait.forPageReady({ checkSession: false });
  }

  @step()
  async quickLaunch(name: string) {
    await this.ui.click(this.quickLaunchButton(name), `${name} quick launch`);
  }
}
