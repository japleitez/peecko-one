import { Component, OnInit } from '@angular/core';
import { HttpHeaders } from '@angular/common/http';
import { ActivatedRoute, Data, ParamMap, Router, RouterModule } from '@angular/router';
import { catchError, combineLatest, EMPTY, filter, finalize, Observable, Subscription, switchMap, tap } from 'rxjs';
import { NgbInputDatepicker, NgbModal } from '@ng-bootstrap/ng-bootstrap';

import SharedModule from 'app/shared/shared.module';
import { SortDirective, SortByDirective } from 'app/shared/sort';
import { DurationPipe, FormatMediumDatetimePipe, FormatMediumDatePipe } from 'app/shared/date';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ASC, DESC, SORT, ITEM_DELETED_EVENT, DEFAULT_SORT_DATA } from 'app/config/navigation.constants';
import { ITEMS_PER_PAGE, PAGE_HEADER, TOTAL_COUNT_RESPONSE_HEADER } from 'app/config/pagination.constants';
import { ItemCountComponent } from 'app/shared/pagination';
import { APS_PLAN_ACCESS, ApsPlanAccess, IApsPlan } from '../aps-plan.model';
import { EntityArrayResponseType, ApsPlanService } from '../service/aps-plan.service';
import { ApsPlanOrdersDialogComponent } from '../orders/aps-plan-orders-dialog.component';
import { ApsPlanDeleteDialogComponent } from '../delete/aps-plan-delete-dialog.component';
import { NgIf } from '@angular/common';
import { MatInputModule } from '@angular/material/input';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { PlanState } from '../../enumerations/plan-state.model';
import dayjs from 'dayjs/esm';
import { DATE_FORMAT, DATE_TIME_FORMAT } from '../../../config/input.constants';
import { CustomerData } from '../../customer/service/customer.data';
import { ICustomer } from '../../customer/customer.model';
import { CustomerService } from '../../customer/service/customer.service';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { CopyButtonComponent } from 'app/shared/copy/copy-button.component';

@Component({
  standalone: true,
  selector: 'jhi-aps-plan',
  templateUrl: './aps-plan.component.html',
  imports: [
    RouterModule,
    FormsModule,
    SharedModule,
    SortDirective,
    SortByDirective,
    DurationPipe,
    FormatMediumDatetimePipe,
    FormatMediumDatePipe,
    NgIf,
    MatInputModule,
    MatAutocompleteModule,
    ReactiveFormsModule,
    NgbInputDatepicker,
    FaIconComponent,
    CopyButtonComponent,
    ItemCountComponent,
  ],
})
export class ApsPlanComponent implements OnInit {
  ua: ApsPlanAccess = this.getApsPlanUserAccess();
  apsPlans?: IApsPlan[];
  isLoading = false;

  predicate = 'id';
  ascending = true;

  itemsPerPage = ITEMS_PER_PAGE;
  totalItems = 0;
  page = 1;

  customerCode: string | null | undefined = null;
  contract: string | null | undefined = null;
  /** Only active plans are listed until another state is chosen. */
  state: string | null | undefined = PlanState.ACTIVE;
  starts: string | null | undefined = null;
  ends: string | null | undefined = null;
  stateValues: string[] = Object.keys(PlanState);
  /** Suggestions for the customer code filter. */
  customers: ICustomer[] = [];

  protected loadSubscription?: Subscription;

  constructor(
    protected apsPlanService: ApsPlanService,
    protected customerData: CustomerData,
    protected customerService: CustomerService,
    protected activatedRoute: ActivatedRoute,
    public router: Router,
    protected modalService: NgbModal,
    protected fb: FormBuilder,
  ) {
    this.customerCode = customerData.getCode();
  }

  trackId = (_index: number, item: IApsPlan): number => this.apsPlanService.getApsPlanIdentifier(item);

  ngOnInit(): void {
    this.customerService.queryActive().subscribe(res => (this.customers = res.body ?? []));
    this.load();
  }

  /** Customers whose code or name contains the text typed in the customer code filter (case-insensitive). */
  get filteredCustomers(): ICustomer[] {
    const typed = this.customerCode?.trim().toLowerCase();
    if (!typed) {
      return this.customers;
    }
    return this.customers.filter(c => [c.code, c.name].some(text => text?.toLowerCase().includes(typed)));
  }

  resetSearchForm(): void {
    this.customerCode = null;
    this.contract = null;
    this.state = PlanState.ACTIVE;
    this.starts = null;
    this.ends = null;
  }

