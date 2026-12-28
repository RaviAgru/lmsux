/* =============================================================================
   QBK-01 · Question Bank
   -----------------------------------------------------------------------------
   The fourth page on the same table surface as `CRS-01`, `OBJ-01` and `ASM-01` —
   one shell, one toolbar contract, one pagination and bulk-strip behaviour — with
   the columns a question bank needs and one thing none of the others have: a bulk
   action that is the reason the page exists.

   **Add to assessment is the primary bulk action, not a kebab item.** A bank of
   items nobody can get into an exam is a filing cabinet. The master reference
   (§7.3) describes this module as the repository that *feeds* assessments, so the
   selection's destination is an assessment and the strip says so in a filled
   button. Delete sits behind the kebab, which is the correct order of likelihood.

   **No question editor here.** `QBK-02` is not built by owner call, so New Question
   and Import are honest stubs. Everything that acts on questions that already
   exist — filter, search, categorise, retire, delete, and above all get them into
   an assessment — is real and writes through `GLB-21`.

   Rows are read-only in one further respect worth stating: a question's stem is
   truncated to one line with the full text on hover, the same rule `CRS-01`'s
   course name follows. A stem is a sentence or two, and a table that wraps them is
   a table you cannot scan.
   ============================================================================= */

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/* ---- Display labels — kept beside the data so wording cannot drift -------- */

/* Matches `question.status` in schema.sql. `active` rather than `published`: a
   question is not published to anyone, it is available to be drawn into an exam. */
const STATUS_META = {
  draft:   { label: 'Draft',   tone: 'neutral' },
  active:  { label: 'Active',  tone: 'success' },
  retired: { label: 'Retired', tone: 'warning' },
};

/* Same wording as `ASM-01`'s nested table — the two show the same field and must
   not name it differently. */
/* `LMSAssessmentStore` owns this now — see its comment. This page kept its own
   copy until 2026-09-04, and went on printing "Scenario" for a retired type and
   raw keys for `fill_blank` and `file_upload` after both were added. */
const QTYPE_LABEL = LMSAssessmentStore.QTYPE_LABEL;

const ORIGIN_LABEL = { manual: 'Authored', imported: 'Imported', ai_generated: 'AI generated' };

/* An ASSESSMENT's status vocabulary, which is not a question's — an assessment is
   `published`, a question is `active`. `DOM-107` lists assessments, so it needs
   this map: reading them through `STATUS_META` printed the raw enum value
   ("published") because that key does not exist there. Wording matches
   `ASM-01`'s so the same record does not read differently on two pages.
   🚩 IT DID, FOR THREE WEEKS. `ASM-01` relabelled this key to **Archived** on
   2026-09-07 and this copy went on printing *Retired* — one assessment reading
   as two different states depending on which page you opened it from, which is
   the exact failure the sentence above promises will not happen. Found
   2026-09-30 while applying the course colour scheme across the other tables.
   The KEY stays `retired`: renaming it is the migration §12.76 still holds. */
const ASM_STATUS_META = {
  draft:     { label: 'Draft',     tone: 'neutral' },
  published: { label: 'Published', tone: 'success' },
  retired:   { label: 'Archived',  tone: 'warning' },
};

/* Declared up here, not beside `DOM-74` further down: `hiddenCols` is initialised
   from it at module scope, and a `const` in the temporal dead zone throws rather
   than reading as undefined. */
const DEFAULT_HIDDEN = ['category', 'points', 'correctPct', 'origin'];

const DIFFICULTY_LABEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const DIFFICULTY_ORDER = ['easy', 'medium', 'hard'];

/* Widths sum to 1678 + 104 for the actions rail = 1782. That is deliberately just
   under a 1920 viewport with the `DOM-92` tree collapsed to its rail, which is the
   affordance for reading the whole table: at 220px on Measures it overflowed by
   18px and put a scrollbar on a view that was otherwise complete. With the tree
   open it scrolls horizontally, the same as `CRS-01`, `OBJ-01` and `ASM-01` — a
   ten-column admin table does not fit a laptop, and `DOM-74` is there to hide the
   columns a given task does not need. */
const COLUMNS = [
  { key: 'select',     label: '',              width: 48,  sortable: false },
  { key: 'stem',       label: 'Question',      width: 420 },
  { key: 'type',       label: 'Type',          width: 140 },
  { key: 'category',   label: 'Category',      width: 190 },
  { key: 'skills',     label: 'Measures',      width: 200 },
  { key: 'difficulty', label: 'Difficulty',    width: 120 },
  { key: 'points',     label: 'Points',        width: 90,  align: 'right' },
  { key: 'correctPct', label: 'Correct',       width: 130 },
  { key: 'usedIn',     label: 'Used in',       width: 200 },
  { key: 'status',     label: 'Status',        width: 120 },
  { key: 'origin',     label: 'Origin',        width: 140 },
];

let questions = [];
/* 25, not 10 (owner call 2026-09-09). Ten rows left most of the page empty
   below the table — the listing looked like it had run out rather than paged. */
let currentPage = 1, pageSize = 25;
let sortKey = null, sortDir = 'asc';
let searchTerm = '';
let selectedCategoryId = null;
/**
 * Off by default — available through `DOM-74`, not gone.
 *
 * Ten columns do not fit a laptop, the same as every other listing page here, so
 * WHICH ones you see before scrolling is the real decision. These four are the ones
 * a scan does not need:
 *
 * - `category` is redundant with the tree on the left, which already scopes the view
 *   and names the category in its own selected row.
 * - `points` matters when composing an exam, not when finding items for one — and
 *   `DOM-107` prints the selection's total at the moment it becomes relevant.
 * - `correctPct` is item analytics; `QBK-04` is the page for that reading, and the
 *   *Needs attention → correctness contradicts difficulty* facet surfaces the only
 *   case where it changes a decision here.
 * - `origin` matters when auditing an import or an AI batch, not otherwise.
 *
 * What is left is what an admin builds an exam from: the question, its type, the
 * skill it measures, its difficulty, whether anything already uses it, and whether
 * it is fit to use.
 */
let hiddenCols = new Set(DEFAULT_HIDDEN);
let pendingDeleteIds = [];

/* ---- Derived ------------------------------------------------------------- */

const categoryName = id => LMSFolders.nameOf(id) || '—';
const selectedQuestions = () => questions.filter(q => q.selected);

/**
 * Everything an assessment holding this question would need.
 *
 * `kind: 'question'` is what `ASM-01`'s nested table filters on, so it has to be
 * put back — the bank strips it when lifting questions out of the assessment seed
 * (see `_questions.seed.js`), and an item without it renders nowhere. The bank's
 * own bookkeeping (`selected`, `usedIn`, `categoryId`) is dropped: it describes
 * the question's place in the BANK, not its place in an exam.
 */
function asAssessmentItem(q) {
  const { selected, usedIn, categoryId, ...rest } = q;
  return Object.assign({}, rest, { kind: 'question' });
}

/* ---- Filtering, sorting, paging ------------------------------------------ */

function visibleQuestions() {
  const t = searchTerm.trim().toLowerCase();
  return applySort(questions.filter(q => {
    /* Selecting a parent selects its whole subtree — picking "Compliance & Risk"
       and seeing none of its children's questions would read as a broken filter. */
    if (selectedCategoryId && !LMSFolders.subtreeIds(selectedCategoryId).has(q.categoryId)) { return false; }
    if (!matchesFilters(q, activeFilters)) { return false; }
    if (!t) { return true; }
    /* Stem and skill, because those are the two things anyone searches a bank by:
       the wording they half-remember, or the competency they are building an exam
       for. Category is reachable through the tree, so it is not duplicated here. */
    return q.stem.toLowerCase().includes(t)
        || (q.skills || []).some(s => s.toLowerCase().includes(t));
  }));
}

