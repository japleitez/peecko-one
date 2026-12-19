import { Component, OnInit, TemplateRef } from '@angular/core';
import { HttpResponse } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { Observable } from 'rxjs';
import { finalize, map } from 'rxjs/operators';

import SharedModule from 'app/shared/shared.module';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';

import { IArticleCategory } from 'app/entities/article-category/article-category.model';
import { ArticleCategoryService } from 'app/entities/article-category/service/article-category.service';
import { ICoach } from 'app/entities/coach/coach.model';
import { CoachService } from 'app/entities/coach/service/coach.service';
import { LanguageService } from 'app/entities/language/service/language.service';
import { ArticleService } from '../service/article.service';
import { ARTICLE_ACCESS, ARTICLE_CONTENT_MAX_LENGTH, ArticleAccess, IArticle } from '../article.model';
import { ArticleFormService, ArticleFormGroup } from './article-form.service';
import { NgIf } from '@angular/common';
import { NgbModal, NgbModalRef } from '@ng-bootstrap/ng-bootstrap';
import { AgencySelectComponent } from '../../agency/agency-select/agency-select.component';
import { ArticleCategorySelectComponent } from '../../article-category/article-category-select/article-category-select.component';
import { CoachSelectComponent } from '../../coach/coach-select/coach-select.component';
import { ArticleReaderPreviewComponent, ReaderTheme } from '../article-reader-preview/article-reader-preview.component';

export type ContentEditorMode = 'source' | 'preview' | ReaderTheme;

@Component({
  standalone: true,
  selector: 'jhi-article-update',
  templateUrl: './article-update.component.html',
  imports: [
    SharedModule,
    FormsModule,
    ReactiveFormsModule,
    NgIf,
    AgencySelectComponent,
    ArticleCategorySelectComponent,
    CoachSelectComponent,
    ArticleReaderPreviewComponent,
  ],
})
export class ArticleUpdateComponent implements OnInit {
  ua: ArticleAccess = this.getArticleAccess();
  isSaving = false;
  article: IArticle | null = null;
  languageValues: string[] = [];
  contentMaxLength = ARTICLE_CONTENT_MAX_LENGTH;
  contentEditorMode: ContentEditorMode = 'source';
  readonly readerThemes: { theme: ReaderTheme; label: string }[] = [
    { theme: 'light', label: 'Light' },
    { theme: 'sepia', label: 'Sepia' },
    { theme: 'dark', label: 'Dark' },
  ];

  articleCategoriesSharedCollection: IArticleCategory[] = [];
  coachesSharedCollection: ICoach[] = [];

  editForm: ArticleFormGroup = this.articleFormService.createArticleFormGroup(undefined, this.getArticleAccess());

  private contentModalRef: NgbModalRef | null = null;
  private contentBeforeEdit: string | null = null;

  constructor(
    protected articleService: ArticleService,
    protected articleFormService: ArticleFormService,
    protected articleCategoryService: ArticleCategoryService,
    protected coachService: CoachService,
    protected languageService: LanguageService,
    protected activatedRoute: ActivatedRoute,
    protected modalService: NgbModal,
  ) {}

  compareArticleCategory = (o1: IArticleCategory | null, o2: IArticleCategory | null): boolean =>
    this.articleCategoryService.compareArticleCategory(o1, o2);

  compareCoach = (o1: ICoach | null, o2: ICoach | null): boolean => this.coachService.compareCoach(o1, o2);

  ngOnInit(): void {
    this.activatedRoute.data.subscribe(({ article }) => {
      this.article = article;
      if (article) {
        this.updateForm(article);
      }

      this.loadRelationshipsOptions();
    });
  }

  previousState(): void {
    window.history.back();
  }

  /**
   * HTML typed in the editor, rendered through [innerHTML] so Angular's DomSanitizer strips
   * anything the server side sanitizer would drop on save.
   */
  contentPreview(): string {
    return this.editForm.get('content')?.value ?? '';
  }

  /** Category title for the reader previews; the select holds plain text while the user is typing. */
  previewCategory(): string | null {
    const category = this.categoryControl().value;
    return category && typeof category !== 'string' ? category.title ?? null : null;
  }

