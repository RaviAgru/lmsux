/* =============================================================================
   DOM-100 · Content picker panel — `CRS-03.1`
   -----------------------------------------------------------------------------
   Pick existing content into a course. A **large** panel (960px) holding the
   repository's own table, reduced to the one thing this surface is for.

   WHAT IS DELIBERATELY NOT HERE, and why:

   · **No Edit and no Settings.** You are choosing, not authoring. Both live one
     click away on the object once it is in the course, and offering them here
     invites an admin to fix an object mid-pick and lose their selection.
   · **The row action is a toggle.** Not in the course → **Add**; already in it →
     **Remove**. A static "In course" label made the panel a one-way door: the only
     way to undo a mistaken pick was to close, find the row in the outline and
     delete it there. Row actions therefore leave the panel OPEN — you are curating
     — while bulk Add closes it, because that is one batch decision.
   · **Bulk selection offers Add and nothing else.** The listing's bulk strip
     carries publish, unpublish and delete; none of them belong to picking.
   · **Folders are a dropdown above the table, not a panel beside it.** At 960px
     there is no room for a 313px tree and a readable table, so this reverts to
     `DOM-67`'s trigger-and-list shape. **No create-folder**: filing content is
     the repository's job, and a half-made folder created mid-pick is a mess
     nobody goes back to tidy.

   Generic over its source, so assessments reuse it rather than growing a second
   near-identical panel:

     LMSContentPicker.open({
       source: 'objects' | 'assessments' | 'questions',
       title: 'Add learning objects',
       existingIds: new Set([...]),   // already in the course — shown, not offered
       alreadyLabel: 'Already in this path', // optional; the tooltip on those rows
       allowUnpublished: false,       // true → ignore the source's publish rule
       pickOne: false,                // true → close on the first pick
       onAdd: records => { … },       // one array, whether 1 or 40 were picked
     });
   ============================================================================= */

