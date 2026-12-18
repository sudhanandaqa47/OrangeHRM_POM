import { Locator, Page } from '@playwright/test';
import { UiActions } from './UiActions';
import { WaitHelper } from './WaitHelper';

/** OrangeHRM list tables (the card-style rows under every list screen). */
export class TableHelper {
  readonly rows: Locator;
  private readonly headers: Locator;
  private readonly wait: WaitHelper;

  constructor(private readonly page: Page, private readonly ui: UiActions) {
    this.rows = page.locator('.oxd-table-body .oxd-table-card');
    this.headers = page.locator('.oxd-table-header .oxd-table-th');
    this.wait = new WaitHelper(page);
  }

  /** The row that contains the text. */
  row(text: string): Locator {
    return this.page.locator('.oxd-table-card', { hasText: text });
  }

  /** A cell of a row, by column number (1-based). */
  cell(row: Locator, column: number): Locator {
    return row.locator('.oxd-table-cell').nth(column - 1);
  }

  /** Column number (1-based) of a header, e.g. 'User Role' -> 3. */
  async columnNumber(header: string): Promise<number> {
    await this.wait.forPageReady();
    const texts = (await this.headers.allInnerTexts()).map((t) => t.trim());
    const index = texts.findIndex((t) => t === header || t.startsWith(header));
    if (index < 0) throw new Error(`No column "${header}". Columns: ${texts.join(', ')}`);
    return index + 1;
  }

  /** All values of a column, by header name. */
  async columnValues(header: string): Promise<string[]> {
    const column = await this.columnNumber(header);
    const values: string[] = [];
    for (const row of await this.rows.all()) values.push((await this.cell(row, column).innerText()).trim());
    return values;
  }

  async rowCount(): Promise<number> {
    return this.ui.count(this.rows, 'table rows');
  }

  /** Rows whose column (1-based) does NOT show exactly this text. */
  rowsWhereColumnIsNot(column: number, text: string): Locator {
    return this.rows.filter({
      hasNot: this.page.locator(`.oxd-table-cell:nth-child(${column})`, { hasText: new RegExp(`^${text}$`) }),
    });
  }
}
