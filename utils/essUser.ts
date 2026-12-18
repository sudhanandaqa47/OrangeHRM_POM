import fs from 'fs';
import { Browser, Page, test } from '@playwright/test';
import { AUTH } from '../config/authPaths';
import { LoginPage } from '../pages/LoginPage';
import { PimPage } from '../pages/PimPage';
import { AdminPage } from '../pages/AdminPage';
import { getTestRow } from './csvReader';
import { ADMIN, Employee } from './testData';
import { SessionExpiredError } from './errors';
import { sleep } from './resilience';
import { log } from './logger';

/**
 * The ESS user the ESS tests run as.
 *
 * createEssUser(): Admin adds an employee (no login) in PIM, then creates a
 *   system user for it with User Role = ESS. Used by setup at the start of
 *   every run.
 *
 * replaceEssUser(): when the demo site deletes that user mid-run, ONE worker
 *   creates a new one (a lock file stops the others from doing the same) and
 *   saves its session; the other workers wait for it and then use it.
 */

/** Creates the ESS user and saves its session to auth/<run>/. The page must be logged in as Admin. */
export async function createEssUser(page: Page): Promise<Employee> {
  const pimPage = new PimPage(page);
  const adminPage = new AdminPage(page);
  const loginPage = new LoginPage(page);

  const data = getTestRow('setup', 'ESS_USER'); // test-data/setup.csv
  const essUser: Employee = {
    id: data.employeeId,
    firstName: data.firstName,
    lastName: data.lastName,
    username: data.username,
    password: data.password,
  };

  // 1. Employee only: no username/password here, so no login is created yet
  await pimPage.addEmployee({ id: essUser.id, firstName: essUser.firstName, lastName: essUser.lastName });
  // 2. The login, with the ESS role chosen explicitly
  await adminPage.addSystemUser('ESS', essUser);
  // 3. Log in as the new user and save its session
  await adminPage.logout();
  await loginPage.login(essUser.username!, essUser.password!);

  await page.context().storageState({ path: AUTH.ess });
  fs.writeFileSync(AUTH.essUser, JSON.stringify(essUser, null, 2));
  log.info(`ESS user ${essUser.username} created and its session saved`);
  return essUser;
}

/**
 * Makes sure there is a working ESS user again, after `staleUsername` was
 * refused. Returns the user to use now (made by this worker or by another).
 */
export async function replaceEssUser(browser: Browser, staleUsername: string): Promise<Employee> {
  // Recreating takes about a minute on the demo site: give this test the time.
  test.info().setTimeout(test.info().timeout + 180_000);

  const current = readCurrentUser();
  if (current && current.username !== staleUsername) {
    log.info(`Another worker already replaced the ESS user: now ${current.username}`);
    return current;
  }

  if (acquireLock()) {
    try {
      return await test.step('⚠ Recreate the ESS user (the old one was deleted)', async () => {
        log.warn(`ESS user ${staleUsername} was deleted; creating a new one`);
        test.info().annotations.push({ type: 'ESS user recreated', description: `${staleUsername} was deleted mid-run` });

        const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
        try {
          const page = await context.newPage();
          const loginPage = new LoginPage(page);
          await loginPage.goto();
          await loginPage.login(ADMIN.username, ADMIN.password);
          return await createEssUser(page);
        } finally {
          await context.close();
        }
      });
    } finally {
      fs.rmSync(AUTH.essLock, { force: true });
    }
  }

  // Another worker is creating it: wait for the lock to go.
  return test.step('Wait for another worker to recreate the ESS user', async () => {
    const end = Date.now() + 170_000;
    while (fs.existsSync(AUTH.essLock) && Date.now() < end) await sleep(2_000);
    const fresh = readCurrentUser();
    if (!fresh || fresh.username === staleUsername) {
      throw new SessionExpiredError('The ESS user was deleted and no replacement could be created (see the other workers\' logs).');
    }
    return fresh;
  });
}

function readCurrentUser(): Employee | undefined {
  return fs.existsSync(AUTH.essUser) ? JSON.parse(fs.readFileSync(AUTH.essUser, 'utf-8')) : undefined;
}

/** Creates the lock file; false if another worker holds it. A lock older than 3 minutes is treated as abandoned. */
function acquireLock(): boolean {
  try {
    fs.writeFileSync(AUTH.essLock, String(process.pid), { flag: 'wx' }); // fails if it exists
    return true;
  } catch {
    const age = Date.now() - fs.statSync(AUTH.essLock).mtimeMs;
    if (age > 180_000) {
      fs.rmSync(AUTH.essLock, { force: true });
      return acquireLock();
    }
    return false;
  }
}
