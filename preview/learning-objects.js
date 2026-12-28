/* =============================================================================
   OBJ-01 · Learning Objects repository
   -----------------------------------------------------------------------------
   Rows come from `_objects.seed.js`, exported straight out of LMS Data/lms.db,
   so the preview and the database cannot disagree about the seed.

   Table furniture (sticky action rail, pagination, bulk strip, sort, tooltips,
   overlay placement) is the same set course-listing uses, styled from the shared
   lms-preview.css.
   ============================================================================= */

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s)
  .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---- Display labels, format marks and the preview stage --------------------
   All of it now lives in `DOM-98` (`lms-lo-preview.js`), because `CRS-03` renders
   the same object the same way. Aliased rather than re-exported so the ~50 call
   sites below read unchanged — the names are the page's, the implementation is
   the component's. */
const TYPE_LABEL   = LMSLoPreview.TYPE_LABEL;
const FORMAT_LABEL = LMSLoPreview.FORMAT_LABEL;
const STATUS_META  = LMSLoPreview.STATUS_META;
const typeIcon     = LMSLoPreview.typeIcon;
const formatKeyFor = LMSLoPreview.formatKeyFor;
const formatIcon   = LMSLoPreview.formatIcon;
const durationLabel = LMSLoPreview.durationLabel;
const isEstimatedDuration = LMSLoPreview.isEstimatedDuration;
const packageBytesFor = LMSLoPreview.packageBytesFor;

/* =============================================================================
   THE COLUMNS (owner call 2026-10-28, the whole list restated)
   -----------------------------------------------------------------------------
   *"Learning object table will have these columns — Name · Type · Status ·
   Duration · Courses used in · Version · Views · Last modified · Modified by ·
   Created on · Created by. Actions column will remain as it is now"*, then
   *"we have to add one more secondary status column … Working status"*.

   🚩 SIX COLUMNS CAME OUT: Category, Source, Credits, Skills, Language, Owner.
   None of them is lost as a FACT — Category, Source, Skills and Language are
   all still filterable from `FACETS`, Credits and the rest are all on `OBJ-06`'s
   preview panel and in `OBJ-02`, and `Owner` is answered better by the two
   columns that replaced it (*Created by* names the author, *Modified by* names
   whoever touched it last; `owner` was one field standing in for both). The
   column SETTINGS panel lists `COLUMNS`, so a removed column is removed from
   there too — this is the table's shape, not a default an admin can restore.

   🚩 AMENDED 2026-11-02 — *Views* and *Modified by* are OUT (*"remove modified
   by column for LOs"*, *"remove views column"*). The list above is left as the
   owner stated it on 10-28 rather than quietly edited, because what changed is
   a later call and not a misreading of that one; see `COLUMNS` for which facts
   survive their columns.

   🚩 WORKING STATUS IS THE SECOND STATUS COLUMN, and the pair is the point:
   *Status* is what learners are getting (Draft · Published · Unpublished ·
   Archived) and *Working status* is what is sitting on top of it and is not
   live yet. They were one cell until today — `GLB-45`'s mark rode beside the
   status badge — which is why that note is gone from `case 'status'`.
   ============================================================================= */
const COLUMNS = [
  { key: 'select',       label: '',                  width: 48,  sortable: false },
  /* `DOM-91`'s chevron column (2026-11-24, owner call: *"this is not the
     correct nested table sds pattern, we already used it in ILT table view, i
     want to use that here"*). 44px, the width `ILT-01` gives it, so the nested
     block's 92px inset (48 + 44) starts it under the Name column here as it
     does there. Not in the settings panel: a column you could hide would hide
     the only control that opens the fold. */
  /* 🚩 SHELVED 2026-11-25 with the rest of the version fold (owner call: *"we
     will not be doing this nested table for versions as of now so lets comment
     this part"*). Uncomment this line and set `VERSION_FOLD_ON` to restore it.
  { key: 'expand',       label: '',                  width: 44,  sortable: false },
  */
  /* 🚩 *Name*, not *Learning Object*. The table is the learning objects, so the
     old header named the ROW rather than the cell, and it was the only column
     that did. `mergedMode` still overwrites this label with *Content* — see
     `renderTable` — which is the one case where the row's kind is genuinely in
     question. */
  /* THE ORDER IS THE OWNER'S, 2026-11-12: *"Name · Type · Status · courses used
     in · version · working status · Duration · created by · created on · Last
     modified by"*, given in the same sitting as `ASM-01`'s and `ILT-01`'s.
     -----------------------------------------------------------------------
     The three listings now share a shape — **what it IS · where it is filed ·
     what it costs a learner · who touched it** — and differ only in the middle
     band, which is the band that is genuinely different per kind. The first two
     columns and the last three are identical on all three, so an admin moving
     between tabs reads the same table with a different subject. */
  { key: 'title',        label: 'Name',              width: 300 },
  /* 🚩 STATUS BEFORE TYPE (owner call 2026-11-12: *"interchange positions of
     Type and status"*, a minute after the order above). It settles the shape
     across all three listings rather than tuning one: `ASM-01` and `ILT-01`
     both got Status second in the same sitting, and this was the odd one out.
     It is also the better of the two orders on the merits — what a row IS
     barely changes and is half-visible in the title's icon already, while
     whether a learner can reach it is the thing an admin came to scan. */
  { key: 'status',       label: 'Status',            width: 140 },
  { key: 'type',         label: 'Type',              width: 150 },
  /* 🚩 *Courses used in* AND *Version* NOW SIT BETWEEN STATUS AND WORKING
     STATUS, which breaks a pairing this file argued for and is worth saying so
     plainly. The old note read: *Working status directly after Status, because
     it only means anything against it — "Published · Unpublished changes" is
     one sentence read across two cells, and a column between them would break
     it.* Two columns are between them now.
     The owner's order answers it rather than ignoring it: what a reader needs
     beside *Published* is first whether anything DEPENDS on it, and the version
     the dependants are on. *Unpublished changes* qualifies the status; *used in
     3 courses* is what makes the status matter. The sentence is a little
     further apart and the two cells still read together — they are four columns
     into a table nobody reads cell by cell. */
  { key: 'usedIn',       label: 'Courses used in',   width: 150 },
  /* BACK TO 100 (2026-11-25): the cell is the plain `vN` again now the version
     fold is shelved. It was 170 while it read *3 versions + 1 draft*; restore
     that width with the fold. */
  { key: 'version',      label: 'Version',           width: 100 },
  /* 🚩 *WORKING STATUS* IS OUT (owner call 2026-11-24: *"remove working
     status column"*), the same afternoon the version fold landed. The fact it
     carried is still on the row: *3 versions + 1 draft* in Version says there
     is a working copy, and unfolding shows it as the Draft row. `workingStatusOf`
     stays — the fold reads it. 🚩 What did NOT move anywhere: *Pending approval*
     and its nudge bell (`obj_101`, `obj_105`) had no other home in this table;
     §12.268. */
  { key: 'duration',     label: 'Duration',          width: 120 },
  /* 🚩 *VIEWS* AND *MODIFIED BY* STAY OUT, which is where the 2026-11-02 calls
     (*"remove modified by column for LOs"*, *"remove views column"*) left them.
     *Modified by* came back for one hour on 2026-11-12 and went again with the
     call below; the note those removals left behind — *the facts survive the
     columns… either column could come back by re-adding one line* — held in
     both directions, which is the whole payoff of having removed the COLUMNS
     and not the fields.
     The three history columns run oldest fact to newest: who started it, when
     it started, when it last changed. 🚩 THAT REVERSES THE 2026-10-28 ORDER
     (*what happened last, when it started, who started it*); the owner's order
     is the same on all three listings, and left-to-right chronology is the
     easier of the two to read across a row. */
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
  { key: 'createdBy',    label: 'Created by',    width: 190 },
  { key: 'createdAt',    label: 'Created on',        width: 150 },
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
  { key: 'lastModified', label: 'Last modified on',  width: 170 },
];

let objects = [];

/* =============================================================================
   SCOPED TO A SPACE — `?space=` (owner call 2026-09-09)
   -----------------------------------------------------------------------------
   `SPC-01` made the content library a set of spaces, and this page is what a
   space's **Learning Objects** tab shows. Opened without a space it is the whole
   library, exactly as before.

   ONE WRAPPER, not a filter at five call sites. `objects = LMSObjectStore.all()`
   appears five times in this file — after an upload, after a store event, at
   boot — and a scope applied at four of them is a page that silently widens the
   moment someone adds the fifth. Everything inside this page (the drive model,
   folders, search, bulk actions, `DOM-129`) is untouched: it reads `objects`,
   and `objects` is now the space's.
   ============================================================================= */
function storeObjects() {
  const all = LMSObjectStore.all();
  const space = window.LMSSpaceStore && LMSSpaceStore.current();
  if (!space) { return all; }
  const mine = all.filter(o => LMSSpaceStore.holds(space, 'object', o.id));
  /* In a merged space this table is the space's CONTENT, not its objects — see
     `mergedMode`. The two foreign kinds are appended here, at the one wrapper
     every read already goes through, for exactly the reason the comment above
     gives for the scope itself: a rule applied at four of five call sites is a
     page that silently drops them the moment someone adds the fifth. */
  /* 🚩 AN ARCHIVED SPACE ARCHIVES WHAT IS IN IT (owner call 2026-10-28), and it
     is applied HERE for the same reason the scope is — this is the one wrapper
     every read goes through, and a derivation applied at four of five call
     sites is a table that disagrees with itself depending on which action last
     repainted it. `LMSObjectStore.all()` hands back fresh shapes on every call,
     so the records the store keeps are never touched. See `archiveInherit`. */
  const inherit = list => LMSSpaceStore.archiveInherit(list, space);
  if (!LMSSpaceStore.mergesContent(space)) { return inherit(mine); }
  /* The merged kinds are in the space too, so they inherit with it. */
  return inherit(mine.concat(mergedContentRows(space)));
}

/* =============================================================================
   THE MERGED CONTENT MODEL — one tab for objects, assessments and ILTs
   `OBJ-01` in a space `GLB-32.mergesContent` names (owner call 2026-10-21)
   -----------------------------------------------------------------------------
   *"considering Learning objects, Assessments & ILTs under one umbrella of
   content, so courses and content becomes the tabs… only for 'Compliance and
   Risk' space just for demo purpose. Other spaces remain as they are."*

   🚩 AN ADAPTER, NOT A SECOND TABLE. An assessment and an ILT event are turned
   into records shaped like a learning object and handed to the table that
   already exists — so the columns, the sort, the search, the filters, the
   pagination, the density switch and the settings gear all work on them without
   knowing they are there. The alternative was a third listing implementation
   that has to be kept in step with this one for a demo, which is how two tables
   end up disagreeing about what a status chip looks like.

   🚩 WHAT THE ADAPTER OWES THE TABLE is every field a cell renderer or a sort
   comparator reads — `objectType`, `status`, `provider`, `skills`, `languages`,
   `owner`, `lastModified`, `durationMinutes`, `credits`, `versionNo`,
   `folderId`. A missing one is not a blank cell; `cell()` and `sortVal` index
   some of these without a guard, so an absent field throws inside the render
   and the whole table stops repainting. They are therefore filled explicitly,
   with `null` where the kind genuinely has no answer, rather than left to
   `undefined`.

   🚩 `__kind` IS THE MARKER and `id` stays the record's own. Everything that
   acts on a row — edit, the kebab, bulk — reads `__kind` to decide what it is
   looking at, and anything that cannot answer for a foreign kind refuses by
   name rather than guessing. A synthetic id would have broken the one thing
   that must keep working: `LMSSpaceStore.holds` and the stores keying off it.
   ============================================================================= */
const mergedMode = () => !!(window.LMSSpaceStore && LMSSpaceStore.mergesContent());

/* ONE resolver for the Type column and its sort. `CONTENT_KIND` first, because
   an assessment's `objectType` is not in `DOM-98`'s map and never should be. */
const contentTypeLabel = o => (CONTENT_KIND[o.__kind] || {}).label
  || TYPE_LABEL[o.objectType] || o.objectType || '—';

/* The two kinds this table does not natively hold. `label` is what the Type
   column prints — the same words `GLB-36` already uses in a course outline, so
   a row reads the same in both places. `editor` is where the pencil goes. */
const CONTENT_KIND = {
  assessment: {
    label: 'Assessment',
    editor: id => `assessment-builder-v2.html?id=${encodeURIComponent(id)}`,
  },
  ilt: {
    label: 'Instructor-led',
    editor: id => `ilt-event.html?id=${encodeURIComponent(id)}`,
  },
};

/* =============================================================================
   THE ASSESSMENT STATUS VOCABULARY, TRANSLATED (2026-11-02)
   -----------------------------------------------------------------------------
   🚩 THIS WAS A DEAD TABLE, not a wrong badge. An assessment's third status is
   keyed `retired` where an object's is `archived` — same label (*Archived*),
   same tone (warning), different key, because `ASM-01` named it before this
   table existed. The adapter passed `a.status` through untranslated, so a
   `retired` assessment reached `STATUS_META[o.status].tone` — which this page
   indexes WITHOUT a guard, by design (see the note above on what the adapter
   owes the table) — and the undefined read threw inside the render. The whole
   table stopped repainting: 0 records under a Content tab counting 13.

   🚩 IT HID BEHIND THE DEMO'S SEED. The merged model ran on `spc_002` alone
   from 2026-10-21, and all four of that space's assessments are `published`.
   `spc_001` holds `asm_013`, which is retired — so the bug was one space away
   the whole time and surfaced the moment the model went tenant-wide.

   `GLB-32.ARCHIVED_AS` already encodes this same pair in the other direction
   (*which word does each kind use for archived*); this is its inverse, kept
   here because it is the ADAPTER's job to hand the table a record the table can
   read, and a translation table in the store would be a second place to teach
   the next kind. Anything unrecognised falls to `draft` rather than through —
   a row wearing the wrong badge is recoverable, a row that kills the render is
   not. */
/* 🚩 `GLB-47` OWNS THE PAIR NOW (2026-11-04). The adapter needed the outward
   translation from the day it was written; the row kebab's lifecycle verbs need
   the INWARD one — *Archive* on an assessment row has to store `retired`, not
   the `archived` this table prints. Two copies going opposite ways in one file
   is two places to teach the next status, so both live on the actions module
   and this is the local name for the one the adapter reads. */
const ASSESSMENT_STATUS_AS_OBJECT = window.LMSAssessmentActions
  ? LMSAssessmentActions.AS_OBJECT
  : { draft: 'draft', published: 'published', retired: 'archived' };

/* 🚩 THROUGH `GLB-21`, NOT THE SEED ARRAY (2026-11-04). This read `LMS_ASSESSMENT_SEED`
   directly, which was correct while the only thing this table did with an
   assessment was DRAW it. The row kebab now publishes, archives, clones and
   deletes them, and every one of those writes to the store — so a table reading
   the seed would repaint with the row exactly as it was and the admin would see
   their own action do nothing. `apply()` is seed + overrides, the same list
   `ASM-01` renders, so the two pages agree about a record either of them
   changed. Falls back to the raw seed for a page that has not loaded the store. */
if (window.LMSAssessmentStore) { LMSAssessmentStore.init(window.LMS_ASSESSMENT_SEED); }
const assessmentRecords = () => (window.LMSAssessmentStore
  ? LMSAssessmentStore.apply()
  : (window.LMS_ASSESSMENT_SEED || []));

function mergedContentRows(space) {
  const rows = [];
  assessmentRecords().forEach(a => {
    if (!LMSSpaceStore.holds(space, 'assessment', a.id)) { return; }
    rows.push({
      __kind: 'assessment',
      id: a.id, title: a.title, objectType: 'assessment', code: a.code || null,
      status: ASSESSMENT_STATUS_AS_OBJECT[a.status] || 'draft',
      folderId: a.folderId || null,
      /* An assessment is written in-house by definition — there is no vendor to
         name, and an empty Source cell would read as a missing value rather
         than as a question that does not apply to this kind. */
      provider: 'Internal', sourceKind: 'file',
      /* The TIME LIMIT is the nearest true thing to a duration, and an
         assessment without one genuinely has no answer — it is however long the
         learner takes. `null`, so the cell prints its own dash. */
      durationMinutes: a.timeLimitMinutes || null,
      credits: null,
      skills: (a.verifiedSkills || []).map(x => x.name),
      languages: ['English'],
      versionNo: a.versionNo || 1,
      viewCount: a.learnersAttempted || 0,
      usedInCount: (a.attachments || []).length,
      owner: a.owner || null, lastModified: a.lastModified || null,
      /* 🚩 THE AUTHORSHIP TRIO, honestly (2026-10-28). An assessment record has
         an `owner` and a `lastModified` and nothing else, so *Created by* takes
         the author it does have and *Modified by* takes the same person — the
         same reading `lms-object-store`'s `shape()` applies to a record with no
         history. `createdAt` has NO source on this model and is left null, so
         the cell prints the table's own dash rather than repeating the
         modified date under a different heading. */
      createdAt: null, createdBy: a.owner || null, modifiedBy: a.owner || null,
      thumbnailUrl: null, selected: false,
    });
  });
  (window.LMS_ILT_EVENTS || []).forEach(ev => {
    if (!LMSSpaceStore.holds(space, 'ilt', ev.id)) { return; }
    rows.push({
      __kind: 'ilt',
      id: ev.id, title: ev.name, objectType: 'ilt', code: ev.code || null,
      /* 🚩 AN ILT EVENT HAS NO STATUS FIELD — its SITTINGS do. The event is the
         offering and it exists or it does not, so it is drawn as published
         rather than given a fourth status this model does not have. Recorded
         because a status column that invents a value is worse than one that
         omits it, and this one is an assumption. */
      status: 'published',
      folderId: ev.folderId || null,
      provider: ev.provider || 'Internal', sourceKind: 'file',
      /* Duration lives on the sitting, not the offering — two batches of the
         same event can run to different lengths. */
      durationMinutes: null, credits: null,
      skills: ev.skills || [],
      languages: ['English'],
      versionNo: 1, viewCount: 0,
      usedInCount: 0, owner: null, lastModified: null,
      /* An ILT event has INSTRUCTORS, which is a different fact and a different
         column, and no modification history at all — all four cells print the
         dash rather than inventing a person. */
      createdAt: null, createdBy: null, modifiedBy: null,
      thumbnailUrl: null, selected: false,
    });
  });
  return rows;
}

/* The table-level segmented control's state. `all` is the default and the only
   value in an unmerged space, where the control is not drawn at all. */
let contentSeg = 'all';

/* The segments, and their counts. `all` counts everything the space holds;
   the other two count their own kind — so the control doubles as the breakdown
   the three separate tabs used to give, which is the one thing merging them
   would otherwise have taken away. Counted off `objects` (the space's content,
   post-scope) rather than the seeds, so a row created this session is in it. */
const CONTENT_SEGMENTS = [
  { key: 'all',        label: 'All',         count: () => objects.length },
  { key: 'assessment', label: 'Assessments', count: () => objects.filter(o => o.__kind === 'assessment').length },
  { key: 'ilt',        label: 'ILTs',        count: () => objects.filter(o => o.__kind === 'ilt').length },
];

function renderContentSeg() {
  const el = $('contentSeg');
  if (!el) { return; }
  if (!mergedMode()) { el.innerHTML = ''; return; }
  el.innerHTML = `
    <div class="sds-segmented" role="tablist" aria-label="Filter content by kind">
      ${CONTENT_SEGMENTS.map(seg => {
        const on = seg.key === contentSeg;
        const n = seg.count();
        return `<button class="sds-segmented__item${on ? ' is-active' : ''}" role="tab" type="button"
                  aria-selected="${on}" data-content-seg="${seg.key}">${esc(seg.label)}${
                  n ? `<span class="sds-segmented__badge">${n}</span>` : ''}</button>`;
      }).join('')}
    </div>`;
}

document.addEventListener('click', e => {
  const seg = e.target.closest('[data-content-seg]');
  if (!seg) { return; }
  const key = seg.dataset.contentSeg;
  if (key === contentSeg) { return; }
  contentSeg = key;
  /* Back to page one: staying on page 3 of a list that just became four rows
     long shows an empty table and reads as the filter having broken. */
  currentPage = 1;
  clearSelection();
  renderTable();
});
/* 25, not 10 (owner call 2026-09-09). Ten rows left most of the page empty
   below the table — the listing looked like it had run out rather than paged. */
let currentPage = 1, pageSize = 25;
let sortKey = null, sortDir = 'asc';
let searchTerm = '';
let selectedType = null;
/* `views` came ON by owner call 2026-09-02 — one of the two numbers saying
   whether a piece of content earns its place, beside Used In. It left the table
   entirely on 2026-11-02; the note stays because it is the history of this SET,
   and because *Courses used in* still carries that argument on its own.
   `credits` stayed off because most objects have none, so the column was a file
   of dashes for the pages that do not use CPD.

   `skills` OFF by owner call 2026-09-24 (*"hide skills column for objects"*).
   HIDDEN, not removed, and this is the mechanism that means it: the column stays
   in `COLUMNS` with its width, its cell renderer and its sort, the settings gear
   still offers it, and turning it back on is one entry out of this set. Nothing
   about the skills THEMSELVES changes — they are still required to publish
   (`L2`), still shown on the record, still what the object is tagged with. What
   is off is one column of a fifteen-column table, most of whose rows read
   *Untagged* at this stage of the seed. */
/* 🚩 EMPTY SINCE 2026-10-28. It held `credits` and `skills`, both of which were
   COLUMNS that could be switched on from the settings gear; the owner's restated
   column list drops them from the table entirely, so there is nothing left that
   is available-but-off. Kept as a mechanism rather than torn out — the gear
   still hides and shows every column, and a set that starts empty is what
   *everything on by default* means. */
let hiddenCols = new Set();
let pendingDeleteIds = [];

/* ---- Derived ------------------------------------------------------------- */

/* =============================================================================
   Drive model  ·  `OBJ-01` browses, it does not filter
   -----------------------------------------------------------------------------
   Owner call 2026-08-31: work like Drive, Dropbox and OneDrive. Folders are ROWS
   in the same table as the objects, and `DOM-92`'s tree panel is gone — a tree
   beside a list draws the same hierarchy twice and lets you be in two places at
   once.

   So `selectedFolderId` changed meaning. It used to be a FILTER: pick Compliance
   and see every object in Compliance *and everything beneath it*. It is now a
   LOCATION: you are inside Compliance and you see what is directly in it,
   folders first. Same variable, kept because `DOM-78`, the folder cell editor and
   the saved views all already read it; the comment is here because the change is
   invisible at the call sites.

   Search is the one place the old behaviour survives, and deliberately: while
   there is a term, the list flattens across the current folder's whole subtree.
   A search that only saw the folder you happen to be standing in would miss the
   thing you know is filed somewhere below.

   **Folders are searched too** (owner call 2026-09-02). They used to drop out of
   the results entirely, on the reasoning that you search for an item and not for
   a place — but a folder IS one of the things on this list, every file browser
   returns them, and typing a folder's name and getting nothing back reads as the
   folder having been deleted. Matching folders are drawn from the same subtree
   scope the objects use, and carry their location the same way.
   ============================================================================= */
const searching = () => !!searchTerm.trim();

/**
 * Folders directly inside the current location — or, while searching, every
 * folder beneath it whose NAME matches, wherever it sits in the subtree.
 *
 * Name only: a folder has no provider, no skills and no body to match on, so the
 * wider haystack the objects use has nothing to read here.
 */
/* =============================================================================
   FOLDERS ARE HIDDEN — one switch, temporary (owner call 2026-09-09)
   -----------------------------------------------------------------------------
   *"hide folders for now from these tables, we will bring them back again
   later."* So this is a SWITCH, not a deletion: `GLB-28`'s tree, the folder
   columns, the move/rename/access actions and every seeded `folderId` are all
   still here and still correct. Flip this to `true` and the folder rows come
   back exactly as they were.

   FLATTENING IS PART OF IT, and is the half that is easy to miss. Hiding the
   rows alone would be a data-loss bug: 36 of the 46 objects in this listing live
   inside a folder, and with no folder row to open there is no way to reach them
   — the table would show ten records and the space card beside it would claim
   forty-six. So while folders are hidden, `selectedFolderId` scoping is ignored
   and the listing is flat: every object, wherever it is filed.

   The folder breadcrumb, the download-this-folder button and the folder kebab
   are already conditional on `selectedFolderId`, which can no longer become
   anything but null — so they disappear on their own rather than by a second
   rule that would have to be unwound later.
   ============================================================================= */
const SHOW_FOLDERS = false;

function visibleFolders() {
  if (!SHOW_FOLDERS) { return []; }
  if (!window.LMSFolders) { return []; }
  const term = searchTerm.trim().toLowerCase();
  const byName = (a, b) => a.name.localeCompare(b.name);
  /* Tagged, not wrapped: the row renderer needs to tell the two apart and a
     wrapper would break every column function that reads `f.name` directly. */
  const tag = f => Object.assign(f, { __folder: true });

  if (!term) {
    return (loFolders || [])
      .filter(f => (f.parentId || null) === (selectedFolderId || null))
      .sort(byName).map(tag);
  }
  /* `subtreeIds` includes the folder you are standing in, which is not a result:
     it is the place you are searching from. */
  const scope = selectedFolderId ? LMSFolders.subtreeIds(selectedFolderId) : null;
  return (loFolders || [])
    .filter(f => f.id !== selectedFolderId)
    .filter(f => !scope || scope.has(f.id))
    .filter(f => f.name.toLowerCase().includes(term))
    .sort(byName).map(tag);
}

function visibleObjects() {
  const term = searchTerm.trim().toLowerCase();
  /* Directly in this folder when browsing; anywhere beneath it when searching. */
  const scope = SHOW_FOLDERS && selectedFolderId ? LMSFolders.subtreeIds(selectedFolderId) : null;
  return objects.filter(o => {
    /* The table-level segmented control (owner call 2026-10-21). `all` passes
       everything; the other two narrow to one kind. 🚩 There is deliberately no
       *Learning objects* segment — the owner's set is All · Assessments · ILTs,
       so the objects are reachable only through All. Noted rather than added:
       the asymmetry is the brief, not an omission. */
    if (contentSeg !== 'all' && o.__kind !== contentSeg) { return false; }
    if (selectedType && o.objectType !== selectedType) { return false; }
    /* FLAT while folders are hidden — see `SHOW_FOLDERS`. Without this the 36
       filed objects would be unreachable, not merely unfiled. */
    if (!SHOW_FOLDERS) { /* no folder scoping at all */ }
    else if (term) {
      if (scope && !scope.has(o.folderId)) { return false; }
    } else if ((o.folderId || null) !== (selectedFolderId || null)) {
      return false;
    }
    if (term) {
      const hay = [o.title, o.provider, ...(o.skills || [])].join(' ').toLowerCase();
      if (!hay.includes(term)) { return false; }
    }
    if (!matchesFilters(o, activeFilters)) { return false; }
    return true;
  });
}

/* Folders first, always — the one ordering rule every file browser shares, and
   the reason sorting a column never mixes them back in. They are sorted BY the
   active column within their own block, though: clicking Owner and having the
   folders stay stubbornly alphabetical reads as the sort half-working. */
function sortFolders(list) {
  if (!sortKey) { return list; }
  const dir = sortDir === 'asc' ? 1 : -1;
  const val = f => {
    switch (sortKey) {
      case 'title':        return f.name.toLowerCase();
      case 'owner':        return f.owner ? f.owner.name.toLowerCase() : '';
      case 'lastModified': return new Date(folderModified(f) || 0).getTime();
      /* A folder has no duration and no credits (owner call 2026-09-04). The
         rolled-up total read as a property of the folder, which it is not — it is
         a property of whatever happens to be filed in it today, and it changes
         when an object moves without the folder changing at all. Sorting falls
         back to the name, the same as every other column a folder cannot
         answer. */
      case 'credits':
      /* A column a folder cannot answer leaves the block in name order rather
         than in whatever order the array happened to be in. */
      default:             return f.name.toLowerCase();
    }
  };
  return [...list].sort((a, b) => {
    const av = val(a), bv = val(b);
    return av < bv ? -dir : av > bv ? dir : 0;
  });
}

const visibleRows = () => sortFolders(visibleFolders()).concat(applySort(visibleObjects()));

function totalRows() { return visibleRows().length; }
function pagedRows() {
  const start = (currentPage - 1) * pageSize;
  return visibleRows().slice(start, start + pageSize);
}

/* `LMSFolders.MAX_DEPTH` levels of nesting, so the deepest folder that can still
   hold a folder is one above the cap. Inside that one the New Folder button is
   gone, not disabled: there is nothing the admin could do to make it work. */
function canCreateFolderHere() {
  if (!selectedFolderId || !window.LMSFolders) { return true; }
  const f = LMSFolders.byId(selectedFolderId);
  return !f || (f.depth + 1) < LMSFolders.MAX_DEPTH;
}

function folderPath(id) {
  const out = [];
  let cur = id ? LMSFolders.byId(id) : null;
  while (cur) { out.unshift(cur); cur = cur.parentId ? LMSFolders.byId(cur.parentId) : null; }
  return out;
}

/** How many objects are filed in a folder or anywhere beneath it. */
function folderItemCount(id) {
  const ids = LMSFolders.subtreeIds(id);
  return objects.filter(o => ids.has(o.folderId)).length
       + (loFolders || []).filter(f => f.parentId === id).length;
}

function enterFolder(id) {
  selectedFolderId = id || null;
  currentPage = 1;
  /* A search is about a place. Walking into a different place ends it, rather than
     silently re-scoping a query the admin typed for somewhere else. */
  searchTerm = '';
  $('searchInput').value = '';
  $('searchClear').hidden = true;
  clearSelection();
  renderCrumbs();
  renderTable();
}

/**
 * The toolbar's folder-download button, which lives in the slot `DOM-76`'s
 * hidden Saved views button used to hold (owner call 2026-09-02).
 *
 * Visible only inside a folder, because outside one there is no folder to
 * download and a button whose meaning depends on where you are should not be
 * present where it has none. It runs `downloadFolder()` — the SAME export the
 * folder row's kebab runs, not a second one — surfaced where the admin actually
 * is: from inside a folder you cannot see its own row, so the kebab route is
 * unreachable at exactly the moment the action makes most sense. That is the same
 * gap the crumb kebab was added to close.
 */
function syncFolderTools() {
  const f = selectedFolderId && window.LMSFolders ? LMSFolders.byId(selectedFolderId) : null;
  const dl = $('dlFolderBtn');
  if (dl) {
    dl.hidden = !f;
    if (f) {
      dl.setAttribute('data-tooltip', `Download “${f.name}”`);
      dl.setAttribute('aria-label', `Download “${f.name}”`);
    }
  }
  const kb = $('folderKebabBtn');
  if (kb) {
    kb.hidden = !f;
    if (f) {
      kb.title = `Actions for “${f.name}”`;
      kb.setAttribute('aria-label', `Actions for “${f.name}”`);
    }
  }
}

/* Which folder is being renamed in place, if any. ONE variable for both hosts —
   the crumb and the table row — because a folder cannot be in both at once: the
   crumb's last item is the folder you are inside, and the rows are its children.
   One at a time either way, for the reason `DOM-97` gives: two open editors are
   two drafts and no way to tell which the Enter key belongs to. */
let renamingFolderId = null;
/* 🚩 NO `renamingObjectId`, NO `refilingObjectId` (owner call 2026-10-26:
   *"remove this inline edit feature for LO name and category from this table.
   User will edit the name by going into edit mode only"*). A learning object's
   NAME and CATEGORY are edited in `OBJ-02`, which is the surface that validates
   them against everything else on the record. The folder editor below is
   untouched — a folder has no editor to send anybody to, so its pencil IS the
   edit mode. */

/**
 * The inline folder-name editor, ONE builder for both hosts.
 *
 * Extracted 2026-09-02 when the table row gained the same pencil the crumb has.
 * It was flagged as debt the moment the crumb made it the second copy on this
 * page; a third would have been three places for one interaction to drift in —
 * which of them trims, which blocks a clash, which honours Escape.
 */
const folderRenameHtml = (name, label) => `
  <span class="lo-rename">
    ${/* The three controls are their own NOWRAP line. `flex-wrap` on the outer
         box is only there so the hint can drop underneath — with the input, ✓ and
         ✕ on that same wrapping line the browser wraps instead of shrinking the
         input, which put ✕ on a second row inside the table's ~265px title
         column. Nowrap forces the shrink; the input's `min-width: 0` allows it. */''}
    <span class="lo-rename__line">
      <input class="sds-input lo-rename__input" type="text" data-frn-input
             value="${esc(name)}" aria-label="${esc(label || 'Folder name')}" autocomplete="off">
      <button type="button" class="lo-rename__icon lo-rename__icon--ok" data-frn-ok
              aria-label="Save name" data-tooltip="Save">${CRUMB_ICON.check}</button>
      <button type="button" class="lo-rename__icon" data-frn-cancel
              aria-label="Cancel rename" data-tooltip="Cancel">${CRUMB_ICON.close}</button>
    </span>
    <span class="lo-rename__hint" data-frn-hint></span>
  </span>`;

