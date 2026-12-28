/* =============================================================================
   GLB-47 · Assessment record actions
   -----------------------------------------------------------------------------
   `GLB-31` one entity over. The things you can do TO an assessment, as opposed
   to the things you do INSIDE one — which is `DOM-147`'s business.

   WHY IT EXISTS NOW (owner call 2026-11-04: *"options for assessments should be
   same like other video audio type LOs, copy the same functionalities here as
   well"*, said of `OBJ-01`'s row kebab in a merged space, where an assessment
   row carried ONE item — *Edit* — beside a video's nine; and, the same breath,
   *"here also it should have copy link and audit log"* of `ASM-02.C`'s page
   kebab).

   `GLB-31`'s own registry row has named this as its reuse-next since the day it
   was extracted — *`ASM-01`'s row actions (the same shape over assessments)* —
   and the two calls above are that reuse being asked for. It is a SIBLING
   rather than a mode on `GLB-31`, because every branch in that module is
   written against `LMSObjectStore`, four-status objects and a file: teaching it
   a second store and a second status vocabulary would put a `kind ===` test in
   front of every verb it owns, which is two modules in one file pretending to
   be one.

   THE MENU IS THE POINT, exactly as it is there. `menuFor()` is the single
   list, and all three kebabs — `OBJ-01`'s row, `ASM-01`'s row (since
   2026-11-12) and `ASM-02.C`'s page — are built from it, so a new action
   appears in every place or in none.

   🚩 WHERE IT DELIBERATELY DIFFERS FROM `GLB-31`, and why. Three items on the
   object's list have no honest counterpart here:

     Download   — an object's export hands back the FILE it holds (`downloadable`
                  reconstructs a package or an authored page where there is no
                  upload). An assessment holds neither: it is questions, settings
                  and a pass mark, and the nearest true export — a question paper
                  — is a document nobody has specified. An item that always
                  refuses is a live-looking control that never works, so it is
                  absent rather than offered with an apology. §12.
     Unpublish  — 🚩 **ON THE LIST SINCE 2026-11-12. This entry is kept as the
                  record of what changed, not as a gap.** It was absent because
                  `LMSAssessmentStore.STATUS_META` had THREE statuses and no
                  `unpublished`, and inventing a fourth is the kind of spec
                  detail this project does not fill silently — so §12.224 held
                  the question instead. The owner answered it on a published
                  assessment's kebab: *"the status lifecycle should also match
                  the learning objects… for a published assessment there is no
                  unpublish option. Implement the same lifecycle here as well."*
                  The store has four statuses now and this module speaks one
                  vocabulary with `GLB-31` rather than two.
     Version    — NOT FOLDED INTO THE AUDIT LOG, which is where an object's
       history    versions went on 2026-10-21. The log opens with `versions:
                  null` and prints events only. 🚩 This line used to say an
                  assessment has *no version LIST*; that stopped being true when
                  `GLB-45` reached assessments — a publish from `ASM-02.C` writes
                  `versions` onto the record, and `ASM-01` has always read them
                  through `DOM-115`. What is still true is that the history has
                  its OWN panel rather than rows in this one, and since
                  2026-11-12 `menuFor` offers that panel as an opt-in row
                  (`versionHistory`) to the one host that keeps it. §12.251.

   🚩 THE VOCABULARY NO LONGER FORCES A DIFFERENT WORD (2026-11-12). This note
   used to say an object's *Unarchive* lands on `unpublished` — *here, and not
   live yet* — while the nearest thing an assessment had was `draft`, so the two
   entities came back to different places and the audit pill said so. With the
   fourth status in the store they come back to the SAME place, and the reason
   is the object's own 2026-09-07 rule rather than a tidy-up: something out of
   the archive has not been reviewed since, so it lands on the shelf and not
   live, and *on the shelf* is a state an assessment now has. One sentence in
   two tables instead of two.

   🚩 THE STORED ARCHIVED KEY IS `retired`. `ASM-01` named it before any of this
   existed, `lms.db` and every page read it, and renaming a status key is a
   migration rather than a label change (§12.76). `AS_OBJECT` / `FROM_OBJECT`
   below are the translation `OBJ-01`'s adapter needs in both directions — one
   copy, here, because the adapter already had one going out and a second going
   back in the page would be two places to teach the next status.

   The host supplies what it alone knows — how to redraw, how to toast — and
   nothing else. `init()` is per page.

   Usage:
     LMSAssessmentActions.init({ changed: () => renderTable(), source: 'OBJ-01' });
     LMSAssessmentActions.menuFor(a, 'row', { spaceArchived });   // DOM-99 items
     LMSAssessmentActions.run(key, a, { onCloned, onRemoved });   // one dispatcher
   ============================================================================= */

