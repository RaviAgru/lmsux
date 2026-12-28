/* =============================================================================
   ASM-01 · Assessments list
   -----------------------------------------------------------------------------
   Same table surface as CRS-01 and OBJ-01 — one shell, one toolbar contract, one
   pagination and bulk-strip behaviour — with the columns this module actually
   needs and one structural addition: every row expands into a nested table of
   its questions.

   The nested structure is ported from Learning Management LMS
   [Figma qQgKJmYhSgDt0UUZdRoMWW node 102-7111]: chevron column immediately after
   the checkbox, expand-all in that column's header, and the expanded child drawn
   as its own table with its own header and its own columns, inset on a tinted
   surface. Columns and content are this product's, not the reference's.

   Why nested rather than a drill-down page: the question set IS the assessment.
   "Does this exam actually cover the skill it claims to verify?" is the question
   an admin opens this page with, and it cannot be answered from a count. `ASM-02`
   (the builder) is where a question set is *changed*; this is where it is read.
   ============================================================================= */

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/* ---- Display labels — kept beside the data so wording cannot drift -------- */

/* `LMSAssessmentStore` owns this now (2026-10-13), exactly as it owns
   `QTYPE_LABEL` below and for the same reason: the builders' breadcrumb badge
   needed the same three, and this page held the only copy. Label-only rename
   stays — the key is `retired`, the word is *Archived*; see the row menu's
   note. */
const STATUS_META = LMSAssessmentStore.STATUS_META;

/* `LMSAssessmentStore` owns this now — see its comment. This page kept its own
   copy until 2026-09-04, and went on printing "Scenario" for a retired type and
   raw keys for `fill_blank` and `file_upload` after both were added. */
const QTYPE_LABEL = LMSAssessmentStore.QTYPE_LABEL;

const PROCTORING_LABEL = {
  off: 'Off', lockdown: 'Lockdown browser', monitored: 'Monitored', id_verified: 'ID verified',
};

const FEEDBACK_LABEL = {
  none: 'None', score_only: 'Score only', correct_answers: 'Correct answers',
  after_all_attempts: 'After all attempts', after_due_date: 'After due date',
};

const SCORING_LABEL = { highest: 'Highest', latest: 'Latest', average: 'Average' };

/* Where an assessment is attached decides which list can show it, so the target
   type carries the page it belongs to. `path` has no page yet — PTH-01 is not
   built — so it is deliberately absent rather than pointing nowhere. */
const ATTACH_TARGET = {
  course: { label: 'Course', href: 'course-listing.html' },
  object: { label: 'Object', href: 'learning-objects.html' },
  path:   { label: 'Path',   href: null, page: 'PTH-01' },
};

/* THE ORDER IS THE OWNER'S, 2026-11-12: *"make the order of columns as
   Assessment Name · Status · category · courses used in · questions · pass mark
   · attempts · time limit · created by · created on · Last modified by"*.
   ---------------------------------------------------------------------------
   🚩 IT IS THE SAME SHAPE `OBJ-01` AND `ILT-01` WERE GIVEN IN THE SAME SITTING,
   and the shape is an argument rather than a list: **what it IS · where it is
   filed · what it costs a learner · who touched it.** The three listings differ
   only in the middle band, which is the band that is genuinely different per
   kind — questions and a pass mark here, version and duration on an object,
   sessions and seats on an event. The first two columns and the last three are
   identical on all three, so an admin moving between tabs reads the same table
   with a different subject.

   🚩 STATUS MOVED UP TO SECOND, ahead of Category. It had sat fifth, behind
   Type and Category, which put two filing facts in front of the one fact that
   decides whether a learner can reach the thing at all.

   🚩 *Courses used in* MOVED FROM NEAR THE END TO FOURTH, next to Status, and
   the pairing is the point: *Published, used in 3 courses* and *Published, used
   in 0* are two different situations and the column people scan for the second
   one was eleven columns away from the first.

   🚩 THE AUTHORSHIP TRIO IS NEW HERE and comes from `GLB-21.withAuthorship` —
   `OBJ-01` grew Created on and Created by on 2026-10-28, and an assessment
   record carried only `owner` and `lastModified`. See that function for which
   of the three is derived and which is a real stored fact; **Last modified by**
   is the one with no schema behind it (§12).

   🚩 TWO COLUMNS LEFT THE TABLE'S SHAPE RATHER THAN BEING HIDDEN. `owner`
   becomes `createdBy` — on this model they are the same person by construction,
   so it is a rename and not a second column — and `lastModified` (the DATE) is
   not on the owner's list and is gone from `COLUMNS`. 🚩 NEITHER IS A HIDE:
   `hiddenCols` is for a column the gear can bring back, and this is the table's
   SHAPE, not a default an admin is meant to override. `OBJ-01` made the same
   distinction on 2026-11-02 in the same words. The FACTS survive — every record
   still carries `lastModified`, `DOM-115` still reads it and one line brings
   the column back. */
const COLUMNS = [
  { key: 'select',      label: '',                 width: 48,  sortable: false },
  { key: 'expand',      label: '',                 width: 44,  sortable: false },
  /* 🚩 *Assessment name*, the owner's wording, where `OBJ-01`'s equivalent says
     just *Name*. The two are allowed to differ here: `OBJ-01`'s note explains
     that *Learning Object* named the ROW rather than the cell, which is the
     flaw a bare *Assessment* had too — *Assessment name* names the cell. */
  { key: 'title',       label: 'Assessment name',  width: 300 },
  { key: 'status',      label: 'Status',           width: 130 },
  /* CATEGORY (owner call 2026-09-09: *"add category as a construct to
     assessments as well and replace folders with category"*). `OBJ-01`'s column
     reading the same `folderId` — the two listings file their records in the
     same kind of tree and should not describe it in two vocabularies.
     It REPORTS, and only reports: the in-cell editor came off on 2026-11-12
     (*"remove inline edits functionality from this table"*), so re-filing is
     *Move to* in the row kebab and on the bulk bar. */
  { key: 'folder',      label: 'Category',         width: 190 },
  /* 🚩 *Courses used in* REPLACED *Attached to* (owner call 2026-11-11) —
     `OBJ-01`'s column by name, width and markup, opening the same `DOM-129`
     panel. It is the better question for a listing: *Attached to* printed a
     chip per placement and folded the rest behind a `+N`, so a wide column
     answered *where exactly* on a page whose job is *which of these matters*.
     🚩 **IT IS NARROWER THAN WHAT IT REPLACED, and that is a real loss** — see
     §12.250. *Attached to* listed courses, PATHS and OBJECTS; this counts
     courses only, because that is what `DOM-129` is. In today's seed that hides
     ten of the sixteen placements. */
  { key: 'usedIn',      label: 'Courses used in',  width: 150 },
  { key: 'questions',   label: 'Questions',        width: 130 },
  { key: 'passingScore',label: 'Pass mark',        width: 110 },
  { key: 'attempts',    label: 'Attempts',         width: 110 },
  { key: 'timeLimit',   label: 'Time limit',       width: 120 },
  /* The three history columns run oldest fact to newest — who started it, when
     it started, when it last changed. 🚩 `OBJ-01` ran its trio the other way
     round until 2026-11-12 (*Last modified · Created on · Created by*); the
     owner's order for all three tables is this one. */
  /* 🚩 *Owners*, PLURAL, SINCE 2026-11-12 (owner call: *"change 'created by'
     to 'owners' in all 3 tables"*). It read *Created by* from 2026-10-28, and
     the rename is a correction of MEANING rather than of wording: the cell has
     always drawn the record's `owner`, which is who the record belongs to now,
     not who typed it first. The two differ the moment ownership is handed over,
     and a column headed *Created by* that silently follows the current owner is
     the kind of label that is wrong only in the cases anybody would check it.
     🚩 PLURAL ACROSS ALL FOUR LISTINGS, including the three where a row holds
     exactly one person. `CRS-01`'s cell has always been able to hold several
     (*Priya Sharma +2*), which §12.256 raised as a singular header over a
     plural cell; the owner has answered it by pluralising the header rather
     than by trimming the cell. A plural header over one name reads fine; a
     singular one over three does not. */
  /* 🚩 *Created by* AGAIN (owner call 2026-11-24: *"replace this with created
     by in all tables"*), reversing 2026-11-12's *Owners*. The cell draws the
     record's creator — `createdBy`, falling back to `owner` where a record
     predates the field. */
  { key: 'createdBy',   label: 'Created by',   width: 190 },
  { key: 'createdAt',   label: 'Created on',       width: 150 },
  /* 🚩 *Last modified ON*, A DATE — not *Last modified by*, a person (owner
     call 2026-11-12, an hour after the order that introduced the column:
     *"Make this column, last modified on in all 3 tables instead of modified
     by"*).
     -----------------------------------------------------------------------
     It is the same `lastModified` column this table carried until that order
     dropped it, so this is a restore rather than a new column, and the trio
     reads better for it: **who made it · when they made it · when it last
     changed.** Two people columns three cells apart were answering nearly the
     same question, and on a library several teams write into the second one was
     usually the first one again.
     🚩 IT ALSO SETTLES HALF OF §12.255. *Last modified by* had no schema behind
     it anywhere — no table has an `updated_by`, so both stores derived it from
     `owner` and the column reported the author wearing another name. `updated_at`
     IS a real column on `learning_object` and `assessment`, so this one is a
     fact the model can answer. (`ILT-01` is still the exception, and for its own
     reason: there is no `ilt_event` table at all.)
     🚩 `modifiedBy` STAYS ON THE RECORD and keeps its cell and sort cases. The
     field is real data that `GLB-17` maintains; what went is the column. One
     line brings it back — which is exactly how it came back this morning. */
  { key: 'lastModified',label: 'Last modified on', width: 170 },
  /* ---- Off by default, still in the gear ---------------------------------- */
  { key: 'type',        label: 'Type',             width: 150 },
  { key: 'passRate',    label: 'Pass rate',        width: 150 },
  { key: 'feedback',    label: 'Feedback',         width: 160 },
  { key: 'scoring',     label: 'Scoring',          width: 110 },
  /* 🚩 INTEGRITY AND VERIFIES SKILLS ARE HIDDEN OUTRIGHT (owner call
     2026-11-11: *"remove integrity, skills columns"*). `hidden: true` is the
     flag `VISIBLE_SETTINGS_TABS` uses on `CRS-03` and it means the same thing:
     the column leaves the table AND the gear's list, the cell renderer and the
     sort stay wired, and one word brings it back. Nothing about the records
     changed — proctoring and the skills an assessment verifies are still on
     every one of them and still edited in the builder. */
  { key: 'integrity',   label: 'Integrity',        width: 170, hidden: true },
  { key: 'verified',    label: 'Verifies skills',  width: 210, hidden: true },
];

let assessments = [];
/* 25, not 10 (owner call 2026-09-09). Ten rows left most of the page empty
   below the table — the listing looked like it had run out rather than paged. */
let currentPage = 1, pageSize = 25;
let sortKey = null, sortDir = 'asc';
let searchTerm = '';
/* Available but off by default: the two policy columns matter when you are
   auditing a single exam, not when scanning fourteen. */
/* 🚩 `type` JOINED THE DEFAULTS 2026-11-11 (owner call: *"hide type from
   here"*). HIDDEN, NOT REMOVED — it is a DEFAULT, so the column is still in the
   gear's list and an admin can switch it back on, which is the difference
   between a column nobody needs and a column that does not exist. The note on
   `COLUMNS` had already predicted it: the cell reads *Assessment* on almost
   every row — the only other value is *Recertification exam*, which the title
   already carries as a pill — so 150px of a wide table was spent saying what
   the page it sits on says.
   🚩 THE CONSTANT MOVED UP HERE with that change. It used to sit beside the
   settings panel it serves, several hundred lines below, while this line
   repeated its contents by hand — two lists that had to agree and nothing
   making them. `Reset columns` reads the same array now. */
/* 🚩 `passRate` JOINED THEM an hour later (owner call 2026-11-11: *"hide pass
   rate column as well"*) — *as well* being `type`, and the same mechanism for
   the same reason: a DEFAULT, still listed in the gear, one tick to bring back.
   It is the right half of the pair to lose. *Pass mark* is a SETTING, which is
   what this listing is for; a pass RATE is an outcome, and an outcome needs a
   denominator and a date range to mean anything — neither of which a column
   160px wide can carry. `ASM-04` is where that question is answered. */
/* 🚩 THE LIST IS NOW THE TAIL OF `COLUMNS`, which is deliberate: the owner's
   2026-11-12 order names eleven columns, and everything after them in the array
   is everything not on it. Keeping the two in step by POSITION rather than by
   two lists that have to agree is the fix the `hiddenCols` note already asked
   for. */
const DEFAULT_HIDDEN = ['type', 'passRate', 'feedback', 'scoring'];
let hiddenCols = new Set(DEFAULT_HIDDEN);
let pendingDeleteIds = [];

/* ---- Derived figures ----------------------------------------------------- */

/* WHICH BUILDER AN EXISTING ROW OPENS IN — `ASM-02.C`, the single-panel one
   (owner call 2026-09-29: *"link this edit to the single column version"*).
   ---------------------------------------------------------------------------
   This closes a question that had been open since 2026-09-09 and was flagged
   again the same day this answered it: *Create new* had just been pointed at
   `ASM-02.C` while every existing row still opened `ASM-02.B`, so authoring a
   new assessment and re-opening it landed you on two different pages.

   ONE LIVE CALLER — the row's pencil, which is the control the owner pointed at
   and, checked in the browser, the only thing on this listing that still opens a
   builder. The row's TITLE is not a second one: it opens `GLB-41`'s preview
   panel, by an owner call that reversed the 2026-09-09 arrangement, and that is
   unchanged here. An assessment is a thing a learner sits, so the question the
   title answers is *what does it ask*.

   TWO DEAD CALLERS, kept and routed through here rather than left holding a
   stale literal — which is how a route comes back wrong the day someone
   restores the control above it:
     · the kebab's `edit` branch — `Edit` left that menu on 2026-09-21 when the
       pencil returned, so `KEBAB_ITEMS` has not offered it since;
     · the whole `[data-act]` handler — nothing in this file emits `data-act=`
       any more; it is the hook the pencil used before it became an anchor.
   🚩 Neither is reachable today. Recorded rather than deleted on my own reading
   (§12) — but they are dead code, and a sweep should take them.

   🚩 `ASM-02.B` IS DELETED (2026-11-10, owner call) — page, script and the last
   door onto it. There is one builder now, so this helper no longer chooses
   between two; it is kept because the three callers above still need one answer
   to *where does this record open*. */
const builderHref = id =>
  LMSSpaceStore.go(`assessment-builder-v2.html?id=${encodeURIComponent(id)}`);

const fixedItems = a => a.items.filter(i => i.kind === 'question');
const questionCount = a => fixedItems(a).length;
const totalPoints = a => fixedItems(a).reduce((n, q) => n + q.points, 0);

/* Skills the questions carry, which is not the same list as the skills the
   assessment *awards* — a mismatch between the two is the single most useful
   thing this page can surface, so both are kept separate. */
function questionSkills(a) {
  return [...new Set(fixedItems(a).flatMap(q => q.skills))];
}
/* An awarded skill with no question tagged to it cannot be verified by this
   exam — L2 makes that a correctness problem, not a cosmetic one. */
function unbackedSkills(a) {
  const covered = new Set(questionSkills(a));
  return a.verifiedSkills.filter(s => !covered.has(s.name)).map(s => s.name);
}

/* ---- Filtering, sorting, paging ------------------------------------------ */

/* THE DRIVE MODEL, ported from `OBJ-01` (owner call 2026-09-04). `selectedFolderId`
   stopped being a filter and became WHERE YOU ARE STANDING — the same change
   `OBJ-01` made when its left panel came out. Folders are rows in this table,
   they contain assessments and other folders, and you walk into them.

   Two consequences worth stating because they are what makes it read as a drive
   rather than as a filtered list:
     · browsing shows what is DIRECTLY in this folder, not the subtree — a folder
       row already stands for everything inside it, so listing its contents
       beside it would show the same assessment twice;
     · searching spans the subtree, because a search is a question about
       everything under where you are standing, and each hit says where it lives.

   `byName` sorts folders among themselves; the table's own sort applies to the
   assessments below them. Folders always come first, as in every file browser. */
const asmByName = (a, b) => a.name.localeCompare(b.name);

/* =============================================================================
   FOLDERS ARE HIDDEN — one switch, temporary (owner call 2026-09-09)
   -----------------------------------------------------------------------------
   The same switch `OBJ-01` carries and for the same reason: *"hide folders for
   now from these tables, we will bring them back again later."* Nothing is
   deleted — `GLB-28`'s tree, the folder column, the move and access actions and
   every seeded `folderId` stay. Flip to `true` and the rows return.

   FLATTENING IS PART OF IT. Hiding the rows without ignoring `selectedFolderId`
   would strand every filed assessment behind a folder row that no longer exists,
   and the tab badge beside the table would count records the table cannot show.
   While folders are hidden this listing is flat.
   ============================================================================= */
const ASM_SHOW_FOLDERS = false;

/* 🚩 THE NESTED QUESTION TABLE IS OFF (owner call 2026-11-11: *"we dont need
   nested table for assessment table to show questions"*).
   -----------------------------------------------------------------------------
   `DOM-91` on this listing let a row open into its own question set — the
   anatomy `ASM-01` settled in August and `ILT-01` borrowed on 2026-11-11 for its
   sessions. It is right for the sessions of an event, which are records an admin
   acts on from the list. It is weaker here: a question is not something this
   page can do anything to — every control for it is in the builder — so the
   fold opened a read-only table inside a table and pushed the next assessment
   off the screen to do it. The question COUNT stays in its own column, which is
   what the listing is actually asked for.

   OFF, NOT DELETED, and the same one word `ASM_SHOW_FOLDERS` above it is:
   `nestedRow`, `sizeNestedTables`, the expand-all header and the `expanded` flag
   on each record are all still here and still correct. `DOM-91` itself is
   untouched and `ILT-01` goes on using it.
   🚩 The expand COLUMN goes with it. A chevron that opens nothing is worse
   than no chevron, and the 44px it holds is the one piece of this that would
   have read as a bug. */
const ASM_NESTED_QUESTIONS = false;

function visibleFolders() {
  if (!ASM_SHOW_FOLDERS) { return []; }
  const term = searchTerm.trim().toLowerCase();
  /* Tagged, not wrapped: the row renderer has to tell the two apart, and a
     wrapper would break every column function that reads `f.name` directly. */
  const tag = f => Object.assign(f, { __folder: true });

  if (!term) {
    return (asmFolders || [])
      .filter(f => (f.parentId || null) === (selectedFolderId || null))
      .sort(asmByName).map(tag);
  }
  /* `subtreeIds` includes the folder you are standing in, which is not a result:
     it is the place you are searching from. */
  const scope = selectedFolderId ? LMSFolders.subtreeIds(selectedFolderId) : null;
  return (asmFolders || [])
    .filter(f => f.id !== selectedFolderId)
    .filter(f => !scope || scope.has(f.id))
    .filter(f => f.name.toLowerCase().includes(term))
    .sort(asmByName).map(tag);
}

