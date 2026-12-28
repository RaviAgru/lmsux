import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * DOM-71 · Table pagination
 * [SDS: Pagination — node-id=27598-8536]
 *
 * Footer rail: record count · page buttons · rows-per-page. Same anatomy as
 * the calibration listing so the two modules read as one product.
 */
@Component({
  selector: 'lms-table-pagination',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './table-pagination.component.html',
  styleUrls: ['./table-pagination.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TablePaginationComponent {
  @Input() totalRecords = 0;
  @Input() currentPage = 1;
  @Input() pageSize = 10;
  @Input() pageSizeOptions: number[] = [10, 25, 50, 100];

  @Output() pageChange = new EventEmitter<number>();
  @Output() pageSizeChange = new EventEmitter<number>();

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalRecords / this.pageSize));
  }

  /** Windowed page list with ellipses, so 400 pages does not render 400 buttons. */
  get pages(): Array<number | '…'> {
    const total = this.totalPages;
    const current = this.currentPage;
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    const out: Array<number | '…'> = [1];
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);
    if (start > 2) { out.push('…'); }
    for (let p = start; p <= end; p++) { out.push(p); }
    if (end < total - 1) { out.push('…'); }
    out.push(total);
    return out;
  }

  get canPrev(): boolean { return this.currentPage > 1; }
  get canNext(): boolean { return this.currentPage < this.totalPages; }

  get rangeLabel(): string {
    if (this.totalRecords === 0) { return '0 records'; }
    const from = (this.currentPage - 1) * this.pageSize + 1;
    const to = Math.min(this.currentPage * this.pageSize, this.totalRecords);
    return `${from}–${to} of ${this.totalRecords} records`;
  }

  goTo(page: number | '…'): void {
    if (page === '…' || page === this.currentPage) { return; }
    if (page < 1 || page > this.totalPages) { return; }
    this.pageChange.emit(page);
  }

  prev(): void { if (this.canPrev) { this.pageChange.emit(this.currentPage - 1); } }
  next(): void { if (this.canNext) { this.pageChange.emit(this.currentPage + 1); } }

  onPageSize(value: string): void { this.pageSizeChange.emit(Number(value)); }

  trackByPage = (i: number, p: number | '…') => `${p}-${i}`;
}
