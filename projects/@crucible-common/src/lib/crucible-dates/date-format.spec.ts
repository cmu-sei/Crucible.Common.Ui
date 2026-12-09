// Copyright 2021 Carnegie Mellon University. All Rights Reserved.
// Released under a MIT (SEI)-style license. See LICENSE.md in the project root for license information.

import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  formatDate,
  formatDateTime,
  formatTime,
  parseApiDate,
} from './date-format';
import {
  CrucibleDatePipe,
  CrucibleDateTimePipe,
  CrucibleTimePipe,
} from './crucible-dates.pipes';

// Every assertion pins the zone and locale, so the result does not depend on the machine running it.
const NY = { timeZone: 'America/New_York', locale: 'en-US' };
const UTC = { timeZone: 'UTC', locale: 'en-US' };
const LA = { timeZone: 'America/Los_Angeles', locale: 'en-US' };

describe('parseApiDate', () => {
  it('reads a timestamp with a Z as that instant', () => {
    expect(parseApiDate('2026-11-06T21:40:00Z')?.toISOString()).toBe(
      '2026-11-06T21:40:00.000Z',
    );
  });

  it('reads a timestamp with no zone designator as UTC, not local time', () => {
    expect(parseApiDate('2026-11-06T21:40:00')?.toISOString()).toBe(
      '2026-11-06T21:40:00.000Z',
    );
    expect(parseApiDate('2026-11-06 21:40:00')?.toISOString()).toBe(
      '2026-11-06T21:40:00.000Z',
    );
    expect(parseApiDate('2026-11-06T21:40')?.toISOString()).toBe(
      '2026-11-06T21:40:00.000Z',
    );
  });

  it('honors an explicit offset', () => {
    expect(parseApiDate('2026-11-06T21:40:00+05:30')?.toISOString()).toBe(
      '2026-11-06T16:10:00.000Z',
    );
    expect(parseApiDate('2026-11-06T21:40:00-0500')?.toISOString()).toBe(
      '2026-11-07T02:40:00.000Z',
    );
    expect(parseApiDate('2026-11-06T21:40:00+08')?.toISOString()).toBe(
      '2026-11-06T13:40:00.000Z',
    );
  });

  it('reads long fractional seconds, as .NET writes them', () => {
    expect(parseApiDate('2026-11-06T21:40:00.1234567')?.toISOString()).toBe(
      '2026-11-06T21:40:00.123Z',
    );
  });

  it('keeps milliseconds of a longer fraction, so any Date parser reads it', () => {
    expect(parseApiDate('2026-11-06T21:40:00.1234567Z')?.toISOString()).toBe(
      '2026-11-06T21:40:00.123Z',
    );
    expect(parseApiDate('2026-11-06T21:40:00.5')?.toISOString()).toBe(
      '2026-11-06T21:40:00.500Z',
    );
  });

  it('reads years below 100 as written, not as 19xx', () => {
    expect(parseApiDate('0001-01-02T00:00:00')?.toISOString()).toBe(
      '0001-01-02T00:00:00.000Z',
    );
    expect(formatDate('0050-06-01', { locale: 'en-US' })).toBe('01 Jun 0050');
  });

  it("treats .NET's DateTime.MinValue as never set, and rejects year 0", () => {
    expect(parseApiDate('0001-01-01T00:00:00')).toBeNull();
    expect(parseApiDate('0001-01-01T00:00:00.0000000Z')).toBeNull();
    expect(formatDateTime('0001-01-01T00:00:00', NY)).toBe('');
    expect(parseApiDate('0000-06-01')).toBeNull();
  });

  it('reads a date-only value as midnight UTC', () => {
    expect(parseApiDate('2026-11-06')?.toISOString()).toBe(
      '2026-11-06T00:00:00.000Z',
    );
  });

  it('passes a valid Date or epoch number through', () => {
    const d = new Date('2026-11-06T21:40:00Z');
    expect(parseApiDate(d)?.getTime()).toBe(d.getTime());
    expect(parseApiDate(d.getTime())?.getTime()).toBe(d.getTime());
  });

  it('returns null for a missing or unreadable value', () => {
    for (const bad of [
      null,
      undefined,
      '',
      '   ',
      'not a date',
      '2026-13-45T00:00:00Z',
      new Date('x'),
      // Impossible days and times, which Date would roll over to a real one.
      '2026-02-30',
      '2026-02-29T12:00:00Z',
      '2026-04-31T08:00:00',
      '2026-11-06T24:00:00Z',
      '2026-11-06T10:60:00Z',
      '2026-11-06T10:30:60Z',
      NaN,
    ]) {
      expect(parseApiDate(bad as never)).toBeNull();
    }
  });

  it('orders values by instant, not by text', () => {
    // As text, the first sorts before the second although it is later.
    const later = parseApiDate('2026-11-06T21:40:00.5Z').getTime();
    const earlier = parseApiDate('2026-11-06T21:40:00Z').getTime();
    expect(later).toBeGreaterThan(earlier);
  });
});

