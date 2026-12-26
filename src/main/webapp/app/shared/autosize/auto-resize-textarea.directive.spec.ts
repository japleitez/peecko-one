import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { AutoResizeTextareaDirective } from './auto-resize-textarea.directive';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, AutoResizeTextareaDirective],
  template: '<textarea rows="3" jhiAutoResize [formControl]="control"></textarea>',
})
class HostComponent {
  control = new FormControl<string | null>('first line');
}

describe('AutoResizeTextareaDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let textarea: HTMLTextAreaElement;
  let scrollHeight: number;

  beforeEach(() => {
    fixture = TestBed.createComponent(HostComponent);
    textarea = fixture.nativeElement.querySelector('textarea');
    // jsdom does no layout: fake a visible textarea whose content height is scrollHeight
    scrollHeight = 60;
    jest.spyOn(textarea, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    jest.spyOn(textarea, 'scrollHeight', 'get').mockImplementation(() => scrollHeight);
    fixture.detectChanges();
  });

  it('hides the inner scrollbar and the manual resize handle', () => {
    expect(textarea.style.overflowY).toBe('hidden');
    expect(textarea.style.resize).toBe('none');
  });

  it('fits the initial content', () => {
    expect(textarea.style.height).toBe('60px');
  });

  it('grows while the user types', () => {
    scrollHeight = 120;
    textarea.value = 'line 1\nline 2\nline 3\nline 4\nline 5';
    textarea.dispatchEvent(new Event('input'));

    expect(textarea.style.height).toBe('120px');
  });

  it('fits a value set from code', () => {
    scrollHeight = 90;
    fixture.componentInstance.control.setValue('loaded\nnotes\nhere');

    expect(textarea.style.height).toBe('90px');
  });

  it('leaves the height alone while the textarea is hidden', () => {
    jest.spyOn(textarea, 'getClientRects').mockReturnValue([] as unknown as DOMRectList);
    scrollHeight = 0;
    textarea.dispatchEvent(new Event('input'));

    expect(textarea.style.height).toBe('60px');
  });
});
