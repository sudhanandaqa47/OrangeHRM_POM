import { TestDataError } from './errors';

/**
 * Date helpers for test data. All work on local dates (no time part).
 *
 * Format tokens: yyyy (2026), mm (05), dd (09), MMM (May), MMMM (May)
 *   formatDate(new Date(2026, 4, 9), 'yyyy-dd-mm')  -> "2026-09-05"
 */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

const pad = (n: number) => String(n).padStart(2, '0');

export function today(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** Adds months; the day is capped at the month's last day (Jan 31 + 1 month = Feb 28/29). */
export function addMonths(date: Date, months: number): Date {
  const d = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(date.getDate(), lastDay));
  return d;
}

export function addYears(date: Date, years: number): Date {
  return addMonths(date, years * 12);
}

/** The next Monday-Friday on or after the date. */
export function nextWeekday(date: Date): Date {
  const d = new Date(date);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  return d;
}

export function monthName(date: Date): string {
  return MONTHS[date.getMonth()];
}

export function formatDate(date: Date, format = 'yyyy-mm-dd'): string {
  return format
    .replace('yyyy', String(date.getFullYear()))
    .replace('MMMM', MONTHS[date.getMonth()])
    .replace('MMM', MONTHS[date.getMonth()].slice(0, 3))
    .replace('mm', pad(date.getMonth() + 1))
    .replace('dd', pad(date.getDate()));
}

/**
 * Parses a date written in the given format (yyyy, mm, dd in any order and any
 * separator), e.g. parseDate('2026-09-05', 'yyyy-dd-mm'). Throws on an invalid date.
 */
export function parseDate(text: string, format = 'yyyy-mm-dd'): Date {
  const order = format.match(/yyyy|mm|dd/g) ?? [];
  const parts = text.trim().split(/\D+/).map(Number);
  if (order.length !== 3 || parts.length !== 3) {
    throw new TestDataError(`Date "${text}" does not match the format "${format}"`);
  }
  const value: Record<string, number> = {};
  order.forEach((token, i) => { value[token] = parts[i]; });
  const date = new Date(value.yyyy, value.mm - 1, value.dd);
  if (date.getFullYear() !== value.yyyy || date.getMonth() !== value.mm - 1 || date.getDate() !== value.dd) {
    throw new TestDataError(`"${text}" is not a real date (format "${format}")`);
  }
  return date;
}

/**
 * Dates for CSV test data: "today", "today+7", "today-30", or a fixed "yyyy-mm-dd".
 * Keeps date test data valid whatever day the tests run.
 */
export function resolveDate(value: string): Date {
  const relative = value.trim().match(/^today([+-]\d+)?$/i);
  if (relative) return addDays(today(), Number(relative[1] ?? 0));
  return parseDate(value, 'yyyy-mm-dd');
}
