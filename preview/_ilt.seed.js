/* =============================================================================
   ILT events, sessions, instructors and rooms — `ILT-01`
   -----------------------------------------------------------------------------
   Scoped to the MVP the owner's ILT field sheet defines (ILT details1, 2026-08-27),
   not to everything `ilt_session` in LMS Data/schema.sql can hold. Three things
   that sheet puts OUT of scope are therefore absent here even though the schema
   has columns for them, and their absence is the spec, not an omission:

     · **Recurrence.** "No recurrence allowed for ILT; if the course allows
       recurrence then ILT cannot be added." `recurrence_rule` is never set.
     · **Waitlist.** "No / Backlog." `waitlist_enabled` / `waitlist_mode` unused;
       a full session is simply full. 🚩 SUPERSEDED for two sessions by `[MAP]`
       B6.3's *When full* (§12.33): `ilts_013` carries `fullBehaviour:
       'waitlist'` and `ilts_007` `'approval'`, so `DOM-159`'s two queue
       variants can both be shown (owner call 2026-11-24). Every other session
       takes the tenant default, as before. 🚩 `approval` RETIRED 2026-12-03
       (*"only waitlist will be there everywhere"*): `ilts_007` and `ilts_031`
       are `'waitlist'` now, their requests a waitlist.
     · **Availability by OU, pricing and penalties.** Backlog — "will be solved
       with LO Repository."

   🚩 FOUR THINGS THE SHEET REQUIRES HAVE NO SCHEMA COLUMN. Master reference
   §12.32. They are modelled here the way the design needs them:

     · `ilt_event` — the sheet has an **event → session** hierarchy ("Event Name /
       Unit Name" above "Session Title + Type", plus "Linked to (Session)" and
       "Multi-Session Name"). `schema.sql` has only `ilt_session`, standalone.
     · `provider` — required at both event and session level. No column anywhere.
     · multi-session — toggle, `linkedTo`, group name. No columns.
     · QR-code attendance — required ("Yes"). `attendance_source` allows only
       'manual', 'webinar_auto', 'both'; there is no 'qr'.

   Also narrower than the schema on one enum: the sheet says session type is
   **"In person + Online"**, two values. `ilt_session.delivery` allows
   in_person/virtual/blended. 'online' maps to the schema's 'virtual'; 'blended'
   is not offered, because a session happens in one place or on a link — blended
   is a property of the *course* that contains it.

   Counts are derived from `registrations`, never stored: `capacity_max` minus
   registered is what makes a session full, and a stored "seats left" goes stale
   the moment somebody cancels.

   Dates sit around 2026-08-27 so every status below is reachable: completed
   sessions in the past, one running today, the rest scheduled.

   A .js global, not .json: preview pages never fetch. See LMS App/README.md.
   ============================================================================= */

/* Internal employees teaching, and external providers. `instructor` in the schema
   is exactly this union — `employee_id` OR `external_name`, never neither. */
/* THE DEMO CLOCK, with the dates it is relative to (2026-09-09).
   -----------------------------------------------------------------------------
   Every date below was authored around this instant, so the seed only tells its
   story — some batches run, some are done, one is still open for registration —
   when "now" is read from here rather than from the wall clock. `ILT-01` had it
   as a page-local constant and `ILT-02` used the real clock, which is why the
   two pages disagreed about the same three sessions: the list called them
   upcoming while the builder called every one of them Completed.
   One value, both pages. Move it and the whole ILT demo moves with it. */
window.LMS_ILT_NOW = '2026-08-27T12:30:00';

/* DEMO ATTENDANCE ON THE FINALISED JULY INTAKE (2026-12-10). Both July
   sessions ended more than 3 days before `LMS_ILT_NOW`, so `DOM-160` reads
   them as finalised — and a finalised register only offers *Update
   attendance* on a MARKED row. Without marks there was nothing to test.
   `{ slotId: { employeeId: 'present' | 'absent' } }`; a slot the admin saves
   replaces its seed entry (`iltDelta`). Day 1's second slot leaves Ananya
   (emp_015) unmarked on purpose, so marking someone after finalising can be
   tried too. */
window.LMS_ILT_ATT_SEED = {
  slot_ilts_002_1: { emp_012: 'present', emp_024: 'present', emp_010: 'present', emp_019: 'present',
                     emp_022: 'present', emp_004: 'present', emp_011: 'absent', emp_015: 'present' },
  slot_ilts_002_2: { emp_012: 'present', emp_024: 'present', emp_010: 'present', emp_019: 'present',
                     emp_022: 'present', emp_004: 'present', emp_011: 'absent' },
  slot_ilts_003_1: { emp_012: 'present', emp_024: 'present', emp_010: 'present', emp_019: 'present',
                     emp_022: 'present', emp_004: 'absent', emp_011: 'present', emp_015: 'absent' },
};

/* 🚩 `title` IS THE DESIGNATION, and it is here because nothing else in this
   preview carries one (owner call 2026-10-05: *"this should be the employee
   designation"*, on `DOM-141`'s member row, which read a flat *Employee*).

   An HCM-embedded LMS gets designation from the HCM — it is a core employee
   attribute, not something this product decides — so the field is modelled the
   way the roster's `department` is: a string on the person, read wherever a
   person is NAMED rather than listed. The two are kept consistent on purpose
   where the same human appears in both seeds (Ravi is Risk & Compliance here and
   there, Farida is Sales, the other three are Human Resources), because a person
   whose department and designation disagree across two screens is the kind of
   thing that reads as a data bug and is nobody's to fix.

   🚩 EXTERNALS HAVE NO `title` ON PURPOSE. A vendor trainer's job title is not
   the fact an admin needs — who they work for is — so those rows still read
   *KnowBe4 · external*, and `subFor` falls back rather than inventing one. */
window.LMS_INSTRUCTORS = [
  { id: 'ins_001', name: 'Priya Sharma',    org: null,            title: 'Learning & Development Manager', imageUrl: 'https://i.pravatar.cc/48?img=47', internal: true },
  { id: 'ins_002', name: 'Arun Sethi',      org: null,            title: 'Learning Operations Lead',       imageUrl: 'https://i.pravatar.cc/48?img=12', internal: true },
  { id: 'ins_003', name: 'Maya Rao',        org: null,            title: 'Talent Development Specialist',  imageUrl: 'https://i.pravatar.cc/48?img=45', internal: true },
  { id: 'ins_004', name: 'Ravi Krishnan',   org: null,            title: 'Compliance Manager',             imageUrl: 'https://i.pravatar.cc/48?img=33', internal: true },
  { id: 'ins_005', name: 'Farida Qureshi',  org: null,            title: 'Regional Sales Manager',         imageUrl: 'https://i.pravatar.cc/48?img=26', internal: true },
  { id: 'ins_006', name: 'H. Portman',      org: 'KnowBe4',       imageUrl: null, internal: false },
  { id: 'ins_007', name: 'Sunita Deshmukh', org: 'Deloitte L&D',  imageUrl: null, internal: false },
];

/* `room` in the schema: name, location, capacity. Capacity here is the ROOM's,
   which is not the session's — a 40-seat room can host a session capped at 20,
   and `ILT-01` flags the reverse as a real problem. */
window.LMS_ROOMS = [
  { id: 'rm_001', name: 'Mumbai HQ · Training Room 1', location: 'Mumbai', capacity: 24 },
  { id: 'rm_002', name: 'Mumbai HQ · Auditorium',      location: 'Mumbai', capacity: 120 },
  { id: 'rm_003', name: 'Bengaluru · Sunrise Room',    location: 'Bengaluru', capacity: 16 },
  { id: 'rm_004', name: 'Bengaluru · Lab 2',           location: 'Bengaluru', capacity: 12 },
  { id: 'rm_005', name: 'Pune · Meeting Room A',       location: 'Pune', capacity: 10 },
  { id: 'rm_006', name: 'Delhi NCR · Conference Hall', location: 'Delhi NCR', capacity: 60 },
  /* The larger Pune room `ilte_007`'s held change moves its second batch into
     (owner call 2026-12-02 — the approver scenario, see the event below). */
  { id: 'rm_007', name: 'Pune · Training Hall',         location: 'Pune', capacity: 20 },
];

/* The event level the sheet requires and the schema lacks. Deliberately thin:
   the sheet marks Objectives, Attachments and Keywords as **not** MVP ("utilize
   course level supplementary material"), so an event carries a name, a
   description, a provider and a training type.

   🚩 CATEGORY IS THE EXCEPTION AS OF 2026-09-09 (owner call: *"implement this
   same column as categories for assessments and ILTs also"*), reversing the
   sheet's "not MVP" on that one field. It sits on the EVENT, not the session: an
   event is the record — the thing with a name, a code and a description — and
   its sessions are batches of it, so filing a batch separately from its event
   would let two batches of one workshop sit in two categories. `folderId`, the
   same field name every other record uses, against the SHARED shelf
   (`GLB-28`). */
