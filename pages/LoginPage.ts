import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { step } from '../utils/step';
import { ROUTES } from '../config/routes';
import { TIMEOUTS } from '../config/timeouts';
import { AuthError, ActionError } from '../utils/errors';

export class LoginPage extends BasePage {
  // ---------- Locators ----------
  readonly username: Locator;
  readonly password: Locator;
  readonly loginButton: Locator;
  readonly loginError: Locator;

  constructor(page: Page) {
    // The login page is the one page that runs without a session.
    super(page, { requiresLogin: false });
    this.username = page.getByPlaceholder('Username');
    this.password = page.getByPlaceholder('Password');
    this.loginButton = page.getByRole('button', { name: 'Login' });
    // Only "Invalid credentials" means the login was refused. The page can also
    // show a leftover "Session Expired" notice, which is not about this login.
    this.loginError = page.locator('.oxd-alert-content-text', { hasText: 'Invalid credentials' });
  }

  // ---------- Actions ----------

  @step()
  async goto() {
    await this.browser.goto(ROUTES.login);
    await this.wait.forUrl(/auth\/login/);
  }

  /**
   * Logs in and waits for the dashboard.
   * Throws AuthError when the site says "Invalid credentials" (wrong or deleted
   * user), so that is not mistaken for a slow page.
   */
  @step('Log in as {0}')
  async login(username: string, password: string) {
    await this.ui.fill(this.username, username, 'Username');
    await this.ui.fill(this.password, password, 'Password', { secret: true });
    await this.ui.click(this.loginButton, 'Login button');

    // Whichever comes first: the dashboard, or the login error message.
    const outcome = await Promise.race([
      this.page.waitForURL(/dashboard/, { timeout: TIMEOUTS.navigation }).then(() => 'dashboard'),
      this.loginError.waitFor({ state: 'visible', timeout: TIMEOUTS.navigation }).then(() => 'error'),
    ]).catch(() => 'timeout');

    if (outcome === 'error') {
      const text = (await this.loginError.innerText()).trim();
      throw new AuthError(`Login refused for "${username}": ${text}. The user may have been deleted (the demo site resets its data).`);
    }
    if (outcome === 'timeout') {
      throw new ActionError(`Login as "${username}" did not reach the dashboard within ${TIMEOUTS.navigation} ms (page: ${this.page.url()})`);
    }
  }
}
