import fs from 'fs';
import path from 'path';
import { Browser, Page, TestInfo, test } from '@playwright/test';
import * as allure from 'allure-js-commons';
import { DashboardPage } from '../../pages/DashboardPage';
import { LoginPage } from '../../pages/LoginPage';
import { ADMIN, readEssUser } from '../../utils/testData';
import { AuthError } from '../../utils/errors';
import { AUTH, requireAuthFile } from '../../config/authPaths';
import { replaceEssUser } from '../../utils/essUser';
import { log } from '../../utils/logger';

/*
 * Shared hooks. Each spec file registers them with:
 *   test.beforeEach(startTest);
 *   test.beforeEach(goToDashboard);   // not in specs that log in on their own
 *   test.afterEach(finishTest);
 */

// Spec file name -> module name shown in the Allure report.
const MODULES: Record<string, string> = {
  admin: 'Admin',
  buzz: 'Buzz',
  change_password: 'Change Password',
  claim: 'Claim',
  dashboard: 'Dashboard',
  directory: 'Directory',
  leave: 'Leave',
  myinfo: 'My Info',
  performance: 'Performance',
  pim: 'PIM',
  recruitment: 'Recruitment',
  time: 'Time',
};

// Browser problems seen during the current test (one test at a time per worker).
const browserIssues: string[] = [];

/**
 * Before each test:
 * - starts the test's log (logs/<run>/tests/<test>.log),
 * - labels the test for Allure (OrangeHRM > module > test, role, browser),
 * - records browser console errors, page errors and failed requests, which
 *   finishTest attaches to the report (often the real reason a step failed).
 */
export async function startTest({ page, browser }: { page: Page; browser: Browser }, testInfo: TestInfo) {
  const file = path.basename(testInfo.file, '.spec.ts');
  const testId = testInfo.title.match(/^TC\d+/)?.[0] ?? testInfo.title.slice(0, 20);
  const role = testInfo.tags.includes('@ess') ? 'ESS' : 'Admin';

  log.startTest(testId, `${testInfo.title} (retry ${testInfo.retry})`);

  await allure.epic('OrangeHRM');
  await allure.feature(MODULES[file] ?? file);
  await allure.story(testInfo.title.replace(/\s@\w+/g, ''));
  await allure.label('testId', testId);
  await allure.parameter('Role', role);
  // excluded: kept out of the history id, so a browser update doesn't break trends.
  await allure.parameter('Browser', `${browser.browserType().name()} ${browser.version()}`, { excluded: true });

  browserIssues.length = 0;
  const note = (issue: string) => {
    browserIssues.push(issue);
    log.warn(issue);
  };
  page.on('console', (msg) => { if (msg.type() === 'error') note(`Console error: ${msg.text()}`); });
  page.on('pageerror', (error) => note(`Page error: ${error.message}`));
  page.on('requestfailed', (req) => {
    const reason = req.failure()?.errorText ?? '';
    if (!reason.includes('ERR_ABORTED')) note(`Request failed: ${req.method()} ${req.url()} (${reason})`);
  });
  page.on('response', (res) => { if (res.status() >= 500) note(`Server error ${res.status()}: ${res.request().method()} ${res.url()}`); });
}

/** After each test: writes the test's .log file and attaches the log and browser issues to the report. */
export async function finishTest({}, testInfo: TestInfo) {
  if (testInfo.status !== testInfo.expectedStatus && testInfo.error) {
    log.error(`Test failed: ${testInfo.error.message?.split('\n')[0]}`);
  }
  const fileName = `${path.basename(testInfo.file, '.spec.ts')}_${testInfo.title.slice(0, 60)}_retry${testInfo.retry}`;
  const text = log.endTest(fileName, testInfo.status ?? 'unknown');

  await testInfo.attach('Execution log', { body: text, contentType: 'text/plain' });
  if (browserIssues.length) {
    await testInfo.attach('Browser console and network issues', { body: browserIssues.join('\n'), contentType: 'text/plain' });
  }
}

/**
 * Before each test: opens the dashboard and checks the session is still valid.
 *
 * Recovery: if the dashboard sends us to the login page, the saved session has
 * ended (the demo site resets now and then). Then it logs in again once, as
 * the user this test runs as, and records that in the report (⚠ step + annotation).
 * If that login is refused, the user was deleted by the reset: the test stops
 * with an error that says so.
 */
export async function goToDashboard({ page, storageState }: { page: Page; storageState?: unknown }) {
  const dashboard = new DashboardPage(page);
  await dashboard.goto();

  if (dashboard.wait.onLoginPage()) {
    await recoverSession(page, storageState === AUTH.ess ? 'ESS' : 'Admin');
    await dashboard.goto();
  }
  await dashboard.wait.forUrl(/dashboard/);
}

/**
 * For an ESS test in a spec file whose default login is Admin: switches this
 * test's page to the ESS user's session (from tests/auth.setup.ts) and opens
 * the dashboard. The same page is reused, not a new browser context, so
 * screenshots, video and trace cover the ESS part as well.
 */
export async function loginAsEss(page: Page) {
  await test.step('Switch to the ESS user', async () => {
    requireAuthFile(AUTH.ess);
    const essState = JSON.parse(fs.readFileSync(AUTH.ess, 'utf-8'));
    await page.context().clearCookies();
    await page.context().addCookies(essState.cookies);
    log.info('Switched the browser session to the ESS user');
  });
  await goToDashboard({ page, storageState: AUTH.ess });
}

async function recoverSession(page: Page, role: 'Admin' | 'ESS') {
  const reason = `Saved ${role} session has ended (login page shown); logging in again`;
  log.warn(reason);
  test.info().annotations.push({ type: 'session recovered', description: reason });

  await test.step(`⚠ Session recovery: log in again as ${role}`, async () => {
    const loginPage = new LoginPage(page);
    if (role === 'Admin') {
      await loginPage.login(ADMIN.username, ADMIN.password);
      return;
    }
    const essUser = readEssUser();
    try {
      await loginPage.login(essUser.username!, essUser.password!);
    } catch (error) {
      if (!(error instanceof AuthError)) throw error;
      // The site deleted the ESS user: get a new one (made by this worker or another), then log in.
      const fresh = await replaceEssUser(page.context().browser()!, essUser.username!);
      await loginPage.goto();
      await loginPage.login(fresh.username!, fresh.password!);
    }
  });
}
