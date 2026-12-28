import {
  AfterViewChecked, ChangeDetectionStrategy, Component, ElementRef, EventEmitter,
  HostListener, Input, Output, ViewChild,
} from '@angular/core';
import { positionOverlay } from '../../overlay-position';
import { CommonModule } from '@angular/common';
import { CourseRowAction } from '../../lms.models';

interface KebabItem {
  action: CourseRowAction;
  label: string;
  destructive?: boolean;
}

/**
 * DOM-70 · Row action cluster
 * [SDS: Button/Icon — node-id=6673-111632] ×3 + [SDS: Contextual Menu]
 *
 * The three row actions from the design: user assignment (person-add),
 * course settings (gear), and a kebab menu. The first two open side panels
 * that are built later — this component only emits the intent.
 */
@Component({
  selector: 'lms-row-action-cluster',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './row-action-cluster.component.html',
  styleUrls: ['./row-action-cluster.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RowActionClusterComponent implements AfterViewChecked {
  @ViewChild('kebabTrigger') kebabTrigger?: ElementRef<HTMLElement>;
  @ViewChild('kebabMenu') kebabMenu?: ElementRef<HTMLElement>;
  private placed = false;
  @Input() courseTitle = '';
  @Input() canEdit = true;
  @Input() canDelete = true;
  /** Row actions are suppressed while the row is part of a bulk selection —
   *  acting on one row mid-bulk is ambiguous, so the bulk bar owns the intent. */
  @Input() disabled = false;

  @Output() actionSelected = new EventEmitter<CourseRowAction>();

  kebabOpen = false;

  constructor(private host: ElementRef<HTMLElement>) {}

  get kebabItems(): KebabItem[] {
    const items: KebabItem[] = [
      { action: 'preview',        label: 'Preview as learner' },
      { action: 'duplicate',      label: 'Duplicate course' },
      { action: 'new_version',    label: 'Create new version' },
      { action: 'move_to_folder', label: 'Move to folder' },
    ];
    if (this.canEdit)   { items.push({ action: 'retire', label: 'Retire course' }); }
    if (this.canDelete) { items.push({ action: 'delete', label: 'Delete course', destructive: true }); }
    return items;
  }

  emit(action: CourseRowAction): void {
    if (this.disabled) { return; }
    this.kebabOpen = false;
    this.actionSelected.emit(action);
  }

  toggleKebab(): void {
    if (this.disabled) { return; }
    this.kebabOpen = !this.kebabOpen;
  }

  trackByAction = (_: number, i: KebabItem) => i.action;

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.kebabOpen && !this.host.nativeElement.contains(event.target as Node)) {
      this.kebabOpen = false;
    }
  }

  ngAfterViewChecked(): void {
    // Place once per open. The menu is fixed-position because the table's
    // scroll region clips it and later rows' sticky cells paint over it.
    if (this.kebabOpen && this.kebabMenu && this.kebabTrigger && !this.placed) {
      positionOverlay(this.kebabTrigger.nativeElement, this.kebabMenu.nativeElement, { align: 'right' });
      this.placed = true;
    } else if (!this.kebabOpen) {
      this.placed = false;
    }
  }

  // Fixed coordinates go stale on scroll, so dismiss rather than track.
  @HostListener('window:scroll', ['$event'])
  @HostListener('window:resize')
  onViewportChange(): void { this.kebabOpen = false; }

  @HostListener('document:keydown.escape')
  onEscape(): void { this.kebabOpen = false; }
}