function visibleAssessments() {
  const t = searchTerm.trim().toLowerCase();
  const scope = ASM_SHOW_FOLDERS && selectedFolderId ? LMSFolders.subtreeIds(selectedFolderId) : null;
  return applySort(assessments.filter(a => {
    /* FLAT while folders are hidden — see `ASM_SHOW_FOLDERS`. */
    if (!ASM_SHOW_FOLDERS) { /* no folder scoping at all */ }
    else if (t) {
      /* Searching reaches the whole subtree under where you stand. */
      if (scope && !scope.has(a.folderId)) { return false; }
    } else if ((a.folderId || null) !== (selectedFolderId || null)) {
      /* Browsing shows only what is directly here. */
      return false;
    }
    if (!matchesFilters(a, activeFilters)) { return false; }
    if (!t) { return true; }
    /* Search reaches into the questions too. An admin looking for "spear-phishing"
       is looking for the exam that asks about it, and that string is only in the
       child table — a parent-only search would report no matches for content the
       page is showing. */
    return a.title.toLowerCase().includes(t)
        || a.code.toLowerCase().includes(t)
        || a.owner.name.toLowerCase().includes(t)
        || a.verifiedSkills.some(s => s.name.toLowerCase().includes(t))
        || a.items.some(i => i.stem.toLowerCase().includes(t));
  }));
}

/* The category's name, or null when unfiled. Reads `LMSFolders` rather than the
   page's `asmFolders` array so it is correct before the tree has been re-inited
   — `OBJ-01`'s `categoryName`, against the assessment tree. */
function asmCategoryName(id) {
  if (!id || !window.LMSFolders) { return null; }
  const f = LMSFolders.byId(id);
  return f ? f.name : null;
}

function sortValue(a, key) {
  switch (key) {
    case 'title':        return a.title.toLowerCase();
    /* Recert exams sort together, and after plain assessments ascending \u2014 the
       column is a kind, so sorting it means grouping by kind. Replaced the
       `folder` comparator, which went with the column (owner call 2026-09-07). */
    case 'type':         return a.isRecertExam ? 'Recertification exam' : 'Assessment';
    /* Unfiled sorts last ascending — `\uffff` is past every real name, the same
       sentinel `OBJ-01` uses for its Category column. */
    case 'folder':       return (asmCategoryName(a.folderId) || '\uffff').toLowerCase();
    case 'status':       return STATUS_META[a.status].label;
    case 'questions':    return questionCount(a);
    case 'passingScore': return a.passingScore;
    // Never attempted sorts last ascending rather than reading as 0% — an exam
    // nobody has sat has no pass rate, which is different from failing.
    case 'passRate':     return a.passRatePct == null ? -1 : a.passRatePct;
    case 'attempts':     return a.maxAttempts === 0 ? Infinity : a.maxAttempts;
    case 'timeLimit':    return a.timeLimitMinutes == null ? Infinity : a.timeLimitMinutes;
    case 'integrity':    return PROCTORING_LABEL[a.proctoring];
    case 'verified':     return a.verifiedSkills.length;
    case 'usedIn':       return asmUsedIn(a).length;
    case 'feedback':     return FEEDBACK_LABEL[a.feedbackPolicy];
    case 'scoring':      return SCORING_LABEL[a.attemptScoring];
    case 'owner':        return a.owner.name.toLowerCase();
    case 'createdBy':    return ((a.createdBy || a.owner || {}).name || '').toLowerCase();
    case 'modifiedBy':   return ((a.modifiedBy || a.owner || {}).name || '').toLowerCase();
    case 'createdAt':    return a.createdAt || a.lastModified || '';
    case 'lastModified': return a.lastModified;
    default:             return '';
  }
}

function applySort(list) {
  if (!sortKey) { return list; }
  const dir = sortDir === 'asc' ? 1 : -1;
  return [...list].sort((x, y) => {
    const a = sortValue(x, sortKey), b = sortValue(y, sortKey);
    if (a === b) { return 0; }
    return (a > b ? 1 : -1) * dir;
  });
}

const visibleColumns = () => COLUMNS.filter(c =>
  !c.hidden && !hiddenCols.has(c.key) && !(c.key === 'expand' && !ASM_NESTED_QUESTIONS));
const totalPages = () => Math.max(1, Math.ceil(visibleAssessments().length / pageSize));
/* Folders first, then assessments — one paged list of both, so a page boundary
   never leaves a folder stranded after the assessments that are filed beneath
   other folders. Same order `OBJ-01` uses. */
function pagedRows() {
  const list = visibleFolders().concat(visibleAssessments());
  const maxPage = Math.max(1, Math.ceil(list.length / pageSize));
  if (currentPage > maxPage) { currentPage = maxPage; }
  const start = (currentPage - 1) * pageSize;
  return list.slice(start, start + pageSize);
}

/* Kept for the callers that mean "the assessments in view" rather than "the rows
   on this page" — the bulk bar's total, the expand-all count. */
function pagedAssessments() {
  return pagedRows().filter(r => !r.__folder);
}

/* ---- The folder row -------------------------------------------------------
   One cell function per column, the same shape `OBJ-01`'s `folderCell` has. A
   folder answers four of this table's columns and honestly declines the rest:
   a pass mark, a question count or an integrity setting is a property of an
   assessment, and inventing a roll-up for the folder would invite it to be read
   as the folder's own — the mistake the folder duration column made on `OBJ-01`
   before it was removed. */
function asmFolderCell(f, key) {
  switch (key) {
    case 'select': {
      const off = !f.selected && !selectableNow(f, 'folder');
      const why = off ? ' data-tooltip="A selection is either folders or assessments — clear it to pick folders."' : '';
      return `<td class="course-table__cell--check"><input type="checkbox" class="course-table__checkbox" data-fsel="${esc(f.id)}" ${f.selected ? 'checked' : ''} ${off ? 'disabled' : ''}${why} aria-label="Select folder ${esc(f.name)}"></td>`;
    }
    /* No chevron: a folder has no nested question set to expand. The cell stays
       so the column count matches. */
    case 'expand':
      return '<td class="course-table__cell--expand"></td>';

    case 'title': {
      /* While searching the list spans the subtree, so a folder has to say where
         it sits or it cannot be told from one of the same name two branches
         over. Its PARENT path, not its own. */
      const where = searchTerm.trim() && f.parentId
        ? `<span class="lo-title__where">${esc(asmFolderPath(f.parentId).map(x => x.name).join(' / '))}</span>`
        : '';
      if (renamingFolderId === f.id) {
        return `<td><div class="lo-title">
          <span class="lo-thumb lo-thumb--folder">${ASM_FOLDER_ICON}</span>
          ${asmFolderRenameHtml(f.name, f.id)}
        </div></td>`;
      }
      return `<td><div class="lo-title">
        <span class="lo-thumb lo-thumb--folder">${ASM_FOLDER_ICON}</span>
        <span class="lo-title__id">
          <span class="lo-title__row">
            <button type="button" class="course-table__link lo-title__text lo-folder-open"
                    data-open-folder="${esc(f.id)}">${esc(f.name)}</button>
            <button type="button" class="lo-rename__pencil" data-afrn-start="${esc(f.id)}"
                    aria-label="Rename ${esc(f.name)}" data-tooltip="Rename">${ASM_PENCIL}</button>
          </span>
          ${where}
        </span>
      </div></td>`;
    }

    /* A folder is not filed in a category — it IS the filing. */
    case 'folder': return '<td><span class="course-table__empty-cell">—</span></td>';

    /* `OBJ-01`'s cell, to the character — one total rather than the
       "1 folder, 1 assessment" breakdown this used to print. The breakdown was
       more precise and read worse: two nouns in a parenthesis, different on
       every row, in a column whose job is to say what the row is. A folder holds
       things; how many is the useful number, and what kind is one click away. */
    case 'type':
      return `<td>Folder${LMSFolderAccess.lockHtml(f)}<span class="lo-folder-count">(${
        asmFolderItemCount(f.id)} item${asmFolderItemCount(f.id) === 1 ? '' : 's'})</span></td>`;

    case 'owner':
      return `<td><div class="course-table__contributor">
        <span class="course-table__avatar">${f.owner && f.owner.imageUrl
          ? `<img src="${esc(f.owner.imageUrl)}" alt="" loading="lazy" onerror="this.remove()">` : ''}<span class="course-table__avatar-initial">${esc(((f.owner || {}).name || '?')[0])}</span></span>
        <span class="course-table__contributor-name">${esc((f.owner || {}).name || '—')}</span></div></td>`;

    case 'lastModified': {
      if (!f.lastModified) { return '<td class="course-table__muted">—</td>'; }
      const [y, m, d] = f.lastModified.split('-');
      return `<td>${+d}/${+m}/${y}</td>`;
    }

    default:
      return '<td class="course-table__muted">—</td>';
  }
}

const ASM_FOLDER_ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h3.5l2 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
const ASM_PENCIL = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
const ASM_CHECK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 12.5 9.5 18 20 6.5"/></svg>';
const ASM_CLOSE = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

/* The inline editor, same markup as `OBJ-01`'s so the interaction is identical.
   🚩 It is the SECOND copy of that markup — `folderRenameHtml` lives in
   `learning-objects.js` and is not exported. Both pages now file on one shelf
   and rename the same folders, so this wants to be one shared builder; it is
   flagged in §12.74 rather than forked silently a third time. */
/**
 * The inline name editor, ONE builder for all three hosts on this page: the
 * folder row, the breadcrumb, and now the assessment row.
 *
 * `ns` is the hook namespace — `afrn` for a folder, `arn` for an assessment.
 * Namespaced rather than shared, deliberately: `OBJ-01` gives its folder and
 * object editors ONE `[data-frn-input]` query and has to keep "only one editor
 * open at a time" true by hand, with a comment on each function saying so. Two
 * namespaces means a commit cannot read the other editor's input even if both
 * were somehow open, which is the failure that cost a day here — a rename
 * writing a value it was never given.
 */
function asmRenameHtml(name, id, ns, label) {
  const h = k => `data-${ns}-${k}`;
  return `
    <span class="lo-rename" ${h('row')}="${esc(id)}">
      <span class="lo-rename__line">
        <input class="sds-input lo-rename__input" type="text" ${h('input')}
               value="${esc(name)}" aria-label="${esc(label || 'Name')}" autocomplete="off">
        <button type="button" class="lo-rename__icon lo-rename__icon--ok" ${h('ok')}
                aria-label="Save name" data-tooltip="Save">${ASM_CHECK}</button>
        <button type="button" class="lo-rename__icon" ${h('cancel')}
                aria-label="Cancel rename" data-tooltip="Cancel">${ASM_CLOSE}</button>
      </span>
      <span class="lo-rename__hint" ${h('hint')}></span>
    </span>`;
}

const asmFolderRenameHtml = (name, id) => asmRenameHtml(name, id, 'afrn', 'Folder name');
/* `asmTitleRenameHtml` deleted 2026-09-24 with the pencil that was its only
   caller — see the title cell. `asmRenameHtml` stays: the FOLDER rows still
   rename inline, on the `afrn` namespace. */

/* Manage access first, as on `OBJ-01`'s folder row: it is the reason the shelf is
   shared. `Add to course` is not offered for an assessment folder — a course
   takes an assessment as a gate, not a section of them, so "add this folder to a
   course" has no meaning yet. §12.74. */
const ASM_FOLDER_ROW_ACTIONS = f => `<td class="course-table__cell--actions"><div class="row-actions">
  <!-- ONE kebab (owner call 2026-09-07), matching OBJ-01. Manage access for a
       folder and Edit for an assessment both moved INTO the menu: two icons cost
       80px of sticky cell on every row to expose one action most rows never use,
       while the menu already listed nine more. NOTE: no backticks in here — this
       comment sits inside a template literal, and a backtick would end it (§16). -->
  <div class="row-actions__kebab-wrap">
    <button class="row-actions__btn" data-tooltip="More actions" data-afkebab="${esc(f.id)}"
            aria-haspopup="menu" aria-expanded="false" aria-label="More actions for ${esc(f.name)}">
      <svg class="row-actions__icon" viewBox="-0.25 -0.25 24.5 24.5" fill="currentColor"><circle cx="12" cy="5" r="1.55"/><circle cx="12" cy="12" r="1.55"/><circle cx="12" cy="19" r="1.55"/></svg>
    </button>
  </div>
</div></td>`;

/* ---- Cell formatting ----------------------------------------------------- */

const ICO = {
  chevron: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
  shield:  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/></svg>',
  shuffle: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
  /* The reference's expand-all is a boxed plus, not a chevron — a different mark
     for a different scope of action. It becomes a boxed minus when everything is
     open, so the control states what it will do next. */
  boxPlus:  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/></svg>',
  boxMinus: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 12h8"/></svg>',
  sparkle: '<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l1.6 4.8L18.4 8.4 13.6 10 12 14.8 10.4 10 5.6 8.4l4.8-1.6L12 2z"/></svg>',
};

const chip = text => `<span class="sds-pill">${esc(text)}</span>`;

function minutesLabel(m) {
  /* 🚩 FALSY, NOT JUST `null` (2026-11-12). The seed writes an unset limit as
     `null`; `ASM-02.C` writes it as `0`, and reads it back as unset by the same
     falsy test (`state.timeLimitMinutes ? … : 'NA'`). This checked `== null`
     alone, so every assessment made in the builder without a limit read *0 min*
     here — a limit nobody set, on the row the admin had just created. No real
     limit is zero minutes.
     🚩 The WORDS still disagree across the two surfaces: `ASM-02.C`'s fact says
     `NA` since the owner's call the same day, and this column still says *No
     limit*. That call named the builder; §12.254 holds whether this follows. */
  if (!m) { return '<span class="asm-muted">No limit</span>'; }
  return `<span class="asm-num">${m} min</span>`;
}

function attemptsLabel(n) {
  // 0 means unlimited in the schema; printing "0" would read as "cannot attempt".
  return n === 0 ? '<span class="asm-num">Unlimited</span>' : `<span class="asm-num">${n}</span>`;
}

/* [SDS: Progress Bar — node-id=22235:31955], `medium`, inline value.
   The tone is judged against this exam's own pass mark, not a flat threshold: a
   72% pass rate is healthy on an 80% exam and poor on a 60% one. Never attempted
   uses the component's `disabled` tone rather than no bar at all, so the column
   keeps its shape — an exam nobody has sat has no rate, which is a different
   thing from a rate of zero. */
function passRateCell(a) {
  if (a.passRatePct == null) {
    return `<span class="asm-rate sds-progress-bar sds-progress-bar--medium sds-progress-bar--disabled"
                  role="progressbar" aria-valuemin="0" aria-valuemax="100"
                  data-tooltip="No attempts yet">
      <span class="sds-progress-bar__row">
        <span class="sds-progress-bar__value">—</span>
        <span class="sds-progress-bar__track"><span class="sds-progress-bar__fill"></span></span>
      </span></span>`;
  }
  const ratio = a.passRatePct / a.passingScore;
  const tone = ratio >= 1.05 ? 'success' : ratio >= 0.9 ? 'in-progress' : 'error';
  const pct = Math.min(100, Math.max(0, a.passRatePct));
  return `<span class="asm-rate sds-progress-bar sds-progress-bar--medium sds-progress-bar--${tone}"
                role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${a.passRatePct}"
                style="--sds-progress-value:${pct}%"
                data-tooltip="${a.learnersPassed} of ${a.learnersAttempted} learners passed · pass mark ${a.passingScore}%">
    <span class="sds-progress-bar__row">
      <span class="sds-progress-bar__value">${a.passRatePct}%</span>
      <span class="sds-progress-bar__track"><span class="sds-progress-bar__fill"></span></span>
    </span></span>`;
}

function integrityCell(a) {
  const flags = [];
  if (a.randomizeQuestions) { flags.push('Questions randomised'); }
  if (a.randomizeOptions) { flags.push('Options randomised'); }
  if (a.singleSession) { flags.push('Single session'); }
  const on = a.proctoring !== 'off';
  return `<span class="asm-integrity"
    ${flags.length ? `data-tooltip="${esc(flags.join(' · '))}"` : ''}>
    <span class="asm-integrity__icon${on ? ' asm-integrity__icon--on' : ''}">${ICO.shield}</span>
    ${esc(PROCTORING_LABEL[a.proctoring])}
    ${flags.length ? `<span class="asm-integrity__icon">${ICO.shuffle}</span>` : ''}
  </span>`;
}

function questionsCell(a) {
  const n = questionCount(a);
  if (!n) { return '<span class="asm-muted">None yet</span>'; }
  return `<span class="asm-num" data-tooltip="${n} question${n === 1 ? '' : 's'} · ${totalPoints(a)} points">${n}</span>`;
}

/* One pill plus a "+N" whose card lists them all — the same pattern OBJ-01 and
   CRS-01 use for skills and languages, and the reason every row here is exactly
   one line tall. Two pills in a 210px column wrapped, which doubled the height of
   the whole table for a second tag nobody was reading yet. */
function moreBadge(label, all, aria) {
  if (all.length <= 1) { return ''; }
  return `<span class="sds-tooltip-wrapper" tabindex="0" aria-label="${esc(aria)}">
    <span class="sds-badge sds-badge--neutral sds-badge--compact">+${all.length - 1}</span>
    <span class="sds-tooltip-card" role="tooltip"><strong>${esc(label)}</strong>
      <span class="sds-pill-group">${all.join('')}</span>
    </span></span>`;
}

function verifiedCell(a) {
  if (!a.verifiedSkills.length) {
    return a.writeVerifiedSkill
      ? '<span class="asm-attach__none">None mapped</span>'
      : '<span class="asm-muted">Not a verifier</span>';
  }
  const pill = s =>
    `<span class="sds-pill">${esc(s.name)} <span class="lap-src" style="letter-spacing:0">L${s.level}</span></span>`;
  const all = a.verifiedSkills.map(pill);
  const gaps = unbackedSkills(a);
  /* An awarded skill with no question behind it is a real defect: the exam claims
     to verify something it never asks about. It keeps its own mark even inside a
     one-line cell, because it is the one thing here worth interrupting for. */
  const warn = gaps.length
    ? `<span class="asm-gap" data-tooltip="No question is tagged to ${esc(gaps.join(', '))} — this exam cannot verify it">${gaps.length} unbacked</span>`
    : '';
  return `<span class="asm-cell-1line">${pill(a.verifiedSkills[0])}${
    moreBadge('Verifies skills', all, `All skills verified by ${a.title}`)}${warn}</span>`;
}

/* Cross-link: a chip opens the list page that owns that target, with the title
   handed over as a search term. Where the owning page does not exist yet the chip
   is inert and names the page ID — the same contract GLB-15 uses for unbuilt nav
   destinations, so nothing here is a link to nowhere.

   One chip on the row, the rest in the "+N" card — and the card's chips are the
   real links, so every attach point stays reachable from one hover. */
function attachChip(t) {
  const target = ATTACH_TARGET[t.targetType];
  const label = `${target.label} · ${t.title}`;
  return target.href
    ? `<a class="sds-pill" href="${target.href}?q=${encodeURIComponent(t.title)}">${esc(label)}</a>`
    : `<span class="sds-pill" data-tooltip="${esc(target.page)} — not built yet">${esc(label)}</span>`;
}

/* =============================================================================
   `DOM-129` · Courses used in — the assessment half of the graph (2026-11-11)
   -----------------------------------------------------------------------------
   🚩 `LMSUsedIn.forObject` CANNOT BE CALLED HERE, and that is why this
   exists rather than reusing `OBJ-01`'s three lines. `forObject` reads
   `LMS_OBJECT_USAGE`, which is exported from `content_usage` and holds LEARNING
   OBJECTS — it returns nothing for an `asm_` id, a fact `learning-objects.js`
   already records. So the seeded half of an assessment's graph is its own
   `attachments` array, and this layers the two the way `forObject` does:
   SEEDED FIRST, live rows deduped against them on `courseId || title:`.

   🚩 THE SEED CARRIES A TITLE AND NO ID, so each row is resolved against
   `GLB-30`'s `courses()` to recover the id and the status the panel prints. A
   title that matches nothing is still listed — with a null id, so the row names
   the course and does not pretend to navigate to it — because an attachment the
   catalogue cannot resolve is a fact about the data, not a row to drop.

   🚩 COURSES ONLY. `attachments` also carries `path` and `object` targets;
   they are not courses and `DOM-129` lists courses. §12.250 records what that
   hides. */
