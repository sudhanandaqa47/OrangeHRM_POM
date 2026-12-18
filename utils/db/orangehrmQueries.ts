import { DbClient } from './DbClient';

/**
 * Ready-made OrangeHRM queries (OrangeHRM 5 schema), to check in the database
 * what a UI test did, e.g. after TC01:
 *   const emp = await findEmployeeById(data.employeeId);
 *   expect(emp?.emp_firstname).toBe(data.firstName);
 *
 * Add new queries here (one module per area as it grows), not inline in tests.
 */
export interface EmployeeRow {
  emp_number: number;
  employee_id: string;
  emp_firstname: string;
  emp_lastname: string;
  emp_work_email: string | null;
  city_code: string | null;
  emp_mobile: string | null;
}

export interface UserRow {
  id: number;
  user_name: string;
  role: string;
  status: number;
  emp_number: number;
}

export function findEmployeeById(employeeId: string): Promise<EmployeeRow | undefined> {
  return DbClient.get().queryOptional<EmployeeRow>(
    `SELECT emp_number, employee_id, emp_firstname, emp_lastname, emp_work_email, city_code, emp_mobile
       FROM hs_hr_employee
      WHERE employee_id = ? AND purged_at IS NULL`,
    [employeeId],
  );
}

export function findUserByUsername(username: string): Promise<UserRow | undefined> {
  return DbClient.get().queryOptional<UserRow>(
    `SELECT u.id, u.user_name, r.name AS role, u.status, u.emp_number
       FROM ohrm_user u
       JOIN ohrm_user_role r ON r.id = u.user_role_id
      WHERE u.user_name = ? AND u.deleted = 0`,
    [username],
  );
}

export async function jobTitleExists(title: string): Promise<boolean> {
  const rows = await DbClient.get().query(
    'SELECT id FROM ohrm_job_title WHERE job_title = ? AND is_deleted = 0',
    [title],
  );
  return rows.length > 0;
}

/** Test clean-up: removes job titles a test created (by name prefix, e.g. 'QA Job '). */
export async function deleteJobTitlesStartingWith(prefix: string): Promise<number> {
  const { affectedRows } = await DbClient.get().execute(
    'UPDATE ohrm_job_title SET is_deleted = 1 WHERE job_title LIKE ? AND is_deleted = 0',
    [`${prefix}%`],
  );
  return affectedRows;
}