/** The hover pencil that opens it — same affordance in the crumb and in a row. */
const folderRenameBtn = f => `
  <button type="button" class="lo-rename__pencil" data-frn-start="${esc(f.id)}"
          aria-label="Rename ${esc(f.name)}" data-tooltip="Rename">${CRUMB_ICON.pencil}</button>`;

const CRUMB_ICON = {
  pencil: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 12.5 9.5 18 20 6.5"/></svg>',
  close: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  kebab: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>',
};

/**
 * The crumb row: trail on the left, this folder's actions on the right.
 *
 * REPLACED the single kebab that used to ride the last crumb (owner call
 * 2026-09-02). That kebab held five items of three quite different kinds, and
 * hiding all three behind one glyph made the common one — renaming the folder you
 * are standing in — as expensive as the rare one. Now:
 *
 *   rename          a pencil beside the name, editing IN PLACE, the same gesture
 *                   `CRS-03.V2`'s section and object names use
 *   manage access   a secondary button at the right end, because it is the one
 *                   action here that is about who can see this and gets asked for
 *                   by name
 *   the rest        a kebab beside that button — move, delete
 *
 * Only on the LAST crumb and only when it is a real folder: from inside a folder
 * you cannot see its own row, so these are unreachable without it. Download is
 * NOT here any more — it is the toolbar button added the same day, and one action
 * offered twice in one view is the fault `DOM-97`'s empty state was fixed for.
 *
 * 🚩 Third inline rename in this codebase (`DOM-97` has two). Recorded as debt
 * rather than extracted mid-flight — see §15 — but the next one should be the
 * extraction, not a fourth copy.
 */
function renderCrumbs() {
  const path = folderPath(selectedFolderId);
  const here = path.length ? path[path.length - 1] : null;
  const editing = !!here && renamingFolderId === here.id;

  const crumb = (label, id, last) => last
    ? (id && editing
      ? folderRenameHtml(label)
      : `<span class="lo-crumbs__here" aria-current="page">${esc(label)}</span>`
        + (id ? folderRenameBtn({ id, name: label }) : ''))
    : `<button type="button" class="lo-crumbs__link" data-crumb="${id == null ? '' : esc(id)}">${esc(label)}</button>`;

  const sep = '<span class="lo-crumbs__sep" aria-hidden="true">/</span>';
  const parts = [crumb('All Objects', null, !path.length)]
    .concat(path.map((f, i) => crumb(f.name, f.id, i === path.length - 1)));

  $('loCrumbs').innerHTML = `
    <span class="lo-crumbs__trail">${parts.join(sep)}</span>
    ${here ? `
      <span class="lo-crumbs__acts">
        ${/* `.lap-btn--secondary`, the light secondary this codebase already uses
              on white surfaces. NOT `.cf-btn--inverse-secondary`, which is the ON-DARK
              one from the bulk strip and the page header — transparent with a
              white border and white text, so on this row it rendered as an
              invisible 129px button. Two classes a shade apart in name and
              nothing alike in use. */''}
        <button type="button" class="cf-btn cf-btn--secondary" data-crumb-access="${esc(here.id)}">
          Manage access
        </button>
      </span>` : ''}`;
  /* Nothing to show at the root: one crumb saying "All Objects" above a list of
     everything is a label pretending to be navigation. */
  $('loCrumbs').hidden = !path.length;
  /* Here rather than in `enterFolder`, because this function already runs on
     every folder-state change there is — walking in, walking out, a rename that
     changes the button's label, a delete that walks you up to the parent — and
     one call site cannot fall out of step with a fifth. */
  syncFolderTools();
}

/* The folder's name, or null when unfiled. Reads `LMSFolders` rather than the
   page's `loFolders` array so it is correct before the tree has been re-inited —
   the same source `folderCell` and the breadcrumb use. */
/* 🚩 `categoryRows()` DELETED 2026-10-26 — it existed to fill the Category
   cell's dropdown, and that dropdown went with the inline editors. Its note is
   kept where the rule still matters: a PICKER reads `tree()`, never
   `rowsFor('')`, because the latter hides anything under a collapsed parent and
   a destination you cannot see is still a destination (`GLB-29`). */

function categoryName(id) {
  if (!id || !window.LMSFolders) { return null; }
  const f = LMSFolders.byId(id);
  return f ? f.name : null;
}

function sortValue(o, key) {
  switch (key) {
    case 'title':        return o.title.toLowerCase();
    /* 🚩 GUARDED. This indexed `TYPE_LABEL` directly and threw on the first
       assessment row — inside the sort, so the table stopped rendering
       entirely rather than mis-sorting one column. The two merged kinds are
       not in that map by design (it is `DOM-98`'s, shared with every type
       picker in the product), so `CONTENT_KIND` answers for them. */
    case 'type':         return contentTypeLabel(o).toLowerCase();
    // Draft → Unpublished → Published reads as a lifecycle, not alphabetical.
    case 'status':       return ['draft', 'unpublished', 'published', 'archived'].indexOf(o.status);
    /* 🚩 RANKED BY HOW MUCH IS OUTSTANDING, not alphabetically — nothing (0),
       then edits this admin can publish themselves (1), then edits waiting on
       somebody else (2). Sorting descending therefore puts *what needs
       attention* at the top, which is the only reason anybody sorts this
       column. Alphabetical would file *Pending approval* above *Unpublished
       changes* for no reason a reader could name. */
    case 'workingStatus': return workingStatusOf(o).rank;
    case 'duration':     return o.durationMinutes ?? -1;
    case 'version':      return versionOf(o) ?? -1;
    case 'usedIn':       return usedInCount(o);
    case 'lastModified': return new Date(o.lastModified).getTime();
    case 'createdAt':    return o.createdAt ? new Date(o.createdAt).getTime() : 0;
    /* 🚩 GUARDED, BOTH OF THEM. The merged table holds assessment and ILT rows,
       and `mergedContentRows` has no author for an ILT event — an unguarded read
       here throws INSIDE the sort, which takes the whole table down rather than
       mis-ordering one column. `modifiedBy` shares the guard again, its column
       having come back on 2026-11-12. */
    case 'createdBy':    return o.createdBy ? o.createdBy.name.toLowerCase() : '';
    case 'modifiedBy':   return o.modifiedBy ? o.modifiedBy.name.toLowerCase() : '';
    default:             return '';
  }
}

function applySort(list) {
  if (!sortKey) { return list; }
  const dir = sortDir === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    const av = sortValue(a, sortKey), bv = sortValue(b, sortKey);
    return av < bv ? -dir : av > bv ? dir : 0;
  });
}

const visibleColumns = () => COLUMNS.filter(c => !hiddenCols.has(c.key));
const totalPages = () => Math.max(1, Math.ceil(visibleObjects().length / pageSize));
function pagedObjects() {
  const start = (currentPage - 1) * pageSize;
  return applySort(visibleObjects()).slice(start, start + pageSize);
}


/* ---- Content-aware column width ------------------------------------------
 * The table is width-driven: `table-layout: fixed`, explicit <col> widths, and
 * a scroll region sized from their sum. A CSS-auto column would break that, so
 * measure the widest value and set the width from data instead — clamped, with
 * truncation still in place for the extremes.
 * ------------------------------------------------------------------------ */
let _measureCtx = null;
function textWidth(text, font) {
  if (!_measureCtx) { _measureCtx = document.createElement('canvas').getContext('2d'); }
  _measureCtx.font = font || '300 12px DarwinSans, sans-serif';
  return _measureCtx.measureText(text).width;
}

/** Width the Skills column needs: widest first-pill + its "+N" + padding. */
function skillsColumnWidth() {
  const PILL_PAD = 16;      // .sds-pill horizontal padding
  const BADGE = 34;         // "+N" badge plus the gap before it
  const CELL_PAD = 24;      // td padding both sides
  let widest = 0;
  objects.forEach(o => {
    if (!o.skills.length) { return; }
    const w = textWidth(o.skills[0]) + PILL_PAD + (o.skills.length > 1 ? BADGE : 0);
    if (w > widest) { widest = w; }
  });
  // Clamped: never narrower than the header, never wide enough to dominate.
  return Math.round(Math.min(320, Math.max(180, widest + CELL_PAD)));
}

function syncContentWidths() {
  const col = COLUMNS.find(c => c.key === 'skills');
  if (col) { col.width = skillsColumnWidth(); }
}

/* ---- Cell renderers ------------------------------------------------------ */

function durationCell(o) {
  if (o.durationMinutes == null) { return '<span class="course-table__empty-cell">—</span>'; }
  const label = durationLabel(o.durationMinutes);
  if (!isEstimatedDuration(o)) { return label; }
  return `<span class="lo-duration" data-tooltip="Estimated time to complete — not measured from the file">
    <span class="lo-duration__approx" aria-hidden="true">~</span>${label}
    <span class="sds-sr-only">(estimated)</span></span>`;
}

/* =========================================================================
   A folder as a table row
   -------------------------------------------------------------------------
   Same columns, because it is the same table — a folder that broke the grid
   would read as an overlay rather than as a row you can sort past. Everything a
   folder does not have is an em dash, which is what every other unset cell on
   this page already shows.
   ========================================================================= */
/* The restriction lock moved to `DOM-122` (`LMSFolderAccess.lockHtml`) — the
   module that owns the rule it reports. `ASM-01` renders the same lock. */

const FOLDER_ICON = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h3.5l2 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>`;

/* =========================================================================
   What a folder knows about itself
   -------------------------------------------------------------------------
   Not every column is blank. A folder is a record with an owner and a date, and
   it can answer two questions its contents answer collectively — how much
   learning is in here, and how many credits.

   Everything that is genuinely about ONE object stays an em dash: Source, Status,
   Skills, Language, Version, Views and Used In are properties of a thing, not of
   a place, and filling them with a summary would invent a fact.
   ========================================================================= */

/** The later of the folder's own stamp and the newest object inside it — which is
 *  what every file browser means by a folder's "last modified". */
function folderModified(f) {
  const ids = LMSFolders.subtreeIds(f.id);
  const dates = objects.filter(o => ids.has(o.folderId)).map(o => o.lastModified).filter(Boolean);
  if (f.lastModified) { dates.push(f.lastModified); }
  return dates.length ? dates.sort().pop() : null;
}

/** Summed across the subtree, skipping objects whose duration is unknown. */
function folderTotals(f) {
  const ids = LMSFolders.subtreeIds(f.id);
  const inside = objects.filter(o => ids.has(o.folderId));
  let minutes = 0, credits = 0, timed = 0, credited = 0;
  inside.forEach(o => {
    if (o.durationMinutes != null) { minutes += o.durationMinutes; timed++; }
    if (o.credits != null) { credits += o.credits; credited++; }
  });
  return { minutes, credits, timed, credited, total: inside.length };
}

function folderCell(f, key) {
  switch (key) {
    /* A folder has no versions; the cell keeps the column a column. */
    case 'expand': return '<td class="course-table__cell--expand"></td>';
    /* Folders ARE selectable (owner call 2026-09-04). The note that used to sit
       here said the bulk bar's actions mean nothing for a folder; two of the
       three always did — Move to and Delete are folder operations — and Add to
       course now does too, as a section. What does NOT apply is the status pair,
       and that is handled by hiding those buttons rather than by refusing the
       tick.

       A selection is FOLDERS OR OBJECTS, never both: the actions differ, and a
       bulk bar offering the intersection of two kinds would be a menu that
       shrinks as you tick. Same mechanism as the one-status rule already here —
       disabled with a reason, not hidden. */
    case 'select': {
      const off = !f.selected && !selectableNow(f, 'folder');
      const why = off
        ? ' data-tooltip="A selection is either folders or objects — clear it to pick folders."'
        : '';
      return `<td class="course-table__cell--check"><input type="checkbox" class="course-table__checkbox" data-fsel="${esc(f.id)}" ${f.selected ? 'checked' : ''} ${off ? 'disabled' : ''}${why} aria-label="Select folder ${esc(f.name)}"></td>`;
    }
    case 'title': {
      /* Same rule as an object hit: while searching, the list spans the subtree,
         so a folder has to say where it sits or it cannot be told from the one of
         the same name two branches over. Its PARENT path, not its own — a folder
         named as its own location reads as a duplicate. */
      const where = searching() && f.parentId
        ? `<span class="lo-title__where">${esc(folderPath(f.parentId).map(p => p.name).join(' / '))}</span>`
        : '';
      /* Renaming replaces the name and its `where` line, not just the name: the
         editor is as tall as an input and a subtitle under it would push the row
         out of line with its neighbours mid-edit. */
      if (renamingFolderId === f.id) {
        return `<td><div class="lo-title">
          <span class="lo-thumb lo-thumb--folder">${FOLDER_ICON}</span>
          ${folderRenameHtml(f.name)}
        </div></td>`;
      }
      return `<td><div class="lo-title">
        <span class="lo-thumb lo-thumb--folder">${FOLDER_ICON}</span>
        <span class="lo-title__id">
          <span class="lo-title__row">
            <button type="button" class="course-table__link lo-title__text lo-folder-open"
                    data-open-folder="${esc(f.id)}">${esc(f.name)}</button>
            ${/* On hover (and on focus-within, so it is reachable by keyboard),
                 which is what keeps a column of five folders from reading as a
                 column of five pencils. */''}
            ${folderRenameBtn(f)}
          </span>
          ${where}
        </span>
      </div></td>`;
    }
    case 'type': {
      const n = folderItemCount(f.id);
      /* `DOM-122` owns the lock now — it owns the rule the lock reports, and
         `ASM-01` shows the same lock on the same folders off the same shelf. */
      const lock = LMSFolderAccess.lockHtml(f);
      /* Inline, in parentheses (owner call 2026-09-04). It was a second line
         under "Folder", which made one column two rows tall and set the height
         for every other cell in the row — a folder row stood taller than an
         object row for the sake of a count. */
      return `<td>Folder${lock}<span class="lo-folder-count">(${n} item${n === 1 ? '' : 's'})</span></td>`;
    }
    /* EMPTY (owner call 2026-09-04). It used to sum the contents and mark the
       total `~` when some had no duration. Faithful arithmetic, wrong idea: a
       duration is a property of a learning object, and a folder's total is a
       property of whatever is filed in it today — it changes when an object is
       moved in or out, while the folder itself has not changed. Reading "1h 35m"
       in a folder's row invites it to be treated as the folder's length, which
       is not a thing. The dash is what every other column a folder cannot answer
       already shows. */
    /* A folder's own parent, when folder rows return (`SHOW_FOLDERS`). Not a
       dash: a nested category does sit inside another one, and that is exactly
       what this column reports for every other row. */
    case 'folder': {
      const parent = categoryName(f.parentId);
      return parent
        ? `<td><span class="course-table__1line">${esc(parent)}</span></td>`
        : '<td class="course-table__muted">—</td>';
    }

    case 'duration':
      return '<td class="course-table__muted">—</td>';

    case 'credits': {
      const t = folderTotals(f);
      if (!t.credited) { return '<td class="course-table__muted">—</td>'; }
      const val = t.credits.toFixed(2).replace(/\.00$/, '');
      return `<td>${t.credited < t.total ? '~' : ''}${val}</td>`;
    }

    /* A real field on the folder — who created it. */
    case 'owner': {
      if (!f.owner) { return '<td class="course-table__muted">—</td>'; }
      return `<td><div class="course-table__contributor">
        <span class="course-table__avatar"><img src="${esc(f.owner.imageUrl)}" alt="" loading="lazy" onerror="this.remove()"><span class="course-table__avatar-initial">${esc(f.owner.name[0])}</span></span>
        <span class="course-table__contributor-name">${esc(f.owner.name)}</span></div></td>`;
    }

    case 'lastModified': {
      const iso = folderModified(f);
      if (!iso) { return '<td class="course-table__muted">—</td>'; }
      const [y, m, d] = iso.split('-');
      return `<td>${+d}/${+m}/${y}</td>`;
    }

    default:
      return '<td class="course-table__muted">—</td>';
  }
}

/* Manage access · kebab. ONE primary action and a kebab, the same shape the
   object rows now have (owner call 2026-09-02) — so the Actions column means one
   thing whatever kind of row it is on. Rename was the second icon and is now the
   hover pencil beside the folder's NAME, editing in place: renaming is an edit to
   the word, so it belongs next to the word rather than in a column of verbs 600px
   away from it. Delete came out of this row on 2026-08-31 for a different reason
   — a one-click delete beside a one-click open, on rows that look alike, is a
   mis-click waiting to happen. */
const FOLDER_ROW_ACTIONS = f => `<td class="course-table__cell--actions"><div class="row-actions">
  <!-- ONE kebab, nothing beside it (owner call 2026-09-07). The row carried a
       primary icon and a kebab — Edit for an object, Manage access for a folder —
       and both moved INTO the menu. The reason is the column: two icons need 80px
       of sticky cell on every row, at every breakpoint, to expose one action most
       rows never use, while the menu already listed nine others. A kebab is what
       a row of rarely-used actions looks like. The header text went with it: a
       column of identical kebabs is self-evident, and "Actions" was labelling the
       obvious in the widest word available. -->
  <div class="row-actions__kebab-wrap">
    <button class="row-actions__btn" data-tooltip="More actions" data-fkebab="${esc(f.id)}"
            aria-haspopup="menu" aria-expanded="false" aria-label="More actions for ${esc(f.name)}">
      <svg class="row-actions__icon" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="19" r="1.7"/></svg>
    </button>
  </div>
</div></td>`;

function cell(o, key) {
  switch (key) {
    case 'select': {
      /* Out of reach while a selection of another status is running — see
         `selectionStatus`. Disabled with a REASON rather than hidden: a checkbox
         that vanishes mid-list reads as a rendering fault, and the admin needs to
         know the rule to know how to get past it. */
      const off = !o.selected && !selectableNow(o);
      /* `STATUS_META`, which is what this page imports from `DOM-98` — an earlier
         pass wrote `STATUS`, a name that does not exist here, and it threw inside
         `cell()` the moment a row of another status had to be drawn. That is
         every re-render after the first tick, so the whole table stopped
         repainting and the bulk bar never appeared: "bulk selection is not
         working", from one wrong identifier in a tooltip. */
      const st = selectionStatus();
      /* Two reasons a box can be off in a merged space, and they are different
         facts: this KIND cannot be bulk-acted at all, or this STATUS is not the
         one the selection is running. Saying the status sentence over an
         assessment would send the admin to clear a selection that would not
         help. */
      const why = !off ? ''
        : o.__kind === 'ilt'
          ? ` data-tooltip="Bulk actions apply to learning objects and assessments. Open the ${esc(contentTypeLabel(o).toLowerCase())} to change it."`
          : ` data-tooltip="Selecting is limited to ${esc((STATUS_META[st] || {}).label || st)} records — clear the selection to pick others."`;
      return `<td class="course-table__cell--check"><input type="checkbox" class="course-table__checkbox" data-sel="${o.id}" ${o.selected ? 'checked' : ''} ${off ? 'disabled' : ''}${why} aria-label="Select ${esc(o.title)}"></td>`;
    }

    case 'title': {
      /* THE TYPE GLYPH, NOT THE FORMAT MARK (owner call 2026-09-30: *"use the
         simpler icons here as well instead of these detailed icons"*).
         -------------------------------------------------------------------
         🚩 REVERSES the note that was here — *"the format mark is more
         informative than a generic type glyph, and it is what the catalog card
         shows when no thumbnail has been set"*. Both halves were true and
         neither survives contact with a column of them: a page-with-a-folded-
         corner carrying a coloured PDF / PPT / DOC chip is three shapes and a
         colour per row, and twenty rows of it read as a file browser rather
         than as a library of learning. `DOM-97` made exactly this swap on
         2026-09-09 for exactly this reason; this is the same rule arriving at
         the table it should have covered then.
         What is not lost: the sub-line already prints the format in words, and
         the Type column names the type — so the row still answers both
         questions, in text, where a glyph could only ever answer one.
         A real thumbnail still wins — that is a picture of the object, not a
         symbol for its kind. */
      const thumb = o.thumbnailUrl
        ? `<img src="${esc(o.thumbnailUrl)}" alt="" loading="lazy" onerror="this.remove()">`
        : LMSLoPreview.typeMark(o, 16);   /* 16, owner call 2026-09-30 — 20 was the format chip's size, and a line glyph at the same number is heavier than the chip it replaced */
      const thumbClass = o.thumbnailUrl ? 'lo-thumb lo-thumb--image' : 'lo-thumb';
      /* While searching, the list spans the whole subtree, so a hit has to say
         where it lives — without the Folder column a result would otherwise be
         unplaceable. Only while searching: when browsing, every row is in the
         folder the breadcrumb already names. */
      const where = searching() && o.folderId
        ? `<span class="lo-title__where">${esc(folderPath(o.folderId).map(f => f.name).join(' / '))}</span>`
        : '';
      /* THE CODE AS THE SUBTEXT (owner call 2026-12-15: *"make this first
         column as title subtitle for the name and the unique code of that
         item"*) — `DOM-166`'s `--code` subtext, above the search-only folder
         line. A merged space's assessment and ILT rows carry their own code;
         an object's comes from `LMSObjectStore.codeOf`, the rule the settings
         panel prints, so the two never disagree. */
      const code = CONTENT_KIND[o.__kind]
        ? o.code
        : (window.LMSObjectStore && LMSObjectStore.codeOf ? LMSObjectStore.codeOf(o.id) : o.code);
      const codeLine = `<span class="cell-stack__sub cell-stack__sub--code">${esc(code || '—')}</span>`;
      return `<td><div class="lo-title">
        <span class="${thumbClass}">${thumb}</span>
        <span class="lo-title__id">
          <span class="lo-title__row">
            <a class="course-table__link lo-title__text" href="javascript:void(0)" data-open-preview="${o.id}">${esc(o.title)}</a>
            ${processingMark(o)}
            ${/* 🚩 THE UNPUBLISHED MARK IS BACK BESIDE THE NAME (owner call
                 2026-11-25: *"for the objects, assessments and courses with
                 unplublished changes, show a filled alert beside the name, which
                 on hover show 'some changes are unpublished'"*). It left this
                 cell for the STATUS cell on 2026-10-21 and that one for the
                 WORKING STATUS column on 2026-10-28; that column went on
                 2026-11-24, and with the version fold shelved the row had no way
                 left to say it. `GLB-55`'s mark; `workingStatusOf` is still the
                 only judge, and pending approval counts — it is the same fact
                 with a different person to act next. Objects only: a merged
                 space's assessment rows need `DOM-147`'s table (§12.269). */
               (!CONTENT_KIND[o.__kind] && window.LMSChangeMark)
                 ? LMSChangeMark.html({ unpublished: workingStatusOf(o).key !== 'none' }) : ''}
          </span>
          ${codeLine}
          ${where}
        </span>
      </div></td>`;
    }

    /* THE REAL FORMAT, NOT THE TYPE'S FIXED LABEL (2026-09-30).
       -----------------------------------------------------------------------
       `TYPE_LABEL.document` is the string **"File & PDF"**, and it was printed
       for every document object — so a PPTX row and a DOCX row both read *PDF*.
       That was wrong on its own terms and nobody had to notice, because the
       coloured format chip in the first column was telling the truth beside it.
       Swapping that chip for the type glyph (owner call, same day) took the
       truthful half away and left the fixed label alone — and the registry note
       on this table says the *Format* COLUMN was removed precisely because the
       chip carried the fact. So this is not a nicety: without it the format
       leaves `OBJ-01`'s rows entirely.
       Only the document type composes — every other label already names exactly
       one thing, and `formatKeyFor` is the same resolver the chip used. */
    case 'type': {
      const label = contentTypeLabel(o);
      if (o.objectType !== 'document') { return `<td>${esc(label)}</td>`; }
      const fmt = FORMAT_LABEL[formatKeyFor(o)];
      return `<td>${esc(fmt ? `File & ${fmt}` : label)}</td>`;
    }

    case 'status': {
      const m = STATUS_META[o.status];
      return `<td><span class="course-table__status" data-tone="${m.tone}">${m.label}</span></td>`;
    }

    /* 🚩 THE SECOND STATUS, AS ITS OWN COLUMN (owner call 2026-10-28: *"we have
       to add one more secondary status column for learning objects which
       basically have the unpublished changes statuses in it … Use secondary sds
       status tags for this"*, then *"Name the secondary status column as
       'working status'"*).
       -------------------------------------------------------------------------
       It was a GLYPH beside the status badge from 2026-10-21, which was the
       right home while it was a mark: *Published* and *there is more that is
       not live yet* are two halves of one answer, and the glyph had to be
       adjacent to be read with it. A column says the same thing in words, and
       the words are what the glyph's tooltip was carrying — so the tooltip stops
       being the only way to learn what the mark means.
       🚩 THE PAIR IS STILL NOT FOLDED INTO ONE CELL, for the reason the mark was
       never folded into the badge: the status is what IS live and this is what
       is NOT, and one chip for both would make a published-with-edits object
       look unpublished in the column people scan to find out what is live. */
    case 'expand': return expandCell(o);

    case 'duration': return `<td>${durationCell(o)}</td>`;

    case 'version': {
      /* The current version number, `vN` (owner call 2026-11-25: *"keep the
         version number in the main row instead of number of versions"*).
         SHELVED with the fold: `DOM-91`'s count that unfolded the row.
      const fold = versionFold(o);
      if (fold) { return `<td>${versionToggleHtml(o, fold)}</td>`; }
      */
      const v = versionOf(o);
      return `<td>${v ? `v${v}` : '<span class="course-table__empty-cell">—</span>'}</td>`;
    }

    case 'usedIn': {
      /* 🚩 THE WHOLE CELL COMES FROM `DOM-129` NOW (owner call 2026-11-13, on
         the hover: *"design the list properly with a header as X courses in
         14px title and list in 12px … show 5 in tooltip with a view more
         button in it which opens the panel"*).
         -------------------------------------------------------------------
         What was here — the zero `<span>` and its sentence, the count button
         and its tooltip string — was the same markup `ASM-01` was building for
         the same column from a different source. One renderer owns it, so the
         column cannot hover two ways or explain zero two ways. The reasoning
         behind each decision lives with the code, in `lms-used-in.js`.
         `data-usedin` is this page's own delegated hook, unchanged: it is
         written on the count AND on the card's *View all*. */
      return `<td>${LMSUsedIn.cellHtml(usedInEntries(o), {
        attr: 'data-usedin', id: o.id })}</td>`;
    }

    /* 🚩 TWO PEOPLE COLUMNS AGAIN (owner call 2026-11-12), through the one
       `personCell` that has been shared since 2026-10-28 — and this is exactly
       why it stayed shared when the second column was removed on 2026-11-02:
       *a second people column is one line away and should not arrive as a
       second copy of this markup with a different avatar size.* It arrived as
       one line.
       🚩 BOTH GUARDED. An ILT event in a merged space has instructors but no
       author, so the cell prints the table's own empty mark rather than an
       avatar with no face behind it. */
    case 'createdBy':  return personCell(o.createdBy);
    case 'modifiedBy': return personCell(o.modifiedBy);

    case 'lastModified': return dateCell(o.lastModified);
    case 'createdAt':    return dateCell(o.createdAt);

    default: return '<td><span class="course-table__empty-cell">—</span></td>';
  }
}

const SORT_ICO = '<span class="sort-ico"><svg width="10" height="14" viewBox="0 0 10 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline class="sort-up" points="2 5.5 5 2.5 8 5.5"/><polyline class="sort-down" points="2 8.5 5 11.5 8 8.5"/></svg></span>';

const ROW_ACTIONS = o => `<td class="course-table__cell--actions"><div class="row-actions${o.selected ? ' row-actions--disabled' : ''}">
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
  ${/* A BUTTON, not an anchor as on `CRS-01`: not every object type has an
       editor yet, and `openEditor` is what says so by name instead of
       navigating to a page that cannot open. It routes through the same
       `data-row-act="edit"` the menu's own row uses, so there is one handler. */''}
  <button class="row-actions__btn" type="button"
          ${o.selected ? 'disabled' : `data-row-act="edit" data-id="${esc(o.id)}" data-tooltip="Edit object"`}
          aria-label="Edit ${esc(o.title)}"><svg class="row-actions__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button>
  <div class="row-actions__kebab-wrap">
    <button class="row-actions__btn" ${o.selected ? 'disabled' : `data-kebab="${o.id}" data-tooltip="More actions"`} aria-haspopup="menu" aria-expanded="false" aria-label="More actions for ${esc(o.title)}">
      <svg class="row-actions__icon" viewBox="-0.25 -0.25 24.5 24.5" fill="currentColor"><circle cx="12" cy="5" r="1.55"/><circle cx="12" cy="12" r="1.55"/><circle cx="12" cy="19" r="1.55"/></svg>
    </button>
  </div>