function sortValue(q, key) {
  switch (key) {
    case 'stem':       return q.stem.toLowerCase();
    case 'type':       return QTYPE_LABEL[q.questionType].toLowerCase();
    case 'category':   return categoryName(q.categoryId).toLowerCase();
    case 'skills':     return ((q.skills || [])[0] || '￿').toLowerCase();
    /* By severity, not alphabetically — "easy, hard, medium" is not an order
       anyone means when they sort a difficulty column. */
    case 'difficulty': return DIFFICULTY_ORDER.indexOf(q.difficulty);
    case 'points':     return q.points;
    case 'correctPct': return q.correctPct ?? 0;
    case 'usedIn':     return (q.usedIn || []).length;
    case 'status':     return ['draft', 'active', 'retired'].indexOf(q.status);
    case 'origin':     return ORIGIN_LABEL[q.origin].toLowerCase();
    default:           return '';
  }
}

/**
 * Rows with no value for the sorted column, which sink in BOTH directions.
 *
 * Only `correctPct` has one. "Never presented" is not a low score — it is the
 * absence of a score — so folding it in as 0 would put untested items at the top
 * of "least correct first", which reads as the strongest possible claim about
 * items nobody has answered. Ranking them separately keeps the measured items
 * contiguous whichever way the column is sorted.
 */
function sinks(q, key) { return key === 'correctPct' && q.correctPct == null; }

function applySort(list) {
  if (!sortKey) { return list; }
  const dir = sortDir === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    /* Rank before value, and NOT multiplied by `dir` — that is what makes these
       last in both directions rather than merely at one end. */
    const ra = sinks(a, sortKey) ? 1 : 0, rb = sinks(b, sortKey) ? 1 : 0;
    if (ra !== rb) { return ra - rb; }
    const x = sortValue(a, sortKey), y = sortValue(b, sortKey);
    if (x < y) { return -1 * dir; }
    if (x > y) { return 1 * dir; }
    return 0;
  });
}

const totalPages = () => Math.max(1, Math.ceil(visibleQuestions().length / pageSize));
function pagedQuestions() {
  const start = (currentPage - 1) * pageSize;
  return visibleQuestions().slice(start, start + pageSize);
}

/* ---- Cell formatting ----------------------------------------------------- */

const visibleColumns = () => COLUMNS.filter(c => !hiddenCols.has(c.key));

/* One line, then a "+N" whose card holds the rest — `.course-table__1line`, the
   shared primitive extracted from `ASM-01`'s skill cell. A wrapping tag cell doubles every row's height for a second
   tag nobody has read yet. */
function pillCell(values, title) {
  if (!values.length) { return '<span class="course-table__empty-cell">—</span>'; }
  const [first, ...rest] = values;
  const extra = rest.length
    ? `<span class="sds-tooltip-wrapper" tabindex="0" aria-label="${esc(title)}">
         <span class="sds-badge sds-badge--neutral sds-badge--compact">+${rest.length}</span>
         <span class="sds-tooltip-card" role="tooltip"><strong>${esc(title)}</strong>
           ${rest.map(v => `<span class="tt-row">${esc(v)}</span>`).join('')}
         </span></span>`
    : '';
  return `<span class="course-table__1line"><span class="sds-pill">${esc(first)}</span>${extra}</span>`;
}

/**
 * Observed correctness.
 *
 * `null` is not 0. A question that has never been presented has no correctness,
 * and printing "0%" for it says the opposite of the truth — that everyone got it
 * wrong. The count of presentations is the qualifier that makes the percentage
 * mean anything, so it travels with it.
 */
function correctCell(q) {
  if (q.correctPct == null) {
    return `<span class="course-table__empty-cell" data-tooltip="Never presented — no attempt data yet.">Not measured</span>`;
  }
  /* Declared difficulty against observed correctness. An "easy" question 41% of
     people fail is mis-tagged, and that mismatch is the single most useful thing
     this column can surface — `QBK-04` is where it gets diagnosed. */
  const expected = q.difficulty === 'easy' ? q.correctPct >= 70
                 : q.difficulty === 'hard' ? q.correctPct <= 60
                 : true;
  const tip = expected
    ? `${q.timesPresented.toLocaleString()} presentations.`
    : `${q.correctPct}% correct is out of line with “${DIFFICULTY_LABEL[q.difficulty]}” — the tag or the item needs a look. ${q.timesPresented.toLocaleString()} presentations.`;
  return `<span class="qbk-correct${expected ? '' : ' is-off'}" data-tooltip="${esc(tip)}">
            <span class="course-table__num">${q.correctPct}%</span>
            <span class="qbk-correct__n">${q.timesPresented.toLocaleString()}</span>
          </span>`;
}

/**
 * Which assessments hold this question.
 *
 * Derived, never stored — see `_questions.seed.js`. Zero is a real and useful
 * state, not a blank: an unused question is either new or forgotten, and the
 * distinction between "in three exams" and "in none" is what tells an admin
 * whether retiring it is safe.
 */
function usedInCell(q) {
  const used = q.usedIn || [];
  if (!used.length) { return '<span class="qbk-unused" data-tooltip="Not in any assessment yet.">Unused</span>'; }
  const [first, ...rest] = used;
  const link = `<a class="sds-pill" href="assessments.html?q=${encodeURIComponent(first.title)}">${esc(first.title)}</a>`;
  const extra = rest.length
    ? `<span class="sds-tooltip-wrapper" tabindex="0" aria-label="All assessments using this question">
         <span class="sds-badge sds-badge--neutral sds-badge--compact">+${rest.length}</span>
         <span class="sds-tooltip-card" role="tooltip"><strong>Also used in</strong>
           ${rest.map(a => `<span class="tt-row">${esc(a.title)}</span>`).join('')}
         </span></span>`
    : '';
  return `<span class="course-table__1line">${link}${extra}</span>`;
}

function cell(q, c) {
  const a = ` style="text-align:${c.align || 'left'}"`;
  switch (c.key) {
    case 'select':
      return `<td class="course-table__cell--check"><input type="checkbox" class="course-table__checkbox" data-sel="${q.id}" ${q.selected ? 'checked' : ''} aria-label="Select question ${esc(q.id)}"></td>`;

    case 'stem': {
      /* AI-generated items are flagged wherever they appear — §12.3 keeps AI scope
         open, and an unreviewed generated question must never be mistaken for an
         authored one. Same purple as `OBJ-04`'s suggestions. */
      const ai = q.origin === 'ai_generated'
        ? `<span class="course-table__ai" data-tooltip="Generated, not authored.${q.status === 'draft' ? ' Not reviewed yet.' : ''}">AI</span>`
        : '';
      return `<td><span class="qbk-stem-cell"><span class="qbk-stem">${esc(q.stem)}</span>${ai}</span></td>`;
    }

    case 'type':     return `<td><span class="qbk-type">${esc(QTYPE_LABEL[q.questionType])}</span></td>`;
    case 'category': return `<td><span class="qbk-cat">${esc(categoryName(q.categoryId))}</span></td>`;
    case 'skills':   return `<td>${pillCell(q.skills || [], 'Measures')}</td>`;

    case 'difficulty':
      return `<td><span class="course-table__diff course-table__diff--${q.difficulty}">${esc(DIFFICULTY_LABEL[q.difficulty])}</span></td>`;

    case 'points':     return `<td${a}><span class="course-table__num">${q.points}</span></td>`;
    case 'correctPct': return `<td>${correctCell(q)}</td>`;
    case 'usedIn':     return `<td>${usedInCell(q)}</td>`;

    case 'status': {
      const m = STATUS_META[q.status];
      return `<td><span class="course-table__status" data-tone="${m.tone}">${m.label}</span></td>`;
    }
    case 'origin': return `<td><span class="qbk-origin">${esc(ORIGIN_LABEL[q.origin])}</span></td>`;
    default:       return '<td></td>';
  }
}