/* 🚩 THE AUTHORSHIP TRIO IS PREVIEW-ONLY, AND MORE SO HERE THAN ANYWHERE ELSE
   (2026-11-12, for `ILT-01`'s Created by · Created on · Last modified by).
   ---------------------------------------------------------------------------
   `owner`, `createdAt` and `modifiedBy` below have NO SCHEMA BEHIND THEM — and
   not in the way `GLB-17`'s and `GLB-21`'s do. Those two derive their trio from
   `owner_id` / `created_at`, which `learning_object` and `assessment` both
   really have; only *who last saved it* is missing there, because no table has
   an `updated_by`.
   An ILT EVENT has none of it, because **there is no `ilt_event` table at all**.
   The event is a preview construct — `schema.sql` has `ilt_session` and its
   children, and `ILT-01` groups sessions into offerings in `buildEvents()`. So
   the record has no owner column to read, no created date, and nothing that
   says who touched it last. All three values here are invented to draw the
   owner's three columns.
   §12 carries it. Flagged rather than filled silently, and flagged HERE rather
   than only in the doc, because this is the file a reader would otherwise take
   as evidence that the model has these fields. It is the fifth departure this
   seed makes from the real schema; `slots` below is the fourth. */
window.LMS_ILT_EVENTS = [
  { id: 'ilte_001', code: 'ILT-AML-01',
    name: 'AML Red Flags — Practitioner Workshop',
    description: 'A working session on structuring, tipping-off and beneficial ownership, using live case files from the last two quarters.',
    provider: 'Internal L&D', trainingType: 'in_person' , folderId: 'lof_010',
    owner: { name: 'Farida Qureshi', imageUrl: 'https://i.pravatar.cc/48?img=32' },
    createdAt: '2026-02-11', lastModified: '2026-08-14',
    modifiedBy: { name: 'Rohit Verma', imageUrl: 'https://i.pravatar.cc/48?img=57' } },
  { id: 'ilte_002', code: 'ILT-INDUCT-01',
    name: 'Branch Operations Induction',
    description: 'The floor, the back office and the controls. Runs monthly for each intake of new branch hires.',
    provider: 'Internal L&D', trainingType: 'in_person' , folderId: 'lof_005',
    owner: { name: 'Maya Rao', imageUrl: 'https://i.pravatar.cc/48?img=45' },
    createdAt: '2025-12-03', lastModified: '2026-07-29',
    modifiedBy: { name: 'Maya Rao', imageUrl: 'https://i.pravatar.cc/48?img=45' } },
  { id: 'ilte_003', code: 'ILT-SEC-26',
    name: 'Security Awareness Live Briefing',
    description: 'The annual briefing, delivered live so questions get answered. Online, one hour, no pre-work.',
    provider: 'KnowBe4', trainingType: 'online' , folderId: 'lof_011',
    owner: { name: 'Arun Sethi', imageUrl: 'https://i.pravatar.cc/48?img=12' },
    createdAt: '2026-01-19', lastModified: '2026-08-06',
    modifiedBy: { name: 'Priya Nair', imageUrl: 'https://i.pravatar.cc/48?img=20' } },
  { id: 'ilte_004', code: 'ILT-COACH-01',
    name: 'Coaching Conversations Lab',
    description: 'Practice, not theory: managers run three recorded conversations and get feedback on each.',
    provider: 'Deloitte L&D', trainingType: 'in_person' , folderId: 'lof_013',
    owner: { name: 'Priya Nair', imageUrl: 'https://i.pravatar.cc/48?img=20' },
    createdAt: '2026-04-07', lastModified: '2026-08-18',
    modifiedBy: { name: 'Farida Qureshi', imageUrl: 'https://i.pravatar.cc/48?img=32' } },
  { id: 'ilte_005', code: 'ILT-SELL-01',
    name: 'Consultative Selling Masterclass',
    description: 'Discovery, framing and objection handling for relationship managers.',
    provider: 'Internal L&D', trainingType: 'online' , folderId: 'lof_006',
    owner: { name: 'Rohit Verma', imageUrl: 'https://i.pravatar.cc/48?img=57' },
    createdAt: '2026-03-22', lastModified: '2026-08-11',
    modifiedBy: { name: 'Arun Sethi', imageUrl: 'https://i.pravatar.cc/48?img=12' } },
  /* 🚩 A DRAFT EVENT (2026-11-27, owner call: *"seed a draft ilt in branch
     operations so that i can test the first time publish popups"*). The only
     seeded event with `status: 'draft'` — every other one defaults to
     published in `GLB-51` — so `ILT-02`'s Save and Publish opens `DOM-163`'s
     FIRST-publish shape (event card + sessions and slots). Its four sessions
     are all draft, so the *publish them with the ILT* checkbox shows; three
     are complete (Mumbai, Pune, Bengaluru — filled out 2026-12-03) and one
     (Delhi) has a slot with no instructor, so the checkbox's held-back toast is
     reachable too. Placed in Branch Operations
     (`_spaces.seed.js`). */
  { id: 'ilte_006', code: 'ILT-CASH-02',
    name: 'Cash Room Controls — Hands-on',
    description: 'Dual custody, vault opening and the end-of-day count, practised in a live cash room with a supervisor.',
    provider: 'Internal L&D', trainingType: 'in_person', folderId: 'lof_005',
    status: 'draft',
    owner: { name: 'Priya Sharma', imageUrl: 'https://i.pravatar.cc/48?img=47' },
    createdAt: '2026-11-20', lastModified: '2026-11-26',
    modifiedBy: { name: 'Priya Sharma', imageUrl: 'https://i.pravatar.cc/48?img=47' } },
  /* 🚩 THE APPROVER'S ILT (owner call 2026-12-02: *"build a scenario for 1 LO,
     1 course, 1 assesment and ILT where when the approver lands, he sees the
     change summary popup … seed these in branch operations itself with same
     names as once seeded for save and submit scenarios with "approval" as
     suffix"*). A copy of `ilte_004` — the maker's ILT — filed in Branch
     Operations (`lof_005`, and `spc_001` in `_spaces.seed.js`), published.
     Maya Rao sent all of it at once (2026-12-29): the description, Pune's
     edits (`ilts_031`), a cancellation of Bengaluru (`ilts_030`) and a new
     Mumbai batch (`ilts_050`), as her note in `LMS_APPROVAL_REVIEWS` says.
     `LMS_ME` is the CHECKER here, so `ILT-02` opens on `GLB-57`'s review
     summary. Not in `LMS_APPROVAL_RULES` — Priya does not submit this one. */
  { id: 'ilte_007', code: 'ILT-COACH-02',
    name: 'Coaching Conversations Lab Approval',
    description: 'Practice, not theory: managers run three recorded conversations, get feedback on each, and agree next steps in a debrief.',
    publishedWas: { description: 'Practice, not theory: managers run three recorded conversations and get feedback on each.' },
    provider: 'Deloitte L&D', trainingType: 'in_person', folderId: 'lof_005',
    owner: { name: 'Maya Rao', imageUrl: 'https://i.pravatar.cc/48?img=45' },
    createdAt: '2026-11-18', lastModified: '2026-12-28',
    modifiedBy: { name: 'Maya Rao', imageUrl: 'https://i.pravatar.cc/48?img=45' } },
  /* 🚩 THE ILT APPROVAL SCENARIOS (owner calls 2026-12-29: *"I want these
     scenarios clearly and simply seeded for ILTs … for all this scenarios, i
     want the approver side scenarios as well"*, then *"reduce the no. of ILTs
     here to reduce the clutter and keep only once that are required"*). TWO
     ILTS PER SIDE cover all of them:

                                          maker       approver
       1  first publish of a draft ILT    ilte_012    ilte_015
       2  one draft session               ilts_049    ilts_050
       3  changes to a live session       ilts_006    ilts_031
       4  cancelling a live session       ilts_007    ilts_030

     2 to 4 all sit in `ilte_004` (maker) and `ilte_007` (approver, whose own
     details changed too). The approver decides session by session, so one
     submission can carry every kind. The maker has one submission per ILT, so
     *Recall* comes between scenarios there.
     MAKER rows: `LMS_ME` (Priya) edits, Arun Sethi approves, and the id is in
     `LMS_APPROVAL_RULES.ilt`. APPROVER rows: Maya Rao submitted, Priya
     approves, and the id is in `LMS_APPROVAL_REVIEWS.ilt` with what was sent.
     No id is in both. All in Branch Operations (`spc_001`).
     `ilte_008`–`ilte_011`, `ilte_013` and `ilte_014` held one scenario each
     until that call; do not reuse the ids.
     🚩 `publishedWas` AT THE EVENT LEVEL (`ilte_007`) is the event's own field
     baseline — what was live before the held edits — read by `fromSeed` into
     `record.publishedWas` and by `ILT-02` into its `DOM-163` baseline, so the
     *Event details* card can diff a name, description or provider the way a
     session's `publishedWas` diffs a batch. It partly answers §12.88 /
     §12.295(4) for the preview. */
  { id: 'ilte_012', code: 'ILT-COMP-01',
    name: 'Customer Complaint Handling',
    /* SCENARIO 1, MAKER — a draft ILT with three complete draft sessions. */
    description: 'How to take a complaint at the counter: listen, log it, and close it inside the service window.',
    provider: 'Internal L&D', trainingType: 'in_person', folderId: 'lof_005',
    status: 'draft',
    owner: { name: 'Priya Sharma', imageUrl: 'https://i.pravatar.cc/48?img=47' },
    createdAt: '2026-12-14', lastModified: '2026-12-28',
    modifiedBy: { name: 'Priya Sharma', imageUrl: 'https://i.pravatar.cc/48?img=47' } },
  { id: 'ilte_015', code: 'ILT-COMP-02',
    name: 'Customer Complaint Handling Approval',
    /* SCENARIO 1, APPROVER — Maya sent the whole draft ILT, all three sessions. */
    description: 'How to take a complaint at the counter: listen, log it, and close it inside the service window.',
    provider: 'Internal L&D', trainingType: 'in_person', folderId: 'lof_005',
    status: 'draft',
    owner: { name: 'Maya Rao', imageUrl: 'https://i.pravatar.cc/48?img=45' },
    createdAt: '2026-12-14', lastModified: '2026-12-28',
    modifiedBy: { name: 'Maya Rao', imageUrl: 'https://i.pravatar.cc/48?img=45' } },
];

