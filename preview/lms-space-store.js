/* =============================================================================
   `GLB-32` · Content space store
   -----------------------------------------------------------------------------
   Seed + delta in `localStorage`, the same shape `GLB-17` (objects), `GLB-20`
   (courses) and `GLB-28` (folders) use — so a space created in the preview
   survives a reload and is visible to every page, and the seed stays pristine.

   WHAT A SPACE KNOWS, and what it deliberately does not. It knows its name, its
   description, its contributors, and WHICH RECORDS it holds. It does not know
   their counts: `counts()` derives those from the record ids against the live
   stores, so a space cannot report four courses while showing three. That is the
   same rule `DOM-129`'s used-in list follows and for the same reason — a stored
   count is a second source of truth that goes stale silently.

   WHICH SPACE AM I IN is a URL question, not a stored one: `?space=spc_001`.
   Every listing page reads it through `current()`, and a page opened without it
   is looking at the whole library — which is what the spaces index itself does.

   🚩 There is no `space` table and no `space_id` column anywhere in
   `LMS Data/schema.sql` (§12.90). The membership lists here are the model this
   design needs, held where the preview can hold them.
   ============================================================================= */

window.LMSSpaceStore = (function () {
  'use strict';

  const KEY = 'lms.spaces.v1';

  let delta = {};        /* id → partial space, merged over the seed */
  let created = [];      /* spaces made in this session */
  let ready = false;

  function load() {
    if (ready) { return; }
    ready = true;
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
      delta = raw.delta || {};
      created = raw.created || [];
    } catch (e) {
      /* A corrupt delta must not take the library down — the seed is still
         perfectly readable, so this falls back to it and says nothing. */
      delta = {}; created = [];
    }
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ delta, created })); } catch (e) { /* quota */ }
  }

  const seed = () => window.LMS_SPACES || [];

  /* `YYYY-MM-DD`, the shape every seed and every other store uses. */
  const today = () => {
    const d = new Date();
    const p2 = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  };

  /* 🚩 `all()` HIDES DELETED SPACES, AND UNTIL 2026-10-05 IT HID NOTHING.
     `remove()` wrote `{ deleted: true }` and no reader anywhere filtered on it,
     so deleting a space toasted *“Branch Operations” deleted* and left the card
     exactly where it was. Every other store in this product uses `__deleted` and
     filters it at the source (`GLB-20`, `GLB-42`, `lms-object-store`); this is
     that same contract, late.

     ARCHIVED IS NOT FILTERED HERE. A deleted space is gone; an archived one is a
     space you are not working in this quarter, and the pages that scope content
     to it have to keep resolving it or every object inside becomes homeless.
     `SPC-01` is what hides them from its own list — see `archivedOf`. */
  function all(opts) {
    load();
    const list = seed().concat(created)
      .map(s => Object.assign({}, s, delta[s.id] || {}))
      .filter(s => !s.__deleted);
    return (opts && opts.archived) ? list : list.filter(s => !s.archived);
  }

  /* Every space including archived ones — what `SPC-01`'s *Show archived* reads,
     and what a count of them is taken from. */
  const allWithArchived = () => all({ archived: true });

  /* 🚩 `get` LOOKS PAST THE ARCHIVE FLAG. A page scoped to an archived space
     still has to name it in a breadcrumb and still has to resolve its settings —
     archiving takes a space off a LIST, it does not make its id invalid. */
  function get(id) { return allWithArchived().find(s => s.id === id) || null; }

  /* The space named by `?space=`, or null for the whole library. Read from the
     URL every time rather than cached: the preview navigates by full page load,
     and a cached value would be one page behind after a link. */
  function current() {
    const id = new URLSearchParams(location.search).get('space');
    return id ? get(id) : null;
  }

  function currentId() {
    return new URLSearchParams(location.search).get('space') || null;
  }

  /* Append `?space=` to a URL, preserving whatever it already carries. Every
     in-space link goes through this so the scope survives navigation — the one
     thing that makes the tab row a tab row rather than five separate pages. */
  function link(href, id) {
    const sid = id === undefined ? currentId() : id;
    if (!sid) { return href; }
    const [path, query] = String(href).split('?');
    const p = new URLSearchParams(query || '');
    p.set('space', sid);
    return `${path}?${p.toString()}`;
  }

  /* DERIVED, never stored — see the header. Each count is the membership list
     intersected with what the live store actually holds, so a record deleted
     from the library stops being counted here without anyone maintaining it. */
  function counts(space) {
    if (!space) { return { objects: 0, assessments: 0, ilts: 0, courses: 0, paths: 0 }; }
    const live = (ids, has) => (ids || []).filter(has).length;
    /* Store FIRST, seed as the fallback — and the fallback is not optional.
       `GLB-17.get()` reads an empty seed until the page calls `init()`, so a page
       that has not (or one that loads the store for another reason entirely)
       would silently count zero objects in every space. Same rule `lms-nav.js`'s
       `len()` follows for the tab badges: prefer the live store where it is
       initialised, fall back to what shipped, never report a zero you cannot
       stand behind. */
    /* 🚩 THE FALLBACK IS CONDITIONAL NOW (2026-09-28). It was unconditional, on
       the reasoning above — and that reasoning is right only while the store has
       not been initialised. Once it HAS been, `get(id)` returning nothing means
       the object is not there, and falling back to the seed reports records that
       were deleted: a space card claiming eight objects none of which still
       exist. Same bug as `len()`'s in `lms-nav.js` and found with it. */
    const inObjects = id => {
      const store = window.LMSObjectStore;
      if (store && typeof store.get === 'function' && store.get(id)) { return true; }
      if (store && typeof store.isReady === 'function' && store.isReady()) { return false; }
      return (window.LMS_OBJECT_SEED || []).some(o => o.id === id);
    };
    const inAssessments = id => (window.LMS_ASSESSMENT_SEED || []).some(a => a.id === id);
    const inEvents = id => (window.LMS_ILT_EVENTS || []).some(e => e.id === id);
    const inCourses = id => (window.LMS_COURSES || []).some(c => c.id === id);

    return {
      objects: live(space.objectIds, inObjects),
      assessments: live(space.assessmentIds, inAssessments),
      ilts: live(space.iltEventIds, inEvents),
      courses: live(space.courseIds, inCourses),
      paths: (space.pathIds || []).length,   /* `GLB-58` adds paths through `place`, so the list is the count */
    };
  }

  /* Does this space hold this record? The listing pages filter through this, so
     the membership rule lives in one place rather than in five `.filter()`s. */
  function holds(space, kind, id) {
    if (!space) { return true; }          /* no space = the whole library */
    const KEYS = {
      object: 'objectIds', assessment: 'assessmentIds',
      ilt: 'iltEventIds', course: 'courseIds', path: 'pathIds',
    };
    const list = space[KEYS[kind]] || [];
    return list.includes(id);
  }

  /* =========================================================================
     THE SPACE CODE (owner call 2026-10-21: *"add a space code field on top -
     non editable - format SPC001"*)
     -------------------------------------------------------------------------
     🚩 **STORED WHERE IT CAN BE, DERIVED WHERE IT CANNOT.** A code is an
     IDENTIFIER — it goes in a ticket, a spreadsheet, an email asking someone to
     check a space — so it has to be stable for the life of the record. A space
     created in the product gets one stamped at birth, below. The six seeded
     spaces predate the field, and their ids already carry the number
     (`spc_001`), so the derivation reads it back rather than renumbering them:
     changing `SPC001` to something else because a field was added later is
     exactly the instability the field exists to avoid.

     🚩 NOT DERIVED FROM THE NAME, for the reason `GLB-39`'s mark is not either:
     a renamed space must keep its code. The id is the only thing that never
     moves.

     A space whose id carries no digits at all — the random-suffix shape
     `create` used before today — is hashed to three, which is stable and
     collision-tolerant at the scale a tenant has spaces. The CODE IS NOT A KEY;
     `id` is. §12.
     ===================================================================== */
  const PREFIX = 'SPC';
  /**
   * Who made this space.
   *
   * 🚩 THE COLUMN FIRST, THE OLD FLAG SECOND, THE OWNER LAST — three readings
   * in descending order of how directly the record states it. `createdBy` is
   * stamped from 2026-10-21; spaces made between 2026-10-06 and then carry a
   * `creator: true` membership row instead; the six seeded spaces predate both
   * and name a single `owner`, who is who made them (there is no ownership
   * transfer anywhere in the product, so the two cannot have diverged).
   *
   * One function because `SPC-01`'s column and anything else that asks should
   * walk the same three steps — three readers each falling back differently is
   * how one record ends up with two creators.
   */
  function createdByOf(space) {
    if (!space) { return null; }
    if (space.createdBy) { return space.createdBy; }
    const members = ((space.access || {}).members || []).filter(m => m.kind === 'user');
    const hit = members.find(m => m.creator) || members.find(m => m.role === 'owner');
    return hit ? hit.id : null;
  }

  function codeOf(space) {
    if (!space) { return ''; }
    if (space.code) { return space.code; }
    const id = String(space.id || '');
    const digits = id.replace(/[^0-9]/g, '');
    if (digits) { return PREFIX + digits.slice(-3).padStart(3, '0'); }
    let n = 0;
    for (let i = 0; i < id.length; i += 1) { n = (n * 31 + id.charCodeAt(i)) >>> 0; }
    return PREFIX + String(n % 1000).padStart(3, '0');
  }

  /** The next free number, so a created space does not collide with a seeded one. */
  function nextCode() {
    const used = new Set(allWithArchived().map(sp => codeOf(sp)));
    for (let i = 1; i < 1000; i += 1) {
      const c = PREFIX + String(i).padStart(3, '0');
      if (!used.has(c)) { return c; }
    }
    return PREFIX + String(Date.now() % 1000).padStart(3, '0');
  }

  function create(fields) {
    load();
    const space = Object.assign({
      id: `spc_${Math.random().toString(36).slice(2, 9)}`,
      /* Stamped at birth and never rewritten — see `codeOf`. */
      code: nextCode(),
      name: '', description: '', lastModified: today(),
      /* 🚩 **`createdBy` IS A FACT ABOUT THE SPACE, NOT A ROW ON ITS ACCESS
         LIST** (2026-10-21) — and this is the change §12.200 said was open.
         -------------------------------------------------------------------
         It used to be a `creator: true` flag on a membership row, which worked
         only because creating a space also put you on that list as its owner.
         The owner's call today removes the default owner entirely: a space can
         now be created by someone who never gives themselves access to it, and
         a creation fact that lives on the access list simply disappears when
         they do. `SPC-01`'s *Created by* column would have gone blank on every
         new space.

         So the two facts separate, which is what they always were: WHO MADE
         THIS is a column on the record, WHO CAN REACH IT is a list. §12.200
         flagged the membership row as the wrong home and this is why.

         `ins_001` stands in for the signed-in admin; the preview has no
         session (§12.36). */
      createdBy: 'ins_001',
      /* 🚩 NOBODY *HERE* — the ACCESS LIST IS THE CALLER'S (2026-11-02). This is
         the fallback for a space minted without one, not the product default:
         `SPC-03` opens with the creator already on the list as an editable
         Owner and passes that list in, which is the owner's call of 2026-11-02
         replacing the 10-21 *Add me* arrangement this comment used to describe.
         An empty list stays the safe fallback rather than a second place that
         knows who the signed-in admin is — `createdBy` above is the only
         identity this store asserts. */
      access: { members: [] },
      objectIds: [], assessmentIds: [], iltEventIds: [], courseIds: [], pathIds: [],
    }, fields || {});
    created.push(space);
    save();
    return space;
  }

  function update(id, patch) {
    load();
    /* STAMPED HERE, not at each call site — `lastModified` is "this space
       changed", and every change goes through this function, so there is one
       place it can be forgotten rather than five. A caller that genuinely needs
       to preserve the date passes its own. */
    if (patch && patch.lastModified === undefined) {
      patch = Object.assign({}, patch, { lastModified: today() });
    }
    /* A created space is patched in place; a seeded one gets a delta over it, so
       the seed file stays the record of what shipped. */
    const own = created.find(s => s.id === id);
    if (own) { Object.assign(own, patch); }
    else { delta[id] = Object.assign({}, delta[id] || {}, patch); }
    save();
  }

  /* Put a record into a space — what "every LO and course has a space, defaulting
     to the one you created it in" writes through (owner call 2026-09-09). Moving
     is the same call: a record belongs to exactly one space, so it leaves the one
     it was in. */
  function place(kind, id, spaceId) {
    const KEYS = {
      object: 'objectIds', assessment: 'assessmentIds',
      ilt: 'iltEventIds', course: 'courseIds', path: 'pathIds',
    };
    const key = KEYS[kind];
    if (!key) { return; }
    /* 🚩 ARCHIVED SPACES TOO. This is the move that REMOVES a record from
       whichever space held it, and a record sitting in an archived space has to
       be taken out of it or it ends up in two. */
    allWithArchived().forEach(s => {
      const held = (s[key] || []).includes(id);
      if (s.id === spaceId && !held) { update(s.id, { [key]: (s[key] || []).concat(id) }); }
      if (s.id !== spaceId && held) { update(s.id, { [key]: (s[key] || []).filter(x => x !== id) }); }
    });
  }

  /* Narrow a list to the current space. Every listing page calls this ONCE, at
     the point it reads its records, so the membership rule stays in this module
     and a page stays a page — `OBJ-01`'s drive model, `ASM-01`'s folders and
     `ILT-01`'s time axis never learn that spaces exist. Outside a space it is the
     identity function, which is why the same pages still open unscoped. */
  function scope(kind, list, idOf) {
    const space = current();
    if (!space) { return list; }
    const id = idOf || (x => x.id);
    return archiveInherit(list.filter(x => holds(space, kind, id(x))), space,
                          { status: ARCHIVED_AS[kind] });
  }

  /* ===========================================================================
     AN ARCHIVED SPACE ARCHIVES WHAT IS IN IT — as a STATE, not as a write
     (owner call 2026-10-28: *"Inside a archived space, all objects courses
     should be in archived state"*).
     ---------------------------------------------------------------------------
     🚩 DERIVED, AND THE 2026-10-05 CALL IS WHY. That call settled that a space
     is archived rather than deleted precisely because *nothing else in this
     product destroys a container's contents by destroying the container* — the
     archive dialog still lists the contents as the REASSURANCE that they
     survive. Writing `archived` onto forty records would make the two calls
     contradict each other and would also be unrecoverable: unarchiving the
     space would have to restore forty remembered statuses, and the one it could
     not tell apart is a record that was already archived on its own.

     So the record keeps its own status and READS as archived while its shelf is.
     Unarchiving the space is then nothing more than not applying this rule, and
     every record comes back exactly as it was.

     🚩 IT OVERWRITES `status` RATHER THAN SITTING BESIDE IT, because `status` is
     what the column, the facets, the sort, the bulk bar's `selectionStatus` and
     the row kebab all read. A parallel field would be a second answer that each
     of those five would have to be taught about one at a time — and the one
     that was missed would be the page quietly disagreeing with itself.
     `__ownStatus` carries the real one for anything that needs it, and
     `__spaceArchived` is the flag the LIFECYCLE ACTIONS gate on: a kebab that
     offered *Unarchive* here would write `unpublished` onto a record whose own
     status is Published, which is the derivation turning into corruption.

     🚩 NOT IDEMPOTENT BY SKIPPING, idempotent by RE-ASSERTING. `CRS-01` layers
     `GLB-20`'s stored details over its rows after this runs and writes `status`
     back; a guard that returned early on an already-stamped record would let
     that through. Re-reading the field each time is what survives it.

     🚩 AND IT WRITES EACH KIND'S OWN WORD FOR IT, which is not cosmetic: an
     assessment's archived status is the key `retired` (`LMSAssessmentStore`
     keeps the old name on purpose — *renaming a status key is a migration*),
     and `ASM-01`'s cell does `STATUS_META[a.status].tone` with no guard, so
     stamping the literal `archived` there would not draw a wrong badge, it
     would throw inside the render and take the whole table with it.

     🚩 AN ILT EVENT GETS THE FLAG AND NOT A STATUS, because the model has
     nowhere to put one. An event has no status field at all — its SITTINGS do,
     and `ILT-01`'s column derives the liveliest state across the batches
     (`evStatus`). There is no archived value in that vocabulary and inventing a
     sixth one is the spec detail this project does not fill silently. So the
     kind maps to `null`: the record is marked as living on an archived shelf —
     which is what the lifecycle gates read — and its status column goes on
     telling the truth about its batches. §12. */
  const ARCHIVED_AS = {
    object: 'archived', course: 'archived', path: 'archived',
    assessment: 'retired',
    ilt: null,
  };

  function stampArchived(rec, word) {
    if (!rec) { return rec; }
    rec.__spaceArchived = true;
    if (!word) { return rec; }
    /* Only capture a status this rule did not put there. A record whose OWN
       status is already the archived one never gets an `__ownStatus`, which is
       right: it has nothing to come back to. */
    if (rec.status !== word) { rec.__ownStatus = rec.status; }
    rec.status = word;
    return rec;
  }

  /** COPIES — for a list read straight out of a store.
      `opts.status` is the archived key in THAT list's vocabulary; omit it for
      the default `archived`, pass `null` for a kind that has no such status. */
  function archiveInherit(list, space, opts) {
    const sp = space === undefined ? current() : space;
    if (!sp || !sp.archived) { return list; }
    const word = (opts && 'status' in opts) ? opts.status : 'archived';
    return (list || []).map(rec => (rec ? stampArchived({ ...rec }, word) : rec));
  }

  /** IN PLACE — for a page that owns its rows and passes them around by
      reference (`CRS-01` hands the same object to `setCourseStatus` and to the
      table). Copying there would detach the row a closure is holding. */
  function archiveInheritRow(rec, space, opts) {
    const sp = space === undefined ? current() : space;
    if (!sp || !sp.archived) { return rec; }
    return stampArchived(rec, (opts && 'status' in opts) ? opts.status : 'archived');
  }

  /** Is this record archived because its SPACE is, rather than on its own? */
  const archivedBySpace = rec => !!(rec && rec.__spaceArchived);

  /** The status the record would show if its space were not archived. */
  const ownStatus = rec => (rec && (rec.__ownStatus || rec.status)) || null;

  /* Which space holds this record, if any. The `Space` field on every editor
     reads this to show where the record currently lives. */
  /* ---- Access · `SPC-03` --------------------------------------------------- */

  /* WHO CAN AUTHOR, as people. The avatar group on every card and row reads this
     rather than a stored `contributors` array, for the reason `counts()` is
     derived too: a second list of who can write into a space is a list that goes
     out of step with the panel that actually governs it, and does so silently.

     Owner first, then editors, in the order the access list holds them — the
     owner's face should be the one that survives the `+N` truncation. Viewers are
     excluded on purpose: this column answers "who makes what is in here", and
     with `generalAccess: 'organisation'` the viewer set is the whole company. */
  function contributors(space) {
    if (!space || !space.access) { return []; }
    const rank = { owner: 0, edit: 1 };
    return (space.access.members || [])
      .filter(m => m.kind === 'user' && rank[m.role] !== undefined)
      .slice()
      .sort((a, b) => rank[a.role] - rank[b.role])
      .map(m => m.id);
  }

  /* The access list as rows the share panel can render, each resolved to the
     thing it grants access TO — a person from `LMS_INSTRUCTORS`, or an audience
     from `LMS_SEGMENTS`, the same segments `ASG-01` assigns to. A member whose
     target no longer exists is dropped rather than drawn as a blank row. */
  function members(space) {
    if (!space || !space.access) { return []; }
    return (space.access.members || []).map(m => {
      const src = m.kind === 'group' ? (window.LMS_SEGMENTS || []) : (window.LMS_INSTRUCTORS || []);
      const target = src.find(x => x.id === m.id) || null;
      return target ? Object.assign({}, m, { target }) : null;
    }).filter(Boolean);
  }


  /* THE SPACE'S REUSE DEFAULT — the tier above every object it holds (`L5`).
     Normalised the same way `DOM-142` normalises an object's own: a space that
     predates the field behaves as `all`, which is what it has been doing. */
  function reuseOf(space) {
    const r = (space && space.reuse) || {};
    const mode = r.mode === 'selected' || r.mode === 'none' ? r.mode : 'all';
    return { mode, spaceIds: (r.spaceIds || []).slice() };
  }

  /* =========================================================================
     THE MERGED CONTENT MODEL — OFF, EVERYWHERE (owner call 2026-11-11)
     -------------------------------------------------------------------------
     *"revert back to this view for all spaces instead of the 2 course and
     content tabs with segmented tabs. I am reverting my earlier decision with
     this but this courses, LO, assessments, ILTs as different tabs format is
     more scalable compared to the courses, content (combined LOs) tabs"*.

     So a space draws the SAME FOUR TABS the unscoped library does —
     **Courses · Learning Objects · Assessments · ILTs** — and the segmented
     Content table is unreachable from anywhere.

     🚩 THE REASON IS THE OWNER'S AND IT IS ABOUT GROWTH, not about this
     screenful. Two tabs is fewer tabs, which is why it won in October; what it
     costs is that every NEW kind of content has to become another segment
     inside Content rather than a tab beside it, and the segmented row is the
     one place in this product that cannot grow — it is a fixed-width control
     with no overflow, no counts beyond a badge, and no room for a fifth or
     sixth member. Paths are already in the sitemap and hidden rather than
     absent. A tab row takes a fifth tab; a segmented control takes a redesign.

     🚩 THIS IS THE THIRD POSITION ON ONE QUESTION AND THE HISTORY IS THE POINT,
     which is why it is kept rather than compressed:
       · 2026-10-21 — merged in `Compliance & Risk` ONLY, as a deliberate
         side-by-side: *"Other spaces remain as they are right now."* Two spaces
         disagreeing about how many tabs a space has, on purpose, because the
         disagreement was the thing being evaluated.
       · 2026-11-02 — merged EVERYWHERE, the allow-list deleted rather than
         filled, on the reading that a space's content is one body of material.
       · 2026-11-11 — merged NOWHERE. Scalability beats compactness.
     Each step was an owner call and none of them was wrong on its own terms.
     What settles it is the argument that is about the NEXT kind of content
     rather than about the four that exist.

     🚩 STILL A PREDICATE, AND IT IS STILL THE ONE SWITCH. `lms-nav.js` asks it
     for which tabs to draw, `learning-objects.js` for what goes in the table,
     `lms-space-panel.js` for what the archive dialog names, and `CRS-03` for
     what its picker offers. All four ask THIS function, which is why a reversal
     this large is one line — and why it must stay one line. If any of them ever
     reads the rule for itself, a space will show four tabs over a table holding
     three kinds, or a Content tab listing only objects.

     🚩 THE BRANCHES BEHIND IT ARE NOW UNREACHABLE AND ARE NOT DELETED IN THIS
     PASS — `mergedMode()`'s table in `OBJ-01`, `CONTENT_SEGMENTS` and the
     `.sds-segmented` row, `openAddContent`, the `content` entry in
     `LMS_LIBRARY_TABS`, and the merged arm of the archive dialog. Recorded as
     §12.245 rather than ripped out alongside a decision that has moved three
     times in three weeks: deleting them is a separate, deliberate pass, and
     doing it in the same change as the flip would mean a fourth position could
     not be tried without rebuilding what the third one removed.
     ====================================================================== */
  function mergesContent() {
    /* Takes and ignores its argument — every call site passes a space, a bare
       id or nothing, and all three must get the same answer now. Kept in the
       signature so no caller changes shape for a flag. */
    return false;
  }

  function spaceOf(kind, id) {
    /* 🚩 ARCHIVED SPACES INCLUDED. This answers *which space holds this object*,
       and an object in an archived space is still in it — returning null here
       would make every record inside one read as unplaced. */
    return allWithArchived().find(s => holds(s, kind, id)) || null;
  }

  /* ---- Keeping the scope on navigation ------------------------------------ */

  /* WHICH PAGES CARRY A SPACE. Everything in the library does; `spaces.html` is
     the way OUT of one, and anything not a local `.html` is not ours to touch. */
  const LEAVES_SPACE = new Set(['spaces.html']);

  function scopedHref(href) {
    if (!href) { return href; }
    const raw = String(href);
    /* Absolute, protocol, anchor or query-only — not a page of ours. */
    if (/^(?:[a-z]+:|\/\/|#|\?)/i.test(raw)) { return raw; }
    const path = raw.split(/[?#]/)[0];
    if (!/\.html$/i.test(path)) { return raw; }
    if (LEAVES_SPACE.has(path.replace(/^.*\//, ''))) { return raw; }
    if (/[?&]space=/.test(raw)) { return raw; }   /* already said where it goes */
    /* `?all=1` is `CRS-09` — the SAME listing deliberately unscoped, every course
       in every space (2026-09-30). Without this it collects the current space's
       id like any other library link and the module silently becomes one space's
       Courses tab with the wrong chrome on it. Not reachable today, because
       inside a space the strip is a breadcrumb and draws no module links at all —
       guarded here anyway, because the rule belongs to the store rather than to
       whichever surface happens to link there next. */
    if (/[?&]all=1\b/.test(raw)) { return raw; }  /* already said what it shows */
    return link(raw);
  }

  /* `location.href = go(url)` — the write form, for the places that navigate in
     script rather than through an `<a>`. */
  const go = href => scopedHref(href);

  /* THE CATCH-ALL, and the reason this is worth having at all: there are roughly
     forty in-app links and `location.href` writes across the preview, and a rule
     applied at forty call sites is a rule that is already broken at two of them.
     Clicking `Learning Objects` in a record's breadcrumb landed on the whole
     library with the space header gone (owner call 2026-09-09).

     Capture phase, so it rewrites the href BEFORE any page's own delegated click
     handler reads it. It mutates the attribute rather than calling
     `preventDefault` + `location.href`, so middle-click, ctrl-click and "copy
     link address" all get the scoped URL too — which a navigate-in-JS version
     would silently not.

     Modified clicks and `target=_blank` are left alone in the sense that the
     rewritten href is simply correct for them as well. */
  document.addEventListener('click', e => {
    if (!currentId()) { return; }
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a) { return; }
    const href = a.getAttribute('href');
    const next = scopedHref(href);
    if (next !== href) { a.setAttribute('href', next); }
  }, true);

  function reset() { delta = {}; created = []; save(); }

  /**
   * A space's lifecycle, as the pair every surface prints it with.
   *
   * 🚩 IT LIVES HERE BECAUSE THREE SURFACES NOW SAY IT (2026-10-27, when the
   * owner asked for the tag beside the space name in `GLB-15`'s breadcrumb
   * *"like we do for other objects and courses"*): `SPC-01`'s Status column,
   * that crumb, and the filter's own labels. Two copies of a two-word
   * vocabulary is how one of them ends up saying *Live*.
   *
   * 🚩 GREEN AND GREY, and the reasoning is `SPC-01`'s, kept with the value:
   * `success` for *this is live*, `neutral` for *no longer is*. Archived is
   * deliberately NOT `warning`, the amber a learning OBJECT's archive wears —
   * an archived object drops out of live courses and wants a second look, an
   * archived space is a shelf nobody is filing to. Same word, different stakes.
   */
  function statusMeta(space) {
    return space && space.archived
      ? { value: 'archived', label: 'Archived', tone: 'neutral' }
      : { value: 'active', label: 'Active', tone: 'success' };
  }

  return { all, allWithArchived, get, current, currentId, link, scopedHref, go, counts, holds, scope, create, update, place, mergesContent,
           archiveInherit, archiveInheritRow, archivedBySpace, ownStatus,
           contributors, members, reuseOf, spaceOf, codeOf, createdByOf, statusMeta, reset };
})();
