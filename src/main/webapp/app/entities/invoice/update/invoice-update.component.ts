import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpResponse } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { EMPTY, Observable } from 'rxjs';
import { catchError, distinctUntilChanged, finalize, map, switchMap, tap } from 'rxjs/operators';

import SharedModule from 'app/shared/shared.module';
import { FormControl, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';

import { IApsOrder } from 'app/entities/aps-order/aps-order.model';
import { ApsOrderService } from 'app/entities/aps-order/service/aps-order.service';
import { ApsOrderSelectComponent } from 'app/entities/aps-order/aps-order-select/aps-order-select.component';
import { IApsPlan } from 'app/entities/aps-plan/aps-plan.model';
import { ApsPlanService } from 'app/entities/aps-plan/service/aps-plan.service';
import { ApsPlanSelectComponent } from 'app/entities/aps-plan/aps-plan-select/aps-plan-select.component';
import { ICustomer } from 'app/entities/customer/customer.model';
import { CustomerSelectorComponent } from 'app/entities/customer/customer-selector/customer-selector.component';
import { IInvoiceItem } from 'app/entities/invoice-item/invoice-item.model';
import { InvoiceItemService } from 'app/entities/invoice-item/service/invoice-item.service';
import { IInvoice, INVOICE_ACCESS, InvoiceAccess } from '../invoice.model';
import { InvoiceService } from '../service/invoice.service';
import { InvoiceFormService, InvoiceFormGroup } from './invoice-form.service';
import { InvoiceItemsDialogComponent } from '../items/invoice-items-dialog.component';

@Component({
  standalone: true,
  selector: 'jhi-invoice-update',
  templateUrl: './invoice-update.component.html',
  imports: [SharedModule, FormsModule, ReactiveFormsModule, CustomerSelectorComponent, ApsPlanSelectComponent, ApsOrderSelectComponent],
})
export class InvoiceUpdateComponent implements OnInit {
  ua: InvoiceAccess = this.getInvoiceAccess();
  isSaving = false;
  invoice: IInvoice | null = null;
  customerName: string | null = null;
  planContract: string | null = null;
  invoiceItems: IInvoiceItem[] = [];

  apsOrdersSharedCollection: IApsOrder[] = [];

  /** Only used to narrow down the order of a new invoice; the backend takes the customer and the plan from the order. */
  customerControl = new FormControl<ICustomer | string | null>(null, { validators: [Validators.required] });
  apsPlanControl = new FormControl<IApsPlan | string | null>(null, { validators: [Validators.required] });
  /** Options of the plan and order fields; undefined until they are loaded */
  apsPlans?: IApsPlan[];
  apsOrders?: IApsOrder[];
  readonly noPlans: IApsPlan[] = [];
  readonly noOrders: IApsOrder[] = [];

  editForm: InvoiceFormGroup = this.invoiceFormService.createInvoiceFormGroup(undefined, this.getInvoiceAccess());

  protected destroyRef = inject(DestroyRef);

  constructor(
    protected invoiceService: InvoiceService,
    protected invoiceFormService: InvoiceFormService,
    protected invoiceItemService: InvoiceItemService,
    protected apsOrderService: ApsOrderService,
    protected apsPlanService: ApsPlanService,
    protected activatedRoute: ActivatedRoute,
    protected modalService: NgbModal,
  ) {}

  compareApsOrder = (o1: IApsOrder | null, o2: IApsOrder | null): boolean => this.apsOrderService.compareApsOrder(o1, o2);

  ngOnInit(): void {
    const state = history.state;
    this.customerName = state?.customerName ?? null;
    this.planContract = state?.planContract ?? null;

    this.activatedRoute.data.subscribe(({ invoice }) => {
      this.invoice = invoice;
      if (invoice) {
        this.updateForm(invoice);
      } else {
        this.initOrderSelection();
      }
    });
  }

  apsOrderControl(): FormControl<IApsOrder | string | null> {
    return this.editForm.controls.apsOrder as FormControl<IApsOrder | string | null>;
  }

  previousState(): void {
    window.history.back();
  }

  save(): void {
    this.isSaving = true;
    const invoice = this.invoiceFormService.getInvoice(this.editForm);
    if (invoice.id !== null) {
      this.subscribeToSaveResponse(this.invoiceService.partialUpdate(invoice));
    } else {
      this.subscribeToSaveResponse(this.invoiceService.create(invoice));
    }
  }

  /**
   * Opens the items popup. Items are saved from there directly; if any changed, the list is reloaded when it closes
   * and the totals of this form are recalculated (they are saved with the invoice).
   */
  manageItems(): void {
    if (!this.invoice?.id) {
      return;
    }
    const modalRef = this.modalService.open(InvoiceItemsDialogComponent, {
      size: 'xl',
      backdrop: 'static',
      keyboard: false,
      scrollable: true,
    });
    const dialog: InvoiceItemsDialogComponent = modalRef.componentInstance;
    dialog.invoice = this.invoice;
    modalRef.hidden.subscribe(() => {
      if (dialog.changed) {
        this.loadItems();
      }
    });
  }

  recalculateTotals(): void {
    const subtotal = Math.round(this.invoiceItems.reduce((sum, item) => sum + (item.subtotal ?? 0), 0) * 100) / 100;
    const vatRate = this.editForm.get('vatRate')?.value ?? 0;
    const vat = Math.round(subtotal * (vatRate / 100) * 100) / 100;
    const total = Math.round((subtotal + vat) * 100) / 100;
    this.editForm.patchValue({ subtotal, vat, total });
  }

  /**
   * Links the customer, plan and order fields of a new invoice: each change clears the fields that depend on it and
   * loads their options, and a single option is selected automatically.
   */
  protected initOrderSelection(): void {
    const apsOrderControl = this.apsOrderControl();
    apsOrderControl.addValidators(Validators.required);
    apsOrderControl.enable();

    this.selectedOption(this.customerControl)
      .pipe(
        tap(customer => {
          this.apsPlans = undefined;
          this.apsPlanControl.reset();
          if (customer) {
            this.editForm.patchValue({ vatRate: customer.vatRate });
          }
        }),
        switchMap(customer => (customer ? this.loadActivePlans(customer) : EMPTY)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(plans => {
        this.apsPlans = plans;
        if (plans.length === 1) {
          this.apsPlanControl.setValue(plans[0]);
        }
      });

    this.selectedOption(this.apsPlanControl)
      .pipe(
        tap(() => {
          this.apsOrders = undefined;
          apsOrderControl.reset();
        }),
        switchMap(plan => (plan ? this.loadOrdersToInvoice(plan) : EMPTY)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(orders => {
        this.apsOrders = orders;
        if (orders.length === 1) {
          apsOrderControl.setValue(orders[0]);
        }
      });
  }

  /** Emits when another option is selected, or null when the selection is lost (e.g. the user edits the text). */
  protected selectedOption<T extends { id: number }>(control: FormControl<T | string | null>): Observable<T | null> {
    return control.valueChanges.pipe(
      map(value => (typeof value === 'string' ? null : value)),
      distinctUntilChanged((a, b) => a?.id === b?.id),
    );
  }

  // Failed requests are reported by the error interceptor; the selection must keep working afterwards

  protected loadActivePlans(customer: ICustomer): Observable<IApsPlan[]> {
    return this.apsPlanService.query({ customerId: customer.id, state: 'ACTIVE', size: 1000, sort: ['contract,asc'] }).pipe(
      map(res => res.body ?? []),
      catchError(() => EMPTY),
    );
  }

  /** An order has at most one invoice, so the orders already invoiced are left out. Latest period first. */
  protected loadOrdersToInvoice(plan: IApsPlan): Observable<IApsOrder[]> {
    return this.apsOrderService.queryInfo({ apsPlanId: plan.id, notInvoiced: true }).pipe(
      map(res => (res.body ?? []).map(({ id, period }) => ({ id, period })).sort((a, b) => (b.period ?? 0) - (a.period ?? 0))),
      catchError(() => EMPTY),
    );
  }

  protected loadItems(): void {
    if (this.invoice?.id) {
      this.invoiceItemService.query({ invoiceId: this.invoice.id }).subscribe(res => {
        this.invoiceItems = res.body ?? [];
        this.recalculateTotals();
      });
    }
  }

  protected subscribeToSaveResponse(result: Observable<HttpResponse<IInvoice>>): void {
    result.pipe(finalize(() => this.onSaveFinalize())).subscribe({
      next: () => this.onSaveSuccess(),
      error: () => this.onSaveError(),
    });
  }

  protected onSaveSuccess(): void {
    this.previousState();
  }

  protected onSaveError(): void {
    // Api for inheritance.
  }

  protected onSaveFinalize(): void {
    this.isSaving = false;
  }

  protected updateForm(invoice: IInvoice): void {
    this.invoice = invoice;
    this.invoiceItems = invoice.invoiceItems ?? [];
    this.invoiceFormService.resetForm(this.editForm, invoice);

    this.apsOrdersSharedCollection = this.apsOrderService.addApsOrderToCollectionIfMissing<IApsOrder>(
      this.apsOrdersSharedCollection,
      invoice.apsOrder,
    );
  }

  protected getInvoiceAccess(): InvoiceAccess {
    return INVOICE_ACCESS;
  }
}
