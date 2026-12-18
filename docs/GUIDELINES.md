# Framework guidelines

How the framework is built, the rules to follow, and how to add tests, pages and data.

## Layers

```
tests/orangehrm/*.spec.ts     WHAT is tested: steps and checks, no selectors
        |
pages/*.ts                    WHERE: locators and business actions per screen (Page Object Model)
        |
helpers/*.ts                  HOW: every browser event, with checks, fallback, logging, typed errors
        |
utils/  config/  test-data/   shared services: errors, logging, retry, CSV data, dates, DB, settings
```

Each layer uses only the layers below it.

## Rules

1. **No `test.describe`, no custom fixtures.** Write plain `test()` blocks. Shared setup
   goes in the hooks in `tests/orangehrm/hooks.ts`.
2. **No selectors in tests.** Tests use page object properties and methods only.
3. **No raw Playwright events in pages.** Don't call `locator.click()`, `fill()`, `check()`,
   `selectOption()`, `page.goto()` and so on in a page class. Use the helpers:
   `this.ui.click(...)`, `this.ui.fill(...)`, `this.dropdown.select(...)`,
   `this.date.setDate(...)`, `this.browser.goto(...)`, `this.wait.forUrl(...)`. Tests do the
   same for page-level events (`detailsPage.browser.reload()`).
4. **Checks (`expect`) belong in tests.** Pages may only wait or check to stay in sync: did
   the screen open, did the value stick.
5. **No hard-coded test data in tests.** Data comes from `test-data/<module>.csv`.
6. **No fixed sleeps** (`waitForTimeout`). Wait for a condition: `this.wait.*` or `expect`.
7. **No hard-coded URLs or timeouts.** Use `config/routes.ts` and `config/timeouts.ts`.
8. **Never swallow errors.** Let them fail the test. Retries and fallbacks are only allowed
   through `utils/resilience.ts`, which logs and reports them.
9. **Retry only what is safe to repeat** (opening a page, reading). Never retry an action
   that creates data, because it can create a duplicate.
10. **Every test needs unique data** (`{{unique}}` / `{{id}}` tokens). Tests run in
    parallel and share one site.

## Folder reference

| Path | Contents |
|---|---|
| `config/env.json`, `envConfig.ts` | environments; `ENV` is read only here |
| `config/routes.ts` | screen URLs (`ROUTES`) and side-menu landing checks (`MODULE_URLS`) |
| `config/timeouts.ts` | every time limit: test, action, navigation, expect, ready, short; retry policy |
| `config/runId.ts`, `authPaths.ts` | run id (log and session folders), session file paths |
| `pages/BasePage.ts` | shared locators (menus, forms, tables) and actions (open menu, save, search, delete row) |
| `pages/<Module>Page.ts` | one class per module or screen |
| `helpers/UiActions.ts` | click, double/right click, hover, drag and drop, scroll, fill, type, clear, press, check/uncheck, native select, upload, getText/Value/Attribute, count, isVisible |
| `helpers/DropdownHelper.ts` | OrangeHRM dropdowns: select, select first, list options, autocomplete |
| `helpers/DatePickerHelper.ts` | date fields: set (type, or pick in the calendar), read; format taken from the field |
| `helpers/WaitHelper.ts` | page ready, landing checks (`forUrl`), API responses, toasts |
| `helpers/BrowserHelper.ts` | goto (with retry), reload, back, new tab, dialogs, frames, cookies |
| `helpers/TableHelper.ts` | rows, cells, column by header name, column values |
| `utils/errors.ts` | typed errors (below) |
| `utils/resilience.ts` | `retry()`, `tryOrFallback()` |
| `utils/logger.ts` | execution logs (files, report, console) |
| `utils/step.ts` | `@step()` decorator for page methods |
| `utils/csvReader.ts` | `getTestRow()`, `getTestData()`, `list()` |
| `utils/dateUtils.ts` | today, addDays/Months/Years, nextWeekday, formatDate, parseDate, resolveDate |
| `utils/testData.ts` | `ADMIN`, `readEssUser()`, the `Employee` type |
| `utils/essUser.ts` | creates the ESS user (setup) and replaces it if deleted mid-run |
| `utils/db/` | MySQL client and OrangeHRM queries |
| `test-data/*.csv` | test data, one file per module |
| `tests/orangehrm/hooks.ts` | `startTest`, `goToDashboard`, `finishTest`, `loginAsEss` |

