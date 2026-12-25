import dayjs from 'dayjs/esm';

import { SortService } from './sort.service';

describe('SortService', () => {
  const service = new SortService();

  const sort = (values: unknown[], order = 1): unknown[] =>
    values
      .map(value => ({ value }))
      .sort(service.startSort('value', order))
      .map(row => row.value);

  it('should sort dates chronologically', () => {
    // as text (e.g. "Thu, 01 Jan 2026") these would be ordered by weekday
    const [first, second, third] = ['2025-03-01', '2026-01-01', '2026-02-01'].map(date => dayjs(date));

    expect(sort([third, first, second])).toEqual([first, second, third]);
    expect(sort([third, first, second], -1)).toEqual([third, second, first]);
  });

  it('should treat missing values as the greatest, like the database', () => {
    const [first, second] = ['2026-01-01', '2026-02-01'].map(date => dayjs(date));

    expect(sort([null, second, undefined, first]).slice(0, 2)).toEqual([first, second]);
    expect(sort([second, null, first], -1)).toEqual([null, second, first]);
  });

  it('should sort numbers by value', () => {
    expect(sort([10.5, -3, 10.25, 9, -20])).toEqual([-20, -3, 9, 10.25, 10.5]);
  });

  it('should sort texts ignoring case, with numbers in natural order', () => {
    expect(sort(['b10', 'B2', 'a'])).toEqual(['a', 'B2', 'b10']);
  });

  it('should keep the order when the rows do not have the property, e.g. customer.id', () => {
    const rows = [{ id: 3 }, { id: 1 }, { id: 2 }];
    expect([...rows].sort(service.startSort('customer.id', -1))).toEqual(rows);
  });
});
