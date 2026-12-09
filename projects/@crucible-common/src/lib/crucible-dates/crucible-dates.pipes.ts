// Copyright 2021 Carnegie Mellon University. All Rights Reserved.
// Released under a MIT (SEI)-style license. See LICENSE.md in the project root for license information.

import { Pipe, PipeTransform } from '@angular/core';
import {
  DateFormatOptions,
  DateInput,
  formatDate,
  formatDateTime,
  formatTime,
} from './date-format';

/** The pipe options: seconds only. The zone and locale are always the viewer's. */
export type CrucibleDatePipeOptions = Pick<DateFormatOptions, 'seconds'>;

/**
 * `{{ value | crucibleDateTime }}` renders `06 Nov 2026 16:40 EST`;
 * `{{ value | crucibleDateTime: { seconds: true } }}` renders `06 Nov 2026 16:40:05 EST`.
 */
@Pipe({ name: 'crucibleDateTime', standalone: true })
export class CrucibleDateTimePipe implements PipeTransform {
  transform(value: DateInput, options?: CrucibleDatePipeOptions): string {
    return formatDateTime(value, { seconds: options?.seconds });
  }
}

/** `{{ value | crucibleDate }}` renders `06 Nov 2026`. */
@Pipe({ name: 'crucibleDate', standalone: true })
export class CrucibleDatePipe implements PipeTransform {
  transform(value: DateInput): string {
    return formatDate(value);
  }
}

/**
 * `{{ value | crucibleTime }}` renders `16:40 EST`;
 * `{{ value | crucibleTime: { seconds: true } }}` renders `16:40:05 EST`.
 */
@Pipe({ name: 'crucibleTime', standalone: true })
export class CrucibleTimePipe implements PipeTransform {
  transform(value: DateInput, options?: CrucibleDatePipeOptions): string {
    return formatTime(value, { seconds: options?.seconds });
  }
}