## What every helper event does

Each method in `helpers/` does the following:

1. **Checks before:** the session is active, the page is loaded (no spinner), and the
   element is visible and enabled.
2. **Performs** the event, with its own time limit (`TIMEOUTS.action`, 15 s).
3. **Checks after**, where there is something to check: a filled value stuck, a
   checkbox changed, a dropdown shows the chosen option, a date field shows the date.
4. **Falls back**, where an alternate exists. For example, fill falls back to clear and
   type key by key; a menu click falls back to opening the screen by URL. Every fallback is
   logged and shown as a `⚠` step.
5. **Fails clearly**: an `ActionError` naming the event, the element and the URL, with the
   original error as its cause.
6. **Reports** itself as a named step, and as a log line.

### Errors

| Error | Thrown when | Retried or fallback? |
|---|---|---|
| `ActionError` | a UI event failed (after its fallback) | already tried |
| `NavigationError` | an action did not reach the expected screen | yes, inside menu actions |
| `AuthError` | login refused ("Invalid credentials") | no |
| `SessionExpiredError` | the session ended mid-test | no |
| `TestDataError` | bad CSV file, row, column, value or token | no |
| `EnvironmentError` | site unreachable, setup output missing | no |
| `DatabaseError` | DB connection or query failed | connection errors only |

Errors marked "no" are **fatal**: a retry or alternate action can't fix them, so the
helpers rethrow them at once.

## Adding a test

1. Add a row to the module's CSV (see [Test data](#test-data)).
2. Add the test to `tests/orangehrm/<module>.spec.ts`:

```ts
test('TC25 - Admin adds a Nationality @admin', async ({ page }) => {
  const adminPage = new AdminPage(page);
  const data = getTestRow('admin', 'TC25');

  await adminPage.openNationalities();
  await adminPage.addNationality(data.name);
  expect(adminPage.lastToast).toContain('Successfully Saved');

  await expect(adminPage.row(data.name)).toHaveCount(1);
});
```

- Title: `TC<number> - <what it does> @admin|@ess`. The id must be unique. The tag sets the role in the report.
- ESS tests in a file that runs as Admin: `await loginAsEss(page);` at the start.
- Check toasts through `page.lastToast`, never with `message('Successfully Saved')`
  afterwards: the toast may be gone by the time you look.

### A new spec file (new module)

Copy the header of an existing spec:

```ts
import { test, expect } from '@playwright/test';
import { AUTH } from '../../config/authPaths';
import { startTest, finishTest, goToDashboard } from './hooks';

test.use({ storageState: AUTH.admin });   // or AUTH.ess

test.beforeEach(startTest);               // log, Allure labels, browser error capture
test.beforeEach(goToDashboard);           // open dashboard, recover an ended session
test.afterEach(finishTest);               // write the test's log, attach evidence
```

Then add the file name to `MODULES` in `hooks.ts`, so the report shows the module's name.

## Adding a page or an action

```ts
import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { step } from '../utils/step';
import { ROUTES } from '../config/routes';

export class NationalityPage extends BasePage {
  // ---------- Locators ----------
  readonly nameInput: Locator;

  constructor(page: Page) {
    super(page);
    this.nameInput = this.inputByLabel('Name');
  }

  // ---------- Actions ----------
  @step()
  async open() {
    await this.openMenu('Admin');
    await this.openTopMenu('Nationalities', 'Nationalities', ROUTES.nationalities);
  }

  @step()
  async add(name: string) {
    await this.clickAdd();
    await this.ui.fill(this.nameInput, name, 'Name');
    await this.saveAndExpect(ROUTES.nationalities);   // also captures the toast
  }
}
```

