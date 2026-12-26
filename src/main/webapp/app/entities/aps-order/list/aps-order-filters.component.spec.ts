import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { FaIconLibrary } from '@fortawesome/angular-fontawesome';
import { of } from 'rxjs';

import { fontAwesomeIcons } from 'app/config/font-awesome-icons';
import { ApsPlanData } from '../../aps-plan/service/aps-plan.data';
import { CustomerData } from '../../customer/service/customer.data';
import { ApsOrderComponent } from './aps-order.component';

// Renders the real template with the real selectors.
describe('ApsOrder customer and contract filters', () => {
  const acme = { id: 1, code: 'PCK1', name: 'Acme' };
  const other = { id: 2, code: 'PCK2', name: 'Other' };
  const acmePlan = { id: 10, contract: 'PCK1-01', customer: acme };
  const otherPlan = { id: 20, contract: 'PCK2-01', customer: other };
  let fixture: ComponentFixture<ApsOrderComponent>;
  let http: HttpTestingController;

  const input = (cy: string): HTMLInputElement => (fixture.nativeElement as HTMLElement).querySelector(`[data-cy="${cy}"] input`)!;
  const options = (): HTMLElement[] => Array.from(document.querySelectorAll('mat-option'));
  const render = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const type = async (cy: string, text: string): Promise<void> => {
    input(cy).dispatchEvent(new Event('focusin'));
    input(cy).value = text;
    input(cy).dispatchEvent(new Event('input'));
    await render();
  };
  const select = async (cy: string, text: string): Promise<void> => {
    await type(cy, text);
    options()[0].click();
    await render();
  };
  const flushPlansOf = async (customerId: number, plans: object[]): Promise<void> => {
    http.expectOne(r => r.url.endsWith('api/aps-plans') && r.params.get('customerId') === `${customerId}`).flush(plans);
    await render();
  };
  /** The filters that are sent when the list is refreshed. */
  const refresh = async (): Promise<(string | null)[]> => {
    fixture.componentInstance.refresh();
    const request = http.expectOne(r => r.url.endsWith('api/aps-orders/info'));
    request.flush([]);
    await render();
    return ['customer', 'contract'].map(name => request.request.params.get(name));
  };
  const open = async (): Promise<void> => {
    fixture = TestBed.createComponent(ApsOrderComponent);
    await render();
    http.expectOne(r => r.url.endsWith('api/aps-orders/info')).flush([]);
    http.expectOne(r => r.url.endsWith('api/customers/active')).flush([acme, other]);
    http.expectOne(r => r.url.endsWith('api/aps-plans/trial-active')).flush([acmePlan, otherPlan]);
    await render();
  };

  beforeEach(() => {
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

  afterEach(() => http.verify());

  it.each(['acm', 'pck1'])('should find a customer by "%s" and filter by its code', async text => {
    await open();
    await type('customerFilter', text);
    expect(options().map(option => option.textContent?.trim())).toEqual(['Acme']);

    options()[0].click();
    await render();
    // the only plan is offered but not selected, so that the orders of closed plans are listed too
    await flushPlansOf(1, [acmePlan]);

    expect(input('customerFilter').value).toBe('Acme');
    expect(input('contractFilter').value).toBe('');
    expect(await refresh()).toEqual(['PCK1', null]);
  });

  it('should filter by a plan without a customer', async () => {
    await open();
    await select('contractFilter', 'pck2');

    expect(await refresh()).toEqual([null, 'PCK2-01']);
  });

  it('should offer only the plans of the selected customer, and all plans when it is cleared', async () => {
    await open();
    await select('contractFilter', 'pck2');
    await select('customerFilter', 'acme');
    await flushPlansOf(1, [acmePlan]);
    expect(input('contractFilter').value).toBe('');

    await type('contractFilter', 'pck');
    expect(options().map(option => option.textContent?.trim())).toEqual(['PCK1-01']);
    options()[0].click();
    await render();
    expect(await refresh()).toEqual(['PCK1', 'PCK1-01']);

    fixture.componentInstance.cleanSearchForm();
    await render();
    http.expectOne(r => r.url.endsWith('api/aps-plans/trial-active')).flush([acmePlan, otherPlan]);
    await render();
    expect(input('customerFilter').value).toBe('');
    await type('contractFilter', 'pck');
    expect(options()).toHaveLength(2);
    await type('contractFilter', '');
    expect(await refresh()).toEqual([null, null]);
  });

  it('should still search for typed text, e.g. of a closed plan', async () => {
    await open();
    await type('customerFilter', 'PCK');
    await type('contractFilter', 'PCK9-');
    input('contractFilter').dispatchEvent(new Event('blur'));
    await render();

    expect(input('contractFilter').classList).not.toContain('is-invalid');
    expect(await refresh()).toEqual(['PCK', 'PCK9-']);
  });

  it('should start with the customer and plan chosen on another dashboard', async () => {
    TestBed.inject(CustomerData).setCode('PCK1');
    TestBed.inject(ApsPlanData).setContract('PCK1-00');
    await open();
    await flushPlansOf(1, [acmePlan]);

    expect(input('customerFilter').value).toBe('Acme');
    expect(input('contractFilter').value).toBe('PCK1-00');
    expect(await refresh()).toEqual(['PCK1', 'PCK1-00']);
  });
});
