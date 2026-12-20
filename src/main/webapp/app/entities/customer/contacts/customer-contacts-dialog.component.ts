import { Component, OnInit } from '@angular/core';
import { HttpResponse } from '@angular/common/http';
import { ReactiveFormsModule } from '@angular/forms';
import { NgbActiveModal, NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { Observable } from 'rxjs';
import { filter, finalize } from 'rxjs/operators';

import SharedModule from 'app/shared/shared.module';
import { ITEM_DELETED_EVENT } from 'app/config/navigation.constants';
import { IContact, NewContact } from 'app/entities/contact/contact.model';
import { ContactDeleteDialogComponent } from 'app/entities/contact/delete/contact-delete-dialog.component';
import { ContactService } from 'app/entities/contact/service/contact.service';
import { ContactFormGroup, ContactFormService } from 'app/entities/contact/update/contact-form.service';
import { ICountry } from 'app/entities/country/country.model';
import { ContactType } from 'app/entities/enumerations/contact-type.model';
import { ICustomer } from '../customer.model';

/**
 * Popup to list, add, edit and delete the contacts of a saved customer.
 * Every change is saved right away through the contacts API.
 */
@Component({
  standalone: true,
  selector: 'jhi-customer-contacts-dialog',
  templateUrl: './customer-contacts-dialog.component.html',
  imports: [SharedModule, ReactiveFormsModule],
})
export class CustomerContactsDialogComponent implements OnInit {
  customer!: ICustomer;
  countries: ICountry[] = [];

  /** Undefined until loaded. */
  contacts?: IContact[];
  contactTypeValues = Object.keys(ContactType);
  isLoading = false;
  isSaving = false;

  /** Set while adding or editing a contact; the list is shown otherwise. */
  editForm: ContactFormGroup | null = null;
  editedContact: IContact | null = null;

  constructor(
    protected contactService: ContactService,
    protected contactFormService: ContactFormService,
    protected modalService: NgbModal,
    protected activeModal: NgbActiveModal,
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.contactService
      .query({ customerId: this.customer.id })
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe(res => (this.contacts = res.body ?? []));
  }

  add(): void {
    this.editedContact = null;
    this.editForm = this.contactFormService.createContactFormGroup();
  }

  edit(contact: IContact): void {
    this.editedContact = contact;
    this.editForm = this.contactFormService.createContactFormGroup(contact);
  }

  cancelEdit(): void {
    this.editForm = null;
    this.editedContact = null;
  }

  /** Invoices look up the one PRIMARY contact of a customer, so there can't be a second one. */
  isPrimaryTaken(): boolean {
    return (
      this.editForm?.controls.type.value === ContactType.PRIMARY &&
      !!this.contacts?.some(contact => contact.type === ContactType.PRIMARY && contact.id !== this.editedContact?.id)
    );
  }

  save(): void {
    if (!this.editForm || this.editForm.invalid || this.isSaving || this.isPrimaryTaken()) {
      return;
    }
    const contact: IContact | NewContact = {
      ...this.contactFormService.getContact(this.editForm),
      // the form only keeps minutes and these dates are managed by the server
      created: this.editedContact?.created,
      updated: this.editedContact?.updated,
      customer: { id: this.customer.id },
    };
    const request: Observable<HttpResponse<IContact>> =
      contact.id === null ? this.contactService.create(contact) : this.contactService.update(contact);
    this.isSaving = true;
    request.pipe(finalize(() => (this.isSaving = false))).subscribe(() => {
      this.cancelEdit();
      this.load();
    });
  }

  delete(contact: IContact): void {
    const modalRef = this.modalService.open(ContactDeleteDialogComponent, { size: 'lg', backdrop: 'static' });
    modalRef.componentInstance.contact = contact;
    modalRef.closed.pipe(filter(reason => reason === ITEM_DELETED_EVENT)).subscribe(() => this.load());
  }

  close(): void {
    this.activeModal.close();
  }
}
