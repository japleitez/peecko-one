// used by the alerts of ng-bootstrap
import '@angular/localize/init';
import { ApplicationRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { FaIconLibrary } from '@fortawesome/angular-fontawesome';
import { NgbConfig, NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { of } from 'rxjs';

import { fontAwesomeIcons } from 'app/config/font-awesome-icons';
import { AlertService } from 'app/core/util/alert.service';
import { ApsOrderComponent } from './aps-order.component';

// Renders the real template, unlike aps-order.component.spec.ts.
describe('ApsOrder batch options', () => {
  let fixture: ComponentFixture<ApsOrderComponent>;
  let http: HttpTestingController;

  const acme = { id: 1, code: 'PCK1', name: 'Acme' };
  const acmePlan = { id: 10, contract: 'PCK1-01', customer: acme };
  const otherPlan = { id: 20, contract: 'PCK2-01', customer: { id: 2, code: 'PCK2', name: 'Other' } };

  // the dialog is outside of the dashboard
  const query = <T extends HTMLElement>(cy: string): T => document.querySelector<T>(`[data-cy="${cy}"]`)!;
  const batchInput = (cy: string): HTMLInputElement => document.querySelector<HTMLInputElement>(`[data-cy="${cy}"] input`)!;
  const proceed = (): HTMLButtonElement => query<HTMLButtonElement>('batchContinue');
  const generate = (): HTMLButtonElement => query<HTMLButtonElement>('batchGenerate');
  const render = async (): Promise<void> => {
    fixture.detectChanges();
    TestBed.inject(ApplicationRef).tick();
    await fixture.whenStable();
    fixture.detectChanges();
    TestBed.inject(ApplicationRef).tick();
  };
  const type = async (input: HTMLInputElement, text: string): Promise<void> => {
    input.dispatchEvent(new Event('focusin'));
    input.value = text;
    input.dispatchEvent(new Event('input'));
    await render();
  };
  const select = async (input: HTMLInputElement, text: string): Promise<void> => {
    await type(input, text);
    document.querySelector<HTMLElement>('mat-option')!.click();
    await render();
  };
  /** Submits the form and types the command in the confirmation dialog. */
  const confirm = async (): Promise<void> => {
    proceed().click();
    await render();
    await type(query<HTMLInputElement>('batchConfirmation'), 'execute');
  };
  const parameters = (): (string | undefined)[] =>
    Array.from(query('batchConfirmParameters').querySelectorAll('dd')).map(dd => dd.textContent?.trim());
  const alerts = (): (string | undefined)[] =>
    TestBed.inject(AlertService)
      .get()
      .map(alert => alert.message);
  /** Both the dashboard and the dialog load the options of their customer and contract fields. */
  const flushOptions = async (): Promise<void> => {
    http.expectOne(r => r.url.endsWith('api/customers/active')).flush([acme, otherPlan.customer]);
    http.expectOne(r => r.url.endsWith('api/aps-plans/trial-active')).flush([acmePlan, otherPlan]);
    await render();
  };
  const open = async (): Promise<void> => {
    fixture = TestBed.createComponent(ApsOrderComponent);
    document.body.appendChild(fixture.nativeElement);
    await render();
    http.expectOne(r => r.url.endsWith('api/aps-orders/info') && r.params.get('period') === '202603').flush([]);
    await flushOptions();
  };
  const openDialog = async (batch: string): Promise<void> => {
    query(batch).click();
    await render();
    await flushOptions();
  };
  const batchRequest = (batch: string): TestRequest => http.expectOne(r => r.url.endsWith(`api/aps-orders/batch/${batch}`));
  const params = ({ request }: TestRequest): object => Object.fromEntries(request.params.keys().map(key => [key, request.params.get(key)]));

  beforeEach(() => {
    // only the date is faked
    jest.useFakeTimers({
      now: new Date(2026, 2, 1),
      doNotFake: [
        'hrtime',
        'nextTick',
        'performance',
        'queueMicrotask',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'requestIdleCallback',
        'cancelIdleCallback',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
      ],
    });
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, NoopAnimationsModule, ApsOrderComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { data: of({ defaultSort: 'id,asc' }), queryParamMap: of(convertToParamMap({})) } },
      ],
    });
    TestBed.inject(FaIconLibrary).addIcons(...fontAwesomeIcons);
    TestBed.inject(NgbConfig).animation = false;
    // alerts stay, so that there is no timer to wait for
    TestBed.inject(AlertService).timeout = 0;
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    jest.useRealTimers();
    TestBed.inject(NgbModal).dismissAll();
    http.verify();
  });

  it('should filter only by customer, contract and period, and offer no emails', async () => {
    await open();

    expect(query<HTMLInputElement>('periodFilter').value).toBe('202603');
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('input')).toHaveLength(3);
    expect(['batchOrders', 'batchInvoices'].map(cy => query(cy).title)).toEqual(['Generate Orders', 'Generate Invoices']);
    expect(query('batchEmails')).toBeNull();
  });

  it.each([
    ['batchOrders', 'orders', 'Generate Orders'],
    ['batchInvoices', 'invoices', 'Generate Invoices'],
  ])('%s should run with the parameters of its dialog, whatever the filters are', async (button, batch, title) => {
    await open();
    await type(query<HTMLInputElement>('periodFilter'), '202512');
    await type(batchInput('customerFilter'), 'PCK9');
    await openDialog(button);

    expect(query('apsOrderBatchDialogHeading').textContent).toBe(title);
    expect(Array.from(document.querySelectorAll('.modal-body label')).map(label => label.textContent)).toEqual([
      'Customer name (optional)',
      'Aps Plan (optional)',
      'Period (mandatory)',
    ]);
    expect(batchInput('batchCustomer').value).toBe('');
    expect(query<HTMLInputElement>('batchPeriod').value).toBe('202603');
    await confirm();
    expect(query('batchConfirmHeading').textContent).toBe(`Confirm ${title}`);
    expect(parameters()).toEqual(['All customers', 'All active plans', '202603']);
    generate().click();
    const request = batchRequest(batch);
    expect(params(request)).toEqual({ period: '202603' });

    // the resulting orders are listed and the filters are kept
    request.flush([{ id: 5, period: 202603, cstName: 'Acme' }]);
    await render();
    expect(TestBed.inject(NgbModal).hasOpenModals()).toBe(false);
    expect(alerts()).toEqual([`${title} completed for period 202603. Orders in the result: 1.`]);
    expect(document.querySelectorAll('[data-cy="entityTable"]')).toHaveLength(1);
    expect(query<HTMLInputElement>('periodFilter').value).toBe('202512');
    expect(batchInput('customerFilter').value).toBe('PCK9');
  });

  it('should send the selected customer and contract', async () => {
    await open();
    await openDialog('batchOrders');
    await select(batchInput('batchApsPlan'), 'pck2');
    await select(batchInput('batchCustomer'), 'acm');
    http.expectOne(r => r.url.endsWith('api/aps-plans') && r.params.get('customerId') === '1').flush([acmePlan]);
    await render();
    // the plan of the other customer is cleared
    expect(batchInput('batchApsPlan').value).toBe('');

    await select(batchInput('batchApsPlan'), 'pck');
    await type(query<HTMLInputElement>('batchPeriod'), '202601');
    await confirm();
    expect(parameters()).toEqual(['Acme (PCK1)', 'PCK1-01', '202601']);
    generate().click();
    const request = batchRequest('orders');
    expect(params(request)).toEqual({ period: '202601', customerId: '1', contract: 'PCK1-01' });
    request.flush([]);
  });

  it('should require a valid period', async () => {
    await open();
    await openDialog('batchInvoices');

    for (const invalid of ['', '2026', '20261', '202600', '202613', '000001', '2026-1', 'abcdef']) {
      await type(query<HTMLInputElement>('batchPeriod'), invalid);
      expect([invalid, proceed().disabled]).toEqual([invalid, true]);
      await type(query<HTMLInputElement>('batchPeriod'), '202612');
      expect(proceed().disabled).toBe(false);
    }
  });

  it('should not run for all customers when the typed customer is not selected', async () => {
    await open();
    await openDialog('batchInvoices');
    await type(batchInput('batchCustomer'), 'Acm');

    expect(proceed().disabled).toBe(true);
  });

  it('should run only after the exact command is typed', async () => {
    await open();
    await openDialog('batchInvoices');
    proceed().click();
    await render();

    for (const wrong of ['', 'Execute', 'EXECUTE', 'execut', 'execute ', ' execute', 'executed']) {
      await type(query<HTMLInputElement>('batchConfirmation'), wrong);
      expect([wrong, generate().disabled]).toEqual([wrong, true]);
      // e.g. with the Enter key
      generate().form!.dispatchEvent(new Event('submit'));
      http.expectNone(r => r.url.includes('/batch/'));
    }
    await type(query<HTMLInputElement>('batchConfirmation'), 'execute');
    expect(generate().disabled).toBe(false);
  });

  it('should run once, and keep the confirmation open when it fails', async () => {
    await open();
    await openDialog('batchOrders');
    await confirm();
    const { form } = generate();
    generate().click();
    form!.dispatchEvent(new Event('submit'));
    await render();
    expect(generate().disabled).toBe(true);
    expect(query<HTMLButtonElement>('batchConfirmCancel').disabled).toBe(true);
    // a running operation cannot be dismissed
    query('batchConfirmation').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await render();
    expect(query('batchConfirmHeading')).not.toBeNull();

    // fails if there is more than one request
    batchRequest('orders').flush({}, { status: 500, statusText: 'Server Error' });
    await render();
    expect(alerts()).toEqual([]);
    expect(generate().disabled).toBe(false);
  });

  it('should return to the form with its values when the confirmation is cancelled', async () => {
    await open();
    await openDialog('batchOrders');
    await type(query<HTMLInputElement>('batchPeriod'), '202601');
    await confirm();
    query('batchConfirmCancel').click();
    await render();

    expect(query('batchConfirmHeading')).toBeNull();
    expect(query<HTMLInputElement>('batchPeriod').value).toBe('202601');
    // the command has to be typed again
    proceed().click();
    await render();
    expect(query<HTMLInputElement>('batchConfirmation').value).toBe('');
    expect(generate().disabled).toBe(true);
  });

  it('should not run when cancelled', async () => {
    await open();
    await openDialog('batchOrders');
    query('batchCancel').click();
    await render();

    expect(TestBed.inject(NgbModal).hasOpenModals()).toBe(false);
  });

  it('should enable the controls again when the refresh fails', async () => {
    await open();
    fixture.componentInstance.refresh();
    expect(fixture.componentInstance.isLoading).toBe(true);
    http.expectOne(r => r.url.endsWith('api/aps-orders/info')).flush({}, { status: 500, statusText: 'Server Error' });
    expect(fixture.componentInstance.isLoading).toBe(false);
  });
});
