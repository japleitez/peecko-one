import { TestBed } from '@angular/core/testing';
import dayjs from 'dayjs/esm';

import { sampleWithRequiredData, sampleWithNewData } from '../aps-plan.test-samples';

import { ApsPlanFormService } from './aps-plan-form.service';

describe('ApsPlan Form Service', () => {
  let service: ApsPlanFormService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ApsPlanFormService);
  });

  describe('Service methods', () => {
    describe('createApsPlanFormGroup', () => {
      it('should create a new form with FormControl', () => {
        const formGroup = service.createApsPlanFormGroup();

        expect(formGroup.controls).toEqual(
          expect.objectContaining({
            id: expect.any(Object),
            contract: expect.any(Object),
            pricing: expect.any(Object),
            state: expect.any(Object),
            license: expect.any(Object),
            starts: expect.any(Object),
            ends: expect.any(Object),
            unitPrice: expect.any(Object),
            notes: expect.any(Object),
            created: expect.any(Object),
            updated: expect.any(Object),
            customer: expect.any(Object),
          }),
        );
      });

      it('passing IApsPlan should create a new form with FormGroup', () => {
        const formGroup = service.createApsPlanFormGroup(sampleWithRequiredData);

        expect(formGroup.controls).toEqual(
          expect.objectContaining({
            id: expect.any(Object),
            contract: expect.any(Object),
            pricing: expect.any(Object),
            state: expect.any(Object),
            license: expect.any(Object),
            starts: expect.any(Object),
            ends: expect.any(Object),
            unitPrice: expect.any(Object),
            notes: expect.any(Object),
            created: expect.any(Object),
            updated: expect.any(Object),
            customer: expect.any(Object),
          }),
        );
      });
    });

    describe('contract', () => {
      it('should stay read-only and not be required for new plans', () => {
        const formGroup = service.createApsPlanFormGroup();

        expect(formGroup.controls.contract.disabled).toBe(true);
        expect(formGroup.controls.contract.errors).toBeNull();
      });

      it('should stay read-only when an existing plan is loaded', () => {
        const formGroup = service.createApsPlanFormGroup();
        service.resetForm(formGroup, sampleWithRequiredData);

        expect(formGroup.controls.contract.disabled).toBe(true);
        expect(formGroup.getRawValue().contract).toEqual(sampleWithRequiredData.contract);
      });
    });

    describe('ends', () => {
      it('should only be required while the plan is closed', () => {
        const { state, ends } = service.createApsPlanFormGroup().controls;
        expect(ends.valid).toBe(true);

        state.setValue('CLOSED');
        expect(ends.hasError('required')).toBe(true);

        ends.setValue(dayjs('2026-12-31'));
        expect(ends.valid).toBe(true);

        ends.setValue(null);
        state.setValue('ACTIVE');
        expect(ends.valid).toBe(true);
      });

      it('should be validated when a closed plan is loaded', () => {
        const formGroup = service.createApsPlanFormGroup();
        service.resetForm(formGroup, { ...sampleWithRequiredData, state: 'CLOSED', ends: null });
        expect(formGroup.controls.ends.hasError('required')).toBe(true);

        expect(service.createApsPlanFormGroup(sampleWithNewData).controls.ends.hasError('required')).toBe(true);
      });
    });

    describe('getApsPlan', () => {
      it('should return NewApsPlan for default ApsPlan initial value', () => {
        const formGroup = service.createApsPlanFormGroup(sampleWithNewData);

        const apsPlan = service.getApsPlan(formGroup) as any;

        expect(apsPlan).toMatchObject(sampleWithNewData);
      });

      it('should return NewApsPlan for empty ApsPlan initial value', () => {
        const formGroup = service.createApsPlanFormGroup();

        const apsPlan = service.getApsPlan(formGroup) as any;

        expect(apsPlan).toMatchObject({});
      });

      it('should return IApsPlan', () => {
        const formGroup = service.createApsPlanFormGroup(sampleWithRequiredData);

        const apsPlan = service.getApsPlan(formGroup) as any;

        expect(apsPlan).toMatchObject(sampleWithRequiredData);
      });
    });

    describe('resetForm', () => {
      it('passing IApsPlan should not enable id FormControl', () => {
        const formGroup = service.createApsPlanFormGroup();
        expect(formGroup.controls.id.disabled).toBe(true);

        service.resetForm(formGroup, sampleWithRequiredData);

        expect(formGroup.controls.id.disabled).toBe(true);
      });

      it('passing NewApsPlan should disable id FormControl', () => {
        const formGroup = service.createApsPlanFormGroup(sampleWithRequiredData);
        expect(formGroup.controls.id.disabled).toBe(true);

        service.resetForm(formGroup, { id: null });

        expect(formGroup.controls.id.disabled).toBe(true);
      });
    });
  });
});
