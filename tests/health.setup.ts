import { test as setup } from '@playwright/test';
import { ROUTES } from '../config/routes';
import { TIMEOUTS } from '../config/timeouts';
import { env } from '../config/envConfig';
import { EnvironmentError, errorText } from '../utils/errors';
import { retry } from '../utils/resilience';
import { log } from '../utils/logger';

// Runs before everything else (project "healthcheck"). If the site is down,
// the run stops here with one clear EnvironmentError, instead of every test
// timing out on its own.
setup('OrangeHRM site is reachable', async ({ request }) => {
  const url = new URL(ROUTES.login, env.url).toString();
  log.startTest('HEALTH', `Health check: ${url}`);
  try {
    const response = await retry('reach the site', async () => {
      const res = await request.get(url, { timeout: TIMEOUTS.navigation });
      if (res.status() >= 500) throw new Error(`HTTP ${res.status()}`);
      return res;
    }, { retryIf: () => true });
    if (!response.ok()) throw new Error(`HTTP ${response.status()}`);
    log.info(`Site is up: ${url} (HTTP ${response.status()})`);
  } catch (error) {
    throw new EnvironmentError(`OrangeHRM (${env.name}) is not reachable at ${url}: ${errorText(error)}`, { cause: error });
  } finally {
    log.endTest('healthcheck', 'done');
  }
});
