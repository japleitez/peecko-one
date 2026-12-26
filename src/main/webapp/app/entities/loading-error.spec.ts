import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { ActivatedRoute, ParamMap, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';

import { AgencySelectComponent } from './agency/agency-select/agency-select.component';
import { AgencyComponent } from './agency/list/agency.component';
import { ApsDeviceComponent } from './aps-device/list/aps-device.component';
import { ApsMembershipComponent } from './aps-membership/list/aps-membership.component';
import { ApsPlanSelectComponent } from './aps-plan/aps-plan-select/aps-plan-select.component';
import { ApsPlanComponent } from './aps-plan/list/aps-plan.component';
import { ApsPricingComponent } from './aps-pricing/list/aps-pricing.component';
import { ApsUserComponent } from './aps-user/list/aps-user.component';
import { ArticleCategorySelectComponent } from './article-category/article-category-select/article-category-select.component';
import { ArticleCategoryComponent } from './article-category/list/article-category.component';
import { ArticleSeriesComponent } from './article-series/list/article-series.component';
import { ArticleComponent } from './article/list/article.component';
import { CoachSelectComponent } from './coach/coach-select/coach-select.component';
import { CoachComponent } from './coach/list/coach.component';
import { ContactComponent } from './contact/list/contact.component';
import { CountryComponent } from './country/list/country.component';
import { CustomerSelectorComponent } from './customer/customer-selector/customer-selector.component';
import { CustomerComponent } from './customer/list/customer.component';
import { InvoiceItemComponent } from './invoice-item/list/invoice-item.component';
import { InvoiceComponent } from './invoice/list/invoice.component';
import { LabelTranslationComponent } from './label-translation/list/label-translation.component';
import { LanguageComponent } from './language/list/language.component';
import { NotificationComponent } from './notification/list/notification.component';
import { PlayListComponent } from './play-list/list/play-list.component';
import { TrialLicenseComponent } from './trial-license/list/trial-license.component';
import { VideoCategoryComponent } from './video-category/list/video-category.component';
import { VideoCategorySelectComponent } from './video-category/video-category-select/video-category-select.component';
import { VideoComponent } from './video/list/video.component';

/** The lists and selectors must not stay in their loading state when their request fails. */
describe('Loading state after a failed request', () => {
  const failure = { status: 500, statusText: 'Server Error' };
  let http: HttpTestingController;
  let queryParamMap: BehaviorSubject<ParamMap>;

  const create = <T>(component: Type<T>): ComponentFixture<T> => {
    TestBed.overrideTemplate(component, '');
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(component);
    fixture.detectChanges();
    return fixture;
  };

  beforeEach(() => {
    queryParamMap = new BehaviorSubject(convertToParamMap({ sort: 'id,asc' }));
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            data: of({ defaultSort: 'id,asc' }),
            queryParamMap,
            snapshot: { queryParams: {}, queryParamMap: queryParamMap.value },
          },
        },
      ],
    });
  });

  it.each<[string, Type<{ isLoading: boolean }>]>([
    ['AgencyComponent', AgencyComponent],
    ['ApsDeviceComponent', ApsDeviceComponent],
    ['ApsMembershipComponent', ApsMembershipComponent],
    ['ApsPlanComponent', ApsPlanComponent],
    ['ApsPricingComponent', ApsPricingComponent],
    ['ApsUserComponent', ApsUserComponent],
    ['ArticleCategoryComponent', ArticleCategoryComponent],
    ['ArticleSeriesComponent', ArticleSeriesComponent],
    ['ArticleComponent', ArticleComponent],
    ['CoachComponent', CoachComponent],
    ['ContactComponent', ContactComponent],
    ['CountryComponent', CountryComponent],
    ['CustomerComponent', CustomerComponent],
    ['InvoiceItemComponent', InvoiceItemComponent],
    ['InvoiceComponent', InvoiceComponent],
    ['LabelTranslationComponent', LabelTranslationComponent],
    ['LanguageComponent', LanguageComponent],
    ['NotificationComponent', NotificationComponent],
    ['PlayListComponent', PlayListComponent],
    ['TrialLicenseComponent', TrialLicenseComponent],
    ['VideoCategoryComponent', VideoCategoryComponent],
    ['VideoComponent', VideoComponent],
  ])('%s should recover and keep reacting to sort changes', (_name, component) => {
    const listRequest = (sort: string): TestRequest => http.expectOne(r => r.params.getAll('sort')?.[0] === sort);
    const { componentInstance } = create(component);
    expect(componentInstance.isLoading).toBe(true);

    listRequest('id,asc').flush({}, failure);
    expect(componentInstance.isLoading).toBe(false);

    queryParamMap.next(convertToParamMap({ sort: 'id,desc' }));
    expect(componentInstance.isLoading).toBe(true);
    listRequest('id,desc').flush([]);
    expect(componentInstance.isLoading).toBe(false);
  });

  it.each<[string, Type<{ isLoading: boolean }>]>([
    ['AgencySelectComponent', AgencySelectComponent],
    ['ApsPlanSelectComponent', ApsPlanSelectComponent],
    ['ArticleCategorySelectComponent', ArticleCategorySelectComponent],
    ['CoachSelectComponent', CoachSelectComponent],
    ['CustomerSelectorComponent', CustomerSelectorComponent],
    ['VideoCategorySelectComponent', VideoCategorySelectComponent],
  ])('%s should recover', (_name, component) => {
    const { componentInstance } = create(component);
    expect(componentInstance.isLoading).toBe(true);

    http.expectOne(() => true).flush({}, failure);
    expect(componentInstance.isLoading).toBe(false);
  });
});
