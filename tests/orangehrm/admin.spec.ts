import { test, expect } from '@playwright/test';
import { AUTH } from '../../config/authPaths';
import { startTest, finishTest, goToDashboard } from './hooks';
import { AdminPage } from '../../pages/AdminPage';
import { getTestRow } from '../../utils/csvReader';

// Admin module tests: users, job, organization, qualifications.
// They start logged in as Admin (storage state from tests/auth.setup.ts).
// Test data: test-data/admin.csv
test.use({ storageState: AUTH.admin });

test.beforeEach(startTest);
test.beforeEach(goToDashboard);
test.afterEach(finishTest);

test('TC02 - Admin searches system users by Admin role and Enabled status @admin', async ({ page }) => {
  const adminPage = new AdminPage(page);
  const data = getTestRow('admin', 'TC02');

  await adminPage.openUserManagement();
  await expect(adminPage.heading('System Users')).toBeVisible();
  await adminPage.searchUsers(data.role, data.status);

  // Every row must show the role (3rd column) and the status (5th column).
  await expect(adminPage.rows.first()).toBeVisible();
  await expect(adminPage.rowsWhereColumnIsNot(3, data.role)).toHaveCount(0);
  await expect(adminPage.rowsWhereColumnIsNot(5, data.status)).toHaveCount(0);

  await adminPage.resetSearch();
  await expect(adminPage.firstFilterValue).toHaveText('-- Select --');
});

test('TC03 - Admin adds, verifies and deletes a Job Title @admin', async ({ page }) => {
  const adminPage = new AdminPage(page);
  const data = getTestRow('admin', 'TC03');

  await adminPage.openJobTitles();
  await adminPage.addJobTitle(data.name, data.description, data.note);
  expect(adminPage.lastToast).toContain('Successfully Saved');

  const row = adminPage.row(data.name);
  await expect(row).toHaveCount(1, { timeout: 15_000 });
  await expect(row).toContainText(data.description);

  await adminPage.deleteRow(row);
  expect(adminPage.lastToast).toContain('Successfully Deleted');
  await expect(row).toHaveCount(0);
});

test('TC04 - Admin adds, searches and deletes a Location @admin', async ({ page }) => {
  const adminPage = new AdminPage(page);
  const data = getTestRow('admin', 'TC04');

  await adminPage.openLocations();
  await adminPage.addLocation({ name: data.name, city: data.city, country: data.country, zip: data.zip });
  expect(adminPage.lastToast).toContain('Successfully Saved');

  await expect(page).toHaveURL(/viewLocations/);
  await adminPage.searchLocation(data.name);

  const row = adminPage.row(data.name);
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(data.city);
  await expect(row).toContainText(data.country);

  await adminPage.deleteRow(row);
  expect(adminPage.lastToast).toContain('Successfully Deleted');
  await expect(row).toHaveCount(0);
});

test('TC05 - Admin adds, edits and deletes a Skill @admin', async ({ page }) => {
  const adminPage = new AdminPage(page);
  const data = getTestRow('admin', 'TC05');

  await adminPage.openSkills();
  await adminPage.addSkill(data.name, data.description);
  expect(adminPage.lastToast).toContain('Successfully Saved');

  const row = adminPage.row(data.name);
  await expect(row).toHaveCount(1, { timeout: 15_000 });
  await adminPage.editRow(row);
  await expect(adminPage.nameInput).toHaveValue(data.name);
  await adminPage.updateDescription(data.newDescription);
  expect(adminPage.lastToast).toContain('Successfully Updated');
  await expect(row).toContainText(data.newDescription, { timeout: 15_000 });

  await adminPage.deleteRow(row);
  expect(adminPage.lastToast).toContain('Successfully Deleted');
  await expect(row).toHaveCount(0);
});

test('TC17 - Admin: adds, edits and deletes an Employment Status @admin', async ({ page }) => {
  const adminPage = new AdminPage(page);
  const data = getTestRow('admin', 'TC17');

  await adminPage.openEmploymentStatus();
  await adminPage.addEmploymentStatus(data.name);
  expect(adminPage.lastToast).toContain('Successfully Saved');

  const row = adminPage.row(data.name);
  await expect(row).toHaveCount(1, { timeout: 15_000 });
  await adminPage.editRow(row);
  await expect(adminPage.nameInput).toHaveValue(data.name);
  await adminPage.rename(data.newName);
  expect(adminPage.lastToast).toContain('Successfully Updated');

  const renamedRow = adminPage.row(data.newName);
  await expect(renamedRow).toHaveCount(1, { timeout: 15_000 });
  await adminPage.deleteRow(renamedRow);
  expect(adminPage.lastToast).toContain('Successfully Deleted');
  await expect(renamedRow).toHaveCount(0);
});
