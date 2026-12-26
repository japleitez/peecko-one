import { Component, Input } from '@angular/core';
import { Clipboard } from '@angular/cdk/clipboard';
import { NgbTooltip } from '@ng-bootstrap/ng-bootstrap';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';

/** How long the copy confirmation stays visible, in milliseconds. */
const COPY_MESSAGE_DURATION = 1500;

/** Icon button that copies a text; it is not shown while there is no text. */
@Component({
  standalone: true,
  selector: 'jhi-copy-button',
  templateUrl: './copy-button.component.html',
  imports: [NgbTooltip, FaIconComponent],
})
export class CopyButtonComponent {
  @Input({ required: true }) text: string | null | undefined;
  /** Name of the copied field, e.g. "license" */
  @Input({ required: true }) label!: string;
  /** data-cy of the button */
  @Input() testId?: string;

  constructor(protected clipboard: Clipboard) {}

  /** Copies the text to the clipboard and briefly shows the outcome next to the icon. */
  protected copyToClipboard(text: string, tooltip: NgbTooltip): void {
    tooltip.ngbTooltip = this.clipboard.copy(text) ? 'Copied' : 'Copy failed';
    tooltip.open();
    setTimeout(() => tooltip.close(), COPY_MESSAGE_DURATION);
  }
}
