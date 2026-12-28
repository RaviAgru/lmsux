import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * GLB-15 · Module sub-nav
 *
 * The Learning module tab rail. Driven entirely by `items` — a page becomes
 * reachable by appearing in that list, never by editing markup in a page.
 * The static-markup-per-page version left every new page behind an `href="#"`.
 *
 * Three states, and the third is the point: a destination whose page does not
 * exist yet renders as dimmed, non-interactive text naming the page ID that
 * will fill it. A link that silently does nothing reads as a bug; this reads
 * as a roadmap.
 */
export interface SubNavItem {
  /** Stable key, matched against `activeKey`. */
  key: string;
  label: string;
  /** Route to navigate to. `null` when the page is not built yet. */
  route: string | null;
  /** Sitemap page ID — surfaced in the tooltip of an unavailable entry. */
  page: string;
}

@Component({
  selector: 'lms-module-sub-nav',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './module-sub-nav.component.html',
  styleUrls: ['./module-sub-nav.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModuleSubNavComponent {
  @Input() items: SubNavItem[] = [];
  @Input() activeKey = '';

  @Output() navigated = new EventEmitter<SubNavItem>();

  isActive(item: SubNavItem): boolean { return item.key === this.activeKey; }

  /** Available = has somewhere to go, and is not where we already are. */
  isAvailable(item: SubNavItem): boolean {
    return !!item.route && !this.isActive(item);
  }

  isUnavailable(item: SubNavItem): boolean {
    return !item.route && !this.isActive(item);
  }

  onNavigate(item: SubNavItem, event: Event): void {
    if (!this.isAvailable(item)) { return; }
    event.preventDefault();
    this.navigated.emit(item);
  }

  trackByKey = (_: number, item: SubNavItem) => item.key;
}