</div></td>`;

/* ---- Render -------------------------------------------------------------- */

function renderTable() {
  /* THE LAST TWO PLACES THE OLD MODEL SHOWS THROUGH. A tab called Content, a
     segmented control offering Assessments and ILTs, and a first column headed
     *Learning Object* over a row that is an ILT — the column header and the
     search placeholder are the two bits of furniture that still claimed the
     table held one kind. Set here rather than in the HTML because the page is
     one file serving both models. */
  if (mergedMode()) {
    const col = COLUMNS.find(c => c.key === 'title');
    if (col) { col.label = 'Content'; }
    const si = $('searchInput');
    if (si && si.placeholder !== 'Search content') {
      si.placeholder = 'Search content';
      si.setAttribute('aria-label', 'Search content');
    }
  }
  /* The segmented control repaints WITH the table, not beside it: its badges
     count `objects`, so anything that changes the list — an upload, a move, a
     delete, a store event — has to move the numbers too. Hooking it to the one
     function every one of those already calls is the only way they cannot
     drift. Cheap: three buttons. */
  renderContentSeg();
  syncContentWidths();
  const cols = visibleColumns();
  /* 80 — BACK UP FROM 52 (2026-09-21), because the row carries two buttons
     again: the pencil and the kebab, the same pair `CRS-01` has always drawn at
     80. `table-layout` is fixed, so this `<col>` is what actually sizes the
     sticky cell; at 52 the pencil overhung the cell's left edge by 8px and was
     painted outside the sticky background, over the scrolling column beneath
     it. Measured, not guessed. */
  $('colgroup').innerHTML = cols.map(c => `<col style="width:${c.width}px">`).join('') + '<col style="width:80px">';

  $('thead').innerHTML = '<tr>' + cols.map(c =>
    c.key === 'select'
      ? '<th class="course-table__cell--check"><input type="checkbox" class="course-table__checkbox" id="selAll" aria-label="Select all learning objects"></th>'
      : c.key === 'expand'
      ? expandAllHeadHtml()
      : `<th class="sortable${sortKey === c.key ? (sortDir === 'asc' ? ' is-sorted-asc' : ' is-sorted-desc') : ''}" data-sort="${c.key}" aria-sort="${sortKey === c.key ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}" data-tooltip="Sort by ${esc(c.label)}">${esc(c.label)}${SORT_ICO}</th>`
  /* No visible label — a column of identical kebabs needs no heading. `aria-label`
     keeps the column named for a screen reader, which still announces it. */
  ).join('') + '<th class="course-table__cell--actions" aria-label="Actions"></th></tr>';

  $('objTable').style.minWidth = cols.reduce((s, c) => s + c.width, 0) + 'px';

  document.querySelector('.course-table').className =
    'course-table' + (density !== 'comfort' ? ' course-table--' + density : '');

  const rows = pagedRows();
  $('tbody').innerHTML = rows.length
    ? rows.map(r => r.__folder
        ? `<tr class="lo-row--folder">` + cols.map(c => folderCell(r, c.key)).join('') + FOLDER_ROW_ACTIONS(r) + '</tr>'
        : objectRowHtml(r, cols)).join('')
    : `<tr><td colspan="${cols.length + 1}" style="padding:32px;text-align:center">
         <p class="course-table__empty-title">${searching() ? 'Nothing matches' : 'This folder is empty'}</p>
         <p class="course-table__empty-body">${searching()
            ? 'Try clearing the type filter or search.'
            : 'Drop files here, or use Upload.'}</p></td></tr>`;

  /* The label names what the table is holding. In a merged space "Learning
     Objects" over a list that is a third assessments and ILTs is the one line
     on the page that still claims the old model. */
  $('totalLabel').textContent = mergedMode()
    ? `${visibleObjects().length} items`
    : `${visibleObjects().length} Learning Objects`;

  /* Objects only: the select-all box cannot mean "and the folders too".
     -------------------------------------------------------------------------
     And "all" means all it CAN select, not all there are. Once the one-status
     rule landed (2026-09-02) the rows of other statuses can never be ticked, so
     measuring against every row left `all` false forever: the box rendered
     indeterminate, a click on an indeterminate box sets `checked = true`, and the
     handler selected the same rows again. There was no state from which it could
     ever fire `checked = false`, which is exactly what "all uncheck is not
     working" looks like — the check and the partial state were fine because they
     are the states it could still reach. */
  const onPage = rows.filter(r => !r.__folder);
  const pickable = onPage.filter(o => o.selected || selectableNow(o));
  const all = pickable.length > 0 && pickable.every(o => o.selected);
  const sa = $('selAll');
  if (sa) { sa.checked = all; sa.indeterminate = onPage.some(o => o.selected) && !all; }

  /* `DOM-91`: the nested block is sized to the scroller, not to its cell — the
     cell spans every parent column. Same property `ILT-01` sets. */
  const sc = document.querySelector('.course-table__scroll');
  if (sc) { sc.style.setProperty('--ilt-nest-w', sc.clientWidth + 'px'); }
  markTruncation();
  renderPagination();
  /* `DOM-132`'s listing empty state (2026-10-06, owner: *"follow the same empty
     state UI and handling for all other pages as well"*). The behaviour — which
     chrome to hide, which of the two empties this is, when the walkthrough may
     play — lives in `forListing`; this supplies only the three facts the page
     knows about itself. */
  if (window.LMSEmptyState && LMSEmptyState.forListing) {
    LMSEmptyState.forListing({
      id: 'loEmpty',
      page: 'learning-objects.html',
      shell: '.course-listing__shell',
      toolbar: '.course-listing__toolbar',
      count: visibleObjects().length,
      narrowed: !!searchTerm.trim() || activeFilterCount() > 0 || !!selectedFolderId,
      noMatchTitle: 'No learning objects match',
    });
  }
  renderBulkBar();
}

/* The platform truncation pattern, owner call 2026-09-04: a name too long for
   its column stays on ONE line, ellipsised, and gives up the full value on
   hover. A name that fits gets no tooltip at all — `LMSTooltip.markTruncated`
   enforces both halves; this only says which elements are subject to it.

   It runs on every render rather than once, because whether a given name
   truncates is not a property of the name: toggling a column, opening a folder,
   paging and resizing all change the width the same string has to fit. The two
   native `title` attributes that used to sit on these elements are gone — the
   browser's own tooltip fired on every name whether it fit or not, and it fired
   INSTEAD of this one, which is what "truncation tooltip still not working"
   was. There can only be one tooltip on an element and it has to be ours. */
function markTruncation() {
  if (!window.LMSTooltip || !LMSTooltip.markTruncated) { return; }
  /* `.ilt-nest__title` — the version fold's names, which clip in its fluid
     column the same way. */
  LMSTooltip.markTruncated($('tbody'), '.lo-title__text, .lo-title__where, .ilt-nest__title');
}

/* A resize changes every width and re-renders nothing, so the marks have to be
   recomputed or a name that now fits keeps a tooltip it no longer needs. */
window.addEventListener('resize', markTruncation);

/* ---- Type selection ------------------------------------------------------
   The toolbar dropdown was replaced by the folder filter — Type is already a
   facet in the filter panel (DOM-75), and two controls for one dimension is one
   too many. `selectedType` survives because the panel still sets it. */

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
  /* Rows, so the count matches what is on screen — folders included. */
  const total = totalRows();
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

const selectedObjects = () => objects.filter(o => o.selected);

/* 🚩 THE SELECTION, SPLIT BY WHICH STORE EACH RECORD LIVES IN (2026-11-04).
   Every bulk verb below needs this and none of them should derive it: an
   assessment's status is written by `GLB-47` into `GLB-21`, an object's by this
   page into `GLB-17`, and a verb that forgot the split would write an `asm_` id
   into the object store — the row would look right until the next full re-read
   and then revert, which is the worst kind of silent failure.
   `assessments` first in the name is deliberate: the objects half is what every
   existing line already meant by `selectedObjects()`, so a reader checking an
   untouched verb sees the familiar list under the familiar name. */
const splitSelection = () => {
  const sel = selectedObjects();
  return {
    objects: sel.filter(o => !CONTENT_KIND[o.__kind]),
    assessments: sel.filter(o => o.__kind === 'assessment'),
  };
};

/* True while the selection holds an assessment — the one question the status
   menu has to ask before it offers Unpublish. */
const selectionHasAssessment = () => selectedObjects().some(o => o.__kind === 'assessment');

/* The noun for a toast or a dialog over a mixed selection. *6 learning objects*
   is wrong the moment one of them is an assessment, and *6 records* is wrong
   when they are all objects — the bar has said *learning objects* since it was
   built and an admin who only ever picks objects should not see the word change
   under them. So it answers for what is actually ticked. */
const selectionNoun = n => (selectionHasAssessment()
  ? `record${n === 1 ? '' : 's'}`
  : `learning object${n === 1 ? '' : 's'}`);

/* Write a status across both halves of a selection, each through its own store,
   and repaint once. `assessmentStatus` is the OBJECT-vocabulary value — `GLB-47`
   translates it (`archived` → the stored `retired`, and an unarchive to `draft`
   rather than the object's `unpublished`, which an assessment does not have).
   Returns the two halves so the caller can word its toast. */
function bulkSetStatus(to, action, summary) {
  const { objects: objs, assessments: asms } = splitSelection();
  /* 🚩 IDS, AND THE ASSESSMENTS GO FIRST. Both halves of this are one trap.
     -----------------------------------------------------------------------
     `GLB-47.setStatus` calls this page's `changed`, which re-reads the table
     through `storeObjects()` — and `LMSObjectStore.all()` hands back FRESH
     shapes on every call, so every row object in `objects` is replaced. An
     object's publish/unpublish is an in-memory mutation on the row (nothing on
     this page writes those two to the store), so doing the object half first
     would write `status` onto references that the first assessment's repaint
     then throws away: four objects and one assessment, and the four silently
     revert.
     So the assessment writes run first and the object rows are re-resolved BY
     ID against whatever array is current afterwards. Ids survive a re-read;
     references do not. */
  const objIds = objs.map(o => o.id);
  asms.forEach(a => LMSAssessmentActions.setStatus(a, to));
  const rows = objIds.map(id => objects.find(o => o.id === id)).filter(Boolean);
  rows.forEach(o => (o.status = to));
  if (rows.length) { logBulk(rows, action, summary); }
  /* 🚩 THE ASSESSMENTS GO THROUGH `GLB-47`, WHICH WRITES AND LOGS ITSELF —
     so they are deliberately NOT in the `logBulk` above. Two entries for one
     act would be the merged table's convenience leaking into the record's own
     history, and `setStatus` already writes the right KEY for each transition
     (`assessment.unarchived` is not `assessment.published`). What the bulk path
     loses by not calling `logBulk` is the *as part of a bulk action on N*
     tail; that is a sentence, and a duplicate entry is a lie. §12. */
  return { objs: rows, asms, n: rows.length + asms.length };
}

/**
 * The single status a selection is allowed to hold, or null when nothing is
 * selected. Owner rule 2026-09-02: **an admin can only select objects of one
 * status at a time.**
 *
 * It is what makes the bulk bar honest. Publish and Unpublish were both in the
 * kebab, and on a mixed selection one of them was always a no-op for part of it —
 * "Publish" over eight objects of which five were already published either does
 * nothing to five or silently republishes them, and neither is a thing the menu
 * said. With one status per selection there is exactly one applicable verb.
 *
 * The status is the FIRST one picked, not a majority or a mode: it is the only
 * rule an admin can predict from what they did, and the first tick is a
 * deliberate act.
 */
const selectionStatus = () => {
  const first = objects.find(o => o.selected);
  return first ? first.status : null;
};

/** Folders in the current selection. */
const selectedFolders = () => (loFolders || []).filter(f => f.selected);

/* Which KIND is running: 'object', 'folder', or null for nothing yet. A
   selection is one or the other because their actions differ — see `folderCell`. */
const selectionKind = () => {
  if (objects.some(o => o.selected)) { return 'object'; }
  if ((loFolders || []).some(f => f.selected)) { return 'folder'; }
  return null;
};

/** Can this row still be ticked? Another kind is out, and for an object so is
    another status. */
const selectableNow = (row, kind) => {
  const k = selectionKind();
  if (k && k !== (kind || 'object')) { return false; }
  if ((kind || 'object') === 'folder') { return true; }
  /* 🚩 ASSESSMENTS ARE SELECTABLE AS OF 2026-11-04 (owner call: *"why is bulk
     action disabled for assessments? now since they are in same table as other
     LOs, similar actions should also should be available"*).
     -----------------------------------------------------------------------
     The note here was right and is now answered rather than overruled. It said
     every verb on the bar writes through `LMSObjectStore`, so a ticked
     assessment would ride along with a Publish and write a record nothing
     reads — and that *a bulk action that silently skips part of a selection is
     worse than one that would not take it*. That second sentence is the rule
     this change is built to keep: each verb now SPLITS the selection by kind
     and sends each half to its own store (`GLB-31` / `GLB-47`), and the one
     verb an assessment genuinely cannot take — Unpublish, a status its
     vocabulary does not have — is withheld from the MENU when an assessment is
     in the selection, rather than offered and skipped. See `renderBulkStatusMenu`.

     🚩 AN ILT EVENT IS STILL OUT, and not as an oversight: it has no status
     field at all (see `mergedContentRows`), no store of its own and no file, so
     three of the bar's four verbs have nothing to act on even in principle.
     Disabled WITH A REASON, the pattern the status rule beside it uses. */
  if (row.__kind === 'ilt') { return false; }
  const st = selectionStatus();
  return !st || row.status === st;
};

/* WHERE A SELECTION CAN GO, from where it is (owner call 2026-10-26, when
   *Change status* became the bar's primary button).
   ---------------------------------------------------------------------------
   🚩 THIS IS THE ROW KEBAB'S LIFECYCLE BLOCK, AS DATA. That block already had
   the rule — one status verb plus Archive, and from the archive only Restore —
   and it was written as a ternary inside the menu builder, which is why the bulk
   bar had drifted into a different answer: `BULK_VERB` offered Publish and
   Unpublish and nothing at all for an archived selection, so six archived
   objects got a menu with one entry that was already true of them. The map is
   one statement both can be read against, and the labels are the row's own
   words, so doing it to six is called what doing it to one is called.

   🚩 `archived → unpublished` IS NOT NEW BEHAVIOUR, it is the bulk bar catching
   up: the row has restored since it was built, and `restoreObject`'s note says
   why it lands on `unpublished` rather than wherever it came from — an object
   that has been in the archive has not been reviewed since, and putting it
   straight back on the shelf as published is a decision nobody made. The old
   comment here said *no owner call has said what that does yet*; one had, on the
   row, and this is that rule arriving where it was missing.

   🚩 NO *Move to draft*, which `CRS-01` offers. Nothing on this page sends an
   object back to draft — not the row kebab, not the editor — and a bulk action
   is not the place to invent a transition the record has no other route to. */
const BULK_MOVES = {
  draft:       [['published', 'Publish'], ['archived', 'Archive']],
  unpublished: [['published', 'Publish'], ['archived', 'Archive']],
  published:   [['unpublished', 'Unpublish'], ['archived', 'Archive']],
  archived:    [['unpublished', 'Unarchive']],
};
const allPagesSelected = () => { const v = visibleObjects(); return v.length > 0 && v.every(o => o.selected); };

function renderBulkBar() {
  const kind = selectionKind();
  const n = kind === 'folder' ? selectedFolders().length : selectedObjects().length;
  $('bulkBar').hidden = n === 0;
  if (n === 0) { closeBulkMenus(); return; }
  $('babCount').textContent = n;
  $('babTotal').textContent = kind === 'folder'
    ? (loFolders || []).length
    : visibleObjects().length;
  $('babSelectAll').textContent = allPagesSelected() ? 'Clear selection' : 'Select all';

  /* A folder has no status, so the whole primary goes — hidden, which is the
     same treatment a verb that would be a no-op already got. Everything else on
     the bar is a folder operation too. */
  if (kind === 'folder') {
    $('bulkStatusBtn').hidden = true;
    $('bulkStatusMenu').hidden = true;
    if ($('bulkExport')) { $('bulkExport').hidden = true; }
    return;
  }
  if ($('bulkExport')) { $('bulkExport').hidden = false; }
  renderBulkStatusMenu();
}

/* The primary's menu, built from the selection rather than written in the
   markup and hidden down to size.
   ---------------------------------------------------------------------------
   🚩 ONE STATUS PER SELECTION is what makes this possible — `selectableNow`
   refuses a second status, so *where can these go* has one answer rather than an
   intersection of several. The old shape wrote all three verbs into the HTML and
   hid the ones that did not apply, which meant the markup claimed three actions
   that could never all be true and the hiding had to be re-derived on every
   render. Here the menu IS the answer.

   🚩 ARCHIVE IS SEPARATED BY A RULE, `CRS-01`'s treatment and its reason: it is
   the only move on the list a learner notices as a removal, so it does not sit
   flush against the one above it where a slip lands on it. */
function renderBulkStatusMenu() {
  const st = selectionStatus();
  const moves = BULK_MOVES[st] || [];
  /* 🚩 THE MENU IS THE SAME FOR BOTH KINDS AGAIN (2026-11-12). Between
     2026-11-04 and today this filtered **Unpublish** out whenever an assessment
     was ticked, and the reason was real while it lasted: an object had four
     statuses, an assessment three and no `unpublished` among them, so the verb
     had nothing to write for part of the selection — and `selectableNow`'s rule
     is that a bulk action which silently skips part of a selection is worse
     than one that would not take it.
     The owner's lifecycle call (§12.224) gave the assessment the fourth status,
     so there is no longer a transition one kind can make and the other cannot,
     and the filter was the only thing in this file that knew the difference.
     Removed rather than left as a no-op: a guard that can never fire is a guard
     the next reader has to prove harmless. */
  /* 🚩 AND NOT AT ALL INSIDE AN ARCHIVED SPACE (owner call 2026-10-28) — the
     row kebab's reasoning, on the bar. Every row on this page is in the current
     space, so one check answers for the whole selection. */
  const spaceArchived = !!(window.LMSSpaceStore
    && LMSSpaceStore.archivedBySpace(objects.find(o => o.selected)));
  $('bulkStatusBtn').hidden = !moves.length || spaceArchived;
  $('bulkStatusMenu').innerHTML = moves.map(([to, label]) => `${
    to === 'archived' ? '<div class="bab-menu-divider"></div>' : ''
  }<button class="bab-menu-item" type="button" role="menuitem" data-bulk-status="${to}">${label}</button>`).join('');
}

function closeBulkMenus() {
  $('bulkKebabMenu').hidden = true;
  $('bulkStatusMenu').hidden = true;
  $('bulkStatusBtn').setAttribute('aria-expanded', 'false');
  $('bulkKebabBtn').setAttribute('aria-expanded', 'false');
}
function clearSelection() {
  objects.forEach(o => (o.selected = false));
  (loFolders || []).forEach(f => (f.selected = false));
  closeBulkMenus();
  renderTable();
}

document.addEventListener('change', e => {
  if (e.target.id === 'selAll') {
    /* Current page only — selecting 10 visible rows must not silently select 34.
       And of one status only: with a selection running, the header checkbox adds
       the rest of that status rather than breaking the rule the row checkboxes
       enforce. With nothing selected it takes the first row's status, which is
       the same "first tick wins" rule applied to a bulk tick. */
    const page = pagedObjects();
    if (e.target.checked) {
      const st = selectionStatus() || (page[0] && page[0].status);
      page.filter(o => o.status === st).forEach(o => (o.selected = true));
    } else {
      page.forEach(o => (o.selected = false));
    }
    renderTable();
  } else if (e.target.dataset.fsel) {
    const f = (loFolders || []).find(x => x.id === e.target.dataset.fsel);
    if (f && (f.selected || selectableNow(f, 'folder'))) { f.selected = e.target.checked; }
    renderTable();
  } else if (e.target.dataset.sel) {
    const o = objects.find(x => x.id === e.target.dataset.sel);
    /* The checkbox is `disabled` for another status, so this is belt and braces
       — a keyboard or a script can still get here. */
    if (o && (o.selected || selectableNow(o))) { o.selected = e.target.checked; }
    renderTable();
  }
});

$('babSelectAll').addEventListener('click', e => {
  e.stopPropagation();
  if (allPagesSelected()) { clearSelection(); return; }
  /* Across every page, still one status. */
  const st = selectionStatus();
  visibleObjects().filter(o => !st || o.status === st).forEach(o => (o.selected = true));
  renderTable();
});
/* Two menus on one bar, so each opener CLOSES THE OTHER before toggling itself.
   Without that the primary's menu and the kebab's can stand open together, two
   overlapping cards four pixels apart, and the second press reads as having done
   nothing. `closeBulkMenus` also resets both `aria-expanded`, so the attribute
   cannot be left claiming an open menu that is shut. */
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
/* Move to — where Delete used to be. It opens `DOM-78` with the whole selection,
   which is the signature `openMoveToFolder` was written to take from the start:
   "only the kebab uses it today, but 'move the six things I selected' is the
   obvious next caller". This is that caller. */
$('bulkMoveTo').addEventListener('click', e => {
  e.stopPropagation();
  /* One folder at a time: `openMoveFolder` guards a folder against being moved
     into itself or its own subtree, and that guard is per-folder. Moving three
     folders at once would need three different exclusion sets in one dialog,
     which is a different dialog — so the bar says so rather than silently
     moving the first. */
  if (selectionKind() === 'folder') {
    const fids = selectedFolders().map(f => f.id);
    if (!fids.length) { return; }
    closeBulkMenus();
    if (fids.length > 1) {
      toast('Move one folder at a time — the destinations differ per folder.', { type: 'error' });
      return;
    }
    openMoveFolder(fids[0]);
    return;
  }
  const ids = selectedObjects().map(o => o.id);
  if (!ids.length) { return; }
  closeBulkMenus();
  openMoveToSpace(ids);
});

/* =============================================================================
   GLB-31 · Object record actions — MOVED OUT
   -----------------------------------------------------------------------------
   The confirms, the clone, the export, the access panel and the status
   transitions now live in `lms-object-actions.js`, because `OBJ-02`'s editor page
   needs the identical set in its own kebab (owner call 2026-09-08) and two copies
   of "what can you do to a learning object" is two answers to one question.

   These are thin aliases rather than rewritten call sites: `OBJ-01` reaches these
   flows from a row kebab, a bulk bar, a preview panel and a folder menu, and
   repointing every one of them in the same pass as the extraction is how a
   listing this heavily used breaks quietly. The aliases keep every existing call
   working against the one implementation.
   ============================================================================= */
LMSObjectActions.init({
  all: () => objects,
  set: next => { objects = next; },
  /* Both, and in this order — the facet counts are derived from the records, so
     a filter rendered after a delete would show a count the table contradicts. */
  changed: () => { renderFolderFilter(); renderTable(); },
  toast: (msg, opts) => toast(msg, opts),
  /* A GETTER: this `init()` runs long before `CRS_STATUS_META` is declared,
     and reading a `const` before its declaration is a load-time crash. */
  courseStatusMeta: () => CRS_STATUS_META,
  source: 'OBJ-01',
});

/* `GLB-47`, the same contract one entity over (2026-11-04). It writes to
   `GLB-21` rather than to this page's `objects`, so there is no `all`/`set`
   pair to hand it — `changed` re-reads the merged table through `storeObjects`,
   which is the one wrapper that knows how an assessment becomes a row. */
if (window.LMSAssessmentActions) {
  LMSAssessmentActions.init({
    changed: () => {
      const sel = new Set(objects.filter(o => o.selected).map(o => o.id));
      objects = storeObjects();
      objects.forEach(o => { o.selected = sel.has(o.id); });
      renderFolderFilter();
      renderTable();
    },
    toast: (msg, opts) => toast(msg, opts),
    /* The clone's name must not clash with anything on the same shelf IN THIS
       SPACE, which is what the admin can see — not with every assessment in the
       tenant, most of which they cannot. */
    siblings: () => objects.filter(o => o.__kind === 'assessment'),
    source: 'OBJ-01',
  });
}

/* `noun` threaded through, 2026-11-04 — the aliases are thin on purpose and a
   dropped argument here is invisible: the dialog simply goes on saying
   *learning objects* over a selection that holds assessments. */
const confirmDependents = (kind, list, onDone, noun) => LMSObjectActions.confirmDependents(kind, list, onDone, noun);
const downloadable = o => LMSObjectActions.downloadable(o);
const whyNoFile = o => LMSObjectActions.whyNoFile(o);
const downloadObject = o => LMSObjectActions.download(o);
const openObjectSettings = o => LMSObjectActions.settings(o);
const promptCloneObject = o => LMSObjectActions.clone(o);
const courseCardHtml = r => LMSObjectActions.courseCardHtml(r);
const confirmArchive = (list, onDone, noun) => LMSObjectActions.confirmDependents('archive', list, onDone, noun);

/**
 * Archive — a status change, not a delete.
 *
 * `archived` is one of the four statuses `schema.sql` allows on a learning
 * object, so this is a real transition rather than a new idea. Confirmed because
 * it takes the object out of every picker an admin builds a course from, and the
 * objects most worth archiving are the ones already used in courses — which is
 * what the dialog counts. (This used to say "unlike publish/unpublish";
 * **unpublish is confirmed too** since 2026-09-07 — see `confirmDependents`.)
 */
/**
 * Confirmation for a status change that other things depend on — Archive, and
 * now Unpublish too.
 *
 * **This reverses what the note here used to say.** It read "confirmed and not
 * just undo-able, UNLIKE publish and unpublish", on the reasoning that only
 * archiving removes an object from the pickers. Owner call 2026-09-07: unpublish
 * is confirmed as well, and the reason is the half that reasoning missed — an
 * admin unpublishing something does not know what is already built on it, and
 * "will this break a live course?" is the question they are actually asking. The
 * answer is no, and saying so is the point of the dialog: it is reassurance with
 * evidence rather than a warning.
 *
 * One function for both verbs, and for the row and the bulk bar (owner call
 * 2026-09-02): four dialogs asking one question about a different number of
 * things would be four wordings of it.
 *
 * It ALWAYS appears, including when nothing depends on the object — a
 * confirmation that shows up only sometimes is harder to trust than one that
 * always does, the same reasoning that keeps `GLB-29`'s New folder button
 * present at the depth cap. The copy adapts instead.
 */


/* Kept as the name the archive call sites already use. */

function bulkArchive() {
  const list = selectedObjects();
  const noun = selectionNoun(list.length);
  closeBulkMenus();
  /* ONE DIALOG FOR THE WHOLE SELECTION, not one per kind. The question an admin
     is answering — *what loses this content* — is the same for both, and
     `LMSUsedIn.forObject` simply returns nothing for an `asm_` id, so an
     assessment contributes no course cards rather than breaking the count. 🚩
     That IS a gap and it is the usage graph's, not this dialog's: what an
     assessment gates lives on its own `attachments` and nothing merges the two.
     The single-row Archive in `GLB-47` counts them properly; the bulk one
     under-reports. §12. */
  confirmArchive(list, () => {
    bulkSetStatus('archived', 'object.archived',
      'Archived — it stops appearing in the courses that use it and cannot be added to a new one until published again');
    clearSelection();
    toast(`${list.length} ${noun} archived.`);
  }, noun);
}

/* OUT of the archive — the bulk half of the row's Restore, and the same rule.
   🚩 NO CONFIRM, deliberately, which is the one place this diverges from Archive
   above. `restoreObject`'s note has the reason: coming back puts something on a
   shelf as unpublished, which changes nothing anyone can see and undoes in one
   click — a dialog there is a question with no stakes. Archiving asks because it
   takes content out of live courses.
   🚩 `object.unarchived`, NOT `object.unpublished`. They land on the same status
   and they are not the same event: what an auditor needs to tell apart is
   content taken OFF the shelf from content taken OUT of the archive, because
   only the second means it was out of service. Same key the row writes. */
function bulkRestore() {
  const list = selectedObjects();
  if (!list.length) { return; }
  const noun = selectionNoun(list.length);
  closeBulkMenus();
  /* 🚩 ONE DESTINATION FOR BOTH KINDS SINCE 2026-11-12, so the toast names it.
     This used to pick its wording from the mix — *unpublished* for objects, *a
     draft* for assessments, *not live* for a selection holding both — because
     `GLB-47` had nowhere else to land an unarchive. With the fourth status
     (§12.224) both come back to `unpublished`, and a sentence that hedged
     across two statuses can say the one they share. */
  const { n } = bulkSetStatus('unpublished', 'object.unarchived',
    'Unarchived. It is unpublished until it is published again');
  clearSelection();
  toast(`${n} ${noun} unarchived — ${n === 1 ? 'it is' : 'they are'} unpublished until you publish ${
    n === 1 ? 'it' : 'them'}.`);
}

/**
 * Export — the selection as a zip, through the same `LMSZip` and `downloadable()`
 * that `downloadFolder` uses. Not a second exporter: an object that cannot be
 * packaged from a folder cannot be packaged from a selection either, and the
 * manifest has to say so in both places with the same words.
 */
$('bulkExport').addEventListener('click', e => {
  e.stopPropagation();
  const list = selectedObjects();
  if (!list.length) { return; }
  closeBulkMenus();
  exportObjects(list, `Selection — ${list.length} ${selectionNoun(list.length)}`);
});

function bulkPublish() {
  /* NO SKILL GATE (owner call 2026-09-09) — see `DOM-93`'s `canPublish`. This
     used to split the selection into publishable and blocked and report both; an
     untagged object publishes now, so there is one outcome and one toast. */
  const noun = selectionNoun(selectedObjects().length);
  closeBulkMenus();
  const { n } = bulkSetStatus('published', 'object.published', 'Published from the library listing');
  clearSelection();
  if (n) { toast(`${n} ${noun} published.`, { type: 'success' }); }
}
/* 🚩 BOTH KINDS SINCE 2026-11-12. This was deliberately object-only, and said
   so: an assessment had no `unpublished` to be written, so `renderBulkStatus-
   Menu` withheld the item and this function read `selectedObjects()` whole on
   the argument that a defensive filter would hide the menu's bug rather than
   fix it. The status exists for both entities now, so the verb goes through
   `bulkSetStatus` with every other one — which is also what makes the
   assessment half WRITE: the old body mutated `o.status` on the row and nothing
   else, which is correct for an object (nothing on this page persists an
   object's publish state, §12.224(c)) and would have been a silent no-op for an
   assessment, whose row is a copy re-read from `GLB-21` on the next repaint. */
function bulkUnpublish() {
  const list = selectedObjects();
  if (!list.length) { return; }
  const noun = selectionNoun(list.length);
  closeBulkMenus();
  confirmDependents('unpublish', list, () => {
    const { n } = bulkSetStatus('unpublished', 'object.unpublished',
      'Unpublished — learners can no longer reach it');
    clearSelection();
    toast(`${n} ${noun} unpublished.`);
  }, noun);
}

/* ONE LISTENER FOR THE WHOLE MENU, keyed on the status being moved TO rather
   than on four button ids. The menu is rebuilt on every render — ids bound at
   load would be bound to buttons that no longer exist — and `data-bulk-status`
   is `CRS-01`'s own attribute, so the two bars route the same way as well as
   reading the same way.
   🚩 The `archived → unpublished` move is Restore and the `published →
   unpublished` move is Unpublish: same destination, different act, and only the
   CURRENT status tells them apart. That is why this branches on the pair. */
document.addEventListener('click', e => {
  const item = e.target.closest('#bulkStatusMenu [data-bulk-status]');
  if (!item) { return; }
  e.stopPropagation();
  const to = item.dataset.bulkStatus;
  if (to === 'published') { bulkPublish(); return; }
  if (to === 'archived') { bulkArchive(); return; }
  if (to === 'unpublished') {
    if (selectionStatus() === 'archived') { bulkRestore(); } else { bulkUnpublish(); }
  }
});
/* 🚩 NO BULK *Add to course* (owner call 2026-10-26) — the button and its
   folders-as-sections path are gone with the rest of the repo → course
   direction. What a bulk selection does here is file it and move its status;
   putting objects INTO a course is done in `CRS-03`, against the outline they
   land in. See `DOM-114`'s note below.
   ======================================================================= */


/* =============================================================================
   DOM-115 · Version history — through the shared module
   -----------------------------------------------------------------------------
   The panel is `lms-version-history.js`; this page supplies the history and does
   the write. Same split as `CRS-01` and `CRS-03`: the module owns the rule's
   shape, the host owns the store.

   **An object's restore is the one with teeth.** A learning object is referenced
   by every course that uses it, so restoring an old version changes what those
   courses show — there is no private copy to isolate the change. That is the
   point of `GLB-17` and it is also the reason the toast says how many courses are
   affected: the admin restoring "Cash Handling SOP" to v1 is editing six courses
   whether or not they were thinking about them.
   ============================================================================= */

/* `GLB-17`'s, since `OBJ-02`'s page needs the identical list — see
   `LMSObjectStore.versions`. */
function objectVersions(id) {
  return window.LMSObjectStore ? LMSObjectStore.versions(id) : [];
}

/* 🚩 `openObjectVersions` IS GONE (2026-10-21, the `DOM-115` merge). It opened
   the standalone version panel for an object; the versions are rows in
   `DOM-128` now and `LMSObjectActions.auditLog(o, { onRestore })` is the one
   opener. DELETED rather than flagged, which is the opposite of what this file
   usually does with a dead function — the usual argument (keep it, it is the
   name somebody will search for) is exactly the risk here: an opener that still
   works is how the second panel comes back a surface at a time. `restoreObject-
   Version` below is unchanged and still does the write; only its caller moved. */

/* =============================================================================
   WRITING THE OBJECT'S LOG (owner list, 2026-10-21)
   -----------------------------------------------------------------------------
   One helper, because the alternative is eleven call sites each deciding for
   themselves what an entry looks like — and the first thing to drift would be
   the `entityType`/`entityId` pair, which is silent: a mistyped one writes an
   entry nobody will ever see, against a record that does not exist.

   🚩 **`bulk` IS A QUALIFIER, NOT A DIFFERENT EVENT.** Publishing forty objects
   from the bulk bar is forty publishes, and an auditor opening ONE of them wants
   it under the same label as every other publish — a separate key would hide
   half the publishes from anyone filtering for them. What they do care about is
   that nobody sat and did this to their record on purpose, so the count rides in
   the summary where it qualifies the event rather than replacing it.
   ============================================================================= */
/* 🚩 THE ENTITY AND THE ACTION'S PREFIX BOTH FOLLOW `__kind` (2026-11-04).
   Both were the literal `object`, which was right while only objects reached
   here. A merged space's assessment rows now take the move path, and an entry
   written as `entityType: 'object'` against an `asm_` id lands in a log nothing
   opens — `GLB-47.auditLog` reads `forEntity('assessment', id)`. The ACTION is
   rewritten with it (`object.moved` → `assessment.moved`) because the two sets
   are deliberately parallel in `DOM-128`'s `META`: same labels, different
   prefix, so one record's log cannot print another entity's vocabulary. */
function logObject(o, action, summary, extra) {
  if (!window.LMSAuditLog || !o || !o.id) { return; }
  const kind = o.__kind === 'assessment' ? 'assessment' : 'object';
  LMSAuditLog.append(Object.assign({
    entityType: kind, entityId: o.id,
    action: kind === 'object' ? action : action.replace(/^object\./, 'assessment.'),
    summary,
  }, extra || {}));
}

/** The same entry for each of a bulk selection, with the count said once. */
function logBulk(list, action, verb) {
  const n = (list || []).length;
  if (!n) { return; }
  const tail = n > 1 ? ` As part of a bulk action on ${n} learning objects.` : '';
  /* `before`/`after` so `DOM-128` can draw the status PAIR, and `atVersion` so
     its headline can say which version this happened at — the same three keys
     the single-record paths pass. A bulk archive was the one route that left
     the log unable to say what the record had been. */
  const to = action === 'object.archived' ? 'archived'
    : action === 'object.unpublished' ? 'unpublished' : null;
  list.forEach(o => logObject(o, action, `${verb}.${tail}`,
    to ? { before: o.status === to ? null : o.status, after: to, atVersion: o.versionNo } : null));
}

/**
 * `OBJ-06` on an older version of an object (owner call 2026-10-21: *"it should
 * have the preview option"*).
 *
 * 🚩 **A SNAPSHOT LAYERED OVER THE CURRENT RECORD, NOT INSTEAD OF IT** — the
 * same compromise `CRS-04?v=` has made since version previews existed, and for
 * the same reason stated there: a snapshot holds the fields that CHANGED at that
 * save, so everything it does not mention still has to come from the record or
 * the panel renders as a broken page rather than as an older version.
 *
 * 🚩 **AND FOR AN OBJECT THAT COMPROMISE IS BIGGER, SO IT IS SAID OUT LOUD.** A
 * course snapshot carries its whole outline; an object's carries a title, a
 * status and a duration (`_versions.seed.js`, and `nextVersion` in the authoring
 * panel write the same three) — the FILE is not in it and never was. So the
 * stage below the header is the CURRENT content whatever version is named above
 * it, and a panel that showed *v.2* over v.4's video while saying nothing would
 * be the exact failure the previous build avoided by offering no preview at all.
 * The note in the meta line is what makes offering it honest. §12.199 records
 * that a true object-version preview needs per-version file retention, which is
 * a storage decision and not a rendering one.
 *
 * 🚩 THE LOG CLOSES FIRST. `OBJ-06` is an overlay panel of the same kind, and
 * stacking two is the z-index fight §16 keeps warning about. One click reopens
 * the log, which is cheaper than a panel that renders behind its own backdrop.
 */
function previewObjectVersion(o, no, how) {
  const v = objectVersions(o.id).find(x => x.no === no);
  if (!v) { return; }
  if (window.LMSAuditLog) { LMSAuditLog.close(); }
  const rec = (window.LMSObjectStore && LMSObjectStore.get(o.id)) || o;
  const shown = Object.assign({}, rec, v.snapshot || {}, {
    versionNo: no,
    /* Read by `openPreview`'s head — see the note there. */
    __previewVersion: no,
  });
  /* From `DOM-91`'s nested version row there is no log to go back to: the table
     is still behind the panel, so the panel closes like any other preview. */
  if (how && how.fromTable) { openPreview(shown); return; }
  openPreview(shown, {
    /* The log was CLOSED to open this — one right-hand slot, one panel in it —
       so the way back has to REOPEN it rather than reveal it. Same options, so
       it comes back with its own Preview and Restore intact. Word for word
       `learning-object-page`'s `previewVersionHere`, which is the point: the
       two surfaces now behave the same because they do the same thing. */
    onBack: () => LMSObjectActions.auditLog(o, {
      onRestore: n => restoreObjectVersion(o, n),
      onPreview: n => previewObjectVersion(o, n),
    }),
  });
}

/* 🚩 RESTORE IS NOW A NAVIGATION INTO `OBJ-02`, NOT A WRITE HERE (owner call
   2026-10-28: *"even when I click restore from here it should go inside the LO
   edit page with the edits applied, like we do when the user does it from
   inside — the flow stays the same, the user saves and publishes manually"*).
   ---------------------------------------------------------------------------
   This USED to mint a new version the instant it was pressed, straight off the
   list page with no review — the one object action with teeth taken blind, and
   the very behaviour the in-editor restore (`learning-object-page`'s
   `restoreVersionHere`) was built to avoid. The two restore doors now land on
   the SAME screen and do the SAME thing: the editor opens with `?restore=<no>`,
   `LOAuthoringPanel.applyVersion` types that version's values into the form,
   `GLB-45` reports them as unpublished changes against the published baseline,
   and the admin reviews and saves.

   🚩 NO WRITE, NO VERSION, NO AUDIT ENTRY HERE. Nothing has happened to the
   record yet — the save that follows on the editor is the event and records
   itself. An entry written now would log a restore the admin can still walk
   away from. Returning `null` leaves `DOM-128` as it was; the navigation takes
   over before a repaint would matter. */
function restoreObjectVersion(o, no) {
  const list = objectVersions(o.id);
  if (!list.find(x => x.no === no)) { return null; }
  /* `go`-wrapped through `objectEditHref`, so a restore from inside a space
     carries the space back the same way `openEditor` does. */
  location.href = objectEditHref(o.id, undefined, no);
  return null;
}

/* =============================================================================
   DOM-114 · Add to course — WITHDRAWN FROM `OBJ-01` (owner call 2026-10-26)
   -----------------------------------------------------------------------------
   The repository → course direction used to start here: one object's kebab, a
   folder's kebab, or the bulk bar's primary button, all opening `GLB-30` and
   all ending in a write to some course's OUTLINE and a redirect into `CRS-03`.
   All three entry points and the three functions behind them are gone.

   🚩 **THE PAGE IS THE LIBRARY, AND A COURSE IS COMPOSED WHERE ITS OUTLINE IS.**
   What made the flow awkward is what it had to decide on the admin's behalf
   with no outline in front of them: WHERE in the course the objects land (at
   the root, in no section and in no order), what a folder becomes (a section),
   and what happens to the ones the course already holds. Every one of those is
   an editorial decision taken blind, and the redirect into the builder at the
   end was the admission — you arrived there to do the arranging anyway.
   `CRS-03`'s own picker asks the same question with the answer on screen.

   🚩 **`GLB-30` IS NOT DELETED AND MUST NOT BE** — `ASM-01` and `CRS-03` are
   its other callers, and this page still reads its course graph (below). What
   went is this page's use of it as a WRITER.
   ============================================================================= */

/* A COURSE's status vocabulary, which is not an object's — an object is
   `published`/`unpublished`, a course is draft/published/unpublished/archived. This
   page's `STATUS_META` is `LMSLoPreview`'s and knows only the former, so reading
   a course through it prints the raw enum. Same trap `DOM-107` hit on `QBK-01`;
   wording matches `CRS-01`'s so one record does not read differently on two pages. */
/* A course's status vocabulary lives in `GLB-30` now — the picker's cards and
   this page's used-in list are the two readers, and two copies is how one of
   them ends up calling `in_review` something else. */
const CRS_STATUS_META = LMSAddToCourse.STATUS_META;

/* `DOM-114`'s course list moved to `GLB-30` (`lms-add-to-course.js`) on
   2026-09-07, along with the panel, the card grid and the picking; the WRITE
   half left this page on 2026-10-26 with the flow itself. `CRS_STATUS_META` is
   an alias onto the module's copy, since this page still prints a course
   status in `DOM-129`'s used-in list — which, with `courses()`, is now the
   whole of what `OBJ-01` asks `GLB-30` for. */
/* =============================================================================
   DOM-129 · Used in — through the shared module
   -----------------------------------------------------------------------------
   `GLB-30`'s `courses()` already walks every course's outline to build the
   exactly the live half of the used-in graph, so this reads it rather than
   walking the outlines a second time. The seeded half comes from
   `_usage.seed.js`, and the module merges them.
   ========================================================================== */

function usedInLive(objectId) {
  return LMSAddToCourse.courses()
    .filter(c => c.holds.has(objectId))
    .map(c => ({
      courseId: c.id,
      courseTitle: c.title,
      courseStatus: c.status,
      /* No position: `courses()` collects refs as a Set for a "does it hold
         this" test, and inventing an index from a Set would be a guess. */
      position: null,
    }));
}

/**
 * HOW MANY COURSES HOLD THIS OBJECT — counted, never read off the record.
 *
 * 🚩 `usedInCount` IS NOT USED ANY MORE (owner-reported 2026-10-21: *"why is
 * there a mismatch in the no. of courses shown here and the one in the Used In
 * column"*). It was a number stored on the object while the publish dialog and
 * `DOM-129` both counted the real graph, so the column and the dialog answered
 * the same question differently — `obj_104` read **4** in the table and *Not
 * used in any course yet* in the dialog, and the outlines held it nowhere.
 *
 * This is the SAME CALL the panel and the dialog make, so the three cannot
 * disagree: a course's outline is where a placement is written, `_usage.seed.js`
 * walks those outlines, and every reader asks `LMSUsedIn.forObject`.
 *
 * The field survives on the record because `GLB-17` round-trips whatever the
 * seed carries and deleting it would be a migration for no gain — but nothing
 * reads it, and `lms-used-in.js`'s `claimed` reconciliation is now always
 * handed the counted value, so it can only ever agree.
 */
/* The ENTRIES, which the count and the hover both read — one resolution per
   row rather than two that could disagree about the same object (2026-11-12,
   when the hover started naming the courses it counts). */
function usedInEntries(o) {
  if (!o || !window.LMSUsedIn) { return []; }
  const live = window.LMSAddToCourse ? usedInLive(o.id) : [];
  return LMSUsedIn.forObject(o.id, live);
}
function usedInCount(o) { return usedInEntries(o).length; }

function openUsedIn(o) {
  LMSUsedIn.open({
    title: o.title,
    kind: TYPE_LABEL[o.objectType] || 'learning object',
    claimed: usedInCount(o),
    entries: LMSUsedIn.forObject(o.id, usedInLive(o.id)),
  });
}

/**
 * `GLB-45`'s mark on a listing row — a filled amber alert beside the name.
 *
 * Owner call 2026-10-13: *"for the objects that have unpublished changes, have a
 * yellow filled alert icon beside the name, which on hover says 'unpublished
 * changes'"*.
 *
 * WHY THE LISTING NEEDS IT AT ALL. The banner only exists once you are inside
 * the editor, so until now the one place that could tell you a record had work
 * held back was the place you had already decided to open. On a library of
 * forty objects the question *which of these is waiting on me* had no answer.
 *
 * 🚩 IT IS NOT A STATUS. The Status column still reads **Published**, which is
 * true and is the owner's first rule — the badge says what learners are
 * getting. This says something else: that there is more, and it is not live
 * yet. Two different facts, so two different marks; folding this into the
 * status badge would have made a published-with-edits object look unpublished
 * in the one column people scan to find out what is live.
 *
 * FILLED, not outlined, and amber rather than the status badge's palette: it
 * has to be findable while scanning a column of names, which an outline glyph
 * at 14px is not.
 */
/**
 * Turn `heldBack` into a real published baseline, once, at boot.
 *
 * `_objects.seed.js` marks two demo objects as awaiting approval and says which
 * ONE field is being held back — *this used to say that*. It deliberately does
 * NOT write the baseline itself: a `publishedSnapshot` is a COMPLETE picture of
 * the published record, so a partial one reads as every field having changed,
 * and the first attempt had both objects reporting six pending changes of which
 * five were invented by the gap.
 *
 * 🚩 BUILT THROUGH `LMSUnpublished.snapshot` AND THE PANEL'S OWN FIELD TABLE,
 * which is the same pair a real publish uses — so a field added to `TRACKED`
 * lands in these baselines for free, and a demo record cannot drift from what
 * the product considers a change.
 *
 * Runs against the STORE, so it survives a reload the same way a real baseline
 * does, and it is a no-op on a record that already has one — an admin who edits
 * and publishes one of these two leaves the demo behind, which is correct.
 */
function materialiseHeldEdits() {
  if (!window.LMSUnpublished || !window.LOAuthoringPanel) { return; }
  const fields = LOAuthoringPanel.trackedFields ? LOAuthoringPanel.trackedFields() : null;
  if (!fields || !fields.length) { return; }
  LMSObjectStore.all().forEach(o => {
    if (!o.heldBack || o[LMSUnpublished.KEY]) { return; }
    /* The record as it stands IS the published state for everything except the
       held-back field — which is the same reasoning `baselineOf` uses in the
       panel for a record that was live before `GLB-45` existed. */
    const base = LMSUnpublished.snapshot(o, fields)[LMSUnpublished.KEY];
    LMSObjectStore.save(
      Object.assign({}, o, { [LMSUnpublished.KEY]: Object.assign({}, base, o.heldBack) }),
      { source: 'seed:held' });
  });
}

/**
 * The version an object can honestly claim, or `null` for a draft.
 *
 * 🚩 A DRAFT HAS NO VERSION (owner call 2026-10-21: *"draft objects cannot have
 * a version, it will be --"*). A version numbers what learners have been given,
 * and a draft has never been given to anyone — so `v1` on a draft row was the
 * table answering a question the record cannot answer, and answering it the
 * same way for a record on its first edit as for one that has actually shipped.
 *
 * ARCHIVED AND UNPUBLISHED KEEP THEIRS, and that is the line: both WERE live,
 * so there is a version out there whatever their state is today. Only `draft`
 * means never-published.
 *
 * One function because five surfaces print this — the column, its sort, the
 * preview panel's facts, its subheader and the kebab's history label — and a
 * rule stated five times is four chances to state it differently.
 */
function versionOf(o) {
  if (!o || o.status === 'draft') { return null; }
  return o.versionNo || null;
}

/* 🚩 ONE BELL, TWO PLACES (owner call 2026-10-28: *"for pending approval cases
   — have the nudge icon outside as well"*). It had lived only inside the hover
   card since 2026-10-21; it is now ALSO in the row, beside the badge. Written
   once because the two must not drift — same glyph, same `data-appr-nudge`
   attribute, so the single delegated handler at the bottom of this file serves
   both and `DOM-156` opens the same way from either.
   @param cls  the host's own class — the card's bell is 24px inside a popover,
               the row's is sized for a 20px line in a table cell. */
function nudgeBellHtml(o, who, cls) {
  return `<button class="${cls}" type="button" data-appr-nudge="${esc(o.id)}"
            aria-label="Nudge ${esc((who && who.name) || 'the approver')}" data-tooltip="Nudge">
