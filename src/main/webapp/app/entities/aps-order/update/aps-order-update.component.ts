import { Component, DestroyRef, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpResponse } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { EMPTY, Observable, Subject, combineLatest, of } from 'rxjs';
import { catchError, finalize, startWith, switchMap } from 'rxjs/operators';

import SharedModule from 'app/shared/shared.module';
import { FormControl, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';

import { IApsPlan } from 'app/entities/aps-plan/aps-plan.model';
import { plansOfSelectedCustomer } from 'app/entities/aps-plan/aps-plan-select/customer-plans';
import { ICustomer } from 'app/entities/customer/customer.model';
import { CustomerSelectorComponent } from 'app/entities/customer/customer-selector/customer-selector.component';
import { CustomerService } from 'app/entities/customer/service/customer.service';
import { selectedOption } from 'app/shared/autocomplete/autocomplete-selection';
import { ApsPlanService } from 'app/entities/aps-plan/service/aps-plan.service';
import { APS_ORDER_USER_ACCESS, ApsOrderAccess, IApsOrder, NewApsOrder } from '../aps-order.model';
import { ApsOrderService } from '../service/aps-order.service';
import { ApsOrderFormService, ApsOrderFormGroup } from './aps-order-form.service';
import { NgIf } from '@angular/common';
import { ApsPlanSelectComponent } from '../../aps-plan/aps-plan-select/aps-plan-select.component';

@Component({
  standalone: true,
  selector: 'jhi-aps-order-update',
  templateUrl: './aps-order-update.component.html',
  imports: [SharedModule, FormsModule, ReactiveFormsModule, NgIf, CustomerSelectorComponent, ApsPlanSelectComponent],
})
export class ApsOrderUpdateComponent implements OnInit {
  /** When given, the form is embedded in the context of this plan: it creates an order of the plan, which cannot be changed. */
  @Input() apsPlan?: IApsPlan;
  /** Emitted with the created order, instead of navigating back, when the form is embedded. */
  @Output() saved = new EventEmitter<IApsOrder | null>();
  /** Emitted instead of navigating back when the form is embedded. */
  @Output() cancelled = new EventEmitter<void>();

  ua: ApsOrderAccess = this.getApsOrderAccess();
  isSaving: boolean = false;
  apsOrder: IApsOrder | null = null;
  /** Customer of the existing order or the given plan, which cannot be changed */
  customerName: string | null = null;

  customerControl = new FormControl<ICustomer | string | null>(null, { validators: [Validators.required] });
  /** Options of the plan field; undefined until they are loaded */
  apsPlans?: IApsPlan[];
  readonly noPlans: IApsPlan[] = [];

  editForm: ApsOrderFormGroup = this.apsOrderFormService.createApsOrderFormGroup(undefined, this.getApsOrderAccess());

  protected destroyRef = inject(DestroyRef);
  protected refreshPeriod = new Subject<void>();

  constructor(
    protected apsOrderService: ApsOrderService,
    protected apsOrderFormService: ApsOrderFormService,
    protected apsPlanService: ApsPlanService,
    protected customerService: CustomerService,
    protected activatedRoute: ActivatedRoute,
  ) {}

  compareApsPlan = (o1: IApsPlan | null, o2: IApsPlan | null): boolean => this.apsPlanService.compareApsPlan(o1, o2);

  ngOnInit(): void {
    if (this.apsPlan) {
      this.initNewOrder();
      return;
    }
    this.activatedRoute.data.subscribe(({ apsOrder }) => {
      this.apsOrder = apsOrder;
      if (apsOrder) {
        this.updateForm(apsOrder);
      } else {
        this.initNewOrder();
      }
    });
  }

  previousState(): void {
    window.history.back();
  }

  cancel(): void {
    if (this.apsPlan) {
      this.cancelled.emit();
    } else {
      this.previousState();
    }
  }

  save(): void {
    this.isSaving = true;
    const apsOrder = this.apsOrderFormService.getApsOrder(this.editForm);
    if (apsOrder.id !== null) {
      this.subscribeToSaveResponse(this.apsOrderService.update(apsOrder));
    } else {
      this.subscribeToSaveResponse(this.apsOrderService.create(this.withSelection(apsOrder)));
    }
  }

  /**
   * Prepares the form for a new order. The values that the batch creation copies from the customer and the plan are
   * filled in as soon as they are selected.
   */
  protected initNewOrder(): void {
    this.editForm.controls.numberOfUsers.setValue(0);

    selectedOption(this.customerControl)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(customer => this.editForm.patchValue({ vatRate: customer?.vatRate ?? null }));

    selectedOption(this.apsPlanControl())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(plan => this.editForm.patchValue({ license: plan?.license ?? null, unitPrice: plan?.unitPrice ?? null }));

    combineLatest([selectedOption(this.apsPlanControl()), this.refreshPeriod.pipe(startWith(undefined))])
      .pipe(
        switchMap(([plan]) =>
          // the error interceptor reports a failure; without a period the order cannot be saved
          plan
            ? this.apsOrderService.nextPeriod(plan.id).pipe(
                catchError(() => EMPTY),
                startWith(null),
              )
            : of(null),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(period => this.editForm.patchValue({ period }));

    if (this.apsPlan) {
      this.customerName = this.apsPlan.customer?.name ?? null;
      this.customerControl.setValue(this.apsPlan.customer ?? null);
      this.apsPlanControl().setValue(this.apsPlan);
      return;
    }

    plansOfSelectedCustomer(this.customerControl, this.apsPlanControl(), this.apsPlanService)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(plans => (this.apsPlans = plans));
  }

  /** The backend checks that the plan belongs to the customer. */
  protected withSelection(apsOrder: NewApsOrder): NewApsOrder {
    const customer = this.customerControl.value;
    return {
      ...apsOrder,
      customerId: typeof customer === 'string' ? null : customer?.id,
      apsPlan: apsOrder.apsPlan ? { id: apsOrder.apsPlan.id } : null,
    };
  }

  protected subscribeToSaveResponse(result: Observable<HttpResponse<IApsOrder>>): void {
    result.pipe(finalize(() => this.onSaveFinalize())).subscribe({
      next: res => this.onSaveSuccess(res.body),
      error: () => this.onSaveError(),
    });
  }

  protected onSaveSuccess(apsOrder: IApsOrder | null): void {
    if (this.apsPlan) {
      this.saved.emit(apsOrder);
    } else {
      this.previousState();
    }
  }

  /** The period of a new order is outdated if another order of the plan was created in the meantime. */
  protected onSaveError(): void {
    if (!this.apsOrder) {
      this.refreshPeriod.next();
    }
  }

  /** Disabled controls are not validated, so a missing period has to be checked separately. */
  protected isPeriodMissing(): boolean {
    return !this.apsOrder && !this.editForm.controls.period.value;
  }

  protected onSaveFinalize(): void {
    this.isSaving = false;
  }

  protected updateForm(apsOrder: IApsOrder): void {
    this.apsOrder = apsOrder;
    this.apsOrderFormService.resetForm(this.editForm, apsOrder);
    this.editForm.controls.apsPlan.disable();
    if (apsOrder.customerId) {
      this.customerService.find(apsOrder.customerId).subscribe(res => (this.customerName = res.body?.name ?? null));
    }
  }

  protected getApsOrderAccess(): ApsOrderAccess {
    return APS_ORDER_USER_ACCESS;
  }

  protected apsPlanControl(): FormControl<IApsPlan | string | null> {
    return this.editForm.get('apsPlan') as FormControl<IApsPlan | string | null>;
  }
}
