import '@angular/localize/init';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { Clipboard } from '@angular/cdk/clipboard';
import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { FaIconLibrary } from '@fortawesome/angular-fontawesome';
import { NgbConfig } from '@ng-bootstrap/ng-bootstrap';
import { of } from 'rxjs';

import { fontAwesomeIcons } from 'app/config/font-awesome-icons';
import { CustomerService } from '../service/customer.service';
import { CustomerComponent } from './customer.component';

describe('Customer list copy to clipboard', () => {
  let fixture: ComponentFixture<CustomerComponent>;
  let copySpy: jest.SpyInstance;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [RouterTestingModule, HttpClientTestingModule, CustomerComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: { data: of({ defaultSort: 'id,asc' }), queryParamMap: of(convertToParamMap({})), snapshot: { queryParams: {} } },
        },
      ],
    });
    TestBed.inject(FaIconLibrary).addIcons(...fontAwesomeIcons);
    TestBed.inject(NgbConfig).animation = false;
    copySpy = jest.spyOn(TestBed.inject(Clipboard), 'copy');
    jest
      .spyOn(TestBed.inject(CustomerService), 'query')
      .mockReturnValue(
        of(new HttpResponse({ body: [{ id: 1, code: 'PCK1', license: 'LIC1', name: 'Acme' }], headers: new HttpHeaders() })),
      );
    fixture = TestBed.createComponent(CustomerComponent);
    fixture.detectChanges();
  });

  it.each([
    ['copyCodeButton', 'PCK1', true, 'Copied'],
    ['copyCodeButton', 'PCK1', false, 'Copy failed'],
    ['copyLicenseButton', 'LIC1', true, 'Copied'],
    ['copyLicenseButton', 'LIC1', false, 'Copy failed'],
  ])('%s should copy %s and briefly show the outcome (success: %s)', (button, text, success, message) => {
    fakeAsync(() => {
      copySpy.mockReturnValue(success);

      fixture.nativeElement.querySelector(`[data-cy="${button}"]`).click();
      fixture.detectChanges();

      expect(copySpy).toHaveBeenCalledWith(text);
      expect(document.querySelector('ngb-tooltip-window')?.textContent).toContain(message);

      tick(1500);
      fixture.detectChanges();
      expect(document.querySelector('ngb-tooltip-window')).toBeNull();
    })();
  });
});
