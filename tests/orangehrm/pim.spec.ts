import { test, expect } from '@playwright/test';
import { AUTH } from '../../config/authPaths';
import { startTest, finishTest, goToDashboard } from './hooks';
import { PimPage } from '../../pages/PimPage';
import { EmployeeDetailsPage } from '../../pages/EmployeeDetailsPage';
import { getTestRow } from '../../utils/csvReader';

// PIM tests. They start logged in as Admin (storage state from tests/auth.setup.ts).
// Test data: test-data/pim.csv
test.use({ storageState: AUTH.admin });

test.beforeEach(startTest);
test.beforeEach(goToDashboard);
test.afterEach(finishTest);

test('TC01 - Admin adds a new employee and finds it in Employee List @admin', async ({ page }) => {
  const pimPage = new PimPage(page);
  const data = getTestRow('pim', 'TC01');
  const emp = { id: data.employeeId, firstName: data.firstName, lastName: data.lastName };

  await pimPage.addEmployee(emp);
  await expect(pimPage.employeeNameHeader).toHaveText(`${emp.firstName} ${emp.lastName}`);

  await pimPage.searchByEmployeeId(emp.id);
  await expect(pimPage.message('(1) Record Found')).toBeVisible();
  await expect(pimPage.rows.first()).toContainText(emp.firstName);
  await expect(pimPage.rows.first()).toContainText(emp.lastName);
});

test('TC07 - Admin updates employee contact details and verifies after reload @admin', async ({ page }) => {
  const pimPage = new PimPage(page);
  const detailsPage = new EmployeeDetailsPage(page);
  const data = getTestRow('pim', 'TC07');

  await pimPage.addEmployee({ id: data.employeeId, firstName: data.firstName, lastName: data.lastName });
  await detailsPage.openContactDetails();
  await detailsPage.updateContactDetails({ street1: data.street1, city: data.city, mobile: data.mobile, workEmail: data.workEmail });
  expect(detailsPage.lastToast).toContain('Successfully Updated');

  await detailsPage.browser.reload();
  await expect(detailsPage.cityInput).toHaveValue(data.city);
  await expect(detailsPage.workEmailInput).toHaveValue(data.workEmail);
});
