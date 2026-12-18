import { test as setup, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { AdminPage } from '../pages/AdminPage';
import { ADMIN } from '../utils/testData';
import { AUTH } from '../config/authPaths';
import { createEssUser } from '../utils/essUser';
import { log } from '../utils/logger';

// Runs at the start of EVERY execution, before any test. Sessions are saved
// per run in auth/<RUN_ID>/, so each execution has its own Admin session and
// its own brand-new ESS user.

setup('login as admin and save storage state', async ({ page }, testInfo) => {
  log.startTest('SETUP-ADMIN', 'Admin login and storage state');
  const loginPage = new LoginPage(page);

  await loginPage.goto();
  await loginPage.login(ADMIN.username, ADMIN.password);
  await expect(loginPage.heading('Dashboard')).toBeVisible();

  await page.context().storageState({ path: AUTH.admin });
  log.endTest(`setup_admin_retry${testInfo.retry}`, 'passed');
});

// The demo site has no ESS login, so Admin creates one (utils/essUser.ts):
// 1. adds an employee (no login yet) in PIM,
// 2. creates a system user for that employee with User Role = ESS,
// then logs out, the ESS user logs in, and that session is saved.
setup('create ess user and save storage state', async ({ page }, testInfo) => {
  log.startTest('SETUP-ESS', 'Create ESS user and storage state');
  const loginPage = new LoginPage(page);
  const adminPage = new AdminPage(page);

  await loginPage.goto();
  await loginPage.login(ADMIN.username, ADMIN.password);

  const essUser = await createEssUser(page);

  // Checks: the user exists with the ESS role, and the ESS login works.
  await expect(loginPage.userName).toHaveText(`${essUser.firstName} ${essUser.lastName}`);
  await adminPage.page.context().clearCookies();
  await loginPage.goto();
  await loginPage.login(ADMIN.username, ADMIN.password);
  await adminPage.openUserManagement();
  await adminPage.searchUserByUsername(essUser.username!);
  const row = adminPage.row(essUser.username!);
  await expect(row).toHaveCount(1);
  await expect(adminPage.userRoleCell(row)).toHaveText('ESS');

  log.endTest(`setup_ess_retry${testInfo.retry}`, 'passed');
});
