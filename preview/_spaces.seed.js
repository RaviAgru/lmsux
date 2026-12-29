/* =============================================================================
   Content spaces — `SPC-01`
   -----------------------------------------------------------------------------
   Owner call 2026-09-09, from `[Figma qQgKJmYhSgDt0UUZdRoMWW 351-27061 · 350-24315
   · 350-25175]`: a SPACE is the access boundary of the content library. It holds
   every kind of content — learning objects, assessments, ILT events, courses and
   learning paths — and carries the access settings that govern all of them.

   THIS IS AN ACCESS CONTAINER, NOT A FOLDER, and the distinction is the whole
   point. `GLB-28`'s folders are a filing shelf: they organise what an admin can
   already see. A space decides WHO CAN SEE IT AT ALL. The two nest — a space
   contains folders, a folder never contains a space — which is why the folder
   tree is unchanged and lives inside a space's tabs.

   -----------------------------------------------------------------------------
   THE MEMBERSHIP LISTS ARE A REAL PARTITION (owner call 2026-09-09). Every one of
   the 41 seeded objects, 14 assessments, 5 ILT events and 23 courses appears in
   exactly ONE space. Before this they overlapped and three of the four spaces
   looked alike, so scoping could not be told from a bug: a listing that dropped
   its filter entirely still looked plausible. Now each space has a distinct
   shape, and any two adjacent numbers on `SPC-01` disagree if the filter breaks.

   The shapes are deliberately UNEVEN, because the states worth testing are at the
   edges rather than in the middle:

     spc_001 Branch Operations  10 obj · 6 asm · 4 ILT · 9 crs · 2 paths
     spc_002 Compliance and Risk 14 obj · 4 asm · 2 ILT · 10 crs · 3 paths  ← the big one
     spc_003 Sales Enablement     4 obj · 2 asm · 1 ILT · 2 crs · 1 path
     spc_004 Manager Essentials   4 obj · 2 asm · 0 ILT · 3 crs · 2 paths
     spc_005 Engineering & Data   8 obj · 2 asm · 0 ILT · 0 crs · 0 paths   ← content, no courses
   (2026-11-27: `obj_105` and `ilte_004` moved into `spc_001` so the four
   `GLB-57` maker/checker records sit in one space.)
     spc_006 Onboarding 2027      0 · 0 · 0 · 0 · 0                          ← empty, so deletable
     spc_007 Sales Enablement 24  2 obj · 0 asm · 0 ILT · 1 crs · 0 paths   ← ARCHIVED, holds content
     spc_008 Vendor pilot — Q1    0 · 0 · 0 · 0 · 0                          ← ARCHIVED and empty

   `spc_005` is the "objects but no courses" case: a space whose Courses and ILTs
   tabs are legitimately empty while its Objects tab is full — the state that
   tells a real empty tab apart from a broken filter. `spc_006` is the freshly
   created one, and the only ACTIVE space `Delete` is enabled on, since deleting
   a space that holds content would orphan every record in it.

   🚩 `spc_007` AND `spc_008` ARE ARCHIVED (2026-10-26), and they are two because
   an archived space behaves differently depending on whether it holds anything
   — `spc_007` reports real counts and refuses Delete, `spc_008` has nothing to
   orphan. Both are hidden from `SPC-01` by default: the Status facet opens with
   *Active* ticked, so seeing them is one tick in `DOM-75`. 🚩 `spc_007`'s records
   were MOVED out of `spc_003`, not copied, which is why Sales Enablement's line
   above dropped from 6 obj / 3 crs to 4 / 2 — the partition is the property that
   lets a broken scope filter be told from a legitimately empty tab, and an
   archived space holding borrowed records would be the first thing to break it.

   -----------------------------------------------------------------------------
   ACCESS — `SPC-03`, the reason spaces exist. Modelled on the Figma share panel
   (owner call 2026-09-09): a list of members, each a USER or a GROUP, each with
   one permission, plus a general setting for everyone outside the list.

     role  'owner'  the space's owner. Exactly one, and it cannot be removed or
                    demoted — something has to be able to grant access back.
           'edit'   can author into the space: create, edit and publish content.
           'view'   can see the space and its content, and nothing else.

   ACCESS IS THE LIST, AND ONLY THE LIST (owner call 2026-09-09). There is no
   general/organisation-wide setting: it was a second, coarser way to say what the
   list already says, and the two could disagree — "anyone can view" beside a row
   reading "Can view" is a row that grants nothing. Who is not listed has none.

   A GROUP is a `LMS_SEGMENTS` id — the same audience objects `ASG-01` assigns to,
   so access and assignment speak about the same populations rather than two
   parallel lists of people.

   The seeded spread covers what the panel has to handle: a space with only its
   owner (`spc_006`), an EXTERNAL contributor holding edit (`spc_003` — Sunita
   Deshmukh is Deloitte L&D, and a vendor with authoring rights is exactly the row
   an access review looks for), an external holding view only (`spc_002`,
   KnowBe4), a four-row list (`spc_001`, `spc_002`), and groups carrying access
   that no individual row grants (`spc_001`, `spc_004`, `spc_005`).

   `lastModified` is the space's OWN last change — its name, description or access
   list — not the newest thing inside it. A container whose date moved every time
   somebody edited an object in it would answer "when did this space last change"
   with "recently", always, for every space. `GLB-32.update()` stamps it.

   `reuse` is the space's REUSE DEFAULT — whether the objects in it may be used
   by courses in other spaces. It is a tier, not a lock: `L5` makes every
   overrideable field inheritable with a visible source and a reset one tier up,
   so an object shows "Inherited from <space>" until someone sets its own.

   🚩 NO SCHEMA. `LMS Data/schema.sql` has no `space` table, no `space_id` on any
   content table, and nothing for these grants. Master reference §12.90.

   🚩 NO `contributors` FIELD. The avatar group on the card and the row derives
   from `access.members` — see `LMSSpaceStore.contributors()`. It was a second
   list, and a second list of who can author is one that goes out of step with
   the panel that actually governs it, silently, the way a stored count does.
   ============================================================================= */

