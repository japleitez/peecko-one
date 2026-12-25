import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpResponse } from '@angular/common/http';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FormBuilder } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { of, Subject, from, throwError } from 'rxjs';

import { IApsPlan } from 'app/entities/aps-plan/aps-plan.model';
import { ApsPlanService } from 'app/entities/aps-plan/service/aps-plan.service';
import { ApsOrderService } from '../service/aps-order.service';
import { IApsOrder } from '../aps-order.model';
import { ApsOrderFormService } from './aps-order-form.service';

import { ApsOrderUpdateComponent } from './aps-order-update.component';

describe('ApsOrder Management Update Component', () => {
  let comp: ApsOrderUpdateComponent;
  let fixture: ComponentFixture<ApsOrderUpdateComponent>;
  let activatedRoute: ActivatedRoute;
  let apsOrderFormService: ApsOrderFormService;
  let apsOrderService: ApsOrderService;
  let apsPlanService: ApsPlanService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, RouterTestingModule.withRoutes([]), ApsOrderUpdateComponent],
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
      .overrideTemplate(ApsOrderUpdateComponent, '')
      .compileComponents();

    fixture = TestBed.createComponent(ApsOrderUpdateComponent);
    activatedRoute = TestBed.inject(ActivatedRoute);
    apsOrderFormService = TestBed.inject(ApsOrderFormService);
    apsOrderService = TestBed.inject(ApsOrderService);
    apsPlanService = TestBed.inject(ApsPlanService);

    comp = fixture.componentInstance;
  });

  describe('ngOnInit', () => {
    it('Should update editForm', () => {
      const apsOrder: IApsOrder = { id: 456 };
      const apsPlan: IApsPlan = { id: 2854 };
      apsOrder.apsPlan = apsPlan;

      activatedRoute.data = of({ apsOrder });
      comp.ngOnInit();

      expect(comp.editForm.getRawValue().apsPlan).toEqual(apsPlan);
      expect(comp.apsOrder).toEqual(apsOrder);
    });
  });

  describe('new order', () => {
    const customer = { id: 1, name: 'Acme', vatRate: 17 };
    const plan = { id: 10, contract: 'A', license: 'LIC', unitPrice: 5 };
    let plans: jest.SpyInstance;
    let nextPeriod: jest.SpyInstance;

    const respond = (body: any): any => of(new HttpResponse({ body }));

    beforeEach(() => {
      plans = jest.spyOn(apsPlanService, 'query').mockReturnValue(respond([plan]));
      nextPeriod = jest.spyOn(apsOrderService, 'nextPeriod').mockReturnValue(of(202701));
      activatedRoute.data = of({ apsOrder: null });
      comp.ngOnInit();
    });

    it('should require a plan', () => {
      expect(comp.editForm.controls.apsPlan.hasError('required')).toBe(true);
      expect(comp.editForm.valid).toBe(false);
    });

    it('should select the only active plan and fill in the values of the customer and plan', () => {
      comp.customerControl.setValue(customer);

      expect(plans).toHaveBeenCalledWith(expect.objectContaining({ customerId: 1, state: 'ACTIVE' }));
      expect(comp.editForm.getRawValue()).toMatchObject({ apsPlan: plan, license: 'LIC', unitPrice: 5, vatRate: 17, numberOfUsers: 0 });
      expect(comp.editForm.valid).toBe(true);
    });

    it('should reset the plan when the customer changes', () => {
      comp.customerControl.setValue(customer);
      plans.mockReturnValue(respond([plan, { id: 11, contract: 'B' }]));
      comp.customerControl.setValue({ id: 2, name: 'Other', vatRate: 3 });

      expect(comp.apsPlans).toHaveLength(2);
      expect(comp.editForm.getRawValue()).toMatchObject({ apsPlan: null, license: null, unitPrice: null, vatRate: 3 });
    });

    it('should take the period from the selected plan', () => {
      const { period, vatRate } = comp.editForm.controls;
      expect(comp['isPeriodMissing']()).toBe(true);

      comp.customerControl.setValue(customer);
      expect(nextPeriod).toHaveBeenCalledWith(10);
      expect(period.value).toBe(202701);
      expect(comp['isPeriodMissing']()).toBe(false);
      expect(period.disabled).toBe(true);
      expect(vatRate.disabled).toBe(true);

      comp.customerControl.setValue(null);
      expect(period.value).toBeNull();
    });

    it('should not keep the period of the previous plan when the next one cannot be loaded', () => {
      comp.customerControl.setValue(customer);
      nextPeriod.mockReturnValue(throwError(() => new Error()));
      comp.editForm.controls.apsPlan.setValue({ id: 11 });
      expect(comp['isPeriodMissing']()).toBe(true);

      nextPeriod.mockReturnValue(of(202603));
      comp.editForm.controls.apsPlan.setValue({ id: 12 });
      expect(comp.editForm.controls.period.value).toBe(202603);
    });

    it('should reload the period when saving fails', () => {
      jest.spyOn(apsOrderService, 'create').mockReturnValue(throwError(() => new Error()));
      comp.customerControl.setValue(customer);
      nextPeriod.mockReturnValue(of(202702));
      comp.save();

      expect(comp.editForm.controls.period.value).toBe(202702);
      expect(comp.isSaving).toBe(false);
    });

    it('should send the selected customer and plan', () => {
      const create = jest.spyOn(apsOrderService, 'create').mockReturnValue(new Subject());
      comp.customerControl.setValue(customer);
      comp.save();

      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ id: null, customerId: 1, apsPlan: { id: 10 }, period: 202701, vatRate: 17 }),
      );
    });
  });

  it('should lock the customer and plan of an existing order', () => {
    const query = jest.spyOn(apsPlanService, 'query');
    jest.spyOn(comp['customerService'], 'find').mockReturnValue(of(new HttpResponse({ body: { id: 1, name: 'Acme' } })));
    activatedRoute.data = of({ apsOrder: { id: 456, customerId: 1, period: 202601, vatRate: 3, apsPlan: { id: 10 } } });
    comp.ngOnInit();
    comp.customerControl.setValue({ id: 2 });

    expect(comp.customerName).toBe('Acme');
    expect(query).not.toHaveBeenCalled();
    expect(comp.editForm.controls.apsPlan.disabled).toBe(true);
    expect(comp.editForm.controls.period.disabled).toBe(true);
    expect(comp.editForm.controls.vatRate.disabled).toBe(true);
    expect(comp.editForm.getRawValue()).toMatchObject({ period: 202601, vatRate: 3, apsPlan: { id: 10 } });
  });

  describe('save', () => {
    it('Should call update service on save for existing entity', () => {
      // GIVEN
      const saveSubject = new Subject<HttpResponse<IApsOrder>>();
      const apsOrder = { id: 123 };
      jest.spyOn(apsOrderFormService, 'getApsOrder').mockReturnValue(apsOrder);
      jest.spyOn(apsOrderService, 'update').mockReturnValue(saveSubject);
      jest.spyOn(comp, 'previousState');
      activatedRoute.data = of({ apsOrder });
      comp.ngOnInit();

      // WHEN
      comp.save();
      expect(comp.isSaving).toEqual(true);
      saveSubject.next(new HttpResponse({ body: apsOrder }));
      saveSubject.complete();

      // THEN
      expect(apsOrderFormService.getApsOrder).toHaveBeenCalled();
      expect(comp.previousState).toHaveBeenCalled();
      expect(apsOrderService.update).toHaveBeenCalledWith(expect.objectContaining(apsOrder));
      expect(comp.isSaving).toEqual(false);
    });

    it('Should call create service on save for new entity', () => {
      // GIVEN
      const saveSubject = new Subject<HttpResponse<IApsOrder>>();
      const apsOrder = { id: 123 };
      jest.spyOn(apsOrderFormService, 'getApsOrder').mockReturnValue({ id: null, invoiceSent: false });
      jest.spyOn(apsOrderService, 'create').mockReturnValue(saveSubject);
      jest.spyOn(comp, 'previousState');
      activatedRoute.data = of({ apsOrder: null });
      comp.ngOnInit();

      // WHEN
      comp.save();
      expect(comp.isSaving).toEqual(true);
      saveSubject.next(new HttpResponse({ body: apsOrder }));
      saveSubject.complete();

      // THEN
      expect(apsOrderFormService.getApsOrder).toHaveBeenCalled();
      expect(apsOrderService.create).toHaveBeenCalled();
      expect(comp.isSaving).toEqual(false);
      expect(comp.previousState).toHaveBeenCalled();
    });

    it('Should set isSaving to false on error', () => {
      // GIVEN
      const saveSubject = new Subject<HttpResponse<IApsOrder>>();
      const apsOrder = { id: 123 };
      jest.spyOn(apsOrderService, 'update').mockReturnValue(saveSubject);
      jest.spyOn(comp, 'previousState');
      activatedRoute.data = of({ apsOrder });
      comp.ngOnInit();

      // WHEN
      comp.save();
      expect(comp.isSaving).toEqual(true);
      saveSubject.error('This is an error!');

      // THEN
      expect(apsOrderService.update).toHaveBeenCalled();
      expect(comp.isSaving).toEqual(false);
      expect(comp.previousState).not.toHaveBeenCalled();
    });
  });

  describe('Compare relationships', () => {
    describe('compareApsPlan', () => {
      it('Should forward to apsPlanService', () => {
        const entity = { id: 123 };
        const entity2 = { id: 456 };
        jest.spyOn(apsPlanService, 'compareApsPlan');
        comp.compareApsPlan(entity, entity2);
        expect(apsPlanService.compareApsPlan).toHaveBeenCalledWith(entity, entity2);
      });
    });
  });
});