  /** Coach name for the reader previews; the select holds plain text while the user is typing. */
  previewByline(): string | null {
    const coach = this.coachControl().value;
    return coach && typeof coach !== 'string' ? coach.name ?? null : null;
  }

  contentControl(): FormControl<string | null> {
    return this.editForm.get('content') as FormControl<string | null>;
  }

  contentLength(): number {
    return this.contentControl().value?.length ?? 0;
  }

  /**
   * Opens the HTML content editor. The editor is bound to the same form control as before,
   * so edits are applied live; "Cancel" restores the value the control had when the editor was opened.
   */
  openContentEditor(content: TemplateRef<unknown>): void {
    this.contentBeforeEdit = this.contentControl().value;
    this.contentEditorMode = 'source';
    this.contentModalRef = this.modalService.open(content, {
      size: 'xl',
      scrollable: true,
      backdrop: 'static',
      keyboard: false,
      ariaLabelledBy: 'article-content-editor-title',
    });
  }

  setContentEditorMode(mode: ContentEditorMode): void {
    this.contentEditorMode = mode;
  }

  applyContentEditor(): void {
    this.contentControl().markAsTouched();
    this.contentModalRef?.close();
    this.contentModalRef = null;
  }

  cancelContentEditor(): void {
    const control = this.contentControl();
    if (control.value !== this.contentBeforeEdit) {
      control.setValue(this.contentBeforeEdit);
    }
    this.contentModalRef?.dismiss();
    this.contentModalRef = null;
  }

  save(): void {
    this.isSaving = true;
    const article = this.articleFormService.getArticle(this.editForm);
    if (article.id !== null) {
      this.subscribeToSaveResponse(this.articleService.update(article));
    } else {
      this.subscribeToSaveResponse(this.articleService.create(article));
    }
  }

  categoryControl(): FormControl<IArticleCategory | string | null> {
    return this.editForm.get('articleCategory') as FormControl<IArticleCategory | string | null>;
  }

  coachControl(): FormControl<ICoach | string | null> {
    return this.editForm.get('coach') as FormControl<ICoach | string | null>;
  }

  protected subscribeToSaveResponse(result: Observable<HttpResponse<IArticle>>): void {
    result.pipe(finalize(() => this.onSaveFinalize())).subscribe({
      next: () => this.onSaveSuccess(),
      error: () => this.onSaveError(),
    });
  }

  protected onSaveSuccess(): void {
    this.previousState();
  }

  protected onSaveError(): void {
    // Api for inheritance.
  }

  protected onSaveFinalize(): void {
    this.isSaving = false;
  }

  protected updateForm(article: IArticle): void {
    this.article = article;
    this.articleFormService.resetForm(this.editForm, article);

    this.articleCategoriesSharedCollection = this.articleCategoryService.addArticleCategoryToCollectionIfMissing<IArticleCategory>(
      this.articleCategoriesSharedCollection,
      article.articleCategory,
    );
    this.coachesSharedCollection = this.coachService.addCoachToCollectionIfMissing<ICoach>(this.coachesSharedCollection, article.coach);
  }

  protected loadRelationshipsOptions(): void {
    this.articleCategoryService
      .query()
      .pipe(map((res: HttpResponse<IArticleCategory[]>) => res.body ?? []))
      .pipe(
        map((articleCategories: IArticleCategory[]) =>
          this.articleCategoryService.addArticleCategoryToCollectionIfMissing<IArticleCategory>(
            articleCategories,
            this.article?.articleCategory,
          ),
        ),
      )
      .subscribe((articleCategories: IArticleCategory[]) => (this.articleCategoriesSharedCollection = articleCategories));

    this.coachService
      .query()
      .pipe(map((res: HttpResponse<ICoach[]>) => res.body ?? []))
      .pipe(map((coaches: ICoach[]) => this.coachService.addCoachToCollectionIfMissing<ICoach>(coaches, this.article?.coach)))
      .subscribe((coaches: ICoach[]) => (this.coachesSharedCollection = coaches));

    this.languageService
      .queryActiveCodes()
      .subscribe(codes => (this.languageValues = this.languageService.addLanguageCodeIfMissing(codes, this.article?.language)));
  }

  protected getArticleAccess(): ArticleAccess {
    return ARTICLE_ACCESS;
  }
}