/* Sessions. `startAt`/`endAt` are local wall-clock in `timezone` — an ILT happens
   at 09:30 in the room's own time, and storing UTC would make a DST shift silently
   move the session. Duration is DERIVED from the pair (the sheet: "auto
   calculated"), never stored.

   🚩 `slots` IS A PREVIEW-ONLY FIELD (2026-11-11, owner call: *"seed some more
   time slots so that people can see how it looks when multiple time slots are
   there"*), the fourth departure this file carries from the real `ilt_session`
   shape and in the same spirit as `slotName` above it: B6.4's SLOT level
   postdates the 2026-08-27 field sheet this seed was built to, so the export has
   no column for a session's sittings.

   FOUR ROWS CARRY IT and eleven do not — a session without it still derives one
   implicit sitting from its own fields, which is the ordinary case and must stay
   the ordinary case. Each entry is `{ name, start, end, roomId?, description? }`;
   anything omitted falls back to the session's own value, so a slot states only
   what differs.

   🚩 THE SESSION ROW IS THE ENVELOPE OF ITS SLOTS — `startAt` is the first
   sitting's start and `endAt` is the last one's end. That is what keeps every
   reader of the flat shape (`ILT-01`'s *Next session* and date, the course
   outline, `GLB-36`'s normalised sittings) saying exactly what it said before
   these were added. Break it and the list and the builder start disagreeing
   about when a batch runs. */
/* 🚩 `notStartedFrom` (2026-11-27, owner call: *"seed data in a way so that i
   can mark for first and not for others … I dont want this to follow the actual
   time"*) — PREVIEW-ONLY. On a session it says which of its slots have not
   started: slot index `notStartedFrom` and every one after it show *Not started
   yet* and cannot be marked; earlier ones can. `0` = none started; absent =
   all started (the completed and running sessions). It replaces reading the
   slot's start against the date, so the demo looks the same on any day:
   Coaching Bengaluru, Branch Induction September Day 1 and AML August each
   have their FIRST slot markable and the rest not. */