/**
 * Row actions — Preview · Edit · kebab.
 *
 * The same three, in the same order, as `CRS-01`, `OBJ-01` and `ASM-01`: looking is
 * the commonest and safest thing to do with a row, editing changes it, and the rest
 * goes behind the kebab. The position of an icon then means one thing across the
 * product instead of being learned per page.
 *
 * **Inert by owner call.** `QBK-02` (the question editor) and `QBK-04` (item
 * analytics) are the pages these open, and neither is built, so nothing is wired —
 * the column is here for the layout, not the behaviour. They are rendered
 * `disabled` rather than as live buttons that swallow a click: a control that looks
 * available and does nothing is worse than one that says it is not ready, and the
 * tooltip names the page that will own it.
 */
const ROW_ACTIONS = q => `<td class="course-table__cell--actions"><div class="row-actions row-actions--disabled">
  <button class="row-actions__btn" disabled data-tooltip="Preview — QBK-02, not built yet"
          aria-label="Preview question (not available yet)">
    <svg class="row-actions__icon" viewBox="-0.7 -0.7 25.4 25.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
  </button>
  <button class="row-actions__btn" disabled data-tooltip="Edit — QBK-02, not built yet"
          aria-label="Edit question (not available yet)">
    <svg class="row-actions__icon" viewBox="-0.7 -0.7 25.4 25.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
  </button>
  <div class="row-actions__kebab-wrap">
    <button class="row-actions__btn" disabled data-tooltip="More actions — not built yet"
            aria-haspopup="menu" aria-expanded="false" aria-label="More actions (not available yet)">
      <svg class="row-actions__icon" viewBox="-0.25 -0.25 24.5 24.5" fill="currentColor"><circle cx="12" cy="5" r="1.55"/><circle cx="12" cy="12" r="1.55"/><circle cx="12" cy="19" r="1.55"/></svg>
    </button>
  </div>
</div></td>`;

/* ---- Render -------------------------------------------------------------- */

function renderTable() {
  const COLS = visibleColumns();
  document.querySelector('.course-table').className =
    'course-table' + (density !== 'comfort' ? ' course-table--' + density : '');

  /* The trailing col is the sticky actions rail — outside `COLUMNS` because it is
     not a data column: it cannot be sorted, hidden or reordered. */
  $('colgroup').innerHTML = COLS.map(c => `<col style="width:${c.width}px">`).join('')
    + '<col style="width:104px">';
  $('thead').innerHTML = '<tr>' + COLS.map(c => c.key === 'select'
    ? '<th class="course-table__cell--check"><input type="checkbox" class="course-table__checkbox" id="selAll" aria-label="Select all questions"></th>'
    : `<th class="sortable${sortKey === c.key ? (sortDir === 'asc' ? ' is-sorted-asc' : ' is-sorted-desc') : ''}" data-sort="${c.key}" style="text-align:${c.align || 'left'}" aria-sort="${sortKey === c.key ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}" data-tooltip="Sort by ${esc(c.label)}">${esc(c.label)}${SORT_ICO}</th>`
  ).join('') + '<th class="course-table__cell--actions">Actions</th></tr>';

  /* +104 for the actions rail, or the last data column sits under it. */
  $('qbkTable').style.minWidth = (COLS.reduce((s, c) => s + c.width, 0) + 104) + 'px';

  const rows = pagedQuestions();
  $('tbody').innerHTML = rows.length
    ? rows.map(q => `<tr${q.selected ? ' class="course-table__row--selected"' : ''}>${
        COLS.map(c => cell(q, c)).join('')}${ROW_ACTIONS(q)}</tr>`).join('')
    /* +1 for the actions column, which is not in `COLS` — one short and the empty
       state leaves a stray sticky cell floating at the right edge. */
    : `<tr><td colspan="${COLS.length + 1}" class="qbk-empty">${emptyStateHtml()}</td></tr>`;

  const n = visibleQuestions().length;
  $('totalLabel').textContent = `${n} Question${n === 1 ? '' : 's'}`;
  markTruncatedStems();
  renderPagination();
  /* `DOM-132`'s listing empty state (2026-10-06, owner: *"follow the same empty
     state UI and handling for all other pages as well"*). The behaviour — which
     chrome to hide, which of the two empties this is, when the walkthrough may
     play — lives in `forListing`; this supplies only the three facts the page
     knows about itself. */
  if (window.LMSEmptyState && LMSEmptyState.forListing) {
    LMSEmptyState.forListing({
      id: 'qbkEmpty',
      page: 'question-bank.html',
      shell: '.course-listing__shell',
      toolbar: '.course-listing__toolbar',
      count: visibleQuestions().length,
      narrowed: !!searchTerm.trim() || activeFilterCount() > 0 || !!selectedCategoryId,
      noMatchTitle: 'No questions match',
    });
  }
  renderBulkBar();

  const onPage = rows;
  const all = onPage.length > 0 && onPage.every(q => q.selected);
  const sa = $('selAll');
  if (sa) { sa.checked = all; sa.indeterminate = onPage.some(q => q.selected) && !all; }
}

/* Says which of the three reasons the table is empty, because the fix is different
   for each: clear a filter, clear the search, or the bank really is empty. */
function emptyStateHtml() {
  if (searchTerm.trim()) {
    return `<strong>Nothing matches “${esc(searchTerm.trim())}”</strong>
            <span>Search covers question text and the skills a question measures.</span>`;
  }
  if (activeFilterCount() || selectedCategoryId) {
    return `<strong>No questions in this view</strong>
            <span>The category or the filters exclude everything. Clear one to widen it.</span>`;
  }
  return `<strong>The bank is empty</strong>
          <span>Import a spreadsheet of questions, or write the first one.</span>`;
}

/**
 * A tooltip only where the stem is actually cut off.
 *
 * Same rule and the same reason as `CRS-01`'s course name: attaching the tooltip
 * to every stem would put a hover card over rows whose text is already fully
 * readable. Overflow is measured, not guessed from length — the same 90
 * characters fit or do not depending on the column width, which is configurable.
 *
 * Runs after every `innerHTML` write because the nodes it measures are new ones;
 * a NodeList captured before the write is detached and reports zero widths.
 */
function markTruncatedStems() {
  if (!window.LMSTooltip) { return; }
  LMSTooltip.markTruncated($('tbody'), '.qbk-stem');
}
window.addEventListener('resize', markTruncatedStems);

const SORT_ICO = '<span class="sort-ico"><svg width="10" height="14" viewBox="0 0 10 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline class="sort-up" points="2 5.5 5 2.5 8 5.5"/><polyline class="sort-down" points="2 8.5 5 11.5 8 8.5"/></svg></span>';

/* ---- Pagination (DOM-71) ------------------------------------------------- */

function pageWindow() {
  const total = totalPages();
  if (total <= 7) { return Array.from({ length: total }, (_, i) => i + 1); }
  const out = [1], start = Math.max(2, currentPage - 1), end = Math.min(total - 1, currentPage + 1);
  if (start > 2) { out.push('…'); }
  for (let p = start; p <= end; p++) { out.push(p); }
  if (end < total - 1) { out.push('…'); }
  out.push(total);
  return out;
}
function renderPagination() {
  const total = visibleQuestions().length;
  const from = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const to = Math.min(currentPage * pageSize, total);
  $('pgCount').textContent = total === 0 ? '0 records' : `${from}–${to} of ${total} records`;
  const PREV = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>';
  const NEXT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>';
  $('pgPages').innerHTML =
    `<button class="page-btn page-btn--arrow" data-page="prev" ${currentPage <= 1 ? 'disabled' : ''} aria-label="Previous page">${PREV}</button>` +
    pageWindow().map(p => p === '…'
      ? '<span class="page-ellipsis">…</span>'
      : `<button class="page-btn${p === currentPage ? ' is-active' : ''}" data-page="${p}">${p}</button>`).join('') +
    `<button class="page-btn page-btn--arrow" data-page="next" ${currentPage >= totalPages() ? 'disabled' : ''} aria-label="Next page">${NEXT}</button>`;
}
$('pgPages').addEventListener('click', e => {
  const btn = e.target.closest('[data-page]');
  if (!btn || btn.disabled) { return; }
  const v = btn.dataset.page;
  currentPage = v === 'prev' ? Math.max(1, currentPage - 1)
             : v === 'next' ? Math.min(totalPages(), currentPage + 1)
             : Number(v);
  renderTable();
});
$('pgSize').addEventListener('change', e => { pageSize = Number(e.target.value); currentPage = 1; renderTable(); });

