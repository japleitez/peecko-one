import { TestBed } from '@angular/core/testing';
import dayjs from 'dayjs/esm';

import { sampleWithRequiredData, sampleWithNewData } from '../invoice.test-samples';

import { InvoiceFormService } from './invoice-form.service';

describe('Invoice Form Service', () => {
  let service: InvoiceFormService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(InvoiceFormService);
  });

  describe('Service methods', () => {
    describe('createInvoiceFormGroup', () => {
      it('should create a new form with FormControl', () => {
        const formGroup = service.createInvoiceFormGroup();

        expect(formGroup.controls).toEqual(
          expect.objectContaining({
            id: expect.any(Object),
            number: expect.any(Object),
            issued: expect.any(Object),
            dueDate: expect.any(Object),
            saleDate: expect.any(Object),
            subtotal: expect.any(Object),
            vat: expect.any(Object),
            total: expect.any(Object),
            paid: expect.any(Object),
            paidDate: expect.any(Object),
            diff: expect.any(Object),
            notes: expect.any(Object),
            apsOrder: expect.any(Object),
          }),
        );
      });

      it('passing IInvoice should create a new form with FormGroup', () => {
        const formGroup = service.createInvoiceFormGroup(sampleWithRequiredData);

        expect(formGroup.controls).toEqual(
          expect.objectContaining({
            id: expect.any(Object),
            number: expect.any(Object),
            issued: expect.any(Object),
            dueDate: expect.any(Object),
            saleDate: expect.any(Object),
            subtotal: expect.any(Object),
            vat: expect.any(Object),
            total: expect.any(Object),
            paid: expect.any(Object),
            paidDate: expect.any(Object),
            diff: expect.any(Object),
            notes: expect.any(Object),
            apsOrder: expect.any(Object),
          }),
        );
      });
    });

    describe('defaults', () => {
      afterEach(() => jest.useRealTimers());

      it.each([
        ['2026-01-31T10:00:00', '2026-02-14'],
        ['2026-12-25T10:00:00', '2027-01-14'],
      ])('should set the defaults of a new invoice created on %s', (now, dueDate) => {
        jest.useFakeTimers().setSystemTime(new Date(now));

        const value = service.createInvoiceFormGroup().getRawValue();

        expect(value).toMatchObject({ vat: 0, total: 0, paid: 0, diff: 0 });
        expect(value.issued).toBe(dayjs(now).format('YYYY-MM-DDTHH:mm'));
        expect(value.saleDate?.format('YYYY-MM-DD')).toBe(now.substring(0, 10));
        expect(value.dueDate?.format('YYYY-MM-DD')).toBe(dueDate);
      });

      it('should not apply the defaults to an existing invoice', () => {
        const formGroup = service.createInvoiceFormGroup();
        service.resetForm(formGroup, { ...sampleWithRequiredData, paid: null });

        expect(formGroup.getRawValue()).toMatchObject({
          dueDate: sampleWithRequiredData.dueDate,
          saleDate: sampleWithRequiredData.saleDate,
          vat: sampleWithRequiredData.vat,
          total: sampleWithRequiredData.total,
          paid: null,
        });
        expect(formGroup.getRawValue().diff ?? null).toBeNull();
      });
    });

    describe('getInvoice', () => {
      it('should return NewInvoice for default Invoice initial value', () => {
        const formGroup = service.createInvoiceFormGroup(sampleWithNewData);

        const invoice = service.getInvoice(formGroup) as any;

        expect(invoice).toMatchObject(sampleWithNewData);
      });

      it('should return NewInvoice for empty Invoice initial value', () => {
        const formGroup = service.createInvoiceFormGroup();

        const invoice = service.getInvoice(formGroup) as any;

        expect(invoice).toMatchObject({});
      });

      it('should return IInvoice', () => {
        const formGroup = service.createInvoiceFormGroup(sampleWithRequiredData);

        const invoice = service.getInvoice(formGroup) as any;

        expect(invoice).toMatchObject(sampleWithRequiredData);
      });
    });

    describe('resetForm', () => {
      it('passing IInvoice should not enable id FormControl', () => {
        const formGroup = service.createInvoiceFormGroup();
        expect(formGroup.controls.id.disabled).toBe(true);

        service.resetForm(formGroup, sampleWithRequiredData);

        expect(formGroup.controls.id.disabled).toBe(true);
      });

      it('passing NewInvoice should disable id FormControl', () => {
        const formGroup = service.createInvoiceFormGroup(sampleWithRequiredData);
        expect(formGroup.controls.id.disabled).toBe(true);

        service.resetForm(formGroup, { id: null });

        expect(formGroup.controls.id.disabled).toBe(true);
      });
    });
  });
});
