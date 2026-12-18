import { test, expect } from '@playwright/test';
import { AUTH } from '../../config/authPaths';
import { startTest, finishTest, goToDashboard, loginAsEss } from './hooks';
import { LeavePage } from '../../pages/LeavePage';
import { getTestRow } from '../../utils/csvReader';

// Leave tests. They start logged in as Admin (storage state from tests/auth.setup.ts).
// ESS tests here switch to the ESS user with loginAsEss(page).
// Test data: test-data/leave.csv
test.use({ storageState: AUTH.admin });

test.beforeEach(startTest);
test.beforeEach(goToDashboard);
test.afterEach(finishTest);

test('TC15 - Leave: Admin adds and deletes a Leave Type @admin', async ({ page }) => {
  const leavePage = new LeavePage(page);
  const data = getTestRow('leave', 'TC15');

  await leavePage.openLeaveTypes();
  await leavePage.addLeaveType(data.leaveType);
  expect(leavePage.lastToast).toContain('Successfully Saved');

  await expect(page).toHaveURL(/leaveTypeList/);
  const row = leavePage.row(data.leaveType);
  await expect(row).toHaveCount(1, { timeout: 15_000 });

  await leavePage.deleteRow(row);
  expect(leavePage.lastToast).toContain('Successfully Deleted');
  await expect(row).toHaveCount(0);
});

// No input data: it only checks what a new ESS user sees.
test('TC12 - New ESS user has no leave balance and no leave records @ess', async ({ page }) => {
  await loginAsEss(page);
  const leavePage = new LeavePage(page);

  await leavePage.openMyLeave();
  await expect(leavePage.heading('My Leave List')).toBeVisible();
  await leavePage.search();
  await expect(leavePage.message('No Records Found').first()).toBeVisible();

  await leavePage.openApply();
  await expect(leavePage.message('No Leave Types with Leave Balance')).toBeVisible();

  await leavePage.openMyEntitlements();
  await expect(page).toHaveURL(/viewMyLeaveEntitlements/);
  await expect(leavePage.message('No Records Found').first()).toBeVisible();
});
