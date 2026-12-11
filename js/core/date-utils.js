const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 24 * 60 * 60 * 1000;

function leapYear(year) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function daysInMonth(year, month) {
  const days = [31, leapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return days[month - 1] || 0;
}

function pad(value, length = 2) {
  return String(value).padStart(length, '0');
}

function calendarDayNumber(isoDate) {
  if (!isValidISODate(isoDate)) return null;
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  return Math.floor(date.getTime() / DAY_MS);
}

function fromCalendarDayNumber(dayNumber) {
  const date = new Date(dayNumber * DAY_MS);
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** Validate a real local calendar date in strict YYYY-MM-DD form. */
export function isValidISODate(value) {
  if (typeof value !== 'string') return false;
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isInteger(year) || year < 1 || month < 1 || month > 12) return false;
  return day >= 1 && day <= daysInMonth(year, month);
}

/** Convert a local Date to local calendar-date components (never UTC slicing). */
export function toISODate(date = new Date()) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayISO(now = new Date()) {
  return toISODate(now);
}

/** Parse strict calendar components as local midnight, not as UTC midnight. */
export function parseISODate(value) {
  if (!isValidISODate(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(0, 0, 0, 0);
  return date;
}

/** Add calendar days without DST or UTC-shift errors. */
export function addDaysISO(isoDate, amount) {
  if (!isValidISODate(isoDate) || !Number.isFinite(Number(amount))) return null;
  const wholeDays = Math.trunc(Number(amount));
  const base = calendarDayNumber(isoDate);
  return fromCalendarDayNumber(base + wholeDays);
}

/** Signed calendar-day distance: diffDaysISO(start, end) = end - start. */
export function diffDaysISO(startISO, endISO) {
  const start = calendarDayNumber(startISO);
  const end = calendarDayNumber(endISO);
  if (start === null || end === null) return null;
  return end - start;
}

export function compareISODate(left, right) {
  if (!isValidISODate(left) || !isValidISODate(right)) return null;
  return left.localeCompare(right);
}

export function lastSevenDayKeys(anchorDate = todayISO()) {
  if (!isValidISODate(anchorDate)) return [];
  const start = addDaysISO(anchorDate, -6);
  return Array.from({ length: 7 }, (_, index) => addDaysISO(start, index));
}

export function sevenDayWindow(anchorDate = todayISO()) {
  return { start: addDaysISO(anchorDate, -6), end: anchorDate };
}

export function isDateInLastSevenDays(sessionDate, anchorDate = todayISO()) {
  if (!isValidISODate(sessionDate) || !isValidISODate(anchorDate)) return false;
  const start = addDaysISO(anchorDate, -6);
  return sessionDate >= start && sessionDate <= anchorDate;
}

export function isFutureDate(sessionDate, anchorDate = todayISO()) {
  if (!isValidISODate(sessionDate) || !isValidISODate(anchorDate)) return false;
  return sessionDate > anchorDate;
}

export function formatDisplayDate(isoDate, locale = undefined) {
  const parsed = parseISODate(isoDate);
  if (!parsed) return typeof isoDate === 'string' ? isoDate : '';
  try {
    return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric' }).format(parsed);
  } catch {
    return isoDate;
  }
}

export function formatMinutes(minutes) {
  if (!Number.isFinite(Number(minutes)) || Number(minutes) <= 0) return '0m';
  const value = Number(minutes);
  if (value > Number.MAX_SAFE_INTEGER) return 'Value too large';
  let hours = Math.floor(value / 60);
  let remainder = Math.round((value - hours * 60) * 100) / 100;
  if (remainder === 60) { hours += 1; remainder = 0; }
  const renderNumber = (number) => Number.isInteger(number) ? String(number) : String(Math.round(number * 100) / 100);
  if (hours === 0) return `${renderNumber(remainder)}m`;
  if (remainder === 0) return `${hours}h`;
  return `${hours}h ${renderNumber(remainder)}m`;
}

export function formatHours(minutes, digits = 1) {
  if (!Number.isFinite(Number(minutes)) || Number(minutes) < 0) return '0';
  return (Number(minutes) / 60).toFixed(digits);
}

export function formatHoursAmount(minutes) {
  if (!Number.isFinite(Number(minutes)) || Number(minutes) <= 0) return '0';
  const hours = Number(minutes) / 60;
  if (Number.isInteger(hours)) return String(hours);
  const rounded = Math.round(hours * 100) / 100;
  return String(rounded);
}

export function weekdayName(isoDate, locale = undefined) {
  const parsed = parseISODate(isoDate);
  if (!parsed) return '';
  try {
    return new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(parsed);
  } catch {
    return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][parsed.getDay()];
  }
}
