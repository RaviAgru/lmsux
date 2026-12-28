import {
  AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, EventEmitter,
  Input, Output, ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * DOM-81 · Rich text editor
 *
 * 🚩 The SDS Rich Text Editor page (`8015-3169`) is EMPTY in the library we can
 * read, so this is composed from verified primitives — Text Area field chrome,
 * Button/Icon for the toolbar, Divider for the separators — rather than
 * transcribed from a spec. Re-verify when the artefact lands (master reference
 * §12.10). Do not treat this file as the SDS contract.
 *
 * Uses `document.execCommand`, which is deprecated but is still the only
 * cross-browser contenteditable formatting API without pulling in a dependency.
 * When this is replaced, the public API here (`html` in/out) should not change.
 */
@Component({
  selector: 'lms-rich-text-editor',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './rich-text-editor.component.html',
  styleUrls: ['./rich-text-editor.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RichTextEditorComponent implements AfterViewInit {
  /** Banana-in-a-box: `[(html)]` works from the host. */
  @Input() html = '';
  @Output() htmlChange = new EventEmitter<string>();

  @Input() placeholder = '';
  @Input() footNote = '';

  @ViewChild('surface') surfaceRef?: ElementRef<HTMLElement>;

  readonly tools: Array<{ cmd: string; label: string; title: string }> = [
    { cmd: 'bold',                 label: 'B',  title: 'Bold' },
    { cmd: 'italic',               label: 'I',  title: 'Italic' },
    { cmd: 'underline',            label: 'U',  title: 'Underline' },
    { cmd: 'insertUnorderedList',  label: '•',  title: 'Bulleted list' },
    { cmd: 'insertOrderedList',    label: '1.', title: 'Numbered list' },
    { cmd: 'createLink',           label: '🔗', title: 'Insert link' },
    { cmd: 'removeFormat',         label: '⌫',  title: 'Clear formatting' },
  ];

  get charCount(): number {
    return (this.surfaceRef?.nativeElement.textContent || '').trim().length;
  }

  /** Written on init only — re-writing on every change would move the caret. */
  ngAfterViewInit(): void {
    const el = this.surfaceRef?.nativeElement;
    if (el && this.html) { el.innerHTML = this.html; }
  }

  run(cmd: string, event: Event): void {
    event.preventDefault();          // keep the selection in the surface
    const el = this.surfaceRef?.nativeElement;
    el?.focus();
    if (cmd === 'createLink') {
      const href = window.prompt('Link URL');
      if (!href) { return; }
      document.execCommand('createLink', false, href);
    } else {
      document.execCommand(cmd, false, undefined);
    }
    this.emit();
  }

  emit(): void {
    const el = this.surfaceRef?.nativeElement;
    if (!el) { return; }
    this.html = el.innerHTML;
    this.htmlChange.emit(this.html);
  }
}
