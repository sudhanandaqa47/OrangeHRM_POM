import { test, expect } from '@playwright/test';
import { AUTH } from '../../config/authPaths';
import { startTest, finishTest, goToDashboard, loginAsEss } from './hooks';
import { DashboardPage } from '../../pages/DashboardPage';
import { readEssUser } from '../../utils/testData';
import { getTestRow, list } from '../../utils/csvReader';

// Dashboard and main menu tests. They start logged in as Admin (storage state from tests/auth.setup.ts).
// ESS tests here switch to the ESS user with loginAsEss(page).
// Test data: test-data/dashboard.csv
test.use({ storageState: AUTH.admin });

test.beforeEach(startTest);
test.beforeEach(goToDashboard);
test.afterEach(finishTest);

test('TC21 - Dashboard: widgets are shown and Quick Launch opens the right pages @admin', async ({ page }) => {
  const dashboardPage = new DashboardPage(page);
  const data = getTestRow('dashboard', 'TC21');
  const buttons = list(data.quickLaunch);
  const urls = list(data.quickLaunchUrls);
  const headings = list(data.quickLaunchHeadings);
  expect(urls.length, 'quickLaunchUrls must match quickLaunch').toBe(buttons.length);
  expect(headings.length, 'quickLaunchHeadings must match quickLaunch').toBe(buttons.length);

  for (const widget of list(data.widgets)) {
    await expect(dashboardPage.widget(widget)).toBeVisible();
  }

  for (let i = 0; i < buttons.length; i++) {
    if (i > 0) await dashboardPage.browser.goBack();
    await dashboardPage.quickLaunch(buttons[i]);
    await expect(page).toHaveURL(new RegExp(urls[i]));
    await expect(dashboardPage.heading(headings[i])).toBeVisible();
  }
});

test('TC08 - ESS user sees only self-service menus @ess', async ({ page }) => {
  await loginAsEss(page);
  const dashboardPage = new DashboardPage(page);
  const essUser = readEssUser();
  const data = getTestRow('dashboard', 'TC08');

  await expect(dashboardPage.userName).toHaveText(`${essUser.firstName} ${essUser.lastName}`);
  for (const menu of list(data.visibleMenus)) {
    await expect(dashboardPage.menuLink(menu)).toBeVisible();
  }
  for (const menu of list(data.hiddenMenus)) {
    await expect(dashboardPage.menuLink(menu)).toHaveCount(0);
  }
});
