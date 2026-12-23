import { Component, OnInit } from '@angular/core';
import { HttpResponse } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { EMPTY, merge, Observable } from 'rxjs';
import { catchError, debounceTime, filter, finalize, map, switchMap, tap } from 'rxjs/operators';

import SharedModule from 'app/shared/shared.module';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';

import { IAgency } from 'app/entities/agency/agency.model';
import { AgencyService } from 'app/entities/agency/service/agency.service';
import { CustomerState } from 'app/entities/enumerations/customer-state.model';
import { CustomerService } from '../service/customer.service';
import { CUSTOMER_USER_ACCESS, CustomerAccess, ICustomer } from '../customer.model';
import { CustomerFormService, CustomerFormGroup } from './customer-form.service';
import { generateCustomerCode, generateLicense } from './customer-code';
import { AgencySelectComponent } from '../../agency/agency-select/agency-select.component';
import { NgIf } from '@angular/common';
import { CustomerSelectorComponent } from '../customer-selector/customer-selector.component';
import { CountryService } from 'app/entities/country/service/country.service';
import { ICountry } from '../../country/country.model';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { IContact } from 'app/entities/contact/contact.model';
import { ContactService } from 'app/entities/contact/service/contact.service';
import { CustomerContactsDialogComponent } from '../contacts/customer-contacts-dialog.component';

/** Pause in typing before checking whether the generated code is free, in milliseconds. */
const CODE_CHECK_DELAY = 300;

@Component({
  standalone: true,
  selector: 'jhi-customer-update',
  templateUrl: './customer-update.component.html',
  imports: [SharedModule, FormsModule, ReactiveFormsModule, AgencySelectComponent, NgIf, CustomerSelectorComponent],
})
export class CustomerUpdateComponent implements OnInit {
  ua: CustomerAccess = this.getCustomerUserAccess();
  isSaving = false;
  customer: ICustomer | null = null;
  customerStateValues = Object.keys(CustomerState);
  countries: ICountry[] = [];
  contacts: IContact[] = [];

  agenciesSharedCollection: IAgency[] = [];

  editForm: CustomerFormGroup = this.customerFormService.createCustomerFormGroup(undefined, this.getCustomerUserAccess());

  constructor(
    protected customerService: CustomerService,
    protected customerFormService: CustomerFormService,
    protected agencyService: AgencyService,
    protected countryService: CountryService,
    protected activatedRoute: ActivatedRoute,
    protected contactService: ContactService,
    protected modalService: NgbModal,
  ) {}

  compareAgency = (o1: IAgency | null, o2: IAgency | null): boolean => this.agencyService.compareAgency(o1, o2);

  ngOnInit(): void {
    this.activatedRoute.data.subscribe(({ customer }) => {
      this.customer = customer;
      if (customer) {
        this.updateForm(customer);
        this.loadContacts();
      } else {
        this.agencyService.current().subscribe(response => {
          const agency = response.body;
          this.editForm.get('agency')?.setValue(agency);
          const vatRate = response.body?.vatRate;
          this.editForm.get('vatRate')?.setValue(vatRate);
          this.editForm.get('country')?.setValue('LU');
          this.editForm.get('state')?.setValue(CustomerState.NEW);
        });
      }

      this.loadRelationshipsOptions();
    });
    this.generateCodeOnChange();
    this.countryService
      .query({ size: 1000, sort: ['name,asc'] })
      .pipe(map(res => res.body ?? []))
      .subscribe(countries => (this.countries = countries));
  }

  previousState(): void {
    window.history.back();
  }

  save(): void {
    this.isSaving = true;
    const customer = this.customerFormService.getCustomer(this.editForm);
    if (customer.id !== null) {
      this.subscribeToSaveResponse(this.customerService.update(customer));
    } else {
      this.subscribeToSaveResponse(this.customerService.create(customer));
    }
  }

  /** Replaces the license with a new one based on the current customer code. */
  generateLicense(): void {
    const { code, license } = this.editForm.controls;
    license.setValue(generateLicense(code.value?.trim() ?? ''));
    license.markAsDirty();
  }

  /** Opens the contacts popup. Contacts are saved from there directly, independently of this form. */
  manageContacts(): void {
    if (!this.customer) {
      return;
    }
    const modalRef = this.modalService.open(CustomerContactsDialogComponent, {
      size: 'xl',
      backdrop: 'static',
      keyboard: false,
      scrollable: true,
    });
    modalRef.componentInstance.customer = this.customer;
    modalRef.componentInstance.countries = this.countries;
    modalRef.hidden.subscribe(() => this.loadContacts());
  }

  agencyControl(): FormControl<IAgency | string | null> {
    return this.editForm.get('agency') as FormControl<IAgency | string | null>;
  }

  /**
   * Regenerates the code of a new customer when its country or name changes, then replaces it with a numbered variant
   * if another customer already uses it. A saved customer keeps its code.
   */
  protected generateCodeOnChange(): void {
    const { code, name, country } = this.editForm.controls;
    merge(name.valueChanges, country.valueChanges)
      .pipe(
        filter(() => !this.customer),
        map(() => generateCustomerCode(country.value, name.value)),
        tap(generated => code.setValue(generated)),
        debounceTime(CODE_CHECK_DELAY),
        switchMap(generated =>
          generated
            ? this.customerService.getAvailableCode(generated).pipe(
                map(available => ({ generated, available })),
                catchError(() => EMPTY),
              )
            : EMPTY,
        ),
      )
      .subscribe(({ generated, available }) => {
        // keep what the user typed in the code field in the meantime
        if (code.value === generated) {
          code.setValue(available);
        }
      });
  }

  protected loadContacts(): void {
    if (this.customer && this.ua.contacts.visible) {
      this.contactService.query({ customerId: this.customer.id }).subscribe(res => (this.contacts = res.body ?? []));
    }
  }

  protected subscribeToSaveResponse(result: Observable<HttpResponse<ICustomer>>): void {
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

  protected updateForm(customer: ICustomer): void {
    this.customer = customer;
    this.customerFormService.resetForm(this.editForm, customer);

    this.agenciesSharedCollection = this.agencyService.addAgencyToCollectionIfMissing<IAgency>(
      this.agenciesSharedCollection,
      customer.agency,
    );
  }

  protected loadRelationshipsOptions(): void {
    this.agencyService
      .query()
      .pipe(map((res: HttpResponse<IAgency[]>) => res.body ?? []))
      .pipe(map((agencies: IAgency[]) => this.agencyService.addAgencyToCollectionIfMissing<IAgency>(agencies, this.customer?.agency)))
      .subscribe((agencies: IAgency[]) => (this.agenciesSharedCollection = agencies));
  }

  protected getCustomerUserAccess(): CustomerAccess {
    return CUSTOMER_USER_ACCESS;
  }
}