${BELL_GLYPH}
          </button>`;
}

const BELL_GLYPH = `        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9Z"/><path d="M10 21a2 2 0 0 0 4 0"/>
        </svg>`;

/**
 * The row's WORKING STATUS — what is sitting on top of what learners have.
 *
 * Three answers and they are the owner's: *Unpublished changes*, *Pending
 * approval*, and nothing. `rank` exists so the column can SORT by how much is
 * outstanding rather than by first letter — see `sortValue`.
 *
 * 🚩 ONE FUNCTION, because the cell, the sort and the hover card all have to
 * agree about which of the three a row is in. Returning the reason object
 * rather than markup is what lets the sort use it without parsing HTML.
 */
function workingStatusOf(o) {
  const NONE = { rank: 0, key: 'none' };
  if (!window.LMSUnpublished || !window.LOAuthoringPanel) { return NONE; }
  const fields = LOAuthoringPanel.trackedFields ? LOAuthoringPanel.trackedFields() : null;
  /* The table is a module constant, so it answers whether or not the editor has
     been opened — this guard is for a page that loaded the panel's script and
     got an older build of it, not for a cold start. Nothing claimed is the
     honest answer either way: guessing a field table here would be a second
     source of truth for what counts as a change. */
  if (!fields || !fields.length) { return NONE; }
  if (!LMSUnpublished.has(o, fields)) { return NONE; }

  /* 🚩 PENDING APPROVAL IS A SECOND STATE OF THE SAME FACT, not a separate one
     (owner call 2026-10-21, and the column inherits the reasoning).
     -------------------------------------------------------------------------
     `GLB-45` was built for the persona who can publish their own edits. Where
     the persona can only SUBMIT them, the object is in the same condition —
     there is more than learners are getting — and the difference is WHO has to
     act next. So it is the same column with a different word, rather than a
     second column that is empty on every row but two. */
  const appr = o.approval;
  if (appr && appr.state === 'pending') {
    return { rank: 2, key: 'pending', approver: appr.approver || null };
  }
  return { rank: 1, key: 'unpublished' };
}

/**
 * 🚩 `.crm-chk`, THE PROJECT'S REGISTERED SECONDARY STATUS BADGE — a dot and a
 * word, same tones as `.course-table__status`, no fill and no 3px bar.
 *
 * `CRS-10` built it on exactly this argument and its note still states it: the
 * tinted plate is the PRIMARY and belongs to the record's own state, so a
 * second plate in the next column is two things shouting with no way to see
 * which one is the row's answer. Reused rather than forked — the owner asked
 * for a secondary status tag and this is the one the product has.
 *
 * 🚩 THE PENDING ROW KEEPS ITS HOVER CARD, which is why it carries `data-appr`
 * and a `tabindex` where the other two do not: the card holds an avatar and a
 * BELL YOU CAN PRESS, so it cannot be a `GLB-16` tooltip (that sets
 * `textContent` on one shared node and dismisses on leave, so it could neither
 * hold a control nor survive the pointer travelling to it). See `approvalCard`.
 *
 * 🚩 NO DOT AT ALL WHERE THERE IS NOTHING, which is `.crm-chk--none`'s whole
 * reason for existing: a grey dot would claim a state.
 */
function workingStatusCell(o) {
  const w = workingStatusOf(o);
  if (w.key === 'none') {
    return '<span class="crm-chk crm-chk--none">—</span>';
  }
  if (w.key === 'pending') {
    /* 🚩 THE BELL IS A SIBLING OF THE BADGE, NEVER INSIDE IT. The badge carries
       `tabindex` and `data-appr` because it is the card's hover and focus
       target; a `<button>` nested in a focusable `<span>` is invalid markup and
       would put two tab stops on one thing. Outside, the row reads as what it
       is — a state, and the one action you can take about it.
       🚩 THE CARD IS NOT REDUNDANT NOW. The bell answers *nudge them*; the card
       answers *who IS them* — the approver's face, name and role — and that is
       the question an admin has before they decide to nudge at all. Hovering
       the bell closes the card, which is correct: by then they have stopped
       reading and started acting. */
    return `<span class="lo-work">
      <span class="crm-chk" data-tone="info" tabindex="0" role="note"
            data-appr="${esc(o.id)}"
            aria-label="Unpublished changes pending for approval with ${
              esc((w.approver && w.approver.name) || 'an approver')}"
      >Pending approval</span>
      ${nudgeBellHtml(o, w.approver, 'lo-work__bell')}
    </span>`;
  }
  return `<span class="crm-chk" data-tone="warning">Unpublished changes</span>`;
}

/* =============================================================================
   `DOM-91` · NESTED VERSION TABLE — an object unfolds into its versions
   -----------------------------------------------------------------------------
   Owner call 2026-11-24: *"if there are multiple versions of a file, there is a
   nested table for that object to show different version of that learning
   objects, these learning objects will also have same columns as the main
   object … the versions column will show 3 versions + 1 draft if there are any
   unpublished changes … Only the main row will have the edit button. the
   nested table versions will only have preview, restore and audit history in
   their kebab menu."*

   🚩 IT IS `DOM-91.I`'S SHELL, NOT A TREE (owner call, same day: *"this is not
   the correct nested table sds pattern, we already used it in ILT table view, i
   want to use that here"*). The first build put the versions in as `<tr>`s of
   the parent table under the parent's columns — SDS's *Tree* layout — on the
   argument that same columns meant same `<col>`s. It is withdrawn: `[Figma
   DuPLkPMVKuVkX7ljVIgDp7 913-33086]` is the nested pattern this product uses,
   and `ILT-01` already draws it. So: a chevron column beside the checkbox, the
   parent row tinted while open, and the child as its OWN bordered, rounded
   table with its own header, inset 92px and sticky to the scroller's width.
   The `.ilt-nest*` classes are reused as they are — §12.246 already records
   that the shell should be one `.lms-nest*`, and a third copy under a third
   prefix is the fork that note exists to stop.

   🚩 *SAME COLUMNS* SURVIVES AS THE CHILD'S COLUMN LIST: the parent's visible
   columns, minus the two that belong to a row you can select or open (the
   checkbox and the chevron), plus a kebab. Hide a column in the settings panel
   and the child loses it too.

   🚩 WHICH OBJECTS FOLD: two or more versions, or one version with a working
   copy on top of it. A v1 object with nothing pending has nothing to unfold,
   and a DRAFT has no version at all (`versionOf`). An object whose
   `versionNo` is >1 with no history behind it keeps the plain `vN` — §12.36:
   there is no version table, and a fold that opened on nothing would be the
   cell inventing rows.

   🚩 THE DRAFT ROW IS `GLB-45`'S WORKING COPY, not a version. It has no number
   (owner rule 2026-10-21, *"draft objects cannot have a version"*), and it
   sits above the live version because that is where it lands when published.
   ============================================================================= */

/* Which objects are unfolded. Not persisted and not on the record: a property
   of looking, like `ILT-01`'s `expanded`. */
const versionOpen = new Set();

/* 🚩 THE FOLD IS SHELVED (owner call 2026-11-25: *"we will not be doing this
   nested table for versions as of now so lets comment this part where we built
   the nested table for versions and keep the version number in the main row
   instead of number of versions"*). Everything in this block is kept, not
   deleted: with this false `versionFold` returns null for every row, so no
   chevron, no header expand-all, no count and no nested table is drawn, and the
   `expand` column is commented out of `COLUMNS`. To bring it back: set this to
   true, uncomment the `expand` column and the Version cell's two lines, and put
   the column back to 170. The version PREVIEW and RESTORE paths
   (`previewObjectVersion`, `restoreObjectVersion`, `canRestoreVersion`) are not
   part of the shelf — they are reachable from the record, not only from here. */
const VERSION_FOLD_ON = false;

/**
 * The fold for an object, or null when it has nothing to unfold.
 * @returns {{ list: Array, draft: boolean } | null}
 */
function versionFold(o) {
  if (!VERSION_FOLD_ON) { return null; }
  if (!o || o.__folder || CONTENT_KIND[o.__kind] || o.status === 'draft') { return null; }
  const list = objectVersions(o.id);
  const draft = workingStatusOf(o).key !== 'none';
  if (list.length < 2 && !(list.length && draft)) { return null; }
  return { list, draft };
}

/* `DOM-91`'s chevron cell — `ILT-01`'s markup and classes. A row with nothing
   to unfold gets an empty cell, not a dead chevron: the absence is the
   information (`ASM-01`'s rule). */
function expandCell(o) {
  const fold = versionFold(o);
  if (!fold) { return '<td class="course-table__cell--expand"></td>'; }
  const on = versionOpen.has(o.id);
  return `<td class="course-table__cell--expand">
    <button class="asm-exp${on ? ' is-open' : ''}" data-vexpand="${esc(o.id)}"
            type="button" aria-expanded="${on}"
            aria-label="${esc(`${on ? 'Collapse' : 'Expand'} versions of ${o.title}`)}"
            data-tooltip="${on ? 'Hide versions' : 'Show versions'}">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
    </button></td>`;
}

/* `DOM-91`'s HEADER EXPAND-ALL (owner call 2026-11-24: *"put the expand all
   icon here"*) — `ASM-01`'s control and glyphs: a boxed plus that opens every
   foldable row ON THIS PAGE, a boxed minus once they are all open. Scope is
   the page because the fold is: rows on page 2 are not drawn, and opening
   them unseen would only surprise whoever pages there next.
   🚩 NOTHING TO EXPAND DRAWS NO CONTROL, rather than `ASM-01`'s disabled one
   — the no-disabled-buttons rule (§16), and the same reason a row with no
   versions has an empty chevron cell. */
const BOX_PLUS  = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/></svg>';
const BOX_MINUS = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 12h8"/></svg>';

const foldableOnPage = () => pagedRows().filter(r => !r.__folder && versionFold(r));
const allFoldsOpen = () => {
  const rows = foldableOnPage();
  return rows.length > 0 && rows.every(r => versionOpen.has(r.id));
};

function expandAllHeadHtml() {
  const n = foldableOnPage().length;
  if (!n) { return '<th class="course-table__cell--expand" aria-label="Expand"></th>'; }
  const open = allFoldsOpen();
  return `<th class="course-table__cell--expand">
    <button class="asm-exp asm-exp--all" type="button" data-vexpand-all
            aria-label="${open ? 'Collapse all versions' : 'Expand all versions'}"
            data-tooltip="${open ? 'Collapse all' : `Expand all ${n}`}">${open ? BOX_MINUS : BOX_PLUS}</button></th>`;
}

/* *3 versions + 1 draft* — the count unfolds the row too, as `ILT-01`'s
   *3 sessions* does. A button styled as the row link: it opens a disclosure,
   it does not navigate. */
function versionToggleHtml(o, fold) {
  const on = versionOpen.has(o.id);
  const n = fold.list.length;
  const label = `${n} version${n === 1 ? '' : 's'}`;
  /* 🚩 *1 draft* IS SUBTEXT ON ITS OWN LINE, not part of the link (owner call
     2026-11-24: *"make 1 draft as secondary text in this column as a separate
     line"*) — SDS's Primary-cell subtext, body/s in `labelLight`. The count is
     the control; the draft is a fact about the row, read, not clicked. */
  return `<span class="lo-vers-cell">
    <button type="button" class="course-table__link lo-vers"
      data-vexpand="${esc(o.id)}" aria-expanded="${on}"
      data-tooltip="${on ? 'Hide versions' : 'Show versions'}">${esc(label)}</button>
    ${fold.draft ? '<span class="lo-vers__sub">1 draft</span>' : ''}
  </span>`;
}

/* An object's row, followed by its nested version table when unfolded. */
function objectRowHtml(o, cols) {
  const fold = versionFold(o);
  const open = !!fold && versionOpen.has(o.id);
  const cls = [o.selected && 'course-table__row--selected', open && 'course-table__row--expanded']
    .filter(Boolean).join(' ');
  return `<tr${cls ? ` class="${cls}"` : ''}>`
    + cols.map(c => cell(o, c.key)).join('') + ROW_ACTIONS(o) + '</tr>'
    /* A SIBLING row: a `<tr>` cannot hold another `<tr>`, and the colspan is
       every visible column plus the sticky actions one. */
    + (open ? versionNestRow(o, fold, cols) : '');
}

/* The child's columns, sized for a 12px table inside the 92px inset. Exactly
   one is fluid — under `table-layout: fixed` a table wider than its `<col>`s
   scales EVERY sized column, so one has to take the slack (`ILT-01`'s
   `NEST_COLUMNS` note). Name is the one that can: it truncates. */
/* The parent's columns the child does not carry: the two that belong to a row
   you can select or open, and two that cannot differ between versions. */
const VNEST_DROP = new Set(['select', 'expand', 'type', 'lastModified']);

/* 🚩 180 FOR EVERY COLUMN RIGHT OF NAME (owner call 2026-11-24: *"make the
   minimum width to 180px for this and other columns on the right"*). Six of
   them is 1080px before Name and the kebab, which is more than the inset holds
   below ~1500px — so Name keeps a FLOOR (`VNEST_NAME_MIN`) and the block
   scrolls sideways inside its own frame (`.ilt-nest__scroll`) rather than
   squeezing Name to nothing. Above that width Name still takes the slack. */
const VNEST_WIDTH = {
  title: null, status: 180, usedIn: 180, version: 180,
  duration: 180, createdBy: 180, createdAt: 180, modifiedBy: 180,
};
const VNEST_NAME_MIN = 240;
const VNEST_ACT_W = 48;

function versionNestRow(o, fold, cols) {
  /* 🚩 NOT TYPE, NOT *LAST MODIFIED ON* (owner call 2026-11-24: *"remove type
     and last modified on from the nested table"*). Both were the same on
     every child row — a version never changes type, and a version is never
     modified after its save, so the column only repeated *Created on*. */
  const nc = cols.filter(c => !VNEST_DROP.has(c.key));
  const kids = (fold.draft ? [null] : []).concat(fold.list);
  const minW = nc.reduce((n, c) => n + (VNEST_WIDTH[c.key] || VNEST_NAME_MIN), VNEST_ACT_W);
  return `<tr class="ilt-nest-row" data-nest="${esc(o.id)}">
    <td class="ilt-nest__cell" colspan="${cols.length + 1}"><div class="ilt-nest"><div class="ilt-nest__scroll">
      <table class="ilt-nest__table" style="min-width:${minW}px">
        <colgroup>${nc.map(c => {
          const w = VNEST_WIDTH[c.key];
          return `<col${w ? ` style="width:${w}px"` : ''}>`;
        }).join('')}<col style="width:${VNEST_ACT_W}px"></colgroup>
        <thead><tr>${nc.map(c => `<th>${esc(c.label)}</th>`).join('')}<th class="lo-vnest__act" aria-label="Actions"></th></tr></thead>
        <tbody>${kids.map(v => `<tr>${nc.map(c => versionCell(o, v, c.key)).join('')}${versionActionsCell(o, v)}</tr>`).join('')}</tbody>
      </table>
    </div></div></td>
  </tr>`;
}

/**
 * One cell of a version row. `v` is a `_versions.seed.js` entry, or `null` for
 * the working copy. Every value is the VERSION's where the snapshot carries
 * one and the record's where it cannot differ (type), so a column never
 * claims a version changed something it did not.
 */
function versionCell(o, v, key) {
  const snap = (v && v.snapshot) || {};
  const at = v ? String(v.at || '').slice(0, 10) : o.lastModified;
  const by = v ? v.by : (o.modifiedBy || o.createdBy);
  const dash = '<span class="course-table__empty-cell">—</span>';
  switch (key) {
    /* `ILT-01`'s child name — the type mark and the title — with the title a
       LINK to that version's preview (owner call 2026-11-24: *"make this
       clickable for preview"*), the same promise the parent row's name makes.
       A button: it opens a panel, not a page. The kebab keeps Preview too. */
    case 'title': {
      const title = v ? (snap.title || o.title) : o.title;
      return `<td><span class="ilt-nest__name">
        <span class="lo-thumb">${LMSLoPreview.typeMark(o, 16)}</span>
        <button type="button" class="course-table__link ilt-nest__title lo-vnest__link"
                data-vpreview="${esc(o.id)}" data-vno="${v ? v.no : 'draft'}">${esc(title)}</button>
      </span></td>`;
    }

    /* The status the record had AT THAT SAVE — the snapshot's own field, which
       is all the history records. 🚩 A superseded version has no status of its
       own in this model (§12.268): v2 of a published object reads *Published*
       because that is what it was. The draft row reads *Draft*, or *Pending
       approval* where somebody else has to release it — the one place that
       fact survives the Working status column's removal. */
    case 'status': {
      if (!v) {
        const w = workingStatusOf(o);
        if (w.key === 'pending') {
          return '<td><span class="course-table__status" data-tone="info">Pending approval</span></td>';
        }
      }
      /* 🚩 A VERSION IS NEVER *Draft* (owner call 2026-11-24): it numbers a
         publish. A snapshot that says otherwise is bad data, and the row reads
         *Published* rather than repeat it. Only the working-copy row is Draft. */
      const st = v ? ((snap.status && snap.status !== 'draft') ? snap.status : 'published') : 'draft';
      const m = STATUS_META[st] || STATUS_META.draft;
      return `<td><span class="course-table__status" data-tone="${m.tone}">${m.label}</span></td>`;
    }

    case 'type': return cell(o, 'type');

    /* 🚩 Per-version usage is not knowable here: `LMSUsedIn.forObject` returns
       courses, not the version each one is pinned to (§12.268). The parent row
       carries the count. */
    case 'usedIn': return `<td>${dash}</td>`;

    case 'version': return `<td>${v ? `v${v.no}` : dash}</td>`;

    case 'duration':
      return `<td>${durationCell(v ? Object.assign({}, o, { durationMinutes: snap.durationMinutes ?? o.durationMinutes }) : o)}</td>`;

    /* A version is authored once and never modified, so who saved it and
       when are its *Created by*, *Created on* and *Last modified on* alike. */
    case 'createdBy':
    case 'modifiedBy':   return personCell(by);
    case 'createdAt':
    case 'lastModified': return dateCell(at);

    default: return `<td>${dash}</td>`;
  }
}

/* The kebab ALONE — no pencil (owner: *"Only the main row will have the edit
   button"*). A version is edited by restoring it into `OBJ-02`, which is the
   menu's Restore. Pinned to the RIGHT of the child's own scroller, as the
   parent's rail is to its — with 180px columns the child scrolls below
   ~1500px, and a kebab you have to scroll to find is a menu nobody opens. */
function versionActionsCell(o, v) {
  return `<td class="lo-vnest__act"><div class="row-actions">
    <div class="row-actions__kebab-wrap">
      <button class="row-actions__btn" type="button" data-vkebab="${esc(o.id)}" data-vno="${v ? v.no : 'draft'}"
              data-tooltip="More actions" aria-haspopup="menu" aria-expanded="false"
              aria-label="${esc(`More actions for ${v ? `version ${v.no}` : 'the draft'} of ${o.title}`)}">
        <svg class="row-actions__icon" viewBox="-0.25 -0.25 24.5 24.5" fill="currentColor"><circle cx="12" cy="5" r="1.55"/><circle cx="12" cy="12" r="1.55"/><circle cx="12" cy="19" r="1.55"/></svg>
      </button>
    </div>
  </div></td>`;
}

/**
 * Is `no` an EARLIER version — one that can be restored but not edited?
 *
 * Every version except the CURRENT one, where current means *what the editor
 * would open on*: the latest version when nothing sits on it. With a draft on
 * top, the latest version is earlier than the draft, so restoring it is real
 * (it discards the draft's edits through the editor). Owner call 2026-11-24:
 * *"they cannot edit a earlier version, they can only restore. only current
 * version preview will have edit"*. ONE predicate for the kebab and the
 * preview's footer, so a version cannot offer Restore in one and Edit in the
 * other.
 */
function canRestoreVersion(o, no) {
  if (typeof no !== 'number') { return false; }
  const list = objectVersions(o.id);
  if (!list.find(v => v.no === no)) { return false; }
  /* The STORED record, never the one handed in: a version preview passes the
     record with that version's snapshot merged over it, and diffing THAT
     against the published baseline would find a "draft" in the old title. */
  const rec = (window.LMSObjectStore && LMSObjectStore.get(o.id)) || o;
  return no !== list[0].no || workingStatusOf(rec).key !== 'none';
}

/**
 * A version row's menu: Preview · Restore · Audit log, and nothing else.
 *
 * 🚩 RESTORE IS WITHHELD WHERE IT WOULD DO NOTHING. The draft row IS the working
 * copy, so restoring it into the editor is opening the editor. The latest
 * version restores only while a draft sits on top of it — restoring it then
 * discards the draft's edits through the editor, which is a real thing to want;
 * with no draft it would type the values that are already there.
 * 🚩 *Audit log*, the parent menu's word for the same panel — two labels for
 * one destination is how an admin starts looking for a second log.
 */
function versionMenuItems(o, no, fold) {
  return [
    { value: 'preview', label: 'Preview' },
    ...(canRestoreVersion(o, no) ? [{ value: 'restore', label: 'Restore' }] : []),
    { value: 'audit_log', label: 'Audit log' },
  ];
}

function runVersionAction(k, o, no) {
  if (k === 'preview') {
    if (no === 'draft') { openPreview(o); } else { previewObjectVersion(o, no, { fromTable: true }); }
    return;
  }
  if (k === 'restore' && no !== 'draft') { restoreObjectVersion(o, no); return; }
  if (k === 'audit_log') {
    LMSObjectActions.auditLog(o, {
      onRestore: n => restoreObjectVersion(o, n),
      onPreview: n => previewObjectVersion(o, n),
    });
  }
}

/* 🚩 DEV REFERENCE ONLY — the "still processing" mark that sits beside a title.
   -----------------------------------------------------------------------------
   A spinning sync glyph shown inline after the name while an object is being
   prepared (SCORM unzip / scan, video transcode) and is not yet watchable. It is
   NOT a working-status badge: that column answers "is there more than learners
   are getting" (unpublished / pending). This answers "is the object itself ready
   yet", which is a property of the upload, so it belongs next to the name.

   The glyph is `GLB-40`'s header switch icon (the circular-arrows refresh beside
   the avatar), reused verbatim so the two read as the same mark. There is no
   real pipeline behind it — `processing` is a seed flag on one or two objects so
   developers can see the state; see `_processingNote` in `_objects.seed.js`. */
function processingMark(o) {
  if (!o || !o.processing) { return ''; }
  const tip = 'Processing… preview will be ready once it finishes';
  return `<span class="lo-title__sync" role="img"
        aria-label="${esc(tip)}" data-tooltip="${esc(tip)}">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
         stroke-width="1.8" aria-hidden="true">
      <path d="M3 12a9 9 0 0 1 15.5-6.2M21 12a9 9 0 0 1-15.5 6.2" stroke-linecap="round"/>
      <path d="M18 3v4h-4M6 21v-4h4" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  </span>`;
}

/* A person, or the table's own empty mark. *Created by*'s renderer — and kept
   general rather than inlined, because it was shared with *Modified by* until
   2026-11-02 and a second people column is one `COLUMNS` line away. */
function personCell(p) {
  if (!p || !p.name) { return '<td><span class="course-table__empty-cell">—</span></td>'; }
  return `<td><div class="course-table__contributor">
    <span class="course-table__avatar"><img src="${esc(p.imageUrl || '')}" alt="" loading="lazy" onerror="this.remove()"><span class="course-table__avatar-initial">${esc(p.name[0])}</span></span>
    <span class="course-table__contributor-name">${esc(p.name)}</span></div></td>`;
}

/* `YYYY-MM-DD` as `D/M/YYYY`. Shared by *Last modified* and *Created on*, so
   two date columns in one table cannot format themselves differently. */
function dateCell(iso) {
  if (!iso) { return '<td><span class="course-table__empty-cell">—</span></td>'; }
  const [y, m, d] = String(iso).split('-');
  return `<td>${+d}/${+m}/${y}</td>`;
}

/* =============================================================================
   The pending-approval hover card
   -----------------------------------------------------------------------------
   Text, the approver's face, and a bell that nudges them. Portalled to `<body>`
   for the reason every popover on this page is: the table scrolls horizontally
   inside `.course-table__scroll`, so a card positioned inside a `<td>` is
   clipped at the column's edge — which is exactly where this one would open.

   🚩 IT SURVIVES THE POINTER TRAVELLING INTO IT. A tooltip that closes on
   `mouseleave` of its anchor cannot hold a button: the gap between the mark and
   the card is enough to dismiss it. So the card closes on a leave of EITHER the
   anchor or the card, deferred by a frame so moving between them does not count
   as leaving both.
   ============================================================================= */
let apprCard = null, apprAnchor = null, apprTimer = null;

function approvalCardEl() {
  if (apprCard) { return apprCard; }
  apprCard = document.createElement('div');
  apprCard.className = 'lo-appr';
  apprCard.setAttribute('role', 'dialog');
  apprCard.setAttribute('aria-label', 'Pending approval');
  document.body.appendChild(apprCard);
  apprCard.addEventListener('mouseenter', () => clearTimeout(apprTimer));
  apprCard.addEventListener('mouseleave', hideApprovalCard);
  return apprCard;
}

function showApprovalCard(mark) {
  const o = objects.find(x => x.id === mark.dataset.appr);
  if (!o || !o.approval) { return; }
  clearTimeout(apprTimer);
  apprAnchor = mark;
  const who = o.approval.approver || {};
  const el = approvalCardEl();
  el.innerHTML = `
    <p class="lo-appr__text">Unpublished changes pending for approval</p>
    <div class="lo-appr__row">
      <span class="course-table__avatar lo-appr__ava">${who.imageUrl
        ? `<img src="${esc(who.imageUrl)}" alt="" loading="lazy" onerror="this.remove()">` : ''
        }<span class="course-table__avatar-initial">${esc((who.name || '?')[0])}</span></span>
      <span class="lo-appr__who">
        <span class="lo-appr__name">${esc(who.name || 'Approver')}</span>
        ${who.role ? `<span class="lo-appr__role">${esc(who.role)}</span>` : ''}
      </span>
      ${nudgeBellHtml(o, who, 'lo-appr__bell')}
    </div>`;
  el.classList.add('is-open');
  const a = mark.getBoundingClientRect(), m = el.getBoundingClientRect();
  const gap = 10, vw = document.documentElement.clientWidth;
  let above = a.top - m.height - gap >= 0;
  let left = Math.max(8, Math.min(a.left + a.width / 2 - m.width / 2, vw - m.width - 8));
  el.style.top = Math.round(above ? a.top - m.height - gap : a.bottom + gap) + 'px';
  el.style.left = Math.round(left) + 'px';
}

function hideApprovalCard() {
  clearTimeout(apprTimer);
  /* Deferred: moving from the mark to the card fires a leave on the mark before
     an enter on the card, and closing synchronously would make the card
     unreachable. */
  apprTimer = setTimeout(() => {
    if (apprCard) { apprCard.classList.remove('is-open'); }
    apprAnchor = null;
  }, 120);
}

/* Delegated, because the rows are re-rendered constantly — `renderTable` replaces
   the whole tbody, and a listener bound to a mark would die with its row. */
document.addEventListener('mouseover', e => {
  const mark = e.target.closest && e.target.closest('[data-appr]');
  if (mark && mark !== apprAnchor) { showApprovalCard(mark); }
});
document.addEventListener('mouseout', e => {
  const mark = e.target.closest && e.target.closest('[data-appr]');
  /* Only when leaving the mark for somewhere that is not the card — the card's
     own `mouseenter` cancels the timer this starts. */
  if (mark) { hideApprovalCard(); }
});
/* Keyboard parity: the mark is focusable, so the card has to be reachable
   without a pointer. Escape closes it from anywhere inside. */
document.addEventListener('focusin', e => {
  const mark = e.target.closest && e.target.closest('[data-appr]');
  if (mark) { showApprovalCard(mark); }
  else if (apprCard && !apprCard.contains(e.target)) { hideApprovalCard(); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && apprCard && apprCard.classList.contains('is-open')) {
    clearTimeout(apprTimer);
    apprCard.classList.remove('is-open');
    if (apprAnchor) { apprAnchor.focus(); }
    apprAnchor = null;
  }
});
/* The bell. `DOM-156` composes the reminder — the same panel every other Nudge
   in this product opens — rather than this page firing a toast that claims a
   message was sent that nobody wrote. */
document.addEventListener('click', e => {
  const bell = e.target.closest && e.target.closest('[data-appr-nudge]');
  if (!bell) { return; }
  const o = objects.find(x => x.id === bell.dataset.apprNudge);
  if (!o || !o.approval) { return; }
  const who = o.approval.approver || {};
  clearTimeout(apprTimer);
  if (apprCard) { apprCard.classList.remove('is-open'); }
  apprAnchor = null;
  if (!window.LMSNudge) { toast('Nudging is not available here.'); return; }
  LMSNudge.open({
    to: { name: who.name || 'Approver' },
    role: 'approver',
    why: who.role || 'Approves content in this space',
    course: o.title,
  });
});

/* 🚩 THE WRITE HALF OF *Add to course* IS GONE FROM THIS PAGE (owner call
   2026-10-26). `openAddToCourse()`, `addFoldersAsSections()` — a folder
   committed as one section of its published objects — `addObjectsToCourse()`
   and the `folderSubtreeIds()` helper they shared all went with the entry
   points, because a repository page that can still WRITE a course outline is
   one kebab item away from offering it again. `GLB-30` keeps the panel for
   `ASM-01` and `CRS-03`; what this page still reads from it is `courses()` and
   `STATUS_META`, for `DOM-129`'s used-in list and nothing else. */

/* ---- Delete confirm (reuses the DOM-68 modal shell) --------------------- */

$('bulkDelete').addEventListener('click', e => {
  e.stopPropagation();
  pendingDeleteIds = selectedObjects().map(o => o.id);
  const inUse = selectedObjects().filter(o => o.usedInCount > 0);
  const total = inUse.reduce((n, o) => n + o.usedInCount, 0);
  $('cfBody').innerHTML =
    `<p style="margin:0 0 12px">Delete <strong>${pendingDeleteIds.length}</strong> ${
      esc(selectionNoun(pendingDeleteIds.length))}?</p>` +
    (inUse.length
      // Impact before a destructive change, per the used-in graph.
      ? `<p style="margin:0;color:var(--sds-text-feedback-error)">${inUse.length} of these are used in ${total} course reference(s). Deleting removes them from those courses and loses their tracking.</p>`
      : '<p style="margin:0;color:var(--sds-text-neutral-label)">None of these are used in a course.</p>');
  $('cfBlanket').hidden = false; $('cfModal').hidden = false;
});
function closeConfirm() { $('cfBlanket').hidden = true; $('cfModal').hidden = true; pendingDeleteIds = []; }
$('cfCancel').addEventListener('click', closeConfirm);
$('cfClose').addEventListener('click', closeConfirm);
$('cfBlanket').addEventListener('click', closeConfirm);
$('cfConfirm').addEventListener('click', () => {
  /* Record and index: the names on the toast are read off this list after the
     rows have gone. */
  const removed = objects
    .map((o, i) => [i, o])
    .filter(([, o]) => pendingDeleteIds.includes(o.id));
  const names = removed.map(([, o]) => o.title);
  const noun = selectionNoun(names.length);
  /* 🚩 AN ASSESSMENT HAS TO LEAVE ITS STORE, NOT JUST THIS ARRAY (2026-11-04).
     The line below drops the rows from `objects` and nothing more — which is
     all an OBJECT delete has ever done here, and it survives because nothing on
     this page re-reads `LMSObjectStore` between the delete and the next
     navigation. An assessment row is rebuilt from `GLB-21` on every
     `storeObjects()`, and `GLB-47` re-reads after each write, so a row dropped
     from the array alone would be back before the toast finished. Removed from
     the store and from its space, the same pair the row's own Delete does.
     🚩 §12: the object half is still array-only, so a bulk delete does not
     actually persist for objects. Untouched here — making it persist is a
     change to how every object delete on this page behaves and wants its own
     call, not a side effect of teaching the path about a second kind. */
  removed.filter(([, o]) => o.__kind === 'assessment').forEach(([, o]) => {
    LMSAssessmentStore.remove(o.id);
    if (window.LMSSpaceStore) { LMSSpaceStore.place('assessment', o.id, null); }
  });
  objects = objects.filter(o => !pendingDeleteIds.includes(o.id));
  closeConfirm(); currentPage = 1; renderFolderFilter(); renderTable();
  toast(names.length === 1
    ? `“${names[0]}” deleted.`
    : `${names.length} ${noun} deleted.`);
});

/* ---- Row actions -------------------------------------------------------- */

/* Preview IS here (owner call 2026-09-04), and the note that used to sit in its
   place — "no Preview, the eye is the first thing in the row" — had gone stale:
   the eye came OFF the row on 2026-09-02, when it went down to one primary
   action plus a kebab, on the grounds that clicking the name opens the panel.
   True, and not discoverable — a link that looks like a title does not announce
   that it opens a preview, and the menu is where someone goes when they cannot
   see the action they want. First in the list, because looking is the commonest
   and safest thing to do with a row. */
/* GROUPED, WITH HEADERS (owner call 2026-09-24: *"this menu looks too big, can we
   group these options with headers inside the menu to improve readability"*).
   ---------------------------------------------------------------------------
   Eleven items is where a kebab stops being a menu and becomes a list you read.
   Three runs of three or four, each with a heading, is the same eleven items
   scanned in three passes instead of one long one.

   THE GROUPS ARE VERBS, not entities: **View** is what you do that changes
   nothing, **Manage** is what changes the record or where it sits, and
   **Lifecycle** is what changes whether it is live at all — which is the product's
   own word for that set (see `GLB-31`'s `menuFor` note) and the reason Delete
   belongs with Archive rather than alone at the bottom.

   ONE ITEM MOVED, and only one: Settings goes from second to the head of Manage.
   Everything else is in the order it was already in, because grouping a list is
   supposed to reveal its order rather than replace it. A `null` key marks a
   heading — see the renderer, which draws it as a span rather than a button so
   it is not tabbable and does not answer `[data-row-act]`. */
/* 🚩 GROUP HEADINGS BECOME SEPARATORS (owner call 2026-10-03: *"follow this same
   divider and well spaced pattern for the kebab menu in the LO, assessment and
   ILT tables as well"*, pointing at `CRS-01`'s row menu).
   ---------------------------------------------------------------------------
   The headings — *View · Manage · Lifecycle* — came in on 2026-09-24 to group a
   menu that had grown to nine rows, and the GROUPING survives; what goes is the
   three labels naming it. A divider does the same job in a quarter of the
   height, and the labels were the only thing making this menu look different
   from the three beside it. `DOM-99` still has `heading`, so this is one line to
   put back if the names turn out to be load-bearing.

   `[null, 'X']` is retained as the group marker in this list rather than being
   replaced by a bare `'--'`: the words are the comment explaining why the group
   exists, and deleting them would leave three unexplained gaps. `menuItems`
   turns each into a separator. */
/* =============================================================================
   AN ASSESSMENT ROW'S KEBAB — the object's, minus what it cannot answer
   (owner call 2026-11-04: *"options for assessments should be same like other
   video audio type LOs, copy the same functionalities here as well"*)
   -----------------------------------------------------------------------------
   `GLB-47.menuFor` is the list; this converts it to the `[key, label]` tuples
   the rest of this file's menu plumbing reads, so an assessment row and an
   object row go through one `menuItems` and cannot render in two shapes.

   🚩 THE GROUPS ARE THE OBJECT'S, in the object's order — *what you do that
   changes nothing · what changes the record or where it sits · what changes
   whether it is live · the one that destroys it*. That is the whole point of
   the call: an admin scanning a merged table should not have to re-learn the
   menu when the row beneath the one they just used happens to be a different
   kind.

   🚩 THREE ITEMS ARE ABSENT AND ALL THREE ARE DELIBERATE — Download (an
   assessment holds no file), Unpublish (its vocabulary has three statuses and
   no such state) and version history (there is no assessment version store).
   `GLB-47`'s header carries the argument for each; they are listed again here
   because this is the surface where their absence is visible, sitting beside a
   video row that has all three.
   ============================================================================= */
const ASSESSMENT_KEBAB_ITEMS = o => (window.LMSAssessmentActions
  ? LMSAssessmentActions.menuFor(o, 'row', {
    /* The same gate the object list uses, and for the same reason: an
       *Unarchive* on a row that reads Archived only because its SPACE is would
       take the derived status and write a real one onto a Published record. */
    spaceArchived: !!(window.LMSSpaceStore && LMSSpaceStore.archivedBySpace(o)),
  }).map(it => (it.separator ? [null, ''] : [it.value, it.label, !!it.danger]))
  : [['edit', 'Edit']]);

const KEBAB_ITEMS = o => o.__kind === 'assessment' ? ASSESSMENT_KEBAB_ITEMS(o)
  : CONTENT_KIND[o.__kind] ? [
  /* 🚩 AN ILT EVENT STILL GETS ONE ROW, and the short menu is the honest one
     rather than a stub. Every item on the full list below is written against
     `LMSObjectStore`, and handed an `ilte_` id those either no-op or write a
     record nothing will read. An ILT event has no status field at all (see
     `mergedContentRows`), no version, no file and no store of its own, so four
     of the nine have nothing to act on even in principle. §12 records the gap.

     🚩 ASSESSMENTS LEFT THIS BRANCH ON 2026-11-04 (owner call: *"options for
     assessments should be same like other video audio type LOs, copy the same
     functionalities here as well"*). The note above used to cover both kinds
     and its argument was sound — the verbs were object-shaped — so the answer
     was to write the assessment-shaped ones rather than to point the object's
     at a second store: `GLB-47` is `GLB-31` one entity over, and
     `ASSESSMENT_KEBAB_ITEMS` below is this list with the three items an
     assessment genuinely has no answer for removed. */
  ['edit', 'Edit'],
] : [
  /* NO EDIT (owner call 2026-09-21: *"since we have edit outside, remove it
     from the kebab menu"*). It was here because the row had no pencil; the
     pencil came back the same day, and the same action three pixels from the
     button that already does it invites the reader to look for a difference
     between them. */
  [null, 'View'],
  /* NO PREVIEW (owner call 2026-09-29: *"remove preview from this menu"*). The
     same removal Edit got on 09-21 and for the same reason: the row already
     previews — its NAME opens the object — so a menu item three pixels away
     doing what the title does invites the reader to look for a difference
     between them. The group keeps its heading: Copy link and version history and
     Download are all still things you do that change nothing, which is what
     *View* names. */
  /* COPY LINK — the object's URL on the clipboard (owner call 2026-09-21; named
     *Share* until 2026-10-26). It sits at the head of this group now that
     Preview has gone: passing a link is letting someone LOOK at the object, and
     nothing about the record changes. 🚩 The label says what the item DOES;
     *Share* named an outcome the product does not deliver — there is no
     recipient, no permission granted and no notification sent, and §12.103
     already records that a link is not an access grant. The VALUE stays
     `share`: it is the key `GLB-31` and `OBJ-02`'s kebab both dispatch on, and
     renaming a key for a change of label breaks both for a word nobody sees. */
  ['share', 'Copy link'],

  /* No "Create new version". Versioning is implicit: saving an edit IS the new
     version, which is why the history entry below carries a count. An explicit
     command would imply you can edit WITHOUT versioning, and there is no such
     thing here. */
  /* 🚩 ONE READ-ONLY VIEW (owner call 2026-10-21: *"we dont need 2 different
     panels"*). *See version history (N)* sat directly above this and is gone;
     the versions are rows in the log now, each with a kebab carrying Restore.
     See `LMSObjectActions.menuFor` for the argument, which is the same one on
     every surface this pair appeared on. */
  /* 🚩 *Audit log* MOVED TO THE END (owner call 2026-12-15, *"move audit log at
     the end … for all LOs"*) — see its own group below Lifecycle. */
  ['download', 'Download'],

  [null, 'Manage'],
  /* NO SETTINGS (owner call 2026-09-29: *"remove settings from this menu"*).
     🚩 It was the one item this list MOVED when it was grouped on 2026-09-24 —
     promoted from second place to the head of Manage — and it is the one that has
     now gone. The settings pane is reached from the object itself, which is where
     the row's pencil already takes you; the kebab's job is what you can do to a
     row WITHOUT opening it. The 2026-09-09 note it carried (settings absorbed the
     standalone access panel, so a row offering only the access half would be a
     second door onto the same room) still holds — that door is now only inside
     the editor. */
  /* Clone (owner call 2026-09-02). It is the row's own copy — the bulk bar has no
     equivalent, because "duplicate these six" is a thing nobody asks for and
     "duplicate this one and change a line" is the whole reason clone exists. */
  ['clone', 'Clone'],
  ['move_folder', 'Move to'],

  /* 🚩 NO LIFECYCLE AT ALL WHILE THE SPACE IS ARCHIVED (owner call 2026-10-28).
     -----------------------------------------------------------------------
     The row reads *Archived* because its SPACE is, and its own status is
     untouched underneath — so *Unarchive* here would take `was = o.status`,
     read the derived `archived`, and write `unpublished` onto a record that was
     Published. That is the derivation turning into corruption, one click deep.
     Hidden rather than disabled, the rule this menu already follows for Delete:
     the move is not available from here, it is available after unarchiving the
     space, and `GLB-17`'s gate is where that conversation already happens. */
  ...(LMSSpaceStore.archivedBySpace(o) ? [] : [
  [null, 'Lifecycle'],
  /* One status verb, the same rule the bulk bar follows: an archived object is
     not unpublished-and-also-archivable, it is out of service, and the only move
     from there is back. */
  ...(o.status === 'archived'
    ? [['restore', 'Unarchive']]
    : [o.status === 'published' ? ['unpublish', 'Unpublish'] : ['publish', 'Publish'],
       ['archive', 'Archive']]),
  ]),

  /* 🚩 AUDIT LOG, LAST BEFORE DELETE (owner call 2026-12-15: *"move audit log
     at the end"*, *"for all LOs"* — the same move `CRS-01`'s row took the same
     day). Its own group, so it reads as the record's history rather than as
     the last lifecycle move. *Delete*, on a draft, stays below it: the
     destructive item is last in every row menu in the product. */
  [null, 'History'],
  ['audit_log', 'Audit log'],

  /* DELETE ONLY WHILE IT IS A DRAFT (owner call 2026-09-22: *"delete will only
     be there for objects at draft stage. For published or unpublished, it will
     have archive"*).
     -----------------------------------------------------------------------
     The two verbs answer different questions and only one of them is ever right
     for a given row. A DRAFT has never been offered to anyone: nothing points at
     it, no record mentions it, and deleting it removes something that never
     existed as far as the rest of the product is concerned. Anything that has
     been PUBLISHED has been — courses carry it, completions refer to it, and
     `GLB-14` makes those immutable, so deleting the object they point at is the
     orphaning `DOM-113` already refuses to do for a course. Unpublishing does
     not undo that history; it only stops the object being offered again. So the
     menu stops asking: a draft can be deleted and anything past that is
     archived, which is the answer the confirm dialog would have given anyway
     after making the admin read a paragraph to get there.

     Both rows appeared together until now, with Delete's own confirm
     (`confirmDependents`) counting the courses and refusing. That refusal is not
     redundant — the bulk bar and `GLB-31` still reach it, and a menu that never
     offers a bad delete is not the same as a delete that cannot happen. */
  ...(o.status === 'draft' ? [[null, 'Danger'], ['delete', 'Delete', true]] : []),
];

/* The list above, as `DOM-99` items. A `[null, …]` group marker becomes a
   SEPARATOR — and a leading one is dropped, because a divider above the first
   row is a line under nothing. */
const menuItems = o => KEBAB_ITEMS(o).reduce((out, it) => {
  if (it[0] === null) {
    if (out.length) { out.push({ separator: true }); }
    return out;
  }
  out.push({ value: it[0], label: it[1], danger: !!it[2] });
  return out;
}, []);

document.addEventListener('click', e => {
  /* ---- `DOM-91` · the version fold — the chevron and the Version count. */
  if (e.target.closest('[data-vexpand-all]')) {
    const collapse = allFoldsOpen();
    foldableOnPage().forEach(r => { if (collapse) { versionOpen.delete(r.id); } else { versionOpen.add(r.id); } });
    renderTable();
    return;
  }
  const vprev = e.target.closest('[data-vpreview]');
  if (vprev) {
    const o = objects.find(x => x.id === vprev.dataset.vpreview);
    const no = vprev.dataset.vno === 'draft' ? 'draft' : Number(vprev.dataset.vno);
    if (o) { runVersionAction('preview', o, no); }
    return;
  }
  const vexp = e.target.closest('[data-vexpand]');
  if (vexp) {
    const id = vexp.dataset.vexpand;
    if (versionOpen.has(id)) { versionOpen.delete(id); } else { versionOpen.add(id); }
    renderTable();
    return;
  }
  const vkebab = e.target.closest('[data-vkebab]');
  if (vkebab) {
    e.stopPropagation();
    const o = objects.find(x => x.id === vkebab.dataset.vkebab);
    const fold = o && versionFold(o);
    if (!fold) { return; }
    const no = vkebab.dataset.vno === 'draft' ? 'draft' : Number(vkebab.dataset.vno);
    LMSMenu.open(vkebab, versionMenuItems(o, no, fold), k => runVersionAction(k, o, no), { align: 'right' });
    return;
  }

  const titleLink = e.target.closest('[data-open-preview]') || e.target.closest('.lo-title');
  if (titleLink) {
    const id = titleLink.dataset.openPreview
      || titleLink.querySelector('[data-open-preview]')?.dataset.openPreview;
    const o = objects.find(x => x.id === id);
    if (o) { openPreview(o); return; }
  }

  /* ---- Folder rows and the breadcrumb --------------------------------- */
  const crumb = e.target.closest('[data-crumb]');
  if (crumb) { enterFolder(crumb.dataset.crumb || null); return; }

  const openFolder = e.target.closest('[data-open-folder]');
  if (openFolder) { enterFolder(openFolder.dataset.openFolder); return; }

  const fact = e.target.closest('[data-facts]');
  if (fact) {
    const f = LMSFolders.byId(fact.dataset.fid);
    if (!f) { return; }
    if (fact.dataset.facts === 'settings') { openFolderSettings(f.id); return; }
  }

  const act = e.target.closest('[data-act]');
  if (act) {
    const o = objects.find(x => x.id === act.dataset.id);
    if (act.dataset.act === 'preview') { openPreview(o); }
    else { openEditor(o); }
    return;
  }
  const used = e.target.closest('[data-usedin]');
  if (used) {
    const o = objects.find(x => x.id === used.dataset.usedin);
    /* Zero opens too. "Not used in any course yet" is an answer, and a number
       that is clickable at 1 and dead at 0 teaches an admin the control is
       unreliable. */
    if (o) { openUsedIn(o); }
    return;
  }

  /* The editor's three controls first: they sit inside the crumb row, whose other
     handlers — enter-folder, kebab — would otherwise fire underneath them. Same
     ordering `DOM-97`'s click handler uses, for the same reason. */
  /* ✓ and ✕ belong to the FOLDER editor — the only inline editor left on this
     page since the object rename came off it (2026-10-26). */
  const crOk = e.target.closest('[data-frn-ok]');
  if (crOk) {
    e.stopPropagation();
    commitFolderInlineRename();
    return;
  }
  const crCancel = e.target.closest('[data-frn-cancel]');
  if (crCancel) {
    e.stopPropagation();
    cancelFolderInlineRename();
    return;
  }
  if (e.target.closest('[data-frn-input]')) { e.stopPropagation(); return; }
  const crStart = e.target.closest('[data-frn-start]');
  if (crStart) { e.stopPropagation(); startFolderInlineRename(crStart.dataset.frnStart); return; }

  /* Manage access, promoted out of the kebab to a button of its own. Straight to
     `DOM-122` with the same folder the kebab's `settings` item passed it. */
  const crAccess = e.target.closest('[data-crumb-access]');
  if (crAccess) {
    e.stopPropagation();
    const f = LMSFolders.byId(crAccess.dataset.crumbAccess);
    if (f) { openFolderSettings(f.id); }
    return;
  }

  /* The folder kebab, which lives in the TABLE TOOLBAR since 2026-09-02 rather
     than on the last crumb. Reads `selectedFolderId` instead of an id baked into
     the button, because the button is now permanent chrome that outlives any one
     folder — an id captured in markup would go stale the moment you walked
     somewhere else. */
  const ckebab = e.target.closest('#folderKebabBtn');
  if (ckebab) {
    e.stopPropagation();
    const f = selectedFolderId ? LMSFolders.byId(selectedFolderId) : null;
    if (!f) { syncFolderTools(); return; }
    /* Same `data-folder-act` values the row kebab uses, so one dispatcher serves
       both and the two menus cannot drift apart. */
    /* What is LEFT after the promotions (owner call 2026-09-02). Rename is the
       pencil beside the name, Manage access is the button to the left of this
       kebab, and Download is the toolbar button — each of them offered once, in
       the place it belongs. These two are the rare, consequential ones, which is
       what a kebab is for. */
    /* 🚩 `DOM-99` LIKE EVERY OTHER KEBAB IN THIS TABLE (2026-10-03). A folder row
       and an object row sit in the same list, so a folder's menu rendering in a
       different shell from the object's beside it is the inconsistency the
       owner's call was about — the instruction named the TABLE, not one kind of
       row in it. `right`, because the button sits at the page's right edge. */
    LMSMenu.open(ckebab, [
      { value: 'move', label: 'Move to' },
      { separator: true },
      { value: 'delete', label: 'Delete', danger: true },
    ], v => runFolderAction(v, f.id), { align: 'right' });
    return;
  }

  const fkebab = e.target.closest('[data-fkebab]');
  if (fkebab) {
    e.stopPropagation();
    const f = LMSFolders.byId(fkebab.dataset.fkebab);
    if (!f) { return; }
    /* Grouped the way the object menu is: what you can LOOK at or take a copy
       of, then where it SITS, then the one that destroys it. */
    LMSMenu.open(fkebab, [
      { value: 'settings', label: 'Manage access' },
      { value: 'download', label: 'Download' },
      { separator: true },
      { value: 'move', label: 'Move to' },
      { separator: true },
      { value: 'delete', label: 'Delete', danger: true },
    ], v => runFolderAction(v, f.id), { align: 'right' });
    return;
  }

  const kebab = e.target.closest('[data-kebab]');
  if (kebab) {
    e.stopPropagation();
    const o = objects.find(x => x.id === kebab.dataset.kebab);
    if (!o) { return; }
    /* No `--active` class: `DOM-99` owns `aria-expanded` on its anchor and
       clears it on close. */
    LMSMenu.open(kebab, menuItems(o), k => runRowAction(k, o), { align: 'right' });
    return;
  }

  /* The row's own PENCIL still carries `data-row-act="edit"`, so the delegation
     stays — it is no longer how the MENU dispatches, which `DOM-99` does by
     callback. One function serves both. */
  const rowAct = e.target.closest('[data-row-act]');
  if (rowAct) {
    const o = objects.find(x => x.id === rowAct.dataset.id);
    runRowAction(rowAct.dataset.rowAct, o);
    return;
  }

  if (!e.target.closest('.bab-kebab, .bab-menu')) { closeBulkMenus(); }
});

/* The FOLDER menus' destinations, reached by callback like the object menu's.
   One function for both folder kebabs — the toolbar's and the row's — because
   they offer overlapping sets of the same actions and two dispatchers is how
   they come to disagree. */
function runFolderAction(k, fid) {
  const f = LMSFolders.byId(fid);
  if (!f) { return; }
  if (k === 'download') { downloadFolder(f); return; }
  if (k === 'rename') { startFolderRename(f.id); return; }
  if (k === 'settings') { openFolderSettings(f.id); return; }
  if (k === 'move') { openMoveFolder(f.id); return; }
  if (k === 'delete') { deleteFolder(f); }
}

/* The kebab's destinations. A FUNCTION, not a delegated listener (2026-10-03):
   `DOM-99` hands the picked value to a callback, and it closes itself before
   calling it — which is why every `.row-actions__menu` removal inside this body
   is gone. The branches are otherwise unchanged. */
function runRowAction(k, o) {
  if (!o) { return; }
  /* 🚩 THE FOREIGN KINDS BRANCH FIRST (2026-11-04). Everything below this point
     is written against `LMSObjectStore` and would, handed an `asm_` id, either
     no-op or write an object record nothing reads — which is exactly why these
     rows used to carry a one-item menu. `GLB-47` is where an assessment's verbs
     live now; the pencil's `edit` is the one value both kinds share, so it is
     answered here rather than being a fourth branch inside the module. */
  if (CONTENT_KIND[o.__kind]) {
    if (k === 'edit') { openEditor(o); return; }
    if (o.__kind !== 'assessment' || !window.LMSAssessmentActions) { return; }
    /* Move to is the host's on both surfaces — it acts on a multi-select and
       opens `GLB-29` over this page's own id set, so `GLB-47` returns it
       unhandled by design. See `run`. */
    if (k === 'move_folder') { openMoveToSpace([o.id]); return; }
    LMSAssessmentActions.run(k, o);
    return;
  }
  {
    /* Edit came into the menu when the row's own pencil went (owner call
       2026-09-07). `openEditor` is the same call the pencil made. */
    if (k === 'edit') {
      openEditor(o);
      return;
    }
    if (k === 'download') {
      downloadObject(o);
      return;
    }
    if (k === 'move_folder') {
      /* The action key is still `move_folder`: it is the menu's id, read by
         `GLB-31` and by `OBJ-02`'s own kebab, and renaming a key for a change of
         destination breaks both for a label nobody sees. */
      openMoveToSpace([o.id]);
      return;
    }
    if (k === 'share') {
      LMSObjectActions.share(o);
      return;
    }
    if (k === 'settings') {
      openObjectSettings(o);
      return;
    }
    if (k === 'preview') {
      openPreview(o);
      return;
    }
    /* `version_history` IS NO LONGER EMITTED by the menu (2026-10-21) — the
       branch is gone with it rather than left routing to the log, because a dead
       value that still works is how the old item quietly comes back. */
    if (k === 'audit_log') {
      /* The RESTORE and the PREVIEW both go with the panel now: this page owns
         the store, the table and `OBJ-06`, so it is the one that can write a
         restore, repaint the row and open a preview — exactly the split
         `DOM-115` kept, through a different door. */
      LMSObjectActions.auditLog(o, {
        onRestore: no => restoreObjectVersion(o, no),
        onPreview: no => previewObjectVersion(o, no),
      });
      return;
    }
    /* Archive and Restore are the same transition in two directions, so they share
       a branch and differ only in the status they write and the words they use. */
    if (k === 'archive' || k === 'restore') {
      const was = o.status;
      /* Restoring goes to `unpublished`, not back to whatever it was. An object
         coming out of the archive has not been reviewed since it went in, and
         putting it straight back on the shelf as published is a decision the
         admin has not made. Unpublished is the state that says "here, and not
         live yet" — and publishing from there is one click with the skill guard
         still in front of it. */
      const apply = () => {
        o.status = was === 'archived' ? 'unpublished' : 'archived';
        if (window.LMSObjectStore) { LMSObjectStore.save({ ...LMSObjectStore.get(o.id), status: o.status }, { source: 'OBJ-01' }); }
        /* 🚩 UNARCHIVE IS ITS OWN KEY, not `object.unpublished` — they land on
           the same status and they are not the same event. *Changed status →
           Unpublished* reads identically either way; what an auditor needs to
           tell apart is an object taken OFF the shelf from one taken OUT of the
           archive, because only the second means it was out of service. */
        logObject(o, was === 'archived' ? 'object.unarchived' : 'object.archived',
          was === 'archived'
            ? 'Unarchived. It is unpublished until it is published again.'
            : 'Archived — it stops appearing in the courses that use it and cannot be added to a new one until published again.',
          /* 🚩 `atVersion`, NOT `versionNo` — the headline prints *Status
             changed — v3* and this row did not MAKE v3, so it must not also
             grow a Restore menu for it. See `atVersion` in `DOM-128`. */
          { before: was, after: o.status, atVersion: o.versionNo });
        renderTable();
        toast(was === 'archived'
          ? `“${o.title}” unarchived — it is unpublished until you publish it.`
          : `“${o.title}” archived.`);
      };
      /* Archiving asks; RESTORING does not. Coming back is putting something on a
         shelf as unpublished, which changes nothing anyone can see and undoes in
         one click — a dialog there would be a question with no stakes. */
      if (was === 'archived') { apply(); } else { confirmArchive([o], apply); }
      return;
    }
    if (k === 'clone') {
      promptCloneObject(o);
      return;
    }
    if (k === 'publish') {
      const was = o.status;
      o.status = 'published';
      logObject(o, 'object.published', 'Published from the library listing.',
                { before: was, after: 'published', atVersion: o.versionNo });
      toast(`“${o.title}” published.`, { type: 'success' });
    } else if (k === 'unpublish') {
      /* Confirmed now (owner call 2026-09-07) — see `confirmDependents`. The
         menu is closed first: the dialog takes focus, and a kebab left open
         behind a modal is still there when it closes. */
      confirmDependents('unpublish', [o], () => {
        const was = o.status;
        o.status = 'unpublished';
        logObject(o, 'object.unpublished', 'Unpublished — learners can no longer reach it.',
                  { before: was, after: 'unpublished', atVersion: o.versionNo });
        renderTable();
        toast(`“${o.title}” unpublished.`);
      });
      return;
    }
    else if (k === 'delete') {
      pendingDeleteIds = [o.id];
      $('cfBody').innerHTML = `<p style="margin:0">Delete <strong>${esc(o.title)}</strong>?</p>` +
        (o.usedInCount ? `<p style="margin:12px 0 0;color:var(--sds-text-feedback-error)">Used in ${o.usedInCount} course(s). Deleting loses their tracking.</p>` : '');
      $('cfBlanket').hidden = false; $('cfModal').hidden = false;
      return;
    }
    renderTable();
  }
}

/* ---- Folders (DOM-86) ----------------------------------------------------
   Learning objects file into their OWN folders, not the courses' ones: a
   "Compliance 2026" course folder and a "Compliance 2026" object folder are
   different shelves, and merging them would let a course folder be renamed out
   from under the repository. Tree logic is shared via lms-folders.js.

   🚩 No folder table exists in LMS Data/schema.sql — course folders are
   preview-only too. Raised as master reference §12.13. */
/* Object folders and their assignment now live in `_object-folders.seed.js` —
   `CRS-03`'s content picker filters by them too, and the assignment used to run
   here at boot, which meant an object had a folder on this page and nowhere else. */
/* Through `GLB-28`, not the seed array: the shelf is shared with `ASM-01` and a
   folder created here has to be there too — which needs persistence, not a
   common reference. `init` returns the stored tree if there is one. */
let loFolders = window.LMSContentFolders
  ? LMSContentFolders.init(window.LMS_CONTENT_FOLDERS || window.LMS_OBJECT_FOLDERS)
  : window.LMS_OBJECT_FOLDERS;

/* The signed-in admin. One constant, because three places now stamp it: an
   uploaded object's owner, a folder created here, and `DOM-78`'s save. */
const CURRENT_ADMIN = { name: 'Maya Rao', imageUrl: 'https://i.pravatar.cc/48?img=45' };

LMSFolders.init({
  get: () => loFolders,
  set: next => {
    loFolders = next;
    if (window.LMSContentFolders) { LMSContentFolders.set(next); }
  },
  countKey: 'objectCount',
  owner: () => CURRENT_ADMIN,
});

let selectedFolderId = null;

/* Kept as a no-op hook: `_object-folders.seed.js` stamps the assignment so every
   page agrees, but every call site here means "the counts moved, recount". */
function seedObjectFolders() {
  LMSFolders.recount(objects, 'folderId');
}

/* `DOM-92` is no longer on this page — folders are rows now. `renderFolderFilter`
   keeps its name and its twenty call sites, because every one of them means "the
   folders changed, redraw" and that is still exactly what is needed; only the
   thing being redrawn moved from the panel into the table.

   `DOM-92` itself is untouched and still serves `ASM-01`, `QBK-01` and `CRS-03`'s
   picker. */
function renderFolderFilter() {
  LMSFolders.recount(objects, 'folderId');
  renderCrumbs();
  renderTable();
}

/* =============================================================================
   DOM-120 · Upload  ·  files arrive, they are not authored
   -----------------------------------------------------------------------------
   The Drive model's other half. A file dropped on the list becomes a learning
   object immediately, with everything the browser can read already filled in —
   name from the file name, type and format from the extension, size, duration or
   page count from `GLB-22`. Nothing is staged and nothing is confirmed: the row
   is the confirmation, and Edit is how you change it.

   That is a deliberate departure from `DOM-116`, which stages a batch in a panel
   and commits on a button. `DOM-116` is still right where it lives — inside
   `CRS-03`, adding to a course you are building, where "publish and add" is a
   decision worth a button. Here there is no decision: you dropped a file into a
   library, and the library should have it.

   Everything lands as a **draft** (`L10`), unfiled skills and all, which is why
   `OBJ-03.2` still gates publish.
   ============================================================================= */

/* One in-flight upload at a time. A second drop while the first is running would
   give two progress toasts racing over the same list. */
let uploading = false;

function loMaxFiles() { return 200; }

/**
 * Walk a dropped `DataTransfer` into a flat plan of files and the folders to
 * create for them.
 *
 * A directory drop is the whole point of requirement 8, and `dataTransfer.files`
 * alone cannot see one — it reports the folder as a zero-byte file. Only
 * `webkitGetAsEntry()` exposes the tree, and it has to be read synchronously
 * from the drop event before the entries go stale, which is why the entries are
 * collected first and traversed after.
 *
 * Depth is capped at `DOM-86`'s `MAX_DEPTH`: a dropped tree deeper than the
 * product allows is FLATTENED into the deepest legal folder rather than refused,
 * because refusing a folder because of something four levels down is a worse
 * answer than taking the files.
 */
async function planDrop(dt, intoFolderId) {
  /* Snapshotted SYNCHRONOUSLY, before any `await`. A `DataTransfer` is neutered
     once the drop event has been handled, so reading `dt.files` later returns an
     empty list — and this list is also the fallback below, which is the whole
     reason it has to survive. */
  const plain = [...(dt.files || [])];
  const flat = () => plain.map(f => ({ file: f, folderId: intoFolderId }));

  const entries = [];
  if (dt.items && dt.items.length) {
    for (const item of dt.items) {
      const entry = item.webkitGetAsEntry && item.webkitGetAsEntry();
      if (entry) { entries.push(entry); }
    }
  }
  /* No entry API (or a plain file list): take the files and skip folder support. */
  if (!entries.length) { return { files: flat(), folders: 0 }; }

  const plan = { files: [], folders: 0, unreadable: 0 };
  const baseDepth = intoFolderId ? (LMSFolders.byId(intoFolderId).depth + 1) : 0;

  const readDir = (dirEntry) => new Promise(resolve => {
    const reader = dirEntry.createReader();
    const all = [];
    /* `readEntries` returns at most ~100 at a time and signals the end with an
       empty batch — a single call silently truncates a large folder. */
    const next = () => reader.readEntries(batch => {
      if (!batch.length) { resolve(all); return; }
      all.push(...batch);
      next();
    }, () => resolve(all));
    next();
  });

  const walk = async (entry, parentId, depth) => {
    if (entry.isFile) {
      const file = await new Promise(res => entry.file(res, () => res(null)));
      if (file) { plan.files.push({ file, folderId: parentId }); }
      else { plan.unreadable++; }
      return;
    }
    if (!entry.isDirectory) { return; }
    /* Past the cap the folder is not created and its contents land in the last
       legal parent — see the note above. */
    let id = parentId;
    if (depth < LMSFolders.MAX_DEPTH) {
      const made = LMSFolders.add(entry.name, parentId);
      if (made) { id = made.id; plan.folders++; }
    }
    const kids = await readDir(entry);
    for (const k of kids) { await walk(k, id, depth + 1); }
  };

  const madeBefore = (loFolders || []).length;
  for (const e of entries) { await walk(e, intoFolderId, baseDepth); }

  /**
   * The `file://` case, and the reason this fallback exists.
   *
   * Opened by double-click — which §16 requires this page to support — Chrome
   * hands out `FileEntry` objects and then refuses to read them: `entry.file()`
   * fires its ERROR callback for every one. The walk therefore completed, created
   * folders, and produced zero files, and the upload then did nothing at all with
   * no message, because `runUpload` returned early on an empty plan.
   *
   * `dt.files` is still populated in that situation, so the flat list is the way
   * through. The speculative folders are rolled back first: they came from a tree
   * we could not actually read, and the flat files have no path to file into.
   */
  if (!plan.files.length && plain.length) {
    if (plan.folders) {
      loFolders = loFolders.slice(0, madeBefore);
      reinitFolders();
    }
    return { files: flat(), folders: 0, fellBack: true };
  }
  return plan;
}

