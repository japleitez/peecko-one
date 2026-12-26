import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { FaIconLibrary } from '@fortawesome/angular-fontawesome';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';

import { fontAwesomeIcons } from 'app/config/font-awesome-icons';
import { CustomerData } from 'app/entities/customer/service/customer.data';
import { IApsPlan } from '../aps-plan.model';
import { ApsPlanData } from '../service/aps-plan.data';
import { ApsPlanOrdersDialogComponent } from './aps-plan-orders-dialog.component';

// Opens the real modal with its real template, as the plan dashboard does.
describe('ApsPlan Orders Dialog Component', () => {
  let http: HttpTestingController;
  let modal: NgbModal;
  let plan: IApsPlan;

  const order = (id: number, period: number): object => ({
    id,
    period,
    license: 'LIC',
    unitPrice: 5,
    vatRate: 17,
    numberOfUsers: 40,
    filename: 'members.csv',
    invoiceNumber: `PCK${period}001`,
    invoiceSent: false,
  });

  const render = (): void => TestBed.inject(ApplicationRef).tick();
  const query = (cy: string): HTMLElement | null => document.querySelector(`[data-cy="${cy}"]`);
  const cells = (row: Element): (string | undefined)[] => Array.from(row.children).map(cell => cell.textContent?.trim());
  const flush = (orders: object[]): void => {
    const req = http.expectOne(r => r.method === 'GET' && r.url.endsWith('api/aps-orders/info'));
    expect(req.request.params.get('apsPlanId')).toBe('10');
    req.flush(orders);
    render();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule, ApsPlanOrdersDialogComponent], providers: [provideRouter([])] });
    TestBed.inject(FaIconLibrary).addIcons(...fontAwesomeIcons);
    http = TestBed.inject(HttpTestingController);
    modal = TestBed.inject(NgbModal);
    const modalRef = modal.open(ApsPlanOrdersDialogComponent, { animation: false });
    plan = {
      id: 10,
      contract: 'PCK1-01',
      state: 'ACTIVE',
      license: 'LIC',
      unitPrice: 5,
      customer: { id: 1, name: 'Acme', code: 'PCK1', vatRate: 17 },
    };
    modalRef.componentInstance.apsPlan = plan;
    render();
  });

  afterEach(() => {
    modal.dismissAll();
    http.verify();
  });

  it('should show the customer and plan once, above the orders', () => {
    flush([order(1, 202601)]);

    expect(Array.from(query('planSummary')!.querySelectorAll('dd')).map(dd => dd.textContent)).toEqual(['Acme', 'PCK1', '10', 'PCK1-01']);
    expect(cells(query('orderRow')!)).toEqual(['202601', '1', 'LIC', '5', '17', '40', 'members.csv', 'PCK202601001', 'No']);
  });

  it('should list the most recent period first', () => {
    flush([order(1, 202512), order(3, 202602), order(2, 202601)]);

    const periods = Array.from(document.querySelectorAll('[data-cy="orderRow"]')).map(row => cells(row)[0]);
    expect(periods).toEqual(['202602', '202601', '202512']);
  });

  it('should show when the invoice was sent', () => {
    flush([
      { ...order(2, 202602), invoiceSent: true, invoiceSentAt: '2026-03-01T10:00:00Z' },
      { ...order(1, 202601), invoiceSent: true, invoiceSentAt: null },
    ]);

    const sent = Array.from(document.querySelectorAll('[data-cy="orderRow"]')).map(row => cells(row)[8]);
    expect(sent[0]).toContain('2026');
    expect(sent[1]).toBe('Yes');
  });

  it('should open the order dashboard filtered by the plan', () => {
    const navigate = jest.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    flush([order(1, 202601)]);

    query('openOrderDashboard')!.click();

    expect(TestBed.inject(ApsPlanData).getContract()).toBe('PCK1-01');
    expect(TestBed.inject(CustomerData).getCode()).toBe('PCK1');
    expect(navigate).toHaveBeenCalledWith(['/aps-order']);
    expect(modal.hasOpenModals()).toBe(false);
  });

  describe('add order', () => {
    const button = (cy: string): HTMLButtonElement => query(cy) as HTMLButtonElement;
    const openForm = (): void => {
      flush([order(1, 202601)]);
      button('addOrder').click();
      render();
      http.expectOne(r => r.url.endsWith('api/aps-orders/next-period') && r.params.get('apsPlanId') === '10').flush(202602);
      render();
    };

    it('should create an order of the plan and list it', () => {
      const back = jest.spyOn(window.history, 'back');
      openForm();

      expect(query('customer')!.querySelector('input')).toMatchObject({ value: 'Acme', readOnly: true });
      expect(query('apsPlan')!.querySelector('input')).toMatchObject({ value: 'PCK1-01', readOnly: true });
      button('entityCreateSaveButton').click();
      const req = http.expectOne(r => r.method === 'POST' && r.url.endsWith('api/aps-orders'));
      expect(req.request.body).toMatchObject({
        id: null,
        customerId: 1,
        apsPlan: { id: 10 },
        period: 202602,
        license: 'LIC',
        unitPrice: 5,
        vatRate: 17,
        numberOfUsers: 0,
      });
      req.flush({ id: 2 });
      render();
      flush([order(1, 202601), order(2, 202602)]);

      expect(document.querySelectorAll('[data-cy="orderRow"]')).toHaveLength(2);
      expect(back).not.toHaveBeenCalled();
      expect(modal.hasOpenModals()).toBe(true);
    });

    it('should keep the form open with a new period when saving fails', () => {
      openForm();
      button('entityCreateSaveButton').click();
      http.expectOne(r => r.method === 'POST').flush({}, { status: 400, statusText: 'Bad Request' });
      http.expectOne(r => r.url.endsWith('next-period')).flush(202603);
      render();

      expect(button('period')).toMatchObject({ value: '202603' });
      expect(button('entityCreateSaveButton').disabled).toBe(false);
    });

    it('should not save without a unit price', () => {
      openForm();
      const unitPrice = query('unitPrice') as HTMLInputElement;
      unitPrice.value = '';
      unitPrice.dispatchEvent(new Event('input'));
      render();

      expect(button('entityCreateSaveButton').disabled).toBe(true);
    });

    it('should return to the orders when cancelled', () => {
      openForm();
      button('entityCreateCancelButton').click();
      render();

      expect(query('orderRow')).not.toBeNull();
      expect(modal.hasOpenModals()).toBe(true);
    });

    it('should not be possible when the plan is not active', () => {
      plan.state = 'CLOSED';
      flush([]);

      expect(button('addOrder').disabled).toBe(true);
    });
  });

  it('should tell when the plan has no orders, and close', () => {
    flush([]);
    expect(query('noOrders')).not.toBeNull();

    query('closeOrders')!.click();
    expect(modal.hasOpenModals()).toBe(false);
  });
});
