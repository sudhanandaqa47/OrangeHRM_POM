import { expect, Locator, Page } from '@playwright/test';
import { step } from '../utils/step';
import { MODULE_URLS } from '../config/routes';
import { TIMEOUTS } from '../config/timeouts';
import { ActionError } from '../utils/errors';
import { tryOrFallback } from '../utils/resilience';
import { UiActions } from '../helpers/UiActions';
import { WaitHelper } from '../helpers/WaitHelper';
import { BrowserHelper } from '../helpers/BrowserHelper';
import { DropdownHelper } from '../helpers/DropdownHelper';
import { DatePickerHelper } from '../helpers/DatePickerHelper';
import { TableHelper } from '../helpers/TableHelper';

/**
 * Parts every OrangeHRM page shares: side menu, top-bar menus, form fields,
 * dropdowns, tables, messages and the user menu. Other pages extend this.
 *
 * Page classes never call locator.click() / fill() / ... directly. Every event
 * goes through the helpers below, which add checks before and after, a logged
 * fallback, typed errors and a report step:
 *   this.ui        click, fill, type, clear, check, hover, press, upload, read...
 *   this.dropdown  OrangeHRM dropdowns and autocomplete fields
 *   this.date      date fields (type, or pick in the calendar)
 *   this.table     list tables: rows, cells, columns
 *   this.wait      page ready, landing checks, API responses
 *   this.browser   navigation, reload, tabs, dialogs, frames
 */
export class BasePage {
  readonly page: Page;
  readonly ui: UiActions;
  readonly wait: WaitHelper;
  readonly browser: BrowserHelper;
  readonly dropdown: DropdownHelper;
  readonly date: DatePickerHelper;
  readonly table: TableHelper;

  // ---------- Locators ----------
  readonly userDropdown: Locator;
  readonly userName: Locator;
  readonly rows: Locator;
  readonly addButton: Locator;
  readonly saveButton: Locator;
  readonly searchButton: Locator;
  readonly confirmDeleteButton: Locator;
  readonly menuSearchInput: Locator;

  /**
   * Text of the toast the last saving action showed (save, saveAndExpect,
   * deleteRow...), e.g. "Success Successfully Saved". Tests check this instead
   * of looking for the toast afterwards, when it may already be gone.
   */
  lastToast = '';

  /** requiresLogin: false only for the login page (no session check before events). */
  constructor(page: Page, { requiresLogin = true } = {}) {
    this.page = page;
    this.ui = new UiActions(page, requiresLogin);
    this.wait = new WaitHelper(page, requiresLogin);
    this.browser = new BrowserHelper(page);
    this.dropdown = new DropdownHelper(page, this.ui);
    this.date = new DatePickerHelper(page, this.ui);
    this.table = new TableHelper(page, this.ui);

    this.userDropdown = page.locator('.oxd-userdropdown-tab');
    this.userName = page.locator('.oxd-userdropdown-name');
    this.rows = this.table.rows;
    this.addButton = page.getByRole('button', { name: 'Add' });
    this.saveButton = page.getByRole('button', { name: 'Save' });
    this.searchButton = page.getByRole('button', { name: 'Search' });
    this.confirmDeleteButton = page.getByRole('button', { name: 'Yes, Delete' });
    this.menuSearchInput = page.locator('.oxd-main-menu-search input');
  }

  // ---------- Locators that take a value ----------

  /** Side menu link, e.g. 'Admin'. */
  menuLink(name: string): Locator {
    return this.page.getByRole('link', { name, exact: true });
  }

  /** Top-bar dropdown tab, e.g. 'Job'. */
  topMenuTab(name: string): Locator {
    return this.page.locator('.oxd-topbar-body-nav-tab', { hasText: name });
  }

  /** An item in an open menu, e.g. 'Job Titles' or 'Logout'. */
  menuItem(name: string): Locator {
    return this.page.getByRole('menuitem', { name });
  }

  /** The input of a form field, found by its exact label, e.g. 'City'. */
  inputByLabel(label: string): Locator {
    return this.page.locator('.oxd-input-group', { has: this.page.getByText(label, { exact: true }) }).locator('input');
  }

  /** The dropdown of a form field, found by its exact label, e.g. 'Country'. */
  dropdownByLabel(label: string): Locator {
    return this.page.locator('.oxd-input-group', { has: this.page.getByText(label, { exact: true }) }).locator('.oxd-select-text');
  }

  heading(name: string): Locator {
    return this.page.getByRole('heading', { name });
  }

