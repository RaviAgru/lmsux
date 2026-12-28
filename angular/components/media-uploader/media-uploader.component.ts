import { ChangeDetectionStrategy, Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';   // [(ngModel)] on the URL field

/**
 * DOM-79 · Media uploader
 * [SDS: Uploader — node-id=24971-41438]
 *
 * Dropzone plus URL paste. Four visual states come straight from the Figma:
 * dashed `border/neutralGrey/light3` at rest, `neutralGrey/hover` on hover,
 * solid 2px `primary/full` with an inverted charcoal disc while dragging, and a
 * grey fill when disabled.
 *
 * It accepts a dropped URL as well as a dropped file, because "paste a link" and
 * "drop a link" are the same intent and users try both.
 *
 * Type-agnostic: `accept`, `maxBytes` and `hint` are inputs, so the same
 * component serves video, File & PDF and SCORM.
 */
export interface UploaderRejection {
  reason: 'too-large' | 'wrong-type' | 'bad-url';
  message: string;
}

@Component({
  selector: 'lms-media-uploader',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './media-uploader.component.html',
  styleUrls: ['./media-uploader.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MediaUploaderComponent {
  /** MIME/extension list for the file picker, e.g. 'video/mp4,.mp4'. */
  @Input() accept = '';
  /** Shown under the label, e.g. 'MP4, WEBM, MOV, AVI (2 GB)'. */
  @Input() hint = '';
  @Input() maxBytes: number | null = null;
  /** MIME prefix a dropped file must carry, e.g. 'video/'. Empty = accept any. */
  @Input() mimePrefix = '';
  @Input() disabled = false;
  /** Set false to hide the URL row — SCORM packages have no URL form. */
  @Input() allowUrl = true;
  @Input() urlPlaceholder = 'https://…';

  @Output() fileChosen = new EventEmitter<File>();
  @Output() urlChosen = new EventEmitter<string>();
  @Output() rejected = new EventEmitter<UploaderRejection>();

  isDragover = false;
  urlDraft = '';

  private dragDepth = 0;

  /* Drag events are counted rather than toggled: dragging across a child fires
     dragleave on the parent, which would flicker the state off mid-drag. */
  @HostListener('dragenter', ['$event'])
  onDragEnter(event: DragEvent): void {
    if (this.disabled) { return; }
    event.preventDefault();
    this.dragDepth++;
    this.isDragover = true;
  }

  @HostListener('dragover', ['$event'])
  onDragOver(event: DragEvent): void {
    if (!this.disabled) { event.preventDefault(); }
  }

  @HostListener('dragleave')
  onDragLeave(): void {
    this.dragDepth = Math.max(0, this.dragDepth - 1);
    if (this.dragDepth === 0) { this.isDragover = false; }
  }

  @HostListener('drop', ['$event'])
  onDrop(event: DragEvent): void {
    if (this.disabled) { return; }
    event.preventDefault();
    this.dragDepth = 0;
    this.isDragover = false;

    const dt = event.dataTransfer;
    if (dt?.files?.length) { this.take(dt.files[0]); return; }
    const text = dt?.getData('text/uri-list') || dt?.getData('text/plain');
    if (text) { this.submitUrl(text); }
  }

  onFileInput(input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = '';                 // so re-picking the same file re-fires
    if (file) { this.take(file); }
  }

  submitUrl(raw: string): void {
    const value = (raw || '').trim();
    let ok = false;
    try {
      ok = /^https?:$/.test(new URL(value).protocol);
    } catch { ok = false; }
    if (!ok) {
      this.rejected.emit({ reason: 'bad-url', message: 'That does not look like a valid http(s) URL.' });
      return;
    }
    this.urlDraft = '';
    this.urlChosen.emit(value);
  }

  private take(file: File): void {
    if (this.maxBytes != null && file.size > this.maxBytes) {
      this.rejected.emit({
        reason: 'too-large',
        message: `${file.name} is ${this.formatBytes(file.size)} — the limit is ${this.formatBytes(this.maxBytes)}.`,
      });
      return;
    }
    if (this.mimePrefix && file.type && !file.type.startsWith(this.mimePrefix)) {
      this.rejected.emit({ reason: 'wrong-type', message: `${file.name} is not the expected file type.` });
      return;
    }
    this.fileChosen.emit(file);
  }

  private formatBytes(b: number): string {
    if (b < 1024) { return `${b} B`; }
    const units = ['KB', 'MB', 'GB'];
    let v = b / 1024;
    let i = 0;
    while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
    return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
  }
}
