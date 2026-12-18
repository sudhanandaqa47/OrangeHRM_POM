import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { step } from '../utils/step';
import { ROUTES } from '../config/routes';

export class ClaimPage extends BasePage {
  // ---------- Locators ----------
  readonly submitClaimLink: Locator;
  readonly myClaimsLink: Locator;
  readonly eventNameInput: Locator;
  readonly textArea: Locator; // Description (event form) or Remarks (claim form)
  readonly createButton: Locator;

  constructor(page: Page) {
    super(page);
    this.submitClaimLink = page.getByRole('link', { name: 'Submit Claim' });
    this.myClaimsLink = page.getByRole('link', { name: 'My Claims' });
    this.eventNameInput = this.inputByLabel('Event Name');
    this.textArea = page.locator('textarea');
    this.createButton = page.getByRole('button', { name: 'Create' });
  }

  // ---------- Admin: events ----------

  @step()
  async openEvents() {
    await this.openMenu('Claim');
    await this.openTopMenu('Configuration', 'Events', ROUTES.claimEvents);
  }

  @step()
  async addEvent(name: string, description: string) {
    await this.clickAdd();
    await this.ui.fill(this.eventNameInput, name, 'Event Name');
    await this.ui.fill(this.textArea, description, 'Description');
    await this.saveAndExpect(ROUTES.claimEvents);
  }

  @step()
  async searchEvent(name: string) {
    await this.ui.fill(this.eventNameInput, name, 'Event Name');
    await this.search();
  }

  // ---------- ESS: own claims ----------

  /** Submits a claim request with the first Event and Currency the site offers. */
  @step()
  async submitClaim(remarks: string) {
    await this.openMenu('Claim');
    await this.ui.click(this.submitClaimLink, 'Submit Claim tab');
    await this.wait.forUrl(/claim\/submitClaim/);
    await this.selectFirstOption('Event');
    await this.selectFirstOption('Currency');
    await this.ui.fill(this.textArea, remarks, 'Remarks');
    this.lastToast = await this.wait.toastDuring(async () => {
      await this.ui.click(this.createButton, 'Create button');
      await this.wait.forUrl(/submitClaim\/id\/\d+/);
    });
  }

  @step()
  async openMyClaims() {
    await this.ui.click(this.myClaimsLink, 'My Claims tab');
    await this.wait.forUrl(/claim\/viewClaim/);
  }
}
