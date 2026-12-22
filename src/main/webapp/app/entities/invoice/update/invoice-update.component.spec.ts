import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpResponse } from '@angular/common/http';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FormBuilder } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { of, Subject, from } from 'rxjs';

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