describe('formatDateTime', () => {
  it('formats viewer-local time with day and month name, 24-hour clock and a short zone', () => {
    expect(formatDateTime('2026-11-06T21:40:00Z', NY)).toBe(
      '06 Nov 2026 16:40 EST',
    );
    expect(formatDateTime('2026-10-14T12:30:00Z', UTC)).toBe(
      '14 Oct 2026 12:30 UTC',
    );
  });

  it('computes the zone name for the date shown, not for today', () => {
    expect(formatDateTime('2026-06-05T20:30:00Z', NY)).toBe(
      '05 Jun 2026 16:30 EDT',
    );
    expect(formatDateTime('2026-11-06T21:40:00Z', NY)).toContain('EST');
  });

  it('shows a zone with no short name as an offset', () => {
    expect(
      formatDateTime('2026-11-06T21:40:00Z', {
        ...NY,
        timeZone: 'Asia/Singapore',
      }),
    ).toBe('07 Nov 2026 05:40 GMT+8');
  });

  it('shows a zone-less API timestamp as UTC converted to the viewer zone', () => {
    expect(formatDateTime('2026-11-06T21:40:00', NY)).toBe(
      '06 Nov 2026 16:40 EST',
    );
  });

  it('keeps the same day, month, year, time order for any viewer locale, on a 24-hour clock', () => {
    expect(
      formatDateTime('2026-11-06T21:40:00Z', {
        timeZone: 'UTC',
        locale: 'en-GB',
      }),
    ).toMatch(/^06 Nov 2026 21:40 /);
    expect(
      formatDateTime('2026-11-06T21:40:00Z', {
        timeZone: 'UTC',
        locale: 'en-US',
      }),
    ).toBe('06 Nov 2026 21:40 UTC');
  });

  it('uses the Gregorian calendar and Latin digits for every locale', () => {
    const value = '2026-11-06T21:40:05Z';

    for (const locale of [
      'th-TH',
      'ar-EG',
      'fa-IR',
      'ja-JP-u-ca-japanese',
      'zh-CN-u-ca-chinese',
    ]) {
      expect(
        formatDateTime(value, { timeZone: 'UTC', locale, seconds: true }),
      ).toMatch(/^06 \S.* 2026 21:40:05 \S+$/);
      expect(formatDate(value, { timeZone: 'UTC', locale })).toMatch(
        /^06 \S.* 2026$/,
      );
    }
  });

  it('names the month and pads every number in every locale', () => {
    const value = '2026-11-06T01:02:05Z';
    const expected: Record<string, string> = {
      'cs-CZ': '06 lis 2026 01:02:05 UTC',
      'fi-FI': '06 marras 2026 01:02:05 UTC',
      'ja-JP': '06 11月 2026 01:02:05 UTC',
      'zh-CN': '06 11月 2026 01:02:05 UTC',
      'ko-KR': '06 11월 2026 01:02:05 UTC',
      'de-DE': '06 Nov 2026 01:02:05 UTC',
    };

    for (const [locale, text] of Object.entries(expected)) {
      expect(
        formatDateTime(value, { timeZone: 'UTC', locale, seconds: true }),
      ).toBe(text);
    }

    expect(
      formatTime(value, { timeZone: 'UTC', locale: 'lo-LA', seconds: true }),
    ).toBe('01:02:05 UTC');
  });

  it('writes midnight as 00:00, not 24:00 or 12:00 AM', () => {
    expect(formatDateTime('2026-11-07T05:00:00Z', NY)).toBe(
      '07 Nov 2026 00:00 EST',
    );
  });

  it('formats a date-only value as a calendar date', () => {
    expect(formatDateTime('2026-11-06', LA)).toBe('06 Nov 2026');
  });

  it('is empty for a missing or invalid value', () => {
    expect(formatDateTime(null)).toBe('');
    expect(formatDateTime(undefined)).toBe('');
    expect(formatDateTime('nope')).toBe('');
  });
});

