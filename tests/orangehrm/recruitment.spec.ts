import { test, expect } from '@playwright/test';
import { AUTH } from '../../config/authPaths';
import { startTest, finishTest, goToDashboard } from './hooks';
import { RecruitmentPage } from '../../pages/RecruitmentPage';
import { PimPage } from '../../pages/PimPage';
import { getTestRow } from '../../utils/csvReader';

// Recruitment tests: candidates and vacancies.
// They start logged in as Admin (storage state from tests/auth.setup.ts).
// Test data: test-data/recruitment.csv
test.use({ storageState: AUTH.admin });

test.beforeEach(startTest);
test.beforeEach(goToDashboard);
test.afterEach(finishTest);

test('TC06 - Admin adds a recruitment candidate and searches by keyword @admin', async ({ page }) => {
  const recruitmentPage = new RecruitmentPage(page);
  const data = getTestRow('recruitment', 'TC06');

  await recruitmentPage.openCandidates();
  await recruitmentPage.addCandidate({
    firstName: data.firstName,
    lastName: data.lastName,
    email: data.email,
    contactNumber: data.contactNumber,
    keyword: data.keyword,
  });

  await expect(page).toHaveURL(/addCandidate\/\d+/, { timeout: 20_000 });
  await expect(recruitmentPage.heading('Application Stage')).toBeVisible();
  await expect(recruitmentPage.message(`${data.firstName} ${data.lastName}`, true)).toBeVisible();

  await recruitmentPage.searchCandidatesByKeyword(data.keyword);
  await expect(recruitmentPage.message('(1) Record Found')).toBeVisible();
  await expect(recruitmentPage.rows.first()).toContainText(data.firstName);
  await expect(recruitmentPage.rows.first()).toContainText(data.lastName);
});

test('TC20 - Recruitment: Admin adds a Vacancy and finds it in the list @admin', async ({ page }) => {
  const pimPage = new PimPage(page);
  const recruitmentPage = new RecruitmentPage(page);
  const data = getTestRow('recruitment', 'TC20');
  const manager = { id: data.managerId, firstName: data.managerFirstName, lastName: data.managerLastName };

  // A new employee, so the Hiring Manager search finds exactly one person
  await pimPage.addEmployee(manager);

  await recruitmentPage.openVacancies();
  await recruitmentPage.addVacancy({ name: data.vacancyName, hiringManager: manager, positions: data.positions });

  // The save toast is gone quickly here; the redirect to the vacancy page is the check.
  await expect(page).toHaveURL(/addJobVacancy\/\d+/, { timeout: 20_000 });
  await expect(recruitmentPage.vacancyNameInput).toHaveValue(data.vacancyName);

  await recruitmentPage.searchVacancy(data.vacancyName);
  const row = recruitmentPage.row(data.vacancyName);
  await expect(row).toHaveCount(1, { timeout: 15_000 });
  await expect(row).toContainText(`${manager.firstName} ${manager.lastName}`);
  await expect(row).toContainText('Active');

  await recruitmentPage.deleteRow(row);
  expect(recruitmentPage.lastToast).toContain('Successfully Deleted');
  await expect(row).toHaveCount(0);
});
