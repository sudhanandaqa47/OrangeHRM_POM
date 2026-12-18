import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { step } from '../utils/step';
import { ROUTES } from '../config/routes';

export class PerformancePage extends BasePage {
  // ---------- Locators ----------
  readonly kpiInput: Locator;
  readonly minRatingInput: Locator;
  readonly maxRatingInput: Locator;

  constructor(page: Page) {
    super(page);
    this.kpiInput = this.inputByLabel('Key Performance Indicator');
    this.minRatingInput = this.inputByLabel('Minimum Rating');
    this.maxRatingInput = this.inputByLabel('Maximum Rating');
  }

  // ---------- Actions ----------

  @step()
  async openKpis() {
    await this.openMenu('Performance');
    await this.openTopMenu('Configure', 'KPIs', ROUTES.kpis);
  }

  @step()
  async addKpi(kpi: { name: string; jobTitle: string; minRating: string; maxRating: string }) {
    await this.clickAdd();
    await this.ui.fill(this.kpiInput, kpi.name, 'Key Performance Indicator');
    await this.selectDropdown('Job Title', kpi.jobTitle);
    await this.ui.fill(this.minRatingInput, kpi.minRating, 'Minimum Rating');
    await this.ui.fill(this.maxRatingInput, kpi.maxRating, 'Maximum Rating');
    await this.saveAndExpect(ROUTES.kpis);
  }

  @step()
  async filterByJobTitle(jobTitle: string) {
    await this.selectDropdown('Job Title', jobTitle);
    await this.search();
  }
}
