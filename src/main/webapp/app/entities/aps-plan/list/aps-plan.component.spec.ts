import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { BehaviorSubject, of } from 'rxjs';

import { ApsPlanService } from '../service/aps-plan.service';

import { ApsPlanComponent } from './aps-plan.component';

describe('ApsPlan Management Component', () => {
  let comp: ApsPlanComponent;
  let fixture: ComponentFixture<ApsPlanComponent>;
  let service: ApsPlanService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [
        RouterTestingModule.withRoutes([{ path: 'aps-plan', component: ApsPlanComponent }]),
        HttpClientTestingModule,
        ApsPlanComponent,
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
      .overrideTemplate(ApsPlanComponent, '')
      .compileComponents();

    fixture = TestBed.createComponent(ApsPlanComponent);
    comp = fixture.componentInstance;
    service = TestBed.inject(ApsPlanService);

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
    expect(comp.apsPlans?.[0]).toEqual(expect.objectContaining({ id: 123 }));
  });

  describe('state filter', () => {
    it('Should list only active plans when the dashboard is loaded', () => {
      comp.ngOnInit();

      expect(comp.state).toBe('ACTIVE');
      expect(service.query).toHaveBeenLastCalledWith(expect.objectContaining({ state: 'ACTIVE' }));
    });

    it('Should go back to active plans when the search form is reset', () => {
      comp.state = 'CLOSED';
      comp.resetSearchForm();

      expect(comp.state).toBe('ACTIVE');
    });
  });

  describe('customer code filter', () => {
    const customers = [
      { id: 1, code: 'ACME', name: 'Acme Corporation' },
      { id: 2, code: 'GLX', name: 'Globex' },
      { id: 3, code: 'INI', name: 'Initech Acme Division' },
    ];

    beforeEach(() => {
      jest.spyOn(comp['customerService'], 'queryActive').mockReturnValue(of(new HttpResponse({ body: customers })));
      comp.customerCode = null;
      comp.ngOnInit();
    });

    it('Should offer all customers while nothing is typed', () => {
      expect(comp.filteredCustomers).toEqual(customers);
    });

    it('Should match the typed text against the customer code or name, ignoring case', () => {
      comp.customerCode = 'acme';
      expect(comp.filteredCustomers.map(c => c.id)).toEqual([1, 3]);

      comp.customerCode = 'glx';
      expect(comp.filteredCustomers.map(c => c.id)).toEqual([2]);

      comp.customerCode = 'nobody';
      expect(comp.filteredCustomers).toEqual([]);
    });

    it('Should filter the plans by the selected customer code', () => {
      comp.customerCode = 'GLX';
      comp.load();

      expect(service.query).toHaveBeenLastCalledWith(expect.objectContaining({ customerCode: 'GLX' }));
    });
  });

  describe('sorting and paging', () => {
    let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
    let navigate: jest.SpyInstance;

    const respond = (ids: number[], total: number): any =>
      of(new HttpResponse({ body: ids.map(id => ({ id })), headers: new HttpHeaders({ 'X-Total-Count': String(total) }) }));

    beforeEach(() => {
      params = new BehaviorSubject(convertToParamMap({ page: '3', sort: 'starts,desc' }));
      (TestBed.inject(ActivatedRoute) as any).queryParamMap = params;
      navigate = jest.spyOn(comp.router, 'navigate').mockImplementation((_commands, extras) => {
        params.next(convertToParamMap(extras!.queryParams!));
        return Promise.resolve(true);
      });
      jest.spyOn(service, 'query').mockReturnValue(respond([9, 2, 5], 43));
      comp.ngOnInit();
    });

    it('should request the page of the route and keep the order of the backend', () => {
      expect(service.query).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2, size: 20, sort: ['starts,desc', 'id,asc'] }));
      expect(comp.apsPlans?.map(plan => plan.id)).toEqual([9, 2, 5]);
      expect(comp.totalItems).toBe(43);
    });

    it('should keep the sorting when another page is chosen', () => {
      comp.navigateToPage(2);

      expect(service.query).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, sort: ['starts,desc', 'id,asc'] }));
    });

    it('should show the first page of a new search', () => {
      comp.contract = 'ABC';
      comp.search();

      expect(service.query).toHaveBeenCalledTimes(2);
      expect(service.query).toHaveBeenLastCalledWith(expect.objectContaining({ page: 0, contract: 'ABC' }));
    });

    it('should send one request per page change after refreshing', () => {
      comp.navigateToPage(1);
      comp.search();
      comp.search();
      jest.mocked(service.query).mockClear();
      comp.navigateToPage(2);

      expect(service.query).toHaveBeenCalledTimes(1);
    });

    it('should go to the last page when the current one no longer exists', () => {
      jest.mocked(service.query).mockReturnValueOnce(respond([], 40));
      comp.load();

      expect(navigate).toHaveBeenCalledTimes(1);
      expect(comp.page).toBe(2);
      expect(comp.apsPlans).toHaveLength(3);
    });
  });

  describe('trackId', () => {
    it('Should forward to apsPlanService', () => {
      const entity = { id: 123 };
      jest.spyOn(service, 'getApsPlanIdentifier');
      const id = comp.trackId(0, entity);
      expect(service.getApsPlanIdentifier).toHaveBeenCalledWith(entity);
      expect(id).toBe(entity.id);
    });
  });
});
