/* =============================================================================
   GLB-31 · Object record actions
   -----------------------------------------------------------------------------
   The things you can do TO a learning object, as opposed to the things you do
   INSIDE one. Extracted from `OBJ-01` on 2026-09-08, when the owner asked for
   the row kebab's options on `OBJ-02`'s editor page as well — *"only the ones
   that cannot be done on page or are not available in settings"*.

   THE MENU IS THE POINT. `menuFor()` is the single list, and both kebabs are
   built from it, so a new action appears in both places or in neither. Two
   hand-written lists were what the extraction existed to prevent — the row
   kebab and the page kebab act on the same record, and an admin who learns one
   should not have to re-learn the other.

   WHY A MODULE AND NOT A COPY: every one of these flows already wraps a shared
   component — `GLB-11` for the confirms, `GLB-29` for Move to, `GLB-30` for Add
   to course, `DOM-122` for access, `GLB-22`/`LMSZip` for the export — but each
   wrapper carries decisions that took a while to get right and would drift on
   the first change to either copy: that a clone's name validator counts the
   ORIGINAL as a sibling, that restoring from the archive goes to `unpublished`
   rather than back to whatever it was, that an unpublish confirm has to name the
   courses still using the object. Those live here once.

   The host supplies what it alone knows — the record set, how to redraw, how to
   toast — and nothing else. `init()` is per page.
   ============================================================================= */
