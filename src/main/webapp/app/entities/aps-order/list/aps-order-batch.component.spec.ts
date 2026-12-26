import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { FaIconLibrary } from '@fortawesome/angular-fontawesome';
import { of } from 'rxjs';

import { fontAwesomeIcons } from 'app/config/font-awesome-icons';
import { ApsOrderComponent } from './aps-order.component';

// Renders the real template, unlike aps-order.component.spec.ts.
describe('ApsOrder batch options', () => {
  let fixture: ComponentFixture<ApsOrderComponent>;
  let http: HttpTestingController;

  const query = <T extends HTMLElement>(cy: string): T => (fixture.nativeElement as HTMLElement).querySelector<T>(`[data-cy="${cy}"]`)!;
  const buttons = (): HTMLButtonElement[] => ['batchOrders', 'batchInvoices', 'batchEmails'].map(cy => query<HTMLButtonElement>(cy));
  const render = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const enterPeriod = async (period: string): Promise<void> => {
    const input = query<HTMLInputElement>('periodFilter');
    input.value = period;
    input.dispatchEvent(new Event('input'));
    await render();
  };
  const open = async (): Promise<void> => {
    fixture = TestBed.createComponent(ApsOrderComponent);
    await render();
    http.expectOne(r => r.url.endsWith('api/aps-orders/info') && r.params.get('period') === '202603').flush([]);
    // the options of the customer and contract filters
    http.expectOne(r => r.url.endsWith('api/customers/active')).flush([]);
    http.expectOne(r => r.url.endsWith('api/aps-plans/trial-active')).flush([]);
    await render();
  };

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
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    jest.useRealTimers();
    http.verify();
  });

  it('should start with the current period, which enables the batch options', async () => {
    await open();

    expect(query<HTMLInputElement>('periodFilter').value).toBe('202603');
    expect(buttons().map(button => button.disabled)).toEqual([false, false, false]);
    expect(buttons().map(button => button.parentElement!.title)).toEqual(['Generate Orders', 'Generate Invoices', 'Send Emails']);
    expect(query('periodHelp').textContent).toBe('Period required to enable batch options');
  });

  it('should enable the batch options only while the period is valid', async () => {
    await open();

    for (const invalid of ['', '2026', '20261', '202600', '202613', '000001', '2026-1', 'abcdef', '2026011']) {
      await enterPeriod(invalid);
      expect([invalid, ...buttons().map(button => button.disabled)]).toEqual([invalid, true, true, true]);
      await enterPeriod('202612');
      expect(buttons().map(button => button.disabled)).toEqual([false, false, false]);
    }
  });

  it('should run each batch for the period', async () => {
    await open();
    await enterPeriod('202601');

    for (const [index, batch] of ['orders', 'invoices', 'emails'].entries()) {
      buttons()[index].click();
      http.expectOne(r => r.url.endsWith(`api/aps-orders/batch/${batch}`) && r.params.get('period') === '202601').flush([]);
      await render();
    }
  });

  it('should enable the controls again when a request fails', async () => {
    await open();

    for (const [index, batch] of ['orders', 'invoices', 'emails'].entries()) {
      buttons()[index].click();
      await render();
      expect(buttons().map(button => button.disabled)).toEqual([true, true, true]);

      http.expectOne(r => r.url.endsWith(`api/aps-orders/batch/${batch}`)).flush({}, { status: 500, statusText: 'Server Error' });
      await render();
      expect(fixture.componentInstance.isLoading).toBe(false);
      expect(buttons().map(button => button.disabled)).toEqual([false, false, false]);
    }

    fixture.componentInstance.refresh();
    http.expectOne(r => r.url.endsWith('api/aps-orders/info')).flush({}, { status: 500, statusText: 'Server Error' });
    expect(fixture.componentInstance.isLoading).toBe(false);
  });
});
