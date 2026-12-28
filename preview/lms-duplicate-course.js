/* =============================================================================
   DOM-154 · Clone course — the name-and-space dialog
   -----------------------------------------------------------------------------
   Owner call 2026-10-03: *"build this which has a popup to name editor and space
   selector, by default both are pre filled"*. *Duplicate course* had been a
   toast on three surfaces since the kebab was written.

   WHY A DIALOG AND NOT A SILENT COPY
   ---------------------------------------------------------------------------
   A duplicate is a NEW RECORD, and the two things that decide where it lands in
   an admin's world are its name and its space. Copying silently produces
   *Operations Talent Mapping (copy)* in whatever space the admin happened to be
   standing in, which is right often enough to be trusted and wrong often enough
   to leave a trail of near-identical titles nobody can tell apart. Two fields,
   both answered in advance, is the cheapest way to make the copy findable.

   🚩 BOTH FIELDS ARE PRE-FILLED, WHICH MAKES THIS A CONFIRMATION, NOT A FORM.
   Enter accepts both defaults (`GLB-19`'s prompt mode focuses and SELECTS the
   name, so typing replaces it). The owner asked for pre-filled and that is the
   reason it matters: the dialog's job is to let an admin CHANGE a default, not
   to make them supply one.

     name   `<title> (copy)` — the convention `OBJ-01`'s Clone already uses, so a
            duplicate made from either listing reads the same way.
     space  the ORIGINAL's space. A copy of a Branch Operations course belongs
            with the thing it was copied from until somebody says otherwise —
            not in whichever space the admin is browsing, which is what
            `GLB-20.save()` would do on its own for a brand-new record.

   WHAT IS COPIED
   ---------------------------------------------------------------------------
   The details and the outline, through `GLB-20` — so the copy has the same
   objects in the same order, the same description, the same settings.

   🚩 AND WHAT IS DELIBERATELY NOT: **status and enrolments**. A duplicate starts
   as a `draft` with nobody on it, whatever the original was. Copying `published`
   would put an unreviewed course in the catalogue on one click of a menu item
   that says *Duplicate*, and copying the roster would enrol real people in a
   course that exists because somebody wanted a starting point. `versionNo` goes
   back to 1 for the same reason: the copy has no history, and inheriting *v3*
   would describe three saves that never happened to it.

   🚩 THE `create` VARIANT (2026-12-11, `PTH-01`'s *Clone* — owner: *"there
   should be actions similar to what we have for courses here as well"*). A
   host whose record is not a course passes `kind` and `create(name, spaceId)`
   and does the write itself; the dialog — name, space, *Create copy* — is
   unchanged. With it come `spaceRequired` (no *No space*: a path always lives
   in a space, so a cleared field keeps the original's) and `validate(name)`
   for the host's own name rule (a path's names are unique, `[LP-PRD]` §8 #10).

   Usage:
     LMSDuplicateCourse.open({
       id: 'crs_1',
       title: 'Operations Talent Mapping',
       onDone: (newId, name, spaceId) => { … },   // the host re-renders + toasts
     });
   ============================================================================= */

