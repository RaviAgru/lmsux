/* =============================================================================
   Audit log — from `LMS Data/schema.sql` → `audit_log`
   -----------------------------------------------------------------------------
   `audit_log` is a REAL table, and one of the few in this schema with a rule
   written above it: *"Immutable. Never UPDATE or DELETE rows here."* (master
   reference §7.4, `GLB-14`). So `DOM-128` is a reader and nothing else — no
   restore, no edit, no delete. Version history restores; this only ever tells you
   what happened.

   Columns are the table's, renamed to this codebase's camelCase and nothing more:

     actor_id → actor        who did it (resolved to a name here; the table
                             carries the `hcm_employee` id)
     action                  the event key, dotted: `course.published`,
                             `setting.override`, `enrollment.recompletion_applied`
     entity_type/_id         what it happened to
     before_value/after      the change, as text
     reason                  why, when the actor gave one
     occurred_at → at

   TWO SOURCES, both marked:

     · The ten rows in `seed.sql` are the truth. Two of them are course-scoped —
       `aud_004` and `aud_005`, both on `crs_001`, which is `crs_1` here.
     · The rest are DERIVED from `_versions.seed.js`, because a save IS an audit
       event and the preview would otherwise show an empty log for every course
       but one. `course.version_created` is the real action key the seed already
       uses for exactly this, and the actor and timestamp come from the version
       entry rather than being invented. Derived, not fabricated — but derived,
       and the panel says so where a course has no seeded rows of its own.

   A .js global, not .json: preview pages never fetch. See LMS App/README.md.
   ============================================================================= */

