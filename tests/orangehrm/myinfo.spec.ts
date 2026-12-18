import { test, expect } from '@playwright/test';
import { AUTH } from '../../config/authPaths';
import { startTest, finishTest, goToDashboard } from './hooks';
import { EmployeeDetailsPage } from '../../pages/EmployeeDetailsPage';
import { readEssUser } from '../../utils/testData';
import { getTestRow } from '../../utils/csvReader';
import { resolveDate } from '../../utils/dateUtils';

// My Info tests. They start logged in as the ESS user (storage state from tests/auth.setup.ts).
// Test data: test-data/myinfo.csv
test.use({ storageState: AUTH.ess });

test.beforeEach(startTest);
test.beforeEach(goToDashboard);
test.afterEach(finishTest);

test('TC09 - ESS user updates own personal details @ess', async ({ page }) => {
  const myInfoPage = new EmployeeDetailsPage(page);
  const essUser = readEssUser();
  const data = getTestRow('myinfo', 'TC09');
  const gender = data.gender as 'Male' | 'Female';
  const licenseExpiryDate = resolveDate(data.licenseExpiryDate);

  await myInfoPage.openMyInfo();
  // Wait for the record to load, or it overwrites what we type.
  await expect(myInfoPage.firstNameInput).toHaveValue(essUser.firstName);
  await myInfoPage.updatePersonalDetails({ otherId: data.otherId, maritalStatus: data.maritalStatus, gender, licenseExpiryDate });
  expect(myInfoPage.lastToast).toContain('Successfully Updated');

  await myInfoPage.browser.reload();
  await expect(myInfoPage.otherIdInput).toHaveValue(data.otherId);
  await expect(myInfoPage.genderRadio(gender)).toBeChecked();
  expect(await myInfoPage.date.getDate(myInfoPage.licenseExpiryDateInput, 'License Expiry Date')).toEqual(licenseExpiryDate);
});

test('TC10 - ESS user updates own contact details @ess', async ({ page }) => {
  const myInfoPage = new EmployeeDetailsPage(page);
  const data = getTestRow('myinfo', 'TC10');

  await myInfoPage.openMyInfo();
  await myInfoPage.openContactDetails();
  await myInfoPage.updateContactDetails({ street1: data.street1, city: data.city, zip: data.zip, mobile: data.mobile });
  expect(myInfoPage.lastToast).toContain('Successfully Updated');

  await myInfoPage.browser.reload();
  await expect(myInfoPage.street1Input).toHaveValue(data.street1);
  await expect(myInfoPage.mobileInput).toHaveValue(data.mobile);
});

test('TC22 - My Info: ESS user adds an Emergency Contact @ess', async ({ page }) => {
  const myInfoPage = new EmployeeDetailsPage(page);
  const data = getTestRow('myinfo', 'TC22');

  await myInfoPage.openMyInfo();
  await myInfoPage.addEmergencyContact({ name: data.name, relationship: data.relationship, mobile: data.mobile });
  expect(myInfoPage.lastToast).toContain('Successfully Saved');

  const row = myInfoPage.row(data.name);
  await expect(row).toHaveCount(1, { timeout: 15_000 });
  await expect(row).toContainText(data.relationship);
  await expect(row).toContainText(data.mobile);
});

test('TC23 - My Info: ESS user adds and deletes a Dependent @ess', async ({ page }) => {
  const myInfoPage = new EmployeeDetailsPage(page);
  const data = getTestRow('myinfo', 'TC23');

  await myInfoPage.openMyInfo();
  await myInfoPage.addDependent(data.name, data.relationship);
  expect(myInfoPage.lastToast).toContain('Successfully Saved');

  const row = myInfoPage.row(data.name);
  await expect(row).toHaveCount(1, { timeout: 15_000 });
  await expect(row).toContainText(data.relationship);

  await myInfoPage.deleteRow(row);
  expect(myInfoPage.lastToast).toContain('Successfully Deleted');
  await expect(row).toHaveCount(0);
});
