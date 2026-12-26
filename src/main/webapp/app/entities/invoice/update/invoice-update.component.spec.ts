import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpResponse } from '@angular/common/http';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { FormBuilder } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, Subject, from, throwError } from 'rxjs';

import { FaIconLibrary } from '@fortawesome/angular-fontawesome';
import { fontAwesomeIcons } from 'app/config/font-awesome-icons';
import { IApsOrder } from 'app/entities/aps-order/aps-order.model';
import { ApsOrderService } from 'app/entities/aps-order/service/aps-order.service';
import { InvoiceService } from '../service/invoice.service';
import { IInvoice } from '../invoice.model';
import { InvoiceFormService } from './invoice-form.service';
import { InvoiceItemsDialogComponent } from '../items/invoice-items-dialog.component';

import { InvoiceUpdateComponent } from './invoice-update.component';

describe('Invoice Management Update Component', () => {
  let comp: InvoiceUpdateComponent;
  let fixture: ComponentFixture<InvoiceUpdateComponent>;
  let activatedRoute: ActivatedRoute;
  let invoiceFormService: InvoiceFormService;
  let invoiceService: InvoiceService;
  let apsOrderService: ApsOrderService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, RouterTestingModule.withRoutes([]), InvoiceUpdateComponent],
      providers: [
        FormBuilder,
        {
          provide: ActivatedRoute,
          useValue: {
            params: from([{}]),
          },
        },
      ],
    })
      .overrideTemplate(InvoiceUpdateComponent, '')
      .compileComponents();

    fixture = TestBed.createComponent(InvoiceUpdateComponent);
    activatedRoute = TestBed.inject(ActivatedRoute);
    invoiceFormService = TestBed.inject(InvoiceFormService);
    invoiceService = TestBed.inject(InvoiceService);
    apsOrderService = TestBed.inject(ApsOrderService);

    comp = fixture.componentInstance;
  });

  describe('ngOnInit', () => {
    it('Should update editForm', () => {
      const invoice: IInvoice = { id: 456 };
      const apsOrder: IApsOrder = { id: 3857 };
      invoice.apsOrder = apsOrder;

      activatedRoute.data = of({ invoice });
      comp.ngOnInit();

      expect(comp.apsOrdersSharedCollection).toContain(apsOrder);
      expect(comp.invoice).toEqual(invoice);
    });
  });

  describe('order selection of a new invoice', () => {
    const customer = { id: 1, name: 'Acme', vatRate: 17 };
    const otherCustomer = { id: 2, name: 'Other', vatRate: 3 };
    const planA = { id: 10, contract: 'A' };
    const planB = { id: 11, contract: 'B' };
    let plans: jest.SpyInstance;
    let orders: jest.SpyInstance;

    const respond = (body: any): any => of(new HttpResponse({ body }));

    beforeEach(() => {
      plans = jest.spyOn(comp['apsPlanService'], 'query').mockReturnValue(respond([planA]));
      orders = jest.spyOn(apsOrderService, 'queryInfo').mockReturnValue(respond([{ id: 100, period: 202601, plnId: 10 }]));
      activatedRoute.data = of({ invoice: null });
      comp.ngOnInit();
    });

    it('should select the only plan and the only order, and set the VAT rate of the customer', () => {
      expect(comp.editForm.controls.apsOrder.valid).toBe(false);

      comp.customerControl.setValue(customer);

      expect(plans).toHaveBeenCalledWith(expect.objectContaining({ customerId: 1, state: 'ACTIVE' }));
      expect(orders).toHaveBeenCalledWith({ apsPlanId: 10, notInvoiced: true });
      expect(comp.apsPlanControl.value).toBe(planA);
      expect(comp.editForm.getRawValue()).toMatchObject({ vatRate: 17, apsOrder: { id: 100, period: 202601 } });
      expect(comp.editForm.controls.apsOrder.valid).toBe(true);
    });

    it('should let the user choose between several plans and orders', () => {
      plans.mockReturnValue(respond([planA, planB]));
      orders.mockReturnValue(
        respond([
          { id: 100, period: 202512 },
          { id: 101, period: 202601 },
        ]),
      );

      comp.customerControl.setValue(customer);
      expect(comp.apsPlanControl.value).toBeNull();
      expect(orders).not.toHaveBeenCalled();

      comp.apsPlanControl.setValue(planB);
      expect(comp.apsOrders?.map(order => order.period)).toEqual([202601, 202512]);
      expect(comp.editForm.controls.apsOrder.value).toBeNull();
      expect(comp.editForm.controls.apsOrder.valid).toBe(false);
    });

    it('should reset the plan and the order when the customer changes', () => {
      comp.customerControl.setValue(customer);
      plans.mockReturnValue(respond([]));
      comp.customerControl.setValue(otherCustomer);

      expect(comp.apsPlans).toEqual([]);
      expect(comp.apsPlanControl.value).toBeNull();
      expect(comp.apsOrders).toBeUndefined();
      expect(comp.editForm.getRawValue()).toMatchObject({ vatRate: 3, apsOrder: null });
    });

    it('should reset the plan and the order while the customer text is edited', () => {
      comp.customerControl.setValue(customer);
      comp.customerControl.setValue('Acm');

      expect(comp.apsPlanControl.value).toBeNull();
      expect(comp.editForm.controls.apsOrder.value).toBeNull();
    });

    it('should ignore the plans of a customer that is no longer selected', () => {
      const slow = new Subject<any>();
      plans.mockReturnValueOnce(slow).mockReturnValueOnce(respond([planA, planB]));
      comp.customerControl.setValue(customer);
      comp.customerControl.setValue(otherCustomer);
      slow.next(new HttpResponse({ body: [planA] }));

      expect(comp.apsPlans).toEqual([planA, planB]);
      expect(comp.apsPlanControl.value).toBeNull();
    });

    it('should keep working after a failed request', () => {
      plans.mockReturnValueOnce(throwError(() => new Error('failed')));
      comp.customerControl.setValue(customer);
      comp.customerControl.setValue(otherCustomer);

      expect(comp.apsPlanControl.value).toBe(planA);
    });
  });

  it('should not touch the order nor load options when editing', () => {
    const query = jest.spyOn(comp['apsPlanService'], 'query');
    activatedRoute.data = of({ invoice: { id: 456, vatRate: 20, apsOrder: { id: 3857 } } });
    comp.ngOnInit();
    comp.customerControl.setValue({ id: 1, vatRate: 17 });

    expect(query).not.toHaveBeenCalled();
    expect(comp.editForm.controls.apsOrder.disabled).toBe(true);
    expect(comp.editForm.getRawValue()).toMatchObject({ vatRate: 20, apsOrder: { id: 3857 } });
  });

  describe('manageItems', () => {
    let hidden: Subject<void>;
    let dialog: { invoice?: IInvoice; changed: boolean };

    beforeEach(() => {
      hidden = new Subject<void>();
      dialog = { changed: false };
      // the component's NgbModal comes from its own imports, not the root injector
      jest.spyOn(comp['modalService'], 'open').mockReturnValue({ componentInstance: dialog, hidden } as any);
      activatedRoute.data = of({ invoice: { id: 456, vatRate: 20, invoiceItems: [{ id: 1, subtotal: 10 }] } });
      comp.ngOnInit();
    });

    it('Should open the items popup for the invoice', () => {
      comp.manageItems();

      expect(comp['modalService'].open).toHaveBeenCalledWith(InvoiceItemsDialogComponent, expect.anything());
      expect(dialog.invoice?.id).toBe(456);
    });

    it('Should reload the items and recalculate the totals when the popup changed them', () => {
      const invoiceItemService = comp['invoiceItemService'];
      jest.spyOn(invoiceItemService, 'query').mockReturnValue(
        of(
          new HttpResponse({
            body: [
              { id: 1, subtotal: 10 },
              { id: 2, subtotal: 40 },
            ],
          }),
        ),
      );
      comp.manageItems();
      dialog.changed = true;
      hidden.next();

      expect(invoiceItemService.query).toHaveBeenCalledWith({ invoiceId: 456 });
      expect(comp.invoiceItems).toHaveLength(2);
      expect(comp.editForm.getRawValue()).toMatchObject({ subtotal: 50, vat: 10, total: 60 });
    });

    it('Should leave the items and totals alone when nothing changed in the popup', () => {
      const invoiceItemService = comp['invoiceItemService'];
      jest.spyOn(invoiceItemService, 'query');
      comp.manageItems();
      hidden.next();

      expect(invoiceItemService.query).not.toHaveBeenCalled();
      expect(comp.invoiceItems).toHaveLength(1);
    });
  });

  describe('save', () => {
    it('Should call update service on save for existing entity', () => {
      // GIVEN
      const saveSubject = new Subject<HttpResponse<IInvoice>>();
      const invoice = { id: 123 };
      jest.spyOn(invoiceFormService, 'getInvoice').mockReturnValue(invoice);
      jest.spyOn(invoiceService, 'partialUpdate').mockReturnValue(saveSubject);
      jest.spyOn(comp, 'previousState');
      activatedRoute.data = of({ invoice });
      comp.ngOnInit();

      // WHEN
      comp.save();
      expect(comp.isSaving).toEqual(true);
      saveSubject.next(new HttpResponse({ body: invoice }));
      saveSubject.complete();

      // THEN
      expect(invoiceFormService.getInvoice).toHaveBeenCalled();
      expect(comp.previousState).toHaveBeenCalled();
      expect(invoiceService.partialUpdate).toHaveBeenCalledWith(expect.objectContaining(invoice));
      expect(comp.isSaving).toEqual(false);
    });

    it('Should call create service on save for new entity', () => {
      // GIVEN
      const saveSubject = new Subject<HttpResponse<IInvoice>>();
      const invoice = { id: 123 };
      jest.spyOn(invoiceFormService, 'getInvoice').mockReturnValue({ id: null });
      jest.spyOn(invoiceService, 'create').mockReturnValue(saveSubject);
      jest.spyOn(comp, 'previousState');
      activatedRoute.data = of({ invoice: null });
      comp.ngOnInit();

      // WHEN
      comp.save();
      expect(comp.isSaving).toEqual(true);
      saveSubject.next(new HttpResponse({ body: invoice }));
      saveSubject.complete();

      // THEN
      expect(invoiceFormService.getInvoice).toHaveBeenCalled();
      expect(invoiceService.create).toHaveBeenCalled();
      expect(comp.isSaving).toEqual(false);
      expect(comp.previousState).toHaveBeenCalled();
    });

    it('Should set isSaving to false on error', () => {
      // GIVEN
      const saveSubject = new Subject<HttpResponse<IInvoice>>();
      const invoice = { id: 123 };
      jest.spyOn(invoiceService, 'partialUpdate').mockReturnValue(saveSubject);
      jest.spyOn(comp, 'previousState');
      activatedRoute.data = of({ invoice });
      comp.ngOnInit();

      // WHEN
      comp.save();
      expect(comp.isSaving).toEqual(true);
      saveSubject.error('This is an error!');

      // THEN
      expect(invoiceService.partialUpdate).toHaveBeenCalled();
      expect(comp.isSaving).toEqual(false);
      expect(comp.previousState).not.toHaveBeenCalled();
    });
  });

  describe('Compare relationships', () => {
    describe('compareApsOrder', () => {
      it('Should forward to apsOrderService', () => {
        const entity = { id: 123 };
        const entity2 = { id: 456 };
        jest.spyOn(apsOrderService, 'compareApsOrder');
        comp.compareApsOrder(entity, entity2);
        expect(apsOrderService.compareApsOrder).toHaveBeenCalledWith(entity, entity2);
      });
    });
  });
});

