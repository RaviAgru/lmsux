/* =============================================================================
   GLB-52 · ILT event record actions
   -----------------------------------------------------------------------------
   `GLB-31` (learning objects) and `GLB-47` (assessments), one entity over.
   Owner call 2026-11-12: *"implement same actions and functionalities like
   Learning object and Assessments table for ILT as well"*, made on `ILT-01`'s
   row kebab, which until today carried three items — Preview, Add a session and
   a Delete that is usually disabled.

   WHAT IT OWNS: every verb that acts on an EVENT RECORD and nothing else —
   Copy link, Audit log, Clone, the four-state lifecycle, Delete — plus the one
   menu that lists them, so `ILT-01`'s row and `ILT-02`'s record bar cannot grow
   two different sets of options for one record.

   WHAT IT DOES NOT OWN, and the split is `GLB-47`'s word for word:
     · *Move to* acts on a multi-select and opens `GLB-29` over the HOST's id
       set, so `run` returns it unhandled;
     · *Preview as a learner* and *Add a session* are `DOM-145`'s, and the host
       has the builder instance (or mounts one headlessly) — the module does not;
     · what a listing SHOWS after a write. `changed` is the whole contract.

   🚩 **IT NEEDED A STORE FIRST.** `GLB-31` and `GLB-47` were written against
   stores that already existed. An event had none — §12.239 (1): a status set in
   the builder lived as long as the tab — so `GLB-51` was written the same day
   and this module writes through it. Without that, every verb below would undo
   itself on reload, which is a kebab that lies five different ways.

   🚩 **NO VERSION HISTORY ROW, ON EITHER SURFACE.** `GLB-47` has one as an
   opt-in because `ASM-01` genuinely keeps a version panel; an event has no
   versions anywhere in the product — no `versionNo`, no snapshots, nothing for
   `GLB-45` to diff against (§12.88) — so there is no row to make optional. An
   event's history is the audit log, and the log says so by having no version
   section.
   ============================================================================= */

