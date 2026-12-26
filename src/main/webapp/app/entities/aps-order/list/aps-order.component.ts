import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Data, ParamMap, Router, RouterModule } from '@angular/router';
import { catchError, combineLatest, EMPTY, filter, finalize, Observable, switchMap, tap } from 'rxjs';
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
import { ApsOrderBatchAction } from '../batch/aps-order-batch.model';
import { ApsOrderBatchDialogComponent } from '../batch/aps-order-batch-dialog.component';
import { ApsOrderDeleteDialogComponent } from '../delete/aps-order-delete-dialog.component';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { CustomerService } from '../../customer/service/customer.service';
import { CustomerSelectorComponent } from '../../customer/customer-selector/customer-selector.component';
import { IApsPlan } from '../../aps-plan/aps-plan.model';
import { ApsPlanSelectComponent } from '../../aps-plan/aps-plan-select/aps-plan-select.component';
import { plansOfOptionalCustomer } from '../../aps-plan/aps-plan-select/customer-plans';
import { ApsPlanService } from '../../aps-plan/service/aps-plan.service';
import { ApsPlanData } from '../../aps-plan/service/aps-plan.data';
import { CustomerData } from '../../customer/service/customer.data';
import { MatDialog } from '@angular/material/dialog';
import { ApsOrderMembersComponent } from '../members/aps-order-members.component';
import { FaIconComponent, FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { ApsOrderData } from '../aps-order.data';
import { ICustomer } from '../../customer/customer.model';
import dayjs from 'dayjs/esm';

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

  // search fields
  /** A selected customer or plan, or typed text that is searched in the customer codes or contracts. */
  customerControl = new FormControl<ICustomer | string | null>(null);
  apsPlanControl = new FormControl<IApsPlan | string | null>(null);
  /** Plans of the selected customer; undefined to choose from the plans of all customers. */
  apsPlans?: IApsPlan[];
  period: string | null | undefined = dayjs().format('YYYYMM');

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
    plansOfOptionalCustomer(this.customerControl, this.apsPlanControl, this.apsPlanService)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(plans => (this.apsPlans = plans));
    this.isLoading = true;
    this.refresh();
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
    this._executeLoad();
  }

  cleanSearchForm(): void {
    this.customerControl.setValue(null);
    this.apsPlanControl.setValue(null);
    this.period = null;
  }

  /** Asks for the parameters of a batch action, which are independent of the filters, and lists the resulting orders. */
  openBatchDialog(action: ApsOrderBatchAction): void {
    const modalRef = this.modalService.open(ApsOrderBatchDialogComponent, { size: 'lg', backdrop: 'static' });
    modalRef.componentInstance.action = action;
    // unsubscribe not needed because closed completes on modal close
    modalRef.closed.subscribe((orders: IApsOrderInfo[]) => (this.apsOrders = this.refineData(orders)));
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
    return this.apsOrderService.queryInfo(queryObject).pipe(finalize(() => (this.isLoading = false)));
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

  private _executeLoad(): void {
    this.loadFromBackendWithRouteInformations().subscribe({
      next: (res: EntityInfoArrayResponseType) => {
        this.onResponseSuccess(res);
      },
    });
  }
}
