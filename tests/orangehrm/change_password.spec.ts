import { test, expect } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { PimPage } from '../../pages/PimPage';
import { AdminPage } from '../../pages/AdminPage';
import { ChangePasswordPage } from '../../pages/ChangePasswordPage';
import { ADMIN } from '../../utils/testData';
import { startTest, finishTest } from './hooks';
import { getTestRow } from '../../utils/csvReader';

// No storage state here, on purpose:
// - changing the password ends that user's session, which would break the
//   other ESS tests if they shared it;
// - this test logs Admin out, which would end the shared Admin session.
// So it logs in on its own and uses its own new ESS user.
// Test data: test-data/change_password.csv
test.use({ storageState: { cookies: [], origins: [] } });

test.beforeEach(startTest);
test.afterEach(finishTest);

test('TC11 - ESS user changes password and logs in with the new one @ess', async ({ page }) => {
  const loginPage = new LoginPage(page);
  const pimPage = new PimPage(page);
  const adminPage = new AdminPage(page);
  const changePasswordPage = new ChangePasswordPage(page);

  const data = getTestRow('change_password', 'TC11');
  const emp = { id: data.employeeId, firstName: data.firstName, lastName: data.lastName, username: data.username, password: data.password };

  // Admin adds the employee (no login yet), then creates their login with
  // User Role = ESS. Then the ESS user logs in.
  await loginPage.goto();
  await loginPage.login(ADMIN.username, ADMIN.password);
  await pimPage.addEmployee({ id: emp.id, firstName: emp.firstName, lastName: emp.lastName });
  await adminPage.addSystemUser('ESS', emp);
  await adminPage.logout();
  await loginPage.login(emp.username, emp.password);

  await changePasswordPage.open();
  await expect(changePasswordPage.heading('Update Password')).toBeVisible();
  await changePasswordPage.changePassword(emp.password, data.newPassword);
  // The proof is below: the old session ends and the NEW password logs in.
  // (The toast is logged as evidence; it is often gone with the redirect.)

  // OrangeHRM ends the session after a password change and goes to the login page.
  await expect(page).toHaveURL(/auth\/login/, { timeout: 20_000 });
  await loginPage.login(emp.username, data.newPassword);
  await expect(loginPage.userName).toHaveText(`${emp.firstName} ${emp.lastName}`);
});