function asmUsedInLive(a) {
  if (!window.LMSAddToCourse) { return []; }
  return LMSAddToCourse.courses()
    .filter(c => c.holds && c.holds.has(a.id))
    .map(c => ({ courseId: c.id, courseTitle: c.title, courseStatus: c.status, position: null }));
}

function asmUsedInSeeded(a) {
  const byTitle = new Map();
  if (window.LMSAddToCourse) {
    LMSAddToCourse.courses().forEach(c => byTitle.set(c.title, c));
  }
  return (a.attachments || [])
    .filter(t => t.targetType === 'course')
    .map(t => {
      const c = byTitle.get(t.title);
      return { courseId: c ? c.id : null, courseTitle: t.title,
               courseStatus: c ? c.status : null, position: null };
    });
}

function asmUsedIn(a) {
  const seeded = asmUsedInSeeded(a);
  const key = r => r.courseId || `title:${r.courseTitle}`;
  const seen = new Set(seeded.map(key));
  return seeded.concat(asmUsedInLive(a).filter(r => !seen.has(key(r))));
}

function openAsmUsedIn(a) {
  const entries = asmUsedIn(a);
  LMSUsedIn.open({
    title: a.title,
    kind: a.isRecertExam ? 'recertification exam' : 'assessment',
    /* The counted value, never a stored one — `OBJ-01` learned that the hard way
       (a `usedInCount` on the record disagreed with the panel for weeks). The
       panel's reconciliation can then only ever agree with the column. */
    claimed: entries.length,
    entries,
  });
}

/* 🚩 `attachedCell` / `attachChip` / `ATTACH_TARGET` HAVE NO CALLER since
   2026-11-11, when *Courses used in* replaced *Attached to*. Kept, not deleted,
   for one reason: they are the only thing in this file that can render a PATH
   or an OBJECT placement, and §12.250 is open on exactly that — if the answer
   is *the listing must still show those*, this is what shows them. `attachments`
   itself is very much alive: the bulk bar and the delete confirm both count it. */
function attachedCell(a) {
  if (!a.attachments.length) {
    return '<span class="asm-attach__none">Gates nothing</span>';
  }
  const all = a.attachments.map(attachChip);
  return `<span class="asm-cell-1line">${all[0]}${
    moreBadge('Attached to', all, `Everything ${a.title} gates`)}</span>`;
}

/* The two shared cell bodies — see `cell('createdBy')`. */
function personCell(p) {
  if (!p || !p.name) { return '<td class="course-table__muted">—</td>'; }
  return `<td><span class="course-table__contributor">
    <span class="course-table__avatar"><img src="${esc(p.imageUrl || '')}" alt=""></span>
    <span class="course-table__contributor-name">${esc(p.name)}</span></span></td>`;
}
function dateCell(iso) {
  if (!iso) { return '<td class="course-table__muted">—</td>'; }
  const [y, m, d] = String(iso).split('-');
  return `<td>${+d}/${+m}/${y}</td>`;
}

function cell(a, key) {
  switch (key) {
    case 'select': {
      /* Out of reach while a selection of another status is running — see
         `selectionStatus` (owner call 2026-11-12, with `OBJ-01`'s bulk bar).
         Disabled with a REASON rather than hidden: a checkbox that vanishes
         mid-list reads as a rendering fault, and the admin needs to know the
         rule to know how to get past it. */
      const off = !a.selected && !selectableNow(a);
      const st = selectionStatus();
      const why = off
        ? ` data-tooltip="Selecting is limited to ${esc((STATUS_META[st] || {}).label || st)} records — clear the selection to pick others."`
        : '';
      return `<td class="course-table__cell--check"><input type="checkbox" class="course-table__checkbox"
        data-sel="${a.id}" ${a.selected ? 'checked' : ''} ${off ? 'disabled' : ''}${why} aria-label="Select ${esc(a.title)}"></td>`;
    }

    case 'expand': {
      const n = a.items.length;
      // No chevron at all when there is nothing behind it — see the CSS note.
      if (!n) {
        return `<td class="course-table__cell--expand"><span class="asm-exp asm-exp--none">${ICO.chevron}</span></td>`;
      }
      return `<td class="course-table__cell--expand">
        <button class="asm-exp${a.expanded ? ' is-open' : ''}" data-expand="${a.id}"
                aria-expanded="${a.expanded}" aria-label="${a.expanded ? 'Collapse' : 'Expand'} questions in ${esc(a.title)}"
                data-tooltip="${a.expanded ? 'Hide questions' : `Show ${n} item${n > 1 ? 's' : ''}`}">${ICO.chevron}</button>
      </td>`;
    }

    case 'title':
      /* Title only. The code was a second line under every row and doubled the
         table's height for a string nobody scans by — it stays on the row as the
         title's tooltip, which is where an auditor quoting it will look. */
      /* NO INLINE RENAME (owner call 2026-09-24: *"inline rename not needed for
         assessment"*), which takes the pencil and the row's whole rename mode
         with it rather than leaving a mode nothing can enter.

         `OBJ-01` and `CRS-01` keep theirs, and the difference is what the title
         IS. An object's name is a label on a file and renaming it is filing; an
         assessment's name is the first thing a learner reads before sitting it,
         which is a piece of the assessment rather than a tag on it — so it is
         edited where the rest of the assessment is, on `ASM-02.B`/`ASM-02.C`'s
         own title field.

         It also settles the collision the pencil was in: it sat INSIDE
         `.asm-title[data-open]`, which is right typographically and meant every
         click on it did two things. */
      /* `GLB-55`'s mark beside the name (owner call 2026-11-25), answered by
         `DOM-147`'s own table so this row and `ASM-02.C`'s banner agree. A
         SIBLING of `.asm-title`, not inside it: the title is the open-target,
         and a mark inside it would open the builder on hover-and-click. */
      /* 🚩 THE CODE IS BACK AS THE SUBTEXT (owner call 2026-12-15: *"make this
         first column as title subtitle for the name and the unique code"*),
         reversing the tooltip move noted above — and the tooltip goes, since it
         would now repeat the line under it. `DOM-166`'s `.cell-stack` with the
         `--code` subtext, the same cell every listing's first column uses. */
      return `<td><span class="cell-stack"><span class="lo-title__row"><span class="asm-title" data-open="${a.id}">
        <span class="asm-title__text">${esc(a.title)}</span>
      </span>${asmChangeMark(a)}</span>
      <span class="cell-stack__sub cell-stack__sub--code">${esc(a.code || '—')}</span></span></td>`;

    case 'status': {
      const m = STATUS_META[a.status];
      return `<td><span class="course-table__status" data-tone="${m.tone}">${m.label}</span></td>`;
    }

    /* What the row IS, opposite the folder rows' `Folder (N items)`. Every
       assessment says "Assessment" except a recert exam, which is a genuinely
       different thing: it is the exam a recertification cycle runs, so it has a
       cadence and a due date an ordinary assessment does not.

       🚩 The `DOM-69` folder picker that used to live in this cell is gone with
       the column. Refiling moved to `ASM-02.B`'s Details → Folder select, which
       is where `OBJ-01` put it for the same reason. `folderCellOptions` and its
       handlers below are now unreachable from this table — left in place rather
       than deleted, because they are the whole picker and the column may come
       back; nothing else calls them. */
    case 'type':
      return `<td>${a.isRecertExam ? 'Recertification exam' : 'Assessment'}</td>`;

    /* `OBJ-01`'s Category cell, to the character. Unfiled prints an em dash, not
       "No category": the column is already headed Category and a row with none
       is not making a statement about categories. */
    case 'folder': {
      /* 🚩 READ-ONLY SINCE 2026-11-12 (owner call: *"remove inline edits
         functionality from this table"*, said of this cell's pencil).
         -------------------------------------------------------------------
         It was editable in place from 2026-09-09 (*"implement this same column
         as categories for assessments and ILTs also"*) — `OBJ-01`'s cell, class
         for class, over `GLB-23`. What changed is that `OBJ-01`'s cell is no
         longer that cell: an object's row prints its category and nothing else,
         and the two tables sit in one merged space showing one admin two
         different affordances in the same column.

         🚩 RE-FILING MOVED TO THE BUILDER, NOT TO *MOVE TO* (corrected the
         same day). The note here first sent re-filing to the row kebab's *Move
         to*; hours later *Move to* became a SPACE selector on this page as it
         already was on `OBJ-01` (owner call 2026-11-12), and a space is not a
         category. The route that remains is `ASM-02.4`'s Category field in the
         builder's settings — exactly where `OBJ-01` leaves it after the same
         two changes, and the only place that names what it is writing. Category
         stays a FILTER on this page, which is all it ever was once the pencil
         went.

         Unfiled prints an em dash, not "No category": the column is already
         headed Category and a row with none is not making a statement about
         categories. */
      const name = asmCategoryName(a.folderId);
      return `<td>${name
        ? `<span class="course-table__1line">${esc(name)}</span>`
        : '<span class="course-table__empty-cell">—</span>'}</td>`;
    }

    case 'questions':     return `<td>${questionsCell(a)}</td>`;
    case 'passingScore':  return `<td><span class="asm-num">${a.passingScore}%</span></td>`;
    case 'passRate':      return `<td>${passRateCell(a)}</td>`;
    case 'attempts':      return `<td>${attemptsLabel(a.maxAttempts)}</td>`;
    case 'timeLimit':     return `<td>${minutesLabel(a.timeLimitMinutes)}</td>`;
    case 'integrity':     return `<td>${integrityCell(a)}</td>`;
    case 'verified':      return `<td>${verifiedCell(a)}</td>`;
    case 'usedIn': {
      /* 🚩 THE WHOLE CELL COMES FROM `DOM-129` NOW (owner call 2026-11-13, on
         the hover: *"design the list properly with a header as X courses in
         14px title and list in 12px … show 5 in tooltip with a view more
         button in it which opens the panel"*).
         -------------------------------------------------------------------
         The zero state, the count, the hover card and the way into the panel
         were being assembled here and, separately, in `OBJ-01` — two copies of
         one column, including two copies of the sentence that explains a zero.
         `cellHtml` authors all of it; this page supplies only the rows and the
         hook its own click handler already listens on. The reasoning behind
         each decision inside it — why a Popover rather than a tooltip, why
         five, why a zero is not a control — lives with the code, in
         `lms-used-in.js`. */
      return `<td>${LMSUsedIn.cellHtml(asmUsedIn(a), {
        attr: 'data-asm-usedin', id: a.id })}</td>`;
    }
    case 'feedback':      return `<td>${esc(FEEDBACK_LABEL[a.feedbackPolicy])}</td>`;
    case 'scoring':       return `<td>${esc(SCORING_LABEL[a.attemptScoring])}</td>`;
    /* 🚩 ONE RENDERER FOR BOTH PEOPLE COLUMNS, and one for both dates. Created
       by and Last modified by draw the identical cell from different fields, and
       two copies of it is how one of them ends up with the avatar unclipped —
       which is exactly what happened the first time (`course-table__contributor`
       + `__avatar` are the registered classes; the avatar is a positioned 24px
       frame with the image INSIDE it, not an `<img>` wearing the avatar class).
       `owner` is kept as the fallback for `createdBy` so a record that predates
       `withAuthorship` still draws a person rather than a dash. */
    case 'createdBy':  return personCell(a.createdBy || a.owner);
    case 'modifiedBy': return personCell(a.modifiedBy || a.owner);
    case 'owner':      return personCell(a.owner);
    case 'createdAt':    return dateCell(a.createdAt || a.lastModified);
    case 'lastModified': return dateCell(a.lastModified);
    default: return '<td></td>';
  }
}

/* =============================================================================
   DOM-91 · Nested question table
   ============================================================================= */

/* Question columns, which are deliberately nothing like the parent's. The parent
   row answers "is this exam configured correctly?"; a child row answers "is this
   item any good?" — different questions need different columns, which is the
   whole reason for a nested table rather than a wider one. */
const NEST_COLUMNS = [
  /* Six, not seven. Observed correctness is folded into Difficulty rather than
     given its own column: the interesting fact is never the p-value alone, it is
     the gap between the difficulty an author *declared* and the difficulty
     learners actually experienced — a "medium" only 39% answer right is a
     mis-tagged item. Merging them also buys the stem the width it needs; with a
     seventh column it was reduced to 106px and wrapped to twelve lines.
     Full item analytics stay QBK-04's job (master reference §7.3).

     The stem carries no width: under `table-layout: fixed` it takes the
     remainder, which is right — it is the only cell anyone reads in full. */
  { key: 'stem',       label: 'Question',      width: null },
  { key: 'type',       label: 'Type',          width: 118 },
  { key: 'difficulty', label: 'Difficulty',    width: 165 },
  { key: 'points',     label: 'Points',        width: 60 },
  { key: 'skills',     label: 'Skills tagged', width: 150 },
  { key: 'status',     label: 'Status',        width: 92 },
];

/* Declared difficulty and observed correctness in one cell. When the two
   disagree the observed figure is toned to say so — a hard item 88% get right and
   an easy item 41% get right are both mis-tagged, and that is what an admin is
   scanning this column for. */
function difficultyCell(q) {
  const declared = `<span class="asm-diff asm-diff--${q.difficulty}">${q.difficulty}</span>`;
  if (q.correctPct == null) {
    return `${declared} <span class="asm-muted">· no data</span>`;
  }
  const expected = { easy: [70, 100], medium: [50, 85], hard: [0, 60] }[q.difficulty];
  const off = q.correctPct < expected[0] || q.correctPct > expected[1];
  return `${declared} <span class="asm-num${off ? ' asm-diff-off' : ' asm-muted'}"
    ${off ? `data-tooltip="Declared ${q.difficulty}, but ${q.correctPct}% answer it correctly — the tag may be wrong"` : ''}
    >· ${q.correctPct}%</span>`;
}

function nestQuestionRow(q, index) {
  const draft = q.status !== 'active';
  return `<tr>
    <td>
      <span class="asm-q">
        <span class="asm-q__num">${index}</span>
        <span class="asm-q__stem${draft ? ' asm-q__stem--muted' : ''}"
              data-tooltip="${esc(q.stem)}">${esc(q.stem)}${
          q.origin === 'ai_generated' ? `<span class="asm-ai">${ICO.sparkle} AI</span>` : ''}</span>
      </span>
    </td>
    <td>${esc(QTYPE_LABEL[q.questionType] || q.questionType)}</td>
    <td>${difficultyCell(q)}</td>
    <td class="asm-num">${q.points}</td>
    <td>${q.skills.length
      /* One line here too — same pattern as the parent row's tag cells. A second
         pill wrapped and pushed every child row taller than the stem needed. */
      ? `<span class="asm-cell-1line">${chip(q.skills[0])}${
          moreBadge('Skills tagged', q.skills.map(chip), `All skills on question ${index}`)}</span>`
      /* L2: a question with no skill tag cannot contribute to verification, so an
         untagged item is called out rather than left blank. */
      : '<span class="asm-attach__none">Untagged</span>'}</td>
    <td><span class="course-table__status" data-tone="${
      q.status === 'active' ? 'success' : q.status === 'retired' ? 'warning' : 'neutral'}">${
      q.status.charAt(0).toUpperCase() + q.status.slice(1)}</span></td>
  </tr>`;
}

function nestedRow(a, colspan) {
  const rows = a.items.map((q, i) => nestQuestionRow(q, i + 1)).join('');

  const body = a.items.length
    ? `<table class="asm-nest__table">
         <colgroup>${NEST_COLUMNS.map(c => `<col${c.width ? ` style="width:${c.width}px"` : ''}>`).join('')}</colgroup>
         <thead><tr>${NEST_COLUMNS.map(c => `<th>${esc(c.label)}</th>`).join('')}</tr></thead>
         <tbody>${rows}</tbody>
       </table>`
    /* An assessment with no questions cannot be published, so the empty state is
       the next action rather than a shrug. */
    : `<div class="asm-nest__table asm-nest__empty">
         <strong>No questions yet</strong>
         This assessment cannot be published until it has at least one question or pool.
       </div>`;

  return `<tr class="asm-nest-row" data-nest="${a.id}">
    <td class="asm-nest__cell" colspan="${colspan}"><div class="asm-nest">${body}</div></td>
  </tr>`;
}

/* ---- Render -------------------------------------------------------------- */

const SORT_ICO = '<span class="sort-ico"><svg width="10" height="14" viewBox="0 0 10 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline class="sort-up" points="2 5.5 5 2.5 8 5.5"/><polyline class="sort-down" points="2 8.5 5 11.5 8 8.5"/></svg></span>';

const ROW_ACTIONS = a => `<td class="course-table__cell--actions"><div class="row-actions${a.selected ? ' row-actions--disabled' : ''}">
  <!-- EDIT IS BACK OUTSIDE THE KEBAB (owner call 2026-09-21: "bring edit outside
       here like in the courses table"), reversing the 2026-09-07 call that put
       it in. That one costed the column — 80px of sticky cell on every row for
       one action — and undercounted the traffic: editing is not a rarely-used
       action on a record you author, it is THE action, and CRS-01 never moved
       its pencil, so the two listings had been disagreeing about the same
       gesture ever since. The menu keeps Edit as well: a named row in a list is
       how the action is discovered, the icon is how it is repeated.
       NOTE: no backticks in this comment — it sits inside a template literal
       and a backtick would end it (§16). -->
  ${/* An ANCHOR, exactly as `CRS-01` draws it: every assessment opens in the
       same builder, so there is nothing to refuse and a real href gives
       middle-click and open-in-new-tab for free. The destination is
       `builderHref` and not a literal — this is one of its three callers.
       NOTE: no backticks in the comments here — this sits inside a template
       literal (§16). */''}
  <a class="row-actions__btn"
     ${a.selected ? 'aria-disabled="true"' : `href="${esc(builderHref(a.id))}" data-tooltip="Edit assessment"`}
     aria-label="Edit ${esc(a.title)}"><svg class="row-actions__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></a>
  <div class="row-actions__kebab-wrap">
    <button class="row-actions__btn" ${a.selected ? 'disabled' : `data-kebab="${a.id}" data-tooltip="More actions"`} aria-haspopup="menu" aria-expanded="false" aria-label="More actions for ${esc(a.title)}">
      <svg class="row-actions__icon" viewBox="-0.25 -0.25 24.5 24.5" fill="currentColor"><circle cx="12" cy="5" r="1.55"/><circle cx="12" cy="12" r="1.55"/><circle cx="12" cy="19" r="1.55"/></svg>
    </button>
  </div>
</div></td>`;

/* Expand-all lives in the chevron column's header, as in the reference. It
   collapses only when everything expandable on the page is already open —
   keyed on "any", one row left open would turn the control into "collapse",
   which is not what someone with one row open is reaching for. */
const expandableRows = () => pagedAssessments().filter(a => a.items.length);
const allExpanded = () => {
  const rows = expandableRows();
  return rows.length > 0 && rows.every(a => a.expanded);
};

/* The folder path, as a list of records root-first. Used by the search results'
   *in ⟨path⟩* line — the crumb bar that was its other caller came off on
   2026-11-12. 🚩 Third copy of this walk on the preview (here,
   `learning-objects.js`, `lms-content-picker.js`); it wants to be on `DOM-86`
   beside `subtreeIds`, which is the same kind of question and already lives
   there. §12.74. */
function asmFolderPath(id) {
  const out = [];
  let cur = id ? LMSFolders.byId(id) : null;
  while (cur) { out.unshift(cur); cur = cur.parentId ? LMSFolders.byId(cur.parentId) : null; }
  return out;
}

