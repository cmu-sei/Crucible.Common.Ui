// Copyright 2021 Carnegie Mellon University. All Rights Reserved.
// Released under a MIT (SEI)-style license. See LICENSE.md in the project root for license information.

/*
 * The shared date and time formatter described in design-specs/angular/dates.md
 * (cmu-sei/crucible-development). Every timestamp shown to a user goes through these functions:
 * viewer-local time, month-name date, 12-hour time, short zone name.
 */

/** Test and override hooks. Production callers pass nothing: the zone and locale are the viewer's. */
export interface DateFormatOptions {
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
      date = new Date(`${text}T00:00:00Z`);
    } else {
      const match = TIMESTAMP.exec(text);

      if (!match) {
        return null;
      }

      const zone = match[3] ?? 'Z';
      const offset = /^[+-]\d{2}$/.test(zone)
        ? `${zone}:00`
        : zone.replace(/^([+-]\d{2})(\d{2})$/, '$1:$2');
      date = new Date(`${match[1]}T${match[2]}${offset.toUpperCase()}`);
    }
  }

  return Number.isNaN(date.getTime()) ? null : date;
}

function format(
  date: Date,
  parts: Intl.DateTimeFormatOptions,
  options?: DateFormatOptions,
): string {
  return new Intl.DateTimeFormat(options?.locale, {
    ...parts,
    ...(options?.timeZone ? { timeZone: options.timeZone } : {}),
  }).format(date);
}

/** `Nov 6, 2026, 4:40 PM EST`. A date-only value formats as `Nov 6, 2026`. */
export function formatDateTime(
  value: DateInput,
  options?: DateFormatOptions,
): string {
  if (isDateOnly(value)) {
    return formatDate(value, options);
  }

  const date = parseApiDate(value);

  return date
    ? format(
        date,
        {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
          // The zone name is computed for this date, not for today, so a November date reads EST in October.
          timeZoneName: 'short',
        },
        options,
      )
    : '';
}

/**
 * `Nov 6, 2026`. A date-only value is a calendar date, not an instant: it is formatted in UTC and never
 * converted to local time, so a viewer west of UTC does not see the previous day. A timestamp is shown
 * in the viewer's zone.
 */
export function formatDate(
  value: DateInput,
  options?: DateFormatOptions,
): string {
  const date = parseApiDate(value);

  if (!date) {
    return '';
  }

  const parts: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  };

  return isDateOnly(value)
    ? format(date, { ...parts, timeZone: 'UTC' }, { locale: options?.locale })
    : format(date, parts, options);
}

/** `4:40 PM EST`. */
export function formatTime(
  value: DateInput,
  options?: DateFormatOptions,
): string {
  const date = parseApiDate(value);

  return date
    ? format(
        date,
        {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
          timeZoneName: 'short',
        },
        options,
      )
    : '';
}
