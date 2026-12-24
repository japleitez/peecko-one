import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ActivatedRoute } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';

import { CustomerService } from '../service/customer.service';

import { CustomerComponent } from './customer.component';
import SpyInstance = jest.SpyInstance;

describe('Customer Management Component', () => {
  let comp: CustomerComponent;
  let fixture: ComponentFixture<CustomerComponent>;
  let service: CustomerService;
  let routerNavigateSpy: SpyInstance<Promise<boolean>>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [
        RouterTestingModule.withRoutes([{ path: 'customer', component: CustomerComponent }]),
        HttpClientTestingModule,
        CustomerComponent,
      ],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            data: of({
              defaultSort: 'id,asc',
            }),
            queryParamMap: of(
              jest.requireActual('@angular/router').convertToParamMap({
                page: '1',
                size: '1',
                sort: 'id,desc',
              }),
            ),
            snapshot: { queryParams: {} },
          },
        },
      ],
    })
      .overrideTemplate(CustomerComponent, '')
      .compileComponents();

    fixture = TestBed.createComponent(CustomerComponent);
    comp = fixture.componentInstance;
    service = TestBed.inject(CustomerService);
    routerNavigateSpy = jest.spyOn(comp.router, 'navigate');

    const headers = new HttpHeaders();
    jest.spyOn(service, 'query').mockReturnValue(
      of(
        new HttpResponse({
          body: [{ id: 123 }],
          headers,
        }),
      ),
    );
  });

  it('Should call load all on init', () => {
    // WHEN
    comp.ngOnInit();

    // THEN
    expect(service.query).toHaveBeenCalled();
    expect(comp.customers?.[0]).toEqual(expect.objectContaining({ id: 123 }));
  });

  it('should search for active customers when opened', () => {
    comp.ngOnInit();

    expect(comp.state).toBe('ACTIVE');
    expect(service.query).toHaveBeenCalledTimes(1);
    expect(service.query).toHaveBeenCalledWith(expect.objectContaining({ state: 'ACTIVE' }));
  });

  it('should search for all states once the filters are cleared', () => {
    comp.resetSearchForm();
    comp.load();

    expect(service.query).toHaveBeenLastCalledWith(expect.not.objectContaining({ state: expect.anything() }));
  });

  describe('trackId', () => {
    it('Should forward to customerService', () => {
      const entity = { id: 123 };
      jest.spyOn(service, 'getCustomerIdentifier');
      const id = comp.trackId(0, entity);
      expect(service.getCustomerIdentifier).toHaveBeenCalledWith(entity);
      expect(id).toBe(entity.id);
    });
  });

  it('should search by name and code from 2 characters', () => {
    comp.name = ' ac ';
    comp.code = 'PK';

    comp.load();

    expect(comp.canSearch).toBe(true);
    expect(service.query).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'ac', code: 'PK' }));
  });

  it.each(['name', 'code'] as const)('should not search by a 1 character %s', field => {
    comp[field] = 'a';

    comp.load();

    expect(comp.canSearch).toBe(false);
    expect(service.query).toHaveBeenLastCalledWith(expect.not.objectContaining({ [field]: expect.anything() }));
  });

  it('should allow searching with empty filters', () => {
    comp.name = '';
    comp.code = null;

    expect(comp.canSearch).toBe(true);
  });

  it('should load a page', () => {
    // WHEN
    comp.navigateToPage(1);

    // THEN
    expect(routerNavigateSpy).toHaveBeenCalled();
  });

  it('should calculate the sort attribute for an id', () => {
    // WHEN
    comp.ngOnInit();

    // THEN
    expect(service.query).toHaveBeenLastCalledWith(expect.objectContaining({ sort: ['id,desc'] }));
  });

  it('should calculate the sort attribute for a non-id attribute', () => {
    // GIVEN
    comp.predicate = 'name';

    // WHEN
    comp.navigateToWithComponentValues();

    // THEN
    expect(routerNavigateSpy).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({
        queryParams: expect.objectContaining({
          sort: ['name,asc'],
        }),
      }),
    );
  });
});
