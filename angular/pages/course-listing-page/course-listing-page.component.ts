import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CourseTableComponent } from '../../components/course-table/course-table.component';
import { FolderFilterComponent } from '../../components/folder-filter/folder-filter.component';
import { CreateFolderModalComponent } from '../../components/create-folder-modal/create-folder-modal.component';
import { TablePaginationComponent } from '../../components/table-pagination/table-pagination.component';
import { BulkActionBarComponent } from '../../components/bulk-action-bar/bulk-action-bar.component';
import {
  COURSE_TYPE_LABEL, CourseColumn, CourseRow, Folder, FolderChange,
  OBJECTIVE_LABEL, RowActionEvent, SortState,
} from '../../lms.models';

/**
 * CRS-01 · Course Repository (list)
 * Template: TPL-01 · Figma: Learning Management (LMS) → node 14:8713
 *
 * Container component: owns data and intent, renders only registered
 * components. No layout or styling lives in the table itself.
 */
@Component({
  selector: 'lms-course-listing-page',
  standalone: true,
  imports: [
    CommonModule, CourseTableComponent, FolderFilterComponent, CreateFolderModalComponent,
    TablePaginationComponent, BulkActionBarComponent,
  ],
  templateUrl: './course-listing-page.component.html',
  styleUrls: ['./course-listing-page.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseListingPageComponent {
  /** Column order and widths mirror the Figma frame. The trailing action
   *  column is not listed here — the table renders it as a pinned rail. */
  columns: CourseColumn[] = [
    { key: 'select',       label: '',              width: 48, sortable: false },
    { key: 'title',        label: 'Course Name',   width: 279 },
    { key: 'folder',       label: 'Folder',        width: 200 },
    { key: 'contributors', label: 'Contributors',  width: 220 },
    { key: 'status',       label: 'Status',        width: 160 },
    { key: 'language',     label: 'Language',      width: 160 },
    { key: 'lastModified', label: 'Last Modified', width: 160 },
    { key: 'type',         label: 'Course Type',       width: 180 },
    { key: 'difficulty',   label: 'Difficulty Level',  width: 150 },
    { key: 'objective',    label: 'Learning Objective', width: 180 },
    { key: 'enrolled',     label: 'Enrolled',          width: 120 },
  ];

  folders: Folder[] = [];
  courses: CourseRow[] = [];
  allCourses: CourseRow[] = [];

  selectedFolderId: string | null = null;
  selectedStatus: string | null = null;
  searchTerm = '';

  loading = false;
  createFolderOpen = false;
  savingFolder = false;

  currentPage = 1;
  pageSize = 10;
  sort: SortState = { key: null, direction: 'asc' };

  /** Ids of selected rows. Survives paging — selection is not page-scoped. */
  selectedIds = new Set<string>();

  /** Set when the create-folder modal is opened from the bulk bar, so the new
   *  folder can be applied to the selection as soon as it is saved. */
  private pendingBulkMove = false;

  get totalLabel(): string { return `${this.allCourses.length} Courses`; }

  get folderNames(): string[] { return this.folders.map(f => f.name); }

  get hasActiveFilters(): boolean {
    return !!this.selectedFolderId || !!this.selectedStatus || !!this.searchTerm.trim();
  }

  get selectedCount(): number { return this.selectedIds.size; }

  get allPagesSelected(): boolean {
    return this.courses.length > 0 && this.selectedIds.size === this.courses.length;
  }

  /** "Select all" in the bulk bar spans every filtered record, not just this page. */
  selectAllPages(): void {
    this.courses.forEach(c => { c.selected = true; this.selectedIds.add(c.id); });
  }

  get totalFiltered(): number { return this.courses.length; }

  /** The slice actually rendered by the table — sorted, then paged. */
  get pagedCourses(): CourseRow[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.sortedCourses.slice(start, start + this.pageSize);
  }

  private get sortedCourses(): CourseRow[] {
    if (!this.sort.key) { return this.courses; }
    const key = this.sort.key;
    const dir = this.sort.direction === 'asc' ? 1 : -1;
    return [...this.courses].sort((a, b) => {
      const av = this.sortValue(a, key);
      const bv = this.sortValue(b, key);
      if (av < bv) { return -1 * dir; }
      if (av > bv) { return 1 * dir; }
      return 0;
    });
  }

  /** One comparable value per column, so the sort matches what the cell shows. */
  private sortValue(c: CourseRow, key: string): string | number {
    switch (key) {
      case 'title':        return c.title.toLowerCase();
      // Courses with no folder sort last in either direction's natural order.
      case 'folder':       return c.folderId
        ? (this.folders.find(f => f.id === c.folderId)?.name ?? '').toLowerCase()
        : '\uffff';
      case 'contributors': return (c.contributors[0]?.name ?? '').toLowerCase();
      case 'status':       return ['draft','in_review','published','retired','archived'].indexOf(c.status);
      case 'language':     return (c.languages[0] ?? '').toLowerCase();
      case 'lastModified': return new Date(c.lastModified).getTime();
      case 'type':         return COURSE_TYPE_LABEL[c.deliveryType];
      // Ordered by progression, not alphabetically — Advanced after Intermediate.
      case 'difficulty':   return c.difficulty ? ['beginner','intermediate','advanced'].indexOf(c.difficulty) : -1;
      case 'objective':    return c.learningObjective ? OBJECTIVE_LABEL[c.learningObjective] : '\uffff';
      case 'enrolled':     return c.enrolledCount;
      default:             return '';
    }
  }

  onSortChanged(sort: SortState): void {
    this.sort = sort;
    this.currentPage = 1;   // a new order invalidates the current page
  }

  onPageChange(page: number): void { this.currentPage = page; }

  onPageSizeChange(size: number): void {
    this.pageSize = size;
    this.currentPage = 1;
  }

  // --- Filtering -------------------------------------------------------------

  onFolderSelected(folderId: string | null): void {
    this.selectedFolderId = folderId;
    this.applyFilters();
  }

  onSearch(term: string): void {
    this.searchTerm = term;
    this.applyFilters();
  }

  /** Ids of a folder and every folder beneath it. */
  private folderSubtreeIds(folderId: string): Set<string> {
    const ids = new Set<string>([folderId]);
    let grew = true;
    while (grew) {
      grew = false;
      this.folders.forEach(f => {
        if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) { ids.add(f.id); grew = true; }
      });
    }
    return ids;
  }

  private applyFilters(): void {
    const term = this.searchTerm.trim().toLowerCase();
    // Filtering to a parent folder includes everything nested inside it —
    // otherwise selecting a root folder would look empty.
    const scope = this.selectedFolderId ? this.folderSubtreeIds(this.selectedFolderId) : null;
    this.courses = this.allCourses.filter(c => {
      if (scope && (!c.folderId || !scope.has(c.folderId))) { return false; }
      if (this.selectedStatus && c.status !== this.selectedStatus) { return false; }
      if (term && !c.title.toLowerCase().includes(term)) { return false; }
      return true;
    });
    const lastPage = Math.max(1, Math.ceil(this.courses.length / this.pageSize));
    if (this.currentPage > lastPage) { this.currentPage = lastPage; }
  }

  // --- Folders ---------------------------------------------------------------

  openCreateFolder(): void { this.createFolderOpen = true; }

  onFolderCreated(payload: { name: string; parentId: string | null }): void {
    this.savingFolder = true;
    // TODO_DATA — replace with CourseService.createFolder(name, parentId)
    const parent = this.folders.find(f => f.id === payload.parentId);
    const folder: Folder = {
      id: `fld_${Date.now()}`,
      name: payload.name,
      parentId: payload.parentId,
      depth: parent ? parent.depth + 1 : 0,
      courseCount: 0,
    };
    this.folders = [...this.folders, folder];
    this.savingFolder = false;
    this.createFolderOpen = false;

    if (this.pendingBulkMove) {
      this.pendingBulkMove = false;
      this.onBulkMoveTo(folder.id);
    }
  }

  onFolderChanged(change: FolderChange): void {
    // TODO_DATA — replace with CourseService.moveCourse(courseId, folderId)
    const course = this.allCourses.find(c => c.id === change.courseId);
    if (course) { course.folderId = change.folderId; }
    this.recountFolders();
    this.applyFilters();
  }

  private recountFolders(): void {
    this.folders = this.folders.map(f => ({
      ...f,
      courseCount: this.allCourses.filter(c => c.folderId === f.id).length,
    }));
  }

  // --- Row intent ------------------------------------------------------------

  onRowOpened(courseId: string): void {
    // TODO_ROUTING — navigate to CRS-03 Course Builder
    console.log('open course', courseId);
  }

  onRowAction(event: RowActionEvent): void {
    switch (event.action) {
      case 'assign_users':
        // TODO_PANEL — User Assignment side panel (built later)
        break;
      case 'course_settings':
        // TODO_PANEL — Course Settings side panel (built later)
        break;
      default:
        // TODO_DATA — remaining kebab actions
        break;
    }
  }

  onSelectionChanged(ids: string[]): void {
    // The table reports selection for the current page only; merge it into the
    // full set so paging away does not silently drop rows from the selection.
    const pageIds = new Set(this.pagedCourses.map(c => c.id));
    pageIds.forEach(id => this.selectedIds.delete(id));
    ids.forEach(id => this.selectedIds.add(id));
  }

  // --- Bulk actions ----------------------------------------------------------

  onBulkMoveTo(folderId: string | null): void {
    // TODO_DATA — replace with CourseService.moveCourses(ids, folderId)
    this.allCourses
      .filter(c => this.selectedIds.has(c.id))
      .forEach(c => (c.folderId = folderId));
    this.clearSelection();
    this.recountFolders();
    this.applyFilters();
  }

  onBulkCreateFolder(): void {
    this.pendingBulkMove = true;
    this.createFolderOpen = true;
  }

  clearSelection(): void {
    this.selectedIds.clear();
    this.allCourses.forEach(c => (c.selected = false));
  }
}