describe('Invoice Update Component template', () => {
  function render(invoice: IInvoice | null): { fixture: ComponentFixture<InvoiceUpdateComponent>; http: HttpTestingController } {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, NoopAnimationsModule, RouterTestingModule.withRoutes([]), InvoiceUpdateComponent],
      providers: [{ provide: ActivatedRoute, useValue: { data: of({ invoice }) } }],
    });
    TestBed.inject(FaIconLibrary).addIcons(...fontAwesomeIcons);
    const fixture = TestBed.createComponent(InvoiceUpdateComponent);
    fixture.detectChanges();
    return { fixture, http: TestBed.inject(HttpTestingController) };
  }

  const input = (fixture: ComponentFixture<unknown>, id: string): HTMLInputElement | null =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#' + id);

  it('should show the single plan and order of the selected customer', async () => {
    const { fixture, http } = render(null);
    http.expectOne(req => req.url.endsWith('api/customers/active')).flush([{ id: 1, name: 'Acme', vatRate: 17 }]);
    fixture.detectChanges();

    const customer = input(fixture, 'field_customerSelect')!;
    customer.value = 'acme';
    customer.dispatchEvent(new Event('input'));
    customer.dispatchEvent(new Event('blur'));
    fixture.componentInstance.customerControl.setValue({ id: 1, name: 'Acme', vatRate: 17 });
    http.expectOne(req => req.url.endsWith('api/aps-plans')).flush([{ id: 10, contract: 'ACME202601' }]);
    http.expectOne(req => req.url.endsWith('api/aps-orders/info')).flush([{ id: 100, period: 202601 }]);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(input(fixture, 'field_apsPlanSelect')!.value).toBe('ACME202601');
    expect(input(fixture, 'field_apsOrderSelect')!.value).toBe('202601');
    expect(input(fixture, 'field_vatRate')!.value).toBe('17');
  });

  it('should not show the selection fields when editing', () => {
    const { fixture } = render({ id: 456, number: 'X', apsOrder: { id: 3857 } });

    expect(input(fixture, 'field_customerSelect')).toBeNull();
    expect(input(fixture, 'field_apsOrderSelect')).toBeNull();
    expect(input(fixture, 'field_number')!.value).toBe('X');
  });
});