/**
 * Turn a planned file into a saved learning object.
 *
 * Reading is `GLB-22`'s, so what a row claims is what the browser actually read —
 * a PDF gets no page count, an unreadable video gets no duration, and the SCORM
 * title comes off the real manifest.
 */
async function objectFromFile(file, folderId, i) {
  const c = LMSFileRead.classify(file);
  /* Name and reason kept apart, not pre-joined into a sentence: the failure modal
     shows them as two columns, and a caller that only wants the reason should not
     have to unpick a string. */
  if (!c.supported) { return { error: true, reason: c.reason }; }

  let durationMinutes = null, docPages = null, pageCount = null, packageBytes = null;
  let title = LMSFileRead.titleFromName(file.name);

  if (c.objectType === 'video' || c.objectType === 'audio') {
    const url = URL.createObjectURL(file);
    const meta = await LMSFileRead.readMedia(url, c.objectType);
    URL.revokeObjectURL(url);
    if (meta.durationSeconds != null) { durationMinutes = Math.max(1, Math.round(meta.durationSeconds / 60)); }
  } else if (c.objectType === 'document') {
    const read = await LMSFileRead.readOfficeText(file, c.fileFormat);
    if (read) { docPages = read.pages; pageCount = read.pages.length; }
  } else if (c.objectType === 'scorm') {
    const pkg = await LMSFileRead.readPackage(file);
    if (pkg) {
      packageBytes = pkg.bytes;
      if (pkg.title) { title = pkg.title; }
    }
  }

  const now = new Date();
  return { record: {
    id: `obj_up_${now.getTime().toString(36)}_${i}`,
    title, objectType: c.objectType, status: 'draft', sourceKind: 'file',
    provider: null, fileFormat: c.objectType === 'document' ? c.fileFormat : null,
    durationMinutes, credits: null, languages: ['English'],
    versionNo: 1, viewCount: 0, usedInCount: 0,
    folderId: folderId || null,
    skills: [], tags: [],
    owner: { name: 'Maya Rao', imageUrl: 'https://i.pravatar.cc/48?img=45' },
    lastModified: now.toISOString().slice(0, 10),
    showAs: c.objectType === 'scorm' ? 'popup' : null,
    selected: false, descriptionHtml: null, contentHtml: null, autoplay: true,
    docKind: c.objectType === 'document' ? (c.fileFormat === 'ppt' ? 'slide' : 'page') : null,
    docPages, pageCount, packageBytes,
  } };
}

