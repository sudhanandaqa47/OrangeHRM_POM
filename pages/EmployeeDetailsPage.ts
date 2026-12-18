import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { step } from '../utils/step';

export interface ContactDetails {
  street1?: string;
  city?: string;
  zip?: string;
  mobile?: string;
  workEmail?: string;
}

export interface PersonalDetails {
  otherId: string;
  maritalStatus: string;
  gender: 'Male' | 'Female';
  licenseExpiryDate?: Date;
}

/**
 * An employee's details pages (Personal Details, Contact Details, Emergency
 * Contacts, Dependents). The same screens are used by My Info (ESS user, own
 * record) and by PIM (Admin, any employee).
 */
export class EmployeeDetailsPage extends BasePage {
  // ---------- Locators ----------
  // Tabs
  readonly contactDetailsLink: Locator;
  readonly emergencyContactsLink: Locator;
  readonly dependentsLink: Locator;

  // Personal Details
  readonly firstNameInput: Locator;
  readonly otherIdInput: Locator;
  readonly licenseExpiryDateInput: Locator;
  readonly personalDetailsSaveButton: Locator;

  // Contact Details
  readonly street1Input: Locator;
  readonly cityInput: Locator;
  readonly zipInput: Locator;
  readonly mobileInput: Locator;
  readonly workEmailInput: Locator;

  // Emergency Contacts / Dependents
  readonly listAddButton: Locator;
  readonly nameInput: Locator;
  readonly relationshipInput: Locator;

  constructor(page: Page) {
    super(page);
    this.contactDetailsLink = page.getByRole('link', { name: 'Contact Details' });
    this.emergencyContactsLink = page.getByRole('link', { name: 'Emergency Contacts' });
    this.dependentsLink = page.getByRole('link', { name: 'Dependents' });

    this.firstNameInput = page.getByPlaceholder('First Name');
    this.otherIdInput = this.inputByLabel('Other Id');
    this.licenseExpiryDateInput = this.date.inputByLabel('License Expiry Date');
    // The page has two forms; the first Save belongs to Personal Details.
    this.personalDetailsSaveButton = page.locator('form').first().getByRole('button', { name: 'Save' });

    this.street1Input = this.inputByLabel('Street 1');
    this.cityInput = this.inputByLabel('City');
    this.zipInput = this.inputByLabel('Zip/Postal Code');
    this.mobileInput = this.inputByLabel('Mobile');
    this.workEmailInput = this.inputByLabel('Work Email');

    // The first Add button belongs to the list (the second to attachments).
    this.listAddButton = page.getByRole('button', { name: 'Add' }).first();
    this.nameInput = this.inputByLabel('Name');
    this.relationshipInput = this.inputByLabel('Relationship');
  }

  // ---------- Locators that take a value ----------

  genderLabel(gender: 'Male' | 'Female'): Locator {
    return this.page.locator('label', { hasText: new RegExp(`^${gender}$`) });
  }

  genderRadio(gender: 'Male' | 'Female'): Locator {
    return this.page.getByRole('radio', { name: gender, exact: true });
  }

  // ---------- Actions ----------

  @step()
  async openMyInfo() {
    await this.openMenu('My Info');
  }

  @step()
  async updatePersonalDetails(details: PersonalDetails) {
    await this.ui.fill(this.otherIdInput, details.otherId, 'Other Id');
    if (details.licenseExpiryDate) {
      await this.date.setDate(this.licenseExpiryDateInput, details.licenseExpiryDate, 'License Expiry Date');
    }
    await this.selectDropdown('Marital Status', details.maritalStatus);
    await this.ui.click(this.genderLabel(details.gender), `${details.gender} gender`);
    this.lastToast = await this.wait.toastDuring(() => this.ui.click(this.personalDetailsSaveButton, 'Personal Details Save button'));
    await this.wait.forPageReady();
  }

  /** Opens Contact Details and waits for its data, or it overwrites what we type. */
  @step()
  async openContactDetails() {
    await this.wait.forResponse('contact-details', () => this.ui.click(this.contactDetailsLink, 'Contact Details tab'));
  }

  /** Fills only the fields given, then saves. */
  @step()
  async updateContactDetails(details: ContactDetails) {
    if (details.street1) await this.ui.fill(this.street1Input, details.street1, 'Street 1');
    if (details.city) await this.ui.fill(this.cityInput, details.city, 'City');
    if (details.zip) await this.ui.fill(this.zipInput, details.zip, 'Zip/Postal Code');
    if (details.mobile) await this.ui.fill(this.mobileInput, details.mobile, 'Mobile');
    if (details.workEmail) await this.ui.fill(this.workEmailInput, details.workEmail, 'Work Email');
    await this.save();
  }

  @step()
  async addEmergencyContact(contact: { name: string; relationship: string; mobile: string }) {
    await this.ui.click(this.emergencyContactsLink, 'Emergency Contacts tab');
    await this.wait.forUrl(/viewEmergencyContacts/);
    await this.ui.click(this.listAddButton, 'Add button');
    await this.ui.fill(this.nameInput, contact.name, 'Name');
    await this.ui.fill(this.relationshipInput, contact.relationship, 'Relationship');
    await this.ui.fill(this.mobileInput, contact.mobile, 'Mobile');
    await this.save();
  }

  @step()
  async addDependent(name: string, relationship: string) {
    await this.ui.click(this.dependentsLink, 'Dependents tab');
    await this.wait.forUrl(/viewDependents/);
    await this.ui.click(this.listAddButton, 'Add button');
    await this.ui.fill(this.nameInput, name, 'Name');
    await this.selectDropdown('Relationship', relationship);
    await this.save();
  }
}