/* 🚩 THE CRUMB BAR IS GONE (owner call 2026-11-12: *"we dont need this"*, of
   `#asmCrumbs` entire — the trail, the rename pencil on the folder you are
   standing in, and the *Manage access* button).
   -----------------------------------------------------------------------------
   `renderCrumbs` and its markup went with it. `asmFolderPath` did NOT: search
   results still print *in ⟨path⟩* under a hit found inside a folder, which is
   the same walk and the only remaining caller.

   🚩 WHAT THE BAR WAS ALSO CARRYING, so it is not rediscovered as a bug:

     THE WALK BACK OUT. `[data-crumb-go]` was the only way up a level — you walk
     IN on a folder row and there is now nothing that walks you out, so a folder
     is a one-way door until something replaces it. Raised with the owner at the
     time of the call rather than patched over with a row type nobody has
     registered; §12.252 holds it.
     THE FOLDER RENAME. The pencil beside the folder you are standing in. A
     folder's own ROW still carries one, so this is only unreachable for the
     folder you are inside.
     FOLDER ACCESS. `openAsmFolderAccess` is still wired to the folder row's
     kebab, which is where `OBJ-02` reaches it too.

   `OBJ-02` KEEPS ITS BAR. The call named this page's, the two listings have
   disagreed about furniture before, and removing a working route from a surface
   the owner did not point at is not something to infer. */


function renderTable() {
  const cols = visibleColumns();
  /* 80 — BACK UP FROM 52 (2026-09-21), for the pencil the row carries beside
     its kebab again. `table-layout` is fixed, so this `<col>` is what sizes the
     sticky cell, and at 52 the pencil hung 8px outside it. `CRS-01` has drawn
     this pair at 80 throughout. */
  $('colgroup').innerHTML = cols.map(c => `<col style="width:${c.width}px">`).join('') + '<col style="width:80px">';

  $('thead').innerHTML = '<tr>' + cols.map(c => {
    if (c.key === 'select') {
      return '<th class="course-table__cell--check"><input type="checkbox" class="course-table__checkbox" id="selAll" aria-label="Select all assessments"></th>';
    }
    if (c.key === 'expand') {
      const open = allExpanded();
      const n = expandableRows().length;
      return `<th class="course-table__cell--expand">
        <button class="asm-exp asm-exp--all" id="expandAll" ${n ? '' : 'disabled'}
                aria-label="${open ? 'Collapse all' : 'Expand all'}"
                data-tooltip="${open ? 'Collapse all' : `Expand all ${n}`}">${
          open ? ICO.boxMinus : ICO.boxPlus}</button></th>`;
    }
    return `<th class="sortable${sortKey === c.key ? (sortDir === 'asc' ? ' is-sorted-asc' : ' is-sorted-desc') : ''}" data-sort="${c.key}" aria-sort="${sortKey === c.key ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}" data-tooltip="Sort by ${esc(c.label)}">${esc(c.label)}${SORT_ICO}</th>`;
  /* No visible label — a column of identical kebabs needs no heading.
     `aria-label` keeps it named for a screen reader. */
  }).join('') + '<th class="course-table__cell--actions" aria-label="Actions"></th></tr>';

  $('asmTable').style.minWidth = cols.reduce((s, c) => s + c.width, 0) + 'px';

  document.querySelector('.course-table').className =
    'course-table' + (density !== 'comfort' ? ' course-table--' + density : '');

  const rows = pagedRows();
  const colspan = cols.length + 1;   // + the actions column
  $('tbody').innerHTML = rows.length
    ? rows.map(a => {
        if (a.__folder) {
          return '<tr class="lo-row--folder">'
            + cols.map(c => asmFolderCell(a, c.key)).join('')
            + ASM_FOLDER_ROW_ACTIONS(a) + '</tr>';
        }
        const open = ASM_NESTED_QUESTIONS && a.expanded && a.items.length;
        const cls = [a.selected ? 'course-table__row--selected' : '',
                     open ? 'course-table__row--expanded' : ''].filter(Boolean).join(' ');
        return `<tr${cls ? ` class="${cls}"` : ''}>` +
               cols.map(c => cell(a, c.key)).join('') + ROW_ACTIONS(a) + '</tr>' +
               (open ? nestedRow(a, colspan) : '');
      }).join('')
    : `<tr><td colspan="${colspan}" style="padding:32px;text-align:center">
         <p class="course-table__empty-title">No assessments match</p>
         <p class="course-table__empty-body">Try clearing the filters or search.</p></td></tr>`;

  $('totalLabel').textContent = `${visibleAssessments().length} Assessments`;

  const all = rows.length > 0 && rows.every(a => a.selected);
  const sa = $('selAll');
  if (sa) { sa.checked = all; sa.indeterminate = rows.some(a => a.selected) && !all; }

  sizeNestedTables();
  markTruncation();
  renderPagination();
  /* `DOM-132`'s listing empty state (2026-10-06, owner: *"follow the same empty
     state UI and handling for all other pages as well"*). The behaviour — which
     chrome to hide, which of the two empties this is, when the walkthrough may
     play — lives in `forListing`; this supplies only the three facts the page
     knows about itself. */
  if (window.LMSEmptyState && LMSEmptyState.forListing) {
    LMSEmptyState.forListing({
      id: 'asmEmpty',
      page: 'assessments.html',
      shell: '.course-listing__shell',
      toolbar: '.course-listing__toolbar',
      count: visibleAssessments().length,
      narrowed: !!searchTerm.trim() || activeFilterCount() > 0 || !!selectedFolderId,
      noMatchTitle: 'No assessments match',
      /* The toolbar's twin is a plain navigation since 2026-11-11, so this one
         must not announce a menu either — see `DOM-132`'s note on the flag. */
      addMenu: false,
    });
  }
  renderBulkBar();
}

/* Same platform pattern as `OBJ-01`, same reasoning — see `markTruncation`
   there. `.asm-title__text` joins the folder names because an assessment title
   is the longest string in this table by a distance. The wrapper `.asm-title`
   is deliberately NOT in the selector: it already carries the assessment code
   as its tooltip, and `markTruncated` leaves an element that has one alone. */
function markTruncation() {
  if (!window.LMSTooltip || !LMSTooltip.markTruncated) { return; }
  LMSTooltip.markTruncated($('tbody'), '.lo-title__text, .lo-title__where, .asm-title__text');
}

window.addEventListener('resize', markTruncation);

/* The nested block is sized to what is on screen, not to the cell it sits in —
   see the .asm-nest note. Read once per render and written to every nest, so a
   window resize is the only thing that can leave it stale. */
function sizeNestedTables() {
  const scroll = document.querySelector('.course-table__scroll');
  if (!scroll) { return; }
  const w = scroll.clientWidth + 'px';
  document.querySelectorAll('.asm-nest').forEach(el => el.style.setProperty('--asm-nest-w', w));
}
window.addEventListener('resize', sizeNestedTables);

/* ---- Expansion ---------------------------------------------------------- */

/* The count opens `DOM-129`. Delegated for the same reason the expand is: the
   rows are rewritten on every render. */
document.addEventListener('click', e => {
  const ui = e.target.closest('[data-asm-usedin]');
  if (ui) {
    e.stopPropagation();
    const a = assessments.find(x => x.id === ui.dataset.asmUsedin);
    if (a && window.LMSUsedIn) { openAsmUsedIn(a); }
    return;
  }
  const btn = e.target.closest('[data-expand]');
  if (btn) {
    e.stopPropagation();
    const a = assessments.find(x => x.id === btn.dataset.expand);
    a.expanded = !a.expanded;
    renderTable();
    return;
  }
  if (e.target.closest('#expandAll')) {
    e.stopPropagation();
    const collapse = allExpanded();
    pagedAssessments().forEach(a => { a.expanded = collapse ? false : a.items.length > 0; });
    renderTable();
  }
});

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
  /* ROWS, not assessments: on the drive model a page holds folders too, and a
     count that ignored them read "1–1 of 1 records" under a table showing eight
     things. It is the same list `pagedRows` pages. */
  const total = visibleFolders().length + visibleAssessments().length;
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

const selectedAssessments = () => assessments.filter(a => a.selected);
const allPagesSelected = () => { const v = visibleAssessments(); return v.length > 0 && v.every(a => a.selected); };

/* WHERE A SELECTION CAN GO, from where it is — `OBJ-01`'s map, imported
   deliberately whole rather than re-derived (owner call 2026-11-12).
   ---------------------------------------------------------------------------
   🚩 IT IS KEYED AND VALUED IN THE **OBJECT** VOCABULARY, not the stored one.
   `GLB-47` already translates in both directions for `OBJ-01`'s merged table,
   `data-bulk-status="unpublished"` is the attribute `CRS-01` and `OBJ-01` both
   route on, and `setStatus` takes the object's word and resolves it. Writing
   this map in `retired` terms would give the product two spellings of one
   transition and nothing to check them against.

   🚩 IT IS THE ROW KEBAB'S LIFECYCLE BLOCK, AS DATA — the same one status verb
   plus Archive, and from the archive only Unarchive, that `GLB-47.menuFor`
   builds for a single record. The labels are the row's own words, so doing it
   to six is called what doing it to one is called.

   🚩 `published → unpublished` ONLY EXISTS BECAUSE OF THE SAME DAY'S LIFECYCLE
   CALL (§12.224). Before it there was no non-live state to take a published
   assessment to, and Archive was standing in for Unpublish on this bar as well
   as in the kebab.

   🚩 NO *Move to draft*, which `CRS-01` offers. Nothing on this page sends an
   assessment back to draft — not the kebab, not the builder — and a bulk action
   is not the place to invent a transition the record has no other route to. */
const BULK_MOVES = {
  draft:       [['published', 'Publish'], ['archived', 'Archive']],
  unpublished: [['published', 'Publish'], ['archived', 'Archive']],
  published:   [['unpublished', 'Unpublish'], ['archived', 'Archive']],
  archived:    [['unpublished', 'Unarchive']],
};

/* The row's status in the object's words, which is what `BULK_MOVES` is keyed
   on. One translation, `GLB-47`'s, rather than a second copy of `retired →
   archived` in this file. */
const asObject = st => (window.LMSAssessmentActions
  ? (LMSAssessmentActions.AS_OBJECT[st] || st) : (st === 'retired' ? 'archived' : st));

function renderBulkBar() {
  const kind = selectionKind();
  const n = kind === 'folder' ? selectedFolders().length : selectedAssessments().length;
  $('bulkBar').hidden = n === 0;
  if (n === 0) { closeBulkMenus(); return; }
  $('babCount').textContent = n;
  $('babTotal').textContent = kind === 'folder'
    ? (asmFolders || []).length
    : visibleAssessments().length;
  $('babSelectAll').textContent = allPagesSelected() ? 'Clear selection' : 'Select all';

  /* A folder has no status and no CSV of its own, so both go — hidden, which is
     the treatment a verb that would be a no-op already gets on `OBJ-01`.
     Everything else on the bar is a folder operation too. */
  if (kind === 'folder') {
    $('bulkStatusBtn').hidden = true;
    $('bulkStatusMenu').hidden = true;
    $('bulkExport').hidden = true;
    return;
  }
  $('bulkExport').hidden = false;
  renderBulkStatusMenu();
}

/* The primary's menu, built from the selection rather than written in the
   markup and hidden down to size.
   ---------------------------------------------------------------------------
   🚩 ONE STATUS PER SELECTION is what makes this possible — `selectableNow`
   refuses a second status, so *where can these go* has one answer rather than
   an intersection of several.

   🚩 ARCHIVE IS SEPARATED BY A RULE, `OBJ-01`'s treatment and its reason: it is
   the only move on the list a learner notices as a removal, so it does not sit
   flush against the one above it where a slip lands on it.

   🚩 AND NOT AT ALL INSIDE AN ARCHIVED SPACE — the row kebab's rule, on the
   bar. Every row on this page is in the current space, so one check answers for
   the whole selection. */
function renderBulkStatusMenu() {
  const moves = BULK_MOVES[asObject(selectionStatus())] || [];
  const spaceArchived = !!(window.LMSSpaceStore
    && LMSSpaceStore.archivedBySpace(assessments.find(a => a.selected)));
  $('bulkStatusBtn').hidden = !moves.length || spaceArchived;
  $('bulkStatusMenu').innerHTML = moves.map(([to, label]) => `${
    to === 'archived' ? '<div class="bab-menu-divider"></div>' : ''
  }<button class="bab-menu-item" type="button" role="menuitem" data-bulk-status="${to}">${label}</button>`).join('');
}

/* Two menus on one bar, so each opener CLOSES THE OTHER before toggling itself.
   Without that the primary's menu and the kebab's can stand open together, two
   overlapping cards four pixels apart, and the second press reads as having
   done nothing. This also resets both `aria-expanded`, so neither attribute can
   be left claiming an open menu that is shut. */
function closeBulkMenus() {
  $('bulkKebabMenu').hidden = true;
  $('bulkStatusMenu').hidden = true;
  $('bulkStatusBtn').setAttribute('aria-expanded', 'false');
  $('bulkKebabBtn').setAttribute('aria-expanded', 'false');
}
function clearSelection() {
  assessments.forEach(a => (a.selected = false));
  (asmFolders || []).forEach(f => (f.selected = false));
  closeBulkMenus();
  renderTable();
}

/* 🚩 THE `data-asm-folder` BRANCH WENT WITH THE CELL'S PENCIL (2026-11-12) —
   it was the in-cell Category picker's write, and there is no picker in a cell
   any more. The category is set in `ASM-02.4`'s settings now; *Move to* writes
   a SPACE rather than a category (`openAsmMoveToSpace`), so it is not the
   replacement this note first claimed. */
document.addEventListener('change', e => {
  if (e.target.dataset && e.target.dataset.fsel) {
    const f = (asmFolders || []).find(x => x.id === e.target.dataset.fsel);
    if (f && (f.selected || selectableNow(f, 'folder'))) { f.selected = e.target.checked; }
    renderTable();
    return;
  }
  if (e.target.id === 'selAll') {
    /* Current page only — selecting 10 visible rows must not silently select
       14. And of one status only: with a selection running, the header checkbox
       adds the rest of THAT status rather than breaking the rule the row
       checkboxes enforce. With nothing ticked it takes the first row's status,
       which is the same "first tick wins" rule applied to a bulk tick. */
    const page = pagedAssessments();
    if (e.target.checked) {
      const st = selectionStatus() || (page[0] && page[0].status);
      page.filter(a => a.status === st).forEach(a => (a.selected = true));
    } else {
      page.forEach(a => (a.selected = false));
    }
    renderTable();
  } else if (e.target.dataset.sel) {
    const a = assessments.find(x => x.id === e.target.dataset.sel);
    /* The checkbox is `disabled` for another status, so this is belt and braces
       — a keyboard or a script can still get here. */
    if (a && (a.selected || selectableNow(a))) { a.selected = e.target.checked; }
    renderTable();
  }
});

$('babSelectAll').addEventListener('click', e => {
  e.stopPropagation();
  if (allPagesSelected()) { clearSelection(); return; }
  /* Across every page, still one status. */
  const st = selectionStatus();
  visibleAssessments().filter(a => !st || a.status === st).forEach(a => (a.selected = true));
  renderTable();
});
$('bulkKebabBtn').addEventListener('click', e => {
  e.stopPropagation();
  const open = $('bulkKebabMenu').hidden;
  closeBulkMenus();
  $('bulkKebabMenu').hidden = !open;
  $('bulkKebabBtn').setAttribute('aria-expanded', String(open));
});
$('bulkStatusBtn').addEventListener('click', e => {
  e.stopPropagation();
  const open = $('bulkStatusMenu').hidden;
  closeBulkMenus();
  $('bulkStatusMenu').hidden = !open;
  $('bulkStatusBtn').setAttribute('aria-expanded', String(open));
});
$('bulkCancel').addEventListener('click', e => { e.stopPropagation(); clearSelection(); });

/* The three bulk actions the bar gained with `OBJ-01`'s structure (owner call
   2026-09-07). Each reads `selectedAssessments()` at click time rather than a
   captured list — the bar is permanent chrome and the selection moves under it. */
$('bulkMoveTo').addEventListener('click', e => {
  e.stopPropagation();
  closeBulkMenus();
  const list = selectedAssessments();
  if (!list.length) { return; }
  openAsmMoveToSpace(list.map(a => a.id));
});

$('bulkExport').addEventListener('click', e => {
  e.stopPropagation();
  closeBulkMenus();
  const list = selectedAssessments();
  if (!list.length) { return; }
  downloadAssessmentsCsv(list, list.length === 1 ? list[0].title : 'selected');
  toast(`Exported ${list.length} assessment${list.length === 1 ? '' : 's'}.`, { type: 'success' });
});
/* =============================================================================
   THE FOUR STATUS VERBS (owner call 2026-11-12, with the bar)
   -----------------------------------------------------------------------------
   🚩 THEY WRITE THROUGH `GLB-47`, AND THAT IS A FIX RATHER THAN A REFACTOR.
   The old `bulkPublish` and `bulkRetire` did `a.status = 'published'` on the
   ROW and nothing else. `assessments` is a COPY of the store (see
   `syncFromStore`), so every one of those writes was discarded by the next
   re-read — which any `GLB-47` write on the same page triggers. The rows looked
   right until something else repainted them, which is the same shape of defect
   §12.224 records against `GLB-21.remove`.
   Going through `setStatus` also gets the audit entry, the `retired`
   translation and the status refusal for free, in one place, for one record or
   forty.

   🚩 EACH `setStatus` FIRES THE HOST'S `changed`, which re-reads and repaints.
   So the loop is over IDS resolved before it starts — `syncFromStore` replaces
   every row object, and a captured row from before the first write is a
   reference into an array that no longer exists. `OBJ-01`'s `bulkSetStatus`
   has the same note for the same reason.
   ============================================================================= */
function bulkSetStatus(to) {
  const ids = selectedAssessments().map(a => a.id);
  if (!ids.length || !window.LMSAssessmentActions) { return 0; }
  ids.forEach(id => LMSAssessmentActions.setStatus(id, to));
  return ids.length;
}

/* What the selection GATES — the courses, objects and paths that require these
   assessments. `attachments` is the record's own list, which is the right
   source here and the one §12.224(a) notes `OBJ-01`'s bulk Archive confirm does
   NOT use: it counts through `LMSUsedIn.forObject`, which returns nothing for an
   `asm_` id, so the same act is described two ways depending which table you
   ticked. This page counts properly; the gap is the usage graph's. */
const gatedBy = list => list.reduce((n, a) => n + ((a.attachments || []).length), 0);

/* Archive and Unpublish ASK; publish and unarchive do not — `GLB-31`'s rule and
   `GLB-47.promptArchive`'s, on the bar. Both of these take content out of live
   courses, which is a question an admin is genuinely asking; coming back on the
   shelf changes nothing anyone can see and undoes in one click.
   It ALWAYS appears, including when nothing depends on the selection — a
   confirmation that shows up only sometimes is harder to trust than one that
   always does. The copy adapts instead. */
function confirmGated(verb, onDone) {
  const list = selectedAssessments();
  if (!list.length) { return; }
  const n = list.length;
  const gates = gatedBy(list);
  const noun = `assessment${n === 1 ? '' : 's'}`;
  const title = verb === 'archive' ? 'Archive assessments' : 'Unpublish assessments';
  if (!window.LMSConfirm) { onDone(); return; }
  LMSConfirm.open({
    title,
    bodyHtml: `<p style="margin:0">${verb === 'archive' ? 'Archive' : 'Unpublish'} <strong>${n}</strong> ${noun}?</p>`
      + `<p style="margin:12px 0 0">${gates
        ? `They gate ${gates} course, object or path reference${gates === 1 ? '' : 's'} — learners there stop `
          + 'being asked for them straight away.'
        : 'They gate nothing yet, so no learner is affected.'}</p>`
      + '<p style="margin:12px 0 0">Attempts already sat are unchanged, and they can be published '
      + 'again at any time.</p>',
    confirmLabel: verb === 'archive' ? 'Archive' : 'Unpublish',
    onConfirm: onDone,
  });
}

