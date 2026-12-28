import { describe, expect, it } from 'vitest';
import { nextDueDate } from '@compta/contracts';

import type { Repeat } from '@compta/contracts';

function dueDates(repeat: Repeat, dueDate: string, count: number) {
  const dueDay = Number(dueDate.slice(8));
  const dates = [dueDate];
  while (dates.length <= count)
    dates.push(nextDueDate({ repeat, dueDate: dates.at(-1)!, dueDay })!);
  return dates.slice(1);
}

describe('nextDueDate', () => {
  it('goes back to the 31st after shorter months', () => {
    expect(dueDates('monthly', '2026-12-31', 4)).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
      '2027-04-30',
    ]);
  });

  it('goes back to 29 February in the next leap year', () => {
    expect(dueDates('yearly', '2028-02-29', 4)).toEqual([
      '2029-02-28',
      '2030-02-28',
      '2031-02-28',
      '2032-02-29',
    ]);
  });

  it('moves by three months when quarterly', () => {
    expect(dueDates('quarterly', '2026-08-31', 2)).toEqual(['2026-11-30', '2027-02-28']);
  });

  it('has no next date when paid once', () => {
    expect(nextDueDate({ repeat: 'once', dueDate: '2026-01-31', dueDay: 31 })).toBeNull();
  });
});