(function () {
  'use strict';

  /* The same cast as `_versions.seed.js`. Kept as a literal rather than reaching
     into that file's closure: a seed that depends on another seed's private
     variables breaks the moment either is loaded on its own. */
  const PEOPLE = {
    priya:  { name: 'Priya Sharma',   imageUrl: 'https://i.pravatar.cc/48?img=47' },
    arun:   { name: 'Arun Sethi',     imageUrl: 'https://i.pravatar.cc/48?img=12' },
    maya:   { name: 'Maya Rao',       imageUrl: 'https://i.pravatar.cc/48?img=45' },
    ravi:   { name: 'Ravi Krishnan',  imageUrl: 'https://i.pravatar.cc/48?img=33' },
    farida: { name: 'Farida Qureshi', imageUrl: 'https://i.pravatar.cc/48?img=26' },
    /* Added 2026-10-22 with `SEEDED_OBJECTS` — the second admin on Cash
       Handling SOP, so its log shows a record passing between two people
       rather than one person talking to themselves. */
    rahul:  { name: 'Rahul Mehta',    imageUrl: 'https://i.pravatar.cc/48?img=59' },
  };

  /* Verbatim from `seed.sql`, mapped to preview ids (`crs_001` → `crs_1`) and to
     the cast above (`emp_001` → Priya, the seed's first learning admin). */
  const SEEDED = [
    /* 🚩 `course.published`, NOT `course.version_created` (2026-10-22). The
       row in `seed.sql` is the version bump; under `DOM-128`'s four shapes the
       publish IS that event and carries the pair, and a `version_created`
       beside a `published` for one act is the split the merge removed. */
    { id: 'aud_004', actor: PEOPLE.priya, action: 'course.published',
      entityType: 'course', entityId: 'crs_1', before: 'v1', after: 'v2',
      reason: 'obj_001 refreshed; re-completion required for all enrolled.',
      at: '2026-05-05T09:00' },
    { id: 'aud_005', actor: PEOPLE.priya, action: 'enrollment.recompletion_applied',
      entityType: 'course', entityId: 'crs_1', before: 'completed:14', after: 'reset:14',
      reason: 'Version 2 required all enrolled learners to re-complete.',
      at: '2026-05-05T09:05' },
  ];

  /* ===========================================================================
     ONE OBJECT'S LOG, WRITTEN OUT IN FULL (owner-supplied 2026-10-22)
     ---------------------------------------------------------------------------
     `obj_013` (Cash Handling SOP) is the worked example: four entries the owner
     dictated (plus the 2026-10-26 archive/restore pair), carrying the two
     things `fromObjectVersions()` cannot derive.

       · **WHICH FIELDS MOVED.** The derivation compares two version SNAPSHOTS,
         and a snapshot holds three keys — so it can say *Changed Name and
         Duration* and nothing more. These entries carry `details`, the field
         list behind the summary, which is what `▸ View details` draws. §12.55
         is the standing reason: nothing WRITES to `audit_log` in this preview,
         so a log with real per-field history has to be seeded or reconstructed,
         and reconstructed cannot reach this far.

       · **A PUBLISH THAT MOVED NO VERSION.** 28 Aug is three settings changed
         and released inside `v2` — the `GLB-45` scenario where the change is
         minor, there is no upgrade, and every course using the object picks it
         up in place. The derivation emits one entry per VERSION, so an event
         that produced no version is invisible to it.

     🚩 THE SHAPE FOLLOWS THE PANEL'S OWN RULE, not the derivation's: *a version
     row is not a second row for the same save*. The 22 Jul publish carries
     `v1 → v2` ITSELF rather than being split into a `version_created` and a
     `published` a minute apart, which is what `DOM-128`'s merge note asks for
     and what the owner wrote (*"v1 → v2 · Published"*).

     🚩 THE VERSION CHIP RIDES THE ENTRY THAT MADE THE VERSION, so the kebab
     (Preview / Restore) lands there too: `v1` on *Created*, `v2` on the publish
     that produced it. The 2 Apr *published v1* entry deliberately carries no
     `after` — it released a version it did not create, and a second `v1` chip
     would hang a second Restore menu on the same version.
     ======================================================================= */
  const SEEDED_OBJECTS = [
    /* A publish with NO upgrade — three settings released inside v2.
       `atVersion`, not `after`: this released changes INTO v2, it did not make
       it, so the headline reads *Changes published to v2* and the kebab stays
       on the entry that did. */
    { id: 'aud_obj013_4', actor: PEOPLE.rahul, action: 'object.published',
      entityType: 'object', entityId: 'obj_013', atVersion: 2,
      details: [
        { label: 'Category', from: 'Compliance', to: 'Finance' },
        { label: 'Launch mode', from: 'Embed', to: 'Pop-up' },
        { label: 'Description',
          from: 'Updated cash counting steps',
          to: 'Updated cash counting and reconciliation steps' },
      ],
      at: '2026-08-28T15:45' },

    /* 🚩 THE STATUS PAIR, AND THE ONLY TWO ENTRIES IN THIS LOG THAT CARRY
       BADGES (owner call 2026-10-26: *"show the status tags only when the
       status changes"*). The object went out of service for a fortnight while
       the cash-room procedure was rewritten and came back through the archive,
       which is the sequence the badge row exists for — and it is why the
       28 Aug publish above it is the entry that put it live again.
       🚩 RESTORE LANDS ON *Unpublished*, NOT BACK ON *Published* — the rule
       `OBJ-01`'s own Restore follows (an object that has been in the archive
       has not been reviewed since it went in). A seed that short-cut it would
       describe a transition the product will not perform. */
    { id: 'aud_obj013_3b', actor: PEOPLE.rahul, action: 'object.unarchived',
      entityType: 'object', entityId: 'obj_013',
      before: 'archived', after: 'unpublished', atVersion: 2,
      summary: 'Unarchived. It is unpublished until it is published again.',
      at: '2026-08-20T09:30' },
    { id: 'aud_obj013_3a', actor: PEOPLE.priya, action: 'object.archived',
      entityType: 'object', entityId: 'obj_013',
      before: 'published', after: 'archived', atVersion: 2,
      summary: 'Archived — it stops appearing in the courses that use it and cannot be added to a new one until published again.',
      reason: 'Cash-room procedure under revision; branches to use the printed SOP meanwhile.',
      at: '2026-08-06T17:10' },

    /* The upgrade. Four fields, the version row above saying what they did
       to it — which is why no row carries a severity of its own. */
    { id: 'aud_obj013_3', actor: PEOPLE.priya, action: 'object.published',
      entityType: 'object', entityId: 'obj_013',
      before: 'v1', after: 'v2',
      details: [
        { label: 'Name', from: 'Cash Handling', to: 'Cash Handling SOP' },
        { label: 'Duration', from: '10 min', to: '15 min' },
        { label: 'File', from: 'cash_handling_v1.pdf', to: 'cash_handling_v2.pdf' },
        { label: 'Description',
          from: 'Basic cash counting steps',
          to: 'Updated cash counting steps' },
      ],
      at: '2026-07-22T10:05' },

    /* 🚩 THE FIRST PUBLISH IS WHERE THE LOG STARTS (owner call 2026-10-22).
       This used to be two rows — *Created as “Cash Handling”* on 30 Mar and
       *Published v1* on 2 Apr — and the first of them is now not an audit
       event at all: a draft is a thing that does not exist for learners yet.
       `after: 'v1'` because this IS the entry that made v1 live, which is what
       puts the version kebab here. */
    { id: 'aud_obj013_2', actor: PEOPLE.priya, action: 'object.published',
      entityType: 'object', entityId: 'obj_013', after: 'v1',
      at: '2026-04-02T11:20' },
  ];

  /* ===========================================================================
     ONE ILT EVENT'S LOG — `ilte_002`, Branch Operations Induction (2026-11-27)
     ---------------------------------------------------------------------------
     Owner call: *"seed some good data in this ILTs audit log where some
     sessions are added/removed, slots are added/removed"*. The event opened on
     *Nothing recorded yet* — nothing writes `ilt.*` rows for seeded events.
     🚩 WRITTEN TO MATCH THE RECORD AS IT STANDS: every session and slot added
     here is one `_ilt.seed.js` still carries (SES-00001…04, their sittings);
     everything REMOVED is a batch or sitting that is no longer there, so the
     log and the Sessions list cannot disagree. Two courses place the event,
     and their placements were here until 2026-12-01 (see below). Dates sit between the event's creation
     (3 Dec 2025) and the first sitting (27 Jul 2026). */
  const SEEDED_ILT = [
    /* 🚩 REWRITTEN 2026-12-02 — ONLY PUBLISHES AND STATUS CHANGES (owner
       call: *"it is not clear if someone added a slot or session and also
       audit log is recorded only on publishing of sessions after changes or
       changing statuses so fix it accordingly"*). The session and slot adds
       and removes that were entries of their own (`aud_ilt002_02`–`_14`) are
       now ROWS of the publish that carried them, under the session they
       belong to, labelled *Time slot added* / *Time slots*; a published
       session that goes away is CANCELLED, which is a status change and says
       *Cancelled session "…"*. The held edits on `ilts_008` (capacity,
       deadline, *Live counter* time) are not here: they are unpublished, so
       `ILT-02` shows them and the log will when they are published.
       🚩 A SLOT'S ROW IS PREFIXED WITH THE SLOT'S NAME (owner call, same
       day: *"for slots level data have slot name prefix with this as well.
       session names remain as headers"*): *The floor — opening to handover ·
       Time*, under the session's group head.
       Layout per `[Figma qQgKJmYhSgDt0UUZdRoMWW 870-36856]`; no course
       placements (2026-12-01). */
    { id: 'aud_ilt002_p1', actor: PEOPLE.maya, action: 'ilt.event_published',
      entityType: 'ilt', entityId: 'ilte_002',
      details: [
        { group: 'Event', label: 'Status', from: 'draft', to: 'published' },
        { group: 'Branch Induction — July intake · Day 1', label: 'Status', from: 'draft', to: 'scheduled' },
        { group: 'Branch Induction — July intake · Day 1', label: 'Time slots',
          to: ['The floor — opening to handover', 'Shadowing on the counter'] },
        { group: 'Branch Induction — July intake · Day 2', label: 'Status', from: 'draft', to: 'scheduled' },
        { group: 'Branch Induction — July intake · Day 2', label: 'Time slots',
          to: ['The back office — safe, incidents, escalation'] },
        { group: 'Branch Induction — July intake · Day 3', label: 'Status', from: 'draft', to: 'scheduled' },
        { group: 'Branch Induction — July intake · Day 3', label: 'Time slots',
          to: ['Cash room walk-through', 'Day 3 wrap-up'] },
      ],
      at: '2026-06-02T15:20' },
    { id: 'aud_ilt002_p2', actor: PEOPLE.maya, action: 'ilt.session_status',
      entityType: 'ilt', entityId: 'ilte_002',
      summary: 'Cancelled session “Branch Induction — July intake · Day 3”.',
      details: [
        { label: 'Status', from: 'scheduled', to: 'cancelled' },
      ],
      at: '2026-06-11T10:00' },
    { id: 'aud_ilt002_p3', actor: PEOPLE.priya, action: 'ilt.sessions_published',
      entityType: 'ilt', entityId: 'ilte_002',
      details: [
        { group: 'Branch Induction — July intake · Day 1', label: 'Capacity', from: '8', to: '10' },
        { group: 'Branch Induction — July intake · Day 1', label: 'Registration deadline', from: '22 Jul 2026', to: '24 Jul 2026' },
        { group: 'Branch Induction — July intake · Day 1', label: 'Time slot removed', from: 'Cash room tour' },
        { group: 'Branch Induction — July intake · Day 1', label: 'The floor — opening to handover · Time',
          from: '9:00 AM – 12:00 PM', to: '9:00 AM – 12:30 PM' },
        { group: 'Branch Induction — July intake · Day 2', label: 'Time slot added', to: 'Shadowing at the teller line' },
        { group: 'Branch Induction — July intake · Day 2', label: 'Instructors',
          from: ['Priya Sharma'], to: ['Priya Sharma', 'Ravi Krishnan'] },
      ],
      at: '2026-06-18T11:40' },
    { id: 'aud_ilt002_p4', actor: PEOPLE.maya, action: 'ilt.sessions_published',
      entityType: 'ilt', entityId: 'ilte_002',
      details: [
        { group: 'Branch Induction — September intake · Day 1', label: 'Status', from: 'draft', to: 'scheduled' },
        { group: 'Branch Induction — September intake · Day 1', label: 'Time slots',
          to: ['Welcome and the week ahead', 'The floor — opening to handover'] },
        { group: 'Branch Induction — September intake · Day 2', label: 'Status', from: 'draft', to: 'scheduled' },
        { group: 'Branch Induction — September intake · Day 2', label: 'Time slots',
          to: ['The back office — safe, incidents, escalation'] },
        { group: 'Branch Induction — September intake · Day 3', label: 'Status', from: 'draft', to: 'scheduled' },
        { group: 'Branch Induction — September intake · Day 3', label: 'Time slots',
          to: ['Controls and sign-off', 'Week one review', 'Cash room walk-through', 'Questions with the branch manager'] },
      ],
      at: '2026-07-18T16:05' },
    { id: 'aud_ilt002_p5', actor: PEOPLE.maya, action: 'ilt.session_status',
      entityType: 'ilt', entityId: 'ilte_002',
      summary: 'Cancelled session “Branch Induction — September intake · Day 3”.',
      details: [
        { label: 'Status', from: 'scheduled', to: 'cancelled' },
        { label: 'Registered learners moved to', to: 'Branch Induction — September intake · Day 2' },
      ],
      at: '2026-07-22T17:30' },
    { id: 'aud_ilt002_p6', actor: PEOPLE.arun, action: 'ilt.status_changed',
      entityType: 'ilt', entityId: 'ilte_002', before: 'published', after: 'unpublished',
      reason: 'Paused while the cash-room module is re-recorded.',
      at: '2026-08-03T09:10' },
    { id: 'aud_ilt002_p7', actor: PEOPLE.arun, action: 'ilt.status_changed',
      entityType: 'ilt', entityId: 'ilte_002', before: 'unpublished', after: 'published',
      at: '2026-08-03T17:45' },
    /* SEVERAL SLOTS OF ONE SESSION EDITED IN ONE PUBLISH (owner call
       2026-12-02: *"seed one log where things in multiple slots in a session
       are edited"*). One session head, then each slot's rows under it, each
       prefixed with that slot's name. */
    { id: 'aud_ilt002_p9', actor: PEOPLE.ravi, action: 'ilt.sessions_published',
      entityType: 'ilt', entityId: 'ilte_002',
      details: [
        { group: 'Branch Induction — September intake · Day 1', label: 'Welcome and the week ahead · Meeting link',
          from: 'meet.example.com/induct-0926', to: 'meet.example.com/induct-0926-welcome' },
        { group: 'Branch Induction — September intake · Day 1', label: 'Welcome and the week ahead · Time',
          from: '9:30 AM – 11:00 AM', to: '9:00 AM – 11:00 AM' },
        { group: 'Branch Induction — September intake · Day 1', label: 'The floor — opening to handover · Venue',
          from: 'Mumbai HQ · Auditorium', to: 'Mumbai HQ · Training Room 1' },
        { group: 'Branch Induction — September intake · Day 1', label: 'The floor — opening to handover · Instructors',
          from: ['Ravi Krishnan'], to: ['Priya Sharma'] },
        { group: 'Branch Induction — September intake · Day 1', label: 'Live counter, paired · Venue',
          from: 'Mumbai HQ · Training Room 1', to: 'Mumbai HQ · Auditorium' },
        { group: 'Branch Induction — September intake · Day 1', label: 'Live counter, paired · Description',
          to: 'Paired on a live counter under supervision.' },
      ],
      at: '2026-08-25T10:20' },
    { id: 'aud_ilt002_p8', actor: PEOPLE.priya, action: 'ilt.sessions_published',
      entityType: 'ilt', entityId: 'ilte_002',
      details: [
        { group: 'Event details', label: 'Provider', from: 'Branch Ops Academy', to: 'Internal L&D' },
        { group: 'Branch Induction — September intake · Day 1', label: 'Time slot added', to: 'Live counter, paired' },
        { group: 'Branch Induction — September intake · Day 1', label: 'The floor — opening to handover · Online meeting', from: 'Off', to: 'On' },
        { group: 'Branch Induction — September intake · Day 2', label: 'Mode', from: 'In person', to: 'Online' },
      ],
      at: '2026-08-12T14:30' },
  ];

  /**
   * One `course.published` per version the seed records AS PUBLISHED.
   *
   * `v1` has no `before`: there was nothing before the first version, and writing
   * "v0" would invent a state that never existed — which is also what makes it
   * read as the FIRST PUBLISH shape (`Version published — v1`).
   */
  function fromVersions() {
    const src = window.LMS_COURSE_VERSIONS || {};
    const out = [];
    Object.keys(src).forEach(courseId => {
      src[courseId].forEach(v => {
        /* Skip what the real seed already covers — `crs_1`'s v2 is `aud_004`, and
           two entries for one save would read as two saves. */
        if (SEEDED.some(r => r.entityId === courseId && r.after === `v${v.no}`)) { return; }
        const status = v.snapshot && v.snapshot.details && v.snapshot.details.status;
        /* 🚩 ONLY A VERSION THAT WENT LIVE (owner call 2026-10-22) — and ONE
           row for it, not a `version_created` followed by a `published` a
           minute later. The publish IS the version event; see the object
           derivation's note and `DOM-128`'s four shapes. */
        if (status !== 'published') { return; }
        out.push({
          id: `aud_der_${courseId}_${v.no}`,
          derived: true,
          actor: v.by,
          action: 'course.published',
          entityType: 'course',
          entityId: courseId,
          before: v.no > 1 ? `v${v.no - 1}` : null,
          after: `v${v.no}`,
          at: v.at,
        });
      });
    });
    return out;
  }

  /* ---------------------------------------------------------------------------
     THE ENROLMENT SIDE — what happened to the PEOPLE on the course.

     Owner call 2026-10-03: *"this will have all the changes made to the course by
     people, assigned to employees etc"*. A log that only carried publishes and
     version bumps answered half the question: most of what happens to a live
     course is somebody being put on it, asking to be let on, or finishing it.

     🚩 DERIVED FROM THE ROSTER, which is the same compromise `fromVersions()`
     makes and is flagged for the same reason (§12.55: nothing WRITES to
     `audit_log` in this preview). An enrolment row carries `assignedAt`,
     `assignedBy`, `source`, `completedAt` and — on a request — `request.at` and
     `request.message`, which is enough to reconstruct WHEN each of those
     happened and WHO did it. It is a reconstruction, not a record: it cannot
     show a due date that was changed and then changed back, because the roster
     keeps only the current value. Every row made here is marked `derived`.

     🚩 ASSIGNMENTS ARE GROUPED, not listed one per learner. Twenty rows reading
     *Priya Sharma assigned a learner* on the same morning is not twenty facts,
     it is one fact printed twenty times, and it buries the publish that happened
     between them. Grouping is by (actor, day, source) — the three things that
     make two assignments the same act. The names go in the entry so nothing is
     lost; they are a list inside one event rather than a wall of events.
     --------------------------------------------------------------------------- */

  /* The roster names an actor as a STRING (`assignedBy: 'Priya Sharma'`), so the
     avatar has to be found by name. A miss is a person with no face, not an
     error — the log still names them. */
  function personNamed(name) {
    const hit = Object.keys(PEOPLE).map(k => PEOPLE[k]).find(p => p.name === name);
    return hit || (name ? { name } : null);
  }

  /* `source` for rows nobody signed. A rule has no actor and inventing one would
     make an automation look like somebody's decision — the same rule
     `_roster.seed.js` holds for the roster's own Assigned-by column. */
  const SOURCE_ACTOR = {
    rule_audience:  { name: 'Audience rule', system: true },
    rule_skill_gap: { name: 'Skill-gap rule', system: true },
    path_cascade:   { name: 'Learning path', system: true },
    self:           { name: 'Self-enrolled', system: true },
    manager:        { name: 'Manager assignment', system: true },
  };

  const dayOf = iso => String(iso || '').slice(0, 10);

  function fromRoster() {
    const roster = window.LMS_COURSE_ROSTER || {};
    const out = [];

    Object.keys(roster).forEach(courseId => {
      const rows = roster[courseId] || [];

      /* ---- assignments, grouped ------------------------------------------- */
      const groups = {};
      rows.forEach(r => {
        if (!r.assignedAt) { return; }
        /* A pending request is not an assignment yet. It gets its own entry
           below, from the moment the LEARNER asked — which is a different event
           with a different actor, and conflating the two would credit an admin
           with a decision they have not made. */
        if (r.status === 'pending_enrolment') { return; }
        const actorName = r.assignedBy || (SOURCE_ACTOR[r.source] || {}).name || 'System';
        const k = `${dayOf(r.assignedAt)}|${actorName}|${r.source}`;
        (groups[k] = groups[k] || { at: r.assignedAt, actorName, source: r.source, names: [] })
          .names.push(r.name);
      });

      Object.keys(groups).forEach((k, i) => {
        const g = groups[k];
        const sys = SOURCE_ACTOR[g.source];
        out.push({
          id: `aud_asg_${courseId}_${i}`,
          derived: true,
          actor: g.actorName && !sys ? personNamed(g.actorName) : (sys || { name: 'System', system: true }),
          action: 'enrollment.assigned',
          entityType: 'course',
          entityId: courseId,
          people: g.names,
          /* The count is the HEADLINE of a grouped row and noise on a single
             one — *Assigned the course · 1 learner* above a line that names them
             says *one* twice. Zero means *do not print it*. */
          count: g.names.length > 1 ? g.names.length : 0,
          at: g.at,
        });
      });

      /* ---- enrolment requests --------------------------------------------- */
      rows.forEach((r, i) => {
        if (!r.request || !r.request.at) { return; }
        out.push({
          id: `aud_req_${courseId}_${i}`,
          derived: true,
          /* 🚩 THE ACTOR IS THE LEARNER. Every other entry in this log is an admin
             acting on the course; this one is a person asking to be let on, and
             the log would misattribute it to whoever is reading the panel if it
             took the course's owner instead. */
          actor: { name: r.name },
          action: 'enrollment.requested',
          entityType: 'course',
          entityId: courseId,
          /* 🚩 NO `people` HERE, even though this event has exactly one. The
             actor IS the learner on a request, so a names line under their own
             name prints the same word twice and reads as two people. */
          /* The message is the whole value of the entry — it is the only place in
             the product where the learner says why. */
          comment: r.request.message || null,
          at: r.request.at,
        });
      });

      /* ---- completions, grouped by day ------------------------------------ */
      const done = {};
      rows.forEach(r => {
        if (!r.completedAt) { return; }
        const d = dayOf(r.completedAt);
        (done[d] = done[d] || { at: r.completedAt, names: [] }).names.push(r.name);
      });
      Object.keys(done).forEach((d, i) => {
        const g = done[d];
        /* 🚩 ONE PERSON IS A PERSON, NOT A SYSTEM EVENT. A completion is the
           LEARNER's act, so where a day holds exactly one the log names them as
           the actor — *Daniel Tan · Completed the course*, which is the sentence
           that actually happened. Only a day with several becomes a grouped row
           with no single author, and there `System` is the honest subject
           because no one person did it. */
        const solo = g.names.length === 1;
        out.push({
          id: `aud_done_${courseId}_${i}`,
          derived: true,
          actor: solo ? { name: g.names[0] } : { name: 'System', system: true },
          action: 'enrollment.completed',
          entityType: 'course',
          entityId: courseId,
          people: solo ? null : g.names,
          count: solo ? 0 : g.names.length,
          at: g.at,
        });
      });
    });

    return out;
  }

  /* 🚩 BUILT ON FIRST READ, NOT ON LOAD — because this seed now depends on
     ANOTHER seed's output (`LMS_COURSE_ROSTER`) and the two are loaded in
     whatever order each page lists them. `course-listing.html` happens to load
     the roster NINETEEN lines after this file, so a build-on-load would have
     silently produced a log with no enrolment entries on exactly the page the
     owner opens it from — the quietest kind of wrong.
     A getter instead of a reorder: six pages load these two files and a rule that
     holds for all of them beats six edits that have to agree. Cached after the
     first read, so the derivation runs once.
     Newest first — an audit log is read from the top. */
  /**
   * A learning object's history, derived from `LMS_OBJECT_VERSIONS` (2026-10-13).
   *
   * WHY IT HAS TO EXIST. The panel is now reachable from every object, and an
   * object seeded months ago would have opened onto *Nothing recorded yet* —
   * which reads as *nothing ever happened to this* when the truth is *we only
   * started recording today*. The version seed already knows what happened; this
   * says it in the log's own words.
   *
   * 🚩 **ONE ENTRY PER VERSION, SUMMARISED — not one per field.** The same rule
   * the live entries follow (owner call: *"if multiple changes happened during a
   * publish, summarize them into 1 text"*), applied backwards: each version is
   * compared with the one before it and the fields that moved become a sentence.
   * The snapshot holds only title, status and duration, so that is all this can
   * honestly report — and it says *version created* rather than claiming to know
   * the whole change.
   *
   * 🚩 Every row is `derived: true`. The panel's note already explains what that
   * means, and these are reconstructions from a save history, not records of
   * events anybody logged.
   */
  function fromObjectVersions() {
    const src = window.LMS_OBJECT_VERSIONS || {};
    const out = [];
    Object.keys(src).forEach(objectId => {
      /* Oldest first, so each version can be compared with its predecessor. The
         seed lists newest first. */
      /* 🚩 AN OBJECT WITH A WRITTEN LOG IS NOT DERIVED ON TOP OF IT. Same guard
         `fromVersions()` keeps for `crs_1`, and the same reason: two entries
         for one save read as two saves, and the derived pair would be the
         thinner of the two — it cannot name a field. */
      if (SEEDED_OBJECTS.some(r => r.entityId === objectId)) { return; }
      const list = src[objectId].slice().sort((a, b) => a.no - b.no);
      list.forEach((v, i) => {
        const prev = i ? list[i - 1] : null;
        const a = (prev && prev.snapshot) || {};
        const b = v.snapshot || {};
        /* 🚩 ONLY A VERSION THAT WENT LIVE IS AN ENTRY (owner call 2026-10-22:
           *"logs are created only on first publish, draft state creation or
           edits are not recorded"*). A draft version is a save inside
           somebody's workspace; the log starts where learners do. */
        if (b.status !== 'published') { return; }
        /* 🚩 ONE ROW PER SAVE, NOT TWO. This used to emit a
           `version_created` and a `published` a minute apart for the same
           act — which the panel's own merge note already argued against, and
           which the four shapes make impossible to draw: the publish IS the
           version event, and it carries the pair. */
        const moved = [];
        if (prev && a.title !== b.title) {
          moved.push({ label: 'Name', from: a.title, to: b.title });
        }
        if (prev && a.durationMinutes !== b.durationMinutes) {
          moved.push({ label: 'Duration',
            from: a.durationMinutes != null ? `${a.durationMinutes} min` : 'Not set',
            to: b.durationMinutes != null ? `${b.durationMinutes} min` : 'Not set' });
        }
        out.push({
          id: `aud_obj_${objectId}_${v.no}`,
          derived: true,
          actor: v.by,
          action: 'object.published',
          entityType: 'object',
          entityId: objectId,
          before: v.no > 1 ? `v${v.no - 1}` : null,
          after: `v${v.no}`,
          /* 🚩 THE SNAPSHOT HOLDS THREE KEYS, so a derived row can name at most
             two fields and sometimes none. It says what it can and nothing
             more — `details` is simply absent where there is nothing to list,
             and `▸ View details` does not render. The alternative is a
             disclosure that opens on *the saved snapshot does not record which
             fields changed*, which is a control promising an answer it has
             not got. */
          details: moved.length ? moved : null,
          at: v.at,
        });
      });    });
    return out;
  }

  let built = null;
  Object.defineProperty(window, 'LMS_AUDIT_LOG', {
    configurable: true,
    get() {
      if (!built) {
        built = SEEDED.concat(SEEDED_OBJECTS).concat(SEEDED_ILT).concat(fromVersions()).concat(fromObjectVersions()).concat(fromRoster())
          .sort((a, b) => String(b.at).localeCompare(String(a.at)));
      }
      return built;
    },
  });
})();
