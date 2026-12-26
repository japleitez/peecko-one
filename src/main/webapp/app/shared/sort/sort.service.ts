import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class SortService {
  private collator = new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: 'base',
  });

  public startSort(property: string, order: number): (a: any, b: any) => number {
    return (a: any, b: any) => this.compare(a[property], b[property]) * order;
  }

  /** Dates and numbers are compared by value, anything else as text; missing values are the greatest, as in the database. */
  private compare(a: any, b: any): number {
    const aMissing = a === null || a === undefined;
    const bMissing = b === null || b === undefined;
    if (aMissing || bMissing) {
      return Number(aMissing) - Number(bMissing);
    }
    const aValue = a.valueOf();
    const bValue = b.valueOf();
    return typeof aValue === 'number' && typeof bValue === 'number' ? aValue - bValue : this.collator.compare(a, b);
  }
}