window.LMSContentPicker = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const I = {
    close: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    search: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14" stroke-linecap="round"/></svg>',
    chevron: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 6l4 4 4-4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    plus: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 3.5v9M3.5 8h9"/></svg>',
    tick: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5 6.5 12 13 4.5"/></svg>',
    minus: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3.5 8h9"/></svg>',
    pagePrev: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>',
    pageNext: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>',
    filter: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18M6 12h12M10 19h4"/></svg>',
    /* A FUNNEL (owner call 2026-10-01), and the same polygon `CRS-01`, `OBJ-01`
       and `CRS-10` all draw. The sliders glyph above was this panel's alone, so
       the one control every table shares looked different on this one. */
    funnel: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>',
    columns: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16"/></svg>',
  };

  /* Column sets per source. Narrower than the listing's — a picker needs enough
     to tell two similar objects apart and nothing more. */
  /* The picker cannot use `LMSFolders`: that singleton is initialised by the host
     page to the host's OWN entity — course folders, here — while the picker is
     filtering objects or assessments, which keep separate shelves. Reaching for it
     would filter object rows against course folder ids and match nothing. So the
     tree work is local, over whatever array the source names. */
  function folderTree(list) {
    const rows = [];
    const walk = parentId => (list || [])
      .filter(f => f.parentId === parentId)
      .forEach(f => { rows.push(f); walk(f.id); });
    walk(null);
    return rows;
  }
  function subtreeIds(list, id) {
    const out = new Set([id]);
    let grew = true;
    while (grew) {
      grew = false;
      (list || []).forEach(f => {
        if (out.has(f.parentId) && !out.has(f.id)) { out.add(f.id); grew = true; }
      });
    }
    return out;
  }
  const folderName = (list, id) => ((list || []).find(f => f.id === id) || {}).name || '—';

  /* ILT lives in two arrays — the event and its sessions — so the source's cells
     read both. Kept here rather than in the source literal so `rows` and `cell`
     agree about what "this event's sessions" means. */
  const iltSessionsOf = eventId =>
    (window.LMS_ILT_SESSIONS || []).filter(s => s.eventId === eventId);
  /* 16, not 22 (owner call 2026-09-09: *"icon looks too big"*). The objects
     source passes 22 to `formatIcon`, which draws a filled TILE at that size —
     a bare stroked glyph at 22 is the biggest thing on the row and outweighs the
     name beside it. 16 sits on the text. */
  const ILT_MARK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
  const ILT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const iltDateLabel = iso => {
    const d = new Date(iso);
    return isNaN(d) ? '' : `${d.getDate()} ${ILT_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  };

  /* Which single-kind source owns a merged row's rules. Named rather than
     inlined because `addable` and `blockedReason` both dispatch through it, and
     two copies of the same three-way map is how one of them gains a fourth kind
     the other has not heard of. */
  const CONTENT_KIND_SOURCE = r => (r.__kind === 'assessment' ? SOURCES.assessments
                                  : r.__kind === 'ilt' ? SOURCES.ilt
                                  : SOURCES.objects);
  /* The Type column's words for all three kinds. `DOM-98`'s `TYPE_LABEL` covers
     the object types and must not learn the other two — an assessment's
     `objectType` is not an object type, it is this shelf's marker. */
  const CONTENT_KIND_LABEL = { assessment: 'Assessment', ilt: 'ILT event' };
  const contentTypeLabel = r => CONTENT_KIND_LABEL[r.__kind]
    || (window.LMSLoPreview && LMSLoPreview.TYPE_LABEL[r.objectType])
    || r.objectType || '—';

  const SOURCES = {
    objects: {
      label: 'learning object',
      /* SPACES, not folders (owner call 2026-09-09: *"this will now become all
         spaces by default and user can switch to specific spaces"*). The shelf a
         course author browses is the space, which is what actually decides
         whether they may use a record; the folder tree is filing inside one.
         `kind` is what `GLB-32` calls this record type. */
      spaceKind: 'object',
      shelf: 'spaces',
      folderKey: 'folderId',
      folders: () => window.LMS_OBJECT_FOLDERS || [],
      /* Budgeted to the panel. 🚩 The arithmetic below predates 2026-10-01, when
         Skills (210) and Action (112) both left this shelf — the remaining
         columns are deliberately NOT re-widened, because a 596px table in a 960
         panel reads as a list and a stretched one reads as a page. Historic
         sum: 44 + 232 + 105 + 125 + 90 + 210 + 112 = 918, the
         usable width inside a 960 panel. Overflow would scroll the Action column
         out of reach, and it is the only reason this panel exists.

         112 for Action, not 94: "— Remove" needs 84px and the cell keeps 16px of
         right padding, so 94 clipped the label. The title column pays for it — it
         truncates gracefully, a button does not. */
      columns: [
        { key: 'title', label: 'Learning Object', width: 232 },
        { key: 'type', label: 'Type', width: 105 },
        { key: 'folder', label: 'Category', width: 125 },   /* the filing tree, renamed 2026-09-09 */
        { key: 'duration', label: 'Duration', width: 90 },
        /* 🚩 NO SKILLS COLUMN (owner call 2026-10-01: *"skills are no more there
           for learning objects"*). This is not a reversal of §2's skills rule —
           it is a LEFTOVER being cleared. Skills and competencies were hidden at
           LO level on 2026-09-09 (`lo-authoring-panel.js` carries that call), so
           this column had been showing a field the object editor no longer
           offers: data the seed still holds and nothing can change. Course-level
           skills, and the question shelf's below, are untouched. */
      ],
      /* PUBLISHED ONLY, AND THEY ARE FILTERED OUT OF THE LIST RATHER THAN SHOWN
         AND BLOCKED (owner call 2026-09-24: *"one small change in this list, only
         published item will show up in this list"*).
         -----------------------------------------------------------------------
         🚩 This REVERSES the 2026-09-22 call below, which is left in place
         because the reasoning still explains what this file used to do and why.
         The difference between the two calls is what the list is FOR: on the 22nd
         the question was whether adding a draft should be refused, and the answer
         was no — adding is not publishing. The answer now is that a draft should
         not be OFFERED here at all, which is a different claim and a stronger
         one: a picker is a menu, and everything on a menu reads as ready.

         FILTERED, not blocked. A row that is present and refused is the right
         shape for archived — *"why isn't it in the list?"* is a worse question
         than seeing it marked withdrawn, because an admin who archived something
         is looking for it. Nobody looks for a draft they have not finished, so a
         greyed row per unfinished object would be a list of the library's
         housekeeping. `CRS-03`'s **Create new** is still how an object is made
         inside a course, and `L2` still holds those as drafts — so the builder
         can still hold unpublished items; they just do not arrive from here. */
      rows: () => (window.LMSObjectStore ? LMSObjectStore.all() : [])
        .filter(r => r.status === 'published'),
      /* EVERYTHING BUT ARCHIVED (owner call 2026-09-22: *"user can also add
         unpublished LOs, since the user can also create them inside the course
         which are basically draft items — so the user should be able to add all
         types of LOs other than archived ones"*).
         -----------------------------------------------------------------------
         This read `status === 'published'`, on the reasoning that an unpublished
         object in a published course is a hole the learner walks into. The
         reasoning is sound and the GATE was in the wrong place, which the owner's
         own observation is the proof of: `CRS-03`'s **Create new** makes an object
         inside the course and `L2` holds it back as a draft until it has a skill,
         so the builder was already full of unpublished items — and the library's
         own drafts were being held to a stricter rule than an object created two
         clicks away in the same panel. Adding is not publishing. The question
         "is everything in here ready?" belongs to the COURSE's publish, where it
         can be asked about all of them at once.

         ARCHIVED STAYS BLOCKED, and it is a different question: a draft is not
         ready YET, where an archived object has been withdrawn — putting one in a
         course is re-offering something somebody took out of service. `OBJ-01`'s
         own kebab draws the same line (Restore is the only move from there). */
      addable: r => r.status !== 'archived',
      blockedReason: () => 'Archived — restore it in the library before adding it to a course',
      cell: (r, key) => {
        const P = window.LMSLoPreview;
        switch (key) {
          case 'title': return `<div class="cpk-title">
              ${/* The same swap `OBJ-01`'s rows got the same day (2026-09-30):
                   the type glyph, not the coloured format chip. These are the
                   same records in the same shape, and a picker that marked them
                   differently from the library they came out of would be new
                   drift on the day the old drift was removed. */''}
              <span class="cpk-mark">${P.typeMark(r, 16)}</span>
              <span class="cpk-title__text" data-tooltip="${esc(r.title)}">${esc(r.title)}</span>
            </div>`;
          case 'type': return esc(P.TYPE_LABEL[r.objectType] || r.objectType);
          case 'folder': return r.folderId
            ? esc(folderName(SOURCES.objects.folders(), r.folderId))
            : '<span class="cpk-muted">—</span>';
          case 'duration': return P.durationLabel(r.durationMinutes);
          case 'skills': return (r.skills || []).length
            ? `<span class="cpk-chips">${r.skills.slice(0, 2).map(s => `<span class="sds-pill">${esc(s)}</span>`).join('')}${
                r.skills.length > 2 ? `<span class="sds-pill cpk-more" data-tooltip="${esc(r.skills.slice(2).join(' · '))}">+${r.skills.length - 2}</span>` : ''}</span>`
            : '<span class="cpk-muted">Untagged</span>';
          default: return '';
        }
      },
    },

    assessments: {
      label: 'assessment',
      spaceKind: 'assessment',
      shelf: 'spaces',
      folderKey: 'folderId',
      folders: () => window.LMS_ASSESSMENT_FOLDERS || [],
      columns: [
        { key: 'title', label: 'Assessment', width: 262 },
        { key: 'questions', label: 'Questions', width: 95 },
        { key: 'passing', label: 'Pass mark', width: 95 },
        { key: 'folder', label: 'Category', width: 140 },   /* the filing tree, renamed 2026-09-09 */
        { key: 'skills', label: 'Verifies', width: 170 },
      ],
      /* PUBLISHED ONLY, FILTERED OUT RATHER THAN SHOWN AND BLOCKED (owner call
         2026-10-01: *"if it is unpublished, it should not come here"*). The same
         treatment the object shelf took on 2026-09-24, and the reasoning carries
         across unchanged: a row you can see, read and not pick is a row that
         raises a question the list cannot answer. 🚩 It is a stronger rule here
         than there — an unpublished OBJECT can legitimately exist inside a course
         because `CRS-03` creates drafts in place, so the object shelf's gate is
         about where it arrives FROM. An unpublished assessment cannot gate
         anything at all, so there is no reading under which one belongs in this
         list.
         `addable` STAYS. It is the gate `allowUnpublished` opens for a caller
         that wants the drafts, and the filter above honours that flag too — the
         two have to agree or the opt-out would show rows the list had removed. */
      rows: () => (window.LMS_ASSESSMENT_SEED || [])
        .filter(r => (st && st.allowUnpublished) || r.status === 'published'),
      addable: r => r.status === 'published',
      blockedReason: () => 'Only a published assessment can gate a course',
      cell: (r, key) => {
        switch (key) {
          case 'title': return `<div class="cpk-title">
              <span class="cpk-title__text" data-tooltip="${esc(r.code)}">${esc(r.title)}</span>
            </div>`;
          case 'questions': return String((r.items || []).filter(i => i.kind === 'question').length);
          case 'passing': return `${r.passingScore}%`;
          case 'folder': return r.folderId
            ? esc(folderName(SOURCES.assessments.folders(), r.folderId))
            : '<span class="cpk-muted">—</span>';
          case 'skills': return (r.verifiedSkills || []).length
            ? `<span class="cpk-chips">${r.verifiedSkills.slice(0, 2).map(s => `<span class="sds-pill">${esc(s.name)}</span>`).join('')}</span>`
            : '<span class="cpk-muted">None</span>';
          default: return '';
        }
      },
    },

    /* Questions, for `ASM-02.B`'s "Existing questions" (2026-09-04). The third
       source rather than a third panel, which is the whole point of this module
       being generic — everything below is data, and not one line of the panel's
       own behaviour changed to accept it.

       Its shelf is CATEGORIES, not folders: the question bank files by
       `categoryId` against its own tree. Same shape, different key, which is why
       `folderKey` exists. */
    /* ILT EVENTS, not sessions (2026-09-09). A course points at the OFFERING —
       `ILT-01` was restructured the same day for the same reason, and a learner
       chooses which batch to attend at registration, not at authoring. An event
       with no session yet cannot be taken by anybody, so it is shown (the
       absence has to be explainable) and refused. */
    ilt: {
      label: 'ILT event',
      spaceKind: 'ilt',
      shelf: 'spaces',
      folderKey: 'folderId',
      folders: () => window.LMS_CONTENT_FOLDERS || [],
      /* 44 + 250 + 130 + 100 + 120 + 162 + 112 = 918, the usable width in a 960
         panel — the budget `objects` documents. */
      columns: [
        { key: 'title', label: 'Event', width: 250 },
        { key: 'folder', label: 'Category', width: 130 },
        { key: 'sessions', label: 'Sessions', width: 100 },
        { key: 'next', label: 'Next session', width: 120 },
        { key: 'instructors', label: 'Instructors', width: 162 },
      ],
      rows: () => window.LMS_ILT_EVENTS || [],
      addable: ev => iltSessionsOf(ev.id).length > 0,
      blockedReason: () => 'No sessions yet — add one in the ILT builder before putting this in a course',
      cell: (r, key) => {
        const list = iltSessionsOf(r.id);
        switch (key) {
          case 'title': return `<div class="cpk-title">
              <span class="cpk-mark">${ILT_MARK}</span>
              <span class="cpk-title__text" data-tooltip="${esc(r.description || r.name)}">${esc(r.name)}</span>
            </div>`;
          case 'folder': return r.folderId
            ? esc(folderName(SOURCES.ilt.folders(), r.folderId))
            : '<span class="cpk-muted">—</span>';
          case 'sessions': return list.length
            ? `${list.length} session${list.length === 1 ? '' : 's'}`
            : '<span class="cpk-muted">None yet</span>';
          case 'next': {
            const next = list
              .filter(x => x.status !== 'cancelled' && x.startAt)
              .map(x => x.startAt).sort()[0];
            return next ? esc(iltDateLabel(next)) : '<span class="cpk-muted">—</span>';
          }
          case 'instructors': {
            const names = [...new Set(list.flatMap(x => x.instructorIds || []))]
              .map(id => (window.LMS_INSTRUCTORS || []).find(i => i.id === id))
              .filter(Boolean).map(i => i.name);
            if (!names.length) { return '<span class="cpk-muted">Unassigned</span>'; }
            return `<span class="cpk-chips">${names.slice(0, 2).map(n => `<span class="sds-pill">${esc(n)}</span>`).join('')}${
              names.length > 2 ? `<span class="sds-pill cpk-more" data-tooltip="${esc(names.slice(2).join(' · '))}">+${names.length - 2}</span>` : ''}</span>`;
          }
          default: return '';
        }
      },
    },

    /* =======================================================================
       THE MERGED CONTENT SHELF — one list holding all three kinds (2026-11-02)
       -----------------------------------------------------------------------
       Owner call: *"Now that we have only one table for all LOs inside the
       spaces as well so lets keep only one option here as well … add existing —
       opens the table with all LOs now"*. `CRS-03`'s Add menu collapsed its
       three entity rows into one, so the picker it opens has to be one shelf.

       🚩 IT IS A FOURTH SOURCE, NOT A REWRITE OF `objects`. The three below
       still exist and are still opened by name: `ASM-02.B` picks questions,
       and a caller that genuinely wants one kind — a Hindi equivalent, say —
       must keep getting one kind. This is the shelf for *put something in this
       course*, which is now a single question.

       🚩 IT BORROWS THE THREE `rows()` RATHER THAN RE-FILTERING. Each kind's
       publish gate is an owner call with its own reasoning (objects: published
       only, 2026-09-24 · assessments: published only, 2026-10-01 · ILT: all
       events, refused when sessionless). Re-stating them here would be three
       rules in two places, which is how a shelf starts offering a draft the
       library already decided not to offer. Same for `addable` and
       `blockedReason`: both DISPATCH to the kind's own.

       🚩 THE ADAPTER IS `OBJ-01`'s, DELIBERATELY. `itemType`/`objectType` carry
       the kind and `title` is normalised off an event's `name`, which is what
       makes one row renderer, one search, one sort and `LMSLoPreview.typeMark`
       work on all three — the same bargain `mergedContentRows` struck, so a row
       reads the same in the merged library and in this panel. 🚩 `id` stays the
       record's own: `LMSSpaceStore.holds` and `inCourse` key off it. */
    content: {
      label: 'content item',
      /* `label + 's'` is the fallback everywhere this is read, and *content
         items* is not what this list is called. */
      labelPlural: 'content',
      /* A FUNCTION, because the three kinds are three `GLB-32` record types and
         the space filter has to ask the right question per row. */
      spaceKind: r => (r.__kind === 'assessment' ? 'assessment'
                     : r.__kind === 'ilt' ? 'ilt' : 'object'),
      shelf: 'spaces',
      folderKey: 'folderId',
      folders: () => window.LMS_OBJECT_FOLDERS || [],
      /* 44 + 262 + 130 + 140 + 100 + 112 = 788, inside the 918 the `objects`
         shelf documents as the usable width of a 960 panel. Deliberately short
         of it: four columns stretched to fill would be a page, and this is a
         list. */
      columns: [
        { key: 'title', label: 'Content', width: 262 },
        { key: 'type', label: 'Type', width: 130 },
        { key: 'folder', label: 'Category', width: 140 },
        { key: 'duration', label: 'Duration', width: 100 },
      ],
      rows: () => [].concat(
        SOURCES.objects.rows().map(r => Object.assign({}, r, { __kind: 'object' })),
        SOURCES.assessments.rows().map(r => Object.assign({}, r, {
          __kind: 'assessment', itemType: 'assessment', objectType: 'assessment',
          /* An assessment's time limit is the nearest true thing to a duration,
             and one without a limit genuinely has no answer — `null`, so the
             cell prints its own dash rather than a zero. */
          durationMinutes: r.timeLimitMinutes || null,
        })),
        SOURCES.ilt.rows().map(r => Object.assign({}, r, {
          __kind: 'ilt', itemType: 'ilt', objectType: 'ilt',
          /* The list searches and sorts on `title`; an event calls it `name`. */
          title: r.name,
          /* Duration lives on the sitting, not the offering. */
          durationMinutes: null,
        }))),
      addable: r => CONTENT_KIND_SOURCE(r).addable(r),
      blockedReason: r => CONTENT_KIND_SOURCE(r).blockedReason(r),
      cell: (r, key) => {
        const P = window.LMSLoPreview;
        switch (key) {
          /* ONE TITLE CELL FOR THREE KINDS, with the mark `typeMark` already
             draws for each — `DOM-98`'s `TYPE_ICON` grew `assessment` and `ilt`
             on 2026-09-30 for exactly this reason, so there is no private glyph
             to keep in step here. */
          case 'title': return `<div class="cpk-title">
              <span class="cpk-mark">${P.typeMark(r, 16)}</span>
              <span class="cpk-title__text" data-tooltip="${esc(r.title)}">${esc(r.title)}</span>
            </div>`;
          case 'type': return esc(contentTypeLabel(r));
          case 'folder': return r.folderId
            ? esc(folderName(SOURCES.content.folders(), r.folderId))
            : '<span class="cpk-muted">—</span>';
          case 'duration': return r.durationMinutes == null
            ? '<span class="cpk-muted">—</span>'
            : P.durationLabel(r.durationMinutes);
          default: return '';
        }
      },
    },

    questions: {
      label: 'question',
      /* The question bank files by CATEGORY, so the shelf control says so. Every
         other source leaves `shelf` unset and gets "folders". */
      shelf: 'categories',
      folderKey: 'categoryId',
      folders: () => window.LMS_QUESTION_CATEGORIES || [],
      /* 44 + 300 + 120 + 130 + 70 + 154 = 818 inside the 960 panel. The stem gets
         the widest column because two questions in one category are told apart by
         their wording and nothing else. */
      columns: [
        { key: 'title', label: 'Question', width: 300 },
        { key: 'type', label: 'Type', width: 120 },
        { key: 'folder', label: 'Category', width: 130 },
        { key: 'points', label: 'Points', width: 70 },
        { key: 'skills', label: 'Skills', width: 154 },
      ],
      rows: () => (window.LMS_QUESTIONS || []),
      /* `retired` is the one status that cannot be added: `QBK-04` retires an item
         on evidence that it measures whether you have seen it, and putting one
         into a new assessment would re-import the problem. Drafts CAN be added —
         a question is not a course, nothing is published to a learner by adding
         one, and an assessment is itself unpublished while being built. */
      addable: r => r.status !== 'retired',
      blockedReason: () => 'Retired — it was withdrawn on performance evidence',
      cell: (r, key) => {
        switch (key) {
          case 'title': return `<div class="cpk-title">
              <span class="cpk-title__text" data-tooltip="${esc(r.stem)}">${esc(r.stem)}</span>
            </div>`;
          case 'type': return esc((window.LMSAssessmentStore
            ? LMSAssessmentStore.typeLabel(r.questionType)
            : r.questionType));
          case 'folder': return r.categoryId
            ? esc(folderName(SOURCES.questions.folders(), r.categoryId))
            : '<span class="cpk-muted">—</span>';
          case 'points': return String(r.points == null ? '—' : r.points);
          case 'skills': return (r.skills || []).length
            ? `<span class="cpk-chips">${r.skills.slice(0, 2).map(sk => `<span class="sds-pill">${esc(sk.name || sk)}</span>`).join('')}${
                r.skills.length > 2 ? `<span class="sds-pill cpk-more" data-tooltip="${esc(r.skills.slice(2).map(sk => sk.name || sk).join(' · '))}">+${r.skills.length - 2}</span>` : ''}</span>`
            : '<span class="cpk-muted">Untagged</span>';
          default: return '';
        }
      },
    },
  };

  /* One key per row for the type filter: objects filter by `objectType`,
     questions by `questionType`, and assessments have only one kind, so their
     facet is the delivery shape. */
  const typeKeyOf = r => r.objectType || r.questionType || r.questionDisplay || 'assessment';

  const FILTER_FACETS = {
    objects: [
      { key: 'type', label: 'Type',
        options: () => [...new Set(SOURCES.objects.rows().map(typeKeyOf))]
          .map(v => [v, (window.LMSLoPreview && LMSLoPreview.TYPE_LABEL[v]) || v]) },
      { key: 'status', label: 'Status',
        options: () => [['published', 'Published'], ['draft', 'Draft'], ['unpublished', 'Unpublished']] },
    ],
    assessments: [
      /* 🚩 NO STATUS FACET. The shelf is published-only as of 2026-10-01, so every
         row on it has the same status and the three options the facet used to
         offer were one that selected everything and two that could never return a
         row. A filter that cannot change the list is a control you learn to
         distrust.
         It read *Published · Draft · Archived* — the last over the key `retired`,
         relabelled 2026-09-30 so the same status stopped reading as two different
         states depending on the surface. That note is kept here because the KEY
         is still `retired` wherever it survives, and §12.76 is still holding the
         rename. If drafts ever come back to this shelf, the facet comes back with
         exactly those three. */
    ],
    /* 🚩 TYPE ONLY, NO STATUS (2026-11-02). The merged shelf is three
       published-only lists concatenated, so a status facet would be the one
       `assessments` deleted for the same reason: an option that selects
       everything beside two that can never return a row. Type is the facet
       that earns its place here and did not exist on two of the three shelves
       — it is now the only way to ask for just the assessments. */
    content: [
      { key: 'type', label: 'Type',
        options: () => [...new Set(SOURCES.content.rows().map(typeKeyOf))]
          .map(v => [v, CONTENT_KIND_LABEL[v]
            || (window.LMSLoPreview && LMSLoPreview.TYPE_LABEL[v]) || v]) },
    ],
    questions: [
      { key: 'type', label: 'Type',
        options: () => [...new Set(SOURCES.questions.rows().map(typeKeyOf))]
          .map(v => [v, window.LMSAssessmentStore ? LMSAssessmentStore.typeLabel(v) : v]) },
      { key: 'status', label: 'Status',
        options: () => [['active', 'Active'], ['draft', 'Draft'], ['retired', 'Retired']] },
    ],
  };

  /* Ten is the default because it is the one page height that always fits the
     panel without the table scrolling. The other sizes are the listings' own, for
     parity — an admin who knows `CRS-01`'s toolbar should not find this one
     missing a control. */
  const PAGE_SIZES = [10, 25, 50, 100];
  const DEFAULT_PAGE_SIZE = 10;

  let dom = null;
  let cfg = null;
  let st = null;

  /* ---- Shell ------------------------------------------------------------- */

  function build() {
    const backdrop = document.createElement('div');
    /* `.csp-backdrop` shows via `.is-open` and an opacity transition, not via the
       `hidden` attribute — toggling `hidden` left it permanently at opacity 0, so
       the page behind the panel never dimmed. */
    backdrop.className = 'csp-backdrop cpk-backdrop';

    const panel = document.createElement('aside');
    panel.className = 'overlay-panel cpk-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'Add content');
    panel.tabIndex = -1;
    panel.innerHTML = `
      <div class="cpk__head">
        <!-- Back, shown only when a caller opened this panel from its own — the
             DOM-93 Languages field does. Hidden by default, because from
             CRS-03.1 there is nothing behind it to go back TO and an arrow
             pointing at the page would be a lie. .lap__back is the registered
             treatment; same 32px box as Close so the two read as a pair.
             NO BACKTICKS in this comment: it sits inside a template literal, so
             a backtick would terminate the string (master reference section 16). -->
        <button class="lap__back" id="cpkBack" aria-label="Back" data-tooltip="Back" hidden>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
        </button>
        <h2 class="cpk__title" id="cpkTitle">Add content</h2>
        <button class="lap__close" id="cpkClose" aria-label="Close">${I.close}</button>
      </div>

      <!-- Search at the left, filters at the right end, nothing between but the
           spacer. Search is a fixed 340px rather than flexible — stretched
           across the panel it read as the panel's title bar rather than as one
           control; the pills take whatever the right end gives them and wrap
           before they push it. -->
      <div class="cpk__toolbar">
        <!-- DOM-67's shape, deliberately: at 960px a 313px tree beside the table
             would leave the table unreadable. No create-folder — filing is the
             repository's job, not this panel's. -->
        ${/* 🚩 THE SPACE DROPDOWN IS GONE FROM THE TOOLBAR (owner call 2026-10-01:
             *"move spaces as a filter inside filter panel"*). It was a scope
             control sitting beside a search box and ahead of a filter button —
             three ways to narrow one list, arranged as if they were different
             kinds of thing. Space is a filter; it is in the panel with the rest
             of them now, and the toolbar is search plus one funnel. */''}
        <div class="cpk__search">
          ${I.search}
          <input type="text" id="cpkSearch" autocomplete="off" placeholder="Search">
        </div>

        ${/* 🚩 PILLS, NOT A FUNNEL (owner call 2026-11-02: *"convert this into
             pill based quick filters outside itself for space and type of
             object"*, with `[SDS: Pill Filter 45279-64418]`).
             -------------------------------------------------------------
             This REVERSES 2026-10-01's *"show only filter here with funnel icon
             and open the filter panel instead of the floating menu"*, and the
             half of that call which still holds is why: it moved this panel onto
             `DOM-73`'s shell so that *every other table in this product filters
             through that shell*. The consistency argument was right about tables
             with nine facets and wrong about this one, which has TWO — a funnel
             over two cuts is a control that hides what it holds, and the badge
             on it says how many filters are on without saying which.

             The pills name both cuts on the toolbar and carry their own value,
             so the state of the list is readable without opening anything. They
             are generic over the source: `DOM-158` is handed the shelf and the
             source's `FILTER_FACETS`, so the question shelf gets Category · Type
             · Status from the same two lines.

             🚩 AND THE SPACE DROPDOWN IS BACK ON THE TOOLBAR, which the same
             2026-10-01 call removed (*"move spaces as a filter inside filter
             panel"*). It is not the control that left: that was a `GLB-23`
             dropdown sitting beside a search box and ahead of a funnel — three
             ways to narrow one list, arranged as if they were different kinds of
             thing. This is one row of one kind of thing, and Space is a filter
             among the filters rather than a scope control of its own. */''}
        <span class="cpk__toolbar-spacer"></span>

        ${/* 🚩 AT THE RIGHT END (owner call 2026-11-02), where the funnel was.
             -------------------------------------------------------------
             The first placement put them straight after the search, on the
             2026-10-01 reading that *folder first because it is the broader cut:
             you narrow to a shelf and then search within it, and reading them in
             that order matches doing them in it*. That argument belonged to a
             SCOPE control — one dropdown saying where you were standing, which
             you set before you typed. These are filters, they are multi-select
             since the same call, and nothing about them is read before the
             search: they are where the admin goes to adjust a list that is
             already on screen.

             So they sit where every table in this product keeps its filter
             control, which is the right end of the toolbar — the funnel's slot
             on `CRS-01`, `OBJ-01` and `CRS-10`, and the one this panel's own
             funnel occupied until today. The spacer between is what pins them
             there; the search keeps its fixed 340px at the left. */''}
        <span class="cpk__quickfilters" id="cpkPills"></span>
      </div>

      <div class="cpk__shell">
        <div class="cpk__scroll">
          <table class="course-table cpk-table"><colgroup id="cpkCols"></colgroup>
            <thead id="cpkHead"></thead>
            <tbody id="cpkBody"></tbody>
          </table>
        </div>
        <div class="pagination cpk__pager" id="cpkPager"></div>

      </div>

      ${/* 🚩 THE PANEL COMMITS FROM ITS FOOT, NOT A BULK BAR (owner call
           2026-12-11: *"revert back to panel level add button with the number
           of them selected on the left of the footer"*). DOM-72's strip over
           the pager (*N/M selected* · *Select all* · *+ Add selected* · ✕) is
           gone; the count sits at the foot's left and *Add* at its right, the
           shape GLB-30's pick mode and GLB-16 already use. Add stays pressable
           at zero and says what is missing. The row's own Add is unchanged. */''}
      <div class="lo-panel__foot cpk__foot">
        <span class="atc__count" id="cpkCount">None selected</span>
        <span class="atc__foot-spacer"></span>
        <button class="cf-btn cf-btn--primary" id="cpkAdd" type="button">Add</button>
      </div>`;

    /* 🚩 `DOM-73`'s SHELL IS GONE FROM THIS PANEL (2026-11-02, with the pills).
       It was a full-height aside stacked OVER the picker, with its own backdrop
       and a z-index above `.overlay-panel`'s 901 — the ladder `CRS-11` needed on
       the same day. Nothing opens it now: the funnel that did is a pill row, and
       each pill brings its own popover anchored to itself. Deleted rather than
       left unreachable, on the rule a shape nothing uses comes back meaning
       something else; `.cpk-filter-panel` and `.cpk-filter-back` go with it.
       🚩 WHAT THE PANEL WAS COMPENSATING FOR GOES TOO: it covered the table, so
       a tick that filtered live was *a change you could not see until you closed
       the thing that made it*, which is why it needed draft-then-apply. A
       popover leaves the table beside it. `DOM-158` keeps an Apply anyway —
       the SDS node has one, and a multi-select you are half-way through is not
       a filter yet — but it is now a choice rather than a workaround. */
    document.body.appendChild(backdrop);
    document.body.appendChild(panel);

    dom = {
      backdrop, panel,
      title: panel.querySelector('#cpkTitle'),
      back: panel.querySelector('#cpkBack'),
      search: panel.querySelector('#cpkSearch'),
      pills: panel.querySelector('#cpkPills'),
      cols: panel.querySelector('#cpkCols'), head: panel.querySelector('#cpkHead'),
      body: panel.querySelector('#cpkBody'), pager: panel.querySelector('#cpkPager'),
      count: panel.querySelector('#cpkCount'),
    };
    bind();
  }

  /* ---- Data -------------------------------------------------------------- */

  /* `st` is null until `open()` runs, and the panel's shell is built before that —
     so this has to tolerate no state rather than assume some. It did not, and
     reading `st.source` from the template threw while the panel was being
     assembled, which took the whole picker down. */
  const src = () => (st && SOURCES[st.source]) || SOURCES.objects;
  /* 🚩 `allShelfLabel` IS DELETED (2026-11-02). It named the *All spaces* / *All
     categories* row at the top of the shelf's radio list — which a multi-select
     does not have: nothing ticked IS everything, and a checkbox labelled *All*
     beside the real options is a fourth thing to reason about (tick it with two
     others and the list has to decide what you meant). The distinction it was
     protecting, that a picker calling a category a folder tells the admin about
     the wrong tree, survives in the PILL's own label — Space or Category, from
     `onSpaces()`. */
  /* The source's own plural where it has one. Three strings read `label + 's'`
     — the title, the search placeholder and the empty row — and the merged
     shelf's label does not pluralise that way (*content items* is not what the
     list is called). */
  const srcPlural = () => src().labelPlural || `${src().label}s`;
  /* Space-shelved sources read `GLB-32`; the question source keeps its category
     tree, which is a different shelf and not a space. */
  const onSpaces = () => !!(src().spaceKind && window.LMSSpaceStore);

  function visible() {
    const q = st.query.trim().toLowerCase();
    return src().rows().filter(r => {
      /* Selecting a parent selects its whole subtree — picking "Compliance" and
         seeing none of its children's content would read as a broken filter. */
      /* 🚩 `st.folderId` IS A SET SINCE 2026-11-02 (owner call: *"make spaces
         also multi select"*), and the shelf is an OR across what is ticked —
         *show me content from Compliance and from Branch Operations*, which is
         what ticking two boxes means everywhere else in this panel. Empty means
         unfiltered, exactly as `null` did. See `pillDefs` for what this
         reverses and why it is now answerable. */
      if (st.folderId.size) {
        if (onSpaces()) {
          /* 🚩 `spaceKind` MAY BE A FUNCTION (2026-11-02, with the merged
             shelf). A single-kind source states the kind once; the merged one
             holds three `GLB-32` record types in one list and has to ask the
             right question per row, or `holds(sp, 'object', 'asm_004')` would
             answer false and the space filter would silently empty itself of
             two of the three kinds. */
          const kind = typeof src().spaceKind === 'function'
            ? src().spaceKind(r) : src().spaceKind;
          /* 🚩 ONE `holds` PER TICKED SPACE, which is the thing the old note
             said could not be asked. It was right that `holds` takes ONE space
             and cannot answer *is this in either of two* — and wrong that the
             question was therefore unanswerable: it is two questions, and `some`
             is how you ask two. A record belongs to exactly one space (`place`),
             so the OR cannot double-count a row. */
          if (![...st.folderId].some(id => {
            const sp = LMSSpaceStore.get(id);
            return sp && LMSSpaceStore.holds(sp, kind, r.id);
          })) { return false; }
        } else {
          /* The union of every ticked subtree, for the shelves that file by a
             TREE rather than by space — a parent still carries its children. */
          const reach = new Set();
          st.folderId.forEach(id => subtreeIds(src().folders(), id).forEach(x => reach.add(x)));
          if (!reach.has(r[src().folderKey])) { return false; }
        }
      }
      const f = st.filters;
      if (f.type.size && !f.type.has(typeKeyOf(r))) { return false; }
      if (f.status.size && !f.status.has(r.status)) { return false; }
      if (!q) { return true; }
      /* `r.stem` for questions, which have no `title` — without it every search
         term matched the string "undefined" and the table went empty. */
      return String(r.title || r.stem || '').toLowerCase().includes(q)
          || String(r.code || '').toLowerCase().includes(q)
          || (r.skills || []).some(s => String(s.name || s).toLowerCase().includes(q));
    })
    /* ROWS YOU CANNOT PICK SINK TO THE BOTTOM (owner call 2026-10-01, made twice:
       first about already-added objects, then pointing at a BLOCKED assessment and
       saying *"here also already added should be end of the list"*).
       🚩 The second one widened the rule, and the wider rule is the right one. The
       first version keyed on `inCourse`, so on the assessments shelf a draft that
       cannot gate a course still sat among the ones that can — a greyed row in the
       middle of the list, for a different reason than the greyed rows below it,
       which from the admin's side is the same experience either way: a row that
       does not answer. `canAdd` is the honest key, because it is exactly the
       question the checkbox asks.
       They are KEPT rather than filtered out — the 2026-09-22 call, and it still
       holds: a list that silently omits what you already have makes *where did it
       go* a question with no answer on screen. Each still carries its own reason
       on hover, so the two groups are told apart by what they say, not by where
       they sit.
       🚩 A STABLE sort: equal ranks compare 0, so within each group the shelf's
       own order survives untouched. */
    .slice()
    .sort((a, b) => (canAdd(a) ? 0 : 1) - (canAdd(b) ? 0 : 1));
  }

  const paged = () => {
    const all = visible();
    const start = (st.page - 1) * st.pageSize;
    return all.slice(start, start + st.pageSize);
  };

  /* `existing` is read fresh every time, so a row added or removed in this session
     re-renders without the host re-opening the panel. */
  const inCourse = r => st.existing().has(r.id);
  /* `addable`, unless the CALLER says the rule does not apply to it. Every
     source's `addable` encodes the same course rule — only published content can
     go INTO a course — and that is right for `CRS-03.1`, which is what this panel
     was built for. It is wrong for a caller picking an equivalent rather than a
     placement: a draft Hindi translation is a perfectly good Hindi version, and
     whether it may be published is the PARENT object's gate to run, not this
     panel's. `allowUnpublished` is that opt-out, off unless asked for. */
  const addableHere = r => (st && st.allowUnpublished ? true : src().addable(r));
  const canAdd = r => addableHere(r) && !inCourse(r);

  /* ---- Render ------------------------------------------------------------ */

  /* Hiding a column gives its width back to the others, so the table still fills
     the panel exactly rather than leaving a gap where the column was. */
  function shownColumns() {
    const cols = src().columns.filter(c => !st.hidden.has(c.key));
    const budget = src().columns.reduce((n, c) => n + c.width, 0);
    const used = cols.reduce((n, c) => n + c.width, 0);
    const spare = budget - used;
    return cols.map((c, i) => Object.assign({}, c, {
      width: i === 0 ? c.width + spare : c.width,     // the title column absorbs it
    }));
  }

  function render() {
    /* The pills repaint with the table, because an applied value is printed ON
       the pill — a filter cleared from its own cross has to stop showing a value
       in the same frame the rows it was hiding come back. */
    renderPills();
    const s = src();
    const cols = shownColumns();
    const rows = paged();
    const total = visible().length;

    /* 🚩 THE ACTION `<col>` WENT WITH THE ACTION COLUMN, and leaving it behind is
       what put a 112px blank strip at the right end of every shelf — the header
       and the body had five cells and the colgroup still declared six, so under
       `table-layout: fixed` the table reserved a column nothing drew into. A
       `<colgroup>` is a declaration of how many columns exist, not a list of
       widths; it has to be edited in the same breath as the `<th>` row. */
    dom.cols.innerHTML = `<col style="width:44px">` +
      cols.map(c => `<col style="width:${c.width}px">`).join('');

    dom.head.innerHTML = `<tr>
      <th class="course-table__cell--check">
        <input type="checkbox" class="course-table__checkbox" id="cpkAll"
               aria-label="Select all on this page"
               ${rows.length && rows.filter(canAdd).every(r => st.selected.has(r.id)) && rows.some(canAdd) ? 'checked' : ''}>
      </th>
      ${/* 🚩 NO ACTION COLUMN (owner call 2026-10-01, given three times, once per
           shelf: *"remove the action column from here, user can do only via
           select and bulk select action"*). Every row carried an Add button AND
           a checkbox — two controls for one decision, and the checkbox was
           already the one that scaled: picking six objects meant six Adds and
           six re-renders, or one bulk Add. With the column gone the row has a
           single way in and the bulk bar is the only place the verb lives. */''}
      ${cols.map(c => `<th>${esc(c.label)}</th>`).join('')}
    </tr>`;

    dom.body.innerHTML = rows.length ? rows.map(r => {
      const already = inCourse(r);
      const blocked = !addableHere(r);
      /* 🚩 THE REASON MOVES TO THE CHECKBOX. It used to ride on a disabled Add
         button inside `.lap-gate`; with the Action column gone a row that cannot
         be picked would otherwise be a dead tickbox with no explanation, which is
         the worst state of the three. Same wrapper, same tooltip, because a
         disabled control fires no pointer events and cannot carry one itself. */
      /* `alreadyLabel` — the host's word for *already here* (2026-12-11, `PTH-02`:
         `[LP-PRD]` §8 #11 *"Already in this path"*). Default unchanged. */
      const why = already ? (cfg.alreadyLabel || 'Already in this course') : (blocked ? s.blockedReason(r) : '');
      return `<tr class="${already ? 'cpk-row--in' : ''}">
        <td class="course-table__cell--check">
          ${why ? `<span class="lap-gate cpk-gate" data-tooltip="${esc(why)}">` : ''}
          <input type="checkbox" class="course-table__checkbox" data-cpk-sel="${esc(r.id)}"
                 ${st.selected.has(r.id) ? 'checked' : ''} ${canAdd(r) ? '' : 'disabled'}
                 aria-label="Select ${esc(r.title)}">
          ${why ? '</span>' : ''}
        </td>
        ${cols.map(c => `<td>${s.cell(r, c.key)}</td>`).join('')}
      </tr>`;
    }).join('') : `<tr><td colspan="${cols.length + 1}" class="cpk-empty">
        ${st.query ? `Nothing matches “${esc(st.query)}”.` : `No ${esc(srcPlural())} in this folder.`}
      </td></tr>`;

    renderPager(total);
    renderBulk();
  }

  /* `DOM-71`'s own classes — `.pages`, `.page-btn`, `.page-ellipsis` — and its own
     chevron glyphs. The first pass invented `.pg-*` names that nothing styled, so
     the rail rendered as unstyled buttons with text arrows. The rows-per-page
     select is left off on purpose: ten is the right page for a picker, and a
     control that lets you load 100 rows into a 960px panel is not a kindness. */
  function renderPager(total) {
    const pages = Math.max(1, Math.ceil(total / st.pageSize));
    if (st.page > pages) { st.page = pages; }
    const from = total ? (st.page - 1) * st.pageSize + 1 : 0;
    const to = Math.min(st.page * st.pageSize, total);

    /* Windowed around the current page: 41 records is 5 pages, but a folder with
       400 would otherwise render 40 buttons. */
    const win = [];
    for (let p = 1; p <= pages; p++) {
      if (p === 1 || p === pages || Math.abs(p - st.page) <= 1) { win.push(p); }
      else if (win[win.length - 1] !== '…') { win.push('…'); }
    }

    dom.pager.innerHTML = `
      <div>${total === 0 ? '0 records' : `${from}–${to} of ${total} records`}</div>
      <nav class="pages" aria-label="Pagination">
        <button class="page-btn page-btn--arrow" type="button" data-cpk-page="prev"
                ${st.page <= 1 ? 'disabled' : ''} aria-label="Previous page">${I.pagePrev}</button>
        ${win.map(p => p === '…'
          ? '<span class="page-ellipsis">…</span>'
          : `<button class="page-btn${p === st.page ? ' is-active' : ''}" type="button" data-cpk-page="${p}">${p}</button>`).join('')}
        <button class="page-btn page-btn--arrow" type="button" data-cpk-page="next"
                ${st.page >= pages ? 'disabled' : ''} aria-label="Next page">${I.pageNext}</button>
      </nav>
      <div class="show-per-page">
        <select id="cpkPageSize" aria-label="Rows per page">
          ${PAGE_SIZES.map(n => `<option ${n === st.pageSize ? 'selected' : ''}>${n}</option>`).join('')}
        </select>
        <span>per page</span>
      </div>`;
  }

  function renderBulk() {
    const n = st.selected.size;
    dom.count.textContent = n ? `${n} selected` : 'None selected';
  }

  /* 🚩 `fillFolders`, `setPopOpen`, `closePops` and `setFolderOpen` are DELETED
     (2026-10-01). They served the toolbar dropdown and the two popovers; the
     scope is a radio group inside `DOM-73`'s panel now and there are no popovers
     left to close. Deleted rather than left orphaned — that is the `.lap-thumb-*`
     rule this file already follows elsewhere. */

  /* ---- The quick-filter pills (`DOM-158`) --------------------------------
     Space (or the shelf's own tree) and every facet the source declares, as one
     row of pills on the toolbar. Owner call 2026-11-02 — see the note at the
     markup for why this replaces `DOM-73`'s panel on a two-facet table.

     🚩 EVERY PILL IS MULTI-SELECT, SPACE INCLUDED (owner call 2026-11-02: *"make
     spaces also multi select"*), which REVERSES the rule this shelf has carried
     since `DOM-73`'s panel: *a space is a scope, and two scopes at once is a
     question `LMSSpaceStore.holds` cannot answer* — radios where the rest were
     checkboxes, *the honest shape for that difference*.

     It was right about `holds`, which takes ONE space and genuinely cannot
     answer *is this record in either of two*. It was wrong that the question is
     therefore unanswerable: that is TWO questions, and `some` is how you ask
     two (see `visible`). What it was really defending was the word SCOPE — a
     reading in which the shelf says *where am I standing* rather than *what do I
     want to see*. On a picker nobody is standing anywhere: they are assembling a
     course out of material that may sit in Compliance and in Branch Operations,
     and being made to pick one and then the other is the filter refusing a
     perfectly ordinary request. A record belongs to exactly one space (`place`),
     so an OR across the ticked ones cannot double-count a row.

     🚩 AND IT REMOVES THE LAST ASYMMETRY ON THE ROW. One pill opening radios
     beside pills opening checkboxes was honest about a real difference while
     the difference lasted; with it gone, a row of pills that behaved two ways
     would just be two rules to learn.

     🚩 ONE DEFINITION LIST, DERIVED, NOT WRITTEN PER SOURCE. The shelf pill
     reads `onSpaces()`/`src().folders()` exactly as the panel's group did, and
     the rest come from `FILTER_FACETS[st.source]` — so the merged content shelf
     gets Space · Type, the question shelf gets Category · Type · Status, and
     neither needed a line here. `DOM-158` drops a pill whose `options()` is
     empty, which is why `assessments` (no facets, by its own 2026-10-01 call)
     shows a Space pill and nothing else. */
  const SHELF_KEY = '__shelf';
  function scopeOptions() {
    return onSpaces()
      ? LMSSpaceStore.all().map(sp => [sp.id, sp.name, 0])
      : folderTree(src().folders() || []).map(f => [f.id, f.name, f.depth || 0]);
  }
  function pillDefs() {
    return [{
      key: SHELF_KEY,
      label: onSpaces() ? 'Space' : 'Category',
      multi: true,
      options: scopeOptions,
      value: () => st.folderId,
    }].concat((FILTER_FACETS[st.source] || []).map(f => ({
      key: f.key,
      label: f.label,
      multi: true,
      options: f.options,
      value: () => st.filters[f.key],
    })));
  }
  function renderPills() {
    if (!window.LMSPillFilter || !dom.pills) { return; }
    LMSPillFilter.mount(dom.pills, {
      filters: pillDefs(),
      /* 🚩 APPLIED STRAIGHT TO `st`, NO DRAFT LAYER. The panel needed one
         because it covered the table; a pill commits one facet at a time from a
         popover with the table in view, so the draft lives inside `DOM-158` for
         the length of one popover and nothing here has to mirror it. */
      onApply: (key, value) => {
        /* Both branches now write a Set — the shelf is no longer the one
           filter with a different shape of answer. */
        if (key === SHELF_KEY) { st.folderId = new Set(value || []); }
        else { st.filters[key] = new Set(value || []); }
        st.page = 1;
        render();
      },
    });
  }

  /* ---- Events ------------------------------------------------------------ */

  function bind() {
    dom.panel.querySelector('#cpkClose').addEventListener('click', close);
    dom.panel.querySelector('#cpkBack').addEventListener('click', close);
    dom.backdrop.addEventListener('click', close);

    dom.search.addEventListener('input', e => {
      st.query = e.target.value; st.page = 1; render();
    });

    /* 🚩 NO FILTER HANDLERS HERE ANY MORE. The funnel's click, the panel's
       draft-then-apply and its backdrop all left with `DOM-73`'s shell; the
       pills bind themselves inside `DOM-158` and report through `onApply`. */

    dom.panel.addEventListener('click', e => {
      const add = e.target.closest('[data-cpk-add]');
      /* `keepOpen` is `DOM-100`'s default — a row action is curating, so the panel
         stays. `pickOne` inverts it for a caller whose answer is a single record. */
      if (add) { commit([add.dataset.cpkAdd], { keepOpen: !st.pickOne }); return; }

      const rm = e.target.closest('[data-cpk-remove]');
      if (rm) {
        const rec = src().rows().find(r => r.id === rm.dataset.cpkRemove);
        if (rec && cfg.onRemove) { cfg.onRemove([rec]); }
        st.selected.delete(rm.dataset.cpkRemove);
        refresh();
        return;
      }

      const page = e.target.closest('[data-cpk-page]');
      if (page && !page.disabled) {
        const v = page.dataset.cpkPage;
        const pages = Math.max(1, Math.ceil(visible().length / st.pageSize));
        if (v === 'prev') { st.page = Math.max(1, st.page - 1); }
        else if (v === 'next') { st.page = Math.min(pages, st.page + 1); }
        else { st.page = Number(v); }
        render();
        return;
      }

    });

    dom.panel.addEventListener('change', e => {
      if (e.target.id === 'cpkPageSize') {
        /* Back to page one: "rows 51–100" has no meaning once a page holds 10, and
           landing on an empty page after changing the size reads as a broken
           filter. */
        st.pageSize = Number(e.target.value);
        st.page = 1;
        render();
        return;
      }
      if (e.target.id === 'cpkAll') {
        const rows = paged().filter(canAdd);
        if (e.target.checked) { rows.forEach(r => st.selected.add(r.id)); }
        else { rows.forEach(r => st.selected.delete(r.id)); }
        render();
        return;
      }
      /* 🚩 The live `[data-cpk-filter]` and `[data-cpk-col]` branches are GONE
         with the popovers they served: the panel drafts and applies on its own
         listener, and there is no column chooser any more. */

      const sel = e.target.closest('[data-cpk-sel]');
      if (sel) {
        if (sel.checked) { st.selected.add(sel.dataset.cpkSel); }
        else { st.selected.delete(sel.dataset.cpkSel); }
        renderBulk();
        /* The header checkbox tracks the page, so it has to be re-evaluated —
           but re-rendering the body would drop the caret out of the search box. */
        const all = dom.panel.querySelector('#cpkAll');
        const rows = paged().filter(canAdd);
        if (all) { all.checked = rows.length > 0 && rows.every(r => st.selected.has(r.id)); }
      }
    });

    dom.panel.querySelector('#cpkAdd').addEventListener('click', () => {
      if (!st.selected.size) {
        if (window.LMSToast) { LMSToast.error(`Select at least one ${src().label} to add`); }
        return;
      }
      commit([...st.selected]);
    });

    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !st) { return; }
      /* 🚩 THE OPEN POPOVER SWALLOWS ESCAPE BEFORE THIS RUNS, and that is the
         same rule the filter panel had: one key must not close two surfaces, or
         the admin loses the list as well as the filter they were editing.
         `DOM-158` listens in the CAPTURE phase and calls `stopPropagation` while
         a pill is open, so this handler never sees that press — which is why
         there is no `if (pillOpen)` test here to keep in step with it. */
      close();
    });
  }

  /** One callback whether one row or forty were picked — the host's add path
      should not care which gesture produced them. */
  function commit(ids, opts) {
    const rows = src().rows();
    const picked = ids.map(id => rows.find(r => r.id === id)).filter(Boolean).filter(canAdd);
    if (!picked.length) { return; }
    const keepOpen = (opts || {}).keepOpen;
    if (!keepOpen) {
      /* A bulk Add is one batch decision, so the panel gets out of the way. A row
         Add is one step of curating, so it does not. */
      const fn = cfg.onAdd;
      close();
      if (fn) { fn(picked); }
      return;
    }
    if (cfg.onAdd) { cfg.onAdd(picked); }
    picked.forEach(r => st.selected.delete(r.id));
    refresh();
  }

  /** Repaint against the host's current state, without reopening. */
  function refresh() {
    if (!st) { return; }
    render();
  }

  /* ---- Open / close ------------------------------------------------------ */

  function open(options) {
    if (!dom) { build(); }
    cfg = options || {};
    st = {
      source: cfg.source || 'objects',
      /* Opt-out of the source's publish rule — see `addableHere`. */
      allowUnpublished: !!cfg.allowUnpublished,
      /* Close on the first pick instead of staying open to curate. A caller
         choosing ONE thing — a language's equivalent — gets a panel that is done
         when it has it; leaving it open invites a second pick that is ignored. */
      pickOne: !!cfg.pickOne,
      /* Show the Back arrow. It dismisses exactly as Close does — what is behind
         this panel is the caller's own, still open, so going back IS closing. The
         arrow says so where a cross does not. */
      back: !!cfg.back,
      query: '', folderId: new Set(), page: 1,
      /* Filters are multi-select and empty means "no constraint" — an empty Set is
         not "match nothing", which is the trap with filter state held as arrays of
         "all values selected". */
      filters: { type: new Set(), status: new Set() },
      hidden: new Set(),
      pageSize: DEFAULT_PAGE_SIZE,      // reset per open, not remembered
      selected: new Set(),
      /* A getter, not a snapshot: the host owns the course and the panel has to
         see its own effects. A Set is accepted and wrapped for callers that have
         nothing changing underneath them. */
      existing: typeof cfg.existingIds === 'function'
        ? cfg.existingIds
        : (set => () => set)(cfg.existingIds instanceof Set ? cfg.existingIds : new Set(cfg.existingIds || [])),
    };
    const s = src();
    dom.title.textContent = cfg.title || `Add ${srcPlural()}`;
    dom.back.hidden = !st.back;
    dom.search.value = '';
    /* A pill left open from a previous opening of this panel would hang over the
       new one — the popover is portalled to `<body>` and outlives the panel's
       own show/hide. */
    if (window.LMSPillFilter) { LMSPillFilter.close(); }
    dom.search.placeholder = `Search ${srcPlural()}`;

    render();
    dom.backdrop.classList.add('is-open');
    dom.panel.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    dom.panel.focus();
  }

  function close() {
    if (!dom) { return; }
    /* The pill popover is portalled to `<body>`, so hiding this panel does not
       hide it — it would be left floating over whatever is behind. */
    if (window.LMSPillFilter) { LMSPillFilter.close(); }
    dom.panel.classList.remove('is-open');
    dom.backdrop.classList.remove('is-open');
    document.body.style.overflow = '';
    st = null;
  }

  return { open, close, refresh, isOpen: () => !!st, SOURCES };
})();
