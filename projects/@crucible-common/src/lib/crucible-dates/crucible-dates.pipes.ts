// Copyright 2021 Carnegie Mellon University. All Rights Reserved.
// Released under a MIT (SEI)-style license. See LICENSE.md in the project root for license information.

import { Pipe, PipeTransform } from '@angular/core';
import {
  DateInput,
  formatDate,
  formatDateTime,
  formatTime,
} from './date-format';

/** `{{ value | crucibleDateTime }}` renders `Nov 6, 2026, 4:40 PM EST`. */
@Pipe({ name: 'crucibleDateTime', standalone: true })
export class CrucibleDateTimePipe implements PipeTransform {
  transform(value: DateInput): string {
    return formatDateTime(value);
  }
}

/** `{{ value | crucibleDate }}` renders `Nov 6, 2026`. */
@Pipe({ name: 'crucibleDate', standalone: true })
export class CrucibleDatePipe implements PipeTransform {
  transform(value: DateInput): string {
    return formatDate(value);
  }
}

/** `{{ value | crucibleTime }}` renders `4:40 PM EST`. */
@Pipe({ name: 'crucibleTime', standalone: true })
export class CrucibleTimePipe implements PipeTransform {
  transform(value: DateInput): string {
    return formatTime(value);
  }
}
