import { test, expect } from '@playwright/test';
import { AUTH } from '../../config/authPaths';
import { startTest, finishTest, goToDashboard } from './hooks';
import { BuzzPage } from '../../pages/BuzzPage';
import { readEssUser } from '../../utils/testData';
import { getTestRow } from '../../utils/csvReader';

// Buzz tests. They start logged in as the ESS user (storage state from tests/auth.setup.ts).
// Test data: test-data/buzz.csv
test.use({ storageState: AUTH.ess });

test.beforeEach(startTest);
test.beforeEach(goToDashboard);
test.afterEach(finishTest);

test('TC13 - ESS user creates a Buzz post @ess', async ({ page }) => {
  const buzzPage = new BuzzPage(page);
  const essUser = readEssUser();
  const data = getTestRow('buzz', 'TC13');

  await buzzPage.open();
  await buzzPage.createPost(data.message);

  await expect(buzzPage.post(data.message)).toBeVisible({ timeout: 15_000 });
  await expect(buzzPage.post(data.message)).toContainText(`${essUser.firstName} ${essUser.lastName}`);
});
