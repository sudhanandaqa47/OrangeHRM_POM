# Execution

How to run the tests, choose an environment, and read the results.

## What happens in every run

```
healthcheck  ->  setup  ->  orangehrm tests
```

1. **healthcheck** (`tests/health.setup.ts`): checks the site answers. If it's down, the run
   stops here with one `EnvironmentError` instead of every test timing out.
2. **setup** (`tests/auth.setup.ts`):
   - logs in as Admin and saves the session;
   - creates a **brand-new ESS user** (an employee, plus a system user with User Role = ESS),
     logs in as that user and saves its session.

   Everything goes to `auth/<run-id>/`, so each run has its own users and sessions.
3. **orangehrm**: the tests, in parallel. They start already logged in from the saved sessions.

Steps 1 and 2 run automatically before the tests. `--no-deps` skips them, but then no
sessions exist, so don't use it for this project.

## Commands

```bash
npx playwright test --project=orangehrm                       # all tests
npx playwright test tests/orangehrm/pim.spec.ts               # one module
npx playwright test --project=orangehrm -g "TC01"             # one test, by id
npx playwright test --project=orangehrm -g "TC01|TC07"        # several tests
npx playwright test --project=orangehrm --grep @ess           # by role tag: @admin or @ess
npx playwright test --project=orangehrm --headed              # watch the browser
npx playwright test --project=orangehrm --ui                  # Playwright UI mode
npx playwright test --project=orangehrm --workers=2           # fewer parallel workers
npx playwright test --project=orangehrm --list                # list tests without running
```

npm shortcuts (see `package.json`):

| Script | Does |
|---|---|
| `npm run test:allure` | clears old Allure results, runs all OrangeHRM tests, builds the Allure report |
| `npm run allure:generate` | builds the Allure report from `allure-results/` |
| `npm run allure:open` | opens the built Allure report in the browser |
| `npm run report` | opens Playwright's HTML report |
| `npm run typecheck` | TypeScript check, no browser |

## Choosing the environment

Put `ENV=<name>` in front of the command. The name must be a block in `config/env.json`.
Without it, `qa` is used.

```bash
ENV=dev npx playwright test --project=orangehrm
ENV=dev npm run test:allure
```

The environment sets the base URL and the Admin login. It's read in one place,
`config/envConfig.ts`. A name that's not in `env.json` stops the run at once with
"Unknown ENV".

In CI, set the variable in the job instead of in the command:

```yaml
# GitHub Actions
- run: npx playwright test --project=orangehrm
  env:
    ENV: dev
```

On Windows: `set ENV=dev && npx playwright test ...` (cmd) or
`$env:ENV="dev"; npx playwright test ...` (PowerShell).

## All run-time settings

| Variable | Values | Default | Effect |
|---|---|---|---|
| `ENV` | a key of `config/env.json` | `qa` | site URL and Admin login |
| `LOG_LEVEL` | `debug` | not set | print every log line to the console (otherwise only warnings and errors) |
| `STEP_SCREENSHOTS` | `off` | on | stop the screenshot after each step (end-of-test screenshot, video and trace stay) |
| `CI` | any value | not set | 1 worker, `test.only` not allowed |
| `DB_*` | see [Installation](INSTALLATION.md) | not set | database utils |

Combine them freely:

```bash
ENV=dev LOG_LEVEL=debug STEP_SCREENSHOTS=off npx playwright test --project=orangehrm
```

### Browsers

The `orangehrm` project currently runs on **Chromium only** (`browserName: 'chromium'` in
`playwright.config.ts`). Running it on Firefox or WebKit needs a config change. Planned:
a `BROWSER` variable, after which the command will be
`BROWSER=webkit npx playwright test --project=orangehrm`. Until that's added, `BROWSER`
has no effect.

## Reports

### Allure

`npx playwright test` always writes **raw results** to `allure-results/`. The **report** is
built separately:

```bash
npm run allure:generate     # builds allure-report/ (with history for the trend charts)
npm run allure:open         # opens it
```

`npm run test:allure` does the cleanup, the run and the build in one go. With plain
`npx playwright test`, delete `allure-results/` before the run. Otherwise results from
earlier runs are mixed into the report.

What the report shows for each test:

- Tree: **OrangeHRM > module > test**, with the role (Admin or ESS) and the browser version.
- Every step, nested: page actions, each click and fill, checks, retries (`↻`) and
  fallbacks (`⚠`).
- A screenshot after each step, plus the end-of-test screenshot and video. On failure,
  the trace as well.
- Attachments: the CSV row the test used (passwords masked), the execution log, and any
  browser console errors or failed requests.
- **Categories** tab: failures grouped by cause (environment, session or user deleted, test data,
  database, wrong screen, UI action failed, timeout, product defect, test defect).
- **Environment**: env name, base URL, browser, OS, Node, Playwright version, workers,
  retries, run id.

### Playwright HTML report

```bash
npx playwright show-report
```

### Traces

On failure a `trace.zip` is kept. It replays every action with the DOM, network and console:

```bash
npx playwright show-trace test-results/<test-folder>/trace.zip
```

## Logs

Every run writes plain-text logs, kept for the last 10 runs:

```
logs/<run-id>/execution.log          the whole run: all workers, every line tagged [worker] [test]
logs/<run-id>/tests/<test>.log       one file per test and attempt (..._retry0.log, ..._retry1.log)
logs/.run-id                         the id of the latest run
```

The latest run's logs: `ls logs/$(cat logs/.run-id)/tests`.

Each log line reads `time  LEVEL  message`. `▶` and `✔` mark the start and end of a page
step, with its duration. `✖` marks a failed step. `WARN` marks retries, fallbacks, session
recovery and browser issues.

## Retries, fallbacks and flaky tests

- Each test gets **1 retry**, locally and on CI (set per project in `playwright.config.ts`). A test that passes only on retry is reported as
  **flaky**, not as passed. Look into flaky tests.
- **Fallbacks** (an alternate way to do an action) and **retries** of single actions
  appear in the report as `⚠` and `↻` steps and in the logs as `WARN`. A test that needed
  one still passed, but the step it worked around may hint at a problem.

## Troubleshooting

| Error | Meaning | What to do |
|---|---|---|
| `EnvironmentError: ... not reachable` | site down, or wrong URL for this ENV | check the site in a browser and `config/env.json` |
| `SessionExpiredError` / `AuthError` | a session ended, or a user was deleted | on the **public demo**, other visitors and its cleanup delete added users, often within minutes. The framework creates a new ESS user and continues; if it still fails, rerun. For stable results, run against your own OrangeHRM instance. |
| `TestDataError` | CSV problem: missing file or row, unknown or empty column, bad token | the message names the file, the test id and the column |
| `NavigationError` | an action didn't reach the expected screen | the message shows the URL instead and any form errors ("Required", "Already exists") |
| `ActionError` | a click or fill failed, after its fallback | the message names the element and the URL. See the step screenshot and the trace. |
| Timeouts | the site is slow | rerun; check `logs/<run>/execution.log` for retries |

> Don't run two executions against the same site at the same time from one machine for
> the same users. Sessions are separate per run, but both runs act on the same shared site data.
