import {
  ChangeDetectionStrategy, Component, ElementRef, EventEmitter,
  HostListener, Input, Output,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { buildFolderTree, flattenFolderTree, Folder, FolderTreeNode } from '../../lms.models';

/**
 * DOM-67 · Folder filter dropdown
 * [SDS: Dropdown — node-id=6673-124174] · 32px trigger, count badge
 *
 * Filters the course list by folder. The last item in the list is a
 * "Create new folder" action which opens DOM-68 rather than selecting a value.
 */
@Component({
  selector: 'lms-folder-filter',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './folder-filter.component.html',
  styleUrls: ['./folder-filter.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FolderFilterComponent {
  @Input() set folders(value: Folder[]) {
    this._folders = value ?? [];
    this.tree = flattenFolderTree(buildFolderTree(this._folders));
    // Parents start expanded — a collapsed-by-default tree hides the very
    // options most admins are looking for.
    this.tree.filter(n => n.children.length).forEach(n => this.expanded.add(n.id));
  }
  get folders(): Folder[] { return this._folders; }
  private _folders: Folder[] = [];

  /** Depth-first, indented for rendering. */
  tree: FolderTreeNode[] = [];

  /** Ids of currently expanded parents. */
  readonly expanded = new Set<string>();

  /** The tree minus anything sitting under a collapsed parent. */
  get visibleTree(): FolderTreeNode[] {
    const hidden = new Set<string>();
    return this.tree.filter(n => {
      if (n.parentId && (hidden.has(n.parentId) || !this.expanded.has(n.parentId))) {
        hidden.add(n.id);
        return false;
      }
      return true;
    });
  }

  isExpanded(f: FolderTreeNode): boolean { return this.expanded.has(f.id); }

  /** Toggling expansion must not also select the folder. */
  toggleExpanded(f: FolderTreeNode, event: MouseEvent): void {
    event.stopPropagation();
    this.expanded.has(f.id) ? this.expanded.delete(f.id) : this.expanded.add(f.id);
  }
  /** null = "All Folders" */
  @Input() selectedFolderId: string | null = null;
  @Input() disabled = false;

  @Output() folderSelected = new EventEmitter<string | null>();
  @Output() createFolderRequested = new EventEmitter<void>();

  isOpen = false;

  constructor(private host: ElementRef<HTMLElement>) {}

  get triggerLabel(): string {
    if (!this.selectedFolderId) { return 'All Folders'; }
    return this.folders.find(f => f.id === this.selectedFolderId)?.name ?? 'All Folders';
  }

  /** Total across folders, shown as a count badge. Capped at 99+ per SDS. */
  get countLabel(): string {
    // A folder's badge counts its whole subtree — filtering to a parent shows
    // its descendants' courses too, so the badge must agree with the result set.
    const total = this.selectedFolderId
      ? this.tree.find(f => f.id === this.selectedFolderId)?.rollupCount ?? 0
      : this.folders.reduce((sum, f) => sum + f.courseCount, 0);
    return total > 99 ? '99+' : String(total);
  }

  toggle(): void {
    if (!this.disabled) { this.isOpen = !this.isOpen; }
  }

  select(folderId: string | null): void {
    this.selectedFolderId = folderId;
    this.isOpen = false;
    this.folderSelected.emit(folderId);
  }

  onCreateFolder(): void {
    this.isOpen = false;
    this.createFolderRequested.emit();
  }

  trackById = (_: number, f: FolderTreeNode) => f.id;

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.isOpen && !this.host.nativeElement.contains(event.target as Node)) {
      this.isOpen = false;
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void { this.isOpen = false; }
}