window.LMSDuplicateCourse = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const uid = p => `${p}_${Math.random().toString(36).slice(2, 9)}`;

  /* The copy suffix, in one place: `OBJ-01`'s Clone writes the same string and
     the two would drift the first time either was reworded. */
  const copyName = title => `${title || 'Untitled course'} (copy)`;

  function spaceOptions() {
    if (!window.LMSSpaceStore) { return []; }
    return LMSSpaceStore.all().map(sp => ({ value: sp.id, label: sp.name }));
  }

  /* The space chosen in the open dialog, or `undefined` while it is untouched —
     which is not the same as `null`, the value *No space* writes. */
  let picked;

  function open(o) {
    const opts = o || {};
    const custom = typeof opts.create === 'function';
    if (!opts.id || !window.LMSConfirm || (!custom && !window.LMSCourseStore)) { return; }

    const here = window.LMSSpaceStore ? LMSSpaceStore.spaceOf(opts.kind || 'course', opts.id) : null;
    const options = spaceOptions();

    /* `GLB-23` for the space, not a bare `<select>`: it is the same control the
       builder's Publish settings uses for the same field, and it brings its own
       search for an org with forty spaces. The hidden input is read at confirm
       time — the dropdown writes through it and fires `change` on the way. */
    const spaceField = options.length
      ? `<div class="cf-field dupe-field">
           <label class="cf-field__label" for="dupeSpace">Space</label>
           ${window.LMSDropdown
             ? LMSDropdown.html({
                 value: here ? here.id : null,
                 options: options,
                 /* A REAL OPTION, not ghost text. *No space* is a destination —
                    a course can sit in the repository belonging to nobody's
                    shelf — and picking it is the only way to clear the field. */
                 placeholder: opts.spaceRequired ? 'Select' : 'No space',
                 attrs: 'id="dupeSpace" data-dupe-space',
                 ariaLabel: 'Space for the duplicate',
               })
             : ''}
         </div>`
      : '';

    LMSConfirm.open({
      /* **CLONE**, following the menu item (owner call 2026-10-03) and
         `GLB-26`'s object clone, which has said *Clone “x”* since 2026-09-02.
         A menu that says Clone opening a dialog that says Duplicate is the
         interface disagreeing with itself one click apart. */
      title: `Clone “${opts.title || 'course'}”`,
      prompt: {
        label: 'Name',
        value: copyName(opts.title),
        validate: v => (v.trim() ? ((opts.validate && opts.validate(v.trim())) || '') : 'A name is required.'),
      },
      /* 🚩 THE SPACE FIELD RIDES IN `bodyHtml`, WHICH PUTS IT ABOVE THE NAME —
         `GLB-19` renders `bodyHtml` first and then its own prompt field. Left
         that way on purpose: the name is what the admin is most likely to edit
         and what Enter commits, so it sits closest to the buttons. */
      bodyHtml: spaceField,
      /* *Create copy*, the words `GLB-26` uses on the same button — the verb on
         a confirm should name what it MAKES, not repeat the menu row. */
      confirmLabel: 'Create copy',
      onConfirm: name => {
        /* 🚩 THE FIELD CANNOT BE READ HERE. `GLB-19` fires `onConfirm` AFTER its
           own `close()`, so the modal — and the hidden input inside it — is
           already out of the DOM. The value is captured on `change` instead, and
           `undefined` means the admin never touched the dropdown: the fallback
           is the default it was showing, which is the original's space. */
        const space = picked !== undefined ? picked : (here ? here.id : null);
        if (custom) {
          const sp = space || (opts.spaceRequired && here ? here.id : null);
          const newId = opts.create(name.trim(), sp);
          if (newId && typeof opts.onDone === 'function') { opts.onDone(newId, name.trim(), sp); }
          return;
        }
        done(opts, name, space);
      },
    });

    /* One listener per opening, removed with the modal it belongs to. The
       dropdown bubbles a `change` from its hidden input exactly like a native
       field, which is the whole point of `GLB-23`'s contract. */
    picked = undefined;
    const onChange = e => {
      const input = e.target.closest ? e.target.closest('[data-dupe-space]') : null;
      if (input) { picked = input.value || null; }
    };
    document.addEventListener('change', onChange);
    /* `GLB-19` has no close hook, so the listener is dropped once the modal
       leaves the DOM — polled rather than timed, because a dialog stays open for
       as long as somebody is thinking.
       🚩 WATCH **THIS** NODE, NOT `.cf-modal`. `CRS-01` has a `.cf-modal` of its
       own sitting in the page markup (`#caModal`, hidden), so a query by class
       is true forever there and the listener would never come off. `GLB-19`
       appends its modal last, so the node is the one holding the prompt field. */
    const node = (document.getElementById('cfPromptInput') || {}).closest
      ? document.getElementById('cfPromptInput').closest('.cf-modal') : null;
    const poll = setInterval(() => {
      if (!node || !node.isConnected) {
        document.removeEventListener('change', onChange);
        clearInterval(poll);
      }
    }, 400);
  }

  function done(opts, name, spaceId) {
    const src = LMSCourseStore.get(opts.id) || { details: {}, outline: [] };
    const newId = uid('crs');

    const details = Object.assign({}, src.details, {
      title: name,
      /* See the header: a copy is a draft with no history and nobody on it. */
      status: 'draft',
      versionNo: 1,
      enrolledCount: 0,
      savedAt: Date.now(),
    });
    /* 🚩 THE CODE IS DROPPED, NOT COPIED. `code` is the course's external
       identifier and two records sharing one is the kind of duplicate that
       surfaces months later in a report nobody can reconcile. The builder mints
       one on save; until then the copy has none. */
    delete details.code;

    LMSCourseStore.save(newId, details, src.outline || []);

    /* AFTER the save, which is what makes it stick: `GLB-20.save()` places a NEW
       course in whatever space the admin is browsing, so writing the chosen
       space second is what lets *No space* and *a different space* both mean
       what they say. */
    if (window.LMSSpaceStore) { LMSSpaceStore.place('course', newId, spaceId || null); }

    if (typeof opts.onDone === 'function') { opts.onDone(newId, name, spaceId || null); }
  }

  return { open, copyName };
})();
