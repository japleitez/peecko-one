import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import dayjs from 'dayjs/esm';
import { finalize } from 'rxjs/operators';

import SharedModule from 'app/shared/shared.module';
import { FormatMediumDatetimePipe } from 'app/shared/date';
import { IApsOrderInfo } from 'app/entities/aps-order/aps-order.model';
import { ApsOrderService } from 'app/entities/aps-order/service/aps-order.service';
import { CustomerData } from 'app/entities/customer/service/customer.data';
import { IApsPlan } from '../aps-plan.model';
import { ApsPlanData } from '../service/aps-plan.data';

/** Read-only popup with the orders of a plan, the most recent period first. */
@Component({
  standalone: true,
  selector: 'jhi-aps-plan-orders-dialog',
  templateUrl: './aps-plan-orders-dialog.component.html',
  imports: [SharedModule, FormatMediumDatetimePipe],
})
export class ApsPlanOrdersDialogComponent implements OnInit {
  apsPlan!: IApsPlan;

  /** Undefined until loaded. */
  orders?: IApsOrderInfo[];
  isLoading = false;

  constructor(
    protected apsOrderService: ApsOrderService,
    protected activeModal: NgbActiveModal,
    protected apsPlanData: ApsPlanData,
    protected customerData: CustomerData,
    protected router: Router,
  ) {}

  ngOnInit(): void {
    this.isLoading = true;
    this.apsOrderService
      .queryInfo({ apsPlanId: this.apsPlan.id })
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe(res => (this.orders = (res.body ?? []).sort((a, b) => (b.period ?? 0) - (a.period ?? 0))));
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

  protected sentAt(order: IApsOrderInfo): dayjs.Dayjs | null {
    return order.invoiceSentAt ? dayjs(order.invoiceSentAt) : null;
  }
}
