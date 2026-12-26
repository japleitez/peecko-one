import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Data, ParamMap, Router, RouterModule } from '@angular/router';
import { catchError, combineLatest, EMPTY, filter, finalize, map, Observable, of, switchMap, tap } from 'rxjs';
import { AsyncPipe, NgIf } from '@angular/common';
import { NgbInputDatepicker, NgbModal } from '@ng-bootstrap/ng-bootstrap';

import SharedModule from 'app/shared/shared.module';
import { SortByDirective, SortDirective } from 'app/shared/sort';
import { DurationPipe, FormatMediumDatePipe, FormatMediumDatetimePipe } from 'app/shared/date';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ASC, DEFAULT_SORT_DATA, DESC, ITEM_DELETED_EVENT, SORT } from 'app/config/navigation.constants';
import { SortService } from 'app/shared/sort/sort.service';
import { APS_ORDER_USER_ACCESS, ApsOrderAccess, IApsOrder, IApsOrderInfo } from '../aps-order.model';
import { ApsOrderService, EntityInfoArrayResponseType } from '../service/aps-order.service';
import { ApsOrderDeleteDialogComponent } from '../delete/aps-order-delete-dialog.component';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { CustomerService } from '../../customer/service/customer.service';
import { CustomerSelectorComponent } from '../../customer/customer-selector/customer-selector.component';
import { IApsPlan } from '../../aps-plan/aps-plan.model';
import { ApsPlanSelectComponent } from '../../aps-plan/aps-plan-select/aps-plan-select.component';
import { activePlansOfCustomer } from '../../aps-plan/aps-plan-select/customer-plans';
import { ApsPlanService } from '../../aps-plan/service/aps-plan.service';
import { selectedOption } from 'app/shared/autocomplete/autocomplete-selection';
import { ApsPlanData } from '../../aps-plan/service/aps-plan.data';
import { CustomerData } from '../../customer/service/customer.data';
import { MatDialog } from '@angular/material/dialog';
import { ApsOrderMembersComponent } from '../members/aps-order-members.component';
import { FaIconComponent, FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { ApsOrderData } from '../aps-order.data';
import { ICustomer } from '../../customer/customer.model';
import dayjs from 'dayjs/esm';

/** A month of this century as YYYYMM. */
const PERIOD_PATTERN = /^20\d{2}(0[1-9]|1[0-2])$/;

@Component({
  standalone: true,
  selector: 'jhi-aps-order',
  templateUrl: './aps-order.component.html',
  imports: [
    RouterModule,
    FormsModule,
    SharedModule,
    SortDirective,
    SortByDirective,
    DurationPipe,
    FormatMediumDatetimePipe,
    FormatMediumDatePipe,
    MatFormFieldModule,
    MatInputModule,
    MatAutocompleteModule,
    ReactiveFormsModule,
    AsyncPipe,
    CustomerSelectorComponent,
    ApsPlanSelectComponent,
    NgIf,
    NgbInputDatepicker,
    FaIconComponent,
    FontAwesomeModule,
  ],
})
export class ApsOrderComponent implements OnInit {
  ua: ApsOrderAccess = this.getPlanOrderAccess();

  // list controls
  apsOrders?: IApsOrderInfo[];
  isLoading: boolean = false;

  predicate: string = 'id';
  ascending: boolean = true;

  loadAction: string = '';
  REFRESH: string = 'REFRESH';
  BATCH_ORDERS: string = 'BATCH_ORDERS';
  BATCH_INVOICES: string = 'BATCH_INVOICES';
  BATCH_EMAILS: string = 'BATCH_EMAILS';

  // search fields
  /** A selected customer or plan, or typed text that is searched in the customer codes or contracts. */
  customerControl = new FormControl<ICustomer | string | null>(null);
  apsPlanControl = new FormControl<IApsPlan | string | null>(null);
  /** Plans of the selected customer; undefined to choose from the plans of all customers. */
  apsPlans?: IApsPlan[];
  period: string | null | undefined = dayjs().format('YYYYMM');
  starts: string | null | undefined = null;
  ends: string | null | undefined = null;

  protected destroyRef = inject(DestroyRef);

  constructor(
    protected apsOrderService: ApsOrderService,
    protected customerService: CustomerService,
    protected apsPlanService: ApsPlanService,
    protected apsPlanData: ApsPlanData,
    protected customerData: CustomerData,
    protected apsOrderData: ApsOrderData,
    protected activatedRoute: ActivatedRoute,
    public router: Router,
    protected sortService: SortService,
    protected modalService: NgbModal,
    public dialog: MatDialog,
  ) {
    this.apsPlanControl.setValue(this.apsPlanData.getContract() ?? null);
    this.customerControl.setValue(this.customerData.getCode() ?? null);
  }

  trackId = (_index: number, item: IApsOrder): number => this.apsOrderService.getApsOrderIdentifier(item);

  ngOnInit(): void {
    this.offerPlansOfSelectedCustomer();
    this.isLoading = true;
    this.refresh();
  }

  onStartChange(value: any): void {
    if (value) {
      this.period = '';
    }
  }

  /*
  list actions
   */
  navToMembership(o: IApsOrderInfo): void {
    this.apsOrderData.setId(o.id);
    this.router.navigate(['/aps-membership'], {
      relativeTo: this.activatedRoute.parent,
    });
  }

  delete(apsOrder: IApsOrder): void {
    const modalRef = this.modalService.open(ApsOrderDeleteDialogComponent, { size: 'lg', backdrop: 'static' });
    modalRef.componentInstance.apsOrder = apsOrder;
    // unsubscribe not needed because closed completes on modal close
    modalRef.closed
      .pipe(
        filter(reason => reason === ITEM_DELETED_EVENT),
        switchMap(() => this.loadFromBackendWithRouteInformations()),
      )
      .subscribe({
        next: (res: EntityInfoArrayResponseType) => {
          this.onResponseSuccess(res);
        },
      });
  }

  refresh(): void {
    this.loadAction = this.REFRESH;
    this._executeLoad();
  }

  cleanSearchForm(): void {
    this.customerControl.setValue(null);
    this.apsPlanControl.setValue(null);
    this.period = null;
    this.starts = null;
    this.ends = null;
  }

  batchOrders(): void {
    this.loadAction = this.BATCH_ORDERS;
    this._executeLoad();
  }

  batchInvoice(): void {
    this.loadAction = this.BATCH_INVOICES;
    this._executeLoad();
  }

  batchEmails(): void {
    this.loadAction = this.BATCH_EMAILS;
    this._executeLoad();
  }

  navigateToWithComponentValues(): void {
    this.handleNavigation(this.predicate, this.ascending);
  }

  downloadInvoice(apsOrder: IApsOrderInfo): void {
    this.apsOrderService.downloadInvoice(apsOrder.id).subscribe(
      blob => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = apsOrder.invoiceNumber + '.pdf';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      },
      error => {
        console.error('Error downloading file:', error);
      },
    );
  }

  previousState(): void {
    window.history.back();
  }

  /**
   * Offers only the plans of the selected customer. Unlike in the order form, a single plan is not selected automatically,
   * because that would hide the orders of the other, closed plans of the customer.
   */
  protected offerPlansOfSelectedCustomer(): void {
    selectedOption(this.customerControl)
      .pipe(
        tap(customer => {
          const { value: apsPlan } = this.apsPlanControl;
          if (customer && apsPlan && typeof apsPlan !== 'string' && apsPlan.customer?.id !== customer.id) {
            this.apsPlanControl.setValue(null);
          }
        }),
        switchMap(customer =>
          customer ? activePlansOfCustomer(customer, this.apsPlanService).pipe(map(plans => plans ?? [])) : of(undefined),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(plans => (this.apsPlans = plans));
  }

  protected loadFromBackendWithRouteInformations(): Observable<EntityInfoArrayResponseType> {
    return combineLatest([this.activatedRoute.queryParamMap, this.activatedRoute.data]).pipe(
      tap(([params, data]) => this.fillComponentAttributeFromRoute(params, data)),
      switchMap(() =>
        // the error interceptor reports the failure; sorting must keep working afterwards
        this.queryBackend(this.predicate, this.ascending).pipe(catchError(() => EMPTY)),
      ),
    );
  }

  protected fillComponentAttributeFromRoute(params: ParamMap, data: Data): void {
    const sort = (params.get(SORT) ?? data[DEFAULT_SORT_DATA]).split(',');
    this.predicate = sort[0];
    this.ascending = sort[1] === ASC;
  }

  protected onResponseSuccess(response: EntityInfoArrayResponseType): void {
    const dataFromBody = this.fillComponentAttributesFromResponseBody(response.body);
    this.apsOrders = this.refineData(dataFromBody);
  }

  protected refineData(data: IApsOrderInfo[]): IApsOrderInfo[] {
    return data.sort(this.sortService.startSort(this.predicate, this.ascending ? 1 : -1));
  }

  protected fillComponentAttributesFromResponseBody(data: IApsOrderInfo[] | null): IApsOrderInfo[] {
    return data ?? [];
  }

  protected queryBackend(predicate?: string, ascending?: boolean): Observable<EntityInfoArrayResponseType> {
    this.isLoading = true;
    const batchOrders: boolean = this.loadAction === this.BATCH_ORDERS;
    const batchInvoices: boolean = this.loadAction === this.BATCH_INVOICES;
    const batchEmails: boolean = this.loadAction === this.BATCH_EMAILS;
    const queryObject: any = {
      sort: this.getSortQueryParam(predicate, ascending),
    };
    const { value: customer } = this.customerControl;
    const customerCode = typeof customer === 'string' ? customer.trim() : customer?.code;
    if (customerCode) {
      queryObject.customer = customerCode;
    }
    const { value: apsPlan } = this.apsPlanControl;
    const contract = typeof apsPlan === 'string' ? apsPlan.trim() : apsPlan?.contract;
    if (contract) {
      queryObject.contract = contract;
    }
    if (this.period) {
      queryObject.period = this.period;
    }
    if (this.starts) {
      queryObject.starts = this.starts;
    }
    if (this.ends) {
      queryObject.ends = this.ends;
    }
    this.loadAction = this.REFRESH; // reset action
    if (batchOrders) {
      return this.apsOrderService.batchOrders(queryObject).pipe(finalize(() => (this.isLoading = false)));
    } else if (batchInvoices) {
      return this.apsOrderService.batchInvoices(queryObject).pipe(finalize(() => (this.isLoading = false)));
    } else if (batchEmails) {
      return this.apsOrderService.batchEmails(queryObject).pipe(finalize(() => (this.isLoading = false)));
    } else {
      return this.apsOrderService.queryInfo(queryObject).pipe(finalize(() => (this.isLoading = false)));
    }
  }

  protected handleNavigation(predicate?: string, ascending?: boolean): void {
    const queryParamsObj = {
      sort: this.getSortQueryParam(predicate, ascending),
    };

    this.router.navigate(['./'], {
      relativeTo: this.activatedRoute,
      queryParams: queryParamsObj,
    });
  }

  protected getSortQueryParam(predicate = this.predicate, ascending = this.ascending): string[] {
    const ascendingQueryParam = ascending ? ASC : DESC;
    if (predicate === '') {
      return [];
    } else {
      return [predicate + ',' + ascendingQueryParam];
    }
  }

  protected getPlanOrderAccess(): ApsOrderAccess {
    return APS_ORDER_USER_ACCESS;
  }

  protected uploadMembers(o: IApsOrderInfo): void {
    const dialogRef = this.dialog.open(ApsOrderMembersComponent, {
      data: o,
    });
    dialogRef.afterClosed().subscribe(result => {
      if (result?.count) {
        o.numberOfUsers = result.count;
      }
      if (result?.filename) {
        o.filename = result.filename;
      }
    });
  }

  /** The batch actions need a valid period. */
  protected disabledGenerate(): boolean {
    return this.isLoading || !PERIOD_PATTERN.test(this.period ?? '');
  }

  private _executeLoad(): void {
    this.loadFromBackendWithRouteInformations().subscribe({
      next: (res: EntityInfoArrayResponseType) => {
        this.onResponseSuccess(res);
      },
    });
  }
}
