import { defineConfig } from 'allure';

// Allure 3 report settings. Used by: npm run allure:generate / allure:open
// Results come from the allure-playwright reporter (see playwright.config.ts).
export default defineConfig({
  name: 'OrangeHRM - Playwright Test Report',
  output: './allure-report',
  resultsDir: './allure-results',

  // Keeps past runs, so the report shows trends, retries and flaky tests.
  historyPath: './allure-history/history.jsonl',
  historyLimit: 20,

  // Groups failures by cause on the Categories tab.
  // Checked in order; the first rule that matches wins.
  categories: [
    {
      name: 'Environment: site down or setup missing',
      matchers: (d) => /EnvironmentError/.test(`${d.message} ${d.trace}`),
    },
    {
      name: 'Session expired / user deleted (demo site reset)',
      matchers: (d) => /SessionExpiredError|AuthError/.test(`${d.message} ${d.trace}`),
    },
    {
      name: 'Test data errors (CSV)',
      matchers: (d) => /TestDataError/.test(`${d.message} ${d.trace}`),
    },
    {
      name: 'Database errors',
      matchers: (d) => /DatabaseError/.test(`${d.message} ${d.trace}`),
    },
    {
      name: 'Wrong screen after an action (NavigationError)',
      matchers: (d) => /NavigationError/.test(`${d.message} ${d.trace}`),
    },
    {
      name: 'UI action failed (ActionError)',
      matchers: (d) => /ActionError/.test(`${d.message} ${d.trace}`),
    },
    {
      name: 'Timeouts (site slow)',
      matchers: (d) => ['failed', 'broken'].includes(d.status) && /timeout|timed out/i.test(d.message ?? ''),
    },
    {
      name: 'Product defects (check failed)',
      matchers: (d) => d.status === 'failed',
    },
    {
      name: 'Test defects (script errors)',
      matchers: (d) => d.status === 'broken',
    },
  ],

  plugins: {
    awesome: {
      options: {
        reportName: 'OrangeHRM - Playwright Test Report',
        reportLanguage: 'en',
        singleFile: false,
        groupBy: ['epic', 'feature', 'story'],
      },
    },
  },
});
