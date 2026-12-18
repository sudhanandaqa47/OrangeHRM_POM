import { test, expect } from '@playwright/test';
import { AUTH } from '../../config/authPaths';
import { startTest, finishTest, goToDashboard } from './hooks';
import { AdminPage } from '../../pages/AdminPage';
import { PerformancePage } from '../../pages/PerformancePage';
import { getTestRow } from '../../utils/csvReader';

// Performance tests. They start logged in as Admin (storage state from tests/auth.setup.ts).
// Test data: test-data/performance.csv
test.use({ storageState: AUTH.admin });

test.beforeEach(startTest);
test.beforeEach(goToDashboard);
test.afterEach(finishTest);

test('TC19 - Performance: Admin adds a KPI for a new Job Title and filters by it @admin', async ({ page }) => {
  const adminPage = new AdminPage(page);
  const performancePage = new PerformancePage(page);
  const data = getTestRow('performance', 'TC19');

  // A new Job Title, so the KPI filter shows only our KPI
  await adminPage.openJobTitles();
  await adminPage.addJobTitle(data.jobTitle);
  expect(adminPage.lastToast).toContain('Successfully Saved');

  await performancePage.openKpis();
  await performancePage.addKpi({ name: data.kpi, jobTitle: data.jobTitle, minRating: data.minRating, maxRating: data.maxRating });
  expect(performancePage.lastToast).toContain('Successfully Saved');

  await expect(page).toHaveURL(/searchKpi/);
  await performancePage.filterByJobTitle(data.jobTitle);
  await expect(performancePage.message('(1) Record Found')).toBeVisible();
  const row = performancePage.row(data.kpi);
  await expect(row).toContainText(data.jobTitle);

  await performancePage.deleteRow(row);
  expect(performancePage.lastToast).toContain('Successfully Deleted');
  await expect(row).toHaveCount(0);
});
