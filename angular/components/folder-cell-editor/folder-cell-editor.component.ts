import {
  AfterViewChecked, ChangeDetectionStrategy, Component, ElementRef, EventEmitter,
  HostListener, Input, Output, ViewChild,
} from '@angular/core';
import { positionOverlay } from '../../overlay-position';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { buildFolderTree, flattenFolderTree, Folder, FolderTreeNode } from '../../lms.models';

/**
 * DOM-69 · Inline folder cell editor
 * [SDS: Dropdown — node-id=6673-124174] rendered inside a table cell.
 *
 * Reads as plain text with a pencil affordance on row hover. Clicking the
 * pencil swaps the cell contents in place for a dropdown — the row never
 * shifts height, so the table does not reflow while editing.
 */
@Component({
  selector: 'lms-folder-cell-editor',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './folder-cell-editor.component.html',
  styleUrls: ['./folder-cell-editor.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FolderCellEditorComponent implements AfterViewChecked {
  @ViewChild('editTrigger') editTrigger?: ElementRef<HTMLElement>;
  @ViewChild('editList') editList?: ElementRef<HTMLElement>;
  private placed = false;
  @Input() set folders(value: Folder[]) {
    this._folders = value ?? [];
    this.tree = flattenFolderTree(buildFolderTree(this._folders));
  }
  get folders(): Folder[] { return this._folders; }
  private _folders: Folder[] = [];

  tree: FolderTreeNode[] = [];
  @Input() folderId: string | null = null;
  @Input() courseTitle = '';
  @Input() readOnly = false;
  @Input() saving = false;

  @Output() folderChanged = new EventEmitter<string | null>();

  isEditing = false;
  query = '';

  constructor(private host: ElementRef<HTMLElement>) {}

  /** Label shown in the read state. No folder reads as an em dash — a real
   *  placeholder rather than a word that could be mistaken for a folder name. */
  get folderName(): string {
    if (!this.folderId) { return '—'; }
    return this.folders.find(f => f.id === this.folderId)?.name ?? '—';
  }

  /** Label used inside the dropdown, where "—" would be meaningless. */
  get folderOptionLabel(): string {
    if (!this.folderId) { return 'No folder'; }
    return this.folders.find(f => f.id === this.folderId)?.name ?? 'No folder';
  }

  get isNo folder(): boolean { return !this.folderId; }

  startEdit(): void {
    if (!this.readOnly && !this.saving) { this.isEditing = true; this.query = ''; }
  }

  /**
   * Rows for the picker. A query keeps matching folders *plus their ancestors*,
   * so a deep match still reads in context instead of appearing at the root.
   * While searching the tree is already pruned, so chevrons are suppressed.
   */
  get visibleRows(): FolderTreeNode[] {
    const q = this.query.trim().toLowerCase();
    if (!q) {
      const hidden = new Set<string>();
      return this.tree.filter(n => {
        if (n.parentId && (hidden.has(n.parentId) || !this.expanded.has(n.parentId))) {
          hidden.add(n.id);
          return false;
        }
        return true;
      });
    }
    const keep = new Set<string>();
    this.tree.forEach(f => {
      if (!f.name.toLowerCase().includes(q)) { return; }
      keep.add(f.id);
      let p = f.parentId;
      while (p) { keep.add(p); p = this._folders.find(x => x.id === p)?.parentId ?? null; }
    });
    return this.tree.filter(f => keep.has(f.id));
  }

  get isSearching(): boolean { return this.query.trim().length > 0; }

  readonly expanded = new Set<string>();
  isExpanded(f: FolderTreeNode): boolean { return this.expanded.has(f.id); }
  hasChildren(f: FolderTreeNode): boolean { return f.children.length > 0; }
  toggleExpanded(f: FolderTreeNode, event: MouseEvent): void {
    event.stopPropagation();
    this.expanded.has(f.id) ? this.expanded.delete(f.id) : this.expanded.add(f.id);
  }

  cancel(): void { this.isEditing = false; }

  select(folderId: string | null): void {
    this.isEditing = false;
    if (folderId !== this.folderId) {
      this.folderId = folderId;
      this.folderChanged.emit(folderId);
    }
  }

  trackById = (_: number, f: FolderTreeNode) => f.id;

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.isEditing && !this.host.nativeElement.contains(event.target as Node)) {
      this.isEditing = false;
    }
  }

  ngAfterViewChecked(): void {
    if (this.isEditing && this.editList && this.editTrigger && !this.placed) {
      positionOverlay(this.editTrigger.nativeElement, this.editList.nativeElement, { matchWidth: true });
      this.placed = true;
    } else if (!this.isEditing) {
      this.placed = false;
    }
  }

  // Scrolling *inside* the list is not a reason to dismiss it — only scrolling
  // the page or the table behind it invalidates the fixed coordinates.
  @HostListener('window:scroll', ['$event'])
  onWindowScroll(event: Event): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest?.('.folder-cell__list')) { return; }
    this.isEditing = false;
  }

  @HostListener('window:resize')
  onViewportResize(): void { this.isEditing = false; }

  @HostListener('document:keydown.escape')
  onEscape(): void { this.isEditing = false; }
}
