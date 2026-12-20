import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { FaIconLibrary } from '@fortawesome/angular-fontawesome';
import { NgbModal, NgbModalRef } from '@ng-bootstrap/ng-bootstrap';
import { Subject } from 'rxjs';

import { ApplicationRef } from '@angular/core';
import { ITEM_DELETED_EVENT } from 'app/config/navigation.constants';
import { fontAwesomeIcons } from 'app/config/font-awesome-icons';
import { CustomerContactsDialogComponent } from './customer-contacts-dialog.component';

// Opens the real modal with its real template, as the customer form does.
describe('Customer Contacts Dialog Component', () => {
  let http: HttpTestingController;
  let modal: NgbModal;
  let modalRef: NgbModalRef;
  let comp: CustomerContactsDialogComponent;

  const primary = { id: 1, type: 'PRIMARY', name: 'Ann', created: '2024-01-02T03:04:05.678Z' };
  const other = { id: 2, type: 'OTHER', name: 'Bob' };

  const render = (): void => TestBed.inject(ApplicationRef).tick();
  const query = <T extends HTMLElement>(cy: string): T | null => document.querySelector<T>(`[data-cy="${cy}"]`);
  const click = (cy: string): void => {
    query(cy)!.click();
    render();
  };
  const flushList = (contacts: object[]): void => {
    const req = http.expectOne(r => r.method === 'GET' && r.url.endsWith('api/contacts'));
    expect(req.request.params.get('customerId')).toBe('123');
    req.flush(contacts);
    render();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule, CustomerContactsDialogComponent] });
    TestBed.inject(FaIconLibrary).addIcons(...fontAwesomeIcons);
    http = TestBed.inject(HttpTestingController);
    modal = TestBed.inject(NgbModal);
    modalRef = modal.open(CustomerContactsDialogComponent, { animation: false });
    comp = modalRef.componentInstance;
    comp.customer = { id: 123, name: 'Acme' };
    render();
    flushList([primary, other]);
  });

  afterEach(() => {
    modal.dismissAll();
    http.verify();
  });

  it('lists the contacts of the customer', () => {
    expect(document.querySelectorAll('[data-cy="contactRow"]')).toHaveLength(2);
    expect(query('customerContactsDialogHeading')!.textContent).toContain('Acme');
  });

  it('creates a contact for the customer and reloads the list', () => {
    click('addContact');
    expect(query<HTMLButtonElement>('saveContact')!.disabled).toBe(true);
    comp.editForm!.patchValue({ name: 'Cleo', type: 'PAYMENT' });
    render();
    click('saveContact');

    const req = http.expectOne(r => r.method === 'POST');
    expect(req.request.body).toMatchObject({ id: null, name: 'Cleo', type: 'PAYMENT', customer: { id: 123 } });
    req.flush({ id: 3 });
    flushList([primary, other, { id: 3, name: 'Cleo', type: 'PAYMENT' }]);

    expect(document.querySelectorAll('[data-cy="contactRow"]')).toHaveLength(3);
  });

  it('updates a contact without changing its creation date', () => {
    click('editContact');
    comp.editForm!.patchValue({ name: 'Anna' });
    render();
    click('saveContact');

    const req = http.expectOne(r => r.method === 'PUT' && r.url.endsWith('api/contacts/1'));
    expect(req.request.body).toMatchObject({ id: 1, name: 'Anna', created: primary.created, customer: { id: 123 } });
    req.flush(primary);
    flushList([primary, other]);
  });

  it('does not allow a second PRIMARY contact', () => {
    click('addContact');
    comp.editForm!.patchValue({ name: 'Cleo', type: 'PRIMARY' });
    render();

    expect(query('primaryTaken')).not.toBeNull();
    expect(query<HTMLButtonElement>('saveContact')!.disabled).toBe(true);
    comp.save();
    http.expectNone(r => r.method === 'POST');
  });

  it('keeps the entered data when saving fails', () => {
    jest.useFakeTimers(); // rxjs rethrows the unhandled error in a timer
    const failure = new Subject<any>();
    click('addContact');
    comp.editForm!.patchValue({ name: 'Cleo', type: 'OTHER' });
    jest.spyOn(comp['contactService'], 'create').mockReturnValue(failure);
    comp.save();
    expect(comp.isSaving).toBe(true);
    failure.error('failed');

    expect(comp.isSaving).toBe(false);
    expect(comp.editForm!.value.name).toBe('Cleo');
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('reloads the list after a contact was deleted', () => {
    const closed = new Subject<string>();
    const componentInstance: any = {};
    jest.spyOn(modal, 'open').mockReturnValue({ componentInstance, closed } as any);
    click('deleteContact');
    expect(componentInstance.contact.id).toBe(1);
    closed.next(ITEM_DELETED_EVENT);
    flushList([other]);
    expect(document.querySelectorAll('[data-cy="contactRow"]')).toHaveLength(1);
  });
});