/* ---- Sorting ------------------------------------------------------------ */

$('thead').addEventListener('click', e => {
  const th = e.target.closest('th.sortable');
  if (!th) { return; }
  const key = th.dataset.sort;
  if (sortKey === key) {
    if (sortDir === 'asc') { sortDir = 'desc'; } else { sortKey = null; sortDir = 'asc'; }
  } else { sortKey = key; sortDir = 'asc'; }
  currentPage = 1;
  renderTable();
});

/* ---- Selection & bulk strip (DOM-72) ------------------------------------ */

const allPagesSelected = () => {
  const v = visibleQuestions();
  return v.length > 0 && v.every(q => q.selected);
};

function renderBulkBar() {
  const n = selectedQuestions().length;
  $('bulkBar').hidden = n === 0;
  if (n === 0) { closeBulkMenus(); return; }
  $('babCount').textContent = n;
  $('babTotal').textContent = visibleQuestions().length;
  $('babSelectAll').textContent = allPagesSelected() ? 'Clear selection' : 'Select all';
}
function closeBulkMenus() {
  $('bulkKebabMenu').hidden = true;
  $('bulkAddMenu').hidden = true;
  $('bulkAddBtn').setAttribute('aria-expanded', 'false');
}
function clearSelection() { questions.forEach(q => (q.selected = false)); closeBulkMenus(); renderTable(); }

document.addEventListener('change', e => {
  if (e.target.id === 'selAll') {
    // Current page only — selecting 10 visible rows must not silently select 48.
    pagedQuestions().forEach(q => (q.selected = e.target.checked));
    renderTable();
  } else if (e.target.dataset.sel) {
    const q = questions.find(x => x.id === e.target.dataset.sel);
    if (q) { q.selected = e.target.checked; renderTable(); }
  }
});

$('babSelectAll').addEventListener('click', e => {
  e.stopPropagation();
  if (allPagesSelected()) { clearSelection(); return; }
  visibleQuestions().forEach(q => (q.selected = true));
  renderTable();
});
/* Both menus are positioned by CSS — `.bab-menu` is `absolute` inside
   `.hdr-menu-wrap` and opens UPWARD, because the strip is pinned to the bottom of
   the page and a menu dropping down would leave the viewport. `placeOverlay()` is
   for the fixed-position overlays; calling it here wrote viewport coordinates into
   an absolutely-positioned element and put the menu ~800px below the fold. */
$('bulkKebabBtn').addEventListener('click', e => {
  e.stopPropagation();
  const hidden = $('bulkKebabMenu').hidden;
  closeBulkMenus();
  $('bulkKebabMenu').hidden = !hidden;
  $('bulkKebabBtn').setAttribute('aria-expanded', String(hidden));
});
$('bulkAddBtn').addEventListener('click', e => {
  e.stopPropagation();
  const hidden = $('bulkAddMenu').hidden;
  closeBulkMenus();
  $('bulkAddMenu').hidden = !hidden;
  $('bulkAddBtn').setAttribute('aria-expanded', String(hidden));
});
$('bulkCancel').addEventListener('click', e => { e.stopPropagation(); clearSelection(); });
document.addEventListener('click', e => {
  if (!e.target.closest('.hdr-menu-wrap')) { closeBulkMenus(); }
});

$('bulkActivate').addEventListener('click', e => {
  e.stopPropagation();
  const list = selectedQuestions();
  if (!list.length) { return; }
  list.forEach(q => (q.status = 'active'));
  clearSelection();
  toast(`${list.length} question${list.length === 1 ? '' : 's'} marked active.`, { type: 'success' });
});

$('bulkRetire').addEventListener('click', e => {
  e.stopPropagation();
  const list = selectedQuestions();
  if (!list.length) { return; }
  /* Retiring an item that is in a live exam is allowed but is not silent: the
     exam keeps asking it until someone changes the exam, so the count of affected
     assessments is the part of this the admin has to act on. */
  const inUse = list.filter(q => (q.usedIn || []).length);
  list.forEach(q => (q.status = 'retired'));
  clearSelection();
  toast(`${list.length} question${list.length === 1 ? '' : 's'} retired.`);
  if (inUse.length) {
    const exams = new Set(inUse.flatMap(q => q.usedIn.map(a => a.id))).size;
    toast(`${inUse.length} of those are still in ${exams} assessment${exams === 1 ? '' : 's'} — retiring here does not remove them from an exam.`,
          { type: 'error' });
  }
});

/* ---- DOM-107 · Add to assessment ---------------------------------------- */

/* 'existing' picks a target; 'new' names one. One dialog, because they are one
   decision — "where do these questions go?" — and two dialogs would make the
   admin back out of one to reach the other. */
let aaMode = 'existing';
let aaTargetId = null;
let aaSearch = '';
let aaQueue = [];      // the questions being added, captured when the dialog opens

$('bulkAddMenu').addEventListener('click', e => {
  const btn = e.target.closest('[data-qbk-add]');
  if (!btn) { return; }
  e.stopPropagation();
  closeBulkMenus();
  openAddToAssessment(btn.dataset.qbkAdd);
});

function openAddToAssessment(mode) {
  aaQueue = selectedQuestions();
  if (!aaQueue.length) { return; }
  aaMode = mode;
  aaTargetId = null;
  aaSearch = '';
  renderAddToAssessment();
  $('aaBlanket').hidden = false;
  $('aaModal').hidden = false;
  requestAnimationFrame(() => {
    const f = $('aaNewName') || $('aaSearchInput');
    if (f) { f.focus(); }
  });
}
function closeAddToAssessment() {
  $('aaBlanket').hidden = true;
  $('aaModal').hidden = true;
  aaQueue = [];
  aaTargetId = null;
}

/* Points and count, because a pass mark is a percentage of points and an admin
   adding 12 questions worth 30 points is changing the shape of the exam. */
function queueSummary() {
  const n = aaQueue.length;
  const pts = aaQueue.reduce((s, q) => s + q.points, 0);
  const retired = aaQueue.filter(q => q.status === 'retired').length;
  const drafts = aaQueue.filter(q => q.status === 'draft').length;
  return `<p class="aa-summary">
      <strong>${n}</strong> question${n === 1 ? '' : 's'} selected · <strong>${pts}</strong> point${pts === 1 ? '' : 's'}
    </p>` +
    /* Both are real states in this bank and both are a problem in an exam, so they
       are said before the action rather than discovered after it. */
    (retired || drafts
      ? `<p class="aa-warn">${[
          retired ? `${retired} retired` : '',
          drafts ? `${drafts} still in draft` : '',
        ].filter(Boolean).join(' and ')} — these will be added, but review them before the assessment is published.</p>`
      : '');
}

