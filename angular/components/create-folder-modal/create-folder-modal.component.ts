import {
  ChangeDetectionStrategy, Component, EventEmitter, Input, Output,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  buildFolderTree, flattenFolderTree, Folder, FolderTreeNode, MAX_FOLDER_DEPTH,
} from '../../lms.models';

/**
 * DOM-68 · Create Folder modal
 * [SDS: Modal — node-id=6673-138474 family]
 *
 * Opened from DOM-67's "Create new folder" action and from the kebab's
 * "Move to folder" flow. Name is the only field; validation is inline.
 */
@Component({
  selector: 'lms-create-folder-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './create-folder-modal.component.html',
  styleUrls: ['./create-folder-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CreateFolderModalComponent {
  @Input() open = false;
  @Input() saving = false;
  /** Existing names, used to block duplicates before a round-trip. */
  @Input() existingNames: string[] = [];

  @Input() set folders(value: Folder[]) {
    // Only folders that can still take a child are offerable as a parent.
    this.parentOptions = flattenFolderTree(buildFolderTree(value ?? []))
      .filter(f => f.depth < MAX_FOLDER_DEPTH - 1);
  }

  @Output() saved = new EventEmitter<{ name: string; parentId: string | null }>();
  @Output() cancelled = new EventEmitter<void>();

  parentOptions: FolderTreeNode[] = [];
  parentId: string | null = null;
  folderName = '';
  touched = false;

  readonly maxDepth = MAX_FOLDER_DEPTH;

  trackById = (_: number, f: FolderTreeNode) => f.id;

  get trimmed(): string { return this.folderName.trim(); }

  get error(): string | null {
    if (!this.touched) { return null; }
    if (!this.trimmed) { return 'Folder name is required.'; }
    if (this.trimmed.length > 60) { return 'Keep the name under 60 characters.'; }
    const clash = this.existingNames
      .some(n => n.trim().toLowerCase() === this.trimmed.toLowerCase());
    if (clash) { return 'A folder with this name already exists.'; }
    return null;
  }

  get canSave(): boolean {
    return !!this.trimmed && !this.saving &&
      this.trimmed.length <= 60 &&
      !this.existingNames.some(n => n.trim().toLowerCase() === this.trimmed.toLowerCase());
  }

  onSave(): void {
    this.touched = true;
    if (this.canSave) { this.saved.emit({ name: this.trimmed, parentId: this.parentId }); }
  }

  onCancel(): void {
    this.reset();
    this.cancelled.emit();
  }

  /** Call after a successful save so the next open starts clean. */
  reset(): void {
    this.folderName = '';
    this.parentId = null;
    this.touched = false;
  }
}