describe('seconds', () => {
  it('adds two-digit seconds to formatDateTime when asked', () => {
    expect(
      formatDateTime('2026-11-06T21:40:05Z', { ...NY, seconds: true }),
    ).toBe('06 Nov 2026 16:40:05 EST');
    expect(
      formatDateTime('2026-11-06T05:00:00Z', { ...UTC, seconds: true }),
    ).toBe('06 Nov 2026 05:00:00 UTC');
  });

  it('adds seconds to formatTime when asked', () => {
    expect(formatTime('2026-11-06T21:40:05Z', { ...NY, seconds: true })).toBe(
      '16:40:05 EST',
    );
  });

  it('drops seconds by default, without rounding', () => {
    expect(formatDateTime('2026-11-06T21:40:59Z', NY)).toBe(
      '06 Nov 2026 16:40 EST',
    );
    expect(formatTime('2026-11-06T21:40:59Z', NY)).toBe('16:40 EST');
  });

  it('keeps the same order for any viewer locale', () => {
    for (const locale of ['en-GB', 'de-DE', 'fr-FR', 'ja-JP']) {
      expect(
        formatDateTime('2026-11-06T21:40:05Z', {
          timeZone: 'UTC',
          locale,
          seconds: true,
        }),
      ).toMatch(/^06 \S+ 2026 21:40:05 \S+/);
    }
  });

  it('does not change formatDate or a date-only value', () => {
    expect(formatDate('2026-11-06T21:40:05Z', { ...NY, seconds: true })).toBe(
      '06 Nov 2026',
    );
    expect(formatDateTime('2026-11-06', { ...NY, seconds: true })).toBe(
      '06 Nov 2026',
    );
  });
});

describe('formatDate', () => {
  it('keeps a date-only value on its own calendar day west of UTC', () => {
    expect(formatDate('2026-11-06', LA)).toBe('06 Nov 2026');
    expect(
      formatDate('2026-11-06', { ...NY, timeZone: 'Pacific/Honolulu' }),
    ).toBe('06 Nov 2026');
  });

  it('shows a timestamp in the viewer zone, which can move the day', () => {
    expect(formatDate('2026-11-07T02:30:00Z', LA)).toBe('06 Nov 2026');
    expect(formatDate('2026-11-07T02:30:00Z', UTC)).toBe('07 Nov 2026');
  });

  it('is empty for a missing value', () => {
    expect(formatDate(null)).toBe('');
  });
});

describe('formatTime', () => {
  it('shows the time and the short zone', () => {
    expect(formatTime('2026-11-06T21:40:00Z', NY)).toBe('16:40 EST');
  });

  it('is empty for a date-only value, which has no time', () => {
    expect(formatTime('2026-11-06', NY)).toBe('');
  });

  it('is empty for a missing value', () => {
    expect(formatTime('')).toBe('');
  });
});

describe('pipes', () => {
  it('wrap the formatters', () => {
    const value = '2026-11-06T21:40:00Z';
    expect(new CrucibleDateTimePipe().transform(value)).toBe(
      formatDateTime(value),
    );
    expect(new CrucibleDatePipe().transform(value)).toBe(formatDate(value));
    expect(new CrucibleTimePipe().transform(value)).toBe(formatTime(value));
    expect(new CrucibleDateTimePipe().transform(null)).toBe('');
  });

  it('render in a template', () => {
    @Component({
      imports: [CrucibleDateTimePipe, CrucibleDatePipe, CrucibleTimePipe],
      template: `<span id="dt">{{ value | crucibleDateTime }}</span>
        <span id="dts">{{ value | crucibleDateTime: { seconds: true } }}</span>
        <span id="d">{{ value | crucibleDate }}</span>
        <span id="t">{{ value | crucibleTime }}</span>
        <span id="none">{{ missing | crucibleDateTime }}</span>`,
    })
    class HostComponent {
      value = '2026-11-06T21:40:05Z';
      missing = null;
    }

    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const text = (id: string) =>
      (fixture.nativeElement as HTMLElement).querySelector(`#${id}`)
        ?.textContent;
    const value = '2026-11-06T21:40:05Z';

    expect(text('dt')).toBe(formatDateTime(value));
    expect(text('dts')).toBe(formatDateTime(value, { seconds: true }));
    expect(text('d')).toBe(formatDate(value));
    expect(text('t')).toBe(formatTime(value));
    expect(text('none')).toBe('');
  });

  it('pass the seconds option through', () => {
    const value = '2026-11-06T21:40:05Z';
    expect(new CrucibleDateTimePipe().transform(value, { seconds: true })).toBe(
      formatDateTime(value, { seconds: true }),
    );
    expect(new CrucibleTimePipe().transform(value, { seconds: true })).toBe(
      formatTime(value, { seconds: true }),
    );
    expect(formatTime(value, { seconds: true })).toMatch(/:05 /);
  });
});
