import {
  ChangeDetectionStrategy, Component, EventEmitter, Input, Output,
} from '@angular/core';
import { positionOverlay, positionSideCard } from '../../overlay-position';
import { CommonModule } from '@angular/common';
import { FolderCellEditorComponent } from '../folder-cell-editor/folder-cell-editor.component';
import { RowActionClusterComponent } from '../row-action-cluster/row-action-cluster.component';
import {
  COURSE_STATUS_META, COURSE_TYPE_LABEL, CourseColumn, CourseRow, CourseRowAction,
  DIFFICULTY_LABEL, Folder, FolderChange, OBJECTIVE_LABEL, RowActionEvent, SortState,
} from '../../lms.models';

/**
 * GLB-01 · Data Table — variant: `sticky-action-column`
 * [SDS: Table — node-id=26561-286370] · 40px header, 52px rows
 *
 * The scrolling model is the point of this variant: the action column is
 * pinned to the right edge while every other column scrolls horizontally
 * underneath it. That is achieved with `position: sticky` on the trailing
 * cell rather than a second overlaid table, so row hover, keyboard order
 * and screen-reader row association all stay intact.
 */
@Component({
  selector: 'lms-course-table',
  standalone: true,
  imports: [CommonModule, FolderCellEditorComponent, RowActionClusterComponent],
  templateUrl: './course-table.component.html',
  styleUrls: ['./course-table.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseTableComponent {
  @Input() columns: CourseColumn[] = [];
  @Input() rows: CourseRow[] = [];
  @Input() folders: Folder[] = [];
  @Input() loading = false;
  /** Distinguishes "no courses yet" from "no results for these filters". */
  @Input() hasActiveFilters = false;
  @Input() sort: SortState = { key: null, direction: 'asc' };

  @Output() rowOpened      = new EventEmitter<string>();
  @Output() selectionChanged = new EventEmitter<string[]>();
  @Output() folderChanged  = new EventEmitter<FolderChange>();
  @Output() rowAction      = new EventEmitter<RowActionEvent>();
  @Output() createFirstCourse = new EventEmitter<void>();
  @Output() sortChanged = new EventEmitter<SortState>();

  readonly statusMeta = COURSE_STATUS_META;
  readonly typeLabel = COURSE_TYPE_LABEL;
  readonly difficultyLabel = DIFFICULTY_LABEL;
  readonly objectiveLabel = OBJECTIVE_LABEL;

  /** Width of the scrolling region — drives the horizontal overflow. */
  get scrollWidth(): number {
    return this.columns.reduce((sum, c) => sum + c.width, 0);
  }

  isSortable(col: CourseColumn): boolean {
    return col.sortable !== false && col.key !== 'select';
  }

  sortStateFor(col: CourseColumn): 'asc' | 'desc' | null {
    return this.sort.key === col.key ? this.sort.direction : null;
  }

  ariaSortFor(col: CourseColumn): string {
    const s = this.sortStateFor(col);
    return s === 'asc' ? 'ascending' : s === 'desc' ? 'descending' : 'none';
  }

  /** asc → desc → unsorted, matching calibration. */
  onSort(col: CourseColumn): void {
    if (!this.isSortable(col)) { return; }
    if (this.sort.key !== col.key) {
      this.sortChanged.emit({ key: col.key, direction: 'asc' });
    } else if (this.sort.direction === 'asc') {
      this.sortChanged.emit({ key: col.key, direction: 'desc' });
    } else {
      this.sortChanged.emit({ key: null, direction: 'asc' });
    }
  }

  /**
   * Hover cards (contributor / language "+N") are fixed-positioned so the scroll
   * container cannot clip them on the lower rows — the same constraint as the
   * row menus. CSS `:hover` cannot compute coordinates, so place them the
   * moment they are revealed.
   */
  onHoverCardEnter(event: Event): void {
    const wrap = (event.target as HTMLElement)?.closest('.sds-tooltip-wrapper') as HTMLElement | null;
    const card = wrap?.querySelector('.sds-tooltip-card') as HTMLElement | null;
    if (!wrap || !card) { return; }
    positionSideCard(wrap, card);
  }

  get allSelected(): boolean {
    return this.rows.length > 0 && this.rows.every(r => r.selected);
  }

  get someSelected(): boolean {
    return this.rows.some(r => r.selected) && !this.allSelected;
  }

  get isEmpty(): boolean { return !this.loading && this.rows.length === 0; }

  toggleAll(checked: boolean): void {
    this.rows.forEach(r => (r.selected = checked));
    this.emitSelection();
  }

  toggleRow(row: CourseRow, checked: boolean): void {
    row.selected = checked;
    this.emitSelection();
  }

  onFolderChanged(courseId: string, folderId: string | null): void {
    this.folderChanged.emit({ courseId, folderId });
  }

  onRowAction(courseId: string, action: CourseRowAction): void {
    this.rowAction.emit({ courseId, action });
  }

  trackByContributor = (_: number, c: { id?: string; name: string }) => c.id ?? c.name;
  trackByRow = (_: number, r: CourseRow) => r.id;
  trackByCol = (_: number, c: CourseColumn) => c.key;

  private emitSelection(): void {
    this.selectionChanged.emit(this.rows.filter(r => r.selected).map(r => r.id));
  }
}
