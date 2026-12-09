// Copyright 2021 Carnegie Mellon University. All Rights Reserved.
// Released under a MIT (SEI)-style license. See LICENSE.md in the project root for license information.

/*
 * The shared date and time formatter described in design-specs/angular/dates.md
 * (cmu-sei/crucible-development). Every timestamp shown to a user goes through these functions:
 * viewer-local time, day and month-name date, 24-hour time, short zone name.
 */

/** Formatting options. Production callers pass at most `seconds`: the zone and locale are the viewer's. */
export interface DateFormatOptions {
  /**
   * Show seconds (`16:40:05`). Off by default. Use it where the order of events seconds apart matters, such
   * as lab deployment errors, task results, submissions and event logs. Ignored by `formatDate`.
   */
  seconds?: boolean;
  /** IANA zone to format in instead of the viewer's. Ignored for a date-only value, which is always UTC. */
  timeZone?: string;
  /** Locale to format in instead of the browser's. */
  locale?: string;
}

/** Anything the formatters accept. A missing or invalid value formats as an empty string. */
export type DateInput = string | number | Date | null | undefined;

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
// YYYY-MM-DD, then T or a space, then hh:mm[:ss[.fraction]], then an optional zone designator.
const TIMESTAMP =
  /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)\s*(Z|[+-]\d{2}(?::?\d{2})?)?$/i;

/** True for a calendar date with no time of day, such as `2026-11-06`. A `Date` is always an instant. */
function isDateOnly(value: DateInput): value is string {
  return typeof value === 'string' && DATE_ONLY.test(value.trim());
}

/** False for an impossible day such as `2026-02-30`, which `Date` would roll over to 2 March. */
function isCalendarDate(ymd: string): boolean {
  const [year, month, day] = ymd.split('-').map(Number);
  // setUTCFullYear, not Date.UTC, which reads years 0-99 as 1900-1999.
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** False for an impossible time such as `24:00` or `10:60`, which `Date` would roll over. */
function isClockTime(hms: string): boolean {
  const [hour, minute, second = 0] = hms.split(':').map(Number);

  return hour < 24 && minute < 60 && second < 60;
}

/**
 * The one parser for API timestamps. The API sends UTC, and `new Date('2026-11-06T21:40:00')` reads a
 * string with no zone designator as local time, which silently shifts every value. This reads it as UTC.
 * A date-only string is read as midnight UTC. Returns null for a missing or unreadable value.
 */
export function parseApiDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  let date: Date;

  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'number') {
    date = new Date(value);
  } else {
    const text = value.trim();

    if (DATE_ONLY.test(text)) {
      if (!isCalendarDate(text)) {
        return null;
      }

      date = new Date(`${text}T00:00:00Z`);
    } else {
      const match = TIMESTAMP.exec(text);

      if (!match || !isCalendarDate(match[1]) || !isClockTime(match[2])) {
        return null;
      }

      // .NET writes seven fraction digits; the Date string format defines three, so keep milliseconds.
      const time = match[2].replace(
        /\.(\d+)$/,
        (_, fraction: string) => `.${fraction.padEnd(3, '0').slice(0, 3)}`,
      );
      const zone = match[3] ?? 'Z';
      const offset = /^[+-]\d{2}$/.test(zone)
        ? `${zone}:00`
        : zone.replace(/^([+-]\d{2})(\d{2})$/, '$1:$2');
      date = new Date(`${match[1]}T${time}${offset.toUpperCase()}`);
    }
  }

  return Number.isNaN(date.getTime()) ? null : date;
}

const WITH_ZONE: Intl.DateTimeFormatOptions = { timeZoneName: 'short' };
const DATE_PARTS: Intl.DateTimeFormatOptions = {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
};
// 24-hour clock: 12-hour AM/PM is easy to misread across countries and engagements.
const TIME_PARTS: Intl.DateTimeFormatOptions = {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
};

// Gregorian calendar and Latin digits for every locale, so a th-TH viewer sees 2026, not the Buddhist 2569,
// and partners in different countries read the same numbers. The locale still names the month and zone.
const FIXED: Intl.DateTimeFormatOptions = {
  calendar: 'gregory',
  numberingSystem: 'latn',
};

// Building an Intl.DateTimeFormat is far slower than using one, and a table formats hundreds of values.
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = `${locale ?? ''}|${JSON.stringify(options)}`;
  let found = formatters.get(key);

  if (!found) {
    found = new Intl.DateTimeFormat(locale, options);
    formatters.set(key, found);
  }

  return found;
}

/** Formats with Intl, then reads the parts so they can be joined in one fixed order whatever the locale. */
function parts(
  date: Date,
  wanted: Intl.DateTimeFormatOptions,
  options?: DateFormatOptions,
  utc = false,
): Record<string, string> {
  const found: Record<string, string> = {};
  const timeZone = utc ? 'UTC' : options?.timeZone;

  for (const part of formatter(options?.locale, {
    ...FIXED,
    ...wanted,
    ...(timeZone ? { timeZone } : {}),
  }).formatToParts(date)) {
    found[part.type] = part.value;
  }

  return found;
}

const SECOND_PART: Intl.DateTimeFormatOptions = { second: '2-digit' };

/** The time parts, with seconds when asked for. */
const timeParts = (options?: DateFormatOptions): Intl.DateTimeFormatOptions =>
  options?.seconds ? { ...TIME_PARTS, ...SECOND_PART } : TIME_PARTS;

const dateText = (p: Record<string, string>): string =>
  `${p.day} ${p.month} ${p.year}`;
const timeText = (p: Record<string, string>): string =>
  p.second ? `${p.hour}:${p.minute}:${p.second}` : `${p.hour}:${p.minute}`;

/** `06 Nov 2026 16:40 EST`, or `06 Nov 2026 16:40:05 EST` with `seconds`. A date-only value formats as `06 Nov 2026`. */
export function formatDateTime(
  value: DateInput,
  options?: DateFormatOptions,
): string {
  if (isDateOnly(value)) {
    return formatDate(value, options);
  }

  const date = parseApiDate(value);

  if (!date) {
    return '';
  }

  // The zone name is computed for this date, not for today, so a November date reads EST in October.
  const p = parts(
    date,
    { ...DATE_PARTS, ...timeParts(options), ...WITH_ZONE },
    options,
  );

  return `${dateText(p)} ${timeText(p)} ${p.timeZoneName}`;
}

/**
 * `06 Nov 2026`. A date-only value is a calendar date, not an instant: it is formatted in UTC and never
 * converted to local time, so a viewer west of UTC does not see the previous day. A timestamp is shown
 * in the viewer's zone.
 */
export function formatDate(
  value: DateInput,
  options?: DateFormatOptions,
): string {
  const date = parseApiDate(value);

  return date
    ? dateText(parts(date, DATE_PARTS, options, isDateOnly(value)))
    : '';
}

/** `16:40 EST`, or `16:40:05 EST` with `seconds`. */
export function formatTime(
  value: DateInput,
  options?: DateFormatOptions,
): string {
  const date = parseApiDate(value);

  if (!date) {
    return '';
  }

  const p = parts(date, { ...timeParts(options), ...WITH_ZONE }, options);

  return `${timeText(p)} ${p.timeZoneName}`;
}
