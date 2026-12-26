import { AfterViewInit, Directive, ElementRef, HostBinding, HostListener, OnDestroy, Optional, Self } from '@angular/core';
import { NgControl } from '@angular/forms';
import { Subscription } from 'rxjs';

/**
 * Makes a textarea grow (and shrink) with its content, so long text never needs an inner scrollbar.
 * The textarea's `rows` attribute acts as the minimum height.
 *
 * Usage: `<textarea class="form-control" rows="3" jhiAutoResize formControlName="notes"></textarea>`
 */
@Directive({
  selector: 'textarea[jhiAutoResize]',
  standalone: true,
})
export class AutoResizeTextareaDirective implements AfterViewInit, OnDestroy {
  // the height follows the content, so neither an inner scrollbar nor the manual resize handle is needed
  @HostBinding('style.overflow-y') readonly overflowY = 'hidden';
  @HostBinding('style.resize') readonly resizeMode = 'none';

  private valueChangesSubscription?: Subscription;

  constructor(
    private elementRef: ElementRef<HTMLTextAreaElement>,
    @Optional() @Self() private ngControl: NgControl | null,
  ) {}

  ngAfterViewInit(): void {
    this.resize();
    // values set from code (e.g. the form being patched with a loaded entity) do not fire an input event;
    // valueChanges emits after the forms API has written the new value to the textarea
    this.valueChangesSubscription = this.ngControl?.valueChanges?.subscribe(() => this.resize());
  }

  ngOnDestroy(): void {
    this.valueChangesSubscription?.unsubscribe();
  }

  @HostListener('input')
  @HostListener('window:resize')
  resize(): void {
    const textarea = this.elementRef.nativeElement;
    // a hidden textarea measures 0, which would pin it at zero height until the next keystroke
    if (textarea.getClientRects().length === 0) {
      return;
    }
    // collapse first so the textarea can also shrink when text is removed
    textarea.style.height = 'auto';
    // scrollHeight excludes the borders, which a border-box textarea (Bootstrap's default) includes in its height
    const borders = textarea.offsetHeight - textarea.clientHeight;
    textarea.style.height = `${textarea.scrollHeight + borders}px`;
  }
}