  showOrders(apsPlan: IApsPlan): void {
    const modalRef = this.modalService.open(ApsPlanOrdersDialogComponent, { size: 'xl', backdrop: 'static', scrollable: true });
    modalRef.componentInstance.apsPlan = apsPlan;
  }

  delete(apsPlan: IApsPlan): void {
    const modalRef = this.modalService.open(ApsPlanDeleteDialogComponent, { size: 'lg', backdrop: 'static' });
    modalRef.componentInstance.apsPlan = apsPlan;
    // unsubscribe not needed because closed completes on modal close
    modalRef.closed.pipe(filter(reason => reason === ITEM_DELETED_EVENT)).subscribe(() => this.load());
  }

  /** Applies the filters, starting at the first page of the new results. */
  search(): void {
    if (this.page > 1) {
      this.navigateToPage(1);
    } else {
      this.load();
    }
  }

  /** Loads the page of the current route, and again whenever the route changes. */
  load(): void {
    this.loadSubscription?.unsubscribe();
    this.loadSubscription = this.loadFromBackendWithRouteInformations().subscribe({
      next: (res: EntityArrayResponseType) => {
        this.onResponseSuccess(res);
      },
    });
  }

  navigateToWithComponentValues(): void {
    this.handleNavigation(this.page, this.predicate, this.ascending);
  }

  navigateToPage(page = this.page): void {
    this.handleNavigation(page, this.predicate, this.ascending);
  }

  previousState(): void {
    window.history.back();
  }

  protected loadFromBackendWithRouteInformations(): Observable<EntityArrayResponseType> {
    return combineLatest([this.activatedRoute.queryParamMap, this.activatedRoute.data]).pipe(
      tap(([params, data]) => this.fillComponentAttributeFromRoute(params, data)),
      switchMap(() =>
        // the error interceptor reports the failure; sorting must keep working afterwards
        this.queryBackend(this.page, this.predicate, this.ascending).pipe(catchError(() => EMPTY)),
      ),
    );
  }

  protected fillComponentAttributeFromRoute(params: ParamMap, data: Data): void {
    this.page = +(params.get(PAGE_HEADER) ?? 1);
    const sort = (params.get(SORT) ?? data[DEFAULT_SORT_DATA]).split(',');
    this.predicate = sort[0];
    this.ascending = sort[1] === ASC;
  }

  protected onResponseSuccess(response: EntityArrayResponseType): void {
    this.fillComponentAttributesFromResponseHeader(response.headers);
    const plans = this.fillComponentAttributesFromResponseBody(response.body);
    if (plans.length === 0 && this.page > 1) {
      // the page no longer exists, e.g. because its last plan was deleted
      const lastPage = Math.max(1, Math.ceil(this.totalItems / this.itemsPerPage));
      this.navigateToPage(Math.min(lastPage, this.page - 1));
      return;
    }
    this.apsPlans = plans;
  }

  protected fillComponentAttributesFromResponseHeader(headers: HttpHeaders): void {
    this.totalItems = Number(headers.get(TOTAL_COUNT_RESPONSE_HEADER));
  }

  protected fillComponentAttributesFromResponseBody(data: IApsPlan[] | null): IApsPlan[] {
    return data ?? [];
  }

  protected queryBackend(page: number, predicate?: string, ascending?: boolean): Observable<EntityArrayResponseType> {
    this.isLoading = true;
    const queryObject: any = {
      page: page - 1,
      size: this.itemsPerPage,
      // the id keeps the order of equal values stable, so that no plan is repeated or skipped between pages
      sort: [...this.getSortQueryParam(predicate, ascending), ...(predicate === 'id' ? [] : ['id,' + ASC])],
    };
    if (this.customerCode) {
      queryObject.customerCode = this.customerCode;
    }
    if (this.contract) {
      queryObject.contract = this.contract;
    }
    if (this.state) {
      queryObject.state = this.state;
    }
    if (this.starts) {
      queryObject.starts = dayjs(this.starts, DATE_FORMAT).format('YYYY-MM-DD');
    }
    if (this.ends) {
      queryObject.ends = dayjs(this.ends, DATE_FORMAT).format('YYYY-MM-DD');
    }
    return this.apsPlanService.query(queryObject).pipe(finalize(() => (this.isLoading = false)));
  }

  protected handleNavigation(page: number, predicate?: string, ascending?: boolean): void {
    const queryParamsObj = {
      page,
      size: this.itemsPerPage,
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

  protected getApsPlanUserAccess(): ApsPlanAccess {
    return APS_PLAN_ACCESS;
  }
}
