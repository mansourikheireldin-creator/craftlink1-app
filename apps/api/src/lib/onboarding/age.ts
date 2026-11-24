/** Clients must be at least this old to create an account. */
export const MIN_CLIENT_AGE = 15;
/** Clients younger than this must acknowledge the safety notice. */
export const ADULT_AGE = 18;
/** Craftsmen must be at least this old to register. */
export const MIN_CRAFTSMAN_AGE = 18;
/** Ages are judged against the calendar day in Algeria, where the service runs. */
export const SERVICE_TIME_ZONE = "Africa/Algiers";

export type CalendarDate = { year: number; month: number; day: number };

/** Parses a strict `YYYY-MM-DD` string into a real calendar date, or null. */
export function parseIsoDate(value: string): CalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return null;
  // Day 0 of the next month is the last day of this month (handles leap years).
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day > daysInMonth) return null;
  return { year, month, day };
}

/** Today's calendar date in the given IANA time zone. */
export function todayIn(timeZone: string = SERVICE_TIME_ZONE, now: Date = new Date()): CalendarDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

export function compareDates(a: CalendarDate, b: CalendarDate): number {
  return a.year - b.year || a.month - b.month || a.day - b.day;
}

/**
 * Whole years between `birth` and `on`. The age only increases once the birthday has been
 * reached in that year, so 2010-06-15 is 14 on 2025-06-14 and 15 on 2025-06-15.
 * A 29 February birthday is reached on 1 March in non-leap years.
 */
export function ageOn(birth: CalendarDate, on: CalendarDate): number {
  let age = on.year - birth.year;
  if (on.month < birth.month || (on.month === birth.month && on.day < birth.day)) age -= 1;
  return age;
}
