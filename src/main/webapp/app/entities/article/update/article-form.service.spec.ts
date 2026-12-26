import { TestBed } from '@angular/core/testing';

import { sampleWithRequiredData, sampleWithNewData } from '../article.test-samples';

import { ArticleFormService } from './article-form.service';

describe('Article Form Service', () => {
  let service: ArticleFormService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ArticleFormService);
  });

  describe('Service methods', () => {
    describe('createArticleFormGroup', () => {
      it('should create a new form with FormControl', () => {
        const formGroup = service.createArticleFormGroup();

        expect(formGroup.controls).toEqual(
          expect.objectContaining({
            id: expect.any(Object),
            code: expect.any(Object),
            title: expect.any(Object),
            subtitle: expect.any(Object),
            summary: expect.any(Object),
            language: expect.any(Object),
            tags: expect.any(Object),
            duration: expect.any(Object),
            thumbnail: expect.any(Object),
            audioUrl: expect.any(Object),
            content: expect.any(Object),
            seriesId: expect.any(Object),
            chapter: expect.any(Object),
            created: expect.any(Object),
            updated: expect.any(Object),
            released: expect.any(Object),
            archived: expect.any(Object),
            articleCategory: expect.any(Object),
            coach: expect.any(Object),
          }),
        );
      });

      it('passing IArticle should create a new form with FormGroup', () => {
        const formGroup = service.createArticleFormGroup(sampleWithRequiredData);

        expect(formGroup.controls).toEqual(
          expect.objectContaining({
            id: expect.any(Object),
            code: expect.any(Object),
            title: expect.any(Object),
            subtitle: expect.any(Object),
            summary: expect.any(Object),
            language: expect.any(Object),
            tags: expect.any(Object),
            duration: expect.any(Object),
            thumbnail: expect.any(Object),
            audioUrl: expect.any(Object),
            content: expect.any(Object),
            seriesId: expect.any(Object),
            chapter: expect.any(Object),
            created: expect.any(Object),
            updated: expect.any(Object),
            released: expect.any(Object),
            archived: expect.any(Object),
            articleCategory: expect.any(Object),
            coach: expect.any(Object),
          }),
        );
      });
    });

    describe('getArticle', () => {
      it('should return NewArticle for default Article initial value', () => {
        const formGroup = service.createArticleFormGroup(sampleWithNewData);

        const article = service.getArticle(formGroup) as any;

        expect(article).toMatchObject(sampleWithNewData);
      });

      it('should return NewArticle for empty Article initial value', () => {
        const formGroup = service.createArticleFormGroup();

        const article = service.getArticle(formGroup) as any;

        expect(article).toMatchObject({});
      });

      it('should leave archived empty for a new Article', () => {
        const formGroup = service.createArticleFormGroup();

        expect(formGroup.controls.archived.value).toBeFalsy();
        expect(service.getArticle(formGroup).archived).toBeNull();
      });

      it('should return IArticle', () => {
        const formGroup = service.createArticleFormGroup(sampleWithRequiredData);

        const article = service.getArticle(formGroup) as any;

        expect(article).toMatchObject(sampleWithRequiredData);
      });
    });

    describe('resetForm', () => {
      it('passing IArticle should not enable id FormControl', () => {
        const formGroup = service.createArticleFormGroup();
        expect(formGroup.controls.id.disabled).toBe(true);

        service.resetForm(formGroup, sampleWithRequiredData);

        expect(formGroup.controls.id.disabled).toBe(true);
      });

      it('passing NewArticle should disable id FormControl', () => {
        const formGroup = service.createArticleFormGroup(sampleWithRequiredData);
        expect(formGroup.controls.id.disabled).toBe(true);

        service.resetForm(formGroup, { id: null });

        expect(formGroup.controls.id.disabled).toBe(true);
      });
    });
  });
});