/**
 * The upload itself: read each file, save it, and report as it goes.
 *
 * Sequential, not parallel. Reading a zip or an Office file is real work on the
 * main thread, and ten at once makes the progress toast lie and the page stutter;
 * one at a time keeps the count honest.
 */
/* 🚩 A PREVIEW KNOB, NOT A FEATURE — `?slowupload=1200`.
   ---------------------------------------------------------------------------
   There is no network here: `objectFromFile` reads local bytes and resolves in
   the same frame, so every state `DOM-157` draws — queued, ramping, done — is
   over before it paints and the thing cannot be REVIEWED at all. This holds each
   file for that many milliseconds before its read starts, which is the only way
   to look at the list, press *Upload in background*, and watch the pill.
   Zero by default, so a page opened without the parameter behaves exactly as it
   did. Clamped at 8s so a stray `?slowupload=100000` cannot wedge the preview,
   and read ONCE rather than per file — a knob that changes mid-batch would make
   the thing it is meant to let you inspect inconsistent.
   `?slowupload=0` or no parameter → the real speed. */
const SLOW_UPLOAD = Math.min(8000, Math.max(0,
  Number(new URLSearchParams(location.search).get('slowupload')) || 0));

async function runUpload(plan, sink) {
  const total = plan.files.length;
  if (!total && !plan.folders) {
    /* Was a bare `return` — which is exactly why a failed drop looked like a drop
       that had not happened. A drop the admin made always gets an answer. */
    LMSToast.error(plan.unreadable
      ? `${plan.unreadable} item${plan.unreadable === 1 ? '' : 's'} could not be read from that drop. `
        + 'Opened from the file system, some browsers refuse to read dropped folders — '
        + 'use Upload, or serve the preview over http.'
      : 'Nothing was found in that drop.');
    return;
  }
  if (!total) {
    /* A folder drop with nothing importable inside it still made the folders — but
       "1 folder created" alone hid the fact that its files could not be read,
       which is the `file://` symptom all over again in a different branch. */
    renderFolderFilter();
    const made = `${plan.folders} folder${plan.folders === 1 ? '' : 's'} created`;
    if (plan.unreadable) {
      LMSToast.error(`${made}, but ${plan.unreadable} file${plan.unreadable === 1 ? '' : 's'} inside could not be read. `
        + 'Opened from the file system, some browsers refuse to read dropped folders — '
        + 'use Upload, or serve the preview over http.');
    } else {
      LMSToast.success(`${made}.`);
    }
    return;
  }
  if (total > loMaxFiles()) {
    LMSToast.error(`${total} files is over the ${loMaxFiles()} limit for one upload.`);
    return;
  }

  uploading = true;
  /* Whoever asked gets the progress. `DOM-133` hands in its own sink so the bar
     runs inside the dialog the admin is looking at; a drop on the table hands in
     nothing and keeps the toast. Same three calls either way. */
  const t = sink || LMSToast.progress(`Uploading 0 of ${total}…`);
  const made = [], failed = [];

  for (let i = 0; i < plan.files.length; i++) {
    const { file, folderId } = plan.files[i];
    t.update(`Uploading ${i + 1} of ${total} — ${file.name}`, Math.round((i / total) * 100));
    if (t.item) { t.item(i, { state: 'uploading', pct: 0 }); }
    /* 🚩 THE PER-FILE PERCENTAGE RAMPS AND STOPS AT 90 (2026-10-12).
       -----------------------------------------------------------------------
       `objectFromFile` is one `await` — it resolves or it does not, and there is
       no byte-level progress to report behind it. A timer that ran to 100 would
       claim a file was written before it was, which is the one thing a progress
       bar must never do; stopping at 90 and snapping to 100 on the real resolve
       means the number is always behind the truth rather than ahead of it.
       Honest about what it is: it says a file is IN FLIGHT and roughly how long
       it has been, which is what the admin is actually reading it for. Swap the
       ramp for `FileReader.onprogress` the day the read is chunked. */
    let pct = 0;
    const ramp = setInterval(() => {
      pct = Math.min(90, pct + (pct < 40 ? 11 : pct < 70 ? 6 : 2));
      if (t.item) { t.item(i, { pct }); }
    }, 90);
    /* Yield so the toast actually paints between files; without it the whole loop
       runs inside one frame and the bar jumps from 0 to 100. `SLOW_UPLOAD` makes
       that yield long enough to watch — see the note on the constant. */
    await new Promise(r => setTimeout(r, SLOW_UPLOAD));
    try {
      const out = await objectFromFile(file, folderId, i);
      clearInterval(ramp);
      if (out.error) {
        failed.push({ name: file.name, reason: out.reason });
        if (t.item) { t.item(i, { state: 'failed', pct: 100, reason: out.reason }); }
        continue;
      }
      LMSObjectStore.save(out.record, { source: 'OBJ-01' });
      made.push(out.record);
      if (t.item) { t.item(i, { state: 'done', pct: 100 }); }
    } catch (err) {
      clearInterval(ramp);
      failed.push({ name: file.name, reason: 'Could not be read' });
      if (t.item) { t.item(i, { state: 'failed', pct: 100, reason: 'Could not be read' }); }
    }
  }

  objects = storeObjects();
  renderFolderFilter();
  uploading = false;

  const n = made.length;
  if (!n) {
    t.fail(`Nothing could be uploaded — ${failed.length} file${failed.length === 1 ? '' : 's'} skipped.`);
  } else {
    t.done(`${n} learning object${n === 1 ? '' : 's'} added as draft${n === 1 ? '' : 's'}`
      + (plan.folders ? ` in ${plan.folders} new folder${plan.folders === 1 ? '' : 's'}` : '')
      + '.');
    /* A dropped folder that arrived flat is not a silent difference — the admin
       expected their structure and would find it missing later. */
    if (plan.fellBack) {
      LMSToast.info('Folder structure could not be read here, so the files were added flat. '
        + 'Serving the preview over http keeps the folders.');
    }
  }
  /* The refusals get a modal, not a toast. A toast expires, and the one thing an
     admin needs after dropping forty files is a list they can read at their own
     pace. It also keeps the success message about the successes — a toast that
     said both would say two things and be read as neither. */
  if (failed.length) { openFailedUploads(failed, made.length, total); }
}

/* ---- DOM-120 · the failure report --------------------------------------- */
function openFailedUploads(failed, ok, total) {
  /* 🚩 THE SAME CARD THE UPLOAD LIST DRAWS (owner call 2026-10-12: *"use this
     pattern for these errors"*), in SDS `File Attachment`'s ERROR variant
     `[Figma EIr5CEfAzgj6zaOS1aDuWV 24933:56022]`. These rows were a bespoke
     name-and-reason pair that said the same thing in different clothes — so a
     file refused BEFORE the upload and one that failed DURING it read as two
     unrelated kinds of problem, when they are one thing seen at two moments.
     No actions and no bar: a report is not a queue — the file was refused on its
     own facts, so there is nothing to cancel and a retry would fail identically.
     `size` is absent here and the card is built for that: the error line takes
     the slot the size would have had, which is what the node does too. */
  const rows = failed.map(f => LMSUploadMonitor.attachHtml({
    name: f.name, reason: f.reason || 'Could not be read',
  })).join('');
  $('fuBody').innerHTML = `
    <p class="lo-fail__lead">${ok
      ? `${ok} of ${total} file${total === 1 ? '' : 's'} were added. ${failed.length} could not be:`
      : `None of the ${total} file${total === 1 ? '' : 's'} could be added:`}</p>
    <ul class="ubg-list lo-fail__list">${rows}</ul>
    <p class="lo-fail__foot">Supported: MP4, WEBM, MOV, AVI · MP3, M4A, WAV, OGG ·
       PDF, PPT, DOC, XLSX · SCORM .zip</p>`;
  $('fuBlanket').hidden = false;
  $('fuModal').hidden = false;
  /* Focus the only control there is. */
  requestAnimationFrame(() => $('fuDone').focus());
}

function closeFailedUploads() {
  $('fuBlanket').hidden = true;
  $('fuModal').hidden = true;
}
$('fuClose').addEventListener('click', closeFailedUploads);
$('fuDone').addEventListener('click', closeFailedUploads);
$('fuBlanket').addEventListener('click', closeFailedUploads);

/* =========================================================================
   The Add menu  ·  two ways content arrives
   -------------------------------------------------------------------------
   Restored 2026-08-31 by owner call, and split along the line that actually
   matters — whether the object IS a file or is written here:

     Upload    video · audio · documents · SCORM as FILES. The picker's `accept`
               already lists exactly them, and the drop target is the same path.
     Create ▸  the same four again, plus the authored types — because a Video is
               not always a file. `LO_TYPES` has said so all along: "Upload a file
               or link a platform URL".

   THE HISTORY MATTERS HERE, because this list has now moved twice. It began as
   all nine types in one flat list, which is what made "create an empty Video and
   then go find a file for it" a flow. Upload replaced that and Create was cut
   back to the two types with nothing to upload — correct about uploading, wrong
   about the four types it removed, because those have a second source that is not
   a file at all: a platform URL. An admin linking a Vimeo video or a hosted PDF
   had no route to it (owner call 2026-09-02, restoring them).

   So the split is no longer "uploaded vs authored". It is **where the content
   comes from**: Upload is the fast path for files you have, Create is every type
   you can make without one — by writing it, embedding it, or pointing at it.

   🚩 `rich_page` (HTML Content) is still NOT here — a separate gap with its own
   answer pending, and not part of this call. See master reference §12.44.
   ========================================================================= */
const ADD_CREATE_TYPES = ['video', 'audio', 'document', 'scorm', 'rich_text', 'iframe'];

/* 18px, to sit on the same optical line as `loTypeIcon`'s glyphs above it.
   `FOLDER_ICON` is the 20px row version and would read a size larger here. */
const MENU_FOLDER_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h3.5l2 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 11v5M9.5 13.5h5"/></svg>`;

/* 🚩 THE ANCHOR IS A PARAMETER (owner-reported 2026-10-06: *"clicking this opens
   the menu on top"*, fixed first on `CRS-01`). The empty state's *Add object* used
   to forward its click to the toolbar button, which opened the menu under THAT
   one — at the top of the page, nowhere near the button just pressed, and on an
   empty listing the two are most of a screen apart. The two buttons genuinely
   share a menu, so what they share is the function and what differs is where it
   hangs. */
/* =============================================================================
   THE MERGED SPACE'S ADD MENU — one row per content type (owner call 2026-10-21)
   -----------------------------------------------------------------------------
   *"the 'add object' button will have the full list of types"*, and then, the
   same day: *"add the option to bulk upload here and remove sub menus from all
   objects, all of them will redirect to their creation flows."*

   So the menu is FLAT. It was type ▸ Create new · Upload · Import for one
   iteration, and the submenu was answering a question the creation flow already
   answers better: `learning-object.html?type=video` IS the place you choose
   between uploading a file and linking a URL, with the difference explained and
   a field for each. A menu that asks it first makes the admin decide twice, and
   decide the second time with less in front of them.

   🚩 WHAT WENT WITH THE SUBMENUS. *Import* had no destination anywhere in the
   product and was drawn only because the earlier call named it — it is gone
   rather than left as a row that apologises. If Import comes back it needs a
   flow first, and §12.188 keeps the question. *Upload* is now Bulk upload, once,
   at the bottom: uploading one file is what a type's own creation flow does,
   and uploading MANY is the thing that genuinely has no other home.

   🚩 EVERY ROW NOW GOES SOMEWHERE REAL, which the previous version could not
   say. `ilt-event.html` with no `?id=` creates a new event — that is the page's
   own documented branch, and the earlier build's *"ILT events are created from
   inside a course for now"* toast was simply wrong about its own codebase.
   ============================================================================= */
const CONTENT_ADD_TYPES = [
  'video', 'audio', 'document', 'scorm', 'xapi',
  'rich_text', 'rich_page', 'iframe', 'assessment', 'ilt',
];

const BULK_UPLOAD_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none"
  stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
  <path d="M12 16V4m0 0L8 8m4-4 4 4"/><path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>`;

function contentAddLabel(type) {
  if (CONTENT_KIND[type]) { return CONTENT_KIND[type].label; }
  const def = LO_TYPES.find(t => t.key === type);
  return def ? def.label : type;
}

/* Where each type is AUTHORED. One map, so the menu and anything that later
   wants the same route cannot disagree about it. */
function contentCreateHref(type) {
  if (type === 'assessment') { return 'assessment-builder-v2.html'; }
  /* No `?id=` is how `ilt-event.html` says *new* — see its own loader. */
  if (type === 'ilt') { return 'ilt-event.html'; }
  return null;      /* a learning object goes through `createAuthoredObject` */
}

function openAddContent(anchor) {
  if (uploading) { LMSToast.info('An upload is already running.'); return; }
  const btn = anchor || $('addBtn');
  const items = CONTENT_ADD_TYPES.map(type => ({
    value: type, label: contentAddLabel(type), icon: loTypeIcon(type),
  }));
  /* Below a rule, like New Folder is on the unmerged menu and for the same
     reason: everything above makes ONE thing of a chosen kind, and this makes
     many of whatever the files turn out to be. */
  items.push({ separator: true },
    { value: 'bulk', label: 'Bulk upload', icon: BULK_UPLOAD_ICON });
  btn.setAttribute('aria-expanded', 'true');
  LMSMenu.open(btn, items, value => {
    btn.setAttribute('aria-expanded', 'false');
    /* 🚩 THE PAGE'S OWN UPLOAD FLOW, not a second one (owner call 2026-10-21:
       *"we already have the full flow of bulk upload in learning objects table,
       just reuse that, do not create a new flow"*).
       ---------------------------------------------------------------------
       This called `LMSBulkUpload.open` directly for one iteration, which was
       a new flow wearing the old one's name: `openUploadModal` is what the
       unmerged menu's *Upload* row has always opened, and it is a good deal
       more than the panel — the dropzone with the accepted-format list, the
       busy/progress states, the per-item list, the refusal reporting, and
       `DOM-157`'s background monitor so a running batch survives navigating
       away. Reaching past it to the panel underneath would have given this
       space a thinner upload than every other space has, and a second path to
       keep in step with the first. */
    if (value === 'bulk') { openUploadModal(); return; }
    const href = contentCreateHref(value);
    if (href) { location.href = LMSSpaceStore.go(href); return; }
    createAuthoredObject(value);
  }, { align: 'right' });
}

function openAddLearningObject(anchor) {
  /* A merged space adds CONTENT, not objects — a different menu, because the
     list it offers is a different list. Branching here rather than at the
     button keeps the four other entry points (the empty state, the drop zone,
     the keyboard path) on one function. */
  if (mergedMode()) { return openAddContent(anchor); }
  if (uploading) { LMSToast.info('An upload is already running.'); return; }
  const btn = anchor || $('addBtn');
  /* 🚩 ONE LEVEL, NOT A SUBMENU (owner call 2026-12-15: *"bring the list of
     these LOs on the main menus itself with create as header and make upload
     the last option with a divider"*). The types that used to hang off a
     *Create* row sit in the menu itself under a *Create* category label
     (`DOM-99`'s SDS *With Category Labels* variant), and *Upload* comes last
     below a separator, keeping its Upload Tray icon.
     Labels only, no subtitles (owner call 2026-09-02); each row keeps its LO
     TYPE mark, because each one does name a type. The Add-Square *Create*
     icon (owner call 2026-11-12) has no row left to sit on. */
  const items = [{ heading: 'Create' }]
    .concat(ADD_CREATE_TYPES.map(k => {
      const def = LO_TYPES.find(t => t.key === k);
      return { value: 'lo:' + k, label: def ? def.label : k, icon: loTypeIcon(k) };
    }))
    .concat([
      { separator: true },
      /* No hint line (owner call 2026-12-15: *"remove this subtext"*), and
         *Bulk upload* (same day: *"here aswell"*, after `CRS-03`'s rename) —
         `#loUploadInput` takes several files at once. */
      { value: 'upload', label: 'Bulk upload', icon: LMSIcons.html('upload-tray', 18) },
    ]);
  /* NEW FOLDER IS HIDDEN, behind the same switch the folder ROWS are (owner call
     2026-09-09: *"hide this new folder creation for now"*). It follows from
     `SHOW_FOLDERS`: with no folder rows in the table there is nowhere for a new
     folder to appear, so creating one would write a container the admin cannot
     see and cannot file anything into.

     One switch, not two — flipping `SHOW_FOLDERS` back brings the rows and the
     way to make them at the same time, which is the only combination that works.

     It sat below a rule because it adds a CONTAINER, not content, and was
     omitted rather than disabled at `MAX_DEPTH`: a permanently dead row three
     levels down is worse than a menu one item shorter. */
  if (SHOW_FOLDERS && canCreateFolderHere()) {
    items.push({ separator: true },
      { value: 'folder', label: 'New Folder', icon: MENU_FOLDER_ICON });
  }
  btn.setAttribute('aria-expanded', 'true');
  LMSMenu.open(btn, items, value => {
    btn.setAttribute('aria-expanded', 'false');
    if (value === 'upload') { openUploadModal(); return; }
    /* Pre-set to where you are standing, which is the whole point of requirement
       4: New Folder inside Compliance makes a folder in Compliance. */
    if (value === 'folder') { openCreateFolder(selectedFolderId); return; }
    if (value.startsWith('lo:')) { createAuthoredObject(value.slice(3)); }
  }, { align: 'right' });
}

