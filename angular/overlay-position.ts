/**
 * Places a fixed-position overlay against its trigger.
 *
 * Flips above the trigger when there is not enough room below, and clamps to
 * the viewport so a menu near an edge never runs off-screen.
 *
 * Fixed coordinates go stale as soon as anything scrolls, so callers should
 * dismiss the overlay on scroll rather than trying to track it.
 */
export interface OverlayPlacement {
  align?: 'left' | 'right';
  /** Match the trigger's width — used by in-cell editors. */
  matchWidth?: boolean;
  gap?: number;
}

export function positionOverlay(
  trigger: HTMLElement,
  overlay: HTMLElement,
  opts: OverlayPlacement = {},
): void {
  const { align = 'left', matchWidth = false, gap = 4 } = opts;

  // Measure at a neutral position first, otherwise a previous placement skews it.
  overlay.style.visibility = 'hidden';
  overlay.style.top = '0px';
  overlay.style.left = '0px';

  const t = trigger.getBoundingClientRect();
  if (matchWidth) { overlay.style.width = `${t.width}px`; }

  const o = overlay.getBoundingClientRect();
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;

  const roomBelow = vh - t.bottom;
  const flipUp = roomBelow < o.height + gap && t.top > roomBelow;
  const top = flipUp ? t.top - o.height - gap : t.bottom + gap;

  let left = align === 'right' ? t.right - o.width : t.left;
  left = Math.max(8, Math.min(left, vw - o.width - 8));

  overlay.style.top = `${Math.max(8, Math.min(top, vh - o.height - 8))}px`;
  overlay.style.left = `${left}px`;
  overlay.style.visibility = '';
}

/**
 * Place a hover card beside its trigger — SDS default placement: to the right,
 * vertically centred on the row, caret on the card's leading edge. Flips left
 * when the right side has no room, and clamps vertically while keeping the
 * caret aimed at the trigger.
 */
export function positionSideCard(trigger: HTMLElement, card: HTMLElement): void {
  const gap = 12;
  card.classList.remove('is-left');
  card.style.top = '0px';
  card.style.left = '0px';

  const t = trigger.getBoundingClientRect();
  const c = card.getBoundingClientRect();
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;

  let left = t.right + gap;
  if (left + c.width > vw - 8) {
    left = t.left - c.width - gap;
    card.classList.add('is-left');
  }
  left = Math.max(8, left);

  const centre = t.top + t.height / 2;
  const top = Math.max(8, Math.min(centre - c.height / 2, vh - c.height - 8));

  card.style.left = `${Math.round(left)}px`;
  card.style.top = `${Math.round(top)}px`;
  card.style.setProperty('--sds-card-caret-y', `${Math.round(centre - top)}px`);
}
