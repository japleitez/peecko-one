import { Component, OnInit } from '@angular/core';
import { HttpHeaders } from '@angular/common/http';
import { ActivatedRoute, Data, ParamMap, Router, RouterModule } from '@angular/router';
import { catchError, combineLatest, EMPTY, filter, finalize, Observable, switchMap, tap } from 'rxjs';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';

import SharedModule from 'app/shared/shared.module';
import { SortDirective, SortByDirective } from 'app/shared/sort';
import { DurationPipe, FormatMediumDatetimePipe } from 'app/shared/date';
import FormatMediumDatePipe from '../../../shared/date/format-medium-date.pipe';
import { ItemCountComponent } from 'app/shared/pagination';
import { FormsModule } from '@angular/forms';

import { ITEMS_PER_PAGE, PAGE_HEADER, TOTAL_COUNT_RESPONSE_HEADER } from 'app/config/pagination.constants';
import { ASC, DESC, SORT, ITEM_DELETED_EVENT, DEFAULT_SORT_DATA } from 'app/config/navigation.constants';
import { IVideo, VIDEO_ACCESS, VideoAccess } from '../video.model';
import { EntityArrayResponseType, VideoService } from '../service/video.service';
import { VideoDeleteDialogComponent } from '../delete/video-delete-dialog.component';
import { NgIf } from '@angular/common';
import { VideoCategoryService } from 'app/entities/video-category/service/video-category.service';
import { IVideoCategory } from 'app/entities/video-category/video-category.model';

const VIDEO_CATEGORY_ID_PARAM = 'videoCategoryId';

@Component({
  standalone: true,
  selector: 'jhi-video',
  templateUrl: './video.component.html',
  imports: [
    RouterModule,
    FormsModule,
    SharedModule,
    SortDirective,
    SortByDirective,
    DurationPipe,
    FormatMediumDatetimePipe,
    FormatMediumDatePipe,
    ItemCountComponent,
    NgIf,
    FormatMediumDatePipe,
    FormatMediumDatePipe,
  ],
})
export class VideoComponent implements OnInit {
  ua: VideoAccess = this.getVideoAccess();
  videos?: IVideo[];
  videoCategories: IVideoCategory[] = [];
  filterCategoryId: number | null = null;
  isLoading = false;

  predicate = 'id';
  ascending = true;

  itemsPerPage = ITEMS_PER_PAGE;
  totalItems = 0;
  page = 1;

  constructor(
    protected videoService: VideoService,
    protected videoCategoryService: VideoCategoryService,
    protected activatedRoute: ActivatedRoute,
    public router: Router,
    protected modalService: NgbModal,
  ) {}

  trackId = (_index: number, item: IVideo): number => this.videoService.getVideoIdentifier(item);

  ngOnInit(): void {
    this.videoCategoryService.query({ sort: ['title,asc'], size: 1000 }).subscribe(res => (this.videoCategories = res.body ?? []));
    this.load();
  }

  onCategoryFilterChange(): void {
    this.navigateToPage(1);
  }

  clearCategoryFilter(): void {
    this.filterCategoryId = null;
    this.navigateToPage(1);
  }

  delete(video: IVideo): void {
    const modalRef = this.modalService.open(VideoDeleteDialogComponent, { size: 'lg', backdrop: 'static' });
    modalRef.componentInstance.video = video;
    // unsubscribe not needed because closed completes on modal close
    modalRef.closed
      .pipe(
        filter(reason => reason === ITEM_DELETED_EVENT),
        switchMap(() => this.loadFromBackendWithRouteInformations()),
      )
      .subscribe({
        next: (res: EntityArrayResponseType) => {
          this.onResponseSuccess(res);
        },
      });
  }

  load(): void {
    this.loadFromBackendWithRouteInformations().subscribe({
      next: (res: EntityArrayResponseType) => {
        this.onResponseSuccess(res);
      },
    });
  }

  navigateToWithComponentValues(): void {
    this.handleNavigation(this.page, this.predicate, this.ascending);
  }

  navigateToPage(page = this.page): void {
    this.handleNavigation(page, this.predicate, this.ascending);
  }

  protected loadFromBackendWithRouteInformations(): Observable<EntityArrayResponseType> {
    return combineLatest([this.activatedRoute.queryParamMap, this.activatedRoute.data]).pipe(
      tap(([params, data]) => this.fillComponentAttributeFromRoute(params, data)),
      switchMap(() =>
        // the error interceptor reports the failure; sorting must keep working afterwards
        this.queryBackend(this.page, this.predicate, this.ascending).pipe(catchError(() => EMPTY)),
      ),
    );
  }

  protected fillComponentAttributeFromRoute(params: ParamMap, data: Data): void {
    const page = params.get(PAGE_HEADER);
    this.page = +(page ?? 1);
    const sort = (params.get(SORT) ?? data[DEFAULT_SORT_DATA]).split(',');
    this.predicate = sort[0];
    this.ascending = sort[1] === ASC;
    const videoCategoryId = params.get(VIDEO_CATEGORY_ID_PARAM);
    this.filterCategoryId = videoCategoryId ? +videoCategoryId : null;
  }

  protected onResponseSuccess(response: EntityArrayResponseType): void {
    this.fillComponentAttributesFromResponseHeader(response.headers);
    const dataFromBody = this.fillComponentAttributesFromResponseBody(response.body);
    this.videos = dataFromBody;
  }

  protected fillComponentAttributesFromResponseBody(data: IVideo[] | null): IVideo[] {
    return data ?? [];
  }

  protected fillComponentAttributesFromResponseHeader(headers: HttpHeaders): void {
    this.totalItems = Number(headers.get(TOTAL_COUNT_RESPONSE_HEADER));
  }

  protected queryBackend(page?: number, predicate?: string, ascending?: boolean): Observable<EntityArrayResponseType> {
    this.isLoading = true;
    const pageToLoad: number = page ?? 1;
    const queryObject: any = {
      page: pageToLoad - 1,
      size: this.itemsPerPage,
      sort: this.getSortQueryParam(predicate, ascending),
    };
    if (this.filterCategoryId != null) {
      queryObject['videoCategoryId'] = this.filterCategoryId;
    }
    return this.videoService.query(queryObject).pipe(finalize(() => (this.isLoading = false)));
  }

  protected handleNavigation(page = this.page, predicate?: string, ascending?: boolean): void {
    const queryParamsObj: any = {
      page,
      size: this.itemsPerPage,
      sort: this.getSortQueryParam(predicate, ascending),
    };
    if (this.filterCategoryId != null) {
      queryParamsObj[VIDEO_CATEGORY_ID_PARAM] = this.filterCategoryId;
    }

    this.router.navigate(['./'], {
      relativeTo: this.activatedRoute,
      queryParams: queryParamsObj,
    });
  }

  protected getSortQueryParam(predicate = this.predicate, ascending = this.ascending): string[] {
    const ascendingQueryParam = ascending ? ASC : DESC;
    if (predicate === '') {
      return [];
    } else {
      return [predicate + ',' + ascendingQueryParam];
    }
  }

  protected getVideoAccess(): VideoAccess {
    return VIDEO_ACCESS;
  }
}
