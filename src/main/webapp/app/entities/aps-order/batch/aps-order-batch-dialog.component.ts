import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgbActiveModal, NgbModal } from '@ng-bootstrap/ng-bootstrap';
import dayjs from 'dayjs/esm';

import SharedModule from 'app/shared/shared.module';
import { IApsPlan } from 'app/entities/aps-plan/aps-plan.model';
import { ApsPlanSelectComponent } from 'app/entities/aps-plan/aps-plan-select/aps-plan-select.component';
import { plansOfOptionalCustomer } from 'app/entities/aps-plan/aps-plan-select/customer-plans';
import { ApsPlanService } from 'app/entities/aps-plan/service/aps-plan.service';
import { ICustomer } from 'app/entities/customer/customer.model';
import { CustomerSelectorComponent } from 'app/entities/customer/customer-selector/customer-selector.component';
import { IApsOrderInfo } from '../aps-order.model';
import { ApsOrderBatchConfirmDialogComponent } from './aps-order-batch-confirm-dialog.component';
import { ApsOrderBatchAction, ApsOrderBatchParameters, BATCH_TITLES } from './aps-order-batch.model';

/** A month of this century as YYYYMM. */
const PERIOD_PATTERN = /^20\d{2}(0[1-9]|1[0-2])$/;

/** Asks for the parameters of a batch action, which then have to be confirmed. Closes with the resulting orders. */
@Component({
  standalone: true,
  selector: 'jhi-aps-order-batch-dialog',
  templateUrl: './aps-order-batch-dialog.component.html',
  imports: [SharedModule, ReactiveFormsModule, CustomerSelectorComponent, ApsPlanSelectComponent],
})
export class ApsOrderBatchDialogComponent implements OnInit {
  action!: ApsOrderBatchAction;

  batchForm = new FormGroup({
    customer: new FormControl<ICustomer | string | null>(null),
    apsPlan: new FormControl<IApsPlan | string | null>(null),
    period: new FormControl(dayjs().format('YYYYMM'), { validators: [Validators.required, Validators.pattern(PERIOD_PATTERN)] }),
  });
  /** Plans of the selected customer; undefined to choose from the plans of all customers. */
  apsPlans?: IApsPlan[];

  protected destroyRef = inject(DestroyRef);

  constructor(
    protected apsPlanService: ApsPlanService,
    protected activeModal: NgbActiveModal,
    protected modalService: NgbModal,
  ) {}

  get title(): string {
    return BATCH_TITLES[this.action];
  }

  ngOnInit(): void {
    const { customer, apsPlan } = this.batchForm.controls;
    plansOfOptionalCustomer(customer, apsPlan, this.apsPlanService)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(plans => (this.apsPlans = plans));
  }

  cancel(): void {
    this.activeModal.dismiss();
  }

  /** Nothing is executed until the parameters are confirmed; cancelling the confirmation returns to this form. */
  confirm(): void {
    if (this.batchForm.invalid) {
      return;
    }
    const { customer, apsPlan, period } = this.batchForm.getRawValue();
    const modalRef = this.modalService.open(ApsOrderBatchConfirmDialogComponent, {
      size: 'lg',
      backdrop: 'static',
      // Escape must not hide a running operation
      beforeDismiss: () => !(modalRef.componentInstance as ApsOrderBatchConfirmDialogComponent).isSaving,
    });
    modalRef.componentInstance.action = this.action;
    // the form is only valid when the customer and the plan are empty or selected from their lists
    modalRef.componentInstance.parameters = { customer, apsPlan, period } as ApsOrderBatchParameters;
    // unsubscribe not needed because closed completes on modal close
    modalRef.closed.subscribe((orders: IApsOrderInfo[]) => this.activeModal.close(orders));
  }
}
