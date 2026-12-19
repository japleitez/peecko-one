import { Component, Input, ViewEncapsulation } from '@angular/core';

export type ReaderTheme = 'light' | 'sepia' | 'dark';

/**
 * Shows an article the way the mobile reader does, in one of its three themes.
 *
 * View encapsulation is off because the article body is bound with [innerHTML] and would not
 * match scoped selectors. Every rule in the stylesheet is nested under .article-reader instead.
 */
@Component({
  standalone: true,
  selector: 'jhi-article-reader-preview',
  templateUrl: './article-reader-preview.component.html',
  styleUrls: ['./article-reader-preview.component.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class ArticleReaderPreviewComponent {
  @Input() theme: ReaderTheme = 'light';
  @Input() title?: string | null;
  @Input() category?: string | null;
  @Input() byline?: string | null;
  @Input() duration?: number | null;
  @Input() thumbnail?: string | null;
  @Input() hasAudio = false;
  /** Article body as HTML, sanitized by Angular through [innerHTML]. */
  @Input() content?: string | null;

  /** URL of the last thumbnail that failed to load; the plain artwork is shown in its place. */
  failedThumbnail: string | null = null;

  onThumbnailError(): void {
    this.failedThumbnail = this.thumbnail ?? null;
  }
}
