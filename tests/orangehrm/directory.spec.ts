import { test, expect } from '@playwright/test';
import { AUTH } from '../../config/authPaths';
import { startTest, finishTest, goToDashboard } from './hooks';
import { DirectoryPage } from '../../pages/DirectoryPage';
import { readEssUser } from '../../utils/testData';

// Directory tests. They start logged in as the ESS user (storage state from tests/auth.setup.ts).
test.use({ storageState: AUTH.ess });

test.beforeEach(startTest);
test.beforeEach(goToDashboard);
test.afterEach(finishTest);

test('TC14 - ESS user finds themself in the Directory @ess', async ({ page }) => {
  const directoryPage = new DirectoryPage(page);
  const essUser = readEssUser();

  await directoryPage.open();
  await directoryPage.searchEmployee(essUser.firstName);

  await expect(directoryPage.cards).toHaveCount(1, { timeout: 15_000 });
  await expect(directoryPage.cards).toContainText(`${essUser.firstName} ${essUser.lastName}`);
});
