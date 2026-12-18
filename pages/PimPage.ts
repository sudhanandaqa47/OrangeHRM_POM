import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { Employee } from '../utils/testData';
import { step } from '../utils/step';

export class PimPage extends BasePage {
  // ---------- Locators ----------
  readonly addEmployeeLink: Locator;
  readonly employeeListLink: Locator;
  readonly firstNameInput: Locator;
  readonly lastNameInput: Locator;
  readonly employeeIdInput: Locator;
  readonly createLoginSwitch: Locator;
  readonly usernameInput: Locator;
  readonly passwordInput: Locator;
  readonly confirmPasswordInput: Locator;
  readonly employeeNameHeader: Locator;

  constructor(page: Page) {
    super(page);
    this.addEmployeeLink = page.getByRole('link', { name: 'Add Employee' });
    this.employeeListLink = page.getByRole('link', { name: 'Employee List' });
    this.firstNameInput = page.getByPlaceholder('First Name');
    this.lastNameInput = page.getByPlaceholder('Last Name');
    this.employeeIdInput = this.inputByLabel('Employee Id');
    this.createLoginSwitch = page.locator('.oxd-switch-input');
    this.usernameInput = this.inputByLabel('Username');
    this.passwordInput = page.locator('input[type="password"]').nth(0);
    this.confirmPasswordInput = page.locator('input[type="password"]').nth(1);
    this.employeeNameHeader = page.locator('.orangehrm-edit-employee-name h6');
  }

  // ---------- Actions ----------

  /**
   * Must be logged in as Admin. Adds the employee and waits for their details page.
   * Give username + password to also create a login (OrangeHRM makes it ESS).
   */
  @step()
  async addEmployee(emp: Employee) {
    await this.openMenu('PIM');
    await this.ui.click(this.addEmployeeLink, 'Add Employee');
    await this.wait.forUrl(/pim\/addEmployee/);
    await this.ui.fill(this.firstNameInput, emp.firstName, 'First Name');
    await this.ui.fill(this.lastNameInput, emp.lastName, 'Last Name');
    await this.ui.fill(this.employeeIdInput, emp.id, 'Employee Id');

    if (emp.username && emp.password) {
      await this.ui.click(this.createLoginSwitch, 'Create Login Details switch');
      await this.ui.fill(this.usernameInput, emp.username, 'Username');
      await this.ui.fill(this.passwordInput, emp.password, 'Password', { secret: true });
      await this.ui.fill(this.confirmPasswordInput, emp.password, 'Confirm Password', { secret: true });
    }

    await this.saveAndExpect(/viewPersonalDetails/);
  }

  @step()
  async searchByEmployeeId(id: string) {
    await this.ui.click(this.employeeListLink, 'Employee List');
    await this.wait.forUrl(/pim\/viewEmployeeList/);
    await this.ui.fill(this.employeeIdInput, id, 'Employee Id');
    await this.search();
  }
}
