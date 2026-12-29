/* =============================================================================
   DOM-78 · Learning-object authoring panel   ·   OBJ-02
   -----------------------------------------------------------------------------
   [SDS: Panel - Right 6673-138474] · [SDS: Tabs 6673-69410]
   [SDS: Uploader 24971-41438]     · [SDS: Rich Text Editor 8015-3169]

   A SHARED surface, which is the whole point of it. The same panel authors a
   learning object from the repository (OBJ-02) and from inside course creation
   (CRS-02); `context` is what differs, not the component:

     context: 'repository'  — status is Draft → Published, driven by the footer
                              buttons. This is Content Spaces.
     context: 'course'      — the object also gets the course-only Show/Hide
                              setting. Per the settings sheet, Show/Hide is a
                              course-context control and Publish/Unpublish is
                              the repository one; they are not the same field
                              wearing two labels.

   It builds its own DOM on first open and appends to <body>, so dropping it
   into course creation costs one <script> tag and one call — no page markup.

   Only the Content pane's stage is video-specific. Adding File & PDF or SCORM
   means adding a stage renderer and a settings list, not a second panel.

   Public API
     LOAuthoringPanel.open({ type, context, onSave })
     LOAuthoringPanel.close()
   ============================================================================= */

window.LOAuthoringPanel = (function () {
  'use strict';

  /* ---- Local helpers. Deliberately shadowed inside this IIFE: the host page
       already owns `$` and `esc` at top level, and re-declaring either there
       would be a SyntaxError, not a shadow. ------------------------------- */
  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /**
   * A field's explanation, as an info dot on its label rather than a line under it.
   *
   * These were `<p class="lap-field__hint">` paragraphs beneath every control.
   * Owner call 2026-08-31: on a settings pane of eight fields that is eight
   * sentences the admin reads once and then scrolls past for ever, and it doubled
   * the height of a form whose whole point is that it fits.
   *
   * Tooltip via `GLB-16`'s `data-tooltip`, so it portals out of the panel's scroll
   * container. `tabindex="0"` and `role="note"` because an explanation only
   * reachable by hover is not reachable at all.
   *
   * NOT for anything that changes: validation errors and live values stay inline —
   * a message that appears in response to what you just did must not be behind a
   * hover.
   */
  function infoDot(text) {
    if (!text) { return ''; }
    const flat = String(text).replace(/\s+/g, ' ').trim();
    return `<span class="lms-info-dot" tabindex="0" role="note"
                  aria-label="${esc(flat)}" data-tooltip="${esc(flat)}">${I.info}</span>`;
  }

  /* WHICH DOMAINS MAY BE EMBEDDED, as a top-level-domain allowlist.
     ---------------------------------------------------------------------------
     A stand-in, and deliberately a small one. The real question is which SITES an
     admin may frame into a course — a tenant-configured domain allowlist, since
     an embed runs someone else's page inside the learner's session — and that is
     `GLB`-tier configuration nobody has specified. A TLD list is the cheapest
     thing that exercises the refusal path end to end: the field, the message and
     the error style are the parts that have to exist either way, and they do not
     change when the rule behind them gets better.

     🚩 DO NOT SHIP THIS RULE. `.com` and `.in` admit every site on either, and
     refuse `.org`, `.edu`, `.io`, `.co.uk` and every other perfectly ordinary
     host — it is a test fixture wearing a validator's clothes. See §12.124. */
  const EMBED_TLDS = ['com', 'in'];
  const embedTldList = EMBED_TLDS.map(t => '.' + t).join(' or ');

  /* =========================================================================
     Per-type behaviour, straight from the settings sheet
     -------------------------------------------------------------------------
     One registry instead of four panels. Everything that differs between object
     types is declared here; the panes read it and never branch on `type`
     themselves. Adding cmi5 or a rich page means adding a row, not a code path.

     `settings` lists the sheet's in-scope rows for that type, IN ORDER. Rows the
     sheet marks No / Backlog are simply absent — never rendered disabled.
     ========================================================================= */
  const LO_TYPES = {
    video: {
      label: 'Video',
      accept: 'video/mp4,video/webm,video/quicktime,video/x-msvideo,.mp4,.webm,.mov,.avi',
      hint: 'MP4, WEBM, MOV, AVI (2 GB)',
      mimePrefix: 'video/', maxBytes: 2 * 1024 * 1024 * 1024,
      noun: 'video',
      allowUrl: true, platforms: true,
      urlLabel: 'Paste a video URL',
      urlPlaceholder: 'https://vimeo.com/… or a direct .mp4 link',
      urlHint: 'YouTube and Vimeo links play inline. Other platforms are linked out — ' +
               'their duration has to be entered by hand.',
      stage: 'player',
      readsMetadata: true,
      description: true,                       // sheet: "Yes, optional, handled in FE"
      providerField: true,                     // sheet: "Yes, prefilled"
      /* TWO SETTINGS, NOT SIX (owner call 2026-09-22: *"remove everything other
         than Seek and fast-forward and Muted autoplay on open"*). The four that
         went — playback speed, captions, download protection, adaptive streaming
         — were all `Fixed` rows: locks that told an admin what the player does
         without offering a choice, because there is none to offer. Four of them
         in a row turned the group into a specification sheet that has to be
         scrolled past to reach the two switches that actually do something. What
         the player does is still true; it is documentation, and a settings panel
         is not where documentation goes. The renderers went with the list
         entries — a renderer with no call site is how a removed field comes back
         by accident. */
      /* THE THUMBNAIL WENT TOO (owner call 2026-09-22: *"we don't need thumbnail
         as well"*), so video's list is audio's exactly. It was asked for by name
         on 2026-09-21 — upload + external URL + auto first-frame, alt text
         mandatory — and a day of looking at it is a better answer than the spec
         that produced it. `thumbnailUrl` stays on the RECORD and `buildRecord`
         still writes it: `DOM-98` and every listing read it, and a video that
         already has a picture keeps it. The FIELD is gone, not the data. */
      settings: ['seek', 'mutedAutoplay'],
    },

    audio: {
      label: 'Audio',
      accept: 'audio/mpeg,audio/mp4,audio/wav,audio/ogg,.mp3,.m4a,.wav,.ogg',
      hint: 'MP3, M4A, WAV, OGG (500 MB)',
      mimePrefix: 'audio/', maxBytes: 500 * 1024 * 1024,
      noun: 'audio file',
      allowUrl: true, platforms: true,
      urlLabel: 'Paste an audio URL',
      urlPlaceholder: 'https://… or a direct .mp3 link',
      urlHint: 'A direct file link plays inline. A hosted page is linked out — ' +
               'its duration has to be entered by hand.',
      stage: 'player',
      readsMetadata: true,
      description: true,
      providerField: true,
      /* TWO SETTINGS, NOT SIX (owner call 2026-09-22: *"remove everything other
         than Seek and fast-forward and Muted autoplay on open"*). The four that
         went — playback speed, captions, download protection, adaptive streaming
         — were all `Fixed` rows: locks that told an admin what the player does
         without offering a choice, because there is none to offer. Four of them
         in a row turned the group into a specification sheet that has to be
         scrolled past to reach the two switches that actually do something. What
         the player does is still true; it is documentation, and a settings panel
         is not where documentation goes. The renderers went with the list
         entries — a renderer with no call site is how a removed field comes back
         by accident. */
      /* **Seek was always the one real control in that group** and the owner's
         own parenthesis said why — *"admin may restrict for compliance"*. Off
         means the learner cannot skip to the end, which is what makes an
         attestation worth anything. `credits` went with Reporting (2026-09-21);
         duration lives in the library details pane. 🚩 §12.14 stands for the
         rest of the settings sheet. */
      settings: ['seek', 'mutedAutoplay'],
    },

    document: {
      label: 'File & PDF',
      accept: '.pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx,application/pdf',
      hint: 'PDF, PPT, DOC, XLSX (100 MB)',
      mimePrefix: '', maxBytes: 100 * 1024 * 1024,
      noun: 'file',
      /* Sheet: "Material Source (File / URL) — Yes. with Ext Vendor name". */
      allowUrl: true, platforms: false,
      urlLabel: 'Or link an externally hosted file',
      urlPlaceholder: 'https://… link to the file',
      urlHint: 'An external file needs its vendor named, so learners know its source.',
      stage: 'document',
      readsMetadata: false,
      /* Sheet: Description → No. Provider → No. */
      description: true,
      providerField: false,
      vendorField: true,                       // "with Ext Vendor name", URL sources only
      fileTypeField: true,                     // sheet: "Yes Eg: (PPT, PDF, Doc, XLSX, Google suite)"
      versionField: true,                      // sheet: "Yes, at every LO level"
      /* NO COURSE-LINKED SETTINGS (owner call 2026-09-22: *"there are no course
         linked settings for File and PDF type"*). It carried one row —
         `launchInlineFixed`, the locked *In-app viewer — download disabled* —
         which is the same kind of statement the four locked rows cut from video
         and audio the same day were: it says what the viewer does and offers
         nothing to decide. `credits` is `LIBRARY_ONLY` and never rendered here
         anyway, so the group held exactly one uneditable line. With the list
         empty the whole group is omitted rather than drawn as a heading over
         nothing — see `renderSettingsPane`.
         🚩 `rich_page` still carries the identical `launchInlineFixed` row, and
         `iframe`/`xapi` carry `launchEmbedFixed`/`dimensionsFixed`. The same
         argument reads true of all of them; not done here because the owner
         named one type. One entry each. */
      settings: ['credits'],
    },

    scorm: {
      label: 'SCORM',
      accept: '.zip,application/zip',
      hint: 'SCORM 1.2 or 2004 package, .zip (500 MB)',
      mimePrefix: '', maxBytes: 500 * 1024 * 1024,
      noun: 'package',
      /* A package is uploaded, never linked — there is no URL form for one. */
      allowUrl: false, platforms: false,
      stage: 'package',
      readsMetadata: false,
      description: true,
      providerField: false,
      manifest: true,                          // DOM-08: parse imsmanifest.xml
      /* Sheet gives SCORM only three rows: Show/Hide (course), Show as, Dimensions.
         🚩 That is far shorter than Video's 28 and reads as incomplete rather than
         deliberately minimal — the seed already carries duration and credits for
         SCORM objects. Raised as §12.15. */
      /* LAUNCH ONLY (owner call 2026-09-21: *"SCORM and Free Text settings
         inside the course builder should only have the launch section — remove
         the playback and visibility for these items"*). `dimensionsFixed` was a
         locked row reading "Automatic — fits the container", which is a Playback
         heading over a sentence that says there is nothing to set; and a package
         that opens in its own window has no container to fit. */
      settings: ['showAs'],
      partialSpec: true,
    },

    rich_text: {
      label: 'Free Text',
      noun: 'page',
      /* Nothing is attached and nothing is linked: the content is authored here, so
         this type has neither an uploader nor a URL field. It is also the only type
         that opens straight into its ready state — there is no source to wait for,
         and an empty state in front of an empty editor is one screen too many. */
      upload: false,
      allowUrl: false, platforms: false,
      authored: true,
      stage: 'richtext',
      readsMetadata: false,
      /* THE DESCRIPTION PILL IS BACK (owner call 2026-09-22: *"free text will
         also have the description pill"*), reversing 2026-09-21's *"hide the add
         description for free text type"*.
         -----------------------------------------------------------------------
         The argument for hiding it was that the page IS the content, so a
         description beside it is a second body of prose with no stated
         difference from the first. That reads well on this screen and badly
         everywhere else: a description is what a learner sees in the CATALOGUE,
         before they open anything, and it is the one field every other type
         carries for exactly that reason (owner call 2026-09-08: *"we need
         description for all types of objects"*). A Free Text object with none
         is a card in the catalogue with nothing under its title, and whether the
         two prose fields are confusable on the authoring screen is a smaller
         problem than that. The pill is in the footer with Resources, not inline,
         so the page still owns the screen. */
      description: true,
      providerField: true,
      /* 🚩 Free Text has no column in the settings sheet either — §12.17. Launch is
         fixed inline (there is nothing to launch); duration, credits and languages
         follow the object model. Duration is estimated from the word count, which
         is the one type where reading pace CAN be estimated, because the text is
         right here. */
      /* LAUNCH ONLY (owner call 2026-09-21: *"SCORM and Free Text settings
         inside the course builder should only have the launch section — remove
         the playback and visibility for these items"*). `launchInlineFixed` is
         a locked "In-app viewer" row under a Consumption heading — a section
         whose whole content is a sentence saying there is nothing to choose —
         and Credits went with it: a page the admin wrote in this editor is not
         where a CPD figure gets set. */
      settings: ['showAs'],
      unspecified: true,
      gapNote: 'Free Text has no row in the settings sheet (§12.17). Launch is fixed '
             + 'inline — there is nothing to launch — and duration, credits and '
             + 'languages follow the object model. The duration estimate comes from '
             + 'the word count at 200 words a minute; confirm that pace.',
    },

    iframe: {
      label: 'iFrame Embed',
      noun: 'embed',
      /* The only type with no file path at all: there is nothing to upload, so the
         uploader and the drop target are both absent rather than disabled. */
      upload: false,
      allowUrl: true, platforms: false,
      urlLabel: 'Embed URL',
      urlPlaceholder: 'https://… the page to embed',
      urlCta: 'Preview',
      /* The domain rule is stated BEFORE the paste, not only after it is refused:
         an error that arrives on submit is a rule the admin could not have known,
         and this one is narrow enough to surprise. */
      urlHint: `Only ${embedTldList} addresses can be embedded. The page is framed `
             + 'inside the player, and a site that refuses to be framed will not '
             + 'render — check the preview before publishing.',
      stage: 'embed',
      /* Nothing is readable across an origin boundary: no duration, no dimensions,
         not even a title. Every detail is entered by hand. */
      readsMetadata: false,
      description: true,
      providerField: true,                     // derived from the host, editable
      /* 🚩 The settings sheet covers Video, File & PDF and SCORM & xAPI only —
         iFrame Embed has NO column, same gap as Audio. Launch and dimensions are
         modelled on the SCORM rows (the only specified embed-framing settings) but
         fixed rather than chosen, because an iFrame Embed is embedded by
         definition; duration, credits and languages follow the object model, which
         the seeded iframe objects already carry. Master reference §12.16. */
      /* 🚩 `launchEmbedFixed` IS GONE FROM THIS LIST (owner call 2026-10-13).
         It was the LOCKED row saying *Embedded — framed inline in the page*, and
         the type now carries the real choice in the object scope instead — see
         `LAUNCH_MODE_TYPES`. Leaving it would have meant two Launch mode rows
         for one value the day `SHOW_COURSE_SCOPE` is turned back on, one of them
         a padlock contradicting the radio above it. `dimensionsFixed` goes with
         it for the same reason: *Automatic — fits the container* is true only
         while the answer is Embedded, and the window-size pair now states the
         other case. The renderers stay — `rich_page` and `xapi` still use
         them. */
      settings: ['credits'],
      unspecified: true,
      gapNote: 'iFrame Embed has no row in the settings sheet (§12.16). Launch and '
             + 'dimensions follow the SCORM rows — the only specified embed-framing '
             + 'settings — but are fixed, because an embed is embedded by definition. '
             + 'Duration, credits and languages follow the object model.',
    },

    rich_page: {
      label: 'HTML Content',
      noun: 'page',
      /* Nothing is uploaded and nothing is linked — the page is composed here, so
         like Free Text it has neither an uploader nor a URL field, and opens
         straight into its ready state. */
      upload: false,
      allowUrl: false, platforms: false,
      authored: true,
      stage: 'blocks',
      readsMetadata: false,
      /* The page IS the content. A description would be a second body of prose
         with no stated difference from the first — same call as Free Text. */
      description: true,
      providerField: true,
      /* 🚩 HTML Content has no row in the settings sheet, the same gap as Audio
         (§12.14), iFrame (§12.16) and Free Text (§12.17). Modelled on Free Text
         because they are the two authored types: launch is fixed inline (there is
         nothing to launch), and duration is estimated from the words on the page.
         Raised as §12.40. */
      settings: ['launchInlineFixed', 'credits'],
      unspecified: true,
      gapNote: 'HTML Content has no row in the settings sheet (§12.40). It follows '
             + 'Free Text, the other authored type: launch is fixed inline, and the '
             + 'duration estimate comes from the words across every section at 200 '
             + 'words a minute. Confirm that pace.',
    },

    xapi: {
      label: 'xAPI',
      accept: '.zip,application/zip',
      hint: 'xAPI (Tin Can) package, .zip (500 MB)',
      mimePrefix: '', maxBytes: 500 * 1024 * 1024,
      noun: 'package',
      allowUrl: false, platforms: false,
      stage: 'package',
      readsMetadata: false,
      description: true,
      providerField: false,
      manifest: true,
      /* 🚩 UNCHANGED, and arguably wrong for the same reason SCORM's changed on
         2026-09-21: an xAPI package launches in its own window too, so "Player
         dimensions — automatic, fits the container" says nothing here either.
         The owner's call named SCORM and Free Text; this is one line away from
         matching them and is left for them to decide. */
      settings: ['showAs', 'dimensionsFixed'],
      partialSpec: true,
    },
  };

  const typeCfg = () => LO_TYPES[st.type] || LO_TYPES.video;

  /* Platforms we can recognise from a pasted URL. `embed` builds a real embed
     src where the platform publishes one — we either play the actual video or
     we say we cannot, never a fake player. */
  const PLATFORMS = [
    { host: /(^|\.)youtube\.com$/,  name: 'YouTube',
      id: u => new URL(u).searchParams.get('v') || u.split('/embed/')[1] || null,
      embed: id => `https://www.youtube.com/embed/${id}` },
    { host: /(^|\.)youtu\.be$/,     name: 'YouTube',
      id: u => new URL(u).pathname.slice(1) || null,
      embed: id => `https://www.youtube.com/embed/${id}` },
    { host: /(^|\.)vimeo\.com$/,    name: 'Vimeo',
      id: u => (new URL(u).pathname.match(/\/(\d+)/) || [])[1] || null,
      embed: id => `https://player.vimeo.com/video/${id}` },
    { host: /(^|\.)coursera\.org$/,     name: 'Coursera',        id: () => null, embed: null },
    { host: /(^|\.)udemy\.com$/,        name: 'Udemy',           id: () => null, embed: null },
    { host: /(^|\.)linkedin\.com$/,     name: 'LinkedIn Learning', id: () => null, embed: null },
    { host: /(^|\.)pluralsight\.com$/,  name: 'Pluralsight',     id: () => null, embed: null },
    { host: /(^|\.)skillsoft\.com$/,    name: 'Skillsoft',       id: () => null, embed: null },
  ];

  const DIRECT_MEDIA = /\.(mp4|webm|ogg|ogv|mov|m4v)(\?|#|$)/i;

  /* 🚩 Placeholder list. The real set comes from the tenant's configured
     languages — see master reference §12.9, which is still open on whether video
     language variants are in v1 at all. */
  /* Skills and competencies on a LEARNING OBJECT, hidden for now (owner call
     2026-09-09: *"hide skills and competencies at LO level"*). Course-level
     skills are unaffected — `CRS-03` has its own Skills and Competencies settings
     categories, and those are where a course's claim to a learner is made. */
  const SHOW_LO_TAXONOMY = false;

  const LANGUAGES = ['English', 'Hindi', 'Arabic', 'Bahasa Indonesia', 'Tamil',
                     'Telugu', 'Spanish', 'French'];


  /* Settings defaults for a video, taken from the settings sheet. Only rows the
     sheet marks in-scope are here; Availability/OU, Category, Prerequisites,
     Keywords, Email notifications, Custom fields, Version end date, Number of
     views, End object marker and OJT are all marked backlog or out-of-MVP and
     are therefore absent rather than rendered dead. */
  /* Defaults per type. showAs defaults to popup because the sheet says so:
     "Defaults to New tab (Pop-up)". */
  /* DERIVED, never stored beside the variants. The default language first — it is
     the object's own — then one entry per equivalent, in the order they were
     added. Everything downstream (the listing's Language column, the catalogue
     filter, `DOM-129`) reads this array, so it cannot claim a language that has
     no object behind it. */
  /* ---- The two ways to supply a language's object -------------------------- */

  /* IT ALREADY EXISTS — `DOM-100`, the repository's own table. `existingIds`
     excludes this object and everything already linked, so the panel cannot be
     made to point a language at itself or at a record it already names.

     One object, not many: a language has exactly one equivalent, so the first
     pick wins and the panel closes. */
  function pickLanguageObject() {
    if (!window.LMSContentPicker) {
      toastErr('The content picker is not available on this page.');
      return;
    }
    const lang = st.pendingLanguage;
    const used = new Set((st.settings.languageVariants || []).map(v => v.objectId));
    if (recordId()) { used.add(recordId()); }
    LMSContentPicker.open({
      source: 'objects',
      title: `Choose the ${lang} version`,
      existingIds: used,
      /* A DRAFT TRANSLATION IS STILL THE TRANSLATION. The picker's publish rule
         exists because unpublished content cannot go into a course; linking a
         language equivalent is not that, and whether the pair may be published is
         this object's own gate to run. */
      allowUnpublished: true,
      /* One object per language, so the panel is done when it has one. */
      pickOne: true,
      /* Opened from this panel, which is still behind it — so the dismissal reads
         as a Back, not a Close. */
      back: true,
      onAdd: recs => {
        const rec = (recs || [])[0];
        if (!rec) { return; }
        linkLanguage(lang, rec.id, rec.title);
      },
    });
  }

  /* IT IS A FILE — straight to the file dialog, no staging panel (owner call
     2026-09-09). `OBJ-05`'s DIRECT mode is built for exactly this: it still reads
     the file, applies the size limits, builds the record to `DOM-78`'s shape and
     reports refusals — it just commits as soon as the read finishes instead of
     showing a form to confirm a decision already made. Picking a file for a
     language IS the decision.

     Same module rather than a second file→record path, which would be a third
     copy of the extension map and the read limits.

     `multiple` is off: a language has one equivalent, so offering a multi-select
     would invite a batch and then silently use one of it. */
  function uploadLanguageObject() {
    if (!window.LMSBulkUpload) {
      toastErr('The uploader is not available on this page.');
      return;
    }
    const lang = st.pendingLanguage;
    const input = document.createElement('input');
    input.type = 'file';
    input.hidden = true;
    document.body.appendChild(input);
    input.addEventListener('change', () => {
      const files = Array.from(input.files || []);
      input.remove();
      if (!files.length) { return; }
      LMSBulkUpload.open({
        direct: true,
        files,
        folderId: st.folderId || null,
        onDone: recs => {
          const rec = (recs || [])[0];
          /* Nothing came back means the file was refused — `OBJ-05` has already
             said why. The pending row stays, so the language is still there to
             try again rather than quietly disappearing. */
          if (!rec) { return; }
          linkLanguage(lang, rec.id, rec.title);
        },
      });
    });
    /* A cancelled dialog fires no `change` in most browsers, so the input would
       leak. `focus` returns to the window either way. */
    window.addEventListener('focus', () => {
      setTimeout(() => { if (input.isConnected && !(input.files || []).length) { input.remove(); } }, 400);
    }, { once: true });
    input.click();
  }

  function linkLanguage(language, objectId, title) {
    if (!language || !objectId) { return; }
    st.settings.languageVariants = (st.settings.languageVariants || [])
      .concat([{ language, objectId }]);
    st.pendingLanguage = null;
    touch();
    render();
    jumpFlash('languages');
    if (window.LMSToast) { LMSToast.show(`${language}: “${title}” linked.`); }
  }

  const toastErr = m => (window.LMSToast ? LMSToast.error(m) : null);

  function languageList() {
    const set = st.settings || {};
    const base = set.defaultLanguage || 'English';
    return [base].concat((set.languageVariants || []).map(v => v.language));
  }

  const TYPE_DEFAULTS = () => ({
    autoplay: true,            // sheet: "By default autoplay on page load"
    durationMinutes: null,     // sheet: prefilled from the media
    credits: null,             // sheet: Yes (MVP) — CPD/CEU
    languages: ['English'],
    /* One entry per language this object is ALSO available in, each naming the
       object that carries it: `{ language, objectId }`. `languages` above is
       derived from this — see the `languages` field. */
    languageVariants: [],
    defaultLanguage: 'English',
    /* 🚩 A BARE `'popup'` WAS WRONG THE MOMENT iFrame GAINED THE CHOICE — it is
       the SHEET's default for SCORM and nothing else, and an embed opening its
       editor with *New window* preselected would have been the panel proposing
       the opposite of what the type does. `showAsDefault(type)` is applied on
       load and on type change; this initial value only stands until a type is
       known. */
    showAs: 'popup',           // SCORM — sheet: defaults to New tab
    /* Null means "the default" rather than a number nobody chose — see
       `POPUP_DEFAULT`. Only meaningful while `showAs` is `popup`. */
    popupWidth: null,
    popupHeight: null,
    /* Audio, owner's list 2026-09-21. On by default — restricting seek is the
       exception a compliance course asks for, not the norm. */
    allowSeek: true,
    /* SCORM / iFrame Embed. On by default, by `allowSeek`'s rule: the permissive
       answer is the common one, and responsive output is what every current
       authoring tool publishes. Turning it off is a deliberate statement about a
       specific legacy file — see the field. */
    mobilePlayable: true,
    /* Thumbnail: the image, where it came from, and the alt text that is
       mandatory the moment there is one. */
    thumbUrl: null,
    thumbSource: null,
    thumbAlt: '',
    showInCourse: true,        // course context only
  });

  let st = null;      // live state, null while closed
  let dom = null;     // built once, reused

  /* =========================================================================
     State
     ========================================================================= */

  /* Maps a stored record back into panel state. Editing and creating are the same
     surface with a different starting point — a separate edit panel would drift
     from this one within a release. */
  /* Skills, competencies and tags off a stored record. Extracted so the
     no-source early return above can share it — a pending object still has the
     skills someone picked for it, and losing them on re-open would be a silent
     data loss rather than a layout bug. */
  function hydrateTaxonomies(st, o) {
    // Stored skills are names; the panel works in taxonomy refs.
    const tax = window.LMS_SKILL_TAXONOMY || [];
    st.tags = (o.tags || []).slice();
    st.skills = (o.skills || [])
      .map(n => tax.find(t => t.name === n) || { id: 'unmapped:' + n, name: n, category: 'Not in taxonomy' })
      .filter(Boolean);
    /* Same shape, same unmapped fallback: a stored name the taxonomy no longer
       contains is still shown, labelled, rather than silently dropped. */
    const ctax = window.LMS_COMPETENCY_TAXONOMY || [];
    st.competencies = (o.competencies || [])
      .map(n => ctax.find(t => t.name === n) || { id: 'unmapped:' + n, name: n, category: 'Not in taxonomy' })
      .filter(Boolean);
  }

  function hydrate(st, o) {
    st.existing = o;
    st.title = o.title || '';
    /* `undefined` and `null` are the same thing here — unfiled — but only `null`
       survives a round trip through the record without reading as "not set". */
    st.folderId = o.folderId === undefined ? null : o.folderId;
    /* The list, with the single value folded in: a record saved before this
       field was multi has `folderId` and no `folderIds`, and it should open
       showing the category it is filed under rather than none. */
    st.folderIds = (o.folderIds && o.folderIds.length)
      ? o.folderIds.slice()
      : (st.folderId ? [st.folderId] : []);
    st.descriptionHtml = o.descriptionHtml || '';
    /* `null` means INHERITED — the object has no reuse of its own and follows its
       space. An explicit object never carries "same as the space" as a stored
       value, or changing the space would leave the object pointing at what the
       space USED to say (`L5`). */
    st.reuse = o.reuse ? Object.assign({}, o.reuse) : null;
    st.contentHtml = o.contentHtml || '';
    /* The sections, not the rendered HTML: re-opening an HTML Content object has
       to give back the page as it was BUILT, or a second visit is a rewrite. */
    st.pageBlocks = Array.isArray(o.pageBlocks) ? JSON.parse(JSON.stringify(o.pageBlocks)) : [];
    // A stored duration is a decision, not an estimate to be recomputed.
    st.durationTouched = o.durationMinutes != null;

    /* A RECORD WITH NOTHING ATTACHED YET is not ready, and this branch used to
       assume every record it was handed had content.
       -------------------------------------------------------------------------
       `CRS-03`'s pending objects are the case that exposed it (owner call
       2026-09-08): a new object is a real node in the outline from the moment it
       is added, and the editor opens against it — but it has no source yet. The
       old code went straight to `phase: 'ready'` and synthesised a `stored: true`
       source, so a brand-new video opened showing "Already in the content
       library — streaming needs the backend", with no uploader and no way to
       attach anything.

       `sourceKind` is the test because `buildRecord` sets it whenever a source
       has actually been taken in. Authored types are exempt: their content IS
       the record, `open()` gives them a synthetic source, and an empty page is
       still a page to write on. */
    const hasSource = !!o.sourceKind || !!o.embedUrl || typeCfg().authored;
    if (!hasSource) {
      st.phase = 'empty';
      st.detailPhase = 'empty';
      st.source = null;
      /* Everything below hangs off `st.source`, so the rest of the hydrate is
         skipped — but the FIELDS the record does carry are already set above
         (title, description, folder), which is what makes re-opening a pending
         object show the name it was given. */
      hydrateTaxonomies(st, o);
      return;
    }
    st.phase = 'ready';
    st.detailPhase = 'ready';

    /* The repository holds no retrievable media URL in this preview — there is no
       backend to stream from — so the stage says so rather than showing a dead
       player. Remove and upload again to swap it. */
    /* 🚩 WHAT THE SOURCE WAS WHEN THIS RECORD OPENED — the published file, by
       definition, since nothing has been edited yet.
       -------------------------------------------------------------------
       `GLB-45`'s baseline is backfilled for records published before it existed,
       and it is taken from the STORED record — which carries no `sourceName`,
       because that only started being written today (§12.185). So the baseline
       held `name: null` and the very next save wrote a real one, and the diff
       called it a swapped file (owner-reported 2026-10-13).
       The honest baseline is what the file was called when the admin arrived,
       and this is the only moment that is still knowable: after the first edit
       `st.source` is whatever they changed it to. Captured here and read by the
       backfill in `versioned()`. */
    st.source = {
      kind: o.sourceKind || 'file',
      name: o.sourceName || (o.sourceKind === 'url' ? `${o.provider} video` : o.title),
      provider: o.provider || null,
      sizeBytes: null,
      fileExt: o.fileFormat ? o.fileFormat.toUpperCase() : null,
      playableUrl: null,
      /* An embed is the one type whose source survives a round trip: the URL is
         the whole object, so editing reopens on the live frame rather than on a
         "the media cannot be retrieved" stage. */
      embedUrl: o.embedUrl || null,
      url: o.embedUrl || null,
      stored: true,          // drives the "already in the library" stage
    };
    /* THE PACKAGE'S OWN BYTES, when the record carries them. `OBJ-05` builds a
       SCORM record and its `packageBytes` itself and never goes through this
       panel's upload path, so nothing had ever handed them to the manifest
       reader — the stage fell back to "needs unpacking on the server" for a zip
       that was in memory the whole time.

       `packageBytesFor` rather than `o.packageBytes` directly: it also answers
       for a SEEDED package, which stores a flag instead of the array. A record
       with neither keeps the honest note — after a reload there genuinely are no
       bytes, which `OBJ-05` records as in-memory-only. */
    const pkgBytes = window.LMSLoPreview && LMSLoPreview.packageBytesFor
      ? LMSLoPreview.packageBytesFor(o) : (o.packageBytes || null);
    if (pkgBytes && pkgBytes.length) { st.source.bytes = pkgBytes; }
    if (o.objectType === 'rich_text') {
      st.source.kind = 'authored';
      st.source.name = 'Authored page';
    }
    if (o.objectType === 'iframe') {
      st.urlDraft = o.embedUrl || '';
      st.source.name = o.provider || (o.embedUrl || '');
      // Nothing was ever uploaded, so there is no phase to fall back to.
      st.phase = o.embedUrl ? 'ready' : 'empty';
      /* A stored provider is a deliberate value, not a host guess — changing the
         URL must not overwrite "Darwinbox Labs" with "localhost". */
      st.providerEdited = !!o.provider;
    }
    /* A stored document already has converter pages — the same ones DOM-87 renders
       in the preview panel. Read them here too, or editing an object would show
       "nothing readable" for a file the preview panel displays perfectly: the
       authoring stage only ever knew how to extract text from bytes it had just
       been handed, and an edit hands it no bytes. */
    /* 🚩 CAPTURED HERE, AFTER THE PER-TYPE NORMALISATIONS, AND READ OFF
       `st.source` — not built a second time from the record.
       -----------------------------------------------------------------------
       It used to be assigned above, before the `rich_text` and `iframe` blocks
       rewrite `st.source.name` ('Authored page', the provider). So for exactly
       those two types the baseline recorded a name the editor never holds — the
       record's TITLE — while `buildRecord` wrote the normalised one, and the
       diff reported *File* as changed on every free-text and embed object that
       had never been saved. A phantom swap, the same symptom §12.185 was opened
       for, arriving by the opposite route: there the baseline was missing a
       name, here it had the wrong one.
       Reading `st.source` rather than `o` is what stops it happening again: the
       baseline is now by construction whatever the editor loaded, so a future
       type that normalises its source cannot drift from it. */
    st.openSource = { name: st.source.name || null, format: st.source.fileExt
      ? String(st.source.fileExt).toLowerCase() : (o.fileFormat || null) };

    st.docText = (o.docPages && o.docPages.length)
      ? { pages: o.docPages, kind: o.docKind || null, converted: true }
      : false;

    st.meta = {
      durationSeconds: o.durationMinutes != null ? o.durationMinutes * 60 : null,
      /* The stored record only holds whole minutes, so this was not measured off
         the media. Rendering it as 52:00 would claim a precision we do not have —
         same reason the repository table marks estimated durations with `~`. */
      derived: true,
      width: null, height: null, posterUrl: null,
    };

    hydrateTaxonomies(st, o);

    st.settings = Object.assign(TYPE_DEFAULTS(), {
      durationMinutes: o.durationMinutes ?? null,
      credits: o.credits ?? null,
      languages: (o.languages && o.languages.length) ? o.languages.slice() : ['English'],
      /* 🚩 A STORED LANGUAGE WITH NO VARIANT BEHIND IT BECOMES ONE (2026-10-22),
         and until this the editor silently dropped it.
         -------------------------------------------------------------------
         `languages` on a record is DERIVED here — `languageList()` is the
         default plus one entry per variant — so a seeded record carrying
         `['English', 'Bahasa']` and no `languageVariants` rebuilt as
         `['English']`, and saving it lost Bahasa without saying so. Invisible
         while the diff only ran at publish time; the moment the `Previous:`
         chips went LIVE it put *Languages · English, Bahasa → English* under a
         field nobody had touched, which is the editor correctly reporting its
         own data loss.

         Materialised rather than papered over with a `same()` comparator:
         forgiving the comparison would hide the drop instead of stopping it.
         The variant has no object behind it because the record never named
         one, and the row says exactly that — *Object no longer in the
         library* — which is the honest reading and is already the shape this
         list draws for a variant whose object was deleted. §12.204 asks
         whether such a language should be allowed to exist at all. */
      languageVariants: (o.languageVariants && o.languageVariants.length)
        ? o.languageVariants.map(v => Object.assign({}, v))
        : (o.languages || []).slice(1).map(language => ({ language, objectId: null })),
      defaultLanguage: (o.languages && o.languages[0]) || 'English',
      autoplay: o.autoplay !== undefined ? o.autoplay : true,
      /* The stored value, else the TYPE's default — see `LAUNCH_MODE_TYPES`. A
         record saved before this field reached its type has no `showAs` at all,
         and falling back to the type is what stops an iFrame reading *New
         window* on its first open. */
      showAs: o.showAs || showAsDefault(o.objectType || st.type),
      /* Read back, or the size an admin set would be lost the next time the
         object was opened — the same round-trip every other setting has. */
      popupWidth: o.popupWidth ?? null,
      popupHeight: o.popupHeight ?? null,
    });
    /* Whatever the record was issued, kept as-is. Deriving it again on every
       open would re-mint the code if the id ever changed underneath it — which
       is exactly what happens when a pending object is committed. */
    st.code = o.code || objectCode(o.id) || null;
    st.settings.thumbUrl = o.thumbnailUrl || null;
    st.settings.thumbAlt = o.thumbnailAlt || '';
    st.settings.thumbSource = o.thumbnailSource || (o.thumbnailUrl ? 'url' : null);
    st.settings.allowSeek = o.allowSeek !== false;
    /* `!== false`, not `|| true` — a record saved with it OFF must come back off,
       and `||` would read the stored `false` as absent and flip it on. The same
       shape as `allowSeek` above, which is the line this was written from. */
    st.settings.mobilePlayable = o.mobilePlayable !== false;
    return st;
  }

  function freshState(opts) {
    return {
      type: opts.type || 'video',
      context: opts.context || 'repository',
      /* 'create' | 'edit'. Only the footer labels, the header and the publish
         gate differ; every pane is shared. */
      mode: opts.object ? 'edit' : 'create',
      existing: null,
      /**
       * WHERE A SAVE GOES — and the reason this is a separate input from
       * `context` (owner call 2026-09-08).
       *
       * `'library'`: the save is the object. It goes to `LMSObjectStore` and
       * every course holding the reference sees it, which is what a shared
       * repository means.
       *
       * `'course'`: the save is this PLACEMENT. An object added to a course
       * opens showing the library's values, and editing it there makes it
       * relevant to that course — it must NOT write back. The caller stores the
       * changed fields on the outline node and `resolve()` merges them over the
       * library record, so the course's rows, its preview and its learner page
       * all show the edited version while the library keeps its own.
       *
       * The module does not implement either: `onSave` receives the record and
       * the caller decides. What `scope` changes HERE is what the editor says
       * about itself — the name hint and the settings panel's subtitle both tell
       * the admin which of the two they are editing, because the two look
       * identical and only one of them is shared.
       */
      scope: opts.scope || (opts.context === 'course' ? 'course' : 'library'),
      onSave: typeof opts.onSave === 'function' ? opts.onSave : null,
      /* The frame's state sink — see `renderFoot`. */
      onChrome: typeof opts.onChrome === 'function' ? opts.onChrome : null,
      /* Fires when the editor is finished with its frame: a page navigates, a
         pane closes. Default is to do nothing, which is right for a page that
         stays put after a save. */
      /* `onBack` is the same callback under `OBJ-05`'s older name — its bulk list
         hands the editor a file and expects the admin back in the queue when they
         are done. Aliased rather than renamed at the call site, because the two
         mean the same thing to this module: somewhere to hand control when the
         editor is finished with its frame. */
      onLeave: typeof opts.onLeave === 'function' ? opts.onLeave
               : (typeof opts.onBack === 'function' ? opts.onBack : null),
      /* So a frame can light its own Settings button while the panel is open. */
      onSettingsToggle: typeof opts.onSettingsToggle === 'function' ? opts.onSettingsToggle : null,
      /* `() => html` — the frame's buttons on the name's row, and the derived
         line under it. See `nameFieldHtml`. BOTH HOSTS pass both since
         2026-09-30; `OBJ-02` passed neither until then and drew no chrome row at
         all, which was the same editor wearing two different heads. */
      nameActions: typeof opts.nameActions === 'function' ? opts.nameActions : null,
      /* `onResources` opens whatever attachments surface the HOST owns —
         `CRS-03` has its own panel and opens that — and `onResourceCount` fed the
         foot pill's badge before the pill went. */
      onResources: typeof opts.onResources === 'function' ? opts.onResources : null,
      /* `() => html` — what the HOST draws directly under the content stage
         (2026-11-24, `OBJ-02`'s resources row: *"here below the preview
         box"*). Patched in place with the name row's buttons, for the same
         reason — see `refreshNameActions`. */
      belowContent: typeof opts.belowContent === 'function' ? opts.belowContent : null,
      onResourceCount: typeof opts.onResourceCount === 'function' ? opts.onResourceCount : null,
      /* THE OTHER ARRANGEMENT (2026-09-30): a host with no attachments surface of
         its own says where the list LIVES and where a change GOES, and this
         module's own `resources` panel mode draws it. `OBJ-02` takes this route;
         `CRS-03` keeps `onResources` because its panel predates the mode and is
         wired into the course's own repaints.
         🚩 Two ways to reach one idea, which is one more than the registry wants.
         They are not equivalent and that is why both stand: one hands the whole
         surface to the host, the other hands it the storage only. If `CRS-03`
         ever moves onto the mode, `onResources` goes with it. */
      onResourceList: typeof opts.onResourceList === 'function' ? opts.onResourceList : null,
      onResourceSave: typeof opts.onResourceSave === 'function' ? opts.onResourceSave : null,
      /* =====================================================================
         GLB-45 · WHOSE UNPUBLISHED CHANGES ARE THESE (2026-10-21)
         ---------------------------------------------------------------------
         `() => [{ key, label, previous, previousText, … }]` — a host's OWN diff,
         in place of the one this module computes from the library record.

         🚩 WHY THIS CANNOT BE A FLAG. In the library the question is *what does
         this object hold that learners are not getting*, and the answer is a
         diff against the object's `publishedSnapshot` — which this module owns
         and computes. Inside a course the SAME pane is editing a PLACEMENT:
         edits land on the outline node as `overrides` (see `CRS-03`'s `onSave`),
         they reach learners when the COURSE is published, and the baseline is
         the course's, not the object's. Two different records, two different
         baselines, two different publish actions. Only the chips and the banner
         are the same, which is exactly the shape of a hook.

         Absent — `OBJ-02`, `OBJ-05`, the bulk queue — and nothing changes: the
         module's own `pendingChanges` runs, against the library baseline.

         🚩 UNTIL THIS EXISTED THE PANE SAID NOTHING IN A COURSE. `renderMain`
         suppressed the banner for `scope: 'course'` outright, on the (correct)
         reasoning that a placement's overrides are a different mechanism with a
         different meaning. That reasoning is unchanged; what changed is that the
         different meaning now has a host willing to supply it. */
      pendingChanges: typeof opts.pendingChanges === 'function' ? opts.pendingChanges : null,
      /* The banner's sentence, where the host's diff is about something other
         than the library record — see `text` on `LMSUnpublished.bannerHtml`. */
      pendingNote: (typeof opts.pendingNote === 'string' || typeof opts.pendingNote === 'function')
        ? opts.pendingNote : null,
      /* `GLB-57`'s approver (owner call 2026-12-02): while the held edits are
         somebody else's submission waiting on this admin, the banner names
         them and carries NO discard — refusing them is *Send Back*, on the
         record bar. A function, like `pendingNote` may now be, so the banner
         goes back to the ordinary one the moment the review is decided. */
      pendingDiscard: (typeof opts.pendingDiscard === 'function' || typeof opts.pendingDiscard === 'boolean')
        ? opts.pendingDiscard : true,
      /* `GLB-57`'s maker (owner call 2026-12-24): `LMSApproval.pendingBanner`'s
         whole option set while the submission waits, else null. */
      pendingBanner: typeof opts.pendingBanner === 'function' ? opts.pendingBanner : null,
      /* 🚩 THE PLACEMENT CAN BE BEHIND THE LIBRARY, AND ONLY THE HOST KNOWS
         (owner call 2026-10-27: *"if the LO that is being used in the course got
         updated in the library with a version bump, it should reflect in the
         course edit mode at that object level"*).
         ---------------------------------------------------------------------
         A course pins each placement to the library version it was published
         against — that is what stops a library edit changing a live course
         under its learners, and it is `GLB-45`'s own rule one level out. So the
         library can move to v3 while this course still shows v1, and the admin
         opening the pane has to be told.

         THE SAME SPLIT `pendingChanges` / `onDiscard` KEEPS. The host owns the
         FACT (it holds the pin, the baseline and the library's current number)
         and the ACTION; this panel owns the look, the position and the noun —
         all three of which it already owns for the lock banner directly below.
         `versionNotice()` returns `{ from, to }` — or `{ adopted: true, from,
         to }` once the host has taken the update, which is the same banner in
         its confirmed state (green, with a way back and a way to close it). */
      versionNotice: typeof opts.versionNotice === 'function' ? opts.versionNotice : null,
      onAdoptVersion: typeof opts.onAdoptVersion === 'function' ? opts.onAdoptVersion : null,
      /* The confirmation's two controls. Both are the host's: one rewrites the
         pin, the other is remembered by the host so the next render does not
         redraw a banner the admin has closed. */
      onRevertVersion: typeof opts.onRevertVersion === 'function' ? opts.onRevertVersion : null,
      onDismissVersion: typeof opts.onDismissVersion === 'function' ? opts.onDismissVersion : null,
      /* The banner's Discard, where the host owns what is being discarded. Takes
         the diff list so the host does not recompute it, and is expected to do
         its own confirming — this module's dialog names a library record and a
         version number, neither of which is the right sentence for a placement. */
      onDiscard: typeof opts.onDiscard === 'function' ? opts.onDiscard : null,
      /* 🚩 THE PLACEMENT IS A LINK, NOT A COPY, AND THE PANE NOW SAYS SO
         (owner call 2026-10-26: *"if i am creating any LO inside the course,
         the objects has everything editable. but if we are adding a existing LO
         from the library, only the title and description should be editable,
         the content should be read only, settings panel will also have fields
         in non editable mode with a edit button at the bottom which redirects
         user to that LOs own page to edit. Resources also cannot be uploaded or
         deleted"*).
         ---------------------------------------------------------------------
         `{ id, href }` — the LIBRARY record this placement points at, and where
         to go to edit it. Supplied only by a host that mounts an EXISTING
         library object; a pending one (created in the course, `scope:
         'library'`) passes nothing and keeps everything editable, which is the
         first half of the call.

         🚩 IT IS NOT A SYNONYM FOR `scope: 'course'`, even though `CRS-03`
         sets both on the same mounts today. Scope answers *where does a save
         go* (the placement's overrides, not the library); this answers *may
         this surface edit the shared record at all*. They came apart the moment
         the owner decided that a course may override a title but not a file —
         one flag could not have said that, and the next host to mount a
         course-scoped editor over something it IS allowed to change would have
         inherited the lock by accident.

         WHAT IT LOCKS: the content stage, the whole object-settings pane, and
         (in the host's own panel) resources. WHAT IT LEAVES: the name and the
         description, which are what a course is allowed to say differently
         about an object it has borrowed. */
      libraryRef: (opts.libraryRef && opts.libraryRef.id) ? opts.libraryRef : null,
      /* 🚩 THE HOST'S OWN SURFACES, TOLD THAT THE LIVE DIFF MOVED (owner call
         2026-10-26: *"now that we are showing previous value live on edit, the
         alert icon also appear immediately as soon as the changes are
         detected"*).
         ---------------------------------------------------------------------
         `syncPending` already brings every chip, the banner and this pane's own
         dots up to date on each keystroke. What it could not reach is the
         surfaces OUTSIDE the pane that are about the same fact — `CRS-03`'s
         outline rail carries `GLB-45`'s mark on the row being edited, and that
         mark was computed from the COMMITTED overrides, so it waited for a save
         while the chips beside it were live. Two readings of one state on one
         screen.

         A callback and not a return value: the host owns those surfaces and
         knows how to patch them without a repaint, which is the same discipline
         `syncPending` follows here. It is handed the diff it would otherwise
         recompute. Called on every keystroke, so a host must patch rather than
         re-render — `CRS-03`'s `syncOutlineMark` writes one span. */
      onLiveChange: typeof opts.onLiveChange === 'function' ? opts.onLiveChange : null,
      nameMeta: typeof opts.nameMeta === 'function' ? opts.nameMeta : null,
      /* Whether a save should tear the editor down. False for a page — saving is
         not leaving, and a page that emptied itself on Save would look broken. */
      closeOnSave: !!opts.closeOnSave,
      /* `() => [{ id, name, depth }]`. See `folderRows()`. */
      folders: typeof opts.folders === 'function' ? opts.folders : null,
      /* True while a caller-supplied file is being taken in. The panel is not
         "dirty" for that: the admin did not attach it, so Back must not raise a
         discard prompt over a change they never made. Cleared once it lands. */
      seeding: false,
      /* Honours the caller's opening tab. `opts.tab` was accepted at the call sites
         and then thrown away here, so a gear icon asking for Settings opened Content
         — the request was silently dropped rather than refused. Whitelisted against
         the real tab keys, because an unknown value would render an empty pane with
         no tab lit and nothing saying why. */
      /* Still ACCEPTED — `CRS-03`'s kebab passes `settings` and `OBJ-02`'s page
         passes `?tab=` — but there is nothing to switch to any more. It survives
         as an intent: `openSettings` scrolls the pane to the settings half when
         it is asked for, instead of ignoring a caller that said where it wanted
         to be. */
      tab: ['details', 'settings'].includes(opts.tab) ? opts.tab : 'details',
      /* empty → uploading → ready. There is no `replacing` phase: Replace was
         removed as an option, so swapping a source is Remove then upload — one
         more step, but no second upload path to keep in sync. */
      phase: 'empty',
      /* Media over 5 MB is still being prepared by the backend. A flag on top of
         `phase: 'ready'`, not a phase — see `needsProcessing`. */
      processing: false,
      processTimer: null,
      source: null,
      title: '',
      descriptionHtml: '',
      /* Free text only: the authored page body. Kept separate from
         `descriptionHtml` because they are different things — one is the object,
         the other is a summary shown beside it in a catalogue. */
      contentHtml: '',
      /* `rich_page` only: `DOM-117`'s section list, which is the SOURCE of the
         page. `contentHtml` is derived from it on save and never edited directly —
         a stored HTML blob could not be re-opened section by section, which is
         exactly what a second visit needs. */
      pageBlocks: [],
      pageView: 'design',       // 'design' | 'code', within the Content pane
      /* Which section card is expanded. One at a time; see `DOM-117`. */
      openBlockId: null,
      /* Once a duration is typed, the word-count estimate stops overwriting it. */
      durationTouched: false,
      detailPhase: 'empty',   // empty | fetching | ready | failed
      meta: null,
      settings: TYPE_DEFAULTS(),
      /* Which shelf this object goes on. Defaults to whatever folder the admin is
         standing in on `OBJ-01` — hitting Add inside "Compliance" and getting an
         unfiled object is the listing quietly disagreeing with the panel. */
      folderId: null,
      skills: [],
      competencies: [],
      tags: [],
      dirty: false,
      savedAt: null,
      uploadPct: 0,
      uploadTimer: null,
      incoming: null,   // the item being uploaded, while one already exists
      manifest: null,   // SCORM/xAPI: what imsmanifest.xml declared
      docText: null,    // documents: 'reading' | { lines } | false
      urlDraft: '',
      urlError: '',
      /* Embeds: whether the provider has been typed in, so a later URL change
         knows whether it may overwrite it. */
      providerEdited: false,
    };
  }

  /* NO SKILL GATE (owner call 2026-09-09). `OBJ-03.2` blocked publish until at
     least one skill was attached; §12 had already recorded that rule as temporary
     and needing revisiting, and this is the call.

     `L2` IS UNTOUCHED, and the distinction matters: skills are still the moat,
     every object still tags to the taxonomy, there is still no free text, and the
     field is still the first thing in the settings pane. What is gone is the
     BLOCK — an untagged object can now reach learners. The cost is that the
     taxonomy is maintained by intent rather than enforced at the door; the
     benefit is that publishing a video nobody has classified yet stops being
     impossible. `PUBLISH_REQUIRES_SKILL` in `OBJ-05` was already false for the
     same reason and is now consistent with this. */
  const canPublish = () =>
    canSave() && !!st.title.trim() &&
    /* NOT while the media is still being processed. Saving is explicitly allowed
       — that is the point of the state — but publishing puts the object in front
       of learners, and a published video whose source is not playable yet is a
       hole they walk into. 🚩 The owner asked for "edit … and save" and did not
       say either way about publish; this is the conservative reading and it is
       recorded as §12.83 for them to overrule. */
    !st.processing;
  /* 🚩 THE `!(already published)` CLAUSE IS GONE (2026-10-13), and it is the
     same removal as the one in `publishBlockedReason` — the two expressed one
     rule in two places, which is why both had to move or neither.
     ---------------------------------------------------------------------------
     It was right while saving a live record pushed straight through to learners:
     there was nothing a second publish could do. The owner's unpublished-changes
     call makes a live record something that CAN hold an unpublished edit, so
     publishing it again is the act that releases that edit — the only act that
     does. Leaving the guard would have made *Save and Publish* a silent no-op on
     exactly the records the feature is about, which is how it was found. */
  /* An authored type has no source to wait for, so `phase` cannot be the gate —
     its content is. Saving an empty page would create an object with nothing in
     it, which is worse than an unsaved draft. */
  /**
   * A control wrapped in `GLB-45`'s edited-field row — the control, then the
   * reset button the node puts outside its right edge.
   *
   * 🚩 BUILT AT RENDER, TOGGLED AT SYNC. The button is always in the DOM and
   * `syncPending` only shows or hides it; wrapping the control when it becomes
   * edited would re-parent an `<input>` the caret is sitting in, which blurs
   * it mid-keystroke. Same reason the `Previous:` slot is always rendered.
   *
   * 🚩 TEXT AND INPUT FIELDS ONLY, as the owner scoped it. A toggle has no left
   * edge to mark and no text to revert TO that its own two states do not
   * already show; a dropdown and the skill chips are composite controls whose
   * markup this wrapper cannot reach around. Those keep the chip alone — see
   * §12 for the ones still to convert.
   */
  /**
   * A number with a FIXED UNIT, as one control `[Figma 42721-25275]`.
   *
   * The unit is a plate inside the field's own border rather than a word beside
   * it — see `.sds-field-unit`. A helper rather than four copies of the markup:
   * this panel has four of these (duration, credits, and the popup's width and
   * height) and `OBJ-05`'s editor has three more.
   */
  function unitField(inputHtml, unit) {
    return `<span class="sds-field-unit">${inputHtml}
      <span class="sds-field-unit__suffix">${esc(unit)}</span></span>`;
  }

  function editRow(controlHtml, key) {
    return `
      <span class="lms-edit-row">
        ${controlHtml}
        <button class="lms-revert" type="button" data-revert="${esc(key)}" hidden
                aria-label="Revert to the published value" data-tooltip="Revert">${I.revert || ''}</button>
      </span>`;
  }

  /**
   * Put ONE field back to what the published version says.
   *
   * 🚩 THROUGH THE MODULE, LIKE EVERY OTHER UNDO HERE. `LMSUnpublished.discard`
   * rebuilds the whole record at its baseline and this takes the one field out
   * of it — so a composite field goes back through its own `get`/`set` rather
   * than this function learning what a source or a skill list is made of.
   *
   * 🚩 IT IS NOT A SMALL DISCARD. The banner's Discard throws away everything
   * and asks first because it cannot be undone from the form; this moves one
   * field whose old value is on screen in the chip beside it, and typing is the
   * undo. No confirm — the same reasoning the version restore took.
   */
  function revertField(key) {
    if (!st || !window.LMSUnpublished) { return; }
    const field = TRACKED.find(f => f.key === key);
    const live = liveRecord();
    if (!field || !live) { return; }
    /* 🚩 `baselineOf`, NOT `st.existing[KEY]` — and this is the whole bug the
       first version had. A published record does not necessarily STORE a
       snapshot: `baselineOf` returns the stored one when there is one and
       DERIVES it from the record otherwise (see its note on `openSource`), and
       the diff that draws the chip beside this button reads it that way. Taking
       the raw key here meant `discard` saw no baseline, returned the record
       untouched, and the button cleared nothing while the chip it sat beside
       went on naming a previous value. Two readings of one baseline, which is
       the thing this module exists to prevent. */
    const base = Object.assign({}, st.existing || {}, live);
    base[LMSUnpublished.KEY] = baselineOf(st.existing);
    if (!base[LMSUnpublished.KEY]) { return; }
    /* ONE FIELD in the subset, so every other value passes through untouched —
       which is what makes this a field-level undo rather than a small discard. */
    const back = LMSUnpublished.discard(base, [field]);
    /* 🚩 HYDRATE, THEN PUT THE BASELINE BACK. `hydrate` is the right way to get
       values into `st` — it is what a full discard and a reload both use, so a
       composite field lands through the same unpacking as everywhere else — but
       its FIRST line is `st.existing = o`, and `o` here is the live form with
       one field moved. Letting that stand would re-baseline the record: every
       other unsaved edit would silently become *published*, the banner and all
       the chips would clear, and the field this was called for would look
       reverted while holding the value it started with. Caught by pressing the
       button and watching the chips vanish while the input did not move. */
    const baseline = st.existing;
    hydrate(st, back);
    st.existing = baseline;
    st.dirty = true;
    lastMainKey = null;
    render();
  }

  /** Is the name empty AND has the admin already been told? */
  const titleMissing = () => !!st.titleTouched && !st.title.trim();

  /* ONE STRING, TWO EMITTERS — the full render and the in-place patch. They
     have to produce the same node or the pane reshapes itself on the next
     repaint, which is the rule every patch in this file follows. */
  const titleErrorHtml = () =>
    `<p class="lap-err">${I.errorX || ''}<span>A ${esc(typeCfg().noun)} needs a name.</span></p>`;

  /**
   * The name's error, added or removed WITHOUT a repaint.
   *
   * The caret is in the field this is about — on blur it has just left it, and
   * on a keystroke it is still there — so `render()` is not available. It
   * writes the renderer's own markup at the renderer's own position, which is
   * the rule every in-place patch in this file follows.
   */
  function syncTitleError() {
    if (!dom || !dom.body) { return; }
    const box = dom.body.querySelector('#lapTitleInput');
    if (!box) { return; }
    const want = titleMissing();
    const has = box.parentNode.querySelector('.lap-err');
    /* `aria-invalid="true"`, not a bare attribute: `toggleAttribute` writes an
       EMPTY value, and an empty `aria-invalid` is read as `false` by the ARIA
       spec's own default — the attribute present and the state not announced. */
    if (want) { box.setAttribute('aria-invalid', 'true'); }
    else { box.removeAttribute('aria-invalid'); }
    if (want === !!has) { return; }
    if (!want) { has.remove(); return; }
    box.insertAdjacentHTML('afterend', titleErrorHtml());
  }

  const canSave = () => {
    /* 🚩 THE NAME IS REQUIRED AS OF 2026-10-27, so it gates SAVE and not only
       publish. `canPublish` has checked it since the panel was built —
       publishing something called nothing puts it in front of learners — and
       the owner's call extends that to the record existing at all. Both hosts
       draw their footer from this, so the Save button goes quiet in `OBJ-02`
       and in `CRS-03`'s pane together.
       🚩 `trim()`, so a name of spaces is no name. The `Untitled <noun>`
       fallbacks further down are now unreachable from a save and are kept as
       what they always were — a defence for a record built by another path. */
    if (!st.title.trim()) { return false; }
    if (typeCfg().stage === 'blocks') {
      /* Measured in words across the sections, not in section COUNT: a page of
         empty dividers is not a page. `DOM-117.isEmpty` is the same test the
         duration estimate reads. */
      return !LMSPageComposer.isEmpty(st.pageBlocks);
    }
    return typeCfg().authored
      ? countWords(String(st.contentHtml).replace(/<[^>]*>/g, ' ')) > 0
      : st.phase === 'ready';
  };

  function publishBlockedReason() {
    /* Mirror canSave() first, whatever gates it for this type — an authored type is
       `ready` from the moment it opens, so the phase check waves an empty page
       through and the tooltip then blamed the title. */
    if (!canSave()) {
      /* 🚩 THE NAME IS CHECKED FIRST (2026-10-27), because it is now part of
         `canSave()` — without this the empty-name case fell through to the
         CONTENT reason and the tooltip told an admin to attach a file they had
         already attached. The same ordering bug this function's own header
         describes, one rule later. */
      if (!st.title.trim()) { return 'Give it a name'; }
      if (typeCfg().stage === 'blocks') { return 'Add a section with some content first'; }
      return typeCfg().authored
        ? `Write the ${typeCfg().noun} first`
        : `Attach ${typeCfg().noun === 'audio file' ? 'an audio file' : 'a ' + typeCfg().noun} first`;
    }
    if (!st.title.trim())     { return 'Give it a title'; }
    /* The alt-text publish gate went with the thumbnail FIELD (2026-09-22). It
       only ever fired on a thumbnail set from this panel, and nothing sets one
       here now — a gate on a value the admin cannot reach is a refusal with no
       way to satisfy it. 🚩 A record that already carries a thumbnail with no
       alt text publishes unchallenged; that is a real accessibility gap and it
       belongs wherever thumbnails are set next. §12.110. */
    if (st.processing)        { return 'Still processing — save it now and publish when it finishes'; }
    /* 🚩 A PUBLISHED RECORD CAN BE PUBLISHED AGAIN (2026-10-13), and it had to
       become true for the unpublished-changes feature to exist at all.
       -----------------------------------------------------------------------
       This used to refuse — *Already published — Save changes publishes them* —
       which was honest about a product where saving a live record pushed
       straight through to learners. The owner's call splits that into two acts:
       *Save as draft* holds the edit back and `GLB-45` reports it as pending,
       *Save and Publish* pushes it and re-stamps the baseline. A record that
       cannot be re-published has no way to do the second, so the refusal had to
       go with the old behaviour it described. */
    return '';
  }

  /* =========================================================================
     Formatting
     ========================================================================= */

  function fmtBytes(b) {
    if (b == null) { return '—'; }
    if (b < 1024) { return b + ' B'; }
    const u = ['KB', 'MB', 'GB'];
    let v = b / 1024, i = 0;
    while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
    return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${u[i]}`;
  }

  function fmtClock(totalSeconds) {
    if (totalSeconds == null || !isFinite(totalSeconds)) { return '—'; }
    const s = Math.round(totalSeconds);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    const pad = n => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
  }

  const fmtMinutes = m => (m == null ? '—' : `${m} min`);

  function detectPlatform(raw) {
    let u;
    try { u = new URL(raw); } catch { return null; }
    if (!/^https?:$/.test(u.protocol)) { return null; }
    for (const p of PLATFORMS) {
      if (p.host.test(u.hostname)) {
        let id = null;
        try { id = p.id(raw); } catch { id = null; }
        return {
          provider: p.name,
          embedUrl: id && p.embed ? p.embed(id) : null,
          direct: false,
        };
      }
    }
    return {
      provider: u.hostname.replace(/^www\./, ''),
      embedUrl: null,
      direct: DIRECT_MEDIA.test(u.pathname),
    };
  }

  /* =========================================================================
     Icons — 16px stroke set, matching the host page's inline SVG convention
     ========================================================================= */
  const I = {
    upload: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5M12 3v12"/></svg>',
    down: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M19 12l-7 7-7-7"/></svg>',
    play: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    edit: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    trash: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
    close: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    /* `film` and `audioSmall` REMOVED 2026-09-30 — duplicates of
       `LMSLoPreview.TYPE_ICON.video` / `.audio`. See `typeGlyph`. */
    info: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    /* The same paperclip `CRS-03` draws, path for path — the Resources pill and
       the course's own attachment marks have to be one glyph. */
    clip: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21.4 11.05 12.3 20.2a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.9-7.8"/></svg>',
    gear: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 8.9 19a1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 8.4a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    lock: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    /* OPEN-IN-A-NEW-TAB, path for path the one `OBJ-01`'s external-source mark
       draws (`learning-objects.js`). The glyph is a promise about what the
       click does, and two drawings of one promise is how they start meaning
       slightly different things. */
    /* `line-arrow-rotate-right-2`, the node's own reset glyph, at its 12px.
       Drawn inline like every other icon in this file rather than fetched as
       an asset — the project has no image pipeline for icons and `GLB-38`'s
       own restore arrow is the same shape mirrored. */
    revert: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
      + ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
    /* The back chevron `DOM-115` and `DOM-112` both put in this slot — a panel
       opened FROM another panel owes the one it covered a way home. */
    back: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
      + ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + '<path d="M15 18l-6-6 6-6"/></svg>',
    /* 🚩 THE FIELD ERROR'S MARK `[Figma EIr5CEfAzgj6zaOS1aDuWV 6673-123305]` —
       a FILLED red disc with a white ✕, which is what the node builds from
       `bg/feedback/errorHigh` #ff2323 and `icon/neutralGrey/negative` #ffffff.
       Not the stroked ✕ an icon set would give: the node fills it, and a filled
       mark is what holds its weight at this size against 12px text.
       14px, sized to the error line's own 16px line box — the node does not
       state a glyph size and this is the measure the text gives it. */
    errorX: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">'  /* text-field.md: 12px (B-TF-6) */
      + '<circle cx="12" cy="12" r="10" fill="currentColor"/>'
      + '<path d="M9 9l6 6M15 9l-6 6" stroke="var(--sds-bg-neutralWhite-default)"'
      + ' stroke-width="2.4" stroke-linecap="round"/></svg>',
    /* A version going UP, filled — `DOM-128`'s own mark for a version upgrade,
       at the alert icon's 16px. Filled rather than stroked so it holds its
       weight beside the amber banner's filled exclamation. */
    versionUp: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
      + '<circle cx="12" cy="12" r="9" fill="currentColor"/>'
      + '<path d="M12 16.5V8m0 0 3.2 3.2M12 8l-3.2 3.2" stroke="var(--sds-bg-neutralWhite-default)"'
      + ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    /* The DONE mark, built the same way `versionUp` and `errorX` are: a filled
       disc with a white glyph, so the three alert icons are one family and the
       colour is the only thing that distinguishes them. A tick rather than the
       arrow, because the sentence under it has changed tense — the arrow is
       *there is an update*, this is *the update happened*. */
    successTick: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
      + '<circle cx="12" cy="12" r="9" fill="currentColor"/>'
      + '<path d="m8 12.3 2.7 2.7L16 9.7" stroke="var(--sds-bg-neutralWhite-default)"'
      + ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    external: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/></svg>',
    jump: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    plus: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 3.5v9M3.5 8h9"/></svg>',
    x: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    grid: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    sparkle: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l1.6 4.8L18.4 8.4 13.6 10 12 14.8 10.4 10 5.6 8.4l4.8-1.6L12 2z"/><path d="M18.5 14l.8 2.4 2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8.8-2.4z"/></svg>',
    audio: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l10-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/></svg>',
    image: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-4.5-4.5L3 21"/></svg>',
    /* Same browser-chrome mark as the Add menu's iFrame embed row, so the type
       reads the same in the menu, the table and the panel. */
    iframe: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 4v5"/></svg>',
  };

  /* =========================================================================
     DOM shell — built once
     ========================================================================= */

  /* ===========================================================================
     The two frames this editor lives in (owner call 2026-09-08)
     ---------------------------------------------------------------------------
     `OBJ-02` was a right-docked panel with Content / Details / Settings tabs.
     It is now a **full page** (`learning-object.html`, per [Figma
     qQgKJmYhSgDt0UUZdRoMWW node 280-17259]) and, in the classic course builder,
     the same editable content **inside that shell's right pane** — the place the
     read-only object preview used to open. The docked editor panel is gone.

     WHAT DID NOT CHANGE is every pane function below: `renderContent`,
     `renderDetails`, `renderSettings`, the uploader, the metadata read, the
     taxonomy editors, the discard dialog. This module was already split that
     way, so re-hosting it is a change of FRAME, not of contents — which is the
     whole reason it is done here rather than as a second editor beside it.

     Three things carry the change:

     1. **`dom.body` is a wrapper this module owns, not a child of a panel.** It
        is created once and MOVED into whatever host `open()` is given — the
        page's card, or the builder's pane. Every delegated listener binds to it
        exactly once and survives every re-host, which is what a per-host body
        would have broken (rebinding on each open stacks a listener per open).

     2. **Details and Settings moved to their own docked panel**, opened by
        Settings in the top bar. So the tab strip lost Content: content IS the
        page now, and a tab pointing at the page you are looking at is a tab that
        does nothing.

     3. **The footer is the host's.** Save, Save & publish and the draft chip are
        the page's top-bar actions and the pane's own footer, so the module stops
        drawing them and reports its state through `onChrome` instead. It knows
        whether publishing is blocked and why; it does not know what the frame
        around it looks like.
     =========================================================================== */
  function build(host) {
    /* The content wrapper. Owned here, parented by the caller — see (1) above. */
    const body = document.createElement('div');
    /* `.sds-scroll` — the thin SDS bar rather than the native one (owner call
       2026-09-08). This pane scrolls in every frame it is mounted in. */
    body.className = 'lap__body loe__body sds-scroll';
    body.id = 'lapBody';
    (host || document.body).append(body);

    const backdrop = document.createElement('div');
    backdrop.className = 'csp-backdrop';
    backdrop.id = 'lapBackdrop';

    /* The settings panel — Details and Settings, nothing else. Still an
       `overlay-panel lap-panel` so it inherits the width, the shadow and the
       slide the authoring panel had: what changed is what is inside it. */
    const panel = document.createElement('aside');
    panel.className = 'overlay-panel lap-panel lap-panel--settings';
    panel.id = 'lapPanel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'lapTitle');
    panel.tabIndex = -1;   // focus target on open; ring suppressed in CSS
    panel.setAttribute('aria-hidden', 'true');
    panel.innerHTML = `
      <div class="lap__head">
        ${/* 🚩 BACK, WHERE THIS PANEL WAS OPENED FROM ANOTHER ONE (owner call
             2026-10-27: *"this should have a back icon which goes back to audit
             log"*). The version preview is reached BY CLOSING `DOM-128` — two
             overlays in one right-hand slot is the stacking bug the restore
             confirm already taught us — so the log it replaced is gone, and
             without a way home the admin has to reopen the kebab, the menu and
             the panel to look at the next version.
             Same slot, same glyph and the same 4px as `DOM-115`'s `.vh-back`
             and `DOM-112`'s `.cb-attach__back`: three panels in this product
             are opened from another panel and all three put the way back in
             front of the title. Hidden in every other mode — the settings
             drawer is opened from a button on the page, which is still there
             behind it. */''}
        <button class="cb-icon-btn lap__back" id="lapBack" type="button" hidden
                aria-label="Back" data-tooltip="Back"
                style="border:none;background:none;flex:none">${I.back}</button>
        ${/* 🚩 NO SUBTITLE ELEMENT AT ALL (owner call 2026-10-28, on the
             Resources line: *"remove subtext"*). It had been emptied by one
             mode after another — Settings in 2026-09-22, the version preview in
             2026-10-27 — each time with a note saying it stayed in the DOM so
             both hosts would behave the same. Resources was the last mode still
             printing one, so what remained was a hidden element three callers
             had to keep hidden and a `.lap__subtitle` rule nothing could reach.
             The wrapper goes with it: `<div>` existed to stack a title over a
             subtitle, and `.lap__head > div { flex: 1 1 auto }` is what gave
             the middle its width — so the TITLE takes that rule directly. */''}
        <h2 class="lap__title" id="lapTitle">Settings</h2>
        <button class="lap__close" id="lapClose" aria-label="Close settings">${I.close}</button>
      </div>
      ${/* No tab strip: the drawer is one pane (owner call 2026-09-08). */''}
      <div class="lap__body sds-scroll" id="lapSetBody"></div>
      ${/* A FOOTER, for the DESCRIPTION mode only (owner call 2026-09-21: *"have
           a save button at the bottom of the panel"*). Settings keeps applying
           live — every field there writes as you leave it and the host saves the
           record — but a long piece of prose is not a field: you stop typing
           because you are done, and the panel gave you nothing to press to say
           so. The button also COMMITS the surface before closing, which the
           keyup path can miss on a paste or a toolbar command. Hidden in
           settings mode rather than absent, so the panel keeps one shape. */''}
      <div class="lap__foot" id="lapFoot" hidden>
        <button class="cf-btn cf-btn--primary" id="lapDescSave" type="button">Save</button>
        ${/* 🚩 A SECOND FOOTER BUTTON, IN THE MARKUP (2026-10-27). The version
             preview's Restore could have been written into `#lapFoot` on open —
             and that would have replaced `#lapDescSave`, which `dom.descSave`
             holds a reference to from `build()`: the description panel's Save
             would have gone on working for one open and then been a detached
             node forever. Both buttons live here and the MODE decides which is
             shown, which is the same shape the footer already uses to hide
             itself in settings mode. */''}
        <button class="cf-btn cf-btn--primary" id="lapVerRestore" type="button" hidden>Restore</button>
      </div>`;

    /* GLB-11 · discard confirmation. Lives at the panel's level rather than the
       page's, so it stacks above the panel instead of behind it. */
    const confirmBlanket = document.createElement('div');
    confirmBlanket.className = 'cf-blanket lap-confirm-blanket';
    confirmBlanket.id = 'lapConfirmBlanket';
    confirmBlanket.hidden = true;

    const confirmModal = document.createElement('div');
    confirmModal.className = 'cf-modal lap-confirm';
    confirmModal.id = 'lapConfirmModal';
    confirmModal.hidden = true;
    confirmModal.setAttribute('role', 'dialog');
    confirmModal.setAttribute('aria-modal', 'true');
    confirmModal.setAttribute('aria-labelledby', 'lapConfirmTitle');
    confirmModal.tabIndex = -1;   // focus target on open; ring suppressed in CSS
    confirmModal.innerHTML = `
      <div class="cf-modal__header">
        <h3 class="cf-modal__title" id="lapConfirmTitle">Discard Changes?</h3>
        <button class="cf-modal__close" id="lapConfirmX" aria-label="Close">${I.close}</button>
      </div>
      <div class="lap-confirm__body">
        <p class="lap-confirm__lead" id="lapConfirmLead"></p>
        <ul class="lap-confirm__list" id="lapConfirmList"></ul>
      </div>
      <div class="cf-modal__footer">
        <button class="cf-btn cf-btn--secondary" id="lapConfirmDiscard">Discard</button>
        <button class="cf-btn cf-btn--primary" id="lapConfirmSave">Save as draft</button>
      </div>`;

    /* DOM-85 · Media Library picker. Own stacking level, above the panel, for the
       same reason as the discard dialog. */
    const mediaBlanket = document.createElement('div');
    mediaBlanket.className = 'cf-blanket lap-confirm-blanket';
    mediaBlanket.id = 'lapMediaBlanket';
    mediaBlanket.hidden = true;

    const mediaModal = document.createElement('div');
    mediaModal.className = 'cf-modal lap-media-picker';
    mediaModal.id = 'lapMediaModal';
    mediaModal.hidden = true;
    mediaModal.setAttribute('role', 'dialog');
    mediaModal.setAttribute('aria-modal', 'true');
    mediaModal.setAttribute('aria-labelledby', 'lapMediaTitle');
    mediaModal.innerHTML = `
      <div class="cf-modal__header">
        <h3 class="cf-modal__title" id="lapMediaTitle">Media Library</h3>
        <button class="cf-modal__close" id="lapMediaX" aria-label="Close">${I.close}</button>
      </div>
      <div class="lap-media-picker__bar">
        <div class="search-wrap" style="width:280px">
          <input class="sds-input" id="lapMediaSearch" type="search" placeholder="Search media"
                 aria-label="Search media">
          <span class="search-icon">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          </span>
        </div>
        <span class="lap-media-picker__count" id="lapMediaCount"></span>
      </div>
      <div class="lap-media-picker__grid" id="lapMediaGrid" role="listbox"
           aria-label="Available media"></div>
      <div class="cf-modal__footer">
        <button class="cf-btn cf-btn--secondary" id="lapMediaCancel">Cancel</button>
        <button class="cf-btn cf-btn--primary" id="lapMediaUse" disabled>Use image</button>
      </div>`;


    const file = document.createElement('input');
    file.type = 'file';
    // accept is per-type; set in open() once the type is known.
    file.hidden = true;
    file.id = 'lapFile';

    /* A SECOND input, for resources. Not `#lapFile` with its `accept` cleared and
       restored: that one is the MEDIA picker and its `accept` is set per type in
       `open()`, so borrowing it would mean a resources pick that leaves the media
       picker accepting anything if the restore is ever missed. Two inputs, two
       jobs, no shared mutable attribute. `multiple`, because attaching a set of
       slides one file at a time is the thing a dropzone exists to avoid. */
    const resFile = document.createElement('input');
    resFile.type = 'file';
    resFile.multiple = true;
    resFile.hidden = true;
    resFile.id = 'lapResFile';

    document.body.append(backdrop, panel, confirmBlanket, confirmModal,
                         mediaBlanket, mediaModal, file, resFile);
    resFile.addEventListener('change', () => {
      const picked = Array.from(resFile.files || []);
      resFile.value = '';
      if (picked.length) { addResourceFiles(picked); }
    });

    dom = {
      backdrop, panel, file, body,
      back: panel.querySelector('#lapBack'),
      title: panel.querySelector('#lapTitle'),
      setBody: panel.querySelector('#lapSetBody'),
      foot: panel.querySelector('#lapFoot'),
      descSave: panel.querySelector('#lapDescSave'),
      verRestore: panel.querySelector('#lapVerRestore'),
      close: panel.querySelector('#lapClose'),
      confirmBlanket, confirmModal,
      confirmLead: confirmModal.querySelector('#lapConfirmLead'),
      confirmList: confirmModal.querySelector('#lapConfirmList'),
      confirmDiscard: confirmModal.querySelector('#lapConfirmDiscard'),
      confirmSave: confirmModal.querySelector('#lapConfirmSave'),
      confirmX: confirmModal.querySelector('#lapConfirmX'),
      mediaBlanket, mediaModal,
      mediaGrid: mediaModal.querySelector('#lapMediaGrid'),
      mediaCount: mediaModal.querySelector('#lapMediaCount'),
      mediaSearch: mediaModal.querySelector('#lapMediaSearch'),
      mediaUse: mediaModal.querySelector('#lapMediaUse'),
      mediaCancel: mediaModal.querySelector('#lapMediaCancel'),
      mediaX: mediaModal.querySelector('#lapMediaX'),
    };

    wire();
  }

  /* Both delegation roots at once.
     -------------------------------------------------------------------------
     Details and Settings used to render into the same `dom.body` the content
     pane did, so one root caught every event in the editor. They are in a
     separate panel now, and a listener bound to one subtree cannot see the
     other — so every delegated handler is registered on both. Bound once, in
     `build()`, for the reason the old single root was: re-rendering either pane
     underneath them costs nothing, and rebinding stacks duplicates. */
  function onRoots(type, fn, capture) {
    dom.body.addEventListener(type, fn, capture);
    dom.setBody.addEventListener(type, fn, capture);
  }

  /* =========================================================================
     Tabs
     ========================================================================= */

  /* NO TABS AT ALL. Content stopped being one when the editor became a page, and
     Details/Settings stopped being ones when the drawer became a single pane
     (owner calls 2026-09-08). The `TABS` array that stood here had no consumer
     left once `renderTabs` went — its labels and icons were the tab strip's, and
     the pane's own `.lap-sec__title` headings say the same words in place. */

  /**
   * Whether this context has the SETTINGS half of the drawer.
   *
   * **Settings is course-only** (owner call 2026-09-02). Duration, credits,
   * languages, autoplay and Show-as are decisions about how an object BEHAVES
   * where it is used, and the repository is not a place it is used — it is where
   * the object is kept. So `OBJ-01`'s drawer is Details alone and `CRS-03`'s
   * carries both halves.
   *
   * It was `visibleTabs()`/`hasTab()` over a `TABS` array while the drawer had
   * tabs. The drawer is one pane now (owner call 2026-09-08), so what is left of
   * that machinery is this one question — asked by `renderSettingsPane`, by the
   * jump-to-setting affordance, and by nothing else.
   *
   * 🚩 §12.54 — a credits value can only be set from inside a course, and it is
   * no longer printed read-only anywhere either (the read-only blocks came out
   * on 2026-09-08), so `OBJ-01`'s Credits column is the only place it shows.
   */
  /* Whether the drawer is showing the COURSE's settings. `context`, not `scope`:
     standing in a course is what decides it, whether or not the object exists in
     the library yet — see `renderSettingsPane`. */
  const hasSettings = () => st.context === 'course';

  /* =========================================================================
     Content pane
     ========================================================================= */

  function uploaderHtml() {
    return `
      <button type="button" class="sds-uploader" data-drop>
        <span class="sds-uploader__icon">${I.upload}</span>
        <span class="sds-uploader__text">Drag and drop to upload or <span class="sds-uploader__link">Browse Files</span></span>
        <span class="sds-uploader__hint">${esc(typeCfg().hint)}</span>
      </button>`;
  }

  /* The embed's URL field is not an alternative to uploading — it is the whole
     source, so it has no "or" separator, it stays on screen after the URL is
     committed, and its CTA re-frames whatever is in the box. Editing the URL and
     pressing it again is how an embed is changed; there is no second path. */
  function embedUrlRowHtml() {
    const cfg = typeCfg();
    const current = st.source ? (st.source.url || '') : st.urlDraft;
    return `
      <div class="lap-field" data-setting="embedUrl">
        <label class="lap-field__label" for="lapUrl">${esc(cfg.urlLabel)}${infoDot(cfg.urlHint)}</label>
        <div class="lap-urlrow">
          <input class="sds-input" id="lapUrl" type="url" inputmode="url"
                 placeholder="${esc(cfg.urlPlaceholder)}" value="${esc(current)}">
          <button class="cf-btn cf-btn--secondary" id="lapUrlAdd">${esc(cfg.urlCta || 'Preview')}</button>
        </div>
        ${st.urlError ? `<p class="lap-field__hint" style="color:var(--sds-text-feedback-error)">${esc(st.urlError)}</p>` : ''}
      </div>`;
  }

  function urlRowHtml() {
    const cfg = typeCfg();
    // A package has no URL form — it is always uploaded.
    if (!cfg.allowUrl) { return ''; }
    if (cfg.stage === 'embed') { return embedUrlRowHtml(); }
    return `
      <div class="lap-or">or</div>
      <label class="lap-field__label" for="lapUrl">${esc(cfg.urlLabel)}${infoDot(cfg.urlHint)}</label>
      <div class="lap-urlrow">
        <input class="sds-input" id="lapUrl" type="url" inputmode="url"
               placeholder="${esc(cfg.urlPlaceholder)}"
               value="${esc(st.urlDraft)}">
        <button class="cf-btn cf-btn--secondary" id="lapUrlAdd">Upload</button>
      </div>
      ${st.urlError ? `<p class="lap-field__hint" style="color:var(--sds-text-feedback-error)">${esc(st.urlError)}</p>` : ''}`;
  }

  /* Stage per `cfg.stage`. A player streams, a document paginates, a package
     cannot render at all — so each says what it actually is rather than sharing
     one shape that fits none of them. */
  function stageHtml(src) {
    const cfg = typeCfg();

    if (cfg.stage === 'package') { return packageStageHtml(src); }
    if (cfg.stage === 'document') { return documentStageHtml(src); }
    if (cfg.stage === 'embed') { return embedStageHtml(src); }

    /* Before the player, and before the embed: while the media is being prepared
       there is nothing to play, and the local blob CAN play — showing it would
       tell the admin the file is ready when the object is not. */
    if (st.processing) { return processingStageHtml(src); }

    // player: video or audio
    if (src.embedUrl) {
      return `<div class="lap-media__stage">
                <iframe src="${esc(src.embedUrl)}" title="${esc(src.name)}"
                        style="position:absolute;inset:0;width:100%;height:100%;border:0"
                        allow="autoplay; fullscreen; picture-in-picture"></iframe>
              </div>`;
    }
    if (src.playableUrl) {
      /* Audio gets an audio element on a short stage — a 16:9 black box around a
         waveform-less track is wasted space, and a <video> tag for audio shows a
         permanently blank frame. */
      if (st.type === 'audio') {
        /* `GLB-37`, not `<audio controls>` (owner call 2026-09-21: *"the audio
           component should look like the attached image — clean white and a bar
           based player"*). The browser's own control is a grey pill nobody
           designed, different in every engine, and it was sitting inside a
           black 16:9 box on an otherwise white page.

           THE STAGE IS THE BAR AND NOTHING ELSE (owner call 2026-09-21:
           *"remove this line since it is already there below"*). It carried the
           file's name and a note glyph above the player, and `.lap-media__bar`
           directly underneath says the same name with its size and duration —
           so the stage was printing the file name twice, 40px apart, with the
           less informative copy on top. */
        return `<div class="lap-media__stage lap-media__stage--audio">
                  ${window.LMSAudioPlayer
                    ? LMSAudioPlayer.html({ src: src.playableUrl, name: src.name })
                    : `<audio src="${esc(src.playableUrl)}" controls preload="metadata"></audio>`}
                </div>`;
      }
      return `<div class="lap-media__stage">
                <video src="${esc(src.playableUrl)}" controls preload="metadata"></video>
              </div>`;
    }
    return notStreamableHtml(src, cfg);
  }

  /* Already in the library, or hosted where we cannot embed. Either way: say so
     plainly. A dead <video> looks like a broken file and a fake player is worse. */
  /* =========================================================================
     Background processing (owner call 2026-09-08)
     -------------------------------------------------------------------------
     A file over 5 MB is not playable the moment it finishes uploading — a real
     backend has to transcode it. So the stage says so, and CRUCIALLY the admin
     is not held up by it: the name, the description and every setting stay
     editable and the record can be saved while the media is still being
     prepared. That is the whole requirement — "user can still edit description
     name etc and save. file can keep processing in the background".

     It is a flag ON TOP OF `phase: 'ready'`, not a fourth phase. Ready is what
     makes the form editable and `canSave()` true, and a `processing` phase would
     have had to re-grant all of that. What processing changes is one thing: what
     the STAGE shows.

     Scoped to `stage: 'player'` — video and audio, the two types a server
     actually transcodes. A 20 MB PDF is served as it was uploaded, and a SCORM
     package has its own unpack step which `readManifest` already represents.
     🚩 Recorded as §12.83 in case the owner wants it broader. */
  const PROCESSING_MIN_BYTES = 5 * 1024 * 1024;

  const needsProcessing = src =>
    !!src && src.kind === 'file' && typeCfg().stage === 'player'
    && Number(src.sizeBytes) > PROCESSING_MIN_BYTES;

  function processingStageHtml(src) {
    return `<div class="lap-media__stage${st.type === 'audio' ? ' lap-media__stage--audio' : ''}">
              <div class="lap-media__placeholder lap-proc">
                <span class="lap-proc__spinner" aria-hidden="true"></span>
                <div class="lap-proc__title">Processing in the background</div>
                <div class="lap-media__note lap-proc__note">
                  ${esc(src.name)} is being prepared for streaming.
                  <strong>You can carry on</strong> — name it, write the description,
                  set it up and save. Processing continues on its own.
                </div>
                ${/* An indeterminate bar, not a percentage. There is no transcode
                     to report against, and a number nobody can compute is worse
                     than an honest "working on it". */''}
                <div class="lap-proc__bar" role="progressbar"
                     aria-label="Processing ${esc(src.name)}"><span></span></div>
              </div>
            </div>`;
  }

  /* AN ILLUSTRATION, NOT A FAKE PLAYER (owner call 2026-09-30, with the asset and
     `[Figma qQgKJmYhSgDt0UUZdRoMWW 280-17265]`: *"for the videos where you are
     not able to show the preview - use this instead"*).
     -------------------------------------------------------------------------
     It was a white play button on the dark stage with two lines under it, which
     said the opposite of what the state means: a play triangle is a promise, and
     this is the one stage where pressing it can never do anything. The whole
     rectangle read as a video that had failed to load.

     `GLB-?`'s `LMSEmptyState` rather than markup of its own — it is exactly an
     empty state (illustration, title, body) and the project has one, so this is
     a new illustration in that registry and not a second layout. That also gets
     the 150px frame, the 16/500 title and the 14/300 body for free.

     🚩 THE STAGE TURNS LIGHT for this state alone (`--illus`). The art is line
     work on white with a `#1A1A1A` stroke, and `LMSEmptyState`'s type colours are
     the dark ones every other empty state uses — both are invisible on
     `--sds-bg-primary-active`. So the background is a property of WHAT IS ON the
     stage here, not of the stage.

     🚩 THE PROCESSING STAGE IS NOT CHANGED, though the asset's own filename
     points at it. That state means *wait, this is coming*, and it has a spinner
     and an indeterminate bar saying exactly that; this one means *this will never
     play here*. Same picture on both would flatten the difference. If the owner
     wants it there too it is one call to `LMSEmptyState` — §12. */
  function notStreamableHtml(src, cfg) {
    const stored = src.stored;
    return `<div class="lap-media__stage lap-media__stage--illus${
              st.type === 'audio' ? ' lap-media__stage--audio' : ''}">
              ${LMSEmptyState.html({
                illus: 'processing',
                /* RAW — the component escapes `title` itself; `esc()` here
                   would print `&amp;` in a provider or file name containing one. */
                title: stored ? src.name : `Hosted on ${src.provider}`,
                /* `body` is interpolated as HTML by the component (the hosted
                   case carries a link), so the stored case escapes what it
                   builds. `title` is escaped by the component itself. */
                /* 🚩 THE SECOND SENTENCE IS AN INSTRUCTION, so it goes where
                   the instruction is possible (2026-10-26). *Remove and upload
                   again* was written for an editor with a Remove button in the
                   bar underneath; a borrowed library object has neither, and a
                   stub telling the admin to press something that is not there
                   reads as a broken pane rather than a locked one. */
                body: stored
                  ? `Already in the content library${src.provider ? ` · ${esc(src.provider)}` : ''}.
                     ${st.libraryRef
                        ? 'Streaming needs the backend, so there is nothing to play here.'
                        : 'Streaming needs the backend — remove and upload again to swap it.'}`
                  : `Cannot be embedded from here.
                     <a href="${esc(src.url)}" target="_blank" rel="noopener">Open in ${esc(src.provider)}</a>`,
              })}
            </div>`;
  }

  /* A document shows its format mark and page count, not a fake page. The real
     inline render is DOM-87 in the preview panel, which reads pages the converter
     produced — nothing has been through the converter at authoring time. */
  /* The SAME viewer the preview panel uses (DOM-87), so every format renders
     identically in both places. It reads pages of HTML, so whatever we can get
     out of the file becomes a page:

       PDF     — the browser renders it; no text to extract and none needed.
       Office  — first-page text pulled from the uploaded bytes (a .docx/.xlsx/
                 .pptx is a zip of XML) and laid out as a page.

     Neither is the production path — that is the converter feeding DOM-87 — and
     the note under the viewer says so. No header bar here: the media bar below
     already names the file and its size, and repeating it twice is noise. */
  function documentStageHtml(src) {
    const fmt = src.fileFormat || guessFileFormat(src);
    const label = FILE_FORMAT_LABEL[fmt] || (fmt ? fmt.toUpperCase() : 'Document');

    /* Converter pages win over everything below: a stored object has them whatever
       its source was, so an externally hosted document that has been through the
       converter previews here exactly as it does in the preview panel. */
    const stored = st.docText && st.docText.converted && st.docText.pages.length;

    if (src.kind === 'url' && !stored) {
      return `<div class="lap-doc-preview lap-doc-preview--none">
          ${formatIconFor(fmt, 40)}
          <p class="lap-doc-stage__note">
            Hosted externally — the file cannot be read from here to preview it.
            Learners will see it in the in-app viewer.
          </p>
        </div>`;
    }

    if (fmt === 'pdf' && src.previewUrl) {
      return `<div class="lap-doc-preview" data-doc-preview>
          <object class="lap-doc-preview__embed" type="application/pdf"
                  data="${esc(src.previewUrl)}#toolbar=0&navpanes=0&view=FitH"
                  aria-label="${esc(src.name)}">
            <div class="lap-doc-preview--none">
              ${formatIconFor('pdf', 40)}
              <p class="lap-doc-stage__note">
                This browser will not display the PDF inline. It renders in Chrome.
              </p>
            </div>
          </object>
        </div>`;
    }

    if (st.docText === 'reading') {
      return `<div class="lap-doc-preview">
          <div class="lo-shimmer" aria-hidden="true">
            ${[92, 78, 96, 64, 88, 40, 0, 86, 70].map(w =>
              w ? `<div class="lo-shimmer__line" style="width:${w}%"></div>`
                : '<div class="lo-shimmer__gap"></div>').join('')}
          </div>
        </div>`;
    }

    /* No caption under the viewer: the bar beneath carries the filename and size,
       and a line of explanation between the two detached the bar from the box it
       belongs to. The viewer's own format mark says what is being rendered. */
    if (st.docText && st.docText.pages && st.docText.pages.length) {
      return LMSDocViewer.html({
        pages: st.docText.pages,
        kind: st.docText.kind
              || (fmt === 'ppt' ? 'slide' : fmt === 'xlsx' ? 'sheet' : 'page'),
        formatLabel: label,
      });
    }

    /* An upload that yielded no text and a stored object that never reached the
       converter look identical on screen but are different problems, so they do
       not share a message. */
    return `<div class="lap-doc-preview lap-doc-preview--none">
        ${formatIconFor(fmt, 40)}
        <p class="lap-doc-stage__note">${src.stored
          ? `<strong>Not converted yet.</strong><br>
             The inline viewer renders pages produced by the document converter.
             This file has not been through it.`
          : `Nothing readable was found in this ${esc(label)} — it may be image-only or
             hold no text. Learners read it in the in-app viewer, never as a download.`}
        </p>
      </div>`;
  }

  /* The real page, in a real frame — the same element the learner gets, so if the
     site refuses to be framed the admin sees that here rather than after
     publishing. Sandboxed without `allow-same-origin`, so the framed page runs in
     an opaque origin and cannot reach this document; scripts and forms stay on,
     because an embed with them off would preview as a broken page. */
  function embedStageHtml(src) {
    return `<div class="lap-embed">
              <iframe class="lap-embed__frame" src="${esc(src.url)}"
                      title="${esc(st.title || src.name)}"
                      sandbox="allow-scripts allow-forms allow-popups"
                      referrerpolicy="no-referrer" loading="lazy"></iframe>
            </div>`;
  }

  /* A SCORM/xAPI package cannot be rendered outside a player, so the stage
     reports what the manifest says instead of pretending to show content. */
  /* The package's bytes, wherever they came from: attached in this editor (read
     onto the source by `readManifest`) or already on the record (`hydrate`).
     `scorm` only — `typeCfg().manifest` is also true for xAPI, which the player
     refuses by design. */
  function scormBytes() {
    if (st.type !== 'scorm') { return null; }
    const b = st.source && st.source.bytes;
    return b && b.length ? b : null;
  }

  function packageStageHtml(src) {
    const m = st.manifest;

    /* PLAYING: the player IS the stage (owner call 2026-09-09 — *"keep only the
       player container, other details are already there in the scorm player
       header"*). `GLB-24`'s own bar carries the package name, the standard and
       the file count, so the head above it was those same three facts in a
       bigger type size, and the manifest table under it repeated the standard a
       third time.

       REMOVE SURVIVES, because it is not a detail — it is the only way to swap
       the package, and the player's bar has no slot for it. It sits above the
       player as a single right-aligned action instead of a head block.

       🚩 What genuinely goes with the table: entry point, mastery score and SCO
       count. None of the three is in the player's bar. They are read and held on
       `st.manifest`, so restoring them is a render change rather than a re-read —
       master reference §12.94 records the loss. */
    if (scormBytes() && m && !m.reading && !m.unreadable) {
      return `<div class="lap-pkg-stage lap-pkg-stage--playing">
                ${/* Remove is rendered BY the player, into its own action bar —
                     see the `actions` option passed at mount. The row that used to
                     carry it above the player is gone with it (owner call
                     2026-09-09): one bar of actions, not two stacked. */''}
                <div class="lap-scorm" id="lapScormHost"></div>
              </div>`;
    }

    return `<div class="lap-pkg-stage">
              <div class="lap-pkg-stage__head">
                ${formatIconFor('pkg', 44)}
                <div class="lap-pkg-stage__id">
                  <div class="lap-doc-stage__name">${esc(src.name)}</div>
                  <div class="lap-doc-stage__meta">
                    ${esc(typeCfg().label)} package${src.sizeBytes != null ? ` · ${fmtBytes(src.sizeBytes)}` : ''}
                  </div>
                </div>
                ${contentActionBtn()}
              </div>
              ${m && m.reading ? `
                <p class="lap-doc-stage__note">Reading <code>imsmanifest.xml</code> from the package…</p>`
              : m && m.unreadable ? `
                <p class="lap-doc-stage__note">
                  <strong>The manifest could not be read.</strong><br>
                  Either the zip carries no <code>imsmanifest.xml</code>, or it is not
                  a package this browser can unpack.
                </p>`
              : m ? `
                ${/* THE PACKAGE, RUNNING (owner call 2026-09-09: *"I want the
                     scorm to render here as soon as uploaded like it happens in
                     the scorm player in the LO scorm preview"*). Same component
                     `OBJ-06` mounts — `GLB-24`'s player, with the real SCORM 1.2
                     handshake — so the editor shows the thing rather than
                     describing it.

                     Only when the manifest READ: `inspect` succeeding is the
                     proof the bytes are a package this browser can unpack, so a
                     host rendered without it would be a player with nothing to
                     play. xAPI is excluded at the player's own door — it posts to
                     an LRS and has no in-page runtime — and it says so there. */''}
                <div class="lap-dl lap-pkg-stage__manifest">
                  <div class="lap-dl__k">Standard</div><div class="lap-dl__v">${esc(m.standard)}</div>
                  <div class="lap-dl__k">Entry point</div><div class="lap-dl__v">${esc(m.entry || '—')}</div>
                  <div class="lap-dl__k">Mastery score</div>
                  <div class="lap-dl__v${m.mastery == null ? ' lap-dl__v--muted' : ''}">${
                    m.mastery == null ? 'Not declared' : m.mastery + '%'}</div>
                  <div class="lap-dl__k">SCOs</div><div class="lap-dl__v">${m.scos == null ? '—' : m.scos}</div>
                </div>
                <p class="lap-doc-stage__note">
                  Read from the package's own <code>imsmanifest.xml</code>. Launch
                  behaviour is set under Settings.
                </p>`
              : `<p class="lap-doc-stage__note">
                   Manifest not read — the package needs unpacking on the server before
                   its entry point and mastery score are known.
                 </p>`}
            </div>`;
  }

  /* The bar sits under the stage and repeats what the thing is, so it has to
     agree with the stage: a film strip for video, a waveform for audio, the
     document's own format mark for a file, a package cube for SCORM/xAPI. */
  /* ONE SET, EVERY BRANCH (owner call 2026-09-30: *"this icon and the icon
     appearing at the bottom of preview container should be same. see if we can
     stick to sds icons"*).
     -------------------------------------------------------------------------
     Two things were wrong and they had different causes. Video and audio drew
     `I.film` / `I.audioSmall`, which were byte-for-byte copies of
     `TYPE_ICON.video` / `.audio` — the same paths maintained in two files, which
     is how this bar and the meta line above the name came to disagree. Document
     and package drew the coloured format chip, which is not a copy of anything:
     it is a different FACT, the file's format rather than the object's type.

     Both now read the registered set, so the two marks in this pane are the same
     mark. The format is not lost — the bar's own text is the file name with its
     extension and its size, which says it in words. 🚩 `formatIconFor` stays for
     the surfaces where the FILE is the subject: bulk upload, course resources,
     `GLB-38`'s materials. This one is about the object. */
  function barIconFor() { return typeGlyph(st.type, 16); }

  const typeGlyph = (key, size) => LMSLoPreview.typeMark(key, size);

  const FILE_FORMAT_LABEL = {
    pdf: 'PDF', ppt: 'PPT', pptx: 'PPT', doc: 'DOC', docx: 'DOC',
    xls: 'XLSX', xlsx: 'XLSX', gsuite: 'Google Suite',
  };

  function guessFileFormat(src) {
    const ext = (src.fileExt || '').toLowerCase();
    if (['pdf'].includes(ext)) { return 'pdf'; }
    if (['ppt', 'pptx'].includes(ext)) { return 'ppt'; }
    if (['doc', 'docx'].includes(ext)) { return 'doc'; }
    if (['xls', 'xlsx'].includes(ext)) { return 'xlsx'; }
    return null;
  }

  /* The SDS document-format mark, same one the repository table uses. */
  function formatIconFor(key, size) {
    const colours = {
      pdf: 'var(--sds-bg-graph-red-6)', doc: 'var(--sds-bg-graph-blue-6)',
      ppt: 'var(--sds-bg-graph-vermillion-6)', xlsx: 'var(--sds-bg-graph-green-6)',
      gsuite: 'var(--sds-bg-graph-turquoise-6)', pkg: 'var(--sds-bg-graph-lime-6)',
      mp3: 'var(--sds-bg-graph-yellow-6)',
    };
    const text = { pdf: 'PDF', doc: 'DOC', ppt: 'PPT', xlsx: 'XLSX',
                   gsuite: 'GS', pkg: 'PKG', mp3: 'MP3' };
    const w = size || 26, h = Math.round(w * 32 / 26);
    const fill = colours[key], label = text[key];
    if (!fill) {
      return `<svg width="${w}" height="${h}" viewBox="0 0 26 32" fill="none" aria-hidden="true" class="lap-fmt">
        <path d="M2 3a2 2 0 0 1 2-2h11l9 9v20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z" fill="#fff" stroke="var(--sds-icon-neutralGrey-subtleC)"/>
        <path d="M15 1v7a2 2 0 0 0 2 2h7" fill="none" stroke="var(--sds-icon-neutralGrey-subtleC)"/></svg>`;
    }
    const bandW = label.length > 3 ? 20 : 16;
    return `<svg width="${w}" height="${h}" viewBox="0 0 26 32" fill="none" aria-hidden="true" class="lap-fmt">
      <path d="M2 3a2 2 0 0 1 2-2h11l9 9v20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z" fill="#fff" stroke="var(--sds-icon-neutralGrey-subtleC)"/>
      <path d="M15 1v7a2 2 0 0 0 2 2h7" fill="none" stroke="var(--sds-icon-neutralGrey-subtleC)"/>
      <rect x="1" y="17" width="${bandW}" height="10" rx="2" fill="${fill}"/>
      <text x="${1 + bandW / 2}" y="24.4" text-anchor="middle" fill="#fff"
            font-family="DarwinSans, Helvetica, Arial, sans-serif" font-size="7" font-weight="700">${label}</text></svg>`;
  }

  /* THE TOOLBARS AND THE MARKUP NOW LIVE IN `DOM-81` ITSELF (`lms-rte.js`,
     2026-10-05). They were defined here because this panel was the component's
     only host; `DOM-156` (Nudge) became the second, and the rule is never fork
     a component. What stayed behind is this panel's own persistence —
     `commitRte` writes `st[field]` and re-derives a page's duration from its
     word count, neither of which is the editor's business. */

  /* `field` is on the surface, not inferred at the handler: the same editor writes
     `descriptionHtml` for a video and `contentHtml` for a page, and guessing from
     the type would silently write to the wrong one the first time a type gained a
     second editor. */
  /* IDS DERIVE FROM THE FIELD, and the lookups go through `[data-rte-surface]`
     (2026-09-29). They were hardcoded `#lapRte` / `#lapRteSurface` /
     `#lapRteCount`, which meant only ONE editor could be in the document — and
     that is exactly what kept Free Text from having an inline description, since
     its own stage IS one of these editors and a second would have put two
     elements with one id in the page. The flag on `descInline` asked for this.

     The id stays (focus targets and `aria-labelledby` want one) but is now unique
     per field; every QUERY uses the attribute, so two editors coexist and each
     handler works on the one it was actually given. The count lives inside its
     own `.sds-rte`, so it is found by walking UP from the surface rather than by
     a document-wide id — which is what made the old `updateRteCount` have to
     guess which of two panes to look in. */
  function rteBodyHtml(opts) {
    return LMSRte.html({
      field: opts.field,
      label: opts.label,
      placeholder: opts.placeholder,
      variant: opts.variant,
    });
  }

  /** Every editor in a root, hydrated from `st` and counted. */
  function hydrateRtes(root) {
    if (!root) { return; }
    root.querySelectorAll('[data-rte-surface]').forEach(surface => {
      /* `contenteditable` takes its content as a PROPERTY, never as markup —
         written into the template it would re-escape itself on every repaint. */
      surface.innerHTML = st[surface.dataset.field] || '';
      updateRteCount(surface);
    });
  }

  /* `bare` — inside the description PANEL, where the panel's own head already
     names the surface and repeats its purpose. The section title and note are for
     the inline use this no longer has; see `footPillsHtml`. */
  function rteHtml(bare) {
    /* EVERY TYPE HAS A DESCRIPTION (owner call 2026-09-08): *"we need description
       for all types of objects — for PDF and scorm also"*.
       -----------------------------------------------------------------------
       This overrides the settings sheet, which says "Yes, optional" for Video,
       **"No" for File & PDF**, and has no Description row at all for SCORM/xAPI.
       Built to the sheet originally, and the owner's reading is the better one: a
       description is what a learner reads in the catalogue BEFORE opening the
       object, so a PDF or a SCORM package needs it exactly as much as a video —
       arguably more, since neither can be skimmed from a thumbnail.

       The per-type flag stays rather than being deleted. It is how a type that
       genuinely should not carry one would say so, and removing it would mean
       re-deriving that from the type list next time. Every type sets it true
       today. Recorded in §13; the sheet divergence is §12.84. */
    if (!typeCfg().description) { return ''; }
    return `
      <div class="${bare ? 'lap-rte-only' : 'lap-sec lap-sec--flush'}">
        ${/* THE NOTE IS ON THE DOT (owner call 2026-09-22: *"remove this
             subtext"*), not deleted — the same call the scope hints took an hour
             earlier in this panel, and the same reason: *carried into every
             course this object is added to* is the one thing that stops an
             author writing a course-specific blurb here, so it has to be
             reachable; but it is read once and then known, and a permanent line
             between a heading and the editor under it makes every later visit
             pay for the first one. 🚩 If it should go entirely, the dot is one
             argument to drop. */''}
        ${bare ? '' : `<p class="lap-sec__title">Description${
          infoDot(`Carried into every course this ${typeCfg().noun} is added to — it is the object's own, not this course's.`)}</p>`}
        ${/* A PLAIN TEXTAREA, not `DOM-81`'s rich text (owner call 2026-10-21:
             *"make this normal sds text field instead of rich text editor"*).
             -------------------------------------------------------------------
             `.sds-input.sds-textarea` is the shared multi-line control, so this
             inherits the border, the focus ring and the placeholder colour and
             says nothing of its own.

             🚩 THE FIELD IS STILL `descriptionHtml` AND STILL HOLDS HTML, which
             is why this is a conversion on the way in and out rather than a
             change of storage. `CRS-08`'s player, `GLB-36`'s outline and the
             catalogue all render it RAW — `cpl-about__desc` and
             `cdx-mod__desc` among them — so storing bare text here would put
             unescaped author input straight into three other surfaces' markup.
             `textToDescHtml` escapes and paragraphs it; `descToText` takes it
             back. The page editor (`contentHtml`) keeps its RTE: that one IS
             the document.

             🚩 WHAT THIS COSTS: a description already holding bold, a list or a
             link loses that formatting the first time it is edited here. The
             text survives — `descToText` keeps paragraph and line breaks — but
             the markup does not, and it cannot, because the control that could
             express it is the one being removed. */''}
        <textarea class="sds-input sds-textarea lap-desc" data-lap-desc rows="3"
                  aria-label="Description"
                  placeholder="Describe what a learner will take away from this ${esc(typeCfg().noun)}…"
                  >${esc(descToText(st.descriptionHtml))}</textarea>
        ${prevSlot('descriptionHtml', null, true)}
      </div>`;
  }

  /* Free text: the editor IS the object. No source to attach, so the pane is the
     page editor at full height and nothing else — a title and a description
     section above it would push the thing being authored below the fold. */
  /* `DOM-117` owns the canvas; the panel owns the array, the view and the two
     overlays (the section chooser and the media picker) — both of which have to
     escape the pane's own scroll, so they are portalled the way `GLB-16` is.

     Design and Code, not Edit and Preview. The canvas IS the preview, so the
     second view is the only thing it cannot be: the markup. Owner call
     2026-08-31.

     Code is generated from the blocks every time it is shown, and parsed back on
     edit — see `DOM-117.fromHtml` for what survives that and what becomes a Code
     snippet section. */
  function blocksContentHtml() {
    const code = st.pageView === 'code';
    return `<div class="lap-sec lap-sec--page-fill">
              <div class="lap-blocks__bar">
                <div class="lap-seg" role="group" aria-label="Design or code">
                  <button type="button" class="lap-seg__btn${code ? '' : ' is-active'}"
                          data-page-view="design" aria-pressed="${!code}">Design</button>
                  <button type="button" class="lap-seg__btn${code ? ' is-active' : ''}"
                          data-page-view="code" aria-pressed="${code}">Code</button>
                </div>
                <span class="lap-blocks__right">
                  <span class="lap-blocks__count">${
                    st.pageBlocks.length} section${st.pageBlocks.length === 1 ? '' : 's'}</span>
                  ${/* The way out rides in the toolbar for a library placement, the
                       same pill as every other stage's — no top banner (owner
                       call). Design/Code stays (a view preference); the content
                       below it is read-only under `lockRegion`. */
                    st.libraryRef ? contentActionBtn() : ''}
                </span>
              </div>
              ${code
                ? `<div class="lap-code">
                     <p class="lap-code__note">
                       Generated from the sections. Edit or paste and the canvas takes it —
                       anything this builder did not write is kept verbatim as a Code snippet
                       section rather than guessed at.
                     </p>
                     <textarea class="lap-code__area" id="lapPageCode" spellcheck="false"
                       aria-label="Page HTML">${esc(LMSPageComposer.toHtml(st.pageBlocks))}</textarea>
                   </div>`
                : LMSPageComposer.canvasHtml(st.pageBlocks, { selectedId: st.openBlockId })}
            </div>
            ${/* Below the canvas, for the same reason as the page editor's: the
                 sections ARE the object, the description is what is shown beside
                 it in the catalogue. Hidden in Code view — a second rich-text box
                 under a raw-HTML textarea is two editors claiming the same job. */''}
            ${''}`;
  }

  function pageContentHtml() {
    /* The page, then its description. Two editors on one pane, and they are not
       the same thing: `contentHtml` IS the object a learner opens, and
       `descriptionHtml` is the summary shown beside it in the catalogue before
       they do. The description goes BELOW, because the thing being authored has
       to be what the pane opens on.

       This is a change of shape for the authored types, which had no description
       at all — the note above `rteHtml` has the owner call. The page scrolls, so
       the fill section keeps its height and the description follows it. */
    return `<div class="lap-sec lap-sec--page-fill">
              ${rteBodyHtml({
                variant: 'page',
                field: 'contentHtml',
                label: 'Page content',
                placeholder: 'Write the page. Headings, lists, quotes, code and links are all carried through to the learner exactly as you format them here…',
              })}
            </div>
            ${/* 🚩 THE WAY OUT FOR AN AUTHORED PLACEMENT. A Free Text page has no
                 source bar to hang Remove/Edit on, so the locked placement grows
                 one of its own — the same pill, right-aligned under the content,
                 standing in for the top banner (`contentExitBtnShown`). */
              st.libraryRef ? libEditBarHtml() : ''}`;
  }

  /* A standalone action bar carrying only the content-level `Edit in library`,
     for the authored stages that have no source bar of their own. Library scope
     only — a non-library page has nothing to put in it. */
  function libEditBarHtml() {
    return `<div class="lap-media__bar lap-media__bar--standalone">
              <span class="lap-media__bar-spacer"></span>
              ${contentActionBtn()}
            </div>`;
  }

  /* An embed's content pane is the URL field plus what that URL renders as. The
     field is above the frame in BOTH phases and keeps its id, so changing the URL
     and pressing the CTA re-frames in place — there is no empty/ready split to
     cross and nothing to remove first. */
  function embedContentHtml() {
    if (st.phase !== 'ready') {
      /* No empty-state card here (owner call). The field's own placeholder and CTA
         already say what to do, so the card was a second set of instructions for
         a one-field form — and unlike the media types there is nothing to explain
         about an embed beyond "paste a URL". */
      return `<div class="lap-sec">
                ${embedUrlRowHtml()}
              </div>`;
    }
    /* `rteHtml()` appended explicitly. An embed's pane builds its own sections
       rather than going through `renderContent`'s ready branch, so flipping the
       type's `description` flag was not enough on its own — owner-reported
       2026-09-08: "iframe will also have a description box". Same for the two
       authored types below. */
    return `<div class="lap-sec lap-sec--embed-fill">
              ${embedUrlRowHtml()}
              <div class="lap-media">${stageHtml(st.source)}</div>
              <div class="lap-media__bar">
                ${I.iframe}
                <strong>${esc(st.source.provider || st.source.name)}</strong>
                <span>·</span>
                <a class="lap-embed__out" href="${esc(st.source.url)}" target="_blank" rel="noreferrer noopener">
                  Open in a new tab
                </a>
                <span class="lap-media__bar-spacer"></span>
                ${contentActionBtn()}
              </div>
            </div>
            ${''}`;
  }

  /* The source's chip rides on whatever stage drew it, rather than being
     threaded through nine branches. One wrapper, one place — and it is the
     stage's OUTER edge, so the chip lands under the file strip the way the
     design shows it under *File Name. JPG*. */
  /* =========================================================================
     THE LOCK A BORROWED OBJECT WEARS  (owner call 2026-10-26 — see `libraryRef`)
     -------------------------------------------------------------------------
     🚩 A DOM PASS, NOT A `readOnly` ARGUMENT THREADED THROUGH THIRTY
     RENDERERS. The stage alone has six shapes (media, document, package, embed,
     richtext, blocks) and the settings pane composes `GLB-02`'s typeahead,
     `GLB-23`'s dropdowns and a dozen field renderers that are SHARED with
     `OBJ-02`, where none of this applies. A flag on each would be thirty places
     for the next type to forget one, and the forgetting is silent: the field
     simply stays editable and writes an override nobody meant.

     One marker element and one pass over what is inside it cannot be forgotten
     by a renderer that does not know it exists, which is the property that
     matters here.

     🚩 TWO STRENGTHS, BECAUSE THE STAGE STILL HAS TO WORK. The settings pane
     has nothing worth touching once it is read-only, so it takes
     `--all` and `pointer-events: none`. The stage does: a video plays, a
     document paginates, a SCORM package runs, and the whole reason the content
     is shown at all is so the admin can CHECK it before publishing the course.
     So the stage keeps its pointers and loses only the authoring affordances by
     name — see `LOCK_STRIP`.

     🚩 NOT `inert`, which is the obvious primitive and the wrong one: it
     takes the subtree out of the accessibility tree, and these fields are still
     VALUES the admin came to read. Non-focusable and non-clickable, still
     announced.
     ========================================================================= */

  /* The authoring affordances, by name. Everything here is a control that
     CHANGES the record; nothing here is a control that reads it, which is why
     the media player's own buttons, the document viewer's pager and the
     Design/Code toggle (a view preference, not a value) are all absent from the
     list and survive the pass. */
  /* 🚩 `#lapRemove`, NOT `.lap-media__act` — the strip removes the Remove by its
     id, which leaves the content stage's `Edit in library` (an `.lap-media__act`
     too, so it reads as the same pill) in place. The class is the SHAPE the two
     controls share; stripping by it took out the way out along with the way to
     delete. The lib button is a navigation link, not a control that changes the
     record, so it does not belong in a strip whose whole subject is the latter. */
  const LOCK_STRIP = '#lapRemove, .cb-drop, .sds-rte__toolbar,'
    + ' #lapUrlAdd, .lap-uploader, [data-lap-res-pick]';

  /* 🚩 AND THE AFFORDANCES THAT ONLY A FULLY LOCKED REGION CAN LOSE. A
     dropdown's CHEVRON and a chip's × are promises — *there is a list behind
     this*, *this one comes off* — and a field that keeps them while refusing
     both is worse than one that never offered: the admin presses, nothing
     happens, and the surface reads as broken rather than as closed. They come
     out only under `--all`, because the content stage has neither and the
     strip has to stay the minimum that is true of both. The LIST itself goes
     with the chevron: it is a portalled overlay with nothing left to open it. */
  const LOCK_STRIP_ALL = '.folder-filter__chevron, .folder-filter__list, .lms-dd__chip-x';

  function lockRegion(root, all) {
    if (!root) { return; }
    root.querySelectorAll(all ? LOCK_STRIP + ', ' + LOCK_STRIP_ALL : LOCK_STRIP)
      .forEach(el => el.remove());
    /* `contenteditable="false"` rather than removal: the page content IS the
       object for an authored type, and an admin who cannot see what they are
       placing in a course has been told less, not protected more. */
    root.querySelectorAll('[data-rte-surface]').forEach(el => {
      el.setAttribute('contenteditable', 'false');
      el.setAttribute('aria-readonly', 'true');
    });
    root.querySelectorAll('input, textarea').forEach(el => {
      el.readOnly = true;
      el.setAttribute('aria-readonly', 'true');
    });
    root.querySelectorAll('select').forEach(el => { el.disabled = true; });
    /* Out of the tab order, in the tree. `pointer-events: none` stops the mouse
       and does nothing to the keyboard — a lock that only holds for one input
       device is not a lock.

       🚩 EXCEPT THE WAY OUT. On the content stage the banner sits INSIDE the
       locked region — it has to, because `.loe__body`'s stage selector gives
       every direct child a 500px floor and a banner hoisted out of the wrapper
       would be a 500px banner. So the one control the lock must NOT take is
       named here: an `Edit in library` that the mouse can press and the
       keyboard cannot is the same half-lock this comment argues against, with
       the halves the other way round. The settings pane's copy is outside the
       region already and is unaffected either way. */
    root.querySelectorAll('a[href], button, select, [tabindex]:not([tabindex="-1"])')
      .forEach(el => {
        /* The banner's link and the content stage's `Edit in library` are the two
           ways out the lock must leave reachable — by keyboard as well as mouse,
           or it is the same half-lock this region's note argues against. */
        if (el.closest('.sds-alert') || el.closest('[data-lap-lib-edit]')) { return; }
        el.setAttribute('tabindex', '-1');
      });
  }

  /**
   * THE LOCKED BANNER — `GLB-18` SDS Alert, info variant (owner call
   * 2026-10-27: *"use the sds alert info banner everywhere"*).
   * ---------------------------------------------------------------------------
   * It was a bespoke grey plate (`.lap-locked__note`), which is exactly the
   * unregistered-component trap the build rules name: a paragraph that had
   * grown an icon slot, a text slot and then an action slot is an Alert with
   * the serial numbers filed off. The component already has `__icon`, `__body`
   * and `__text`; only the trailing action is new, and it is a slot on
   * `GLB-18` rather than a fork of it.
   *
   * 🚩 THE ICON STAYS A PADLOCK. `--info` ships `infoFill`, which says *read
   * this*; the sentence here says *you cannot type here, and here is where you
   * can*. The lock is the one-glance version of that and it is the mark both
   * the Course Code field and `CRS-03`'s resources panel already wear for the
   * same state. Same slot, same neutral-grey colour the variant sets.
   *
   * 🚩 ONE SENTENCE, SAID ONCE, WHEREVER THE LOCK IS MET. The content stage,
   * the settings pane and `CRS-03`'s resources panel are three windows onto one
   * fact, and three wordings of it would read as three different rules.
   *
   * 🚩 AND THE WAY OUT IS IN IT. The admin meets the lock here; a route that
   * lives in another pane is a route they have to be told about before they can
   * use it. NEW TAB, because this builder holds an unsaved course draft with no
   * unload guard and a same-tab redirect would throw those edits away to go and
   * fix a tag (§12.80).
   */
  /* The library record's own editor, in a NEW tab — this builder holds an
     unsaved course draft with no unload guard, so a same-tab hop would throw
     those edits away (§12.80). Shared by the banner and the content-level
     `Edit in library` button so the two cannot point at different places. */
  function libraryHref() {
    return st.libraryRef.href
      || `learning-object.html?id=${encodeURIComponent(st.libraryRef.id)}`;
  }

  /* The sentence the banner carries, said once so the content button's tooltip
     and the settings/resources banners cannot drift into three wordings. */
  function lockedSentence() {
    return `This ${typeCfg().noun} comes from the library, so it is the same `
      + `everywhere it is used. You can update its content, settings and resources in the library.`;
  }

  function lockedBannerHtml() {
    return `
      <div class="sds-alert sds-alert--info lms-locked-alert" role="note">
        <span class="sds-alert__icon">${I.lock || ''}</span>
        <div class="sds-alert__body">
          <p class="sds-alert__text">${esc(lockedSentence())}</p>
        </div>
        <a class="cb-link-btn sds-alert__action"
           href="${esc(libraryHref())}" target="_blank" rel="noopener">
          Edit in library${I.external || ''}
        </a>
      </div>`;
  }

  /**
   * THE CONTENT STAGE'S TRAILING ACTION — Remove, or for a library placement the
   * way out to the library (owner call: the top banner "becomes too much" in the
   * course builder, so the lock's only job left — *content lives in the library* —
   * rides on a button where Remove would be, and the sentence moves to its hover).
   *
   * 🚩 SAME PILL AS REMOVE, by design: `.lap-media__act` so the two read as one
   *    affordance in one slot. It is `--lib` (blue, a way-out), not `--danger`.
   * 🚩 `data-lap-lib-edit` keeps it out of `lockRegion`'s keyboard sweep — like
   *    the banner's own link, this is the one control the lock must NOT take. It
   *    is also why `.lap-media__act` left `LOCK_STRIP`: the strip removes the
   *    Remove by `#lapRemove`, and this reuses the class without being swept.
   */
  function contentActionBtn() {
    if (st.libraryRef) {
      return `<a class="lap-media__act lap-media__act--lib" data-lap-lib-edit
                 href="${esc(libraryHref())}" target="_blank" rel="noopener"
                 data-tooltip="${esc(lockedSentence())}"
                 aria-label="Edit in library. ${esc(lockedSentence())}"
              >Edit in library${I.external || ''}</a>`;
    }
    return `<button class="lap-media__act lap-media__act--danger" id="lapRemove">${I.trash} Remove</button>`;
  }

  /* Whether the content stage draws an `Edit in library` of its own — and
     therefore whether `renderContent` can drop the lock banner, the way out
     living in the button instead. Every stage now carries one: media/document/
     embed in their source bar, `package` in the SCORM player's bar (or its head),
     `richtext` in a bar of its own (`libEditBarHtml`), `blocks` in its toolbar.
     So for a ready library placement the banner is always replaced. */
  function contentExitBtnShown() {
    return !!st.libraryRef && st.phase === 'ready';
  }

  /**
   * `GLB-18` Alert, INFO-BLUE variant — the library has moved on.
   *
   * 🚩 BLUE, WHERE THE UNPUBLISHED BANNER IS AMBER, AND THE DIFFERENCE IS THE
   * WHOLE POINT. Amber says *what is on screen is not what learners get* —
   * something this admin did, which they have to resolve. This says *somebody
   * else has published a newer version of a thing you are using*: nothing is
   * wrong, the course is serving exactly what it was published with, and
   * taking the update is an offer rather than a correction. An amber plate
   * here would turn a library improvement into this course's problem.
   *
   * 🚩 AN UP ARROW, NOT THE EXCLAMATION. The two banners can be on screen at
   * once (a placement can be behind AND locally edited), so the difference
   * cannot rest on colour alone. The arrow is the mark `DOM-128`'s audit rail
   * already uses for a version upgrade — same fact, same glyph.
   */
  function versionAlertHtml() {
    const v = st.versionNotice ? st.versionNotice() : null;
    if (!v || !v.to) { return ''; }
    if (v.adopted) { return versionDoneAlertHtml(v); }
    return `
      <div class="sds-alert sds-alert--infoBlue lms-ver-alert" role="status">
        <span class="sds-alert__icon">${I.versionUp || ''}</span>
        <div class="sds-alert__body">
          <p class="sds-alert__text">This ${esc(typeCfg().noun)} is still on an older version
            (v${esc(String(v.from || 1))}). Latest version: v${esc(String(v.to))}.</p>
        </div>
        <button class="cb-link-btn sds-alert__action" type="button"
                data-lap-adopt-version>Update now</button>
      </div>`;
  }

  /**
   * `GLB-18` Alert, SUCCESS variant — the update was taken (owner call
   * 2026-10-29: *"show a green banner on top in place of the version banner"*).
   *
   * 🚩 IN PLACE OF THE BLUE ONE, NOT UNDER IT. The two are one banner in two
   * states — same slot, same class, same width — because they are the two ends
   * of one round trip and the admin pressed a button in the first to get the
   * second. A green plate appearing BELOW a blue one that still said *you are
   * on an older version* would be the pane contradicting itself at the moment
   * it was supposed to confirm.
   *
   * 🚩 GREEN, AND IT IS THE THIRD COLOUR THIS PANE CAN SHOW AT ONCE. Blue is
   * *somebody else moved*, amber is *you have unpublished changes*, green is
   * *that is done*. The amber banner is still correct underneath this one and
   * still appears — the update IS an unpublished change — so green cannot mean
   * *nothing left to do*; it means *the thing you pressed worked*, which is why
   * it is dismissible where neither of the other two is.
   *
   * 🚩 TWO ICON BUTTONS, NOT A LINK AND A LINK. `Update now` was the one thing
   * to do in the blue banner and took the full-weight CTA. Neither of these is:
   * reverting is a second thought and dismissing is housekeeping, and two text
   * links at the end of a confirmation would read as *now choose again*.
   * Registered controls both — `.lms-revert` is the field-level revert glyph
   * (`line-arrow-rotate-right-2`), `.sds-alert__close` is `GLB-18`'s own close
   * slot — so neither is a new component.
   */
  function versionDoneAlertHtml(v) {
    const back = v.from ? `v${String(v.from)}` : 'the previous version';
    return `
      <div class="sds-alert sds-alert--success lms-ver-alert lms-ver-alert--done" role="status">
        <span class="sds-alert__icon">${I.successTick || ''}</span>
        <div class="sds-alert__body">
          <p class="sds-alert__text">Successfully updated to the latest version
            — v${esc(String(v.to))}.</p>
        </div>
        <button class="lms-revert" type="button" data-lap-revert-version
                data-tooltip="Revert to ${esc(back)}"
                aria-label="Revert to ${esc(back)}">${I.revert || ''}</button>
        <button class="sds-alert__close" type="button" data-lap-dismiss-version
                data-tooltip="Dismiss" aria-label="Dismiss this message">${I.x || ''}</button>
      </div>`;
  }

  function renderContent() {
    const inner = contentStageHtml() + prevSlot('source', null, true);
    /* 🚩 THE NOTE IS NOT OPTIONAL FURNITURE. Without it the stage is simply
       a stage with no Remove and no dropzone, which reads as a surface that has
       not finished loading rather than one that is deliberately closed — the
       same argument the no-disabled-controls rule makes from the other side.
       And it carries the LINK (owner call 2026-10-27): this is where the admin
       meets the lock, so this is where the way out belongs — the settings-pane
       footer is the same door reached from the pane that happens to be open,
       not a competing one. */
    /* 🚩 THE BANNER DROPS WHERE THE BUTTON STANDS IN FOR IT (owner call: the top
       banner "becomes too much" in the course builder). The region is still
       wrapped and still locked — only the banner goes, because the content stage
       now carries its own `Edit in library` where Remove would be. Stages with no
       such button (authored, package) keep the banner rather than lose the route. */
    return st.libraryRef
      ? `<div class="lap-locked" data-lap-locked>${
          contentExitBtnShown() ? '' : lockedBannerHtml()
        }${inner}</div>`
      : inner;
  }

  function contentStageHtml() {
    if (typeCfg().stage === 'blocks') { return blocksContentHtml(); }
    if (typeCfg().stage === 'richtext') { return pageContentHtml(); }
    if (typeCfg().stage === 'embed') { return embedContentHtml(); }

    if (st.phase === 'empty') {
      return `<div class="lap-sec">
                ${uploaderHtml()}
                ${urlRowHtml()}
              </div>`;
    }

    if (st.phase === 'uploading') {
      return `<div class="lap-sec">
                <div class="lap-progress">
                  <div class="lap-progress__row">
                    <span class="lap-progress__name">${esc(st.incoming ? st.incoming.name : 'Uploading…')}</span>
                    <span class="lap-progress__pct">${st.uploadPct}%</span>
                  </div>
                  <div class="lap-progress__track">
                    <div class="lap-progress__fill" style="width:${st.uploadPct}%"></div>
                  </div>
                </div>
                <p class="lap-field__hint">Details are being read from the file — they fill in under Settings as they arrive.</p>
              </div>`;
    }

    // ready
    const s = st.source;
    /* Types with no description editor beneath the stage give their height to the
       stage instead — nothing else is competing for it. */
    /* Only a document stage wants the extra height — a paginated viewer uses it.
       A package stage stays at its natural height at the TOP of the pane: it is a
       read-out of the manifest, and a card of facts belongs where the eye starts,
       not floating in the middle of the panel. */
    const fill = typeCfg().stage === 'document' ? ' lap-sec--doc-fill' : '';
    /* A package stage already carries the filename, size and format mark, so the
       bar under it repeated all three. */
    const showBar = typeCfg().stage !== 'package';
    return `<div class="lap-sec${fill}">
              <div class="lap-media">
                ${stageHtml(s)}
              </div>
              ${showBar ? `
              <!-- Remove sits in the bar, not over the video: as a hover overlay it
                   covered the player's own controls, so scrubbing or going fullscreen
                   meant first moving the mouse away. -->
              <div class="lap-media__bar">
                ${barIconFor(s)}
                <strong>${esc(s.name)}</strong>
                <span>·</span>
                <span>${s.kind === 'file' ? fmtBytes(s.sizeBytes) : esc(s.provider)}</span>
                ${st.meta && st.meta.durationSeconds != null
                  ? `<span>·</span><span>${st.meta.derived
                      ? fmtMinutes(Math.round(st.meta.durationSeconds / 60))
                      : fmtClock(st.meta.durationSeconds)}</span>` : ''}
                <span class="lap-media__bar-spacer"></span>
                ${contentActionBtn()}
              </div>` : ''}
            </div>
            ${''}`;
  }

  /* =========================================================================
     Details pane
     ========================================================================= */

  function detailRow(k, v, opts) {
    const o = opts || {};
    const jump = o.settingKey
      ? `<button class="lap-jump" data-jump="${o.settingKey}"
                 data-tooltip="Edit in Settings" aria-label="Edit ${esc(k)} in Settings">${I.jump}</button>`
      : '';
    return `<div class="lap-dl__k">${esc(k)}</div>
            <div class="lap-dl__v${o.muted ? ' lap-dl__v--muted' : ''}">${v}${jump}</div>`;
  }

  /* =========================================================================
     OBJ-04 · AI-suggested skills
     -------------------------------------------------------------------------
     🚩 THIS IS NOT THE MODEL. The real auto-tagger reads the media — transcript,
     slides, frames — and that service does not exist yet (master reference §12.3
     keeps AI scope open). What runs here is a keyword match of the taxonomy
     against the title, description and provider, which is the only signal the
     browser actually has. It is deliberately explainable and deliberately
     limited: when the text carries no signal it suggests NOTHING rather than
     padding the list, because a wrong skill written back to an employee profile
     as *verified* proficiency is the most expensive mistake this product can make.

     Swap `suggestSkills()` for the service call and the UI does not change.
     ========================================================================= */

  // Words too generic to imply a skill on their own.
  const STOP = new Set(['and','the','of','for','to','in','a','an','skills','skill',
    'basics','advanced','intro','introduction','overview','training','course',
    'video','masterclass','module','part','session','&']);

  function suggestSkills() {
    const tax = window.LMS_SKILL_TAXONOMY || [];
    if (!tax.length || !st.source) { return []; }
    const taken = new Set(st.skills.map(x => x.id));

    const hay = [
      st.title,
      st.descriptionHtml.replace(/<[^>]*>/g, ' '),
      st.source.provider || '',
    ].join(' ').toLowerCase();
    if (!hay.trim()) { return []; }

    const words = new Set(hay.split(/[^a-z0-9+#]+/).filter(w => w.length > 2 && !STOP.has(w)));
    if (!words.size) { return []; }

    return tax
      .filter(sk => !taken.has(sk.id))
      .map(sk => {
        const name = sk.name.toLowerCase();
        // Whole-name hit is the strongest signal by far.
        let score = hay.includes(name) ? 10 : 0;
        const parts = name.split(/[^a-z0-9+#]+/).filter(w => w.length > 2 && !STOP.has(w));
        parts.forEach(w => { if (words.has(w)) { score += 3; } });
        // The category is a weaker hint — it groups skills, it does not name one.
        sk.category.toLowerCase().split(/[^a-z0-9]+/)
          .filter(w => w.length > 3 && !STOP.has(w))
          .forEach(w => { if (words.has(w)) { score += 1; } });
        return { sk, score };
      })
      // A single shared word is not evidence: at >= 3 a video titled "Objection
      // Handling" suggested "Cash Handling Procedures" on the word "handling"
      // alone. >= 6 requires a whole-name hit, or two independent word matches.
      .filter(x => x.score >= 6)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map(x => x.sk);
  }

  function aiSuggestionsHtml() {
    const hits = suggestSkills();
    // No signal, no block. An empty AI panel is noise, and inventing filler here
    // would be worse than silence.
    if (!hits.length) { return ''; }
    return `
      <div class="ai-suggest" id="lapAiSuggest">
        <div class="ai-suggest__head">
          ${I.sparkle}
          <span class="ai-suggest__title">AI Suggested Skills</span>
          <button class="ai-suggest__info" type="button" tabindex="0"
                  data-tooltip="Matched from this video's title and description against the HCM taxonomy. Review before publishing — completions write verified proficiency to the employee profile."
                  aria-label="How these suggestions are made">${I.info}</button>
        </div>
        <div class="ai-suggest__pills">
          ${hits.map(sk => `
            <button class="ai-suggest__pill" data-skill-add="${esc(sk.id)}"
                    data-tooltip="${esc(sk.category)}">${esc(sk.name)}</button>`).join('')}
        </div>
      </div>`;
  }

  /* One builder, both taxonomies. The AI suggestion strip belongs to SKILLS
     only — it proposes skills from the object's own content, and there is no
     competency equivalent behind it. */
  const TAXO_COPY = {
    skill: {
      label: 'Skills', note: 'recommended', setting: 'skills',
      placeholder: 'Search the skill taxonomy…', removeAttr: 'skill-remove',
      chips: 'lapSkillChips',
      info: 'Skills come from the HCM taxonomy — there is no free-text skill. Completing this object contributes to the skills you attach here.',
    },
    competency: {
      label: 'Competencies', note: 'optional', setting: 'competencies',
      placeholder: 'Search the competency taxonomy…', removeAttr: 'comp-remove',
      chips: 'lapCompChips',
      /* Says what it is NOT, because three chip fields in a row (skills,
         competencies, tags) invite the assumption they are one kind of thing.
         A competency is behavioural and does not gate publishing. */
      info: 'Behaviours, from the HCM competency taxonomy — no free text here either. Unlike skills, competencies do not gate publishing.',
    },
  };

  function taxoEditorHtml(kind) {
    const cfg = TAXO[kind];
    const c = TAXO_COPY[kind];
    const chips = (st[cfg.state] || []).map(s =>
      `<span class="sds-pill">${esc(s.name)}
         <button class="lap-skill-x" data-${c.removeAttr}="${esc(s.id)}"
                 aria-label="Remove ${esc(s.name)}">${I.x}</button>
       </span>`).join('');
    return `
      <div class="lap-field" data-setting="${c.setting}">
        <label class="lap-field__label" for="${cfg.input}">
          ${c.label}
          <span class="lap-src" style="letter-spacing:0">${c.note}</span>${infoDot(c.info)}
        </label>
        <div class="sds-pill-group" id="${c.chips}" style="margin-bottom:8px">${chips}</div>
        <div style="position:relative">
          <input class="sds-input" id="${cfg.input}" type="text" autocomplete="off"
                 placeholder="${c.placeholder}" aria-expanded="false"
                 role="combobox" aria-controls="${cfg.list}">
          <div class="lo-add-menu" id="${cfg.list}" hidden
               style="position:absolute;top:calc(100% + 4px);left:0;right:0;max-height:220px;overflow-y:auto"></div>
        </div>
        ${kind === 'skill' ? aiSuggestionsHtml() : ''}
      </div>`;
  }

  const skillEditorHtml = () => taxoEditorHtml('skill');
  const competencyEditorHtml = () => taxoEditorHtml('competency');

  /* DOM-96 · Folder picker. The same field as the assessment editor's, down to the
     classes — two panels filing a record onto a shelf is one component, not two.
     `LMSFolders` is `OBJ-01`'s tree, so a folder made in the panel and a folder
     made in the listing are the same folder. */
  /**
   * The learning-object folder tree.
   *
   * **Not `LMSFolders.rowsFor()`, which is what this used to read.** `DOM-86` is
   * one implementation bound per page to that page's own shelf: on `OBJ-01` it
   * holds object folders, but this panel also runs inside `CRS-03`, where it is
   * bound to COURSE folders. So the picker listed course folders and would have
   * written a `fld_…` id onto a learning object — the wrong id space, silently,
   * because nothing validates a folder id. Same bug `OBJ-05` had.
   *
   * The host says which list it means; the fallback is the object-folder seed.
   */
  /* Every provider the library already names, plus whatever this record carries.
     Derived rather than seeded — the same way `DOM-145` builds its ILT provider
     list — so the field can only offer parties the tenant actually deals with,
     and a record whose provider predates the list still shows its own. */
  function providerOptions() {
    const seen = new Set();
    const lib = window.LMSObjectStore ? LMSObjectStore.all() : (window.LMS_OBJECT_SEED || []);
    lib.forEach(o => { if (o && o.provider) { seen.add(o.provider); } });
    if (st && st.source && st.source.provider) { seen.add(st.source.provider); }
    return [...seen].sort((a, b) => a.localeCompare(b));
  }

  function folderRows() {
    if (st.folders) { return st.folders(); }
    const raw = window.LMS_OBJECT_FOLDERS || [];
    const out = [];
    const walk = parentId => raw
      .filter(f => (f.parentId || null) === parentId)
      .forEach(f => { out.push(f); walk(f.id); });
    walk(null);
    return out;
  }

  /**
   * One dropdown carrying the current folder, not a static name plus a *Change
   * folder* trigger beside it.
   *
   * `DOM-96` split those two on the argument that among mixed content a static
   * value reads as a fact and a separate trigger reads as the way to alter it.
   * Owner call 2026-08-31 overrides it here: the field sits in a column of other
   * editable fields, the split made Folder the only one answering a different kind
   * of question, and "No folder / Change folder" said the current value twice over
   * without ever showing it inside the control that sets it.
   *
   * `GLB-23`, so it is the SDS dropdown with a real indented tree — and it reports
   * through a bubbling `change`, which is why the old open/close/pick handlers,
   * `setFolderOpen` and `fillFolderList` are all gone rather than adapted.
   */
  function folderEditorHtml() {
    return `
      <div class="lap-field" data-setting="folder">
        ${/* CATEGORY, not Folder (owner call 2026-09-09) — the owner's word, and
             the one `CRS-01` has always used for the same tree. The `folderId`
             field and `data-setting="folder"` keep their names: this is what the
             thing is CALLED, not what it is, and renaming the data would break
             every seed and every deep link for a label change. */''}
        <span class="lap-field__label">Category${
          infoDot(`Where this ${typeCfg().noun} sits in the repository. Filing is organisation only — it never changes who can see or reuse the object.`)}</span>
        ${/* ADD ONE FROM HERE (owner call 2026-09-09). Filing a record is where
             you discover the category you need does not exist yet, and the only
             place to make one was the listing's tree panel — which is now
             hidden. `GLB-23` owns the row and the field; this supplies the
             data. At the ROOT: a parent picker inside a dropdown row is a second
             decision in a space that has room for one, and a top-level category
             can be moved afterwards from the listing. */''}
        ${/* MULTI-SELECT (owner call 2026-09-22: *"categories will be a
             multiselect dropdown, use sds multiselect dropdown here"*).
             `GLB-23`'s `multi` variant, so this is the same dropdown with its
             rows ticking instead of closing.

             🚩 THE RECORD HOLDS ONE CATEGORY AND NOW THE FIELD SETS SEVERAL.
             `folderIds` is the new list; `folderId` stays and is written as the
             FIRST of them, because every other reader in the product — the
             Category column, the folder filter and its counts, `GLB-29`'s Move
             to, the delete gate, `CRS-03` — asks an object which ONE category it
             is in. Dropping it would have taken the listing's column out with
             it. So an object is filed where it always was and carries the rest
             alongside; nothing outside this panel reads the rest yet. §12.108. */''}
        ${LMSDropdown.html({
          multi: true,
          values: st.folderIds || [],
          placeholder: 'No category',
          options: folderRows().map(f => ({ value: f.id, label: f.name, depth: f.depth || 0 })),
          attrs: 'data-lap-folder',
          ariaLabel: 'Category',
          create: window.LMSFolders ? {
            label: 'Add category',
            placeholder: 'Category name',
            run: name => LMSFolders.add(name, null),
            failText: 'That name is already used, or the tree is at its depth limit.',
          } : null,
        })}
      </div>`;
  }

  /* SPACE — which access container this object belongs to (owner call
     2026-09-09). Defaulted to the space you created it in and editable here,
     because a record filed in the wrong space is invisible to the people who
     need it and visible to people who should not have it.

     ABOVE Folder, and the info dots say why they are different: a folder is
     filing inside a space, a space is who can reach it at all. Two controls that
     look alike and answer opposite questions is exactly the confusion that
     wording exists to stop.

     Absent when `GLB-32` is not loaded — `OBJ-02` opened standalone still works,
     and a control over a module that is not there would be a dropdown that
     cannot save. */
  /* The record's own id. `st` holds the EDIT state; the record it was opened
     against is `st.existing` — reading `st.id` gave undefined, so the Space field
     showed "No space" for an object that was plainly in one. */
  function recordId() {
    const o = st && st.existing;
    return (o && (o.ref || o.id)) || null;
  }

  /* REUSE — merged in from the standalone Manage access panel (owner call
     2026-09-09: *"merge the settings panel inside the LO edit and the manage
     access settings and build one single panel"*). `DOM-142` is retired by this;
     one object, one settings surface.

     INHERITED BY DEFAULT, per `L5`. The space is the tier above, so an object
     with no reuse of its own shows the space's answer and says where it came
     from; setting one here overrides it, and Reset puts it back. `st.reuse` is
     `null` while inherited rather than a copy of the space's value — a copy would
     freeze what the space said at the moment the object was opened.

     WHO CAN EDIT is still not asked here: that follows the object's own space
     membership, which is what the Space field above sets. */
  function reuseEditorHtml() {
    if (!window.LMSSpaceStore) { return ''; }
    const id = recordId();
    const home = id ? LMSSpaceStore.spaceOf('object', id) : null;
    const fromSpace = LMSSpaceStore.reuseOf(home);
    const own = st.reuse;
    const eff = own || fromSpace;
    const spaceName = home ? home.name : 'its space';

    /* The same sentence the space asks, one level down — "where can THIS OBJECT
       be used" — so an admin who has read one has read both. */
    const COPY = {
      all:      ['Any space', 'Courses and paths anywhere can use it.'],
      selected: ['Only certain spaces',
                 `Courses and paths in ${esc(spaceName)}, and in the spaces you name below.`],
      none:     [`${esc(spaceName)} only`, `Nothing outside ${esc(spaceName)} can use it.`],
    };

    return `
      <div class="lap-field" data-setting="reuse">
        ${/* NO LABEL: the section heading above is the name (2026-09-22). It
             wore `.sp-section` until earlier today, then the panel's ordinary
             label, and now nothing — each step took away a second way of saying
             what the heading says once. */''}
        ${/* 🚩 THE ROW IS ALL THAT IS LEFT OF `GLB-03` HERE. It was built to put
             the control and its tier badge side by side (owner call
             2026-09-09); both badges have since gone — see below — so it now
             wraps one half-width dropdown. Kept rather than unwound because
             `.sp-half` is what holds the control to half the panel's measure,
             and at full width the label and its chevron sit at opposite ends of
             an empty bar. */''}
        <div class="lap-ctrl-row">
          ${/* HALF WIDTH, as in the space panel — three short phrases do not need
               the panel's full measure, and at full width the label and its
               chevron sat at opposite ends of an empty bar. Half also leaves the
               row's other half for the badge. */''}
          <div class="sp-half">${LMSDropdown.html({
            value: eff.mode,
            options: ['all', 'selected', 'none'].map(v => ({ value: v, label: COPY[v][0] })),
            /* No empty row: reuse always has a value — its own or the one it
               inherits — so "Select" would offer to un-answer it. */
            placeholder: false,
            attrs: 'data-lap-reuse',
            ariaLabel: 'Where this object can be used',
          })}</div>
          ${/* 🚩 `GLB-03` IS OFF THIS FIELD ENTIRELY (two owner calls,
               2026-10-28: *"remove this text"* on *Inherited from Sales
               Enablement*, then *"we dont need this as well"* on *Overridden ·
               Reset to Branch Operations*).
               ---------------------------------------------------------------
               The inherited half went first, and that half was easy: inheriting
               is the RESTING state here — `st.reuse` is null until somebody
               overrides — so the badge annotated every record nobody had
               touched, which is the one case that needs no annotation.

               The override half is a real trade and the call is the owner's:
               the badge was the ONLY route back to inheriting, so once an
               object has its own answer it keeps it, and a later change to the
               space's reuse no longer reaches it. What is left is a plain
               dropdown that always shows the EFFECTIVE value — inherited until
               set, its own afterwards — which is what an admin reads it as
               anyway. 🚩 `st.reuse` still stores `null` for inherited rather
               than a copy of the space's value, so an untouched object does
               still follow its space; it is only the trip back that is gone.
               See §12 — a *Same as space* row in the dropdown is where that
               would return if it is ever wanted, since that puts it in the
               control rather than beside it. */''}
        </div>
        ${/* No explanation under the control — see the space panel. */''}
        ${eff.mode === 'selected' ? reuseSpacesHtml(eff, home) : ''}
      </div>`;
  }

  /* The spaces this object is lent to. Its OWN space is never offered — that is
     the one place it can always be used.

     A MULTISELECT, NOT A TYPEAHEAD (owner call 2026-09-22: *"make this a
     multiselect dropdown since users might not know the names of the spaces, so
     multiselect show the spaces names"*). That is the whole argument and it is
     the right one: a search box answers "which of these do you mean" and is the
     wrong control for "which of these are there" — it shows nothing until you
     can already name something, and a tenant has a handful of spaces. `GLB-23`'s
     `multi` variant lists them all and ticks the ones that are picked. */
  function reuseSpacesHtml(eff, home) {
    const picked = (eff.spaceIds || []).filter(x => !home || x !== home.id);
    const offer = LMSSpaceStore.all().filter(sp => !home || sp.id !== home.id);
    return `
      <div class="sp-reuse-pick">
        ${LMSDropdown.html({
          multi: true,
          values: picked,
          placeholder: 'Choose spaces',
          options: offer.map(sp => ({ value: sp.id, label: sp.name })),
          attrs: 'data-lap-reuse-spaces',
          ariaLabel: 'Spaces this object can be used in',
        })}
      </div>
      <div data-lap-reuse-chips>${reuseChipsHtml(picked)}</div>`;
  }

  /* 🚩 THE PILLS UNDER THE PICKER ARE GONE; ONLY THE EMPTY WARNING IS LEFT
     (owner call 2026-10-05: *"this is not needed since it is already shown
     inside the field"*).
     -------------------------------------------------------------------------
     They were added on 2026-09-09 with a real argument: *the list says what
     there IS to pick, the chips say what is picked without opening anything*.
     That argument died on 2026-09-30, when `GLB-23`'s multi variant started
     drawing the SELECTION AS CHIPS IN ITS OWN TRIGGER — exactly to answer the
     second question — and nobody came back here to remove the row that had been
     answering it. Two sets of dismissable chips for one set of spaces, stacked,
     each with its own × doing the same thing.

     The EMPTY case stays, because it is not a chip list: *name at least one
     space, or this is the same as Not reusable* is a warning about a selection
     that says nothing, and an empty trigger cannot carry it. `patchReusePick`
     still repaints through here, so the warning appears and disappears with the
     ticks rather than on the next full render. */
  function reuseChipsHtml(picked) {
    if (!picked.length) {
      return `<p class="fs-warn">Name at least one space, or this is the
        same as <em>Not reusable</em>.</p>`;
    }
    return '';
  }

  /* WHY THIS EXISTS, and it is a rule rather than a workaround (owner-reported
     2026-09-22: *"every time I select an item, the dropdown closes"*).
     -------------------------------------------------------------------------
     `GLB-23`'s multi variant fires `change` DURING an interaction rather than at
     the end of one — that is what makes it a multi-select. So a host that
     repaints on `change`, which is the right thing for every single-select on
     this panel, tears down the control the user is still using: the wrapper is
     replaced, the portalled list goes with it, and it reads as a dropdown that
     closes on every pick. Category was fine because its handler only writes
     state; this one called `renderSettingsPane()`.

     So the one thing that actually depends on the picked set is patched in
     place instead. It is small, and it does not contain the dropdown.

     🚩 IT USED TO PATCH TWO THINGS. The second was the tier badge, flipped to
     *Overridden* because any pick IS one. `GLB-03` came off this field
     entirely on 2026-10-28 (see `reuseEditorHtml`), so there is no badge to
     flip and no `spaceName` to flip it with — the parameter went with the
     branch rather than being left as an argument nobody reads. */
  function patchReusePick(picked) {
    const root = dom.setBody && dom.setBody.querySelector('[data-setting="reuse"]');
    if (!root) { return; }
    const chips = root.querySelector('[data-lap-reuse-chips]');
    if (chips) { chips.innerHTML = reuseChipsHtml(picked); }
  }

  /**
   * Space — READ-ONLY, in both modes (owner call 2026-10-21: *"make the space
   * non editable here, user can move it to a different space using 'move to'
   * option in the LO table"*).
   *
   * It was a `GLB-23` dropdown that wrote through `GLB-32.place` on pick. The
   * call makes membership a MOVE rather than a field edit, which is the same
   * reading Provider already had on this panel — a fact about the record that
   * stops being a choice once the record exists — and it leaves one way to
   * change a space instead of two. Two controls for one piece of state is how
   * the move dialog's confirmation and this field's silent write end up
   * disagreeing about what just happened.
   *
   * 🚩 LOCKED WHILE CREATING TOO, which Provider is not, and that is deliberate:
   * a record created inside a space is placed there by the store itself
   * (`lms-object-store.js`, on `isNew`), so during creation this field is
   * REPORTING the context rather than offering a choice — the admin already
   * said which space by being in it.
   *
   * 🚩 THE COST, worth knowing rather than discovering: an object created from
   * the library ROOT (no `?space=`) is created with no space, and this field can
   * no longer give it one. It reads *No space* until the admin moves it from
   * `OBJ-01`, which is exactly the route the call names — but it is one extra
   * step for that one path. The dot says where to go so it is not a dead end.
   */
  function spaceEditorHtml() {
    if (!window.LMSSpaceStore) { return ''; }
    const id = recordId();
    /* 🚩 WHILE CREATING, READ THE SPACE THE RECORD IS ABOUT TO LAND IN, not the
       one it is already in — there isn't one yet. `lms-object-store.js` places
       a new record into `LMSSpaceStore.currentId()` on save, so that is the
       truthful answer to "which space is this in", and falling through to the
       `spaceOf` lookup made the field read *No space* on an object being
       created INSIDE a space that was about to hold it. A read-only field has
       only one job and that was it. */
    const held = id ? LMSSpaceStore.spaceOf('object', id) : LMSSpaceStore.current();
    return `
      <div class="lap-field" data-setting="space">
        <span class="lap-field__label">Space${
          infoDot('Which content space this belongs to — it decides WHO can reach it. Set by the space the object was created in; change it with Move to on the Learning objects list.')}</span>
        <span class="lap-fixed">${
          esc(held ? held.name : 'No space')}</span>
      </div>`;
  }

  /* The one place the three `sourceKind` values get their words, so the panel
     and `OBJ-01`'s Hosting facet cannot drift apart. `null` is the pending
     object — a record exists, nothing has been attached to it yet — and it says
     so rather than guessing `Uploaded file` the way the `|| 'file'` default in
     `hydrate` does for a record that HAS content. */
  const SOURCE_KIND_LABEL = {
    file: 'Uploaded file',
    url: 'External link',
    authored: 'Authored here',
  };
  function sourceKindLabel(kind) {
    return SOURCE_KIND_LABEL[kind] || 'Set when you add content';
  }

  function renderDetails() {
    /* NO EMPTY STATE ANY MORE, and this is a consequence rather than a choice.
       -----------------------------------------------------------------------
       It used to return "Attach a video to see its details / format, resolution
       and duration are read from the file" whenever `phase === 'empty'`. That was
       honest while the pane's main content WAS the read-from-file table — but
       those rows came out on 2026-09-08, so what is left here is provider,
       folder, skills, competencies and tags, and not one of them needs a source
       to exist. Gating them behind an attachment meant a brand-new object created
       inside a course opened its drawer onto an empty state and could not be
       given the skill that `canPublish` requires.

       Found by testing the pending-object case, which is the only route that
       reaches this pane before a source exists. */

    if (st.detailPhase === 'fetching') {
      return `<div class="lap-fetching">
                <div class="lap-fetching__head"><span class="lap-spinner"></span> Fetching details…</div>
                ${[62, 40, 74, 52, 46, 66].map(w =>
                  `<div style="display:grid;grid-template-columns:150px 1fr;gap:10px 16px;align-items:center">
                     <div class="lap-skel" style="width:${w}%"></div>
                     <div class="lap-skel" style="width:${Math.min(90, w + 22)}%"></div>
                   </div>`).join('')}
              </div>`;
    }

    /* `s` is all that is left. `m` (the metadata), `set` (the settings) and `cfg`
       were read only by the two read-only blocks that came out — see the note at
       the end of this function.

       `|| {}` because there may be NO SOURCE: with the empty state gone, this
       pane renders for an object that has not been given a file yet, and the one
       thing here that reads the source is the provider field's prefill. It
       crashed on `s.provider` the first time a pending object opened its
       drawer — an early return had been standing in for a null check. */
    const s = st.source || {};

    return `
      ${/* THREE SECTIONS, NAMED IN THE PRODUCT'S OWN REGISTER (owner call
           2026-09-22: *"is there a way to subgroup these to reduce cognitive
           load"*, then *"I don't want the left navigator here, just divide them
           with headings"*).
           ---------------------------------------------------------------------
           Seven controls in one flat list, and this was the only record-settings
           surface in the product WITHOUT sections: `DOM-146` has Identification ·
           Scoring · Attempts · Delivery · Result display · Evaluation, and
           `CRS-03`'s course settings have Identification · Classification ·
           Duration and access and eight more. So the register already existed and
           nothing here is invented — **Identification** and **Classification** are
           the exact words the other two use for these pairs, and **Delivery** is
           what both `DOM-146` and `ILT-02` call what the learner actually gets.

           HEADINGS, NOT A NAV. `GLB-26`'s `nav: 'side'` is how `DOM-146` and the
           session panel do it, and it is wrong at this size for the reason
           `ILT-02`'s event panel already recorded: a map is a way of finding a
           section you cannot see, and all three of these are on screen at once.

           Identification also earns its place beyond tidiness — it is the two
           LOCKED fields, and they were the top-left pair of the grid, which is
           the most prominent slot in the panel given to the only things the
           admin cannot act on. Named as a group, the lock is the section's
           property rather than a surprise on each row. */''}
      <div class="lap-sec">
        <p class="lap-sec__title">Identification</p>
        ${/* No Title field here. It is the name at the top of the editor now
             (owner call 2026-09-08) — see `nameFieldHtml`. Two inputs bound to
             `st.title`, one of them off-screen in a panel, is how the value the
             admin can see and the value they last typed end up different. */''}
        ${/* TWO COLUMNS for the short fields (owner call 2026-09-09). Each holds
             one value, and at the panel's 760px a full-width row for a dropdown
             reading "Privacy" is mostly empty. Anything that GROWS — languages,
             chips, stacked rows — stays full width below, because a growing
             field in a 2-up drags its neighbour's baseline every time something
             is added. */''}
        <div class="lap-grid-2">
          ${/* FIRST, because it is what the record IS. Read-only for every type
               — an id nobody can edit belongs at the top of the facts, not
               buried under the ones they can. */''}
          <div class="lap-field" data-setting="code">
            <span class="lap-field__label">Object code${
              infoDot('System-issued and fixed. Quote it when raising anything about this object.')}</span>
            <span class="lap-fixed">${
              esc(st.code || objectCode(recordId()) || 'Issued when you save')}</span>
          </div>
          ${/* PROVIDER — one word (owner call 2026-09-22: *"remove '/content
               source' from the title"*). The slash was doing a gloss's job in a
               label's place, and the info dot below already says what it means.

               A DROPDOWN, AND EDITABLE ONLY WHILE CREATING (same call). Both
               halves follow from what the field is: a provider is a party the
               tenant already deals with, not a string — free text is how the
               same partner ends up in the library as three spellings — and it is
               a fact about where the content CAME FROM, which stops being a
               choice the moment the object exists. Changing it on an object
               already in courses would rewrite its provenance, and that is a
               different action (re-source it) rather than a field edit.

               The list is what the library already uses, derived the same way
               `DOM-145` derives an ILT's providers — no seed of its own, and
               nothing invented. Creating from the row covers the first object
               from a new partner. */''}
          <div class="lap-field" data-setting="provider">
            <span class="lap-field__label">Provider${
              infoDot(st.mode === 'edit'
                ? 'Where this content came from. Set when the object was created and fixed afterwards — re-sourcing an object is a different action from editing it.'
                : 'Who supplied this content. Prefilled from the source; change it if the content is licensed from someone else.')}</span>
            ${st.mode === 'edit'
              ? `<span class="lap-fixed">${
                  esc(s.provider || 'Not set')}</span>`
              : LMSDropdown.html({
                  value: s.provider || '',
                  placeholder: 'No provider',
                  options: providerOptions().map(n => ({ value: n, label: n })),
                  attrs: 'data-lap-provider',
                  ariaLabel: 'Provider',
                  create: {
                    label: 'Add provider',
                    placeholder: 'Provider name',
                    /* The value IS the name here — providers have no records of
                       their own, so `run` hands back the pair `GLB-23` expects
                       with the name in both halves. */
                    run: name => ({ id: name, name }),
                  },
                })}
          </div>
          ${/* SOURCE — HOW the content got here, never a choice (owner call
               2026-10-28). It sits with Object code rather than with Provider's
               neighbours because the two answer different questions and the
               difference is the reason both exist: Provider is WHO supplied the
               content, Source is HOW it entered the product. A PDF bought from
               an external partner is `Internal L&D`-provided by nobody and
               `Uploaded file` all the same.

               DERIVED, NEVER STORED. `sourceKind` is already written by every
               route that takes content in — the uploader, the URL field, the
               authored types, `OBJ-05`'s package import and `DOM-129`'s bulk
               upload — so reading it is the only way the field cannot disagree
               with what actually happened. A stored copy would be a second
               answer to a question the record already answers.

               THE WORDS ARE THE LIST'S. `OBJ-01`'s Hosting facet labels these
               three values *Uploaded file · External link · Authored here*, so
               an admin who filtered by one reads the same phrase on the record.
               Three is the whole vocabulary because `sourceKind` has three
               values — bulk upload and SCORM import both write `file`, and
               inventing a fourth label for them here would claim a distinction
               the store does not make. */''}
          <div class="lap-field" data-setting="sourceKind">
            <span class="lap-field__label">Source${
              infoDot('How this content got into the library — uploaded, linked from elsewhere, or written here. Derived from the way it was added; it changes only if the content is replaced.')}</span>
            <span class="lap-fixed">${esc(sourceKindLabel(s.kind))}</span>
          </div>
        </div>
      </div>

      <div class="lap-sec">
        <p class="lap-sec__title">Classification</p>
        <div class="lap-grid-2">
          ${/* WHERE IT LIVES — and the two answer different questions, which is
               why they sit together rather than one being a sub-setting of the
               other: a SPACE decides who can reach the object at all, a CATEGORY
               is filing inside one. Their info dots have said exactly that since
               2026-09-09. */''}
          ${spaceEditorHtml()}
          ${withPrev(folderEditorHtml(), 'folderIds')}
        </div>
      </div>

      <div class="lap-sec">
        <p class="lap-sec__title">Delivery</p>
        <div class="lap-grid-2">
          ${/* DURATION, FOR EVERY TYPE (owner call 2026-09-21: *"add a duration
               parameter for all types of LOs in settings just below the
               category, auto computed from the uploaded object but can be
               overridden"*).
               ---------------------------------------------------------------
               It was on the per-type `settings` list, which meant six types had
               it and four did not — SCORM among them, whose seeded records
               carry a duration anyway (§12.15). Duration is a fact about the
               RECORD, like its space and its category: every object takes some
               amount of a learner's time, and the figure is what CPD and
               transcript reporting read. So it moves here, where languages went
               on 2026-09-09 and for the same reason, and comes off every type
               list — two inputs bound to one value is how the number you can see
               and the number last typed end up different. */''}
          ${withPrev(SETTING_FIELDS.duration(), 'durationMinutes')}
        </div>
        ${/* LANGUAGES sits here, in the library-details pane, not with the
             type-specific settings (owner call 2026-09-09). It is a fact about
             the RECORD — which versions of this content exist — in the same
             family as its space and its category, rather than a fact about how
             this one file behaves like autoplay or launch mode. Being here also
             means every object type gets it: a language equivalent is as real
             for a PDF as for a video, and the type lists it used to live on did
             not all include it. */''}
        ${withPrev(SETTING_FIELDS.languages(), 'languages')}
        ${/* HIDDEN, behind one named switch (owner call 2026-09-09) — same shape
             as `OBJ-01`'s `SHOW_FOLDERS`, and hidden rather than deleted for the
             same reason: `skillEditorHtml`, `competencyEditorHtml`, the typeahead
             over `DOM-127`'s taxonomy, the proficiency cards and everything that
             reads `st.skills` are untouched. Flip this and the fields come back
             exactly as they were.

             🚩 The CONSEQUENCE is bigger than the fields. `L2` makes the skill
             taxonomy the moat and says every object tags to it; with no control
             here, an object can only be tagged from somewhere else, and nothing
             else currently tags one. This follows 2026-09-09's removal of the
             skills-before-publish gate rather than contradicting it — but where
             that left tagging OPTIONAL, this leaves it UNREACHABLE. §12.95. */''}
        ${SHOW_LO_TAXONOMY ? `
          ${withPrev(skillEditorHtml(), 'skills')}
          ${competencyEditorHtml()}` : ''}

        ${/* LAUNCH MODE — SCORM and iFrame Embed only (owner call 2026-10-13:
             *"...we had this before"*, which is the part worth answering).
             -----------------------------------------------------------------
             It was NOT deleted; it was orphaned. `showAs` has been on `scorm`'s
             per-type `settings` list since the panel was built, with its radios,
             its window-size pair and its handlers all intact — but that list is
             only ever rendered by `renderSettings()`, which runs in the COURSE
             context and has been behind `SHOW_COURSE_SCOPE = false` since
             2026-10-05 (§12.172). So the control existed, worked, saved, and
             appeared on no surface at all.

             🚩 IT BELONGS IN THE OBJECT SCOPE, which is why putting it back here
             is a fix rather than a reversal of that call. The 10-05 call moved
             COURSE-LINKED settings up to the course — decisions a placement owns.
             Launch mode is not one: a SCORM package asks for the same window
             wherever it is used, the size comes from its own manifest, and an
             embed that refuses to be framed refuses in every course. It sits with
             duration and languages, which moved here for exactly this reason.

             IN DELIVERY, NOT A SECTION OF ITS OWN. *Delivery* is already this
             panel's word for what the learner actually gets, and a fifth heading
             over one control would be the heading-over-a-pair-of-switches the
             09-22 call took out. Full width, below the grid, because the radio
             group plus two number fields is the tallest thing in here. */''}
        ${hasLaunchMode(st.type) ? withPrev(SETTING_FIELDS.showAs(), 'showAs') : ''}
        ${/* MOBILE PLAYABLE, directly under Launch mode (owner call 2026-10-13).
             The two are one subject read in order — WHERE this opens, then
             WHETHER it works where the learner is — and they are on the same two
             types for the same underlying reason (see `hasDeviceDeclaration`).
             Last in Delivery because it is the only row here about the learner's
             device rather than about the content. */''}
        ${hasDeviceDeclaration(st.type) ? withPrev(SETTING_FIELDS.mobilePlayable(), 'mobilePlayable') : ''}
      </div>

        ${/* NO TAGS FIELD (owner call 2026-09-22: *"remove tags from here"*). The
             editor keeps `st.tags` and `buildRecord` keeps writing them, so a
             record that already carries tags does not lose them on the next save
             — the FIELD is gone, not the data. `tagEditorHtml` goes with it;
             leaving a renderer with no call site is how a removed field comes
             back by accident. 🚩 Nothing sets a tag anywhere now, which is the
             same shape as §12.95's skills note: the value is still read (search,
             `CRS-03`'s topic suggestions) and is no longer writable. */''}
        ${/* LAST (owner call 2026-09-09). Everything above describes what the
             object IS — where it lives, what it is filed under, what languages it
             exists in, how it is tagged. This is the only field about what may
             happen to it elsewhere, and it is the one an admin sets once and
             leaves. It also carries the most copy, so in the middle of the pane
             it broke the run of short fields either side of it. */''}
      <div class="lap-sec">
        ${/* **AVAILABILITY** (owner call 2026-09-22: *"maybe add a header like
             'Shareability' or a better alternative"*).
             ---------------------------------------------------------------
             Not *Shareability*: **Share** already means something else on this
             record — `GLB-31`'s row action copies the object's LINK — and two
             controls a menu apart meaning different things by one word is the
             collision worth avoiding. Not *Access* either, for the same reason
             one level down: in this product a SPACE decides who can reach the
             object, and Classification above already holds that. Availability is
             the enterprise register's word for *where and when this may be
             used*, it reads as a property of the record rather than an action,
             and it collides with neither. 🚩 *Reuse* is the model's own word
             (`GLB-32.reuseOf`, `st.reuse`) and would also do; one string.

             The field's own label goes with the heading. "Availability" over
             "Where this object can be used" is the same sentence twice, which is
             what the other three sections avoid by having the heading BE the
             name. The info dot moves up with it. */''}
        <p class="lap-sec__title">Availability${
          infoDot('Which spaces may build with this object. It follows its own space until you set it here.')}</p>
        ${reuseEditorHtml()}
      </div>

      ${/* GONE (owner call 2026-09-08): "Read from the file" and the
             configured-elsewhere block below it.
             ---------------------------------------------------------------
             Two read-only blocks under the fields, and neither survived the move
             to a page. **Read from the file** printed Type, Source, File size,
             Resolution, Detected duration, Version and Views — but the page's
             media bar already names the file, its size and its duration right
             under the stage, and version and view counts belong to the record
             rather than to a form. It was a facts table competing with the facts
             already on screen.

             **Set where this is used** / **Configured in Settings** printed the
             settings a second time, read-only, with a pencil that jumped to the
             tab holding the real field. That existed because the panel's tabs
             were far apart; the drawer now puts Details and Settings one tab
             switch from each other, so a duplicate list whose only job was to
             point at the other tab is a list pointing at what is beside it.

             What went with them: `readRows`, `settingRows`, `detailRow`'s jump
             affordance and `jumpToSetting`/`jumpFlash`. Kept `detailRow` itself —
             `renderSettings` still uses it. 🚩 §12.54 recorded that Details
             "still PRINTS these values" as the reason Settings could be
             course-only; that reasoning is now void and the gap is reopened. */''}`;
  }

  /* =========================================================================
     Settings pane — video, from the settings sheet
     ========================================================================= */




  /* One entry per row the settings sheet puts in scope. A type lists only what
     its own column allows, in that order — so nothing is present-and-disabled,
     and adding a type is a registry row rather than a branch in here. */
  /**
   * Where the duration figure came from, and what it feeds.
   *
   * Four branches, and which one applies depends on the type and on what the
   * browser managed to read — so unlike the other tooltips this text CHANGES. It
   * is still a tooltip (owner call 2026-08-31) because every branch says the same
   * kind of thing: the provenance of a number that is already in the field. That
   * is not feedback about something the admin just did, which is the line the
   * remaining inline hints sit on the other side of.
   *
   * Recomputed on every render, so a duration that arrives late — or an estimate
   * that moves as a page is written — is current in the dot.
   */
  function durationHint() {
    if (typeCfg().stage === 'blocks') {
      const words = countWords(LMSPageComposer.textOf(st.pageBlocks));
      return words
        ? `Estimated from ${words} word${words === 1 ? '' : 's'} across the sections at 200 words a minute. Type over it to fix the figure — the estimate then stops.`
        : 'Fills in from the word count as you build the page.';
    }
    if (typeCfg().stage === 'richtext') {
      const words = countWords(String(st.contentHtml).replace(/<[^>]*>/g, ' '));
      return words
        ? `Estimated from ${words} word${words === 1 ? '' : 's'} at 200 words a minute. Type over it to fix the figure — the estimate then stops.`
        : 'Fills in from the word count as you write the page.';
    }
    if (st.meta && st.meta.durationSeconds != null) {
      return `Prefilled from the media (${fmtClock(st.meta.durationSeconds)}). Feeds CPD and transcript reporting.`;
    }
    return typeCfg().readsMetadata
      ? 'Could not be read from this source — enter it so CPD and transcript reporting are correct.'
      : 'An estimate: reading pace cannot be measured, and this is the figure CPD reporting uses.';
  }

  /* One line under the field. Three states and they are genuinely different:
     the figure came from the file, the figure was typed over one that came from
     the file, or nothing could be read and it is the admin's to supply. */
  function durationNoteHtml() {
    /* ONE STATE LEFT, and only where it says something the field cannot (owner
       calls 2026-09-21: *"remove this text"*, then *"we don't need this
       overridden text as well"*).
       ------------------------------------------------------------------------
       Both deletions were right for the same reason. "Nothing to read it from"
       under an empty box is the field restating itself, and the info dot
       already carries the why. "Overridden — the file reads 3 min" fires even
       when the typed number MATCHES the computed one, because touching the
       field is what sets the flag — so it announced a conflict that usually is
       not one, and offered a Reset that usually changes nothing. Retyping the
       figure is the same gesture that link was, so the link went with it.

       What stays is the one line the number cannot say for itself: that nobody
       typed it. */
    return (!st.durationTouched && computedDuration() != null)
      ? `<p class="lap-field__hint">Read from the ${esc(typeCfg().noun)}.</p>`
      : '';
  }

  /* What the SOURCE says, independent of what is in the box. Media carries it;
     a page is estimated from its words; everything else has nothing to offer. */
  function computedDuration() {
    if (st.meta && st.meta.durationSeconds != null) {
      return Math.max(1, Math.round(st.meta.durationSeconds / 60));
    }
    if (typeCfg().stage === 'richtext') {
      const words = countWords(String(st.contentHtml || '').replace(/<[^>]*>/g, ' '));
      return words ? readingMinutes(words) : null;
    }
    if (typeCfg().stage === 'blocks' && window.LMSPageComposer) {
      const words = countWords(LMSPageComposer.textOf(st.pageBlocks));
      return words ? readingMinutes(words) : null;
    }
    return null;
  }

  const SETTING_FIELDS = {
    /* HIDE THIS OBJECT IN THIS COURSE (owner call 2026-09-24: *"every object will
       have on course level setting to 'hide this object in this course', by
       default toggled off"*) — which is §12.105 answered, and answered the way it
       said it would come back if it did: *one control, not a section of one.*
       -----------------------------------------------------------------------
       It was cut on 2026-09-21 as a second way to do what removing the row from
       the outline already does. The difference, and the reason it is back, is
       that removing the row DELETES the placement — its overrides, its position,
       the fact that this course ever had it — where hiding keeps all of that and
       stops showing it. That is what you want for content that is out of season,
       under revision, or held for a later cohort.

       **STORED AS `showInCourse`, SHOWN AS "hide".** The field has been on the
       record since before the control was cut and is still written on save, so
       inverting the STORAGE would mean rewriting every record that has one to
       mean the opposite — the inversion lives here, in one place, where it can be
       read. Default off IS `showInCourse: true`, which is what `blank()` already
       sets: an object added to a course shows in it. */
    hideInCourse: () => `
      <div class="lap-field" data-setting="hideInCourse">
        <div class="lap-toggle-row">
          ${/* Switch first — platform pattern, see `.lap-toggle-row`. */''}
          <button class="sds-toggle" role="switch" data-toggle-inv="showInCourse"
                  aria-checked="${!st.settings.showInCourse}"
                  aria-label="Hide this object in this course"></button>
          <div>
            <span class="lap-field__label">Hide this object in this course${
              infoDot('The placement stays — its position and any course-local edits are kept — '
                    + 'but learners do not see it. Removing the row from the outline is how you '
                    + 'take it out for good.')}</span>
          </div>
        </div>
      </div>`,
    autoplay: () => `
      <div class="lap-field" data-setting="autoplay">
        <div class="lap-toggle-row">
          ${/* Switch first — platform pattern, see `.lap-toggle-row`. */''}
          <button class="sds-toggle" role="switch" data-toggle="autoplay"
                  aria-checked="${st.settings.autoplay}" aria-label="Autoplay"></button>
          <div>
            <span class="lap-field__label">Autoplay${
              infoDot(`Starts the ${typeCfg().noun} when the learner opens it.`)}</span>
          </div>
        </div>
      </div>`,

    launchFixed: () => `
      <div class="lap-field" data-setting="launch">
        <span class="lap-field__label">Launch mode</span>
        <span class="lap-fixed">Inline — fixed for v1</span>
      </div>`,

    /* Sheet: an in-app inline viewer, explicitly not download-only. */
    launchInlineFixed: () => `
      <div class="lap-field" data-setting="launch">
        <span class="lap-field__label">Consumption${
          infoDot('Rendered through the controlled player, the way Recruitment shows a résumé.')}</span>
        <span class="lap-fixed">In-app viewer — download disabled</span>
      </div>`,

    dimensionsFixed: () => `
      <div class="lap-field" data-setting="dimensions">
        <span class="lap-field__label">Player dimensions</span>
        <span class="lap-fixed">Automatic — fits the container</span>
      </div>`,

    /* Not the SCORM pop-up/embedded choice: an iFrame Embed is embedded by
       definition, so offering "opens in a new tab" would contradict the type. */
    launchEmbedFixed: () => `
      <div class="lap-field" data-setting="launch">
        <span class="lap-field__label">Launch mode${
          infoDot('Inherent to the type — an embed is framed, never launched out. The source strip above the frame carries the link for anyone who needs it.')}</span>
        <span class="lap-fixed">Embedded — framed inline in the page</span>
      </div>`,

    /* The one real setting the sheet gives SCORM/xAPI: "Defaults to New tab
       (Pop-up); changeable to inline (Embedded) at LO level. No global setting" —
       so this carries no inheritance indicator, unlike settings under L5. */
    /* 🚩 *LAUNCH MODE*, NOT *SHOW AS* (2026-10-13). The settings sheet's column
       is *Show as*, and that is where the KEY comes from and why it stays — but
       the product has called this *Launch mode* on three locked rows
       (`launchFixed`, `launchInlineFixed`, `launchEmbedFixed`) since the panel
       was built, and the owner asks for it by that name. One concept wearing two
       labels a scroll apart is the thing the glossary exists to stop; the
       sheet's column name is not a user-facing string. `SETTING_SECTION` already
       grouped it under *Launch*, so this is the field agreeing with its own
       section.
       -------------------------------------------------------------------------
       EMBEDDED LEADS NOW. It was pop-up first, from the sheet's *Defaults to New
       tab*, and the default per type is what carries that (see `showAsDefault`) —
       the ORDER is a separate statement and it was making the more disruptive
       choice look like the recommended one. An embed plays in place; a new window
       is the exception you reach for when a package demands it. */
    showAs: () => `
      <div class="lap-field" data-setting="showAs">
        <span class="lap-field__label">Launch mode${
          infoDot('How this opens for a learner. Set per object — there is no global default for this.')}</span>
        <div class="csp-radio-group">
          ${[['embedded', 'Embedded — plays inline in the page'],
             ['popup', 'New window — opens in a separate browser window']].map(([v, label]) => `
            <label class="csp-radio-row">
              <span class="csp-radio-input${st.settings.showAs === v ? ' is-selected' : ''}">
                <span class="csp-radio-dot"></span>
              </span>
              <input type="radio" name="lapShowAs" value="${v}" class="sds-sr-only"
                     ${st.settings.showAs === v ? 'checked' : ''}>
              <span class="csp-radio-label">${label}</span>
            </label>`).join('')}
        </div>
        ${/* THE WINDOW'S SIZE, ONLY WHEN THERE IS A WINDOW (owner call
             2026-09-21: *"when popup is selected, show the field to select the
             width and height of the popup window"*). Embedded has no size to
             set — it fits whatever holds it, which is what the locked
             "Automatic" row used to say in a Playback section of its own. The
             pair renders inside Launch because it is part of the same decision:
             choosing pop-up is choosing a window, and a window has dimensions. */''}
        ${st.settings.showAs === 'popup' ? `
          <div class="lap-grid-2 lap-popup-size">
            <div class="lap-field" data-setting="popupWidth">
              <label class="lap-field__label" for="lapPopupW">Window width</label>
              <div class="lap-field__row">
                ${unitField(`<input class="sds-field-unit__input" id="lapPopupW" type="number" min="320" step="10"
                       value="${st.settings.popupWidth ?? ''}" placeholder="${POPUP_DEFAULT.w}">`, 'px')}
              </div>
            </div>
            <div class="lap-field" data-setting="popupHeight">
              <label class="lap-field__label" for="lapPopupH">Window height</label>
              <div class="lap-field__row">
                ${unitField(`<input class="sds-field-unit__input" id="lapPopupH" type="number" min="240" step="10"
                       value="${st.settings.popupHeight ?? ''}" placeholder="${POPUP_DEFAULT.h}">`, 'px')}
              </div>
            </div>
          </div>
          <p class="lap-field__hint">Left empty, the window opens at ${POPUP_DEFAULT.w} × ${POPUP_DEFAULT.h}.
            A package that sets its own size in its manifest wins either way.</p>` : ''}
        ${/* 🚩 WHY AN EMBED GETS THE CHOICE AT ALL (owner call 2026-10-13: *"for
             scorm and iframe embed type of objects add the launch mode"*).
             -----------------------------------------------------------------
             §12.16 reasoned that *an iFrame Embed is embedded by definition, so
             offering "opens in a new tab" would contradict the type* — which is
             true of the WORD and not of the content behind it. What is framed is
             a third-party application, and plenty of them refuse to be framed at
             all (`X-Frame-Options`, `frame-ancestors`) or need more room than a
             course page can give. A new window is the only answer to either, and
             the old locked row left an admin with a blank frame and no setting to
             change. The type names how the content ARRIVES; this names where it
             opens, and they are not the same question. */''}
      </div>`,

    /* AUTO, UNTIL SOMEONE SAYS OTHERWISE. The number is read from the file
       where the browser can read one — a video and an audio track carry their
       own duration, and a page is estimated from its word count — and typing
       over it sets `durationTouched`, which stops the estimate from ever
       overwriting the typed figure again. The note under the field says which
       of the two you are looking at, because "45" with no provenance is a
       number nobody can audit; where it has been overridden and a computed
       value still exists, Reset puts the computed one back. */
    /* ---- The player's two settings ---------------------------------------
       There were six here until 2026-09-22. The four that went were `.lap-fixed`
       locked rows — playback speed, captions, download protection, adaptive
       streaming — stating what the player does rather than offering anything to
       set. Locked rows are the right treatment for a decision made elsewhere and
       the wrong CONTENT for a settings panel when there are four of them in a
       row: the group read as a specification sheet with two switches buried in
       it. See the type lists above. */

    /* THE ONE CONTROL IN THE GROUP, and the owner's parenthesis is its whole
       reason: *"admin may restrict for compliance"*. Off means the learner
       cannot skip ahead, which is what makes an attestation worth anything. */
    seek: () => `
      <div class="lap-field" data-setting="seek">
        <div class="lap-toggle-row">
          ${/* Switch first — platform pattern, see `.lap-toggle-row`. */''}
          <button class="sds-toggle" role="switch" data-toggle="allowSeek"
                  aria-checked="${st.settings.allowSeek !== false}" aria-label="Seek and fast-forward"></button>
          <div>
            <span class="lap-field__label">Seek and fast-forward${
              infoDot('Turn it off for compliance content, so a learner cannot skip to the end. Rewinding goes with it.')}</span>
          </div>
        </div>
      </div>`,

    /* MOBILE PLAYABLE (owner call 2026-10-13: *"add 'Mobile playable' as a toggle
       on off to scorm and iframe embed as well"*).
       -------------------------------------------------------------------------
       It is a DECLARATION, not a capability test, and the copy has to say so or
       the toggle reads as a switch that makes the content work on a phone. The
       LMS cannot know: a SCORM package is a zip of someone else's HTML and an
       iFrame Embed is someone else's application entirely, so whether either
       survives a 390px viewport is a fact about the content that only the person
       who made or bought it can state. What the switch actually controls is what
       a learner on a phone is TOLD — offered the content, or told to come back
       on a desktop — and being told up front beats a package that loads into an
       unusable 1024px canvas nobody can scroll out of.

       ON BY DEFAULT, which is `allowSeek`'s rule and for the same reason: the
       permissive answer is the common one, and modern authoring tools (Storyline,
       Rise, Captivate) publish responsive output as standard. The admin turns it
       off for the legacy package they know is fixed-width — a deliberate act
       about a specific file — rather than every object starting closed and nobody
       noticing until a learner complains.

       🚩 WHY ONLY THESE TWO TYPES. Everything else in the library is rendered by
       OUR player — a video, an audio track, a PDF through `DOM-87`, an authored
       page — and those are responsive because we made them so; a toggle there
       would be asking the admin to vouch for our own component. These two are
       the types where the LMS hands off, which is exactly the property that gives
       them a launch mode as well. */
    mobilePlayable: () => `
      <div class="lap-field" data-setting="mobilePlayable">
        <div class="lap-toggle-row">
          ${/* Switch first — platform pattern, see `.lap-toggle-row`. */''}
          <button class="sds-toggle" role="switch" data-toggle="mobilePlayable"
                  aria-checked="${st.settings.mobilePlayable !== false}" aria-label="Mobile playable"></button>
          <div>
            <span class="lap-field__label">Mobile playable${
              infoDot('Whether this content works on a phone or tablet. It is something you tell us, not something we can detect — a package is someone else\u2019s HTML. Off, learners on a small screen are told to open it on a desktop instead of being dropped into something they cannot use.')}</span>
          </div>
        </div>
      </div>`,

    /* MUTED, and the word is load-bearing: every browser blocks audible
       autoplay, so an unmuted one is a promise the page cannot keep. */
    mutedAutoplay: () => `
      <div class="lap-field" data-setting="autoplay">
        <div class="lap-toggle-row">
          ${/* Switch first — platform pattern, see `.lap-toggle-row`. */''}
          <button class="sds-toggle" role="switch" data-toggle="autoplay"
                  aria-checked="${st.settings.autoplay}" aria-label="Muted autoplay on open"></button>
          <div>
            <span class="lap-field__label">Muted autoplay on open${
              infoDot('Starts the track, muted, when the learner opens it — browsers block audible autoplay, so the learner unmutes to hear it.')}</span>
          </div>
        </div>
      </div>`,

    duration: () => `
      <div class="lap-field" data-setting="duration">
        <label class="lap-field__label" for="lapDuration">Duration${
          infoDot(durationHint())}</label>
        ${/* The revert goes at the END of the row, after the suffix — which is
             the field's right edge, and the node's *outside the control's right*
             read on a field that has a unit beside it. */''}
        <div class="lap-field__row">
          ${unitField(`<input class="sds-field-unit__input" id="lapDuration" type="number" min="0" step="1"
                 value="${st.settings.durationMinutes ?? ''}" placeholder="—">`, 'minutes')}
          <button class="lms-revert" type="button" data-revert="durationMinutes" hidden
                  aria-label="Revert to the published value" data-tooltip="Revert">${I.revert || ''}</button>
        </div>
        ${durationNoteHtml()}
      </div>`,

    credits: () => `
      <div class="lap-field" data-setting="credits">
        <label class="lap-field__label" for="lapCredits">Credits${
          infoDot('Awarded on completion. Leave empty if this carries no formal credit.')}</label>
        <div class="lap-field__row">
          ${unitField(`<input class="sds-field-unit__input" id="lapCredits" type="number" min="0" step="0.5"
                 value="${st.settings.credits ?? ''}" placeholder="0">`, 'CPD / CEU')}
        </div>
      </div>`,


    /* =======================================================================
       LANGUAGES — a language is an OBJECT, not a tag (owner call 2026-09-09)
       -----------------------------------------------------------------------
       *"its not a simple language dropdown selector… here has to select a
       learning object or upload a object as an equivalent of that object in the
       particular language."* This RESOLVES §12.9, which had been open on whether
       languages follow the object model.

       They do, and the consequence is that this field stopped being a picker of
       labels. Ticking "Hindi" on a English video claimed a Hindi version existed
       and pointed at nothing — a catalogue filter would offer it, a learner would
       select it, and get the English file. A language is a real piece of content
       or it is not a language this object is available in.

       THE SHAPE. One base row — this object, in its own language, which cannot be
       removed because it IS the object — then one row per equivalent, each naming
       the object that carries it. Two ways to supply that object, because both
       are real situations: the translation already exists in the library
       (`DOM-100`, pick it) or it is a file on disk (`OBJ-05`, upload it and it
       becomes a draft object like any other).

       `st.settings.languages` is DERIVED from this list now rather than being a
       second list beside it — same rule `GLB-32.counts()` follows. The listing's
       Language column and the catalogue read that array and cannot disagree with
       what is actually linked here.
       ======================================================================= */
    languages: () => {
      const variants = st.settings.languageVariants || [];
      const base = st.settings.defaultLanguage || 'English';
      const taken = [base].concat(variants.map(v => v.language));
      const pending = st.pendingLanguage;
      const left = LANGUAGES.filter(l => !taken.includes(l) && l !== pending);

      /* The linked object, resolved at render. A variant whose object has since
         been deleted says so rather than rendering a blank row — the link is the
         whole content of the row, so its absence is the thing worth reporting. */
      const linked = id => (window.LMSObjectStore ? LMSObjectStore.get(id) : null);

      return `
      <div class="lap-field" data-setting="languages">
        <span class="lap-field__label">Languages${
          infoDot('Each language needs its own learning object — the translated file, or an object already in the library. A language with nothing behind it would be offered to learners and deliver this object instead.')}</span>

        <div class="lap-langs">
          <div class="lap-lang__row lap-lang__row--base">
            <span class="lap-lang__name">${esc(base)}</span>
            <span class="lap-lang__obj lap-lang__obj--self">This object
              <span class="lap-src" style="letter-spacing:0">default</span></span>
          </div>

          ${variants.map((v, i) => {
            const o = linked(v.objectId);
            return `
              <div class="lap-lang__row">
                <span class="lap-lang__name">${esc(v.language)}</span>
                ${o
                  ? `<a class="lap-lang__obj" href="${esc(LMSSpaceStore.go(`learning-object.html?id=${encodeURIComponent(o.id)}`))}"
                        data-tooltip="${esc(o.title)}">${esc(o.title)}</a>`
                  : `<span class="lap-lang__obj lap-lang__obj--gone">Object no longer in the library</span>`}
                ${/* A TRASH, not an ✕ — `DOM-122`'s remove glyph, the one this
                     codebase already uses for "take this out of the list". The ✕
                     stays on the PENDING row below, because cancelling a choice
                     you have not made yet is not deleting anything. */''}
                <button class="sds-btn-icon lap-lang__rm" type="button" data-lap-lang-rm="${i}"
                        aria-label="Remove ${esc(v.language)}" data-tooltip="Remove">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"/><path d="M9 7V4h6v3"/></svg>
                </button>
              </div>`;
          }).join('')}

          ${pending ? `
            ${/* The half-made row. It exists so the language you just chose is
                 visible while you decide where its content comes from — without
                 it the panel looked unchanged and the click looked ignored. It is
                 NOT saved: a language with no object is the exact state this
                 field was built to make impossible. */''}
            <div class="lap-lang__row lap-lang__row--pending">
              <span class="lap-lang__name">${esc(pending)}</span>
              <span class="lap-lang__pick">
                <button class="cf-btn cf-btn--secondary" type="button" data-lap-lang-existing>Choose existing</button>
                <button class="cf-btn cf-btn--secondary" type="button" data-lap-lang-upload>Upload</button>
              </span>
              <button class="sds-btn-icon lap-lang__rm" type="button" data-lap-lang-cancel
                      aria-label="Cancel" data-tooltip="Cancel">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
              </button>
            </div>` : ''}
        </div>

        <div class="folder-filter lap-lang" id="lapLangDd">
          <button class="folder-filter__trigger" id="lapLangTrigger" type="button"
                  aria-expanded="false" aria-haspopup="listbox"
                  ${left.length ? '' : 'disabled'}>
            <span class="folder-filter__value">
              <span class="folder-filter__label is-placeholder">${left.length ? 'Add a language…' : 'Every language added'}</span>
            </span>
            <span class="folder-filter__chevron">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 6l4 4 4-4" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </span>
          </button>
          <div class="folder-filter__list" id="lapLangList" role="listbox" hidden>
            ${left.map(l =>
              `<button class="folder-filter__option" type="button" data-lang="${esc(l)}">
                 <span class="folder-filter__option-name">${esc(l)}</span>
               </button>`).join('')}
          </div>
        </div>
      </div>`;
    },
  };

  /* Which section each field sits under, so every type groups the same way. */
  /* THE OBJECT'S CODE (owner call 2026-09-21: *"all LOs will have an LO code as
     well, show it in the settings panel as non editable"*).
     ---------------------------------------------------------------------------
     System-issued and never typed, which is why it renders as a locked line
     rather than a field — the same treatment `ILT-02` gives an Event ID, and for
     the same reason: a value the admin cannot change should not look like one
     they can. It is written onto the record at save so it stops moving; before
     that there is no id to derive from, and a code invented for an object that
     may never be saved would be a number the library never issues.

     **`LOXXXXX` — five digits, no separator** (owner call 2026-09-22), and it is
     a SEQUENCE rather than a projection of the record id. The id-derived version
     this replaces produced `LO-34871` for `obj_new_34871`: the right shape and
     the wrong number, because a tenant code is something the library counts out,
     not something the primary key happens to spell. Same reasoning `DOM-145`
     applies to an event with no `no` — derive it from POSITION in the library —
     and the same two halves: a record without a code shows the one its position
     implies, and a record being saved is ISSUED the next one.

     🚩 `learning_object` in `schema.sql` still HAS NO CODE COLUMN, and a sequence
     over an array is not a sequence: two admins saving at once would be issued
     the same number, and deleting the last object would re-issue its code. That
     is §12.104 and it is a server's job. This is the preview's honest stand-in —
     it counts, which is what the format promises, rather than looking like it
     counts. */
  const codeOf = n => `LO${String(n).padStart(5, '0')}`;

  /* Seed + delta, the whole library — the same list `OBJ-01` lists. Guarded
     because `DOM-78` mounts on pages that load the store and, in principle, on
     ones that do not; without it the panel would throw rather than fall back. */
  function libraryObjects() {
    return window.LMSObjectStore ? LMSObjectStore.all() : (window.LMS_OBJECT_SEED || []);
  }

  const codeNo = rec => {
    const m = /^LO(\d+)$/.exec(String((rec && rec.code) || ''));
    return m ? +m[1] : 0;
  };

  /* WHAT AN EXISTING RECORD'S CODE IS. A stored one wins; otherwise its position
     in the library, so the 41 seeded objects read LO00001…LO00041 rather than
     all reading "Issued when you save" for a record that plainly exists. */
  /* 🚩 DELEGATES TO `LMSObjectStore.codeOf` (2026-12-15), which now owns the
     rule so `OBJ-01`'s list prints the same code. The body below is only the
     fallback for a page with no store. */
  function objectCode(id) {
    if (window.LMSObjectStore && LMSObjectStore.codeOf) { return LMSObjectStore.codeOf(id); }
    if (!id) { return null; }
    const list = libraryObjects();
    const at = list.findIndex(o => o && o.id === id);
    if (at === -1) { return null; }
    return list[at].code || codeOf(at + 1);
  }

  /* WHAT THE NEXT ONE IS. Past every code the library holds AND past its length,
     because the codes above are derived from position — issuing LO00007 while
     the seventh seeded object is already showing it would be two objects with
     one code, which is the one thing a tenant code may not be. */
  function nextObjectCode() {
    if (window.LMSObjectStore && LMSObjectStore.nextCode) { return LMSObjectStore.nextCode(); }
    const list = libraryObjects();
    const highest = list.reduce((n, o) => Math.max(n, codeNo(o)), 0);
    return codeOf(Math.max(highest, list.length) + 1);
  }

  /* Stated once so the placeholder, the hint and whatever opens the window
     cannot disagree. 1024x768 is the size a SCORM player conventionally asks
     for and what the seeded packages' own manifests use. */
  const POPUP_DEFAULT = { w: 1024, h: 768 };

  /* WHICH TYPES OFFER A LAUNCH MODE, and what each one opens as by default
     (owner call 2026-10-13: *"for scorm and iframe embed type of objects add the
     launch mode (embedded — new window with window height width definition), we
     had this before"*).
     ---------------------------------------------------------------------------
     The two defaults differ because the two types differ, and a single default
     would have been wrong for one of them:

       scorm   `popup`    — the settings sheet is explicit (*Defaults to New tab
                            (Pop-up); changeable to inline (Embedded) at LO
                            level*), and a package that drives its own navigation
                            is happier with a window it controls.
       iframe  `embedded` — an embed's whole premise is that it sits in the page.
                            The choice exists for the frames that refuse to BE
                            framed; it is not what most of them do.

     🚩 `xapi` IS NOT HERE, and that is a question rather than a decision. It
     carries `showAs` in its own `settings` list and an xAPI package launches in
     its own window exactly as SCORM does, so it is the obvious third entry — but
     the owner named two types and widening the call is not mine to do. §12.184.

     One table, read by the renderer, the defaulting and the save, so the three
     cannot disagree about which types have this. */
  const LAUNCH_MODE_TYPES = { scorm: 'popup', iframe: 'embedded' };
  const hasLaunchMode = type => Object.prototype.hasOwnProperty.call(LAUNCH_MODE_TYPES, type);
  /* The stored value, or the type's default — never a bare `'popup'`, which is
     what made an iFrame open its editor claiming it would launch in a window. */
  const showAsDefault = type => LAUNCH_MODE_TYPES[type] || 'popup';

  /* THE SAME TWO TYPES, AND NOT A COINCIDENCE — so one table governs both rather
     than a second list that would drift the first time either changed.
     ---------------------------------------------------------------------------
     What SCORM and iFrame Embed share is that the LMS does not render their
     content: it hands off to a packaged application it cannot see inside. That
     one property is what gives them a launch mode (where does the hand-off
     open?) and what gives them a *Mobile playable* declaration (does the thing
     we handed off to work on a phone? — only the admin can say). Every other
     type goes through OUR player, which is responsive because we made it so, and
     asking an admin to vouch for our own component would be the form passing the
     buck. Named separately from `hasLaunchMode` because the two READ
     differently at the call sites even though they answer the same question. */
  const hasDeviceDeclaration = hasLaunchMode;

  /* The thumbnail plumbing — its own file input, the first-frame canvas capture
     and the source labels — went with the FIELD on 2026-09-22 (owner call: *"we
     don't need thumbnail as well"*). `thumbnailUrl` is still written by
     `buildRecord` and still read by `DOM-98` and every listing, so a record that
     has a picture keeps it; nothing SETS one here any more. 🚩 That is the same
     shape as Tags and §12.95's skills note — a value the product reads and no
     longer lets you write. */

  const SETTING_SECTION = {
    autoplay: 'Playback', launchFixed: 'Playback', dimensionsFixed: 'Playback',
    launchInlineFixed: 'Consumption', showAs: 'Launch', launchEmbedFixed: 'Launch',
    /* ONE SECTION, not two (owner call 2026-09-22: *"remove this header"*, on
       *Player settings*). The pair was named as the owner named them in the
       2026-09-21 list — what the player DOES, then what is set — and that split
       earned its headings while the first group held five rows. It holds one
       now, and since the scope group above says *In this course* the two titles
       were a heading over each of two switches under a heading. `seek` joins
       `mutedAutoplay`'s section rather than losing its title alone, which would
       have left an unlabelled toggle stacked above a labelled one. */
    seek: 'Settings',
    mutedAutoplay: 'Settings',
    duration: 'Reporting', credits: 'Reporting',
    /* `languages` is NOT here any more (owner call 2026-09-09). It moved to the
       library-details pane — a language equivalent is a fact about the record,
       like its space and its category, not about how this file behaves. Leaving
       it in a type's settings list too would render the field twice and bind two
       controls to one value, which is the failure the Title field's note above
       already records. */
  };

  function renderSettings() {
    const cfg = typeCfg();
    if (st.phase === 'empty') {
      return `<div class="lap-empty">
                <span class="lap-empty__icon">${I.gear}</span>
                <span class="lap-empty__title">Attach a ${esc(cfg.noun)} to configure settings</span>
                <span class="lap-empty__sub">
                  These settings apply to the attached ${esc(cfg.noun)}, so they open
                  once one is in place.
                </span>
              </div>`;
    }

    /* IN A COURSE, ONLY WHAT THE COURSE DECIDES (owner call 2026-09-21: *"remove
       this reporting and visibility in course settings from all LOs inside the
       course"*).
       -------------------------------------------------------------------------
       Credits are a fact about the OBJECT — the same file carries the same CPD
       value in every course that uses it — so editing them from inside one
       course is editing the library through a keyhole. Same argument the owner
       made on 2026-09-08 when the drawer here became "the COURSE's settings
       only", and the same reason duration moved to the library details pane.
       `OBJ-02` is where both are set. */
    const LIBRARY_ONLY = { credits: true, duration: true };
    const sections = [];
    /* EVERY TYPE, appended here rather than added to nine `settings` lists — the
       owner said *"every object"*, and a list that has to be edited nine times to
       stay true is a list that will be true eight times.
       🚩 It also gives **File & PDF** a course-linked group again, which was
       emptied on 2026-09-22 (*"there are no course linked settings for File and
       PDF type"*). That call was about a LOCKED row that stated what the viewer
       does; this is a decision the placement owns, which is exactly what that
       group is for. */
    const keys = st.context === 'course'
      ? cfg.settings.concat(['hideInCourse'])
      : cfg.settings;
    keys.forEach(key => {
      if (st.context === 'course' && LIBRARY_ONLY[key]) { return; }
      const render = SETTING_FIELDS[key];
      if (!render) { return; }
      const name = SETTING_SECTION[key] || 'Settings';
      let sec = sections.find(x => x.name === name);
      if (!sec) { sec = { name, fields: [] }; sections.push(sec); }
      sec.fields.push(render());
    });

    /* NO SECTION TITLES AND NO RULES BETWEEN THEM (owner call 2026-09-22:
       *"remove the divider and Settings header"*).
       -------------------------------------------------------------------------
       They earned their place while a type's course settings ran to five or six
       rows across two groups. After the 2026-09-22 cut every type has ONE group
       here holding one or two controls, and the scope heading above it already
       says what they are — so a title was a heading over a pair of switches that
       sit directly under a heading, and the rule was a divider with nothing on
       the other side of it. `sec.name` still does the GROUPING; it just no
       longer prints. */
    const body = sections.map(sec => {
      // Two short numeric fields pair up; anything taller takes a full row.
      const paired = sec.name === 'Reporting' && sec.fields.length === 2;
      return `<div class="lap-sec lap-sec--bare">
        ${paired ? `<div class="lap-grid-2">${sec.fields.join('')}</div>` : sec.fields.join('')}
      </div>`;
    }).join('');

    /* NO "VISIBILITY IN THIS COURSE" AT ALL (owner call 2026-09-21, widened from
       SCORM and Free Text the same day to *"all LOs inside the course"*). It was
       the one control here that WAS the placement's own — which is why it
       survived the 2026-09-08 cut — but a per-object show/hide inside a course
       is a second way to do what removing the row from the outline already
       does, and the outline is where an author is looking.
       🚩 `showInCourse` is still on the record and still written on save; what
       is gone is the way to set it. If it turns out to be wanted, it comes back
       as one control, not as a section of one. §12.105. */
    /* NO "VISIBILITY IN THIS COURSE" (owner call 2026-09-21, widened the same
       day from SCORM and Free Text to *"all LOs inside the course"*). It was the
       one control here that WAS the placement's own, which is why it survived
       the 2026-09-08 cut — but a per-object show/hide inside a course is a
       second way to do what taking the row out of the outline already does, and
       the outline is where the author is looking.
       🚩 `showInCourse` stays on the record and is still written on save; what
       is gone is the way to set it. If it turns out to be wanted it comes back
       as one control, not a section holding one. §12.105. */

    /* THE SPEC-GAP NOTE IS GONE FROM THE UI (owner call 2026-09-08: "remove this
       text").
       -----------------------------------------------------------------------
       It printed a 🚩 into the settings pane for any type the settings sheet does
       not fully cover — "SCORM only has 2 settings, confirm before build" and
       friends. That is a note to US, and an admin reading a product does not need
       to be told which of its rows the spec was unsure about; it read as the
       software apologising for itself.

       The FLAGS themselves are not lost, which is the only reason this is safe to
       delete: `LO_TYPES` still carries `unspecified` / `partialSpec` / `gapNote`
       per type, the comments beside those entries still name what each list was
       modelled on, and master reference §12.9 and §12.14 hold the open questions.
       The gap is recorded where gaps belong — in the docs and the registry — and
       not in the drawer. */
    return body;
  }

  /* =========================================================================
     Render
     ========================================================================= */

  /**
   * Report state to the frame. The frame draws the buttons.
   *
   * The editor knows whether it can be saved, whether it can be published and
   * WHY NOT — and it does not know whether the thing it lives in is a page with
   * a top bar or a pane with a footer. So it hands those four facts to the host
   * and the host renders them where they belong. `publishBlockedReason` travels
   * with `canPublish` deliberately: a blocked action without its reason is the
   * defect this module has fixed twice already, and separating them here would
   * invite the host to draw one without the other.
   */
  function renderFoot() {
    if (!st) { return; }
    if (!st.onChrome) { return; }
    st.onChrome({
      mode: st.mode,
      scope: st.scope,
      title: st.title,
      typeLabel: typeCfg().label,
      /* The record's CURRENT status, which is what decides what the frame's
         primary button should say. An already-published object cannot be
         "published" again — saving it publishes the changes — so a frame that
         only knew `canPublish` would draw a dead primary and bury the live
         action in a menu. */
      status: st.mode === 'edit' && st.existing ? st.existing.status : 'draft',
      canSave: canSave(),
      canPublish: canPublish(),
      publishBlockedReason: publishBlockedReason(),
      dirty: !!st.dirty,
      savedAt: st.savedAt || null,
      chip: st.savedAt ? 'saved' : (st.dirty ? 'dirty' : 'draft'),
      chipText: st.savedAt ? 'Saved as draft'
                : (st.dirty ? 'Unsaved changes' : 'Draft'),
    });
  }

  /**
   * The name, at the top of the editor.
   *
   * It used to be the Title field on the Details tab. On the page the design puts
   * it where a document's name goes — first, large, editable in place, with a
   * rule under it instead of a box (owner call 2026-09-08, [Figma node
   * 280-17259]). It keeps `#lapTitleInput`, so the one input handler that already
   * writes `st.title` needs no second copy, and it is the ONLY title field now:
   * two boxes bound to one value is how they end up disagreeing on screen.
   */
  /* THE FOOTER PILLS — `[Figma qQgKJmYhSgDt0UUZdRoMWW 360-21146]`, owner call
     2026-09-09: *"the description and the attachments have moved down to the
     bottom, only settings remain on top. both description and resources open
     their own panel."*

     WHY THIS IS BETTER THAN WHERE THEY WERE. The description was a rich-text
     section appended UNDER the stage in five different content builders, so on a
     long page or a document viewer it sat below the fold and the admin had to
     scroll past the thing they were editing to reach the thing they were writing
     about it. Attachments was an icon in the top-right chrome, beside Settings,
     where a paperclip and a gear read as one pair of "more options" rather than
     as two unrelated jobs.

     As pills at the foot they are what they actually are: two optional additions
     to this object, named in words, always in the same place whatever the stage
     above them is doing. `Pill Selection` is the SDS component the design names —
     28px, radius-24, 1px `neutralGrey-default`, a 14px leading icon and
     `body/m/book` in `text-neutral-label`.

     The COUNT on Resources is ours, not the design's: the design draws the empty
     state and an admin needs to know there are already three files on this object
     without opening the panel to find out. */
  /* THE DESCRIPTION IS ON THE PAGE WHILE YOU ARE CREATING (owner call
     2026-09-22: *"while creating a LO, let the description box be outside
     instead of behind a click and panel"*).
     ---------------------------------------------------------------------------
     The pill came from the 2026-09-21 pass, and its argument was about EDITING:
     the pane may be holding a running SCORM package or a scrolled PDF, and
     re-rendering it to reveal a field throws that away — so the description went
     into a panel that opens over the stage instead. That reasoning is about a
     stage in use, and a record being CREATED has nothing to lose: the admin is
     filling it in, which is exactly when a field behind a click is a field they
     do not know is there.

     FREE TEXT INCLUDED as of 2026-09-29 (owner call: *"for free text also it
     should be open rich text description box like other LO creation screens"*).
     It had been the one exception, and the reason was mechanical rather than a
     preference: `rteBodyHtml` hardcoded `#lapRte` / `#lapRteSurface`, and free
     text's own stage IS one of those editors, so a second inline would have put
     two elements with one id in the document and every lookup would have found
     whichever came first. The ids derive from the field now and the lookups go
     through `[data-rte-surface]` — which is the fix that note asked for — so the
     exception has nothing left to stand on. `pageContentHtml` draws the
     description under the page, the order `rteHtml`'s own note argues for: the
     thing being authored is what the pane opens on. */
  /* ALWAYS OPEN, in every mode (owner call 2026-09-30: *"make the description a
     open field here like we have in LO creation"*, pointing at the editor hosted
     in `CRS-03`'s pane).
     -------------------------------------------------------------------------
     It was `st.mode !== 'edit' && …` — inline while CREATING an object, a pill
     that opened a panel while EDITING one. That split had a reason on 2026-09-29,
     when create was a form you filled top to bottom and edit was a stage you came
     back to; it has none now that both are the same pane. A field that is a box
     on the way in and a button on the way back is the surface asking the admin to
     learn it twice.

     The panel copy is not a second editor: `openDescription` returns early while
     this is true (see its guard), so `descriptionHtml` has exactly one control
     bound to it whatever the mode. */
  const descInline = () => !!typeCfg().description;

  /* 🚩 THE FOOT IS EMPTY IN EVERY HOST as of 2026-09-30, and this function is
     kept only so `refreshPills` has something to call.
     -------------------------------------------------------------------------
     It drew two pills under the stage and has lost both on the same day:
       · *Add / Edit Description* — the description is an open field in every mode
         now (see `descInline`), so `hasDesc` can never be true.
       · *Add Resources* — moved to an icon button beside the gear on the name row
         (owner: *"move the resources as icon button beside the settings button"*),
         which is where it was until 2026-09-09. That day's call sent it DOWN here
         on the reasoning that *beside a gear it read as one pair of "more
         options", where it is actually a different job on a different thing*.
         The owner has reversed it; the counter-argument is answered by the count
         riding on the button, which a gear does not have and which says the
         paperclip acts on something of its own.
     Both hosts are covered: `OBJ-02`'s page never passed `onResources` and now
     needs no pill for the description either.
     Left rather than deleted, with `refreshPills` and `.loe-foot`'s CSS, because
     this is one owner call old and the pills are two lines to restore. */
  function footPillsHtml() {
    const hasDesc = typeCfg().description && !descInline();
    if (!hasDesc) { return ''; }
    return `
      <div class="loe-foot">
        <button class="loe-pill" type="button" data-lap-desc>
          <span class="loe-pill__icon">${I.info}</span>
          ${hasText(st.descriptionHtml) ? 'Edit Description' : 'Add Description'}
        </button>
      </div>`;
  }

  /* Empty rich text is not an empty string — an untouched editor leaves `<br>`
     or `<p></p>` behind, and a pill reading "Description" for an object with none
     is worse than one reading "Add". */
  const hasText = html => !!String(html || '').replace(/<[^>]*>/g, '').trim();

  /* ---- `descriptionHtml` ⇄ the textarea's value --------------------------
     The field holds HTML and the control holds text, so every read and every
     write crosses this pair. They are written as inverses on purpose: anything
     `descToText` drops, `textToDescHtml` cannot put back, and the one case that
     matters — a blank line between two paragraphs — survives both ways.

     🚩 `descToText` goes through a detached element rather than a regex on the
     entities. `&amp;`, `&nbsp;` and `&#39;` all have to come back as characters
     or the textarea shows an author the markup they never typed, and the list
     of entities that can appear is not one worth maintaining by hand. Block
     ends become newlines BEFORE the strip, or two paragraphs would run into one
     word. */
  function descToText(html) {
    const src = String(html || '');
    if (!src) { return ''; }
    const box = document.createElement('div');
    box.innerHTML = src
      .replace(/<br\s*\/?>/gi, '\n')
      /* 🚩 A LIST ITEM ENDS IN ONE newline, a BLOCK in two. Folding `</li>` in
         with `</p>` double-spaced every bullet, so a four-item list read as
         four separate paragraphs — the shape of the thing was the first
         casualty of losing the markup, which is the opposite of the point. */
      .replace(/<\/li>/gi, '\n')
      .replace(/<\/(p|div|ul|ol|h[1-6])>/gi, '\n\n')
      .replace(/<li[^>]*>/gi, '• ');
    return (box.textContent || '')
      .replace(/\u00a0/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/[ \t]+\n/g, '\n')
      .trim();
  }

  /* One `<p>` per blank-line-separated block, single newlines as `<br>`. `esc`
     first and always: this is author input on its way into three other
     surfaces' innerHTML. */
  function textToDescHtml(text) {
    const t = String(text == null ? '' : text).replace(/\r\n?/g, '\n').trim();
    if (!t) { return ''; }
    return t.split(/\n{2,}/)
      .map(block => `<p>${esc(block).replace(/\n/g, '<br>')}</p>`)
      .join('');
  }

  /* `GLB-59` LEADS THE PANE (owner call 2026-12-23: *"this will always be at
     the top for all LOs, all error and other banners always come below it"*).
     The chrome row — what the object is, where it lives, the frame's buttons —
     was row 1 of `.loe-name`, under the version notice and the unpublished
     banner. It is its own first child now (`.loe-name--head`), so every banner
     sits between it and the Name field. `syncBanner` anchors on it. */
  function nameHeadHtml() {
    const actions = typeof st.nameActions === 'function' ? st.nameActions() : '';
    const meta = typeof st.nameMeta === 'function' ? st.nameMeta() : '';
    if (!meta && !actions) { return ''; }
    return `
      <div class="loe-name loe-name--head">
          <div class="loe-name__chrome">
            ${/* 🚩 A `<div>`, NOT A `<p>` (2026-12-23). `OBJ-02`'s meta now carries
                 `GLB-59`'s space dropdown, whose wrapper is a `<div>`; a `<p>`
                 cannot hold one, so the PARSER closed it at the dropdown and
                 the strip's parts landed loose in the `space-between` row,
                 spread across it. Same trap as `GLB-23`'s chip × (§16). */''}
            ${meta ? `<div class="loe-name__meta">${meta}</div>` : '<span></span>'}
            ${actions ? `<div class="loe-name__actions">${actions}</div>` : ''}
          </div>
      </div>`;
  }

  function nameFieldHtml() {
    /* The frame's own controls, ON the name's row (owner call 2026-09-08): "keep
       this and actions in 1 row and move the Video / x mins below the editable
       header title".
       -----------------------------------------------------------------------
       Injected rather than rendered by the frame around this pane, because the
       name INPUT has to stay inside `dom.body` — every delegated handler in this
       module binds to that element, so an input lifted out into a host-drawn
       header would stop writing `st.title` with nothing to show why. So the row
       is the editor's and the buttons are the host's, which is the same division
       `onChrome` already draws.

       Functions, not strings: the gear's lit state changes while the pane stays
       mounted, so the host has to be asked again on each render. */
    const actions = typeof st.nameActions === 'function' ? st.nameActions() : '';
    const meta = typeof st.nameMeta === 'function' ? st.nameMeta() : '';
    return `
      <div class="loe-name${actions ? ' loe-name--with-actions' : ''}">
        ${/* ROW 1 — what the object IS, and the frame's two buttons opposite it
             `[Figma qQgKJmYhSgDt0UUZdRoMWW 348-24023]`, owner call 2026-09-09:
             *"type duration attachments settings come in one line and the name
             moves to next so that it has full width"*.

             This reverses 2026-09-08's arrangement, where the name shared its row
             with the buttons and the meta sat underneath. That version had the
             name competing with two controls for one line, which is why it needed
             `field-sizing: content` and a 600px floor to stop its underline
             changing length with every object. Facts and actions are both chrome
             ABOUT the record; the name is the record. Putting the chrome on one
             line and giving the name the next one lets the name simply be full
             width, and the three CSS workarounds that propped up the old row come
             out with it. */''}
        ${/* No chrome row at all when the host supplies neither — `OBJ-02`'s page
             frame draws its own meta and actions, and an empty row here was 16px
             of nothing above the name. The `<span>` that held the left half of
             `space-between` goes with it. */''}
        ${/* 🚩 THE CHROME ROW MOVED OUT (owner call 2026-12-23: *"this will
             always be at the top for all LOs, all error and other banners
             always come below it"*) — `nameHeadHtml()` draws it as the pane's
             first child, above the version notice and the unpublished banner. */''}
        ${/* 🚩 AN SDS TEXT INPUT, AND REQUIRED (owner call 2026-10-27: *"make
             this sds text input instead of this custom field and make it
             mandatory"*).
             -------------------------------------------------------------
             It was a 20/600 underlined field with a screen-reader-only label —
             the treatment 2026-09-09 gave it on the argument that *the name is
             the one thing on this pane that is the record rather than a fact
             about it*. That argument is about HIERARCHY and it was answered by
             the field looking like a heading, which cost it everything a field
             has: a visible label, a required mark, a box that says where to
             type, and an error that can appear under it. A record's name is
             still a field, and this one is now the only required one on the
             pane — the strongest reason of all to draw it like the others.

             🚩 THE LABEL IS VISIBLE NOW. `.sds-sr-only` was the honest version
             of a field with no label; with a `*` to carry, a hidden label would
             hide the one thing the asterisk is attached to.

             🚩 THE SAME CHANGE REACHES `CRS-03` FOR FREE, which the owner
             expected (*"I hope this change will start reflecting at course
             level as well"*): this function is the LO pane in both hosts, so
             `OBJ-02`'s page and the course builder's object pane draw one
             field. The COURSE's own name field (`.cb-name__input`) is a
             different control on a different record and is untouched — it keeps
             the underlined treatment this one is leaving, as do the four other
             surfaces that draw a record name with `.loe-name__input`
             (`ASM-02`'s title, `DOM-150`'s section title, `ILT-02`'s event
             name, the assessment authoring panel). This input drops that class
             rather than the class dropping this input: it is named after the
             field it was lifted FROM, and the field it was named for is the one
             leaving. */''}
        <div class="loe-name__row">
          <label class="lap-field__label" for="lapTitleInput">Name<span class="lap-req">*</span></label>
          ${editRow(`<input class="sds-input loe-name__field" id="lapTitleInput" type="text"
                 value="${esc(st.title)}" required aria-required="true"
                 ${titleMissing() ? 'aria-invalid="true"' : ''}
                 placeholder="Name this ${esc(typeCfg().noun)} as learners will see it">`, 'title')}
          ${/* AFTER A PRESS, NEVER BEFORE — the same rule `SPC-03`'s fields and
               `GLB-45`'s banner keep. A new object opens with an empty name by
               definition, and a pane that reddens on open is flagging a record
               for being new. */''}
          ${titleMissing() ? titleErrorHtml() : ''}
        </div>
        ${/* UNDER the name, as the design places it — a note about the field
             rather than part of it, which is where every hint in this project
             sits. */''}
        ${prevSlot('title')}
        ${/* No course-scope sentence under the name (owner call 2026-09-08: "we
             don't need this text"). It said the name applies to this course only
             and the library keeps its own, which is true and was one more line
             between the admin and the object.

             🚩 What still carries that fact: the settings drawer's subtitle
             ("Video · in this course only"), and the save's own toast, which
             names how many fields now differ from the library copy. Worth
             knowing that the quietest signal is now the one that appears AFTER
             the edit rather than before it — §12.82 already asks for a proper
             per-field marker. */''}
      </div>`;
  }

  /* What the main pane is actually made of.
     -------------------------------------------------------------------------
     A fingerprint, so `renderMain` can decline to rebuild a pane whose inputs
     have not moved. This is not an optimisation — it is correctness. The old
     panel rewrote the content pane on every tab switch, which RESTARTED A
     PLAYING VIDEO every time you looked at Details and came back; now that
     Details is a separate panel, an unguarded render would restart it on every
     keystroke in a settings field, which is the same bug on a hair trigger.

     Title and description are deliberately ABSENT from the key: they are typed
     into the pane, and a pane that rebuilds as you type takes the caret with it. */
  /* What the package stage actually DRAWS from the manifest — not the object
     identity, which is new on every read and would rebuild the pane each time. */
  function manifestKey() {
    const m = st.manifest;
    if (!m) { return 'none'; }
    if (m.reading) { return 'reading'; }
    if (m.unreadable) { return 'unreadable'; }
    return [m.standard, m.entry, m.mastery, m.scos].join(',');
  }

  /**
   * The record a save would WRITE right now — the live form, not the stored one.
   *
   * 🚩 NULL IS A REAL ANSWER AND CALLERS MUST TAKE IT. `buildRecord` is only
   * safe in the states a SAVE is: between pressing Remove and the replacement
   * finishing its read, `st.source` is null and it throws on it — a state the
   * save path can never be in, since the footer refuses, but which a reader
   * called from outside that path walks straight into. Found by swapping a file
   * and asking mid-swap. The `try` is the second belt.
   */
  function liveRecord() {
    if (!st || st.mode !== 'edit' || !canSave()) { return null; }
    try { return buildRecord('draft'); } catch (e) { return null; }
  }

  /**
   * What this record holds that the published version does not.
   *
   * 🚩 LIVE, AS OF 2026-10-22 (owner call: *"we have to show this in real time
   * as soon as any field is edited, right now it show only when user saves it
   * as draft before publishing. I want this same interaction in settings panel
   * as well"*).
   * ---------------------------------------------------------------------------
   * This read `st.existing` — the SAVED record — on the argument that the
   * banner and the chips are about what is stored, and that the owner's
   * discard rule (*"if user is making any changes and does not save as draft,
   * the changes are discarded"*) made an unsaved edit not that. The call
   * overrules the second half of that reading and leaves the first intact: an
   * unsaved edit is still discarded on close, and the chip is not a claim about
   * what is STORED — it is the answer to *what is this field about to stop
   * saying*, which is only useful while the admin is in the field changing it.
   * Waiting for a draft save showed it at the one moment they had stopped
   * caring.
   *
   * 🚩 THE BASELINE DOES NOT MOVE. Still the last PUBLISHED version and nothing
   * else — see the module header. What changed is the OTHER side of the
   * comparison, from the saved record to the one on screen.
   *
   * 🚩 AND NOTHING RE-RENDERS FOR IT. The chips are patched in place by
   * `syncPending`, called from `touch()`; a repaint on every keystroke would
   * take the caret out of the field the chip is about. That is the whole reason
   * `prevSlot` exists.
   *
   * 🚩 `baselineOf`, NOT `st.existing[KEY]` — the derivation `liveChanges()`
   * has used since 2026-10-21. A seeded published record carries no stored
   * snapshot until its first save, so the raw key reported no changes at all on
   * exactly the records that have been live longest. One baseline, one answer,
   * whichever of the two routes asks.
   */
  function ownDiff(live) {
    if (!window.LMSUnpublished || !st || st.mode !== 'edit' || !st.existing) { return []; }
    const base = baselineOf(st.existing);
    /* A draft has no published version to differ from — the host falls back to
       its dirty flag, which is the only honest signal there. */
    if (!base) { return []; }
    /* 🚩 FALLS BACK TO THE SAVED RECORD when the live one cannot be built, which
       is strictly better than reporting NO changes: a record mid-file-swap still
       has every chip it had a moment ago, rather than flashing them all off and
       back. */
    const now = live || st.existing;
    return LMSUnpublished.diff(
      Object.assign({}, now, { [LMSUnpublished.KEY]: base }), TRACKED);
  }

  function pendingChanges() {
    /* 🚩 THE HOST'S DIFF WINS, AND IT IS ASKED FIRST. See `pendingChanges` in
       `open()`: inside a course this pane edits a placement whose baseline is
       the COURSE's, so the module's own comparison would be answering a question
       nobody asked — and answering it with a library record's `publishedSnapshot`
       while the admin looks at course-local overrides. Asked before the
       `st.existing` guard deliberately: a host that knows its own baseline does
       not need this module to have adopted a saved record first.

       🚩 IT IS NOW HANDED THE LIVE RECORD (2026-10-22). A host that wants the
       same real-time chips has to diff what is on screen, and only this module
       can build that — the placement's overrides are not written to the outline
       node until save. A host that ignores the argument keeps exactly the
       behaviour it had. */
    if (typeof st.pendingChanges === 'function') { return st.pendingChanges(liveRecord()) || []; }
    return ownDiff(liveRecord());
  }

  /** The previous value for one tracked key, or '' when it has not moved. */
  function prevOf(changes, key) {
    const hit = (changes || []).find(c => c.key === key);
    return hit ? String(hit.previousText == null ? '' : hit.previousText) : '';
  }

  /* 🚩 `prevChip(key)` IS GONE (2026-10-22). It returned the chip or '' and
     every call site emitted whichever it got — which is precisely why no chip
     could appear without a repaint. `prevSlot` replaces it everywhere: same
     output when there is a chip, an empty slot when there is not, and a place
     for `syncPending` to write into either way. */

  /**
   * The chip's PLACE, which is rendered whether or not there is a chip in it.
   *
   * 🚩 THIS IS WHAT MAKES THE CHIPS LIVE WITHOUT A REPAINT. `syncPending` finds
   * the slot by `data-prev-for` and writes the chip into it; without a slot
   * there is nothing to find on a field whose chip does not exist yet, and the
   * only way to make one appear would be to re-render the pane — which takes
   * the caret out of the field being typed in.
   *
   * `data-prev-val` is the previous VALUE, so the patch can tell *nothing
   * changed* from *the chip is already right* without comparing markup the
   * browser has already reformatted.
   *
   * An empty slot has no box: `.lms-prev-slot` is an inline wrapper and the
   * chip inside it is the same `inline-flex` it has always been, so the slot
   * costs nothing when the field is unchanged.
   */
  /**
   * The chip, plus a revert beside it where the field has no input to hang one
   * on (owner call 2026-10-27: *"for content place the revert along with the
   * previous value but for other text and input fields use this pattern"*).
   *
   * 🚩 TWO PLACES FOR ONE BUTTON, AND THE CONTROL DECIDES WHICH. A text input
   * gets it at its right edge, where the node puts it; a DESCRIPTION is a rich
   * text surface and the FILE is a stage with a player in it — neither has a
   * right edge that means anything, and a 24px button floating against a
   * document viewer reads as one of the viewer's own tools. Beside the previous
   * value is where it belongs there: the chip is already the thing saying what
   * it would go back to.
   */
  function slotInnerHtml(key, val, revert) {
    if (!val || !window.LMSUnpublished) { return ''; }
    return LMSUnpublished.chipHtml(val)
      + (revert ? `<button class="lms-revert" type="button" data-revert="${esc(key)}"
            aria-label="Revert to the published value" data-tooltip="Revert">${I.revert || ''}</button>` : '');
  }

  function prevSlot(key, changes, revert) {
    const list = changes || pendingChanges();
    const val = prevOf(list, key);
    return `<span class="lms-prev-slot" data-prev-for="${esc(key)}" data-prev-val="${esc(val)}"${
      revert ? ' data-prev-revert="1"' : ''}>${slotInnerHtml(key, val, revert)}</span>`;
  }

  /**
   * Bring every chip, the banner and the surface dots up to date IN PLACE.
   *
   * 🚩 NO `render()` ANYWHERE IN HERE, and that is the point — this runs on
   * every keystroke through `touch()`. It writes only into slots and into the
   * two blocks that have nothing focusable the admin could be standing in.
   *
   * BOTH ROOTS. The settings fields live on `dom.setBody`, which is a separate
   * pane the owner asked for by name (*"I want this same interaction in
   * settings panel as well"*); the main pane's name, description and file chips
   * are on `dom.body`.
   */
  /* The one test for whether the per-record unpublished banner belongs on
     screen — a library placement never carries its own (its edits are the
     host's), a course placement shows one only when the host supplies the diff,
     and either way there has to be something pending. Extracted 2026-11-02 so
     the full render, the keystroke patch (`syncBanner`) and `OBJ-02`'s Save-menu
     gate ask ONE question rather than three copies that can drift. */
  function hasUnpublishedBanner(changes) {
    if (!st || st.libraryRef) { return false; }
    /* A submission waiting on its approver says so whatever the diff is. */
    if (st.pendingBanner && st.pendingBanner()) { return true; }
    if (!(st.scope !== 'course' || typeof st.pendingChanges === 'function')) { return false; }
    const list = changes || pendingChanges();
    return !!(list && list.length);
  }

  /* 🚩 THE OBJECT'S WHOLE-RECORD DISCARD, EXTRACTED (2026-11-02). The
     banner's `[data-unpub-discard]` button and `OBJ-02`'s Save split menu
     now both run it — one flow, one confirm, so a discard from the menu and
     a discard from the banner cannot describe the same undo two ways. The
     body is verbatim what the banner handler held; the menu reaches it
     through `LOAuthoringPanel.discardChanges`. */
  function discardPendingChanges() {
        const changes = pendingChanges();
        const n = changes.length;
        /* 🚩 THE HOST OWNS THE REVERSAL WHERE IT OWNS THE DIFF. Everything below
           rewrites a LIBRARY record through `GLB-17` and names a version number
           in its confirm — both wrong for a course placement, whose values live
           on an outline node and whose "published version" is the course's. So a
           host that supplied `pendingChanges` supplies the undo as well, with
           its own dialog, and this returns rather than running a second one. */
        if (typeof st.onDiscard === 'function') { st.onDiscard(changes); return; }
        LMSConfirm.open({
          title: 'Discard Unpublished Changes?',
          /* THE SAME SHAPE ALL FOUR DISCARD DIALOGS TAKE (2026-10-27) — lead,
             inventory, reassurance. See `discardBodyHtml`. The row's detail is
             the value the field goes BACK to, which is the one thing the admin
             cannot read off the form behind the dialog: that form is showing
             what is about to be thrown away. */
          bodyHtml: LMSUnpublished.discardBodyHtml({
            /* 🚩 *THE LAST PUBLISHED VERSION*, NEVER A NUMBER (owner call
               2026-10-27: *"keep this generic text like 'last published
               version' instead of version name because same version can have
               multiple variants"*).
               -----------------------------------------------------------
               It named `st.existing.versionNo`, and that number is not the
               thing this sentence is about. `GLB-45`'s baseline is the last
               PUBLISHED version; the version a record is on can sit unchanged
               through any number of draft saves, so *v.2* describes several
               different states of this object and the discard goes back to
               exactly one of them. The phrase the baseline is defined by is
               the phrase that is always true.
               🚩 This does NOT apply to the version menu's own copy — *Restore
               v.1*, *Preview v.1* — where the number IS the subject and the
               admin picked it. */
            lead: `${n} ${n === 1 ? 'field goes' : 'fields go'} back to the last published version.`,
            rows: changes.map(c => ({
              label: c.label,
              detail: c.previousText || 'its published value',
            })),
            notes: ['The published version is untouched — learners see no change either way.'],
          }),
          confirmLabel: 'Discard changes',
          danger: true,
          onConfirm() {
            /* 🚩 WHAT WAS STORED AND WHAT WAS ONLY TYPED COME BACK DIFFERENTLY
               (2026-10-22, with the live banner).
               -----------------------------------------------------------------
               Discard can now be pressed over changes that exist only in the
               form — the banner no longer waits for a draft save. Rewriting the
               store for those would be a write that reverses nothing, and the
               audit entry under it would record somebody discarding work that
               was never kept. So the STORE and the LOG see only the saved half,
               and the typed half is undone by the `hydrate` below, which is
               what drops it in either case. Both halves clear the banner,
               because both are gone. */
            const stored = ownDiff(null);
            let fresh = st.existing;
            if (stored.length) {
              const back = LMSUnpublished.discard(st.existing, TRACKED);
              LMSObjectStore.save(back, { source: 'OBJ-02' });
              fresh = LMSObjectStore.get(back.id) || back;
              /* 🚩 TELL THE HOST ABOUT THE RESOURCES, through its own channel.
                 `attachments` is the one tracked field this editor does not own
                 — the host holds the list and hands it over via
                 `onResourceList` — so restoring it in the STORE left the host's
                 copy short, and the resources panel went on drawing the deleted
                 file as deleted after it had been brought back. `hydrate`
                 cannot fix this because the list is not in `st`. */
              if (typeof st.onResourceSave === 'function') {
                st.onResourceSave((fresh.attachments || []).slice());
              }
            }
            st.existing = fresh;
            hydrate(st, fresh);
            st.dirty = false;
            render();
            /* NEUTRAL (owner call 2026-10-13: *"it should use neutral toast
               instead of green"*, the same call the draft toast took). Green
               reads as *that worked, well done* — and discarding is a reversal,
               not an achievement. The honest note is that nothing is broken and
               nothing was gained, which is what charcoal says. */
            /* AUDITED. Discarding is a change to the record — somebody's held
               work stops existing — and a log that records the draft save but
               not its reversal would show an edit that apparently never ended. */
            if (stored.length && window.LMSAuditLog) {
              LMSAuditLog.append({
                entityType: 'object', entityId: fresh.id,
                action: 'object.changes_discarded',
                summary: `Discarded ${stored.length} unpublished change${stored.length === 1 ? '' : 's'}: `
                       + `${stored.map(c => c.label).join(', ')}. The published version was not affected.`,
              });
            }
            LMSToast.neutral(`Changes discarded. “${fresh.title}” is back to its published version.`);
          },
        });
        return;
      }

  function syncPending() {
    if (!dom || !window.LMSUnpublished) { return; }
    const changes = pendingChanges();
    [dom.body, dom.setBody].forEach(root => {
      if (!root) { return; }
      root.querySelectorAll('[data-prev-for]').forEach(slot => {
        const val = prevOf(changes, slot.getAttribute('data-prev-for'));
        if (slot.getAttribute('data-prev-val') === val) { return; }
        slot.setAttribute('data-prev-val', val);
        /* THE RENDERER'S OWN MARKUP, including the revert where this slot
           carries one — a patch that drew only the chip would quietly delete
           the button the full render had put beside it. */
        slot.innerHTML = slotInnerHtml(slot.getAttribute('data-prev-for'), val,
                                       slot.hasAttribute('data-prev-revert'));
      });
    });
    /* 🚩 THE BAR AND THE BUTTON MOVE WITH THE CHIPS (2026-10-27), from the same
       `changes` list and in the same pass — three signs of one fact, and a
       separate reading for any of them is how one of them ends up a keystroke
       behind the others. Toggled, never rebuilt: the control may hold the
       caret. */
    [dom.body, dom.setBody].forEach(root => {
      if (!root) { return; }
      root.querySelectorAll('[data-revert]').forEach(btn => {
        const on = changes.some(c => c.key === btn.getAttribute('data-revert'));
        btn.hidden = !on;
        /* 🚩 THE BOX, WHERE THERE IS ONE. A unit field's border lives on
           `.sds-field-unit` and its `<input>` has none, so marking the input
           would draw a bar on an element with no edge. Asked in order: the
           wrapper first, the bare control second. */
        const ctl = btn.parentNode.querySelector('.sds-field-unit, .sds-input, .sds-textarea');
        if (ctl) { ctl.classList.toggle('is-edited', on); }
      });
    });
    syncBanner(changes);
    /* The gear's and the clip's dots read `pendingIn`, so they go live with
       everything else. Safe on a keystroke: it rewrites `.loe-name__actions`,
       which is a row of buttons in a different block from the name input. */
    refreshNameActions();
    /* LAST, and outside this pane — see `onLiveChange`. After the local patch
       rather than before it, so a host that reads the DOM back sees the pane in
       its new state rather than the one it is replacing. */
    if (st.onLiveChange) { st.onLiveChange(changes); }
  }

  /**
   * The banner, added or removed without rebuilding the pane around it.
   *
   * 🚩 THE CONDITION IS `renderMain`'s, VERBATIM, and it has to stay that way:
   * two readings of *should there be a banner* is how a pane ends up with one
   * the next repaint removes. In the library scope the diff is this module's;
   * in a course it is the HOST's or it is nothing.
   */
  function syncBanner(changes) {
    if (!dom || !dom.body) { return; }
    const want = hasUnpublishedBanner(changes);
    /* 🚩 THE NOTICE IS THE ANCHOR WHEN THERE IS ONE (2026-10-27). This used to
       insert at `afterbegin`, which is the banner's position only while it is
       the pane's first thing — with a version notice above it, `afterbegin`
       put the keystroke-inserted banner ABOVE the notice and the next full
       render put it back below. A surface that reshapes itself on the next
       repaint is the trap this function's own header warns about. */
    /* The head row (`.loe-name--head`, 2026-12-23) is the first child when
       there is one; banners go under it. */
    const lead = dom.body.firstElementChild
      && dom.body.firstElementChild.classList.contains('loe-name--head')
      ? dom.body.firstElementChild : null;
    const top = lead ? lead.nextElementSibling : dom.body.firstElementChild;
    const notice = top && top.classList.contains('lms-ver-alert') ? top : null;
    const first = notice ? notice.nextElementSibling : top;
    const has = first && first.classList.contains('lms-unpub') ? first : null;
    if (want && !has) {
      const html = LMSUnpublished.bannerHtml(unpubBannerOpts());
      if (notice) { notice.insertAdjacentHTML('afterend', html); }
      else if (lead) { lead.insertAdjacentHTML('afterend', html); }
      else { dom.body.insertAdjacentHTML('afterbegin', html); }
    } else if (!want && has) {
      has.remove();
    } else if (want && has) {
      /* The sentence can change under a standing banner — submitted, recalled. */
      const o = unpubBannerOpts();
      const now = has.querySelector('.lms-unpub__text');
      if (o.text && now && now.textContent.trim() !== o.text) { has.outerHTML = LMSUnpublished.bannerHtml(o); }
      else if (!o.text && has.querySelector('.lms-unpub__action')) { has.outerHTML = LMSUnpublished.bannerHtml(o); }
    }
  }

  /**
   * The chip, placed INSIDE the field it is about.
   *
   * 🚩 NOT APPENDED AFTER IT. The settings pane lays its fields out in
   * `.lap-grid-2`, so a chip emitted as the field's SIBLING becomes a third grid
   * CELL — it would land beside the next field rather than under its own, and on
   * the Classification row it would push Category into the second column's
   * second slot. Putting it before the field's closing tag makes it the last
   * child of `.lap-field`, which is where every hint in this panel already sits.
   *
   * String surgery rather than a wrapper because the field renderers are
   * `SETTING_FIELDS` entries shared with the course scope, and wrapping them
   * would change what `.lap-grid-2 > *` selects for every one of them. Falls
   * back to appending if a renderer ever returns something without a closing
   * tag, so a new field type cannot make this throw.
   */
  function withPrev(html, key) {
    /* 🚩 THE SLOT GOES IN UNCONDITIONALLY NOW (2026-10-22). This used to return
       the html untouched when there was no chip, which was right while chips
       only appeared on a repaint — and is exactly what stopped one appearing as
       the admin typed: there was nowhere for `syncPending` to put it. An empty
       slot has no box, so the unchanged field is drawn as it always was. */
    const slot = prevSlot(key);
    const i = String(html).lastIndexOf('</div>');
    return i < 0 ? html + slot : html.slice(0, i) + slot + html.slice(i);
  }

  function mainKey() {
    const s = st.source;
    return [st.phase, st.type, st.uploadPct, st.scope,
            /* `processing` MUST be in here. Left out, the stage kept showing
               "Processing in the background" after the job finished: nothing else
               in the key had moved, so `renderMain` correctly declined to
               rebuild — while `renderFoot` went ahead and re-enabled publishing.
               The footer said ready and the stage said working, which is exactly
               the split a fingerprint is supposed to prevent. Anything that
               changes what the main pane DRAWS belongs in this list. */
            st.processing,
            /* `manifest` MUST be in here too, and for the same reason `processing`
               is. The package stage draws three different things from it —
               "Reading…", the manifest table, or the unreadable note — and none
               of the other values move while it changes. Left out, an existing
               SCORM record opened, showed "Reading imsmanifest.xml…", finished
               reading, and kept the reading state on screen for ever: `render()`
               ran and `renderMain` correctly declined to rebuild.

               It stayed hidden while the only way to reach `readManifest` was the
               UPLOAD path, where `phase` and `s.name` move on the same tick and
               carried the repaint by accident. */
            manifestKey(),
            /* `urlError` MUST be in here, and this is the THIRD time this list has
               been the bug (2026-09-28). The URL row prints it under the field, and
               nothing else in the key moves when a paste is refused — so
               `acceptUrl` / `acceptEmbedUrl` set the message, called `render()`,
               and `renderMain` correctly declined to rebuild. The field looked
               like it had swallowed the press.

               It had been invisible because nothing had ever REACHED the message:
               every refusal the two functions could reach either changed `phase`
               and `source` with it, or was unreachable — the embed's own checks
               only started refusing anything when the domain rule arrived. The
               rule about this list has not changed since the note above:
               ANYTHING THAT CHANGES WHAT THE MAIN PANE DRAWS BELONGS IN IT. */
            st.urlError,
            s && s.kind, s && s.name, s && (s.playableUrl || s.embedUrl || s.url),
            /* 🚩 THE PENDING-CHANGE SET, for the reason the three notes above
               give: the banner and every `Previous:` chip are drawn by this pane,
               and NOTHING else in this key moves when they appear or go. Without
               it, Discard Changes rewrote the record, re-rendered, and left the
               banner and all the chips on screen — the pane correctly declining
               to rebuild for a key that had not changed. Fourth time; the rule
               really is *anything that changes what the main pane draws*. */
            pendingChanges().map(c => c.key).join(','),
            st.meta && st.meta.durationSeconds].join('|');
  }
  let lastMainKey = null;
  /* The reuse picker's query — panel state, never saved, resets with the panel. */

  /** The editor itself: name, media, description. Rendered into the host. */
  function renderMain() {
    /* The body is a flex column only when something inside wants to fill it —
       otherwise normal block flow keeps the form panes scrolling naturally. */
    /* A document's paginated viewer fills the pane; a package's card takes the
       same height only so it can centre itself in it (see .lap-sec--pkg-center).
       Video and audio keep block flow — the description editor scrolls. */
    /* An embed fills too: the frame is a live page, and the more of it is on
       screen the more the preview is actually worth checking before publishing. */
    /* A page editor fills for the same reason a document viewer does — it is the
       thing being worked on, and a short box in a tall panel wastes the panel. */
    /* `package` joined them 2026-09-21 (owner call: *"when SCORM is uploaded the
       preview box takes the remaining height left after the header and the
       description button"*). A running module is the same kind of thing as a
       document viewer — the object itself, being looked at — and the argument
       for letting it have the room is the one already written above. */
    const fillStages = { document: true, embed: true, richtext: true, blocks: true, package: true };
    const fills = st.phase === 'ready' && !!fillStages[typeCfg().stage];
    dom.body.classList.toggle('lap__body--fill', fills);

    const key = mainKey();
    if (key === lastMainKey && dom.body.firstChild) {
      /* Nothing this pane draws has changed. The one value that can still have
         moved underneath it is the name — a metadata read fills it in from the
         file — so it is written straight to the input, and only when the admin
         is not in it. Re-rendering to deliver one string would take the caret
         out of whatever they were typing. */
      const box = dom.body.querySelector('#lapTitleInput');
      if (box && box !== document.activeElement && box.value !== st.title) {
        box.value = st.title;
      }
      return;
    }
    lastMainKey = key;

    /* The player holds blob URLs for every asset it unpacked, so the OLD one has
       to be told before its host is thrown away — `renderMain` replaces the whole
       pane. Unconditional: cheap when nothing is mounted, and skipping it on the
       branches that "cannot" have a player is how a leak gets in. */
    if (window.LMSScormPlayer) { LMSScormPlayer.destroy(); }
    /* THE BANNER LEADS THE PANE `[Figma qQgKJmYhSgDt0UUZdRoMWW 639-29093]`, above
       the name — it is about the whole record, so it cannot sit under one field,
       and a warning the admin scrolls past is a warning that did not happen.
       In the library scope the diff is this module's. In a course it is the
       HOST's or it is nothing: a placement's overrides are a different mechanism
       with a different meaning, so `CRS-03` tells that story through
       `st.pendingChanges` and a host that supplies none still gets no banner —
       which is what every course-scope mount did before 2026-10-21. */
    /* 🚩 NOT FOR A LIBRARY PLACEMENT (owner call: the only editable fields on one
       are name and description, and each carries its own inline revert — a
       top-of-pane banner with a Discard-all is a second, blunter way to undo the
       two things a field revert already undoes one at a time, and the top of this
       pane is exactly what the same owner call is trying to quieten. The course's
       own whole-course Discard (`#cbUnpubAll`) is unaffected; this is the per-item
       banner only. `syncBanner` carries the same guard so a keystroke cannot add
       back what the full render leaves out. */
    const pending = hasUnpublishedBanner();
    /* 🚩 THE VERSION NOTICE LEADS THE UNPUBLISHED BANNER (2026-10-27), and both
       can be here: a placement can be behind the library AND carry this
       course's own edits. Standing fact first, this session's state second —
       the same order `CRS-03` puts its course banner above its error alert for.
       It is also the causal order: pressing Update now is what produces the
       banner underneath it. */
    dom.body.innerHTML = nameHeadHtml() + versionAlertHtml()
      + (pending && window.LMSUnpublished
        ? LMSUnpublished.bannerHtml(unpubBannerOpts())
        : '')
      + nameFieldHtml() + renderContent() + belowContentHtml()
      + (descInline() ? rteHtml(false) : '') + footPillsHtml();
    /* `contenteditable` takes its content as a PROPERTY, never as markup — the
       same contract `renderSettingsPane` keeps for the panel's copy. Written as
       markup it would re-escape itself on every repaint. */
    /* EVERY editor in the pane, not just the description's. Free Text now draws
       two — its page and its description — and hydrating only the first left the
       second permanently empty. `hydrateRtes` is unconditional for the same
       reason the SCORM destroy above it is: cheap when there are none, and
       skipping it on the branches that "cannot" have one is how the next type to
       grow a second editor breaks silently. */
    hydrateRtes(dom.body);
    /* 🚩 AFTER THE EDITORS ARE HYDRATED AND BEFORE THE PLAYERS MOUNT. After,
       because `hydrateRtes` writes into surfaces this has just made read-only
       and would otherwise be setting content on an element the pass had not
       seen; before, because the players draw their own controls and nothing in
       `LOCK_STRIP` should ever be allowed to reach them. */
    if (st.libraryRef) { lockRegion(dom.body.querySelector('[data-lap-locked]')); }
    /* After the host is in the document, never before — `mount` looks it up by
       id. Fire-and-forget: it unpacks asynchronously and paints itself. */
    const pkg = scormBytes();
    if (pkg && window.LMSScormPlayer && dom.body.querySelector('#lapScormHost')) {
      LMSScormPlayer.mount('lapScormHost', {
        bytes: pkg, name: st.title || (st.source && st.source.name), standard: 'scorm',
        showAs: st.settings && st.settings.showAs,
        /* The runtime-call log is for VERIFYING the handshake, which is `OBJ-06`'s
           job; this surface is authoring and wants the slot for Remove instead.
           🚩 NONE at all for a borrowed object (2026-10-26) — the player mounts
           AFTER `lockRegion` has run, so its Remove would be the one authoring
           control in the pane that survived the lock. Withheld at the source
           rather than stripped afterwards, because the pass cannot see a button
           that does not exist yet. */
        /* 🚩 A LIBRARY PLACEMENT GETS THE WAY OUT HERE, beside *Open full window*
           (owner call: for SCORM the `Edit in library` sits in the player's bar
           where Remove would be). It is a link action — no host handler — so it
           survives the mount-after-`lockRegion` order that withheld Remove, for
           the same reason the content stage's button does: it is navigation, not
           an authoring control. The top banner drops in step (`contentExitBtnShown`). */
        actions: st.libraryRef
          ? [{ id: 'lapLibEdit', label: 'Edit in library', href: libraryHref(),
               tooltip: lockedSentence(), external: true }]
          : [{ id: 'lapRemove', label: 'Remove', danger: true }],
      });
    }
    /* `GLB-37` after its markup is in the document, same contract as the SCORM
       player. The uploaded `File` goes with it: the waveform is decoded from
       the real bytes or it is not drawn, and this is the only place that still
       has them. */
    const bar = dom.body.querySelector('[data-lms-aud]');
    if (bar && window.LMSAudioPlayer) {
      LMSAudioPlayer.mount(bar, { file: (st.source && st.source.blob) || null });
    }
  }

  /** Details and Settings, inside the docked settings panel. */
  /**
   * ONE PANE, AND EACH FRAME SHOWS THE HALF IT OWNS.
   * ---------------------------------------------------------------------------
   * Two owner calls on 2026-09-08, and the second one sharpened the first.
   *
   * "Keep only these settings here, not 2 tabs" removed the Details/Settings tab
   * strip: the drawer is called Settings, everything in it is settings, and two
   * clicks to see one object's configuration with no way to scan it was
   * structure for its own sake.
   *
   * Then: *"the LO details will be editable only from the LO page edit mode —
   * here the course is priority, so we need to only show in course settings."*
   * So the drawer is not both halves concatenated. It is ONE half, chosen by
   * scope:
   *
   *   `library` — the object's own attributes: provider, folder, skills,
   *               competencies, tags. What the record IS, wherever it is used.
   *   `course`  — the course's decisions about this placement: launch, playback,
   *               visibility. How the object BEHAVES here.
   *
   * That is the 2026-09-02 course-only rule read in both directions at once, and
   * it is why an admin standing in a course cannot retag the shared object from
   * there: the course is not where that belongs, and a field that edits every
   * other course's copy has no business in a course's own drawer.
   *
   * KEYED ON `context`, NOT `scope` (owner correction 2026-09-08). I had it on
   * scope so that a newly created object — `scope: 'library'` until the course is
   * published — would keep its details half and its skills reachable. The owner's
   * rule is simpler and does not have an exception: *"why is a newly created
   * object opening this LO settings panel in course builder — it should open the
   * course related settings panel."* Where you are standing decides what the
   * drawer holds. A course builder never edits the library.
   *
   * 🚩 That leaves a pending object with NO route to its own skills, folder or
   * tags until the course is published — see §12.85, and see
   * `commitPendingObjects`, which is where `L2` had to be honoured as a result.
   */
  /* ONE PANEL, TWO MODES (owner call 2026-09-09). Description moved out of the
     stage and into a panel of its own; rather than mount a second overlay with
     the same width, shadow and slide, `#lapPanel` answers to a mode. The head's
     title and the body both follow it, so the two surfaces cannot drift apart in
     chrome — and closing is one path, not two. */
  function renderSettingsPane() {
    /* Any `GLB-23` open in here is about to have its wrapper replaced, and its
       list is portalled to `<body>` — so closing it first is what puts the list
       back where it belongs. Without this a repaint mid-interaction orphans a
       fixed-position list in the body with nothing to close it. (The MULTI
       variant must not reach this at all: see `patchReusePick`.) */
    if (window.LMSDropdown) { LMSDropdown.close(); }
    if (st.panelMode === 'description') {
      dom.setBody.innerHTML = `<div class="lap-sec lap-sec--flush">${rteHtml(true)}</div>`;
      hydrateRtes(dom.setBody);
      return;
    }
    /* RESOURCES — files hanging off the object itself (owner call 2026-09-30).
       -----------------------------------------------------------------------
       `GLB-38` draws it; this module owns neither the bytes nor the record. The
       host says where the list lives (`onResourceList`) and where a change goes
       (`onResourceSave`), which is the same division `CRS-03` already keeps for
       the panel IT draws — and the reason that panel can stay where it is
       rather than being dragged in here.

       It lives on the EDITOR's panel, not on either page's, because the editor
       is what both hosts mount: `#lapPanel` is injected by this module, so
       `OBJ-02` gets the surface without its HTML gaining an aside it would then
       own a second copy of. */
    if (st.panelMode === 'version') {
      /* 🚩 THE SAME RENDERER `DOM-129` USES, NOT A LIST OF VALUES (owner call
         2026-10-27: *"this should be the same preview panel like we have for
         LO, just that this shows the preview of previous version, why is it
         text details here"*).
         ---------------------------------------------------------------------
         The first build drew a key/value table, on the reading that a snapshot
         holds details and never a file — which was true of the SEED rather than
         of versioning, and answering a data gap with a different component is
         how one idea ends up with two surfaces. The snapshots carry content
         now (`_versions.seed.js`), and this calls `LMSLoPreview.stage` and
         `.description` — the registered parts `OBJ-01`'s preview panel is
         itself made of — so the two previews cannot drift apart even while
         they live in different panels (§12.214).
         🚩 THE VALUES THAT ARE NOT CONTENT STILL GET A LIST, under the stage:
         a version moved the duration or the status and the stage cannot show
         it. Preview first, facts under it — the order `DOM-129` already keeps
         for the description. */
      const rec = versionRecord(st.versionPreview);
      const stage = (window.LMSLoPreview && LMSLoPreview.stage(rec)) || '';
      const fills = !!(window.LMSLoPreview && LMSLoPreview.fillsPane(stage));
      dom.setBody.classList.add('lap__body--vpreview');
      dom.setBody.classList.toggle('is-scroll', !fills);
      dom.setBody.innerHTML = `<div class="lo-preview-fill">${stage}</div>`
        + ((window.LMSLoPreview && LMSLoPreview.description(rec)) || '')
        + versionPreviewHtml();
      /* After the body exists: the document viewer binds its own toolbar and a
         package unzips into a container the stage only reserves. */
      if (window.LMSLoPreview) { LMSLoPreview.mount(rec); }
      return;
    }
    dom.setBody.classList.remove('lap__body--vpreview', 'is-scroll');
    if (st.panelMode === 'resources') {
      const items = resourceListWithRemoved();
      dom.setBody.innerHTML = items.length
        ? LMSMaterials.list(items, {
            pick: 'lap-res-pick', open: 'data-lap-res-open', label: 'resource' })
        : LMSMaterials.empty({
            pick: 'lap-res-pick', label: 'resource',
            title: 'No resources yet',
            /* Named as what they DO for a learner rather than as what they are:
               *attachment* describes the mechanism, and the admin is choosing
               whether a transcript or a worksheet belongs here. */
            body: `Slides, transcripts, worksheets — anything a learner should be able to download beside this ${esc(typeCfg().noun)}.`,
          });
      return;
    }
    /* BOTH HALVES IN A COURSE (owner call 2026-09-22).
       -------------------------------------------------------------------------
       *"Think of it like the settings panel we have in the LO page where we
       create independent LOs — those are LO-related settings. But when they are
       added to a course there are some course-linked LO settings like seek and
       autoplay for videos, popup embed for SCORM. These two panels are
       different, but since the user can create an LO inside the course also, we
       need LO-level settings in the panel inside the course builder as well."*

       Exactly right, and it was a real hole: an object CREATED in a course could
       never be given a provider, a category, a space or a language, because the
       only panel that offers those is the one this context did not render. The
       panel had been an either/or since the drawer became "the course's settings
       only" on 2026-09-08 — which was true of what it CONTAINED and false of
       what the admin needed from it.

       NAMED BY SCOPE, because scope is the whole difference and it is what an
       admin needs to know BEFORE they type, not after.

       AND THE FIRST GROUP'S REACH DEPENDS ON WHICH OBJECT IT IS — which is the
       part it would have been easy to get wrong, and the first draft of this did:

         PENDING (created here, `scope: 'library'`) — the node IS the record.
           Everything in the group becomes the library object at course publish,
           which is exactly why the owner asked for this: an object created in a
           course could not be given a provider, a category, a space or a
           language, because the only panel offering those was the one this
           context did not render.

         EXISTING (`scope: 'course'`) — a change here is a course-local OVERRIDE
           and does NOT touch the library copy. That is the 2026-09-08 owner call
           ("this used to write the store and say 'updated in the library too',
           which is the behaviour the owner removed"), and `onSave` still honours
           it: only the fields that DIFFER are written, onto the node.

       So the hint is written from `st.scope`, and the two sentences say opposite
       things because the two cases do. A single sentence covering both would
       have to be vague enough to be useless, or wrong for one of them.

       This also replaces the panel subtitle's old promise — it read *"settings
       for this course only"*, which stops being true the moment half the panel
       is not.

       THE NAMES ARE THE OWNER'S (2026-09-22): **Course linked settings** and
       **Object settings**. Mine were *In this course* / *The object*, which named
       the SCOPES; the owner's name the SETTINGS, which is what the reader is
       looking for in a panel called Settings — and "course linked" says the
       relationship rather than only the location. */
    /* IN THIS COURSE FIRST (owner call 2026-09-22: *"keep this first and the
       object after that"*). This panel is reached from inside a course, and the
       placement's own settings are what the admin came for; the library fields
       are the wider context they are set against. Ordering by what the surface
       is FOR rather than by scope width — and the two are opposites here, which
       is why the first arrangement read backwards. */
    /* `pending` (`st.scope === 'library'`) went with the *Object settings*
       heading — it only ever chose between that heading's two hints. The scope
       distinction it named is still live and still drives `onSave`; it just has
       nothing to print any more. */
    /* A TYPE CAN HAVE NONE (File & PDF, 2026-09-22), and then the group is not
       drawn at all — a heading with a tooltip over an empty box is worse than
       the absence it is describing. Asked of the rendered output rather than of
       the type's list, because `LIBRARY_ONLY` filters that list and the empty
       state renders copy of its own: what matters is whether anything came out. */
    const courseBody = renderSettings();
    const hasCourseSettings = !!String(courseBody || '').trim();

    /* 🚩 BOTH SCOPE GROUPS ARE HIDDEN (owner call 2026-10-05: *"hide all course
       linked settings in the LO settings since we will be moving all these to
       course level settings. and hide object settings as a header as well"*).
       ---------------------------------------------------------------------
       The split was right for a panel holding both scopes, and the owner is
       removing one of them: course-linked settings move up to the COURSE, where
       a decision about how an object behaves in a course belongs beside the
       other decisions about that course. What is left in here is the object
       itself — so the *Object settings* heading would be a label on the only
       thing in the box, which is the same noise the heading was introduced to
       remove when there were two.

       🚩 HIDDEN, NOT DELETED. `renderSettings`, `SHOW_COURSE_SCOPE` and
       `scopedGroup` all stay, and `hasCourseSettings` is still computed — the
       per-type course settings are REAL (`showInCourse` and the rest are written,
       read and honoured by `CRS-03`'s outline) and the destination they are
       moving to is not built yet. Deleting the renderer would mean rebuilding it
       from the type table when that lands. One flag, one place; §12.172 records
       what has to exist before it is turned off for good. */
    const SHOW_COURSE_SCOPE = false;

    /* 🚩 NO BANNER IN THE PANEL (owner call 2026-10-13: *"remove this banner"*).
       -------------------------------------------------------------------------
       It was added an hour earlier on the reasoning that the drawer OVERLAYS the
       pane, so the banner on the form is hidden behind it. True, and answered
       better by the thing that arrived in between: the gear and the clip now
       carry a dot, so the admin learns there is held-back work BEFORE opening
       the drawer, and the `Previous:` chips inside it say exactly which fields.
       The banner was then a third statement of one fact, and the only one of the
       three that cost a band across the top of every settings pane.

       The pane's own banner stays — it is the record-level statement, it has the
       Discard the panel must not have, and nothing covers it. */
    const body = (st.context === 'course'
      ? (SHOW_COURSE_SCOPE && hasCourseSettings
          ? scopedGroup('Course linked settings',
              `How this ${esc(typeCfg().noun)} behaves here. Nothing in this group leaves this course.`,
              `<div data-lap-settings>${courseBody}</div>`)
          : '')
        + renderDetails()
      : renderDetails());

    /* 🚩 A BORROWED OBJECT'S SETTINGS ARE READ-ONLY, WITH A WAY OUT (owner
       call 2026-10-26 — see `libraryRef`).
       ---------------------------------------------------------------------
       What this pane holds in a course is `renderDetails()` — the OBJECT's own
       attributes: provider, category, skills, competencies, tags. Editing them
       from here wrote a course-local override, which is the mechanism working
       exactly as designed and the wrong answer to the question the owner is
       actually asking: a skill is a fact about the object, and a course holding
       its own private spelling of it is how the taxonomy stops being the moat.
       (The same argument the 2026-09-21 call made about credits and duration,
       now applied to the rest of the pane.)

       🚩 READ-ONLY, NOT HIDDEN. The values are still what the admin came to
       check — *is this the object tagged with the skill I need?* — and a pane
       that answered that by showing nothing would send them to another tab to
       find out what they had just added.

       🚩 AND THE WAY OUT IS A REAL ONE, AT THE TOP (owner call 2026-10-27,
       moving it off the footer). A locked surface with no route is a dead end;
       this is the same shape the Course Code padlock takes, one size up. It
       rides in the BANNER now, beside the sentence that explains the lock —
       the admin reads *why* and *where instead* in one line, rather than
       reading the why at the top and scrolling a pane of read-only fields to
       find out there was a way out. Same banner, same words, same button as
       the content stage and `CRS-03`'s resources panel.

       New TAB, deliberately: this builder holds an unsaved course draft and
       has no unload guard, so a same-tab redirect would silently throw the
       admin's course edits away to go and fix a tag. §12.80 is the entry where
       that trap was last met.

       🚩 THE BANNER IS OUTSIDE THE LOCKED REGION. `--all` is
       `pointer-events: none`, so a link inside it would be the one control on
       the surface that looks pressable and is not. */
    dom.setBody.innerHTML = st.libraryRef
      ? lockedBannerHtml()
        + `<div class="lap-locked lap-locked--all" data-lap-locked aria-readonly="true">${body}</div>`
      : body;
    if (st.libraryRef) { lockRegion(dom.setBody.querySelector('[data-lap-locked]'), true); }
  }

  /* One scope, titled, with its reach ON THE DOT (owner call 2026-09-22: *"don't
     remove, move it to hover info tooltip"*, correcting *"remove this subtext"*).
     The sentence is still the whole point of splitting the groups — an admin has
     to know the reach before they type — but it is read ONCE and then known,
     where a permanent two-line paragraph over each group makes every later visit
     pay for the first one. `GLB-16`'s dot is the affordance this panel already
     uses for exactly that, on every field label in it; the same call `ILT-02`'s
     Sessions heading took on 2026-09-09. */
  function scopedGroup(title, hint, body) {
    return `
      <div class="lap-scope">
        <p class="lap-scope__title">${esc(title)}${infoDot(hint)}</p>
        ${body}
      </div>`;
  }

  function render() {
    renderMain();
    renderSettingsPane();
    renderFoot();
    /* 🚩 AND THEN RECONCILE THE CHIPS (2026-10-27).
       -------------------------------------------------------------------------
       `renderMain` returns EARLY when `mainKey()` has not moved — which is right
       for the stage (nothing it draws has changed) and wrong for the chips,
       because the key fingerprints what the pane DRAWS and a `Previous:` chip is
       about what the pane DIFFERS FROM. Nothing that moves the diff is in the
       key, and nothing should be: adding the diff to it would rebuild the whole
       stage — player, viewer and all — every time a value changed.

       So the two are separated. The key decides whether the pane is rebuilt;
       this writes the chips and the banner into whatever is standing afterwards,
       from the same `pendingChanges()` the full render uses. It is the function
       that already exists for exactly this and runs on every keystroke, so the
       cost is one the pane pays constantly anyway.

       Found by `CRS-03`'s version adoption: *Update now* changes no field the
       fingerprint can see, so the pane kept the empty slots it was built with
       and the chips the admin was promised never appeared. */
    syncPending();
  }

  /**
   * RESTORE A VERSION INTO THE FORM — not into the record (owner call
   * 2026-10-27: *"when user clicks on restore, it should apply changes to every
   * field with the content settings from that version and show the previous at
   * field level"*).
   * ---------------------------------------------------------------------------
   * 🚩 THIS IS WHAT UNBLOCKS §12.197. That note says this page *still cannot
   * restore* because *a restore rewrites the record this page is currently
   * editing, and there is no re-hydrate path that would put the editor onto the
   * restored values without throwing away whatever is in the form*. Both halves
   * are answered by not writing the record at all: the snapshot's values are
   * typed INTO the form, as if the admin had typed them, and everything
   * downstream follows for free —
   *   · `GLB-45`'s diff is live against the PUBLISHED baseline, so every field
   *     the version moves gets its `Previous:` chip and the banner appears;
   *   · nothing reaches learners, or even the store, until the admin saves —
   *     which is the review step a silent rewrite never had;
   *   · and the restore is discardable by the Discard the banner already
   *     carries, so "throwing away whatever is in the form" became "the admin
   *     can see both and choose".
   * `OBJ-01`'s `restoreObjectVersion` keeps its own shape (write a NEW version
   * immediately): it has no editor to type into, and a table can simply repaint.
   * Two surfaces, two honest answers, which is what §12.197 was asking for.
   *
   * 🚩 IT APPLIES WHAT THE SNAPSHOT HAS, AND NO MORE. `_versions.seed.js` stores
   * PARTIAL snapshots — title, status and duration — because that is what the
   * preview needs to demonstrate a restore honestly (§12.36: there is no version
   * table, so nothing records what the content was). So *every field* means
   * every field the version actually carries; a snapshot that gains content
   * later will flow through here untouched. The count is returned so the caller
   * can say what moved rather than promising the whole record.
   *
   * 🚩 `status` IS DELIBERATELY NOT APPLIED. It is the record's lifecycle, not a
   * field on this form — restoring v1 of an object that was archived at the time
   * must not archive the live one, and the editor has no control that would show
   * it had happened.
   *
   * @returns {string[]} the labels of the fields that moved.
   */
  function applyVersion(snap) {
    if (!st || !snap) { return []; }
    const moved = [];
    if (typeof snap.title === 'string' && snap.title !== st.title) {
      st.title = snap.title; moved.push('Name');
    }
    if (typeof snap.descriptionHtml === 'string' && snap.descriptionHtml !== st.descriptionHtml) {
      st.descriptionHtml = snap.descriptionHtml; moved.push('Description');
    }
    if (typeof snap.contentHtml === 'string' && snap.contentHtml !== st.contentHtml) {
      st.contentHtml = snap.contentHtml; moved.push('Content');
    }
    if (st.settings && 'durationMinutes' in snap
        && st.settings.durationMinutes !== snap.durationMinutes) {
      st.settings.durationMinutes = snap.durationMinutes; moved.push('Duration');
    }
    if (!moved.length) { return moved; }
    /* 🚩 DIRTY, AND REBUILT. `touch()` alone patches the chips and the banner
       but leaves the INPUTS holding the old values — this writes `st` behind
       them, so the pane has to be redrawn. `lastMainKey = null` because
       `mainKey()` fingerprints what the pane DRAWS and a restored title is not
       in it, which is the same gap `render()`'s own `syncPending()` closes one
       step later. */
    st.dirty = true; st.savedAt = null;
    lastMainKey = null;
    render();
    return moved;
  }

  /* ---- `DOM-117` host --------------------------------------------------
     Wired ONCE against `dom.body`: every listener is delegated, so re-rendering
     the canvas underneath them costs nothing and rebinding would stack a
     duplicate on every keystroke.

     The two overlays are portalled to `<body>` and fixed-positioned, for the
     reason `GLB-23` is: the pane scrolls, and `overflow-y: auto` makes both axes
     scrollable, so an absolutely-positioned popover near the bottom is clipped. */
  let blocksWired = false;
  let chooserAt = null;        // insertion index the chooser was opened for
  let mediaTarget = null;      // { blockId, key }

  function pgOverlay(id, cls) {
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement('div');
      el.id = id;
      el.className = cls;
      el.hidden = true;
      document.body.appendChild(el);
    }
    return el;
  }

  function placePop(el, anchor) {
    const r = anchor.getBoundingClientRect();
    el.style.position = 'fixed';
    el.hidden = false;
    const h = el.offsetHeight;
    const w = el.offsetWidth;
    /* Right-aligned to the anchor and flipped up when short of room — the pane is
       720px wide and a 400px chooser hanging off the left edge lands off-panel. */
    el.style.left = Math.max(12, Math.min(r.left, window.innerWidth - w - 12)) + 'px';
    el.style.top = (r.bottom + h + 12 > window.innerHeight
      ? Math.max(12, r.top - h - 6) : r.bottom + 6) + 'px';
  }

  function closeChooser() {
    chooserAt = null;
    const el = document.getElementById('lapPgChooser');
    if (el) { el.hidden = true; }
  }
  function openChooser(index, anchor) {
    const el = pgOverlay('lapPgChooser', 'pg-chooser');
    el.innerHTML = LMSPageComposer.chooserHtml();
    chooserAt = index;
    placePop(el, anchor);
  }

  function closeMedia() {
    mediaTarget = null;
    const el = document.getElementById('lapPgMedia');
    if (el) { el.hidden = true; }
  }
  /* The library first, a URL second. `DOM-85` already holds the tenant's assets,
     and asking for a URL when the picture is one click away is how an admin ends
     up pasting a broken link. */
  function openMedia(blockId, key, anchor) {
    const el = pgOverlay('lapPgMedia', 'pg-mediapop');
    const b = st.pageBlocks.find(x => x.id === blockId) || {};
    const lib = window.LMS_MEDIA_LIBRARY || [];
    el.innerHTML = `
      <p class="pg-mediapop__title">Choose an image</p>
      <div class="pg-mediapop__grid">
        ${lib.map(m => `<button type="button" class="pg-mediapop__tile${m.url === b[key] ? ' is-on' : ''}"
             data-pg-pick="${esc(m.url)}" data-tooltip="${esc(m.name)}">
             <img src="${esc(m.url)}" alt="${esc(m.name)}"></button>`).join('')}
      </div>
      <label class="pg-mediapop__url">
        <span class="cf-field__label">…or paste an image URL</span>
        <input class="sds-input" type="url" id="lapPgMediaUrl" value="${esc(b[key] || '')}"
               placeholder="https://…">
      </label>
      ${b[key] ? '<button type="button" class="pg-mediapop__clear" data-pg-pick="">Remove the image</button>' : ''}`;
    mediaTarget = { blockId, key };
    placePop(el, anchor);
  }

  function setBlockField(blockId, key, value) {
    st.pageBlocks = st.pageBlocks.map(b => b.id === blockId ? { ...b, [key]: value } : b);
    touch();
  }

  function wireBlocks() {
    if (blocksWired) { return; }
    blocksWired = true;

    LMSPageComposer.wire(dom.body, {
      get: () => (st ? st.pageBlocks : []),
      set: next => { if (st) { st.pageBlocks = next; touch(); } },
      rerender: id => { if (st) { st.openBlockId = id; render(); } },
      select: id => { if (st && st.openBlockId !== id) { st.openBlockId = id; renderSelection(); } },
      chooserIndex: () => chooserAt,
      openChooser, closeChooser, openMedia,
      /* No `render()` on a keystroke — it would take the caret with it. The footer
         reads the word count and the section count, so only those repaint. */
      onEdit: () => { touch(); renderFoot(); renderCount(); },
      onRemove: (block, at) => {
        const def = LMSPageComposer.SECTIONS[block.kind];
        LMSToast.show(`“${def ? def.label : 'Section'}” removed.`);
      },
    });

    /* Design ↔ Code, and the Code view itself. */
    /* 🚩 THE NAME'S ERROR ARRIVES ON BLUR (2026-10-27), which is the one moment
       an empty required field means *left empty* rather than *not filled in
       yet*. `focusout`, not `blur`: blur does not bubble, and this listener is
       delegated on the body like every other in this module.
       The Save button is already quiet (`canSave`), so without this the admin
       would meet a dead primary with nothing on the pane explaining it — a
       disabled control and no reason is the failure this pairs with. */
    dom.body.addEventListener('focusout', e => {
      if (!st || e.target.id !== 'lapTitleInput') { return; }
      if (st.titleTouched) { return; }
      st.titleTouched = true;
      syncTitleError();
    });
    dom.body.addEventListener('click', e => {
      const seg = e.target.closest('[data-page-view]');
      if (!seg) { return; }
      st.pageView = seg.dataset.pageView;
      closeChooser(); closeMedia();
      render();
    });
    dom.body.addEventListener('input', e => {
      if (e.target.id !== 'lapPageCode') { return; }
      /* Parsed on every keystroke, but the canvas is NOT re-rendered — the admin is
         typing in the textarea, and rebuilding it under them would be unusable.
         Switching back to Design shows the result. */
      st.pageBlocks = LMSPageComposer.fromHtml(e.target.value);
      touch(); renderFoot(); renderCount();
    });

    /* The two portalled overlays. Delegated on `document`, because they are not
       inside `dom.body` any more. */
    document.addEventListener('click', e => {
      const chooser = document.getElementById('lapPgChooser');
      const mediaPop = document.getElementById('lapPgMedia');
      if (chooser && !chooser.hidden) {
        if (e.target.closest('[data-pgc-close]')) { closeChooser(); return; }
        const add = e.target.closest('[data-pgc-add]');
        if (add) {
          const b = LMSPageComposer.newBlock(add.dataset.pgcAdd);
          const next = st.pageBlocks.slice();
          next.splice(chooserAt == null ? next.length : chooserAt, 0, b);
          st.pageBlocks = next;
          touch(); closeChooser();
          st.openBlockId = b.id; render();
          return;
        }
        if (!chooser.contains(e.target) && !e.target.closest('[data-pgc-open]')) { closeChooser(); }
      }
      if (mediaPop && !mediaPop.hidden) {
        const pick = e.target.closest('[data-pg-pick]');
        if (pick && mediaTarget) {
          setBlockField(mediaTarget.blockId, mediaTarget.key, pick.getAttribute('data-pg-pick'));
          const id = mediaTarget.blockId;
          closeMedia(); st.openBlockId = id; render();
          return;
        }
        if (!mediaPop.contains(e.target) && !e.target.closest('[data-pgc-media]')) { closeMedia(); }
      }
    });
    document.addEventListener('input', e => {
      if (e.target.id !== 'lapPgMediaUrl' || !mediaTarget) { return; }
      setBlockField(mediaTarget.blockId, mediaTarget.key, e.target.value);
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') { return; }
      const c = document.getElementById('lapPgChooser');
      const m = document.getElementById('lapPgMedia');
      if (m && !m.hidden) { closeMedia(); e.stopPropagation(); return; }
      if (c && !c.hidden) { closeChooser(); e.stopPropagation(); }
    }, true);
  }

  /* Selection is a class, not a re-render: clicking into a section to type must
     not rebuild the element the caret just landed in. */
  function renderSelection() {
    dom.body.querySelectorAll('.pg-sec').forEach(el =>
      el.classList.toggle('is-selected', el.dataset.pgcBlock === st.openBlockId));
  }

  function renderCount() {
    const el = dom.body.querySelector('.lap-blocks__count');
    if (el && st) {
      el.textContent = `${st.pageBlocks.length} section${st.pageBlocks.length === 1 ? '' : 's'}`;
    }
  }

  /* Words, not characters, once the editor is a page: nobody writes to a character
     count, and the word count is what the reading-time estimate is built on. */
  /**
   * @param {Element} [surface] which editor to count. Omitted, every editor in
   *   both roots is counted — the safe default for a caller that has just
   *   re-rendered and does not know how many are on screen.
   *
   * It used to take none and GUESS: `dom.body` if it held a `#lapRteSurface`,
   * otherwise `dom.setBody`. That worked only while one editor existed at a
   * time, and it had already been wrong once — the description panel's count sat
   * at "0 characters" over a full paragraph. Given the surface, it walks up to
   * that editor's own foot, so two on one pane each count themselves.
   */
  function updateRteCount(surface) {
    if (!surface) {
      [dom.body, dom.setBody].forEach(root => {
        if (root) { root.querySelectorAll('[data-rte-surface]').forEach(updateRteCount); }
      });
      return;
    }
    const rte = surface.closest('.sds-rte');
    const out = rte && rte.querySelector('[data-rte-count]');
    if (!out) { return; }
    if (surface.dataset.field === 'contentHtml') {
      const n = countWords(surface.textContent);
      out.textContent = n
        ? `${n} word${n === 1 ? '' : 's'} · about ${readingMinutes(n)} min to read`
        : 'Empty';
      return;
    }
    const n = surface.textContent.trim().length;
    out.textContent = `${n} character${n === 1 ? '' : 's'}`;
  }

  /* Every path out of the editor goes through here: a toolbar press, a block
     change and typing all have to write to the same field and keep the count and
     the duration estimate in step. Three call sites doing it by hand is how one of
     them ends up not saving. */
  function commitRte(surface) {
    if (!surface) { touch(); return; }
    const field = surface.dataset.field || 'descriptionHtml';
    st[field] = surface.innerHTML;
    updateRteCount(surface);
    /* A page's duration is genuinely derivable — the text is right here — so it is
       prefilled from the word count until someone types over it. This is the one
       type where reading pace is not a guess about a file we cannot read. */
    if (field === 'contentHtml' && !st.durationTouched) {
      const words = countWords(surface.textContent);
      st.settings.durationMinutes = words ? readingMinutes(words) : null;
    }
    touch();
  }

  const countWords = text => (String(text).trim().match(/\S+/g) || []).length;
  /* 200 words a minute, and never zero: a one-line page still takes a moment, and
     a duration of 0 would report as "no time at all" in CPD. */
  const readingMinutes = words => Math.max(1, Math.round(words / 200));

/* 🚩 `syncPending()` RUNS ON EVERY KEYSTROKE, and it is the whole of the
   real-time chip behaviour (owner call 2026-10-22). It patches slots in place
   rather than repainting — see `pendingChanges` for why the pane must not be
   rebuilt here, and `prevSlot` for what makes patching possible.
   AFTER `renderFoot`, so the frame has already been told the record is dirty:
   the chips are a detail of the pane and the footer is the gate on the act. */
  function touch() { st.dirty = true; st.savedAt = null; renderFoot(); syncPending(); }

  /* =========================================================================
     Source handling
     ========================================================================= */

  function startUpload(source) {
    // The incoming source waits here until it is fully read, so the progress row
    // can name it while `st.source` is still whatever was there before.
    const incoming = source;
    st.incoming = incoming;   // named in the progress row; `source` still holds
                              // the outgoing video so Cancel can restore it
    st.phase = 'uploading';
    st.uploadPct = 0;
    st.detailPhase = 'fetching';
    st.urlError = '';
    render();

    clearInterval(st.uploadTimer);
    // A local file is not really uploaded here; the bar paces the metadata read
    // so the Details tab's fetching state is visible rather than instant.
    st.uploadTimer = setInterval(() => {
      st.uploadPct = Math.min(100, st.uploadPct + (incoming.kind === 'file' ? 9 : 17));
      /* `renderMain()`, not `render()` — and unconditionally.
         -------------------------------------------------------------------
         This was `if (st.tab === 'content') { render(); }`, which stopped
         working the moment Content stopped being a tab: `st.tab` is now
         `details` or `settings`, so the condition was never true and the
         progress bar sat at 0% for the whole upload. A guard against a value
         that no longer exists reads as a guard that is simply never taken.
         `renderMain` is also the narrower call — the progress row is in the main
         pane, and re-rendering the settings drawer 11 times a second to animate
         a bar somewhere else is work for nothing. */
      renderMain();
      if (st.uploadPct >= 100) {
        clearInterval(st.uploadTimer);
        st.uploadTimer = null;
        finishUpload(incoming);
      }
    }, 90);
  }

  function finishUpload(source) {
    if (st.source && st.source.playableUrl && st.source.kind === 'file'
        && st.source !== source) {
      URL.revokeObjectURL(st.source.playableUrl);
    }
    st.source = source;
    st.incoming = null;
    st.phase = 'ready';
    /* READY, and possibly still processing (owner call 2026-09-08). Phase is what
       makes the form editable and the record savable, and both are wanted here —
       so a large file lands as ready with `processing` set, not held in a fourth
       phase that would have to re-grant all of it. */
    st.processing = needsProcessing(source);
    if (st.processing) { startProcessing(source); }
    if (!st.title) { st.title = source.suggestedTitle || ''; }
    /* A file the ADMIN attached is a change; a file the CALLER handed over is the
       panel's starting state. Marking the second dirty put a discard prompt in
       front of Back every time, over a change nobody made. */
    st.dirty = !st.seeding;
    st.seeding = false;
    st.savedAt = null;
    render();
    readMetadata(source);
  }

  /**
   * Processing finishes on its own.
   *
   * Simulated, exactly as the upload bar above it is simulated — there is no
   * transcoder here, and the alternative is a state the preview can enter and
   * never leave. The duration is a flat 6 seconds rather than scaled off the
   * file size: it is long enough to prove the admin is not blocked (type a name,
   * write a description, hit save while it runs) and short enough that nobody
   * demoing this has to wait out a 200 MB video.
   *
   * 🚩 The real thing is server-side and OUTLIVES THE PAGE, which this cannot
   * model: `close()` clears the timer, and a record saved mid-processing carries
   * no processing flag (see `buildRecord`), so re-opening it shows a finished
   * object. §12.83.
   */
  function startProcessing(source) {
    clearTimeout(st.processTimer);
    st.processTimer = setTimeout(() => {
      /* The editor may have been torn down, or the source swapped out from under
         the timer — check both before touching state that may be someone else's. */
      if (!st || st.source !== source) { return; }
      st.processing = false;
      st.processTimer = null;
      renderMain();
      renderFoot();
      LMSToast.success(`“${source.name}” has finished processing — it is ready to publish.`);
    }, 6000);
  }

  /* Genuinely reads the media where the browser can. For an uploaded file this
     is real duration and real resolution — nothing simulated. Cross-origin
     platform pages cannot be read, and we say so rather than inventing a
     number that would flow into CPD reporting. */
  /* SCORM/xAPI: what a real unpack would report. There is no server to unzip the
     package here, so this is derived from the filename and clearly labelled as
     unread in the stage when absent — never invented silently. */
  /* Pulls the first page's words out of an Office file. A .docx/.xlsx/.pptx is a
     zip of XML, so the text is genuinely in the bytes we already hold — no server
     and no library. PDFs skip this: the browser renders those itself.

     Deliberately shallow. It reads visible text runs and stops; it does not
     reconstruct layout, styles, or reading order across shapes. Anything more is
     the converter's job, and the note under the preview says so. */
  /* `GLB-22` does the reading. It used to be a private zip walker right here;
     `OBJ-05` needs the same text out of the same files, and two walkers would
     eventually disagree about what a deck contains. */
  async function readDocumentText(source) {
    const fmt = source.fileFormat || guessFileFormat(source);
    if (fmt === 'pdf' || !source.blob) { render(); return; }
    st.docText = 'reading';
    render();
    const read = await LMSFileRead.readOfficeText(source.blob, fmt);
    /* `false`, not null: the stage reads it as "went through the converter and
       came back with nothing", which is what it has to say to the admin. */
    st.docText = read || false;
    render();
  }

  /* Reads the real imsmanifest.xml out of the uploaded zip rather than asserting a
     plausible one. The bytes are kept on the source too, so OBJ-06 can render the
     package the admin just uploaded instead of describing it. */
  async function readManifest(source) {
    st.manifest = {
      standard: st.type === 'xapi' ? 'xAPI (Tin Can) 1.0.3' : 'SCORM',
      entry: null, mastery: null, scos: null, reading: true,
    };
    render();

    try {
      /* BYTES FIRST, blob second. A package attached in THIS editor arrives as a
         live `blob`; one opened from a record that already holds it — anything
         `OBJ-05` created — arrives as `bytes` on the source, put there by
         `hydrate`. Reading only the blob is why an uploaded package showed
         "Manifest not read" while its zip was sitting in memory. */
      const bytes = source.bytes
        ? source.bytes
        : (source.blob ? new Uint8Array(await source.blob.arrayBuffer()) : null);
      if (!bytes) { throw new Error('no bytes'); }
      source.bytes = bytes;                       // for the preview panel

      const read = window.LMSScormPlayer && LMSScormPlayer.inspect
        ? await LMSScormPlayer.inspect(bytes) : null;
      st.manifest = read
        ? { standard: read.version ? `SCORM ${read.version}` : st.manifest.standard,
            entry: read.entry, mastery: read.masteryScore, scos: read.scoCount,
            title: read.title, reading: false }
        : { ...st.manifest, reading: false, unreadable: true };
    } catch (err) {
      st.manifest = { ...st.manifest, reading: false, unreadable: true };
    }
    st.detailPhase = 'ready';
    render();
  }

  function readMetadata(source) {
    const cfg = typeCfg();
    if (cfg.manifest) { readManifest(source); return; }
    if (!cfg.readsMetadata) {
      // A document has no measurable duration; the Settings tab asks for it.
      st.meta = { durationSeconds: null, width: null, height: null, posterUrl: null };
      st.detailPhase = 'ready';
      if (cfg.stage === 'document') { readDocumentText(source); } else { render(); }
      return;
    }
    const done = meta => {
      st.meta = meta;
      st.detailPhase = 'ready';
      if (st.settings.durationMinutes == null && meta.durationSeconds != null) {
        st.settings.durationMinutes = Math.max(1, Math.round(meta.durationSeconds / 60));
      }
      /* `st.tab` used to decide whether a full render was needed; the drawer is
         one pane now and the metadata read touches both it and the main pane. */
      render();
    };

    if (!source.playableUrl) {
      done({ durationSeconds: null, width: null, height: null, posterUrl: null });
      return;
    }

    /* An <audio> element for audio: a <video> tag will load an audio file's
       metadata, but videoWidth stays 0 and the intent is muddier. */
    const v = document.createElement(st.type === 'audio' ? 'audio' : 'video');
    v.preload = 'metadata';
    v.muted = true;
    let settled = false;
    const bail = () => {
      if (settled) { return; }
      settled = true;
      done({ durationSeconds: null, width: null, height: null, posterUrl: null });
    };
    v.addEventListener('loadedmetadata', () => {
      if (settled) { return; }
      settled = true;
      const meta = {
        durationSeconds: isFinite(v.duration) ? v.duration : null,
        width: v.videoWidth || null,
        height: v.videoHeight || null,
        posterUrl: null,
      };
      done(meta);
    });
    v.addEventListener('error', bail);
    setTimeout(bail, 6000);
    v.src = source.playableUrl;
  }

  function acceptFile(file) {
    if (!file) { return; }
    const cfg = typeCfg();
    if (file.size > cfg.maxBytes) {
      st.urlError = `${file.name} is ${fmtBytes(file.size)} — the limit is ${fmtBytes(cfg.maxBytes)}.`;
      render();
      return;
    }
    /* Packages and documents are checked by extension: a .zip arrives as any of
       four MIME types depending on the OS, and .docx has no useful prefix. */
    if (cfg.mimePrefix) {
      if (file.type && !file.type.startsWith(cfg.mimePrefix)) {
        st.urlError = `${file.name} is not ${cfg.noun === 'audio file' ? 'an audio file' : 'a ' + cfg.noun}.`;
        render();
        return;
      }
    } else {
      const exts = cfg.accept.split(',').filter(x => x.startsWith('.')).map(x => x.slice(1));
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      if (exts.length && !exts.includes(ext)) {
        st.urlError = `${file.name} is not a supported ${cfg.noun} — expected ${exts.join(', ').toUpperCase()}.`;
        render();
        return;
      }
    }
    const ext = (file.name.split('.').pop() || '').toUpperCase();
    startUpload({
      kind: 'file',
      name: file.name,
      suggestedTitle: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim(),
      sizeBytes: file.size,
      fileExt: ext,
      provider: typeCfg().providerField ? 'Internal L&D' : null,
      playableUrl: URL.createObjectURL(file),
      /* Kept separately from playableUrl: a document is never "played", and the
         two would otherwise imply the same thing. */
      previewUrl: URL.createObjectURL(file),
      blob: file,
      embedUrl: null,
      url: null,
    });
  }

  function acceptUrl(raw) {
    const value = (raw || '').trim();
    if (!value) { st.urlError = 'Paste a video URL first.'; render(); return; }
    const p = detectPlatform(value);
    if (!p) {
      st.urlError = 'That does not look like a valid http(s) URL.';
      render();
      return;
    }
    const last = decodeURIComponent(value.split('/').pop().split('?')[0] || '');
    startUpload({
      kind: 'url',
      name: p.embedUrl ? `${p.provider} video` : (last || p.provider),
      suggestedTitle: p.direct && last
        ? last.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim()
        : '',
      sizeBytes: null,
      fileExt: null,
      provider: p.provider,
      playableUrl: p.direct ? value : null,
      embedUrl: p.embedUrl,
      url: value,
    });
  }

  /* No upload phase and no fetching phase: nothing is being transferred and
     nothing across an origin boundary is readable, so a progress bar and a
     "fetching details" shimmer would both be theatre. The frame appears on the
     press, and Details is immediately editable — empty, but editable. */
  /* A BARE HOST IS A HOST, not a relative path (2026-09-28). `new URL` below
     resolves against the app, which is what lets a same-origin path work — and it
     meant `darwinbox.in` typed on its own resolved to
     `<this app>/preview/darwinbox.in`: same origin, http, no TLD to check, and so
     accepted as a local page that does not exist. Pasting a domain without its
     scheme is the single most likely thing to happen to this field, so it is read
     as one.

     Promoted ONLY when there is no scheme, no leading `/`, and the first segment
     is dotted and ends in letters — `/preview/embeds/x.html` (the seeded embed)
     keeps its slash and is untouched, and `embeds/x.html` has no dot in its first
     segment. 🚩 A bare `page.html` WOULD be promoted and then refused by the TLD
     rule; that is an acceptable trade for a field labelled *Embed URL* whose
     placeholder starts `https://`. */
  const hostish = v => /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(?::\d+)?(\/.*)?$/i.test(v);

  function acceptEmbedUrl(raw) {
    let value = (raw || '').trim();
    if (!value) { st.urlError = 'Paste the URL you want to embed.'; render(); return; }
    if (!/^[a-z][a-z0-9+.-]*:/i.test(value) && hostish(value)) { value = 'https://' + value; }
    /* Resolved against the app, so a same-origin path works as well as an absolute
       URL — the seeded embeds are served from this origin. */
    let u;
    try { u = new URL(value, location.href); } catch { u = null; }
    if (!u || !/^https?:$/.test(u.protocol)) {
      st.urlError = 'That does not look like a valid http(s) URL.';
      render();
      return;
    }
    /* A cross-origin embed must be https: a page framed over http inside an https
       app is blocked as mixed content, and it would fail silently at learner time.
       Same-origin is exempt — it inherits the app's own scheme. */
    if (u.protocol === 'http:' && u.origin !== location.origin) {
      st.urlError = 'Use an https:// URL — an http page is blocked as mixed content when framed.';
      render();
      return;
    }
    const sameOrigin = u.origin === location.origin;
    /* Same-origin is exempt for the same reason it is exempt from the https rule:
       it is this application's own page, it has no public TLD to check (`localhost`
       has none at all), and the seeded embeds are served from here. */
    if (!sameOrigin) {
      const tld = (u.hostname.split('.').pop() || '').toLowerCase();
      if (!EMBED_TLDS.includes(tld)) {
        /* Names the host back, because the admin pasted a long URL and the part
           being refused is four characters inside it. */
        st.urlError = `${u.hostname} is not a supported embed domain — `
                    + `only ${embedTldList} addresses can be framed.`;
        render();
        return;
      }
    }
    const host = sameOrigin ? 'This application' : u.hostname.replace(/^www\./, '');
    /* The provider follows the host until the admin edits it. Keeping the old value
       unconditionally meant changing the URL left the previous site's name on the
       bar and in Details — the object then described somewhere it no longer pointed. */
    const keepProvider = st.providerEdited && st.source && st.source.provider;
    st.urlError = '';
    st.source = {
      kind: 'url',
      name: host,
      // The host is the only thing a URL reliably tells us, so it seeds the provider.
      provider: keepProvider ? st.source.provider : host,
      sizeBytes: null, fileExt: null,
      /* Stored as the admin gave it, not as `new URL` resolved it: normalising a
         same-origin path to an absolute URL would bake this preview's port into
         the record. The one edit is the scheme added to a bare host above, which
         is the admin's own meaning made explicit — and it shows up in the field
         when this re-renders, so nothing is changed silently. */
      playableUrl: null, embedUrl: value, url: value,
    };
    st.urlDraft = value;
    st.phase = 'ready';
    st.detailPhase = 'ready';
    touch();
    render();
  }

  function removeSource() {
    clearInterval(st.uploadTimer);
    st.uploadTimer = null;
    /* The processing job goes with the file it was preparing. Left running, its
       timer would fire against a source that is no longer attached and announce
       that a removed video had finished — the `st.source !== source` guard in
       `startProcessing` catches that too, but stopping the timer is the honest
       half of the pair. */
    clearTimeout(st.processTimer);
    st.processTimer = null;
    st.processing = false;
    if (st.source && st.source.kind === 'file' && st.source.playableUrl) {
      URL.revokeObjectURL(st.source.playableUrl);
    }
    st.source = null;
    st.meta = null;
    /* Everything read off the old source goes with it. Leaving these behind let a
       replacement source inherit the previous file's pages or manifest — visible
       as the outgoing document still previewing under the incoming one's name. */
    st.docText = null;
    st.manifest = null;
    st.urlDraft = '';
    st.phase = 'empty';
    st.detailPhase = 'empty';
    st.settings.durationMinutes = null;
    touch();
    render();
  }

  /* =========================================================================
     Skill typeahead (GLB-02)
     ========================================================================= */

  /* ONE typeahead, two taxonomies (owner call 2026-09-07, adding competencies
     beside skills).
     -------------------------------------------------------------------------
     `TAXO` is the only thing that differs between them: which list is searched,
     which state array holds the picks, and the element ids. Everything else —
     matching on name OR category, the eight-row cap, "cannot be created here",
     the chips, the add and remove — is identical, and writing it twice is how
     one of them ends up matching on name only.

     **Skills gate publish; competencies do not.** That asymmetry is the whole
     difference in meaning: a skill is capability this object teaches and writes
     back to the profile, a competency is behavioural and is reference. So
     `canPublish` still reads `st.skills` alone, and the Details tab's blocking
     dot still counts skills alone. */
  const TAXO = {
    skill: {
      state: 'skills', input: 'lapSkill', list: 'lapSkillList',
      tax: () => window.LMS_SKILL_TAXONOMY || [],
      noun: 'skill', addAttr: 'skill-add',
    },
    competency: {
      state: 'competencies', input: 'lapComp', list: 'lapCompList',
      tax: () => window.LMS_COMPETENCY_TAXONOMY || [],
      noun: 'competency', addAttr: 'comp-add',
    },
  };

  function taxoMatches(kind, term) {
    const cfg = TAXO[kind];
    const taken = new Set((st[cfg.state] || []).map(s => s.id));
    const t = term.trim().toLowerCase();
    return cfg.tax()
      .filter(s => !taken.has(s.id))
      .filter(s => !t || s.name.toLowerCase().includes(t)
                      || (s.category || '').toLowerCase().includes(t))
      .slice(0, 8);
  }

  function renderTaxoList(kind, term) {
    const cfg = TAXO[kind];
    const list = dom.body.querySelector('#' + cfg.list);
    const input = dom.body.querySelector('#' + cfg.input);
    if (!list) { return; }
    const hits = taxoMatches(kind, term);
    if (!hits.length) {
      list.innerHTML = `<div style="padding:12px;font-size:12px;font-weight:300;color:var(--sds-text-neutral-label)">
        No ${cfg.noun} matches “${esc(term)}”. ${cfg.noun === 'skill' ? 'Skills' : 'Competencies'} come from the HCM taxonomy and cannot be created here.
      </div>`;
    } else {
      list.innerHTML = hits.map(s => `
        <button class="lo-add-item" data-${cfg.addAttr}="${esc(s.id)}">
          <span>
            <span class="lo-add-item__label">${esc(s.name)}</span>
            <span class="lo-add-item__sub">${esc(s.category || '')}</span>
          </span>
        </button>`).join('');
    }
    list.hidden = false;
    if (input) { input.setAttribute('aria-expanded', 'true'); }
  }

  function hideTaxoList(kind) {
    const cfg = TAXO[kind];
    const list = dom.body.querySelector('#' + cfg.list);
    const input = dom.body.querySelector('#' + cfg.input);
    if (list) { list.hidden = true; }
    if (input) { input.setAttribute('aria-expanded', 'false'); }
  }

  /* Kept as the names the existing call sites use. */
  const skillMatches = term => taxoMatches('skill', term);
  const renderSkillList = term => renderTaxoList('skill', term);
  const hideSkillList = () => hideTaxoList('skill');

  /* =========================================================================
     Jump from Details → Settings
     ========================================================================= */

  function jumpToSetting(key) {
    /* 🚩 NO CALLER LEFT. This existed for the read-only Details rows whose pencil
       jumped to the matching field on the Settings tab; those rows came out on
       2026-09-08 and the tab with them. Kept because the scroll-and-flash is the
       behaviour any future "take me to this field" affordance wants, and it is
       eleven lines. Delete if still unreferenced. */
    if (!hasSettings()) { return; }
    render();
    // Render is synchronous, but the scroll must wait for layout.
    requestAnimationFrame(() => {
      const target = dom.body.querySelector(`[data-setting="${key}"]`);
      if (!target) { return; }
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target.classList.remove('is-flash');
      void target.offsetWidth;          // restart the animation
      target.classList.add('is-flash');
      const focusable = target.querySelector('input, select, button');
      if (focusable) { setTimeout(() => focusable.focus({ preventScroll: true }), 260); }
    });
  }

  /* =========================================================================
     Save
     ========================================================================= */

  /* ---- Versioning -----------------------------------------------------------
     EVERY SAVE OF AN EXISTING RECORD IS A VERSION (owner-reported 2026-09-21:
     *"I created a learning object and published it, now when I go edit it and
     change the document and publish it again, it does not get captured in the
     version history"*).
     ---------------------------------------------------------------------------
     It never was. `buildRecord` copied `versionNo` forward unchanged and nothing
     appended to `versions`, so the only code in the product that ever wrote a
     version entry was `restoreObjectVersion` — restoring v.2 recorded a v.3,
     while twenty ordinary edits recorded nothing. `LMSObjectStore.versions()`
     then fell through to the seed, which is why a SEEDED object looked like it
     worked (it showed its three seeded rows) and an object the admin created
     showed an empty history forever.

     The rule is the one `OBJ-01`'s kebab already states in prose — *"versioning
     is implicit: saving an edit IS the new version"* — and the one `CRS-03` has
     implemented for courses since it had a `persist()`. This is the object's
     `recordVersion()`.

     🚩 The SNAPSHOT is title, status and duration, matching `_versions.seed.js`
     and what `restoreObjectVersion` knows how to apply. It deliberately does not
     claim to hold the FILE: bytes live in memory for one session (§16), so a
     restore cannot bring an old document back and a snapshot pretending
     otherwise would be the worse failure. The file's NAME goes on the entry's
     `note`, which is what the panel prints — so the history says which document
     each version had even though it cannot restore one. §12.73's diff question
     is unchanged by this. */
  function versionHistoryFor(id) {
    if (!id) { return []; }
    const prev = st.existing;
    if (prev && Array.isArray(prev.versions) && prev.versions.length) { return prev.versions.slice(); }
    if (window.LMSObjectStore) { return LMSObjectStore.versions(id).slice(); }
    return ((window.LMS_OBJECT_VERSIONS || {})[id] || []).slice();
  }

  function nextVersion(status) {
    const prev = st.existing;
    const list = versionHistoryFor(prev && prev.id);
    /* 🚩 THE RECORD'S OWN `versionNo` COUNTS, not just the history.
       -----------------------------------------------------------------------
       This was `max(history) + 1` alone, and `_versions.seed.js` carries
       entries for SEVEN of the forty-one objects — so for the other
       thirty-four the history is empty, the next version computed as **1**, and
       an object sitting at `versionNo: 1` published a major change and stayed
       at v1. The publish dialog had already said *Upgraded v1 → v2*; the record
       did not move.
       Found 2026-10-21 by checking that the dialog's promise was kept, which is
       the only reason it surfaced — a version that silently fails to advance
       looks exactly like one that was never meant to.
       Taking the max of both keeps the number continuous with whatever the
       record claims (which is what every surface displays) AND with a real
       history where one exists, so a seeded object with entries 1–3 still goes
       to 4 rather than restarting. */
    const fromHistory = list.reduce((n, v) => Math.max(n, v.no || 0), 0);
    const fromRecord = Number(prev && prev.versionNo) || 0;
    const no = Math.max(fromHistory, fromRecord) + 1;
    const entry = {
      no,
      at: new Date().toISOString().slice(0, 16),
      /* 🚩 No auth model in the preview, so every save is the same person —
         the same hard-coding `CRS-03` and `restoreObjectVersion` carry. §12.36. */
      by: { name: 'You', imageUrl: null },
      /* What the panel prints beside the number. The source's name is the one
         fact about a re-upload that survives the session. */
      note: st.source && st.source.name ? `File: ${st.source.name}` : null,
      snapshot: {
        title: st.title.trim() || `Untitled ${typeCfg().noun}`,
        status,
        durationMinutes: st.settings.durationMinutes ?? null,
      },
    };
    return { no, versions: [entry].concat(list) };
  }

  /* =========================================================================
     GLB-45 · What a learning object tracks between publishes
     -------------------------------------------------------------------------
     The field table `LMSUnpublished` compares against. Declared HERE rather
     than in the module because it is this record's vocabulary — the module
     knows how to diff, not what a learning object is made of.

     🚩 **ONLY THE ATTACHED OBJECT IS MAJOR** — corrected 2026-10-13 against the
     owner's own frames, which say it in their copy: the no-upgrade scenario
     reads *Changes detected in Title, description, settings and resources*, and
     the upgrade scenario is the same list with *attached object* added
     `[Figma qQgKJmYhSgDt0UUZdRoMWW 644-36909 · 645-38085]`. Settings and
     resources appear on the MINOR side, explicitly.

     I had the first call — *title or description are minor* — as a list of two
     rather than as an example, so everything else inherited `major` by default
     and a changed DURATION bumped the version. The owner's question (*"are you
     considering settings update as also for version upgrade?"*) is what caught
     it.

     The test is the one the earlier note already stated and then misapplied:
     **did a learner who completed this object complete something DIFFERENT?** A
     rename, a re-filed category, a corrected duration, an extra worksheet — none
     of those change what they sat through. A replaced FILE does, and for an
     authored type the body IS the file. That is the whole of the line, and it
     falls exactly where the frames put it.

     `get` exists where one FIELD on the form is several keys on the record: a
     source is a kind, a name and a provider, and reporting that as three
     changes would put three chips under one dropzone. `show` exists where the
     raw value is not words.
     ===================================================================== */
  /* `where` NAMES THE SURFACE THAT EDITS THE FIELD (2026-10-13), so a control
     that OPENS a surface can say whether anything behind it is waiting — the
     Settings gear and the Resources clip each carry a dot (owner call: *"if
     there are unpublished changes in settings, have a yellow dot on the button
     and similarly on resources button as well"*).

     🚩 It is about where the admin CHANGES it, not where the record keeps it.
     Duration is a `durationMinutes` column like any other and it is behind the
     gear, so that is where its dot belongs; a dot derived from the data model
     would point at nothing the admin can press. */
  const TRACKED = [
    { key: 'title', label: 'Name', minor: true, where: 'main' },
    { key: 'descriptionHtml', label: 'Description', minor: true, where: 'main',
      /* The TEXT, not the markup. A chip reading `<p>Covers phishing…</p>` makes
         the admin parse HTML to find out what the description used to say, and
         the one-line cap is because this chip sits in a form, not in a diff
         viewer — it is there to say WHAT changed, and the editor below it is
         where you read the whole thing. */
      show: html => {
        const text = String(html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
        if (!text) { return 'Empty'; }
        return text.length > 60 ? text.slice(0, 60).trim() + '…' : text;
      } },
    /* THE SOURCE, as one field. `sourceKind` alone would miss a swapped file of
       the same kind — which is the most common major edit there is. */
    { key: 'source', label: 'File', where: 'main',
      get: r => ({ kind: r.sourceKind || null, url: r.embedUrl || r.sourceUri || null,
                   format: r.fileFormat || null, name: r.sourceName || null }),
      /* 🚩 NO `same` HERE, AND THAT IS DELIBERATE. The first fix for the
         phantom-swap report WAS a lenient comparator — skip `name` when either
         side lacks it — and it was wrong in the worse direction: it also
         swallowed a REAL swap on any record whose baseline had no name, which
         is every record migrated into `GLB-45`. Forgiving a comparison hides
         whatever the comparison was for. The baseline is made truthful instead
         (see `st.openSource`), and this stays a plain value compare. */
      /* 🚩 A COMPOSITE FIELD MUST SAY HOW TO PUT ITSELF BACK. `get` folds four
         record keys into one comparable value so a re-upload reports *File*
         once; without the matching `set`, `discard()` would have written that
         synthetic object to `record.source` — a key nothing reads — and left
         `sourceKind` and `embedUrl` holding the NEW file. The banner would have
         cleared while the object still pointed at the replacement, which is the
         worst possible outcome for a control called Discard.
         Caught by testing a discard with the file changed, not by reading. */
      set: (r, v) => {
        const was = v || {};
        r.sourceKind = was.kind || null;
        r.fileFormat = was.format || null;
        r.sourceName = was.name || null;
        /* `embedUrl` is the iFrame's object and `sourceUri` is everything
           else's; `get` reads whichever exists, so both are restored from the
           one value and the type decides which is meaningful. */
        if ('embedUrl' in r) { r.embedUrl = was.url || null; }
        if ('sourceUri' in r || was.url) { r.sourceUri = was.url || null; }
      },
      show: v => {
        if (!v || !v.kind) { return 'No file'; }
        if (v.kind === 'url') { return v.url || 'External link'; }
        return v.name || (v.format ? String(v.format).toUpperCase() : 'Uploaded file');
      } },
    { key: 'durationMinutes', label: 'Duration', minor: true, where: 'settings',
      show: v => (v == null ? 'Not set' : `${v} min`) },
    { key: 'credits', label: 'Credits', minor: true, where: 'settings', show: v => (v == null ? 'None' : String(v)) },
    { key: 'languages', label: 'Languages', minor: true, where: 'settings' },
    { key: 'skills', label: 'Skills', minor: true, where: 'settings' },
    { key: 'folderIds', label: 'Category', minor: true, where: 'settings',
      /* 🚩 FALL BACK TO `folderId`, the way every reader of this field does.
         A record saved before Category went multi has `folderId` and no
         `folderIds`, and `buildRecord` derives the array on its next save — so
         comparing the raw key made the first save of every legacy object report
         a Category change nobody made. The field's comparable value is *the
         categories this object is in*, and an object with `folderId` and no
         array is in that category. Same shape as `folderIdList()` in `CRS-03`
         and `folderIdList()` here: the check has to ask the question the field
         answers, not read the key it happens to be stored under. */
      get: r => ((r.folderIds && r.folderIds.length) ? r.folderIds.slice()
               : (r.folderId ? [r.folderId] : [])),
      /* 🚩 `LMSContentFolders` HAS NO `byId` — it exposes `all()` and nothing
         else — so the obvious lookup silently fell through to `|| id` and the
         chip read *Previous: lof_011*. A raw key in front of an admin is the
         exact failure `show` exists to prevent, and it was invisible until a
         category actually differed. The id is still the last resort, because a
         folder deleted since the publish has no name left to print and saying
         nothing would be worse than saying the key. */
      show: ids => {
        const all = (window.LMSContentFolders && LMSContentFolders.all()) || [];
        const names = (ids || []).map(id => {
          const f = all.find(x => x.id === id);
          return (f && f.name) || id;
        });
        return names.length ? names.join(', ') : 'Not filed';
      } },
    { key: 'showAs', label: 'Launch mode', minor: true, where: 'settings',
      show: v => (v === 'popup' ? 'New window' : v === 'embedded' ? 'Embedded' : 'Not set'),
      /* 🚩 ABSENT ≡ THE TYPE'S DEFAULT — the second instance of one pattern, so
         it is worth naming: A FIELD THE EDITOR DEFAULTS BUT THE RECORD MAY NOT
         STORE WILL DIFF AGAINST ITS OWN DEFAULT. `hydrate` sets
         `showAs: o.showAs || showAsDefault(type)`, `buildRecord` writes that
         back, and a seeded record that stored nothing therefore reported
         *Launch mode* as changed the moment it was opened — on every SCORM and
         iFrame object, with no edit at all.
         Normalised through the same resolver `hydrate` uses, so the comparison
         cannot drift from the fill. A `get` would have been the shorter fix and
         the wrong one: `get` also feeds `snapshot()` and `discard()`, so it
         would write the resolved default back onto the record and quietly turn
         an unset field into a set one. See `mobilePlayable` below. */
      same: (a, b) => {
        const d = showAsDefault((st && (st.type
          || (st.existing && st.existing.objectType))) || null);
        return (a || d) === (b || d);
      } },
    { key: 'mobilePlayable', label: 'Mobile playable', minor: true, where: 'settings',
      show: v => (v === false ? 'Off' : 'On'),
      /* 🚩 ABSENT AND `true` ARE THE SAME ANSWER, and without this every SCORM
         and iFrame object reported *Mobile playable* as an edit nobody made.
         -------------------------------------------------------------------
         `mobilePlayable` is newer than the seed, so a seeded record does not
         carry it; the panel writes its default (`true`) when the settings pane
         opens, and the baseline — backfilled from the record as it was BEFORE
         that save — holds `undefined`. `sameValue` treats the blanks as equal
         to each other but `true` is not blank, so the pair differed and the
         diff was right about the bytes and wrong about the admin.
         🚩 Found on 2026-10-21 because the grouped publish summary NAMES the
         field: the old flat list buried it among the real edits, and a line
         reading *Settings — Duration, Mobile playable* over a session where
         only the duration moved is the summary discrediting itself.
         Normalised rather than defaulted at `get`: a `get` that invents `true`
         would also WRITE it into the next snapshot, which is how an unset field
         quietly becomes a set one. */
      same: (a, b) => (a == null ? true : a) === (b == null ? true : b) },
    /* RESOURCES (owner call 2026-10-13). Tracked by the id-and-name pairs rather
       than the whole record: a file's bytes and its preview URL are session
       state (`GLB-17` keeps neither across a reload), so comparing the objects
       themselves would report every reopen as a change. What an admin actually
       did is add one, remove one, or neither. */
    { key: 'attachments', label: 'Resources', minor: true, where: 'resources',
      /* 🚩 THE SNAPSHOT IS ALSO WHAT `discard()` RESTORES FROM, so it has to
         carry everything a row needs to RENDER — not just enough to compare.
         Keeping only `{id, name}` made the comparison correct and the restore
         lossy: a discarded deletion brought the file back with its size gone,
         and the panel drew *worksheet.docx —*. `sizeBytes` and `ext` are stable
         facts about the file and belong here; a blob URL or a `File` handle is
         session state (`GLB-17` keeps neither across a reload) and would report
         every reopen as a change, so those stay out. */
      get: r => (r.attachments || []).map(a => ({
        id: a.id, name: a.name, sizeBytes: a.sizeBytes ?? null, ext: a.ext || null,
      })),
      show: v => {
        const list = (v || []).map(a => a.name).filter(Boolean);
        return list.length ? `${list.length} file${list.length === 1 ? '' : 's'} — ${list.join(', ')}` : 'None';
      } },
    /* An authored object's BODY is its content, the way a file is a video's.
       Major for the same reason: the learner reads something else now. */
    { key: 'contentHtml', label: 'Content', where: 'main',
      show: html => (String(html || '').replace(/<[^>]*>/g, ' ').trim() ? 'Edited' : 'Empty') },
  ];

  /* 🚩 `sourceName` IS NOT A RECORD FIELD and `TRACKED` reads it anyway — see
     §12.185. `st.source.name` lives in the editor, and `buildRecord` has never
     written it out, so a swapped file of the same kind and format currently
     diffs as unchanged. The entry is left reading the key it SHOULD read rather
     than silently comparing something else; adding it to `buildRecord` is the
     one-line fix and it needs an owner call about what else reads a file name. */

  function buildRecord(status, opts) {
    const set = st.settings;
    const prev = st.existing;
    /* Editing preserves identity and everything the admin does not own: id,
       view count, used-in count and the original owner. Minting a new id here
       would silently orphan every course that references this object. The
       VERSION is the exception — it moves on every save, which is what makes
       this a history rather than a single row. */
    const ver = nextVersion(status === 'published' ? 'published'
                          : (prev ? (prev.status || status) : status));
    const base = prev ? {
      id: prev.id,
      versionNo: ver.no,
      versions: ver.versions,
      viewCount: prev.viewCount,
      usedInCount: prev.usedInCount,
      owner: prev.owner,
      /* 🚩 AND THE TWO *CREATED* FIELDS — the whitelist's third lesson, caught
         before it shipped this time (2026-10-28). `OBJ-01` now has a *Created
         on* / *Created by* pair, and both are facts about an act that already
         happened: an edit cannot change who made a record or when. Unnamed here
         they would be dropped from what this function returns, the store's
         `shape()` would refill `createdAt` from TODAY's `lastModified`, and the
         column would report every record as created on the day it was last
         saved. `modifiedBy` is deliberately NOT carried — that one is supposed
         to move, and the default below sets it. */
      createdAt: prev.createdAt,
      createdBy: prev.createdBy,
      /* 🚩 THE PUBLISHED BASELINE RIDES THROUGH (2026-10-13), like the view count
         and the owner above it — a value the admin does not own and a rebuild
         must not drop.
         -------------------------------------------------------------------
         `buildRecord` assembles a WHOLE record from the editor's state plus this
         whitelist, so anything not named here is gone from what it returns. The
         store survived that by merging over the stored record, which hid the bug
         exactly where it mattered: the STORE kept the baseline, `st.existing`
         did not, and the banner and chips read `st.existing`. The result was a
         draft save that stored its pending change correctly and then showed no
         banner until the page was reloaded. Named here rather than patched at
         the two readers, because the next thing to read a record from this
         function would hit it again. */
      [window.LMSUnpublished ? LMSUnpublished.KEY : 'publishedSnapshot']: prev[window.LMSUnpublished ? LMSUnpublished.KEY : 'publishedSnapshot'],
      /* 🚩 AND `attachments`, for exactly the same reason — the SECOND time this
         whitelist has silently dropped something `GLB-45` needs (2026-10-13).
         The resources panel writes them straight to the store through
         `onResourceSave`, never through the editor's state, so `buildRecord`
         rebuilt a record without them; the store merged them back and the bug
         hid there, while the baseline stamped at publish recorded *no
         resources* for an object that had two. A deletion then diffed against
         an empty list and reported nothing.
         🚩 The lesson is the whitelist itself: anything written to the record by
         a surface OTHER than this editor has to be named here, or it exists
         everywhere except in what this function returns. */
      /* 🚩 FROM THE HOST, NOT FROM `prev`. The resources panel writes through
         `onResourceSave` to the host's own record, and `st.existing` is only
         refreshed on a SAVE — so taking the list from `prev` restored a file the
         admin had just deleted, and the deletion was undone by the next save of
         anything at all. The host owns this list; this asks it. `prev` remains
         the fallback for a host that supplies no resources surface. */
      attachments: (typeof st.onResourceList === 'function' ? st.onResourceList() : null)
                   || prev.attachments,
      // Save changes keeps the current status; Save & publish promotes it.
      status: status === 'published' ? 'published' : prev.status,
    } : {};
    const rec = Object.assign({
      id: 'obj_new_' + Math.abs(Date.parse(new Date().toISOString()) % 100000),
      /* The type's own noun. It said 'Untitled video' for every type, so an
         untitled page or package was labelled a video in the repository. */
      title: st.title.trim() || `Untitled ${typeCfg().noun}`,
      objectType: st.type,
      status,
      sourceKind: st.source.kind,
      provider: st.source.provider || null,
      /* A document's format drives its mark in the table and its viewer badge, so
         it is derived from the file rather than left null. */
      /* 🚩 THE CURRENT SOURCE FIRST, the stored value only as a fallback
         (2026-10-13). It was the other way round, so a `.doc` replaced by a
         `.pdf` kept reporting *doc* for ever — the format mark in the table, the
         viewer badge and `GLB-45`'s diff all read this, so a swapped file looked
         like the same file in three places at once. The stored value still
         covers a record whose source carries no extension to read. */
      fileFormat: st.type === 'document'
        ? (guessFileFormat(st.source) || (st.existing && st.existing.fileFormat) || null)
        : null,
      /* 🚩 THE FILE'S NAME, WRITTEN OUT — this closes §12.185 (owner-reported
         2026-10-13: deleting the object and uploading a new one *"is a major
         change and should lead to version change"*).
         -------------------------------------------------------------------
         It was the editor's alone (`st.source.name`) and never reached the
         record, so `GLB-45` compared `{kind, url, format, name}` with `name`
         permanently undefined — and a PDF replaced by a different PDF produced
         an identical triple and diffed as unchanged. The one edit most worth a
         version bump was the one it could not see. */
      sourceName: (st.source && st.source.name) || null,
      durationMinutes: set.durationMinutes,
      credits: set.credits,
      /* `undefined` when inherited, so the record carries no reuse of its own and
         `DOM-142`'s normaliser keeps answering with the space's. Writing the
         inherited value would freeze it. */
      reuse: st.reuse || undefined,
      languages: languageList(),
      languageVariants: (set.languageVariants || []).map(v => Object.assign({}, v)),
      /* A new record's first save IS v.1, and it carries the entry to say so —
         otherwise the history of everything created here starts empty and the
         panel has nothing to show until the SECOND save. */
      versionNo: ver.no,
      versions: ver.versions,
      viewCount: 0,
      usedInCount: 0,
      folderId: st.folderId,
      /* The rest of them, alongside the one every other surface reads. §12.108. */
      folderIds: (st.folderIds && st.folderIds.length) ? st.folderIds.slice()
               : (st.folderId ? [st.folderId] : []),
      skills: st.skills.map(s => s.name),
      competencies: st.competencies.map(c => c.name),
      tags: st.tags.slice(),
      owner: { name: 'Maya Rao', imageUrl: 'https://i.pravatar.cc/48?img=45' },
      lastModified: new Date().toISOString().slice(0, 10),
      /* 🚩 THE ONE AUTHORSHIP FIELD A SAVE IS ALLOWED TO MOVE. Saving IS
         modifying, so this is written on every save rather than carried through
         the whitelist above — it is the pair to `lastModified` directly above
         it, and the two must move together or the column says one person
         changed it on a day somebody else did.
         🚩 The signed-in admin stands in, as everywhere else in this preview:
         there is no session. §12 records what that owes — on a real tenant this
         is the actor, not a constant, and `createdBy` would be stamped from the
         same source at creation. */
      modifiedBy: { name: 'Maya Rao', imageUrl: 'https://i.pravatar.cc/48?img=45' },
      /* ISSUED ONCE AND THEN FIXED. This read `objectCode(st.existing…)` and
         `st.existing` is null for a record being saved for the FIRST time — so
         the one case that needs a code minted was the one case that got `null`,
         and every object created here went into the library without one (owner:
         *"not getting generated on save as well"*). A record that already has a
         code keeps it; one being created is issued the next in the sequence. */
      code: st.code || objectCode(recordId()) || nextObjectCode(),
      /* `thumbnailUrl` is the name `DOM-98` and every listing already read, so
         the picture shows up everywhere without another mapping. */
      thumbnailUrl: set.thumbUrl || null,
      thumbnailAlt: set.thumbUrl ? (set.thumbAlt || '') : '',
      thumbnailSource: set.thumbUrl ? set.thumbSource : null,
      allowSeek: set.allowSeek !== false,
      /* `null` for a type that cannot declare it, the same way `showAs` is null
         off its own types — a stored `true` on a video would be an answer to a
         question that surface never asked, and anything reading the column later
         could not tell it from a real declaration. */
      mobilePlayable: hasDeviceDeclaration(st.type) ? (set.mobilePlayable !== false) : null,
      /* `hasLaunchMode` is the table; `xapi` rides along because it still carries
         `showAs` on its own per-type list and dropping it here would silently
         stop saving a value that type has always had (§12.184 asks whether it
         should join the table properly). */
      showAs: (hasLaunchMode(st.type) || st.type === 'xapi') ? (set.showAs || showAsDefault(st.type)) : null,
      /* The window's size rides with the mode that needs it, and only then —
         an embedded object carrying a popup width is a stored value nothing
         will ever read. Null means `POPUP_DEFAULT`. */
      popupWidth: set.showAs === 'popup' ? (set.popupWidth ?? null) : null,
      popupHeight: set.showAs === 'popup' ? (set.popupHeight ?? null) : null,
      /* The embed's URL is the object — without it the record cannot be previewed
         or played, so it is stored rather than derived. */
      embedUrl: st.type === 'iframe' ? st.source.url : null,
      /* A package's bytes, kept in memory so OBJ-06 can actually render what was
         just uploaded. In production the zip lives on the server and the record
         carries a URL; there is no server here, and a preview page cannot fetch
         one anyway (file://). Dropped on reload, which the preview states. */
      packageBytes: (st.type === 'scorm' && st.source.bytes) || null,
      selected: false,
      descriptionHtml: st.descriptionHtml,
      /* Free text only: the authored page body. Null elsewhere, so a type change
         cannot leave an orphan page attached to a video.

         An HTML Content object writes here too, but the value is DERIVED from
         `pageBlocks` — see below. */
      contentHtml: st.type === 'rich_text' ? st.contentHtml
                 : st.type === 'rich_page' ? LMSPageComposer.toHtml(st.pageBlocks)
                 : null,
      /* `DOM-117`'s sections, and the source of truth for an HTML Content object.
         `contentHtml` above is the rendered projection of exactly this array —
         stored alongside so anything that only knows how to show HTML still can,
         and regenerated on every save so the two cannot drift. */
      pageBlocks: st.type === 'rich_page' ? JSON.parse(JSON.stringify(st.pageBlocks)) : null,
      autoplay: set.autoplay,
    }, base);
    return versioned(rec, status, prev, opts);
  }

  /**
   * The version policy and the published baseline — the two things that can only
   * be decided once the whole record exists.
   *
   * `buildRecord` asks `nextVersion()` for a number BEFORE it knows what
   * changed, because the entry it builds needs the title and the status. That is
   * fine as a candidate and wrong as an answer, so this is where it is accepted
   * or thrown away.
   */
  /**
   * THE PUBLISHED BASELINE FOR A RECORD — stored, or derived when there is none.
   *
   * 🚩 ONE DERIVATION, TWO CALLERS, and that is the whole point of extracting
   * it. `versioned()` had this logic inline and `liveChanges()` had none, so the
   * two disagreed about whether a record had a baseline: a seeded published
   * object opened, renamed and published DIRECTLY reported no changes, while the
   * same edit saved as a draft first (which runs `versioned()` and stamps the
   * baseline) reported them correctly. Two routes to one act disagreeing about
   * what the act does — the same shape as the 2026-10-13 file-swap bug, in the
   * one place that fix did not reach, because `liveChanges()` was written to
   * read a baseline rather than to derive one.
   *
   * The derivation is sound precisely BECAUSE nothing is stored: a published
   * record with nothing held back is, by definition, showing learners exactly
   * what it holds — so the record as it stands IS its own published baseline.
   * A draft gets nothing: it has never been live, so there is no published
   * version for anything to be *Previous* to.
   *
   * 🚩 It DERIVES, it does not WRITE. `versioned()` is still the only thing that
   * stamps a baseline onto a record, at save, where the pre-edit values are in
   * hand. A reader that wrote would be a write on a read.
   */
  /** `GLB-45`'s banner options — the host's sentence and discard, each a
      value or a function read at paint time (see `pendingDiscard`). */
  function unpubBannerOpts() {
    const waiting = st.pendingBanner && st.pendingBanner();
    if (waiting) { return waiting; }
    const val = v => (typeof v === 'function' ? v() : v);
    const discard = val(st.pendingDiscard);
    return { noun: typeCfg().noun, text: val(st.pendingNote) || null,
             discard: discard === false ? false : undefined };
  }

  function baselineOf(rec) {
    if (!rec || !window.LMSUnpublished) { return null; }
    const stored = rec[LMSUnpublished.KEY];
    if (stored) { return stored; }
    if (rec.status !== 'published') { return null; }
    /* Fill in what the record never stored, from what it looked like on OPEN —
       see `st.openSource`. Without this the derived baseline claims the
       published file had no name, and the diff reports a swap that did not
       happen. */
    const filled = Object.assign({}, rec, {
      sourceName: rec.sourceName || (st && st.openSource && st.openSource.name) || null,
      fileFormat: rec.fileFormat || (st && st.openSource && st.openSource.format) || null,
    });
    return LMSUnpublished.snapshot(filled, TRACKED)[LMSUnpublished.KEY];
  }

  function versioned(rec, status, prev, opts) {
    /* Reassigned by the backfill below, so neither is `const`. */
    if (!window.LMSUnpublished) { return rec; }
    let out = rec;
    /* 🚩 THE ADMIN SAID KEEP IT — see `save`. Treated exactly as a minor change
       is: the number stays and the entry `nextVersion` already appended is
       dropped, so the history records versions rather than saves. It cannot be
       derived here, which is the whole reason it is passed. */
    const keepVersion = !!(opts && opts.keepVersion);

    /* 🚩 MINOR CHANGES DO NOT MOVE THE VERSION — ON EITHER PATH (owner call
       2026-10-13: *"for changes like title or description, these will be minor
       changes and will not lead to version upgrade for the Learning object"*).
       -----------------------------------------------------------------------
       Draft-saving a typo and PUBLISHING a typo are the same edit, so the rule
       has to be decided before the status is looked at — putting it on the
       draft branch alone would mean a rename gained a version the moment
       somebody pressed Publish instead of Save, which is the rule holding for
       exactly as long as nobody finishes the job.

       The number is a promise about the CONTENT: `CRS-04` tells a learner which
       version they are on and `GLB-14` lets an admin compare two. Bumping it
       because a title was corrected makes the history unreadable precisely when
       somebody needs to find the save that changed the file. `nextVersion` has
       already appended an entry for this save, so a minor change drops BOTH the
       entry and the number — the history records versions, not keystrokes.

       Measured against the PUBLISHED baseline, never against `prev` itself: two
       draft saves that each rename the object are one minor change from the
       published version, not two. */
    /* 🚩 A RECORD THAT WAS ALREADY LIVE WHEN THIS FEATURE ARRIVED HAS NO
       BASELINE, and without this branch it never gets one.
       -----------------------------------------------------------------------
       `snapshot()` runs at publish, so every object seeded as `published` — the
       whole existing library — carries none, and its first draft save produced
       no banner and no chips. The feature would have worked only on records
       published since the day it shipped, which is every record nobody has
       touched.

       The backfill is sound precisely BECAUSE no baseline exists: a published
       record with nothing held back is, by definition, showing learners exactly
       what it holds. So `prev` — the record as it was BEFORE this save — is a
       truthful published baseline, and stamping it here is the one moment the
       pre-edit values are still in hand. Doing it on OPEN would be a write on a
       read; doing it from `rec` would stamp the edit as its own baseline and
       report nothing as changed.

       🚩 It deliberately does NOT run for a draft-status record. A draft has
       never been live, so it has no published version to be *Previous* to, and
       giving it one would hang chips off a record learners have never seen. */
    if (prev && prev.status === 'published' && !LMSUnpublished.published(prev)) {
      /* The derivation lives in `baselineOf` now, shared with `liveChanges()`.
         This is still the only place it is WRITTEN — `prev` is reassigned so the
         block below sees a record that has one. */
      const base = baselineOf(prev);
      if (base) {
        prev = Object.assign({}, prev, { [LMSUnpublished.KEY]: base });
        rec = Object.assign({}, rec, { [LMSUnpublished.KEY]: base });
        out = Object.assign({}, out, { [LMSUnpublished.KEY]: base });
      }
    }

    if (prev && LMSUnpublished.published(prev)) {
      const against = Object.assign({}, rec, { [LMSUnpublished.KEY]: prev[LMSUnpublished.KEY] });
      const changes = LMSUnpublished.diff(against, TRACKED);
      /* 🚩 AND A DRAFT SAVE NEVER MOVES A LIVE OBJECT'S NUMBER (2026-12-29).
         A swapped file saved as a draft took v1 to v2 with learners still on
         v1, so *Publish without version change* had nothing left to keep. The
         number moves on publish or restore — `CRS-03`'s rule of the same day. */
      if (keepVersion || status !== 'published' || LMSUnpublished.isMinor(changes)) {
        /* Kept on a publish: the current entry takes the new content, so
           restoring that version gives what learners on it now have. */
        const fresh = keepVersion && (rec.versions || [])[0];
        out = Object.assign({}, rec, {
          versionNo: prev.versionNo,
          versions: versionHistoryFor(prev.id).map(v => (fresh && v.no === prev.versionNo
            ? Object.assign({}, v, { note: fresh.note, snapshot: fresh.snapshot }) : v)),
        });
      }
    }

    /* 🚩 PUBLISHING STAMPS THE BASELINE, AND IT IS THE ONLY THING THAT DOES —
       the whole *Previous:* behaviour rests on this one call site; see the
       header of `lms-unpublished.js`.

       LAST, deliberately: the snapshot has to include the version this save
       settled on. Stamped before the block above, a minor publish would record
       a version number the record never had, and the next edit would report the
       version itself as an unpublished change. */
    if (status === 'published') { out = LMSUnpublished.snapshot(out, TRACKED); }
    return out;
  }

  /**
   * @param {{keepVersion?: boolean}} [opts] publish WITHOUT moving the version.
   *   The admin's answer to *Keep the current version* (`GLB-45`'s scenario C),
   *   which only they can give: for an authored type the product counts any
   *   content edit as major, and a typo fix is not. Threaded rather than
   *   re-derived, because this is a judgement the dialog collected and nothing
   *   in `versioned()` can reach.
   */
  function save(status, opts) {
    if (status === 'published' && !canPublish()) { return; }
    if (!canSave()) { return; }
    const record = buildRecord(status, opts);
    st.savedAt = Date.now();
    st.dirty = false;
    /* THE SESSION BECOMES AN EDIT (2026-09-22). `buildRecord` mints the id and
       issues the code, and until this ran the editor went on believing it was
       creating something — so the settings panel still promised a code that had
       just been issued, and Provider was still editable on an object that now
       exists. Adopting the saved record is what "saved" means; the alternative
       is a session whose own state disagrees with the library it just wrote to.

       `st.existing` is what `recordId()`, the version history and the diff all
       read, so this is one assignment rather than four. */
    if (st.mode !== 'edit') {
      st.mode = 'edit';
      st.code = record.code || st.code;
      renderSettingsPane();
    }
    /* 🚩 ADOPT THE SAVED RECORD ON *EVERY* SAVE, not only the first (2026-10-13).
       -----------------------------------------------------------------------
       `st.existing` was written once, when a create became an edit, and never
       again — so for the whole life of an editing session it held the record as
       it was when the page OPENED. That was survivable while nothing compared
       the two; `GLB-45` compares them on every save, and the bug it produced was
       exact: publishing stamped a baseline onto the stored record, `st.existing`
       never saw it, so the next draft save found no baseline, skipped the
       minor-change rule and bumped the version for a renamed title.

       It is also what the banner and every `Previous:` chip read, so without
       this they would report the state the page opened in rather than the state
       it is in — stale in the one direction that matters, since the admin has
       just acted.

       🚩 THE BANNER THEREFORE APPEARS IMMEDIATELY after a draft save, not only
       on the next open as the owner described. That is the same fact stated
       sooner, and it is the honest moment: the record genuinely has unpublished
       changes from the instant the draft is written, and waiting for a reload to
       say so would make the interface quieter than the truth. */
    st.existing = record;
    renderFoot();
    /* 🚩 THE WHOLE PANE, not just the footer. Saving is the one moment the
       banner and the `Previous:` chips can appear or disappear, and `renderFoot`
       draws neither. Safe to repaint here where it would not be on a keystroke:
       a save is an explicit act and nothing is mid-edit by the time it lands.
       The main pane's own fingerprint carries the pending set, so this rebuilds
       exactly when something changed and no-ops otherwise. */
    render();
    if (st.onSave) { st.onSave(record, status); }
    /* Saving is not leaving. The old panel closed on save because the panel WAS
       the session; a page stays where it is with a saved chip, and only a caller
       that asked to be torn down is. */
    if (st && st.closeOnSave) { close(); }
  }

  /* =========================================================================
     Events — delegated once, so re-rendering the body never rebinds
     ========================================================================= */

  function wire() {
    /* Close means close the SETTINGS panel now, not leave the editor: the editor
       is the page (or the pane) behind it and has its own way out. */
    dom.close.addEventListener('click', closeSettings);
    dom.backdrop.addEventListener('click', closeSettings);

    /* SAVE / UPDATE (2026-09-21). The description already writes to `st` as you
       type, so this does not carry the text out — what it does is COMMIT the
       surface first (a paste or a toolbar command can land without a keyup) and
       then close, which is the panel's "I am done". The record itself is saved
       by whatever the host does with `touch()`, exactly as before; this button
       does not invent a second save path for one field. */
    if (dom.descSave) {
      /* Back to whatever opened this. A direct listener for the same reason the
       footer's is: the head is panel chrome and `onRoots` covers the two
       bodies. `closeSettings()` first, then the host reopens — the two panels
       share one slot and must never both be in it. */
    dom.back.addEventListener('click', () => {
      const go = st && st.onVersionBack;
      closeSettings();
      if (go) { go(); }
    });
    /* The version preview's Restore. A direct listener because the footer is
       NOT one of `onRoots`' two roots — those are the body and the settings
       body, and a button in the panel's chrome is neither. */
    dom.verRestore.addEventListener('click', () => {
      const v = st && st.versionPreview;
      const run = st && st.onVersionRestore;
      /* Closed FIRST: the restore repaints the pane this panel sits over, and
         leaving a read-only preview of v1 above a form that has just become v1
         is two answers to one question. */
      closeSettings();
      if (run && v) { run(v); }
    });
    dom.descSave.addEventListener('click', () => {
        const surface = dom.setBody.querySelector('[data-rte-surface]');
        if (surface) { commitRte(surface); }
        const had = dom.descSave.textContent === 'Update';
        closeSettings();
        /* THE PILL, IN PLACE. It reads the description too — "Add" becomes
           "Edit" the moment there is one — and nothing was repainting it, so a
           saved description left the button still inviting you to add one.
           Patched rather than re-rendered: `renderMain()` rewrites the pane's
           `innerHTML`, which would tear down a running SCORM module, a mounted
           audio bar or a PDF the admin had scrolled. One label, one write. */
        const pill = dom.body.querySelector('[data-lap-desc]');
        if (pill) {
          const icon = pill.querySelector('.loe-pill__icon');
          pill.textContent = hasText(st.descriptionHtml) ? 'Edit Description' : 'Add Description';
          if (icon) { pill.prepend(icon); }
        }
        if (window.LMSToast) {
          LMSToast.show(had ? 'Description updated.' : 'Description saved.');
        }
      });
    }

    dom.confirmX.addEventListener('click', closeDiscardDialog);
    dom.confirmBlanket.addEventListener('click', closeDiscardDialog);
    dom.confirmDiscard.addEventListener('click', () => { closeDiscardDialog(); close(); });
    dom.confirmSave.addEventListener('click', () => { closeDiscardDialog(); save('draft'); });


    dom.mediaCancel.addEventListener('click', closeMediaPicker);
    dom.mediaX.addEventListener('click', closeMediaPicker);
    dom.mediaBlanket.addEventListener('click', closeMediaPicker);
    dom.mediaSearch.addEventListener('input', renderMediaGrid);
    dom.mediaGrid.addEventListener('click', e => {
      const tile = e.target.closest('[data-media]');
      if (!tile) { return; }
      mediaPick = tile.dataset.media;
      renderMediaGrid();
    });
    dom.mediaGrid.addEventListener('dblclick', e => {
      if (e.target.closest('[data-media]')) { dom.mediaUse.click(); }
    });
    /* DOM-85 is intact but has NO CONSUMER: thumbnails were removed from the
       learning-object level by owner call. Left wired to nothing rather than
       deleted, because course/catalogue art is the obvious next home for it and
       there is no version control here to recover it from. */
    dom.mediaUse.addEventListener('click', () => { closeMediaPicker(); });

    dom.file.addEventListener('change', () => {
      acceptFile(dom.file.files && dom.file.files[0]);
      dom.file.value = '';
    });

    /* ---- Clicks inside the body ---- */
    onRoots('click', e => {
      if (e.target.closest('[data-drop]')) { dom.file.click(); return; }

      if (e.target.closest('#lapUrlAdd')) {
        const input = dom.body.querySelector('#lapUrl');
        const value = input ? input.value : '';
        if (typeCfg().stage === 'embed') { acceptEmbedUrl(value); }
        else { acceptUrl(value); }
        return;
      }
      if (e.target.closest('#lapRemove')) { removeSource(); return; }

      const jump = e.target.closest('[data-jump]');
      if (jump) { jumpToSetting(jump.dataset.jump); return; }

      /* DISCARD CHANGES — the banner's only control.
         ---------------------------------------------------------------------
         🚩 IT ASKS FIRST. Everything else on this bar is reversible by typing
         the value back in; this throws away work that may be somebody else's —
         the owner's own scenario is *multiple users working on an object* — and
         it cannot be undone from here because the draft it discards is not kept
         anywhere. `GLB-11` names what goes and what survives.

         The record is rewritten through the STORE, not through `st`: discarding
         is a change to the saved record, and leaving it in editor state would
         mean the banner cleared while the store still held the draft. Re-opened
         from the store afterwards so every pane re-reads one source. */
      /* 🚩 THE HOST DOES THE WORK. Adopting a version rewrites a PLACEMENT's
         pin on an outline node this module cannot see, and the diff it produces
         is the host's too — so this is a pure forward, in the same shape
         `onDiscard` takes directly below it. A mount with no handler gets no
         notice in the first place (`versionNotice` is what draws it), so there
         is no dead button to guard against. */
      if (e.target.closest('[data-lap-adopt-version]')) {
        if (typeof st.onAdoptVersion === 'function') { st.onAdoptVersion(); }
        return;
      }
      /* UNDO THE ADOPTION — a pure forward for the same reason the adoption is:
         the pin is the host's and so is the diff that follows it. The host
         rebuilds this pane, so there is nothing to repaint here. */
      if (e.target.closest('[data-lap-revert-version]')) {
        if (typeof st.onRevertVersion === 'function') { st.onRevertVersion(); }
        return;
      }
      /* DISMISS — and the two halves are both necessary. The banner is removed
         HERE, from the DOM, because a dismissal must not rebuild a pane the
         admin may be typing in (`syncPending`'s whole argument); and the host
         is TOLD, because the next real render reads `versionNotice()` again and
         would put back what this just took away. */
      const dismiss = e.target.closest('[data-lap-dismiss-version]');
      if (dismiss) {
        if (typeof st.onDismissVersion === 'function') { st.onDismissVersion(); }
        const banner = dismiss.closest('.lms-ver-alert');
        if (banner) { banner.remove(); }
        return;
      }
      /* 🚩 ONE FIELD, NO CONFIRM — see `revertField`. Before the banner's
         Discard below it, which matches a BARE `[data-unpub-discard]` and would
         otherwise never be reached by a press on a control inside the banner's
         own surface. */
      const rev = e.target.closest('[data-revert]');
      if (rev) { revertField(rev.getAttribute('data-revert')); return; }
      if (e.target.closest('[data-unpub-discard]')) { discardPendingChanges(); return; }

      const toggle = e.target.closest('[data-toggle]');
      if (toggle) {
        const key = toggle.dataset.toggle;
        st.settings[key] = !st.settings[key];
        toggle.setAttribute('aria-checked', String(st.settings[key]));
        touch();
        return;
      }

      /* AN INVERTED TOGGLE. *Hide this object in this course* is checked when
         `showInCourse` is FALSE — see the field's note for why the storage keeps
         its own polarity. A second hook rather than a flag on the first: the
         handler above is two lines because a toggle is a boolean and its label
         agrees with it, and threading an `invert` through it would make every
         ordinary toggle carry the exception's weight. */
      const toggleInv = e.target.closest('[data-toggle-inv]');
      if (toggleInv) {
        const key = toggleInv.dataset.toggleInv;
        st.settings[key] = !st.settings[key];
        toggleInv.setAttribute('aria-checked', String(!st.settings[key]));
        touch();
        return;
      }

      const addSkill = e.target.closest('[data-skill-add]');
      if (addSkill) {
        const s = (window.LMS_SKILL_TAXONOMY || []).find(x => x.id === addSkill.dataset.skillAdd);
        if (s) { st.skills.push(s); touch(); render(); }
        return;
      }
      const addComp = e.target.closest('[data-comp-add]');
      if (addComp) {
        const c = (window.LMS_COMPETENCY_TAXONOMY || []).find(x => x.id === addComp.dataset.compAdd);
        if (c) { st.competencies.push(c); touch(); render(); }
        return;
      }
      /* The foot pills. On `click`, not `change` — they are buttons, and the first
         pass put them beside the Space dropdown's handler where nothing fired. */
      /* `[data-lap-reuse-reset]`'s handler went with the Overridden badge that
         carried it (2026-10-28) — the only button that ever emitted the
         attribute. A handler for markup nobody renders is a branch that looks
         live and is not, which is the same reason the line below exists.
         `data-lap-reuse-rm`'s handler went with the pills it served (2026-10-05).
         Nothing emits that attribute any more — `GLB-23`'s own chips carry the
         ×, and unticking there writes the same `st.reuse` through the `change`
         branch below. A handler for markup nobody renders is a branch that looks
         live and is not. */
      if (e.target.closest('[data-lap-desc]')) { openDescription(); return; }
      /* `GLB-38`'s hooks, routed here because this module asked it to draw the
         list. Three shapes, and they are NOT symmetrical — worth stating, since
         reading the call site alone would suggest they are:
           · `pick` is a VALUE of `data-cb-act` (the dropzone and the empty state
             both emit it, so one branch serves both);
           · `open` is a whole ATTRIBUTE NAME, written as `${o.open}="<id>"`;
           · delete is neither — it is the fixed `data-cb-mat-del`, the same on
             every host, because the component owns that control outright. */
      if (e.target.closest('[data-cb-act="lap-res-pick"]')) {
        document.getElementById('lapResFile').click();
        return;
      }
      const resDel = e.target.closest('[data-cb-mat-del]');
      /* …or from the row under the stage (`LMSMaterials.row`, 2026-11-24),
         which carries the same hook with the panel closed. */
      /* Only where THIS module saves resources — `CRS-03` passes no
         `onResourceSave` (its attachments are the course's), and its own shell
         handler takes the row's delete. */
      if (resDel && typeof st.onResourceSave === 'function'
          && (st.panelMode === 'resources' || resDel.closest('.lms-res'))) {
        removeResource(resDel.dataset.cbMatDel);
        return;
      }
      /* 🚩 RESTORE ONE FILE — not the whole record (2026-10-13).
         ---------------------------------------------------------------------
         Discard Changes on the main page reverts EVERYTHING; this puts back the
         one file the row is about and leaves every other unpublished change
         alone. The two are different acts and both are wanted: an admin who
         deleted the wrong attachment should not have to throw away the title
         they fixed in the same sitting to get it back.

         The file comes from the BASELINE, which is the only place it still
         exists — it is gone from the host's list by definition. Reinserted in
         the baseline's own position so a restored file lands back where it was
         rather than at the end. */
      const resRestore = e.target.closest('[data-cb-mat-restore]');
      if (resRestore && st.panelMode === 'resources') {
        restoreResource(resRestore.dataset.cbMatRestore);
        return;
      }
      const resOpen = e.target.closest('[data-lap-res-open]');
      if (resOpen) {
        const m = resourceList().find(x => x.id === resOpen.dataset.lapResOpen);
        if (m && window.LMSMaterials) { LMSMaterials.preview(m); }
        return;
      }
      if (e.target.closest('[data-lap-resources]')) {
        if (st.onResources) { st.onResources(); }
        return;
      }
      const rmComp = e.target.closest('[data-comp-remove]');
      if (rmComp) {
        st.competencies = st.competencies.filter(x => x.id !== rmComp.dataset.compRemove);
        touch();
        render();
        return;
      }
      const rmSkill = e.target.closest('[data-skill-remove]');
      if (rmSkill) {
        st.skills = st.skills.filter(x => x.id !== rmSkill.dataset.skillRemove);
        touch();
        render();
        return;
      }

      /* `DOM-81` DECIDES WHAT A TOOLBAR BUTTON DOES; this panel decides what to
         do with the result. `exec` runs the command on THE TOOLBAR'S OWN
         SURFACE — the editor the button is part of, not the first one in the
         pane, which is what used to let Free Text's description toolbar bold
         the page above it — and returns that surface, or `null` when the click
         was not on a toolbar button at all. Inline and block tools come back
         through the one call; the formatBlock toggle moved with them. */
      const edited = LMSRte.exec(e.target);
      if (edited !== null) {
        e.preventDefault();
        commitRte(edited);
        return;
      }

    });

    /* ---- Typing ---- */
    onRoots('input', e => {
      const t = e.target;
      if (t.id === 'lapUrl')       { st.urlDraft = t.value; st.urlError = ''; return; }
      /* `touch()` already reports to the frame through `renderFoot`, which is
         what the publish gate reads. There is no tab dot left to update. */
      if (t.id === 'lapTitleInput'){
        st.title = t.value;
        /* 🚩 THE ERROR CLEARS ON THE KEYSTROKE THAT FIXES IT, and only then —
           `touch()` does not repaint the pane (it must not: the caret is in
           this field), so the one node that has to move is patched by hand.
           Going the other way is deliberately NOT done here: emptying the field
           while typing is a state the admin is passing through, and reddening
           mid-edit would fire on every select-all-and-retype. The blur does
           that. */
        if (st.titleTouched) { syncTitleError(); }
        touch();
        return;
      }

      /* The description. 🚩 It does NOT round-trip through `descToText` on the
         way in — the textarea's value is the truth while it has focus, and
         re-deriving it from the HTML we just built would reflow the author's
         own line breaks under the caret. The conversion is one-way per
         keystroke; the inverse runs only on render. */
      if (t.matches && t.matches('[data-lap-desc]')) {
        st.descriptionHtml = textToDescHtml(t.value);
        touch(); return;
      }

      if (t.id === 'lapPopupW') {
        st.settings.popupWidth = t.value === '' ? null : Number(t.value);
        touch(); return;
      }
      if (t.id === 'lapPopupH') {
        st.settings.popupHeight = t.value === '' ? null : Number(t.value);
        touch(); return;
      }
      if (t.id === 'lapDuration')  {
        st.settings.durationMinutes = t.value === '' ? null : Number(t.value);
        /* From here on the word-count estimate leaves it alone — an estimate that
           overwrites a typed figure is a bug, not a convenience. */
        st.durationTouched = true;
        touch(); return;
      }
      if (t.id === 'lapCredits')   {
        st.settings.credits = t.value === '' ? null : Number(t.value);
        touch(); return;
      }
      if (t.id === 'lapSkill')     { renderSkillList(t.value); return; }
      if (t.id === 'lapComp')      { renderTaxoList('competency', t.value); return; }
      if (t.matches && t.matches('[data-rte-surface]')) { commitRte(t); return; }
    });

    // Language dropdown — same open/close contract as the type filter.
    onRoots('click', e => {
      const trigger = e.target.closest('#lapLangTrigger');
      if (trigger) {
        e.stopPropagation();
        setLangOpen(document.getElementById('lapLangList').hidden);
        return;
      }
      const opt = e.target.closest('[data-lang]');
      if (opt) {
        /* PENDING, not added. Choosing the language is half the decision; the row
           now has to be given an object before it counts as a language this
           object is available in. */
        st.pendingLanguage = opt.dataset.lang;
        setLangOpen(false);
        render();
        jumpFlash('languages');
        return;
      }
      if (e.target.closest('[data-lap-lang-cancel]')) {
        st.pendingLanguage = null;
        render();
        return;
      }
      const rmLang = e.target.closest('[data-lap-lang-rm]');
      if (rmLang) {
        /* The VARIANT goes, the object stays. A translation is a learning object
           in its own right — unlinking it here must not delete it from the
           library, where other courses may well be using it. */
        st.settings.languageVariants.splice(Number(rmLang.dataset.lapLangRm), 1);
        touch();
        render();
        return;
      }
      if (e.target.closest('[data-lap-lang-existing]')) { pickLanguageObject(); return; }
      if (e.target.closest('[data-lap-lang-upload]')) { uploadLanguageObject(); return; }
      if (!e.target.closest('#lapLangDd')) { setLangOpen(false); }
    });

    /* `GLB-23` owns opening, closing and picking; it reports the chosen value on a
       bubbling `change` from its hidden input. No `render()` here — re-rendering
       the pane would rebuild the dropdown that just fired the event. */
    onRoots('change', e => {
      /* SHOW AS — and this radio had NEVER been wired (found 2026-09-21 while
         adding the popup size). The browser checked it, the pane re-rendered
         from `st.settings.showAs`, and the choice was gone: the field looked
         like it worked for as long as you did not leave the panel. The popup
         size fields are what made it visible, because they have to appear and
         disappear with the value. */
      if (e.target.name === 'lapShowAs') {
        st.settings.showAs = e.target.value;
        touch();
        renderSettingsPane();
        return;
      }
      const folder = e.target.closest('[data-lap-folder]');
      if (folder) {
        /* `GLB-23`'s multi variant reports a comma-joined list on the same hidden
           input a single select used, so this reads one value and derives the
           other — the FIRST pick is the record's `folderId`, which is what every
           surface outside this panel still asks for. */
        st.folderIds = String(folder.value || '').split(',').filter(Boolean);
        st.folderId = st.folderIds[0] || null;
        touch();
        return;
      }

      /* 🚩 This described the SPACE picker, which was removed on 2026-10-21 —
         membership is written by `OBJ-01`'s Move to now, and the panel only
         reports it. Kept as one line because the rule it stated still holds for
         everything that DOES write a space: it goes through `GLB-32` rather than
         onto the record, so one object cannot be claimed by two spaces.

         Picking a reuse mode WRITES an override — that is what choosing means here.
         The space's own value is reachable again through Reset. */
      const ru = e.target.closest('[data-lap-reuse]');
      if (ru) {
        const home = recordId() ? LMSSpaceStore.spaceOf('object', recordId()) : null;
        const base = st.reuse || LMSSpaceStore.reuseOf(home);
        /* `GLB-23` puts the value on the input, where the radios put it in the
           attribute — so the read moves from `dataset` to `.value`. */
        st.reuse = { mode: ru.value, spaceIds: (base.spaceIds || []).slice() };
        touch();
        renderSettingsPane();
        return;
      }
      /* WHICH spaces, when the mode is `selected`. `GLB-23`'s multi variant
         reports the whole set comma-joined on one `change`, so this replaces the
         list rather than adding to it — the typeahead's add-one/remove-one pair
         is gone with the typeahead. The pills below stay: they are the cheap way
         out of one wrong pick, where the list is the way to see them all. */
      const rus = e.target.closest('[data-lap-reuse-spaces]');
      if (rus) {
        const ids = String(rus.value || '').split(',').filter(Boolean);
        st.reuse = { mode: 'selected', spaceIds: ids };
        touch();
        /* NOT `renderSettingsPane()` — see `patchReusePick`. Repainting here
           replaces the dropdown the pick came from, which closes it, and a
           multi-select that closes on every tick is a single select with extra
           steps. */
        patchReusePick(ids);
        return;
      }
      /* PROVIDER. `GLB-23` reports on a bubbling `change` where the text input
         it replaced reported on `input`, so the branch moves listeners — the
         value is the provider's name, which is also its id here. */
      const prov = e.target.closest('[data-lap-provider]');
      if (prov) {
        st.source.provider = prov.value || '';
        /* Once it is chosen, a new URL no longer overwrites it. */
        st.providerEdited = true;
        touch();
        return;
      }
      /* 🚩 The space's pick handler is GONE with its control (2026-10-21) — see
         `spaceEditorHtml`. It read `[data-lap-space]` and wrote through
         `GLB-32.place`; nothing emits that attribute any more, so leaving it
         would be a live write path to a field the panel no longer claims to
         own. `st.spaceId` went with it: the field reads `spaceOf` directly, so
         there is no longer a second copy of the membership to keep in step. */
    });

    // contenteditable does not fire `input` through delegation in every engine,
    // so bind it directly on the way in.
    onRoots('keyup', e => {
      /* THE SURFACE'S OWN FIELD, not `descriptionHtml` (2026-09-29). This wrote
         the page editor's keystrokes into the description while a Free Text
         object was being authored — harmless only because that type had no
         second editor to be confused with. `commitRte` has always read
         `data-field`; this path had not. */
      const surf = e.target.closest && e.target.closest('[data-rte-surface]');
      if (surf) {
        st[surf.dataset.field || 'descriptionHtml'] = surf.innerHTML;
        updateRteCount(surf);
        touch();
      }
    });

    onRoots('keydown', e => {
      /* ENTER IS THE CTA (owner call 2026-09-28: *"pasting link and clicking
         enter should also act as preview button"*). It always was for the upload
         stages — and it called `acceptUrl` unconditionally, so on an EMBED, where
         the button next to it runs `acceptEmbedUrl`, the same field committed
         through the wrong path: no https check, no domain check, and a source
         shaped for a player rather than a frame. The branch is the click
         handler's, which is the point — one field, one commit, whichever way you
         reach it. */
      if (e.target.id === 'lapUrl' && e.key === 'Enter') {
        e.preventDefault();
        if (typeCfg().stage === 'embed') { acceptEmbedUrl(e.target.value); }
        else { acceptUrl(e.target.value); }
      }
      if (e.target.id === 'lapSkill') {
        if (e.key === 'Enter') {
          e.preventDefault();
          const first = dom.body.querySelector('[data-skill-add]');
          if (first) { first.click(); }
        }
        if (e.key === 'Escape') { hideSkillList(); }
      }
      if (e.target.id === 'lapComp') {
        if (e.key === 'Enter') {
          e.preventDefault();
          const first = dom.body.querySelector('[data-comp-add]');
          if (first) { first.click(); }
        }
        if (e.key === 'Escape') { hideTaxoList('competency'); }
      }
    });

    onRoots('focusin', e => {
      if (e.target.id === 'lapSkill') { renderSkillList(e.target.value); }
      if (e.target.id === 'lapComp') { renderTaxoList('competency', e.target.value); }
    });

    /* Each list closes on a click outside ITS OWN pair. Two fields a few pixels
       apart, so one shared test would leave the other open behind the one you
       just used. */
    onRoots('click', e => {
      if (!e.target.closest('#lapSkill, #lapSkillList')) { hideSkillList(); }
      if (!e.target.closest('#lapComp, #lapCompList')) { hideTaxoList('competency'); }
    }, true);

    /* ---- Drag and drop, on the whole content pane so a near-miss still lands.
           `dom.body`, not the old panel: the pane IS the editor's surface now,
           and it is the element that travels between hosts. ---- */
    let depth = 0;
    const zone = () => dom.body.querySelector('.sds-uploader');
    dom.body.addEventListener('dragenter', e => {
      if (!zone()) { return; }
      e.preventDefault();
      depth++;
      zone().classList.add('is-dragover');
      zone().querySelector('.sds-uploader__text').innerHTML = 'Drop the video here';
      zone().querySelector('.sds-uploader__icon').innerHTML = I.down;
    });
    dom.body.addEventListener('dragover', e => { if (zone()) { e.preventDefault(); } });
    dom.body.addEventListener('dragleave', () => {
      if (!zone()) { return; }
      depth = Math.max(0, depth - 1);
      if (depth === 0) { render(); }
    });
    dom.body.addEventListener('drop', e => {
      if (!zone()) { return; }
      e.preventDefault();
      depth = 0;
      const dt = e.dataTransfer;
      if (dt && dt.files && dt.files.length) { acceptFile(dt.files[0]); return; }
      const text = dt && dt.getData('text/uri-list' ) || (dt && dt.getData('text/plain'));
      if (text) { acceptUrl(text); return; }
      render();
    });

    /* ---- Drag and drop onto the RESOURCES zone (owner-reported 2026-10-26:
           *"when i am attaching resources, it is not working"*) ------------
       🚩 THE ZONE HAS SAID *Drag and drop to upload* SINCE IT WAS BUILT AND
       NOTHING WAS LISTENING. Only *Browse Files* worked, because the block
       above is bound to `dom.body` and gated on `zone()` — `.sds-uploader`,
       the MEDIA uploader. The resources dropzone is `.cb-drop` and it lives in
       `dom.setBody`, which is a SIBLING of `dom.body`, not a descendant: a drop
       on it does not bubble to that handler, so no branch ran and no error was
       thrown. A promise in the copy with no code behind it, which is the kind
       of gap that survives because the control looks right.

       🚩 AND IT IS A SEPARATE HANDLER ON PURPOSE, not `onRoots`. The media
       block's drop calls `acceptFile(dt.files[0])`, which REPLACES the object's
       source — so a resources drop that reached it would swap the video for the
       slide deck somebody meant to attach beside it. Two zones, two files, two
       destinations; sharing the handler is how the wrong one gets written.

       🚩 `files`, ALL OF THEM, not `[0]`. `#lapResFile` is `multiple` and
       `addResourceFiles` takes a list, so dropping a folder of slides attaches
       the set — which is the thing a dropzone exists to spare you.

       🚩 `is-over`, the class `.cb-drop` already lights on hover and focus,
       rather than a second `is-dragover` state meaning the same thing. */
    let resDepth = 0;
    const resZone = () => (st && st.panelMode === 'resources'
      ? dom.setBody.querySelector('[data-cb-act="lap-res-pick"]') : null);
    dom.setBody.addEventListener('dragenter', e => {
      const z = resZone();
      if (!z) { return; }
      e.preventDefault();
      resDepth++;
      z.classList.add('is-over');
    });
    dom.setBody.addEventListener('dragover', e => { if (resZone()) { e.preventDefault(); } });
    /* Counted, not toggled: `dragleave` fires for every child the pointer
       crosses on its way across the zone, so a plain remove-on-leave unlights
       the zone while the file is still over it. Same `depth` trick the media
       block uses, and for the same reason. */
    dom.setBody.addEventListener('dragleave', () => {
      const z = resZone();
      if (!z) { return; }
      resDepth = Math.max(0, resDepth - 1);
      if (resDepth === 0) { z.classList.remove('is-over'); }
    });
    dom.setBody.addEventListener('drop', e => {
      const z = resZone();
      if (!z) { return; }
      e.preventDefault();
      resDepth = 0;
      z.classList.remove('is-over');
      const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
      if (files.length) { addResourceFiles(files); }
    });

    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') { return; }
      // The discard dialog is on top, so it owns Escape while it is open —
      // otherwise Escape would dismiss the panel the dialog is asking about.
      if (mediaPickerOpen()) { closeMediaPicker(); return; }
      if (discardDialogOpen()) { closeDiscardDialog(); return; }
      const langList = document.getElementById('lapLangList');
      if (langList && !langList.hidden) { setLangOpen(false); return; }
      /* Only the settings panel is dismissable with Escape. The editor behind it
         is a page — Escape on a page that would navigate away from unsaved work
         is a keystroke nobody meant to press. */
      if (st && settingsOpen()) {
        // The skill list owns Escape while it is open.
        const list = dom.setBody.querySelector('#lapSkillList');
        if (list && !list.hidden) { return; }
        closeSettings();
      }
    });
  }

  function setLangOpen(open) {
    const dd = document.getElementById('lapLangDd');
    const list = document.getElementById('lapLangList');
    if (!dd || !list) { return; }
    dd.classList.toggle('folder-filter--open', open);
    list.hidden = !open;
    document.getElementById('lapLangTrigger').setAttribute('aria-expanded', String(open));
  }

  /* ---- DOM-85 · Media Library picker ------------------------------------ */

  let mediaPick = null;   // id of the asset currently selected in the picker

  function renderMediaGrid() {
    const all = window.LMS_MEDIA_LIBRARY || [];
    const term = dom.mediaSearch.value.trim().toLowerCase();
    const hits = all.filter(a => !term || a.name.toLowerCase().includes(term));
    dom.mediaCount.textContent = term
      ? `${hits.length} of ${all.length}`
      : `${all.length} image${all.length === 1 ? '' : 's'}`;
    dom.mediaGrid.innerHTML = hits.length
      ? hits.map(a => `
          <button class="lap-media-tile${mediaPick === a.id ? ' is-selected' : ''}"
                  role="option" aria-selected="${mediaPick === a.id}" data-media="${esc(a.id)}">
            <img src="${esc(a.url)}" alt="">
            <span class="lap-media-tile__name">${esc(a.name)}</span>
          </button>`).join('')
      : `<p class="lap-media-picker__empty">No media matches “${esc(term)}”.</p>`;
    dom.mediaUse.disabled = !mediaPick || !hits.some(a => a.id === mediaPick);
  }

  function openMediaPicker() {
    // Pre-select whatever is already in use, so reopening is not a blank slate.
    const all = window.LMS_MEDIA_LIBRARY || [];
    const current = null;
    mediaPick = null;
    dom.mediaSearch.value = '';
    renderMediaGrid();
    dom.mediaBlanket.hidden = false;
    dom.mediaModal.hidden = false;
    dom.mediaSearch.focus();
  }

  function closeMediaPicker() {
    dom.mediaBlanket.hidden = true;
    dom.mediaModal.hidden = true;
  }

  const mediaPickerOpen = () => dom && !dom.mediaModal.hidden;


  function jumpFlash(key) {
    requestAnimationFrame(() => {
      const target = dom.body.querySelector(`[data-setting="${key}"]`);
      if (!target) { return; }
      target.classList.remove('is-flash');
      void target.offsetWidth;
      target.classList.add('is-flash');
    });
  }

  /* =========================================================================
     Open / close
     ========================================================================= */

  /* Names what is about to be lost. "You have unsaved changes" is not
     information — an admin cannot tell from it whether the thing they spent five
     minutes on is in that set. */
  function unsavedSummary() {
    const items = [];
    /* Editing: list what actually differs from the stored record. Re-listing every
       field would tell the admin nothing about what they are about to lose. */
    if (st.mode === 'edit') {
      const o = st.existing;
      if (st.title.trim() !== (o.title || '')) {
        items.push(`Title changed to <strong>${esc(st.title.trim())}</strong>`);
      }
      if (st.source && !st.source.stored) { items.push(`A new ${typeCfg().noun}`); }
      if (st.descriptionHtml !== (o.descriptionHtml || '')) { items.push('Description edits'); }
      const was = (o.skills || []).slice().sort().join('|');
      const now = st.skills.map(x => x.name).sort().join('|');
      if (was !== now) { items.push(`Skills changed to: ${st.skills.map(x => esc(x.name)).join(', ') || 'none'}`); }
      const cWas = (o.competencies || []).slice().sort().join('|');
      const cNow = st.competencies.map(x => x.name).sort().join('|');
      if (cWas !== cNow) {
        items.push(`Competencies changed to: ${st.competencies.map(x => esc(x.name)).join(', ') || 'none'}`);
      }
      if (st.tags.join('|') !== ((o.tags || []).join('|'))) { items.push('Tags'); }
      if (st.settings.durationMinutes !== (o.durationMinutes ?? null)) { items.push('Duration'); }
      if (st.settings.credits !== (o.credits ?? null)) { items.push('Credits'); }
      if (st.settings.languages.join('|') !== (o.languages || []).join('|')) { items.push('Languages'); }
      if (!items.length) { items.push('Minor setting changes'); }
      return items;
    }
    if (st.source) {
      items.push(st.source.kind === 'file'
        ? `The uploaded video <strong>${esc(st.source.name)}</strong>`
        : `The ${esc(st.source.provider)} video you attached`);
    }
    if (st.title.trim()) { items.push(`The title <strong>${esc(st.title.trim())}</strong>`); }
    const desc = st.descriptionHtml.replace(/<[^>]*>/g, '').trim();
    if (desc) { items.push(`The description (${desc.length} character${desc.length === 1 ? '' : 's'})`); }
    if (st.skills.length) {
      items.push(`${st.skills.length} skill${st.skills.length === 1 ? '' : 's'}: ` +
                 st.skills.map(x => esc(x.name)).join(', '));
    }
    if (st.tags.length) {
      items.push(`${st.tags.length} tag${st.tags.length === 1 ? '' : 's'}: ${st.tags.map(esc).join(', ')}`);
    }
    const s2 = st.settings;
    const touched = [];
    if (s2.credits != null) { touched.push('credits'); }
    if (s2.durationMinutes != null) { touched.push('duration'); }
    if (s2.languages.length > 1) { touched.push('languages'); }
    if (touched.length) { items.push(`Settings you changed: ${touched.join(', ')}`); }
    return items;
  }

  function openDiscardDialog() {
    dom.confirmModal.querySelector('#lapConfirmTitle').textContent =
      st.mode === 'edit' ? 'Discard Changes?' : 'Discard This Learning Object?';
    dom.confirmDiscard.textContent = st.mode === 'edit' ? 'Discard changes' : 'Discard';
    dom.confirmSave.textContent = st.mode === 'edit' ? 'Save changes' : 'Save as draft';
    const items = unsavedSummary();
    dom.confirmLead.innerHTML =
      st.mode === 'edit'
        ? `Your changes to <strong>${esc(st.existing.title)}</strong> have not been saved. ` +
          'Closing now will leave it as it was.'
        : st.savedAt
          ? 'You have changes made since the last save. Closing now will lose them.'
          : 'Nothing here has been saved yet. Closing now will discard it.';
    dom.confirmList.innerHTML = items.map(i => `<li>${i}</li>`).join('');
    // Save as draft only exists when there is something savable — a video with no
    // source cannot be a draft, so offering it would be a dead button.
    dom.confirmSave.hidden = !canSave();
    dom.confirmBlanket.hidden = false;
    dom.confirmModal.hidden = false;
    dom.confirmModal.focus();
  }

  function closeDiscardDialog() {
    dom.confirmBlanket.hidden = true;
    dom.confirmModal.hidden = true;
  }

  const discardDialogOpen = () => dom && !dom.confirmModal.hidden;

  /**
   * Leaving the editor — the crumb, the pane's close, a browser back.
   *
   * The discard guard is unchanged and it is the reason this stays a function
   * rather than becoming the host's problem: only this module knows what is
   * unsaved and can list it. What CHANGED is what happens when the admin says
   * yes: the frame decides. A page navigates, a pane closes itself, and neither
   * is something this module should be choosing.
   */
  function requestLeave(after) {
    leaveAfter = typeof after === 'function' ? after : null;
    if (st && st.dirty) { openDiscardDialog(); return false; }
    close();
    return true;
  }
  /* Deferred because the discard dialog sits between the ask and the answer —
     the same reason `goingBack` existed before it. */
  let leaveAfter = null;

  /* ---- The settings panel ------------------------------------------------- */
  const settingsOpen = () => !!dom && dom.panel.classList.contains('is-open');

  /* The Description pill's destination. Same panel, different mode — see
     `renderSettingsPane`. */
  function openDescription() {
    if (!dom || !st) { return; }
    /* Nothing should reach this while the field is on the page — the pill is the
       only caller and it is not drawn — but the panel would then be a SECOND
       editor bound to `descriptionHtml`, and two controls writing one field is
       the kind of bug that reads as "the editor saves sometimes". The guard is
       here rather than trusted to the markup. (Two editors can coexist since
       2026-09-29; two on the same FIELD still cannot.) */
    if (descInline()) { return; }
    st.panelMode = 'description';
    /* The way back belongs to the mode that was opened FROM a panel. */
    if (dom.back) { dom.back.hidden = true; }
    dom.panel.querySelector('#lapTitle').textContent = 'Description';
    renderSettingsPane();
    /* SAVE or UPDATE, decided ON OPEN and not re-read while typing (owner call
       2026-09-21). Read live it would flip from Save to Update on the first
       keystroke, which is the button telling you something changed about the
       RECORD when all that changed is that you started writing. */
    if (dom.foot) { dom.foot.hidden = false; }
    if (dom.verRestore) { dom.verRestore.hidden = true; }
    if (dom.descSave) {
      dom.descSave.hidden = false;
      dom.descSave.textContent = hasText(st.descriptionHtml) ? 'Update' : 'Save';
    }
    dom.panel.classList.add('is-open');
    dom.panel.setAttribute('aria-hidden', 'false');
    dom.backdrop.classList.add('is-open');
    requestAnimationFrame(() => {
      const surface = dom.setBody.querySelector('[data-rte-surface]');
      if (surface) { surface.focus(); } else { dom.panel.focus(); }
    });
  }

  /**
   * A VERSION, READ-ONLY. Same panel again, FOURTH mode (owner call 2026-10-27:
   * *"there should be a preview option as well"*, on `DOM-128`'s version rows).
   * ---------------------------------------------------------------------------
   * 🚩 THIS IS NOT `DOM-129`, AND SAYING SO MATTERS. `OBJ-01`'s preview panel is
   * markup in that page plus a page's worth of state — the details accordion,
   * the publish gate, the Edit handoff — none of which an editor needs about a
   * version it is looking back at. Lifting it into a module is still the right
   * fix for `OBJ-01`↔`OBJ-02` parity (§12.214) and still real work; this is the
   * narrower thing the owner actually asked for, in the panel this editor
   * already owns and already drives in three other modes.
   *
   * 🚩 IT SAYS WHAT IT CANNOT SHOW. A snapshot carries a title, a status and a
   * duration and never the FILE (§12.36 — there is no version table), so the
   * stage underneath is the CURRENT content. *Viewing v.1* on its own would be
   * a claim this panel cannot keep; the subtitle qualifies it in the same words
   * `OBJ-01`'s meta line uses, because an honest partial preview and a
   * confident wrong one differ by exactly that clause.
   */
  function openVersionPreview(v, opts) {
    if (!dom || !st || !v) { return; }
    st.panelMode = 'version';
    st.versionPreview = v;
    st.onVersionRestore = (opts && typeof opts.onRestore === 'function') ? opts.onRestore : null;
    st.onVersionBack = (opts && typeof opts.onBack === 'function') ? opts.onBack : null;
    if (dom.back) { dom.back.hidden = !st.onVersionBack; }
    /* 🚩 THE RECORD'S NAME, WITH THE VERSION AS A LABEL (owner call 2026-10-27:
       *"remove subtext and make the title LO name followed by the version as a
       tag/label"*).
       -----------------------------------------------------------------------
       It was *Preview · v1* over a sentence explaining itself. Two problems in
       one head: the title named the ACTION rather than the thing (every other
       panel in this product is titled with its subject), and the subtitle spent
       a line qualifying a claim the title had made badly.
       `.lms-ver-label` is the same SDS grey label the meta line uses for a
       version, so *which version am I looking at* is answered the same way
       wherever it is asked.
       🚩 `innerHTML`, which is why the name is escaped by hand — every other
       mode sets this node with `textContent` and is unaffected.
       🚩 WHAT THE SUBTITLE CARRIED IS NOT WHOLLY REPLACED, and that is worth
       recording rather than glossing: it said *not what learners get now*, and
       a grey `V1` beside the name says which version without saying that one
       is not current. The context does the rest — this panel is only ever
       reached from a version row in the audit log, and the Restore in its
       footer would make no sense on the live version. §12. */
    dom.panel.querySelector('#lapTitle').innerHTML =
      `${esc(st.title || typeCfg().noun)}<span class="sds-badge sds-badge--neutral sds-badge--compact sds-badge--plain lms-ver-label">V${esc(String(v.no))}</span>`;
    /* 🚩 A FOOTER AFTER ALL, AND IT IS THE RESTORE (owner call 2026-10-27:
       *"previous version panel should have a option to restore at the bottom
       here itself which does the same action"*).
       ---------------------------------------------------------------------
       The first build hid the footer on the reading that *a panel which cannot
       be edited has nothing to save* — true, and beside the point: the panel is
       read-only, the ACTION is not. Having just looked at v1 is precisely when
       somebody decides to take it, and sending them back to a kebab in a panel
       this one covered is the long way round to the button they already wanted.
       🚩 IT IS THE SAME ACTION, NOT A SECOND ONE — `st.onVersionRestore` is the
       host's own handler, the one the menu item calls. Two doors, one room, and
       the room is `learning-object-page`'s. */
    if (dom.foot) { dom.foot.hidden = !st.onVersionRestore; }
    if (dom.descSave) { dom.descSave.hidden = true; }
    if (dom.verRestore) {
      dom.verRestore.hidden = !st.onVersionRestore;
      dom.verRestore.textContent = `Restore v${v.no}`;
    }
    renderSettingsPane();
    dom.panel.classList.add('is-open');
    dom.panel.setAttribute('aria-hidden', 'false');
    dom.backdrop.classList.add('is-open');
    requestAnimationFrame(() => dom.panel.focus());
  }

  /**
   * The record AS OF a version — the live record with the snapshot over it.
   *
   * 🚩 THE SNAPSHOT WINS, THE RECORD FILLS THE GAPS. A snapshot is partial by
   * construction, so everything it does not mention is still true of the object
   * (its type, its provider, its format). This is the same three-layer merge
   * `CRS-03` builds a pinned placement from, and it has to be: two readings of
   * *what did this look like then* is how a preview and a restore start
   * disagreeing about the same version.
   */
  function versionRecord(v) {
    const base = (st.existing && typeof st.existing === 'object') ? st.existing : {};
    return Object.assign({}, base, (v && v.snapshot) || {}, { versionNo: v && v.no });
  }

  /** The version's own values, as a read-only list. */
  function versionPreviewHtml() {
    const v = st.versionPreview || {};
    const snap = v.snapshot || {};
    const rows = [];
    /* NOT the name: the panel's own heading already carries the version, and
       the stage below shows the content. What belongs here is what neither of
       those can say. */
    if ('durationMinutes' in snap) {
      rows.push(['Duration', snap.durationMinutes == null ? 'Not set'
        : `${snap.durationMinutes} min`]);
    }
    if (snap.status) { rows.push(['Status', snap.status]); }
    if (v.at) { rows.push(['Saved', String(v.at).replace('T', ' ')]); }
    if (v.by && v.by.name) { rows.push(['By', v.by.name]); }

    /* 🚩 THE DIFFERENCES ARE MARKED, because *what did this version say* is
       almost never the question — *what is different about it* is. A row that
       matches what the form holds is still shown (the list is the version, not
       a diff) but the ones that moved carry the mark the rest of this editor
       uses for the same idea. */
    const now = { Duration: st.settings && st.settings.durationMinutes != null
                    ? `${st.settings.durationMinutes} min` : 'Not set' };
    /* 🚩 RESOURCES, WHERE THE VERSION HAS THEM (owner call 2026-10-27: *"i hope
       this supports resources as well"*). They are `attachments` on the record,
       so a snapshot that carries them needs no new model — and they are drawn
       by `GLB-38`'s own list with `drop: false, remove: false`, the identical
       read-only shape `CRS-03` uses for a borrowed object's resources. A
       version whose snapshot has none shows nothing rather than the CURRENT
       list: borrowing today's files to fill a gap in the history is exactly the
       confident-wrong-answer this panel's subtitle exists to avoid. */
    const files = Array.isArray(snap.attachments) ? snap.attachments : null;
    const res = (files && files.length && window.LMSMaterials)
      ? `<div class="lap-vsec">
           <p class="lap-vsec__title">Resources</p>
           ${LMSMaterials.list(files, { label: 'resource', drop: false, remove: false })}
         </div>`
      : '';
    /* 🚩 A TITLED SECTION, NOT A BARE LIST (owner call, same breath: *"give
       settings part a header of settings"*). Under a preview, an unlabelled
       key/value list reads as a caption on the thing above it; these are the
       object's SETTINGS at that version, which is a different claim.
       🚩 `.lap-vsec`, NOT `.lap-sec`. The settings pane's section carries a
       32px margin, a 24px pad and a RULE above it — furniture for a long form
       of stacked groups, and three dividers in a 420px preview read as the
       panel being chopped up. This panel states its own rhythm instead (owner
       call 2026-10-27: *"keep vertical space between each section to 24px and
       heading and content to 12px"*), and states it once on the container. */
    const facts = rows.length
      ? `<div class="lap-vsec">
           <p class="lap-vsec__title">Settings</p>
           <ul class="lap-vpreview">
             ${rows.map(([k, val]) => `
               <li class="lap-vpreview__row${
                 k in now && String(now[k]) !== String(val) ? ' is-diff' : ''}">
                 <span class="lap-vpreview__k">${esc(k)}</span>
                 <span class="lap-vpreview__v">${esc(val)}</span>
               </li>`).join('')}
           </ul>
         </div>`
      : '';
    return res + facts;
  }

  /* The paperclip's destination. Same panel again, third mode. */
  function openResources() {
    if (!dom || !st) { return; }
    /* The host has to have somewhere to put them. `CRS-03` passes `onResources`
       and opens its OWN panel from it, so it never reaches this; a host with
       neither hook would get an editor it could not save from. */
    if (typeof st.onResourceSave !== 'function') { return; }
    st.panelMode = 'resources';
    /* The way back belongs to the mode that was opened FROM a panel. */
    if (dom.back) { dom.back.hidden = true; }
    dom.panel.querySelector('#lapTitle').textContent = 'Resources';
    /* No footer: a file is saved the moment it is chosen, the way every other
       material list in the product behaves. A Save button under a list that has
       already saved is a button that can only lie. */
    if (dom.foot) { dom.foot.hidden = true; }
    renderSettingsPane();
    dom.panel.classList.add('is-open');
    dom.panel.setAttribute('aria-hidden', 'false');
    dom.backdrop.classList.add('is-open');
    requestAnimationFrame(() => dom.panel.focus());    /* A host gear lit for Settings goes dark — this is the same panel in its
       other mode (2026-11-24). */
    refreshNameActions();
  }

  const resourceList = () =>
    (typeof st.onResourceList === 'function' ? (st.onResourceList() || []) : []);

  /**
   * The resources pane's list, with anything DELETED SINCE THE LAST PUBLISH
   * still in it — disabled, tagged, and waiting (owner call 2026-10-13:
   * *"only for the ones that are deleted, have them in disabled state and a tag
   * as deleted, discarding changes restores them back"*).
   *
   * 🚩 WHY A DELETION NEEDS A ROW AND AN EDIT DOES NOT. Every other unpublished
   * change is visible as a `Previous:` chip under the field that still exists —
   * you can see the new value and read what the old one was. A deleted file has
   * no field left to hang a chip on: it simply vanishes, and the admin's only
   * clue that learners can still download it is a sentence in the banner.
   * Keeping the row is the only way the panel can say *this is gone from the
   * draft and still live* about a thing that is gone.
   *
   * 🚩 IT IS NOT A SECOND LIST. The removed rows are merged into the real one,
   * in the baseline's own order, so the pane shows what the PUBLISHED object
   * has — which is what a learner sees today — with the draft's deletions struck
   * through it. A separate "removed" section would make the admin reconcile two
   * lists to answer one question.
   *
   * Library scope only: in a course the attachments belong to the placement and
   * the baseline is the library's, so a comparison there would be between two
   * different things.
   */
  function restoreResource(id) {
    const snap = st.existing && st.existing[LMSUnpublished.KEY];
    const was = (snap && snap.attachments) || [];
    const file = was.find(a => a.id === id);
    if (!file || typeof st.onResourceSave !== 'function') { return; }

    const live = resourceList().slice();
    if (live.some(a => a.id === id)) { return; }

    /* Back into its published position: walk the baseline and keep the first
       live file that follows this one, so the order the learner sees is the
       order it returns to. Appended only when it was last. */
    const after = was.slice(was.findIndex(a => a.id === id) + 1)
      .map(a => live.findIndex(l => l.id === a.id))
      .find(i => i > -1);
    if (after == null) { live.push(Object.assign({}, file)); }
    else { live.splice(after, 0, Object.assign({}, file)); }

    st.onResourceSave(live);
    /* 🚩 ADOPT WHAT THE HOST JUST WROTE. `onResourceSave` persists through the
       store, so the record is correct everywhere — except `st.existing`, which
       is only refreshed on a SAVE and is what `pendingChanges()` diffs. Without
       this the file came back, the row cleared, and the clip kept its dot:
       the editor still comparing against a saved record that no longer existed.
       Same stale-`st.existing` shape as the version-bump bug on 2026-10-13, in a
       path that does not go through `save()`. */
    if (st.existing && window.LMSObjectStore) {
      st.existing = LMSObjectStore.get(st.existing.id) || st.existing;
    }
    touch();
    render();
    if (window.LMSToast) {
      LMSToast.neutral(`“${file.name}” restored. It was never removed for learners.`);
    }
  }

  function resourceListWithRemoved() {
    const live = resourceList();
    if (st.scope === 'course' || !window.LMSUnpublished || !st.existing) { return live; }
    const snap = st.existing[LMSUnpublished.KEY];
    const was = (snap && snap.attachments) || null;
    if (!was || !was.length) { return live; }

    const here = new Set(live.map(m => m.id));
    const gone = was.filter(a => !here.has(a.id));
    if (!gone.length) { return live; }

    /* Rebuilt in the BASELINE's order so a file that was third is still third,
       with any newly added ones after — the published shape, annotated. */
    const byId = new Map(live.map(m => [m.id, m]));
    const merged = was.map(a => byId.get(a.id)
      || Object.assign({}, a, { deleted: true }));
    live.forEach(m => { if (!was.some(a => a.id === m.id)) { merged.push(m); } });
    return merged;
  }

  /* 2MB, the same ceiling `CRS-03`'s material input enforces. Stated again
     rather than imported because the two inputs are two elements on two pages;
     🚩 if either moves they both must — the limit is not yet in one place. */
  const RES_MAX = 2 * 1024 * 1024;

  function addResourceFiles(files) {
    const tooBig = files.filter(f => f.size > RES_MAX);
    const added = files.filter(f => f.size <= RES_MAX).map(f => {
      const ext = (f.name.split('.').pop() || '').toLowerCase();
      /* The SAME SHAPE `CRS-03` writes, field for field — this is the whole
         point of the object owning its attachments: a course reads the very
         list this panel wrote, so a mismatch here would surface as a file that
         renders on one surface and not the other. */
      const isImage = ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext);
      return {
        id: `mat_${Math.random().toString(36).slice(2, 9)}`,
        name: f.name, sizeBytes: f.size, ext,
        imageUrl: isImage ? URL.createObjectURL(f) : null,
      };
    });
    if (tooBig.length) {
      toastErr(tooBig.length === 1
        ? `“${tooBig[0].name}” is over 2 MB.`
        : `${tooBig.length} files are over 2 MB.`);
    }
    if (!added.length) { return; }
    st.onResourceSave(resourceList().concat(added));
    renderSettingsPane();
    refreshNameActions();
  }

  function removeResource(id) {
    st.onResourceSave(resourceList().filter(m => m.id !== id));
    renderSettingsPane();
    refreshNameActions();
  }

  /* THE NAME ROW'S BUTTONS, PATCHED IN PLACE (owner call 2026-09-30: *"show the
     number when resources are attached"*).
     -------------------------------------------------------------------------
     It was `renderMain()`, and that did nothing: `mainKey()` is a fingerprint of
     what the main pane DRAWS, the resource count is not in it — rightly — so
     `renderMain` declined to rebuild and the badge never appeared. The comment
     on that key says *anything that changes what the main pane draws belongs in
     this list*, and the count does change it, so the obvious fix is to add it.

     THAT IS THE WRONG FIX HERE. The key exists to stop the pane being rebuilt
     while something is running in it — a playing video, a mounted SCORM module,
     a caret in the description — and attaching a file would then tear all three
     down to relight one number. `CRS-03` reached the same conclusion from the
     other side on 2026-09-09 (`refreshPaneEditorActions`: *rebuilding that pane
     to relight one button would take the media and the caret with it*), and this
     is that function's counterpart inside the component.

     One `innerHTML` write, on the row the host owns. */
  function refreshNameActions() {
    if (!dom || !dom.body) { return; }
    const box = dom.body.querySelector('.loe-name__actions');
    if (box && typeof st.nameActions === 'function') { box.innerHTML = st.nameActions(); }
    /* …and the host's row under the stage, which counts the same files. */
    const below = dom.body.querySelector('.lap-below');
    if (below && typeof st.belowContent === 'function') {
      below.innerHTML = st.belowContent();
      below.hidden = !below.innerHTML.trim();
    }
  }

  /* The host's slot under the content stage — empty markup when the host draws
     nothing, so a pane without one carries no stray wrapper. */
  function belowContentHtml() {
    const html = typeof st.belowContent === 'function' ? st.belowContent() : '';
    return html ? `<div class="lap-below">${html}</div>` : '<div class="lap-below" hidden></div>';
  }

  function openSettings(tab) {
    if (!dom || !st) { return; }
    st.panelMode = 'settings';
    if (dom.back) { dom.back.hidden = true; }
    dom.panel.querySelector('#lapTitle').textContent = 'Settings';
    /* Settings applies live and has no footer — see the note on the markup. */
    if (dom.foot) { dom.foot.hidden = true; }
    renderSettingsPane();
    /* A caller that asked for `settings` gets the settings half in view rather
       than the top of the pane. Deferred a frame: the pane was just written, so
       the section it is looking for has no layout yet. */
    if ((tab || st.tab) === 'settings' && hasSettings()) {
      requestAnimationFrame(() => {
        /* The settings half carries its own anchor — counting `.lap-sec` blocks
           and indexing past the Details ones would break the first time either
           half gained or lost a section. */
        const target = dom.setBody.querySelector('[data-lap-settings]');
        if (target) { target.scrollIntoView({ block: 'start' }); }
      });
    }
    dom.panel.classList.add('is-open');
    dom.panel.setAttribute('aria-hidden', 'false');
    dom.backdrop.classList.add('is-open');
    /* NOT `body { overflow: hidden }`. The editor behind this is the page, and
       locking the page's scroll to open a settings drawer over it froze the very
       thing the admin is checking their settings against. The backdrop already
       stops clicks reaching it. */
    requestAnimationFrame(() => dom.panel.focus());
    if (st.onSettingsToggle) { st.onSettingsToggle(true); }
    /* A host gear on the name row lights with the panel (2026-11-24). */
    refreshNameActions();
  }

  function closeSettings() {
    if (!dom) { return; }
    /* Back to settings on close. The mode is what the NEXT open would inherit,
       and a gear press landing on the description panel because that was the
       last thing open is the kind of state nobody can account for. */
    if (st) { st.panelMode = 'settings'; }
    dom.panel.classList.remove('is-open');
    dom.panel.setAttribute('aria-hidden', 'true');
    dom.backdrop.classList.remove('is-open');
    if (st && st.onSettingsToggle) { st.onSettingsToggle(false); }
    if (st) { refreshNameActions(); }
  }

  const toggleSettings = () => (settingsOpen() ? closeSettings() : openSettings());

  function open(opts) {
    const o = opts || {};
    if (!dom) { build(o.host); }
    /* Re-parent rather than rebuild. The content pane is this module's element
       (see the note on `build`), so moving it into a different frame is an
       `append` — and every listener bound to it comes along. Rebuilding per host
       would stack a second set of handlers on every open. */
    if (o.host && dom.body.parentNode !== o.host) { o.host.append(dom.body); }
    st = freshState(o);
    /* 🚩 THE TYPE'S OWN LAUNCH DEFAULT, applied on CREATE too (2026-10-13).
       `freshState` seeds `showAs: 'popup'` — the sheet's default, which is
       SCORM's — and `hydrate` only runs in edit mode, so a NEW iFrame Embed
       opened its panel with *New window* preselected: the form proposing the
       opposite of what the type does, on the one screen where nobody has an
       existing value to correct it from. */
    if (st.settings) { st.settings.showAs = showAsDefault(st.type); }
    if (st.mode === 'create' && opts && opts.folderId) { st.folderId = opts.folderId; }
    if (st.mode === 'edit') { hydrate(st, opts.object); }
    /* A package opened from the library reads its OWN manifest, the same way one
       attached here does. `readMetadata` only runs off `finishUpload`, so without
       this an existing SCORM record never reached the reader. Fire-and-forget:
       it renders twice on its own — once for the "Reading…" state and once with
       the result. */
    if (st.mode === 'edit' && typeCfg().manifest && st.source && st.source.bytes) {
      readManifest(st.source);
    }
    /* An authored type is ready the moment it opens: there is nothing to attach, so
       waiting on a source would hold Details and Settings behind an empty state
       that can never be satisfied. The source is synthetic — the panel's panes all
       read `st.source`, and a null there would be a branch in every one of them. */
    if (typeCfg().authored && st.phase !== 'ready') {
      st.phase = 'ready';
      st.detailPhase = 'ready';
      st.source = {
        kind: 'authored', name: 'Authored page', provider: 'Internal L&D',
        sizeBytes: null, fileExt: null,
        playableUrl: null, embedUrl: null, url: null,
      };
    }
    // accept/limit are per type, so the file picker is configured on open.
    dom.file.accept = typeCfg().accept;
    /* A title the caller has already worked out — `OBJ-05` reads one off the file
       name or a SCORM manifest, and the admin may have edited it in that list.
       Re-deriving it here would silently throw that away. */
    if (opts && opts.title) { st.title = opts.title; }
    /* The settings panel's own heading. It says which object's settings these are
       — the editor behind it is showing the name, but the panel covers part of
       the page and the admin may have opened it from a row. */
    /* Names the half the drawer is showing. `context`, matching
       `renderSettingsPane` — it said "details in the library" over a course's
       settings for a pending object, because it was keyed on `scope` while the
       pane was keyed on context. A subtitle that disagrees with the fields under
       it is worse than none. */
    /* NO SUBTITLE IN THE LIBRARY (owner call 2026-09-09: *"remove this text"*).
       "Video · details in the library" told the admin the type they can see in
       the editor behind the panel, and the place they are already standing.
       -----------------------------------------------------------------------
       KEPT in the course context, where it is not a restatement: "settings for
       this course only" is the one thing on screen saying the edit will not
       reach the library copy, and §12 flags it as the last carrier of that fact
       after the course-scope line under the name was removed. */
    /* 🚩 THE SUBTITLE BLANKING IS GONE because the element is (2026-10-28).
       -------------------------------------------------------------------------
       What used to be here ran on the 2026-09-22 call *"remove this subtext"*,
       against *"settings for this course only"* — the one line on screen saying
       an edit would not reach the library copy. That job moved INTO the panel
       the same day: **Course linked settings** and **Object settings** each
       carry a `GLB-16` dot saying exactly what their reach is, next to the
       fields it applies to. The element was kept and hidden so both hosts would
       behave the same; the 2026-10-28 call took the last mode that still filled
       it, so there is nothing left to hide. */

    /* A fresh record must rebuild the pane even when its fingerprint happens to
       match the last one — two empty videos have the same key and are not the
       same object. */
    lastMainKey = null;
    render();
    wireBlocks();

    /* A caller-supplied file goes through `acceptFile()` — the identical path a
       drop or a Browse takes, so the size check, the type check, the progress row
       and the metadata read all happen exactly once and in one place. Seeding a
       `st.source` directly would be a second attach path to keep in sync, and
       would skip the read the caller is relying on. */
    if (opts && opts.file) {
      st.seeding = true;
      acceptFile(opts.file);
    }
    /* `tab` still means "open on this", and now that Details and Settings live
       behind a button it means the panel opens with them. `CRS-03`'s kebab passes
       `settings`, which is the one route that always wanted this. */
    if (opts && opts.tab) { openSettings(opts.tab); }
  }

  /**
   * Tear the editor down. NOT "dismiss a panel" any more.
   *
   * The frame is a page or a pane, and neither disappears because the editor
   * finished with it — so this releases what the editor owns (the upload timer,
   * the object URL, the dialogs, the state) and empties its pane. What happens to
   * the frame afterwards is the frame's business, which is why `onLeave` fires
   * last and does nothing by default.
   */
  function close() {
    if (!dom) { return; }
    /* The player's blob URLs outlive the DOM that referenced them, so closing the
       editor has to say so or every asset in the package leaks. */
    if (window.LMSScormPlayer) { LMSScormPlayer.destroy(); }
    // Belt and braces: the dialog's own handlers dismiss it before closing, but an
    // external LOAuthoringPanel.close() must not leave it orphaned over the page.
    closeDiscardDialog();
    closeMediaPicker();
    closeSettings();
    clearInterval(st && st.uploadTimer);
    clearTimeout(st && st.processTimer);
    if (st && st.source && st.source.kind === 'file' && st.source.playableUrl) {
      URL.revokeObjectURL(st.source.playableUrl);
    }
    dom.body.innerHTML = '';
    lastMainKey = null;
    /* Captured before `st` goes: the callback navigates or closes the pane and
       must not be reachable through state this function is about to null. */
    const after = leaveAfter || (st && st.onLeave) || null;
    leaveAfter = null;
    st = null;
    if (after) { after(); }
  }

  /* `TAB_ICONS` was exported for `OBJ-06`'s preview panel (owner call
     2026-09-07), which carried the same Content/Details strip so the two panels
     read as one shape. **That strip is gone** (owner call 2026-09-08 — the
     preview is the content), and this editor has no Content tab either, so
     nothing consumes it.

     🚩 Kept for now rather than deleted: `details` is still a real tab inside the
     settings drawer and `renderTabs` reads its icon from `TABS`, so the map is
     one plausible edit away from being the shared source again. Dead as an
     EXPORT, and said so here rather than left to be discovered. */
  return {
    /* 🚩 EXPORTED so the publish gate can ask whether the field it demands is
       even on screen (owner-reported 2026-10-06: *"i think there is still a
       mandatory skill field attached to a LO which we removed from its
       settings"*). `CRS-03` refuses to publish an object with no skill, and with
       this `false` there is no control anywhere that can give it one — a rule the
       admin is told to satisfy and offered no way to. The gate reads this rather
       than carrying its own copy of the boolean, so turning the field back on
       restores the rule in the same edit. */
    SHOW_LO_TAXONOMY: () => SHOW_LO_TAXONOMY,
    open, close,
    /* The frame drives these. `OBJ-02`'s page puts them on the top bar and the
       classic builder's pane puts them in its footer — see `renderFoot`. */
    save, requestLeave,
    /* The banner and the chips, re-read — for a host whose record changed state
       with no field moving (`GLB-57`: submitted, recalled). */
    refreshPending: () => { if (st) { syncPending(); } },
    openSettings, closeSettings, toggleSettings, settingsOpen, openDescription,
    /* Which view the shared panel is in — `settings`, `resources`, … — so a
       host gear lights for Settings and not for Resources (2026-11-24). */
    panelMode: () => (st ? st.panelMode : null),
    /* REPAINT THE FOOT'S PILLS ON DEMAND (owner-reported 2026-09-24: *"when
       resources are added at an object level inside course, this pill should also
       have the number of attachments as a badge inside the pill"*).
       -----------------------------------------------------------------------
       The badge was already written — `footPillsHtml` reads `onResourceCount()`
       and draws *Resources 2* when it returns 2 — and it was right exactly once,
       at mount. The attachments live on the COURSE (`GLB-17`, through the host's
       own panel), so adding one changes nothing this editor watches and the foot
       kept the count it was born with.

       A targeted repaint, not `renderMain()`: the pills sit under the stage, and
       rebuilding the body to change a number would take the media element and the
       description caret with it — the same reason `refreshPaneEditorActions`
       patches the name row in place rather than redrawing the pane. */
    refreshPills() {
      if (!st || !dom || !dom.body) { return; }
      const foot = dom.body.querySelector('.loe-foot');
      const next = footPillsHtml();
      if (foot) { foot.outerHTML = next; }
      else if (next) { dom.body.insertAdjacentHTML('beforeend', next); }
    },
    openResources,
    openVersionPreview,
    /* THE OBJECT AS IT STANDS IN THE FORM, unsaved edits included (2026-11-24),
       for `OBJ-02`'s record-bar Preview, which hands it to `OBJ-06`'s panel
       (`LMSLoPreviewPanel`). `buildRecord` is the composition a save writes,
       so the preview cannot show something a save would not. */
    /* 🚩 OVER THE STORED RECORD, NOT INSTEAD OF IT: `buildRecord` composes the
       fields a save WRITES, which leaves out what the record already carries
       and a save never rewrites — the converted `docPages` first among them,
       so a document previewed as *Not converted yet*. And the VERSION is the
       stored one: `buildRecord` advances it, as a save would, and a preview is
       not a save. */
    liveRecord: () => {
      if (!st) { return null; }
      const prev = st.existing || {};
      return Object.assign({}, prev, buildRecord(prev.status || 'draft'),
        { versionNo: prev.versionNo || null, versions: prev.versions });
    },
    /* For a host that changes the count from OUTSIDE this panel — nothing does
       today, and `CRS-03` patches its own row — but the count is the host's
       number and it should not have to reach into `#lapBody` to redraw it. */
    refreshNameActions,
    /* The restore path — see `applyVersion`. Exported rather than driven by an
       option because it happens LONG after the mount, from a panel this module
       does not know about. */
    applyVersion,
    /* Whether there is anything to hang a resource ON — the paperclip is
       disabled until the object has content (owner call 2026-09-30: *"disabled
       until a LO is uploaded, only once uploaded user can attach resources"*).
       `phase === 'ready'` is the editor's own word for *the media is in*, and is
       what `fillStages` already gates the stage layout on. */
    contentReady: () => !!(st && st.phase === 'ready'),
    isDirty: () => !!(st && st.dirty),
    /**
     * What the EDITOR currently holds that differs from the published version —
     * including edits that have not been saved yet.
     *
     * 🚩 `pendingChanges()` DELIBERATELY READS THE SAVED RECORD, because the
     * banner and the chips are about what is stored (see its note). A PUBLISH is
     * the opposite question: it is about to write the live state, so it has to
     * diff the live state. The host was diffing the stored record and patching
     * only the title over it, so swapping the FILE and pressing Save and Publish
     * reported *Current version* — while draft-saving first and then publishing
     * correctly reported the upgrade. Two routes to one act disagreeing about
     * what the act does (owner-reported 2026-10-13).
     *
     * Built through `buildRecord`, so it is exactly the record the save would
     * write rather than a second reading of `st` that could drift from it. Safe
     * to call for a diff: `buildRecord` only reads `st`, and `'draft'` keeps it
     * off the snapshot branch.
     */
    liveChanges: () => {
      if (!window.LMSUnpublished || !st || st.mode !== 'edit' || !st.existing) { return []; }
      /* 🚩 DERIVED, not read (2026-10-21). This was `st.existing[KEY]` and bailed
         when it was absent — which is EVERY seeded published record until its
         first save, because the baseline is stamped by `versioned()` and the
         publish dialog opens before the save runs. So renaming a published
         object and pressing Save and Publish reported no changes, while saving
         a draft first and then publishing named them. `baselineOf` answers the
         same question for both routes. */
      const base = baselineOf(st.existing);
      /* A draft has no published version to differ from — the host falls back to
         its dirty flag, which is the only honest signal there. */
      if (!base) { return []; }
      /* 🚩 GATED ON `canSave()`, because this calls `buildRecord` and that is
         only safe in the states a SAVE is. Between pressing Remove and the
         replacement finishing its read, `st.source` is null and `buildRecord`
         throws on it — a state the save path can never be in, since the footer
         refuses, but which a reader called from outside that path walks
         straight into. Found by swapping a file and asking mid-swap.
         The `try` is the second belt: a diff that throws would take the publish
         dialog with it, and reporting *no changes* is the safe failure. */
      if (!canSave()) { return []; }
      try {
        const candidate = buildRecord('draft');
        return LMSUnpublished.diff(
          Object.assign({}, candidate, { [LMSUnpublished.KEY]: base }), TRACKED);
      } catch (e) { return []; }
    },
    /* Is anything waiting behind a given surface — `main` · `settings` ·
       `resources`. The hosts' dots read this rather than re-deriving the split,
       so a field that moves between surfaces moves its dot with it. */
    /* 🚩 `c.where` FIRST, `TRACKED` only as a fallback (2026-10-21). `diff()`
       already stamps `where` onto every change from the field table that
       produced it — and once a HOST can supply the diff (`st.pendingChanges`),
       looking the key up in THIS module's table is asking the wrong table: a
       course-scope change carries the builder's `where`, which `TRACKED` has
       never heard of, so every dot went dark. */
    pendingIn: where => pendingChanges().some(c => {
      if (c.where) { return c.where === where; }
      const f = TRACKED.find(t => t.key === c.key);
      return !!f && f.where === where;
    }),
    /* `GLB-45`'s field table, so a HOST diffs with the same vocabulary this
       panel does. Exported rather than duplicated on the page: two tables would
       drift the first time a field was added, and the publish dialog would then
       name a different set of changes from the chips behind it. */
    trackedFields: () => TRACKED,
    /* `OBJ-02`'s Save split menu reaches the banner's discard through these
       (owner call 2026-11-02: *"add it here as well"* — the course builder got
       the same item in its Save menu first). `hasPendingChanges` is the exact
       gate `hasUnpublishedBanner` draws the banner on, so the menu item and the
       banner appear and clear together; `discardChanges` is the same flow the
       banner's own button runs. */
    hasPendingChanges: () => hasUnpublishedBanner(),
    discardChanges: discardPendingChanges,
    TAB_ICONS: { content: typeGlyph('video', 16), details: I.info },
  };
})();