function renderAddToAssessment() {
  $('aa-title').textContent = aaMode === 'new' ? 'Create Assessment from Selection' : 'Add to Existing Assessment';
  $('aaConfirm').textContent = aaMode === 'new' ? 'Create assessment' : 'Add questions';

  if (aaMode === 'new') {
    $('aaBody').innerHTML = queueSummary() + `
      <label class="cf-field">
        <span class="cf-field__label">Assessment name<span class="cf-field__required">*</span></span>
        <input class="cf-field__input" id="aaNewName" maxlength="120" autocomplete="off"
               placeholder="e.g. AML Refresher — Q4" value="${esc(suggestedName())}">
        <span class="cf-field__hint">Created as a draft with these questions in it. Pass mark, time limit and
          proctoring keep their defaults until you open it.</span>
      </label>`;
    $('aaConfirm').disabled = false;
    return;
  }

  const list = LMSAssessmentStore.apply()
    .filter(a => !aaSearch || a.title.toLowerCase().includes(aaSearch.toLowerCase()));

  $('aaBody').innerHTML = queueSummary() + `
    <div class="aa-search">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14" stroke-linecap="round"/></svg>
      <input class="sds-input" id="aaSearchInput" type="search" placeholder="Search assessments"
             aria-label="Search assessments" autocomplete="off" value="${esc(aaSearch)}">
    </div>
    <div class="aa-list" role="radiogroup" aria-label="Choose an assessment">
      ${list.length ? list.map(a => {
        const held = (a.items || []).filter(i => i.kind === 'question').length;
        /* How many of THIS selection it already has. Adding 12 to an exam that
           already holds four of them adds eight, and the dialog should not let
           that be a surprise discovered in the toast. */
        const heldIds = new Set((a.items || []).filter(i => i.kind === 'question').map(i => i.id));
        const dupes = aaQueue.filter(q => heldIds.has(q.id)).length;
        return `<label class="aa-opt${aaTargetId === a.id ? ' is-selected' : ''}">
          <input type="radio" name="aa-target" value="${esc(a.id)}" ${aaTargetId === a.id ? 'checked' : ''}>
          <span class="aa-opt__text">
            <span class="aa-opt__name">${esc(a.title)}</span>
            <span class="aa-opt__meta">
              <span class="course-table__status" data-tone="${(ASM_STATUS_META[a.status] || { tone: 'neutral' }).tone}">${
                esc((ASM_STATUS_META[a.status] || { label: a.status }).label)}</span>
              ${held} question${held === 1 ? '' : 's'}
              ${dupes ? `<span class="aa-opt__dupe">${dupes} already in it</span>` : ''}
            </span>
          </span>
        </label>`;
      }).join('') : `<p class="aa-none">No assessment matches “${esc(aaSearch)}”.</p>`}
    </div>`;
  $('aaConfirm').disabled = !aaTargetId;
}

/* Named from what the selection has in common, because "Untitled assessment" is a
   name the admin has to replace and this is one they can accept. Falls back to the
   category when the skills disagree. */
function suggestedName() {
  const skills = [...new Set(aaQueue.flatMap(q => q.skills || []))];
  if (skills.length === 1) { return `${skills[0]} Assessment`; }
  const cats = [...new Set(aaQueue.map(q => q.categoryId))];
  if (cats.length === 1) { return `${categoryName(cats[0])} Assessment`; }
  return '';
}

$('aaBody').addEventListener('input', e => {
  if (e.target.id !== 'aaSearchInput') { return; }
  aaSearch = e.target.value;
  const at = e.target.selectionStart;
  renderAddToAssessment();
  /* Re-render replaces the input, so the caret has to be put back or typing a
     second character jumps to the end of the box. */
  const again = $('aaSearchInput');
  if (again) { again.focus(); again.setSelectionRange(at, at); }
});
$('aaBody').addEventListener('change', e => {
  if (e.target.name !== 'aa-target') { return; }
  aaTargetId = e.target.value;
  renderAddToAssessment();
});
$('aaCancel').addEventListener('click', closeAddToAssessment);
$('aaClose').addEventListener('click', closeAddToAssessment);
$('aaBlanket').addEventListener('click', closeAddToAssessment);

$('aaConfirm').addEventListener('click', () => {
  const items = aaQueue.map(asAssessmentItem);
  const names = aaQueue.map(q => q.id);

  if (aaMode === 'new') {
    const title = ($('aaNewName').value || '').trim();
    if (!title) {
      $('aaNewName').focus();
      toast('An assessment needs a name.', { type: 'error' });
      return;
    }
    const id = 'asm_' + Math.random().toString(36).slice(2, 9);
    /* Every field `ASM-01` reads, at its schema default. A record missing them
       renders as a broken row on that page rather than a new one — the listing
       reads `a.owner.name`, `a.verifiedSkills`, `a.attachments` unguarded. */
    LMSAssessmentStore.save({
      id, title,
      code: '',
      description: '',
      status: 'draft',
      passingScore: 70,
      maxAttempts: 3,
      attemptScoring: 'highest',
      timeLimitMinutes: null,
      randomizeQuestions: 0,
      randomizeOptions: 0,
      singleSession: 0,
      proctoring: 'off',
      feedbackPolicy: 'score_only',
      writeVerifiedSkill: 0,
      isRecertExam: 0,
      folderId: null,
      owner: { name: 'You', imageUrl: null },
      lastModified: new Date().toISOString().slice(0, 10),
      learnersAttempted: 0,
      learnersPassed: 0,
      passRatePct: null,
      /* Deliberately empty. The skills the QUESTIONS measure are not the same as
         the skills the assessment AWARDS — awarding is a decision with proficiency
         consequences (L2), so it is made in `ASM-02`, not inferred here. */
      verifiedSkills: [],
      attachments: [],
      items,
    });
    closeAddToAssessment();
    clearSelection();
    refreshUsage();
    toast(`“${title}” created as a draft with ${items.length} question${items.length === 1 ? '' : 's'}.`, {
      type: 'success',
      actionLabel: 'Open',
      onAction: () => { location.href = LMSSpaceStore.go('assessments.html?q=') + encodeURIComponent(title); },
    });
    return;
  }

  const res = LMSAssessmentStore.addQuestions(aaTargetId, items);
  if (!res) { toast('That assessment could not be found.', { type: 'error' }); return; }
  const title = res.assessment.title;
  closeAddToAssessment();
  clearSelection();
  refreshUsage();
  /* The skipped count is stated, not swallowed: "12 added" when four were already
     there is a number the admin would later find contradicted by the exam. */
  toast(res.added
      ? `${res.added} question${res.added === 1 ? '' : 's'} added to “${title}”.${
          res.skipped ? ` ${res.skipped} already in it.` : ''}`
      : `All ${res.skipped} were already in “${title}” — nothing to add.`,
    {
      type: res.added ? 'success' : 'info',
      actionLabel: 'Open',
      onAction: () => { location.href = LMSSpaceStore.go('assessments.html?q=') + encodeURIComponent(title); },
    });
});

/**
 * Recompute `usedIn` from the store after a write.
 *
 * `usedIn` is derived, and the seed derived it at load. Once `GLB-21` holds an
 * assessment the seed does not, that derivation is stale — a question just added
 * to an exam would still read "Unused" in the row behind the toast, which is the
 * page contradicting the action the admin just took.
 */
function refreshUsage() {
  const usage = {};
  LMSAssessmentStore.apply().forEach(a => {
    (a.items || []).forEach(i => {
      if (i.kind !== 'question') { return; }
      (usage[i.id] = usage[i.id] || []).push({ id: a.id, title: a.title });
    });
  });
  questions.forEach(q => { q.usedIn = usage[q.id] || []; });
  renderTable();
}

/* ---- Delete confirm (reuses the DOM-68 modal shell) --------------------- */

