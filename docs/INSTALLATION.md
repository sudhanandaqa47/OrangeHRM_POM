# Installation

How to set up the framework on a new machine or CI agent.

## 1. Prerequisites

| Tool | Version | Check |
|---|---|---|
| Node.js | 20 or newer (developed on 24) | `node -v` |
| npm | comes with Node | `npm -v` |
| Git | any recent | `git --version` |

Java is **not** needed: the Allure report is built by Allure 3, which runs on Node.

## 2. Get the code

```bash
git clone <repository-url>
cd OrangeHRM_POM
```

## 3. Install dependencies

```bash
npm ci
```

`npm ci` installs the exact versions in `package-lock.json`:

| Package | Used for |
|---|---|
| `@playwright/test` | test runner and browser automation |
| `typescript`, `@types/node` | type checking (`npm run typecheck`) |
| `allure-playwright`, `allure` | collecting results and building the Allure report |
| `csv-parse` | reading test data from `test-data/*.csv` |
| `mysql2` | database utils (`utils/db/`), optional |

## 4. Install the browsers

```bash
npx playwright install --with-deps
```

`--with-deps` also installs the system libraries the browsers need on Linux and CI
agents. To install only some browsers: `npx playwright install chromium webkit`.

## 5. Check the installation

These need no browser and change nothing:

```bash
npm run typecheck                                  # no output = OK
npx playwright test --list --project=orangehrm     # lists 27 entries (1 health check, 2 setup, 24 tests)
```

Then run one quick test:

```bash
npx playwright test --project=orangehrm -g "TC01"
```

## 6. Configuration

### Environments

`config/env.json` holds one block per environment:

```json
{
  "qa":  { "url": "https://.../web/index.php/auth/login", "username": "Admin", "password": "..." },
  "dev": { "url": "https://.../web/index.php/auth/login", "username": "Admin", "password": "..." }
}
```

To add an environment, add a block. No code changes are needed. Choose one at run time
with `ENV=<name>` (see [Execution](EXECUTION.md)).

> **Security:** `env.json` is committed. It holds only the public demo's well-known login.
> Don't put real credentials in it: pass them through environment variables or CI secrets.

### Database (optional)

The database utils are used only when these environment variables are set. The public
demo site offers no database access, so they are meant for an OrangeHRM instance you run
yourself (for example, in Docker).

| Variable | Required | Default |
|---|---|---|
| `DB_HOST` | yes | |
| `DB_USER` | yes | |
| `DB_NAME` | yes | |
| `DB_PASSWORD` | no | empty |
| `DB_PORT` | no | `3306` |
| `DB_CONNECTION_LIMIT` | no | `5` |
| `DB_TIMEOUT_MS` | no | `10000` |

## 7. Plugins and editor setup

**No plugins need installing.** Everything comes from `npm ci`, including Allure's report
plugin (the "Awesome" report, part of the `allure` package and configured in `allurerc.mjs`).

Optional, for VS Code:

| Extension | ID | Why |
|---|---|---|
| Playwright Test for VS Code | `ms-playwright.playwright` | run and debug single tests from the editor, pick locators, watch the browser |

Install it from the Extensions panel, or with `code --install-extension ms-playwright.playwright`.

## 8. What the first run creates

These folders are created automatically and are git-ignored. Never commit them.

| Folder | Contents |
|---|---|
| `auth/<run-id>/` | Admin session and this run's ESS user (live session cookies) |
| `logs/<run-id>/` | `execution.log` for the whole run, `tests/*.log` for each test |
| `allure-results/` | raw Allure results |
| `allure-report/` | the generated Allure report |
| `allure-history/` | history for the report's trend charts |
| `test-results/` | screenshots, videos and traces per test |
| `playwright-report/` | Playwright's HTML report |

## 9. CI agents

The same steps apply: `npm ci`, then `npx playwright install --with-deps`, then the run
command. Set `CI=true` (most CI systems already do). With it, the run uses 1 worker
and fails if a `test.only` is left in the code. Retries stay at 1 per test.

## Known limitations

- `npm run test:allure` uses `rm -rf`, which doesn't exist in the Windows command prompt.
  On Windows, delete `allure-results` yourself and run the commands one by one (see
  [Execution](EXECUTION.md)), or use Git Bash or WSL.
- No Node version is enforced yet. Use Node 20 or newer.
