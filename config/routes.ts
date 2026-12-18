/**
 * OrangeHRM screen URLs, relative to baseURL (set from config/env.json).
 * Used to open a screen directly (fallback when the menu fails) and to check
 * that an action landed on the right screen.
 */
export const ROUTES = {
  login: '/web/index.php/auth/login',
  dashboard: '/web/index.php/dashboard/index',
  systemUsers: '/web/index.php/admin/viewSystemUsers',
  jobTitles: '/web/index.php/admin/viewJobTitleList',
  employmentStatus: '/web/index.php/admin/employmentStatus',
  locations: '/web/index.php/admin/viewLocations',
  skills: '/web/index.php/admin/viewSkills',
  claimEvents: '/web/index.php/claim/viewEvents',
  leaveTypes: '/web/index.php/leave/leaveTypeList',
  myEntitlements: '/web/index.php/leave/viewMyLeaveEntitlements',
  kpis: '/web/index.php/performance/searchKpi',
  customers: '/web/index.php/time/viewCustomers',
} as const;

/**
 * Side menu item -> a URL part every screen of that module has.
 * Used to check that clicking a side menu item really opened the module.
 */
export const MODULE_URLS: Record<string, RegExp> = {
  Admin: /\/admin\//,
  PIM: /\/pim\//,
  Leave: /\/leave\//,
  Time: /\/time\//,
  Recruitment: /\/recruitment\//,
  'My Info': /\/pim\/viewPersonalDetails/,
  Performance: /\/performance\//,
  Dashboard: /\/dashboard\//,
  Directory: /\/directory\//,
  Claim: /\/claim\//,
  Buzz: /\/buzz\//,
};