window.LMSIltActions = (function () {
  'use strict';

  let H = null;

  /**
   * @param cfg.changed  () => void         redraw after a write
   * @param cfg.toast    (msg, opts) => void
   * @param cfg.source   string             audit source tag ('ILT-01' | 'ILT-02')
   * @param cfg.siblings () => Object[]     records the clone's name must not
   *                                        clash with. Defaults to the store.
   */
  function init(cfg) {
    H = Object.assign({
      changed: () => {},
      toast: (m, o) => (window.LMSToast ? LMSToast.show(m, o) : undefined),
      source: 'ILT-01',
      siblings: null,
    }, cfg || {});
  }
  const host = () => H || (init({}), H);

  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* 🚩 ONE VOCABULARY, NOT TWO, which is the one way this module is SIMPLER
     than `GLB-47`. An assessment stores `retired` and every table prints
     *Archived*, so that module carries `AS_OBJECT`/`FROM_OBJECT` and a guard
     against writing a word the store cannot hold. An event has no table to
     disagree with and `ILT-02` has written `archived` since the states were
     added, so the stored word and the printed word are the same word. The set
     is still checked rather than trusted — a caller bug that writes an unknown
     status renders fine until something reads `STATUS_META[status].tone`. */
  const STORED = new Set(['draft', 'published', 'unpublished', 'archived']);

  /** The stored record behind an id, a listing row, or a record. */
  function recordOf(ev) {
    if (!ev) { return null; }
    const id = typeof ev === 'string' ? ev : ev.id;
    if (!id || !window.LMSIltStore) { return null; }
    return LMSIltStore.get(id);
  }

  const statusOf = rec => (rec && rec.status) || 'draft';
  const nameOf = rec => (rec && String(rec.name || '').trim()) || 'Untitled event';

  /* The moves a record can make — `ILT-02`'s `ILT_STATUS_MOVES` lifted here so
     the record bar's *Change status* submenu and the row kebab's lifecycle
     group are one table. 🚩 UNARCHIVE LANDS ON `unpublished`, not on what the
     event was before: it was archived to take it out of circulation, and
     putting it back in front of learners on one click is the opposite of what
     the archive was for. `GLB-31` and `GLB-47` both do this. */
  const MOVES = {
    draft:       [['published', 'Publish'], ['archived', 'Archive']],
    published:   [['unpublished', 'Unpublish'], ['archived', 'Archive']],
    unpublished: [['published', 'Publish'], ['archived', 'Archive']],
    archived:    [['unpublished', 'Unarchive']],
  };
  const movesFor = status => MOVES[status] || MOVES.draft;

  /**
   * The menu, as `DOM-99` items.
   *
   * @param ev     the event record, a listing row, or an id
   * @param where  'row'  — `ILT-01`'s row kebab: everything
   *               'page' — `ILT-02`'s record bar: the two that are neither
   *                        authoring nor lifecycle. The same cut `GLB-31` and
   *                        `GLB-47` make, for the reason they state: which copy,
   *                        which shelf and whether it is live are decisions made
   *                        looking at the LIBRARY, with siblings on screen.
   *                        🚩 `ILT-02` keeps drawing its own *Change status*
   *                        submenu and its own *Add session* from `movesFor` —
   *                        a record bar has room for a submenu where a row
   *                        kebab does not, and that arrangement is an owner call
   *                        from 2026-11-10 rather than drift.
   * @param opts.sessionCount  how many batches hang off this event. The module
   *               cannot know — sessions live in `LMS_ILT_SESSIONS` and are
   *               assembled by the host — and B6.9's delete rule is written in
   *               terms of it.
   * @param opts.placements    how many courses place this event (B6.9's second
   *               half). Omitted means none are known, not none exist.
   * @param opts.spaceArchived hide the lifecycle group and Delete entirely.
   *               `GLB-32` derives an archived status from an archived SPACE
   *               without writing it, so an *Unarchive* here would write onto a
   *               record that is really Published — the derivation turning into
   *               corruption, one click deep.
   */
  function menuFor(ev, where, opts) {
    const rec = recordOf(ev) || ev || {};
    const o = opts || {};
    const status = o.spaceArchived ? 'archived' : statusOf(rec);
    const page = where === 'page';

    /* Copy link and Audit log head BOTH lists — one pair, written once.
       `GLB-47`'s shape exactly. */
    const items = [
      { value: 'share', label: 'Copy link' },
      { value: 'audit_log', label: 'Audit log' },
    ];
    /* 🚩 THE `page` LIST GREW UP (2026-11-12, owner call on `ILT-03`: *"have
       these options in a kebab menu beside edit here for ILT as well like we
       have for courses"*). It was this pair alone — written for a builder bar
       that carries its own verbs beside it — and `ILT-03` is the other kind of
       page: a RECORD open for management, `CRS-10`'s twin, whose bar has Edit
       and nothing else. `CRS-10`'s kebab is the shape the owner pointed at
       (Audit log · Clone · Move to space · Change status) and this is it, one
       entity over.
       🚩 WHAT IS NOT ON IT, and each omission is the same rule *relevant* does
       on `CRS-10` — a menu that repeats what is already on screen is what makes
       people stop opening menus: **Preview as a learner** and **Add a session**
       belong to `DOM-145` and need a builder instance the host does not have
       (stated at the top of this file), and Edit is the button two inches left.
       🚩 LIFECYCLE NESTS UNDER *Change status* here and lies FLAT on a row.
       `ILT-01`'s row menu is already nine items deep and a submenu on a row
       kebab is a second hover to reach one word; a page kebab has four. It is
       also what `ILT-02`'s own bar does, so the two record surfaces agree. */
    if (page) {
      items.push({ separator: true });
      items.push({ value: 'clone', label: 'Clone' });
      items.push({ value: 'move_folder', label: 'Move to space' });
      if (!o.spaceArchived) {
        const moves = movesFor(status).map(([to, label]) => ({ value: `status:${to}`, label }));
        if (moves.length) {
          items.push({ separator: true });
          items.push({ label: 'Change status', items: moves });
        }
      }
      /* The same two gates the row applies, and the same reason — see the long
         note below. A page kebab is not a softer surface for a destructive
         verb than a row kebab is. */
      if (!o.spaceArchived && status === 'draft' && !(o.sessionCount || 0) && !(o.placements || 0)) {
        items.push({ separator: true });
        items.push({ value: 'delete', label: 'Delete event', danger: true });
      }
      return items;
    }

    /* 🚩 PREVIEW GOES FIRST AND KEEPS ITS WORDING (owner call 2026-09-21:
       *"move the preview icon inside the kebab menu"*, and 2026-11-11, which
       took the learner preview off the row TITLE when the title became a link
       to `ILT-03`). It is the only route to the learner's view from this page,
       and it is a question about the record rather than a change to it — so it
       sits above the pair rather than among the verbs. */
    items.unshift({ value: 'preview', label: 'Preview as a learner' });
    items.splice(1, 0, { separator: true });

    items.push({ separator: true });
    /* 🚩 *Add a session* SURVIVES THE PORT, and it is the one row on this list
       that neither `GLB-31` nor `GLB-47` has. It is not Edit by another name
       (the row's pencil is two icons away): it opens the builder WITH AN
       INTENTION, and it is the only route to a new batch from this page. The
       2026-09-21 call that removed Edit from this kebab kept it for exactly
       that reason, and nothing in today's call asks for it to go. */
    items.push({ value: 'add-session', label: 'Add a session' });
    items.push({ value: 'clone', label: 'Clone' });
    items.push({ value: 'move_folder', label: 'Move to' });

    if (!o.spaceArchived) {
      const life = movesFor(status).map(([to, label]) => ({
        value: to === 'published' ? 'publish'
             : to === 'unpublished' && status === 'archived' ? 'restore'
             : to === 'unpublished' ? 'unpublish' : 'archive',
        label,
      }));
      if (life.length) { items.push({ separator: true }); life.forEach(x => items.push(x)); }
    }

    /* ---- Delete: DRAFT ONLY, AND NEVER AS A DISABLED ROW -------------------
       Owner call 2026-11-12, on a published event's row: *"delete will only be
       shown on draft events so dont show it in disabled state here"*.

       🚩 IT REVERSES THE PRESENTATION THIS MENU HAD SINCE IT WAS WRITTEN, and
       the reversal is right. The old row stated its own refusal — *Delete event
       (4 sessions — archive instead)*, greyed — on the argument that an admin
       looking for Delete should learn WHY it is not available. What that
       produced in practice is the longest item on the menu, present on almost
       every row, explaining a rule about a verb the reader did not get to use;
       `OBJ-01` and `ASM-01` simply omit Delete on anything that is not a draft
       and nobody has needed the explanation there.

       🚩 BOTH GATES APPLY, which is why this is not simply `GLB-47`'s line
       copied. DRAFT comes from the owner's call and from the other two entities:
       anything published has been consumed and `GLB-14` makes that immutable.
       NO SESSIONS AND NO PLACEMENTS is B6.9 — *"Delete an event — blocked while
       any session exists or any course places it. Archive instead."* — and it
       is a rule about REFERENCES rather than about status, so a draft event
       with three booked batches is exactly the case the draft rule alone would
       wave through. Neither gate subsumes the other; a record passes both or
       the row is absent. */
    if (!o.spaceArchived && status === 'draft' && !(o.sessionCount || 0) && !(o.placements || 0)) {
      items.push({ separator: true });
      items.push({ value: 'delete', label: 'Delete event', danger: true });
    }
    return items;
  }

  /* ---- Copy link ----------------------------------------------------------
     `GLB-31.shareLink` over the event's own editor. 🚩 §12.103 applies here as
     it does on the other two: a link is not an access grant, and the toast says
     so in the same words rather than implying a share happened. */
  function href(id) {
    return new URL(`ilt-event.html?id=${encodeURIComponent(id)}`, window.location.href).href;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(() => true, () => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }

  /* `navigator.clipboard` is absent on `file://`, and these pages open by
     double-click (LMS App/README.md) — so the deprecated path is the one that
     actually runs most of the time here, not a courtesy. */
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

  function share(ev) {
    const rec = recordOf(ev) || ev;
    if (!rec || !rec.id) { return; }
    const url = href(rec.id);
    copyText(url).then(ok => {
      if (ok) {
        host().toast(`Link to “${nameOf(rec)}” copied — anyone with access to this event can open it.`,
                     { type: 'success' });
      } else {
        /* Refused, and on `file://` it always will be. Better to hand over the
           URL than to claim a copy that did not happen. */
        host().toast(`Could not reach the clipboard here. The link is ${url}`, { type: 'error' });
      }
    });
  }

  /* ---- Audit log ----------------------------------------------------------
     `DOM-128` over an event — one opener, so `ILT-01`'s row kebab and `ILT-02`'s
     record bar cannot drift into showing different logs for one record.

     🚩 `versions: null`, and here that is a statement rather than a stopgap.
     `GLB-47` passes null because there is no assessment version STORE yet; an
     event has no version CONCEPT — nothing in the model or in `DOM-145` mints
     one — so the log prints events alone and always will until something does.
     🚩 `tools: false`, the call both other modules make: an event's log is
     short and uniform, and a search box over four rows is furniture. */
  function auditLog(ev) {
    const rec = recordOf(ev) || ev;
    if (!rec || !window.LMSAuditLog) { return; }
    LMSAuditLog.open({
      title: nameOf(rec),
      versions: null,
      versionAction: null,
      entityType: 'ilt', entityId: rec.id,
      previewHref: null, onPreview: null, onRestore: null,
      buckets: LMSAuditLog.ILT_BUCKETS,
      tools: false,
      entries: LMSAuditLog.forEntity('ilt', rec.id),
    });
  }

  /** One writer, so every verb below logs in the same shape. */
  function log(rec, action, summary, details) {
    if (!window.LMSAuditLog || !rec || !rec.id) { return; }
    LMSAuditLog.append(Object.assign({
      entityType: 'ilt', entityId: rec.id, action, summary,
      source: host().source,
    }, details || {}));
  }

  /* ---- Lifecycle ----------------------------------------------------------
     One function for all four destinations: they are one transition with four
     ends, and four near-identical writers is how two of them end up logging
     differently from the other two. `GLB-47`'s shape, minus its vocabulary
     translation — see `STORED`. */
  function setStatus(ev, next) {
    const rec = recordOf(ev);
    if (!rec) { return null; }
    const was = statusOf(rec);
    if (!STORED.has(next)) { return null; }
    rec.status = next;
    LMSIltStore.save(rec);

    /* 🚩 ONE DESTINATION, TWO EVENTS, TOLD APART BY WHERE IT CAME FROM —
       `GLB-47`'s rule and `GLB-31`'s before it. `unpublished` is reached by two
       acts, Unpublish from `published` and Unarchive from `archived`, and what
       an auditor needs to tell apart is an offering taken OFF THE CATALOGUE
       from one taken OUT OF THE ARCHIVE. `was` is the stored status before the
       write, so the branch reads the fact rather than the caller's word. */
    const EVENT = {
      published: ['ilt.published',
                  'Published — it is in the catalog and its scheduled sessions can take registrations.'],
      unpublished: was === 'archived'
        ? ['ilt.unarchived', 'Unarchived. It is unpublished until it is published again.']
        : ['ilt.unpublished',
           'Unpublished — it comes out of the catalog and no session under it can take a new '
           + 'registration. People already registered keep their place.'],
      archived: ['ilt.archived',
                 'Archived — it comes out of the catalog and no session under it can take a new '
                 + 'registration. People already registered keep their place.'],
      draft: ['ilt.draft_saved', 'Moved back to draft.'],
    }[next] || [];
    if (EVENT.length) { log(rec, EVENT[0], EVENT[1], { before: was, after: next }); }
    host().changed();
    return rec;
  }

  /* ---- Clone --------------------------------------------------------------
     `GLB-47.promptClone`, field for field, including the thing that took a
     while to get right there: the ORIGINAL counts as a sibling, because a clone
     leaves it in place. */
  function siblingNames(rec) {
    const list = typeof host().siblings === 'function'
      ? (host().siblings() || [])
      : (window.LMSIltStore ? LMSIltStore.apply() : []);
    return list
      .filter(x => (x.folderId || null) === (rec.folderId || null))
      .map(x => x.name);
  }

  function cloneDefaultName(rec) {
    const taken = siblingNames(rec);
    let name = `${nameOf(rec)} (copy)`;
    let n = 2;
    while (taken.includes(name)) { name = `${nameOf(rec)} (copy ${n++})`; }
    return name;
  }

  function promptClone(ev, onDone) {
    const rec = recordOf(ev);
    if (!rec || !window.LMSConfirm) { return; }
    LMSConfirm.open({
      title: `Clone “${nameOf(rec)}”`,
      /* 🚩 THE DIALOG SAYS WHAT DOES NOT COME WITH IT, which is the one thing
         an ILT clone has to be explicit about and the other two modules never
         need to say. An event IS its batches to the admin looking at the row —
         the Sessions column is the second thing they read — and a copy that
         silently arrives with none would look like a bug in the clone rather
         than the deliberate reading below. */
      bodyHtml: '<p style="margin:0 0 12px">The copy takes the offering — its name, code, '
        + 'description, provider, category and materials — and starts as a draft with '
        + '<strong>no sessions</strong>. Dates, rooms and instructors belong to a batch, '
        + 'so a new offering schedules its own.</p>',
      prompt: {
        label: 'Name for the copy',
        value: cloneDefaultName(rec),
        validate: v => {
          if (!v) { return 'A name is required.'; }
          return siblingNames(rec).some(t => t.toLowerCase() === v.toLowerCase())
            ? 'Something in this category already has that name.' : '';
        },
      },
      confirmLabel: 'Create copy',
      onConfirm: name => clone(rec, name, onDone),
    });
  }

  function clone(rec, chosenName, onDone) {
    const name = (chosenName || '').trim() || cloneDefaultName(rec);
    const copy = Object.assign({}, rec, {
      id: `ilte_clone_${Date.now().toString(36)}`,
      /* THE CODE IS SUFFIXED, NOT COPIED — `GLB-47`'s correction, ported before
         it could become the same bug here. `code` is the admin-facing reference
         an auditor QUOTES, and two records answering to one code is the single
         thing that makes a trail ambiguous. 🚩 Uniqueness of `code` is enforced
         nowhere (§12.36), so a second clone of one original produces a second
         `-COPY`. */
      code: rec.code ? `${rec.code}-COPY` : rec.code,
      name,
      status: 'draft',
      /* 🚩 NO SESSIONS, AND NOTHING TO COPY THEM WITH EVEN IF THAT WERE RIGHT.
         The record this store holds has never contained its batches — they live
         in `LMS_ILT_SESSIONS`, which has no store of its own (§12.88) — so a
         clone with batches would mean minting session rows nothing persists.
         It is also the better reading: B6.1 makes the event the OFFERING and
         the session a bookable batch of it, and a batch is a date, a room and
         an instructor. Copying those into a new offering produces a schedule
         nobody chose, on dates that may already be in the past. `no` is cleared
         for the same reason an id is: `ILT-02` mints the next one in sequence
         when the copy is opened. */
      no: null,
      sessions: [],
      createdAt: new Date().toISOString().slice(0, 10),
      lastModified: new Date().toISOString().slice(0, 10),
      selected: false,
    });
    LMSIltStore.save(copy);
    /* The copy lands on the ORIGINAL's shelf — same space, same category. A
       clone made from a space's listing that appeared outside it would be a
       record the admin cannot find from where they made it. */
    if (window.LMSSpaceStore) {
      const sp = LMSSpaceStore.spaceOf('ilt', rec.id);
      if (sp) { LMSSpaceStore.place('ilt', copy.id, sp.id); }
    }
    /* TWO ENTRIES, ON TWO RECORDS — `GLB-31`'s argument, unchanged: the clone's
       log has to say where it came from, and the source's has to say it was
       copied, which is a fact about the original an auditor asking *who took
       this* cannot get anywhere else. */
    log(copy, 'ilt.created',
        `Created as a draft by cloning “${nameOf(rec)}”. It has no sessions — a new offering `
        + 'schedules its own.');
    log(rec, 'ilt.cloned', `Cloned as “${name}”, which starts as a draft with no sessions.`);
    host().changed();
    host().toast(`“${name}” created as a draft with no sessions.`);
    if (typeof onDone === 'function') { onDone(copy); }
    return copy;
  }

  /* ---- Archive's confirm --------------------------------------------------
     Archiving ASKS; publishing and unarchiving do not — `GLB-31`'s rule on all
     three modules. 🚩 The consequence line names what an EVENT's archive costs,
     which is neither an object's nor an assessment's: people are BOOKED on its
     batches. `ILT-02` has counted them since the states were added and this is
     that count, moved here so the row and the record bar ask one question.

     @param opts.sessions  the event's batches, as the host holds them. The
            module has no session list of its own; given none it asks the
            shorter question rather than inventing a number.
  */
  function promptArchive(ev, onDone, opts) {
    const rec = recordOf(ev);
    if (!rec) { return; }
    const list = ((opts || {}).sessions || []).filter(s => s && !s.cancelled && s.status !== 'cancelled');
    const booked = list.filter(s => (s.registered || ((s.registrations || {}).registered) || 0) > 0);
    const heads = booked.reduce((n, s) => n + (s.registered || ((s.registrations || {}).registered) || 0), 0);
    if (!window.LMSConfirm) { setStatus(rec, 'archived'); return; }
    LMSConfirm.open({
      title: 'Archive Event',
      bodyHtml: `<p style="margin:0">Archive <strong>${esc(nameOf(rec))}</strong>?</p>`
        + '<p style="margin:12px 0 0">It comes out of the catalog and no session under it can '
        + 'take a new registration.'
        + (heads
          ? ` ${heads} ${heads === 1 ? 'person is' : 'people are'} already registered across `
            + `${booked.length} session${booked.length === 1 ? '' : 's'} — they keep their place.`
          : '')
        + '</p><p style="margin:12px 0 0">You can restore it later.</p>',
      confirmLabel: 'Archive event',
      onConfirm: () => {
        setStatus(rec, 'archived');
        host().toast(`“${nameOf(rec)}” archived.`);
        if (typeof onDone === 'function') { onDone(rec); }
      },
    });
  }

  /* ---- Delete -------------------------------------------------------------
     B6.9's rule is enforced in `menuFor` — the item is disabled with its reason
     when a session or a placement exists — so by the time this runs there is
     nothing booked to lose. The confirm still names what is being destroyed
     rather than asking an unqualified *are you sure*: a sessionless event can
     still hold a description, materials and a provider somebody set up. */
  function promptRemove(ev, onDone) {
    const rec = recordOf(ev);
    if (!rec || !window.LMSConfirm) { return; }
    const mats = (rec.materials || []).length;
    LMSConfirm.open({
      title: 'Delete Event',
      bodyHtml: `<p style="margin:0">Delete <strong>${esc(nameOf(rec))}</strong>?</p>`
        + '<p style="margin:12px 0 0">It has no sessions, so there is nothing booked to lose.'
        + (mats ? ` Its ${mats} attached file${mats === 1 ? '' : 's'} ${mats === 1 ? 'goes' : 'go'} with it.` : '')
        + ' An event with batches is archived instead.</p>',
      confirmLabel: 'Delete event',
      danger: true,
      onConfirm: () => {
        /* 🚩 THE LOG ENTRY IS WRITTEN BEFORE THE RECORD GOES, which is the
           opposite order from everything else here and is the only order that
           works: `log` reads `rec.id`, and `remove` tombstones it so `recordOf`
           stops resolving. The entry outlives the record on purpose — see the
           note on `ilt.deleted` in `DOM-128`'s map. */
        log(rec, 'ilt.deleted', `Deleted from the ILT library. It had no sessions.`);
        LMSIltStore.remove(rec.id);
        /* Out of its space too, or the listing goes on counting a record that
           no longer resolves. `place` with no destination removes it from
           whichever space held it. */
        if (window.LMSSpaceStore) { LMSSpaceStore.place('ilt', rec.id, null); }
        host().changed();
        host().toast(`“${nameOf(rec)}” deleted.`);
        if (typeof onDone === 'function') { onDone(rec); }
      },
    });
  }

  /* ---- What stops a publish ----------------------------------------------
     One reason or none, as a sentence the admin can act on — `language.md`'s
     rule for errors: what happened and what to do.

     🚩 THE NAME IS THE WHOLE GATE HERE, and it is a smaller gate than
     `ILT-02`'s on purpose. The builder refuses on `flagName()` and reports a
     COUNT of fields needing attention, because it is looking at the form and
     can point at the box. A listing has no form: the only thing it can check
     about a record it is not editing is whether the record is nameable, and an
     event with no sessions is publishable — B6.9 publishes the OFFERING, and
     its batches publish one at a time from their own rows. Refusing here on a
     missing batch would be this page inventing a rule the builder does not
     have. */
  function publishBlocker(ev) {
    const rec = recordOf(ev) || ev;
    if (!rec) { return ''; }
    if (!String(rec.name || '').trim()) {
      return 'This event needs a name before it can be published. Open it to add one.';
    }
    return '';
  }

  /**
   * ONE DISPATCHER for every value `menuFor` emits, so a host wires the menu
   * once and gains whatever this module adds next.
   *
   * Returned UNHANDLED, and each for the reason `GLB-47` gives about its own
   * list: `move_folder` acts on a multi-select and opens `GLB-29` over the
   * host's id set; `preview` and `add-session` are `DOM-145`'s and need the
   * builder instance the host has; `blocked` is a disabled label with no verb
   * behind it.
   */
  function run(key, ev, opts) {
    const o = opts || {};
    const rec = recordOf(ev);
    if (!rec) { return false; }
    if (key === 'share') { share(rec); return true; }
    if (key === 'audit_log') { auditLog(rec); return true; }
    if (key === 'clone') { promptClone(rec, o.onCloned); return true; }
    if (key === 'archive') { promptArchive(rec, o.onChanged, { sessions: o.sessions }); return true; }
    if (key === 'restore') {
      setStatus(rec, 'unpublished');
      host().toast(`“${nameOf(rec)}” unarchived — it is unpublished until you publish it.`);
      if (typeof o.onChanged === 'function') { o.onChanged(rec); }
      return true;
    }
    if (key === 'unpublish') {
      setStatus(rec, 'unpublished');
      host().toast(`“${nameOf(rec)}” unpublished — it is out of the catalog and its sessions `
                   + 'cannot take new registrations.');
      if (typeof o.onChanged === 'function') { o.onChanged(rec); }
      return true;
    }
    if (key === 'publish') {
      const why = publishBlocker(rec);
      if (why) { host().toast(why, { type: 'error' }); return true; }
      setStatus(rec, 'published');
      /* 🚩 THE DRAFT-BATCH COUNT COMES WITH IT, which is `ILT-02.publish`'s own
         sentence and the one thing this verb must not lose in the port: an
         event that published every draft batch under it would schedule dates
         nobody had finished setting up, so it publishes alone — and an admin
         who presses Publish expecting a live offering needs to be told that.
         The host passes the batches because only it has them. */
      const drafts = (o.sessions || []).filter(s => s && (s.status === 'draft' || s.published === false)
                                                  && !s.cancelled && s.status !== 'cancelled').length;
      host().toast(drafts
        ? `“${nameOf(rec)}” published. ${drafts} session${drafts === 1 ? '' : 's'} still draft — `
          + 'publish each from its own row.'
        : `“${nameOf(rec)}” published.`, { type: 'success' });
      if (typeof o.onChanged === 'function') { o.onChanged(rec); }
      return true;
    }
    if (key === 'delete') { promptRemove(rec, o.onRemoved); return true; }
    return false;
  }

  return {
    init, menuFor, run, publishBlocker, movesFor,
    share, auditLog, log, setStatus,
    clone: promptClone, archive: promptArchive, remove: promptRemove,
    href, recordOf, statusOf,
  };
})();
