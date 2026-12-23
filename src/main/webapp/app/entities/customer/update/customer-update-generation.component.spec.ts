import '@angular/localize/init';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpResponse } from '@angular/common/http';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { FaIconLibrary } from '@fortawesome/angular-fontawesome';
import { of, Subject } from 'rxjs';

import { fontAwesomeIcons } from 'app/config/font-awesome-icons';
import { AgencyService } from 'app/entities/agency/service/agency.service';
import { CountryService } from 'app/entities/country/service/country.service';
import { ICustomer } from '../customer.model';
import { CustomerUpdateComponent } from './customer-update.component';

describe('Customer form code and license generation', () => {
  let fixture: ComponentFixture<CustomerUpdateComponent>;
  let agency: Subject<HttpResponse<any>>;

  const field = (id: string): HTMLInputElement => (fixture.nativeElement as HTMLElement).querySelector(`#field_${id}`)!;
  const button = (): HTMLButtonElement => (fixture.nativeElement as HTMLElement).querySelector('[data-cy="generateLicenseButton"]')!;

  const enter = (id: string, value: string, event = 'input'): void => {
    field(id).value = value;
    field(id).dispatchEvent(new Event(event));
    fixture.detectChanges();
  };

  const open = (customer: ICustomer | null): void => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, RouterTestingModule, NoopAnimationsModule, CustomerUpdateComponent],
      providers: [{ provide: ActivatedRoute, useValue: { data: of({ customer }) } }],
    });
    TestBed.inject(FaIconLibrary).addIcons(...fontAwesomeIcons);
    agency = new Subject();
    jest.spyOn(TestBed.inject(AgencyService), 'current').mockReturnValue(agency);
    const countries = [
      { code: 'LU', name: 'Luxembourg' },
      { code: 'FR', name: 'France' },
    ];
    jest.spyOn(TestBed.inject(CountryService), 'query').mockReturnValue(of(new HttpResponse({ body: countries })));
    fixture = TestBed.createComponent(CustomerUpdateComponent);
    fixture.detectChanges();
  };

  it('should regenerate the code when the name or the country changes', () => {
    open(null);

    enter('name', 'Acme Fitness');
    expect(field('code').value).toBe('');

    // the default country arrives after the name was typed
    agency.next(new HttpResponse({ body: { id: 1, vatRate: 17 } }));
    expect(field('code').value).toBe('LUACMEF000');

    enter('country', 'FR', 'change');
    expect(field('code').value).toBe('FRACMEF000');

    enter('name', 'Acme Fitness Paris');
    expect(field('code').value).toBe('FRACMEFP00');

    enter('name', '');
    expect(field('code').value).toBe('');
  });

  it('should replace a generated code that is already used', fakeAsync(() => {
    open(null);
    enter('country', 'LU', 'change');
    enter('name', 'Luxembourg');
    enter('name', 'Luxembourg Air');
    tick(300);

    const http = TestBed.inject(HttpTestingController);
    http.expectOne('api/customers/available-code?code=LULUXEMBOU').flush('LULUXEMB02');

    expect(field('code').value).toBe('LULUXEMB02');
  }));

  it('should not replace a code typed while the generated one is being checked', fakeAsync(() => {
    open(null);
    enter('country', 'LU', 'change');
    enter('name', 'Luxembourg Air');
    tick(300);
    enter('code', 'LUXAIR');

    const http = TestBed.inject(HttpTestingController);
    http.expectOne('api/customers/available-code?code=LULUXEMBOU').flush('LULUXEMB02');

    expect(field('code').value).toBe('LUXAIR');
  }));

  it('should let the code of a new customer be edited', () => {
    open(null);
    expect(field('code').readOnly).toBe(false);
  });

  it('should never change the code of an existing customer', () => {
    open({ id: 1, code: 'PEECKO_LU', name: 'Peecko Luxembourg', country: 'LU' });
    expect(field('code').readOnly).toBe(true);

    enter('name', 'Peecko France');
    enter('country', 'FR', 'change');

    expect(field('code').value).toBe('PEECKO_LU');
  });

  it('should generate a license from the code', () => {
    open(null);
    expect(button().disabled).toBe(true);

    enter('code', 'LUAF');
    expect(button().disabled).toBe(false);
    button().click();

    expect(field('license').value).toMatch(/^LUAF\d{16}$/);
  });
});
