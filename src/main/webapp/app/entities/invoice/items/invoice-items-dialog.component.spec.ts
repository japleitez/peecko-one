import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { FaIconLibrary } from '@fortawesome/angular-fontawesome';
import { NgbModal, NgbModalRef } from '@ng-bootstrap/ng-bootstrap';
import { Subject } from 'rxjs';

import { ITEM_DELETED_EVENT } from 'app/config/navigation.constants';
import { fontAwesomeIcons } from 'app/config/font-awesome-icons';
import { InvoiceItemsDialogComponent } from './invoice-items-dialog.component';

// Opens the real modal with its real template, as the invoice form does.
describe('Invoice Items Dialog Component', () => {
  let http: HttpTestingController;
  let modal: NgbModal;
  let modalRef: NgbModalRef;
  let comp: InvoiceItemsDialogComponent;

  const app = { id: 1, type: 'APP', description: 'App licenses', quantity: 10, unitPrice: 2.5, subtotal: 25 };
  const service = { id: 2, type: 'SRV', description: 'Setup', quantity: 1, unitPrice: 100, subtotal: 100 };

  const render = (): void => TestBed.inject(ApplicationRef).tick();
  const query = <T extends HTMLElement>(cy: string): T | null => document.querySelector<T>(`[data-cy="${cy}"]`);
  const click = (cy: string): void => {
    query(cy)!.click();
    render();
  };
  const flushList = (items: object[]): void => {
    const req = http.expectOne(r => r.method === 'GET' && r.url.endsWith('api/invoice-items'));
    expect(req.request.params.get('invoiceId')).toBe('77');
    req.flush(items);
    render();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule, InvoiceItemsDialogComponent] });
    TestBed.inject(FaIconLibrary).addIcons(...fontAwesomeIcons);
    http = TestBed.inject(HttpTestingController);
    modal = TestBed.inject(NgbModal);
    modalRef = modal.open(InvoiceItemsDialogComponent, { animation: false });
    comp = modalRef.componentInstance;
    comp.invoice = { id: 77, number: 'PCK202401001' };
    render();
    flushList([app, service]);
  });

  afterEach(() => {
    modal.dismissAll();
    http.verify();
  });

  it('lists the items of the invoice', () => {
    expect(document.querySelectorAll('[data-cy="itemRow"]')).toHaveLength(2);
    expect(query('invoiceItemsDialogHeading')!.textContent).toContain('PCK202401001');
    expect(comp.changed).toBe(false);
  });

  it('creates an item for the invoice, computing its subtotal, and reloads the list', () => {
    click('addItem');
    comp.editForm!.patchValue({ description: 'Training', quantity: 3, unitPrice: 12.5 });
    render();
    expect(comp.editForm!.controls.subtotal.value).toBe(37.5);
    click('saveItem');

    const req = http.expectOne(r => r.method === 'POST');
    expect(req.request.body).toMatchObject({
      id: null,
      type: 'APP',
      description: 'Training',
      quantity: 3,
      unitPrice: 12.5,
      subtotal: 37.5,
      invoice: { id: 77 },
    });
    req.flush({ id: 3 });
    flushList([app, service, { id: 3, type: 'APP', description: 'Training', quantity: 3, unitPrice: 12.5, subtotal: 37.5 }]);

    expect(document.querySelectorAll('[data-cy="itemRow"]')).toHaveLength(3);
    expect(comp.changed).toBe(true);
  });

  it('updates an item', () => {
    click('editItem');
    comp.editForm!.patchValue({ quantity: 20 });
    render();
    click('saveItem');

    const req = http.expectOne(r => r.method === 'PUT' && r.url.endsWith('api/invoice-items/1'));
    expect(req.request.body).toMatchObject({ id: 1, quantity: 20, subtotal: 50, invoice: { id: 77 } });
    req.flush({ ...app, quantity: 20, subtotal: 50 });
    flushList([{ ...app, quantity: 20, subtotal: 50 }, service]);
    expect(comp.changed).toBe(true);
  });

  it('does not save an item without a description', () => {
    click('addItem');
    expect(query<HTMLButtonElement>('saveItem')!.disabled).toBe(true);
    comp.save();
    http.expectNone(r => r.method === 'POST');
  });

  it('keeps the entered data when saving fails', () => {
    jest.useFakeTimers(); // rxjs rethrows the unhandled error in a timer
    const failure = new Subject<any>();
    click('addItem');
    comp.editForm!.patchValue({ description: 'Training' });
    jest.spyOn(comp['invoiceItemService'], 'create').mockReturnValue(failure);
    comp.save();
    expect(comp.isSaving).toBe(true);
    failure.error('failed');

    expect(comp.isSaving).toBe(false);
    expect(comp.editForm!.value.description).toBe('Training');
    expect(comp.changed).toBe(false);
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('reloads the list after an item was deleted', () => {
    const closed = new Subject<string>();
    const componentInstance: any = {};
    jest.spyOn(modal, 'open').mockReturnValue({ componentInstance, closed } as any);
    click('deleteItem');
    expect(componentInstance.invoiceItem.id).toBe(1);
    closed.next(ITEM_DELETED_EVENT);
    flushList([service]);
    expect(document.querySelectorAll('[data-cy="itemRow"]')).toHaveLength(1);
    expect(comp.changed).toBe(true);
  });
});
