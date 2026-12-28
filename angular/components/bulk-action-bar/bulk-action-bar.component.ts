import {
  ChangeDetectionStrategy, Component, ElementRef, EventEmitter,
  HostListener, Input, Output,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Folder } from '../../lms.models';

export type BulkAction = 'move_to' | 'cancel';

/**
 * DOM-72 · Bulk action bar
 * [SDS: Button/Primary charcoal — bg/primary/active]
 *
 * Charcoal strip that replaces the toolbar once a row is selected. It occupies
 * the toolbar's own row rather than floating, so the table never shifts down
 * when the selection changes.
 *
 * NOTE: no prior implementation of this pattern was found in the calibration
 * or talent-profile projects — anatomy below follows SDS primitives and the
 * GLB-01 spec ("contextual toolbar slides in at top"). Verify against the
 * canonical pattern if one exists elsewhere.
 */
@Component({
  selector: 'lms-bulk-action-bar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './bulk-action-bar.component.html',
  styleUrls: ['./bulk-action-bar.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BulkActionBarComponent {
  @Input() selectedCount = 0;
  @Input() totalRecords = 0;
  @Input() folders: Folder[] = [];
  /** True once every record across all pages is selected. */
  @Input() allPagesSelected = false;

  @Output() moveTo = new EventEmitter<string | null>();
  @Output() createFolderRequested = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();
  @Output() selectAllPages = new EventEmitter<void>();

  moveOpen = false;
  kebabOpen = false;

  constructor(private host: ElementRef<HTMLElement>) {}

  toggleMove(event: MouseEvent): void {
    event.stopPropagation();
    this.moveOpen = !this.moveOpen;
    this.kebabOpen = false;
  }

  toggleKebab(event: MouseEvent): void {
    event.stopPropagation();
    this.kebabOpen = !this.kebabOpen;
    this.moveOpen = false;
  }

  chooseFolder(folderId: string | null): void {
    this.moveOpen = false;
    this.moveTo.emit(folderId);
  }

  onCreateFolder(): void {
    this.moveOpen = false;
    this.createFolderRequested.emit();
  }

  onCancel(): void {
    this.kebabOpen = false;
    this.cancelled.emit();
  }

  trackById = (_: number, f: Folder) => f.id;

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.host.nativeElement.contains(event.target as Node)) {
      this.moveOpen = false;
      this.kebabOpen = false;
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void { this.moveOpen = false; this.kebabOpen = false; }
}
