import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Data, ParamMap, Router, RouterModule } from '@angular/router';
import { catchError, combineLatest, EMPTY, filter, finalize, Observable, switchMap, tap } from 'rxjs';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';

import SharedModule from 'app/shared/shared.module';
import { SortDirective, SortByDirective } from 'app/shared/sort';
import { DurationPipe, FormatMediumDatetimePipe, FormatMediumDatePipe } from 'app/shared/date';
import { FormsModule } from '@angular/forms';
import { ASC, DESC, SORT, ITEM_DELETED_EVENT, DEFAULT_SORT_DATA } from 'app/config/navigation.constants';
import { SortService } from 'app/shared/sort/sort.service';
import { IInvoice, INVOICE_ACCESS, InvoiceAccess } from '../invoice.model';
import { EntityArrayResponseType, InvoiceService } from '../service/invoice.service';
import { InvoiceDeleteDialogComponent } from '../delete/invoice-delete-dialog.component';
import { ICustomer } from 'app/entities/customer/customer.model';
import { CustomerService } from 'app/entities/customer/service/customer.service';
import { ApsPlanService } from 'app/entities/aps-plan/service/aps-plan.service';

@Component({
  standalone: true,
  selector: 'jhi-invoice',
  templateUrl: './invoice.component.html',
  imports: [
    RouterModule,
    FormsModule,
    SharedModule,
    SortDirective,
    SortByDirective,
    DurationPipe,
    FormatMediumDatetimePipe,
    FormatMediumDatePipe,
  ],
})
export class InvoiceComponent implements OnInit {
  ua: InvoiceAccess = this.getInvoiceAccess();
  invoices?: IInvoice[];
  isLoading = false;

  predicate = 'id';
  ascending = true;

  customerMap: Partial<Record<number, string>> = {};
  planMap: Partial<Record<number, string>> = {};

  // search fields
  customers: ICustomer[] = [];
  customerId: number | null = null;
  starts: string = '';
  ends: string = '';
  invoiceNumber: string = '';
  unpaid: boolean = false;

  constructor(
    protected invoiceService: InvoiceService,
    protected customerService: CustomerService,
    protected apsPlanService: ApsPlanService,
    protected activatedRoute: ActivatedRoute,
    public router: Router,
    protected sortService: SortService,
    protected modalService: NgbModal,
  ) {}

  trackId = (_index: number, item: IInvoice): number => this.invoiceService.getInvoiceIdentifier(item);

  ngOnInit(): void {
    this.customerService.queryActive().subscribe(res => {
      this.customers = res.body ?? [];
      const map: Record<number, string> = {};
      this.customers.forEach(c => (map[c.id] = c.name ?? ''));
      this.customerMap = map;
    });
    this.apsPlanService.queryTrialActive().subscribe(res => {
      const map: Record<number, string> = {};
      (res.body ?? []).forEach(p => (map[p.id] = p.contract ?? ''));
      this.planMap = map;
    });
    this.load();
  }

  delete(invoice: IInvoice): void {
    const modalRef = this.modalService.open(InvoiceDeleteDialogComponent, { size: 'lg', backdrop: 'static' });
    modalRef.componentInstance.invoice = invoice;
    modalRef.closed
      .pipe(
        filter(reason => reason === ITEM_DELETED_EVENT),
        switchMap(() => this.loadFromBackendWithRouteInformations()),
      )
      .subscribe({
        next: (res: EntityArrayResponseType) => {
          this.onResponseSuccess(res);
        },
      });
  }

  load(): void {
    this.loadFromBackendWithRouteInformations().subscribe({
      next: (res: EntityArrayResponseType) => {
        this.onResponseSuccess(res);
      },
    });
  }

  search(): void {
    this.queryBackend(this.predicate, this.ascending).subscribe({
      next: (res: EntityArrayResponseType) => {
        this.onResponseSuccess(res);
      },
    });
  }

  edit(invoice: IInvoice): void {
    const customerName = invoice.customerId ? this.customerMap[invoice.customerId] ?? '' : '';
    const planContract = invoice.apsPlanId ? this.planMap[invoice.apsPlanId] ?? '' : '';
    this.router.navigate(['/invoice', invoice.id, 'edit'], { state: { customerName, planContract } });
  }

  clearFilter(): void {
    this.customerId = null;
    this.starts = '';
    this.ends = '';
    this.invoiceNumber = '';
    this.unpaid = false;
    this.load();
  }

  navigateToWithComponentValues(): void {
    this.handleNavigation(this.predicate, this.ascending);
  }

  protected loadFromBackendWithRouteInformations(): Observable<EntityArrayResponseType> {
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

  protected onResponseSuccess(response: EntityArrayResponseType): void {
    const dataFromBody = this.fillComponentAttributesFromResponseBody(response.body);
    this.invoices = this.refineData(dataFromBody);
  }

  protected refineData(data: IInvoice[]): IInvoice[] {
    return data.sort(this.sortService.startSort(this.predicate, this.ascending ? 1 : -1));
  }

  protected fillComponentAttributesFromResponseBody(data: IInvoice[] | null): IInvoice[] {
    return data ?? [];
  }

  protected queryBackend(predicate?: string, ascending?: boolean): Observable<EntityArrayResponseType> {
    this.isLoading = true;
    const queryObject: any = {
      sort: this.getSortQueryParam(predicate, ascending),
    };
    if (this.customerId) {
      queryObject.customerId = this.customerId;
    }
    if (this.starts) {
      queryObject.starts = this.starts;
    }
    if (this.ends) {
      queryObject.ends = this.ends;
    }
    if (this.invoiceNumber) {
      queryObject.number = this.invoiceNumber;
    }
    if (this.unpaid) {
      queryObject.unpaid = true;
    }
    return this.invoiceService.search(queryObject).pipe(finalize(() => (this.isLoading = false)));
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

  protected getInvoiceAccess(): InvoiceAccess {
    return INVOICE_ACCESS;
  }
}
