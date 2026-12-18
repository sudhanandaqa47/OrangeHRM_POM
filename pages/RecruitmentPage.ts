import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { Employee } from '../utils/testData';
import { step } from '../utils/step';

export interface Candidate {
  firstName: string;
  lastName: string;
  email: string;
  contactNumber: string;
  keyword: string;
}

export class RecruitmentPage extends BasePage {
  // ---------- Locators ----------
  readonly candidatesLink: Locator;
  readonly vacanciesLink: Locator;

  // Candidate form / search
  readonly firstNameInput: Locator;
  readonly lastNameInput: Locator;
  readonly emailInput: Locator;
  readonly contactNumberInput: Locator;
  readonly keywordsInput: Locator;

  // Vacancy form
  readonly vacancyNameInput: Locator;
  readonly hiringManagerInput: Locator;
  readonly positionsInput: Locator;

  constructor(page: Page) {
    super(page);
    this.candidatesLink = page.getByRole('link', { name: 'Candidates' });
    this.vacanciesLink = page.getByRole('link', { name: 'Vacancies' });

    this.firstNameInput = page.getByPlaceholder('First Name');
    this.lastNameInput = page.getByPlaceholder('Last Name');
    this.emailInput = this.inputByLabel('Email');
    this.contactNumberInput = this.inputByLabel('Contact Number');
    this.keywordsInput = page.getByPlaceholder('Enter comma seperated words...');

    this.vacancyNameInput = this.inputByLabel('Vacancy Name');
    this.hiringManagerInput = page.getByPlaceholder('Type for hints...');
    this.positionsInput = this.inputByLabel('Number of Positions');
  }

  // ---------- Candidates ----------

  @step()
  async openCandidates() {
    await this.openMenu('Recruitment');
    await this.ui.click(this.candidatesLink, 'Candidates tab');
    await this.wait.forUrl(/recruitment\/viewCandidates/);
  }

  @step()
  async addCandidate(candidate: Candidate) {
    await this.clickAdd();
    await this.ui.fill(this.firstNameInput, candidate.firstName, 'First Name');
    await this.ui.fill(this.lastNameInput, candidate.lastName, 'Last Name');
    await this.ui.fill(this.emailInput, candidate.email, 'Email');
    await this.ui.fill(this.contactNumberInput, candidate.contactNumber, 'Contact Number');
    await this.ui.fill(this.keywordsInput, candidate.keyword, 'Keywords');
    await this.saveAndExpect(/addCandidate\/\d+/);
  }

  @step()
  async searchCandidatesByKeyword(keyword: string) {
    await this.ui.click(this.candidatesLink, 'Candidates tab');
    await this.wait.forUrl(/recruitment\/viewCandidates/);
    await this.ui.fill(this.keywordsInput, keyword, 'Keywords');
    await this.search();
  }

  // ---------- Vacancies ----------

  @step()
  async openVacancies() {
    await this.openMenu('Recruitment');
    await this.ui.click(this.vacanciesLink, 'Vacancies tab');
    await this.wait.forUrl(/recruitment\/viewJobVacancy/);
  }

  /** Adds a vacancy with the first Job Title in the list. */
  @step()
  async addVacancy(vacancy: { name: string; hiringManager: Employee; positions: string }) {
    await this.clickAdd();
    await this.ui.fill(this.vacancyNameInput, vacancy.name, 'Vacancy Name');
    await this.selectFirstOption('Job Title');
    await this.dropdown.autocomplete(this.hiringManagerInput, vacancy.hiringManager.firstName,
      vacancy.hiringManager.firstName, 'Hiring Manager');
    await this.ui.fill(this.positionsInput, vacancy.positions, 'Number of Positions');
    await this.saveAndExpect(/addJobVacancy\/\d+/);
  }

  @step()
  async searchVacancy(name: string) {
    await this.ui.click(this.vacanciesLink, 'Vacancies tab');
    await this.wait.forUrl(/recruitment\/viewJobVacancy/);
    await this.selectDropdown('Vacancy', name);
    await this.search();
  }
}
