import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpResponse } from '@angular/common/http';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FormBuilder } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { FaIconLibrary } from '@fortawesome/angular-fontawesome';
import { of, Subject, from } from 'rxjs';

import { fontAwesomeIcons } from 'app/config/font-awesome-icons';
import { ICustomer } from 'app/entities/customer/customer.model';
import { CustomerService } from 'app/entities/customer/service/customer.service';
import { ApsPlanService } from '../service/aps-plan.service';
import { IApsPlan } from '../aps-plan.model';
import { ApsPlanFormService } from './aps-plan-form.service';

import { ApsPlanUpdateComponent } from './aps-plan-update.component';

describe('ApsPlan Update Component customer VAT rate', () => {
  function render(apsPlan: IApsPlan | null): ComponentFixture<ApsPlanUpdateComponent> {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, NoopAnimationsModule, ApsPlanUpdateComponent],
      providers: [{ provide: ActivatedRoute, useValue: { data: of({ apsPlan }) } }],
    });
    TestBed.inject(FaIconLibrary).addIcons(...fontAwesomeIcons);
    const fixture = TestBed.createComponent(ApsPlanUpdateComponent);
    fixture.detectChanges();
    return fixture;
  }

  const vatInput = (fixture: ComponentFixture<ApsPlanUpdateComponent>): HTMLInputElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('[data-cy="customerVatRate"]')!;

  it('should follow the selected customer of a new plan', () => {
    const fixture = render(null);
    const { customer } = fixture.componentInstance.editForm.controls;
    expect(vatInput(fixture).readOnly).toBe(true);
    expect(vatInput(fixture).value).toBe('');

    for (const [value, shown] of [
      [{ id: 1, vatRate: 17 }, '17'],
      [{ id: 2, vatRate: 0 }, '0'],
      [null, ''],
    ] as [ICustomer | null, string][]) {
      customer.setValue(value);
      fixture.detectChanges();
      expect(vatInput(fixture).value).toBe(shown);
    }
  });

  it('should show the rate of the customer of an existing plan', () => {
    const fixture = render({ id: 456, customer: { id: 1, name: 'ACME', vatRate: 17 } });
    expect(vatInput(fixture).value).toBe('17');
    expect(vatInput(fixture).readOnly).toBe(true);
    expect(fixture.componentInstance.editForm.controls.customer.disabled).toBe(true);
  });
});