/**
 * `DOM-78` for a type that is written rather than uploaded.
 *
 * Lands in the folder the admin is standing in — creating inside Compliance and
 * getting an unfiled object is the listing disagreeing with the panel.
 */
function createAuthoredObject(type) {
  const def = LO_TYPES.find(t => t.key === type);
  if (!def || !def.built) {
    toast(`${def ? def.label : type} authoring is not built yet.`);
    return;
  }
  /* Create is the same navigation Edit is (owner call 2026-09-08) — the editor
     is one page whether the record exists yet or not. The folder travels so a
     Video created inside Compliance lands in Compliance, which is the listing
     and the editor agreeing about where you were standing. */
  const q = new URLSearchParams({ type: type });
  if (selectedFolderId) { q.set('folder', selectedFolderId); }
  location.href = LMSSpaceStore.go(`learning-object.html?${q.toString()}`);
}

$('addBtn').addEventListener('click', e => { e.stopPropagation(); openAddLearningObject(); });

/* The picker's filter is DERIVED from `GLB-22`'s reader, never typed out here —
   an extension added to `EXT_MAP` has to become pickable without a second edit
   in this file, or the two lists drift and the dialog hides files the importer
   would have taken. The OS dialog still offers "All files", so `DOM-124` (the
   failed-upload report) is not made redundant by this. */
/* =============================================================================
   DOM-133 · Upload modal
   -----------------------------------------------------------------------------
   Add ▸ Upload used to open the OS file dialog immediately. That is the fastest
   possible route and it tells you nothing: the library accepts nine extensions
   with four different size ceilings, and the only way to learn any of it was to
   pick a file and have it refused. This modal is the same upload with the rules
   stated first.

   The formats list is DERIVED from `GLB-22`'s `EXT_MAP` and `MAX_BYTES`, not
   written out here. Those two are already the single source for what the file
   picker offers and what the reader accepts; a third hand-maintained copy in a
   help text is the one that goes stale, and it goes stale silently because
   nothing reads it.

   Dropping onto the TABLE is untouched and still bypasses this. That gesture
   belongs to someone who already knows what fits.
   ============================================================================= */

const UP_TYPES = [
  ['video', 'Video'], ['audio', 'Audio'],
  ['document', 'Documents'], ['scorm', 'SCORM package'],
];

/** "MP4, WebM, MOV" for a type, in `EXT_MAP`'s own order. */
function upExtsFor(kind) {
  const CASING = { mp4: 'MP4', webm: 'WebM', mov: 'MOV', avi: 'AVI', m4v: 'M4V',
                   mp3: 'MP3', m4a: 'M4A', wav: 'WAV', ogg: 'OGG',
                   pdf: 'PDF', ppt: 'PPT', pptx: 'PPTX', doc: 'DOC', docx: 'DOCX',
                   xls: 'XLS', xlsx: 'XLSX', zip: 'ZIP' };
  return Object.keys(LMSFileRead.EXT_MAP)
    .filter(ext => LMSFileRead.EXT_MAP[ext][0] === kind)
    .map(ext => CASING[ext] || ext.toUpperCase())
    .join(', ');
}

const upSize = bytes => bytes >= 1024 * 1024 * 1024
  ? `${Math.round(bytes / (1024 * 1024 * 1024))} GB`
  : `${Math.round(bytes / (1024 * 1024))} MB`;

function renderUploadFormats() {
  $('upFormats').innerHTML = `
    <p class="up-formats__head">What you can upload</p>
    <ul class="up-formats__list">
      ${UP_TYPES.map(([kind, label]) => `
        <li><strong>${esc(label)}</strong> — ${esc(upExtsFor(kind))}
          <span class="up-formats__cap">up to ${upSize(LMSFileRead.MAX_BYTES[kind])}</span></li>`).join('')}
    </ul>
    <p class="up-formats__note">Each file becomes its own learning object, as a draft.
       Names, type and duration are read from the file.</p>`;
}

function openUploadModal() {
  renderUploadFormats();
  setUploadBusy(false);
  $('upBlanket').hidden = false;
  $('upModal').hidden = false;
  requestAnimationFrame(() => $('upDrop').focus());
}

function closeUploadModal() {
  $('upBlanket').hidden = true;
  $('upModal').hidden = true;
  setUploadBusy(false);
}

/* One switch for the whole modal's state: the dropzone and the loader are the
   same region in two conditions, not two regions.
   🚩 `upProgress` — the single batch bar — only appears when there is no ITEM
   LIST to show instead (2026-10-12). It is not dead: a sink without `item` still
   drives it, and the list is strictly better whenever there is one. */
function setUploadBusy(busy, perItem) {
  $('upDrop').hidden = !!busy;
  $('upList').hidden = !(busy && perItem);
  $('upProgress').hidden = !(busy && !perItem);
  $('upClose').disabled = !!busy;
  $('upDone').disabled = !!busy;
  /* The way out of a running batch, and only then — see the markup's note. */
  $('upBackground').hidden = !(busy && perItem);
}

/* `DOM-157` keeps the modal's list in step with the job. Bound once: the monitor
   is the thing that knows a job exists, and a subscription added per upload is
   one more thing to tear down on every path out.
   🚩 RENDERS ONCE, THEN PATCHES — the same rule the background line follows, and
   for the same reason: rewriting this list on every tick (roughly ten a second)
   destroys and recreates every row, so each bar's `width` transition restarts
   from scratch and the bars jump instead of moving. `i == null` is the opening
   render; anything after it names the one row that changed. */
LMSUploadMonitor.onChange((job, i) => {
  const host = $('upList');
  if (!host || !job || job.background) { return; }
  if (i == null || !host.querySelector('.ubg-list')) {
    host.innerHTML = `<p class="up-list__head" id="upListHead">${esc(LMSUploadMonitor.headline())}</p>`
      + LMSUploadMonitor.listHtml();
    return;
  }
  LMSUploadMonitor.patchRow(host, i);
  const head = $('upListHead');
  if (head) { head.textContent = LMSUploadMonitor.headline(); }
});

/**
 * The progress sink `runUpload` writes to while the modal is open.
 *
 * Same three calls as `LMSToast.progress` — `update`, `done`, `fail` — so
 * `runUpload` does not learn that a modal exists; it reports to whatever it was
 * handed. On `done` the modal closes and the TOAST still fires, because the
 * result has to survive the surface that produced it.
 */
function uploadModalSink(files) {
  /* 🚩 THE MODAL NO LONGER OWNS THE PROGRESS — `DOM-157` does, and the modal is
     one of its two readers (2026-10-12). That is what makes *Upload in
     background* a change of SURFACE rather than a handover: pressing it does not
     move a running job from one owner to another at the moment one of them is
     being torn down, it just stops this reader and starts the other.
     The batch-bar sink below is still here for a caller with no file list — a
     drop on the TABLE reports to `LMSToast.progress`, which has no `item`. */
  setUploadBusy(true, true);
  const sink = LMSUploadMonitor.begin(files || [], { host: $('addBtn') });
  return Object.assign({}, sink, {
    update(text, pct) {
      $('upProgressLabel').textContent = text;
      $('upProgressBar').style.width = `${Math.max(0, Math.min(100, pct || 0))}%`;
    },
    /* The monitor fires the toast and clears the pill; the modal's only extra
       job is to shut, and only if it is still the one being looked at. */
    done(text) { closeUploadModal(); sink.done(text); },
    fail(text) { closeUploadModal(); sink.fail(text); },
  });
}

/* 🚩 CLOSES THE DIALOG, DOES NOT STOP THE JOB. `runUpload` is an async loop that
   reports to a sink; nothing about it is attached to this dialog, which is why
   the batch simply carries on into the pill. The modal is put back to its resting
   state so reopening it offers the dropzone rather than a list it no longer
   renders. */
$('upBackground').addEventListener('click', () => {
  LMSUploadMonitor.background($('addBtn'));
  $('upBlanket').hidden = true;
  $('upModal').hidden = true;
  setUploadBusy(false);
});

$('upClose').addEventListener('click', closeUploadModal);
$('upDone').addEventListener('click', closeUploadModal);
$('upBlanket').addEventListener('click', () => { if (!uploading) { closeUploadModal(); } });
$('upDrop').addEventListener('click', () => $('loUploadInput').click());
$('upDrop').addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('loUploadInput').click(); }
});
/* The modal's own drop target. `DOM-120`'s table overlay is a separate one and
   stays exactly as it was — this only catches what lands inside the dialog. */
['dragenter', 'dragover'].forEach(t => $('upDrop').addEventListener(t, e => {
  if (!e.dataTransfer || !e.dataTransfer.types.includes('Files')) { return; }
  e.preventDefault(); e.stopPropagation();
  $('upDrop').classList.add('is-over');
}));
['dragleave', 'drop'].forEach(t => $('upDrop').addEventListener(t, () => $('upDrop').classList.remove('is-over')));
$('upDrop').addEventListener('drop', async e => {
  if (!e.dataTransfer) { return; }
  e.preventDefault(); e.stopPropagation();
  const plan = await planDrop(e.dataTransfer, selectedFolderId);
  runUpload(plan, uploadModalSink(plan.files.map(f => f.file)));
});

$('loUploadInput').accept =
  Object.keys(LMSFileRead.EXT_MAP).map(e => '.' + e).join(',');
$('loUploadInput').addEventListener('change', e => {
  const files = [...(e.target.files || [])];
  e.target.value = '';                     // so the same file can be picked twice
  if (!files.length) { return; }
  runUpload({ files: files.map(f => ({ file: f, folderId: selectedFolderId })), folders: 0 },
            $('upModal').hidden ? null : uploadModalSink(files));
});

/* ---- DOM-120 · the drop target -------------------------------------------
   A counter, not a boolean: `dragleave` fires when the cursor crosses into a
   CHILD element, so a single flag flickers the overlay off over every row it
   passes. Counting enters and leaves is the standard fix. -------------------- */
let dragDepth = 0;
const loShell = $('loShell');

function dropVisible(on) {
  $('loDrop').classList.toggle('is-on', on);
  loShell.classList.toggle('is-dropping', on);
}

loShell.addEventListener('dragenter', e => {
  if (!e.dataTransfer || !e.dataTransfer.types.includes('Files')) { return; }
  e.preventDefault();
  dragDepth++;
  const where = selectedFolderId ? LMSFolders.nameOf(selectedFolderId) : 'All Objects';
  $('loDropTitle').textContent = `Drop to add files to ${where}`;
  dropVisible(true);
});
loShell.addEventListener('dragover', e => {
  if (!e.dataTransfer || !e.dataTransfer.types.includes('Files')) { return; }
  e.preventDefault();
  e.dataTransfer.dropEffect = 'copy';
});
loShell.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) { dropVisible(false); }
});
loShell.addEventListener('drop', async e => {
  if (!e.dataTransfer) { return; }
  e.preventDefault();
  dragDepth = 0;
  dropVisible(false);
  if (uploading) { LMSToast.info('An upload is already running.'); return; }
  /* Read the plan before awaiting anything: `webkitGetAsEntry` handles are only
     valid during the event, and one `await` too early loses the whole tree. */
  const plan = await planDrop(e.dataTransfer, selectedFolderId);
  runUpload(plan);
});

/* `DOM-69`'s inline folder editor lived here, wired to the Folder column. Both are
   gone with the column (owner call 2026-08-31) — deleted, not left as unreachable
   handlers, which is exactly the `.lap-thumb-*` mistake §15.3 is still carrying.
   `DOM-69` itself is untouched and still serves `CRS-01`.

   Refiling an object is now the Edit panel's Folder field — a `GLB-23` dropdown
   `DOM-78` already had. There is no bulk move on this page and never was; worth
   adding to the bulk bar if refiling in batches turns out to be common.
   ------------------------------------------------------------------------- */

/* =============================================================================
   DOM-122 · Folder settings  ·  who can see into this folder
   -----------------------------------------------------------------------------
   The one thing a folder has that an object does not is a boundary. An object's
   audience is decided by the courses that use it; a folder is a place, and a
   place can be off-limits.

   Two states and nothing in between, because a half-restricted folder is a
   question nobody can answer:

     Everyone   every learning admin sees it. The default, and what every seeded
                folder is today.
     Restricted visible only to the named segments. `DOM-105`'s audiences from
                `_segments.seed.js`, not a free-text list — the same rule `L2`
                applies to skills applies here: named entities, maintained where
                they are owned.

   **Restriction is inherited, not per-level.** A child of a restricted folder is
   restricted by its parent whether or not it says so itself, because the only way
   to reach it is through the parent. The panel says so rather than letting an
   admin set a wider audience on a child and believe it.

   🚩 There is no folder table and no folder-permission column in
   `LMS Data/schema.sql` — §12.13 covers the folders themselves; this adds
   `restrictedTo` to the same gap. Raised as §12.43.
   ============================================================================= */
/* `DOM-122` moved to `lms-folder-access.js` on 2026-09-02, when `CRS-01`'s
   category rows needed the same panel. Two pages, one implementation — the part
   that must not be duplicated is the inheritance rule, which is also the part
   nobody would have kept in step.

   The module owns the panel and the write; this page still owns
   `loFolders`, so it hands the array in and takes the new one back.

   There were two thin aliases here, `folderRestriction` and
   `inheritedRestriction`, kept because "the row's lock icon and its tooltip
   read them in four places". The lock moved into `DOM-122` as `lockHtml` — it
   asks both questions itself — so the four readers became none and the aliases
   are gone with them. */

/* `DOM-122`, the SAME panel the folders use (owner call 2026-09-04). The module
   resolves its subject through an injectable `nodeById` now, which is what lets
   an object be one: it is handed itself as a node whose `name` is its title and
   whose `restrictedTo` is the list the panel writes.

   🚩 §12.72 is only half closed by this. The INTERACTION is settled — same
   panel, same segments, same wording — but the STORAGE is not: a learning object
   has no access column in `schema.sql` and none in the seed, so the list lives on
   the record and in the store's delta. And the cascade is still undecided: an
   object inside a restricted folder is already restricted by inheritance, so
   whether this list overrides the folder's or narrows it further is an owner
   call, and `GLB-03` is the indicator that would have to show which. */
/* 🚩 `startObjectInlineRename` / `cancelObjectInlineRename` / `objectInlineHint`
   / `commitObjectInlineRename` DELETED 2026-10-26 with the pencil that opened
   them. The write they did — `title` straight onto the record through `GLB-17` —
   now happens only in `OBJ-02`, which is also the one that knows a title change
   is a `GLB-45` minor field. That was the quiet cost of editing it here: the
   listing wrote the record without ever touching the unpublished-changes
   baseline. */


function openFolderSettings(id) {
  LMSFolderAccess.open(id, {
    folders: () => loFolders,
    setFolders: next => {
      loFolders = next;
      if (window.LMSContentFolders) { LMSContentFolders.set(next); }
    },
    rootLabel: 'All Objects',
    noun: 'folder',
    onChange: () => { reinitFolders(); renderFolderFilter(); },
  });
}

/* =============================================================================
   Download  ·  only ever the real thing
   -----------------------------------------------------------------------------
   The hard part of Download in this preview is not the plumbing, it is honesty.
   There is no backend to stream from (§16: preview pages never fetch), so most
   objects have no retrievable bytes at all — a seeded video is a row, not a file.

   So `downloadable()` answers one question: is there content here that IS the
   object? Three cases where the answer is yes, and they are not consolation
   prizes — each is the object itself:

     scorm / xapi   the package, from `packageBytesFor` — the uploaded zip, or the
                    seeded one via `LMS_SCORM_PACKAGE_BYTES`
     rich_page      the composed page, through `DOM-117`'s own `toHtml`
     rich_text      the authored page body

   Everything else returns null and says so plainly rather than handing over a
   plausible-looking file. A download that produces a 0-byte MP4 named after a
   real video is worse than a message explaining there is nothing to stream.

   `docPages` is deliberately NOT treated as downloadable. It is extracted TEXT
   from a document, not the document — exporting it as "Download" would quietly
   substitute a derivative for the file the admin asked for.
   ============================================================================= */

/** `{ name, data, mime }` when the object's own content is in hand, else null. */

/* A standalone document, not a fragment: the export has to open in a browser on
   its own, which means a doctype, a charset and the page styles it was authored
   against. */



/**
 * A folder as a zip.
 *
 * Real files where they exist, and a `CONTENTS.txt` manifest that lists
 * everything — including what could not be included and why. The manifest is the
 * part that makes the archive trustworthy: without it an admin unzips six files
 * out of a folder of twenty and has no way to know the other fourteen were
 * skipped rather than missing.
 *
 * Nested folders keep their paths, so unzipping reproduces the tree.
 */
function downloadFolder(f) {
  const ids = LMSFolders.subtreeIds(f.id);
  const inside = objects.filter(o => ids.has(o.folderId));
  if (!inside.length) {
    toast(`“${f.name}” is empty — there is nothing to download.`, { type: 'error' });
    return;
  }

  const relPath = folderId => folderPath(folderId)
    .slice(folderPath(f.id).length - 1)          // from this folder down
    .map(x => LMSZip.safeName(x.name)).join('/');

  const entries = [];
  const included = [], skipped = [];
  inside.forEach(o => {
    const d = downloadable(o);
    const dir = relPath(o.folderId);
    if (d) {
      entries.push({ name: `${dir}/${d.name}`, data: d.data });
      included.push(`${dir}/${d.name}`);
    } else {
      skipped.push(`${dir}/${o.title} — ${TYPE_LABEL[o.objectType] || o.objectType}`);
    }
  });

  const manifest = [
    `${f.name} — exported ${new Date().toISOString().slice(0, 10)}`,
    '',
    `${inside.length} learning object${inside.length === 1 ? '' : 's'} in this folder and below.`,
    '',
    `INCLUDED (${included.length})`,
    ...(included.length ? included.map(x => `  ${x}`) : ['  (none)']),
    '',
    `NOT INCLUDED (${skipped.length})`,
    '  These are streamed from the content server, which this preview does not have.',
    ...(skipped.length ? skipped.map(x => `  ${x}`) : ['  (none)']),
  ].join('\n');
  entries.push({ name: `${LMSZip.safeName(f.name)}/CONTENTS.txt`, data: manifest });

  const blob = LMSZip.zip(entries);
  LMSZip.download(blob, LMSZip.safeName(f.name, 'folder') + '.zip');
  toast(included.length
    ? `“${f.name}” downloaded — ${included.length} file${included.length === 1 ? '' : 's'}`
      + (skipped.length ? `, ${skipped.length} listed in CONTENTS.txt but not included.` : '.')
    : `“${f.name}” downloaded — CONTENTS.txt only. None of its ${inside.length} objects hold a file here.`);
}

/**
 * One course card for the archive dialog: what it is, and who is on it.
 *
 * The headcount is the point. "Used in 2 courses" is a fact about the library;
 * "used in 2 courses with 47 people between them" is the fact an admin is
 * actually deciding on, and it is the one the Used In column cannot show.
 *
 * A course that is not in this preview's catalogue still gets a card — named,
 * without a count, and saying so — for the same reason `DOM-129` lists it rather
 * than hiding it: a missing row reads as a bug, a row that explains itself does
 * not.
 */

/**
 * Clone one object into the same folder.
 *
 * A clone is a NEW record and starts as one: draft, v1, no views, used by
 * nothing. Carrying the original's status would publish something nobody
 * reviewed, and carrying its used-in count would claim courses that reference the
 * ORIGINAL — the same reasoning the copy-to-folder path used before it was
 * removed, which is where the title suffix comes from too.
 *
 * Named within the destination folder only: two folders may hold the same title,
 * and numbering across the whole library would count against objects the admin
 * cannot see.
 */
/** The default name a clone would take: `(copy)`, then `(copy 2)`, numbered
    within the DESTINATION FOLDER only — two folders may hold the same title, and
    numbering across the library would count against objects the admin cannot
    see. Split out so the dialog can seed the field with it. */

/* Asks for the name first (owner call 2026-09-07). The `(copy)` suffix is a
   sensible default and rarely the name anyone wants to keep — offering it in a
   field, selected, is one keystroke away from accepting it and no more work than
   renaming afterwards. A duplicate title in the same folder is refused here
   rather than silently re-suffixed: the admin typed it, so the dialog says the
   name is taken instead of quietly using a different one. */


/**
 * A set of objects as a zip. The engine behind both exports.
 *
 * Extracted from `downloadFolder` when the bulk bar gained Export (owner call
 * 2026-09-02): a folder export and a selection export differ only in what is in
 * the list and what the file is called. Two copies would have been two answers to
 * "which objects can actually be packaged" and two manifests wording the same
 * exclusion differently.
 *
 * `dirOf` is the one thing that varies: a folder export nests by its own subtree
 * so the zip mirrors the shelf, and a selection is a flat list from anywhere, so
 * it files each object under the folder it came from.
 */
function exportObjects(list, label, dirOf) {
  const where = dirOf || (o => (o.folderId ? folderPath(o.folderId).map(x => LMSZip.safeName(x.name)).join('/') : ''));
  const entries = [];
  const included = [], skipped = [];
  list.forEach(o => {
    const d = downloadable(o);
    const dir = where(o);
    if (d) {
      const name = dir ? `${dir}/${d.name}` : d.name;
      entries.push({ name, data: d.data });
      included.push(name);
    } else {
      skipped.push(`${dir ? dir + '/' : ''}${o.title} — ${TYPE_LABEL[o.objectType] || o.objectType}`);
    }
  });

  const manifest = [
    `${label} — exported ${new Date().toISOString().slice(0, 10)}`,
    '',
    `${list.length} learning object${list.length === 1 ? '' : 's'}.`,
    '',
    `INCLUDED (${included.length})`,
    ...(included.length ? included.map(x => `  ${x}`) : ['  (none)']),
    '',
    `NOT INCLUDED (${skipped.length})`,
    '  These are streamed from the content server, which this preview does not have.',
    ...(skipped.length ? skipped.map(x => `  ${x}`) : ['  (none)']),
  ].join('\n');
  entries.push({ name: 'CONTENTS.txt', data: manifest });

  LMSZip.download(LMSZip.zip(entries), LMSZip.safeName(label, 'export') + '.zip');
  /* *Downloaded*, matching the menu's own word (owner call 2026-10-26). A
     toast that reports an Export after a button that said Download is the
     second vocabulary the rename was meant to end. */
  toast(included.length
    ? `Downloaded ${included.length} file${included.length === 1 ? '' : 's'}`
      + (skipped.length ? `, ${skipped.length} listed in CONTENTS.txt but not included.` : '.')
    : `Downloaded CONTENTS.txt only — none of the ${list.length} objects hold a file here.`);
}

/* ---- DOM-123 · Folder rename ---------------------------------------------
   A panel, matching Move and Settings: the three folder actions are one family
   and three different shapes for them is three things to learn.

   It has been through two earlier forms worth not repeating — `prompt()`, which
   the embedded preview blocks outright, and an inline cell editor, which put a
   text input inside a row whose other columns were still live.
   ------------------------------------------------------------------------- */
let rnId = null;

function startFolderRename(id) {
  const f = LMSFolders.byId(id);
  if (!f) { return; }
  rnId = id;
  const path = folderPath(id).slice(0, -1).map(x => x.name).join(' / ');
  $('rnWhere').textContent = path ? `Name — in ${path}` : 'Name — in All Objects';
  $('rnInput').value = f.name;
  rnHint();
  $('rnBlanket').hidden = false;
  $('rnModal').hidden = false;
  requestAnimationFrame(() => { $('rnInput').focus(); $('rnInput').select(); });
}

/* ---- Inline rename in the crumb (owner call 2026-09-02) ------------------
   The panel above still exists and is still what the row kebab opens, because
   from a ROW you are renaming a folder you are looking at in a list and the
   panel's "in Compliance / Branch Operations" context line is worth having. In
   the crumb you are standing inside the thing, the context is the trail itself,
   and a panel to change one word is a second surface over a page that already
   shows you the word. Same validator either way — `folderNameError`. */

/* Both hosts repaint on every open, close and commit. Cheaper than working out
   which one is showing the editor, and it cannot be wrong: a rename changes the
   crumb's label, the row's name, the folder filter and the download button's
   tooltip, and `renderCrumbs` is where `syncFolderTools` already hangs. */
function repaintFolders() {
  renderFolderFilter();
  renderCrumbs();
  renderTable();
}

function startFolderInlineRename(id) {
  if (!LMSFolders.byId(id)) { return; }
  renamingFolderId = id;
  renderCrumbs();
  renderTable();
  /* One editor exists at a time, so one query finds it wherever it opened. */
  const box = document.querySelector('[data-frn-input]');
  if (box) { requestAnimationFrame(() => { box.focus(); box.select(); }); }
}

function cancelFolderInlineRename() {
  renamingFolderId = null;
  renderCrumbs();
  renderTable();
}

/** Live, so ✓ is never a button that reports a problem — same rule as the modal. */
function folderInlineHint() {
  const box = document.querySelector('[data-frn-input]');
  const hint = document.querySelector('[data-frn-hint]');
  const ok = document.querySelector('[data-frn-ok]');
  if (!box || !renamingFolderId) { return ''; }
  const err = folderNameError(renamingFolderId, box.value);
  if (hint) { hint.textContent = err; }
  box.classList.toggle('sds-input--error', !!err);
  if (ok) { ok.disabled = !!err; }
  return err;
}

function commitFolderInlineRename() {
  const id = renamingFolderId;
  const box = document.querySelector('[data-frn-input]');
  if (!id || !box) { return; }
  const name = (box.value || '').trim();
  const f = LMSFolders.byId(id);
  /* An unchanged name is a cancel, not an error — the admin opened the editor and
     changed their mind, which is not a thing to complain about. */
  if (!f || name === f.name) { cancelFolderInlineRename(); return; }
  if (folderInlineHint()) { box.focus(); return; }

  loFolders = loFolders.map(x => x.id === id ? Object.assign({}, x, { name }) : x);
  if (window.LMSContentFolders) { LMSContentFolders.set(loFolders); }
  reinitFolders();
  renamingFolderId = null;
  repaintFolders();
  toast(`Renamed to “${name}”.`);
}

function closeFolderRename() {
  rnId = null;
  $('rnBlanket').hidden = true;
  $('rnModal').hidden = true;
}

/**
 * Is this a legal new name for that folder? One rule, two editors.
 *
 * Extracted when the crumb gained an inline rename (2026-09-02): the panel and
 * the crumb are two ways to rename the same thing, and two copies of "unique
 * inside its parent" is how one of them ends up accepting a name the other
 * refuses. Returns the message, or `''` when the name is fine.
 */
function folderNameError(id, raw) {
  const f = LMSFolders.byId(id);
  if (!f) { return ''; }
  const name = (raw || '').trim();
  if (!name) { return 'Give the folder a name.'; }
  const clash = (loFolders || []).some(x => x.id !== id
    && (x.parentId || null) === (f.parentId || null)
    && x.name.toLowerCase() === name.toLowerCase());
  return clash ? `There is already a folder called “${name}” here.` : '';
}

/** Validates as you type, so Rename is never a button that reports a problem. */
function rnHint() {
  const f = rnId ? LMSFolders.byId(rnId) : null;
  if (!f) { return; }
  const name = ($('rnInput').value || '').trim();
  const hint = $('rnHint');
  const err = folderNameError(rnId, name);
  hint.textContent = err || 'Folder names have to be unique inside their parent.';
  hint.classList.toggle('cf-field__hint--error', !!err);
  $('rnInput').classList.toggle('cf-field__input--error', !!err);
  $('rnSave').disabled = !!err || name === f.name;
}

function commitFolderRename() {
  const id = rnId;
  const f = id ? LMSFolders.byId(id) : null;
  if (!f) { closeFolderRename(); return; }
  const name = ($('rnInput').value || '').trim();
  if (!name || name === f.name) { closeFolderRename(); return; }
  loFolders = loFolders.map(x => x.id === id ? Object.assign({}, x, { name }) : x);
  if (window.LMSContentFolders) { LMSContentFolders.set(loFolders); }
  reinitFolders();
  closeFolderRename();
  renderFolderFilter();
  toast(`Renamed to “${name}”.`);
}

$('rnClose').addEventListener('click', closeFolderRename);
$('rnCancel').addEventListener('click', closeFolderRename);
$('rnBlanket').addEventListener('click', closeFolderRename);
$('rnSave').addEventListener('click', commitFolderRename);
$('rnInput').addEventListener('input', rnHint);
$('rnInput').addEventListener('keydown', e => {
  if (e.key === 'Enter' && !$('rnSave').disabled) { e.preventDefault(); commitFolderRename(); }
});

/* ---- Folder delete ------------------------------------------------------- */
function deleteFolder(f) {
  /* Counted before the question is asked. "Delete Compliance?" with 15 objects
     behind it is a different decision from an empty one, and the admin cannot see
     inside a folder they are about to remove. */
  const n = folderItemCount(f.id);
  if (n) {
    toast(`“${f.name}” still holds ${n} item${n === 1 ? '' : 's'}. Move them out first — deleting a folder must not take its contents with it.`,
          { type: 'error' });
    return;
  }
  const parent = f.parentId || null;
  loFolders = loFolders.filter(x => x.id !== f.id);
  reinitFolders();
  /* If that was the folder we were standing in, standing there is no longer a
     place — walk up to its parent rather than rendering an empty ghost. */
  if (selectedFolderId === f.id) { enterFolder(parent); }
  renderFolderFilter();
  toast(`Folder “${f.name}” deleted.`);
}

/* `LMSFolders` holds the array by closure, so any structural edit has to hand it
   the new one. One helper, because three call sites needed it separately. */
function reinitFolders() {
  LMSFolders.init({
    get: () => loFolders,
    set: next => {
    loFolders = next;
    if (window.LMSContentFolders) { LMSContentFolders.set(next); }
  },
    countKey: 'objectCount',
    /* Passed here too: `init` replaces the whole config, so dropping `owner`
       would leave every folder created after the first delete without one. */
    owner: () => CURRENT_ADMIN,
  });
}

/* `subtreeHeight` moved to `GLB-29` with the dialog that was its only caller. */

/* `mfIllegal` and this page's `openMoveFolder` went to `GLB-29` on 2026-09-07.
   The three ways a folder move goes wrong — into itself, into its own descendant
   (which cuts the branch off from the root), or into a place too shallow to hold
   its subtree — are each silent corruption rather than an error if unchecked, and
   they are now checked in ONE place for both pages. `openMoveFolder` is defined
   further down as a thin call into the module. */

/* Reparenting rewrites the depth of the folder AND everything under it. Without
   that, the next `MAX_DEPTH` check reads a stale number and lets the tree grow
   past the cap. */
function reparentFolder(f, targetId) {
  const target = targetId ? LMSFolders.byId(targetId) : null;
  const delta = (target ? target.depth + 1 : 0) - f.depth;
  const ids = LMSFolders.subtreeIds(f.id);
  loFolders = loFolders.map(x => ids.has(x.id)
    ? Object.assign({}, x, {
        depth: x.depth + delta,
        parentId: x.id === f.id ? (targetId || null) : x.parentId,
      })
    : x);
  reinitFolders();
}

/* =============================================================================
   `DOM-121` · Move to folder — now `GLB-29` (`lms-move-to.js`)
   -----------------------------------------------------------------------------
   Extracted 2026-09-07. The dialog, its browse-one-level model, the whole-tree
   search, create-in-place and every legality rule went into the module; what is
   left here is the two things only this page can answer — what moving actually
   WRITES, and the toast that reports it.

   `folderPath` and `subtreeHeight` went too. They were tree arithmetic over
   `LMSFolders`, and keeping a second copy on each page is how "too deep" ends
   up with two answers against one shared shelf (`GLB-28`).
   ============================================================================= */

function openMoveToFolder(ids) {
  LMSMoveTo.open({
    ids: ids,
    rootLabel: 'All Objects',
    noun: 'objects',
    itemFolderId: id => {
      const o = objects.find(x => x.id === id);
      return o ? (o.folderId || null) : null;
    },
    onTreeChange: renderFolderFilter,
    onMoveItems: (moveIds, targetId, where) => {
      const moved = moveIds.map(id => objects.find(o => o.id === id)).filter(Boolean);
      if (!moved.length) { return; }
      moved.forEach(o => LMSObjectStore.save({ ...o, folderId: targetId }, { source: 'OBJ-01' }));
      objects = storeObjects();
      const n = moved.length;
      clearSelection();
      renderFolderFilter();
      toast(n === 1 ? `“${moved[0].title}” moved to ${where}.` : `${n} objects moved to ${where}.`);
    },
  });
}

