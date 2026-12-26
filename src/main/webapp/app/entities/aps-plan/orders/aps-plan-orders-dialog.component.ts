import { ChangeDetectorRef, Component, ElementRef, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import dayjs from 'dayjs/esm';
import { finalize } from 'rxjs/operators';

import SharedModule from 'app/shared/shared.module';
import { FormatMediumDatetimePipe } from 'app/shared/date';
import { SortByDirective, SortDirective } from 'app/shared/sort';
import { IApsOrder, IApsOrderInfo } from 'app/entities/aps-order/aps-order.model';
import { ApsOrderService } from 'app/entities/aps-order/service/aps-order.service';
import { ApsOrderUpdateComponent } from 'app/entities/aps-order/update/aps-order-update.component';
import { CustomerData } from 'app/entities/customer/service/customer.data';
import { PlanState } from 'app/entities/enumerations/plan-state.model';
import { IApsPlan } from '../aps-plan.model';
import { ApsPlanData } from '../service/aps-plan.data';

/** How long a new order stays highlighted. */
export const HIGHLIGHT_MILLIS = 4000;

interface YearGroup {
  /** Null for orders without a period. */
  year: number | null;
  orders: IApsOrderInfo[];
}

/** Popup with the orders of a plan grouped by year, where a new order can be added to the plan. */
@Component({
  standalone: true,
  selector: 'jhi-aps-plan-orders-dialog',
  templateUrl: './aps-plan-orders-dialog.component.html',
  imports: [SharedModule, FormatMediumDatetimePipe, SortDirective, SortByDirective, ApsOrderUpdateComponent],
})
export class ApsPlanOrdersDialogComponent implements OnInit, OnDestroy {
  apsPlan!: IApsPlan;

  /** Undefined until loaded. */
  orders?: IApsOrderInfo[];
  isLoading = false;
  /** Whether the form of a new order is shown instead of the orders. */
  isAdding = false;

  /** The orders as they are displayed. */
  yearGroups: YearGroup[] = [];
  yearAscending = false;
  periodAscending = false;
  highlightedOrderId: number | null = null;

  protected collapsedYears = new Set<number | null>();
  protected highlightTimer?: ReturnType<typeof setTimeout>;

  constructor(
    protected apsOrderService: ApsOrderService,
    protected activeModal: NgbActiveModal,
    protected apsPlanData: ApsPlanData,
    protected customerData: CustomerData,
    protected router: Router,
    protected changeDetector: ChangeDetectorRef,
    protected host: ElementRef<HTMLElement>,
  ) {}

  /** The backend rejects new orders of plans that are not active. */
  get canAddOrder(): boolean {
    return this.apsPlan.state === PlanState.ACTIVE;
  }

  ngOnInit(): void {
    this.loadOrders();
  }

  ngOnDestroy(): void {
    clearTimeout(this.highlightTimer);
  }

  onOrderAdded(order: IApsOrder | null): void {
    this.isAdding = false;
    this.loadOrders(order?.id);
  }

  isExpanded(year: number | null): boolean {
    return !this.collapsedYears.has(year);
  }

  toggleYear(year: number | null): void {
    if (!this.collapsedYears.delete(year)) {
      this.collapsedYears.add(year);
    }
  }

  toggleYearSort(): void {
    this.yearAscending = !this.yearAscending;
    this.groupOrders();
  }

  /** Groups the orders by the year of their period (YYYYMM), in the chosen order of the years and of the periods. */
  groupOrders(): void {
    const groups = new Map<number | null, IApsOrderInfo[]>();
    for (const order of this.orders ?? []) {
      const year = order.period ? Math.floor(order.period / 100) : null;
      groups.set(year, [...(groups.get(year) ?? []), order]);
    }
    const compare = (a: number | null, b: number | null, ascending: boolean): number => ((a ?? 0) - (b ?? 0)) * (ascending ? 1 : -1);
    this.yearGroups = Array.from(groups, ([year, orders]) => ({
      year,
      orders: orders.sort((a, b) => compare(a.period, b.period, this.periodAscending)),
    })).sort((a, b) => compare(a.year, b.year, this.yearAscending));
  }

  close(): void {
    this.activeModal.dismiss();
  }

  /** Leaves for the order dashboard, filtered by this plan, where the orders can be managed. */
  openOrderDashboard(): void {
    this.apsPlanData.setContract(this.apsPlan.contract);
    this.customerData.setCode(this.apsPlan.customer?.code);
    this.close();
    this.router.navigate(['/aps-order']);
  }

  /** @param newOrderId order to highlight once the orders are loaded */
  protected loadOrders(newOrderId?: number): void {
    this.isLoading = true;
    this.apsOrderService
      .queryInfo({ apsPlanId: this.apsPlan.id })
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe(res => {
        this.orders = res.body ?? [];
        this.groupOrders();
        if (newOrderId !== undefined) {
          this.highlight(newOrderId);
        }
      });
  }

  /** Shows an order, expanding its year and scrolling to it, and marks it for a few seconds. */
  protected highlight(orderId: number): void {
    const group = this.yearGroups.find(({ orders }) => orders.some(order => order.id === orderId));
    if (!group) {
      return;
    }
    this.collapsedYears.delete(group.year);
    this.highlightedOrderId = orderId;
    clearTimeout(this.highlightTimer);
    this.highlightTimer = setTimeout(() => (this.highlightedOrderId = null), HIGHLIGHT_MILLIS);

    // the row has to be rendered before it can be scrolled to
    this.changeDetector.detectChanges();
    this.host.nativeElement.querySelector(`[data-order-id="${orderId}"]`)?.scrollIntoView({ block: 'center' });
  }

  protected sentAt(order: IApsOrderInfo): dayjs.Dayjs | null {
    return order.invoiceSentAt ? dayjs(order.invoiceSentAt) : null;
  }
}
