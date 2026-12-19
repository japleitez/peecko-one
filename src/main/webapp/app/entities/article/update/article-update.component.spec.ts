import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpResponse } from '@angular/common/http';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FormBuilder } from '@angular/forms';
import { TemplateRef } from '@angular/core';
import { NgbModal, NgbModalRef } from '@ng-bootstrap/ng-bootstrap';
import { ActivatedRoute } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { of, Subject, from } from 'rxjs';

import { IArticleCategory } from 'app/entities/article-category/article-category.model';
import { ArticleCategoryService } from 'app/entities/article-category/service/article-category.service';
import { ICoach } from 'app/entities/coach/coach.model';
import { CoachService } from 'app/entities/coach/service/coach.service';
import { LanguageService } from 'app/entities/language/service/language.service';
import { IArticle } from '../article.model';
import { ArticleService } from '../service/article.service';
import { ArticleFormService } from './article-form.service';

import { ArticleUpdateComponent } from './article-update.component';

describe('Article Management Update Component', () => {
  let comp: ArticleUpdateComponent;
  let fixture: ComponentFixture<ArticleUpdateComponent>;
  let activatedRoute: ActivatedRoute;
  let articleFormService: ArticleFormService;
  let articleService: ArticleService;
  let articleCategoryService: ArticleCategoryService;
  let coachService: CoachService;
  let languageService: LanguageService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, RouterTestingModule.withRoutes([]), ArticleUpdateComponent],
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
      .overrideTemplate(ArticleUpdateComponent, '')
      .compileComponents();

    fixture = TestBed.createComponent(ArticleUpdateComponent);
    activatedRoute = TestBed.inject(ActivatedRoute);
    articleFormService = TestBed.inject(ArticleFormService);
    articleService = TestBed.inject(ArticleService);
    articleCategoryService = TestBed.inject(ArticleCategoryService);
    coachService = TestBed.inject(CoachService);
    languageService = TestBed.inject(LanguageService);

    comp = fixture.componentInstance;
  });

  describe('ngOnInit', () => {
    it('Should call ArticleCategory query and add missing value', () => {
      const article: IArticle = { id: 456 };
      const articleCategory: IArticleCategory = { id: 19553 };
      article.articleCategory = articleCategory;

      const articleCategoryCollection: IArticleCategory[] = [{ id: 32364 }];
      jest.spyOn(articleCategoryService, 'query').mockReturnValue(of(new HttpResponse({ body: articleCategoryCollection })));
      const additionalArticleCategories = [articleCategory];
      const expectedCollection: IArticleCategory[] = [...additionalArticleCategories, ...articleCategoryCollection];
      jest.spyOn(articleCategoryService, 'addArticleCategoryToCollectionIfMissing').mockReturnValue(expectedCollection);

      activatedRoute.data = of({ article });
      comp.ngOnInit();

      expect(articleCategoryService.query).toHaveBeenCalled();
      expect(articleCategoryService.addArticleCategoryToCollectionIfMissing).toHaveBeenCalledWith(
        articleCategoryCollection,
        ...additionalArticleCategories.map(expect.objectContaining),
      );
      expect(comp.articleCategoriesSharedCollection).toEqual(expectedCollection);
    });

    it('Should call Coach query and add missing value', () => {
      const article: IArticle = { id: 456 };
      const coach: ICoach = { id: 10561 };
      article.coach = coach;

      const coachCollection: ICoach[] = [{ id: 21892 }];
      jest.spyOn(coachService, 'query').mockReturnValue(of(new HttpResponse({ body: coachCollection })));
      const additionalCoaches = [coach];
      const expectedCollection: ICoach[] = [...additionalCoaches, ...coachCollection];
      jest.spyOn(coachService, 'addCoachToCollectionIfMissing').mockReturnValue(expectedCollection);

      activatedRoute.data = of({ article });
      comp.ngOnInit();

      expect(coachService.query).toHaveBeenCalled();
      expect(coachService.addCoachToCollectionIfMissing).toHaveBeenCalledWith(
        coachCollection,
        ...additionalCoaches.map(expect.objectContaining),
      );
      expect(comp.coachesSharedCollection).toEqual(expectedCollection);
    });

    it('Should load the language codes from the backend and keep the current article language', () => {
      const article: IArticle = { id: 456, language: 'IT' };
      jest.spyOn(languageService, 'queryActiveCodes').mockReturnValue(of(['EN', 'FR']));

      activatedRoute.data = of({ article });
      comp.ngOnInit();

      expect(languageService.queryActiveCodes).toHaveBeenCalled();
      expect(comp.languageValues).toEqual(['EN', 'FR', 'IT']);
    });

    it('Should update editForm', () => {
      const article: IArticle = { id: 456 };
      const articleCategory: IArticleCategory = { id: 5025 };
      article.articleCategory = articleCategory;
      const coach: ICoach = { id: 803 };
      article.coach = coach;

      activatedRoute.data = of({ article });
      comp.ngOnInit();

      expect(comp.articleCategoriesSharedCollection).toContain(articleCategory);
      expect(comp.coachesSharedCollection).toContain(coach);
      expect(comp.article).toEqual(article);
    });
  });

  describe('save', () => {
    it('Should call update service on save for existing entity', () => {
      // GIVEN
      const saveSubject = new Subject<HttpResponse<IArticle>>();
      const article = { id: 123 };
      jest.spyOn(articleFormService, 'getArticle').mockReturnValue(article);
      jest.spyOn(articleService, 'update').mockReturnValue(saveSubject);
      jest.spyOn(comp, 'previousState');
      activatedRoute.data = of({ article });
      comp.ngOnInit();

      // WHEN
      comp.save();
      expect(comp.isSaving).toEqual(true);
      saveSubject.next(new HttpResponse({ body: article }));
      saveSubject.complete();

      // THEN
      expect(articleFormService.getArticle).toHaveBeenCalled();
      expect(comp.previousState).toHaveBeenCalled();
      expect(articleService.update).toHaveBeenCalledWith(expect.objectContaining(article));
      expect(comp.isSaving).toEqual(false);
    });

    it('Should call create service on save for new entity', () => {
      // GIVEN
      const saveSubject = new Subject<HttpResponse<IArticle>>();
      const article = { id: 123 };
      jest.spyOn(articleFormService, 'getArticle').mockReturnValue({ id: null });
      jest.spyOn(articleService, 'create').mockReturnValue(saveSubject);
      jest.spyOn(comp, 'previousState');
      activatedRoute.data = of({ article: null });
      comp.ngOnInit();

      // WHEN
      comp.save();
      expect(comp.isSaving).toEqual(true);
      saveSubject.next(new HttpResponse({ body: article }));
      saveSubject.complete();

      // THEN
      expect(articleFormService.getArticle).toHaveBeenCalled();
      expect(articleService.create).toHaveBeenCalled();
      expect(comp.isSaving).toEqual(false);
      expect(comp.previousState).toHaveBeenCalled();
    });

    it('Should set isSaving to false on error', () => {
      // GIVEN
      const saveSubject = new Subject<HttpResponse<IArticle>>();
      const article = { id: 123 };
      jest.spyOn(articleService, 'update').mockReturnValue(saveSubject);
      jest.spyOn(comp, 'previousState');
      activatedRoute.data = of({ article });
      comp.ngOnInit();

      // WHEN
      comp.save();
      expect(comp.isSaving).toEqual(true);
      saveSubject.error('This is an error!');

      // THEN
      expect(articleService.update).toHaveBeenCalled();
      expect(comp.isSaving).toEqual(false);
      expect(comp.previousState).not.toHaveBeenCalled();
    });
  });

  describe('HTML content', () => {
    it('Should expose the edited HTML for the preview', () => {
      const article: IArticle = { id: 123, content: '<p>Breathe <strong>slowly</strong></p>' };
      activatedRoute.data = of({ article });
      comp.ngOnInit();

      expect(comp.contentPreview()).toEqual('<p>Breathe <strong>slowly</strong></p>');
    });

    it('Should return an empty preview when there is no content', () => {
      expect(comp.contentPreview()).toEqual('');
    });

    it('Should reject content longer than the server side limit', () => {
      comp.editForm.get('content')!.setValue('x'.repeat(comp.contentMaxLength + 1));

      expect(comp.editForm.get('content')!.errors?.maxlength).toBeTruthy();
    });
  });

  describe('Compare relationships', () => {
    describe('compareArticleCategory', () => {
      it('Should forward to articleCategoryService', () => {
        const entity = { id: 123 };
        const entity2 = { id: 456 };
        jest.spyOn(articleCategoryService, 'compareArticleCategory');
        comp.compareArticleCategory(entity, entity2);
        expect(articleCategoryService.compareArticleCategory).toHaveBeenCalledWith(entity, entity2);
      });
    });

    describe('compareCoach', () => {
      it('Should forward to coachService', () => {
        const entity = { id: 123 };
        const entity2 = { id: 456 };
        jest.spyOn(coachService, 'compareCoach');
        comp.compareCoach(entity, entity2);
        expect(coachService.compareCoach).toHaveBeenCalledWith(entity, entity2);
      });
    });
  });
  describe('content editor', () => {
    let modalService: NgbModal;
    let modalRef: NgbModalRef;
    const template = {} as TemplateRef<unknown>;

    beforeEach(() => {
      modalService = comp['modalService'];
      modalRef = { close: jest.fn(), dismiss: jest.fn() } as unknown as NgbModalRef;
      jest.spyOn(modalService, 'open').mockReturnValue(modalRef);
    });

    it('Should open the editor in HTML source mode', () => {
      comp.contentEditorMode = 'preview';
      comp.openContentEditor(template);
      expect(modalService.open).toHaveBeenCalledWith(template, expect.objectContaining({ size: 'xl', backdrop: 'static' }));
      expect(comp.contentEditorMode).toEqual('source');
    });

    it('Should switch between source and preview modes', () => {
      comp.setContentEditorMode('preview');
      expect(comp.contentEditorMode).toEqual('preview');
      comp.setContentEditorMode('source');
      expect(comp.contentEditorMode).toEqual('source');
    });

    it.each(['light', 'sepia', 'dark'] as const)('Should switch to the %s reader preview', theme => {
      comp.setContentEditorMode(theme);
      expect(comp.contentEditorMode).toEqual(theme);
    });

    it('Should give the reader previews the selected category and coach, ignoring text being typed', () => {
      comp.categoryControl().setValue({ id: 1, title: 'Nutrition' });
      comp.coachControl().setValue({ id: 2, name: 'Jonah Feld' });
      expect(comp.previewCategory()).toEqual('Nutrition');
      expect(comp.previewByline()).toEqual('Jonah Feld');

      comp.categoryControl().setValue('Nut');
      comp.coachControl().setValue('Jon');
      expect(comp.previewCategory()).toBeNull();
      expect(comp.previewByline()).toBeNull();
    });

    it('Should keep the edited content when applied', () => {
      comp.contentControl().setValue('<p>before</p>');
      comp.openContentEditor(template);
      comp.contentControl().setValue('<p>after</p>');
      comp.applyContentEditor();
      expect(modalRef.close).toHaveBeenCalled();
      expect(comp.contentControl().value).toEqual('<p>after</p>');
      expect(comp.contentControl().touched).toBe(true);
    });

    it('Should restore the original content when cancelled', () => {
      comp.contentControl().setValue('<p>before</p>');
      comp.openContentEditor(template);
      comp.contentControl().setValue('<p>after</p>');
      comp.cancelContentEditor();
      expect(modalRef.dismiss).toHaveBeenCalled();
      expect(comp.contentControl().value).toEqual('<p>before</p>');
    });
  });
});
