# OrangeHRM_POM: OrangeHRM UI Test Framework (Playwright + TypeScript)

End-to-end tests for [OrangeHRM](https://opensource-demo.orangehrmlive.com), built on
Playwright and TypeScript, with Allure reporting.

- **24 tests** across 12 modules (PIM, Admin, Leave, Time, Recruitment, Claim,
  Performance, Dashboard, My Info, Buzz, Directory, Change Password)
- **Two roles:** Admin, and an ESS (Employee Self Service) user that is created
  fresh at the start of every run
- **Page Object Model**, with every browser event going through helper classes
  that check before and after each action, log it, and try an alternate way when the main one fails
- **Test data in CSV**, one file per module
- **Evidence:** a screenshot per step, a video and trace per test, plus an execution log
  for every run and every test

## Quick start

```bash
npm ci
npx playwright install --with-deps
npx playwright test --project=orangehrm
npm run allure:generate && npm run allure:open
```

## Documentation

| Guide | What it covers |
|---|---|
| [Installation](docs/INSTALLATION.md) | Setting up a new machine or CI agent |
| [Execution](docs/EXECUTION.md) | Running tests, choosing environments, reports, logs, troubleshooting |
| [Framework guidelines](docs/GUIDELINES.md) | Structure, rules, and how to add tests, pages and data |

## Project layout

```
config/        environments, routes, timeouts, run id, session paths
pages/         page objects (BasePage + one class per module/screen)
helpers/       every browser event: UiActions, DropdownHelper, DatePickerHelper,
               WaitHelper, BrowserHelper, TableHelper
utils/         errors, logger, retry/fallback, CSV reader, dates, test data,
               ESS user creation, @step decorator, db/ (MySQL utils)
test-data/     CSV test data, one file per module
tests/         health.setup.ts, auth.setup.ts, orangehrm/*.spec.ts, orangehrm/hooks.ts
docs/          these guides
```