function bulkPublish() {
  /* Two gates, both real: an exam with no questions cannot be sat, and one whose
     awarded skills have no questions behind them cannot verify what it claims —
     publishing either would put a broken exam in front of learners.
     🚩 THIS BAR KEEPS ITS OWN COPY OF THE TEST rather than letting
     `GLB-47.run('publish')` apply it per record, because it has to SPLIT the
     selection into published and skipped and say so in two toasts. The module's
     gate is the same predicate (`publishBlocker`); what differs is that one
     caller reports per record and the other per batch. */
  closeBulkMenus();
  const blocked = selectedAssessments().filter(a => !questionCount(a) || unbackedSkills(a).length);
  const okIds = selectedAssessments()
    .filter(a => questionCount(a) && !unbackedSkills(a).length).map(a => a.id);
  okIds.forEach(id => LMSAssessmentActions.setStatus(id, 'published'));
  clearSelection();
  if (okIds.length) {
    toast(`${okIds.length} assessment${okIds.length === 1 ? '' : 's'} published.`,
          { type: 'success' });
  }
  /* Two outcomes in one gesture get two toasts — the skipped exams are the part
     that needs acting on, and burying them in a clause loses them. */
  if (blocked.length) {
    toast(`${blocked.length} skipped — an assessment needs questions, and every awarded skill needs a question behind it.`,
          { type: 'error' });
  }
}

function bulkUnpublish() {
  closeBulkMenus();
  confirmGated('unpublish', () => {
    const n = bulkSetStatus('unpublished');
    clearSelection();
    toast(`${n} assessment${n === 1 ? '' : 's'} unpublished.`);
  });
}

function bulkArchive() {
  closeBulkMenus();
  confirmGated('archive', () => {
    const n = bulkSetStatus('archived');
    clearSelection();
    toast(`${n} assessment${n === 1 ? '' : 's'} archived.`);
  });
}

/* OUT of the archive, and it lands on `unpublished` like an object's — the
   lifecycle call of the same day (§12.224). No confirm: something coming back
   on the shelf is not live, changes nothing a learner sees, and undoes in one
   click. */
function bulkUnarchive() {
  closeBulkMenus();
  const n = bulkSetStatus('unpublished');
  clearSelection();
  toast(`${n} assessment${n === 1 ? '' : 's'} unarchived — ${n === 1 ? 'it is' : 'they are'} `
        + `unpublished until you publish ${n === 1 ? 'it' : 'them'}.`);
}

/* ONE LISTENER FOR THE WHOLE MENU, keyed on the status being moved TO rather
   than on four button ids. The menu is rebuilt on every render — ids bound at
   load would be bound to buttons that no longer exist — and `data-bulk-status`
   is `OBJ-01`'s and `CRS-01`'s own attribute, so all three bars route the same
   way as well as reading the same way.
   🚩 `archived → unpublished` is Unarchive and `published → unpublished` is
   Unpublish: same destination, different act, and only the CURRENT status tells
   them apart. That is why this branches on the pair. */
document.addEventListener('click', e => {
  const item = e.target.closest('#bulkStatusMenu [data-bulk-status]');
  if (!item) { return; }
  e.stopPropagation();
  const to = item.dataset.bulkStatus;
  if (to === 'published') { bulkPublish(); return; }
  if (to === 'archived') { bulkArchive(); return; }
  if (to === 'unpublished') {
    if (asObject(selectionStatus()) === 'archived') { bulkUnarchive(); } else { bulkUnpublish(); }
  }
});

/* =============================================================================
   DOM-115 · Version history — through the shared module
   -----------------------------------------------------------------------------
   The panel is `lms-version-history.js`; this page supplies the history and does
   the write. Same split as `CRS-01`, `CRS-03` and `OBJ-01`.

   An assessment's snapshot carries the settings that change what a learner sits —
   pass mark, time limit, attempts — because those are what an admin is checking
   when they open the history of an exam. Restoring a pass mark from 80 back to 70
   is a real decision with real consequences, which is exactly why being able to
   see it and reverse it matters.

   **Attempts already sat are untouched.** `GLB-14` makes attempt history
   immutable, so restoring an older pass mark changes what happens NEXT, never what
   already happened — the toast says so, because "restored the pass mark" reads as
   if past results might be recomputed.
   ============================================================================= */

function assessmentVersions(id) {
  const rec = window.LMSAssessmentStore && LMSAssessmentStore.get(id);
  const stored = rec && rec.versions;
  return ((stored && stored.length) ? stored : ((window.LMS_ASSESSMENT_VERSIONS || {})[id] || []))
    .slice().sort((x, y) => y.no - x.no);
}

function openAssessmentVersions(a) {
  LMSVersionHistory.open({
    title: a.title,
    versions: assessmentVersions(a.id),
    /* No preview: `ASM-06` plays the CURRENT assessment, and pointing it at a
       version would show the wrong question set while looking right. Omitted
       rather than wired to something that lies. */
    previewHref: null,
    onRestore: no => restoreAssessmentVersion(a, no),
  });
}

function restoreAssessmentVersion(a, no) {
  const list = assessmentVersions(a.id);
  const v = list.find(x => x.no === no);
  if (!v || !window.LMSAssessmentStore) { return null; }

  const rec = LMSAssessmentStore.get(a.id) || Object.assign({}, a);
  const next = list.reduce((n, x) => Math.max(n, x.no), 0) + 1;
  const entry = {
    no: next,
    at: new Date().toISOString().slice(0, 16),
    /* 🚩 No auth model in the preview, so every save is the same person. §12.36. */
    by: { name: 'You', imageUrl: null },
    snapshot: { ...(v.snapshot || {}) },
  };
  const updated = Object.assign({}, rec, v.snapshot || {}, {
    versionNo: next,
    versions: [entry].concat(list),
  });
  LMSAssessmentStore.save(updated);

  const row = assessments.find(x => x.id === a.id);
  if (row) { Object.assign(row, v.snapshot || {}, { versionNo: next }); }
  renderTable();

  const sat = (row && row.learnersAttempted) || 0;
  toast(`v.${no} restored as v.${next}. Nothing was removed — v.${no} is still in the history.`
        + (sat ? ` The ${sat} attempts already sat are unchanged — this affects future attempts only.` : ''),
    { type: 'success' });
  return [entry].concat(list);
}

/* ---- Delete confirm (reuses the DOM-68 modal shell) --------------------- */

$('bulkDelete').addEventListener('click', e => {
  e.stopPropagation();
  pendingDeleteIds = selectedAssessments().map(a => a.id);
  const gating = selectedAssessments().filter(a => a.attachments.length);
  const attempted = selectedAssessments().filter(a => a.learnersAttempted > 0);
  const totalAttach = gating.reduce((n, a) => n + a.attachments.length, 0);
  $('cfBody').innerHTML =
    `<p style="margin:0 0 12px">Delete <strong>${pendingDeleteIds.length}</strong> assessment(s)?</p>` +
    (gating.length
      ? `<p style="margin:0 0 8px;color:var(--sds-text-feedback-error)">${gating.length} of these gate ${totalAttach} course, object or path reference(s). Deleting removes the gate, and anything relying on it becomes ungated.</p>`
      : '') +
    (attempted.length
      /* GLB-14 makes attempt history immutable, so this is not a warning about
         losing data — it is the opposite, and the difference matters. */
      ? `<p style="margin:0;color:var(--sds-text-neutral-label)">${attempted.length} have learner attempts. Attempt history and any verified proficiency already written stay on the record — those are immutable.</p>`
      : '<p style="margin:0;color:var(--sds-text-neutral-label)">None of these have been attempted.</p>');
  $('cfBlanket').hidden = false; $('cfModal').hidden = false;
});
function closeConfirm() { $('cfBlanket').hidden = true; $('cfModal').hidden = true; pendingDeleteIds = []; }
$('cfCancel').addEventListener('click', closeConfirm);
$('cfClose').addEventListener('click', closeConfirm);
$('cfBlanket').addEventListener('click', closeConfirm);
$('cfConfirm').addEventListener('click', () => {
  /* Record and index: the names and the gate count on the toast are read off
     this list after the rows have gone. */
  const removed = assessments
    .map((a, i) => [i, a])
    .filter(([, a]) => pendingDeleteIds.includes(a.id));
  const names = removed.map(([, a]) => a.title);
  const gated = removed.reduce((n, [, a]) => n + a.attachments.length, 0);
  assessments = assessments.filter(a => !pendingDeleteIds.includes(a.id));
  closeConfirm(); currentPage = 1; renderFolderFilter(); renderTable();
  toast((names.length === 1 ? `“${names[0]}” deleted.` : `${names.length} assessments deleted.`)
        + (gated ? ` ${gated} reference${gated === 1 ? '' : 's'} no longer gated.` : ''));
});

/* ---- Row actions -------------------------------------------------------- */

/* =============================================================================
   THE ROW KEBAB IS `GLB-47`'s LIST NOW (owner call 2026-11-12: *"have the same
   options and functionalities that we have for Learning object table, just
   retain the version history panel for assessments"*).
   -----------------------------------------------------------------------------
   This page had been building its own eleven-row menu while `OBJ-02` built a
   different one for the SAME RECORDS out of `GLB-47` — so an admin who opened a
   merged space and then opened this page met two menus over one entity, with
   different items, a different order and different rules about when Delete is
   offered. `GLB-47` was extracted on 2026-11-04 with exactly this as its stated
   reuse-next; this is that reuse, five surfaces late.

   🚩 WHAT CAME OFF, and it is five items — Preview, Attempt results, Per-skill
   analytics, Manage access and Add to course. The call was *the same options as
   the Learning object table*, and the object table offers none of them; a menu
   that matches "except for these five" is not the same menu.

   🚩 TWO OF THE FIVE STILL HAVE A DOOR AND THREE DO NOT, and the difference is
   worth stating rather than smoothing: `ASM-06` still opens from the row's
   TITLE, and `GLB-30` from the bulk bar over a selection of one. *Manage
   access* for a single assessment, *Attempt results* (`ASM-03`) and *Per-skill
   analytics* (`ASM-04`) are reachable from nowhere now — the last two were
   "not built yet" toasts, so what is lost there is the place they were going
   to be entered from. §12.251 holds all three.

   🚩 WHAT CAME ON — *Copy link*, which this page never had and the object table
   has had since 2026-09-21, and the object table's RULES: Delete only while the
   record is a draft (anything published has attempts behind it, and `GLB-14`
   makes those immutable), Archive flipping to Unarchive, and no lifecycle group
   at all while the SPACE is archived.

   🚩 VERSION HISTORY WAS THE ONE RETAINED EXTRA (2026-11-12) and is gone
   (owner call 2026-12-15: *"we dont have version history"*).
   ============================================================================= */
const menuItems = a => (window.LMSAssessmentActions
  ? LMSAssessmentActions.menuFor(a, 'row', {
    /* `versionHistory: true` came out 2026-12-15 (owner: *"we dont have version
       history"*) — and the option with it, see `GLB-47.menuFor`. */
    /* The same gate `OBJ-02` passes, for the same reason: a row reading
       *Archived* only because its SPACE is has an untouched status underneath,
       and an *Unarchive* here would read the derived value and write it back as
       real — the derivation turning into corruption, one click deep. */
    spaceArchived: !!(window.LMSSpaceStore && LMSSpaceStore.archivedBySpace(a)),
  })
  : [{ value: 'edit', label: 'Edit' }]);

/* ---- `GLB-47`'s host wiring ---------------------------------------------
   The module owns the verbs; this page owns the list on screen. `changed` is
   the whole contract: a write lands in `GLB-21` and this page re-reads it.

   🚩 `syncFromStore` EXISTS BECAUSE `assessments` IS A COPY. Boot takes
   `.map(a => ({ ...a }))` off the store, so a `GLB-47` write — a clone, a
   status change, a delete — lands in `GLB-21` and is invisible here until the
   rows are re-read. Re-reading throws away `selected` and `expanded`, which are
   this page's alone and not in the store, so they are carried across by id. */
function syncFromStore() {
  if (!window.LMSAssessmentStore || !window.LMSSpaceStore) { return; }
  const ui = new Map(assessments.map(a => [a.id, a]));
  assessments = LMSSpaceStore.scope('assessment',
    LMSAssessmentStore.apply().map(a => ({ ...a })))
    .map(a => {
      const prev = ui.get(a.id);
      return prev
        ? Object.assign(a, { selected: !!prev.selected, expanded: !!prev.expanded })
        : a;
    });
}

if (window.LMSAssessmentActions) {
  LMSAssessmentActions.init({
    source: 'ASM-01',
    changed: () => { syncFromStore(); renderTable(); },
    toast: (m, o) => toast(m, o),
    /* A clone's name must not clash inside the FOLDER it lands in, and this
       page's list is the one that knows what is on that shelf. */
    siblings: () => assessments,
  });
}

/* Every destination below is a page that does not exist yet. They say so by name
   rather than doing nothing — the same contract as the unbuilt nav links.

   `builder` is no longer among them: `ASM-02.B` is built, and both Create new
   and the row's Edit navigate to it (§12.21). Duplicate still routes here
   because duplicating is not the same as opening a blank builder.

   🚩 NOTHING REACHES THIS ANY MORE (2026-11-12). *Attempt results* and
   *Per-skill analytics* were the last two callers and both left the row kebab
   when it became `GLB-47`'s list. KEPT, not deleted, and the distinction
   matters: `ASM-03` and `ASM-04` are registered surfaces that are still coming,
   and this map is the record of what they are called and which page id they
   answer to. Deleting it would mean re-deriving both the day they are built or
   the day the owner asks for the rows back. §12.251 holds that question. */
const NOT_BUILT = {
  builder:   ['ASM-02', 'Assessment Builder'],
  results:   ['ASM-03', 'Attempt Review'],
  analytics: ['ASM-04', 'Per-skill Analytics'],
  audit:     ['ASM-05', 'Audit Log'],
};
function notBuilt(key, a) {
  const [page, name] = NOT_BUILT[key];
  toast(`${page} · ${name} — not built yet. ${a ? `Would open for “${a.title}”.` : ''}`);
}

document.addEventListener('click', e => {
  /* THE TITLE OPENS THE PREVIEW (owner call 2026-09-24: *"clicking this should
     open preview panel"*), which restores what it did before 2026-09-09 and
     reverses that day's call — *"the assessment should take the user to the
     assessment builder/editor page from here"*.
     -------------------------------------------------------------------------
     Both readings of the title are defensible and they are about different
     things. The 2026-09-09 argument was CONSISTENCY: every other listing here
     opens its record's editor from the title — `OBJ-01`, `CRS-01`, `ILT-01` —
     and a read-only overlay on one of four otherwise identical tables is a
     surprise. The argument the other way is what an ASSESSMENT is: an object or
     a course is a thing you assemble and the title is the way in to assembling
     it, where an assessment is a thing a learner SITS, and the question an admin
     most often has about one is *what does it ask* — which the builder answers
     in a form and the preview answers in the thing itself.

     The editor did not lose its route: **Edit** is the pencil on the row, where
     it has always been, and the first item of the kebab beside it. `GLB-41`
     draws the preview — the panel `ASM-02.B`, `ASM-02.C` and this page's own
     kebab all open, so the title reaches the same surface by a shorter path. */
  const open = e.target.closest('[data-open]');
  if (open) {
    const a = assessments.find(x => x.id === open.dataset.open);
    if (a) { openPreview(a); }
    return;
  }

  const act = e.target.closest('[data-act]');
  if (act) {
    const a = assessments.find(x => x.id === act.dataset.id);
    /* Only Edit is left on the row. Attempt results moved to the kebab, which
       still routes to ASM-03 — three icons is the row's budget, and reading an
       assessment is the commoner errand than charting it.

       Edit opens THE BUILDER, not `DOM-95`'s panel (owner call 2026-09-04).
       The panel could never reach the question set — that was the whole shape
       of §12.21 — so editing an assessment meant editing everything about it
       EXCEPT what it asks. One surface now owns the record. `DOM-95` is left in
       place and is currently unreachable from this row; §12.21 records that
       rather than deleting a built panel on my own reading.

       🚩 THIS HANDLER IS DEAD. Nothing emits `data-act=` any more — the pencil
       became an `<a href>` on 2026-09-21 and took the hook with it. Routed
       through `builderHref` anyway; see it. */
    location.href = builderHref(a.id);
    return;
  }

  const kebab = e.target.closest('[data-kebab]');
  if (kebab) {
    e.stopPropagation();
    const a = assessments.find(x => x.id === kebab.dataset.kebab);
    if (!a) { return; }
    /* No `--active` class: `DOM-99` owns `aria-expanded` on whatever it was
       opened from and clears it on close, so the open state comes off the
       attribute the component already maintains. */
    LMSMenu.open(kebab, menuItems(a), k => runRowAction(k, a), { align: 'right' });
    return;
  }

  if (!e.target.closest('.bab-kebab, .bab-menu')) { closeBulkMenus(); }
});

/* The kebab's destinations — `GLB-47`'s keys now, not this page's own.
   -----------------------------------------------------------------------------
   THREE BRANCHES STAY HERE and the rest of the menu is the module's. The split
   is the one `GLB-47.run` documents: a verb that only touches the RECORD is the
   module's, and a verb that needs this page's list, its multi-select or its own
   panel is the host's, because the module has none of those.

     edit             the pencil's route, shared with nothing. Reachable again:
                      a `GLB-47` list has no Edit row, so this answers the
                      pencil alone rather than being the dead branch it was.
     move_folder      acts on a multi-select and opens `GLB-29` over this page's
                      id set. 🚩 THE KEY IS `move_folder`, not `move` — the old
                      local list said `move`, and the shared one says what
                      `OBJ-02` has always said.
     version_history  `DOM-115`, the panel the owner retained by name. This page
                      owns the history, the restore and the repaint after it.

   Everything else — Copy link, Audit log, Clone, Publish, Unpublish, Archive,
   Unarchive, Delete — goes to `LMSAssessmentActions.run`, including both
   publish gates,
   which moved INTO the module with this change so `OBJ-02`'s rows are held to
   them too. `run` returns false for anything it does not answer, which is what
   makes the three above a list rather than a guess. */
function runRowAction(k, a) {
  if (!a) { return; }
  if (k === 'edit') { location.href = builderHref(a.id); return; }
  if (k === 'move_folder') { openAsmMoveToSpace([a.id]); return; }
  if (k === 'version_history') { openAssessmentVersions(a); return; }

  if (!window.LMSAssessmentActions) { return; }
  /* 🚩 THE CALLBACKS ARE THE LIST-SHAPED HALF of each verb. `changed` (wired in
     `init`) re-reads the store after every write, so the row repaints itself;
     these two are the things a re-read cannot infer — where to STAND after a
     record appears or disappears. */
  LMSAssessmentActions.run(k, a, {
    /* A clone lands on the original's shelf, so the admin should be looking at
       the shelf it landed on rather than wherever they had walked to. */
    onCloned: () => { selectedFolderId = a.folderId || null; currentPage = 1; renderFolderFilter(); },
    /* A delete can empty the last page of the table; staying there shows an
       empty grid under a pager that says there are records. */
    onRemoved: () => { currentPage = 1; clearSelection(); renderFolderFilter(); },
  });
}

