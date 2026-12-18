import { test, expect } from '@playwright/test';
import { AUTH } from '../../config/authPaths';
import { startTest, finishTest, goToDashboard } from './hooks';
import { TimePage } from '../../pages/TimePage';
import { getTestRow } from '../../utils/csvReader';

// Time tests. They start logged in as Admin (storage state from tests/auth.setup.ts).
// Test data: test-data/time.csv
test.use({ storageState: AUTH.admin });

test.beforeEach(startTest);
test.beforeEach(goToDashboard);
test.afterEach(finishTest);

test('TC16 - Time: Admin adds and deletes a Customer @admin', async ({ page }) => {
  const timePage = new TimePage(page);
  const data = getTestRow('time', 'TC16');

  await timePage.openCustomers();
  await timePage.addCustomer(data.customerName, data.description);
  expect(timePage.lastToast).toContain('Successfully Saved');

  await expect(page).toHaveURL(/viewCustomers/);
  const row = timePage.row(data.customerName);
  await expect(row).toHaveCount(1, { timeout: 15_000 });
  await expect(row).toContainText(data.description);

  await timePage.deleteRow(row);
  expect(timePage.lastToast).toContain('Successfully Deleted');
  await expect(row).toHaveCount(0);
});
