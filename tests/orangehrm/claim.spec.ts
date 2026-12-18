import { test, expect } from '@playwright/test';
import { AUTH } from '../../config/authPaths';
import { startTest, finishTest, goToDashboard, loginAsEss } from './hooks';
import { ClaimPage } from '../../pages/ClaimPage';
import { getTestRow } from '../../utils/csvReader';

// Claim tests. They start logged in as Admin (storage state from tests/auth.setup.ts).
// ESS tests here switch to the ESS user with loginAsEss(page).
// Test data: test-data/claim.csv
test.use({ storageState: AUTH.admin });

test.beforeEach(startTest);
test.beforeEach(goToDashboard);
test.afterEach(finishTest);

test('TC18 - Claim: Admin adds and deletes a Claim Event @admin', async ({ page }) => {
  const claimPage = new ClaimPage(page);
  const data = getTestRow('claim', 'TC18');

  await claimPage.openEvents();
  await claimPage.addEvent(data.eventName, data.description);
  expect(claimPage.lastToast).toContain('Successfully Saved');

  await claimPage.searchEvent(data.eventName);
  const row = claimPage.row(data.eventName);
  await expect(row).toHaveCount(1, { timeout: 15_000 });
  await expect(row).toContainText('Active');

  await claimPage.deleteRow(row);
  expect(claimPage.lastToast).toContain('Successfully Deleted');
  await expect(row).toHaveCount(0);
});

test('TC24 - Claim: ESS user submits a claim request and sees it in My Claims @ess', async ({ page }) => {
  await loginAsEss(page);
  const claimPage = new ClaimPage(page);
  const data = getTestRow('claim', 'TC24');

  await claimPage.submitClaim(data.remarks);
  expect(claimPage.lastToast).toContain('Successfully Saved');
  await expect(page).toHaveURL(/submitClaim\/id\/\d+/, { timeout: 20_000 });

  await claimPage.openMyClaims();
  await expect(claimPage.rows.first()).toBeVisible({ timeout: 15_000 });
  await expect(claimPage.rows.first()).toContainText('Initiated');
});