$('bulkDelete').addEventListener('click', e => {
  e.stopPropagation();
  const list = selectedQuestions();
  if (!list.length) { return; }
  pendingDeleteIds = list.map(q => q.id);
  const inUse = list.filter(q => (q.usedIn || []).length);
  const exams = new Set(inUse.flatMap(q => q.usedIn.map(a => a.id))).size;
  const measured = list.filter(q => q.correctPct != null);

  $('cfBody').innerHTML =
    `<p style="margin:0 0 12px">Delete <strong>${pendingDeleteIds.length}</strong> question(s)?</p>` +
    (inUse.length
      ? `<p style="margin:0 0 8px;color:var(--sds-text-feedback-error)">${inUse.length} of these are in ${exams} assessment${exams === 1 ? '' : 's'}. Deleting removes them from the bank; the assessments keep their copy until someone edits them.</p>`
      : '') +
    (measured.length
      /* `GLB-14` makes attempt history immutable, so this is not a warning about
         losing data — it is the opposite, and the difference matters. */
      ? `<p style="margin:0;color:var(--sds-text-neutral-label)">${measured.length} have attempt data. Past attempts and any proficiency already written stay on the record — those are immutable — but the item analytics behind them go.</p>`
      : '<p style="margin:0;color:var(--sds-text-neutral-label)">None of these have been presented to a learner.</p>');
  $('cfBlanket').hidden = false;
  $('cfModal').hidden = false;
});
function closeConfirm() { $('cfBlanket').hidden = true; $('cfModal').hidden = true; pendingDeleteIds = []; }
$('cfCancel').addEventListener('click', closeConfirm);
$('cfClose').addEventListener('click', closeConfirm);
$('cfBlanket').addEventListener('click', closeConfirm);
$('cfConfirm').addEventListener('click', () => {
  /* Record and index: the count and the names on the toast are read off this
     list after the rows have gone. */
  const removed = questions
    .map((q, i) => [i, q])
    .filter(([, q]) => pendingDeleteIds.includes(q.id));
  const n = removed.length;
  questions = questions.filter(q => !pendingDeleteIds.includes(q.id));
  closeConfirm();
  currentPage = 1;
  renderCategoryCounts();
  renderTable();
  toast(n === 1 ? 'Question deleted.' : `${n} questions deleted.`);
});

/* ---- Toast -------------------------------------------------------------- */

/* GLB-13 · Toast. A thin shim over the shared component so every call site here
   reads the same as the other listing pages'. */
function toast(message, opts) { return LMSToast.show(message, opts); }

/* ---- Search ------------------------------------------------------------- */

$('searchInput').addEventListener('input', e => {
  searchTerm = e.target.value;
  $('searchClear').hidden = !searchTerm;
  currentPage = 1;
  renderTable();
});
$('searchClear').addEventListener('click', e => {
  e.stopPropagation();
  searchTerm = ''; $('searchInput').value = ''; $('searchClear').hidden = true;
  currentPage = 1; renderTable(); $('searchInput').focus();
});
$('searchInput').addEventListener('keydown', e => {
  // Escape clears rather than closing — there is no closed state to return to.
  if (e.key === 'Escape') {
    searchTerm = ''; e.target.value = ''; $('searchClear').hidden = true;
    currentPage = 1; renderTable();
  }
});

/* ---- DOM-75 · Filter panel ---------------------------------------------- */

const FACETS = [
  { key: 'status', label: 'Status', values: () => [...new Set(questions.map(q => q.status))],
    labelFor: v => STATUS_META[v].label, match: (q, v) => q.status === v },
  { key: 'type', label: 'Question type', values: () => [...new Set(questions.map(q => q.questionType))],
    labelFor: v => QTYPE_LABEL[v], match: (q, v) => q.questionType === v },
  { key: 'difficulty', label: 'Difficulty', values: () => DIFFICULTY_ORDER,
    labelFor: v => DIFFICULTY_LABEL[v], match: (q, v) => q.difficulty === v },
  { key: 'skill', label: 'Measures skill',
    values: () => [...new Set(questions.flatMap(q => q.skills || []))].sort(),
    labelFor: v => v, match: (q, v) => (q.skills || []).includes(v) },
  { key: 'origin', label: 'Origin', values: () => [...new Set(questions.map(q => q.origin))],
    labelFor: v => ORIGIN_LABEL[v], match: (q, v) => q.origin === v },
  /* The facets an author actually acts on. "Which of my items is nobody using,
     and which is measuring badly" is the reason to open a bank rather than an
     assessment, and neither is answerable from the columns by eye. */
  { key: 'usage', label: 'Usage', values: () => ['unused', 'used'],
    labelFor: v => v === 'unused' ? 'Not in any assessment' : 'In at least one',
    match: (q, v) => (v === 'unused' ? !(q.usedIn || []).length : (q.usedIn || []).length > 0) },
  { key: 'health', label: 'Needs attention', values: () => ['unmeasured', 'off_difficulty', 'ai_unreviewed'],
    labelFor: v => v === 'unmeasured' ? 'Never presented'
                 : v === 'off_difficulty' ? 'Correctness contradicts difficulty'
                 : 'AI generated, not reviewed',
    match: (q, v) => v === 'unmeasured' ? q.correctPct == null
                   : v === 'off_difficulty' ? isOffDifficulty(q)
                   : q.origin === 'ai_generated' && q.status !== 'active' },
];

/* The same rule `correctCell` applies, named once so the column and the filter can
   never disagree about what "off" means. */
function isOffDifficulty(q) {
  if (q.correctPct == null) { return false; }
  if (q.difficulty === 'easy') { return q.correctPct < 70; }
  if (q.difficulty === 'hard') { return q.correctPct > 60; }
  return false;
}

const emptyFilters = () => Object.fromEntries(FACETS.map(f => [f.key, []]));
let activeFilters = emptyFilters();
let draftFilters = emptyFilters();

function matchesFilters(q, set) {
  return FACETS.every(f => !set[f.key].length || set[f.key].some(v => f.match(q, v)));
}
const activeFilterCount = () => FACETS.reduce((n, f) => n + activeFilters[f.key].length, 0);

function renderFilterPanel() {
  $('filterPanelBody').innerHTML = FACETS.map((f, i) => {
    const chosen = draftFilters[f.key];
    const badge = chosen.length ? `<span class="filter-accordion-count">${chosen.length}</span>` : '';
    const rows = f.values().map(v => {
      // Counts reflect the other facets — what this option would add.
      const others = { ...draftFilters, [f.key]: [] };
      const n = questions.filter(q => matchesFilters(q, others) && f.match(q, v)).length;
      return `<label class="sds-check-row">
        <input type="checkbox" ${chosen.includes(v) ? 'checked' : ''} data-facet="${f.key}" data-value="${esc(String(v))}">
        <span>${esc(f.labelFor(v))}</span><span class="ck-meta">${n}</span>
      </label>`;
    }).join('');
    const open = i === 0;
    return `<section class="filter-section">
      <button type="button" class="csp-accordion-trigger${open ? '' : ' is-collapsed'}"
              data-acc aria-expanded="${open}">
        <span class="filter-accordion-label">${f.label}${badge}</span>
        <svg class="csp-accordion-chevron" width="16" height="16" viewBox="0 0 24 24"
             fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
      </button>
      <div class="csp-accordion-body${open ? '' : ' is-hidden'}">${rows}</div>
    </section>`;
  }).join('');
}

function setFilterPanelOpen(open) {
  if (open) { draftFilters = JSON.parse(JSON.stringify(activeFilters)); renderFilterPanel(); }
  $('filterPanel').classList.toggle('is-open', open);
  $('loBackdrop').classList.toggle('is-open', open);
  $('filterPanel').setAttribute('aria-hidden', String(!open));
}
function syncFilterBadge() {
  const n = activeFilterCount();
  let dot = $('filterToggle').querySelector('.filter-dot');
  if (!n) { if (dot) { dot.remove(); } return; }
  if (!dot) { dot = document.createElement('span'); dot.className = 'filter-dot'; $('filterToggle').appendChild(dot); }
  dot.textContent = n;
}
$('filterToggle').addEventListener('click', e => { e.stopPropagation(); setFilterPanelOpen(true); });
$('filterClose').addEventListener('click', () => setFilterPanelOpen(false));
$('filterPanel').addEventListener('click', e => {
  const acc = e.target.closest('[data-acc]');
  if (acc) {
    const collapsed = acc.classList.toggle('is-collapsed');
    acc.setAttribute('aria-expanded', String(!collapsed));
    const body = acc.nextElementSibling;
    if (body) { body.classList.toggle('is-hidden', collapsed); }
  }
});
$('filterPanelBody').addEventListener('change', e => {
  const { facet, value } = e.target.dataset;
  if (!facet) { return; }
  const list = draftFilters[facet];
  if (e.target.checked) { list.push(value); } else { draftFilters[facet] = list.filter(v => v !== value); }
  renderFilterPanel();
});
$('filterClear').addEventListener('click', () => { draftFilters = emptyFilters(); renderFilterPanel(); });
$('filterApply').addEventListener('click', () => {
  activeFilters = JSON.parse(JSON.stringify(draftFilters));
  currentPage = 1; syncFilterBadge(); setFilterPanelOpen(false); renderTable();
});
$('loBackdrop').addEventListener('click', () => { setFilterPanelOpen(false); setSettingsOpen(false); });

