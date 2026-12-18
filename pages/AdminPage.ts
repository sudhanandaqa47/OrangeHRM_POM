import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { Employee } from '../utils/testData';
import { step } from '../utils/step';
import { ROUTES } from '../config/routes';

/** The Admin module: User Management, Job, Organization, Qualifications. */
export class AdminPage extends BasePage {
  // ---------- Locators ----------
  // System Users / Add User
  readonly resetButton: Locator;
  readonly firstFilterValue: Locator;
  readonly employeeNameInput: Locator;
  readonly usernameInput: Locator;
  readonly passwordInput: Locator;
  readonly confirmPasswordInput: Locator;

  // Shared by the Job, Organization and Qualifications forms
  readonly nameInput: Locator;
  readonly jobTitleInput: Locator;
  readonly descriptionInput: Locator;
  readonly noteInput: Locator;
  readonly cityInput: Locator;
  readonly zipInput: Locator;

  constructor(page: Page) {
    super(page);
    this.resetButton = page.getByRole('button', { name: 'Reset' });
    this.firstFilterValue = page.locator('.oxd-select-text-input').first();
    this.employeeNameInput = page.getByPlaceholder('Type for hints...');
    this.usernameInput = this.inputByLabel('Username');
    this.passwordInput = page.locator('input[type="password"]').nth(0);
    this.confirmPasswordInput = page.locator('input[type="password"]').nth(1);

    this.nameInput = this.inputByLabel('Name');
    this.jobTitleInput = this.inputByLabel('Job Title');
    this.descriptionInput = page.getByPlaceholder('Type description here');
    this.noteInput = page.getByPlaceholder('Add note');
    this.cityInput = this.inputByLabel('City');
    this.zipInput = this.inputByLabel('Zip/Postal Code');
  }

  // ---------- Locators that take a value ----------

  /** The User Role cell (3rd column) of a System Users row. */
  userRoleCell(row: Locator): Locator {
    return this.table.cell(row, 3);
  }

  // ---------- User Management ----------

  /** Opens Admin; it lands on System Users. */
  @step()
  async openUserManagement() {
    await this.openMenu('Admin');
    await this.wait.forUrl(ROUTES.systemUsers);
  }

  @step()
  async searchUsers(role: string, status: string) {
    await this.selectDropdown('User Role', role);
    await this.selectDropdown('Status', status);
    await this.search();
  }

  @step()
  async searchUserByUsername(username: string) {
    await this.ui.fill(this.usernameInput, username, 'Username');
    await this.search();
  }

  @step()
  async resetSearch() {
    await this.ui.click(this.resetButton, 'Reset button');
    await this.wait.forPageReady();
  }

  /** Creates a login for an existing employee with the given User Role. */
  @step()
  async addSystemUser(role: 'Admin' | 'ESS', emp: Employee) {
    await this.openUserManagement();
    await this.clickAdd();
    await this.wait.forUrl(/admin\/saveSystemUser/);

    await this.selectDropdown('User Role', role);
    await this.dropdown.autocomplete(this.employeeNameInput, emp.firstName, `${emp.firstName} ${emp.lastName}`, 'Employee Name');
    await this.selectDropdown('Status', 'Enabled');
    await this.ui.fill(this.usernameInput, emp.username!, 'Username');
    await this.ui.fill(this.passwordInput, emp.password!, 'Password', { secret: true });
    await this.ui.fill(this.confirmPasswordInput, emp.password!, 'Confirm Password', { secret: true });
    await this.saveAndExpect(ROUTES.systemUsers);
  }

  // ---------- Job ----------

  @step()
  async openJobTitles() {
    await this.openMenu('Admin');
    await this.openTopMenu('Job', 'Job Titles', ROUTES.jobTitles);
  }

  @step()
  async addJobTitle(title: string, description?: string, note?: string) {
    await this.clickAdd();
    await this.ui.fill(this.jobTitleInput, title, 'Job Title');
    if (description) await this.ui.fill(this.descriptionInput, description, 'Job Description');
    if (note) await this.ui.fill(this.noteInput, note, 'Note');
    await this.saveAndExpect(ROUTES.jobTitles);
  }

  @step()
  async openEmploymentStatus() {
    await this.openMenu('Admin');
    await this.openTopMenu('Job', 'Employment Status', ROUTES.employmentStatus);
  }

  @step()
  async addEmploymentStatus(name: string) {
    await this.clickAdd();
    await this.ui.fill(this.nameInput, name, 'Name');
    await this.saveAndExpect(ROUTES.employmentStatus);
  }

  /** On an edit form with a Name field: changes the name and saves. */
  @step()
  async rename(newName: string) {
    await this.ui.fill(this.nameInput, newName, 'Name');
    await this.save();
  }

  // ---------- Organization ----------

  @step()
  async openLocations() {
    await this.openMenu('Admin');
    await this.openTopMenu('Organization', 'Locations', ROUTES.locations);
  }

  @step()
  async addLocation(location: { name: string; city: string; country: string; zip: string }) {
    await this.clickAdd();
    await this.ui.fill(this.nameInput, location.name, 'Name');
    await this.ui.fill(this.cityInput, location.city, 'City');
    await this.selectDropdown('Country', location.country);
    await this.ui.fill(this.zipInput, location.zip, 'Zip/Postal Code');
    await this.saveAndExpect(ROUTES.locations);
  }

  @step()
  async searchLocation(name: string) {
    await this.ui.fill(this.nameInput, name, 'Name');
    await this.search();
  }

  // ---------- Qualifications ----------

  @step()
  async openSkills() {
    await this.openMenu('Admin');
    await this.openTopMenu('Qualifications', 'Skills', ROUTES.skills);
  }

  @step()
  async addSkill(name: string, description: string) {
    await this.clickAdd();
    await this.ui.fill(this.nameInput, name, 'Name');
    await this.ui.fill(this.descriptionInput, description, 'Description');
    await this.saveAndExpect(ROUTES.skills);
  }

  /** On an edit form with a description box: changes it and saves. */
  @step()
  async updateDescription(description: string) {
    await this.ui.fill(this.descriptionInput, description, 'Description');
    await this.save();
  }
}