window.LMS_SPACES = [
  {
    id: 'spc_001',
    /* `GLB-39`'s tile. A fact about the space, not a hash of it — the six
       seeded spaces get the mark that matches what they hold. */
    /* 🚩 MOST SPACES ARE BLUE (owner call 2026-10-06: *"keep most of them blue,
       keep last 2 as different colored"*). A grid where every tile is a
       different colour reads as a legend — the eye looks for what the colours
       MEAN, and here they mean nothing: `GLB-39` hashes one out of eight when
       nobody has chosen. One house colour with a couple of exceptions reads the
       other way round, as a set of spaces of which two have been marked.
       🚩 `icon` IS THE COLOUR as well as the glyph (§12.135), so this is the
       field `SPC-03`'s picker writes — an admin can still choose, and the last
       two below are what that looks like. The cards draw no glyph, so on this
       surface only the hue changes. */
    icon: 'compliance',
    /* The tier ABOVE every object in here — `L5`. An object inherits this and
       may override it on its own Manage access. */
    reuse: {
      /* Branch content is written once and used across inductions everywhere. */
      mode: 'all',
    },
    lastModified: '2026-09-02',
    name: 'Branch Operations',
    description: 'Everything the branch network learns from — induction, cash handling, floor controls.',
    access: {
      members: [
        { kind: 'user',  id: 'ins_001', role: 'owner' },   /* Priya Sharma */
        { kind: 'user',  id: 'ins_004', role: 'edit'  },   /* Ravi Krishnan */
        { kind: 'group', id: 'seg_001', role: 'view'  },   /* Branch Operations — India */
        { kind: 'group', id: 'seg_010', role: 'view'  },   /* Branch managers — EMEA */
      ],
    },
    /* Ids, not counts: the counts are derived so they cannot drift from the
       records they claim to describe. */
    /* `obj_105` and `ilte_004` MOVED IN 2026-11-27 (owner call: *"move them
       into one space 'branch operations' so that i dont spend too much time
       searching them"*) — with `asm_012` and `crs_1`, already here, they are
       the four `GLB-57` maker/checker records, now in one place. */
    objectIds: ['obj_013', 'obj_016', 'obj_023', 'obj_031', 'obj_033', 'obj_101', 'obj_104', 'obj_109', 'obj_105', 'obj_110'],   /* `obj_110` is `GLB-57`'s approver object, 2026-12-02 */
    assessmentIds: ['asm_003', 'asm_007', 'asm_012', 'asm_013', 'asm_015', 'asm_016'],   /* `asm_015` is the draft, 2026-11-27; `asm_016` is `GLB-57`'s approver record, 2026-12-02 */
    iltEventIds: ['ilte_002', 'ilte_004', 'ilte_006', 'ilte_007', 'ilte_012', 'ilte_015'],   /* `ilte_006` is the draft event, 2026-11-27; `ilte_007` the approver's ILT, 2026-12-02; `ilte_012` and `ilte_015` a draft ILT's first publish, maker and approver, 2026-12-29 */
    courseIds: ['crs_1', 'crs_6', 'crs_8', 'crs_13', 'crs_15', 'crs_20', 'crs_22', 'crs_24', 'crs_25'],   /* `crs_24` is the draft, 2026-11-27; `crs_25` the approver's course, 2026-12-02 */
    pathIds: ['pth_001', 'pth_002'],
  },
  {
    id: 'spc_002',
    /* `GLB-39`'s tile. A fact about the space, not a hash of it — the six
       seeded spaces get the mark that matches what they hold. */
    icon: 'compliance',
    /* The tier ABOVE every object in here — `L5`. An object inherits this and
       may override it on its own Manage access. */
    reuse: {
      /* Compliance is the most reused content in the library — every course wants it. */
      mode: 'all',
    },
    lastModified: '2026-09-08',
    name: 'Compliance and Risk',
    description: 'Mandatory training with a due date. AML, security, data privacy, conduct.',
    access: {
      members: [
        { kind: 'user',  id: 'ins_005', role: 'owner' },   /* Farida Qureshi */
        { kind: 'user',  id: 'ins_003', role: 'edit'  },   /* Maya Rao */
        { kind: 'user',  id: 'ins_006', role: 'view'  },   /* H. Portman · KnowBe4 — external, view only */
        { kind: 'group', id: 'seg_009', role: 'view'  },   /* Overdue compliance 2026 */
      ],
    },
    objectIds: [
      'obj_001', 'obj_002', 'obj_003', 'obj_004', 'obj_005', 'obj_006', 'obj_007',
      'obj_030', 'obj_032', 'obj_035', 'obj_040', 'obj_041', 'obj_044', 'obj_103',
    ],
    assessmentIds: ['asm_001', 'asm_002', 'asm_004', 'asm_010'],
    iltEventIds: ['ilte_001', 'ilte_003'],
    courseIds: ['crs_2', 'crs_3', 'crs_4', 'crs_9', 'crs_10', 'crs_11', 'crs_16', 'crs_17', 'crs_18', 'crs_23'],
    pathIds: ['pth_003', 'pth_004', 'pth_005'],
  },
  {
    id: 'spc_003',
    /* `GLB-39`'s tile. A fact about the space, not a hash of it — the six
       seeded spaces get the mark that matches what they hold. */
    icon: 'compliance',   /* blue */
    /* The tier ABOVE every object in here — `L5`. An object inherits this and
       may override it on its own Manage access. */
    reuse: {
      /* Sales material is shared with the three spaces that sell alongside it
         — the branches that use it with customers, the risk team that signs
         off what it claims, and the managers who coach from it — and nowhere
         else. 🚩 THREE, NOT ONE (owner call 2026-10-22): one named space is
         the degenerate case of *Only certain spaces* and reads as *This space
         and that one*, which the hover card barely earns. Three is the shape
         the mode exists for, and it is what shows the card wrapping its pills
         rather than holding a single one. */
      mode: 'selected',
      spaceIds: ['spc_001', 'spc_002', 'spc_004'],
    },
    lastModified: '2026-08-21',
    name: 'Sales Enablement',
    description: 'Consultative selling, objection handling, and the product knowledge behind them.',
    access: {
      /* An EXTERNAL holding edit. Sunita Deshmukh is Deloitte L&D, not an
         employee, and a vendor who can publish into a space is the exact row an
         access review is looking for — so the panel has one to find. */
      members: [
        { kind: 'user',  id: 'ins_002', role: 'owner' },   /* Arun Sethi */
        { kind: 'user',  id: 'ins_007', role: 'edit'  },   /* Sunita Deshmukh · Deloitte L&D — external */
        { kind: 'group', id: 'seg_005', role: 'view'  },   /* Retail floor staff */
      ],
    },
    /* 🚩 FOUR OBJECTS AND TWO COURSES, down from six and three (2026-10-26).
       `obj_024`, `obj_042` and `crs_19` moved to `spc_007`, the archived
       predecessor of this space — see its note. The partition is unchanged as a
       RULE: every record still appears in exactly one space, and the point of
       moving rather than copying is that an archived space holding borrowed
       records would break the one property the partition exists to give. */
    objectIds: ['obj_011', 'obj_012', 'obj_015', 'obj_102'],
    assessmentIds: ['asm_008', 'asm_014'],
    iltEventIds: ['ilte_005'],
    courseIds: ['crs_5', 'crs_12'],
    pathIds: ['pth_006'],
  },
  {
    id: 'spc_004',
    /* `GLB-39`'s tile. A fact about the space, not a hash of it — the six
       seeded spaces get the mark that matches what they hold. */
    icon: 'compliance',   /* blue */
    /* The tier ABOVE every object in here — `L5`. An object inherits this and
       may override it on its own Manage access. */
    reuse: {
      mode: 'all',
    },
    lastModified: '2026-07-14',
    name: 'Manager Essentials',
    description: 'Coaching conversations, feedback, and the first ninety days of leading a team.',
    access: {
      members: [
        { kind: 'user',  id: 'ins_003', role: 'owner' },   /* Maya Rao */
        { kind: 'user',  id: 'ins_001', role: 'edit'  },   /* Priya Sharma */
        { kind: 'group', id: 'seg_003', role: 'view'  },   /* People managers */
      ],
    },
    objectIds: ['obj_014', 'obj_020', 'obj_022', 'obj_034'],
    assessmentIds: ['asm_006', 'asm_011'],
    iltEventIds: [],   /* `ilte_004` moved to Branch Operations, 2026-11-27 */
    courseIds: ['crs_7', 'crs_14', 'crs_21'],
    pathIds: ['pth_007', 'pth_008'],
  },
  {
    id: 'spc_005',
    /* `GLB-39`'s tile. A fact about the space, not a hash of it — the six
       seeded spaces get the mark that matches what they hold. */
    icon: 'engineering',
    /* The tier ABOVE every object in here — `L5`. An object inherits this and
       may override it on its own Manage access. */
    reuse: {
      /* Engineering drafts stay in Engineering until someone asks for them. */
      mode: 'none',
    },
    lastModified: '2026-09-05',
    name: 'Engineering and Data',
    description: 'Technical craft — languages, querying, system design, and secure coding.',
    access: {
      members: [
        { kind: 'user',  id: 'ins_004', role: 'owner' },   /* Ravi Krishnan */
        { kind: 'user',  id: 'ins_002', role: 'edit'  },   /* Arun Sethi */
        { kind: 'group', id: 'seg_004', role: 'view'  },   /* Engineering — all */
      ],
    },
    /* CONTENT BUT NO COURSES, on purpose. Nine objects and two assessments with
       nothing assembled out of them yet — so the Courses and ILTs tabs inside
       this space are legitimately empty while Objects is full. That is the state
       that tells a real empty tab apart from a filter that has stopped working. */
    objectIds: ['obj_008', 'obj_009', 'obj_010', 'obj_021', 'obj_025', 'obj_043', 'obj_045', 'obj_108'],   /* `obj_105` moved to Branch Operations, 2026-11-27 */
    assessmentIds: ['asm_005', 'asm_009'],
    iltEventIds: [],
    courseIds: [],
    pathIds: [],
  },
  {
    id: 'spc_006',
    /* `GLB-39`'s tile. A fact about the space, not a hash of it — the six
       seeded spaces get the mark that matches what they hold. */
    icon: 'onboarding',
    /* The tier ABOVE every object in here — `L5`. An object inherits this and
       may override it on its own Manage access. */
    reuse: {
      mode: 'all',
    },
    lastModified: '2026-09-09',
    name: 'Onboarding 2027',
    description: 'Next year’s induction programme. Nothing in it yet.',
    access: {
      /* OWNER ONLY — the state a space is in the moment it is created, and the
         one the share panel opens on most often. */
      members: [
        { kind: 'user', id: 'ins_001', role: 'owner' },    /* Priya Sharma */
      ],
    },
    /* EMPTY, and therefore the only space `Delete` is enabled on — deleting one
       that holds content would orphan every record in it. */
    objectIds: [],
    assessmentIds: [],
    iltEventIds: [],
    courseIds: [],
    pathIds: [],
  },

  /* ===========================================================================
     THE TWO ARCHIVED SPACES (owner call 2026-10-26: *"seed some archived
     spaces"*)
     ---------------------------------------------------------------------------
     Archived is a status `SPC-01` now draws in a column, filters on by default
     and dims in the folder grid — and until this seed every one of those paths
     had to be reached by archiving a space by hand first. Two of them, because
     an archived space behaves differently depending on whether it HOLDS
     anything, and both branches are live code:

       spc_007  holds content  → `SPC-03`'s footer offers **Restore**, the row
                                 and card report real counts, and deleting is
                                 refused because it would orphan what is inside
       spc_008  empty          → the same Restore, but nothing to orphan

     🚩 THE PARTITION STILL HOLDS. `spc_007`'s records were MOVED out of
     `spc_003`, not copied into it — every object, assessment, ILT, course and
     path still appears in exactly one space, which is the property that lets a
     broken scope filter be told from a legitimately empty tab. Taking them from
     Sales Enablement is also the story: this is last year's version of that
     space, put away when the current one launched.
     ========================================================================= */
  {
    id: 'spc_007',
    icon: 'sales',   /* green — it was Sales Enablement's predecessor */
    /* 🚩 `none` ON AN ARCHIVED SPACE, and that is the realistic pairing rather
       than an arbitrary one: content nobody is filing to any more is also
       content no new course should be reaching into. It gives the listing an
       archived row whose *Default reuse access* reads *This space only*, so the
       two columns can be read against each other. */
    reuse: {
      mode: 'none',
    },
    archived: true,
    /* The date it was ARCHIVED, which for a space that is no longer edited is
       also its last change — `GLB-32.update()` stamps this on the archive. */
    lastModified: '2026-07-14',
    name: 'Sales Enablement 2024',
    description: 'The 2024 selling programme. Superseded by Sales Enablement; kept for reference.',
    access: {
      /* 🚩 THE EXTERNAL IS STILL ON THE LIST. Archiving a space does not revoke
         anybody's access — it takes the space off the listing, and that is all
         — so a vendor who could publish here in 2024 is still a row an access
         review has to find. That is exactly the case worth seeding: *archived*
         reading as *dealt with* is how a stale grant survives one. */
      members: [
        { kind: 'user',  id: 'ins_002', role: 'owner' },   /* Arun Sethi */
        { kind: 'user',  id: 'ins_007', role: 'edit'  },   /* Sunita Deshmukh · Deloitte L&D — external */
      ],
    },
    objectIds: ['obj_024', 'obj_042'],
    assessmentIds: [],
    iltEventIds: [],
    courseIds: ['crs_19'],
    pathIds: [],
  },
  {
    id: 'spc_008',
    icon: 'learning',   /* red */
    reuse: {
      mode: 'none',
    },
    lastModified: '2026-05-02',
    archived: true,
    name: 'Vendor pilot — Q1',
    description: 'A three-month trial of an external catalog. Not renewed.',
    access: {
      /* OWNER ONLY, like `spc_006` — but archived rather than new, which is the
         pair worth having: two spaces with identical access lists and identical
         (empty) contents, where the only difference is the status. If the
         listing ever draws them the same, the Status column is not working. */
      members: [
        { kind: 'user', id: 'ins_003', role: 'owner' },    /* Maya Rao */
      ],
    },
    objectIds: [],
    assessmentIds: [],
    iltEventIds: [],
    courseIds: [],
    pathIds: [],
  },
];
