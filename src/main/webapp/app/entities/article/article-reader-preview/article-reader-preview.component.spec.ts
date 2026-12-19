import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ArticleReaderPreviewComponent, ReaderTheme } from './article-reader-preview.component';

describe('ArticleReaderPreviewComponent', () => {
  let fixture: ComponentFixture<ArticleReaderPreviewComponent>;
  let element: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [ArticleReaderPreviewComponent] });
    fixture = TestBed.createComponent(ArticleReaderPreviewComponent);
    element = fixture.nativeElement;
  });

  it.each<ReaderTheme>(['light', 'sepia', 'dark'])('Should apply the %s theme', theme => {
    fixture.componentRef.setInput('theme', theme);
    fixture.detectChanges();

    const classes = element.querySelector('[data-cy="readerPreview"]')!.classList;
    expect(classes).toContain('article-reader');
    expect(classes).toContain(`article-reader--${theme}`);
  });

  it('Should render the article details and its HTML body', () => {
    fixture.componentRef.setInput('title', 'The Fibre Gap');
    fixture.componentRef.setInput('category', 'Nutrition');
    fixture.componentRef.setInput('byline', 'Jonah Feld');
    fixture.componentRef.setInput('duration', 6);
    fixture.componentRef.setInput('hasAudio', true);
    fixture.componentRef.setInput('content', '<p>Increase <strong>slowly</strong></p>');
    fixture.detectChanges();

    expect(element.querySelector('.article-reader__title')!.textContent).toContain('The Fibre Gap');
    expect(element.querySelector('.article-reader__category')!.textContent).toContain('Nutrition');
    expect(element.querySelector('.article-reader__meta')!.textContent).toContain('Jonah Feld');
    expect(element.querySelector('.article-reader__listen')!.textContent).toContain('6 min narration');
    expect(element.querySelector('.article-reader__body strong')!.textContent).toBe('slowly');
  });

  it('Should strip unsafe markup from the body', () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    fixture.componentRef.setInput('content', '<p onclick="alert(1)">Safe</p><script>alert(1)</script>');
    fixture.detectChanges();

    const body = element.querySelector('[data-cy="readerPreviewBody"]')!;
    expect(body.querySelector('script')).toBeNull();
    expect(body.querySelector('p')!.hasAttribute('onclick')).toBe(false);
  });

  it('Should show placeholders when the article is empty', () => {
    fixture.detectChanges();

    expect(element.textContent).toContain('Untitled article');
    expect(element.textContent).toContain('Nothing to preview yet.');
    expect(element.querySelector('.article-reader__listen')).toBeNull();
  });

  it('Should hide a thumbnail that fails to load until the URL changes', () => {
    fixture.componentRef.setInput('thumbnail', 'https://example.com/broken.png');
    fixture.detectChanges();
    element.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(element.querySelector('img')).toBeNull();

    fixture.componentRef.setInput('thumbnail', 'https://example.com/ok.png');
    fixture.detectChanges();
    expect(element.querySelector('img')).not.toBeNull();
  });
});