/* ---- Add Assessment -------------------------------------------------------
   🚩 NO MENU. The button LANDS ON THE BUILDER (owner call 2026-11-11:
   *"remove import option from here and land add assessment directly on the
   builder"*), reversing the 2026-09-02 call that collapsed `Import` and
   `Create Assessment` into one `Add Assessment ▾`.

   That collapse was right while there were two ways in. There is one: `ASM-07`
   (import) is registered in the sitemap and still unbuilt — what it reads is
   open in master reference §12.38 — and `ASM-02.B` was deleted on 2026-11-10,
   so `ASM-02.C` has been the only destination since. What the menu actually
   did was make the reader choose between one real route and one that answered
   with a toast saying the feature does not exist. A dropdown over a single
   destination is a question with one answer.

   🚩 `ASM-07` IS NOT LOST, it is unlisted: nothing about the import route has
   been decided or deleted, and when it is built this button goes back to being
   a `DOM-99` menu with the same two rows. `LMSMenu` is still loaded by the page
   for the row kebabs, so the only cost of putting it back is these rows.

   The anchor parameter went with the menu — it existed because a menu has to
   hang off the button that was pressed (owner-reported 2026-10-06, *"clicking
   this opens the menu on top"*). A navigation has no anchor, so the toolbar
   button and the empty state's *Add assessment* now call the same nullary
   function and are genuinely the same action. */
function newAssessment() {
  location.href = LMSSpaceStore.go('assessment-builder-v2.html');
}

$('addBtn').addEventListener('click', e => {
  e.stopPropagation();
  newAssessment();
});


/* =============================================================================
   Folders (DOM-86) — assessments file into their OWN tree
   -----------------------------------------------------------------------------
   Not the courses' folders and not the objects' either: three modules, three
   shelves. The tree logic, search semantics and expand rules are shared through
   `lms-folders.js`; only the data and the page's own chrome live here.

   🚩 No folder table exists in LMS Data/schema.sql for any module — master
   reference §12.13, still open.
   ============================================================================= */

/* Assessment folders and their assignment now live in
   `_assessment-folders.seed.js` — `CRS-03`'s picker filters by them too, and the
   assignment used to run here at boot, so an assessment had a folder on this page
   and nowhere else. */
/* The SAME shelf `OBJ-01` uses (owner call 2026-09-04). A folder created there
   is here, empty, and one `DOM-122` rule covers both — which was the point: two
   trees meant a folder restricted on one page granted nothing on the other. */
/* Which folder is open, and which one is being renamed. `selectedFolderId`
   already existed as a FILTER; the Drive model reuses the name because it now
   means the same thing more strongly — where you are standing. */

let asmFolders = window.LMSContentFolders
  ? LMSContentFolders.init(window.LMS_CONTENT_FOLDERS || window.LMS_ASSESSMENT_FOLDERS)
  : window.LMS_ASSESSMENT_FOLDERS;

/* ONCE, and never again. `get` is an accessor over the live `asmFolders`
   binding, so every later reassignment — rename, delete, move, an access panel
   handing back a new array — is visible to the module without re-initialising
   it. That is not a micro-optimisation: `init` REPLACES the whole config, and
   three call sites here used to re-init with the array itself
   (`LMSFolders.init(asmFolders)`), which is not the config shape. The array's
   own keys don't include `get`, so `Object.assign` left the default
   `get: () => []` in place and the module went blind — `byId` null, `nameOf`
   "No folder", `rowsFor` empty. The first rename on this page took the Folder
   column, the folder picker and the breadcrumb with it, and made every
   subsequent rename cancel itself on `if (!f)`. */
LMSFolders.init({
  get: () => asmFolders,
  set: next => {
    asmFolders = next;
    if (window.LMSContentFolders) { LMSContentFolders.set(next); }
  },
  countKey: 'assessmentCount',
});

/** How many assessments are filed in a folder or anywhere beneath it, plus its
    immediate child folders — `OBJ-01`'s `folderItemCount`, counting this page's
    records. Subtree for the contents so a parent does not read as empty while
    its children hold everything; immediate children only for the folders, so a
    grandchild is not counted twice on the way up. */
function asmFolderItemCount(id) {
  const ids = LMSFolders.subtreeIds(id);
  return assessments.filter(a => ids.has(a.folderId)).length
       + (asmFolders || []).filter(f => f.parentId === id).length;
}

let selectedFolderId = null;

/* Declared HIGH, above every listener and render: these are `const` arrow
   functions, so a call from anything that runs earlier in the file hits the
   temporal dead zone and throws `selectableNow is not defined` — which is what
   happened when they sat beside the folder state 200 lines further down. */
let renamingFolderId = null;
/* One editor at a time — a folder row and an assessment row can both be on
   screen, so starting one closes the other. The hooks are namespaced (`afrn` vs
   `arn`), so this is about not showing two drafts at once rather than about a
   query picking the wrong input. */
/* Which row's Category cell is open as a picker — `OBJ-01` and `CRS-01` hold the
   same one-at-a-time state for the same reason. */
let refilingAssessmentId = null;

/* Selection is FOLDERS OR ASSESSMENTS, never both — `OBJ-01`'s rule, and for the
   same reason: the actions differ, and a bulk bar offering the intersection of
   two kinds would be a menu that shrinks as you tick. */
const selectedFolders = () => (asmFolders || []).filter(f => f.selected);

const selectionKind = () => {
  if (assessments.some(a => a.selected)) { return 'assessment'; }
  if ((asmFolders || []).some(f => f.selected)) { return 'folder'; }
  return null;
};

/**
 * The single status a selection is allowed to hold, or null when nothing is
 * ticked — `OBJ-01`'s 2026-09-02 rule, arriving here with its bulk bar (owner
 * call 2026-11-12: *"bulk actions will also be same as the Learning objects
 * table"*).
 *
 * It is what makes *Change status* honest. Publish and Archive were both in the
 * kebab, and on a mixed selection one of them was always a no-op for part of it
 * — *Publish* over eight assessments of which five are already published either
 * does nothing to five or silently republishes them, and neither is what the
 * menu said. With one status per selection there is exactly one set of
 * applicable verbs.
 *
 * 🚩 THE STORED VOCABULARY, which is what the rows carry — `draft` ·
 * `published` · `unpublished` · `retired`. `renderBulkStatusMenu` translates to
 * the object's words before it reads `BULK_MOVES`, because that map and the
 * `data-bulk-status` values on it are shared with `OBJ-01` verbatim.
 *
 * The status is the FIRST one picked, not a majority: it is the only rule an
 * admin can predict from what they did.
 */
const selectionStatus = () => {
  const first = assessments.find(a => a.selected);
  return first ? first.status : null;
};

const selectableNow = (row, kind) => {
  const k = selectionKind();
  if (k && k !== (kind || 'assessment')) { return false; }
  if ((kind || 'assessment') === 'folder') { return true; }
  const st = selectionStatus();
  return !st || row.status === st;
};


/* Seeded assessments carry no folder, so file them deterministically — a folder
   filter with everything in "No folder" demonstrates nothing. Recert exams go to
   Recertification, which is the one assignment that is not arbitrary. */
/* Kept as a hook: `_assessment-folders.seed.js` stamps the assignment so every
   page agrees, but every call site here means "the counts moved, recount". */
function seedAssessmentFolders() {
  LMSFolders.recount(assessments, 'folderId');
}

/* DOM-92 · the tree lives in a panel now, not a dropdown. `renderFolderFilter`
   keeps its name because every call site — folder edits, create, delete, filter
   apply — means "the folder counts moved, redraw". */
/* `DOM-92`'s panel is gone — folders are rows now. The function keeps its name
   because every call site means the same thing it always did: "the folders moved,
   redraw", and on the drive model that is the table. */
function renderFolderFilter() {
  renderTable();
}

/* =============================================================================
   The drive: walking, renaming, access
   -----------------------------------------------------------------------------
   Ported from `OBJ-01`. The handler ORDER matters and is the same as there: the
   editor's own controls first, then the pencil, then the row — otherwise a click
   on ✓ inside a folder row would also be a click on the row and would walk into
   the folder you were renaming.
   ============================================================================= */
document.addEventListener('click', e => {
  /* The editor's three controls. */
  if (e.target.closest('[data-afrn-input]')) { e.stopPropagation(); return; }
  const ok = e.target.closest('[data-afrn-ok]');
  if (ok) { e.stopPropagation(); commitAsmFolderRename(); return; }
  const cancel = e.target.closest('[data-afrn-cancel]');
  if (cancel) { e.stopPropagation(); cancelAsmFolderRename(); return; }
  const start = e.target.closest('[data-afrn-start]');
  if (start) { e.stopPropagation(); startAsmFolderRename(start.dataset.afrnStart); return; }

  /* 🚩 NO INLINE EDITORS ON AN ASSESSMENT ROW AT ALL AS OF 2026-11-12. The
     `arn` branches went with the title pencil on 2026-09-24; the Category
     cell's opener and its click-away closer went today, with the pencil (owner
     call: *"remove inline edits functionality from this table"*).
     The `afrn` branches above STAY — FOLDER rows still rename inline, which is
     a label on a shelf rather than a piece of a record, and it is what
     `OBJ-01`'s folder rows do too. The call was about this table's rows. */


  /* Manage access — `DOM-122`, and the whole reason the shelf is shared.
     🚩 The crumb bar's button was emitting this and came off on 2026-11-12; the
     hook stays because the folder ROW's kebab emits it too, which is the door
     `OBJ-02` uses. */
  const acts = e.target.closest('[data-afacts]');
  if (acts) { e.stopPropagation(); openAsmFolderAccess(acts.dataset.afacts); return; }

  /* Walk in, and walk back out. */
  const open = e.target.closest('[data-open-folder]');
  if (open) {
    e.stopPropagation();
    selectedFolderId = open.dataset.openFolder;
    currentPage = 1;
    searchTerm = '';
    const box = document.getElementById('searchInput');
    if (box) { box.value = ''; }
    renderTable();
    return;
  }

  /* The folder row's kebab. Built at click time so its items can depend on the
     folder — Delete is offered on any folder, Move to only where there is
     somewhere to move it. */
  const fk = e.target.closest('[data-afkebab]');
  if (fk) {
    e.stopPropagation();
    const f = LMSFolders.byId(fk.dataset.afkebab);
    if (!f) { return; }
    /* 🚩 `DOM-99`, LIKE THE ASSESSMENT ROW BESIDE IT (2026-10-03). A folder row
       and an assessment row sit in the same table, so a folder's menu in a
       different shell from the record's is the inconsistency the owner's call
       was about — the instruction named the TABLE, not one kind of row in it.
       `OBJ-01`'s folder menu, minus Download: `ASM-01`'s export is a CSV, not a
       zip, because an assessment has no bytes. Grouped the same way — look at it
       or take a copy, where it sits, then the one that destroys it. */
    LMSMenu.open(fk, [
      { value: 'access', label: 'Manage access' },
      { value: 'rename', label: 'Rename' },
      { value: 'export', label: 'Export CSV' },
      { separator: true },
      { value: 'add_to_course', label: 'Add to course' },
      { value: 'move', label: 'Move to' },
      { separator: true },
      { value: 'delete', label: 'Delete', danger: true },
    ], v => runFolderAction(v, f.id), { align: 'right' });
    return;
  }
});

/* The folder menus' destinations — the row's and the toolbar's, which offer
   overlapping sets of the same actions. One dispatcher, so they cannot drift. */
function runFolderAction(k, fid) {
  const f = LMSFolders.byId(fid);
  if (!f) { return; }
  if (k === 'access') { openAsmFolderAccess(f.id); return; }
  if (k === 'rename') { startAsmFolderRename(f.id); return; }
  if (k === 'move')   { openAsmMoveFolder(f.id); return; }
  if (k === 'export') { exportAsmFolderCsv(f); return; }
  if (k === 'add_to_course') { openAsmAddToCourse([f.id]); return; }
  if (k === 'delete') { confirmDeleteAsmFolder(f); }
}

function startAsmFolderRename(id) {
  if (!LMSFolders.byId(id)) { return; }
  renamingFolderId = id;
  renderTable();
  const box = document.querySelector('[data-afrn-input]');
  if (box) { requestAnimationFrame(() => { box.focus(); box.select(); }); }
}

function cancelAsmFolderRename() {
  renamingFolderId = null;
  renderTable();
}

/* A folder cannot share a name with a sibling — the same rule `OBJ-01` enforces,
   because the two pages now file on ONE shelf and a name that is legal on one
   page and not the other would be indefensible. */
function asmFolderNameError(id, raw) {
  const name = (raw || '').trim();
  if (!name) { return 'A name is required.'; }
  const me = LMSFolders.byId(id);
  const parent = me ? (me.parentId || null) : null;
  const clash = (asmFolders || []).some(f =>
    f.id !== id && (f.parentId || null) === parent &&
    f.name.trim().toLowerCase() === name.toLowerCase());
  return clash ? 'A folder with that name is already here.' : '';
}

function asmFolderRenameHint() {
  const box = document.querySelector('[data-afrn-input]');
  const hint = document.querySelector('[data-afrn-hint]');
  const okBtn = document.querySelector('[data-afrn-ok]');
  if (!box || !renamingFolderId) { return ''; }
  const err = asmFolderNameError(renamingFolderId, box.value);
  if (hint) { hint.textContent = err; }
  box.classList.toggle('sds-input--error', !!err);
  if (okBtn) { okBtn.disabled = !!err; }
  return err;
}

/* ---- Inline assessment rename -------------------------------------------
   `OBJ-01`'s object rename, for this page's records. A title is not a folder
   name: it does not have to be unique and it has no siblings to clash with, so
   the only rule is that it cannot be empty — a nameless assessment is
   unfindable in every list that shows it. */
/* `startAsmTitleRename` / `cancelAsmTitleRename` / `asmTitleRenameHint` /
   `commitAsmTitleRename` deleted 2026-09-24 with the pencil that was the only
   way into them. The FOLDER quartet below is untouched. */

function commitAsmFolderRename() {
  const id = renamingFolderId;
  /* Scoped to the editor for the folder being renamed, not the first input on
     the page that happens to carry the hook. An unscoped `querySelector` is how
     a rename once wrote a value it had never been given — the name came out as
     two other folders' names concatenated, and it persisted, because the write
     went straight to the shared store. A folder name is now only ever the string
     in the editor that belongs to the folder being renamed. */
  const editor = document.querySelector(`[data-afrn-row="${id}"] [data-afrn-input]`)
    || document.querySelector('[data-afrn-input]');
  if (!id || !editor) { cancelAsmFolderRename(); return; }
  const name = (editor.value || '').trim();
  /* Belt and braces on the value itself: a name is one line of text, and
     anything with a newline or absurd length did not come from this field. */
  if (!name || name.length > 120 || /[\r\n]/.test(name)) { cancelAsmFolderRename(); return; }
  const box = editor;
  const f = LMSFolders.byId(id);
  if (!f || name === f.name) { cancelAsmFolderRename(); return; }
  if (asmFolderRenameHint()) { box.focus(); return; }

  /* Through the SHARED store, so the rename is the same rename on `OBJ-01`. */
  const write = value => {
    asmFolders = asmFolders.map(x => x.id === id ? Object.assign({}, x, { name: value }) : x);
    if (window.LMSContentFolders) { LMSContentFolders.set(asmFolders); }
    renderTable();
  };
  renamingFolderId = null;
  write(name);
  toast(`Renamed to “${name}”.`, { type: 'success' });
}

/* Delete asks, and says what goes with it. A folder holding assessments or
   folders is the case worth a dialog: on this shelf the same folder may hold
   objects on `OBJ-01`, and deleting it there deletes it here. */
function confirmDeleteAsmFolder(f) {
  const kids = (asmFolders || []).filter(x => (x.parentId || null) === f.id).length;
  const mine = assessments.filter(a => a.folderId === f.id).length;
  const objectsToo = (window.LMS_OBJECT_SEED || []).filter(o => o.folderId === f.id).length;
  const bits = [];
  if (kids) { bits.push(`${kids} folder${kids === 1 ? '' : 's'}`); }
  if (mine) { bits.push(`${mine} assessment${mine === 1 ? '' : 's'}`); }
  if (objectsToo) { bits.push(`${objectsToo} learning object${objectsToo === 1 ? '' : 's'}`); }

  LMSConfirm.open({
    title: `Delete “${f.name}”?`,
    body: bits.length
      ? `<p style="margin:0 0 8px">It holds ${bits.join(', ')}.</p>
         <p style="margin:0">Nothing filed in it is deleted — those move to the level above.
         <strong>This folder is shared with Learning Objects</strong>, so it goes from there too.</p>`
      : `<p style="margin:0">It is empty. <strong>This folder is shared with Learning
         Objects</strong>, so it goes from there too.</p>`,
    confirmLabel: 'Delete folder',
    danger: true,
    onConfirm: () => {
      /* Contents move UP rather than being deleted with the folder — a delete
         that takes content with it is a different, much more consequential
         action, and nothing has asked for it. */
      const parent = f.parentId || null;
      assessments.forEach(a => { if (a.folderId === f.id) { a.folderId = parent; } });
      (window.LMS_OBJECT_SEED || []).forEach(o => { if (o.folderId === f.id) { o.folderId = parent; } });
      asmFolders = asmFolders
        .filter(x => x.id !== f.id)
        .map(x => (x.parentId === f.id ? Object.assign({}, x, { parentId: parent }) : x));
      if (window.LMSContentFolders) { LMSContentFolders.set(asmFolders); }
      if (selectedFolderId === f.id) { selectedFolderId = parent; }
      renderTable();
      toast(`“${f.name}” deleted.`, { type: 'success' });
    },
  });
}

/* The two folder-scoped toolbar controls exist only while you are standing in a
   folder, and name it — `OBJ-01`'s `syncFolderTools`, for this page's ids. */
function syncAsmFolderTools() {
  const f = selectedFolderId && window.LMSFolders ? LMSFolders.byId(selectedFolderId) : null;
  [['asmExportBtn', 'Export'], ['asmFolderKebabBtn', 'Actions for']].forEach(([id, verb]) => {
    const btn = document.getElementById(id);
    if (!btn) { return; }
    btn.hidden = !f;
    if (f) {
      const label = `${verb} “${f.name}”`;
      btn.setAttribute('data-tooltip', label);
      btn.setAttribute('aria-label', label);
    }
  });
}

/* Export a folder as CSV — owner call 2026-09-07, answering a question
   `OBJ-01`'s equivalent does not raise.
   -----------------------------------------------------------------------------
   `OBJ-01`'s folder export zips the objects' actual FILES: a video has bytes, a
   document has bytes, and a folder of them is a folder of downloads. An
   assessment has no payload at all — it is a record plus a question set — so
   "export this folder" had no obvious meaning here and was asked rather than
   guessed. The call: **one row per assessment, the folder's whole subtree**, as
   an admin-readable inventory.

   Every column below is a field the record actually carries; nothing is derived
   or estimated. Question count comes from `questionCount`, which is the same
   function the Questions column prints, so the CSV and the table cannot
   disagree.

   🚩 Not the question sets. Exporting those is a different feature with a format
   decision behind it (QTI? a file per assessment?) and it was explicitly the
   option not taken — see §12.76's note. */
