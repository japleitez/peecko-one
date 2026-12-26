import { Component } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { EMPTY } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';

import { AlertService } from 'app/core/util/alert.service';
import SharedModule from 'app/shared/shared.module';
import { IApsOrderInfo } from '../aps-order.model';
import { ApsOrderService } from '../service/aps-order.service';
import { ApsOrderBatchAction, ApsOrderBatchParameters, BATCH_TITLES } from './aps-order-batch.model';

/** What the user has to type to confirm a batch action. */
export const CONFIRMATION_COMMAND = 'execute';

/** Shows the parameters of a batch action and runs it with them once confirmed. Closes with the resulting orders. */
@Component({
  standalone: true,
  selector: 'jhi-aps-order-batch-confirm-dialog',
  templateUrl: './aps-order-batch-confirm-dialog.component.html',
  imports: [SharedModule, ReactiveFormsModule],
})
export class ApsOrderBatchConfirmDialogComponent {
  action!: ApsOrderBatchAction;
  parameters!: ApsOrderBatchParameters;

  readonly command = CONFIRMATION_COMMAND;
  confirmForm = new FormGroup({ confirmation: new FormControl('', { nonNullable: true }) });
  isSaving = false;

  constructor(
    protected apsOrderService: ApsOrderService,
    protected alertService: AlertService,
    protected activeModal: NgbActiveModal,
  ) {}

  get title(): string {
    return BATCH_TITLES[this.action];
  }

  get isConfirmed(): boolean {
    return this.confirmForm.controls.confirmation.value === CONFIRMATION_COMMAND;
  }

  cancel(): void {
    this.activeModal.dismiss();
  }

  generate(): void {
    if (!this.isConfirmed || this.isSaving) {
      return;
    }
    this.isSaving = true;
    const { customer, apsPlan, period } = this.parameters;
    const request = {
      period,
      ...(customer ? { customerId: customer.id } : {}),
      ...(apsPlan ? { contract: apsPlan.contract } : {}),
    };
    const result = this.action === 'orders' ? this.apsOrderService.batchOrders(request) : this.apsOrderService.batchInvoices(request);
    result
      .pipe(
        // the error interceptor reports the failure
        catchError(() => EMPTY),
        finalize(() => (this.isSaving = false)),
      )
      .subscribe(res => this.onSuccess(res.body ?? []));
  }

  protected onSuccess(orders: IApsOrderInfo[]): void {
    this.confirmForm.reset();
    // shown by the dashboard; the result also includes orders and invoices that existed before
    this.alertService.addAlert({
      type: orders.length > 0 ? 'success' : 'warning',
      message: `${this.title} completed for period ${this.parameters.period}. Orders in the result: ${orders.length}.`,
    });
    this.activeModal.close(orders);
  }
}