window.LMS_ILT_SESSIONS = [
  /* --- Completed, in the past ------------------------------------------- */
  { id: 'ilts_001', eventId: 'ilte_001', code: 'AML-W-0725',
    title: 'AML Red Flags — July cohort', slotName: 'Case files and red-flag drill',
    delivery: 'in_person',
    startAt: '2026-07-14T09:30', endAt: '2026-07-14T13:00', timezone: 'Asia/Kolkata',
    roomId: 'rm_001', virtualLink: null,
    instructorIds: ['ins_005'], provider: 'Internal L&D',
    capacityMax: 20, registrationClosesAt: '2026-07-11T18:00',
    description: 'Case files from Q1. Bring a laptop.',
    qrAttendance: 1, qrActivatesMinutesBefore: 15,
    reservedSeats: [{ unit: 'Branch Operations — India', seats: 8 }],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'AML & KYC', level: 3 }],
    status: 'completed',
    registrations: { registered: 20, attended: 18, partial: 1, absent: 1 } },

  { id: 'ilts_002', eventId: 'ilte_002', code: 'IND-0726-A',
    title: 'Branch Induction — July intake · Day 1', slotName: 'The floor — opening to handover',
    delivery: 'in_person',
    startAt: '2026-07-27T09:00', endAt: '2026-07-27T17:00', timezone: 'Asia/Kolkata',
    roomId: 'rm_002', virtualLink: null,
    instructorIds: ['ins_001', 'ins_004'], provider: 'Internal L&D',
    capacityMax: 10, registrationClosesAt: '2026-07-24T18:00',
    description: 'The floor: opening routine, cash drawer, panic strip, queue handover.',
    qrAttendance: 1, qrActivatesMinutesBefore: 30,
    reservedSeats: [],
    /* TWO SITTINGS, ONE DAY, split at lunch — the shape an induction day
       actually has, and the smallest case that makes the slot level visible:
       somebody who came back after lunch and somebody who did not are two
       different facts, and before this the register could not hold them. */
    slots: [
      { name: 'The floor — opening to handover', start: '2026-07-27T09:00', end: '2026-07-27T12:30',
        description: 'Opening routine, cash drawer, panic strip, queue handover.' },
      { name: 'Shadowing on the counter', start: '2026-07-27T13:30', end: '2026-07-27T17:00',
        description: 'Paired on a live counter. Observation sheet signed by the branch manager.' },
    ],
    /* A multi-session group: two days that are one event to the learner. The sheet
       flags TalentLMS's UX here as poor and asks for it to be solved with clearer
       enrolment communication — so the group NAME is what a learner is enrolled
       into, and the day is a part of it. */
    multiSessionName: 'Branch Induction — July intake', linkedTo: null,
    skills: [{ name: 'Branch Operations', level: 2 }],
    status: 'completed',
    /* DEMO ROSTER (2026-11-26) — a finished day with a register to read. */
    roster: { registered: ['emp_012', 'emp_024', 'emp_010', 'emp_019', 'emp_022', 'emp_004', 'emp_011', 'emp_015'], closed: [{ id: 'emp_013', from: 'registered', reason: 'Joined the September intake instead.' }, { id: 'emp_014', from: 'registered', reason: 'Left the branch before the session.' }] },
    registrations: { registered: 8, attended: 7, partial: 1, absent: 0 } },

  { id: 'ilts_003', eventId: 'ilte_002', code: 'IND-0726-B',
    title: 'Branch Induction — July intake · Day 2', slotName: 'The back office — safe, incidents, escalation',
    delivery: 'in_person',
    startAt: '2026-07-28T09:00', endAt: '2026-07-28T15:30', timezone: 'Asia/Kolkata',
    roomId: 'rm_002', virtualLink: null,
    instructorIds: ['ins_001'], provider: 'Internal L&D',
    capacityMax: 10, registrationClosesAt: '2026-07-24T18:00',
    description: 'The back office: safe log, incident form, escalation ladder.',
    qrAttendance: 1, qrActivatesMinutesBefore: 30,
    reservedSeats: [],
    multiSessionName: 'Branch Induction — July intake', linkedTo: 'ilts_002',
    skills: [{ name: 'Branch Operations', level: 2 }],
    status: 'completed',
    /* DEMO ROSTER (2026-11-26) — the same July intake, day two. */
    roster: { registered: ['emp_012', 'emp_024', 'emp_010', 'emp_019', 'emp_022', 'emp_004', 'emp_011', 'emp_015'], closed: [{ id: 'emp_009', from: 'registered', reason: 'Clashes with branch audit week.' }] },
    registrations: { registered: 8, attended: 6, partial: 0, absent: 2 } },

  /* --- Running today (2026-08-27) --------------------------------------- */
  { id: 'ilts_004', eventId: 'ilte_003', code: 'SEC-0826-1',
    title: 'Security Awareness Live — session 1', slotName: 'Live briefing and Q&A',
    delivery: 'online',
    startAt: '2026-08-27T11:00', endAt: '2026-08-27T12:00', timezone: 'Asia/Kolkata',
    roomId: null, virtualLink: 'https://meet.example.com/sec-live-1',
    instructorIds: ['ins_006'], provider: 'KnowBe4',
    capacityMax: 200, registrationClosesAt: '2026-08-26T18:00',
    description: 'Phishing, device handling and the reporting path. Questions taken live.',
    /* Online session, so QR makes no sense — attendance comes from the webinar. */
    qrAttendance: 0, qrActivatesMinutesBefore: null,
    reservedSeats: [],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Information Security Awareness', level: 2 }],
    status: 'running',
    registrations: { registered: 164, attended: 0, partial: 0, absent: 0 } },

  /* --- Scheduled, seats left -------------------------------------------- */
  { id: 'ilts_005', eventId: 'ilte_001', code: 'AML-W-0926',
    notStartedFrom: 0,   /* slots from #1 on read *Not started yet* — 2026-11-27, see below */
    title: 'AML Red Flags — September cohort', slotName: 'Case files and red-flag drill',
    delivery: 'in_person',
    startAt: '2026-09-15T09:30', endAt: '2026-09-15T13:00', timezone: 'Asia/Kolkata',
    roomId: 'rm_001', virtualLink: null,
    instructorIds: ['ins_005'], provider: 'Internal L&D',
    capacityMax: 20, registrationClosesAt: '2026-09-12T18:00',
    description: 'Case files from Q2.',
    qrAttendance: 1, qrActivatesMinutesBefore: 15,
    reservedSeats: [{ unit: 'Branch Operations — India', seats: 8 }],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'AML & KYC', level: 3 }],
    status: 'scheduled',
    registrations: { registered: 11, attended: 0, partial: 0, absent: 0 } },

  { id: 'ilts_006', eventId: 'ilte_004', code: 'COACH-0926',
    notStartedFrom: 1,   /* slots from #2 on read *Not started yet* — 2026-11-27, see below */
    title: 'Coaching Conversations Lab — Bengaluru', slotName: 'Three recorded conversations',
    /* 🚩 UNPUBLISHED CHANGES, SCENARIO 2 — UNDER MAKER/CHECKER (owner call
       2026-12-01). `ilte_004` is `GLB-57`'s seeded ILT, so the banner and the
       strip read *pending approval* and the kebab offers *Send for approval*.
       Capacity 8 → 6, and the second conversation renamed. */
    publishedWas: {
      capacity: 8,
      slots: { slot_ilts_006_2: { name: 'Conversation 2 — the hard message' } },
    },
    fullBehaviour: 'waitlist',
    delivery: 'in_person',
    startAt: '2026-09-08T10:00', endAt: '2026-09-08T16:00', timezone: 'Asia/Kolkata',
    roomId: 'rm_003', virtualLink: null,
    instructorIds: ['ins_007'], provider: 'Deloitte L&D',
    capacityMax: 6, registrationClosesAt: '2026-09-04T18:00',
    description: 'Three recorded conversations per participant. Camera consent required.',
    qrAttendance: 0, qrActivatesMinutesBefore: null,
    reservedSeats: [],
    /* THE SLOT NAME WAS ALREADY TELLING US THERE WERE THREE — *Three recorded
       conversations* was one sitting pretending to be three. Now it is three,
       each with its own register, which is what a lab that feeds back after
       every conversation needs.
       🚩 THE ENVELOPE IS UNCHANGED (10:00–16:00 on 8 Sep), and so therefore is
       the deliberate instructor clash with `ilts_010` recorded below — the
       third sitting is the one that overlaps, so the conflict `ILT-04` exists
       to catch is now stated more precisely than before, not weakened. */
    slots: [
      { name: 'Conversation 1 — the check-in', start: '2026-09-08T10:00', end: '2026-09-08T11:30' },
      { name: 'Conversation 2 — the difficult message', start: '2026-09-08T12:00', end: '2026-09-08T14:00' },
      { name: 'Conversation 3 — the follow-up', start: '2026-09-08T14:30', end: '2026-09-08T16:00' },
    ],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Coaching & Feedback', level: 3 }],
    status: 'scheduled',
    /* DEMO: WAITLIST + SEAT OFFERS (2026-11-26) — full 6 / 6 on *waitlist*; four waiting. Mei Ling was offered a seat 5h ago (19h left), Ananya 27h ago (window passed); the other two can be offered one. */
    roster: { registered: ['emp_012', 'emp_024', 'emp_010', 'emp_019', 'emp_022', 'emp_004'], waitlisted: ['emp_011', 'emp_015', 'emp_013', 'emp_014'], offers: { emp_011: 5, emp_015: 27 }, closed: [{ id: 'emp_009', from: 'waitlisted', reason: 'No longer needs coaching this quarter.' }, { id: 'emp_005', from: 'registered', reason: 'Moved to a different team.' }] },
    registrations: { registered: 6, attended: 0, partial: 0, absent: 0 } },

  /* --- Full: registered === capacityMax, and with no waitlist in MVP this is
         simply closed. Status is a derived truth the seed states explicitly so
         `ILT-01` can be read without recomputing it. ------------------------- */
  { id: 'ilts_007', eventId: 'ilte_004', code: 'COACH-1026',
    notStartedFrom: 0,   /* slots from #1 on read *Not started yet* — 2026-11-27, see below */
    title: 'Coaching Conversations Lab — Pune', slotName: 'Three recorded conversations',
    /* Full (6/6) on *Waitlist* — was *Approval to exceed* until 2026-12-03,
       when that option was retired; its two requests are a waitlist now. */
    fullBehaviour: 'waitlist',
    delivery: 'in_person',
    startAt: '2026-10-06T10:00', endAt: '2026-10-06T16:00', timezone: 'Asia/Kolkata',
    roomId: 'rm_005', virtualLink: null,
    instructorIds: ['ins_007'], provider: 'Deloitte L&D',
    capacityMax: 6, registrationClosesAt: '2026-10-02T18:00',
    description: 'Three recorded conversations per participant.',
    qrAttendance: 0, qrActivatesMinutesBefore: null,
    reservedSeats: [],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Coaching & Feedback', level: 3 }],
    status: 'full',
    /* DEMO: FULL WITH A WAITLIST — full 6 / 6, two waiting (was the approval-to-exceed demo until 2026-12-03). */
    roster: { registered: ['emp_009', 'emp_005', 'emp_002', 'emp_020', 'emp_006', 'emp_021'], waitlisted: ['emp_017', 'emp_013'], closed: [{ id: 'emp_012', from: 'waitlisted', reason: 'Took a seat on cohort 1 instead.' }] },
    registrations: { registered: 6, attended: 0, partial: 0, absent: 0 } },

  /* --- Over room capacity: 30 booked into a 24-seat room. A real operational
         error the list should surface, not hide. ---------------------------- */
  { id: 'ilts_008', eventId: 'ilte_002', code: 'IND-0926-A',
    notStartedFrom: 1,   /* slots from #2 on read *Not started yet* — 2026-11-27, see below */
    title: 'Branch Induction — September intake · Day 1', slotName: 'The floor — opening to handover',
    /* 🚩 UNPUBLISHED CHANGES, SCENARIO 1 (owner call 2026-12-01: *"seed these
       2 scenarios in 2 different ILTs"*). Live learners still get what is
       below; the record above has been edited and saved since. Capacity 10
       → 8, the deadline a day later, and *Live counter, paired* half an hour
       later. `DOM-145` reads this into the session's `publishedSnapshot`.
       Branch Operations Induction publishes directly (no `GLB-57` rule). */
    publishedWas: {
      capacity: 10,
      registrationDeadline: '2026-09-17',
      slots: { slot_ilts_008_3: { start: '2026-09-21T14:00', end: '2026-09-21T16:30' } },
    },
    delivery: 'in_person',
    startAt: '2026-09-21T09:00', endAt: '2026-09-21T17:00', timezone: 'Asia/Kolkata',
    roomId: 'rm_001', virtualLink: null,
    instructorIds: ['ins_001'], provider: 'Internal L&D',
    capacityMax: 8, registrationClosesAt: '2026-09-18T18:00',
    description: 'The floor.',
    qrAttendance: 1, qrActivatesMinutesBefore: 30,
    reservedSeats: [],
    /* THREE, AND ONE OF THEM IS SOMEWHERE ELSE — `roomId` per slot, because a
       day that starts in a training room and moves to the floor is the normal
       shape of an induction and the one thing a single flat row could never
       say. It is also the case the card's venue line is drawn for. */
    /* MIXED MODE (2026-11-27, owner: *"seed data so that i can see both online
       and offline versions of sessions"*, then *"online can also have venue
       and offline can have a meeting link, handle this scenario as well"*) —
       one session, every combination but plain online (Day 2 is that):
       · Welcome — ONLINE with a VENUE: a pasted link, and Training Room 1
         (inherited) for anyone on site.
       · The floor — IN PERSON with an ONLINE MEETING: Training Room 1, plus a
         Teams meeting for the remote joiners.
       · Live counter — IN PERSON only, in the Auditorium. */
    slots: [
      { name: 'Welcome and the week ahead', start: '2026-09-21T09:00', end: '2026-09-21T11:00',
        modality: 'online', link: 'https://meet.example.com/induct-0926-welcome', autoTeams: false },
      { name: 'The floor — opening to handover', start: '2026-09-21T11:30', end: '2026-09-21T13:30',
        onlineMeeting: true, autoTeams: true },
      { name: 'Live counter, paired', start: '2026-09-21T14:30', end: '2026-09-21T17:00',
        roomId: 'rm_002', description: 'Paired on a live counter under supervision.' },
    ],
    multiSessionName: 'Branch Induction — September intake', linkedTo: null,
    skills: [{ name: 'Branch Operations', level: 2 }],
    status: 'scheduled',
    /* DEMO: OVER CAPACITY (2026-11-26) — 9 seated in 8, so `DOM-159` opens on *This session is over the assigned capacity*. */
    roster: { registered: ['emp_013', 'emp_014', 'emp_009', 'emp_005', 'emp_002', 'emp_020', 'emp_006', 'emp_021', 'emp_017'], closed: [{ id: 'emp_012', from: 'registered', reason: 'Swapped to Day 2 to cover the counter.', moved: 'Branch Induction — September intake · Day 2' }, { id: 'emp_022', from: 'registered', reason: 'Manager asked to defer to October.' }] },
    registrations: { registered: 9, attended: 0, partial: 0, absent: 0 } },

  { id: 'ilts_009', eventId: 'ilte_002', code: 'IND-0926-B',
    notStartedFrom: 0,   /* slots from #1 on read *Not started yet* — 2026-11-27, see below */
    title: 'Branch Induction — September intake · Day 2', slotName: 'The back office — safe, incidents, escalation',
    /* ONLINE (2026-11-27, same call) — the walkthrough of the back office runs
       on a call, so the course shows a fully online session beside the
       classroom ones. No room; no QR (online — the webinar is the register). */
    delivery: 'online',
    startAt: '2026-09-22T09:00', endAt: '2026-09-22T15:30', timezone: 'Asia/Kolkata',
    roomId: null, virtualLink: 'https://meet.example.com/induct-0926-b',
    instructorIds: ['ins_004'], provider: 'Internal L&D',
    capacityMax: 12, registrationClosesAt: '2026-09-18T18:00',
    description: 'The back office.',
    qrAttendance: 0, qrActivatesMinutesBefore: null,
    reservedSeats: [],
    multiSessionName: 'Branch Induction — September intake', linkedTo: 'ilts_008',
    skills: [{ name: 'Branch Operations', level: 2 }],
    status: 'scheduled',
    /* DEMO: ROOM LEFT (2026-11-26) — 4 of 12, the batch to MOVE people into from Day 1. */
    roster: { registered: ['emp_012', 'emp_024', 'emp_010', 'emp_019'], closed: [{ id: 'emp_015', from: 'registered', reason: 'On leave that week.' }, { id: 'emp_011', from: 'waitlisted', reason: 'No longer needs the induction.' }] },
    registrations: { registered: 4, attended: 0, partial: 0, absent: 0 } },

  /* --- DEMO: CANCELLED WITH PEOPLE ON IT, IN `crs_1`'s FIRST EVENT (owner
         call 2026-12-03: *"in management, cancelled sessions should also show
         up as disabled and cancelled status but registration panel should be
         openable to move users to a different session"*). `ilts_012` is the
         only other cancelled row and its event is placed in no course, so
         `CRS-10` had nothing to show. Five seated and two waitlisted (2026-12-08) — the
         September Day 2 batch (`ilts_009`, 4 of 12) has room for them. ------ */
  { id: 'ilts_032', eventId: 'ilte_002', code: 'IND-1026-A',
    notStartedFrom: 0,
    title: 'Branch Induction — October intake · Day 1', slotName: 'The floor — opening to handover',
    delivery: 'in_person',
    startAt: '2026-10-19T09:00', endAt: '2026-10-19T17:00', timezone: 'Asia/Kolkata',
    roomId: 'rm_002', virtualLink: null,
    instructorIds: ['ins_001'], provider: 'Internal L&D',
    capacityMax: 5, registrationClosesAt: '2026-10-16T18:00',
    description: 'Cancelled — the October intake moved into September.',
    /* DEMO (2026-12-08, owner: *"seed some data to simulate this"*): full at
       5 with two on the waitlist, so a cancelled session shows both lists to
       move or remove (they stay Registered and Waitlisted since the same-day
       revert). */
    fullBehaviour: 'waitlist',
    qrAttendance: 1, qrActivatesMinutesBefore: 30,
    reservedSeats: [],
    slots: [
      { name: 'The floor — opening to handover', start: '2026-10-19T09:00', end: '2026-10-19T12:30' },
      { name: 'Shadowing on the counter', start: '2026-10-19T13:30', end: '2026-10-19T17:00' },
    ],
    multiSessionName: 'Branch Induction — October intake', linkedTo: null,
    skills: [{ name: 'Branch Operations', level: 2 }],
    status: 'cancelled',
    roster: { registered: ['emp_022', 'emp_004', 'emp_011', 'emp_015', 'emp_013'], waitlisted: ['emp_014', 'emp_017'], closed: [{ id: 'emp_012', from: 'registered', reason: 'Asked to stay with the September intake.' }] },
    registrations: { registered: 5, attended: 0, partial: 0, absent: 0 } },

  /* --- Instructor double-booked with ilts_006, same day and overlapping hours.
         `ILT-04` is the conflict resolver; this is the row that would raise it. */
  { id: 'ilts_010', eventId: 'ilte_005', code: 'SELL-0926',
    notStartedFrom: 0,   /* slots from #1 on read *Not started yet* — 2026-11-27, see below */
    title: 'Consultative Selling Masterclass — cohort 3', slotName: 'Discovery and framing',
    delivery: 'online',
    startAt: '2026-09-08T14:00', endAt: '2026-09-08T17:00', timezone: 'Asia/Kolkata',
    roomId: null, virtualLink: 'https://meet.example.com/sell-c3',
    instructorIds: ['ins_007'], provider: 'Internal L&D',
    capacityMax: 60, registrationClosesAt: '2026-09-05T18:00',
    description: 'Discovery and framing. Objection handling is cohort 4.',
    qrAttendance: 0, qrActivatesMinutesBefore: null,
    reservedSeats: [],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Consultative Selling', level: 2 }],
    status: 'scheduled',
    registrations: { registered: 31, attended: 0, partial: 0, absent: 0 } },

  /* --- Draft: not published, so nobody can register yet. No room and no
         instructor assigned — which is exactly why it is still a draft. ------ */
  { id: 'ilts_011', eventId: 'ilte_005', code: 'SELL-1026',
    notStartedFrom: 0,   /* slots from #1 on read *Not started yet* — 2026-11-27, see below */
    title: 'Consultative Selling Masterclass — cohort 4', slotName: 'Discovery and framing',
    delivery: 'online',
    startAt: '2026-10-20T14:00', endAt: '2026-10-20T17:00', timezone: 'Asia/Kolkata',
    roomId: null, virtualLink: null,
    instructorIds: [], provider: 'Internal L&D',
    capacityMax: 60, registrationClosesAt: null,
    description: '',
    qrAttendance: 0, qrActivatesMinutesBefore: null,
    reservedSeats: [],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Consultative Selling', level: 2 }],
    status: 'draft',
    registrations: { registered: 0, attended: 0, partial: 0, absent: 0 } },

  /* --- Cancelled with people on it. `ILT-05` is the modal that did this; the
         registrations stay on the record because `GLB-14` makes history
         immutable — they are not silently zeroed. ---------------------------- */
  { id: 'ilts_012', eventId: 'ilte_003', code: 'SEC-0726-2',
    title: 'Security Awareness Live — session 2', slotName: 'Live briefing and Q&A',
    delivery: 'online',
    startAt: '2026-08-11T15:00', endAt: '2026-08-11T16:00', timezone: 'Asia/Kolkata',
    roomId: null, virtualLink: 'https://meet.example.com/sec-live-2',
    instructorIds: ['ins_006'], provider: 'KnowBe4',
    capacityMax: 200, registrationClosesAt: '2026-08-10T18:00',
    description: 'Cancelled — presenter unavailable. Rebooked as session 1.',
    qrAttendance: 0, qrActivatesMinutesBefore: null,
    reservedSeats: [],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Information Security Awareness', level: 2 }],
    status: 'cancelled',
    registrations: { registered: 87, attended: 0, partial: 0, absent: 0 } },

  /* --- Registration already closed on a session still in the future. Not an
         error — it is the deadline doing its job — but it changes what an admin
         can do with the row, so it has to be visible. ------------------------ */
  /* 🚩 THE MULTI-DAY CASE, and the only one here. The three above all run
     inside a single day; this batch meets on two, which is the case B6.4's slot
     level was written for and the one `DOM-160` quotes — *a learner who came on
     Tuesday and not on Wednesday*. Its `endAt` moved with the second sitting,
     because the row is the envelope. */
  { id: 'ilts_013', eventId: 'ilte_001', code: 'AML-W-0826',
    notStartedFrom: 1,   /* slots from #2 on read *Not started yet* — 2026-11-27, see below */
    title: 'AML Red Flags — August cohort', slotName: 'Case files and red-flag drill',
    /* Full (12/12) and set to *Waitlist* — `DOM-159` shows Registered ·
       Waitlisted, with queue positions and *Offer seat*. */
    fullBehaviour: 'waitlist',
    delivery: 'in_person',
    startAt: '2026-08-31T09:30', endAt: '2026-09-01T12:30', timezone: 'Asia/Kolkata',
    slots: [
      { name: 'Case files and red-flag drill', start: '2026-08-31T09:30', end: '2026-08-31T13:00' },
      { name: 'Escalation clinic', start: '2026-09-01T09:30', end: '2026-09-01T12:30',
        roomId: 'rm_006', description: 'Bring one real escalation from your own branch.' },
    ],
    roomId: 'rm_004', virtualLink: null,
    instructorIds: ['ins_005', 'ins_002'], provider: 'Internal L&D',
    capacityMax: 12, registrationClosesAt: '2026-08-24T18:00',
    description: 'Case files from Q2. Small-group format.',
    qrAttendance: 1, qrActivatesMinutesBefore: 15,
    reservedSeats: [{ unit: 'Financial Crime team', seats: 4 }],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'AML & KYC', level: 3 }],
    status: 'scheduled',
    registrations: { registered: 12, attended: 0, partial: 0, absent: 0 } },

  { id: 'ilts_014', eventId: 'ilte_003', code: 'SEC-0926-3',
    notStartedFrom: 0,   /* slots from #1 on read *Not started yet* — 2026-11-27, see below */
    title: 'Security Awareness Live — session 3', slotName: 'Live briefing and Q&A',
    delivery: 'online',
    startAt: '2026-09-29T11:00', endAt: '2026-09-29T12:00', timezone: 'Asia/Kolkata',
    roomId: null, virtualLink: 'https://meet.example.com/sec-live-3',
    instructorIds: ['ins_006'], provider: 'KnowBe4',
    capacityMax: 200, registrationClosesAt: '2026-09-28T18:00',
    description: 'Repeat of session 1 for the APAC shift.',
    qrAttendance: 0, qrActivatesMinutesBefore: null,
    reservedSeats: [],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Information Security Awareness', level: 2 }],
    status: 'scheduled',
    registrations: { registered: 43, attended: 0, partial: 0, absent: 0 } },
  /* --- `ilte_007` · Coaching Conversations Lab Approval — the approver's
         scenario (owner call 2026-12-02). Copies of `ilts_006` / `ilts_007`,
         four and six weeks later so they do not clash with the originals'
         instructor. Maya Rao asked to cancel Bengaluru; Pune holds her
         submitted edits; Mumbai (`ilts_050`) is her new draft. ----------------------------------------------------- */
  { id: 'ilts_030', eventId: 'ilte_007', code: 'COACH-1026-BLR',
    notStartedFrom: 0,
    title: 'Coaching Conversations Lab — Bengaluru', slotName: 'Three recorded conversations',
    fullBehaviour: 'waitlist',
    delivery: 'in_person',
    startAt: '2026-10-13T10:00', endAt: '2026-10-13T16:00', timezone: 'Asia/Kolkata',
    roomId: 'rm_003', virtualLink: null,
    instructorIds: ['ins_007'], provider: 'Deloitte L&D',
    capacityMax: 8, registrationClosesAt: '2026-10-09T18:00',
    description: 'Three recorded conversations per participant. Camera consent required.',
    qrAttendance: 0, qrActivatesMinutesBefore: null,
    reservedSeats: [],
    slots: [
      { name: 'Conversation 1 — the check-in', start: '2026-10-13T10:00', end: '2026-10-13T11:30' },
      { name: 'Conversation 2 — the difficult message', start: '2026-10-13T12:00', end: '2026-10-13T14:00' },
      { name: 'Conversation 3 — the follow-up', start: '2026-10-13T14:30', end: '2026-10-13T16:00' },
    ],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Coaching & Feedback', level: 3 }],
    status: 'scheduled',
    /* Closed rows only (2026-12-08); everyone else keeps the derived split. */
    roster: { closed: [{ id: 'emp_013', from: 'registered', reason: 'Reporting line changed.' }] },
    registrations: { registered: 5, attended: 0, partial: 0, absent: 0 } },

  { id: 'ilts_031', eventId: 'ilte_007', code: 'COACH-1126-PUN',
    notStartedFrom: 0,
    title: 'Coaching Conversations Lab — Pune', slotName: 'Three recorded conversations',
    /* 🚩 MAYA RAO'S SUBMITTED EDITS — what learners still get is below. The
       batch moved from Meeting Room A (10 seats) to the Training Hall (20),
       so every slot's venue changed, and a fourth slot — the debrief — was
       added. A slot id mapped to `null` was NOT in the published version
       (`sessionBaseline` drops it), which is how a seed says *added since*. */
    publishedWas: {
      slots: {
        slot_ilts_031_1: { venueRef: 'Pune · Meeting Room A' },
        slot_ilts_031_2: { venueRef: 'Pune · Meeting Room A' },
        slot_ilts_031_3: { venueRef: 'Pune · Meeting Room A' },
        slot_ilts_031_4: null,
      },
    },
    fullBehaviour: 'waitlist',   /* was 'approval' — retired 2026-12-03 */
    delivery: 'in_person',
    startAt: '2026-11-10T10:00', endAt: '2026-11-10T17:30', timezone: 'Asia/Kolkata',
    roomId: 'rm_007', virtualLink: null,
    instructorIds: ['ins_007'], provider: 'Deloitte L&D',
    capacityMax: 6, registrationClosesAt: '2026-11-06T18:00',
    description: 'Three recorded conversations per participant.',
    qrAttendance: 0, qrActivatesMinutesBefore: null,
    reservedSeats: [],
    slots: [
      { name: 'Conversation 1 — the check-in', start: '2026-11-10T10:00', end: '2026-11-10T11:30' },
      { name: 'Conversation 2 — the difficult message', start: '2026-11-10T12:00', end: '2026-11-10T14:00' },
      { name: 'Conversation 3 — the follow-up', start: '2026-11-10T14:30', end: '2026-11-10T16:00' },
      { name: 'Debrief and next steps', start: '2026-11-10T16:30', end: '2026-11-10T17:30' },
    ],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Coaching & Feedback', level: 3 }],
    status: 'scheduled',
    /* Closed rows only (2026-12-08); everyone else keeps the derived split. */
    roster: { closed: [{ id: 'emp_011', from: 'waitlisted', reason: 'Joined the earlier cohort.' }] },
    registrations: { registered: 4, attended: 0, partial: 0, absent: 0 } },

  /* --- `ilte_006` · Cash Room Controls — Hands-on, the DRAFT event (2026-11-27).
         All four sessions are draft.
         🚩 FILLED OUT 2026-12-03 (owner call: *"seed some proper draft
         sessions in one of the unpublished ILTs in branch operations"*) so a
         session's first publish (`DOM-163`) has a real agenda to summarise:
         · Mumbai — one day, an online pre-read then three sittings in the
           cash room, two trainers.
         · Pune — one afternoon, three sittings.
         · Bengaluru — NEW, two days, five sittings across two rooms and three
           trainers, one online.
         · Delhi — unchanged on purpose: a slot with NO instructor, so the
           publish gate's refusal stays reachable.
         Mumbai, Pune and Bengaluru all pass the gate. ------------------------ */
  { id: 'ilts_020', eventId: 'ilte_006', code: 'CASH-1226-MUM',
    notStartedFrom: 0,   /* slots from #1 on read *Not started yet* — 2026-11-27, see below */
    title: 'Cash Room Controls — Mumbai', slotName: 'Vault opening and dual custody',
    delivery: 'in_person',
    startAt: '2026-12-08T09:00', endAt: '2026-12-08T17:30', timezone: 'Asia/Kolkata',
    roomId: 'rm_001', virtualLink: null,
    instructorIds: ['ins_001'], provider: 'Internal L&D',
    capacityMax: 12, registrationClosesAt: '2026-12-05T18:00',
    description: 'A full day in the Mumbai HQ cash room: vault opening, the float, and the end-of-day count.',
    qrAttendance: 1, qrActivatesMinutesBefore: 15,
    reservedSeats: [],
    slots: [
      { name: 'Pre-read briefing', start: '2026-12-08T09:00', end: '2026-12-08T10:00',
        modality: 'online', link: 'https://meet.example.com/cash-1226-mum',
        description: 'The dual-custody policy and the vault log, walked through before anyone touches a key.' },
      { name: 'Vault opening and dual custody', start: '2026-12-08T10:30', end: '2026-12-08T13:00',
        description: 'In the cash room, two keys, two people, one log.' },
      { name: 'Float issue and teller handover', start: '2026-12-08T14:00', end: '2026-12-08T15:30',
        instructorIds: ['ins_004'],
        description: 'Issuing the morning float, signing it across, and what a short handover looks like.' },
      { name: 'End-of-day count and sign-off', start: '2026-12-08T16:00', end: '2026-12-08T17:30',
        instructorIds: ['ins_004'],
        description: 'Counting back to the log, then the supervisor sign-off.' },
    ],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Branch Operations', level: 2 }],
    status: 'draft',
    registrations: { registered: 0, attended: 0, partial: 0, absent: 0 } },

  { id: 'ilts_021', eventId: 'ilte_006', code: 'CASH-1226-PUN',
    notStartedFrom: 0,   /* slots from #1 on read *Not started yet* — 2026-11-27, see below */
    title: 'Cash Room Controls — Pune', slotName: 'End-of-day count',
    delivery: 'in_person',
    startAt: '2026-12-10T13:30', endAt: '2026-12-10T17:30', timezone: 'Asia/Kolkata',
    roomId: 'rm_005', virtualLink: null,
    instructorIds: ['ins_004'], provider: 'Internal L&D',
    capacityMax: 8, registrationClosesAt: '2026-12-07T18:00',
    description: 'The end-of-day count and what to do when it does not balance.',
    qrAttendance: 1, qrActivatesMinutesBefore: 15,
    reservedSeats: [],
    slots: [
      { name: 'Cash room walkthrough', start: '2026-12-10T13:30', end: '2026-12-10T14:30',
        description: 'Where everything lives: the vault, the safe, the log and the CCTV view.' },
      { name: 'End-of-day count', start: '2026-12-10T14:45', end: '2026-12-10T16:15',
        description: 'Counting the tills back to the vault, denomination by denomination.' },
      { name: 'When the count does not balance', start: '2026-12-10T16:30', end: '2026-12-10T17:30',
        description: 'Recount, escalate, record — the three steps and who signs each.' },
    ],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Branch Operations', level: 2 }],
    status: 'draft',
    registrations: { registered: 0, attended: 0, partial: 0, absent: 0 } },

  { id: 'ilts_023', eventId: 'ilte_006', code: 'CASH-1226-BLR',
    notStartedFrom: 0,   /* every slot reads *Not started yet* */
    title: 'Cash Room Controls — Bengaluru', slotName: 'Vault opening and dual custody',
    delivery: 'in_person',
    startAt: '2026-12-17T09:00', endAt: '2026-12-18T13:00', timezone: 'Asia/Kolkata',
    roomId: 'rm_003', virtualLink: null,
    instructorIds: ['ins_002'], provider: 'Internal L&D',
    capacityMax: 14, registrationClosesAt: '2026-12-14T18:00',
    description: 'Two mornings and an afternoon: the controls on day one, then a full supervised close and an audit drill on day two.',
    qrAttendance: 1, qrActivatesMinutesBefore: 15,
    reservedSeats: [],
    slots: [
      { name: 'Pre-read briefing', start: '2026-12-17T09:00', end: '2026-12-17T10:00',
        modality: 'online', link: 'https://meet.example.com/cash-1226-blr',
        description: 'The dual-custody policy and the vault log, before day one in the room.' },
      { name: 'Vault opening and dual custody', start: '2026-12-17T10:30', end: '2026-12-17T13:00',
        description: 'In the cash room, two keys, two people, one log.' },
      { name: 'ATM replenishment', start: '2026-12-17T14:00', end: '2026-12-17T16:00',
        roomId: 'rm_004', instructorIds: ['ins_004'],
        description: 'Loading cassettes under dual control and reconciling the ATM journal.' },
      { name: 'Supervised end-of-day close', start: '2026-12-18T09:30', end: '2026-12-18T11:30',
        instructorIds: ['ins_001'],
        description: 'A full close from tills to vault, with a supervisor signing each step.' },
      { name: 'Surprise audit drill', start: '2026-12-18T11:45', end: '2026-12-18T13:00',
        instructorIds: ['ins_001', 'ins_004'],
        description: 'An unannounced count, run the way internal audit runs it.' },
    ],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Branch Operations', level: 2 }],
    status: 'draft',
    registrations: { registered: 0, attended: 0, partial: 0, absent: 0 } },

  { id: 'ilts_022', eventId: 'ilte_006', code: 'CASH-1226-DEL',
    notStartedFrom: 0,   /* slots from #1 on read *Not started yet* — 2026-11-27, see below */
    title: 'Cash Room Controls — Delhi', slotName: 'Vault opening and dual custody',
    delivery: 'in_person',
    startAt: '2026-12-15T09:30', endAt: '2026-12-15T13:00', timezone: 'Asia/Kolkata',
    roomId: 'rm_006', virtualLink: null,
    instructorIds: [], provider: 'Internal L&D',
    capacityMax: 20, registrationClosesAt: '2026-12-12T18:00',
    description: 'Trainer still to be confirmed.',
    qrAttendance: 1, qrActivatesMinutesBefore: 15,
    reservedSeats: [],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Branch Operations', level: 2 }],
    status: 'draft',
    registrations: { registered: 0, attended: 0, partial: 0, absent: 0 } },

  /* --- THE APPROVAL SCENARIOS' SESSIONS (2026-12-29), listed scenario by
         scenario in the event block above. ---------------------------------- */
  /* Scenario 2, maker: a draft batch that passes the publish gate. */
  { id: 'ilts_049', eventId: 'ilte_004', code: 'COACH-1226-MUM',
    notStartedFrom: 0,
    title: 'Coaching Conversations Lab — Mumbai', slotName: 'Three recorded conversations',
    fullBehaviour: 'waitlist',
    delivery: 'in_person',
    startAt: '2026-12-01T10:00', endAt: '2026-12-01T16:00', timezone: 'Asia/Kolkata',
    roomId: 'rm_001', virtualLink: null,
    instructorIds: ['ins_007'], provider: 'Deloitte L&D',
    capacityMax: 8, registrationClosesAt: '2026-11-27T18:00',
    description: 'Three recorded conversations per participant.',
    qrAttendance: 0, qrActivatesMinutesBefore: null,
    reservedSeats: [],
    slots: [
      { name: 'Conversation 1 — the check-in', start: '2026-12-01T10:00', end: '2026-12-01T11:30' },
      { name: 'Conversation 2 — the difficult message', start: '2026-12-01T12:00', end: '2026-12-01T14:00' },
      { name: 'Conversation 3 — the follow-up', start: '2026-12-01T14:30', end: '2026-12-01T16:00' },
    ],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Coaching & Feedback', level: 3 }],
    status: 'draft',
    registrations: { registered: 0, attended: 0, partial: 0, absent: 0 } },
  /* Scenario 2, approver: the draft batch Maya sent. */
  { id: 'ilts_050', eventId: 'ilte_007', code: 'COACH-1226-MUM-2',
    notStartedFrom: 0,
    title: 'Coaching Conversations Lab — Mumbai', slotName: 'Three recorded conversations',
    fullBehaviour: 'waitlist',
    delivery: 'in_person',
    startAt: '2026-12-02T10:00', endAt: '2026-12-02T16:00', timezone: 'Asia/Kolkata',
    roomId: 'rm_001', virtualLink: null,
    instructorIds: ['ins_007'], provider: 'Deloitte L&D',
    capacityMax: 8, registrationClosesAt: '2026-11-28T18:00',
    description: 'Three recorded conversations per participant.',
    qrAttendance: 0, qrActivatesMinutesBefore: null,
    reservedSeats: [],
    slots: [
      { name: 'Conversation 1 — the check-in', start: '2026-12-02T10:00', end: '2026-12-02T11:30' },
      { name: 'Conversation 2 — the difficult message', start: '2026-12-02T12:00', end: '2026-12-02T14:00' },
      { name: 'Conversation 3 — the follow-up', start: '2026-12-02T14:30', end: '2026-12-02T16:00' },
    ],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Coaching & Feedback', level: 3 }],
    status: 'draft',
    registrations: { registered: 0, attended: 0, partial: 0, absent: 0 } },
  /* `ilte_012`, scenario 1 maker: three drafts, all ready to publish. */
  { id: 'ilts_037', eventId: 'ilte_012', code: 'COMP-0127-A',
    notStartedFrom: 0,
    title: 'Customer Complaint Handling — Mumbai', slotName: 'Taking the complaint',
    delivery: 'in_person',
    startAt: '2027-01-12T09:30', endAt: '2027-01-12T13:00', timezone: 'Asia/Kolkata',
    roomId: 'rm_001', virtualLink: null,
    instructorIds: ['ins_001'], provider: 'Internal L&D',
    capacityMax: 12, registrationClosesAt: '2027-01-08T18:00',
    description: 'Half a day on complaints at the counter, with two practice calls each.',
    qrAttendance: 1, qrActivatesMinutesBefore: 15,
    reservedSeats: [],
    slots: [
      { name: 'Taking the complaint', start: '2027-01-12T09:30', end: '2027-01-12T11:00' },
      { name: 'Logging it and closing it', start: '2027-01-12T11:30', end: '2027-01-12T13:00' },
    ],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Branch Operations', level: 2 }],
    status: 'draft',
    registrations: { registered: 0, attended: 0, partial: 0, absent: 0 } },
  { id: 'ilts_038', eventId: 'ilte_012', code: 'COMP-0127P-A',
    notStartedFrom: 0,
    title: 'Customer Complaint Handling — Pune', slotName: 'Taking the complaint',
    delivery: 'in_person',
    startAt: '2027-01-20T09:30', endAt: '2027-01-20T13:00', timezone: 'Asia/Kolkata',
    roomId: 'rm_005', virtualLink: null,
    instructorIds: ['ins_004'], provider: 'Internal L&D',
    capacityMax: 10, registrationClosesAt: '2027-01-16T18:00',
    description: 'Half a day on complaints at the counter, with two practice calls each.',
    qrAttendance: 1, qrActivatesMinutesBefore: 15,
    reservedSeats: [],
    slots: [
      { name: 'Taking the complaint', start: '2027-01-20T09:30', end: '2027-01-20T11:00' },
      { name: 'Logging it and closing it', start: '2027-01-20T11:30', end: '2027-01-20T13:00' },
    ],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Branch Operations', level: 2 }],
    status: 'draft',
    registrations: { registered: 0, attended: 0, partial: 0, absent: 0 } },
  { id: 'ilts_039', eventId: 'ilte_012', code: 'COMP-0227-A',
    notStartedFrom: 0,
    title: 'Customer Complaint Handling — Bengaluru', slotName: 'Taking the complaint',
    delivery: 'in_person',
    startAt: '2027-02-09T09:30', endAt: '2027-02-09T13:00', timezone: 'Asia/Kolkata',
    roomId: 'rm_003', virtualLink: null,
    instructorIds: ['ins_001'], provider: 'Internal L&D',
    capacityMax: 14, registrationClosesAt: '2027-02-05T18:00',
    description: 'Half a day on complaints at the counter, with two practice calls each.',
    qrAttendance: 1, qrActivatesMinutesBefore: 15,
    reservedSeats: [],
    slots: [
      { name: 'Taking the complaint', start: '2027-02-09T09:30', end: '2027-02-09T11:00' },
      { name: 'Logging it and closing it', start: '2027-02-09T11:30', end: '2027-02-09T13:00' },
    ],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Branch Operations', level: 2 }],
    status: 'draft',
    registrations: { registered: 0, attended: 0, partial: 0, absent: 0 } },
  /* `ilte_015`, scenario 1 approver: the same three drafts, sent by Maya. */
  { id: 'ilts_044', eventId: 'ilte_015', code: 'COMP-0127-B',
    notStartedFrom: 0,
    title: 'Customer Complaint Handling — Mumbai', slotName: 'Taking the complaint',
    delivery: 'in_person',
    startAt: '2027-01-12T09:30', endAt: '2027-01-12T13:00', timezone: 'Asia/Kolkata',
    roomId: 'rm_001', virtualLink: null,
    instructorIds: ['ins_001'], provider: 'Internal L&D',
    capacityMax: 12, registrationClosesAt: '2027-01-08T18:00',
    description: 'Half a day on complaints at the counter, with two practice calls each.',
    qrAttendance: 1, qrActivatesMinutesBefore: 15,
    reservedSeats: [],
    slots: [
      { name: 'Taking the complaint', start: '2027-01-12T09:30', end: '2027-01-12T11:00' },
      { name: 'Logging it and closing it', start: '2027-01-12T11:30', end: '2027-01-12T13:00' },
    ],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Branch Operations', level: 2 }],
    status: 'draft',
    registrations: { registered: 0, attended: 0, partial: 0, absent: 0 } },
  { id: 'ilts_045', eventId: 'ilte_015', code: 'COMP-0127P-B',
    notStartedFrom: 0,
    title: 'Customer Complaint Handling — Pune', slotName: 'Taking the complaint',
    delivery: 'in_person',
    startAt: '2027-01-20T09:30', endAt: '2027-01-20T13:00', timezone: 'Asia/Kolkata',
    roomId: 'rm_005', virtualLink: null,
    instructorIds: ['ins_004'], provider: 'Internal L&D',
    capacityMax: 10, registrationClosesAt: '2027-01-16T18:00',
    description: 'Half a day on complaints at the counter, with two practice calls each.',
    qrAttendance: 1, qrActivatesMinutesBefore: 15,
    reservedSeats: [],
    slots: [
      { name: 'Taking the complaint', start: '2027-01-20T09:30', end: '2027-01-20T11:00' },
      { name: 'Logging it and closing it', start: '2027-01-20T11:30', end: '2027-01-20T13:00' },
    ],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Branch Operations', level: 2 }],
    status: 'draft',
    registrations: { registered: 0, attended: 0, partial: 0, absent: 0 } },
  { id: 'ilts_046', eventId: 'ilte_015', code: 'COMP-0227-B',
    notStartedFrom: 0,
    title: 'Customer Complaint Handling — Bengaluru', slotName: 'Taking the complaint',
    delivery: 'in_person',
    startAt: '2027-02-09T09:30', endAt: '2027-02-09T13:00', timezone: 'Asia/Kolkata',
    roomId: 'rm_003', virtualLink: null,
    instructorIds: ['ins_001'], provider: 'Internal L&D',
    capacityMax: 14, registrationClosesAt: '2027-02-05T18:00',
    description: 'Half a day on complaints at the counter, with two practice calls each.',
    qrAttendance: 1, qrActivatesMinutesBefore: 15,
    reservedSeats: [],
    slots: [
      { name: 'Taking the complaint', start: '2027-02-09T09:30', end: '2027-02-09T11:00' },
      { name: 'Logging it and closing it', start: '2027-02-09T11:30', end: '2027-02-09T13:00' },
    ],
    multiSessionName: null, linkedTo: null,
    skills: [{ name: 'Branch Operations', level: 2 }],
    status: 'draft',
    registrations: { registered: 0, attended: 0, partial: 0, absent: 0 } },
];
