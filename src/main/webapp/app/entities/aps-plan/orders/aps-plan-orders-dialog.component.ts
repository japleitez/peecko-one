import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import dayjs from 'dayjs/esm';
import { finalize } from 'rxjs/operators';

import SharedModule from 'app/shared/shared.module';
import { FormatMediumDatetimePipe } from 'app/shared/date';
import { IApsOrderInfo } from 'app/entities/aps-order/aps-order.model';
import { ApsOrderService } from 'app/entities/aps-order/service/aps-order.service';
import { ApsOrderUpdateComponent } from 'app/entities/aps-order/update/aps-order-update.component';
import { CustomerData } from 'app/entities/customer/service/customer.data';
import { PlanState } from 'app/entities/enumerations/plan-state.model';
import { IApsPlan } from '../aps-plan.model';
import { ApsPlanData } from '../service/aps-plan.data';

/** Popup with the orders of a plan, the most recent period first, where a new order can be added to the plan. */
@Component({
  standalone: true,
  selector: 'jhi-aps-plan-orders-dialog',
  templateUrl: './aps-plan-orders-dialog.component.html',
  imports: [SharedModule, FormatMediumDatetimePipe, ApsOrderUpdateComponent],
})
export class ApsPlanOrdersDialogComponent implements OnInit {
  apsPlan!: IApsPlan;

  /** Undefined until loaded. */
  orders?: IApsOrderInfo[];
  isLoading = false;
  /** Whether the form of a new order is shown instead of the orders. */
  isAdding = false;

  constructor(
    protected apsOrderService: ApsOrderService,
    protected activeModal: NgbActiveModal,
    protected apsPlanData: ApsPlanData,
    protected customerData: CustomerData,
    protected router: Router,
  ) {}

  /** The backend rejects new orders of plans that are not active. */
  get canAddOrder(): boolean {
    return this.apsPlan.state === PlanState.ACTIVE;
  }

  ngOnInit(): void {
    this.loadOrders();
  }

  onOrderAdded(): void {
    this.isAdding = false;
    this.loadOrders();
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

  protected loadOrders(): void {
    this.isLoading = true;
    this.apsOrderService
      .queryInfo({ apsPlanId: this.apsPlan.id })
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe(res => (this.orders = (res.body ?? []).sort((a, b) => (b.period ?? 0) - (a.period ?? 0))));
  }

  protected sentAt(order: IApsOrderInfo): dayjs.Dayjs | null {
    return order.invoiceSentAt ? dayjs(order.invoiceSentAt) : null;
  }
}
