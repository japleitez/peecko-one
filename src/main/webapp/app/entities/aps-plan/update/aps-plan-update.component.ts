import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpResponse } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { Observable } from 'rxjs';
import { finalize, map } from 'rxjs/operators';

import SharedModule from 'app/shared/shared.module';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';

import { ICustomer } from 'app/entities/customer/customer.model';
import { CustomerService } from 'app/entities/customer/service/customer.service';
import { PricingType } from 'app/entities/enumerations/pricing-type.model';
import { PlanState } from 'app/entities/enumerations/plan-state.model';
import { ApsPlanService } from '../service/aps-plan.service';
import { APS_PLAN_ACCESS, ApsPlanAccess, IApsPlan } from '../aps-plan.model';
import { ApsPlanFormService, ApsPlanFormGroup } from './aps-plan-form.service';
import { ApsPlanUpdateConfirmDialogComponent } from './aps-plan-update-confirm-dialog.component';
import { NgIf } from '@angular/common';
import { CustomerSelectorComponent } from '../../customer/customer-selector/customer-selector.component';

@Component({
  standalone: true,
  selector: 'jhi-aps-plan-update',
  templateUrl: './aps-plan-update.component.html',
  imports: [SharedModule, FormsModule, ReactiveFormsModule, NgIf, CustomerSelectorComponent],
})
export class ApsPlanUpdateComponent implements OnInit {
  ua: ApsPlanAccess = this.getApsPlanAccess();
  isSaving = false;
  apsPlan: IApsPlan | null = null;
  pricingTypeValues = Object.keys(PricingType);
  planStateValues = Object.keys(PlanState);

  customersSharedCollection: ICustomer[] = [];

  editForm: ApsPlanFormGroup = this.apsPlanFormService.createApsPlanFormGroup(undefined, this.getApsPlanAccess());

  protected destroyRef = inject(DestroyRef);

  constructor(
    protected apsPlanService: ApsPlanService,
    protected apsPlanFormService: ApsPlanFormService,
    protected customerService: CustomerService,
    protected activatedRoute: ActivatedRoute,
    protected modalService: NgbModal,
  ) {}

  compareCustomer = (o1: ICustomer | null, o2: ICustomer | null): boolean => this.customerService.compareCustomer(o1, o2);

  ngOnInit(): void {
    this.activatedRoute.data.subscribe(({ apsPlan }) => {
      this.apsPlan = apsPlan;
      if (apsPlan) {
        this.updateForm(apsPlan);
      } else {
        this.copyLicenseFromCustomer();
      }
      this.loadRelationshipsOptions();
    });
  }

  previousState(): void {
    window.history.back();
  }

  /** Changes to an existing plan are only saved after the user confirms them. */
  save(): void {
    const apsPlan = this.apsPlanFormService.getApsPlan(this.editForm);
    if (apsPlan.id !== null) {
      const modalRef = this.modalService.open(ApsPlanUpdateConfirmDialogComponent, { size: 'lg', backdrop: 'static' });
      modalRef.componentInstance.apsPlan = apsPlan;
      modalRef.closed.subscribe(() => {
        this.isSaving = true;
        this.subscribeToSaveResponse(this.apsPlanService.update(apsPlan));
      });
    } else {
      this.isSaving = true;
      this.subscribeToSaveResponse(this.apsPlanService.create(apsPlan));
    }
  }

  protected subscribeToSaveResponse(result: Observable<HttpResponse<IApsPlan>>): void {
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

  /** The license of a new plan always follows the selected customer. */
  protected copyLicenseFromCustomer(): void {
    this.customerControl()
      .valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(customer => {
        const license = typeof customer === 'string' ? null : customer?.license;
        this.editForm.controls.license.setValue(license ?? null);
      });
  }

  protected updateForm(apsPlan: IApsPlan): void {
    this.apsPlan = apsPlan;
    this.apsPlanFormService.resetForm(this.editForm, apsPlan);
    this.editForm.controls.customer.disable();
    this.editForm.controls.license.disable();

    this.customersSharedCollection = this.customerService.addCustomerToCollectionIfMissing<ICustomer>(
      this.customersSharedCollection,
      apsPlan.customer,
    );
  }

  protected loadRelationshipsOptions(): void {
    this.customerService
      .query()
      .pipe(map((res: HttpResponse<ICustomer[]>) => res.body ?? []))
      .pipe(
        map((customers: ICustomer[]) =>
          this.customerService.addCustomerToCollectionIfMissing<ICustomer>(customers, this.apsPlan?.customer),
        ),
      )
      .subscribe((customers: ICustomer[]) => (this.customersSharedCollection = customers));
  }

  protected getApsPlanAccess(): ApsPlanAccess {
    return APS_PLAN_ACCESS;
  }

  protected selectedCustomerHasNoLicense(): boolean {
    const customer = this.customerControl().value;
    return !this.apsPlan && !!customer && typeof customer !== 'string' && !customer.license;
  }

  /** Shown for reference only; it is not part of the plan. */
  protected customerVatRate(): number | null {
    const customer = this.customerControl().value;
    return typeof customer === 'string' ? null : customer?.vatRate ?? null;
  }

  protected customerControl(): FormControl<ICustomer | string | null> {
    return this.editForm.get('customer') as FormControl<ICustomer | string | null>;
  }
}