  /** Any text on the page, e.g. a toast like 'Successfully Saved'. */
  message(text: string, exact = false): Locator {
    return this.page.getByText(text, { exact });
  }

  /** The table row that contains the text. */
  row(text: string): Locator {
    return this.table.row(text);
  }

  /** Rows whose column (1-based) does NOT show exactly this text. */
  rowsWhereColumnIsNot(column: number, text: string): Locator {
    return this.table.rowsWhereColumnIsNot(column, text);
  }

  editIcon(row: Locator): Locator {
    return row.locator('.bi-pencil-fill');
  }

  deleteIcon(row: Locator): Locator {
    return row.locator('.bi-trash');
  }

  // ---------- Actions ----------

  /** Selects an option in the dropdown of a labelled form field, e.g. ('Country', 'India'). */
  @step()
  async selectDropdown(label: string, option: string) {
    await this.dropdown.select(this.dropdownByLabel(label), option, label);
  }

  /** Picks the first real option (after "-- Select --") in a labelled dropdown. */
  @step()
  async selectFirstOption(label: string) {
    await this.dropdown.selectFirst(this.dropdownByLabel(label), label);
  }

  /**
   * Opens a module from the side menu and checks it opened.
   * Fallback: find it with the side menu's search box, then click it.
   */
  @step()
  async openMenu(name: string) {
    const expected = MODULE_URLS[name];
    if (!expected) throw new ActionError(`No URL check for side menu "${name}": add it to MODULE_URLS in config/routes.ts`);

    await tryOrFallback(`open side menu "${name}"`,
      async () => {
        await this.ui.click(this.menuLink(name), `${name} menu`);
        await this.wait.forUrl(expected, TIMEOUTS.action);
      },
      async () => {
        await this.ui.fill(this.menuSearchInput, name, 'menu search');
        await this.ui.click(this.menuLink(name), `${name} menu`);
        await this.wait.forUrl(expected);
      });
  }

  /**
   * Opens a top-bar dropdown menu item, e.g. ('Job', 'Job Titles', ROUTES.jobTitles),
   * and checks the screen opened. Fallback: open the screen by its URL.
   */
  @step()
  async openTopMenu(tab: string, item: string, url: string) {
    await tryOrFallback(`open "${tab} > ${item}"`,
      async () => {
        await this.ui.click(this.topMenuTab(tab), `${tab} tab`);
        await this.ui.click(this.menuItem(item), `${item} item`);
        await this.wait.forUrl(url, TIMEOUTS.action);
      },
      async () => {
        await this.browser.goto(url);
        await this.wait.forUrl(url);
      });
  }

  @step()
  async clickAdd() {
    await this.ui.click(this.addButton, 'Add button');
  }

  /** Clicks Save and waits for the page to settle (no session check after: some saves end it). */
  @step()
  async save() {
    this.lastToast = await this.wait.toastDuring(() => this.ui.click(this.saveButton, 'Save button'));
    await this.wait.forPageReady({ checkSession: false });
  }

  /**
   * Clicks Save and checks the app went to the expected screen. If it didn't,
   * the error lists the form's messages ("Required", "Already exists").
   * (No retry: a second Save could create the record twice.)
   */
  @step()
  async saveAndExpect(url: string | RegExp) {
    this.lastToast = await this.wait.toastDuring(async () => {
      await this.ui.click(this.saveButton, 'Save button');
      await this.wait.forUrl(url);
    });
  }

  @step()
  async search() {
    await this.ui.click(this.searchButton, 'Search button');
    await this.wait.forPageReady();
  }

  @step()
  async editRow(row: Locator) {
    await this.ui.click(this.editIcon(row), 'edit icon');
  }

  @step()
  async deleteRow(row: Locator) {
    await this.ui.click(this.deleteIcon(row), 'delete icon');
    this.lastToast = await this.wait.toastDuring(() => this.ui.click(this.confirmDeleteButton, 'Yes, Delete button'));
    await expect(this.confirmDeleteButton).toBeHidden({ timeout: TIMEOUTS.action });
  }

  /** Opens the user menu (top right) and clicks an item, e.g. 'Change Password'. */
  @step()
  async openUserMenu(item: string) {
    await this.ui.click(this.userDropdown, 'user menu');
    await this.ui.click(this.menuItem(item), `${item} item`);
  }

  @step()
  async logout() {
    // OrangeHRM sends the next login back to the last visited page,
    // so go to Dashboard before logging out.
    await this.openMenu('Dashboard');
    await this.openUserMenu('Logout');
    await this.wait.forUrl(/auth\/login/);
  }
}
