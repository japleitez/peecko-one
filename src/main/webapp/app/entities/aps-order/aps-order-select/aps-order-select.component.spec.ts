import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

import { IApsOrder } from '../aps-order.model';
import { ApsOrderSelectComponent } from './aps-order-select.component';

describe('ApsOrderSelectComponent', () => {
  let component: ApsOrderSelectComponent;
  let fixture: ComponentFixture<ApsOrderSelectComponent>;
  let filtered: IApsOrder[];
  const orders: IApsOrder[] = [
    { id: 1, period: 202512 },
    { id: 2, period: 202601 },
  ];

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [NoopAnimationsModule, ApsOrderSelectComponent] });
    fixture = TestBed.createComponent(ApsOrderSelectComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('control', new FormControl<IApsOrder | string | null>(null));
    fixture.componentRef.setInput('options', orders);
    fixture.detectChanges();
    component.filteredOrders.subscribe(result => (filtered = result));
  });

  it('should filter the orders by the typed period', () => {
    expect(filtered).toEqual(orders);
    component.control.setValue('2026');
    expect(filtered).toEqual([orders[1]]);
  });

  it('should select the order whose period was typed, and reject other text', () => {
    component.control.setValue('202601');
    component.onBlur();
    expect(component.control.value).toBe(orders[1]);

    component.control.setValue('2026');
    component.onBlur();
    expect(component.control.hasError('selectionRequired')).toBe(true);
  });
});
