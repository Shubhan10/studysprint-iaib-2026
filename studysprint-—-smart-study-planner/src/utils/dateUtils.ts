/**
 * Strict Local Date Utilities (Zero UTC Drift)
 * All YYYY-MM-DD strings are computed strictly from the browser's local calendar date
 * using getFullYear(), getMonth() + 1, and getDate(). Never uses toISOString().split('T')[0].
 */

const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * Formats a Date object as YYYY-MM-DD in local time.
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}-${month}-${day}`;
}

/**
 * Validates that a string is a real YYYY-MM-DD calendar date (e.g. rejects 2026-02-30).
 */
export function isValidCalendarDate(dateStr: string): boolean {
  const match = DATE_REGEX.exec(dateStr.trim());
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) {
    return false;
  }

  const candidate = new Date(year, month - 1, day);
  return (
    candidate.getFullYear() === year &&
    candidate.getMonth() === month - 1 &&
    candidate.getDate() === day
  );
}

/**
 * Parses a validated YYYY-MM-DD string into a local-midnight Date object.
 */
export function parseLocalDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Converts a YYYY-MM-DD string into an integer UTC day index to make
 * calendar-day subtraction completely immune to Daylight Saving Time (DST).
 */
function toDayIndex(dateStr: string): number {
  const [year, month, day] = dateStr.split('-').map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

/**
 * Returns exact calendar days elapsed from `fromDateStr` to `toDateStr` (to - from).
 * Positive when `toDateStr` is after `fromDateStr`, 0 if same day, negative if `fromDateStr` is in the future.
 */
export function diffCalendarDays(fromDateStr: string, toDateStr: string): number {
  return toDayIndex(toDateStr) - toDayIndex(fromDateStr);
}

/**
 * Shifts a local YYYY-MM-DD string by `offsetDays` (positive or negative).
 */
export function shiftLocalDate(baseDateStr: string, offsetDays: number): string {
  const [year, month, day] = baseDateStr.split('-').map(Number);
  const shifted = new Date(year, month - 1, day + offsetDays);
  return getLocalDateString(shifted);
}

/**
 * Exact definition of "This Week" / "Last 7 Days":
 * today and the 6 calendar days immediately preceding today (7 calendar days inclusive).
 */
export function isWithinLast7Days(dateStr: string, todayStr: string): boolean {
  if (!isValidCalendarDate(dateStr)) return false;
  const diff = diffCalendarDays(dateStr, todayStr);
  return diff >= 0 && diff <= 6;
}

/**
 * Today and the 29 preceding calendar days (30 days inclusive).
 */
export function isWithinLast30Days(dateStr: string, todayStr: string): boolean {
  if (!isValidCalendarDate(dateStr)) return false;
  const diff = diffCalendarDays(dateStr, todayStr);
  return diff >= 0 && diff <= 29;
}

/**
 * Human-readable date formatting (e.g., "Today · Dec 13" or "Dec 10, 2026").
 */
export function formatDisplayDate(dateStr: string, todayStr: string = getLocalDateString()): string {
  if (!isValidCalendarDate(dateStr)) return dateStr;
  const d = parseLocalDate(dateStr);
  const diff = diffCalendarDays(dateStr, todayStr);

  const shortMonthDay = d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });

  if (diff === 0) return `Today · ${shortMonthDay}`;
  if (diff === 1) return `Yesterday · ${shortMonthDay}`;

  const currentYear = parseLocalDate(todayStr).getFullYear();
  if (d.getFullYear() === currentYear) {
    return d.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }

  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Compact duration formatting for history items (e.g., "45 min", "1h", "1h 15m").
 */
export function formatDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  if (safe < 60) return `${safe} min`;
  const hrs = Math.floor(safe / 60);
  const rem = safe % 60;
  return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
}

/**
 * Exact hours & minutes breakdown (e.g., "3h 0m", "1h 15m").
 */
export function formatHoursMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hrs = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${hrs}h ${rem}m`;
}

/**
 * Cleanly formats decimal hours without noisy trailing zeros (e.g., 7 -> "7", 6.5 -> "6.5", 6.75 -> "6.75").
 */
export function formatCleanHours(hours: number): string {
  const rounded = Math.round(hours * 100) / 100;
  if (Number.isInteger(rounded)) {
    return String(rounded);
  }
  return String(Number(rounded.toFixed(2)));
}

/**
 * Formats hours to one decimal place for primary KPI display (e.g., "3.0").
 */
export function formatKpiHours(hours: number): string {
  return (Math.round(hours * 10) / 10).toFixed(1);
}