/* ---- DOM-74 · Settings panel -------------------------------------------- */

const DENSITIES = [['compact', 'Compact'], ['comfort', 'Comfort'], ['extended', 'Extended']];
let density = 'comfort';
/* Selection and the stem identify the row. Hiding the stem would leave a table of
   metadata about questions you cannot read. */
const LOCKED_COLS = new Set(['select', 'stem']);

function renderSettings() {
  $('cspDensity').innerHTML = DENSITIES.map(([v, label]) =>
    `<label class="csp-radio-row" data-density="${v}">
       <span class="csp-radio-input${density === v ? ' is-selected' : ''}"><span class="csp-radio-dot"></span></span>
       <span class="csp-radio-label">${label}</span></label>`).join('');
  $('cspColList').innerHTML = COLUMNS.filter(c => c.key !== 'select').map(c => {
    const locked = LOCKED_COLS.has(c.key);
    return `<div class="csp-col-row${locked ? ' is-locked' : ''}">
      <input type="checkbox" id="col-${c.key}" ${hiddenCols.has(c.key) ? '' : 'checked'} ${locked ? 'disabled' : ''} data-col="${c.key}">
      <label for="col-${c.key}">${esc(c.label)}${locked ? ' (always shown)' : ''}</label>
    </div>`;
  }).join('');
}
function setSettingsOpen(open) {
  $('cspPanel').classList.toggle('is-open', open);
  $('loBackdrop').classList.toggle('is-open', open);
  $('cspPanel').setAttribute('aria-hidden', String(!open));
  if (open) { renderSettings(); }
}
$('settingsToggle').addEventListener('click', e => { e.stopPropagation(); setSettingsOpen(true); });
$('cspClose').addEventListener('click', () => setSettingsOpen(false));
$('cspDone').addEventListener('click', () => setSettingsOpen(false));
$('cspPanel').addEventListener('click', e => {
  const acc = e.target.closest('[data-accordion]');
  if (acc) { acc.classList.toggle('is-collapsed'); acc.nextElementSibling.classList.toggle('is-hidden'); return; }
  const row = e.target.closest('[data-density]');
  if (row) { density = row.dataset.density; renderSettings(); renderTable(); }
});
$('cspColList').addEventListener('change', e => {
  const key = e.target.dataset.col;
  if (!key) { return; }
  if (e.target.checked) { hiddenCols.delete(key); } else { hiddenCols.add(key); }
  renderTable();
});
$('cspResetCols').addEventListener('click', () => { hiddenCols = new Set(DEFAULT_HIDDEN); renderSettings(); renderTable(); });
$('cspReset').addEventListener('click', () => {
  density = 'comfort'; hiddenCols = new Set(DEFAULT_HIDDEN); renderSettings(); renderTable();
});

/* ---- DOM-92 · category tree --------------------------------------------- */

/* `LMSFolders` is the folder model, used here for categories. Same tree, same
   3-level cap, same subtree selection — see the 🚩 in the categories seed on why a
   category is still not a skill.

   It does not own the array; it is handed accessors to this page's, the same
   contract `ASM-01` uses. `countKey` is what the panel badges with, and it has to
   match the field the seed carries or every category reads zero. */
let qCategories = [];

LMSFolders.init({
  get: () => qCategories,
  set: next => { qCategories = next; },
  countKey: 'questionCount',
});

/* Keeps its name because every call site — create, delete, filter apply — means
   "the category counts moved, redraw". */
function renderCategoryCounts() {
  LMSFolders.recount(questions, 'categoryId');
  LMSFolderPanel.render();
}

LMSFolderPanel.init({
  mount: 'folderPanel',
  title: 'Categories',
  allLabel: 'All Questions',
  noun: 'categories',
  items: () => questions,
  folderKey: 'categoryId',
  selected: () => selectedCategoryId,
  onSelect: id => {
    selectedCategoryId = id;
    currentPage = 1;
    renderTable();
  },
  onCreate: parentId => openCreateCategory(parentId),
});

/* ---- DOM-68 · Create category ------------------------------------------- */

let nfParentId = null;

function nfSetHint(err) {
  const el = $('nfHint');
  el.textContent = err || 'A question is filed in one category at a time. Its skill tag is separate.';
  el.style.color = err ? 'var(--sds-text-feedback-error)' : '';
}

function nfRenderParent() {
  $('nfParentLabel').textContent = nfParentId ? categoryName(nfParentId) : 'None — create at top level';
  $('nfParentList').innerHTML =
    `<button class="folder-filter__option${nfParentId === null ? ' folder-filter__option--selected' : ''}"
             data-parent="" type="button">
       <span class="folder-filter__option-name">None — create at top level</span></button>` +
    /* `parentOptions()` already excludes the deepest level, so a category that
       cannot legally take a child is not offered as one. */
    LMSFolders.parentOptions().map(f =>
      `<button class="folder-filter__option${nfParentId === f.id ? ' folder-filter__option--selected' : ''}"
               data-parent="${esc(f.id)}" type="button" style="padding-left:${8 + f.depth * 16}px">
         <span class="folder-filter__option-name">${esc(f.name)}</span></button>`).join('');
}

function nfSetParentOpen(open) {
  $('nfParentDd').classList.toggle('folder-filter--open', open);
  $('nfParentList').hidden = !open;
  $('nfParentTrigger').setAttribute('aria-expanded', String(open));
}

function openCreateCategory(presetParentId) {
  nfParentId = presetParentId || null;
  $('nfInput').value = '';
  nfSetHint('');
  nfRenderParent();
  nfSetParentOpen(false);
  $('nfBlanket').hidden = false;
  $('nfModal').hidden = false;
  setTimeout(() => $('nfInput').focus(), 0);
}
function closeCreateCategory() {
  $('nfBlanket').hidden = true;
  $('nfModal').hidden = true;
  nfSetParentOpen(false);
}
$('nfCancel').addEventListener('click', closeCreateCategory);
$('nfClose').addEventListener('click', closeCreateCategory);
$('nfBlanket').addEventListener('click', closeCreateCategory);
$('nfParentTrigger').addEventListener('click', e => {
  e.stopPropagation();
  nfSetParentOpen($('nfParentList').hidden);
});
$('nfParentList').addEventListener('click', e => {
  const opt = e.target.closest('[data-parent]');
  if (!opt) { return; }
  nfParentId = opt.dataset.parent || null;
  nfRenderParent();
  nfSetParentOpen(false);
});
$('nfModal').addEventListener('click', e => {
  if (!e.target.closest('#nfParentDd')) { nfSetParentOpen(false); }
});
$('nfCreate').addEventListener('click', () => {
  const name = $('nfInput').value.trim();
  if (!name) { nfSetHint('Give the category a name.'); $('nfInput').focus(); return; }
  const siblings = qCategories.filter(c => c.parentId === (nfParentId || null));
  if (siblings.some(c => c.name.toLowerCase() === name.toLowerCase())) {
    nfSetHint('A category with that name already exists here.');
    return;
  }
  /* The depth cap is the model's, not this dialog's — `add` returns null rather
     than making the caller count, so there is one answer to "how deep". */
  const created = LMSFolders.add(name, nfParentId);
  if (!created) { nfSetHint(`Categories nest up to ${LMSFolders.MAX_DEPTH} levels.`); return; }
  closeCreateCategory();
  renderCategoryCounts();
  toast(`Category “${name}” created.`, { type: 'success' });
});
$('nfInput').addEventListener('input', () => nfSetHint(''));
$('nfInput').addEventListener('keydown', e => { if (e.key === 'Enter') { $('nfCreate').click(); } });

