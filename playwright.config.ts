import './config/runId'; // first: one RUN_ID for this run's log folder (logs/<RUN_ID>/)
import { defineConfig, devices } from '@playwright/test';
import os from 'os';
import { env } from './config/envConfig';
import { TIMEOUTS } from './config/timeouts';
import { AUTH } from './config/authPaths';

const playwrightVersion: string = require('@playwright/test/package.json').version;

// Evidence for every OrangeHRM test (shown in the Allure and HTML reports):
// a screenshot at the end, a video of the whole test, and a trace if it fails.
const evidence = {
  screenshot: 'on',
  video: 'on',
  trace: 'retain-on-failure',
} as const;

// Per-layer time limits (config/timeouts.ts): a hung click or page load fails
// in seconds, so fallbacks and retries get their chance within the test timeout.
const limits = {
  actionTimeout: TIMEOUTS.action,
  navigationTimeout: TIMEOUTS.navigation,
} as const;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [
    ['html', { open: 'never' }],
    ['list'],
    [
      'allure-playwright',
      {
        resultsDir: 'allure-results',
        detail: true, // log Playwright's own steps too (fixtures, hooks, expects)
        suiteTitle: true,
        // Shown on the report's Environment section.
        environmentInfo: {
          Application: 'OrangeHRM',
          Environment: env.name,
          'Base URL': new URL(env.url).origin,
          Browser: 'Chromium',
          Viewport: '1920x1080',
          Headless: String(!process.argv.includes('--headed')),
          Workers: process.env.CI ? '1' : String(Math.max(1, Math.floor(os.cpus().length / 2))),
          Retries: process.env.CI ? '2' : '0',
          'Playwright version': playwrightVersion,
          'Node.js version': process.version,
          OS: `${os.type()} ${os.release()} (${os.arch()})`,
          CI: process.env.CI ? 'yes' : 'no',
          'Step screenshots': process.env.STEP_SCREENSHOTS === 'off' ? 'off' : 'on',
          'Run id (logs folder)': `logs/${process.env.RUN_ID}`,
        },
      },
    ],
  ],
  timeout: 30_000,
  expect: { timeout: 5_000 },
  use: {
    // From config/env.json (ENV=qa|dev). Pages open screens by path: config/routes.ts.
    baseURL: new URL(env.url).origin,
    headless: true,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      // Checks the site is up before anything else runs.
      name: 'healthcheck',
      testMatch: '**/health.setup.ts',
      retries: 0,
    },
    {
      // Every execution: Admin session + a brand-new ESS user, saved in auth/<RUN_ID>/.
      name: 'setup',
      testMatch: '**/auth.setup.ts',
      dependencies: ['healthcheck'],
      timeout: TIMEOUTS.test,
      retries: 1,
      expect: { timeout: TIMEOUTS.expect },
      use: { viewport: { width: 1920, height: 1080 }, ...evidence, ...limits },
    },

    {
      // Spec files pick their own storage state with test.use().
      name: 'orangehrm',
      testDir: './tests/orangehrm',
      dependencies: ['setup'],
      timeout: TIMEOUTS.test,
      // Last safety net. A test that only passes on retry is marked "flaky" in
      // the reports, not hidden.
      retries: 1,
      expect: { timeout: TIMEOUTS.expect },
      use: {
        browserName: 'chromium',
        viewport: { width: 1920, height: 1080 },
        ...evidence,
        ...limits,
      },
    },

    {
      name: 'chromium',
      dependencies: ['setup'],
      testIgnore: '**/orangehrm/**',
      use: {
        // Device preset not spread here: its fixed viewport/deviceScaleFactor
        // conflicts with viewport: null (needed for a maximized window).
        browserName: 'chromium',
        viewport: null,
        launchOptions: { args: ['--start-maximized'] },
        storageState: AUTH.admin,
      },
    },
    {
      name: 'chrome',
      use: {
        // Real Google Chrome installed on this machine, also maximized.
        browserName: 'chromium',
        channel: 'chrome',
        viewport: null,
        launchOptions: { args: ['--start-maximized'] },
      },
    },
    {
      name: 'firefox',
      use: {
        ...devices['Desktop Firefox'],
        // Overrides the preset's 1280x720. Must come after the spread.
        viewport: { width: 1920, height: 1080 },
      },
    },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