window.LMSObjectActions = (function () {
  'use strict';

  let H = null;

  /**
   * @param cfg.all      () => Object[]     every record the host holds
   * @param cfg.set      (next) => void     replace that set
   * @param cfg.changed  () => void         redraw after a write
   * @param cfg.toast    (msg, opts) => void
   * @param cfg.courseStatusMeta            status → { label, tone }, for the
   *                                        course cards in the confirms
   * @param cfg.source   string             audit source tag ('OBJ-01' | 'OBJ-02')
   */
  function init(cfg) {
    H = Object.assign({
      all: () => [],
      set: () => {},
      changed: () => {},
      toast: (m) => (window.LMSToast ? LMSToast.show(m) : undefined),
      courseStatusMeta: {},
      source: 'OBJ-01',
    }, cfg || {});
  }

  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* Accepts a getter as well as an object, and this is not politeness: `OBJ-01`
     calls `init()` near the top of its file and declares `CRS_STATUS_META` a few
     hundred lines further down, so reading the value eagerly is a `const` read
     inside its own temporal dead zone — a ReferenceError at load, taking the
     whole page with it. A getter defers the read to the first confirm dialog,
     which is long after everything is defined. */
  const statusMeta = () =>
    (typeof H.courseStatusMeta === 'function' ? H.courseStatusMeta() : H.courseStatusMeta) || {};

/* 🚩 ARCHIVE AND UNPUBLISH DIFFER ON THE ONE THING THE DIALOG IS FOR (owner
   call 2026-10-26), and until now they shared a sentence that was only true of
   unpublish. An ARCHIVED object **stops appearing in the courses that already
   hold it** — the placements stay, the content does not reach a learner — and
   it cannot be added to a new course until it is published again. An
   UNPUBLISHED one is the softer half: existing courses go on playing it, and
   only new placements are refused.

   So each verb now owns BOTH lines — the consequence and the head over the
   course list. The head used to be written once, outside this table, saying
   *they keep working*: true of unpublish, and on an archive it was the dialog
   contradicting itself three lines under *stops appearing*. The course cards
   below it carry *N assigned*, which is what makes the head matter — on an
   archive those numbers are who loses the content, not who is unaffected. */
  const DEP_VERB = {
    archive: {
      title: 'Archive', label: 'Archive',
      line: one => `${one ? 'It stops' : 'They stop'} appearing in the courses that use ${one ? 'it' : 'them'}, `
        + `and ${one ? 'cannot' : 'cannot'} be added to a new course until published again.`,
      head: (n, one) => `Used in ${n} course${n === 1 ? '' : 's'} — learners there lose `
        + `${one ? 'it' : 'them'} as soon as you archive.`,
      none: one => `${one ? 'It is' : 'They are'} in no course yet, so no learner loses anything.`,
    },
    unpublish: {
      title: 'Unpublish', label: 'Unpublish',
      /* The two facts an admin unpublishing something needs, in the order they
         need them. Not removed is the reassurance; not addable is the
         consequence — `DOM-100` lists an unpublished object but will not let it
         be added, which is the behaviour this status actually changes. */
      line: one => `${one ? 'It is' : 'They are'} not removed from any course. `
        + `${one ? 'It cannot' : 'They cannot'} be added to a new one until published again.`,
      head: (n, one) => `Still used in ${n} course${n === 1 ? '' : 's'} — `
        + `${one ? 'it keeps' : 'they keep'} working.`,
      none: one => `${one ? 'It is' : 'They are'} in no course yet, so no learner is affected.`,
    },
  };

  /* 🚩 SDS `Accordion`'s OWN classes and chevron (owner call 2026-10-26: *"put
     the courses in a sds accordion"*) — `.csp-accordion-trigger` /
     `.csp-accordion-chevron` / `.csp-accordion-body`, the same three `ASM-01`
     and `CRS-01` draw their filter panels with.

     🚩 THIS ONE IS A STAND-ALONE ACCORDION IN THE DIALOG BODY, which is why
     it survived the call that took the accordion out of `GLB-45`'s publish
     dialog the same day (*"we dont have accordion style support in sds alert
     banner"*). What that call rejected was an Alert being made to disclose;
     the component is fine where it sits on its own, as here. */
  const ACC_CHEVRON = '<svg class="csp-accordion-chevron" width="16" height="16" viewBox="0 0 24 24"'
    + ' fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';

  /* 🚩 COLLAPSED TO START, in both dialogs. The HEAD carries the decision — how
     many courses, and what happens to them — and the list is which ones; an
     open list makes a two-line dialog as tall as the selection and pushes the
     buttons under the fold on a long one. Same default `GLB-45`'s course list
     takes, for the same reason. */
  /**
   * @param noun  what to call the selection in the title when there is more than
   *   one. Defaults to *learning objects*, which is what every caller meant
   *   while only objects could be selected. `OBJ-01`'s bulk bar takes
   *   assessments too as of 2026-11-04, and *6 learning objects* over a
   *   selection holding two assessments is the dialog miscounting out loud.
   */
  function confirmDependents(kind, list, onDone, noun) {
    if (!list.length) { return; }
    const one = list.length === 1;
    const v = DEP_VERB[kind];

    /* The courses these objects sit in, deduped across the selection — one card per
       course, not one per object-in-a-course. `DOM-129` already merges the seeded
       usage graph with anything added this session, so this asks the same question
       the Used In column answers and cannot give a different number. */
    const seen = new Map();
    list.forEach(o => LMSUsedIn.forObject(o.id).forEach(r => {
      const key = r.courseId || `t:${r.courseTitle}`;
      if (!seen.has(key)) { seen.set(key, r); }
    }));
    const courses = [...seen.values()];

    LMSConfirm.open({
      title: one ? `${v.title} “${list[0].title}”?` : `${v.title} ${list.length} ${noun || 'learning objects'}?`,
      /* SHORT. An earlier version explained the archive in three clauses and then
         explained again that courses keep working — and the thing an admin
         actually weighs is not a paragraph, it is WHICH courses and HOW MANY
         PEOPLE are on them. One line of consequence, then the evidence. */
      bodyHtml: `
        <p class="arc-line">${v.line(one)}</p>
        ${courses.length ? `
          <div class="csp-accordion arc-acc">
            <button type="button" class="csp-accordion-trigger is-collapsed" data-arc-acc
                    aria-expanded="false">
              <span class="arc-acc__label">${v.head(courses.length, one)}</span>
              ${ACC_CHEVRON}
            </button>
            <ul class="csp-accordion-body arc-courses is-hidden">
              ${courses.map(courseCardHtml).join('')}
            </ul>
          </div>`
        : `<p class="arc-head">${v.none(one)}</p>`}`,
      confirmLabel: one ? v.label : `${v.label} ${list.length}`,
      onConfirm: onDone,
    });
  }

  function courseCardHtml(r) {
    const c = (window.LMS_COURSES || []).find(x => x.id === r.courseId);
    const meta = statusMeta()[r.courseStatus] || { label: r.courseStatus || '—', tone: 'neutral' };
    const n = c && Number.isFinite(c.enrolledCount) ? c.enrolledCount : null;
    return `
      <li class="arc-course">
        <span class="arc-course__id">
          <span class="arc-course__name">${esc(r.courseTitle)}</span>
          <span class="course-table__status" data-tone="${meta.tone}">${esc(meta.label)}</span>
        </span>
        <span class="arc-course__count">${n === null
          ? 'not in this catalog'
          : `${n.toLocaleString()} assigned`}</span>
      </li>`;
  }

  function cloneDefaultTitle(o) {
    const siblings = H.all().filter(x => (x.folderId || null) === (o.folderId || null)).map(x => x.title);
    let title = `${o.title} (copy)`;
    let n = 2;
    while (siblings.includes(title)) { title = `${o.title} (copy ${n++})`; }
    return title;
  }

  function promptCloneObject(o) {
    LMSConfirm.open({
      title: `Clone “${o.title}”`,
      prompt: {
        label: 'Name for the copy',
        value: cloneDefaultTitle(o),
        validate: v => {
          if (!v) { return 'A name is required.'; }
          /* The ORIGINAL counts as a sibling. A rename validator excludes the
             record being renamed — renaming X to X is not a clash — and this
             check was written from that shape, which let "name the copy exactly
             like the original" through and produced two identical titles in one
             folder. A clone leaves the original in place, so nothing is
             excluded. */
          const taken = H.all().some(x => (x.folderId || null) === (o.folderId || null)
            && x.title.toLowerCase() === v.toLowerCase());
          return taken ? 'Something in this folder already has that name.' : '';
        },
      },
      confirmLabel: 'Create copy',
      onConfirm: title => cloneObject(o, title),
    });
  }

  function cloneObject(o, chosenTitle) {
    const title = (chosenTitle || '').trim() || cloneDefaultTitle(o);

    const rec = Object.assign({}, o, {
      id: `obj_clone_${Date.now().toString(36)}`,
      title,
      status: 'draft',
      versionNo: 1,
      viewCount: 0,
      usedInCount: 0,
      selected: false,
      versions: [],
      lastModified: new Date().toISOString().slice(0, 10),
    });
    if (window.LMSObjectStore) {
      LMSObjectStore.save(rec, { source: H.source });
      H.set(LMSObjectStore.all());
    } else {
      H.all().splice(H.all().indexOf(o) + 1, 0, rec);
    }
    H.changed();
    /* 🚩 TWO ENTRIES, ON TWO RECORDS, AND BOTH ARE NEEDED. The clone's own log
       has to say where it came from — otherwise a record appears in the library
       with a history that starts at *Created* and no trace of the thing it was
       copied from — and the SOURCE's log has to say it was copied, because that
       is a fact about the original an auditor asking *who took this* cannot get
       anywhere else. The ids are carried in the summary rather than as a
       relation; there is no `cloned_from` column (§12). */
    if (window.LMSAuditLog) {
      LMSAuditLog.append({
        entityType: 'object', entityId: rec.id, action: 'object.created',
        summary: `Created as a draft by cloning “${o.title}”. Nothing is shared with the original —`
               + ' it is a separate record from this point on.',
      });
      LMSAuditLog.append({
        entityType: 'object', entityId: o.id, action: 'object.cloned',
        summary: `Cloned as “${title}”, which starts as a draft at v1.`,
      });
    }
    H.toast(`“${title}” created as a draft.`);
  }

  function downloadable(o) {
    /* THE UPLOADED FILE FIRST, whatever the type (2026-09-21). An object the
       admin uploaded this session carries the `File` itself on `GLB-17`'s
       session channel; it is the most faithful thing to hand back, and every
       branch below is a RECONSTRUCTION for records that have no file. Before
       this, video, audio, document and image fell through every branch and the
       menu refused with "its content streams from the content server" about a
       file the browser was holding. */
    if (o.sourceFile) {
      return { name: o.sourceFile.name || LMSZip.safeName(o.title, 'file'), blob: o.sourceFile };
    }
    if (o.objectType === 'scorm' || o.objectType === 'xapi') {
      const bytes = LMSLoPreview.packageBytesFor(o);
      if (bytes && bytes.length) {
        return { name: LMSZip.safeName(o.title, 'package') + '.zip', data: bytes, mime: 'application/zip' };
      }
      return null;
    }
    if (o.objectType === 'rich_page') {
      const html = (window.LMSPageComposer && Array.isArray(o.pageBlocks) && o.pageBlocks.length)
        ? LMSPageComposer.toHtml(o.pageBlocks) : (o.contentHtml || '');
      return html ? { name: LMSZip.safeName(o.title, 'page') + '.html', data: pageDoc(o.title, html), mime: 'text/html' } : null;
    }
    if (o.objectType === 'rich_text' && o.contentHtml) {
      return { name: LMSZip.safeName(o.title, 'page') + '.html', data: pageDoc(o.title, o.contentHtml), mime: 'text/html' };
    }
    return null;
  }

  function pageDoc(title, body) {
    return `<!doctype html>
  <html lang="en"><head><meta charset="utf-8">
  <title>${esc(title || 'Page')}</title>
  <link rel="stylesheet" href="lms-preview.css">
  <style>body{margin:0;background:#fff;font-family:DarwinSans,Helvetica,Arial,sans-serif}</style>
  </head><body>${body}</body></html>`;
  }

  function whyNoFile(o) {
    /* 🚩 AN ASSESSMENT IS NOT A FILE THAT WENT MISSING (2026-11-04). Reached
       from `OBJ-01`'s bulk Download now that a merged space's assessment rows
       can be selected. Without this it fell to the `sourceKind === 'file'`
       branch below and the manifest said the file *was uploaded in an earlier
       session* — a sentence about a record that never had one, which sends the
       admin looking for an upload to repeat. It holds questions, settings and a
       pass mark; the nearest true export is a question paper nothing has
       specified (§12.224). */
    if (o.objectType === 'assessment') {
      return `“${o.title}” is an assessment — it holds questions and settings rather than a file, `
           + 'and there is no paper export yet.';
    }
    if (o.objectType === 'iframe') { return `“${o.title}” is an embed — there is no file, only the URL it frames.`; }
    if (o.objectType === 'rich_text' || o.objectType === 'rich_page') {
      return `“${o.title}” has no content yet, so there is nothing to export.`;
    }
    /* UPLOADED HERE, BUT NOT THIS SESSION. The bytes live in memory only
       (`GLB-17`), so after a reload the record is real and the file is gone —
       and blaming a content server for that is the preview lying about its own
       limitation. `sourceKind` is what tells the two cases apart. */
    if (o.sourceKind === 'file') {
      return `The file for “${o.title}” was uploaded in an earlier session. This preview keeps `
           + 'uploaded files in memory only, so it is no longer here — re-upload it to download it.';
    }
    /* Deliberately not "a ${label.toLowerCase()}" — that produced "a file & pdf is
       streamed", which reads like a typo. The type is already in the row. */
    return `No file is held for “${o.title}”. Its content streams from the content server, `
         + 'and this preview has no backend to stream from.';
  }

  function downloadObject(o) {
    const d = downloadable(o);
    if (!d) { H.toast(whyNoFile(o), { type: 'error' }); return; }
    /* A `File` is already a `Blob` — re-wrapping one in `new Blob([file])` would
       read it into memory to produce a copy of itself. */
    LMSZip.download(d.blob || new Blob([d.data], { type: d.mime }), d.name);
    H.toast(`Downloading “${d.name}”.`);
  }

  /* ---- Share ---------------------------------------------------------------
     A LINK TO THE OBJECT, ON THE CLIPBOARD (owner call 2026-09-21: *"add an
     option to share which copies the LO link here to make it sharable"*).

     WHAT THE LINK POINTS AT. `OBJ-02` — `learning-object.html?id=…` — because it
     is the only ADDRESS an object has. `OBJ-06`'s preview is a panel, not a
     page, so there is nothing to link to there; the record page opens on the
     object and everything about it. Made absolute against `location`, because a
     relative href is useless the moment it leaves this tab, which is the whole
     point of the action.

     🚩 IT IS NOT AN ACCESS GRANT. Copying a URL says nothing about who may open
     it — that is `GLB-31`'s Manage access, now the Settings pane's reuse field —
     and the two will have to meet when there is auth to meet over. Raised as
     §12.103. The toast says "anyone with access", which is the honest wording
     until that exists.

     `navigator.clipboard` needs a secure context: fine on https and on
     localhost, ABSENT on `file://`, which this preview must also open from
     (§16). The `execCommand` fallback is not legacy cruft here — it is the only
     path that works when the pages are opened by double-click. */
  function shareLink(o) {
    if (!o) { return; }
    const url = new URL(`learning-object.html?id=${encodeURIComponent(o.id)}`,
                        window.location.href).href;
    copyText(url).then(ok => {
      if (ok) {
        H.toast(`Link to “${o.title}” copied — anyone with access to this object can open it.`,
                { type: 'success' });
      } else {
        /* Refused, and on `file://` it always will be. Better to hand over the
           URL than to claim a copy that did not happen. */
        H.toast(`Could not reach the clipboard here. The link is ${url}`, { type: 'error' });
      }
    });
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(() => true, () => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      /* Off-screen but focusable: `display: none` cannot be selected, and a
         visible field would steal the page's scroll position. */
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) {
      return false;
    }
  }

  /* SETTINGS — one panel, opened over the listing (owner call 2026-09-09:
     *"merge the settings panel inside the LO edit and the manage access settings
     and build one single panel… Change manage access to settings and open that
     panel here itself"*).

     `DOM-142` is retired by this. Reuse is a field in `DOM-93`'s settings pane
     now, beside space, category and languages, inheriting from the space per
     `L5` — so a row that opened only the access half would be a second door onto
     the same room.

     HOSTED IN A HIDDEN DIV, which is the whole trick. `DOM-93` owns two
     elements: a content pane that a frame parents, and the settings panel, which
     is body-level. This surface wants the second and not the first — a listing
     row has nowhere to put an editor — so the pane is parented into a hidden host
     and only the panel is shown. No navigation, and `OBJ-02`'s page stays the
     place you go to change the CONTENT. */
  function openObjectSettings(o) {
    if (!o || !window.LOAuthoringPanel) { return; }
    const rec = H.all().find(x => x.id === o.id) || o;
    LOAuthoringPanel.open({
      host: settingsGhost(),
      object: rec,
      type: rec.objectType,
      onSave(record) {
        if (window.LMSObjectStore) {
          LMSObjectStore.save(Object.assign({}, LMSObjectStore.get(rec.id) || {}, record),
                              { source: H.source });
        }
        H.changed();
      },
    }, { tab: 'settings' });
    LOAuthoringPanel.openSettings('settings');
  }

  /* Built once, kept off-screen. `hidden` rather than `display:none` in CSS so
     there is nothing for a stylesheet to disagree with. */
  function settingsGhost() {
    let g = document.getElementById('loSettingsGhost');
    if (!g) {
      g = document.createElement('div');
      g.id = 'loSettingsGhost';
      g.hidden = true;
      document.body.appendChild(g);
    }
    return g;
  }

  /* ---- Status transitions ------------------------------------------------- */

  /* Archive and restore are one transition in two directions — same write,
     different words. Restoring goes to `unpublished`, NOT back to whatever
     it was: an object coming out of the archive has not been reviewed since it
     went in, and putting it straight back on the shelf as published is a
     decision the admin has not made. */
  function archive(o, done) {
    const was = o.status;
    const apply = () => {
      o.status = was === 'archived' ? 'unpublished' : 'archived';
      writeStatus(o);
      H.changed();
      H.toast(was === 'archived'
        ? `“${o.title}” restored — it is unpublished until you publish it.`
        : `“${o.title}” archived.`);
      if (done) { done(o.status); }
    };
    /* Archiving asks; RESTORING does not. Coming back puts something on a shelf
       as unpublished, which changes nothing anyone can see and undoes in one
       click — a dialog there is a question with no stakes. */
    if (was === 'archived') { apply(); } else { confirmDependents('archive', [o], apply); }
  }

  function unpublish(o, done) {
    confirmDependents('unpublish', [o], () => {
      o.status = 'unpublished';
      writeStatus(o);
      H.changed();
      H.toast(`“${o.title}” unpublished.`);
      if (done) { done('unpublished'); }
    });
  }

  function writeStatus(o) {
    if (!window.LMSObjectStore) { return; }
    const stored = LMSObjectStore.get(o.id) || {};
    LMSObjectStore.save(Object.assign({}, stored, { status: o.status }), { source: H.source });
  }

  /* Delete, through `GLB-11` rather than a page's own modal. `OBJ-01` had one
     built into its markup, which is why this was the last flow still unable to
     run anywhere else. The used-in count is stated because it is the fact that
     changes the decision. */
  function remove(o, done) {
    if (!window.LMSConfirm) { return; }
    LMSConfirm.open({
      title: `Delete “${o.title}”?`,
      bodyHtml: `<p style="margin:0">This cannot be undone.</p>`
        + (o.usedInCount
          ? `<p style="margin:12px 0 0;color:var(--sds-text-feedback-error)">Used in ${
              o.usedInCount} course${o.usedInCount === 1 ? '' : 's'} — it will disappear from ${
              o.usedInCount === 1 ? 'that course' : 'those courses'}.</p>`
          : ''),
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () => {
        if (window.LMSObjectStore) { LMSObjectStore.remove(o.id); H.set(LMSObjectStore.all()); }
        else { H.set(H.all().filter(x => x.id !== o.id)); }
        H.changed();
        H.toast(`“${o.title}” deleted.`);
        if (done) { done(); }
      },
    });
  }

  /* ---- The menu ----------------------------------------------------------- */

  /**
   * Every action for one record, in one order, for both kebabs.
   *
   * `where` is what differs, and it is a FILTER rather than two lists:
   *
   *   'row'  — `OBJ-01`'s table. Everything.
   *   'page' — `OBJ-02`'s editor, editing the LIBRARY record. TWO items, and the
   *            cut is the owner's (2026-09-08): **Manage access** and **See
   *            version history**. Dropped, and why:
   *              Edit      — you are in it
   *              Preview   — the page's stage IS the object, playing
   *              Move to   — the folder picker is in the Settings drawer
   *              Download }
   *              Clone    }
   *              Archive  }— everything that acts on the object's PLACE in the
   *              Delete   }  library or its lifecycle: which copy, which shelf,
   *              Unpublish}  whether it exists, whether it is live, which
   *              Add to   }  courses carry it. Every one of those is a decision
   *                course }  made looking at the library or the course, with
   *                          siblings and consequences on screen — not from
   *                          inside one record with all of that off screen.
   *                          They stay on `OBJ-01`'s rows.
   *            What is left is the pair that is neither authoring nor lifecycle:
   *            who may SEE this, and what it USED to be. One is a permission,
   *            the other is a read, and the editor offers no route to either.
   *   'page-course' — `OBJ-02`'s editor opened for ONE COURSE'S placement. Almost
   *            nothing survives, and that is the point: unpublishing, archiving,
   *            deleting or cloning from here would act on the object every other
   *            course shares, from a screen whose whole premise is that edits are
   *            local to this course. Version history stays because it only reads.
   */
  function menuFor(o, where) {
    const onPage = where === 'page' || where === 'page-course';
    if (where === 'page-course') {
      /* 🚩 IN-COURSE KEEPS THE READ-ONLY VIEW and nothing else — the note above
         this function says it stays *because it only reads*. It reports on the
         LIBRARY record rather than this placement, which is what an admin
         looking at a borrowed object wants to know. */
      return [{ value: 'audit_log', label: 'Audit log' }];
    }
    const items = [
      !onPage && { value: 'edit', label: 'Edit' },
      !onPage && { value: 'preview', label: 'Preview' },
      /* MANAGE ACCESS IS ROW-ONLY (owner call 2026-09-22: *"remove manage access
         from here since it is already there in settings panel"*). It had been
         DEAD on the page since 2026-09-09, when access merged into the settings
         drawer: `learning-object-page.js` stopped handling the value and said so
         in a comment, and this list went on offering it — so the editor's kebab
         carried an item that did nothing when pressed. The 2026-09-08 call that
         put it here is superseded by the merge that took its destination away.
         SHARE TAKES ITS PLACE, the same one `OBJ-01`'s row kebab carries (owner
         call, same message): it copies the object's link, which is the one thing
         you want from inside an object that the page itself cannot do. */
      !onPage && { value: 'manage_access', label: 'Manage access' },
      /* *Copy link*, not *Share* (owner call 2026-10-26) — the item puts a URL on
         the clipboard, and there is no recipient, no grant and no notification
         behind the other word (§12.103). The VALUE is unchanged; it is what
         both kebabs dispatch on. */
      { value: 'share', label: 'Copy link' },
      /* 🚩 ONE READ-ONLY VIEW, NOT TWO (owner call 2026-10-21: *"we have to
         merge version history into audit log itself. We dont need 2 different
         panels"*).
         -------------------------------------------------------------------
         It was a PAIR — *See version history (N)* then *Audit log* — added on
         2026-10-13 with the argument that they answer two questions and an admin
         reaches for whichever they have. That argument is what the merge
         rejects, and rightly: it made the admin know which question they had
         before they could open anything, and the honest answer most of the time
         is *both* — you look for when something changed and then at what it
         looked like. One list now, with the version rows carrying a kebab.

         🚩 THE COUNT CAME OFF WITH THE ITEM. *Audit log (4)* would be counting
         versions in a list that is mostly not versions, which is a number that
         gets less true as the log grows.
         🚩 EVERYWHERE the kebab is, not just the page: `OBJ-01`'s row raises the
         same question and it would be odd for the answer to exist only after you
         had opened the record. */
      !onPage && { value: 'download', label: 'Download' },
      !onPage && { value: 'clone', label: 'Clone' },
      !onPage && { value: 'move_folder', label: 'Move to' },
      /* 🚩 NO *Add to course* (owner call 2026-10-26). It sat here, between
         Move to and the lifecycle group, and the row kebab on `OBJ-01` is where
         it was actually pressed. The whole repository → course direction came
         off the library: a course is composed in `CRS-03`, where the outline the
         objects land in is on screen. The delegation that opened `GLB-30` went
         with it — this module no longer writes a course outline. */
      !onPage && o.status === 'published' && { value: 'unpublish', label: 'Unpublish' },
      /* *Unarchive*, the platform's word for this (owner call 2026-10-27) —
         *Restore* is what `GLB-14` does to a VERSION, and one verb cannot mean
         both in the same kebab. The `value` keeps its key: the handler on
         `OBJ-01` switches on it and nothing an admin sees comes from it. */
      !onPage && { value: o.status === 'archived' ? 'restore' : 'archive',
                   label: o.status === 'archived' ? 'Unarchive' : 'Archive' },
      /* 🚩 AUDIT LOG AT THE END (owner call 2026-12-15: *"move audit log at the
         end … for all LOs"*), above Delete only — the destructive item stays
         last. On the page this list is *Copy link · Audit log*, so nothing moves
         there; the row order is what changed. See `OBJ-01`'s `KEBAB_ITEMS`. */
      { value: 'audit_log', label: 'Audit log' },
      !onPage && { value: 'delete', label: 'Delete', destructive: true },
    ];
    return items.filter(Boolean);
  }

  /**
   * `DOM-128` over a learning object — the one opener both the row kebab and the
   * page kebab call, so the two cannot drift into showing different logs for one
   * record (2026-10-13).
   *
   * 🚩 **IT READS THE LIBRARY RECORD, ALWAYS**, even when opened from inside a
   * course. A placement's overrides are this course's business and are not
   * audited; what the log is about is the object itself, which is the thing that
   * has a version history and a publish story. Opening it from a course and
   * getting that course's edits would be a different panel wearing this one's
   * name.
   */
  /**
   * @param opts.onRestore `no => newVersionsArray` — the host's write. Omitted
   *   where the caller has no way to repaint afterwards, in which case the rows
   *   still PREVIEW and the menu simply has one item. See `OBJ-02`.
   * @param opts.onPreview `no => void` — the host opens `OBJ-06` on that
   *   version. Only `OBJ-01` has that panel, so only `OBJ-01` passes it; the
   *   page and the in-course kebab get a menu without it, which is the same
   *   answer they gave before the merge.
   */
  function auditLog(o, opts) {
    if (!o || !window.LMSAuditLog) { return; }
    const rec = (window.LMSObjectStore && LMSObjectStore.get(o.id)) || o;
    const o2 = opts || {};
    LMSAuditLog.open({
      title: rec.title || 'Learning object',
      /* 🚩 THE VERSIONS COME IN HERE NOW (2026-10-21), and the panel folds them
         into the same timeline — see `merged()` there. The list is `GLB-17`'s,
         the same one `DOM-115` was handed, so nothing about what a version IS
         has moved; only where it is drawn.
         🚩 NO `previewHref`, and that is not the same as no preview (owner call,
         same day: *"it should have the preview option"*). There is no ADDRESS
         for an object at a version — `OBJ-06` is a panel on the listing, not a
         route — so the host opens it through `onPreview` instead. See
         `versionMenu` in the panel for why both shapes exist. */
      versions: window.LMSObjectStore ? LMSObjectStore.versions(rec.id) : null,
      versionAction: 'object.version_created',
      entityType: 'object', entityId: rec.id,
      previewHref: null,
      onPreview: typeof o2.onPreview === 'function' ? o2.onPreview : null,
      onRestore: typeof o2.onRestore === 'function' ? o2.onRestore : null,
      /* 🚩 NO `subtitle` ANY MORE (owner call 2026-10-27, *"remove subtext"*).
         It printed the type and the version the object stands at now — see the
         head's own note in `GLB-33`. The timeline prints a version against
         every row that moved it, which is the version an audit reader is
         after. */
      buckets: LMSAuditLog.OBJECT_BUCKETS,
      /* No search, no filter chips — see `open()`. An object's log is short and
         uniform; both were doing the course panel's job on a list that does not
         have the course panel's problem. */
      tools: false,
      entries: LMSAuditLog.forEntity('object', rec.id),
    });
  }

  /* The disclosure's toggle. On `document` because `GLB-11` builds its shell on
     open and tears it down on close — a listener bound to the trigger would go
     with it, and binding one per dialog is a listener per archive. Mirrors the
     attribute AND the class: `aria-expanded` is what a screen reader reads, and
     `.is-collapsed` is what the stylesheet's chevron rotation keys on. */
  document.addEventListener('click', e => {
    const acc = e.target.closest && e.target.closest('[data-arc-acc]');
    if (!acc) { return; }
    const open = acc.getAttribute('aria-expanded') === 'true';
    acc.setAttribute('aria-expanded', String(!open));
    acc.classList.toggle('is-collapsed', open);
    const body = acc.parentElement && acc.parentElement.querySelector('.csp-accordion-body');
    if (body) { body.classList.toggle('is-hidden', open); }
  });

  return {
    init, menuFor, auditLog,
    settings: openObjectSettings,
    share: shareLink,
    download: downloadObject,
    clone: promptCloneObject,
    archive, unpublish, remove,
    confirmDependents,
    /* Exported because `OBJ-01` reaches them directly too — its bulk Export asks
       `downloadable()` per record before zipping, and its own confirms reuse the
       course card. Not internal helpers by accident: they are part of the
       surface. */
    downloadable, whyNoFile, courseCardHtml,
    /* `OBJ-01` still owns Move to (it acts on a multi-select) and its own bulk
       bar, so those stay there and are handed the same confirms. */
  };
})();