/* MOVE TO A SPACE (owner call 2026-09-09: *"move to now becomes a space selector
   rather than folder selector"*). `GLB-29` in `mode: 'spaces'`, and the host
   still owns both halves it always owned — what a move WRITES (`GLB-32.place`,
   which removes the record from whichever space held it) and the toast that
   reports it.

   `openMoveToFolder` is left in place and unused by the kebab: the folder tree
   is hidden rather than deleted (`SHOW_FOLDERS`), and the day it returns this
   page needs both verbs. */
/* Which of `GLB-32`'s membership lists an id lives in. `__kind` is the marker
   the merged adapter stamps; an id this page does not hold is an object, which
   is what every caller meant before the merged model existed. */
const spaceKindOf = id => {
  const row = objects.find(o => o.id === id);
  return (row && row.__kind) || 'object';
};

function openMoveToSpace(ids) {
  if (!window.LMSSpaceStore) { return; }
  LMSMoveTo.open({
    ids: ids,
    mode: 'spaces',
    noun: 'objects',
    /* 🚩 THE KIND COMES OFF THE ROW, NOT OFF THE PAGE (2026-11-04). Both of
       these passed the literal `'object'`, which was true while only objects
       could be moved from here. An assessment row's kebab offers Move to as of
       today, and `GLB-32` keys its membership lists BY KIND — `objectIds` and
       `assessmentIds` are different arrays — so a hard-coded `'object'` would
       have read the wrong list for the current space (the dialog opening with
       no origin selected) and then written the assessment's id into
       `objectIds`, where nothing resolves it. The record would have vanished
       from both spaces. */
    itemSpaceId: id => {
      const sp = LMSSpaceStore.spaceOf(spaceKindOf(id), id);
      return sp ? sp.id : null;
    },
    onMoveItems: (moveIds, spaceId, where) => {
      const moved = moveIds.map(id => objects.find(o => o.id === id)).filter(Boolean);
      if (!moved.length) { return; }
      moved.forEach(o => LMSSpaceStore.place(o.__kind || 'object', o.id, spaceId));
      /* 🚩 A MOVE IS AN ACCESS CHANGE, which is why it is logged at all: the
         space is the boundary that decides who can reach the record (`GLB-32`),
         so moving one changes who can see it without changing anything visible
         on the record itself. Exactly the kind of event a log exists for. */
      logBulk(moved, 'object.moved', `Moved to ${where}`);
      const n = moved.length;
      clearSelection();
      renderFolderFilter();
      renderTable();
      /* A WAY ONWARD TO WHERE IT WENT (owner call 2026-10-21: *"have a secondary
         CTA in toast to 'go to that space'"*).
         ---------------------------------------------------------------------
         A move is the one write on this page whose RESULT is somewhere else: the
         record leaves the listing you are looking at the moment you confirm it,
         so the toast is the only thing on screen that still knows where it
         went. `GLB-13` already holds the pattern and the rule it follows — the
         action is a way ONWARD, never an Undo — and `spaces.js` already uses it
         for *Open* on a space it just created.

         🚩 The same tab, scoped. `LMSSpaceStore.link('learning-objects.html',
         id)` rather than the space's landing page (`course-listing.html`, which
         is where `spaces.js` sends you): the admin just moved an OBJECT, so
         landing them on that space's Courses tab would make them find the
         Learning objects tab themselves to see the thing the toast is about.

         🚩 Suppressed in the two cases where the button would be a lie:
         `spaceId` empty (the record was taken OUT of a space and has no
         destination to visit), and a destination that is the space already in
         the URL — a CTA that reloads the page you are on reads as broken. */
      const msg = n === 1 ? `“${moved[0].title}” moved to ${where}.`
                          : `${n} objects moved to ${where}.`;
      const elsewhere = spaceId && spaceId !== LMSSpaceStore.currentId();
      toast(msg, elsewhere ? {
        actionLabel: 'Go to space',
        onAction: () => {
          location.href = LMSSpaceStore.link('learning-objects.html', spaceId);
        },
      } : undefined);
    },
  });
}

function openMoveFolder(id) {
  LMSMoveTo.open({
    folderId: id,
    rootLabel: 'All Objects',
    onTreeChange: renderFolderFilter,
    onMoveFolder: (f, targetId, where) => {
      reparentFolder(f, targetId);
      renderFolderFilter();
      toast(`Folder “${f.name}” moved to ${where}.`);
    },
  });
}

/* ---- DOM-68 · Create folder modal ---------------------------------------- */

let nfParentId = null;

function nfSetHint(err) {
  $('nfHint').textContent = err || 'Learning objects can belong to one folder at a time.';
  $('nfHint').classList.toggle('cf-field__hint--error', !!err);
  $('nfInput').classList.toggle('cf-field__input--error', !!err);
}
function nfRenderParent() {
  $('nfParentLabel').textContent = nfParentId
    ? LMSFolders.nameOf(nfParentId) : 'None — create at top level';
  // Only folders that can still take a child are offerable as a parent.
  $('nfParentList').innerHTML =
    `<button class="folder-filter__option${nfParentId === null ? ' folder-filter__option--selected' : ''}"
             type="button" data-nfparent="">
       <span class="folder-filter__option-name">None — create at top level</span>
     </button>` +
    LMSFolders.parentOptions().map(f => `
      <button class="folder-filter__option${nfParentId === f.id ? ' folder-filter__option--selected' : ''}"
              type="button" data-nfparent="${esc(f.id)}" role="treeitem"
              aria-level="${f.depth + 1}" style="padding-left:${8 + f.depth * 16}px">
        <span class="folder-filter__option-name">${esc(f.name)}</span>
      </button>`).join('');
}
function nfSetParentOpen(open) {
  $('nfParentDd').classList.toggle('folder-filter--open', open);
  $('nfParentList').hidden = !open;
  $('nfParentTrigger').setAttribute('aria-expanded', String(open));
}
function openCreateFolder(presetParentId) {
  nfParentId = presetParentId || null;
  $('nfInput').value = '';
  nfSetHint(null);
  nfRenderParent();
  nfSetParentOpen(false);
  $('nfBlanket').hidden = false;
  $('nfModal').hidden = false;
  $('nfInput').focus();
}
function closeCreateFolder() {
  $('nfBlanket').hidden = true;
  $('nfModal').hidden = true;
  nfSetParentOpen(false);
}

$('nfClose').addEventListener('click', closeCreateFolder);
$('nfCancel').addEventListener('click', closeCreateFolder);
$('nfBlanket').addEventListener('click', closeCreateFolder);
$('nfParentTrigger').addEventListener('click', e => {
  e.stopPropagation();
  nfSetParentOpen($('nfParentList').hidden);
});
$('nfParentList').addEventListener('click', e => {
  const opt = e.target.closest('[data-nfparent]');
  if (!opt) { return; }
  nfParentId = opt.dataset.nfparent || null;
  nfSetParentOpen(false);
  nfRenderParent();
});
$('nfModal').addEventListener('click', e => {
  if (!e.target.closest('#nfParentDd')) { nfSetParentOpen(false); }
});
$('nfInput').addEventListener('input', () => nfSetHint(null));
$('nfInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); $('nfCreate').click(); }
});
$('nfCreate').addEventListener('click', () => {
  const name = $('nfInput').value.trim();
  if (!name) { return nfSetHint('Folder name is required.'); }
  if (loFolders.some(f => f.name.toLowerCase() === name.toLowerCase())) {
    return nfSetHint('A folder with this name already exists.');
  }
  const made = LMSFolders.add(name, nfParentId);
  if (!made) { return nfSetHint(`Folders nest up to ${LMSFolders.MAX_DEPTH} levels.`); }
  closeCreateFolder();
  renderFolderFilter();
  renderTable();
  toast(`Folder “${made.name}” created.`, { type: 'success' });
});

/* ---- Add Learning Object menu ------------------------------------------- */

/* =============================================================================
   Learning-object type registry
   -----------------------------------------------------------------------------
   From the Learning Objects List sheet (owner, 2026-08-19). ONE source for the
   Add menu, the type filter and every label, so the menu and the table can never
   disagree about what a type is called.

   `built: false` types open the panel's not-yet message rather than a broken
   flow — DOM-78 is type-agnostic apart from its stage renderer and settings list,
   so each one is a stage + a settings list, not a new panel.
   ============================================================================= */
const LO_SECTIONS = [
  { key: 'standard', label: 'Standard content' },
  { key: 'package',  label: 'E-learning package' },
  { key: 'web',      label: 'Web / embedded content' },
];

const LO_TYPES = [
  { key: 'scorm', section: 'package', label: 'SCORM',
    sub: 'Upload a SCORM 1.2 or 2004 package', built: true },
  { key: 'xapi', section: 'package', label: 'xAPI',
    sub: 'Upload an xAPI (Tin Can) package', built: true },
  { key: 'cmi5', section: 'package', label: 'cmi5',
    sub: 'Planned — not in this release', built: false, later: true },

  { key: 'video', section: 'standard', label: 'Video',
    sub: 'Upload a file or link a platform URL', built: true },
  { key: 'audio', section: 'standard', label: 'Audio',
    sub: 'Upload an audio file or link a URL', built: true },
  { key: 'document', section: 'standard', label: 'File',
    sub: 'PDF, PPT, DOC, XLSX or Google Suite', built: true },
  { key: 'rich_text', section: 'standard', label: 'Free text',
    sub: 'Write content directly in the editor', built: true },

  { key: 'iframe', section: 'web', label: 'iFrame embed',
    sub: 'Embed an external page inside the player', built: true },
  { key: 'rich_page', section: 'web', label: 'HTML content',
    sub: 'Build a page from section blocks', built: true },
];

/* Icons keyed by type. 18px stroke set, matching the row-action convention.

   The glyphs come from `DOM-98`, not from a copy here. This file had a private
   `LO_TYPE_ICON` map identical to `LMSLoPreview.TYPE_ICON` down to the path data,
   and `CRS-03`'s Add menu needed the same nine — a third copy was the alternative.
   Deleted rather than left as the one that happens to be right today. */
/* 🚩 `typeMark`, NOT A LOCAL `<svg>` AROUND `typeIcon` (2026-11-12). The
   payloads moved to Sapien's 16 grid with the owner's frame, and every
   private wrapper here was a 24 viewBox at its own stroke width — which
   drew the new art two-thirds size in the corner of its box. The module's
   own note predicted this family of bug (*four callers wrote their own
   wrapper, at three stroke widths*); the fix is the renderer it exports. */
const loTypeIcon = k => LMSLoPreview.typeMark(k, 18);

/* =============================================================================
   Where authoring is reached from
   -----------------------------------------------------------------------------
   The flat nine-type `+ Add Learning Object ▾` is gone for good; `Add` (see
   `openAddLearningObject`) is the header's single action and offers only Upload,
   the two authored types and New Folder.

   The other seven types are not orphaned, and this is the answer to §12.42's
   third reading: `DOM-78` is still reached from every row's **Edit**, and from
   `CRS-03`'s *Add new* for the create-inside-a-course case. What is gone is
   "create an empty Video and then go find a file for it", which is the flow the
   drop target replaces.

   `LO_TYPES` stays: it is still the one source for the type labels the table,
   the filter facets and the row actions all read.
   ============================================================================= */

/**
 * Edit — now a NAVIGATION, not a panel (owner call 2026-09-08).
 *
 * `OBJ-02` is a full page: `learning-object.html`. So this listing's job shrinks
 * to working out the URL, and everything that used to be here — the panel, the
 * folder accessor, the save handler, the toast — moved to the page, which is the
 * only place that now knows how to edit an object.
 *
 * The listing does NOT need to refresh afterwards: coming back is a page load,
 * and `GLB-17` reads the store on boot. That is one whole class of staleness
 * gone — the old panel had to hand `renderTable()` a save callback and the two
 * could disagree.
 *
 * `tab` still travels, because a Preview that offered "Edit details" landed on
 * Details and should still land there — it is a query parameter now instead of
 * a panel input.
 */
function openEditor(o, tab) {
  /* 🚩 A FOREIGN KIND GOES TO ITS OWN EDITOR. In a merged space this table
     holds assessments and ILT events, and `learning-object.html` cannot open
     either — it would arrive at an id the object store has never heard of and
     render the not-found state, which reads as the record having been deleted.
     `CONTENT_KIND.editor` is the one place each kind's destination is named. */
  const kind = CONTENT_KIND[o.__kind];
  if (kind) { location.href = LMSSpaceStore.go(kind.editor(o.id)); return; }
  const def = LO_TYPES.find(t => t.key === o.objectType);
  if (!def || !def.built) {
    toast(`${def ? def.label : o.objectType} editing is not built yet.`);
    return;
  }
  location.href = objectEditHref(o.id, tab);
}

/* One place that builds the editor's URL, so the row kebab, the preview panel
   and the bulk list cannot disagree about what its parameters are called. */
function objectEditHref(id, tab, restore) {
  const q = new URLSearchParams({ id: id });
  if (tab === 'settings' || tab === 'details') { q.set('tab', tab); }
  /* 🚩 `?restore=<no>` — the audit-log restore hands the job to `OBJ-02` now
     rather than writing a version itself (owner call 2026-10-28). The editor
     types that version into the form on arrival; see `restoreObjectVersion`. */
  if (restore != null) { q.set('restore', String(restore)); }
  /* SCOPED HERE, at the one place that builds it. `GLB-32`'s delegated click
     handler cannot help: the row's title is `href="javascript:void(0)"` and
     navigates in script, so there is no real href for it to rewrite. Every
     record page opened from inside a space has to be told which space, or its
     own breadcrumb has nothing to carry back (owner call 2026-09-09). */
  return LMSSpaceStore.go(`learning-object.html?${q.toString()}`);
}

/* GLB-13 · Toast. Confirms the action without stealing focus. A thin shim over
   the shared component so every existing call site keeps working; pass a second
   argument for severity — `toast(msg, { type: 'success' })`. */
function toast(message, opts) { return LMSToast.show(message, opts); }

/* ---- Search ------------------------------------------------------------- */

/* The bar is always open now; this stays as a focus helper for the cross-link
   path, which wants the caret in the box on arrival. */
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
  if (e.key === 'Escape') {
    searchTerm = ''; e.target.value = ''; $('searchClear').hidden = true;
    // Escape clears rather than closing — there is no closed state to return to.
    currentPage = 1; renderTable();
  }
});

/* ---- DOM-75 · Filter panel ------------------------------------------------
 * Same draft-then-apply contract as CRS-01: edits stage in `draftFilters` and
 * commit only on Apply, so a half-built filter never disturbs the table.
 * Facets mirror this table's own columns.
 * ------------------------------------------------------------------------- */

const FACETS = [
  { key: 'type',     label: 'Type',     values: () => [...new Set(objects.map(o => o.objectType))],
    labelFor: v => TYPE_LABEL[v],                       match: (o, v) => o.objectType === v },
  /* CATEGORY (owner call 2026-09-09: *"category is a filter in all the pages as
     well"*). It became a filter the moment the tree panel was hidden: the panel
     WAS the filter, and the column that replaced it only reported. Values are
     the ones in use rather than every category that exists — a facet offering
     an option that returns nothing is a dead row. */
  { key: 'folder',   label: 'Category', values: () => [...new Set(objects.map(o => o.folderId).filter(Boolean))],
    labelFor: v => categoryName(v) || v,                match: (o, v) => o.folderId === v },
  { key: 'status',   label: 'Status',   values: () => [...new Set(objects.map(o => o.status))],
    labelFor: v => STATUS_META[v].label,                match: (o, v) => o.status === v },
  { key: 'format',   label: 'Format',   values: () => [...new Set(objects.map(o => o.fileFormat).filter(Boolean))],
    labelFor: v => FORMAT_LABEL[v],                     match: (o, v) => o.fileFormat === v },
  { key: 'source',   label: 'Source',   values: () => [...new Set(objects.map(o => o.provider).filter(Boolean))].sort(),
    labelFor: v => v,                                   match: (o, v) => o.provider === v },
  /* Derived, not a fixed pair: `authored` arrived with Free text, and a hardcoded
     ['url','file'] silently left those objects out of every hosting option. */
  { key: 'hosting',  label: 'Hosting',  values: () => [...new Set(objects.map(o => o.sourceKind).filter(Boolean))],
    labelFor: v => v === 'url' ? 'External link' : v === 'authored' ? 'Authored here' : 'Uploaded file',
    match: (o, v) => o.sourceKind === v },
  { key: 'language', label: 'Language', values: () => [...new Set(objects.flatMap(o => o.languages))],
    labelFor: v => v,                                   match: (o, v) => o.languages.includes(v) },
  { key: 'tagged',   label: 'Skill tag', values: () => ['tagged', 'untagged'],
    labelFor: v => v === 'tagged' ? 'Tagged' : 'Untagged (cannot publish)',
    match: (o, v) => v === 'tagged' ? o.skills.length > 0 : o.skills.length === 0 },
];

const emptyFilters = () => Object.fromEntries(FACETS.map(f => [f.key, []]));
let activeFilters = emptyFilters();
let draftFilters = emptyFilters();

function matchesFilters(o, set) {
  return FACETS.every(f => {
    const chosen = set[f.key];
    return !chosen.length || chosen.some(v => f.match(o, v));
  });
}
const activeFilterCount = () => FACETS.reduce((n, f) => n + activeFilters[f.key].length, 0);

function renderFilterPanel() {
  $('filterPanelBody').innerHTML = FACETS.map((f, i) => {
    const chosen = draftFilters[f.key];
    const badge = chosen.length ? `<span class="filter-accordion-count">${chosen.length}</span>` : '';
    const rows = f.values().map(v => {
      // Counts reflect the other facets — what this option would add.
      const others = { ...draftFilters, [f.key]: [] };
      const n = objects.filter(o => matchesFilters(o, others) && f.match(o, v)).length;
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
/* Straight to `downloadFolder` — the folder is read at click time rather than
   captured when the button was bound, or it would export whichever folder you
   happened to be in when the page loaded. Re-reads `selectedFolderId` and guards,
   because a delete can empty it between paint and click. */
/* Enter commits, Escape cancels — the crumb editor has to be finishable from the
   keyboard, or the pencil is a mouse-only control. On `document`, because the
   editor is re-rendered on every keystroke's validation pass and a listener bound
   to the input would be thrown away with it. */
document.addEventListener('keydown', e => {
  if (!e.target.closest('[data-frn-input]')) { return; }
  if (!renamingFolderId) { return; }
  if (e.key === 'Enter') {
    e.preventDefault();
    commitFolderInlineRename();
    return;
  }
  if (e.key === 'Escape') {
    e.preventDefault(); e.stopPropagation();
    cancelFolderInlineRename();
  }
});

/* Live validation, delegated for the same reason. */
document.addEventListener('input', e => {
  if (!e.target.closest('[data-frn-input]')) { return; }
  if (renamingFolderId) { folderInlineHint(); }
});

$('dlFolderBtn').addEventListener('click', e => {
  e.stopPropagation();
  const f = selectedFolderId && window.LMSFolders ? LMSFolders.byId(selectedFolderId) : null;
  if (!f) { syncFolderTools(); return; }
  downloadFolder(f);
});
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

/* ---- DOM-74 · Settings panel --------------------------------------------- */

const DENSITIES = [['compact', 'Compact'], ['comfort', 'Comfort'], ['extended', 'Extended']];
/* Nothing is hidden by default any more — see `hiddenCols`. Reset puts every
   column back, which is what the button has always promised. */
const DEFAULT_HIDDEN = [];
let density = 'comfort';
// Selection and the title identify the row; they are structural, not optional.
const LOCKED_COLS = new Set(['select', 'title']);

function renderSettings() {
  $('cspDensity').innerHTML = DENSITIES.map(([v, label]) =>
    `<label class="csp-radio-row" data-density="${v}">
       <span class="csp-radio-input${density === v ? ' is-selected' : ''}"><span class="csp-radio-dot"></span></span>
       <span class="csp-radio-label">${label}</span></label>`).join('');
  $('cspColList').innerHTML = COLUMNS.filter(c => c.key !== 'select' && c.key !== 'expand').map(c => {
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

/* ---- Overlay placement + tooltip portal (shared behaviour) --------------- */

function placeOverlay(trigger, menu, opts) {
  const align = (opts && opts.align) || 'left';
  const gap = 4;
  menu.style.visibility = 'hidden';
  menu.style.top = '0px'; menu.style.left = '0px';
  const t = trigger.getBoundingClientRect();
  const m = menu.getBoundingClientRect();
  const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
  const roomBelow = vh - t.bottom;
  const flipUp = roomBelow < m.height + gap && t.top > roomBelow;
  const top = flipUp ? t.top - m.height - gap : t.bottom + gap;
  let left = align === 'right' ? t.right - m.width : t.left;
  left = Math.max(8, Math.min(left, vw - m.width - 8));
  menu.style.top = Math.max(8, Math.min(top, vh - m.height - 8)) + 'px';
  menu.style.left = left + 'px';
  menu.style.visibility = '';
}

const OVERLAY_SEL = '.row-actions__menu, .bab-menu, .folder-filter__list, .sds-tooltip-card, .lo-add-menu';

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


// Hover cards are fixed-positioned; place them as they are revealed.

/**
 * Place a hover card beside its trigger — SDS default placement: to the right,
 * vertically centred on the row, caret on the card's left edge. Flips to the
 * left when the right side has no room, and clamps vertically to the viewport
 * while keeping the caret aimed at the trigger.
 */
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

// Fixed coordinates go stale on scroll — dismiss rather than track. Scrolling
// inside an open overlay is not a reason to close it.
window.addEventListener('scroll', e => {
  const t = e.target;
  if (t && t.closest && t.closest(OVERLAY_SEL)) { return; }
  document.querySelectorAll('.row-actions__menu').forEach(m => m.remove());
  document.querySelectorAll('[data-kebab]').forEach(b => { b.classList.remove('row-actions__btn--active'); b.setAttribute('aria-expanded', 'false'); });
  closeBulkMenus();
}, true);

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') { return; }
  /* `hidden`, not `.is-open` — the rename became a `.cf-modal` on 2026-09-02 and
     this was the one place still asking the old shell a question it could no
     longer answer, so Escape stopped closing it. */
  /* 🚩 `mfModal` DOES NOT EXIST, and this line broke Escape for the whole page.
     -------------------------------------------------------------------------
     PRE-EXISTING, found 2026-10-21 by pressing Escape to close the merged
     space's Add menu. The move-to-folder modal became `GLB-29`'s dialog and its
     markup went with it, but this handler still asked for it — so `$('mfModal')`
     returned null, the second line of the handler threw, and NOTHING after it
     ran: not the failed-uploads close, not `closeBulkMenus`, not the row-menu
     cleanup. Escape silently did nothing on `OBJ-01`, which reads as the key
     not being wired rather than as a crash.
     The line is deleted rather than guarded: `closeMoveToFolder` does not exist
     either, so a guard would have preserved a branch that could never do
     anything. The other two are guarded, because a page that drops one of
     those modals later should lose that branch, not the whole key. */
  if ($('rnModal') && !$('rnModal').hidden) { closeFolderRename(); return; }
  if ($('fuModal') && !$('fuModal').hidden) { closeFailedUploads(); return; }
  closeBulkMenus(); closeConfirm();
  document.querySelectorAll('.row-actions__menu').forEach(m => m.remove());
});

/* ---- Boot --------------------------------------------------------------- */

/* Seed arrives as a global from `_objects.seed.js`, loaded by a <script> tag
   ahead of this file — not fetched. `fetch()` fails on file://, and this page
   must open by double-clicking with no server running. */
if (Array.isArray(window.LMS_OBJECT_SEED)) {
  /* `GLB-17`. The repository reads through the store rather than owning the seed
     array, because `CRS-03` edits the same records — an object opened from inside
     a course is not a copy of this one, it IS this one. */
  LMSObjectStore.init(window.LMS_OBJECT_SEED);
  /* Before the first read: the two demo records need their baseline in place or
     the first render draws them without a mark and the subscribe below repaints
     them with one, which reads as the table flickering. */
  materialiseHeldEdits();
  objects = storeObjects();
  /* A change made on the course builder — in another tab, or before navigating
     here — lands without a reload. */
  LMSObjectStore.subscribe(() => {
    const sel = new Set(objects.filter(o => o.selected).map(o => o.id));
    objects = storeObjects();
    objects.forEach(o => { o.selected = sel.has(o.id); });
    seedObjectFolders();
    renderFolderFilter();
    renderTable();
  });
  seedObjectFolders();
  renderCrumbs();
  renderFolderFilter();

  /* DOM-76 · what a saved view means on OBJ-01. The type chip is part of it:
     "Videos, unused, dense" is a type as much as a filter. */
  LMSViews.init({
    key: 'lms.views.obj01.v1',
    resetLabel: 'See all learning objects',
    capture: () => ({
      folderId: selectedFolderId, type: selectedType, search: searchTerm,
      filters: activeFilters, sortKey, sortDir,
      density, hiddenCols: [...hiddenCols], pageSize,
    }),
    apply: v => {
      selectedFolderId = v.folderId ?? null;
      selectedType     = v.type ?? null;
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
  /* Arriving from another module's cross-link — ASM-01 sends the attach target's
     title over as `?q=`. Prefilling the search is what makes the link land on the
     row it promised rather than on page 1 of everything. */
  const q = new URLSearchParams(location.search).get('q');
  if (q) {
    searchTerm = q;
    $('searchInput').value = q;
    $('searchClear').hidden = false;
    setSearchOpen(true);
  }
  renderTable();
} else {
  $('tbody').innerHTML = `<tr><td colspan="16" style="padding:32px;text-align:center;color:var(--sds-text-feedback-error)">
    Seed data missing — <code>_objects.seed.js</code> must load before <code>learning-objects.js</code>.</td></tr>`;
}

/* =============================================================================
   OBJ-06 · Preview panel
   -----------------------------------------------------------------------------
   One panel, three stages. What can actually be rendered differs by type:
     Video        — inline player. Externally hosted sources cannot be embedded
                    without the real provider URL, so those show the platform
                    and link out rather than pretending to play.
     File & PDF   — in-app viewer, per the spec's "controlled player, not
                    download-only". Paged chrome, no download affordance.
     SCORM / xAPI — packages cannot render inline at all; they launch. The panel
                    shows the launch mode and tracking contract instead.
   ============================================================================= */

/* Stays here: `previewMeta` below is OBJ-06's own metadata list, not part of the
   shared stage, and it is the only caller. */
function chip(text) {
  return `<span class="sds-pill">${esc(text)}</span>`;
}

function previewMeta(o) {
  const sm = STATUS_META[o.status];
  const rows = [
    ['Status', `<span class="course-table__status" data-tone="${sm.tone}">${sm.label}</span>`],
    ['Type', `<span class="lo-type"><span class="lo-type__icon lo-type__icon--${o.objectType}">
       <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${typeIcon(o.objectType)}</svg>
     </span>${esc(TYPE_LABEL[o.objectType])}${o.fileFormat ? ` · ${esc(FORMAT_LABEL[o.fileFormat])}` : ''}</span>`],
    ['Source', `${o.sourceKind === 'url' ? 'External · '
                 : o.sourceKind === 'authored' ? 'Authored · ' : 'Uploaded · '}${esc(o.provider || '—')}`],
    ['Duration', o.durationMinutes == null ? '—'
      : isEstimatedDuration(o)
        ? `~${durationLabel(o.durationMinutes)} <span style="color:var(--sds-text-neutral-label);font-size:12px">(estimated)</span>`
        : durationLabel(o.durationMinutes)],
    ['Credits', o.credits != null ? `${o.credits} CPD/CEU` : '—'],
    ['Skills', o.skills.length ? `<span class="sds-pill-group">${o.skills.map(chip).join('')}</span>` : '<em>Untagged — cannot publish</em>'],
    /* Beside Skills, because the editor now has both and the two panels were
       just aligned — a field you can set in one and cannot see in the other is
       the discontinuity that alignment was for. No "cannot publish" here:
       competencies do not gate publishing. */
    ['Competencies', (o.competencies || []).length
      ? `<span class="sds-pill-group">${o.competencies.map(chip).join('')}</span>` : '—'],
    ['Languages', `<span class="sds-pill-group">${o.languages.map(chip).join('')}</span>`],
    ['Version', versionOf(o) ? `v${versionOf(o)}` : '—'],
    ['Used in', o.usedInCount ? `${o.usedInCount} course${o.usedInCount > 1 ? 's' : ''}` : 'Not used yet'],
    ['Views', o.viewCount.toLocaleString()],
    ['Owner', o.owner ? esc(o.owner.name) : '—'],
    ['Last modified', o.lastModified
      ? (() => { const [y, m, d] = o.lastModified.split('-'); return `${+d}/${+m}/${y}`; })() : '—'],
  ];
  if (o.objectType === 'scorm' || o.objectType === 'xapi') {
    rows.splice(2, 0, ['Show as', o.showAs === 'embedded' ? 'Embedded' : 'Pop-up (new tab)']);
  }
  /* A flat grid, not an accordion (owner call 2026-09-07). The fold existed
     because this block sat ABOVE the stage and had to get out of its way; on a
     tab of its own there is nothing to fold away from, and a collapsed accordion
     as the entire content of a tab is a tab that looks empty. */
  return `<div class="lo-meta lo-meta--tab">
    <div class="lo-meta__grid">
      ${rows.map(([k, v]) => `<div class="lo-meta__k">${k}</div><div class="lo-meta__v">${v}</div>`).join('')}
    </div></div>`;
}

/* =============================================================================
   OBJ-06 · THE PANEL IS `LMSLoPreviewPanel` (`lms-lo-preview-panel.js`) since
   2026-11-24 — owner call: *"we have the preview panel that opens on clicking
   the name on the table, reuse it"*, when `OBJ-02` gained a Preview button. The
   markup, head, body, viewer toolbar and open/close moved there unchanged. This
   page keeps the two decisions that are the LISTING's:

     · the footer — EDIT for the current record, RESTORE for an earlier version
       (owner call 2026-11-24; `canRestoreVersion` is the same predicate the
       version kebab uses, and Restore is the `?restore=N` navigation into
       `OBJ-02`, so nothing is written until the admin saves there);
     · the way back — `onBack`, which the audit log passes so its version
       preview can reopen the log.
   ============================================================================= */
const EDIT_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
const RESTORE_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>';

/**
 * @param {object} [opts]
 * @param {function} [opts.onBack] the head's Back chevron — the audit log's.
 */
function openPreview(o, opts) {
  /* A foreign kind (assessment, ILT in a merged space) goes to the surface that
     CAN show it — the same destination its pencil uses. */
  if (o && CONTENT_KIND[o.__kind]) { openEditor(o); return; }
  const no = o && o.__previewVersion;
  const restore = !!no && canRestoreVersion(o, no);
  LMSLoPreviewPanel.open(o, {
    onBack: opts && opts.onBack,
    foot: restore
      ? { label: 'Restore', icon: RESTORE_ICON, onClick: x => restoreObjectVersion(x, x.__previewVersion) }
      : { label: 'Edit', icon: EDIT_ICON, onClick: x => openEditor(x) },
  });
}

function setPreviewOpen(open) { if (!open) { LMSLoPreviewPanel.close(); } }

/* The page's shared backdrop also sits under the filter and column panels; the
   module closes the preview on it, this closes the other two. */
$('loBackdrop').addEventListener('click', () => { setFilterPanelOpen(false); setSettingsOpen(false); });

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { setPreviewOpen(false); setFilterPanelOpen(false); setSettingsOpen(false); }
});

/* The empty state's two actions (2026-10-06). `add` opens the toolbar's own menu
   anchored to ITSELF — one list of ways in, not a second shorter one, and not a
   menu hanging off a button the reader cannot see — and `clear` undoes exactly
   what put the reader in the no-match state. 🚩 Delegated on `document`: the empty state is inserted and
   removed as the list fills and empties, so a listener bound to its buttons
   would die with the first render that had rows. */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-le-act]');
  if (!b) { return; }
  if (b.dataset.leAct === 'add') {
    e.stopPropagation();
    /* Anchored to the button pressed, not to the hidden toolbar one — see
       `openAddLearningObject`'s note. */
    openAddLearningObject(b);
    return;
  }
  searchTerm = '';
  const si = document.getElementById('searchInput'); if (si) { si.value = ''; }
  const sc = document.getElementById('searchClear'); if (sc) { sc.hidden = true; }
  FACETS.forEach(f => { activeFilters[f.key] = []; });
  selectedFolderId = null;
  renderTable();
});