/* ---- Header stubs ------------------------------------------------------- */

/* `Import` + `New Question` collapsed into one `Add Question ▾` (owner call
   2026-09-02), the same menu `ASM-01` and `OBJ-01` now carry — Import first, then
   the authored route.

   `QBK-02` and `QBK-03` are not built — sitemap. Both rows say what they would do
   and which page owns it, rather than failing silently or opening an empty
   panel. */
/* `DOM-99` owns these now — there were two identical copies of the pair and
   `CRS-01` was about to be the third (2026-09-09). Aliased rather than every call
   site rewritten: the rows below read the same either way. */
const ADD_ICON = LMSMenu.ICON;

$('addBtn').addEventListener('click', e => {
  e.stopPropagation();
  const btn = $('addBtn');
  btn.setAttribute('aria-expanded', 'true');
  LMSMenu.open(btn, [
    { value: 'import', label: 'Import', icon: ADD_ICON.import },
    { separator: true },
    { value: 'create', label: 'Create new', icon: ADD_ICON.create },
  ], value => {
    btn.setAttribute('aria-expanded', 'false');
    if (value === 'create') {
      toast('Question editor (`QBK-02`) — not built yet. It authors a question, tags it to a skill and files it in a category.');
      return;
    }
    toast('Bulk import (`QBK-03`) — not built yet. Spreadsheet → map → validate → preview → commit, with an error report.');
  }, { align: 'right' });
});

/* ---- Overlay placement + tooltip portal (shared behaviour) --------------
   Same implementation as the other three listing pages. It belongs in a shared
   module — recorded as debt in the component architecture rather than forked a
   fourth time silently.
   ------------------------------------------------------------------------- */

function placeOverlay(trigger, menu, opts) {
  const align = (opts && opts.align) || 'left';
  const gap = 4;
  menu.style.visibility = 'hidden';
  menu.style.top = '0px'; menu.style.left = '0px';
  const t = trigger.getBoundingClientRect();
  const m = menu.getBoundingClientRect();
  const vh = document.documentElement.clientHeight;
  const vw = document.documentElement.clientWidth;
  let top = t.bottom + gap;
  if (top + m.height > vh - 8) { top = Math.max(8, t.top - m.height - gap); }
  let left = align === 'right' ? t.right - m.width : t.left;
  left = Math.max(8, Math.min(left, vw - m.width - 8));
  menu.style.top = Math.round(top) + 'px';
  menu.style.left = Math.round(left) + 'px';
  menu.style.visibility = 'visible';
}

const OVERLAY_SEL = '.row-actions__menu, .bab-menu, .sds-tooltip-card, .folder-filter__list, .aa-list';

/* The "+N" hover card. Inside a table `.sds-tooltip-card` is `position: fixed`
   with no coordinates, so JS has to place it on hover — without this the card is
   in the DOM, styled, and sitting at 0,0 behind the header. */
function placeSideCard(trigger, card) {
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
    left = t.left - c.width - gap;      // flip to the left of the trigger
    card.classList.add('is-left');
  }
  left = Math.max(8, left);
  const centre = t.top + t.height / 2;
  const top = Math.max(8, Math.min(centre - c.height / 2, vh - c.height - 8));
  card.style.left = Math.round(left) + 'px';
  card.style.top = Math.round(top) + 'px';
  card.style.setProperty('--sds-card-caret-y', Math.round(centre - top) + 'px');
}

document.addEventListener('mouseover', e => {
  const wrap = e.target.closest('.course-table .sds-tooltip-wrapper');
  if (!wrap) { return; }
  const card = wrap.querySelector('.sds-tooltip-card');
  if (card) { placeSideCard(wrap, card); }
});

/* The tooltip portal is `GLB-16` (`lms-tooltip.js`), loaded by the page — the
   private copy that used to sit here is gone. `GLB-16`'s header says it was
   extracted FROM these copies, so the extraction landed and the originals were
   never deleted; four pages went on running a fork of a registered component,
   missing everything added to the module since. */

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') { return; }
  closeBulkMenus();
  setFilterPanelOpen(false);
  setSettingsOpen(false);
  if (!$('aaModal').hidden) { closeAddToAssessment(); }
  if (!$('cfModal').hidden) { closeConfirm(); }
  if (!$('nfModal').hidden) { closeCreateCategory(); }
});

/* ---- Boot --------------------------------------------------------------- */

/* No `LMSNav` call here on purpose: the module strip auto-renders from the
   `data-active="qbank"` attribute on `#subNav`. `LMSNav` exports only `builder()`,
   for `CRS-03`'s record strip. */

/* Through `GLB-21`, so `usedIn` counts an assessment created from this page on a
   previous visit — the seed only knows about the seeded ones. */
LMSAssessmentStore.init(window.LMS_ASSESSMENT_SEED);
questions = (window.LMS_QUESTIONS || []).map(q => ({ ...q, selected: false }));
qCategories = (window.LMS_QUESTION_CATEGORIES || []).map(c => ({ ...c }));
renderCategoryCounts();
/* Also renders the table — `usedIn` has to be recomputed from the store before
   the first paint, or a question added on a previous visit reads "Unused". */
refreshUsage();

/* DOM-76 · what a saved view means on QBK-01. The scope here is a category, not
   a folder — same shape, the taxonomy's own noun. */
LMSViews.init({
  key: 'lms.views.qbk01.v1',
  resetLabel: 'See all questions',
  capture: () => ({
    categoryId: selectedCategoryId, search: searchTerm,
    filters: activeFilters, sortKey, sortDir,
    density, hiddenCols: [...hiddenCols], pageSize,
  }),
  apply: v => {
    selectedCategoryId = v.categoryId ?? null;
    searchTerm         = v.search || '';
    activeFilters      = { ...emptyFilters(), ...(v.filters || {}) };
    sortKey            = v.sortKey ?? null;
    sortDir            = v.sortDir || 'asc';
    density            = v.density || 'comfort';
    hiddenCols         = new Set(v.hiddenCols || []);
    pageSize           = v.pageSize || 25;
    currentPage        = 1;
    $('searchInput').value = searchTerm;
    $('searchClear').hidden = !searchTerm;
    $('pgSize').value = String(pageSize);
    syncFilterBadge(); renderSettings(); renderCategoryCounts(); renderTable();
  },
});

/* Arriving from another module's cross-link: `?q=` prefills the search so the row
   you were sent here for is the row you land on. */
(function applyIncomingQuery() {
  const q = new URLSearchParams(location.search).get('q');
  if (!q) { return; }
  searchTerm = q;
  $('searchInput').value = q;
  $('searchClear').hidden = false;
})();

renderTable();

/* The empty state's two actions (2026-10-06). `add` forwards to the toolbar's own
   button rather than duplicating what it opens — one list of ways in, not a
   second shorter one — and `clear` undoes exactly what put the reader in the
   no-match state. 🚩 Delegated on `document`: the empty state is inserted and
   removed as the list fills and empties, so a listener bound to its buttons
   would die with the first render that had rows. */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-le-act]');
  if (!b) { return; }
  if (b.dataset.leAct === 'add') {
    const btn = document.getElementById('addBtn');
    if (btn) { btn.click(); }
    return;
  }
  searchTerm = '';
  const si = document.getElementById('searchInput'); if (si) { si.value = ''; }
  const sc = document.getElementById('searchClear'); if (sc) { sc.hidden = true; }
  FACETS.forEach(f => { activeFilters[f.key] = []; });
  selectedCategoryId = null;
  renderTable();
});
