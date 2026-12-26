import { Component, OnInit } from '@angular/core';
import { HttpResponse } from '@angular/common/http';
import { ReactiveFormsModule } from '@angular/forms';
import { NgbActiveModal, NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { merge, Observable } from 'rxjs';
import { filter, finalize } from 'rxjs/operators';

import SharedModule from 'app/shared/shared.module';
import { ITEM_DELETED_EVENT } from 'app/config/navigation.constants';
import { ProductType } from 'app/entities/enumerations/product-type.model';
import { IInvoiceItem, NewInvoiceItem } from 'app/entities/invoice-item/invoice-item.model';
import { InvoiceItemDeleteDialogComponent } from 'app/entities/invoice-item/delete/invoice-item-delete-dialog.component';
import { InvoiceItemService } from 'app/entities/invoice-item/service/invoice-item.service';
import { InvoiceItemFormGroup, InvoiceItemFormService } from 'app/entities/invoice-item/update/invoice-item-form.service';
import { IInvoice } from '../invoice.model';

/**
 * Popup to list, add, edit and delete the items of a saved invoice.
 * Every change is saved right away through the invoice items API.
 */
@Component({
  standalone: true,
  selector: 'jhi-invoice-items-dialog',
  templateUrl: './invoice-items-dialog.component.html',
  imports: [SharedModule, ReactiveFormsModule],
})
export class InvoiceItemsDialogComponent implements OnInit {
  invoice!: IInvoice;

  /** Undefined until loaded. */
  items?: IInvoiceItem[];
  productTypeValues = Object.keys(ProductType);
  isLoading = false;
  isSaving = false;
  /** True once an item was saved or deleted, so the invoice form knows to refresh. */
  changed = false;

  /** Set while adding or editing an item; the list is shown otherwise. */
  editForm: InvoiceItemFormGroup | null = null;
  editedItem: IInvoiceItem | null = null;

  constructor(
    protected invoiceItemService: InvoiceItemService,
    protected invoiceItemFormService: InvoiceItemFormService,
    protected modalService: NgbModal,
    protected activeModal: NgbActiveModal,
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.invoiceItemService
      .query({ invoiceId: this.invoice.id })
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe(res => (this.items = res.body ?? []));
  }

  add(): void {
    this.editedItem = null;
    this.openForm(
      this.invoiceItemFormService.createInvoiceItemFormGroup({ id: null, type: 'APP', quantity: 1, unitPrice: 0, subtotal: 0 }),
    );
  }

  edit(item: IInvoiceItem): void {
    this.editedItem = item;
    this.openForm(this.invoiceItemFormService.createInvoiceItemFormGroup(item));
  }

  cancelEdit(): void {
    this.editForm = null;
    this.editedItem = null;
  }

  save(): void {
    if (!this.editForm || this.editForm.invalid || this.isSaving) {
      return;
    }
    const item: IInvoiceItem | NewInvoiceItem = {
      ...this.invoiceItemFormService.getInvoiceItem(this.editForm),
      invoice: { id: this.invoice.id },
    };
    const request: Observable<HttpResponse<IInvoiceItem>> =
      item.id === null ? this.invoiceItemService.create(item) : this.invoiceItemService.update(item);
    this.isSaving = true;
    request.pipe(finalize(() => (this.isSaving = false))).subscribe(() => {
      this.changed = true;
      this.cancelEdit();
      this.load();
    });
  }

  delete(item: IInvoiceItem): void {
    const modalRef = this.modalService.open(InvoiceItemDeleteDialogComponent, { size: 'lg', backdrop: 'static' });
    modalRef.componentInstance.invoiceItem = item;
    modalRef.closed.pipe(filter(reason => reason === ITEM_DELETED_EVENT)).subscribe(() => {
      this.changed = true;
      this.load();
    });
  }

  close(): void {
    this.activeModal.close();
  }

  /** The subtotal is always quantity × unit price, so it is computed rather than typed. */
  private openForm(form: InvoiceItemFormGroup): void {
    const { quantity, unitPrice, subtotal } = form.controls;
    merge(quantity.valueChanges, unitPrice.valueChanges).subscribe(() =>
      subtotal.setValue(Math.round((quantity.value ?? 0) * (unitPrice.value ?? 0) * 100) / 100),
    );
    this.editForm = form;
  }
}