function csvCell(v) {
  const s = v == null ? '' : String(v);
  /* Quote when the value could otherwise break the row, and double any quote
     inside it — RFC 4180. A title with a comma in it is not exotic. */
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** The CSV itself, so the folder export and the bulk export cannot produce two
    different shapes of the same file. */
function assessmentsCsv(rows) {
  const head = ['Assessment', 'Code', 'Category', 'Status', 'Questions', 'Pass mark %',
                'Attempts', 'Time limit (min)', 'Verified skills', 'Owner', 'Last modified'];
  const body = rows.map(a => [
    a.title,
    a.code,
    a.folderId ? LMSFolders.nameOf(a.folderId) : '',
    (STATUS_META[a.status] || { label: a.status }).label,
    questionCount(a),
    a.passingScore,
    a.maxAttempts === 99 ? 'Unlimited' : a.maxAttempts,
    a.timeLimitMinutes == null ? 'None' : a.timeLimitMinutes,
    (a.verifiedSkills || []).map(s => `${s.name} L${s.level}`).join('; '),
    (a.owner || {}).name || '',
    a.lastModified || '',
  ]);
  return [head].concat(body).map(r => r.map(csvCell).join(',')).join('\r\n');
}

/** Hand a CSV to the browser under a given name. */
function downloadAssessmentsCsv(rows, basename) {
  const csv = assessmentsCsv(rows);
  /* A BOM, so Excel opens it as UTF-8 rather than mangling “ ” and ₹ — the seed
     is full of both. Written as `\uFEFF` rather than as the character itself so
     it is VISIBLE in source \u2014 a zero-width character that has to be there is
     one nobody can see to preserve. (Verifying it is its own trap: `Blob.text()`
     strips a leading BOM per spec, so reading the blob back always reports it
     missing whether it is there or not.) */
  LMSZip.download(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }),
                  `${LMSZip.safeName(basename, 'assessments')}-assessments.csv`);
}

function exportAsmFolderCsv(f) {
  const ids = LMSFolders.subtreeIds(f.id);
  const rows = assessments.filter(a => ids.has(a.folderId));
  if (!rows.length) {
    toast(`“${f.name}” has no assessments to export.`, { type: 'error' });
    return;
  }
  downloadAssessmentsCsv(rows, f.name);
  toast(`Exported ${rows.length} assessment${rows.length === 1 ? '' : 's'} from “${f.name}”.`,
        { type: 'success' });
}

/* `GLB-29`, the same dialog `OBJ-01` opens against the same shelf — extracted
   2026-09-07 for exactly this call site. The module owns the browse model, the
   search and every legality rule; this page owns what a move WRITES and the
   toast that reports it.

   An assessment's `folderId` lives on the in-memory row and not in
   `LMSAssessmentStore` — that is this page's existing behaviour, set by the
   `DOM-69` cell it inherited, and not something to change while porting a
   dialog. 🚩 It means a move here does not survive a reload, unlike `OBJ-01`'s.
   Recorded rather than quietly fixed. */
function openAsmMoveFolder(id) {
  LMSMoveTo.open({
    folderId: id,
    rootLabel: 'All Assessments',
    onTreeChange: renderTable,
    onMoveFolder: (f, targetId, where) => {
      reparentAsmFolder(f, targetId);
      renderTable();
      toast(`Folder “${f.name}” moved to ${where}.`);
    },
  });
}

/* MOVE TO A SPACE — the verb the kebab and the bulk bar actually run (owner
   call 2026-11-12: *"move to should use the move to space modal that we have in
   Learning objects table, not the folders based"*).
   -----------------------------------------------------------------------------
   The same reading `OBJ-01` took on 2026-09-09 (*"move to now becomes a space
   selector rather than folder selector"*), and that courses already follow
   through `CRS-10` and `CRS-03`. It is not a port of a dialog: `GLB-29` already has
   `mode: 'spaces'`, so this is the host half only — what a move WRITES
   (`GLB-32.place`, which removes the record from whichever space held it) and
   the sentence that reports it.

   🚩 THE KIND IS `'assessment'`, NOT `'object'`. `GLB-32` keys its membership
   lists BY KIND — `objectIds` and `assessmentIds` are different arrays — so the
   literal matters: `OBJ-01` records the same trap at `openMoveToSpace`, where a
   hard-coded `'object'` wrote an assessment's id into the list nothing resolves
   it from and the record vanished from both spaces. This page holds assessments
   only, so the literal is safe HERE in a way it was not there.

   `openAsmMoveAssessments` is left in place and unused by both call sites, the
   same way `OBJ-01` keeps `openMoveToFolder`: the folder tree is hidden rather
   than deleted (`ASM_SHOW_FOLDERS`), and the day it returns this page needs
   both verbs. */
function openAsmMoveToSpace(ids) {
  if (!window.LMSSpaceStore) { return; }
  LMSMoveTo.open({
    ids: ids,
    mode: 'spaces',
    noun: 'assessments',
    itemSpaceId: id => {
      const sp = LMSSpaceStore.spaceOf('assessment', id);
      return sp ? sp.id : null;
    },
    onMoveItems: (moveIds, spaceId, where) => {
      const moved = moveIds.map(id => assessments.find(a => a.id === id)).filter(Boolean);
      if (!moved.length) { return; }
      moved.forEach(a => LMSSpaceStore.place('assessment', a.id, spaceId));
      /* 🚩 A MOVE IS AN ACCESS CHANGE, which is why it is logged at all: the
         space is the boundary that decides who can reach the record (`GLB-32`),
         so moving one changes who can see it without changing anything visible
         on the record itself. `GLB-47.log` is the one writer, so this entry has
         the shape every other assessment entry has. */
      if (window.LMSAssessmentActions) {
        const tail = moved.length > 1 ? ` As part of a bulk action on ${moved.length} assessments.` : '';
        moved.forEach(a => LMSAssessmentActions.log(a, 'assessment.moved', `Moved to ${where}.${tail}`));
      }
      const n = moved.length;
      clearSelection();
      /* The row leaves this listing the moment the write lands — the page is
         space-scoped (`LMSSpaceStore.scope` at boot and in `syncFromStore`), so
         the list has to be re-read rather than repainted. */
      syncFromStore();
      currentPage = 1;
      renderFolderFilter();
      renderTable();
      /* A WAY ONWARD TO WHERE IT WENT (`GLB-13`, owner call 2026-10-21) — a
         move is the one write here whose RESULT is somewhere else, so the toast
         is the only thing on screen that still knows where the record is. The
         action is a way ONWARD, never an Undo, and it is suppressed in the two
         cases where it would be a lie: no destination space, and a destination
         that is the space already in the URL. */
      const msg = n === 1 ? `“${moved[0].title}” moved to ${where}.`
                          : `${n} assessments moved to ${where}.`;
      const elsewhere = spaceId && spaceId !== LMSSpaceStore.currentId();
      toast(msg, elsewhere ? {
        actionLabel: 'Go to space',
        onAction: () => { location.href = LMSSpaceStore.link('assessments.html', spaceId); },
      } : undefined);
    },
  });
}

function openAsmMoveAssessments(ids) {
  LMSMoveTo.open({
    ids: ids,
    rootLabel: 'All Assessments',
    noun: 'assessments',
    itemFolderId: id => {
      const a = assessments.find(x => x.id === id);
      return a ? (a.folderId || null) : null;
    },
    onTreeChange: renderTable,
    onMoveItems: (moveIds, targetId, where) => {
      const moved = moveIds.map(id => assessments.find(a => a.id === id)).filter(Boolean);
      if (!moved.length) { return; }
      moved.forEach(a => { a.folderId = targetId; });
      const n = moved.length;
      clearSelection();
      renderTable();
      toast(n === 1 ? `“${moved[0].title}” moved to ${where}.` : `${n} assessments moved to ${where}.`);
    },
  });
}

/* Reparenting rewrites the depth of the folder AND everything beneath it —
   without that the next `MAX_DEPTH` check reads a stale number and the tree
   grows past the cap. `OBJ-01`'s `reparentFolder`, writing this page's array
   into the shared store. */
function reparentAsmFolder(f, targetId) {
  const target = targetId ? LMSFolders.byId(targetId) : null;
  const delta = (target ? target.depth + 1 : 0) - f.depth;
  const ids = LMSFolders.subtreeIds(f.id);
  asmFolders = asmFolders.map(x => ids.has(x.id)
    ? Object.assign({}, x, {
        depth: x.depth + delta,
        parentId: x.id === f.id ? (targetId || null) : x.parentId,
      })
    : x);
  if (window.LMSContentFolders) { LMSContentFolders.set(asmFolders); }
}

/* Add a folder to a course as a SECTION of its assessments — `GLB-30` picks the
   course, this decides what lands in it.
   -----------------------------------------------------------------------------
   Owner call 2026-09-07 asked for *Add to course* on the folder kebab. What a
   folder produces is the direct reading of `OBJ-01`'s rule (owner call
   2026-09-04): a folder IS a grouping, a course's grouping is a section, so the
   folder becomes a section named after it holding what is filed inside. Here
   that is **published assessments**, across the folder's whole subtree — a
   folder chosen as a section means "this topic", and a topic does not stop at
   one level.

   Unpublished and archived are left out for `DOM-100`'s reason: an unpublished
   assessment in a published course is a gate the learner cannot pass.

   🚩 §12.77 asked whether a section is even the right shape for assessments —
   a course section of nothing but assessments is a gate rather than a lesson,
   and `CRS-03` might want a single assessment node instead. Built the direct
   analogue because it is the existing owner call applied to a second module
   rather than a new invention, and flagged so it can be changed on one call.
   The nodes carry `itemType: 'assessment'`, which is what `DOM-100` already
   writes for an imported assessment, so `CRS-03` resolves them against the
   assessment library and previews them through `DOM-93`. */
function asmFolderPublishedIds(fid) {
  const ids = LMSFolders.subtreeIds(fid);
  return assessments.filter(a => ids.has(a.folderId) && a.status === 'published').map(a => a.id);
}

function openAsmAddToCourse(folderIds) {
  const picked = (folderIds || []).filter(Boolean);
  if (!picked.length) { return; }
  const recs = picked.map(id => LMSFolders.byId(id)).filter(Boolean);
  const n = recs.length;

  LMSAddToCourse.open({
    kind: 'folder',
    ids: picked,
    meta: n === 1
      ? `“${recs[0].name}” — ${asmFolderPublishedIds(recs[0].id).length} assessments, as a section`
      : `${n} folders selected — one section each`,
    onCreateNew: () => { location.href = LMSSpaceStore.go('course-builder.html'); },
    onAdd: (courseId, rec) => {
      const built = [];
      const emptyOnes = [];
      const outline = (rec.outline || []).slice();
      recs.forEach(f => {
        const kids = asmFolderPublishedIds(f.id);
        if (!kids.length) { emptyOnes.push(f.name); return; }
        outline.push({
          kind: 'section', id: 'sec_' + f.id + '_' + Date.now().toString(36),
          title: f.name, collapsed: false, unlockOnPrevious: 0,
          items: kids.map(id => ({ kind: 'assessment', ref: id, id, itemType: 'assessment' })),
        });
        built.push({ name: f.name, n: kids.length });
      });

      if (!built.length) {
        toast(`Nothing published in ${emptyOnes.length === 1 ? `“${emptyOnes[0]}”` : 'those folders'} — nothing to add.`,
              { type: 'error' });
        return;
      }

      LMSCourseStore.save(courseId, rec.details, outline);
      LMSAddToCourse.close();
      clearSelection();
      /* Into the builder with the message carried, the same as `OBJ-01`: adding
         is the first half of the job and arranging is the second, so leaving the
         admin here would put the thing they just changed somewhere they have to
         go and find. */
      const note = (built.length === 1
        ? `“${built[0].name}” added as a section of ${built[0].n} assessment${built[0].n === 1 ? '' : 's'}.`
        : `${built.length} folders added as sections.`)
        + (emptyOnes.length
            ? ` ${emptyOnes.length} folder${emptyOnes.length === 1 ? '' : 's'} had nothing published and ${emptyOnes.length === 1 ? 'was' : 'were'} skipped.`
            : '');
      location.href = LMSSpaceStore.go(`course-builder.html?id=${encodeURIComponent(courseId)}&added=${encodeURIComponent(note)}`);
    },
  });
}

/* Add ASSESSMENTS to a course (owner call 2026-09-07) — the row's own action,
   and the analogue of `OBJ-01`'s object path rather than of its folder path.
   -----------------------------------------------------------------------------
   Appended at the ROOT, in no section: which section an assessment belongs in
   is an editorial decision, and guessing one would put it somewhere the admin
   then has to find and move. At the root it is visible immediately in `CRS-03`.
   That is the same reasoning as the object path, and it is also why a FOLDER
   gets a section and a single assessment does not — a folder carries a grouping
   with it, one assessment carries nothing to group by.

   An assessment already in the course is skipped rather than duplicated, and
   the count that did not match is carried INTO the builder as a message rather
   than toasted here and navigated away from before it can be read. */
/* ---- Clone an assessment -------------------------------------------------
   Owner call 2026-09-07: Clone asks for a name first, on both listings. On this
   page that meant implementing the clone itself — the menu item was
   `notBuilt('builder', a)`, a stub wearing `OBJ-01`'s label, and a rename dialog
   in front of a stub would have been a dialog that creates nothing.

   A clone is a NEW record and starts as one: `draft`, no attempts, no pass rate,
   attached to nothing. `OBJ-01`'s reasoning applies unchanged — carrying the
   original's status would publish something nobody reviewed, and carrying its
   attempt statistics would report other people's results against a record they
   never sat. **The question set IS carried**, because that is what makes a clone
   worth having: `items` is deep-copied so editing the copy cannot reach into the
   original's questions.

   The `code` gets a `-COPY` suffix. It is an admin-facing identifier an auditor
   quotes, and two records sharing one code is the one thing that would make the
   audit trail ambiguous. 🚩 Uniqueness of `code` is not enforced anywhere —
   §12.36's territory, recorded rather than invented here. */
/* 🚩 THE LOCAL CLONE IS GONE (2026-11-12) — `GLB-47.clone` is the one copy now,
   and the row kebab routes there with every other record verb. Deleted rather
   than left unreachable, because a second clone that still WORKS is how the two
   drift apart again: this one wrote no audit entries on either record, and the
   module's writes both.

   Three things it knew went INTO the module rather than down with it — the
   `-COPY` code suffix, the deep copy of `items`, and zeroing `learnersPassed` /
   `passRatePct`. All three were missing there and are now in `clone()`; two of
   them were live bugs on `OBJ-02`'s assessment rows. The only behaviour not
   carried over is the splice that put the copy directly BELOW the original in
   this table: the module saves to `GLB-21` and `changed` re-reads, so the copy
   lands wherever this page's sort puts it, which is where every other newly
   created record already lands. */

/* 🚩 `openAsmAddAssessments` IS GONE (owner call 2026-11-12: *"bulk actions
   will also be same as the Learning objects table"*).
   -----------------------------------------------------------------------------
   It was the bulk bar's *Add to course*: take the ticked assessments, open
   `GLB-30`, append them to some course's outline and redirect into `CRS-03`.
   `OBJ-01` withdrew the identical flow on 2026-10-26 and its reasoning decides
   this one — **the page is the library, and a course is composed where its
   outline is.** What the flow had to decide on the admin's behalf with no
   outline in front of them is where in the course the assessments land, in what
   order, and what happens to the ones already there; the redirect into the
   builder at the end was the admission that they came to arrange them anyway.

   DELETED rather than left unreachable, which is this file's rule for an opener
   whose button has gone: one that still WORKS is how the direction comes back a
   surface at a time. `DOM-100` — `CRS-03`'s own picker — is the route, and it
   asks the same question with the answer on screen.

   🚩 `openAsmAddToCourse` SURVIVES, and it is a loose end rather than a
   decision: it is the FOLDER row's *Add to course*, the folders-as-sections
   path, and `OBJ-01` took that one off at the same time it took off the bulk
   button. The owner's call today named the bulk bar, so the folder kebab is
   left as it stands. §12.224. */

/* Manage access on an ASSESSMENT — `DOM-122` again, the same panel the folder
   rows open (owner call 2026-09-07, and the same call `OBJ-01` got for objects
   on 2026-09-04: "manage access will use the same panel as for the folders").

   🚩 UNREACHABLE FROM THE ROW SINCE 2026-11-12. *Manage access* came off the
   kebab when it became `GLB-47`'s list — `OBJ-02` has no such row, and the call
   was for the same menu. The panel is built and correct, and the FOLDER rows on
   this page still open it, so this is not dead code; what is gone is the door
   from a single assessment's kebab. `OBJ-02` settled the same question for
   objects on 2026-09-29 (*"remove settings from this menu"*) with the same
   argument: access is a decision made inside the record, and the kebab's job is
   what you can do to a row WITHOUT opening it. §12.251 records it.
   -----------------------------------------------------------------------------
   The record is handed over AS A NODE. `nodeById` gives the panel a `name` for
   its copy and a `parentId` so its "in ⟨path⟩" line names the folder the
   assessment is filed in — which is the context that decides here, because that
   folder may already restrict it and the panel shows inherited restriction.

   🚩 `restrictedTo` on an assessment has no schema behind it — §12.43 says there
   is no folder table and no segment table, and this adds a third field hanging
   off entities that do not exist yet. Same modelling gap as the object-level
   one, not a new one. */
function openAssessmentAccess(a) {
  if (!a || !window.LMSFolderAccess) { return; }
  LMSFolderAccess.open(a.id, {
    nodeById: id => {
      const rec = assessments.find(x => x.id === id);
      return rec ? { id: rec.id, name: rec.title, parentId: rec.folderId || null,
                     restrictedTo: rec.restrictedTo || [] } : null;
    },
    folders: () => assessments,
    setFolders: next => {
      /* The module hands back the whole array with one record changed. Kept in
         memory only, which is this page's existing behaviour for a per-row
         change — see the note on `openAsmMoveAssessments`, the folder dialog
         this page keeps but no longer opens. */
      assessments = next;
    },
    rootLabel: 'All Assessments',
    noun: 'assessment',
    onChange: () => { renderTable(); },
  });
}

/* `DOM-122`, the same panel `OBJ-01` opens on the same folder — which is the
   point of the shared shelf: one rule, one place to set it. */
function openAsmFolderAccess(id) {
  if (!window.LMSFolderAccess) { return; }
  LMSFolderAccess.open(id, {
    folders: () => asmFolders,
    setFolders: next => {
      asmFolders = next;
      if (window.LMSContentFolders) { LMSContentFolders.set(next); }
    },
    rootLabel: 'All Assessments',
    noun: 'folder',
    onChange: () => { renderTable(); },
  });
}

/* Enter commits, Escape cancels, and validation is live — delegated because the
   editor is re-rendered on every keystroke's validation pass. */
document.addEventListener('keydown', e => {
  if (renamingFolderId && e.target.closest('[data-afrn-input]')) {
    if (e.key === 'Enter') { e.preventDefault(); commitAsmFolderRename(); return; }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancelAsmFolderRename(); }
    return;
  }
});
document.addEventListener('input', e => {
  if (renamingFolderId && e.target.closest('[data-afrn-input]')) { asmFolderRenameHint(); }
});

/* ---- DOM-69 · inline folder editor -------------------------------------- */

function folderCellOptions(asmId, selectedId, query) {
  const q = (query || '').trim();
  const rows = LMSFolders.rowsFor(q);
  const head = q ? '' : `<button class="folder-cell__option${
    selectedId === null ? ' folder-cell__option--selected' : ''
  }" data-set-folder="${asmId}" data-value="">No category</button>`;
  if (!rows.length) { return head + '<div class="folder-cell__empty">No categories match</div>'; }
  return head + rows.map(f =>
    `<button class="folder-cell__option${selectedId === f.id ? ' folder-cell__option--selected' : ''}"
             data-set-folder="${asmId}" data-value="${esc(f.id)}" role="treeitem"
             aria-level="${f.depth + 1}" style="padding-left:${8 + f.depth * 16}px">
       <span class="fld-label">${LMSFolders.chevron(f, !!q)}${esc(f.name)}</span>
     </button>`).join('');
}