window.LMSAssessmentActions = (function () {
  'use strict';

  let H = null;

  /**
   * @param cfg.changed  () => void         redraw after a write
   * @param cfg.toast    (msg, opts) => void
   * @param cfg.source   string             audit source tag ('OBJ-01' | 'ASM-02.C')
   * @param cfg.siblings () => Object[]     records the clone's name must not clash
   *                                        with. Defaults to the whole store.
   */
  function init(cfg) {
    H = Object.assign({
      changed: () => {},
      toast: (m, o) => (window.LMSToast ? LMSToast.show(m, o) : undefined),
      source: 'OBJ-01',
      siblings: null,
    }, cfg || {});
  }
  const host = () => H || (init({}), H);

  /* ---- The two status vocabularies, both ways ----------------------------
     `archived` is what every table on this page family prints and sorts on;
     `retired` is what the record stores. See the header. */
  const AS_OBJECT = {
    draft: 'draft', published: 'published',
    unpublished: 'unpublished', retired: 'archived',
  };
  /* 🚩 FOUR STRAIGHT RENAMES AS OF 2026-11-12, AND ONLY ONE OF THEM IS STILL A
     RENAME. `archived ⇄ retired` is the schema's word against the admin's; the
     other three are the same word on both sides.
     `unpublished` USED TO MAP TO `draft` — the one entry that was not a rename
     but a state an assessment did not have being resolved to the nearest one it
     did. §12.224 held the question and the owner has answered it: the store has
     `unpublished` now, so the resolution is gone and the two vocabularies differ by
     exactly one key.
     🚩 THE 2026-11-04 TRAP THE OLD ENTRY EXISTED TO STOP IS STILL LIVE, and the
     guard below is what stops it rather than this map: `OBJ-01`'s bulk bar
     speaks the OBJECT vocabulary throughout (*Unarchive* is
     `data-bulk-status="unpublished"`), and before any mapping existed
     `setStatus` took the fallback and wrote a literal word `STATUS_META` had no
     key for — which `ASM-01`'s unguarded `.tone` read would throw on, one
     re-render after it looked fine. `STORED` refusing anything it does not
     know is the permanent fix; this map is just the translation. */
  const FROM_OBJECT = {
    draft: 'draft', published: 'published',
    archived: 'retired', unpublished: 'unpublished',
  };
  /* What `GLB-21` is allowed to hold. `setStatus` refuses anything else rather
     than writing it — see the note above for what a write outside this set
     costs, and it is not an error that surfaces anywhere near where it is made. */
  const STORED = new Set(['draft', 'published', 'unpublished', 'retired']);

  /** The stored record behind an id, an adapter row or a record. */
  function recordOf(a) {
    if (!a) { return null; }
    const id = typeof a === 'string' ? a : a.id;
    if (!id || !window.LMSAssessmentStore) { return null; }
    return LMSAssessmentStore.get(id);
  }

  /** The record's status in the OBJECT vocabulary, which is what menus read. */
  const statusAsObject = rec => AS_OBJECT[(rec && rec.status) || 'draft'] || 'draft';

  /**
   * The menu, as `DOM-99` items.
   *
   * @param a        the assessment record, or anything carrying its `id`
   * @param where    'row'  — `OBJ-01`'s row kebab: everything
   *                 'page' — `ASM-02.C`'s page kebab: the two that are neither
   *                          authoring nor lifecycle, which is the same cut
   *                          `GLB-31.menuFor`'s `page` scope makes and for the
   *                          same reason — which copy, which shelf and whether
   *                          it is live are decisions made looking at the
   *                          LIBRARY, with siblings and consequences on screen.
   * @param opts.spaceArchived  hide the lifecycle group entirely. `GLB-32`
   *                 derives an archived status from an archived SPACE without
   *                 writing it, so an *Unarchive* here would read the derived
   *                 value and write `draft` onto a record that is Published —
   *                 the derivation turning into corruption, one click deep.
   *                 Hidden rather than disabled, the rule `OBJ-01`'s object
   *                 menu already follows.
   */
  function menuFor(a, where, opts) {
    const rec = recordOf(a) || a || {};
    const o = opts || {};
    /* 🚩 THE DERIVED STATUS WINS while the shelf is archived, and that is not
       the same as the gate below. The gate hides the lifecycle group; this is
       what keeps DELETE hidden too — a draft assessment in an archived space
       reads Archived in the table, and a Delete offered under an Archived badge
       is the menu disagreeing with the row it hangs off. `OBJ-01`'s object list
       gets this for free because it reads the row's already-derived `status`;
       this list reads the STORE, so it has to be told. */
    const status = o.spaceArchived ? 'archived' : statusAsObject(rec);
    const page = where === 'page';

    /* Copy link and Audit log are the WHOLE page list and the head of the row
       list — one pair, written once. */
    const items = [
      { value: 'share', label: 'Copy link' },
    ];
    /* 🚩 AUDIT LOG IS LAST ON THE ROW (owner call 2026-12-15: *"move audit log
       at the end … for all LOs"*) — above Delete only, the order `OBJ-01` and
       `CRS-01` took the same day. The page list is still *Copy link · Audit
       log*: it has nothing else to sit after. */
    const AUDIT = { value: 'audit_log', label: 'Audit log' };
    if (page) { return items.concat([AUDIT]); }

    /* 🚩 NO VERSION HISTORY (owner call 2026-12-15: *"we dont have version
       history"*). It was the one opt-in row on this list (`versionHistory`,
       retained by name on 2026-11-12 for `ASM-01`'s `DOM-115` panel) and the
       option is gone with it. The audit log carries events only (`versions:
       null`, no assessment version store), so earlier versions now have no
       view or restore from the list — recorded in §13. */
    items.push({ separator: true });
    items.push({ value: 'clone', label: 'Clone' });
    items.push({ value: 'move_folder', label: 'Move to' });

    if (!o.spaceArchived) {
      /* 🚩 `GLB-31`'S LIFECYCLE GROUP, VERB FOR VERB (owner call 2026-11-12:
         *"the status lifecycle should also match the learning objects… for a
         published assessment there is no unpublish option. Implement the same
         lifecycle here as well"*).
         -------------------------------------------------------------------
         The shape was already the object's; what was missing was UNPUBLISH, and
         it was missing because the store had no state for it to write (§12.224,
         now answered — see `LMSAssessmentStore.STATUS_META`). A published
         assessment therefore offered Archive as its only way off the shelf,
         which is the heavy verb standing in for the light one: archiving is how
         you retire an exam for good, and *stop assigning this while we rewrite
         question 4* is a different act with a different consequence for the
         courses that gate on it.

         One status verb plus Archive, and from the archive only Unarchive —
         the same four-line rule `BULK_MOVES` states as data on both bulk bars,
         so doing it to one record is called what doing it to six is called. */
      const life = [];
      if (status === 'archived') {
        /* *Unarchive*, the platform's word — `Restore` is what `GLB-14` does to
           a VERSION and one verb cannot mean both in a kebab. The `value` keeps
           `restore` because that is the key both dispatchers switch on. */
        life.push({ value: 'restore', label: 'Unarchive' });
      } else {
        if (status === 'published') {
          life.push({ value: 'unpublish', label: 'Unpublish' });
        } else {
          life.push({ value: 'publish', label: 'Publish' });
        }
        life.push({ value: 'archive', label: 'Archive' });
      }
      if (life.length) { items.push({ separator: true }); life.forEach(x => items.push(x)); }
    }

    items.push({ separator: true });
    items.push(AUDIT);

    /* DELETE ONLY WHILE IT IS A DRAFT — `OBJ-01`'s rule (owner call
       2026-09-22), applied to the entity beside it for the identical reason. A
       draft has never been sat by anyone: no attempt refers to it, no course
       gates on it, and deleting it removes something that never existed as far
       as the rest of the product is concerned. Anything published has been —
       `GLB-14` makes those attempts immutable — so it is archived instead. */
    if (status === 'draft') {
      items.push({ separator: true });
      items.push({ value: 'delete', label: 'Delete', danger: true });
    }
    return items;
  }

  /* ---- Copy link ----------------------------------------------------------
     `GLB-31.shareLink`, over the assessment's own editor. 🚩 `ASM-02.C`, not
     `ASM-02.B`: the single-panel builder is the one the pencil opens from every
     listing (`CONTENT_KIND.assessment.editor`), so the link hands over the same
     page the row does rather than a second door onto the record.
     🚩 §12.103 applies here too — a link is not an access grant. The toast says
     so in the same words. */
  function href(id) {
    return new URL(`assessment-builder-v2.html?id=${encodeURIComponent(id)}`,
                   window.location.href).href;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(() => true, () => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }

  /* `navigator.clipboard` is absent on `file://`, and these pages open by
     double-click (see LMS App/README.md) — so the deprecated path is the one
     that actually runs most of the time here, not a courtesy. */
  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  function share(a) {
    const rec = recordOf(a) || a;
    if (!rec || !rec.id) { return; }
    const url = href(rec.id);
    copyText(url).then(ok => {
      if (ok) {
        host().toast(`Link to “${rec.title}” copied — anyone with access to this assessment can open it.`,
                     { type: 'success' });
      } else {
        /* Refused, and on `file://` it always will be. Better to hand over the
           URL than to claim a copy that did not happen. */
        host().toast(`Could not reach the clipboard here. The link is ${url}`, { type: 'error' });
      }
    });
  }

  /* ---- Audit log ----------------------------------------------------------
     `DOM-128` over an assessment — one opener, so the row kebab and the page
     kebab cannot drift into showing different logs for one record.

     🚩 `versions: null`. The panel folds a version LIST into its timeline where
     the host has one (`GLB-17` for objects); there is no assessment version
     store, so the log prints events alone. A `versionNo` on the record is a
     number, not a history, and feeding it in as a one-row list would draw a
     version section that cannot be previewed or restored. §12. */
  function auditLog(a) {
    const rec = recordOf(a) || a;
    if (!rec || !window.LMSAuditLog) { return; }
    LMSAuditLog.open({
      title: rec.title || 'Assessment',
      versions: null,
      versionAction: 'assessment.version_created',
      entityType: 'assessment', entityId: rec.id,
      previewHref: null, onPreview: null, onRestore: null,
      buckets: LMSAuditLog.ASSESSMENT_BUCKETS,
      /* No search, no filter chips — the same call `GLB-31` makes. An
         assessment's log is short and uniform; both were doing the course
         panel's job on a list that does not have the course panel's problem. */
      tools: false,
      entries: LMSAuditLog.forEntity('assessment', rec.id),
    });
  }

  /** One writer, so every verb below logs in the same shape. */
  function log(rec, action, summary, details) {
    if (!window.LMSAuditLog || !rec || !rec.id) { return; }
    LMSAuditLog.append(Object.assign({
      entityType: 'assessment', entityId: rec.id, action, summary,
      source: host().source,
    }, details || {}));
  }

  /* ---- Lifecycle ----------------------------------------------------------
     One function for publish, archive and unarchive: they are one transition
     with three destinations, and three near-identical writers is how two of
     them end up logging differently from the third. */
  /**
   * @param next  the destination in EITHER vocabulary — `GLB-47`'s callers speak
   *   the stored one (`retired`) and `OBJ-01`'s bulk bar speaks the object one
   *   (`archived`, `unpublished`), and resolving both here is cheaper than
   *   making every call site know which it holds.
   */
  function setStatus(a, next) {
    const rec = recordOf(a);
    if (!rec) { return null; }
    const was = statusAsObject(rec);
    const to = FROM_OBJECT[next] || (STORED.has(next) ? next : null);
    /* Refused, not coerced. A status this store cannot hold is a caller bug,
       and writing the nearest guess would bury it in a record that renders fine
       until something reads `STATUS_META[status].tone`. */
    if (!to) { return null; }
    rec.status = to;
    LMSAssessmentStore.save(rec);

    /* 🚩 KEYED ON THE STORED STATUS, NOT ON `next`. The same destination arrives
       under two words depending on who called — `draft` from the row kebab's
       Unarchive, `unpublished` from the bulk bar's — and keying on the caller's
       word meant one of the two wrote no audit entry at all. */
    const EVENT = {
      published: ['assessment.published', 'Published from the content library.'],
      /* 🚩 ONE DESTINATION, TWO EVENTS, TOLD APART BY WHERE IT CAME FROM
         (2026-11-12, with the fourth status). `unpublished` is reached by two
         different acts now — Unpublish from `published`, Unarchive from
         `archived` — exactly as it is for an object, and what an auditor needs
         to tell apart is content taken OFF THE SHELF from content taken OUT OF
         THE ARCHIVE, because only the second means it was out of service.
         `was` is the stored status before the write, so the branch reads the
         fact rather than trusting the caller's word for it. `GLB-31` makes the
         same distinction with the same two keys. */
      unpublished: was === 'archived'
        ? ['assessment.unarchived',
           'Unarchived. It is unpublished until it is published again.']
        : ['assessment.unpublished',
           'Unpublished — it no longer gates the courses and objects that require '
           + 'it, and cannot be attached to a new one until it is published again.'],
      /* Kept, and now only reachable from a caller that asks for `draft` by
         name. Nothing in the lifecycle lands here any more — an unarchive goes
         to `unpublished` — so this is the authoring path's key, not a status
         verb's. */
      draft: ['assessment.unarchived',
              'Unarchived. It is a draft until it is published again.'],
      retired: ['assessment.archived',
                'Archived — it stops gating the courses and objects that require it, '
                + 'and cannot be attached to a new one until it is published again.'],
    }[to] || [];
    if (EVENT.length) {
      /* `atVersion`, NOT `versionNo` — the headline prints *Status changed —
         v3* and this event did not MAKE v3, so it must not grow a Restore menu
         for it. See `atVersion` in `DOM-128`. */
      log(rec, EVENT[0], EVENT[1],
          { before: was, after: AS_OBJECT[to], atVersion: rec.versionNo || 1 });
    }
    host().changed();
    return rec;
  }

  /* ---- Clone --------------------------------------------------------------
     `GLB-31.promptCloneObject`, field for field, including the one thing that
     took a while to get right there: the ORIGINAL counts as a sibling. A rename
     validator excludes the record being renamed — renaming X to X is not a
     clash — and a clone leaves the original in place, so nothing is excluded. */
  function siblingTitles(rec) {
    const list = typeof host().siblings === 'function'
      ? (host().siblings() || [])
      : (window.LMSAssessmentStore ? LMSAssessmentStore.apply() : []);
    return list
      .filter(x => (x.folderId || null) === (rec.folderId || null))
      .map(x => x.title);
  }

  function cloneDefaultTitle(rec) {
    const taken = siblingTitles(rec);
    let title = `${rec.title} (copy)`;
    let n = 2;
    while (taken.includes(title)) { title = `${rec.title} (copy ${n++})`; }
    return title;
  }

  function promptClone(a, onDone) {
    const rec = recordOf(a);
    if (!rec || !window.LMSConfirm) { return; }
    LMSConfirm.open({
      title: `Clone “${rec.title}”`,
      prompt: {
        label: 'Name for the copy',
        value: cloneDefaultTitle(rec),
        validate: v => {
          if (!v) { return 'A name is required.'; }
          return siblingTitles(rec).some(t => t.toLowerCase() === v.toLowerCase())
            ? 'Something in this folder already has that name.' : '';
        },
      },
      confirmLabel: 'Create copy',
      onConfirm: title => clone(rec, title, onDone),
    });
  }

  function clone(rec, chosenTitle, onDone) {
    const title = (chosenTitle || '').trim() || cloneDefaultTitle(rec);
    const copy = Object.assign({}, rec, {
      id: `asm_clone_${Date.now().toString(36)}`,
      /* 🚩 THE CODE IS SUFFIXED, NOT COPIED (ported from `ASM-01`'s own clone
         when its kebab joined this module, 2026-11-12). `code` is the
         admin-facing identifier an auditor QUOTES, and two records answering to
         one code is the single thing that would make the trail ambiguous —
         which is exactly what this function did for `OBJ-02`'s assessment rows
         between 2026-11-04 and today, because `Object.assign` carried `code`
         across with everything else.
         🚩 Uniqueness of `code` is still enforced nowhere — §12.36's territory,
         recorded rather than invented here, and a second clone of the same
         original produces a second `-COPY`. */
      code: rec.code ? `${rec.code}-COPY` : rec.code,
      title,
      status: 'draft',
      versionNo: 1,
      /* 🚩 THE STATISTICS DO NOT COME WITH IT, and this is the half of a clone
         that is easy to miss: the attempt counts and the pass rate are facts
         about the ORIGINAL's sittings. Carried over, the copy would open
         claiming attempts nobody has made. `attachments` goes for the same
         reason — what the original GATES is not what the copy gates until
         someone attaches it.

         🚩 THESE ARE THE FIELDS THE RECORD ACTUALLY HAS (corrected
         2026-11-12). This line read `learnersAttempted: 0, passRate: null,
         averageScore: null` — and `passRate` and `averageScore` are not fields
         on an assessment. The seed, `GLB-21` and every table read
         `learnersPassed` and `passRatePct`, so the two that mattered were never
         zeroed: from 2026-11-04 until today, a clone made from `OBJ-02`'s
         assessment rows opened claiming the original's passes and its pass
         rate, under a `learnersAttempted` of 0. Zeroing a field that does not
         exist fails silently in exactly this way, which is why it survived. */
      learnersAttempted: 0, learnersPassed: 0, passRatePct: null,
      attachments: [],
      /* 🚩 A NEW RECORD HAS NO HISTORY. `versionNo: 1` above said so and
         `versions` carried the original's list in underneath it, so the clone
         opened at v1 with the original's version rows behind it — and
         `DOM-115`'s Restore would have written one of them onto the copy. */
      versions: [],
      lastModified: new Date().toISOString().slice(0, 10),
      selected: false, expanded: false,
      /* 🚩 DEEP, and this is the one that corrupts the ORIGINAL rather than the
         copy. `Object.assign` copies the `items` REFERENCE, so the clone's
         questions were the same objects — editing the copy's stem, its options
         or its skill tags rewrote the original's. Ported from `ASM-01`'s clone,
         which has had it since it was written. */
      items: JSON.parse(JSON.stringify(rec.items || [])),
      verifiedSkills: (rec.verifiedSkills || []).map(sk => Object.assign({}, sk)),
    });
    LMSAssessmentStore.save(copy);
    /* The copy lands on the ORIGINAL's shelf — same space, same folder. A clone
       made from a space's listing that appeared outside it would be a record
       the admin cannot find from where they made it. */
    if (window.LMSSpaceStore) {
      const sp = LMSSpaceStore.spaceOf('assessment', rec.id);
      if (sp) { LMSSpaceStore.place('assessment', copy.id, sp.id); }
    }
    /* TWO ENTRIES, ON TWO RECORDS, and both are needed — `GLB-31`'s argument,
       unchanged: the clone's log has to say where it came from, and the
       source's has to say it was copied, which is a fact about the original an
       auditor asking *who took this* cannot get anywhere else. */
    log(copy, 'assessment.created',
        `Created as a draft by cloning “${rec.title}”. Nothing is shared with the original —`
        + ' it is a separate record from this point on.');
    log(rec, 'assessment.cloned', `Cloned as “${title}”, which starts as a draft at v1.`);
    host().changed();
    host().toast(`“${title}” created as a draft.`);
    if (typeof onDone === 'function') { onDone(copy); }
    return copy;
  }

  /* ---- Delete -------------------------------------------------------------
     Draft only — see `menuFor`. The confirm still names what is being destroyed
     rather than asking an unqualified *are you sure*: a draft assessment can
     still hold forty questions somebody wrote. */
  function promptRemove(a, onDone) {
    const rec = recordOf(a);
    if (!rec || !window.LMSConfirm) { return; }
    const qs = (rec.items || []).filter(i => i.kind === 'question').length;
    LMSConfirm.open({
      title: 'Delete Assessment',
      bodyHtml: `<p style="margin:0">Delete <strong>${esc(rec.title)}</strong>?</p>`
        + (qs ? `<p style="margin:12px 0 0">It holds ${qs} question${qs === 1 ? '' : 's'}. `
              + 'Questions that came from the bank stay in the bank; ones written here go with it.</p>' : ''),
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: () => {
        LMSAssessmentStore.remove(rec.id);
        /* Out of its space too, or the listing goes on counting a record that
           no longer resolves. `place` with no destination removes it from
           whichever space held it. */
        if (window.LMSSpaceStore) { LMSSpaceStore.place('assessment', rec.id, null); }
        host().changed();
        host().toast(`“${rec.title}” deleted.`);
        if (typeof onDone === 'function') { onDone(rec); }
      },
    });
  }

  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---- Archive's confirm --------------------------------------------------
     Archiving ASKS; unarchiving and publishing do not — `GLB-31`'s rule. Coming
     back puts something on a shelf as a draft, which changes nothing anyone can
     see and undoes in one click; a dialog there is a question with no stakes.
     🚩 The consequence line names what an assessment's archive actually costs,
     which is not an object's. An assessment GATES things — `attachments` is the
     courses and objects that require it — so archiving it is a change to those,
     and the dialog counts them. */
  function promptArchive(a, onDone) {
    const rec = recordOf(a);
    if (!rec) { return; }
    const n = (rec.attachments || []).length;
    if (!window.LMSConfirm) { setStatus(rec, 'archived'); return; }
    LMSConfirm.open({
      title: 'Archive Assessment',
      bodyHtml: `<p style="margin:0">Archive <strong>${esc(rec.title)}</strong>?</p>`
        + `<p style="margin:12px 0 0">${n
          ? `It gates ${n} course${n === 1 ? '' : 's'} or object${n === 1 ? '' : 's'} — learners there `
            + 'stop being asked for it as soon as you archive.'
          : 'It gates nothing yet, so no learner is affected.'}</p>`
        + '<p style="margin:12px 0 0">Attempts already sat are unchanged, and it can be published again '
        + 'at any time.</p>',
      confirmLabel: 'Archive',
      onConfirm: () => {
        setStatus(rec, 'archived');
        host().toast(`“${rec.title}” archived.`);
        if (typeof onDone === 'function') { onDone(rec); }
      },
    });
  }

  /* ---- What stops a publish ----------------------------------------------
     One reason or none, as a sentence the admin can act on — `language.md`'s
     rule for errors: what happened and what to do. The caller decides where to
     put it (a toast here, a column of skipped rows in the bulk bar). */
  function publishBlocker(a) {
    const rec = recordOf(a) || a;
    if (!rec) { return ''; }
    const questions = (rec.items || []).filter(i => i.kind === 'question');
    if (!questions.length) {
      return `“${rec.title}” needs at least one question before it can be published.`;
    }
    /* An awarded skill with no question tagged to it cannot be verified by this
       exam. `verifiedSkills` is what it CLAIMS to verify; the question tags are
       what it can actually evidence. */
    const covered = new Set(questions.flatMap(q => q.skills || []));
    const gaps = (rec.verifiedSkills || []).filter(sk => !covered.has(sk.name)).map(sk => sk.name);
    if (gaps.length) {
      return `No question is tagged to ${gaps.join(', ')} — “${rec.title}” cannot verify it.`;
    }
    return '';
  }

  /**
   * ONE DISPATCHER for every value `menuFor` emits, so a host wires the menu
   * once and gains whatever this module adds next. A host that needs to do
   * something of its own after a write passes it in `opts` — `OBJ-01` has to
   * re-read the merged table, `ASM-01` has to re-read its own list — but
   * neither has to know what any of these verbs DO.
   *
   * `move_folder` is NOT handled here and is returned as unhandled: Move to acts
   * on a multi-select and opens `GLB-29` over the host's own id set, which is
   * the host's business on both surfaces. Same split `GLB-31` makes.
   */
  function run(key, a, opts) {
    const o = opts || {};
    const rec = recordOf(a);
    if (!rec) { return false; }
    if (key === 'share') { share(rec); return true; }
    if (key === 'audit_log') { auditLog(rec); return true; }
    if (key === 'clone') { promptClone(rec, o.onCloned); return true; }
    if (key === 'archive') { promptArchive(rec, o.onChanged); return true; }
    if (key === 'restore') {
      /* 🚩 `unpublished`, NOT `draft`, SINCE 2026-11-12. It wrote `draft`
         because that was the only non-live state the vocabulary had; the store
         has the object's fourth now, and `restoreObject`'s rule applies here
         unchanged — something that has been in the archive has not been
         reviewed since, and putting it straight back on the shelf as published
         is a decision nobody made. Calling it a DRAFT was the other half of the
         same mistake: an exam forty people have sat is not a draft. */
      setStatus(rec, 'unpublished');
      host().toast(`“${rec.title}” unarchived — it is unpublished until you publish it.`);
      if (typeof o.onChanged === 'function') { o.onChanged(rec); }
      return true;
    }
    /* 🚩 NO CONFIRM DIALOG, UNLIKE `GLB-31` — and this is the one place the
       object's lifecycle is not copied wholesale. `confirmDependents` counts the
       COURSES that use an object; what an assessment gates lives on its own
       `attachments` and nothing merges the two graphs, which is the gap
       §12.224(a) already records against the bulk Archive confirm. A dialog that
       always answered *nothing depends on this* would be worse than none: it
       would be reassurance with no evidence behind it. Archive still confirms,
       because `promptArchive` asks a question it can answer. §12.224. */
    if (key === 'unpublish') {
      setStatus(rec, 'unpublished');
      host().toast(`“${rec.title}” unpublished — learners can no longer reach it.`);
      if (typeof o.onChanged === 'function') { o.onChanged(rec); }
      return true;
    }
    if (key === 'publish') {
      /* 🚩 THE TWO PUBLISH GATES, MOVED HERE FROM `ASM-01` (2026-11-12, with
         the menu). They are not cosmetic: an exam with no questions cannot be
         sat, and one whose AWARDED skills have no question behind them cannot
         verify what it claims — `L2` makes that a correctness problem, and
         publishing either puts a broken exam in front of learners.

         They lived in `ASM-01`'s own row handler, so `OBJ-02`'s assessment rows
         — which have gone through this function since 2026-11-04 — could
         publish straight past both. Here, every caller is gated: the row kebab
         on either page, and anything this module gains next. `ASM-01`'s BULK
         bar keeps its own copy of the test, because it has to split a selection
         into published and skipped and say so in two toasts. */
      const why = publishBlocker(rec);
      if (why) { host().toast(why, { type: 'error' }); return true; }
      setStatus(rec, 'published');
      host().toast(`“${rec.title}” published.`, { type: 'success' });
      if (typeof o.onChanged === 'function') { o.onChanged(rec); }
      return true;
    }
    if (key === 'delete') { promptRemove(rec, o.onRemoved); return true; }
    return false;
  }

  return {
    init, menuFor, run, publishBlocker,
    share, auditLog, log, setStatus,
    clone: promptClone, archive: promptArchive, remove: promptRemove,
    href, recordOf, statusAsObject,
    AS_OBJECT, FROM_OBJECT,
  };
})();