- Fixed locators are `readonly` properties set in the constructor. Locators that need a
  value are small methods (`row(text)`).
- Every async method gets `@step()`. Methods that take a password use a custom title that
  leaves the password out: `@step('Log in as {0}')`. Pass `{ secret: true }` to `ui.fill`.
- New screen URLs go in `config/routes.ts`; new side-menu modules go in `MODULE_URLS`.
- `saveAndExpect(url)` when Save moves to another screen, `save()` when it stays.

## Test data

One CSV per module in `test-data/`. The first column is `testId`. A test reads only its own row.

```csv
testId,name,description,city
TC03,QA Job {{unique}},Created by Playwright,
TC04,Loc {{unique}},,Hyderabad
```

```ts
const data = getTestRow('admin', 'TC03');   // exactly one row, or a TestDataError
data.name                                   // "QA Job kxqbme"
```

| Feature | Syntax | Example |
|---|---|---|
| fresh letters each read | `{{unique}}` | `QA Job {{unique}}` -> `QA Job kxqbme` |
| fresh number each read | `{{id}}` | `ess{{id}}` -> `ess48213057` |
| same value within a row | reuse the token | `{{id}}` and `emp{{id}}@company.com` match |
| list in one cell | `a\|b\|c` | `list(data.menus)` -> `['a','b','c']` |
| relative date | `today`, `today+7`, `today-30` | `resolveDate(data.expiry)` |
| fixed date | `yyyy-mm-dd` | `1990-05-15` |

Strict rules, so mistakes fail at once with a clear `TestDataError`:

- Reading a column that isn't in the file is an error (a typo).
- Reading a column that is empty for this test is an error. Leave columns other tests use empty.
- A row with more or fewer cells than the header is an error.
- Password columns are masked in the report.

Data-driven tests (one test per row): `for (const data of getTestData('admin', 'TC30')) test(...)`.
Keep `{{tokens}}` out of test titles.

## Dates

```ts
const date = resolveDate(data.expiry);               // from CSV: "today+365" or "2027-01-31"
await this.date.setDate(this.expiryInput, date, 'Expiry Date');
const shown = await this.date.getDate(this.expiryInput);
```

The field's format (for example `yyyy-dd-mm`) is read from its placeholder, so code and CSV
always use real dates, never formatted text.

## Database

```ts
import { isDbConfigured } from '../../utils/db/dbConfig';
import { findEmployeeById } from '../../utils/db/orangehrmQueries';

test.skip(!isDbConfigured(), 'needs DB_* settings');
const emp = await findEmployeeById(data.employeeId);
expect(emp?.emp_firstname).toBe(data.firstName);
```

- Put queries in `utils/db/` (one module per area), not in tests.
- Always parameterized: pass values in `params` (`?`). Never build SQL from strings.
- Call `DbClient.close()` in an `afterAll` of files that use it.

## Logging

```ts
import { log } from '../utils/logger';
log.info('...'); log.warn('...'); log.error('...');
```

Page steps (`@step`) and helper events are logged automatically. Add your own lines only
for information the steps don't show.

## Checklist before committing

- [ ] `npm run typecheck` passes
- [ ] the new or changed tests pass: `npx playwright test --project=orangehrm -g "TC.."`
- [ ] no selectors or raw Playwright events in tests, and no raw events in pages
- [ ] data in CSV with unique tokens; no passwords in titles or logs
- [ ] new URLs in `config/routes.ts`, new timeouts in `config/timeouts.ts`
- [ ] nothing from `auth/`, `logs/`, `allure-*`, `test-results/` staged