document.addEventListener('click', e => {
  const editBtn = e.target.closest('[data-edit-folder]');
  if (editBtn) {
    e.stopPropagation();
    const id = editBtn.dataset.editFolder;
    const cell = document.querySelector(`[data-folder-cell="${id}"]`);
    const a = assessments.find(x => x.id === id);
    cell.innerHTML = `<div class="folder-cell__editor">
      <div class="folder-cell__trigger folder-cell__trigger--open">
        <input class="folder-cell__search" type="text" data-folder-search="${id}"
               placeholder="Search folders" aria-label="Search folders" autocomplete="off" value="">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 6l4 4 4-4" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </div>
      <div class="folder-cell__list" role="tree" data-folder-list="${id}">
        ${folderCellOptions(id, a.folderId, '')}
      </div></div>`;
    // Fixed-position list: the table scrolls horizontally, and an absolutely
    // positioned menu inside a sticky cell gets clipped by it.
    placeOverlay(cell.querySelector('.folder-cell__trigger'),
                 cell.querySelector('.folder-cell__list'), { matchWidth: true });
    cell.querySelector('.folder-cell__search').focus();
    return;
  }

  const editor = e.target.closest('.folder-cell__editor');
  if (editor && LMSFolders.handleToggle(e)) {
    const list = editor.querySelector('[data-folder-list]');
    const box = editor.querySelector('[data-folder-search]');
    const a = assessments.find(x => x.id === list.dataset.folderList);
    list.innerHTML = folderCellOptions(a.id, a.folderId, box ? box.value : '');
    return;
  }

  const setBtn = e.target.closest('[data-set-folder]');
  if (setBtn) {
    e.stopPropagation();
    const a = assessments.find(x => x.id === setBtn.dataset.setFolder);
    const from = a.folderId;
    a.folderId = setBtn.dataset.value || null;
    if (from !== a.folderId) {
      const to = a.folderId ? LMSFolders.nameOf(a.folderId) : 'No category';
      toast(`“${a.title}” moved to ${to}.`);
    }
    renderFolderFilter();
    renderTable();
    return;
  }

  if (!e.target.closest('.folder-cell__editor') && document.querySelector('.folder-cell__editor')) {
    renderTable();
  }
});

document.addEventListener('input', e => {
  const box = e.target.closest('[data-folder-search]');
  if (!box) { return; }
  const editor = box.closest('.folder-cell__editor');
  const list = editor.querySelector('[data-folder-list]');
  const a = assessments.find(x => x.id === list.dataset.folderList);
  list.innerHTML = folderCellOptions(a.id, a.folderId, box.value);
});

/* ---- DOM-68 · Create folder modal --------------------------------------- */

let nfParentId = null;

function nfSetHint(err) {
  const el = $('nfHint');
  el.textContent = err || 'An assessment belongs to one folder at a time.';
  el.style.color = err ? 'var(--sds-text-feedback-error)' : '';
}

function nfRenderParent() {
  $('nfParentLabel').textContent = nfParentId ? LMSFolders.nameOf(nfParentId) : 'None — create at top level';
  $('nfParentList').innerHTML =
    `<button class="folder-filter__option${nfParentId === null ? ' folder-filter__option--selected' : ''}"
             data-parent="" type="button">
       <span class="folder-filter__option-name">None — create at top level</span></button>` +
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

function openCreateFolder(presetParentId) {
  nfParentId = presetParentId || null;
  $('nfInput').value = '';
  nfSetHint('');
  nfRenderParent();
  nfSetParentOpen(false);
  $('nfBlanket').hidden = false;
  $('nfModal').hidden = false;
  setTimeout(() => $('nfInput').focus(), 0);
}
function closeCreateFolder() {
  $('nfBlanket').hidden = true;
  $('nfModal').hidden = true;
  nfSetParentOpen(false);
}
$('nfCancel').addEventListener('click', closeCreateFolder);
$('nfClose').addEventListener('click', closeCreateFolder);
$('nfBlanket').addEventListener('click', closeCreateFolder);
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
  if (!name) { nfSetHint('Give the folder a name.'); $('nfInput').focus(); return; }
  const siblings = asmFolders.filter(f => f.parentId === (nfParentId || null));
  if (siblings.some(f => f.name.toLowerCase() === name.toLowerCase())) {
    nfSetHint('A folder with that name already exists here.');
    return;
  }
  /* `add` takes `(name, parentId)` — nothing else. This call used to pass a
     third argument, `'asf_'`, back from when assessments had their own shelf and
     their own id namespace; `add` has never had a prefix parameter, so it was
     read by nothing. Dropped rather than left in place, because an argument that
     is silently ignored reads as a guarantee about the id it does not make: a
     folder created here gets `fld_*` from the module, the same as one created on
     `OBJ-01`, which is what the shared shelf needs. */
  const created = LMSFolders.add(name, nfParentId);
  if (!created) { nfSetHint(`Folders nest up to ${LMSFolders.MAX_DEPTH} levels.`); return; }
  closeCreateFolder();
  renderFolderFilter();
  renderTable();
  toast(`Folder “${name}” created.`, { type: 'success' });
});
$('nfInput').addEventListener('input', () => nfSetHint(''));
$('nfInput').addEventListener('keydown', e => { if (e.key === 'Enter') { $('nfCreate').click(); } });

/* =============================================================================
   ASM-06 · Assessment preview panel
   -----------------------------------------------------------------------------
   The learner's view of an assessment, sat by an admin. The player (`DOM-93`) owns
   everything inside the body and the footer — this function only opens the panel
   and hands it the record, which is exactly the shape `CRS-02` will use when an
   admin imports a seeded assessment into a course.
   ============================================================================= */

/* `GLB-41` OWNS THE PANEL as of 2026-09-23. This page wrote the original — the
   markup, the backdrop, the scroll-lock and the "nothing was recorded" toast —
   and `ASM-02.B` and `ASM-02.C` each copied it. `CRS-03` needing a fourth is what
   turned three copies into a component; the toast went with it as the DEFAULT,
   because it is a fact about previewing rather than about this page. What is left
   here is the call. */
/* 🚩 WITH AN EDIT ROUTE (owner call 2026-11-11: *"have edit button in this
   panel bottom"*). The panel draws the button only because this host hands it
   somewhere to go — `ASM-02.C` opens the same panel over the record it is
   already editing and passes nothing, so no button appears there. Same
   destination as the row's pencil and its kebab, through the one `builderHref`
   that answers *where does this record open*. */
const openPreview = a => LMSAssessmentPreview.open(a, {
  onEdit: () => { location.href = builderHref(a.id); },
});
const setPreviewOpen = open => { if (!open) { LMSAssessmentPreview.close(); } };


/* =============================================================================
   `ASM-02` · Edit — DOM-95
   -----------------------------------------------------------------------------
   Edit only. The question set stays in the survey editor, so the Content tab is
   a stub and there is no create path here — the Add menu's *Create new* still
   routes to the unbuilt-page toast.

   The editor hands back a patch rather than mutating the record, so the table
   behind it never shows a half-applied edit, and the publish gates that already
   guard the kebab's Publish get applied to the same transition here.
   ============================================================================= */

function openEditor(a) {
  LMSAssessmentEditor.open({
    assessment: a,
    onSave: (target, patch) => {
      const publishing = patch.status === 'published' && target.status !== 'published';
      Object.assign(target, patch);
      renderTable();
      /* Skills are edited on this panel, so the gate can only be checked after
         the patch lands — an exam that verifies a skill no question is tagged to
         must not reach published, whichever surface published it. */
      if (publishing) {
        const gaps = unbackedSkills(target);
        if (gaps.length) {
          target.status = 'draft';
          renderTable();
          toast(`No question is tagged to ${gaps.join(', ')} — “${target.title}” stays a draft.`,
                { type: 'error' });
          return;
        }
        toast(`“${target.title}” is published.`, { type: 'success' });
        return;
      }
      toast(`Changes saved to “${target.title}”.`, { type: 'success' });
    },
  });
}

/* ---- Toast -------------------------------------------------------------- */

/* GLB-13 · Toast. Confirms the action without stealing focus. A thin shim over
   the shared component so every existing call site keeps working; pass a second
   argument for severity — `toast(msg, { type: 'success' })`. */
function toast(message, opts) { return LMSToast.show(message, opts); }

/* ---- Search ------------------------------------------------------------- */

/* The bar is always open now, so there is nothing to toggle — the function stays
   as a focus helper for the cross-link path, which still wants the caret in the
   box on arrival. */
function setSearchOpen(open) {
  if (open) { $('searchInput').focus(); }
}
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

/* ---- DOM-75 · Filter panel ----------------------------------------------
   Same draft-then-apply contract as CRS-01 and OBJ-01: edits stage in
   `draftFilters` and commit only on Apply. Facets mirror this table's columns —
   plus one that mirrors a *derived* property, because "which exams claim to
   verify a skill they never ask about?" is the audit question this page exists
   to answer and it is not a column value.
   ------------------------------------------------------------------------- */

const FACETS = [
  /* CATEGORY (owner call 2026-09-09) — the same facet `OBJ-01` and `CRS-01` now
     carry, and for the same reason: the shelf that used to filter by category is
     hidden, so the filter panel is where that question gets asked. */
  { key: 'folder',    label: 'Category',   values: () => [...new Set(assessments.map(a => a.folderId).filter(Boolean))],
    labelFor: v => asmCategoryName(v) || v,             match: (a, v) => a.folderId === v },
  { key: 'status',    label: 'Status',     values: () => [...new Set(assessments.map(a => a.status))],
    labelFor: v => STATUS_META[v].label,                match: (a, v) => a.status === v },
  { key: 'proctoring', label: 'Proctoring', values: () => [...new Set(assessments.map(a => a.proctoring))],
    labelFor: v => PROCTORING_LABEL[v],                 match: (a, v) => a.proctoring === v },
  { key: 'skill',     label: 'Verifies skill', values: () => [...new Set(assessments.flatMap(a => a.verifiedSkills.map(s => s.name)))].sort(),
    labelFor: v => v,                                   match: (a, v) => a.verifiedSkills.some(s => s.name === v) },
  { key: 'owner',     label: 'Owner',      values: () => [...new Set(assessments.map(a => a.owner.name))].sort(),
    labelFor: v => v,                                   match: (a, v) => a.owner.name === v },
  { key: 'kind',      label: 'Exam kind',  values: () => ['recert', 'first_time'],
    labelFor: v => v === 'recert' ? 'Recertification' : 'First-time',
    match: (a, v) => (v === 'recert' ? a.isRecertExam : !a.isRecertExam) },
  { key: 'health',    label: 'Needs attention', values: () => ['no_questions', 'unbacked', 'ai_unreviewed'],
    labelFor: v => v === 'no_questions' ? 'No questions'
                 : v === 'unbacked' ? 'Awards an unbacked skill'
                 : 'Has unreviewed AI questions',
    match: (a, v) => v === 'no_questions' ? !questionCount(a)
                   : v === 'unbacked' ? unbackedSkills(a).length > 0
                   : a.items.some(i => i.kind === 'question' && i.origin === 'ai_generated' && i.status !== 'active') },
];

const emptyFilters = () => Object.fromEntries(FACETS.map(f => [f.key, []]));
let activeFilters = emptyFilters();
let draftFilters = emptyFilters();

function matchesFilters(a, set) {
  return FACETS.every(f => !set[f.key].length || set[f.key].some(v => f.match(a, v)));
}
const activeFilterCount = () => FACETS.reduce((n, f) => n + activeFilters[f.key].length, 0);

function renderFilterPanel() {
  $('filterPanelBody').innerHTML = FACETS.map((f, i) => {
    const chosen = draftFilters[f.key];
    const badge = chosen.length ? `<span class="filter-accordion-count">${chosen.length}</span>` : '';
    const rows = f.values().map(v => {
      // Counts reflect the other facets — what this option would add.
      const others = { ...draftFilters, [f.key]: [] };
      const n = assessments.filter(a => matchesFilters(a, others) && f.match(a, v)).length;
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
/* Both read `selectedFolderId` rather than an id baked into the markup: these
   are permanent chrome that outlives any one folder, and an id captured in
   markup goes stale the moment you walk somewhere else — `OBJ-01`'s note. */
$('asmExportBtn').addEventListener('click', e => {
  e.stopPropagation();
  const f = selectedFolderId ? LMSFolders.byId(selectedFolderId) : null;
  if (!f) { syncAsmFolderTools(); return; }
  exportAsmFolderCsv(f);
});

$('asmFolderKebabBtn').addEventListener('click', e => {
  e.stopPropagation();
  const f = selectedFolderId ? LMSFolders.byId(selectedFolderId) : null;
  if (!f) { syncAsmFolderTools(); return; }
  /* `runFolderAction` is the same dispatcher the folder ROW's kebab uses, so the
     two menus cannot drift apart. What is left after the promotions: Rename is
     the crumb's pencil, Manage access is the button beside it, Export is the
     toolbar button — each offered once, where it belongs. */
  LMSMenu.open(e.currentTarget, [
    { value: 'add_to_course', label: 'Add to course' },
    { value: 'move', label: 'Move to' },
    { separator: true },
    { value: 'delete', label: 'Delete', danger: true },
  ], v => runFolderAction(v, f.id), { align: 'right' });
});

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

/* ---- DOM-74 · Settings panel --------------------------------------------- */

const DENSITIES = [['compact', 'Compact'], ['comfort', 'Comfort'], ['extended', 'Extended']];
let density = 'comfort';
/* Selection, expansion and the title identify and open the row — structural, not
   optional. Hiding the chevron would make the nested table unreachable. */
const LOCKED_COLS = new Set(['select', 'expand', 'title']);

function renderSettings() {
  $('cspDensity').innerHTML = DENSITIES.map(([v, label]) =>
    `<label class="csp-radio-row" data-density="${v}">
       <span class="csp-radio-input${density === v ? ' is-selected' : ''}"><span class="csp-radio-dot"></span></span>
       <span class="csp-radio-label">${label}</span></label>`).join('');
  /* `hidden` columns are not offered here either — a switch for a column the
     page has withdrawn is a switch that contradicts the withdrawal. */
  $('cspColList').innerHTML = COLUMNS.filter(c => !c.hidden && c.key !== 'select' && c.key !== 'expand').map(c => {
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

/* ---- Overlay placement + tooltip portal (shared behaviour) ---------------
   Same implementation as the other two listing pages. It belongs in a shared
   module — noted as debt in the component architecture rather than forked a
   third time silently.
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

/* `OVERLAY_SEL` went with the portal — it had one reader, the portal's own
   scroll handler, and `GLB-16` carries its own (broader) list. */

/* The "+N" hover card. Inside a table `.sds-tooltip-card` is `position: fixed`
   with no coordinates — an absolutely positioned card in a sticky, horizontally
   scrolling cell gets clipped by it — so JS has to place it on hover. Without
   this the card is in the DOM, styled, and sitting at 0,0 behind the header:
   present, invisible, and indistinguishable from "hover does nothing". */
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

/* The tooltip portal is `GLB-16` (`lms-tooltip.js`), loaded by the page.
   -----------------------------------------------------------------------------
   This page used to carry its own copy of it — and `GLB-16`'s own header says it
   was extracted FROM these copies, which means the extraction landed and nobody
   ever deleted the originals. So three pages went on running a private fork of a
   registered component, and the fork was missing everything added to the module
   afterwards. `markTruncated` is the one that mattered: every call to it on this
   page sat behind `if (window.LMSTooltip)`, and `window.LMSTooltip` did not
   exist here, so the guard swallowed it and the truncation tooltips looked
   implemented and did nothing. */


document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') { return; }
  document.querySelectorAll('.row-actions__menu').forEach(m => m.remove());
  closeBulkMenus();
  setFilterPanelOpen(false);
  setSettingsOpen(false);
  setPreviewOpen(false);
});

/* ---- Boot --------------------------------------------------------------- */

/* Through `GLB-21`, not straight off the seed: `QBK-01`'s *Add to assessment* writes
   here, and an assessment created from the bank has to appear in this list or the
   action was theatre. A seeded assessment nobody has touched comes through
   unchanged, so this is a no-op until something is actually saved. */
/* Scoped to `?space=` when there is one — `GLB-32.scope()`. This page is what a
   space's **Assessments** tab shows; opened without a space it is the whole
   library, exactly as before. Nothing else in this file changes: it reads
   `assessments`, and `assessments` is now the space's. */
assessments = LMSSpaceStore.scope('assessment', (window.LMSAssessmentStore
  ? LMSAssessmentStore.init(window.LMS_ASSESSMENT_SEED).apply()
  : (window.LMS_ASSESSMENT_SEED || [])).map(a => ({ ...a })));
seedAssessmentFolders();
renderFolderFilter();

/* DOM-76 · what a saved view means on ASM-01. */
LMSViews.init({
  key: 'lms.views.asm01.v1',
  resetLabel: 'See all assessments',
  capture: () => ({
    folderId: selectedFolderId, search: searchTerm,
    filters: activeFilters, sortKey, sortDir,
    density, hiddenCols: [...hiddenCols], pageSize,
  }),
  apply: v => {
    selectedFolderId = v.folderId ?? null;
    searchTerm       = v.search || '';
    activeFilters    = { ...emptyFilters(), ...(v.filters || {}) };
    sortKey          = v.sortKey ?? null;
    sortDir          = v.sortDir || 'asc';
    density          = v.density || 'comfort';
    hiddenCols       = new Set(v.hiddenCols || []);
    pageSize         = v.pageSize || 25;
    currentPage      = 1;
    $('searchInput').value = searchTerm;
    $('searchClear').hidden = !searchTerm;
    if (searchTerm) { setSearchOpen(true); }
    $('pgSize').value = String(pageSize);
    syncFilterBadge(); renderSettings(); renderFolderFilter(); renderTable();
  },
});

/* Arriving from another module's cross-link: `?q=` prefills the search so the
   row you were sent here for is the row you land on. */
(function applyIncomingQuery() {
  const q = new URLSearchParams(location.search).get('q');
  if (!q) { return; }
  searchTerm = q;
  $('searchInput').value = q;
  $('searchClear').hidden = false;
  setSearchOpen(true);
})();

renderTable();

/* The empty state's two actions (2026-10-06). `add` is the toolbar button's own
   action — the same one route in, not a second shorter list (it was a shared
   menu anchored to itself until the menu went on 2026-11-11) — and `clear`
   undoes exactly what put the reader in the no-match state. 🚩 Delegated on `document`: the empty state is inserted and
   removed as the list fills and empties, so a listener bound to its buttons
   would die with the first render that had rows. */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-le-act]');
  if (!b) { return; }
  if (b.dataset.leAct === 'add') {
    e.stopPropagation();
    newAssessment();
    return;
  }
  searchTerm = '';
  const si = document.getElementById('searchInput'); if (si) { si.value = ''; }
  const sc = document.getElementById('searchClear'); if (sc) { sc.hidden = true; }
  FACETS.forEach(f => { activeFilters[f.key] = []; });
  selectedFolderId = null;
  renderTable();
});


/* `GLB-55` · does this assessment hold changes learners are not getting? The
   STORED record, because the listing is not an editor — `DOM-147.storedChanges`
   is the same question `ASM-02.C`'s discard asks. */
function asmChangeMark(a) {
  if (!window.LMSChangeMark || !window.LMSAssessmentAuthoring
      || !LMSAssessmentAuthoring.storedChanges) { return ''; }
  const rec = (window.LMSAssessmentStore && LMSAssessmentStore.get(a.id)) || a;
  let pending = false;
  try { pending = LMSAssessmentAuthoring.storedChanges(rec).length > 0; } catch (e) { pending = false; }
  return LMSChangeMark.html({ unpublished: pending });
}
