import '@angular/localize/init';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Clipboard } from '@angular/cdk/clipboard';
import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { FaIconLibrary } from '@fortawesome/angular-fontawesome';
import dayjs from 'dayjs/esm';
import { of } from 'rxjs';

import { fontAwesomeIcons } from 'app/config/font-awesome-icons';
import { IApsPlan } from '../aps-plan.model';
import { ApsPlanOrdersDialogComponent } from '../orders/aps-plan-orders-dialog.component';
import { ApsPlanService } from '../service/aps-plan.service';
import { ApsPlanComponent } from './aps-plan.component';

describe('ApsPlan list columns', () => {
  let fixture: ComponentFixture<ApsPlanComponent>;
  let element: HTMLElement;

  const plan = (id: number): IApsPlan => ({
    id,
    contract: `CONTRACT${id}`,
    license: `LICENSE${id}`,
    state: 'ACTIVE',
    pricing: 'FIXED',
    unitPrice: 5,
    starts: dayjs('2026-01-01'),
    ends: dayjs('2026-12-31'),
    customer: { id, code: `CODE${id}`, name: `Name${id}`, vatRate: 17 },
  });

  const texts = (parent: Element, selector: string): (string | undefined)[] =>
    Array.from(parent.querySelectorAll(selector)).map(cell => cell.textContent?.trim());

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [RouterTestingModule, HttpClientTestingModule, NoopAnimationsModule, ApsPlanComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: { data: of({ defaultSort: 'id,asc' }), queryParamMap: of(convertToParamMap({})), snapshot: { queryParams: {} } },
        },
      ],
    });
    TestBed.inject(FaIconLibrary).addIcons(...fontAwesomeIcons);
    jest
      .spyOn(TestBed.inject(ApsPlanService), 'query')
      .mockReturnValue(of(new HttpResponse({ body: [plan(1), plan(2), { id: 3 }], headers: new HttpHeaders({ 'X-Total-Count': '43' }) })));
    fixture = TestBed.createComponent(ApsPlanComponent);
    fixture.detectChanges();
    element = fixture.nativeElement as HTMLElement;
  });

  it('should show the columns in order, with matching cells', () => {
    expect(texts(element, 'thead th')).toEqual([
      'Customer Name',
      'Customer Code',
      'Contract',
      'License',
      'State',
      'Pricing',
      'Unit Price',
      'VAT Rate',
      'Starts',
      'Ends',
      '',
    ]);
    const row = element.querySelector('tbody tr')!;
    expect(texts(row, 'td').slice(0, 10)).toEqual([
      'Name1',
      'CODE1',
      'CONTRACT1',
      'LICENSE1',
      'ACTIVE',
      'FIXED',
      '5',
      '17',
      '2026-01-01',
      '2026-12-31',
    ]);
  });

  it('should show the paging controls', () => {
    expect(element.querySelector('jhi-item-count')?.textContent).toContain('43');
    expect(texts(element, 'ngb-pagination .page-link')).toEqual(expect.arrayContaining(['2', '3']));
  });

  it('should show the orders of a plan in a popup, without leaving the dashboard', () => {
    const componentInstance: { apsPlan?: IApsPlan } = {};
    const open = jest.spyOn(fixture.componentInstance['modalService'], 'open').mockReturnValue({ componentInstance } as any);
    const navigate = jest.spyOn(fixture.componentInstance.router, 'navigate');

    element.querySelectorAll<HTMLButtonElement>('[data-cy="entityOrdersButton"]')[1].click();

    expect(open).toHaveBeenCalledWith(ApsPlanOrdersDialogComponent, expect.anything());
    expect(componentInstance.apsPlan?.id).toBe(2);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('should copy the code, contract and license of each row', () => {
    const copy = jest.spyOn(TestBed.inject(Clipboard), 'copy').mockReturnValue(true);
    const rows = element.querySelectorAll('tbody tr');

    for (const row of [rows[0], rows[1]]) {
      row.querySelectorAll<HTMLButtonElement>('jhi-copy-button button').forEach(button => button.click());
    }

    expect(copy.mock.calls.flat()).toEqual(['CODE1', 'CONTRACT1', 'LICENSE1', 'CODE2', 'CONTRACT2', 'LICENSE2']);
    expect(rows[2].querySelector('jhi-copy-button button')).toBeNull();
  });
});