describe('ApsPlan Management Update Component', () => {
  let comp: ApsPlanUpdateComponent;
  let fixture: ComponentFixture<ApsPlanUpdateComponent>;
  let activatedRoute: ActivatedRoute;
  let apsPlanFormService: ApsPlanFormService;
  let apsPlanService: ApsPlanService;
  let customerService: CustomerService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, RouterTestingModule.withRoutes([]), ApsPlanUpdateComponent],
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
      .overrideTemplate(ApsPlanUpdateComponent, '')
      .compileComponents();

    fixture = TestBed.createComponent(ApsPlanUpdateComponent);
    activatedRoute = TestBed.inject(ActivatedRoute);
    apsPlanFormService = TestBed.inject(ApsPlanFormService);
    apsPlanService = TestBed.inject(ApsPlanService);
    customerService = TestBed.inject(CustomerService);

    comp = fixture.componentInstance;
  });

  describe('ngOnInit', () => {
    it('Should call Customer query and add missing value', () => {
      const apsPlan: IApsPlan = { id: 456 };
      const customer: ICustomer = { id: 21482 };
      apsPlan.customer = customer;

      const customerCollection: ICustomer[] = [{ id: 18717 }];
      jest.spyOn(customerService, 'query').mockReturnValue(of(new HttpResponse({ body: customerCollection })));
      const additionalCustomers = [customer];
      const expectedCollection: ICustomer[] = [...additionalCustomers, ...customerCollection];
      jest.spyOn(customerService, 'addCustomerToCollectionIfMissing').mockReturnValue(expectedCollection);

      activatedRoute.data = of({ apsPlan });
      comp.ngOnInit();

      expect(customerService.query).toHaveBeenCalled();
      expect(customerService.addCustomerToCollectionIfMissing).toHaveBeenCalledWith(
        customerCollection,
        ...additionalCustomers.map(expect.objectContaining),
      );
      expect(comp.customersSharedCollection).toEqual(expectedCollection);
    });

    it('Should update editForm', () => {
      const apsPlan: IApsPlan = { id: 456 };
      const customer: ICustomer = { id: 28672 };
      apsPlan.customer = customer;

      activatedRoute.data = of({ apsPlan });
      comp.ngOnInit();

      expect(comp.customersSharedCollection).toContain(customer);
      expect(comp.apsPlan).toEqual(apsPlan);
    });
  });

  describe('customer and license', () => {
    it('should take the license from the selected customer of a new plan', () => {
      activatedRoute.data = of({ apsPlan: null });
      comp.ngOnInit();
      const { customer, license } = comp.editForm.controls;

      customer.setValue({ id: 1, license: 'LIC-1' });
      expect(license.value).toBe('LIC-1');
      customer.setValue({ id: 2, license: 'LIC-2' });
      expect(license.value).toBe('LIC-2');
      expect(comp['selectedCustomerHasNoLicense']()).toBe(false);

      customer.setValue({ id: 3, license: null });
      expect(license.hasError('required')).toBe(true);
      expect(comp['selectedCustomerHasNoLicense']()).toBe(true);
    });

    it('should lock both on an existing plan and keep its license', () => {
      activatedRoute.data = of({ apsPlan: { id: 456, license: 'PLAN', customer: { id: 1, license: 'LIC-1' } } });
      comp.ngOnInit();
      const { customer, license } = comp.editForm.controls;

      expect(customer.disabled).toBe(true);
      expect(license.disabled).toBe(true);
      expect(comp.editForm.getRawValue()).toMatchObject({ license: 'PLAN', customer: { id: 1 } });
    });
  });

  describe('save', () => {
    let closed: Subject<void>;

    beforeEach(() => {
      closed = new Subject<void>();
      // the component's NgbModal comes from its own imports, not the root injector
      jest.spyOn(comp['modalService'], 'open').mockReturnValue({ componentInstance: {}, closed } as any);
    });

    it('should not save an existing plan unless the user confirms', () => {
      jest.spyOn(apsPlanService, 'update');
      jest.spyOn(comp, 'previousState');
      activatedRoute.data = of({ apsPlan: { id: 123 } });
      comp.ngOnInit();

      comp.save();
      closed.complete(); // dismissed

      expect(comp['modalService'].open).toHaveBeenCalled();
      expect(apsPlanService.update).not.toHaveBeenCalled();
      expect(comp.previousState).not.toHaveBeenCalled();
      expect(comp.isSaving).toBe(false);
    });

    it('Should call update service on save for existing entity', () => {
      // GIVEN
      const saveSubject = new Subject<HttpResponse<IApsPlan>>();
      const apsPlan = { id: 123 };
      jest.spyOn(apsPlanFormService, 'getApsPlan').mockReturnValue(apsPlan);
      jest.spyOn(apsPlanService, 'update').mockReturnValue(saveSubject);
      jest.spyOn(comp, 'previousState');
      activatedRoute.data = of({ apsPlan });
      comp.ngOnInit();

      // WHEN
      comp.save();
      expect(apsPlanService.update).not.toHaveBeenCalled();
      closed.next();
      expect(comp.isSaving).toEqual(true);
      saveSubject.next(new HttpResponse({ body: apsPlan }));
      saveSubject.complete();

      // THEN
      expect(apsPlanFormService.getApsPlan).toHaveBeenCalled();
      expect(comp.previousState).toHaveBeenCalled();
      expect(apsPlanService.update).toHaveBeenCalledWith(expect.objectContaining(apsPlan));
      expect(comp.isSaving).toEqual(false);
    });

    it('Should call create service on save for new entity', () => {
      // GIVEN
      const saveSubject = new Subject<HttpResponse<IApsPlan>>();
      const apsPlan = { id: 123 };
      jest.spyOn(apsPlanFormService, 'getApsPlan').mockReturnValue({ id: null });
      jest.spyOn(apsPlanService, 'create').mockReturnValue(saveSubject);
      jest.spyOn(comp, 'previousState');
      activatedRoute.data = of({ apsPlan: null });
      comp.ngOnInit();

      // WHEN
      comp.save();
      expect(comp.isSaving).toEqual(true);
      saveSubject.next(new HttpResponse({ body: apsPlan }));
      saveSubject.complete();

      // THEN
      expect(apsPlanFormService.getApsPlan).toHaveBeenCalled();
      expect(comp['modalService'].open).not.toHaveBeenCalled();
      expect(apsPlanService.create).toHaveBeenCalled();
      expect(comp.isSaving).toEqual(false);
      expect(comp.previousState).toHaveBeenCalled();
    });

    it('Should set isSaving to false on error', () => {
      // GIVEN
      const saveSubject = new Subject<HttpResponse<IApsPlan>>();
      const apsPlan = { id: 123 };
      jest.spyOn(apsPlanService, 'update').mockReturnValue(saveSubject);
      jest.spyOn(comp, 'previousState');
      activatedRoute.data = of({ apsPlan });
      comp.ngOnInit();

      // WHEN
      comp.save();
      closed.next();
      expect(comp.isSaving).toEqual(true);
      saveSubject.error('This is an error!');

      // THEN
      expect(apsPlanService.update).toHaveBeenCalled();
      expect(comp.isSaving).toEqual(false);
      expect(comp.previousState).not.toHaveBeenCalled();
    });
  });

  describe('Compare relationships', () => {
    describe('compareCustomer', () => {
      it('Should forward to customerService', () => {
        const entity = { id: 123 };
        const entity2 = { id: 456 };
        jest.spyOn(customerService, 'compareCustomer');
        comp.compareCustomer(entity, entity2);
        expect(customerService.compareCustomer).toHaveBeenCalledWith(entity, entity2);
      });
    });
  });
});
