/* =============================================================================
   CRS-03 · Course Builder
   -----------------------------------------------------------------------------
   Restructured from [Figma qQgKJmYhSgDt0UUZdRoMWW nodes 162-14724 · 164-16977 ·
   164-19185 · 162-16164]. Three levels of navigation, and keeping them distinct
   is what stops this page becoming a tab soup:

     1. TAB      in the nav bar — Content · Settings · Assignments
     2. VIEW     the Content tab's left panel — Course Overview, Course Material,
                 or a node of the course outline
     3. SUB-TAB  the Settings tab's own strip — one per settings category

   Only the Content tab has the 3-9 split. Settings is full width, because a
   settings category is not a thing you navigate an outline for.

   EVERY LIST IS DATA. `TABS`, `DETAIL_VIEWS`, `SETTINGS_TABS` and `ADD_MENU` are
   arrays; the shell reads them and knows no member by name. Adding a settings
   category or a detail view is an entry, not a rewrite. Resist special-casing
   anything in the shell — put the special case in the entry's own `render()`.

   Settings are scoped from **Course settings(Sheet1).csv**, `Decision = MVP`,
   filtered to *course-level*: ILT-only rows belong to `ILT-02`, Learning-Object
   rows to `OBJ-02`, and Global-only rows have no course field at all. Each entry
   below carries its CSV row number so the two can be reconciled.
   ============================================================================= */

const $ = id => document.getElementById(id);

const esc = s => String(s == null ? '' : s)
  .replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const uid = p => p + '_' + Math.random().toString(36).slice(2, 9);


/* =============================================================================
   Vocabulary — schema enums verbatim, labels ours
   ============================================================================= */

const TIER_DEFAULTS = {
  completionRule:     { value: 'all_items',     tier: 'Module' },
  catalogVisibility:  { value: 'hidden',        tier: 'Global' },
  recompletionScope:  { value: 'new_enrollees', tier: 'Module' },
  selfEnroll:         { value: 0,               tier: 'Global' },
  skillGapAutoEnroll: { value: 0,               tier: 'Module' },
  passingScore:       { value: 70,              tier: 'Module' },
  enrollmentApprovals:{ value: 'none',          tier: 'Global' },
  completionApprovals:{ value: 'none',          tier: 'Global' },
  certificateTemplate:{ value: 'default',       tier: 'Global' },
  surveyTemplate:     { value: 'default',       tier: 'Global' },
  /* 🚩 NO `courseRating` ENTRY (owner call 2026-10-13: *"remove inherited from
     global text from course rating and comments"*). `tierBadge` renders nothing
     for a key this table does not carry, so removing the row IS the change —
     there is no second switch to keep in step with it.

     The badge was answering a question the control does not raise. `GLB-03`
     earns its place where a course value can SILENTLY differ from the tenant's
     — a certificate template, an approval chain, a survey form — because there
     the admin needs to know whose answer they are looking at before they
     override it. Rating is one switch with two states, both visible, and the
     line under it only ever said *the global default is also On*. `state`
     still carries the key and still defaults to 1; what is gone is the claim
     about where the 1 came from. */
};

const DIFFICULTY = [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']];
/* No `OBJECTIVE` list any more. CSV row 9's field came off Classification by
   owner call 2026-09-02 — the business reason a course exists is not something an
   admin picks from five options, and Category plus Linked Skills already answer
   "what kind of course is this" — so the five values had no control left to fill.
   `CRS-01` keeps its own `OBJECTIVE_LABEL` for the column it still renders; this
   copy was only ever for the select. */
/* SEQUENTIAL UNLOCK LEADS AND IS THE DEFAULT (owner call 2026-09-30: *"this
   should be the first option and selected by default"*).
   ---------------------------------------------------------------------------
   The order is the default: `state.sequencing` initialises to the first entry's
   key, so these two facts are one change and cannot drift apart. It was `free`
   on both counts.

   🚩 EXISTING COURSES ARE NOT TOUCHED. A record carries its own `sequencing`, so
   this changes what a NEW course starts as and nothing else — the twenty-three
   seeded courses keep whatever they were saved with. */
const SEQUENCING = [
  ['strict', 'Sequential unlock', 'Each item unlocks the next.'],
  ['free', 'Free navigation', 'Learners take items in any order.'],
];
/* THREE RULES, NOT FIVE (owner call 2026-10-13: *"remove 'Pass an assessment'
   and 'Attend the ILT session' from completion rule dropdown"*).
   ---------------------------------------------------------------------------
   The two that left were the only ones that named a KIND OF ITEM rather than a
   quantity of them — and a rule that names a kind is a rule the outline can
   invalidate: *Pass an assessment* on a course with no assessment, *Attend the
   ILT session* on a course whose ILT was removed, both saved and neither
   checkable. The three that remain are all about the outline AS IT STANDS, so
   none of them can go stale behind the admin's back.

   Nothing is lost that cannot be said another way: a course that must be
   finished by passing its assessment is *Complete specific items* with that
   assessment ticked — which is the same rule with the item named, and the item
   named is what the other two never had.

   🚩 A SAVED COURSE MAY STILL CARRY ONE. `_course-outlines.seed.js` and any
   draft written before today can hold `assessment_pass` or `ilt_attendance`,
   and a value with no entry here renders as *Select* — a field that silently
   reads as unanswered while the record says otherwise. `migrateSettings()` is
   what stops that; see `loadCourse`. */
const COMPLETION = [
  ['all_items', 'Complete all items'],
  ['percent', 'Complete a percentage of items'],
  ['specific_items', 'Complete specific items'],
];
/* The two that left, kept as a lookup so a migration can NAME what it changed.
   A toast reading *was “assessment_pass”* is the raw column leaking into the
   interface; this is what makes it a sentence. */
const RETIRED_COMPLETION = {
  assessment_pass: 'Pass an assessment',
  ilt_attendance: 'Attend the ILT session',
};
const VISIBILITY = [
  ['hidden', 'Hidden until published'],
  ['listed', 'Listed in the catalog'],
  ['unlisted', 'Unlisted — reachable by link only'],
];
const RECOMPLETION = [
  ['new_enrollees', 'New enrollees only'],
  ['all_enrolled', 'Everyone enrolled must redo it'],
  ['no_reset', 'Nobody redoes it'],
];
const APPROVALS = [
  ['none', 'No approval needed'],
  ['manager', 'Manager'],
  ['manager_hod', 'Manager, then HOD'],
  ['global_chain', 'Use the global approval chain'],
];
const SCORE_CALC = [
  ['average_all', 'Average of all assessments'],
  ['average_selected', 'Average of selected assessments'],
  ['latest', 'Latest attempt'],
  ['highest', 'Highest attempt'],
];
const EVALUATORS = [
  ['instructor', 'Instructor'], ['manager', 'Manager'], ['hod', 'HOD'],
];
/* NO `RECURRENCE` LIST ANY MORE (owner call 2026-10-13: *"recurrence interval —
   it can be a numeric month field instead of dropdown with predefined values"*).
   ---------------------------------------------------------------------------
   The four options were 6, 12 and 24 months plus *Does not recur*, and the gap
   between them is where the real policies sit: a 3-month refresher, an 18-month
   re-certification, a 36-month licence cycle. A closed list on a quantity is a
   list that is always missing somebody's number — and the three it offered were
   not a vocabulary, they were three samples of one.

   `state.recurrenceMonths` is the number; `null` is *does not recur*, which is
   the empty box rather than a fourth option, because "no recurrence" and "no
   answer yet" are the same state for a field nothing forces. `RECURRENCE_LABEL`
   below is the one place that turns it back into words.

   🚩 OLD VALUES ARE STRINGS — `'none'`, `'6m'`, `'12m'`, `'24m'` — and one is in
   `_course-outlines.seed.js`. `migrateSettings()` converts them on load. */
const RECURRENCE_LEGACY = { none: null, '6m': 6, '12m': 12, '24m': 24 };
function recurrenceLabel(m) {
  return m == null ? 'Does not recur'
       : m === 12 ? 'Every 12 months'
       : `Every ${m} month${m === 1 ? '' : 's'}`;
}
const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'SGD', 'AED'];
const LANGUAGES = ['English', 'Hindi', 'Bahasa', 'Mandarin', 'Arabic', 'Spanish', 'French'];
const LEVELS = [[1, 'Awareness'], [2, 'Working'], [3, 'Practitioner'], [4, 'Advanced'], [5, 'Expert']];

/* =============================================================================
   Custom parameters — the TENANT's own fields (owner call 2026-10-13)
   -----------------------------------------------------------------------------
   The list an administrator defines once, globally, and that every course can
   then draw from. A course carries only the ones it uses (`state.customFields`),
   so this is the MENU and not the record.

   Each entry is `[key, label, hint]`. The hint is what the `GLB-16` dot says
   once the field is on the form — a custom field has no other way of explaining
   itself, because nobody wrote this product knowing what it would be called.

   🚩 THIS LIST IS INVENTED FOR THE PREVIEW and is the one part of this feature
   that is not the owner's. In production it comes from global settings, where an
   admin names, orders and types their own parameters — so the real surface is a
   global-settings page that does not exist yet, and these eight are a plausible
   HCM/L&D set standing in for whatever a tenant actually configures. They are
   deliberately all FREE TEXT, which is what the call specifies (*"they get added
   as text field"*); a real parameter table would carry a type per row, and a
   date or a number parameter would need a different control. §12.181.
   ========================================================================== */
const CUSTOM_PARAMETERS = [
  ['cost_centre',   'Cost centre',           'Which budget this course is charged to. Reporting groups spend by this, so use the code finance knows rather than the team name.'],
  ['budget_code',   'Budget code',           'The L&D budget line this sits under, if your organisation tracks training spend separately from the cost centre.'],
  ['vendor_ref',    'Vendor contract ref',   'The contract or PO number the content was bought under. It is what someone chasing a licence renewal will search for.'],
  ['licence_seats', 'Licence seats',         'How many seats the contract covers, where the content is licensed per learner rather than per tenant.'],
  ['regulator',     'Regulator',             'The authority this course satisfies an obligation for — RBI, SEBI, OSHA. Audits are filed by regulator, not by category.'],
  ['policy_ref',    'Policy reference',      'The internal policy or SOP number this course teaches. It is how a policy change is traced to the training that has to change with it.'],
  ['review_owner',  'Content review owner',  'Who is accountable for the content still being correct. Not the same as the course owner, who is accountable for it running.'],
  ['next_review',   'Next content review',   'When this is next due to be checked for accuracy. Written as text, so say it however your review cycle says it.'],
];
const CUSTOM_PARAM = Object.fromEntries(CUSTOM_PARAMETERS.map(([k, l, h]) => [k, { label: l, hint: h }]));

/* Row 4: category is a *Global taxonomy*, parent→child, up to 5 levels. The
   preview reuses `CRS-01`'s folder tree for it — see §12.23. */
const DESCRIPTION_MAX = 300;

/* Row 8: Course Type is DERIVED from what the course contains, never typed. */
const ILT_TYPES = new Set(['ilt', 'ilt_session']);
function derivedCourseType() {
  const objs = allObjects().map(resolve);
  if (!objs.length) { return { key: null, label: 'Not yet — add content' }; }
  const ilt = objs.some(o => ILT_TYPES.has(o.objectType));
  const self = objs.some(o => !ILT_TYPES.has(o.objectType));
  if (ilt && self) { return { key: 'blended', label: 'Blended' }; }
  if (ilt) { return { key: 'ilt', label: 'Instructor-led (ILT)' }; }
  return { key: 'elearning', label: 'Self-paced (E-learning)' };
}


/* =============================================================================
   Source — DERIVED, like Course Type (owner call 2026-10-13)
   -----------------------------------------------------------------------------
   *"Add Source field in Classification — this is a derived non editable field
   which has like internal/external integration"*, and on the question of what
   derives it: **from content hosting**.

   So this reads the course's OWN CONTENT and nothing else. An object carries
   `sourceKind` — `authored` (written in this product), `file` (uploaded into it)
   or `url` (hosted somewhere else and pulled in) — and `OBJ-02`'s detail panel
   has printed the same three as *Authored · / Uploaded · / External ·* since it
   was built. A course is **External integration** the moment ANY of its items is
   externally hosted, and **Internal** when every one of them was authored or
   uploaded here.

   WHY ANY RATHER THAN ALL. The field exists so an admin can see at a glance
   whether this course depends on something outside the tenant — a vendor's
   player, a link that can rot, a licence that can lapse. One such item is enough
   for that to be true, so one is enough to say so. A course that is nine
   uploaded videos and one Vimeo link is not internal in the only sense this
   field is read for.

   🚩 NOTHING IN THE SCHEMA SAYS *INTEGRATION*. There is no connector model, no
   marketplace import, no vendor record — `sourceKind` is the only signal that
   exists, and it is about HOSTING rather than about a named integration. When a
   real integration model arrives this derivation becomes one input among
   several and should be rewritten here, in one function, rather than found in
   seven places. §12.180.
   ========================================================================== */
const EXTERNAL_SOURCE_KINDS = new Set(['url']);

function derivedSource() {
  const objs = allObjects().map(resolve);
  if (!objs.length) {
    /* NOT "Internal" BY DEFAULT. An empty course has no content to be hosted
       anywhere, so claiming it is internal is an answer to a question the record
       cannot yet have been asked — the same reading `derivedCourseType` takes
       one field above, and the two now say the same kind of thing while the
       outline is empty rather than one hedging and one asserting. */
    return { key: null, label: 'Not yet — add content', external: 0 };
  }
  const ext = objs.filter(o => EXTERNAL_SOURCE_KINDS.has(o.sourceKind));
  if (!ext.length) { return { key: 'internal', label: 'Internal', external: 0 }; }
  return { key: 'external', label: 'External integration', external: ext.length };
}


/* =============================================================================
   State
   ============================================================================= */

const state = {
  /* NO `ui` AND NO `v2view` (owner call 2026-09-28 — the V2 shell is removed).
     They named which of two shells was drawing and where you were inside the
     two-panel one; there is one shell now, and `state.view` is the only
     "where am I" this record carries. */
  /* No `tab` here either (owner call 2026-09-09). This shell has ONE surface —
     the outline and its pane — and Settings and Assignments are the outline's
     own icon tiles, opening `SIDE_PANELS`. A top strip offering the same two
     destinations was the same navigation drawn twice. `?tab=` still resolves; it
     opens the panel instead of switching a tab. */
  view: 'info',            // 'info' | 'material' | 'lo:<id>' | 'settings'
  /* 🚩 HAS THE ADMIN ACTUALLY BEEN TO STEP 3 (owner-reported 2026-10-05: *"why
     is publish settings by default on completed state when i land on course
     builder"*).
     -------------------------------------------------------------------------
     Step 3's tick was `!settingsErrorKeys().length` — *nothing is wrong* — which
     on a form of DEFAULTS is a claim about work nobody did. Steps 1 and 2 can
     use the absence of errors because what they are reporting is observable and
     the admin produced it: a course that has a name and a thumbnail got them
     typed, a course with content had content added. Settings arrive already
     filled, so "no errors" there is the starting state, not an achievement —
     and ticking it is the same mistake as the red dot the 2026-10-04 call
     removed, in the opposite direction: the interface telling an admin something
     about a page they have never opened. */
  settingsSeen: false,
  /* Keys the admin has edited this session — see `shownError`. A Set rather than
     a flag per field: the question is only ever "has this one been touched", and
     every handler that writes a key can answer it in one line. */
  touched: new Set(),
  /* Which way the preview video is being given — `'upload'` or `'url'` (owner
     call 2026-10-05). Presentation, not record: what is SAVED is `previewUrl`
     either way, and a course reopened later shows its player without caring
     which door the URL came through. */
  previewMode: 'upload',
  /* What is in the URL box before Add is pressed. Separate from `previewUrl` so
     a half-typed address is never the course's trailer. */
  previewDraft: '',
  /* The URL box's own message — malformed, or not a video. Not a `state.errors`
     key: it is about the DRAFT, clears the moment Add succeeds, and must never
     reach the publish gate or the banner, neither of which knows about a text
     box that is not a field. */
  previewUrlError: '',
  /* Which section a new item should land in, when the answer is not derivable
     from a selected object. Sections stopped being selectable (owner call
     2026-09-08) and `state.view` was where "the section you are looking at"
     used to live — `insertionPoint()` read it. This is that fact, kept
     separately, because it is about where the NEXT thing goes rather than about
     what is on screen. */
  activeSectionId: null,
  settingsTab: 'classification',
  dirty: false,
  savedAt: null,
  /* The save log. L13 makes every save a version, so `persist()` appends here —
     see `recordVersion()`. Seeded history is merged in by `loadCourse()`. */
  versions: null,
  errors: {},
  /* Errors are computed continuously but only *shown* once the admin has asked to
     publish. A form that turns red before it has been filled in is scolding
     someone for not having finished yet. Once true it stays true, so fixing a
     field clears its own error live rather than on the next submit. */
  showErrors: false,
  errAlertExpanded: false,

  /* Course Overview (Figma 162-14724) */
  title: '',
  description: '',            // short — the catalogue line
  fullDescription: '',        // the RTE body
  /* The hero slot takes an image OR a short preview video — the trailer a learner
     watches before deciding. `thumbKind` is what tells `CRS-04` which to render;
     without it the learner page would have to sniff the URL, and a blob URL says
     nothing about its contents. */
  thumbUrl: null,
  thumbName: null,
  thumbKind: null,          // 'image' | 'video' — the hero's kind, derived on set
  /* TWO SLOTS, not one (owner call 2026-09-09: *"user should be able to upload
     both thumbnail and the preview video as well where thumbnail is
     mandatory"*). The tile used to take either file into `thumbUrl`, so an
     admin who added a trailer LOST the still — and the still is what the
     catalogue grid, search results and every list row render, where a video
     cannot play. The image is now the record's, required; the video is an
     extra the learner's page plays over it. */
  previewUrl: null,
  previewName: null,

  /* Course Details is the one every course has. Beyond it an admin may add up to
     three of their own — "Requirements", "Who is this for", "What you will learn" —
     because the shape of a course description is not the same for a compliance
     module and a craft skill. Capped so the learner page stays a page rather than a
     document: past four blocks nobody reads to the bottom. */
  extraSections: [],        // [{ id, title, html }]

  /* **What you'll learn** — the ticked list on the course page, from the LXP
     prototype (owner call 2026-09-02). A real array rather than another prose
     block, because the design renders one tick per line in two columns and prose
     cannot be counted or laid out that way.

     🚩 §12.62: no column for it. `course` in `schema.sql` has `description` and
     nothing that holds a list of outcomes. */
  outcomes: [],             // ['Write interview questions that…', …]

  /* Assigned segments, by id. A segment owns its own headcount, so the course holds
     a reference — copying the count in would make it stale the day someone joins the
     team the segment describes. */
  segments: [],
  skills: [],                 // [{ id, name, level }] · level 1-4, see DOM-127
  /* A SECOND taxonomy beside skills, not a grouping of them and not a rename —
     owner call 2026-09-02, two segmented tabs, search and add in each. Same
     record shape, so `DOM-127` renders both without knowing which it holds.
     🚩 §12.50: no competency entity exists in the schema or the sitemap. */
  competencies: [],           // [{ id, name, level }]
  topics: [],                 // Linked Tags/Topics

  /* Course Material (Figma 164-16977) — supplementary files, CSV row 60. Named
     "Training Material" until 2026-08-27; the `material` key is unchanged. */
  materials: [],              // [{ id, name, sizeBytes, ext }]

  /* Course outline — the two-level tree. */
  outline: [],                // [{ kind:'section'|'object', … }]

  /* Settings, keyed to the CSV */
  code: '',
  folderId: null,             // row 4 · Category — the FIRST of `folderIds`
  /* THE REST OF THEM. `GLB-23`'s multi variant sets several (owner call
     2026-09-30); `folderId` stays as the first, because the Category column, the
     folder filter and its counts, `GLB-30`'s cards and `DOM-92` all ask a course
     which ONE category it is in. Exactly the arrangement `DOM-78` settled on for
     objects — §12.108 — and the same 🚩: nothing outside this panel reads the
     rest yet. */
  folderIds: [],
  difficultyLevel: null,      // row 7
  /* Row 9. No longer EDITABLE — the field came off Classification 2026-09-02 —
     but still loaded, held and saved: `_courses.seed.js` and the outline seed
     carry values, `CRS-01` renders a Learning Objective column from them, and
     `learning-objects.js` passes the key through. Dropping it from state would
     silently erase the value from every record on its next save.
     🚩 §12.48 — whether the column and the data follow the field is its own call. */
  learningObjective: null,
  versionNo: 1,               // row 10
  /* Rows 12-14. **Content variants, not translations of the record**: a course
     listed in Hindi has Hindi content, it is not this course machine-translated.
     Nothing derives this — there is deliberately no auto-detection from an
     uploaded file, because a file's audio track is not a claim the course is
     maintained in that language. Blank by default, per the language spec. */
  availableLanguages: [],
  /* Row 11. Dependent on the field above: with one available language that one IS
     the default, with several the author picks which one a learner falls back to
     when the course has nothing in theirs. */
  defaultLanguage: 'English',
  durationMinutes: null,      // row 15
  /* FORMAL CPD/CEU CREDITS awarded for finishing (owner call 2026-10-13: *"add a
     field with course credits to this section which is a non mandatory number
     field like Enrolment Validity"*).
     -------------------------------------------------------------------------
     TYPED, NOT SUMMED, and that is the whole reason it sits beside Estimated
     Training Duration rather than anywhere else. `learning_object.credits`
     already exists in the schema — *Formal CPD/CEU credits awarded on
     completion* — so the obvious build is to add up the course's items, and it
     would be wrong for the same reason the duration is not added up: a credit is
     awarded by an accrediting body for a course as a whole, against a syllabus
     they approved, and it is not the arithmetic sum of its parts. An admin
     entering what the certificate actually says is the only version of this that
     can be put in front of an auditor.

     `REAL` in the schema, so HALF credits are legitimate and the input steps by
     0.5 — a one-hour CPD activity is routinely 1.0 and a short one 0.5, and an
     integer-only box would make those unenterable.

     🚩 NOTHING READS IT. There is no `course.credits` column (§12.183), the
     certificate does not print it, and no report totals it. Optional, so an
     empty one is the normal state rather than a gap. */
  credits: null,
  /* Row 16 — AN ABSOLUTE WINDOW, not a number of days (owner call 2026-10-13:
     *"Course Validity to have date range picker"*, confirmed as *absolute
     window, replaces days*).
     -------------------------------------------------------------------------
     `courseValidityDays` was a RELATIVE, per-learner count: access expired N
     days after each learner enrolled, so the course had as many end dates as it
     had enrolments and none of them was a date anybody could read off the
     record. These two are the same calendar dates for everybody — *this course
     is open from 1 Nov 2026 to 31 Oct 2027* — which is the question an admin
     running a campaign, a licence term or a policy year is actually asking.

     `to` is OPTIONAL and empty means it never expires, which closes §12.174:
     the course could not express unlimited access at all between 2026-10-05 and
     today, because the one field that might have said so had been made required
     and a blank box cannot mean both *unlimited* and *not answered yet*. A pair
     can: the FROM carries the required answer, and the TO carries the choice.

     🚩 `enrollmentValidityDays` STAYS A NUMBER OF DAYS and is untouched. It is
     relative by nature — how long a learner has to finish, counted from their
     own enrolment — and it is the one field in this group a date could not
     express without turning every enrolment into its own deadline. The two were
     confusable while both were "N days"; they are not confusable now. */
  courseValidityFrom: null,   // 'YYYY-MM-DD'
  courseValidityTo: null,     // 'YYYY-MM-DD' · null = never expires
  enrollmentValidityDays: null, // row 17
  cost: null, currency: 'INR',  // row 19
  provider: '',               // row 20
  selfEnroll: 0,              // row 22
  mandatoryAssignment: 0,     // row 23
  /* Does enrolling need approving at all — the toggle (owner call 2026-09-29).
     Split from `enrollmentApprovals`, which used to carry both answers in one
     select: `'none'` meant "no approval" and every other value meant "yes, by
     this chain". One control asking two questions is why turning approvals OFF
     and choosing a chain were the same gesture. */
  enrollmentApprovalRequired: 0,
  /* WHICH chain, and only consulted when the toggle is on. `'global_chain'` is
     the default because the whole point of the second control is to say *not the
     global one* — so the state it opens in has to be the global one. */
  enrollmentApprovals: 'global_chain',  // row 25
  completionApprovals: 'none',  // row 26
  /* Courses that must be COMPLETED before this one can be enrolled in
     (owner call 2026-09-29). Ids, not records — the titles are read from the
     catalogue at render time, so a renamed course does not keep its old name
     here. AND only: every one of them, no "any of". */
  prerequisiteCourseIds: [],
  sequencing: SEQUENCING[0][0],   // row 37 — the first option IS the default
  completionRule: 'all_items', // row 40
  /* WHICH items, when the rule is `specific_items` (owner call 2026-09-30).
     Outline node ids, not library ids: the rule is about this course's copy of a
     thing, and the same object can sit in two courses with different rules. */
  completionItems: [],
  completionThreshold: 80,
  /* Whether a learner can still open the material after completing the course.
     Off by default, per the settings sheet. BEHAVIOUR, not display: the learner
     experiences it and it is not a field on the course card, so `CRS-04` renders
     nothing for it. */
  accessRetention: 0,
  /* ON by default (owner call 2026-09-29). Letting a learner take a course again
     is the permissive answer and the common one; an admin who needs to stop it
     turns it off deliberately, rather than every course starting closed and
     nobody noticing until someone asks to re-take. */
  retakeAllowed: 1,           // row 41
  /* Row 42, a NUMBER OF MONTHS now — see `recurrenceLabel`. `null` is *does not
     recur*, which is what an empty box means and what a new course starts as. */
  recurrenceMonths: null,
  maxAttempts: 3,             // row 43
  /* Does finishing this course require the learner to acknowledge something —
     and the words they are acknowledging (owner call 2026-09-29). Two keys
     because the statement outlives the toggle: turning it off and on again
     should not make the admin retype a compliance sentence. */
  acknowledgementRequired: 0,
  acknowledgementStatement: '',
  scoreCalculation: 'average_all', // row 47
  evaluatorRole: 'instructor',     // row 48
  passingScore: 70,           // row 50
  attemptLimitPerAssessment: 2, // row 51
  certificateEnabled: 0,      // row 54
  certificateTemplate: 'default',
  certificateValidityMonths: null, // row 55
  surveyEnabled: 0,           // row 56
  surveyTemplate: 'default',
  courseRating: 1,            // row 57
  catalogVisibility: 'hidden',
  recompletionScope: 'new_enrollees',
  skillGapAutoEnroll: 0,
  /* THE TENANT'S OWN FIELDS (owner call 2026-10-13: *"custom field to be added —
     keep this as last section, this is basically a dropdown of some custom
     parameters which user can select and they get added as text field and user
     can add details to each field"*).
     -------------------------------------------------------------------------
     `[{ key, value }]`, in the order the admin added them — a LIST and not a map,
     because the order is theirs and a map would lose it. The key names a
     parameter from the tenant's global list (`CUSTOM_PARAMETERS`); the value is
     free text the admin types.

     A parameter the course does not carry has no entry here at all, rather than
     an entry with an empty value. That is what makes *which fields does this
     course use* and *what is in them* two separate facts: removing a field
     removes the row, and a row that is present with a blank value means the
     admin added the field and has not filled it in yet. */
  customFields: [],
  status: 'draft',            // row 68
};

const inherited = key => {
  const d = TIER_DEFAULTS[key];
  return d ? state[key] === d.value : true;
};

/* 🚩 `syncCoursePending()` RIDES HERE (2026-10-26), exactly as it does in
   `lo-authoring-panel.js`'s own `touch`. Every edit to the record already goes
   through this function — it is the dirty marker — so it is the one place that
   cannot be forgotten by a new field. It patches; it never renders. */
function touch() { state.dirty = true; state.savedAt = null; renderFoot(); syncCoursePending(); }

/* Flatten the two-level tree. Used by the derived course type, the counts and
   every lookup — the tree is the storage shape, this is the reading shape. */
function allObjects() {
  const out = [];
  state.outline.forEach(n => {
    if (n.kind !== 'section') { out.push(n); }
    else { (n.items || []).forEach(o => out.push(o)); }
  });
  return out;
}

/**
 * An outline node holds a REFERENCE, not a record. Resolving late — at render —
 * rather than copying at load is what makes an edit from `OBJ-01`, another tab or
 * this page's own panel show up everywhere at once.
 *
 * A reference whose object has been deleted resolves to a missing placeholder
 * rather than disappearing, so a broken course is visible instead of quietly
 * shorter than it was.
 */
function resolve(node) {
  if (!node || node.kind === 'section') { return node; }
  if (!node.ref) { return node; }        // created this session, not yet stored

  /* `itemType` is `course_item.item_type`'s own vocabulary — object, assessment or
     ilt_session — and it decides which repository the reference resolves against.
     Without it an assessment id was looked up in the object store, found nothing,
     and rendered as a missing row. */
  const type = node.itemType || 'object';

  /* Fields that belong to the item's PLACE in this course, not to the object in
     the library. They live on the node and have to survive resolution — dropping
     them here is why unticking Required did nothing: the flag was written to the
     node and then overwritten by the library record on the next render.
     -------------------------------------------------------------------------
     `node.overrides` is the same idea taken to the object's own content (owner
     call 2026-09-08). An object added to a course arrives showing the library's
     values and can then be edited to make it relevant to THIS course, without
     writing back — so the editor stores the changed fields here and this merge
     puts them over the library record.

     LAST in the assign, deliberately: the override is the more specific value
     and has to win. And only the keys that actually differ are stored, so a
     later fix to the shared object still reaches every course that has not
     overridden that particular field. */
  const own = Object.assign({ isRequired: node.isRequired, itemType: type },
                            node.overrides || {});

  if (type === 'assessment') {
    /* THROUGH THE STORE (2026-09-30), not the raw seed. `GLB-?` is what every
       other page reads assessments from, and this page was going round it — so
       an assessment edited anywhere (including, since today, in this very pane)
       still showed the seed's title and the seed's questions here. `get` falls
       back to the seed when nothing has been saved, so this is the same answer
       plus the edits. */
    const a = (window.LMSAssessmentStore && LMSAssessmentStore.get(node.ref))
           || (window.LMS_ASSESSMENT_SEED || []).find(x => x.id === node.ref);
    if (a) {
      return Object.assign({
        kind: 'object', id: node.ref, ref: node.ref,
        title: a.title, objectType: 'assessment', status: a.status,
        durationMinutes: a.timeLimitMinutes,
        skills: (a.verifiedSkills || []).map(s => s.name),
        descriptionHtml: a.description ? `<p>${a.description}</p>` : '',
        assessment: a,
      }, own);
    }
    return missingNode(node.ref, 'assessment', 'Assessment no longer in the library');
  }

  /* ILT resolves against the EVENT list. Its "duration" is its first session's —
     an event has none of its own, and the outline's row wants something truthful
     rather than blank. */
  if (type === 'ilt') {
    const ev = (window.LMS_ILT_EVENTS || []).find(x => x.id === node.ref);
    if (ev) {
      const list = (window.LMS_ILT_SESSIONS || []).filter(x => x.eventId === ev.id);
      const first = list.map(x => x.startAt).filter(Boolean).sort()[0] || null;
      const s0 = list.find(x => x.startAt && x.endAt);
      const mins = s0 ? Math.round((new Date(s0.endAt) - new Date(s0.startAt)) / 60000) : null;
      return Object.assign({
        kind: 'object', id: node.ref, ref: node.ref,
        title: ev.name, objectType: 'ilt', status: list.length ? 'published' : 'draft',
        durationMinutes: mins,
        skills: [...new Set(list.flatMap(x => (x.skills || []).map(sk => sk.name)))],
        descriptionHtml: ev.description ? `<p>${ev.description}</p>` : '',
        ilt: { event: ev, sessions: list, firstStart: first },
      }, own);
    }
    return Object.assign(missingNode(node.ref, 'ilt', 'ILT event no longer in the module'), own);
  }

  /* 🚩 THE PINNED VERSION SITS BETWEEN THE LIBRARY RECORD AND THE OVERRIDES
     (owner call 2026-10-27) — `versionFields` is the object as it was at the
     version THIS placement is on, and it is empty for a placement that is on
     the library's current one, which is every placement in every course that
     has not been left behind. See the version block beside `PLACEMENT_TRACKED`
     for the whole model.
     THE ORDER IS THE PRECEDENCE: library record, then the pinned version's
     values over it, then this course's own overrides over those. A course that
     has overridden a field keeps its value through a version update, which is
     the same rule the override already follows against a library edit. */
  const rec = LMSObjectStore.get(node.ref);
  if (rec) {
    return Object.assign({}, rec, versionFields(node.ref, effectiveVersion(node)) || {},
                         { kind: 'object', id: node.ref, ref: node.ref }, own);
  }
  return Object.assign(missingNode(node.ref, 'object', 'Object no longer in the repository'), own);
}

/* A dangling reference is shown, not hidden — a course quietly shorter than it
   was is worse than one that says which item is gone. */
const missingNode = (ref, itemType, title) => ({
  kind: 'object', id: ref, ref, itemType, missing: true, title,
  objectType: 'document', status: 'draft', skills: [],
});

/** The outline as the panel and the pane want it: sections, with records inside. */
function resolvedOutline() {
  return state.outline.map(n => n.kind === 'section'
    ? Object.assign({}, n, { items: (n.items || []).map(resolve) })
    : resolve(n));
}
const findObject = id => {
  const node = allObjects().find(o => (o.ref || o.id) === id);
  return node ? resolve(node) : null;
};
const findSection = id => state.outline.find(n => n.kind === 'section' && n.id === id) || null;
/* The RAW node, not the resolved row. `findObject` merges the library record and
   this placement's overrides into a new object, which is right for rendering and
   wrong for writing: an ILT created here keeps its whole record on the node, and
   an edit has to land on the node itself. */
const findNode = id => allObjects().find(o => (o.ref || o.id) === id) || null;


/* =============================================================================
   Outline mutation — one place, so drag, add and delete cannot disagree
   ============================================================================= */

/** Remove a node from wherever it lives. Returns it, or null. */
function detach(id) {
  const rootAt = state.outline.findIndex(n => n.id === id);
  if (rootAt !== -1) { return state.outline.splice(rootAt, 1)[0]; }
  for (const sec of state.outline) {
    if (sec.kind !== 'section') { continue; }
    const at = (sec.items || []).findIndex(o => o.id === id);
    if (at !== -1) { return sec.items.splice(at, 1)[0]; }
  }
  return null;
}

/**
 * The single move primitive. `sectionId` null means the root.
 *
 * The index is computed against the list as it looked BEFORE the node was
 * detached, so moving an item *down* inside its own list has to lose one — the
 * classic off-by-one that makes "drag down one place" do nothing.
 */
function moveNode({ id, sectionId, index }) {
  const before = locate(id);
  const node = detach(id);
  if (!node) { return; }

  let at = index;
  if (before && before.sectionId === (sectionId || null) && before.index < index) { at -= 1; }

  if (sectionId) {
    const sec = findSection(sectionId);
    if (!sec) { state.outline.push(node); return; }   // section vanished mid-drag
    sec.items = sec.items || [];
    sec.items.splice(Math.max(0, Math.min(at, sec.items.length)), 0, node);
    /* Dropping into a collapsed section would hide the thing that just moved,
       which reads as "the drop failed". */
    sec.collapsed = false;
  } else {
    state.outline.splice(Math.max(0, Math.min(at, state.outline.length)), 0, node);
  }
  touch();
  /* The panel has to redraw: `touch()` only marks the record dirty, and a move
     that mutates the array without repainting reads as a drop that failed. */
  LMSStructurePanel.render();
  /* The derived course type can change with the move — an ILT session leaving the
     course flips Blended back to E-learning. */
  /* The derived course type can change with the move, and it is printed on the
     settings page — repaint the panel if that is what is open. */
  renderSidePanel();
}

function locate(id) {
  const rootAt = state.outline.findIndex(n => n.id === id);
  if (rootAt !== -1) { return { sectionId: null, index: rootAt }; }
  for (const sec of state.outline) {
    if (sec.kind !== 'section') { continue; }
    const at = (sec.items || []).findIndex(o => o.id === id);
    if (at !== -1) { return { sectionId: sec.id, index: at }; }
  }
  return null;
}

/* A new section starts ungated — `unlockOnPrevious: 0` stated rather than left
   undefined, so the value is always a number and the toggle never has to treat
   "absent" as a third state. */
/* =============================================================================
   Build with AI — `GLB-27` provider for course structure
   -----------------------------------------------------------------------------
   Scenario two. The agent reads the course and proposes a whole STRUCTURE:
   sections, the objects inside them, and an assessment to close with. The admin
   ticks what they want and confirms; everything ticked is built.

   Same honesty as the question drafter, and the same reason (§12.3): this is not
   a language model. It is a skill match over the object library plus a shaping
   rule, and the panel says so. **Nothing is invented** — every object and
   assessment proposed is a real published record with an id, which is the answer
   to the one thing I would not fake: an agent that offers content the library
   does not have produces a course that cannot be built.

   The shaping rule, stated because it IS the design decision:
     · one section per skill the course develops, holding that skill's objects,
       shortest first — so a learner meets the cheap material before the long
       material within a topic;
     · a final "Check" section holding a published assessment that verifies one
       of those skills, if one exists;
     · objects already in the course are excluded, and so is anything unpublished
       (an unpublished object in a published course is a hole the learner walks
       into — `DOM-100`'s own rule).
   ============================================================================= */

/* What the course says it is about. Skills first because they are structured;
   the description second, matched against the taxonomy so free prose still finds
   a skill. Both, because an admin who has written a description has usually not
   yet mapped every skill it implies. */
function aiCourseSkills() {
  const mapped = (state.skills || []).map(sk => sk.name || sk).filter(Boolean);
  const prose = [state.title, state.description].filter(Boolean).join(' ').toLowerCase();
  const fromProse = (window.LMS_SKILL_TAXONOMY || [])
    .filter(sk => prose && prose.indexOf(sk.name.toLowerCase()) >= 0)
    .map(sk => sk.name);
  const seen = new Set();
  return mapped.concat(fromProse).filter(n => {
    const k = n.toLowerCase();
    if (seen.has(k)) { return false; }
    seen.add(k);
    return true;
  });
}

/* Ids already in the outline, at any depth — the same set `existingIds` builds
   for the picker, reused so the agent and the picker cannot disagree about what
   "already in this course" means. */
function aiCourseHas() {
  const has = new Set();
  (state.outline || []).forEach(n => {
    if (n.kind === 'section') { (n.items || []).forEach(c => has.add(c.ref || c.id)); }
    else { has.add(n.ref || n.id); }
  });
  return has;
}

function aiPlanStructure(prompt) {
  const skills = aiCourseSkills();
  const has = aiCourseHas();

  if (!skills.length) {
    /* TWO DIFFERENT SITUATIONS WEAR THE SAME SYMPTOM, and they are not the same
       question. A course with content but no skill mapped is a gap the admin has
       to close — the agent has read something and cannot proceed, and says so. A
       course with NOTHING in it is not a gap: it is the first second of *Create
       with AI*, and an agent that opens a blank builder by reporting what it is
       missing has answered a question nobody asked. The chips are the same three
       either way, because those are the three subjects the library can furnish
       end to end (`AI_SUBJECTS`); only the framing changes. */
    const blank = !(state.outline || []).length && !String(state.title || '').trim();
    return blank ? {
      agentName: 'Course Architect', thinkingMs: 1200,
      steps: ['Reading the library', 'Counting what is published and taggable'],
      blocks: [
        { kind: 'text', text: 'Let us build one. What should this course be about?' },
        { kind: 'note', text: 'Name a subject and I will pull everything the library already holds on it — objects, the workshop, the assessment — and draft the course around them.' },
        { kind: 'suggestions', chips: AI_SUBJECTS.map(s => s.chip) },
      ],
    } : {
      agentName: 'Course Architect', thinkingMs: 1500,
      steps: ['Reading the course', 'Looking for a subject to build from'],
      blocks: [
        { kind: 'text', text: 'I need to know what this course is about before I can propose a structure.' },
        { kind: 'note', text: 'Write a description or map a skill on Course overview and I will read it — or name the subject here.' },
        { kind: 'suggestions', chips: AI_SUBJECTS.map(s => s.chip) },
      ],
    };
  }

  const objects = (window.LMSObjectStore ? LMSObjectStore.all() : [])
    .filter(o => o.status === 'published' && !has.has(o.id));

  /* One section per skill that actually has material. A skill with nothing to
     put in it is not a section — it is a gap, and it is reported as one below
     rather than becoming an empty container nobody notices. */
  const sections = [];
  const empty = [];
  skills.forEach(skill => {
    const key = skill.toLowerCase();
    const mine = objects
      .filter(o => (o.skills || []).some(sk => String(sk).toLowerCase() === key))
      .sort((a, b) => (a.durationMinutes || 0) - (b.durationMinutes || 0))
      .slice(0, 4);
    if (mine.length) { sections.push({ title: skill, objects: mine }); }
    else { empty.push(skill); }
  });

  if (!sections.length) {
    return {
      agentName: 'Course Architect', thinkingMs: 2200,
      steps: ['Reading the skills this course develops', 'Searching the library for published material'],
      blocks: [
        { kind: 'text', text: `Nothing published in the library covers ${skills.join(' or ')}.` },
        { kind: 'note', text: 'I only propose objects that exist and are published — an unpublished object in a published course is a hole the learner walks into. Add the material first, or pick a different subject.' },
      ],
    };
  }

  /* A published assessment that verifies one of these skills closes the course.
     `verifiedSkills` is `{name, level}` on the record — the same shape
     `ASM-02.B` writes (§12.71). */
  const asm = (window.LMS_ASSESSMENT_SEED || []).find(a =>
    a.status === 'published' && !has.has(a.id) &&
    (a.verifiedSkills || []).some(v => skills.some(sk => sk.toLowerCase() === String(v.name || v).toLowerCase())));

  const items = [];
  sections.forEach((sec, si) => {
    items.push({ id: 'sec:' + si, label: sec.title, group: true,
                 sub: `${sec.objects.length} ${sec.objects.length === 1 ? 'item' : 'items'}`,
                 meta: 'Section', _sec: { index: si, title: sec.title } });
    sec.objects.forEach(o => {
      items.push({ id: `obj:${si}:${o.id}`, label: o.title, indent: true,
                   sub: LMSLoPreview.TYPE_LABEL[o.objectType] || o.objectType,
                   meta: LMSLoPreview.durationLabel(o.durationMinutes),
                   _obj: { section: si, id: o.id } });
    });
  });
  if (asm) {
    const si = sections.length;
    items.push({ id: 'sec:' + si, label: 'Check', group: true, sub: '1 item', meta: 'Section',
                 _sec: { index: si, title: 'Check' } });
    items.push({ id: `asm:${si}:${asm.id}`, label: asm.title, indent: true,
                 sub: 'Assessment · verifies on pass',
                 meta: `${(asm.items || []).filter(i => i.kind === 'question').length} questions`,
                 _asm: { section: si, id: asm.id } });
  }

  const objCount = items.filter(i => i._obj).length;
  const blocks = [
    { kind: 'text', text: `Reading this course: ${skills.join(' · ')}. `
        + `${sections.length + (asm ? 1 : 0)} sections, ${objCount} objects`
        + `${asm ? ' and one assessment' : ''}, all already published in the library.` },
    { kind: 'picks', title: 'Proposed structure', items,
      confirmLabel: 'Add to course', cancelLabel: 'Not now', doneLabel: 'Added',
      onAccept: (ids, chosen) => aiAcceptStructure(chosen) },
  ];
  if (empty.length) {
    blocks.push({ kind: 'note', text: `Nothing published covers ${empty.join(' or ')} — no section for `
      + `${empty.length === 1 ? 'it' : 'them'}. That is a gap in the library, not in the plan.` });
  }
  blocks.push({ kind: 'note', text: 'Every object and assessment here is a real published record. Ordering inside a section is shortest first; move anything after it lands.' });

  return {
    agentName: 'Course Architect',
    thinkingMs: 3600,
    steps: [
      'Reading the skills this course develops',
      'Finding published objects that cover them',
      'Ordering them shortest-first within each section',
      asm ? 'Adding an assessment that verifies one of the skills' : 'Checking for an assessment to close with',
    ],
    blocks,
  };
}

/* Builds what was ticked. Sections first so a child has somewhere to land, and a
   child whose section was UNTICKED goes to the root rather than being dropped —
   unticking "Check" while keeping the assessment is a legible request, and
   silently discarding it would be the panel overruling the admin. */
function aiAcceptStructure(chosen) {
  const madeSections = {};
  const added = [];

  chosen.filter(c => c._sec).forEach(c => {
    const sec = { kind: 'section', id: uid('sec'), title: c._sec.title,
                  collapsed: false, unlockOnPrevious: 0, description: '', items: [] };
    state.outline.push(sec);
    madeSections[c._sec.index] = sec;
    added.push(sec.id);
  });

  chosen.filter(c => c._obj || c._asm).forEach(c => {
    const spec = c._obj || c._asm;
    const node = { kind: 'object', ref: spec.id, id: spec.id,
                   itemType: c._asm ? 'assessment' : 'object' };
    const sec = madeSections[spec.section];
    if (sec) { sec.items.push(node); } else { state.outline.push(node); }
    added.push(node.id);
  });

  if (!added.length) { return; }
  touch();
  renderAll();
  const secs = chosen.filter(c => c._sec).length;
  const kids = added.length - secs;
  LMSToast.success(
    `${secs} ${secs === 1 ? 'section' : 'sections'} and ${kids} ${kids === 1 ? 'item' : 'items'} added.`);
}

/* =============================================================================
   THE GUIDED "CREATE WITH AI" FLOW  ·  `GLB-27` provider  (owner call 2026-09-28)
   -----------------------------------------------------------------------------
   *"Seed one full perfect Create-with-AI flow which asks which course to create,
   some follow-up questions … after the questions the AI fetches all related
   seeded learning objects including LO, assessments and ILTs, and once I confirm
   it fills all the course overview details, course content structure and creates
   the course. This will be for demo purposes where I can show one clear flow."*

   ONE CONVERSATION, FOUR TURNS, NOTHING TYPED. Every answer is a chip, so the
   flow runs the same way every time it is shown — which is the whole point of a
   demo script. The turns are:

     1  what is this course about?      → three subjects
     2  who is it for?                  → three depths
     3  what should it include?         → three shapes
     4  here is everything I found      → one tickable list, then it builds

   WHY A SEPARATE PROVIDER from `crs-structure`. That one answers *propose a
   structure for the course I am looking at* — it reads the skills already on the
   record. This one runs when there is no course yet, which is the case the Add
   menu's **Create with AI** lands in, and it has to ask before it can read
   anything. Registered FIRST so it wins the subject chips; it returns `null` for
   anything outside its script, which hands the turn straight back.

   EVERYTHING IT "FETCHES" IS REAL. The objects come from `GLB-17`, the assessment
   from `GLB-21`'s seed and the ILT from `LMS_ILT_EVENTS` — filtered to published
   records that carry the subject's skill, the same rule `aiPlanStructure` uses.
   Nothing is invented for the demo: if the library had nothing, the flow would
   say so rather than show a list that cannot be built.

   🚩 THE COPY IS WRITTEN, not derived. A course's name, catalogue line, body and
   objectives are editorial, and an agent that generated them from a skill name
   would produce the kind of sentence this product's own register avoids. Three
   subjects, three sets of words, stated here — see §12.117 for what it would take
   to make this real.
   ========================================================================== */

/* The three the library can actually furnish. Each names the SKILL to search by
   — a skill is the join between a course, an object, an assessment and an ILT in
   this product, which is why the flow is built on it rather than on a keyword. */
const AI_SUBJECTS = [
  {
    chip: 'Structure for AML & KYC',
    skill: 'AML & KYC',
    title: 'AML & KYC Essentials',
    lead: 'What to look for, what to ask, and when to escalate.',
    body: 'Anti-money-laundering is the control every customer-facing role touches. '
        + 'This course covers the red flags you are expected to notice, the checks that sit behind '
        + 'onboarding a customer, and the reporting route when something does not add up.',
    outcomes: [
      'Recognise the structuring and layering patterns that most often appear in live accounts',
      'Complete a customer due-diligence check and say what makes a case enhanced',
      'Escalate a suspicion through the right route, without tipping off',
    ],
    level: 'intermediate',
  },
  {
    chip: 'Build a course on cash handling',
    skill: 'Cash Handling Procedures',
    title: 'Cash Handling for Branch Teams',
    lead: 'The counts, the controls and the shortfall procedure.',
    body: 'Everything a branch hire needs before their first shift on the counter: dual control, '
        + 'the end-of-day reconciliation, and what to do the moment a till does not balance.',
    outcomes: [
      'Open and close a cash room under dual control',
      'Run an end-of-day reconciliation and account for a difference',
      'Escalate a shortfall the same day, in writing',
    ],
    level: 'beginner',
  },
  {
    chip: 'Something on data privacy',
    skill: 'Data Privacy & Protection',
    title: 'Data Privacy & Protection',
    lead: 'Personal data, lawful basis and the 72-hour clock.',
    body: 'What counts as personal data, the basis you need before you process it, and the '
        + 'reporting clock that starts the moment a breach is discovered.',
    outcomes: [
      'Identify personal and special-category data in the systems you use',
      'Name the lawful basis for a processing activity and where it is recorded',
      'Report a suspected breach inside the window the regulation allows',
    ],
    level: 'intermediate',
  },
];

/* Step 2 and step 3. `take` is how many objects the depth asks for — the demo's
   one real variable, so choosing differently visibly changes the result. */
const AI_DEPTHS = [
  { chip: 'New joiners — the essentials', take: 2, note: 'shortest first, nothing optional' },
  { chip: 'Practitioners — the full programme', take: 4, note: 'everything published on the subject' },
  { chip: 'An annual refresher', take: 2, note: 'the two that change most often' },
];
const AI_SHAPES = [
  { chip: 'Include the workshop and a final assessment', ilt: true, asm: true },
  { chip: 'Self-paced only', ilt: false, asm: true },
  { chip: 'Add the live workshop too', ilt: true, asm: false },
];

/* Where the flow is between turns. Module-level rather than passed through the
   panel, because `GLB-27` hands a provider nothing but the prompt — which is the
   right boundary: the panel should not be learning what step of whose flow it is
   in. Cleared when the flow completes or a new subject is picked. */
let aiFlow = null;

const aiFind = (list, prompt) => list.find(x => x.chip.toLowerCase() === String(prompt).trim().toLowerCase());

/** Published ILT events whose sessions verify `skill`. The event carries no
    skills of its own — a session does (`_ilt.seed.js`), because the thing a
    learner sits and is credited for is the session. */
function aiIltsFor(skill) {
  const key = skill.toLowerCase();
  const sessions = (window.LMS_ILT_SESSIONS || []).filter(s =>
    (s.skills || []).some(v => String(v.name || v).toLowerCase() === key));
  const ids = new Set(sessions.map(s => s.eventId));
  return (window.LMS_ILT_EVENTS || []).filter(e => ids.has(e.id));
}

/** Everything in the library that covers this subject, in the order it will be
    offered: objects shortest-first, then the workshop, then the assessment. */
function aiCatalogueFor(subject, depth, shape) {
  const key = subject.skill.toLowerCase();
  const objects = (window.LMSObjectStore ? LMSObjectStore.all() : [])
    .filter(o => o.status === 'published'
              && (o.skills || []).some(sk => String(sk).toLowerCase() === key))
    .sort((a, b) => (a.durationMinutes || 0) - (b.durationMinutes || 0))
    .slice(0, depth.take);
  const ilt = shape.ilt ? aiIltsFor(subject.skill)[0] || null : null;
  const asm = shape.asm
    ? (window.LMS_ASSESSMENT_SEED || []).find(a => a.status === 'published'
        && (a.verifiedSkills || []).some(v => String(v.name || v).toLowerCase() === key)) || null
    : null;
  return { objects, ilt, asm };
}

function aiPlanCreate(prompt) {
  const subject = aiFind(AI_SUBJECTS, prompt);

  /* ---- Turn 1 → ask who it is for ------------------------------------- */
  if (subject) {
    aiFlow = { subject };
    return {
      agentName: 'Course Architect', thinkingMs: 1400,
      steps: [`Looking up “${subject.skill}” in the skill taxonomy`,
              'Counting what the library holds on it'],
      blocks: [
        { kind: 'text', text: `“${subject.skill}” is in the taxonomy and the library has material on it. `
            + 'Who is this course for? It changes how much I pull in.' },
        { kind: 'suggestions', chips: AI_DEPTHS.map(d => d.chip) },
      ],
    };
  }

  const depth = aiFlow && !aiFlow.depth ? aiFind(AI_DEPTHS, prompt) : null;

  /* ---- Turn 2 → ask what it should include ----------------------------- */
  if (depth) {
    aiFlow.depth = depth;
    return {
      agentName: 'Course Architect', thinkingMs: 1200,
      steps: ['Setting the depth', 'Checking what else exists on this subject'],
      blocks: [
        { kind: 'text', text: `${depth.chip} — ${depth.note}. `
            + 'There is a live workshop and a certification exam on this subject as well. '
            + 'What should the course include?' },
        { kind: 'suggestions', chips: AI_SHAPES.map(s => s.chip) },
      ],
    };
  }

  const shape = aiFlow && aiFlow.depth && !aiFlow.shape ? aiFind(AI_SHAPES, prompt) : null;

  /* ---- Turn 3 → fetch, and offer the whole course --------------------- */
  if (shape) {
    aiFlow.shape = shape;
    const s = aiFlow.subject;
    const found = aiCatalogueFor(s, aiFlow.depth, shape);

    if (!found.objects.length) {
      aiFlow = null;
      return {
        agentName: 'Course Architect', thinkingMs: 1600,
        steps: ['Searching the library', 'Filtering to published records'],
        blocks: [
          { kind: 'text', text: `Nothing published in the library covers ${s.skill}.` },
          { kind: 'note', text: 'I only propose records that exist and are published — an unpublished '
              + 'object in a published course is a hole the learner walks into.' },
        ],
      };
    }

    /* ONE LIST, TWO HALVES. The overview rows and the content rows are the same
       `picks` block because they are one decision — *make this course* — and
       splitting them into two confirms would mean an admin could accept a
       structure into a course with no name. Everything is ticked by default; the
       work is in removing, not in finding. */
    const items = [
      { id: 'ov', label: 'Course overview', group: true, meta: 'Details',
        sub: 'Name, catalog line, description, objectives, level and skill' },
      { id: 'ov:title', label: s.title, indent: true, sub: 'Course name', _ov: 'title' },
      { id: 'ov:lead', label: s.lead, indent: true, sub: 'Catalog line', _ov: 'lead' },
      { id: 'ov:body', label: 'About the course', indent: true,
        sub: `${s.body.split(' ').length} words`, _ov: 'body' },
      { id: 'ov:outcomes', label: `${s.outcomes.length} learning objectives`, indent: true,
        sub: s.outcomes[0], _ov: 'outcomes' },
      { id: 'ov:level', label: (DIFFICULTY.find(([k]) => k === s.level) || [])[1] || s.level,
        indent: true, sub: 'Difficulty level', _ov: 'level' },
      { id: 'ov:skill', label: s.skill, indent: true, sub: 'Linked skill · verified on completion',
        _ov: 'skill' },
    ];

    let si = 0;
    const sec = (title, sub) => {
      items.push({ id: `sec:${si}`, label: title, group: true, meta: 'Section', sub });
      return si++;
    };

    const learn = sec('Learn the material',
      `${found.objects.length} ${found.objects.length === 1 ? 'object' : 'objects'} from the library`);
    found.objects.forEach(o => {
      items.push({ id: `obj:${o.id}`, label: o.title, indent: true,
        sub: (window.LMSLoPreview ? LMSLoPreview.TYPE_LABEL[o.objectType] : null) || o.objectType,
        meta: window.LMSLoPreview ? LMSLoPreview.durationLabel(o.durationMinutes) : '',
        _obj: { section: learn, id: o.id } });
    });

    if (found.ilt) {
      const live = sec('Practise it live', 'One instructor-led event');
      items.push({ id: `ilt:${found.ilt.id}`, label: found.ilt.name, indent: true,
        sub: `Instructor-led · ${found.ilt.provider || 'Internal delivery'}`,
        meta: found.ilt.code || '', _ilt: { section: live, id: found.ilt.id } });
    }
    if (found.asm) {
      const check = sec('Check', 'One assessment');
      items.push({ id: `asm:${found.asm.id}`, label: found.asm.title, indent: true,
        sub: 'Assessment · writes verified proficiency on pass',
        meta: `${(found.asm.items || []).filter(i => i.kind === 'question').length} questions`,
        _asm: { section: check, id: found.asm.id } });
    }

    const counts = [`${found.objects.length} learning ${found.objects.length === 1 ? 'object' : 'objects'}`];
    if (found.ilt) { counts.push('1 ILT event'); }
    if (found.asm) { counts.push('1 assessment'); }

    return {
      agentName: 'Course Architect', thinkingMs: 4200,
      steps: [
        `Searching learning objects tagged ${s.skill}`,
        'Filtering to published records only',
        found.ilt ? 'Finding an instructor-led event on the same skill' : 'Skipping instructor-led — not asked for',
        found.asm ? 'Finding an assessment that verifies the skill' : 'Skipping the assessment — not asked for',
        'Drafting the overview and ordering the sections',
      ],
      blocks: [
        { kind: 'text', text: `Found ${counts.join(', ')} on ${s.skill}, all published. `
            + 'Here is the whole course — the overview I would write and the structure I would build.' },
        { kind: 'picks', title: `${s.title} — everything I would create`, items,
          confirmLabel: 'Create the course', cancelLabel: 'Not now', doneLabel: 'Course created',
          onAccept: (ids, chosen) => aiAcceptCourse(chosen) },
        { kind: 'note', text: 'Every object, event and assessment here is a real published record — '
            + 'nothing is generated. Untick anything you do not want; the rest is built when you confirm.' },
      ],
    };
  }

  return null;
}

/**
 * Builds what was ticked: the overview fields first, then the sections, then the
 * items into them.
 *
 * ONE PASS, NOT TWO. The overview and the outline are written in the same
 * confirm because they were offered in the same list — and a course that got its
 * structure but not its name would be the worst of the two outcomes.
 *
 * A child whose section was unticked lands at the root rather than being dropped,
 * the same rule `aiAcceptStructure` follows: unticking *Check* while keeping the
 * assessment is a legible request.
 */
function aiAcceptCourse(chosen) {
  const s = aiFlow && aiFlow.subject;
  if (!s) { return; }
  const want = new Set(chosen.filter(c => c._ov).map(c => c._ov));

  if (want.has('title')) { state.title = s.title; }
  if (want.has('lead')) { state.description = s.lead; }
  if (want.has('body')) { state.fullDescription = `<p>${s.body}</p>`; }
  if (want.has('outcomes')) {
    state.outcomes = (state.outcomes || []).filter(o => String(o).trim()).concat(s.outcomes);
  }
  if (want.has('level')) { state.difficultyLevel = s.level; }
  if (want.has('skill')) {
    const tax = (window.LMS_SKILL_TAXONOMY || []).find(t => t.name === s.skill);
    if (tax && !(state.skills || []).some(x => x.name === tax.name)) {
      /* Level 3 — *Working*. A course that teaches a subject end to end claims
         working proficiency, not expert; `DOM-127` owns the scale. */
      state.skills = (state.skills || []).concat([{ id: tax.id, name: tax.name, level: 3 }]);
    }
  }

  const made = {};
  chosen.filter(c => String(c.id).indexOf('sec:') === 0).forEach(c => {
    const node = { kind: 'section', id: uid('sec'), title: c.label,
                   collapsed: false, unlockOnPrevious: 0, description: '', items: [] };
    state.outline.push(node);
    made[Number(String(c.id).slice(4))] = node;
  });

  let added = 0;
  chosen.filter(c => c._obj || c._asm || c._ilt).forEach(c => {
    const spec = c._obj || c._asm || c._ilt;
    const node = { kind: 'object', ref: spec.id, id: spec.id,
                   itemType: c._asm ? 'assessment' : c._ilt ? 'ilt' : 'object' };
    const sec = made[spec.section];
    if (sec) { sec.items.push(node); } else { state.outline.push(node); }
    added += 1;
  });

  touch();
  renderAll();

  const secs = Object.keys(made).length;
  LMSToast.success(`“${state.title || 'Course'}” drafted — ${secs} ${secs === 1 ? 'section' : 'sections'}, `
    + `${added} ${added === 1 ? 'item' : 'items'}. Nothing is published yet.`);

  /* The agent says what it did, in the panel, rather than leaving a toast to
     carry it — the toast is gone in four seconds and this is the end of a
     conversation the admin has been having. */
  if (window.LMSAiPanel) {
    LMSAiPanel.say({
      blocks: [
        { kind: 'text', text: `Done. “${state.title}” is drafted with ${secs} `
            + `${secs === 1 ? 'section' : 'sections'} and ${added} ${added === 1 ? 'item' : 'items'}.` },
        { kind: 'note', text: 'It is a draft — nothing is published and nobody is enrolled. '
            + 'Review the overview, then Save and Publish when you are happy with it.' },
      ],
    });
  }
  aiFlow = null;
}

function aiBuildStructure() {
  if (!window.LMSAiPanel) { return; }
  LMSAiPanel.ask('Propose a structure for this course', { silent: true });
}

/* =============================================================================
   Autofill — the About card's agent (owner call 2026-09-08)
   -----------------------------------------------------------------------------
   "Help the user fill the data": the long description and the objectives, the
   two things that card holds. It goes through `GLB-27` rather than writing into
   the fields directly, for the reason `aiBuildStructure` does — one agent, one
   place it reports from, and the panel narrates what it read. A control that
   silently rewrites two fields is the version of this that loses an admin's
   paragraph.

   WHAT IT IS ALLOWED TO KNOW is the whole design of it. Every sentence it
   proposes is a template around a fact the record already carries — the course
   title, its section names, its objects, the skills mapped to it and the target
   level on each. It invents no subject matter, no audience and no claim about
   what the course contains, because the description sits in the catalogue and a
   plausible sentence about a course that does not do that thing is worse than
   an empty box. Where it has nothing to read it says so instead of writing
   something.
   ============================================================================= */
function aiAutofillAbout() {
  if (!window.LMSAiPanel) { return; }
  LMSAiPanel.ask('Write the description and objectives for this course', { silent: true });
}

/* Section titles, then loose objects — what the course actually covers, in the
   order a learner meets it. Reads the RESOLVED outline so a reference renders
   as its object's title rather than an id. */
function aiAboutCovers() {
  const res = resolvedOutline();
  const secs = res.filter(n => n.kind === 'section').map(n => n.title).filter(Boolean);
  if (secs.length) { return secs; }
  return res.filter(n => n.kind !== 'section').map(n => n.title).filter(Boolean).slice(0, 6);
}

function aiPlanAbout() {
  const covers = aiAboutCovers();
  /* `state.skills` rather than `aiCourseSkills()`: this needs the LEVEL as well
     as the name, and only the mapped records carry one. Skills inferred from
     prose have no target level, so an objective built from one would be stating
     a level nobody set. */
  const skills = (state.skills || []).filter(sk => sk && sk.name);
  const level = sk => (window.LMSProficiencyCard ? LMSProficiencyCard.labelFor(sk.level) : '');

  if (!covers.length && !skills.length) {
    return {
      agentName: 'Course Editor', thinkingMs: 1400,
      steps: ['Reading the course', 'Looking for something to describe'],
      blocks: [
        { kind: 'text', text: 'There is nothing on this course yet for me to describe.' },
        { kind: 'note', text: 'Add sections and objects on Course content, or map a skill on '
            + 'Skills and competencies, and I will write from those. I will not make up what a '
            + 'course covers — that sentence ends up in the catalog.' },
        { kind: 'suggestions', chips: ['Propose a structure for this course', 'What skills should this course develop?'] },
      ],
    };
  }

  const name = state.title.trim() || 'This course';
  /* `.map(resolve)`, and this is the whole reason the first version said "6
     learning objects" and no duration: `allObjects()` returns outline NODES,
     which carry a `ref` and no `durationMinutes` — the minutes live on the
     record the ref points at. Resolved, this is the same sum the sidebar's
     Duration fact is built from, which is the point: two numbers on one card
     derived two ways is how they end up disagreeing. */
  const records = allObjects().map(resolve);
  const objs = records.length;
  const mins = records.reduce((n2, o) => n2 + (Number(o.durationMinutes) || 0), 0);
  const durLabel = m => (window.LMSLoPreview ? LMSLoPreview.durationLabel(m) : `${m} min`);

  /* Two sentences, both assembled from counted facts. The second is dropped
     rather than padded when the course has no material yet — "covers nothing in
     0 minutes" is a sentence that says the record is empty in the voice of a
     description. */
  const lines = [];
  if (covers.length) {
    lines.push(`${name} covers ${listPhrase(covers)}.`);
  } else {
    lines.push(`${name} develops ${listPhrase(skills.map(sk => sk.name))}.`);
  }
  if (objs) {
    lines.push(`${objs} learning object${objs === 1 ? '' : 's'}`
      + `${mins ? `, about ${durLabel(mins)}` : ''}`
      + `${skills.length ? `, building ${listPhrase(skills.map(sk => sk.name))}` : ''}.`);
  }
  const html = lines.map(l => `<p>${esc(l)}</p>`).join('');

  /* One objective per skill that has a target level, in the level's own words —
     "Intermediate" here is the level configured on the proficiency card, not a
     guess. A skill with no level gets the plainer sentence. */
  const outs = skills.map(sk => {
    const lv = level(sk);
    return lv ? `Apply ${sk.name} at ${lv} level.` : `Apply ${sk.name} in day-to-day work.`;
  });
  /* No skills mapped, so the objectives come off the sections instead — one per
     part of the course. Weaker, and said to be weaker in the note. */
  if (!outs.length) { covers.slice(0, 5).forEach(c => outs.push(`Complete ${c}.`)); }

  const taken = new Set((state.outcomes || []).map(o => String(o).trim().toLowerCase()));
  const fresh = outs.filter(o => !taken.has(o.toLowerCase()));

  const items = [{ id: 'about', label: lines.join(' '), sub: 'Long description', meta: 'Description' }];
  fresh.forEach((o, i) => {
    items.push({ id: `out:${i}`, label: o, indent: true, sub: 'Objective', _out: o });
  });

  const blocks = [
    { kind: 'text', text: `Reading this course: ${covers.length
        ? `${covers.length} ${covers.length === 1 ? 'part' : 'parts'}` : 'no structure yet'}`
        + `${objs ? `, ${objs} object${objs === 1 ? '' : 's'}` : ''}`
        + `${skills.length ? `, ${skills.length} skill${skills.length === 1 ? '' : 's'}` : ''}.` },
    { kind: 'picks', title: 'Proposed description and objectives', items,
      confirmLabel: 'Fill these in', cancelLabel: 'Not now', doneLabel: 'Filled in',
      onAccept: (ids, chosen) => aiAcceptAbout(chosen, html) },
  ];
  if (state.fullDescription && String(state.fullDescription).trim()) {
    blocks.push({ kind: 'note', text: 'There is already a description on this course. '
      + 'Ticking the description REPLACES it — copy anything you want to keep first.' });
  }
  blocks.push({ kind: 'note', text: 'Every sentence here is built from what the course already '
    + 'carries — its parts, its objects and the levels on its skills. I have not invented what it '
    + 'teaches. Read it before you publish; it is a starting point, not copy.' });

  return {
    agentName: 'Course Editor',
    thinkingMs: 2800,
    steps: [
      'Reading the course structure',
      skills.length ? 'Reading the skills and their target levels' : 'Checking for mapped skills',
      'Drafting a description from what is there',
      'Turning each skill into an objective',
    ],
    blocks,
  };
}

/* "and" on the last one, because a comma-separated list of section names reads
   as a fragment in the middle of a sentence. Caps at four and counts the rest:
   a description that lists eleven sections is a table of contents. */
function listPhrase(list) {
  const xs = list.slice(0, 4);
  const rest = list.length - xs.length;
  let out = xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : (xs[0] || '');
  if (rest > 0) { out += ` and ${rest} more`; }
  return out;
}

/* Writes only what was ticked. Everything it writes is a field the admin can
   still edit by hand — the suggestion lands IN the form, not over it. */
function aiAcceptAbout(chosen, html) {
  const wantAbout = chosen.some(c => c.id === 'about');
  const outs = chosen.filter(c => c._out).map(c => c._out);
  if (!wantAbout && !outs.length) { return; }

  if (wantAbout) { state.fullDescription = html; }
  /* Appended, not replaced: the objectives already there were written by a
     person and these are a suggestion. Blank rows go, because an empty
     objective is a field the admin opened and did not fill. */
  if (outs.length) {
    state.outcomes = (state.outcomes || []).filter(o => String(o).trim()).concat(outs);
  }
  touch();
  renderAll();

  const parts = [];
  if (wantAbout) { parts.push('Description'); }
  if (outs.length) { parts.push(`${outs.length} objective${outs.length === 1 ? '' : 's'}`); }
  LMSToast.success(`${parts.join(' and ')} filled in.`);
}

if (window.LMSAiPanel) {
  /* FIRST, so the guided flow's own chips reach it before `crs-structure` sees
     them — *Structure for AML & KYC* matches both, and the one that asks the
     follow-up questions is the one the Add menu's **Create with AI** opened.
     `aiPlanCreate` returns null for anything outside its four turns, which hands
     the prompt straight on. */
  LMSAiPanel.register({
    id: 'crs-ai-create',
    plan: aiPlanCreate,
  });
  LMSAiPanel.register({
    id: 'crs-structure',
    match: /structure|outline|section|build.*course|course.*build/i,
    plan: aiPlanStructure,
  });
  /* Registered AFTER the structure provider, and its `match` is deliberately
     narrow: "build a course" belongs to the architect, and a pattern here that
     caught the word "course" would take it. */
  LMSAiPanel.register({
    id: 'crs-about',
    match: /description|objective|about this course|autofill/i,
    plan: aiPlanAbout,
  });
}

function addSection() {
  const n = state.outline.filter(x => x.kind === 'section').length + 1;
  const sec = { kind: 'section', id: uid('sec'), title: `Section ${n}`, collapsed: false,
                unlockOnPrevious: 0, description: '', items: [] };
  state.outline.push(sec);
  /* STRAIGHT INTO THE PANE (owner call 2026-09-30: *"when a section is added,
     show the right panel for section"*).
     -----------------------------------------------------------------------
     This replaces opening the inline rename box, which is what a new section
     did while the name was the only thing it had. The name is still the first
     thing you want to type, and it is the focused field in the pane — so the
     gesture is unchanged, it just happens somewhere with room for the second
     thing. `startRename` would now fight it: two inputs bound to one title,
     both on screen, one of them about to be scrolled past. */
  state.activeSectionId = sec.id;
  state.view = `sec:${sec.id}`;
  touch();
  renderAll();
  /* After the paint that creates it. Selected, not just focused — a generated
     name (*Section 3*) is a placeholder to type over, not a value to append to. */
  const input = $('cbSecTitle');
  if (input) { input.focus(); input.select(); }
  LMSToast.success(`“${sec.title}” added.`);
}

/**
 * Where a new object lands: inside the section you are looking at, otherwise
 * beside the object you are looking at, otherwise at the end. Anything else
 * makes the admin hunt for what they just created.
 */
/**
 * Add new → author it in `DOM-78`, the same panel `OBJ-02` opens.
 *
 * Nothing is added until the panel saves. It used to drop a placeholder row into
 * the outline first, which meant abandoning the panel left a "New Video" behind
 * that had no source, could not be previewed, and had to be noticed and deleted.
 * An object that does not exist yet should not already be in the course.
 *
 * On save it lands in both places at once: `LMSObjectStore` is the library, so one
 * write makes the object real for `OBJ-01` and every other course, and the outline
 * gets a plain reference to it — the same shape the picker inserts for an object
 * that was already in the library. There is no course-local copy.
 */
/**
 * Add a new object — it appears in the outline IMMEDIATELY (owner call
 * 2026-09-08).
 * -----------------------------------------------------------------------------
 * "When creating a new object, there is no item added in the left panel. Add the
 * item in the left and keep it selected; as the user updates, the data in the
 * left gets updated. When the user publishes the course, any new item added gets
 * added to the library as well. Already existing ones do not get updated."
 *
 * 🚩 THIS REVERSES A PREVIOUS FIX, deliberately, and it is worth knowing which:
 * the outline used to get a placeholder row on Add, that was removed because
 * abandoning the panel left a "New Video" behind with no source that could not
 * be previewed and had to be noticed and deleted. The owner's arrangement is not
 * that placeholder — the difference is that the row is now the RECORD, held on
 * the node, and it is editable in the pane beside it rather than stranded. What
 * has to stay true is the other half of the old reasoning: an abandoned one must
 * be easy to get rid of, which is what the row's own Remove is for.
 *
 * A PENDING node carries its fields inline and has NO `ref`. `resolve()` already
 * had that path — "created this session, not yet stored" — so the outline, the
 * counts and the pane all read it with no special case. `pending: true` is what
 * marks it for the commit at publish.
 */
function addObject(objectType) {
  if (!window.LOAuthoringPanel) {
    LMSToast.error('The authoring panel is not loaded on this page.');
    return;
  }

  const where = insertionPoint();
  const node = {
    kind: 'object',
    id: uid('obj_pending'),
    itemType: 'object',
    /* Not in the library yet. Committed by `commitPendingObjects()` when the
       course is published. */
    pending: true,
    objectType: objectType,
    title: '',
    status: 'draft',
    skills: [],
    descriptionHtml: '',
  };
  where.list.splice(where.index, 0, node);
  if (where.section) { where.section.collapsed = false; }

  touch();
  /* Selected, so the pane opens on it — which is the whole point: the row and
     the editor for it appear together. */
  state.view = `lo:${node.id}`;
  renderAll();

  LMSToast.show(`New ${objectType.replace(/_/g, ' ')} added to the outline — it joins the library when you publish.`);
}

/**
 * Write every pending object into the library. Called on PUBLISH.
 *
 * "Any new item added gets added to the library as well. Already existing ones do
 * not get updated." — so this commits pending nodes and touches nothing else. An
 * existing object's course-local `overrides` stay exactly where they are: they
 * are this placement's, and publishing a course is not a decision about the
 * shared object.
 *
 * The node keeps its identity and gains a `ref`, so everything already pointing
 * at it in this outline still resolves — and from then on it resolves through
 * the store like any other reference.
 */
function commitPendingObjects() {
  const pending = allObjects().filter(n => n.pending);
  if (!pending.length) { return []; }

  const made = [];
  pending.forEach(node => {
    const rec = Object.assign({}, node);
    delete rec.pending; delete rec.kind; delete rec.itemType;
    rec.id = uid('obj_new');
    rec.title = (node.title || '').trim() || `Untitled ${node.objectType.replace(/_/g, ' ')}`;
    /* PUBLISHED only if it has a skill — `L2` is a locked decision and it says
       publish is blocked until at least one is attached.
       -----------------------------------------------------------------------
       The course going live wants its objects live too: an outline pointing at a
       draft object is a course with a hole in it, and that was the whole of this
       line until 2026-09-08. What changed is that the course builder's drawer now
       shows the COURSE's settings only (owner call), so a pending object has no
       route to its own skills from here — meaning "commit as published" would
       have quietly published skill-less objects, which is the one thing L2
       forbids. A locked decision does not bend to make a new flow tidy.

       So it lands as a draft and the toast says which ones and why. That is
       visible, reversible, and leaves the admin one obvious step: open the object
       and give it a skill. 🚩 §12.85 — the better answer is probably to stop this
       arising at all, either by surfacing Skills for a pending object or by
       having `DOM-131`'s publish summary list them before the click. */
    /* 🚩 READS THE SAME GATE AS THE PUBLISH LIFT (2026-10-06). This line and
       `publishBlockedReason` are one rule stated twice, and they have to agree:
       committing as `draft` because there is no skill, while the lift no longer
       refuses for a missing skill, would leave an object that is allowed to be
       published and never is. `publishableItem` is the single answer. */
    rec.status = publishBlockedReason(node) ? 'draft' : 'published';
    const saved = LMSObjectStore.save(rec, { source: 'CRS-03' });
    /* 🚩 PLACED IN THE COURSE'S SPACE, NOT THE URL'S (owner-reported
       2026-10-06: *"those LOs should start showing up in the LO table"*).
       `GLB-20`'s `save` places a NEW record in `LMSSpaceStore.currentId()`,
       which reads `?space=` and nothing else — so a builder opened without that
       parameter wrote objects into no space at all, and `OBJ-01` is scoped to
       one, so they were created successfully and invisible everywhere. The
       course's own Space is a required field; its objects belong wherever it
       does. Unconditional rather than a fallback: when the two disagree the
       course is right, because that is the space the admin chose for it. */
    const sid = effectiveSpaceId();
    if (sid && window.LMSSpaceStore) { LMSSpaceStore.place('object', saved.id, sid); }
    /* One course holds it so far — what `OBJ-01`'s "used in N courses" reads. */
    LMSObjectStore.setUsedIn(saved.id, Math.max(1, saved.usedInCount || 0));

    /* From inline record to reference.
       -------------------------------------------------------------------------
       BOTH ids move to the saved record's, which is the shape the picker and
       `addObject` have always inserted (`{ ref: id, id: id }`). Setting only
       `ref` looked right and broke every lookup that had the pending id in hand:
       `outlineNodeFor` and `findObject` match on `(ref || id)`, so the node
       became addressable ONLY by its new ref while `state.view` still held
       `lo:<pendingId>` — the pane fell back to Course Overview the moment a
       course was published with a new object selected. Caught by a null on the
       first commit test. */
    const wasId = node.id;
    node.ref = saved.id;
    node.id = saved.id;
    delete node.pending;
    /* The selection follows the node. Everything else keyed on the old id is
       derived per render, so this is the only reference that outlives it. */
    if (state.view === `lo:${wasId}`) { state.view = `lo:${saved.id}`; }
    /* The inline record comes OFF the node once the store holds it, or the two
       drift: `resolve()` merges `own` over the library record, and a stale
       `title` left on the node would win over a later library edit forever —
       which is an accidental override nobody asked for. `isRequired` and any
       real `overrides` are kept, being the placement's own. */
    ['objectType', 'title', 'status', 'skills', 'descriptionHtml', 'contentHtml',
     'provider', 'durationMinutes', 'settings', 'competencies', 'tags',
     'sourceKind', 'fileFormat', 'versionNo', 'viewCount', 'usedInCount', 'owner',
     /* `attachments` among them (2026-09-21): the files a pending object
        collected ride into the library on `rec` and must then come OFF the
        node, or `resolve()` merges a frozen copy over the record forever —
        exactly the drift this list exists to prevent. */
     'attachments',
     'folderId', 'pageBlocks', 'meta', 'manifest'].forEach(k => { delete node[k]; });
    made.push(saved);
  });
  return made;
}

/* `addDescriptionSection`, not `addSection`.
   ---------------------------------------------------------------------------
   There is already an `addSection()` — the one that puts a SECTION IN THE OUTLINE,
   which the panel's + Add menu calls. Declaring a second function of the same name
   did not error: hoisting simply let the later definition win, so the outline's
   "Add → Section" silently started creating description sections instead. Two very
   different things had one name, and nothing in the toolchain objects. */
function addDescriptionSection() {
  if (state.extraSections.length >= MAX_EXTRA_SECTIONS) { return; }
  const sec = { id: uid('xsec'), title: '', html: '' };
  state.extraSections.push(sec);
  touch(); renderView();

  /* Straight into the new title. The reason to add a section is to name it, so
     landing the caret there saves the click that would always follow. */
  const input = document.querySelector(`[data-cb-sec-title="${CSS.escape(sec.id)}"]`);
  if (input) { input.focus(); }
}

function removeDescriptionSection(id) {
  const at = state.extraSections.findIndex(x => x.id === id);
  if (at === -1) { return; }
  const [sec] = state.extraSections.splice(at, 1);
  touch(); renderView();
  /* 🚩 Deleting a section the admin has written into is the one destructive thing
     on this page and it now has no net — the toast's Undo went with `GLB-13`'s
     (owner call 2026-09-22). See §12.106. */
  LMSToast.show(`“${sec.title.trim() || 'Untitled section'}” removed.`);
}

/**
 * THE SECTION PANE (owner call 2026-09-30).
 *
 * *"right now we dont have a right panel for the section but now with the new
 * requirement, section will also have a description, so when a section is added,
 * show the right panel for section which has type header like we have for LO,
 * name, description, and the setting that we have in the settings modal. once we
 * have this the kebab menu for section will only have delete section since
 * settings will move to this section"*
 *
 * 🚩 THIS REVERSES 2026-09-08, which removed exactly this view: *"we don't need
 * to make the section clickable and show anything on right — make the section
 * name inline editable"*. That call was right about what a section held THEN —
 * a whole 9-column pane whose only editable field was one word, which the row
 * could edit in place. A description is the thing that changes the arithmetic: it
 * is a paragraph, and a paragraph has nowhere to go on a 340px row. The inline
 * rename SURVIVES (the pencil still opens it) because it is still the shortest
 * route to the one-word edit; what it stops being is the only route.
 *
 * WHAT IT HOLDS, in `DOM-78`'s order and `DOM-78`'s clothes:
 *   · the type line — *Section · 3 items · 42 min*, the two facts the old modal
 *     opened with, now chrome above the name instead of a definition list;
 *   · the name, full width — a required `field()` since 2026-11-02, where it
 *     used to be `.loe-name__input`'s 20/600 heading treatment;
 *   · the description, NEW;
 *   · the one setting the modal existed for.
 *
 * It borrows `.loe-name` for the CHROME ROW rather than restating it — the
 * meta line and the 12px under it are the same block `OBJ-02` and `ASM-02`
 * draw above a record's name, and that part of the arrangement is unchanged by
 * the name becoming an ordinary field. What went with the heading treatment is
 * `.loe-name__row`: a `field()` brings its own label, mark and error line, and
 * wrapping one in a row built to supply those by hand is two answers again.
 */
function renderSectionView(sec) {
  const items = (sec.items || []).map(resolve);
  const mins = items.reduce((t, o) => t + (Number(o.durationMinutes) || 0), 0);
  const n = items.length;
  /* The modal's two `<dt>`s, joined. `LMSLoPreview.durationLabel` is the same
     formatter the outline row's own sub-line uses, so the pane and the row
     cannot state the same section's length differently. */
  const meta = [`${n} item${n === 1 ? '' : 's'}`]
    .concat(mins && window.LMSLoPreview ? [LMSLoPreview.durationLabel(mins)] : [])
    .join(' · ');

  /* 🚩 THE GATE APPEARS ONLY WHEN THERE IS SOMETHING TO GATE AGAINST (owner
     call 2026-10-06: *"this should not be there in the first section since there
     is no section or content before this. this will be there only if there is
     any content before the section. If later this section is moved from 1st to
     2nd, this setting should show up"*).
     ---------------------------------------------------------------------------
     It used to render always and explain itself away in a hint — *there is
     nothing before it, so the gate would never hold* — which is a setting that
     admits it does nothing while still occupying a heading and a row. Withheld
     is the honest form of that sentence.
     🚩 ANYTHING BEFORE IT, not just another SECTION. The old `isFirst` asked
     only whether this was the first `kind === 'section'`, so a section sitting
     under two loose objects counted as first and lost a gate it had real content
     to wait for. The position in the outline is the question — *is there
     anything above this* — and the outline is where it is asked.
     🚩 DERIVED PER RENDER, never stored. Dragging the section to second place
     repaints this pane, so the setting arrives on the move with nothing to keep
     in step; dragging it back takes it away again. */
  const hasContentBefore = state.outline.findIndex(x => (x.id || x.ref) === sec.id) > 0;

  return `
    <div class="cb-view cb-view--section cb-oform">
      ${/* THE TYPE LINE. `Section` is the type — the same slot that reads *Video*
           or *Assessment* on an object — and the facts follow it, because they
           are facts ABOUT this one. No actions opposite it: an object's row
           carries resources and settings, and a section has neither. */''}
      <div class="loe-name">
        <div class="loe-name__chrome">
          <p class="loe-name__meta">Section${meta ? ` · ${esc(meta)}` : ''}</p>
          <span></span>
        </div>
        ${/* 🚩 AN SDS TEXT FIELD, AND REQUIRED (owner call 2026-11-02: *"make
             this normal SDS field with title as 'Section Name' and is
             mandatory"*).
             -------------------------------------------------------------
             It was the 20/600 underlined `.loe-name__input` — the treatment a
             record's own NAME gets, where the field doubles as the pane's
             heading. The same call was made on the LO pane on 2026-10-27 and
             on Course Name on 2026-10-04, for the same reason each time: that
             treatment is an argument about hierarchy, and it is paid for with
             everything a field has — a visible label, a required mark, a box
             that says where to type, and an error that can appear under it.
             Section Description sits directly below in a bordered `.sds-input`
             with all four, so the name read as a heading somebody had typed
             into and the description as the first real question.

             🚩 THROUGH `field()`, which is the point and not a detail. Going
             through it is what gives this input `data-cb-key`, so
             `scrollContentError` finds it with the same query as every other
             field, and `.cb-field__err` / `has-error`, so the mandatory rule
             below has somewhere to print. The hand-copied alternative is
             exactly the bug the 2026-09-30 entry records on Course Name.

             🚩 THE LABEL IS VISIBLE NOW. `.sds-sr-only` was the honest form of
             a field with no label; with a `*` to carry, a hidden label hides
             the one thing the asterisk is attached to.

             🚩 THE KEY IS PER SECTION — see `secTitleKey`. A pane that shows
             one section at a time could have shared one `sectionTitle` key, and
             it would have painted THIS section red for a blank name two
             sections away. */''}
        ${field('Section Name', secTitleKey(sec.id), `
          <input class="sds-input" id="cbSecTitle" type="text" value="${esc(sec.title)}"
                 required aria-required="true"
                 placeholder="Name this section as learners will see it"
                 data-cb-secfield="title">`,
          { required: true, info: 'The heading learners see above the items in this section.' })}
      </div>

      ${/* NOT REQUIRED, and deliberately so: `validate()` is untouched by this
           change. A section is a grouping, and a course whose sections are
           unexplained is a normal course — making this block a publish would be
           inventing a rule the owner did not ask for. 🚩 It is therefore the
           first field in this builder that is written, stored and shown to
           nobody until `CRS-04` renders it — see the changelog. */''}
      ${field('Section Description', 'secDescription', `
        <textarea class="sds-input cb-oform__desc" id="cbSecDesc" rows="3"
                  placeholder="What this section covers, and why it is grouped together"
                  data-cb-secfield="description">${esc(sec.description || '')}</textarea>`,
        { info: 'Shown to learners above the items in this section.' })}

      ${/* THE MODAL'S ONE SETTING, in the settings panel's own section frame —
           so the pane that replaced a dialog looks like the surface that owns
           every other setting in this builder, not like a dialog flattened onto
           a page.

           🚩 NO `.cb-settings` GRID AROUND IT (owner call 2026-10-04: *"this
           still looks misaligned… are they both not in the same container?"* —
           and no, they were not).
           -------------------------------------------------------------------
           `.cb-settings` is a TWO-COLUMN grid (`397px 397px` at this pane's
           width) and `--stack` pins its children to column 1. So the toggle row
           was 397px wide while the Section Description textarea above it was
           858 — the left edges lined up, which is why it read as *nearly* right,
           and the toggle ended 461px short of the textarea's right edge with
           nothing beside it. The hint wrapped at half the width of the field
           above it for the same reason.
           The fix is structural rather than a width override: the toggle is now
           a plain `.cb-field` in the same flow as the description, so the two
           are the same element in the same container and cannot drift again.
           🚩 `--stack` ITSELF IS UNTOUCHED. The settings panel's Retakes and
           Certification sections use it to get fields *at the same width a field
           has anywhere else* (sitemap, `CRS-03.2`) — making it single-column
           would widen those, which is a different surface and a different
           decision. */''}
      ${!hasContentBefore ? '' : `
      <section class="cb-set-section" aria-label="Section settings">
        <h2 class="cb-set-title">Settings</h2>
          <div class="cb-field">
            <div class="cb-toggle-row cb-toggle-row--tight">
              ${/* SWITCH FIRST — the platform pattern (`.cb-toggle-row`, owner
                   call 2026-11-02). `data-cb-sec-toggle` unchanged — the same
                   handler, still on `document`, still writing to the outline NODE
                   rather than to `state`. The dialog is gone; what it was
                   toggling is not.
                   🚩 NEVER `disabled` (owner call 2026-10-06: *"this toggle
                   does not work, just make it functional on off"*). It carried
                   `disabled` on the first section, where the gate had nothing to
                   hold against — but the control READ as live: the only rule
                   that dimmed it, `.cb-secset__row .sds-toggle:disabled`, points
                   at a class this row lost in the redesign, so it painted at full
                   opacity and silently swallowed the click. A switch that looks
                   operable and is not is worse than one that flips to no effect.
                   That case is now answered a better way — `hasContentBefore`
                   withholds the whole block rather than showing a dead switch —
                   so the attribute has nothing left to guard either way.
                   The flip is all this does: the owner's call was explicitly
                   *"do not link it to any setting as of now"*, so the handler
                   still only writes `unlockOnPrevious` on the outline node. */''}
              <button class="sds-toggle" role="switch" data-cb-sec-toggle="${esc(sec.id)}"
                      aria-checked="${sec.unlockOnPrevious ? 'true' : 'false'}"
                      aria-label="Unlock only when all previous sections are complete"></button>
              <div>
                <span class="cb-field__label">Unlock only when all previous sections are complete</span>
                <p class="cb-field__hint">Learners cannot open this section until everything above it is done.</p>
              </div>
            </div>
          </div>
      </section>`}
    </div>`;
}

/**
 * Deleting a section is confirmed, and the confirmation states the cost.
 *
 * The objects inside are NOT deleted — they are library records this course only
 * referenced, and they carry on existing. That distinction is the whole reason
 * this dialog has words in it: "delete the section and its 5 items" reads as
 * five objects destroyed, and an admin who believes that will not click. What is
 * actually lost is the grouping and the order.
 */
function confirmDeleteSection(sec) {
  /* 🚩 COPY REWRITTEN 2026-12-15 (owner: *"write a better copy"*, run through
     `db-content-writer-auditor`). The destructive-modal rule wants three things
     said: what goes, what happens to what it is linked to, and what can be
     undone. The old body said the first two in one 30-word sentence with a dash
     and never said the third.
     🚩 AND IT WAS WRONG FOR A PENDING OBJECT. *Stay in the library* is false
     for an object created in this course and never saved there — deleting its
     section discards it, the same loss `confirmRemoveItem` already words
     separately. So the body counts the two kinds apart. */
  const items = sec.items || [];
  const n = items.length;
  const pending = items.filter(it => it && it.pending).length;
  const lib = n - pending;
  const one = k => k === 1;
  const libLine = !lib ? ''
    : lib === n
      ? (one(n)
        ? 'The learning object stays in the library, so you can add it back from the picker.'
        : 'The learning objects stay in the library, so you can add them back from the picker.')
      : `${lib} ${one(lib) ? 'stays' : 'stay'} in the library, so you can add ${
          one(lib) ? 'it' : 'them'} back from the picker.`;
  const pendingLine = !pending ? ''
    : `${pending === n ? (one(n) ? 'It was' : 'They were') : `${pending} ${one(pending) ? 'was' : 'were'}`
      } created in this course and ${one(pending) ? 'is' : 'are'} not in the library, so ${
      one(pending) ? 'it is' : 'they are'} permanently deleted.`;
  LMSConfirm.open({
    title: `Delete “${sec.title}”?`,
    bodyHtml: n
      ? `<p>Deleting this section removes it and ${one(n) ? 'the learning object inside'
           : `its ${n} learning objects`} from this course.</p>
         <p>${[libLine, pendingLine, one(n) ? 'Its place in the outline is not kept.'
           : 'Their grouping and order are not kept.']
           .filter(Boolean).join(' ')}</p>`
      : '<p>This section is empty, so no learning objects are removed with it.</p>',
    confirmLabel: 'Delete section',
    danger: true,
    onConfirm: () => removeNode(sec.id),
  });
}

/**
 * Removing an object from the course is confirmed now (owner call 2026-11-02:
 * *"add a confirmation on removal of LO from the course"*).
 *
 * 🚩 THIS REVERSES THE NOTE AT THE MENU'S OWN DISPATCH, which argued an object's
 * removal needed no confirm because *it takes one reference out of one course and
 * can be added back from the picker in the same gesture*. That is still true for
 * a LIBRARY object, and the dialog says exactly that rather than warning of a
 * loss there is not one. What the argument missed is the PENDING object — created
 * in this course and never saved to the library — for which Remove is not a
 * detach but a deletion with nowhere to recover from; the two cases get two
 * bodies, because a single generic warning would either overstate the library
 * case or understate the pending one.
 */
function confirmRemoveItem(id) {
  const obj = findObject(id);
  const node = findNode(id);
  if (!obj && !node) { return; }
  const name = (obj && obj.title) || (node && node.title) || 'this item';
  const pending = !!(node && node.pending);
  LMSConfirm.open({
    title: `Remove “${name}” from the Course?`,
    bodyHtml: pending
      /* Created here, never stored — so there is no library copy to fall back to,
         and Remove is the only delete this object can get. Said plainly, because
         an admin who reads *stays in the library* here and loses their work would
         be right to feel misled. */
      ? `<p>This item was created in this course and has not been saved to the
            library yet, so removing it <strong>discards it</strong> — there is
            nowhere else it exists.</p>`
      /* The library record is untouched; what goes is the placement and anything
         local to it. The same two facts `confirmDeleteSection` leads with. */
      : `<p>It stays in the library — this course only references it — so you can
            add it back from the picker.</p>
         <p>What is removed is its place in this course, with any course-only
            edits and its position in the outline.</p>`,
    confirmLabel: 'Remove from course',
    danger: true,
    onConfirm: () => removeNode(id),
  });
}

function removeNode(id) {
  const node = detach(id);
  if (!node) { return; }
  const isSec = node.kind === 'section';
  /* 🚩 THE RESOLVED TITLE, NOT THE NODE'S (2026-10-27). An outline node holds a
     REFERENCE — a library object's name lives on the record, and only an object
     renamed for this course has a `title` of its own — so this toast said
     *"undefined" removed from the course* for every object nobody had renamed,
     which is most of them. A section keeps its own title and is unaffected. */
  const name = isSec ? node.title : (resolve(node) || node).title;
  const orphans = isSec ? (node.items || []).length : 0;
  if (state.view === `lo:${id}` || state.view === `sec:${id}`) { state.view = 'info'; }
  touch(); renderAll();
  LMSToast.show(
    isSec
      ? `“${name}” removed${orphans ? ` with ${orphans} item${orphans === 1 ? '' : 's'}` : ''}.`
      : `“${name}” removed from the course.`);
}


/* =============================================================================
   Destinations
   -----------------------------------------------------------------------------
   There is no `TABS` list any more. `Content | Settings | Assignments` used to
   be a strip in `GLB-15`; Settings and Assignments are now two of the outline
   panel's three icon tiles, and the strip's third entry pointed at the surface
   you were already on. `SIDE_PANELS` is the list that replaced it — the same
   destinations, reached from the panel that also lists the content.
   ============================================================================= */

/* The pane's fixed rows. The outline's nodes are the rest. */
/** A destination's own name, so nothing else spells one out a second time. */
const viewLabel = key => (DETAIL_VIEWS.find(v => v.key === key) || {}).label || key;

const DETAIL_VIEWS = [
  /* `key` stays 'info'. It is identity, not a label: `state.view === 'info'` and the
     `mat:`/`lo:`/`sec:` prefixes are all keyed off it, and renaming it would ripple
     through the router for no gain. */
  /* 🚩 **Course Details**, not *Course Overview* (owner call 2026-10-05: *"name
     this course details"*). The stepper collapsed a group headed *Course
     Details* and the single row inside it headed *Course Overview* into ONE row,
     and that row took the row's name; the group's was the better of the two —
     step 1 is where the course is described, and *Details* is what the fields on
     it are. 🚩 The label lives HERE and the step reads it, so the panel and the
     router cannot end up calling one destination two things. `key` stays `info`:
     it is identity, not a label. */
  { key: 'info', label: 'Course Details', icon: 'info',
    info: 'Name, thumbnail, description and the skills this course develops.' },
  /* 🚩 NO `skills` DESTINATION. It had one from 2026-09-28 to 2026-09-30 — two
     days — and it is gone because the block it opened is now a field on Course
     Overview itself (owner: *"now that we have these in course overview, remove
     this tab"*). The round trip is worth recording, because each step was right
     when it was made: the taxonomy was two cards in the overview's RIGHT COLUMN,
     became its own destination when that column went, and is back on the form
     now that the form is a single column with room for it. One control
     throughout — `skillsBlockHtml` — which is why no move could lose a skill.
     Everything that used to route here (`state.view = 'skills'`) now routes to
     `info`; `renderCourseSkills` is unreachable and named in §12.132. */
  { key: 'material', label: 'Course Material', icon: 'material',
    info: 'Supporting files for the whole course. Learners can download these alongside the content, and they sit alongside anything attached to an individual object.' },
];


/* =============================================================================
   Add menu — `DOM-99`
   -----------------------------------------------------------------------------
   Section first: it is the structural choice, and putting ten object types above
   it would bury the decision that shapes the course.
   ============================================================================= */

/* Authoring a NEW object is the rarer path — most course building is assembling
   what already exists — so the three library routes are promoted to the top level
   and the ten blank types fold into one "Add new". The old shape buried
   "existing learning object" beneath every type you might create instead. */
/* `DOM-98`'s set, not a local one. `OBJ-01`'s Add menu draws the same nine glyphs
   from `LMSLoPreview.typeIcon`, so a type looks the same wherever it is offered —
   which is the point of a type icon. The wrapper matches that menu's 18px/1.7. */
/* 🚩 `typeMark`, NOT A LOCAL `<svg>` AROUND `typeIcon` (2026-11-12). The
   payloads moved to Sapien's 16 grid with the owner's frame, and every
   private wrapper here was a 24 viewBox at its own stroke width — which
   drew the new art two-thirds size in the corner of its box. The module's
   own note predicted this family of bug (*four callers wrote their own
   wrapper, at three stroke widths*); the fix is the renderer it exports. */
const loTypeIcon = key => LMSLoPreview.typeMark(key, 18);

/* A function, not a const array. `ICONS` is declared much further down this file,
   so a top-level array that reads `ICONS.upload` hits the temporal dead zone and
   takes the whole page with it — which it did. Built on open instead, which is the
   only time it is needed anyway. */
/**
 * The authored types, as a FLAT section rather than a submenu (owner call
 * 2026-09-02, matching `OBJ-01`).
 *
 * The nine-type submenu is gone, and the reason is the split `OBJ-01` already
 * made: five of those nine — video, audio, document, SCORM, xAPI — are types
 * that ARE a file, and picking one of them only ever led to a panel asking for
 * that file. `Upload` asks for the files directly and skips the type question
 * entirely, because the file answers it. What is left under `Create` is the three
 * types with nothing to upload.
 *
 * `cmi5` came out with the submenu: it is a package type, so it belongs to
 * `Upload`, and it is not implemented — a disabled row marked "Later" inside a
 * heading called Create would be advertising a create route that does not exist.
 * The type is still in `LO_TYPES` as `built: false`.
 */
/* REVERSED 2026-09-04, owner call: "convert create into a nested menu and add
   all the options that are there on Learning objects' Create menu here."
   ---------------------------------------------------------------------------
   The heading and the three-type list above were the 2026-09-02 shape, and the
   reasoning for it is left in place because it was sound as far as it went:
   Upload skips the type question for the five types that ARE a file. What it
   missed is that those types can also be created from an EXTERNAL LINK — the
   same thing `OBJ-01` was corrected on two days later, when video, audio,
   document and SCORM went back into its Create menu. A course builder that can
   only create three of the six types can build less than the repository can,
   for no reason a user could infer.

   So: `OBJ-01`'s six, in `OBJ-01`'s order, from the same constant — importing
   the list rather than restating it, so the two menus cannot drift again.

   Labels only, no hints, which is `OBJ-01`'s own call: six rows each carrying a
   second line is a page of prose where a list should be, and the type names
   already say what they make. The subtitles still do their work in `DOM-78`'s
   type picker, where someone is actually choosing between them.

   🚩 `rich_page` (HTML Content) IS HIDDEN (owner call 2026-09-23: *"hide html
   option for now"*). It was appended here because `OBJ-01` omits it and this menu
   was its only entry point (§12.44) — so hiding it here closes the last route in,
   which is what "for now" means and is the same call Question Bank got on
   2026-09-07 ("hide question bank for now. dont delete it").

   HIDDEN, NOT DELETED, and the distinction is the whole point: `DOM-117` (the
   page composer) is built and works, `lo-authoring-panel.js` still authors the
   type, `LMSLoPreview` still labels, icons and plays it, and an EXISTING
   `rich_page` object in the library opens and previews exactly as before. One
   entry comes out of this list to put the route back. */
const CREATE_TYPES = ['video', 'audio', 'document', 'scorm', 'rich_text', 'iframe'];

const addCreateTypes = () => [
  { label: 'Create', icon: loTypeIcon('rich_text'),
    /* Labels from `LMSLoPreview.TYPE_LABEL`, the map this file already reads for
       outline rows — `LO_TYPES` is local to `lo-authoring-panel.js` and is not a
       global, so reaching for it here silently produced raw keys for four of the
       seven ("video", "scorm") and only looked right for the three whose labels
       happened to be hardcoded. */
    items: CREATE_TYPES.map(k => ({
      value: 'lo:' + k,
      label: (LMSLoPreview.TYPE_LABEL || {})[k] || k,
      icon: loTypeIcon(k),
    })) },
];

/** Ids already in this course — the picker shows them, greyed, rather than
    hiding them: "why isn't it in the list?" is a worse question than seeing it
    marked as already added. */
/**
 * Ids already in this course, for ONE entity — the picker shows them greyed
 * rather than hiding them ("why isn't it in the list?" is the worse question).
 *
 * Per source, because objects and assessments are separate repositories: passing
 * every node's id made the assessment picker claim six were already in a course
 * that held none of them.
 */
const existingIds = itemType => new Set(
  allObjects()
    .filter(o => (o.itemType || 'object') === itemType)
    .map(o => o.ref || o.id));

function openAddMenu(anchor, opts) {
  /* ONE ENTITY ROW, NOT THREE (owner call 2026-11-02).
     ---------------------------------------------------------------------------
     *"Now that we have only one table for all LOs inside the spaces as well so
     lets keep only one option here as well — Learning objects ▸ create new
     (which will now have option of assessment and ILT as well), upload — works
     as like now, add existing — opens the table with all LOs now"*.

     🚩 THIS FOLLOWS THE LIBRARY, IT DOES NOT LEAD IT. `GLB-32.mergesContent`
     went tenant-wide the same day: inside a space, objects, assessments and ILT
     events are one body of material under one tab. A builder that still asked
     *which of three things are you adding* would be putting a distinction back
     two clicks after the library removed it — and the Add existing route would
     open a one-kind picker onto a library that no longer files that way.

     🚩 WHAT THE THREE ROWS WERE FOR, AND WHY LOSING THEM IS NOT A LOSS. The
     2026-09-09 call organised this menu by ENTITY — *the first choice is what
     you are adding and the second is where it comes from* — replacing an
     organisation by ROUTE that had learning objects split across two groups.
     That argument is intact and is what this preserves: the first choice is
     still WHERE IT COMES FROM (create · upload · existing), and the kind is now
     answered inside Create, where it is genuinely a choice, instead of being
     asked twice. Add existing never needed it at all — the picker's own Type
     facet is the honest place to narrow by kind, because it narrows a list the
     admin can see.

     🚩 THE DEPTH IS UNCHANGED. `DOM-99` carries two levels of submenu and this
     uses both, exactly as before: row ▸ route ▸ type. What moved is that
     Assessment and ILT event are now two more entries in the type list rather
     than two more rows at the top. */
  const T = LMSLoPreview.TYPE_LABEL || {};
  /* 🚩 *Section* IS DROPPED WHEN THE MENU IS OPENED FROM INSIDE ONE (owner
     call 2026-10-07: *"remember from this add he cannot add a section"*).
     ---------------------------------------------------------------------------
     The outline is two levels deep — sections hold objects, and nothing holds a
     section but the course. So a Section row on a menu anchored INSIDE a section
     has no honest behaviour: it would either nest one where nesting does not
     exist, or silently create a sibling somewhere else on the page, which is a
     control doing something other than what the place it was pressed implies.
     Omitted rather than disabled: a permanently dead row explains nothing a
     reader could act on, and the `+ Add content` button at the foot of the panel
     — which is where a section genuinely is added — is two rows below. */
  const rows = (opts && opts.noSection) ? [] : [
    { value: 'section', label: 'Section', icon: LMSStructurePanel.ICON.section,
      hint: 'Group content into a chapter' },
    { separator: true },
  ];
  LMSMenu.open(anchor, rows.concat([

    { value: 'objects', label: 'Learning objects', icon: LMSStructurePanel.ICON.material,
      /* 🚩 TWO LEVELS, NOT THREE, AND THE ORDER IS REVERSED (owner call
         2026-12-15: *"bring create menu here outside itself. make add existing
         as first option, next upload and after that a divider and then create
         header with all LOs list"*). Add existing, Upload, a separator, then a
         *Create* category label (`DOM-99`'s `heading`, SDS Contextual Menu *With
         Category Labels*) over the types that used to sit a level deeper under
         *Create new*. Same shape as `OBJ-01`'s + Add object since the same day.
         This reverses 2026-09-24's *create actions on top* and 2026-09-09's
         *types inside the nested menu under Create* for this menu.
         🚩 Assessment and ILT event close the Create list, with no separator of
         their own since the same day: they are still creates, opening a
         different builder. Wording is unchanged throughout. */
      items: [
        /* 🚩 ONE PICKER, ALL THREE KINDS (2026-11-02): one shelf, the same list
           the merged library shows, narrowed by the picker's own Type facet. */
        { value: 'pick:content', label: 'Add existing', icon: LMSStructurePanel.ICON.material },
        /* Straight into the outline (the *Upload and review* route went
           2026-09-02, §12.64). OBJECTS ONLY: an assessment is authored and an
           ILT event is scheduled, so neither is a file to hand. */
        /* *Bulk upload* (owner call 2026-12-15: *"name this bulk upload"*): the
           picker behind it (`#cbObjectFile`) takes several files at once, the
           same name `OBJ-01`'s merged-space menu uses for its many-file row. */
        { value: 'upload', label: 'Bulk upload', icon: ICONS.upload },
        { separator: true },
        { heading: 'Create' },
      ].concat(
        CREATE_TYPES.map(k => ({ value: 'lo:' + k, label: T[k] || k, icon: loTypeIcon(k) })),
        [
          /* No separator above these (owner call 2026-12-15: *"remove divider
             above assessment"*): one Create list under the one label. */
          { value: 'create:assessment', label: 'Assessment', icon: ICONS.check },
          /* ILT is built here as well as borrowed: an event is scheduling, decided
             when the course is planned, not found in a library. */
          { value: 'create:ilt', label: 'ILT event', icon: ICONS.calendar },
        ]) },
  ]), value => {
    if (value === 'section') { addSection(); return; }
    if (value === 'upload') { $('cbObjectFile').click(); return; }
    if (value === 'pick:content') { openPicker('content'); return; }
    if (value === 'create:assessment') { addAssessment(); return; }
    if (value === 'create:ilt') { addIltEvent(); return; }
    addObject(value.slice(3));
  }, {
    align: 'left',
    /* 🚩 MATCHED TO THE ANCHOR ONLY WHERE THE ANCHOR IS THE BLOCK CTA (owner
       call 2026-11-02: *"width of this menu should be same as the width of 'Add
       content' CTA"*). `+ Add content` takes the whole 313px rail, and
       `DOM-99`'s own 216–300px bounds left a menu visibly narrower than the
       button that opened it. The empty section's add is a 24px ICON button on
       the same handler — matching that one would produce a 24px menu — so the
       class is asked rather than the option being passed blind. */
    matchAnchor: !!(anchor && anchor.classList
      && anchor.classList.contains('spanel__add--block')),
  });
}

/* CREATE AN ASSESSMENT IN PLACE (owner call 2026-09-09: *"integrate this exact
   container in the course builder's Assessment ▸ Create new flow"*).
   -----------------------------------------------------------------------------
   `addObject`'s contract for the third entity: a PENDING node in the outline and
   `DOM-147` — `ASM-02.C`'s container — open on it in the pane. Pending means it
   is not in the assessment library yet; it joins when the course publishes.

   🚩 ADD EXISTING IS UNTOUCHED, by owner call. A borrowed assessment still
   resolves to `DOM-93`'s player in this pane: it is previewed from inside a
   course, not edited there. */
function addAssessment() {
  if (!window.LMSAssessmentAuthoring) {
    LMSToast.error('The assessment builder is not loaded on this page.');
    return;
  }
  const where = insertionPoint();
  const record = LMSAssessmentAuthoring.blank();
  const node = {
    kind: 'object',
    id: `obj_pending_asm_${Math.random().toString(36).slice(2, 9)}`,
    itemType: 'assessment',
    pending: true,
    objectType: 'assessment',
    title: '',
    status: 'draft',
    skills: [],
    descriptionHtml: '',
    /* The whole assessment lives on the node until publish — the same place a
       course-created ILT keeps its event, and for the same reason: writing to
       the library before the course is published would leave an orphan there if
       the course is abandoned. */
    asmRecord: record,
  };
  where.list.splice(where.index, 0, node);
  if (where.section) { where.section.collapsed = false; }

  touch();
  state.view = `lo:${node.id}`;
  renderAll();

  LMSToast.show('New assessment added to the outline — it joins the library when you publish.');
}

/* `renderIltRef` IS GONE (2026-09-09). A referenced event was shown read-only
   with a link to `ILT-02`; the owner's call is that both routes open the builder
   in edit mode, so there is one pane for an ILT in a course and not two. */

/* CREATE AN ILT EVENT IN PLACE (owner call 2026-09-09).
   -----------------------------------------------------------------------------
   The same contract `addObject` has for a learning object: a PENDING node in the
   outline and the editor open on it in the pane, so the row and the thing that
   fills it appear together. Pending means it is not in the ILT module yet — it
   joins when the course is published, which is the rule every other
   created-here record follows.

   The record's shape is `DOM-145`'s, which is `ILT-02`'s — the same component
   draws both, so a course-created event is readable by the ILT module without
   translation. */
function addIltEvent() {
  if (!window.LMSIltBuilder) {
    LMSToast.error('The ILT builder is not loaded on this page.');
    return;
  }
  const where = insertionPoint();
  /* One session to start. `ILT-02` opens a NEW event empty, because its empty
     state is the call to action on a page of its own; here the pane is already
     a form and an event with no batch cannot be taken by anybody, so the first
     one is there to fill in. */
  const record = LMSIltBuilder.blank();
  record.sessions = [];
  const node = {
    kind: 'object',
    id: `obj_pending_${record.id || Math.random().toString(36).slice(2, 9)}`,
    itemType: 'ilt',
    pending: true,
    objectType: 'ilt',
    title: '',
    status: 'draft',
    skills: [],
    descriptionHtml: '',
    /* The whole event lives on the node until publish — there is no ILT store to
       write to yet (§12.88), and inventing one from the course builder would put
       the module's data under the wrong owner. */
    iltRecord: record,
  };
  where.list.splice(where.index, 0, node);
  if (where.section) { where.section.collapsed = false; }

  touch();
  state.view = `lo:${node.id}`;
  renderAll();

  LMSToast.show('New ILT event added to the outline — it joins the ILT module when you publish.');
}

/* The object shelf, flattened parent-before-child. Used by both `DOM-78` and
   `DOM-116` from this page, because neither can read `LMSFolders` here — it is
   bound to course folders. */
function objectFolderRows() {
  const raw = window.LMS_OBJECT_FOLDERS || [];
  const out = [];
  const walk = parentId => raw
    .filter(f => (f.parentId || null) === parentId)
    .forEach(f => { out.push(f); walk(f.id); });
  walk(null);
  return out;
}
/* DROP FILES ONTO THE STRUCTURE — REMOVED WITH THE V2 SHELL (owner call
   2026-09-28). `DOM-120` in course context bound its dragenter/over/leave/drop
   to `#cb2` and guarded on `state.v2view === 'structure'`, so it only ever
   existed in the two-panel shell; classic has no structure destination for a
   file to land on. The upload route it shared is untouched — `cbObjectFile`
   below still runs `DOM-116` in `direct` mode and still commits through
   `addRecordsToOutline`, so + Add ▸ Upload works exactly as it did. What is
   gone is the GESTURE. See §12.122. */
/* =============================================================================
   Upload, straight into the structure
   -----------------------------------------------------------------------------
   `DOM-116` in `direct` mode: it reads the files, applies the per-type size
   limits, builds the records and reports whatever it refused — all the work it
   already does — and commits without showing its staging form. This page then
   does exactly what it does after the staged commit, which is why `onDone` is the
   same shape both times.

   The accept list is derived from `GLB-22`'s `EXT_MAP`, not typed out: a type
   added to the reader has to become pickable without a second edit here.
   ========================================================================== */

$('cbObjectFile').accept = Object.keys(LMSFileRead.EXT_MAP).map(e => '.' + e).join(',');

$('cbObjectFile').addEventListener('change', e => {
  const files = [...(e.target.files || [])];
  e.target.value = '';                       // so the same file can be picked twice
  if (!files.length) { return; }
  if (!window.LMSBulkUpload) {
    LMSToast.error('The upload module is not loaded on this page.');
    return;
  }
  LMSBulkUpload.open({
    context: 'course',
    direct: true,
    files,
    folderId: null,
    folders: objectFolderRows,
    onDone: addRecordsToOutline,
  });
});

/**
 * Records → outline nodes.
 *
 * Extracted when `Upload` gained a direct path, when the staging panel was the
 * other route in and the two had to report their effect on the course
 * identically. "Upload and review" is gone (owner call 2026-09-02), so the
 * direct path and the structure dropzone are what reach this now — still a
 * function rather than inlined, because that is two callers.
 *
 * **The records arrive PUBLISHED, not draft.** An owner call about intent rather
 * than a technical requirement — a draft object in a course is perfectly legal,
 * `addObject()` does it and says so — but an admin dropping six files into a
 * course they are building has already decided those files are content, and
 * leaving them draft means a trip to `OBJ-01` to publish six things they just
 * added on purpose.
 *
 * 🚩 That bypasses the skills-before-publish rule (`L2`, `OBJ-03.2`): the objects
 * land published and untagged, which is a real gap in the moat, switched off
 * deliberately rather than overlooked. See `PUBLISH_REQUIRES_SKILL` in
 * `lms-bulk-upload.js` and master reference §12.39.
 *
 * The insertion point is resolved per BATCH, not per record, so six files land as
 * six adjacent rows in the order they were listed rather than as six separate
 * drops each re-reading `state.view`.
 */
function addRecordsToOutline(records) {
  if (!records || !records.length) { return; }
  const where = insertionPoint();
  const nodes = records.map(rec => {
    /* Same as `addObject()`: one course holds it, and `OBJ-01`'s "used in"
       column reads this. A new object reporting 0 while sitting in a course is
       the library disagreeing with the builder. */
    LMSObjectStore.setUsedIn(rec.id, 1);
    return { kind: 'object', ref: rec.id, id: rec.id, itemType: 'object' };
  });
  where.list.splice(where.index, 0, ...nodes);
  if (where.section) { where.section.collapsed = false; }
  touch();
  /* The last one added, so the pane shows something that was just created —
     but not each in turn, which would flash six previews. */
  state.view = `lo:${nodes[nodes.length - 1].id}`;
  renderAll();

  const n = nodes.length;
  /* "ADDED", not "published and added" (2026-09-22). `DOM-116` creates drafts in
     both contexts now — an upload here is course content that is not ready yet,
     not a publish — and the toast has to say which, because the outline row
     beside it is about to show a Draft badge. What happens next is the half the
     admin needs: they publish with the course, once each has a skill (`L2`). */
  LMSToast.success(n === 1
    ? '1 object added to the course as a draft — it publishes with the course.'
    : `${n} objects added to the course as drafts — they publish with the course.`);
}

/**
 * Picked content lands where a new object would: inside the section you are
 * looking at, otherwise beside the object you are looking at, otherwise at the
 * end. Forty rows added by one gesture arrive together and are removed from the
 * picker the same way — its own Remove is the way back, not the toast.
 */
function openPicker(source) {
  /* One name for the entity, used for the reference's `itemType`, for which
     repository it resolves against, and for which ids count as already-added.
     🚩 `null` ON THE MERGED SHELF (2026-11-02), where there is no single answer
     — every read below asks the RECORD instead. Written as an absence rather
     than defaulted to `'object'`, because a default here would silently file an
     assessment as an object and the outline would resolve it against the wrong
     repository for ever. */
  const itemType = source === 'content' ? null
                 : source === 'assessments' ? 'assessment'
                 : source === 'ilt' ? 'ilt' : 'object';
  /* The kind a merged row is, from the marker the picker's adapter puts on it —
     the same `__kind` `OBJ-01`'s table reads. One resolver, used for the node's
     `itemType` and for the already-added test, so the two cannot disagree about
     what a row is. */
  const kindOf = r => (r && r.__kind === 'assessment' ? 'assessment'
                     : r && r.__kind === 'ilt' ? 'ilt' : 'object');
  const TITLE = { assessments: 'Add assessments', ilt: 'Add ILT events',
                  objects: 'Add learning objects', content: 'Add content' };
  LMSContentPicker.open({
    source,
    title: TITLE[source] || TITLE.objects,
    /* A getter, not a snapshot: the panel stays open across row actions and has to
       see its own effects, so it asks the course rather than being told once.
       🚩 THE MERGED SHELF NEEDS THE UNION. `existingIds` filters the outline by
       one `itemType`; handed the merged list it would mark objects as already
       added and leave every assessment and event tickable a second time. */
    existingIds: () => (itemType ? existingIds(itemType)
      : new Set([...existingIds('object'), ...existingIds('assessment'), ...existingIds('ilt')])),

    onAdd: records => {
      const nodes = records.map(r => ({
        kind: 'object', ref: r.id, id: r.id, itemType: itemType || kindOf(r) }));
      const where = insertionPoint();
      nodes.forEach((n, i) => where.list.splice(where.index + i, 0, n));
      if (where.section) { where.section.collapsed = false; }
      touch();
      /* Only follow the selection into the pane when the panel has closed on us —
         moving the view under an open panel changes something nobody can see. */
      if (!LMSContentPicker.isOpen || !LMSContentPicker.isOpen()) {
        state.view = `lo:${nodes[nodes.length - 1].id}`;
      }
      renderAll();
      LMSToast.success(
        records.length === 1
          ? `“${records[0].title || records[0].name}” added to the course.`
          : `${records.length} items added to the course.`);
    },

    onRemove: records => {
      /* Position is captured because `detach` needs it — the picker's Remove and
         the outline's own Remove behave identically. */
      const removed = records.map(r => ({ rec: r, at: locate(r.id) })).filter(x => x.at);
      removed.forEach(x => detach(x.rec.id));
      if (state.view.startsWith('lo:') && removed.some(x => `lo:${x.rec.id}` === state.view)) {
        state.view = 'info';
      }
      touch(); renderAll();
      LMSToast.show(
        records.length === 1
          ? `“${records[0].title || records[0].name}” removed from the course.`
          : `${records.length} items removed from the course.`);
    },
  });
}

/**
 * Where the next item goes, shared by the picker and by Add new.
 *
 * THE END OF THE OUTLINE, which means the LAST section (owner-reported
 * 2026-09-08: "when adding a new object it should get added to the last section
 * of the course structure panel — right now it gets added to the first section
 * by default").
 * -----------------------------------------------------------------------------
 * It used to add BESIDE THE SELECTED OBJECT, on the reasoning that "next to what
 * you are looking at" is the most specific answer available. That reasoning is
 * what produced the reported behaviour: an outline opens with its first object
 * selected, so the first Add of a session landed in section one — above content
 * the admin had already ordered, and nowhere near where they were working.
 *
 * Building an outline is append-shaped. You add to the end and then move things
 * if you must, which is what the drag handles and Move to section are for. So
 * the default is now the end, and only an EXPLICIT statement of intent
 * overrides it:
 *
 *   1. `activeSectionId` — the admin created, renamed, or opened the kebab of a
 *      particular section. That is a deliberate act naming a place.
 *   2. Otherwise the LAST section in the outline.
 *   3. Otherwise the root, at the end — a course with no sections at all.
 *
 * The selected object no longer participates. Selection here is a side effect of
 * reading, not a statement about where the next thing belongs.
 */
function insertionPoint() {
  if (state.activeSectionId) {
    const sec = findSection(state.activeSectionId);
    if (sec) { sec.items = sec.items || []; return { list: sec.items, index: sec.items.length, section: sec }; }
  }
  /* `filter().pop()`, not `[state.outline.length - 1]`: the last NODE can be a
     loose object sitting after the sections, and appending into that is not a
     section at all. */
  const last = state.outline.filter(n => n.kind === 'section').pop();
  if (last) {
    last.items = last.items || [];
    return { list: last.items, index: last.items.length, section: last };
  }
  return { list: state.outline, index: state.outline.length, section: null };
}

/* =============================================================================
   The panel behind the outline's three icon tiles
   -----------------------------------------------------------------------------
   Owner call 2026-09-08: Course material, Settings and User assignments each
   open "their own panels that will have the same details that are currently
   built in their own pages".

   THE SAME DETAILS, RENDERED BY THE SAME FUNCTIONS — which is the whole reason
   this is thirty lines and not three new surfaces. `settingsPageHtml()` and the
   assignments pair already build their own markup independently of the page that
   hosted them, and Course material is `renderMaterial()`. So each tile is a
   title plus a call, and there is exactly one copy of every field.

   Settings takes its `pills` nav rather than the `side` column: the panel is
   ~520px and a category column beside a form inside it would be a nav next to a
   nav in a space too narrow for either. `CRS-03.V2` made the same call for the
   same reason.
   ============================================================================= */
const SIDE_PANELS = {
  material: {
    title: 'Course resources',
    /* NO SUBTITLE (owner call 2026-09-24: *"remove this text"*). It read
       *Resources for the whole course*, written to separate these files from an
       OBJECT's attachments — a real distinction, and one the title already makes:
       this panel is reached from the course's own paperclip and is headed *Course
       resources*, where the object's is reached from an object and headed
       *Resources*. The line was the distinction stated a second time, in smaller
       type, to someone who had just made the choice that led here.

       `meta: ''` rather than deleting the key — `openSidePanel` hides the span
       when there is nothing in it (an empty one still took its line height and
       left the title floating above a gap), so the empty string is the supported
       way to say "no subtitle" and the two other panels keep theirs. */
    meta: '',
    /* Medium (760px), not the default Large (owner call 2026-09-09). The body is
       a dropzone and a list of one-line file rows — at 960 the name sat at the far
       left of a row whose actions were 700px away. Publish settings keeps Large
       because it is the only one of the three carrying a two-column form. */
    size: 'medium',
    /* `head: ''` — the panel's own head already says "Course material" and what
       it is for, and the block's default head said both again one line below it,
       in a bigger type size. Same reason `CRS-03.V2` passes its rail's head
       here: whoever hosts this block owns the heading. */
    body: () => renderMaterial({ head: '' }),
  },
  settings: {
    /* *Course Configuration* (owner call 2026-10-13), renamed everywhere the
       words are shown — this panel head, the stepper's step 3, and the pencil
       tooltip in `DOM-131`'s summary.
       -----------------------------------------------------------------------
       *Publish settings* named the MOMENT these settings are read rather than
       the thing they are. Most of them are not about publishing at all — a
       recurrence interval, a category, a survey form and a set of custom fields
       go on mattering for as long as the course exists, and several are edited
       long after it went live. The old name also quietly told an admin that
       anything they did here was part of a publish, which is the opposite of
       true for the one surface they return to most.

       🚩 KEYS UNCHANGED. `settings`, `publish` and `?tab=settings` are all still
       spelled the way they were; this is a label change, and renaming the
       routing to match would break every cross-page link to make a string agree
       with a heading nobody reads twice. */
    title: 'Course Configuration',
    /* NO SUBTITLE (owner call 2026-09-09). "Everything configured before this
       course goes live" restated the title in a longer sentence — the panel is
       called Publish settings and its first category is on screen beneath it, so
       the line was a caption for something already legible. `Course material`
       keeps its own: that one says what the files ARE, which the title does not. */
    meta: '',
    /* `side`, not `pills` (owner call 2026-09-09): *"use the 2 column layout
       here — on the left the outline, on right the settings full scroll page"*.
       At 960px the panel has room for both, and the column is the better nav of
       the two — eight categories in a row wrapped to two lines and cost the form
       80px of height before it started. `CRS-03.V2` keeps `pills`, where the
       left of the stage belongs to the rail. */
    body: () => settingsPageHtml('side'),
    /* The form scrolls inside itself, so its position is what has to survive a
       repaint — `rerender` restores `scrollTop` from this selector. */
    scroller: '.cb-settings-page',
    /* Both bind to the markup that was just written, so they re-run on every
       repaint rather than once at load, when the body did not exist. */
    after: () => { syncSettingsErrors(); bindSettingsScrollspy(); },
  },
  assignments: {
    title: 'User assignments',
    /* Not "and how they are doing" any more: the metrics column is gone (below),
       so the panel would have promised a number it does not show. */
    meta: 'Who this course is assigned to',
    size: 'medium',   /* same call, same reason: one column of segment cards */
    /* No metrics column, and no head on the block — the same two removals
       `CRS-03.V2` made on 2026-09-02, now that this shell hosts the same view.
       "How it is landing" was three tiles reading `state.stats`, a number the
       record carries and nothing updates, sitting beside the segment picker,
       which is where you DECIDE the audience rather than where you read it.
       `--solo` gives the picker the full measure the pair used to share. */
    body: () => `<div class="cb-assign cb-assign--solo cb-assign--panel">
        ${assignActionsHtml({ head: false })}
      </div>`,
  },
};

let sidePanelKey = null;

function openSidePanel(key) {
  const spec = SIDE_PANELS[key];
  if (!spec) { return; }
  /* A second press on the lit tile closes it, so the tile is a toggle rather
     than a one-way door — the same behaviour `OBJ-02`'s Settings button has. */
  if (sidePanelKey === key) { closeSidePanel(); return; }

  sidePanelKey = key;
  $('cbSideTitle').textContent = spec.title;
  /* Hidden when empty, not just blanked — an empty span still takes its line
     height and left the title floating above a gap. */
  $('cbSideMeta').textContent = spec.meta || '';
  $('cbSideMeta').hidden = !spec.meta;
  /* Width per surface, set BEFORE `is-open` so the panel slides in at the width
     it will keep — toggled after would animate the width as well as the slide. */
  $('cbSidePanel').classList.toggle('lo-panel--medium', spec.size === 'medium');
  $('cbSidePanel').classList.add('is-open');
  $('cbSidePanel').setAttribute('aria-hidden', 'false');
  $('cbSideBackdrop').classList.add('is-open');
  renderSidePanel();
}

/**
 * Repaint whichever panel is open.
 *
 * Separate from `openSidePanel` because it runs on every mutation, not on the
 * press: `renderBody()` calls it, and half of that function's sixteen callers
 * edit a field this panel is displaying. Through `rerender` rather than
 * `innerHTML =`, so the caret stays in the field being typed into and a
 * half-scrolled settings form does not jump back to the top on every keystroke.
 */
function renderSidePanel() {
  if (!sidePanelKey) { return; }
  const spec = SIDE_PANELS[sidePanelKey];
  if (!spec) { return; }
  rerender($('cbSideBody'), spec.scroller || null, spec.body());
  if (spec.after) { spec.after(); }
  markSideTile();
}

function closeSidePanel() {
  sidePanelKey = null;
  $('cbSidePanel').classList.remove('is-open');
  $('cbSidePanel').setAttribute('aria-hidden', 'true');
  $('cbSideBackdrop').classList.remove('is-open');
  /* Emptied on close: the settings body holds a live scrollspy and the
     assignments body a segment picker, and leaving either mounted behind a
     hidden panel leaks a live component behind a closed door. */
  $('cbSideBody').innerHTML = '';
  markSideTile();
}

/* Which tile is lit. Re-read from the DOM rather than tracked, because the panel
   re-renders whenever the outline does. */
function markSideTile() {
  document.querySelectorAll('[data-sp-tile]').forEach(t => {
    t.classList.toggle('is-active', t.dataset.spTile === sidePanelKey);
  });
}

/* ---- Publishing an item from inside the course (owner call 2026-09-22) ------
   *"In the kebab menu per LO there will be an option to publish these items
   individually. If not, when the user is publishing the course, all LOs in other
   than published state will be published automatically."*

   That answers §12.109 — nothing blocks, and nothing is left behind either. The
   two halves are one rule with two moments: an admin who wants an object live
   NOW does it from its row, and an admin who does not think about it at all gets
   it done by publishing the course, which is the moment they are asserting the
   whole thing is ready.

   WHAT IS PUBLISHABLE. An object or an assessment whose status is anything but
   `published` — including `archived`, which cannot get here any more (`DOM-100`
   refuses it) but could already be in an old course. A PENDING object (created
   in this course, no `ref`) is deliberately NOT publishable from here: it does
   not exist in the library yet, and `commitPendingObjects` is what puts it
   there — at which point the course publish catches it in the same pass. `L2`'s
   gate is the one exception that still refuses, and it refuses out loud.
   --------------------------------------------------------------------------- */
function publishableItem(o) {
  return !!o && !!o.status && o.status !== 'published';
}

/* `L2`: an object with no skill cannot be published. Stated here rather than
   assumed, because the course publish runs the same check over many at once and
   has to be able to say which ones it could not do. */
function publishBlockedReason(o) {
  if (!o) { return 'It is no longer in the library.'; }
  /* ARCHIVED IS NOT AUTO-PUBLISHED, and this is a deliberate narrowing of
     *"all LOs in other than published state"*.
     -------------------------------------------------------------------------
     Draft and unpublished are both "not live YET" — nobody has decided against
     them, so taking them live with the course is finishing the job. Archived is
     the opposite: somebody WITHDREW it, and publishing a course should not
     silently reverse that. The product already says so twice — `DOM-100` refuses
     to let an archived object be added at all (owner call, same day), and
     `OBJ-01`'s kebab offers Restore as the only move out of the archive. Auto-
     publishing one would make this the third answer to the same question.
     It can only be here because it was archived AFTER being added. Reported, not
     silently skipped — an admin who meant it can remove it or restore it.
     🚩 If the owner meant archived too, this is one line. §12.111. */
  if (o.status === 'archived') {
    return 'It is archived — restore it in the library, or remove it from the course.';
  }
  /* 🚩 THE SKILL GATE FOLLOWS THE SKILL FIELD (owner-reported 2026-10-06:
     *"i think there is still a mandatory skill field attached to a LO which we
     removed from its settings, i think because of this the course is getting
     published but not the LO"*). Exactly right, and it had been true since
     2026-09-09: `SHOW_LO_TAXONOMY` was turned off that day (*"hide skills and
     competencies at LO level"*), so no object anywhere in the product can be
     given a skill — while this line went on refusing every object that has
     none. The course published, every object in it was refused, and the toast
     named a field the admin could not find.
     🚩 `L2` IS NOT RE-OPENED. The locked decision stands: an object needs a
     skill to go live. What changed is that a gate cannot be enforced against a
     field the product has withdrawn — so the rule now sleeps exactly as long as
     the field is hidden, and wakes with it, because it reads the panel's own
     flag instead of a second copy. §12.85 asked for this the other way round
     (surface Skills for a pending object); if the owner would rather have the
     field back than the rule asleep, that is the one-line alternative and it is
     still open. */
  const loTaxonomyOn = !window.LOAuthoringPanel
    || !LOAuthoringPanel.SHOW_LO_TAXONOMY || LOAuthoringPanel.SHOW_LO_TAXONOMY();
  if (loTaxonomyOn && (o.itemType || 'object') === 'object' && !(o.skills || []).length) {
    return 'It needs a skill before it can be published (L2).';
  }
  return null;
}

/* One item, from its own row. Writes through the STORE — the object belongs to
   the library, not to this course, so publishing it here is the same write
   `OBJ-01`'s row makes and every other course sees it immediately. */
function publishItem(id) {
  const o = findObject(id);
  if (!o) { return; }
  const why = publishBlockedReason(o);
  if (why) { LMSToast.error(`“${o.title || 'This item'}” was not published. ${why}`); return; }

  if ((o.itemType || 'object') === 'assessment') {
    if (window.LMSAssessmentStore) {
      const rec = LMSAssessmentStore.get(o.ref || o.id);
      if (rec) { LMSAssessmentStore.save(Object.assign({}, rec, { status: 'published' })); }
    }
  } else if (window.LMSObjectStore) {
    const rec = LMSObjectStore.get(o.ref || o.id);
    if (rec) { LMSObjectStore.save(Object.assign({}, rec, { status: 'published' }), { source: 'CRS-03' }); }
  }
  renderAll();
  LMSToast.success(`“${o.title}” published.`);
}

/* Everything in the course that is not published yet, resolved. The course's own
   publish calls this AFTER `commitPendingObjects`, so an object created in this
   session is in the library by then and is caught here like any other. */
function unpublishedItems() {
  return allObjects()
    .map(resolve)
    .filter(o => o && o.status && o.status !== 'published');
}

/* 🚩 MODULE LEVEL, NOT INSIDE `openRowMenu`. It was declared in that function
   AFTER the array that reads it — same scope, so every row kebab would have
   thrown `Cannot access 'SHOW_ITEM_PUBLISH' before initialization`. A build flag
   belongs beside the other module constants anyway.
   See the note on the `publish-item` row for why it is off. Paired with
   `lms-structure-panel.js`'s `SHOW_ITEM_STATUS`: the badge and this action are
   one owner call across two files, and turning one back on without the other
   would leave the outline naming a state it offers no way to change. */
const SHOW_ITEM_PUBLISH = false;

function openRowMenu(id, anchor) {
  const sec = findSection(id);
  const obj = findObject(id);
  if (!sec && !obj) { return; }
  /* Opening a section's own menu is the clearest statement of "this is the
     section I am working in", and with sections no longer selectable it is one
     of the few left — so it sets the anchor a later Add reads. */
  if (sec) { state.activeSectionId = sec.id; }

  const items = sec
    ? [
        /* ONE entry (owner call 2026-09-30: *"the kebab menu for section will
           only have delete section since settings will move to this section"*).
           -----------------------------------------------------------------
           Settings left because the pane holds them now, and a menu item that
           opens a dialog duplicating the pane you can reach by clicking the row
           is the same one-action-in-two-places that took Rename out on
           2026-09-02. What is left is the one thing a pane cannot offer about
           itself: destroying it. */
        { value: 'remove', label: 'Delete section', danger: true },
      ]
    /* No "Open", and no "Edit" either (owner call 2026-09-08). A menu whose first
       entry repeats the gesture that reached the menu is a wasted line at the top
       of every row's actions — and both of those did: selecting the row opens the
       object EDITABLE in the pane. Settings stays, because the drawer is the one
       thing that route does not reach on its own. */
    : [
        { value: 'settings', label: 'Settings' },
        /* 🚩 PUBLISH THIS ONE IS HIDDEN (owner call 2026-10-05: *"hide these
           statuses and the publish action inside the kebab menu for each
           object"*), behind `SHOW_ITEM_PUBLISH`.
           -------------------------------------------------------------------
           It was added 2026-09-22 (*"in the kebab menu per LO there will be an
           option to publish these items individually"*) and its own note already
           carried the reason it is now going: *publishing the COURSE publishes
           whatever is left, so this row is the way to do one early rather than
           the only way to do it at all*. An early publish is a convenience, and
           the cost of keeping it is a second route to an outcome the primary
           action already guarantees — on the same menu as Settings, Move and
           Remove, which are things only this menu does. `DOM-131`'s Content
           readiness is where anything unpublishable is named now.

           🚩 FLAGGED, NOT DELETED. `publishableItem` and the `publish-item`
           handler are untouched and still correct; a bulk-publish or readiness
           surface would need exactly this. §12.173. */
        ...(SHOW_ITEM_PUBLISH && publishableItem(obj) ? [{ value: 'publish-item', label: 'Publish' }] : []),
        { separator: true },
        moveToSectionItem(id),
        { separator: true },
        { value: 'remove', label: 'Remove from course', danger: true },
      ];

  /* Left-aligned, so the menu opens to the RIGHT of the row rather than back over
     the outline. A kebab menu that covers the list it was opened from hides the
     other rows — including the one you are about to compare against — and here
     there is a whole 9-column pane to the right doing nothing. */
  LMSMenu.open(anchor, items, value => {
    /* BOTH removals are CONFIRMED now (owner call 2026-11-02 for the object; the
       section was always confirmed). They confirm for different reasons and say
       different things — a section states the count of items that come out with
       it, an object distinguishes a library reference (recoverable) from a
       pending object (discarded) — see `confirmRemoveItem` and
       `confirmDeleteSection`. */
    if (value === 'publish-item') { publishItem(id); return; }
    if (value === 'remove') { sec ? confirmDeleteSection(sec) : confirmRemoveItem(id); return; }
    /* `move:new` before the generic branch — `slice(5)` would read it as a
       section id called "new" and `findSection` would return nothing, which is
       the silent-no-op shape. */
    if (value === 'move:new') { moveToNewSection(id); return; }
    if (value.startsWith('move:')) { moveToSection(id, value.slice(5) || null); return; }
    /* `'edit'` is gone from the object menu but `openObjectPanel` still takes it
       — the pane's route sends it. This branch handles the one value the menu can
       still send. */
    if (value === 'settings') { openObjectPanel(id, 'settings'); }
  }, { align: 'left' });
}

/**
 * Drag is the fast path for moving an item; this is the reachable one. A long
 * outline makes dragging from the bottom of section four to the top of section one
 * a scroll-and-hold, and it is the only route at all for anyone not using a mouse.
 *
 * The item's current home is left out — moving something to where it already is
 * is not an option, it is a no-op wearing one.
 */
function moveToSectionItem(id) {
  const here = locate(id);
  const sections = state.outline.filter(n => n.kind === 'section');
  const targets = [];

  /* 🚩 NO HINTS ON THE TARGETS (owner call 2026-10-05: *"remove sub texts from
     the nested options"*). Each target carried a second line — *Out of any
     section*, *3 items*, *Creates it and opens it to be named* — and in a
     DESTINATION list that is the wrong kind of help: the admin is picking a
     place, and a count of what is already in it is a fact about the place rather
     than a reason to choose it. The rows are section names now, which is what
     the reader is matching against. The counts are still on the outline itself,
     one glance to the left.

     *Top level* became **Out of all sections** in the same call — it named the
     tree's vocabulary where every other row names a section, and the thing the
     admin is choosing is not a level, it is the absence of one. The old hint had
     been carrying that meaning; now the label does, and the hint is redundant
     rather than removed. */
  if (here && here.sectionId !== null) {
    targets.push({ value: 'move:', label: 'Out of all sections' });
  }
  sections
    .filter(sec => !here || here.sectionId !== sec.id)
    .forEach(sec => targets.push({ value: `move:${sec.id}`, label: sec.title }));

  /* 🚩 THERE IS NO *NOWHERE TO GO* ANY MORE (owner call 2026-10-01: *"if no
     section is created, still have move to section active and on clicking create
     a section and move it to that space, land on the section details so that
     user can rename"*).
     -----------------------------------------------------------------------
     It used to disable itself and explain why — *Add a section first* with no
     sections, *Already the only place it can go* with one. Both were honest and
     both were the same mistake: a menu row that tells you to go and do something
     else, in a product where the something else is one click away, from a menu
     that could have done it for you. **Making a section IS a way to move an
     item**, so it is a target like any other.

     The second hint dissolves for the same reason and is removed with it —
     leaving it would mean one disabled state surviving the argument that killed
     the other. An object alone in the only section can now be moved into a new
     one, which is exactly how a second section gets started.

     `move:new` is a VALUE, not a submenu, when there is nothing else to offer:
     with no sections the row has one possible outcome, and wrapping one outcome
     in a flyout is the kebab-with-one-entry shape this repo has now removed
     three times. */
  if (!targets.length) {
    return { value: 'move:new', label: 'Move to a new section' };
  }
  targets.push({ separator: true });
  targets.push({ value: 'move:new', label: 'New section…' });
  /* **Move to**, not *Move to section* (owner call 2026-10-05). The submenu is
     no longer only sections — *Out of all sections* is one of its rows — and the
     shorter label is also the one `GLB-29` uses everywhere a record is moved, so
     the verb reads the same in a kebab here as it does on a listing. */
  return { label: 'Move to', items: targets };
}

/* Create a section, put this item in it, and land on it ready to be named — one
   gesture, because the admin asked for a move and a section they have to name is
   the cost of that move, not a second task. `addSection` already does the landing
   half (it opens the pane and selects the title), so this adds the move and
   lets it finish. ORDER MATTERS: the item moves BEFORE `addSection` paints, or
   the pane renders a section that is empty and then silently gains a row. */
function moveToNewSection(id) {
  const from = locate(id);
  if (!from) { return; }
  const n = state.outline.filter(x => x.kind === 'section').length + 1;
  const sec = { kind: 'section', id: uid('sec'), title: `Section ${n}`, collapsed: false,
                unlockOnPrevious: 0, description: '', items: [] };
  state.outline.push(sec);
  moveToSection(id, sec.id);
  /* `moveToSection` has already touched and repainted; this is the landing. */
  state.activeSectionId = sec.id;
  state.view = `sec:${sec.id}`;
  touch();
  renderAll();
  /* The same two lines `addSection` ends on: selected, not just focused, because
     *Section 2* is a placeholder to type over rather than a value to append to. */
  const input = $('cbSecTitle');
  if (input) { input.focus(); input.select(); }
  LMSToast.success(`Moved into “${sec.title}”.`);
}

function moveToSection(id, sectionId) {
  const from = locate(id);
  if (!from) { return; }
  const target = sectionId ? findSection(sectionId) : null;
  if (sectionId && !target) { return; }

  /* Appended, not inserted: the menu says which section, never which position, so
     promising a position would be inventing one. Drag is the gesture for that. */
  const index = target ? (target.items || []).length : state.outline.length;
  moveNode({ id, sectionId, index });

  const node = findObject(id);
  const where = target ? `“${target.title}”` : 'the top level';
  LMSToast.show(`“${node ? node.title : 'Item'}” moved to ${where}.`);
}

/**
 * An object's title, renamed from the structure view.
 *
 * The write goes to the LIBRARY record through `GLB-17`, not to the outline node,
 * because the node is a `{ref}` and carries no title of its own — the panel is
 * showing the resolved library title. That is also what makes the rename appear
 * in `DOM-78`'s Details tab automatically: the panel reads the same record, so
 * there is nothing to keep in sync.
 *
 * 🚩 It therefore renames the object EVERYWHERE it is used, not just in this
 * course. That is the honest consequence of one object being shared by several
 * courses, and it is what "update the title field in the details panel" asks
 * for — but it is worth knowing before renaming something used in six places.
 * `OBJ-01`'s Used In column and `DOM-129` are how to check. §12.56.
 */
function renameObject(id, name) {
  const node = findObject(id);
  if (!node) { return; }
  const ref = node.ref || node.id;
  const rec = window.LMSObjectStore ? LMSObjectStore.get(ref) : null;
  if (!rec) {
    LMSToast.error('That object is no longer in the library, so it cannot be renamed.');
    return;
  }
  if (rec.title === name) { return; }
  const write = title => {
    LMSObjectStore.save(Object.assign({}, LMSObjectStore.get(ref), { title }), { source: 'CRS-03' });
    touch();
    renderAll();
  };
  write(name);
  /* The write goes to the library record, which is where the change landed —
     writing only the row would leave the two disagreeing. */
  LMSToast.success(`Renamed to “${name}”.`);
}

/** The write, wherever the rename came from — inline editor or section view. */
function renameSection(id, name) {
  const sec = findSection(id);
  if (!sec || sec.title === name) { return; }
  sec.title = name;
  touch();
  renderAll();
}

/* `startRename(id)` DELETED 2026-09-28. It was a two-branch wrapper — V2 opened
   the panel's own in-place editor, this shell did `selectView('sec:' + id)` and
   focused `#cbSecName` — and BOTH halves were already dead. The classic half
   since 2026-09-08 (there is no section view: a `sec:` key falls through to
   Course Overview, and `#cbSecName` is markup that no longer exists), and the
   function itself since 2026-09-02, when the row kebab's *Rename* entry was
   removed and left it with no caller at all. Renaming a section is
   `LMSStructurePanel.startRename`, reached from the section name's own pencil and
   from `addSection` — both call the module directly. */

/* Edit and Settings both open `DOM-78` — the SAME panel `OBJ-02` uses, in course
   context. Two entry points, one editor: a course-local copy would drift from the
   repository's the first time either changed. */
function openObjectPanel(id, which) {
  const obj = findObject(id);
  if (!obj) { return; }

  /* An assessment is edited by `DOM-95`, not `DOM-78` — different entity, and its
     question set lives in the survey editor either way. */
  if (obj.itemType === 'assessment') {
    if (!obj.assessment) { LMSToast.error('This assessment is no longer in the library.'); return; }
    if (!window.LMSAssessmentEditor) { LMSToast.show('ASM-02 · the assessment editor is not loaded here.'); return; }
    LMSAssessmentEditor.open({
      assessment: obj.assessment,
      onSave: (target, patch) => {
        Object.assign(target, patch);
        touch(); renderAll();
        LMSToast.success(`Changes saved to “${target.title}”.`);
      },
    });
    return;
  }

  if (!window.LOAuthoringPanel) {
    LMSToast.error('The authoring panel is not loaded on this page.');
    return;
  }

  /* ---- The pane already IS the editor ------------------------------------
     Owner correction 2026-09-08. Selecting the object in the outline is what
     opens the editable version, so there is nothing to "open" here — this just
     selects it, and the gear additionally raises the drawer. `renderView`'s
     `lo:` branch does the mounting.

     THE OTHER BRANCH IS GONE (2026-09-28, with the V2 shell). V2 opened
     `learning-object.html?course=…&node=…` in a new tab, because its stage had
     an unsaved course draft in it and navigating away would have abandoned the
     course. Nothing links to that page's course-scope mode now; the mode itself
     still works if addressed by URL. §12.80's 🚩 — a save in that tab not
     reaching this one — dies with the route that caused it. */
  if (state.view !== `lo:${id}`) {
    /* The one place that switches the view WITHOUT going through `selectView`,
       so `GLB-45`'s commit has to be repeated here — see its note there. Left as
       a hand-rolled switch rather than rerouted through `selectView` because
       this path deliberately skips the pane's scroll reset. */
    commitCourseEdits();
    state.view = `lo:${id}`;
    renderView();
    LMSStructurePanel.render();
  }
  if (which === 'settings') { LOAuthoringPanel.openSettings('details'); }
}

/** The outline NODE for a resolved row — the placement, which is what an
    override belongs to. Not the same thing as the object: one object can sit in
    a course twice, and the two placements are edited separately. */
function outlineNodeFor(id) {
  return allObjects().find(o => (o.ref || o.id) === id) || null;
}

/**
 * Is this row a LINK to a library object, as opposed to one created here?
 *
 * The one question three surfaces now ask — the pane's content stage, its
 * settings, and the Resources panel this file owns (owner call 2026-10-26).
 * Written once because the three have to agree: a pane that locks and a
 * Resources panel that does not is not a rule, it is a gap.
 *
 * `pending` is the whole test. A pending node IS the record until the course is
 * published (`commitPendingObjects` writes it to the library then), so there is
 * no shared copy for an edit here to leak into. Everything else in the outline
 * points at one.
 */
function isLibraryPlacement(o) {
  return !!o && (o.itemType || 'object') === 'object' && !o.pending;
}

/* =============================================================================
   The content pane IS the editor (owner correction 2026-09-08)
   -----------------------------------------------------------------------------
   "All the edits should happen here in page for learning objects, but with some
   extra functionalities. When a LO object is selected on left, the right should
   open the editable version of that LO that opens in the LO builder. Just that
   the existing attachment button and settings will still be there."

   So selecting an object in the outline no longer renders a read-only `DOM-98`
   stage with a pencil that opened something else. It mounts the SAME editor
   `OBJ-02`'s page mounts, into the same pane — the name editable in place, the
   media with its uploader, the description — and the pane's head keeps the two
   things the editor has no route to: **attachments** and **Settings**, the
   latter opening the Details/Settings drawer.

   WHAT MADE THIS FIDDLY, and the reason for `paneEditorKey`: `renderView()` is
   called by nineteen handlers after any mutation, and it rebuilds the pane's
   innerHTML. Doing that under a mounted editor detaches the editor's own pane
   (and restarts a playing video, and drops a half-typed description). So the
   pane is rebuilt only when the THING BEING EDITED changes; every other
   `renderView` leaves the editor alone and refreshes the head.
   ============================================================================= */

/* `lo:<id>` while an object is in the pane, null when the pane holds something
   else. There is no `new:` key any more — a new object is a pending NODE in the
   outline from the moment it is added, so it has an id like any other. */
let paneEditorKey = null;
/* The title the outline was last drawn with, so a keystroke in some other field
   does not re-render it. */
let lastPaneTitle = null;

/* The frame's buttons, handed to the editor to sit on the name's row (owner call
   2026-09-08). There is no separate `.cb-lo__head` any more: the name, these two
   controls and the derived line are one block, and the editor draws it — see
   `nameFieldHtml`. `data-cb-act` is dispatched from the document, so these work
   wherever in the pane they end up. */
function paneEditorActionsHtml(obj) {
  /* 🚩 THE GEAR ALONE, IN THE PAPERCLIP'S CORNER (owner call 2026-11-24:
     *"update this pattern inside the course as well for all LOs, ILTs and
     assessments"*) — `OBJ-02`'s change, made here too. Resources are
     `GLB-38`'s row under the stage (`belowContent` below), where the files are
     shown rather than counted. The 2026-09-30 note that brought the paperclip
     back to this row is history now: the row it argued about is gone. */
  return `
    <div class="tb-seg">
    <button class="cb-icon-btn${LOAuthoringPanel.settingsOpen() ? ' is-active' : ''}"
            type="button" data-cb-act="lo-settings"
            aria-label="Settings" data-tooltip="Details and settings">${ICONS.gear}</button>
    </div>`;
}

/* `GLB-38`'s resources row under the LO's stage (2026-11-24). Add resources and
   +N more open `DOM-112` (`lo-resources`, the paperclip's old key); the chip's
   preview and delete carry the owning object, which is how this page's shell
   resolves an attachment (`data-cb-attach-open`/`-obj`, and
   `removeMaterialRow`'s `data-cb-mat-ctx`/`-obj`). */
function paneResourcesRowHtml(obj) {
  if (!obj || !window.LMSMaterials || !LMSMaterials.row) { return ''; }
  const id = obj.ref || obj.id;
  return LMSMaterials.row(objectAttachments(id), {
    act: 'data-cb-act="lo-resources"',
    open: 'data-cb-attach-open',
    openAttrs: `data-cb-attach-obj="${esc(id)}"`,
    delAttrs: `data-cb-mat-ctx="attachment" data-cb-mat-obj="${esc(id)}"`,
    /* A library object's resources are edited on its own page (the guard in
       `removeObjectAttachment`), so the chip offers no delete here — not a
       trash that answers with an error. */
    remove: !isLibraryPlacement(findObject(id)),
  });
}

/**
 * Mount the editor into the content pane.
 *
 * `key` is what decides whether this is a fresh mount or a no-op: same key means
 * the same thing is already being edited, so the pane is left exactly as it is.
 */
function mountPaneEditor(key, editorOpts, headOpts) {
  const pane = $('cbPaneBody');
  if (paneEditorKey === key && pane.querySelector('#lapBody')) {
    /* Already editing this. The row's buttons are refreshed in place — the
       attach count and the gear's lit state can both have moved — and the
       editor's pane is left exactly as it is. */
    refreshPaneEditorActions(headOpts.obj);
    return;
  }

  paneEditorKey = key;
  /* A new mount is a different record, so the last-drawn title is not this
     one's — left set, the first keystroke on the new object would be swallowed
     as "no change". */
  lastPaneTitle = null;
  /* Same reason, for the rail's live reading: the buffer belongs to whichever
     placement the pane is editing, and this is a different one. Left set, the
     previous row would keep a mark derived from edits that are no longer
     anywhere. */
  livePlacement = null;
  /* `--fill`, not `sds-scroll`. The editor divides the pane's height between its
     name, its stage and its foot pills `[360-21146]`; a scrolling block parent let
     the stage size to its content instead, and the pills went below the card. The
     STAGE scrolls internally now — see `.cb-lo__editor > .loe__body`. */
  pane.className = 'cb-pane__body cb-pane__body--fill';
  pane.innerHTML = '<div class="cb-lo cb-lo--edit"><div class="cb-lo__editor" id="cbLoEditorHost"></div></div>';

  LOAuthoringPanel.open(Object.assign({
    host: $('cbLoEditorHost'),
    context: 'course',
    folders: objectFolderRows,
    /* Drawn by the editor, ON the name's row. Functions, because the gear's lit
       state changes while the pane stays mounted. */
    nameActions: () => paneEditorActionsHtml(headOpts.obj),
    belowContent: () => paneResourcesRowHtml(headOpts.obj),
    /* The foot's Resources pill. The COURSE owns the attachments panel, so the
       editor asks rather than reaching for it — and `OBJ-02`'s page, which has no
       such panel, simply passes neither and gets no pill. */
    onResources: () => {
      const o = headOpts.obj;
      if (o) { openAttachPanel(o.ref || o.id); }
    },
    onResourceCount: () => {
      const o = headOpts.obj;
      return o ? objectAttachments(o.ref || o.id).length : 0;
    },
    nameMeta: () => headOpts.subtitle || '',
    onSettingsToggle: () => refreshPaneEditorActions(headOpts.obj),
  }, editorOpts));
}

/* Patched in place rather than re-rendered: the name row lives inside the
   editor's pane, and rebuilding that pane to relight one button would take the
   media and the caret with it. */
function refreshPaneEditorActions(obj) {
  if (!paneEditorKey) { return; }
  const box = document.querySelector('#cbLoEditorHost .loe-name__actions');
  if (box) { box.innerHTML = paneEditorActionsHtml(obj); }
  /* …and the resources row under the stage, which counts the same files. */
  const below = document.querySelector('#cbLoEditorHost .lap-below');
  if (below) {
    below.innerHTML = paneResourcesRowHtml(obj);
    below.hidden = !below.innerHTML.trim();
  }
}

/* The pane is about to hold something that is not the editor. */
function releasePaneEditor() {
  if (!paneEditorKey) { return; }
  paneEditorKey = null;
  lastPaneTitle = null;
  livePlacement = null;
  LOAuthoringPanel.close();
}

/* Which fields a placement may override — `GLB-20` owns the diff, so both frames
   that can edit a placement agree about what "changed" means. */
/**
 * The record this placement is showing, BEFORE its own overrides — the exact
 * base `resolve()` builds from.
 *
 * 🚩 WRITTEN ONCE BECAUSE A SECOND READING IS A BUG (2026-10-27). Everything
 * that asks *has this course changed this field* has to ask it against what the
 * pane is actually displaying, which is the pinned version. Asking the LIVE
 * library record instead is subtly catastrophic on a placement that is behind:
 * the pane shows v1, the library is on v3, so every field the versions differ
 * in looks like a course-local edit — and the first Save on a placement nobody
 * touched would FREEZE those fields as overrides, converting an offer to update
 * into a permanent divergence, silently.
 */
function placementBase(refId) {
  const node = outlineNodeFor(refId);
  return Object.assign({}, (window.LMSObjectStore && LMSObjectStore.get(refId)) || {},
                       versionFields(refId, effectiveVersion(node)) || {});
}

function objectOverrides(refId, record) {
  return LMSCourseStore.overridesFor(placementBase(refId), record);
}

/* =============================================================================
   CRS-03.3 · Assignments
   -----------------------------------------------------------------------------
   Two things on one tab, because they answer consecutive questions: who is this for,
   and did it land. The left column assigns; the right reports. They are not two tabs
   because the numbers are the reason you would change the segments.
   ============================================================================= */

const ALL_SEGMENTS = () => window.LMS_SEGMENTS || [];
const segmentById = id => ALL_SEGMENTS().find(x => x.id === id);
const assignedSegments = () => (state.segments || []).map(segmentById).filter(Boolean);

/* Reach, not headcount. Segments overlap — a branch manager is in "People managers"
   AND "Retail floor staff" — so summing the counts double-counts, and the sum is the
   only number this preview can honestly produce without the HCM population to
   intersect against. Said out loud in the label rather than presented as a total. */
const assignedReach = () => assignedSegments().reduce((n, sg) => n + (sg.userCount || 0), 0);

/* The segment typeahead. Same shape as the skill one: filter, list, pick. Already-
   assigned segments are excluded rather than shown disabled — a list of things you
   cannot choose is a list you have to read past. */
function renderSegmentList(term) {
  const box = $('cbSegSearch');
  const list = $('cbSegList');
  if (!box || !list) { return; }

  const q = String(term || '').trim().toLowerCase();
  const taken = new Set(state.segments || []);
  const hits = ALL_SEGMENTS()
    .filter(sg => !taken.has(sg.id))
    .filter(sg => !q || sg.name.toLowerCase().includes(q) || sg.definition.toLowerCase().includes(q))
    .slice(0, 8);

  if (!q && !hits.length) { list.hidden = true; box.setAttribute('aria-expanded', 'false'); return; }

  list.innerHTML = hits.length
    ? hits.map(sg => `
        <button class="lo-add-item cb-seg-opt" type="button" data-cb-seg-add="${esc(sg.id)}">
          <span class="cb-seg-opt__name">${esc(sg.name)}</span>
          <span class="cb-seg-opt__meta">${sg.userCount.toLocaleString()} · ${esc(sg.definition)}</span>
        </button>`).join('')
    : `<p class="cb-seg-opt__none">No User Assignment matches “${esc(term)}”.</p>`;
  list.hidden = false;
  box.setAttribute('aria-expanded', 'true');
}

function addSegment(id) {
  if (!segmentById(id) || (state.segments || []).includes(id)) { return; }
  state.segments = (state.segments || []).concat(id);
  touch(); renderBody();
  /* Focus back in the search box: assigning one segment is usually the first of
     several, so the next thing wanted is another search, not a hunt for the field. */
  const box = $('cbSegSearch');
  if (box) { box.value = ''; box.focus(); }
}

function removeSegment(id) {
  const at = (state.segments || []).indexOf(id);
  if (at === -1) { return; }
  const sg = segmentById(id);
  state.segments = state.segments.filter(x => x !== id);
  touch(); renderBody();
  LMSToast.show(`“${sg ? sg.name : id}” unassigned.`);
}

/**
 * @param {{head?: boolean}} [opts] `head: false` drops the block's own title and
 *   lead — for a host that prints its own, which is what `SIDE_PANELS` does:
 *   leaving these in would be two headings for one view, at two different sizes.
 */
function assignActionsHtml(opts) {
  const chosen = assignedSegments();
  const taken = new Set(state.segments || []);
  const available = ALL_SEGMENTS().filter(sg => !taken.has(sg.id));
  const head = !opts || opts.head !== false;

  return `
    <div class="cb-assign__col cb-assign__actions">
      ${head ? `<h2 class="cb-assign__title">Who takes this course</h2>
      <p class="cb-assign__lead">Assign by User Assignment, not by person: a User Assignment keeps
         working as people join and leave the team it describes.</p>` : ''}

      <!-- DOM-105 · segment picker. A typeahead over saved segments, and beside it the
           way to make one that does not exist yet. -->
      <div class="cb-segpick" id="cbSegPick">
        <label class="cb-field__label" for="cbSegSearch">Add a User Assignment</label>
        <div class="cb-segpick__row">
          <div class="cb-typeahead cb-segpick__field">
            <input class="sds-input" id="cbSegSearch" type="text" autocomplete="off"
                   role="combobox" aria-expanded="false" aria-controls="cbSegList"
                   placeholder="Search User Assignments by name">
            <div class="lo-add-menu cb-typeahead__menu" id="cbSegList" hidden></div>
          </div>
          <button class="cb-segpick__new" type="button" data-cb-act="segment-new">
            ${ICONS.plusSmall} Create User Assignment
          </button>
        </div>
        <p class="cb-field__hint">${available.length} of ${ALL_SEGMENTS().length} User Assignments
           available to add.</p>
      </div>

      ${chosen.length ? `
        <div class="cb-segs">
          ${chosen.map(segmentCardHtml).join('')}
        </div>` : `
        ${LMSEmptyState.html({
          illus: 'search',
          title: 'Nobody is assigned yet',
          body: 'Search for a User Assignment above, or create one from a skill gap or an overdue list.',
        })}`}
    </div>`;
}

/* Each segment is a card, not a chip: it carries a headcount and a definition, and a
   chip has room for neither. The definition is what stops "Retail floor staff" being
   a name an admin has to trust — they can read what it resolves to. It sits behind
   `GLB-16` rather than on the card face: it is long enough to have been truncating,
   and a truncated predicate is worse than a hidden one — it reads as the whole rule
   when it is only the first clause of it. */
/* Definition and provenance in one tooltip. Provenance is not decoration — it says
   who may change the rule, and an HCM segment is maintained in HCM, not here — but it
   was a pill repeated identically down every row, which reads as furniture rather
   than as information. It belongs beside the rule it qualifies. */
function segmentTip(sg) {
  const owner = sg.source === 'hcm'
    ? 'Defined in HCM, so the rule and its headcount are maintained there.'
    : 'Saved in Learning.';
  /* One paragraph, not two: `GLB-16` renders with the default `white-space`, so a
     newline here would collapse to a space anyway. */
  return `${sg.definition}. ${owner}`;
}

function segmentCardHtml(sg) {
  return `
    <div class="cb-seg" data-cb-seg="${esc(sg.id)}">
      <span class="cb-seg__text">
        <span class="cb-seg__name">${esc(sg.name)}${infoDot(segmentTip(sg))}</span>
        <span class="cb-seg__meta">
          <strong>${sg.userCount.toLocaleString()}</strong> ${sg.userCount === 1 ? 'person' : 'people'}
        </span>
      </span>
      <button class="cb-icon-btn" type="button" data-cb-seg-remove="${esc(sg.id)}"
              aria-label="Remove ${esc(sg.name)}" data-tooltip="Remove segment">${ICONS.trash}</button>
    </div>`;
}

/* No reporting column anywhere on this surface (owner call 2026-09-02 for
   `CRS-03.V2`, extended 2026-09-09 to the panel that replaced the classic tab).
   "How it is landing" was three tiles over `state.stats` — a figure the record
   carries and nothing updates — placed beside the segment picker, which is where
   the audience is DECIDED rather than read. `LRN-01` reads the real roster. */


/* =============================================================================
   Render
   ============================================================================= */

function renderAll() {
  renderRecordNav();
  renderBody();
  LMSStructurePanel.render();
  renderFoot();
  syncShellBanner();
  applyApprovalLock();
}

/* =============================================================================
   `GLB-57` · LOCKED WHILE SUBMITTED   (owner call 2026-12-24)
   -----------------------------------------------------------------------------
   *"we have to make the changes to this course after this disabled so that
   creator cannot make any changes to this"*. The lock is
   `LMSApproval.bindLock` — moved there when `OBJ-02`, `ASM-02.C` and `ILT-02`
   took it the same day. What is this page's own is the OUTLINE: it still
   navigates, and its editing controls (add, delete, row menu, rename, drag)
   are hidden by `body.apv-locked` and refused here.
   ============================================================================= */
let approvalLock = null;
function applyApprovalLock() {
  if (!window.LMSApproval) { return; }
  if (!approvalLock) {
    approvalLock = LMSApproval.bindLock({ kind: 'course', id: () => state.id, noun: 'course',
      root: '#cbPaneBody', onRecall: renderAll });
  }
  approvalLock.apply();
}
const LOCKED_OUTLINE = '#structurePanel :is([data-sp-del], [data-sp-menu], [data-sp-add], [data-sp-secondary], [data-sp-rename], [data-sp-rename-ok])';
document.addEventListener('click', e => {
  if (!document.body.classList.contains('apv-locked')) { return; }
  if (e.target.closest(LOCKED_OUTLINE)) { e.preventDefault(); e.stopPropagation(); }
}, true);
document.addEventListener('dragstart', e => {
  if (document.body.classList.contains('apv-locked') && e.target.closest && e.target.closest('#structurePanel')) {
    e.preventDefault();
  }
}, true);

/**
 * The shell banner, written in place.
 *
 * 🚩 COMPARED BY *IS THERE ONE AND WHAT DOES IT SAY*, not by markup. It runs on
 * every keystroke through `syncCoursePending`, and its sentence NAMES THE
 * SECTIONS — so unlike the scoped banners it genuinely changes while the admin
 * types (edit the settings page while the overview already differs and it goes
 * from one section to two). A presence test alone would leave it a section
 * behind; rewriting unconditionally would rebuild the Discard button under a
 * pointer that may be on it. The sentence is the comparison.
 */
function syncShellBanner(summary) {
  const slot = $('cbUnpubAll');
  if (!slot) { return; }
  const want = shellBannerInnerHtml(summary);
  const now = slot.querySelector('.lms-unpub__text');
  const nowText = now ? now.textContent.trim() : '';
  const wantText = (want.match(/class="lms-unpub__text">([^<]*)</) || [, ''])[1].trim();
  if (nowText === wantText) { return; }
  slot.innerHTML = want;
}

/* `GLB-15`'s builder strip: the record's breadcrumb and its actions. Named for
   what is left in it — there are no tabs on this surface any more. */
/* The record's state, in words and in a tone — the badge `GLB-15` draws beside
   the course name (owner call 2026-09-28: *"add a course status badge here beside
   the course name"*).

   🚩 A SECOND COPY of `LMSAddToCourse.STATUS_META`, deliberately. That module is
   the course picker and is not loaded on this page; pulling in a whole picker to
   read one lookup table would be the worse trade. The LABELS and TONES must stay
   in step with it — they are the same four `CRS-01`'s status column draws — so if
   a fifth status arrives it lands in both. The honest fix is a `GLB` module owning
   the course status vocabulary, which is §12.125.

   Only three of the four can occur here: `CRS-03` writes `draft` and `published`,
   and `archived` arrives on a record opened from the listing. `unpublished` is
   carried so an unexpected value still reads as itself — 🚩 and nothing in this
   builder can PRODUCE it: there is no Unpublish action on a course, only on an
   object. A status the vocabulary has and the product cannot reach is §12.133.

   🚩 `retired` WAS A FIFTH and is gone (owner call 2026-09-30: *"there is nothing
   called retired, its archived"*), closing §12.35 — the course vocabulary had
   carried both keys since August with nothing anywhere defining the difference.
   `retired` is MAPPED rather than dropped: a course saved to `lms.courses.v1`
   before today can still hold it, and the badge's job is to answer *is this
   live?* — a record falling through to Draft would answer it wrongly, in the one
   direction that matters. */
const COURSE_STATUS = {
  draft:       { label: 'Draft',       tone: 'neutral' },
  published:   { label: 'Published',   tone: 'success' },
  unpublished: { label: 'Unpublished', tone: 'info' },
  archived:    { label: 'Archived',    tone: 'warning' },
};
/* The two keys the course vocabulary has retired, aliased rather than dropped so
   a record saved before today still draws a badge — §12.35 (`retired`) and the
   2026-09-30 colour call (`in_review`). */
COURSE_STATUS.retired = COURSE_STATUS.archived;
COURSE_STATUS.in_review = COURSE_STATUS.unpublished;

/* THE MOVES THIS COURSE CAN MAKE — the same table `CRS-01` and `CRS-10` hold
   (2026-10-03). Three copies of a transition table is three chances for one
   surface to offer a move the others refuse; they agree today and this comment
   is where the next person looks when they do not.
   🚩 RESTORE LANDS ON `unpublished`, not on what it was before: a course was
   archived to take it out of circulation, and putting it straight back in front
   of learners on one click is the opposite of what the archive was for. */
const STATUS_MOVES = {
  draft:       [['published', 'Publish'], ['archived', 'Archive']],
  published:   [['unpublished', 'Unpublish'], ['archived', 'Archive']],
  unpublished: [['published', 'Publish'], ['archived', 'Archive']],
  archived:    [['unpublished', 'Unarchive', 'Back to unpublished — publish it separately']],
  retired:     [['unpublished', 'Unarchive', 'Back to unpublished — publish it separately']],
  in_review:   [['published', 'Publish'], ['archived', 'Archive']],
};

function statusMenuItems() {
  const moves = STATUS_MOVES[state.status] || STATUS_MOVES.draft;
  return moves.map(([value, label, hint]) => {
    const it = { value: `status:${value}`, label };
    if (hint) { it.hint = hint; }
    return it;
  });
}

/* 🚩 THROUGH `GLB-20`, AND THROUGH `state` — this surface has both, and they have
   to move together. `CRS-01` writes only the store because it holds no editing
   state; here the badge, the publish button and the save path all read
   `state.status`, so a store-only write would leave the crumb saying Draft on a
   course the store calls published until the next reload. */
function setCourseStatus(to) {
  const WORD = { published: 'published', unpublished: 'unpublished',
                 draft: 'moved to draft', archived: 'archived' };
  /* Read before `apply` runs — it overwrites `state.status`, and the entry below
     needs to know where the course came from to tell an unarchive from an
     unpublish. */
  const was = state.status;
  const apply = () => {
    state.status = to;
    if (state.id && window.LMSCourseStore) {
      const rec = LMSCourseStore.get(state.id) || { details: {}, outline: [] };
      const patch = { status: to };
      /* =====================================================================
         GLB-45 · THE SECOND PUBLISH ROUTE, AND IT PUBLISHES SOMETHING ELSE
         ---------------------------------------------------------------------
         The kebab's *Publish* reaches the same end state as Save and Publish
         without passing through `doPublish`, so a course published from here
         would carry no baseline — and its first edit would then show no banner
         at all, indistinguishable from the feature being broken.

         🚩 BUT THE BASELINE IS BUILT FROM `rec`, NOT FROM `state`. This action
         writes `status` over the STORED details and the STORED outline: it does
         NOT save what is on screen. So a course with unsaved edits published
         from here puts the SAVED version live, and stamping the live state as
         the baseline would record those unsaved edits as published — the exact
         inversion of what the banner is for, and it would then report *no
         unpublished changes* over a form full of them.

         So the snapshot is taken from the record that is actually going live.
         `commitCourseEdits()` is deliberately NOT called with it: the live edits
         are still unpublished, and the next render should say so.

         Guarded on the TARGET. Unpublishing, archiving and moving to draft leave
         the baseline exactly where it is — none of them changes what was last
         published, and discarding to *the published version* has to keep meaning
         the same thing after a course comes out of the catalogue.
         =================================================================== */
      if (to === 'published' && window.LMSUnpublished) {
        patch[UNPUB_KEY] = LMSUnpublished.snapshot(rec.details || {}, COURSE_TRACKED)[UNPUB_KEY];
        patch.publishedPlacements = placementCopy(flattenOutline(rec.outline));
        patch.publishedVersions = placementVersionCopy(flattenOutline(rec.outline));
        patch.publishedOutlineTree = cloneValue(rec.outline) || [];
        state[UNPUB_KEY] = patch[UNPUB_KEY];
        state.publishedOutlineTree = patch.publishedOutlineTree;
        state.publishedPlacements = patch.publishedPlacements;
        state.publishedVersions = patch.publishedVersions;
        /* What went live IS the stored record, so the stored record holds
           nothing unpublished — `GLB-55`'s flag (2026-11-25). */
        patch.hasUnpublishedChanges = false;
      }
      LMSCourseStore.save(state.id, Object.assign({}, rec.details, patch), rec.outline);
    }
    /* 🚩 AUDITED, AND `unarchived` IS ITS OWN KEY (2026-10-21). The four moves
       land on three statuses, and *Changed status → Unpublished* reads the same
       whether a course was taken off the shelf or taken OUT of the archive —
       only the second means it was out of service, which is exactly the
       distinction an auditor is looking for. Same split the object's log draws.
       🚩 `was`, read at the top of `setCourseStatus`, is what makes the
       difference knowable; the status alone cannot say where it came from. */
    /* 🚩 A STATUS THAT DID NOT MOVE IS NOT AN ENTRY. The menu can offer the
       status a record is already in — and `CRS-10` and `CRS-01` can both be
       pointed at one — so *Status changed from unpublished to unpublished* was
       reachable, which is the log recording a press rather than a change. Same
       rule the save path follows: nothing moved, nothing written. */
    if (window.LMSAuditLog && state.id && was !== to) {
      const KEY = { published: 'course.published', unpublished: 'course.unpublished',
                    archived: 'course.archived', draft: 'course.draft_saved' };
      const action = (was === 'archived' && to !== 'archived') ? 'course.unarchived' : (KEY[to] || 'course.draft_saved');
      LMSAuditLog.append({
        entityType: 'course', entityId: state.id, action,
        summary: was === 'archived' && to !== 'archived'
          ? 'Restored from the archive. It is unpublished until it is published again.'
          : `Status changed from ${was} to ${to}.`,
        before: was, after: to,
      });
    }
    renderAll();
    LMSToast.show(`“${state.title || 'Course'}” ${WORD[to] || to}.`, { type: 'success' });
  };
  /* Archiving is gated wherever it is offered. This surface knows the course but
     not the roster, so the wording is the general one — `CRS-10` is the surface
     that can count who is part-way through. */
  if (to === 'archived' && window.LMSConfirm) {
    LMSConfirm.open({
      title: `Archive “${state.title || 'this course'}”?`,
      body: 'It comes out of the catalog and nobody new can enrol. Anyone part-way through keeps their progress, and you can restore it later.',
      confirmLabel: 'Archive course',
      onConfirm: apply,
    });
    return;
  }
  apply();
}

function renderRecordNav() {
  /* A course with no status is a draft — that is what `state.status` initialises
     to, and a brand-new unsaved course IS one. Never blank: the badge's job is to
     answer "is this live?" at a glance, and a gap answers nothing. */
  const status = COURSE_STATUS[state.status] || COURSE_STATUS.draft;
  LMSNav.builder({
    crumbs: [{ label: 'Courses', href: 'course-listing.html' },
             { label: state.title.trim() || 'New Course', badge: status }],
    /* NO TABS. The outline panel's groups and icon tiles already carry every
       destination the strip did, so a strip on top would be the same navigation
       drawn twice — the exact thing this shell was arranged to stop. Crumbs and
       actions stay: they are about the RECORD, not about where you are inside
       it. */
    tabs: [],
    actions: [
      { key: 'preview', label: 'Preview', icon: 'eye' },
      /* *Save and Submit* where this admin may only submit (`GLB-57`, owner
         call 2026-11-27) — the same button, the same gate, a different end. */
      /* *Approve and Publish* where the held edit is waiting on this admin
         (owner call 2026-12-02: *"on the top there will be approve and publish
         as main option instead of save and publish"*). */
      /* 🚩 GONE WHILE THE SUBMISSION WAITS (owner call 2026-12-24: *"the save
         and submit button will disappear in this case"*). The caret goes with
         it — *Save as draft* is a change too. *Recall* on the banner is the
         way back. */
      ...(isPendingApproval() ? [] : [
      { key: 'publish', label: isReviewing() ? LMSApproval.REVIEW.primary
          : (needsApproval() ? LMSApproval.primaryLabel('course', state.id) : 'Save and Publish'),
        primary: true, split: true }]),
    /* 🚩 ⋮ ON EVERY STATUS, BUT A DRAFT'S HOLDS ONLY *DISCARD* (owner calls
       2026-12-09: first *"these options should not be there in draft state"*,
       then *"add a kebab menu on the right with only discard option like we
       have while creating learning objects"*). The record actions stay
       post-draft; a draft's menu is `OBJ-02`'s unsaved-record menu. See the
       `more` branch of `handleNavAction`. */
      { key: 'more', label: 'More actions', icon: 'kebab', iconOnly: true },
    ],
    onAction: handleNavAction,
  });
}

/**
 * Repaint the body: the pane, and the side panel over it.
 *
 * Sixteen handlers call this after mutating state — toggles, tier resets, field
 * edits. THE OPEN SIDE PANEL REPAINTS WITH IT, at this one place rather than at
 * each of them: half those handlers are SETTINGS and ASSIGNMENT mutations — a
 * segment added, a toggle flipped — and those fields live in the panel, so a
 * call that only repainted the pane behind it would leave the thing that was
 * just edited showing its old value.
 *
 * It used to branch on the shell as well (2026-09-28: one shell now).
 */
function renderBody() {
  renderView();
  renderSidePanel();
}

function selectView(key) {
  /* Marked on ARRIVAL, not on publish: the question step 3's tick answers is
     *have you looked at these*, and opening it is the looking. */
  if (key === 'settings') { state.settingsSeen = true; }
  if (state.view === key) { return; }
  /* 🚩 `GLB-45`'S COMMIT POINT (owner call 2026-10-21: *"if user switches from
     one object or section to different section, they start appearing on all the
     previous LOs that got edited"*). Leaving a surface is this builder's
     equivalent of putting the work down — there is no per-field save to hang it
     on. Before the view moves, so what is captured is the surface being LEFT.
     See the `GLB-45` section header for why there are exactly three of these. */
  commitCourseEdits();
  LMSLoPreview.destroy();           // blob URLs from a mounted package
  state.view = key;
  renderView();
  LMSStructurePanel.render();
  const body = $('cbPaneBody');
  if (body) { body.scrollTop = 0; }
}

/* The mounted ILT builder and assessment builder, or null. One at a time: the
   pane shows one thing, and both components own DOM outside it. */
let iltBuilder = null;
let asmAuthoring = null;

/** The pane. Nineteen handlers call this directly after a mutation. */
function renderView() {
  const v = state.view;
  const pane = $('cbPaneBody');
  /* 🚩 Every `className =` below rewrites the whole attribute, so `sds-scroll`
     has to be repeated in each one — it is in the page's markup too, and a
     wholesale write strips it. That is why the thin scrollbar appeared on load
     and reverted to the native one the first time a view changed. If a third
     modifier arrives, it goes in all of them or none. */

  /* These three re-render on every field change, so they go through `rerender` to
     keep the reader's scroll and focus. The scroller is the pane itself and is not
     replaced, hence the `null` selector. Switching *view* still starts at the top —
     `selectView` zeroes the scroll after this returns, which is what you want when
     the content underneath has changed entirely. */
  /* Anything that is not the editor takes the pane, so the editor is released
     first — its timers and its object URLs are its own, and a pane rebuilt over
     a live one leaks both. */
  if (!v.startsWith('lo:')) { releasePaneEditor(); }
  /* `DOM-145` owns DOM outside the pane (its two panels) and listeners on
     `document`, so it has to be told when the pane stops being its host —
     otherwise every visit to an ILT row leaves another instance behind. */
  if (iltBuilder) { iltBuilder.destroy(); iltBuilder = null; }
  if (asmAuthoring) { asmAuthoring.destroy(); asmAuthoring = null; }

  if (v === 'info') { pane.className = 'cb-pane__body sds-scroll'; rerender(pane, null, renderCourseInfo()); return; }
  /* ===========================================================================
     PUBLISH SETTINGS IS A PAGE NOW, not a side panel (owner call 2026-10-05:
     *"with this happening we will have to bring settings to the page itself
     with a top pill based scroll navigation within the page"*).
     ---------------------------------------------------------------------------
     It follows the stepper: step 3 is a step in the same flow as steps 1 and 2,
     and a step that opened a 960px overlay ON TOP of the panel declaring it was
     not in the same flow at all — it was a detour dressed as a stage.

     🚩 `settingsPageHtml('pills')` ALREADY EXISTED. The pill nav was built for
     `CRS-03.V2` on 2026-09-09 and has been unreachable since that shell was
     deleted; the side panel kept `'side'` because at 960px it had room for a
     column. In the pane the pills are right for the same reason they were right
     then — the left of the stage belongs to the outline. Nothing here is new
     markup; what changed is which shell hosts it.

     `rerender` with the page's own scroller, so typing in a field does not throw
     away where the reader was — the same contract the side panel had through
     `spec.scroller`. `after` is `syncSettingsErrors` + `bindSettingsScrollspy`,
     and both have to run on every repaint because both bind to markup that was
     just rewritten. */
  if (v === 'settings') {
    pane.className = 'cb-pane__body sds-scroll';
    /* `null` — the PANE is the scroller, so its own `scrollTop` is what has to
       survive a repaint. Naming `.cb-settings-page` preserved a number that is
       always 0 now that the page no longer scrolls itself. */
    /* Both run INSIDE the rerender now, before it measures where the focused
       field ended up — `syncSettingsErrors` is what adds and removes the banner
       rows, so it is the thing that moves the page under the caret. */
    rerender(pane, null, settingsPageHtml('pills'), () => {
      syncSettingsErrors();
      bindSettingsScrollspy();
    });
    return;
  }
  /* `skills` FALLS THROUGH TO `info` (2026-09-30). The destination is gone and
     the block is a field on the overview, so a stale `state.view = 'skills'` —
     from a saved draft or a link — lands on the page that now holds it rather
     than on a blank pane. */
  if (v === 'skills') { state.view = 'info'; }
  if (v === 'material') { pane.className = 'cb-pane__body sds-scroll'; rerender(pane, null, renderMaterial()); return; }

  /* THE SECTION VIEW IS BACK (owner call 2026-09-30) — see `renderSectionView`
     for why, and for what 2026-09-08 removed. A `sec:` naming a section that no
     longer exists (deleted, or a stale draft) still falls through to Course
     Overview rather than painting an empty pane. */
  if (v.startsWith('sec:')) {
    const sec = findSection(v.slice(4));
    if (!sec) { state.view = 'info'; renderView(); return; }
    pane.className = 'cb-pane__body sds-scroll';
    rerender(pane, null, renderSectionView(sec));
    return;
  }


  if (v.startsWith('lo:')) {
    const id = v.slice(3);
    const obj = findObject(id);
    if (!obj) { state.view = 'info'; renderView(); return; }

    /* AN ILT EVENT (2026-09-09). Created here → `DOM-144` in the pane, the way a
       created learning object gets `DOM-78`. Referenced from the module → the
       same read view the learner's preview shows, because a borrowed event is
       not edited from inside a course: its dates and rooms belong to everyone
       who points at it. */
    if (obj.itemType === 'ilt') {
      releasePaneEditor();
      pane.className = 'cb-pane__body sds-scroll';
      if (window.LMSIltBuilder) {
        const node = findNode(id);
        /* ~~EDIT MODE EITHER WAY~~ — 🚩 SUPERSEDED 2026-12-03: a library
           event is now LOCKED in the course with *Edit in library* (see
           `libraryRef` below). The 2026-09-09 call it replaced (*"when a user
           adds an existing event to the course, even then it should open in
           edit mode in the course builder always"*). A borrowed event opened read-only for one
           pass, on the reasoning that its dates belong to every course pointing
           at it — the owner's call is that an author who put an ILT in a course
           should be able to fix its room without leaving, and that is the call
           that stands.
           The record is built from the seed by the component's own `fromSeed`
           and cached on the node, so the edits survive moving between rows.
           🚩 What is NOT resolved by this: ILT has no delta store (§12.88), so a
           borrowed event edited here changes it for every course pointing at it
           and nothing records who changed it. Recorded in §12. */
        if (node && !node.iltRecord && node.ref) {
          node.iltRecord = LMSIltBuilder.fromSeed(node.ref);
        }
        /* THE SAME COMPONENT `ILT-02` IS (owner call 2026-09-09: *"think of it
           as the same ILT builder component being used in both places"*). The
           pane has no record bar, so the EVENT's settings are an icon in the
           builder's own section head; everything else — the session cards, the
           gear and pencil per level, the settings panels, the draft-session
           flow — is the page's, because it IS the page's. */
        /* NO HOST HEAD. The builder draws its own now — meta, name and the
           settings gear, `DOM-78`'s header — so a title here would be the
           record's name printed twice, one of them not editable. */
        /* NO CARD INSIDE THE CARD (owner call 2026-09-09: *"we don't need a
           container inside a container here"*). `.epg__card` is `ILT-02`'s
           frame — a white bordered box on that page's grey page background —
           and the pane is already that box. What the host has to keep is the
           INSET the card was carrying (`--body`'s 24), or the builder writes
           straight onto the pane's edge. */
        pane.innerHTML = `
          <div class="cb-lo cb-view cb-ilt">
            <div id="cbIltHost" class="cb-ilt__host"></div>
          </div>`;
        iltBuilder = LMSIltBuilder.mount($('cbIltHost'), {
          record: node ? node.iltRecord : null,
          eventSettings: 'inline',
          /* 🚩 NO MASTHEAD IN THE PANE (owner call 2026-11-11: *"do same
             changes to ILT creation inside the course as well"*), minutes after
             the same call for the assessment pane beside it — which is the
             point: these two are the course builder's two record editors, and
             one opening on a gradient band while the other opened plain is the
             disagreement the call closes. Both now draw what `DOM-78` draws for
             a Video or an Audio one row up in the same outline.
             🚩 `'none'`, NOT `'aside'`. The column variant needs two spare grid
             columns and this is a pane beside a rail; the standalone pages keep
             their asides. `'band'` stays the default for a host that says
             nothing — `ilt-sessions.js` mounts this detached and passes none. */
          hero: 'none',
          /* 🚩 A LIBRARY EVENT IS LOCKED (owner call 2026-12-03: *"when i added
             a exisiting ILT, why is editable here? it should follow the same
             edit in library format that we do for other LOs"*) — the comment
             above records the 2026-09-09 call this reverses. Same test the
             object and assessment branches use: not `pending` (created in
             this course) and it has a library id. */
          libraryRef: (!obj.pending && node && node.ref) ? { id: node.ref } : null,
          onChange: record => {
            if (node) { node.iltRecord = record; node.title = record.name; }
            touch();
            /* The OUTLINE, not the pane: the pane is the builder and repainting
               it under the cursor is what the component avoids by patching
               itself. The row's title is what has to follow. */
            LMSStructurePanel.render();
          },
        });
        return;
      }
      pane.innerHTML = '<p class="cb-note">The ILT builder is not loaded on this page.</p>';
      return;
    }

    /* `DOM-147` FOR BOTH — created here AND borrowed (owner call 2026-09-30:
       *"when i am adding a existing assesment, it should land here in the edit
       mode like the new assesment creation panel in the course"*).
       -----------------------------------------------------------------------
       🚩 This REVERSES the rule that stood here: *an assessment a course points
       at is previewed from inside the course, not edited there*, with `DOM-93`'s
       player below. It is the same reversal `DOM-145` took on 2026-09-09 for
       ILT, for the same reason and by the same owner: an author who put an
       assessment in a course should be able to fix a question without leaving
       the course. The preview branch still exists for anything with an
       assessment record and no authoring module loaded.

       The RECORD is built by the component's own `fromSeed` and cached on the
       node, so edits survive moving between rows — exactly how `node.iltRecord`
       works one branch up.

       🚩 AND IT WRITES TO THE LIBRARY. Unlike ILT (which has no store — §12.88),
       assessments have `GLB-?`'s, so a borrowed record edited here is saved back
       to it rather than diverging on the node and vanishing on reload. That is
       the honest behaviour of the two available, and it has a real consequence
       worth stating: **editing a borrowed assessment from inside a course
       changes it for every course pointing at it**, and nothing records who
       changed it. §12.141. */
    if (obj.itemType === 'assessment' && window.LMSAssessmentAuthoring) {
      releasePaneEditor();
      const node = findNode(id);
      /* Borrowed and not yet opened in this session: convert once, then keep it.
         `obj.assessment` is the stored record the outline resolved. */
      if (node && !node.asmRecord && !obj.pending && obj.assessment) {
        node.asmRecord = LMSAssessmentAuthoring.fromSeed(obj.assessment);
      }
      pane.className = 'cb-pane__body sds-scroll';
      pane.innerHTML = '<div class="cb-lo cb-view cb-asm"><div id="cbAsmHost"></div></div>';
      asmAuthoring = LMSAssessmentAuthoring.mount($('cbAsmHost'), {
        record: node ? node.asmRecord : null,
        /* IN A COURSE (owner call 2026-11-03). Two things the standalone page does
           not pass: that this is a course placement — which adds the purpose and
           per-placement evaluator fields to the overview — and, for a BORROWED
           assessment, the library reference that locks everything but those
           course-level fields, the same `libraryRef` the LO mount passes. A pending
           assessment is the course's own and stays fully editable. */
        courseContext: true,
        /* 🚩 NO MASTHEAD IN THE PANE (owner call 2026-11-11: *"inside the
           course, when assessment is being created, lets remove the top
           illustration part and keep it simple like video audio type LOs"*).
           -------------------------------------------------------------------
           The third value of `DOM-147`'s `hero` switch, and the one this pane
           has actually wanted since the band arrived: `'aside'` is `ASM-02.C`'s
           answer and needs two spare grid columns, which a pane beside a rail
           does not have. `'none'` is neither — the plain card `DOM-78` draws for
           a Video or an Audio one row up in the same outline, which is the
           surface the call names. The paperclip and the gear move onto the
           record's chrome row with it, where that editor already puts them.
           🚩 IT IS PASSED EXPLICITLY, not left to a changed default. `'band'`
           is still what a host that says nothing gets — and the ILT pane beside
           this one still draws one (see the note in §12). */
        hero: 'none',
        libraryRef: obj.pending ? null : {
          id: obj.ref || obj.id,
          href: `assessment-builder-v2.html?id=${encodeURIComponent(obj.ref || obj.id)}`,
        },
        onChange: record => {
          if (node) { node.asmRecord = record; node.title = record.title; }
          /* A PENDING assessment is committed with the course (`commitPendingObjects`)
             and must not reach the library early — the same rule its objects follow.
             A borrowed one is already the library's, so the write goes straight
             through, merged over what is stored so nothing outside this editor's
             vocabulary is dropped. */
          if (!obj.pending && record.id && window.LMSAssessmentStore && asmAuthoring) {
            const stored = LMSAssessmentStore.get(record.id);
            /* `toUpdate`, NOT `toRecord` — the latter carries `creationDefaults`,
               which merged over a stored record wipes its attempts, its verified
               skills and its statistics. See the note on `toUpdate`. */
            LMSAssessmentStore.save(Object.assign({}, stored || {}, asmAuthoring.toUpdate()));
          }
          touch();
          LMSStructurePanel.render();
        },
      });
      return;
    }

    /* An imported assessment previews through `DOM-93` — the same player `ASM-06`
       uses. It was built before this page for precisely this case, so the admin
       sees what a learner will sit, not a description of it.
       🚩 FALLBACK ONLY as of 2026-09-30: the branch above takes every assessment
       while `LMSAssessmentAuthoring` is loaded, which it is on this page. This
       survives for a host that does not load it, and because `Preview` on the
       record bar is still the way to SIT one. */
    if (obj.itemType === 'assessment' && obj.assessment && window.LMSAssessmentPlayer) {
      /* An assessment is not edited by `DOM-78` — different entity — so this
         branch keeps the player and must hand the pane back first. */
      releasePaneEditor();
      pane.className = 'cb-pane__body cb-pane__body--fill sds-scroll';
      pane.innerHTML = `
        <div class="cb-lo">
          <div class="cb-lo__head">
            <span class="cb-lo__id">
              <h2 class="cb-lo__title">${esc(obj.title)}</h2>
              <span class="cb-lo__sub">${objectSubtitleHtml(obj)}</span>
            </span>
            <div class="cb-lo__tools">
              ${attachBtnHtml(obj)}
              <button class="cb-icon-btn" type="button" data-cb-act="lo-edit"
                      aria-label="Edit" data-tooltip="Edit this assessment">${ICONS.pencil}</button>
              <button class="cb-icon-btn" type="button" data-cb-act="lo-settings"
                      aria-label="Settings" data-tooltip="Assessment settings">${ICONS.gear}</button>
            </div>
          </div>
          <div class="lo-preview-fill cb-lo__stage ap-stage-host">
            <div id="cbAsmBody" class="cb-asm-body"></div>
            <div id="cbAsmFoot" class="cb-asm-foot"></div>
          </div>
        </div>`;
      LMSAssessmentPlayer.mount('cbAsmBody', obj.assessment, {
        footer: 'cbAsmFoot', context: 'preview',
        onExit: () => { renderView(); },
      });
      return;
    }

    /* THE EDITOR, not a preview (owner correction 2026-09-08). `obj` is the
       RESOLVED row, so it already carries this placement's overrides — the
       editor opens showing what the course shows. */
    mountPaneEditor(v, {
      type: obj.objectType,
      /* A save here belongs to this PLACEMENT, not to the library — an object
         edited inside a course is being made relevant to that course. See
         `onSave`. */
      /* A PENDING object is not in the library yet, so there is nothing for a
         course-local override to differ FROM — its fields ARE the record. An
         existing one is the other case, and its edits belong to the placement. */
      scope: obj.pending ? 'library' : 'course',
      /* 🚩 THE PLACEMENT IS A LINK (owner call 2026-10-26) — `DOM-78` locks
         the content stage, the whole settings pane and (through this file's own
         panel) resources, leaving the name and the description, which are what
         a course may say differently about an object it has borrowed. A PENDING
         object passes nothing: it was created here, it is not in the library
         yet, and everything in it is this course's to edit. See `libraryRef` in
         the panel for why this is not the same flag as `scope`. */
      libraryRef: obj.pending ? null : {
        id: obj.ref || obj.id,
        href: `learning-object.html?id=${encodeURIComponent(obj.ref || obj.id)}`,
      },
      object: obj,
      /* =====================================================================
         GLB-45 · WHOSE CHANGES THE PANE'S BANNER IS ABOUT
         ---------------------------------------------------------------------
         The editor computes its own diff against the LIBRARY object's published
         baseline, which is the right answer on `OBJ-02` and the wrong one here:
         inside a course this pane edits a PLACEMENT, its edits land on the
         outline node as `overrides`, and they reach learners when the COURSE is
         published. So the course supplies the diff — `placementChanges` — and
         the panel draws the same banner and the same chips over it.

         🚩 A PENDING OBJECT GETS NEITHER, and it cannot: it is not in the
         library, it has never been published anywhere, and it goes live with the
         course. `placementChanges` returns empty for it anyway; the hooks are
         withheld so the pane falls back to the panel's own behaviour, which for
         a `scope: 'library'` mount is exactly right.

         Functions, not values: the pane stays mounted across repaints and the
         diff moves when the admin leaves and comes back. */
      /* 🚩 THE LIVE RECORD COMES IN (2026-10-22), so the course scope gets the
         same real-time chips the library scope does. Only the editor can build
         it — a placement's overrides are not written to the node until save —
         so it hands the record over and this derives what those overrides would
         be. No record (mid-file-swap, where `buildRecord` cannot run) falls
         back to the committed copy, which is the behaviour this had all along. */
      /* 🚩 IT ALSO STASHES WHAT IT DERIVED (2026-10-26). The pane calls this
         on every keystroke and throws the overrides away; `livePlacement` keeps
         them so the OUTLINE RAIL can answer the same question without deriving
         it a second time. See `livePlacement` for why one derivation matters. */
      pendingChanges: obj.pending ? null : live => {
        const key = obj.ref || obj.id;
        const ov = live ? objectOverrides(key, live) : undefined;
        livePlacement = ov ? { id: key, overrides: ov } : null;
        return placementChanges(key, ov);
      },
      /* The rail's mark, brought up to date with the chips the pane just
         patched — `GLB-45`'s `onLiveChange`. */
      onLiveChange: obj.pending ? null : () => {
        syncOutlineMark(obj.ref || obj.id);
        /* Step 2 summarises the rows, so it moves with them — a mark on a row
           inside a collapsed section would otherwise be the only sign, and a
           collapsed section shows no rows. */
        syncContentStepMark();
      },
      onDiscard: obj.pending ? null : changes => discardPlacementChanges(obj.ref || obj.id, changes),
      /* 🚩 *IN THIS COURSE* IS THE LOAD-BEARING HALF OF THIS SENTENCE. The
         panel's own wording — *This file has some unpublished changes* — is the
         library's claim, and inside a course it is a different and separately
         possible fact: the library object can be perfectly in sync with what its
         learners get while this placement is not. Two states, one pane, and
         nothing but these three words to tell them apart. */
      pendingNote: 'This item has unpublished changes in this course',
      /* 🚩 THE VERSION NOTICE AND ITS CTA (owner call 2026-10-27). Same split
         as `pendingChanges`/`onDiscard` directly above: the course owns the
         fact — it holds the pin, the baseline and the library's number — and
         the panel owns the banner, its position and the type's noun. A PENDING
         object has no library record to be behind, so it gets neither and the
         panel draws nothing. */
      versionNotice: obj.pending ? null : () => versionNoticeFor(obj.ref || obj.id),
      onAdoptVersion: obj.pending ? null : () => adoptLibraryVersion(obj.ref || obj.id),
      /* The confirmation banner's two controls, and they are the SAME split
         again: undoing the adoption rewrites the pin, which is the course's;
         dismissing the banner is an acknowledgement, which is also the
         course's — the pane is rebuilt on every outline change and would
         otherwise bring a dismissed banner straight back. */
      onRevertVersion: obj.pending ? null : () => revertLibraryVersion(obj.ref || obj.id),
      onDismissVersion: obj.pending ? null : () => dismissVersionNotice(obj.ref || obj.id),
      onSave(record) {
        const node = outlineNodeFor(id);
        if (!node) { LMSToast.error('That item is no longer in this course.'); return; }

        if (node.pending) {
          /* Straight onto the node. The node IS the record until the course is
             published, at which point `commitPendingObjects()` writes it to the
             library. Identity fields are held back: `id` addresses this node in
             the outline and a record's own `id` is minted at commit. */
          const patch = Object.assign({}, record);
          delete patch.id; delete patch.kind; delete patch.itemType;
          Object.assign(node, patch);
          node.pending = true;
          touch();
          LMSStructurePanel.render();
          refreshPaneEditorActions(node);
          LMSToast.success(`“${node.title}” saved. It joins the library when you publish the course.`);
          return;
        }

        /* NOT through `LMSObjectStore`. Only the fields that differ are stored on
           the node, and `resolve()` merges them over the library record on every
           render. This used to write the store and say "updated in the library
           too", which is the behaviour the owner removed. */
        node.overrides = objectOverrides(obj.ref || obj.id, record);
        touch();
        const n = Object.keys(node.overrides).length;
        /* `LMSStructurePanel.render()`, not `renderAll()`: the outline row's
           title has to follow the rename, and `renderAll` would rebuild this
           pane out from under the editor the admin is still standing in. */
        LMSStructurePanel.render();
        refreshPaneEditorActions(obj);
        LMSToast.success(n
          ? `“${record.title}” saved for this course — ${n} field${n === 1 ? '' : 's'} now differ${n === 1 ? 's' : ''} from the library copy.`
          : `“${record.title}” saved. Nothing differs from the library copy.`);
      },
      /* LIVE, as they type (owner call 2026-09-08: "as the user updates, the data
         in left gets updated"). `onChrome` fires from `renderFoot()`, which
         `touch()` calls on every keystroke — so the guard is on the TITLE having
         actually moved. Without it the outline re-rendered eleven times a second
         while someone typed a description, for a row whose text had not changed.
         -------------------------------------------------------------------
         🚩 This only wrote the title for a PENDING node at first, so renaming an
         EXISTING object did nothing in the outline (owner-reported): its name is
         a course-local OVERRIDE, that override was only written on Save, and the
         panel went on rendering the library's title. Re-rendering a panel whose
         model has not changed re-renders the same thing.

         So the override is written as they type. It is the same value Save would
         have stored, and `touch()` goes with it because the course now differs
         from what is persisted — the footer has to know that. */
      onChrome: c => {
        if (c.title === lastPaneTitle) { return; }
        lastPaneTitle = c.title;
        const node = outlineNodeFor(id);
        if (node) {
          if (node.pending) {
            node.title = c.title;
          } else {
            /* THE PINNED BASE, not the library's current record — see
               `placementBase`. On a placement that is behind, the library's
               title is one this pane never showed, so comparing against it
               would store the version's own title as an override the moment
               anybody touched the field. */
            const base = placementBase(obj.ref || obj.id);
            node.overrides = node.overrides || {};
            /* Typing the library's own title back is NOT a divergence, so the
               override is removed rather than stored as a no-op — otherwise the
               save toast would report a field differing from a value it equals,
               and `objectOverrides`' count would lie. */
            if (base && base.title === c.title) {
              delete node.overrides.title;
              if (!Object.keys(node.overrides).length) { delete node.overrides; }
            } else {
              node.overrides.title = c.title;
            }
          }
          touch();
        }
        LMSStructurePanel.render();
        /* The head's attach count and the gear's lit state read the record too. */
        refreshPaneEditorActions(obj);
      },
    }, { obj: obj, subtitle: objectSubtitleHtml(obj) });
    return;
  }

  state.view = 'info';
  renderView();
}


/* ---- Course Overview · Figma 162-14724 ----------------------------------- */

/**
 * The pane's header, from `DETAIL_VIEWS` — the same array the outline panel reads.
 * The supporting line was a tooltip in the panel and a *duplicate string* in each
 * render function here; one source means they cannot say different things.
 *
 * With the text on the page, no info dot survives anywhere: not on the pane, and
 * not on the panel row either. A tooltip repeating the sentence printed beside it is
 * a control that does nothing — see the `groups` mapping in the panel's init.
 */
function viewHead(key, fallbackLabel) {
  const v = DETAIL_VIEWS.find(x => x.key === key);
  const label = v ? v.label : fallbackLabel;
  return `
    <div class="cb-view__head">
      <h2 class="cb-view__title">${esc(label)}</h2>
      ${v && v.info ? `<p class="cb-view__sub">${esc(v.info)}</p>` : ''}
    </div>`;
}

/**
 * Course Overview — Figma 201:26218.
 *
 * Deliberately the same shape as `CRS-04`, the learner view: a dark band holding the
 * identity of the course, a summary strip straddling its bottom edge, and the long
 * prose below on white. The admin is filling in the page the learner will read, so
 * the authoring surface showing that page's silhouette is the point — not decoration.
 *
 * `viewHead()` is not used here. The title moved INTO the band with an info dot
 * instead of a subheading, because the band has no room for a supporting line and the
 * two fields under it already say what the surface is for.
 */
/* =============================================================================
   Course overview — the learner's page, editable
   -----------------------------------------------------------------------------
   `TPL-10` renders it, the same template `CRS-04` renders (owner call
   2026-09-02, against the LXP prototype). This function's only job is to hand
   that template the record and the inputs for the regions the admin owns.

   The point of sharing the template rather than styling two pages alike: the
   admin is filling in the page a learner will read, so it should BE that page.
   Two implementations diverge in exactly the details that matter — where a long
   title wraps, how much description fits before the hero grows — and the admin
   only finds out by opening the preview.

   What is editable here and what is not:

     editable    title · description · thumbnail · outcomes · about · extras
     derived     the meta strip (duration, level, content, format) and the
                 module accordion — all read off the outline and the settings,
                 and none of it typed here
     absent      the CTA and the Save/Share row. An admin cannot enrol, and a
                 dead Start-learning button on an authoring surface is a control
                 that teaches the wrong thing.
   ============================================================================= */
function renderCourseInfo() {
  return `
    <div class="cb-view cb-view--overview cb-oform">
      ${/* 🚩 THE CONTEXT STRIP LEADS THE FORM (owner call 2026-12-23: *"this
           will always be at the top for all LOs, all error and other banners
           always come below it"*). `GLB-59` names where the record lives and
           what it is, so it is the first line of every editor; the error alert
           and the version-updates alert sit under it, never over it. */''}
      ${spaceSelectHtml()}
      ${/* 🚩 NO PER-SURFACE GLB-45 BANNER HERE ANY MORE (owner call 2026-11-02:
           *"remove this banner for course details page edits, user has option to
           revert at field level"*).
           -----------------------------------------------------------------
           It led this form from 2026-10-21, carrying the sentence and a *Discard
           all changes* for Course Details' own fields. Two things made it
           redundant on the same day: every changed field now carries its own
           revert button beside its `Previous:` chip (`coursePrevSlot`), so a
           single field is undone where it is rather than from a banner that
           discarded the whole form; and the SHELL banner above both panels still
           reports the record as a whole and still discards all of it. What is
           gone is the middle term — a form-scoped Discard that sat between the
           field and the record and duplicated the sentence the shell banner was
           already saying one line up. The error alert below is unaffected. */''}

      ${/* THE CONSOLIDATED BANNER (owner call 2026-09-30: *"show the clickable
           error banner inside this as well like we have in settings panel to show
           consolidated errors"*).
           -----------------------------------------------------------------
           `errorAlertHtml` is the settings panel's own — same `sds-alert`, same
           `[data-cb-errgoto]` rows, same `focusErrorField` behind them — so a
           blocked publish is reported the same way wherever the admin is
           standing. Only the LIST differs: this one is `contentErrorKeys()`, the
           fields that live on this form, where the panel's is everything else
           plus a marked row per content error.

           🚩 NO `otherTab` FLAG. The panel marks a content error *on Content*
           because the reader has to move to fix it; every error in this list is
           on the page it is drawn on, so a location would be noise. The reverse
           already works — the panel lists these and switches for them.

           Gated on `state.showErrors` like everything else: nothing here goes
           red until a publish has been attempted. */''}
      ${state.showErrors && contentErrorKeys().length
        ? errorAlertHtml(contentErrorKeys().map(key => ({
            key, label: contentErrorLabel(key), message: state.errors[key],
          })))
        : ''}

      ${versionUpdatesAlertHtml()}

      ${/* 1 · THE NAME. It wore `DOM-78`'s clothes from 2026-09-28 to 10-04 —
           a borderless 20/600 line with a rule under it, shared with the object
           name field by one declaration carrying two selectors. That treatment
           exists because on `DOM-93` the field IS the panel's heading; the
           owner's call on 10-04 is that this form is not that shape. See the
           note on the field below. */''}
      ${/* THE NAME'S ERROR IS DRAWN (owner call 2026-09-30: *"error for this
           field is not handled"*).
           -----------------------------------------------------------------
           `validate()` has set `e.title` since this form was built and nothing
           rendered it: every other field on this page goes through `field()`,
           which draws `.cb-field__err` and the red state for it, and the name is
           the one control here with bespoke markup — so it was the one field
           whose error existed only in `state`. Publishing was correctly blocked
           and the page said nothing about why, which is the worst version of a
           validation failure: it is not silent to the SYSTEM, only to the reader.

           The same `.cb-field__err` and `has-error` the rest of the form uses,
           because an error should not look different for being on the biggest
           input on the page. */''}
      ${/* 🚩 AN SDS TEXT FIELD, like every other control on this form (owner
           call 2026-10-04: *"make this sds test field"*). It had been a
           borderless 28px input over a bottom rule — a *title* treatment
           borrowed from `DOM-93`'s object name, where the field IS the page's
           heading. On this form it is not: Course Description sits directly
           under it in a bordered `.sds-input` with a label and a required mark,
           so the first field read as a heading somebody had typed into and the
           second as the first real question.
           🚩 THE BESPOKE MARKUP WAS ALSO THE REASON THIS FIELD HAD A BUG. The
           2026-09-30 entry records it: `validate()` had set `e.title` since the
           form was built and nothing drew it, because every other field goes
           through `field()` — which paints `.cb-field__err` and `has-error` —
           and the name was the one control not going through it. That was fixed
           by hand-copying both; going through `field()` means it cannot come
           back. `focusErrorField`'s `.cb-oform__name` special case goes with it:
           the field now answers `[data-cb-key="title"]` like the rest. */''}
      ${/* 🚩 SPACE FIRST, ON ITS OWN ROW ABOVE THE NAME (owner call 2026-12-15:
           *"make space field above the course name"*), still a third of the
           form's measure as the same day's 2/3 + 1/3 row set it, with Course
           Name back to full width under it. `.cb-oform__namerow` is the 12-column
           grid on the SDS 16px gutter; the name spans all 12. Space left this
           row on 2026-12-23 — it is `GLB-59`'s strip, the form's first child,
           above every banner. A space is decided before a name — it says who
           the course is for. */''}
      <div class="cb-oform__namerow">
      ${field('Course Name', 'title', `
        <input class="sds-input" id="cbTitle" type="text" value="${esc(state.title)}"
               placeholder="Name this course as learners will see it" data-cb-field="title">`,
        { required: true, info: 'What learners see on the catalog card and at the top of the course.' })}

      </div>

      ${/* 2 · A SMALL BOX, not a single line (owner call: *"course description as
           a small height text box"*). Two rows: it is still the one line that
           goes on the catalogue card — `DESCRIPTION_MAX` is unchanged — but an
           `<input>` scrolled sideways past the caret while it was being written,
           which is the worst place to lose sight of your own sentence. */''}
      ${/* 🚩 COURSE DESCRIPTION IS REMOVED (owner call 2026-11-25: *"remove
           course decription field"*). Commented out, not deleted. Its required
           check (`validate`), its `CONTENT_TAB_ERRORS` entry and its
           `COURSE_TRACKED` row went with it — a field with no editor is not
           tracked (see that table's header). `state.description` stays on the
           record, and the catalogue card still prints a seeded one; nothing can
           now WRITE one except the AI fill's *lead* — §12.270.
      ${field('Course Description', 'description', `
        <textarea class="sds-input cb-oform__desc" id="cbDesc" rows="2"
                  placeholder="One line for the catalogue card" maxlength="${DESCRIPTION_MAX}"
                  data-cb-field="description">${esc(state.description)}</textarea>`,
        { required: true, info: 'One line, shown on the course card in the catalogue.' })}
      */''}

      ${/* NO FACTS STRIP (owner call 2026-09-30: *"remove this"*, on the
           Level · Certificate row).
           -------------------------------------------------------------------
           It had moved three times in two days — under the name, under the
           description, under the description again with Certificate swapped in
           for Lessons and Duration — and the comment left at the third move asked
           the right question: *if it moves a fourth time, settle whether it
           belongs in this form at all rather than where in it, because both its
           rows open the settings panel, which is where every other setting on
           this course already lives.* This is the answer. A read-back of two
           settings, each with a pencil to the panel that owns them, is the form
           quoting a surface the admin can already open.

           🚩 NOTHING IS LOST, and that is why this is a deletion rather than a
           move: `difficultyLevel` and the certificate live in Publish settings —
           Classification and Certification — and are edited there. What goes is
           the only place on this page that PRINTED them, so the form no longer
           shows a course's level at a glance. Say the word if that readout is
           wanted back somewhere. */''}

      ${/* 4 · ONE RICH TEXT EDITOR (owner call: *"one rich text editor for about
           the course section"*). Unchanged in substance — it is the same
           `rteHtml` bound to the same key — but it is a field on a form now
           rather than the body of a card called About the Course, so it takes a
           label like everything above it instead of a heading.
           🚩 ABOVE THE THUMBNAIL ROW (owner call 2026-12-15: *"make about the
           course above the thubnail row"*): Space, Course Name, About the
           course, then the media pair — the words before the pictures. */''}
      ${field('About the course', 'fullDescription',
        rteHtml('fullDescription', state.fullDescription,
                'What this course covers, and what a learner will be able to do after it'),
        { info: 'The long description on the course page, before a learner enrols.' })}

      ${/* 3 · TWO TILES, SIDE BY SIDE (owner call: *"2 thumbnail boxes side by
           side, one for thumbnail and one for preview video"*). They were a
           picture in the hero with the trailer as a LINK underneath it, drawn
           deliberately unequal because one is required and the other is not. As
           a pair of labelled fields that inequality is carried by the label's
           asterisk instead, which is how every other required field on this form
           says it — and the trailer stops being a footnote to the still. */''}
      <div class="cb-oform__media">
        ${field('Thumbnail', 'thumb', thumbStillHtml(),
          { required: true, info: 'The picture on the course card and at the top of the course page.' })}
        ${/* 🚩 TWO WAYS IN, SWITCHED FROM THE LABEL ROW (owner call 2026-10-05:
             *"for video, we have to support via Url as well… had a link text
             button on the right of the preview video header"*). The link is the
             mode switch and reads as the thing you are NOT doing — *Add via URL*
             while uploading, *Upload* while typing a URL — because a toggle
             labelled with the state it is already in says nothing.
             Hidden once a video is set: with a player on screen the choice has
             been made. 🚩 The second half of that sentence used to read *and
             Replace is the way to change it*, which stopped being true on
             2026-11-02 — Delete is. The link's behaviour is unchanged and now
             has a simpler reason: deleting the video restores the empty state,
             which brings this switch back with `previewMode` untouched, so the
             admin lands back on the half they were using. */''}
        ${field('Preview video', 'previewVideo', thumbFootHtml(),
          { info: 'A short trailer a learner can watch before enrolling. Optional.',
            labelAction: state.previewUrl ? '' : `
              <button class="cf-btn--link cb-field__action" type="button" data-cb-act="preview-mode">${
                state.previewMode === 'url' ? 'Upload' : 'Add via URL'}</button>` })}
      </div>

      ${/* 4b · SKILLS AND COMPETENCIES, ON THIS FORM (owner call 2026-09-30:
             *"add skills and competencies in this page itself"*).
             ---------------------------------------------------------------
             The same block `CRS-03.5` renders, from `skillsBlockHtml` — not a
             copy. `L2` makes the taxonomy the moat, and two controls over one
             taxonomy is the thing that destination was created to stop; it is
             still one control, now mounted twice.

             BELOW the media pair since 2026-12-15 (*About the course* moved above the thumbnails) and above the custom sections: what the
             course IS, then what it TEACHES, then anything the tenant adds. It
             is the last of the record's own fields, which is also where it sits
             in the order an admin fills the form.

             🚩 `CRS-03.5`'s DESTINATION IS GONE (owner call, same day: *"now that
             we have these in course overview, remove this tab"*). This is the
             only place the taxonomy is edited again — as it was before 09-28,
             though as ONE block rather than the two cards it was then. */''}
      ${skillsBlockHtml({ labelled: true })}

      ${/* NO *WHAT YOU'LL LEARN* SECTION (owner call 2026-09-28: *"remove this
           section, user will add them as bullet points in rich text editor"*).
           I had kept it on the argument that it is an input an admin fills and
           dropping one nobody asked to drop is how a course loses its
           objectives. The owner's answer is better and it is a MODEL change, not
           a layout one: objectives are prose, the editor above already does
           bulleted lists, and a structured list of one-line strings beside a
           rich-text box was two ways to write the same paragraph.

           🚩 `state.outcomes` now has NO EDITOR. It is still on the record, and
           `TPL-10` still renders it on `CRS-04`, so anything already in it shows
           on the learner page and cannot be changed here — see §12.119. */''}
      ${/* NO CUSTOM SECTIONS (owner call 2026-09-30: *"remove this"*, on the
           *Add new section* control).
           -------------------------------------------------------------------
           Three optional titled rich-text blocks the tenant could append to the
           course page, added 2026-09-07 and moved below everything on 09-08. The
           whole block goes — the existing cards and the add control together —
           because the control WAS the feature: a form that renders sections it
           gives you no way to create is a half-feature, and one that renders
           them without an add button is worse than neither.

           🚩 `state.extraSections` NOW HAS NO EDITOR, and `CRS-04` still renders
           it — `course-preview.js` reads `details.extraSections` and draws every
           entry with a title or a body. So anything already saved still shows on
           the learner page and can no longer be changed or removed from here.
           This is the same shape as `state.outcomes` (§12.119) and the nine keys
           of §12.126/§12.127; recorded as §12.131 rather than deleted from the
           record on my own reading, because deleting a field that a learner-
           facing page renders is a data decision, not a layout one.

           `addDescriptionSection`, `extraSectionHtml`, `addSectionLinkHtml`,
           `MAX_EXTRA_SECTIONS` and the `add-desc-section` / `cb-sec-title`
           handlers are all unreachable now. Left in place, named here, and listed
           in §12.131 so a sweep can take them together with the field. */''}
    </div>`;
}

/* LEVEL AND CERTIFICATE — two SETTINGS, read back (owner call 2026-09-28:
   *"add certificate also in this as an item and remove lessons and duration.
   keep edit with certificate which opens the settings panel and scrolls to
   certificate setting"*).
   -----------------------------------------------------------------------------
   It used to be three DERIVED facts — Lessons · Duration · Level — and the strip
   was therefore a mixture: two numbers nobody can change and one setting wearing
   a fact's clothes, told apart only by a pencil on the third. That is what the
   info dots were patching (2026-09-28, earlier the same day): an admin who tries
   to correct a Duration is hunting for a field that does not exist, and the dot
   was there to say *this is the sum of your content, change the content*.

   Removing the two derived rows removes the need for that explanation entirely,
   and the strip stops being a mixture. Both rows are now the same KIND of thing —
   a configured value, printed here and edited in Publish settings — so the pencil
   is the rule rather than the exception, and every row on it does something.

   🚩 LESSONS AND DURATION ARE NOT SHOWN ANYWHERE ELSE ON THIS FORM. They are
   still on the record and `TPL-10` still prints them on `CRS-04`, so an admin
   reads the course's size on the learner preview now, not while authoring. The
   outline's own section rows carry an item count and a duration each, which is
   the nearest thing left here. See §12.123.

   A `<dl>`, because a label-and-value pair is what a description list is for. */
function factsHtml() {
  const d = courseDetailModel();
  const m = d.meta || {};
  const cert = d.certificate || {};
  /* One shape for both rows: label, value, and the settings CATEGORY its pencil
     opens. `goToSetting` scrolls the panel to that section rather than setting
     the tab — see the note there on why setting it does not stick. */
  const row = (k, v, cat, aria, tip) => `<div class="cb-oform__fact">
      <dt class="cb-oform__fact-k">${esc(k)}</dt>
      <dd class="cb-oform__fact-v">${esc(v)}
        <button class="cb-oform__fact-edit" type="button" data-cdt-setting-go="${esc(cat)}"
                aria-label="${esc(aria)}" data-tooltip="${esc(tip)}">${ICONS.pencil}</button></dd>
    </div>`;
  /* TEMPLATE AND VALIDITY TOGETHER, in the sentence `courseDetailModel` already
     builds for the certificate card — `validity` is prose ("No expiry", "Valid 12
     months") because one of the two things an admin needs to read there is not a
     number. Off reads "Not issued" rather than "No" or an em dash: the pencil
     beside it goes to the toggle that turns it on, and a row saying "No" next to
     a pencil does not tell you that is what you would be changing. */
  const certValue = cert.enabled
    ? `${cert.template} · ${cert.validity}`
    : 'Not issued';
  return `<dl class="cb-oform__facts">
    ${row('Level', m.level || 'Not set', 'classification',
          'Set the difficulty level', 'Set the level')}
    ${row('Certificate', certValue, 'certification',
          'Set up the certificate', 'Certificate settings')}
  </dl>`;
}

/* =============================================================================
   Skills & competencies — its own destination (owner call 2026-09-28)
   -----------------------------------------------------------------------------
   *"Skills and competencies will be moved as a tab like and with 'course
   overview' tab, and on the right panel of it user can add skills and
   competencies."*

   They were two cards in the overview's right column, each one a heading over an
   empty-state sentence and a link that jumped you to Publish settings to do the
   actual work. That is a signpost, not a surface — and skills are not a footnote
   on this product (`L2`: they are the moat, and a course cannot publish without
   one), so they get a destination beside Course Overview rather than a card
   beside the description.

   AND THE ONLY PLACE (owner call 2026-09-28, same day): *"remove skills and
   competencies from here since we have kept it outside now as a tab in course
   builder"*. Publish settings held them as two categories for nineteen days and
   no longer does — this destination and the settings page were the same
   `profBlockHtml` rendered twice, which is two controls able to disagree about
   what level a skill is at. `DOM-127` is reached from here, and nowhere else.
   ============================================================================= */
/* Which of the two is showing. Module-level rather than on `state`, because it
   is where you are looking and not part of the course — persisting it into a
   saved draft would mean a course remembering which tab someone last had open. */
let skillsTab = 'skill';

const SKILL_TABS = [
  { key: 'skill', label: 'Skills', count: () => (state.skills || []).length },
  { key: 'competency', label: 'Competencies', count: () => (state.competencies || []).length },
];

function renderCourseSkills() {
  /* TWO SEGMENTED TABS (owner call 2026-09-28), which is what the design asked
     for on 2026-09-02 — *"two segmented tabs, search and add in each"* — and
     never got. Stacked, the two were a search box over a stack of proficiency
     cards, then a second search box pushed however far down the first stack had
     grown: by the fourth skill the competency field was below the fold, on a
     page whose whole job is those two lists.

     `[SDS: Segmented Control 27129-69114]` — `.sds-segmented`, the component
     already in `lms-preview.css`, not a chip row and not the Tabs component's
     `--segmented` variant. 🚩 It WAS the latter for a day: built 2026-09-28 as a
     `--lg` size on Tabs from `[Figma qQgKJmYhSgDt0UUZdRoMWW 460-33785]`, which
     put the border on each chip and none on the group, and read as two loose
     buttons (owner, 2026-09-29: *"this segmented tabs are not build
     correctly"*). That node IS the Segmented Control, and this repo transcribed
     it correctly on 2026-09-02 — the fork was rebuilding a component instead of
     reaching for it. The `--lg` variant is deleted; this is the only segmented
     control in the product.

     The count rides on the segment, so the one you are NOT looking at still says
     how much is in it — which is the thing a tab otherwise takes away. */
  return `
    <div class="cb-view cb-view--overview cb-oform cb-oform--tabs">
      ${skillsBlockHtml()}
    </div>`;
}

/* THE BLOCK ITSELF, authored once and rendered in TWO hosts since 2026-09-30
   (owner call: *"add skills and competencies in this page itself"*, on `DOM-149`)
   — the rail destination `CRS-03.5` and the Course Overview form.
   ---------------------------------------------------------------------------
   Extracted rather than written twice, which is the same rule `profBlockHtml`
   was extracted under on 2026-09-02: one taxonomy edited from two surfaces has
   to be ONE control, or the two eventually disagree about what level a skill is
   at. Both hosts read and write the same `state.skills` / `state.competencies`
   and share `skillsTab`, so switching to Competencies here and walking to the
   destination lands on Competencies.

   `labelled` is the only difference, and it is a real one. On the destination the
   lit tab IS the label and a field label reading *Skills* above a chip reading
   Skills was the surface saying it twice (2026-09-28). On the overview the block
   is one field among a dozen labelled ones, so it takes a label — and that label
   names the PAIR rather than the lit tab, which is what makes it legitimate
   where *Skills* was not. 🚩 It also gives `L2` somewhere to be stated: the
   destination has carried no statement of the taxonomy rule since its info dot
   came off on 09-28, and this label's dot is the first place it is said again. */
function skillsBlockHtml(opts) {
  const labelled = !!(opts && opts.labelled);
  const t = SKILL_TABS.find(x => x.key === skillsTab) || SKILL_TABS[0];
  const o = { wide: true, empty: false };
  const body = `
      <div class="sds-segmented" role="tablist" aria-label="Skills and competencies">
        ${SKILL_TABS.map(x => {
          const on = x.key === t.key;
          const n = x.count();
          return `<button class="sds-segmented__item${on ? ' is-active' : ''}" role="tab" type="button"
                    aria-selected="${on}" data-cb-skill-tab="${x.key}">${esc(x.label)}${
                    n ? `<span class="sds-segmented__badge">${n}</span>` : ''}</button>`;
        }).join('')}
      </div>
      ${/* NO FIELD LABEL. The lit tab IS the label, and printing "Skills" under a
           chip reading Skills was the surface saying it twice. `hideLabel` drops
           the whole label ROW though, info dot included — and that dot carries
           `L2`, the taxonomy rule (no free-text skill, ever), which is the one
           thing on this view an admin cannot infer from what is on screen.

           It moved up beside the tabs for a few minutes and came straight back
           off (owner call: *"remove this info icon"*). A dot hanging off the end
           of a two-chip control is not a label's info dot any more — it belongs
           to neither chip, and it was the only thing on the row that was not a
           tab. 🚩 The taxonomy rule now has no statement on this view; the
           typeahead's placeholder (*Search the skill taxonomy…*) is what implies
           it, and implying is not saying. */''}
      ${field(t.label, t.key === 'skill' ? 'skills' : 'competencies',
              profBlockHtml(t.key, o),
              /* `noPrev` — the OUTER field on this key carries `GLB-45`'s chip;
                 see `field`'s note. */
              { hideLabel: true, wide: true, noPrev: true })}`;
  if (!labelled) { return body; }
  return field('Skills and competencies', 'skills', body, {
    wide: true,
    /* The inner field on this same key already prints the message under the
       typeahead — see `field`'s note. */
    quietError: true,
    info: 'Every skill and competency comes from the HCM taxonomy — there is no free text here, which is what lets an assessment or an ILT attendance write proficiency back to an employee profile.',
  });
}

/* =============================================================================
   The record, shaped for `TPL-10`
   -----------------------------------------------------------------------------
   The same shape `CRS-04` builds from the seed — see `detailModel()` there — but
   read off live `state`, so what the admin sees IS what the preview will show.
   Derived everywhere it can be derived: a course page claiming a duration its
   content does not add up to is the one number on it nobody could trust.
   ========================================================================== */

const DELIVERY_LABEL = { elearning: 'Self-paced', blended: 'Blended', ilt: 'Instructor-led' };

function courseDetailModel() {
  const items = allObjects();
  const sections = state.outline.filter(n => n.kind === 'section');
  const mins = items.reduce((n, o) => {
    const rec = o.itemType === 'assessment' ? o.assessment : LMSObjectStore.get(o.ref || o.id);
    return n + (Number((rec || o).durationMinutes) || 0);
  }, 0);
  const dur = m => (window.LMSLoPreview ? LMSLoPreview.durationLabel(m) : `${m} min`);

  const mods = sections.map((sec, i) => ({
    n: i + 1,
    title: sec.title,
    meta: `${(sec.items || []).length} ${(sec.items || []).length === 1 ? 'lesson' : 'lessons'}`,
    items: (sec.items || []).map(node => {
      const o = findObject(node.id) || node;
      const rec = LMSObjectStore.get(o.ref || o.id) || o;
      return {
        icon: window.LMSLoPreview ? LMSLoPreview.typeMark(o, 16) : '',
        title: rec.title || o.title || 'Untitled',
        duration: rec.durationMinutes ? dur(rec.durationMinutes) : '',
      };
    }),
  }));

  /* Objects loose at the root are a real state — the outline allows them — and a
     page that drew only the sections would under-report the course. */
  const loose = state.outline.filter(n => n.kind !== 'section');
  if (loose.length) {
    mods.push({
      n: mods.length + 1,
      title: 'Course items',
      meta: `${loose.length} ${loose.length === 1 ? 'lesson' : 'lessons'}`,
      items: loose.map(node => {
        const rec = LMSObjectStore.get(node.ref || node.id) || node;
        return { icon: '', title: rec.title || 'Untitled', duration: rec.durationMinutes ? dur(rec.durationMinutes) : '' };
      }),
    });
  }

  return {
    title: state.title,
    description: state.description,
    /* Carried even though `slots.thumb` overrides the strip in edit mode: it is
       what tells the layout whether there IS artwork, which is what suppresses
       the placeholder's circles. */
    media: state.previewUrl
      ? { url: state.previewUrl, kind: 'video', poster: state.thumbUrl || '' }
      : { url: state.thumbUrl || '', kind: 'image' },
    meta: {
      duration: mins ? dur(mins) : (state.durationMinutes ? dur(state.durationMinutes) : '—'),
      level: (DIFFICULTY.find(([k]) => k === state.difficultyLevel) || [])[1] || 'Not set',
      /* Lessons, for the sidebar's facts list. Counted, like everything else on
         this card. */
      lessons: String(allObjects().length),
      content: `${mods.length} ${mods.length === 1 ? 'module' : 'modules'} · ${items.length} object${items.length === 1 ? '' : 's'}`,
      format: [DELIVERY_LABEL[derivedCourseType().key] || 'Self-paced',
               state.defaultLanguage || 'English'].join(' · '),
    },
    outcomes: state.outcomes || [],
    /* Competencies read the same shape as skills — `TPL-10` renders them with
       one builder (owner call 2026-09-07). */
    competencies: (state.competencies || []).map(c => ({
      name: c.name,
      level: c.level,
      to: window.LMSProficiencyCard ? LMSProficiencyCard.labelFor(c.level) : '',
    })),
    /* The certificate, from settings rows 54–55. `validity` is a sentence rather
       than a number because "No expiry" and "Valid 12 months" are the two things
       an admin actually needs to read, and one of them is not a number. */
    certificate: {
      enabled: !!state.certificateEnabled,
      template: (CERT_TEMPLATES.find(([k]) => k === state.certificateTemplate) || [])[1]
                || 'Global default',
      validity: state.certificateValidityMonths
        ? `Valid ${state.certificateValidityMonths} month${state.certificateValidityMonths === 1 ? '' : 's'}`
        : 'No expiry',
    },
    skills: (state.skills || []).map(sk => ({
      name: sk.name,
      level: sk.level,
      to: window.LMSProficiencyCard ? LMSProficiencyCard.labelFor(sk.level) : '',
    })),
    contentMeta: `${mods.length} module${mods.length === 1 ? '' : 's'} · ${items.length} learning object${items.length === 1 ? '' : 's'}${mins ? ` · ${dur(mins)}` : ''}`,
    modules: mods,
  };
}

/**
 * A rich-text box. `target` names where its HTML goes, so the page can hold several.
 *
 * It used to be a singleton keyed on `#cbFullDesc`, with both the input handler and
 * the toolbar reaching for that one id. Custom sections need N of them, and an id
 * cannot be N — so the surface carries its destination and the toolbar acts on
 * whichever surface sits inside its own `.cb-rte`.
 */
/* One place that knows where a rich-text box's content belongs. `fullDescription` is
   the default field; anything else is a custom section's id. */
const MAX_EXTRA_SECTIONS = 3;

function writeRte(target, html) {
  if (target === 'fullDescription') { state.fullDescription = html; touch(); return; }
  const sec = state.extraSections.find(x => x.id === target);
  if (sec) { sec.html = html; touch(); }
}

function rteHtml(target, html, placeholder) {
  const TOOLS = [
    ['bold', '<strong>B</strong>'], ['italic', '<em>I</em>'], ['underline', '<u>U</u>'],
    ['insertUnorderedList', '•'], ['insertOrderedList', '1.'],
  ];
  return `
    <div class="cb-rte">
      <div class="cb-rte__bar" role="toolbar" aria-label="Formatting">
        ${TOOLS.map(([cmd, l]) =>
          `<button class="cb-rte__btn" type="button" data-cb-rte="${cmd}"
                   aria-label="${cmd}" tabindex="-1">${l}</button>`).join('')}
      </div>
      <div class="cb-rte__surface" contenteditable="true" role="textbox"
           aria-multiline="true" data-placeholder="${esc(placeholder || 'Enter')}"
           data-cb-rte-target="${esc(target)}"
           >${html || ''}</div>
    </div>`;
}

/* 🚩 A keyword match, not a model — the same honest stand-in `DOM-84` uses.
   Master reference §12.3 still governs what AI actually ships. */
function aiSkillSuggestions() {
  const taken = new Set(state.skills.map(s => s.name));
  const text = `${state.title} ${state.description} ${stripTags(state.fullDescription)}`.toLowerCase();
  const words = text.split(/[^a-z0-9&]+/).filter(w => w.length > 3);
  if (!words.length) { return []; }
  return (window.LMS_SKILL_TAXONOMY || [])
    .filter(s => !taken.has(s.name))
    .filter(s => words.some(w => s.name.toLowerCase().includes(w) ||
                                 (s.category || '').toLowerCase().includes(w)))
    .slice(0, 4);
}

/* *Autofill skills* / *Autofill competencies* — every taxonomy entry the name
   and descriptions match (up to six, so one click cannot flood the list), each
   with a level read off the course's Difficulty: Beginner 1, Intermediate 2,
   Advanced 3, unset 2 (the level a hand-added one gets). A skill matches on its
   name or category; a competency also on its description, because competency
   names are behaviours (*Customer Focus*) that a course title rarely repeats.
   🚩 The level rule and the matching are stand-ins, §12.326. */
/* The *AI Suggested Skills* pill panel under the skill search. Off by owner call
   2026-12-15 (*"hide this for now"*); `true` restores it unchanged. */
const SHOW_AI_SKILL_PILLS = false;
const AUTOFILL_MAX = 6;
const AUTOFILL_LEVEL = { beginner: 1, intermediate: 2, advanced: 3 };
function autofillProf(kind) {
  const list = profList(kind);
  const taken = new Set(list.map(s => s.id));
  const text = `${state.title} ${state.description} ${stripTags(state.fullDescription)}`.toLowerCase();
  const words = text.split(/[^a-z0-9&]+/).filter(w => w.length > 3);
  const fields = s => [s.name, s.category].concat(kind === 'competency' ? [s.description] : [])
    .map(v => (v || '').toLowerCase());
  const hits = !words.length ? [] : profTaxonomy(kind)
    .filter(s => !taken.has(s.id))
    .filter(s => { const f = fields(s); return words.some(w => f.some(v => v.includes(w))); })
    .slice(0, AUTOFILL_MAX);
  const noun = kind === 'competency' ? ['competency', 'competencies'] : ['skill', 'skills'];
  if (!hits.length) {
    LMSToast.info(words.length
      ? `No ${noun[1]} match the course name or description`
      : `Add a course name or description to autofill ${noun[1]}`);
    return;
  }
  const level = AUTOFILL_LEVEL[state.difficultyLevel] || 2;
  hits.forEach(x => list.push({ id: x.id, name: x.name, level, description: x.description, source: 'ai' }));
  touch(); renderBody(); revealProf(kind);
  LMSToast.success(hits.length === 1 ? `1 ${noun[0]} added` : `${hits.length} ${noun[1]} added`);
}

function aiTopicSuggestions() {
  const taken = new Set(state.topics);
  const from = allObjects().flatMap(o => o.tags || []);
  const seeded = ['Compliance', 'Onboarding', 'Risk', 'Customer'];
  return [...new Set([...from, ...seeded])].filter(t => !taken.has(t)).slice(0, 4).map(t => ({ id: t, name: t }));
}

function aiBox(title, items, kind) {
  if (!items.length) { return ''; }
  return `
    <div class="cb-ai">
      <div class="cb-ai__head">
        ${ICONS.sparkle}
        <span class="cb-ai__title">${esc(title)}</span>
        <span class="lms-info-dot" data-tooltip="Suggestions based on the course name and description. Nothing is added until you pick one.">${ICONS.info}</span>
      </div>
      <div class="cb-ai__pills">
        ${items.map(s => `
          <button class="cb-ai__pill" type="button"
                  data-cb-ai="${esc(kind)}" data-value="${esc(s.id)}">${esc(s.name)}</button>`).join('')}
      </div>
    </div>`;
}

const stripTags = h => String(h || '').replace(/<[^>]*>/g, ' ');


/* ---- Course Material · Figma 164-16977 ----------------------------------- */

/**
 * @param {{head?: string}} [opts] the heading block to use. Defaults to
 *   `viewHead('material')`, which is what the pane wants; `SIDE_PANELS.material`
 *   passes `''`, because the panel's own head already says what this is and the
 *   block's default said it again a line below in a bigger size. Injected rather
 *   than switched off and re-added around the outside — that nested one
 *   `.cb-view` inside another and paid the padding twice.
 */
function renderMaterial(opts) {
  const head = opts && 'head' in opts ? opts.head : viewHead('material');
  return `
    <div class="cb-view">
      ${head}
      ${/* The illustrated empty state is for a panel with NOTHING in it. Once one
           file exists at either level, the course has material — so this drops to
           the compact strip dropzone and the groups below carry the list (owner
           call 2026-09-09). `materialListHtml` with an empty array IS that state:
           the strip, then a list with no rows. */''}
      ${state.materials.length || hasObjectAttachments()
        ? materialListHtml(state.materials)
        : materialEmptyHtml()}
      ${objectMaterialGroupsHtml()}
    </div>`;
}

/**
 * Every attachment on every object in this course, grouped under the object's
 * name.
 *
 * Owner call 2026-09-09: *"when any attachment is added to any particular LO in
 * the course content, that also should show up here with a heading of the LO
 * name — so there will be course level also and attached to LO also"*. A learner
 * downloading the extras for this course does not care which record a file hangs
 * off; this is the one place that answers "what comes with this course".
 *
 * READ-ONLY here, and that is the substance of it rather than a shortcut.
 * An object's attachments belong to the OBJECT — `objectAttachments` reads them
 * through `GLB-17`, so they travel with it into every course that uses it — and a
 * Remove pressed in a COURSE would take the file out of all of them. That is the
 * same rule the settings drawer follows since 2026-09-08: standing in a course,
 * you do not edit the shared record.
 *
 * **Remove is offered here anyway — owner call 2026-09-09, after being told what
 * it costs.** So the button is honest about it rather than quiet: its tooltip
 * reads *"Removes it from the object — every course using it"*, and it goes
 * through the same `removeObjectAttachment` the object's own panel uses, so the
 * write and the toast are the ones already built. What is NOT offered is adding:
 * an upload here would have to invent which object it belongs to.
 *
 * The heading carries nothing (same day): it briefly had a paperclip opening
 * `DOM-112`, which made the heading look like a control while the route to that
 * panel already exists on the object's own row in the outline.
 *
 * Objects with nothing attached print nothing at all. A course of twenty objects
 * would otherwise be twenty headings over twenty empty states, and the one thing
 * this view is for — the files — would be below the fold.
 */
function objectMaterialGroupsHtml() {
  const groups = allObjects()
    .map(node => {
      const obj = resolve(node);
      const id = obj && (obj.ref || obj.id);
      return id ? { id, title: obj.title, files: objectAttachments(id) } : null;
    })
    .filter(g => g && g.files.length);

  if (!groups.length) { return ''; }

  return `
    <div class="cb-material-groups">
      ${groups.map(g => `
        <section class="cb-matgroup" aria-label="Resources on ${esc(g.title || 'Untitled object')}">
          ${/* The heading is the way to the object (owner call 2026-09-09). A
               heading rather than a separate link, because there is nothing else
               it could mean: this group IS that object's files, and the question
               it prompts — "what is this thing?" — is answered by the object.
               The chevron appears on hover and on keyboard focus, and its space
               is reserved at rest (`opacity`, not `display`) so the title does
               not re-truncate and jump under the pointer. */''}
          <h3 class="cb-matgroup__title">
            <button class="cb-matgroup__link" type="button" data-cb-mat-goto="${esc(g.id)}">
              <span class="cb-matgroup__name">${esc(g.title || 'Untitled object')}</span>
              <span class="cb-matgroup__chev">${ICONS.chevronRight}</span>
            </button>
          </h3>
          <div class="cb-material__list">
            ${g.files.map(m => `
              <div class="cb-material__row">
                <button class="cb-material__open" type="button" data-cb-attach-open="${esc(m.id)}"
                        data-cb-attach-obj="${esc(g.id)}"
                        aria-label="Preview ${esc(m.name)}">
                  <span class="cb-material__mark">${LMSLoPreview.formatIcon(materialFormatKey(m), 24)}</span>
                  <span class="cb-material__text">
                    <span class="cb-material__name">${esc(m.name)}</span>
                    <span class="cb-material__meta">${esc(sizeLabel(m.sizeBytes))}</span>
                  </span>
                </button>
                <span class="cb-material__acts">
                  <button class="cb-icon-btn" type="button" data-cb-attach-open="${esc(m.id)}"
                          data-cb-attach-obj="${esc(g.id)}"
                          aria-label="Preview ${esc(m.name)}" data-tooltip="Preview">${ICONS.eye}</button>
                  ${/* Delete, not a kebab (2026-09-22) — see `GLB-38`, which draws
                       the same pair on every other material row. */''}
                  <button class="cb-icon-btn cb-icon-btn--danger" type="button"
                          data-cb-mat-del="${esc(m.id)}"
                          data-cb-mat-ctx="attachment" data-cb-mat-obj="${esc(g.id)}"
                          aria-label="Delete ${esc(m.name)}" data-tooltip="Delete">${ICONS.trash}</button>
                </span>
              </div>`).join('')}
          </div>
        </section>`).join('')}
    </div>`;
}

/* Whether ANY object in the course carries an attachment. Short-circuits, where
   `courseMaterialTotal` counts — the empty state only needs to know if the answer
   is more than nothing. */
function hasObjectAttachments() {
  return allObjects().some(node => {
    const obj = resolve(node);
    const id = obj && (obj.ref || obj.id);
    return id ? objectAttachments(id).length > 0 : false;
  });
}

/* What the Course material panel holds in total — the course's own files plus
   every object's. The head's badge counts THIS, not `state.materials` alone: a
   badge that disagrees with the list it opens is the defect the upload repaint
   was fixing an hour earlier. */
function courseMaterialTotal() {
  return state.materials.length + allObjects().reduce((n, node) => {
    const obj = resolve(node);
    const id = obj && (obj.ref || obj.id);
    return n + (id ? objectAttachments(id).length : 0);
  }, 0);
}

/**
 * Which list the dropzone and rows below are acting on.
 *
 * Course-level Course Material and object-level Attachments are the same
 * surface over two different lists, so they are one implementation with two
 * contexts rather than two near-identical renderers — see `objectAttachments()`
 * for why the object's list belongs to the OBJECT and not to the course.
 */
/* No `remove` attribute any more: Remove is the row's own delete button
   (`removeMaterialRow`), which reads the context label to know which list it is
   acting on — a job `label` was already doing for the empty state's copy. It was
   a kebab over a one-item menu until 2026-09-22; `GLB-38` carries the reasoning. */
const MAT_CTX = {
  course: { pick: 'material-pick', open: 'data-cb-material-open', label: 'course resource' },
  object: { pick: 'lo-attach-pick', open: 'data-cb-attach-open', label: 'resource' },
};

/**
 * Before upload: `DOM-132`'s illustrated empty state, then the dropzone under it.
 *
 * It used to be the dropzone alone, centred, on the reasoning that there is
 * exactly one thing to do here so nothing else belongs on screen. The dashed box
 * was then carrying two jobs — saying the region is empty AND saying it takes a
 * drop — and it is only good at the second. Owner call 2026-09-02: the empty
 * state states the state, the dropzone below it is the action.
 *
 * `EMPTY_COPY` per context, because this same function serves the course's
 * material and an object's attachments; one wording would have to be vague
 * enough to cover both, which is how empty states end up saying nothing.
 */
/* 🚩 KEYED BY `MAT_CTX[…].label`, which is why renaming a label breaks this map
   silently: `object.label` went 'attachment' → 'resource' on 2026-09-09 and the
   lookup fell through to the course copy, so the OBJECT's panel said "No course
   material yet". The key and the label have to move together. */
const MAT_EMPTY = {
  'course resource': { title: 'No course resources yet',
                       body: 'Files a learner can download alongside the content — a handbook, a checklist, a slide deck.' },
  resource:          { title: 'No resources yet',
                       body: 'Files that travel with this object wherever it is used.' },
};

function materialEmptyHtml(ctx, opts) {
  const c = ctx || MAT_CTX.course;
  const copy = MAT_EMPTY[c.label] || MAT_EMPTY['course resource'];
  return LMSMaterials.empty(Object.assign(
    { pick: c.pick, label: c.label, title: copy.title, body: copy.body }, opts || {}));
}

/* `GLB-38` draws both (2026-09-21). The markup was this file's and a second
   surface needed it — `DOM-145`'s event settings — so it moved into a module
   rather than being copied out of. The CONTEXT stays here: the hook names and
   the per-context copy are what make one renderer serve three lists, and the
   storage behind each of them is still each host's own. */
/* `opts` passes `GLB-38`'s own `drop` / `remove` through (2026-10-26). The
   component has had both since `OBJ-06` needed a read-only list; this file had
   no way to ask for them because the context table was the whole argument
   list. */
function materialListHtml(items, ctx, opts) {
  const c = ctx || MAT_CTX.course;
  return LMSMaterials.list(items, Object.assign(
    { pick: c.pick, open: c.open, label: c.label }, opts || {}));
}


/* =============================================================================
   Object attachments — `DOM-112`, object-level supplementary files
   -----------------------------------------------------------------------------
   The same thing course-level Course Material is, one level down: files a
   learner can download alongside the content. Course material sits beside the
   whole course; an object's attachments travel with the object.

   **They belong to the OBJECT, not to the course.** That is the whole point and
   it is the reason this writes through `GLB-17` rather than into `state`: a
   learning object is reusable, so a handout added to "Cash Handling SOP" from
   inside this course is on that object everywhere it is used, exactly as an edit
   through `DOM-78` is. Storing them on the course would give the same object
   different attachments in different courses — which is precisely the private-copy
   problem the object store exists to prevent.

   🚩 No entity for this, same gap as §12.27 for course-level material — there is
   no attachment table in `LMS Data/schema.sql` and no `learning_object` column.
   Raised as §12.34.
   ============================================================================= */

/**
 * The Attachments button, with a count when there are any.
 *
 * Attachments FIRST in the cluster, before Edit and Settings. It is the only one
 * of the three that is read-mostly — looking at what rides along with an object
 * is commoner and safer than editing the object or changing its settings — and it
 * matches the Preview-before-Edit order every listing row uses.
 *
 * The count is on the button because it is the answer to the question the button
 * raises. Without it, finding out whether an object has attachments at all costs
 * a click, and most objects have none.
 */
/**
 * @param {object} obj
 * @param {boolean} [named] stamp `data-cb-id`, for a host with no current object
 *   to infer. The pane leaves it off: it reads the object out of `state.view`,
 *   because the pane IS one object. (V2's outline rows were the caller that
 *   passed it; the parameter stays because `DOM-112`'s rows still can.)
 */
function attachBtnHtml(obj, named) {
  const id = obj && (obj.ref || obj.id);
  if (!id) { return ''; }
  const n = objectAttachments(id).length;
  return `<button class="cb-icon-btn cb-attach-btn" type="button" data-cb-act="lo-attach"
            ${named ? `data-cb-id="${esc(id)}"` : ''}
            aria-label="Resources${n ? ` (${n})` : ''}"
            data-tooltip="${n ? `${n} resource${n === 1 ? '' : 's'} on this object` : 'Add resources to this object'}"
          >${ICONS.clip}${n ? `<span class="lms-count-dot">${n}</span>` : ''}</button>`;
}

/**
 * A material row's kebab.
 *
 * One menu for both lists, because one function renders both rows. It carries a
 * single entry today — Remove — and is a menu rather than a second icon on the
 * row because a delete two pixels from Preview is one slip away from taking a
 * file out (owner call 2026-09-09: *"put the delete option inside a kebab menu,
 * we should not have it upfront"*).
 *
 * The label says WHAT it removes, per context. An object's attachment belongs to
 * the shared record, so removing it from a course view takes it out of every
 * course using that object — the menu says so before the click rather than the
 * toast saying it after.
 */
function removeMaterialRow(btn) {
  const id = btn.dataset.cbMatDel;
  const isAttachment = btn.dataset.cbMatCtx === 'attachment';
  /* Stamped on the button in the Course material panel, where one list holds
     several objects' files; inside `DOM-112` the panel is showing one object, so
     `attachObjId` is the answer and the markup does not repeat it per row. */
  const objId = btn.dataset.cbMatObj || attachObjId;
  if (isAttachment) { removeObjectAttachment(objId, id); }
  else { removeCourseMaterial(id); }
}

function removeCourseMaterial(id) {
  const at = state.materials.findIndex(m => m.id === id);
  if (at === -1) { return; }
  const [m] = state.materials.splice(at, 1);
  /* Removing the file being previewed leaves the panel with nothing to show, so
     it closes rather than sitting there empty. */
  if (openMaterialId === id) { closeMaterialPanel(); }
  /* `renderBody`, not `renderView`: this list is normally on screen in the side
     panel, which `renderView` does not touch — pressing Remove struck the file
     from the record and left the row sitting there. `LMSStructurePanel` for the
     count badge on the Course Content heading. */
  touch(); renderBody(); LMSStructurePanel.render();
  LMSToast.show(`“${m.name}” removed.`);
}

/* Read through the store every time rather than caching: `DOM-78` can edit the
   same record from the panel next door, and a cached array would go stale. */
/* A PENDING OBJECT'S FILES LIVE ON THE NODE, like every other field it has
   (2026-09-21). One created in this course is not in the library yet — that is
   what `pending` means — so `LMSObjectStore.get` returns nothing for it and the
   list read back empty however many files had been added. Same rule as its
   title and its description: the node IS the record until publish commits it. */
function objectAttachments(objId) {
  const node = findNode(objId);
  if (node && node.pending) { return node.attachments || []; }
  const rec = window.LMSObjectStore ? LMSObjectStore.get(objId) : null;
  return (rec && rec.attachments) || [];
}

/**
 * @returns {boolean} whether it was written. Callers repaint on true — and the
 *   false branch is the point: this used to `return` silently when the record
 *   was not in the store, so **an upload onto a newly created object vanished
 *   with no error, no file and no explanation** (owner-reported 2026-09-21).
 */
function saveObjectAttachments(objId, list) {
  /* Created here and not published yet: write to the outline node. The course
     now carries bytes it did not before, so this DOES dirty the course —
     unlike a library object's attachments, which are the object's own. */
  const node = findNode(objId);
  if (node && node.pending) {
    node.attachments = list;
    touch();
    return true;
  }
  if (!window.LMSObjectStore) { return false; }
  const rec = LMSObjectStore.get(objId);
  if (!rec) {
    /* A dead reference — the object was deleted from the repository while this
       course still points at it. Nothing can be attached to it, and the panel
       says the same thing where the dropzone would be. */
    LMSToast.error('That object is no longer in the repository, so nothing can be attached to it.');
    return false;
  }
  /* `source` so the store's subscribers can tell a course-side edit from a
     repository-side one — the same tag `DOM-78` saves under from here. */
  LMSObjectStore.save({ ...rec, attachments: list }, { source: 'CRS-03' });
  return true;
}

/* -----------------------------------------------------------------------------
   The panel. `DOM-92` again, but unlike the material *preview* panel this one is
   an EDITOR: dropzone, list, remove. It therefore has two body states rather than
   one — the list, and one file being looked at — and a back button between them.

   Two states in one panel, not two stacked panels: opening a second overlay on
   top of the first buries the list behind it and gives the admin two things to
   close. The panel is the attachments of one object; looking at a file is a place
   inside it, not a new surface.
   -------------------------------------------------------------------------- */
let attachObjId = null;
let attachViewingId = null;
/* Where the next file picked lands. Set by whichever dropzone was used, read by
   the single `#cbMaterialFile` change handler — one input, one size limit, one
   extension path, two destinations. */
let uploadTarget = { kind: 'course' };

/* =============================================================================
   OBJECT PREVIEW OVERLAY — REMOVED WITH THE V2 SHELL (owner call 2026-09-28)
   -----------------------------------------------------------------------------
   `openObjectPreview` / `closeObjectPreview` opened `DOM-98`'s stage in a
   right-hand panel, for V2's structure rows: that view is the whole stage and has
   no pane to preview INTO, so the row's eye needed a frame of its own. This shell
   previews in the pane — the outline sits beside it and selecting a row is
   navigation — so the overlay had no route the moment `v2RowActions` went, and
   `data-cb-act="lo-preview"` now has no emitter anywhere.

   `#cbLoPanel` and `#cbLoBackdrop` are deleted from the markup with it. `DOM-98`
   itself is untouched: the pane calls the same `LMSLoPreview.stage/mount` pair.
   ============================================================================= */

/**
 * @param {string} objId
 * @param {string} [viewId] open straight onto one file's preview. The Course
 *   material panel's rows pass it, so a press there lands on the file rather than
 *   on the list it was already looking at.
 */
function openAttachPanel(objId, viewId) {
  /* `findObject`, not `resolve({ ref })`: the latter builds a fake node with a
     ref nobody holds, so a PENDING object — which has no ref at all — resolved
     to `missingNode` and the panel opened headed "Object no longer in the
     repository" over a live dropzone. `findObject` looks the real node up in
     the outline first, which is what every other lookup here does. */
  const obj = findObject(objId);
  if (!obj) { return; }
  attachObjId = objId;
  attachViewingId = viewId || null;
  renderAttachPanel();
  $('cbAttachBackdrop').classList.add('is-open');
  $('cbAttachPanel').classList.add('is-open');
  $('cbAttachPanel').setAttribute('aria-hidden', 'false');
  requestAnimationFrame(() => $('cbAttachClose').focus());
}

function closeAttachPanel() {
  attachObjId = null;
  attachViewingId = null;
  $('cbAttachBackdrop').classList.remove('is-open');
  $('cbAttachPanel').classList.remove('is-open');
  $('cbAttachPanel').setAttribute('aria-hidden', 'true');
}

function renderAttachPanel() {
  if (!attachObjId) { return; }
  /* THE EDITOR'S RESOURCES PILL COUNTS THIS LIST (owner-reported 2026-09-24).
     `DOM-78` draws *Resources 2* from the `onResourceCount` this file passes it,
     and it was right exactly once — at mount. The attachments belong to the
     OBJECT, not to the editor, so adding one changes nothing the editor watches.
     Told here rather than at the four call sites: every path that changes this
     list already repaints this panel, which makes this the one place that cannot
     be forgotten by the next one. */
  if (window.LOAuthoringPanel && LOAuthoringPanel.refreshPills) { LOAuthoringPanel.refreshPills(); }
  const obj = findObject(attachObjId);
  /* AND THE NAME ROW'S PAPERCLIP, which carries that same count since 2026-09-30.
     The line above is now a no-op for resources — the pill it repaints no longer
     exists — and this is the call that does the work. Kept in the same place and
     for the same reason the comment above gives: every path that changes the list
     repaints this panel, so this is the one spot the next one cannot forget. It
     is left in rather than swapped because `refreshPills` still repaints the
     DESCRIPTION pill in any host that draws one. */
  refreshPaneEditorActions(obj);
  const list = objectAttachments(attachObjId);
  const viewing = attachViewingId ? list.find(m => m.id === attachViewingId) : null;

  /* THE COUNT IS A BADGE ON THE TITLE (owner call 2026-09-30: *"no need of '1
     file' here. add a number badge beside 'resources'"*).
     -----------------------------------------------------------------------
     It was the tail of the subtitle — *New Joiner Handbook 2026 · 1 file* —
     which put a number the panel is ABOUT into a line that exists to say which
     record you are in, and spelled it in a word the list underneath already
     makes obvious. `.sds-tab__badge` is the registered SDS badge and is what
     every other count in this product uses; nothing new is drawn for it.
     NOT while a file is open: the title is that file's name then, and a count of
     the list behind it would be describing something off screen. */
  $('cbAttachTitle').innerHTML = viewing
    ? esc(viewing.name)
    : `Resources${list.length ? ` <span class="sds-tab__badge">${list.length}</span>` : ''}`;
  /* The object's name stays on screen in both states: the panel is scoped to one
     object, and a file name alone would not say which object it hangs off. */
  $('cbAttachMeta').textContent = viewing
    ? sizeLabel(viewing.sizeBytes) + ((viewing.docPages || []).length
        ? ` · ${viewing.docPages.length} page${viewing.docPages.length === 1 ? '' : 's'}` : '')
    : (obj ? obj.title : '');

  /* Back replaces Close while a file is open — the panel's own history, so the
     list is one click away rather than a reopen. */
  $('cbAttachBack').hidden = !viewing;

  /* AN OFFER YOU CANNOT TAKE UP IS WORSE THAN NO OFFER. A dead reference cannot
     hold a file, so it gets the reason where the dropzone would be rather than
     a dashed box that swallows the drop. */
  /* 🚩 A BORROWED OBJECT'S RESOURCES ARE READ-ONLY (owner call 2026-10-26:
     *"Resources also cannot be uploaded or deleted"*).
     -------------------------------------------------------------------------
     This panel's own header has always said why: *"They belong to the OBJECT,
     not to the course… a handout added to 'Cash Handling SOP' from inside this
     course is on that object everywhere it is used."* That was written as an
     explanation of a deliberate behaviour and it reads just as well as the
     argument against it — adding a file here is editing the library through a
     keyhole, which is the same thing the owner has now closed on the content
     stage and the settings pane. A course created the object, it owns it until
     publish; a course that borrowed one does not.

     🚩 THE LIST STILL OPENS. `remove: false` keeps Preview and drops Delete
     (`GLB-38`'s own opt, written for `OBJ-06`); `drop: false` takes the
     dropzone out of both the list and the empty state. Seeing what rides along
     with an object you are placing is the reason to come here at all. */
  const locked = isLibraryPlacement(obj);
  $('cbAttachBody').innerHTML = viewing
    ? attachViewerHtml(viewing)
    : (obj && obj.missing
        ? LMSEmptyState.html({
            illus: 'box',
            title: 'This object is not in the repository',
            body: 'The course still points at it, but the record has been deleted — so there is nothing to attach files to. Remove the row, or put the object back.',
          })
        : (locked ? attachLockedNoteHtml(obj) : '')
          + (list.length
            ? materialListHtml(list, MAT_CTX.object, locked ? { drop: false, remove: false } : null)
            : materialEmptyHtml(MAT_CTX.object, locked
                /* The route is in the banner directly above, so the empty
                   state no longer repeats it — it says what WOULD be here
                   instead, which is the one thing the banner does not. */
                ? { drop: false, title: 'No resources on this object',
                    body: 'Nothing travels with it today. Anything added in the library appears here, and in every course that uses it.' }
                : null)));
}

/**
 * The line that explains the missing dropzone, with the route that replaces it.
 *
 * 🚩 THE SAME BANNER THE EDITOR DRAWS (owner call 2026-10-27), and it is
 * `GLB-18` — SDS Alert, info variant — in all three places (*"use the sds
 * alert info banner everywhere"*). This was a bespoke paragraph with the route
 * buried in it as inline link text, while the content stage and the settings
 * pane each said it their own way: three windows onto one fact wearing three
 * shapes, none of them a registered component. One sentence, one button, one
 * place for the eye to go, whichever of the three the admin meets first; only
 * the surrounding surface differs. See `lockedBannerHtml` in
 * `lo-authoring-panel` for the icon and new-tab reasoning — this is the same
 * markup with the host's own object noun.
 */
function attachLockedNoteHtml(obj) {
  const id = obj.ref || obj.id;
  return `
    <div class="sds-alert sds-alert--info lms-locked-alert" role="note">
      <span class="sds-alert__icon">${ICONS_LOCK}</span>
      <div class="sds-alert__body">
        <p class="sds-alert__text">This object comes from the library, so it is the same everywhere
          it is used. You can update its content, settings and resources in the library.</p>
      </div>
      <a class="cb-link-btn sds-alert__action"
         href="learning-object.html?id=${esc(encodeURIComponent(id))}" target="_blank" rel="noopener">
        Edit in library${ICONS_EXTERNAL}
      </a>
    </div>`;
}

const ICONS_EXTERNAL = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
  + ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/></svg>';

const ICONS_LOCK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
  + ' stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';

/* The same two viewers the course-level preview uses, for the same reason: an
   image renders as itself, anything else goes through the document viewer. */
function attachViewerHtml(m) {
  if (m.imageUrl) {
    return `<div class="cb-mat-image"><img src="${esc(m.imageUrl)}" alt="${esc(m.name)}"></div>`;
  }
  return (window.LMSDocViewer && LMSDocViewer.html({
    pages: m.docPages, kind: m.docKind || 'page',
    formatLabel: (m.ext || '').toUpperCase() || 'Document',
  })) || '';
}

function addObjectAttachments(objId, files) {
  /* 🚩 THE GUARD, NOT JUST THE MISSING BUTTON (2026-10-26). The dropzone is
     no longer rendered for a borrowed object, which closes the UI route and
     not the FUNCTION — and this one is reachable from a file dropped on the
     panel body and from any handler a later change wires up. A rule enforced
     only by what was drawn is a rule that lasts until the next renderer. */
  if (isLibraryPlacement(findObject(objId))) {
    LMSToast.error('Resources are added on the object\u2019s own page — they travel with it into every course.');
    return;
  }
  const list = objectAttachments(objId).slice();
  files.forEach(f => list.push(f));
  return saveObjectAttachments(objId, list);
}

function removeObjectAttachment(objId, id) {
  /* Same guard, same reason as `addObjectAttachments`. */
  if (isLibraryPlacement(findObject(objId))) {
    LMSToast.error('Resources are removed on the object\u2019s own page — they travel with it into every course.');
    return;
  }
  const list = objectAttachments(objId).slice();
  const at = list.findIndex(m => m.id === id);
  if (at === -1) { return; }
  const [m] = list.splice(at, 1);
  /* Removing the file being viewed leaves the viewer with nothing, so the panel
     falls back to the list. */
  if (attachViewingId === id) { attachViewingId = null; }
  saveObjectAttachments(objId, list);
  renderAttachPanel();
  /* `renderBody` rather than `renderView`, and the outline with it: this list is
     also on screen in the Course material panel, whose heading badge counts it.
     All three, or the ones left unpainted disagree with the store. */
  renderBody();
  LMSStructurePanel.render();
  LMSToast.show(`“${m.name}” removed.`);
}

/* -----------------------------------------------------------------------------
   Course material preview — `DOM-92` (SDS Panel-Right), the shell `OBJ-06` uses
   -----------------------------------------------------------------------------
   An overlay, not a view. Taking over the pane made looking at one attachment feel
   like navigating away from the course: the outline highlighted a row that was not
   the thing on screen, and getting back needed its own control. A panel slides over
   the list, closes, and leaves the list exactly where it was.

   No footer, unlike `OBJ-06`'s. A material has nothing to edit, publish or
   configure — it is a file — so the viewer runs to the bottom edge.
   -------------------------------------------------------------------------- */
let openMaterialId = null;

/* `GLB-38` OWNS THE PANEL as of 2026-09-23. This page wrote it — the overlay, the
   head, the image-or-viewer choice, the "not converted yet" fallback — and
   `DOM-145` then needed the same preview for an event's Resources. `DOM-145` is a
   mountable component with no page of its own, so copying the markup was not even
   available as the wrong answer. What stays here is what only this page knows:
   which material, and whether there is a list behind the preview to go Back to. */
function openMaterialPanel(id) {
  const m = state.materials.find(x => x.id === id);
  if (!m) { return; }
  openMaterialId = id;
  LMSMaterials.preview(m, {
    /* Back is offered only when the Course material PANEL is what this was opened
       from — read at open time rather than tracked, because the only thing that
       can be behind this preview is that panel, and it is either up or it is not.
       From `CRS-03.V2`'s material STAGE the list is a page behind the overlay
       rather than a panel it covers, so there the X is the whole story.

       It normally re-opens nothing: opening a preview does not close the panel
       behind it, so the `openSidePanel` is the case where something else closed
       it while the file was on screen. */
    back: sidePanelKey === 'material'
      ? () => { if (sidePanelKey !== 'material') { openSidePanel('material'); } }
      : null,
  });
}

function closeMaterialPanel() {
  openMaterialId = null;
  LMSMaterials.closePreview();
}

/* Matches the file input's `accept`, so what previews as an image is exactly what
   the picker let in. */
const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'gif', 'webp'];

/* `formatIcon` keys are families, not extensions: one badge for every spreadsheet,
   one for every image. */
const MATERIAL_FORMAT_KEY = {
  jpg: 'img', jpeg: 'img', png: 'img', gif: 'img', webp: 'img',
  pdf: 'pdf', doc: 'doc', docx: 'doc', ppt: 'ppt', pptx: 'ppt',
  xls: 'xlsx', xlsx: 'xlsx', csv: 'xlsx', txt: 'txt',
};
const materialFormatKey = m => MATERIAL_FORMAT_KEY[(m.ext || '').toLowerCase()] || (m.ext || '').toLowerCase();

const sizeLabel = b => b == null ? '—'
  : b < 1024 ? `${b} B`
  : b < 1048576 ? `${(b / 1024).toFixed(0)} KB`
  : `${(b / 1048576).toFixed(1)} MB`;


/* ---- Section view -------------------------------------------------------- */

/* The section pane lives at `renderSectionView` near the top of this file, with
   `addSection` and the rest of the section machinery.

   🚩 WHAT WAS HERE, and is now deleted: the 2026-09-08 version of that function,
   plus its `summaryHtml` (Items / Duration tiles) and `sectionItemsHtml` (a card
   per item with a **Required** checkbox). It had been unreachable for three
   weeks and carried its own note saying to delete it if still unreferenced — and
   it had to go today regardless, because the new pane has the same name and a
   function declaration later in the file silently wins. That is exactly how the
   old markup rendered on the first test of the new one.

   🚩 `node.isRequired` HAS NO UI ANY MORE. That checkbox was the only control
   for it, so it has been unsettable since 2026-09-08 — deleting this changes
   nothing about that, it just stops the fact being hidden behind dead code. The
   value is still read (`resolve`, the outline snapshot, `CRS-04`) and still
   defaults to required. The new pane is the obvious home for it; it is not there
   because the owner specified what that pane holds and this was not in the list.
   See §12. */

/* Decorative icons. Functions of size rather than fixed strings, because the same
   two glyphs appear at 18px in the summary tiles and at 12px on every meta line —
   two hard-coded copies of one path is how a pair drifts apart. They label rather
   than act, so callers mark them `aria-hidden` and the text beside says the same. */
const DECO_PATH = {
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2"/>',
};
const deco = (name, size) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor"` +
  ` stroke-width="${size <= 12 ? 2 : 1.7}" stroke-linecap="round" stroke-linejoin="round"` +
  ` aria-hidden="true">${DECO_PATH[name]}</svg>`;

/* `course_item.is_required`, default 1 — an item is part of the course unless it
   is deliberately made optional. */
const isRequired = o => o.isRequired !== 0;

/**
 * The "type · duration" line, with a small icon on each half.
 *
 * Returns HTML, so callers interpolate it directly and the escaping happens in here
 * on the two text fragments — a string with markup in it that also went through
 * `esc()` at the call site would print its own tags.
 */
/* Every provider the library already names, plus whatever this course carries.
   Derived, never seeded — the same construction `DOM-78`'s `providerOptions` and
   `DOM-145`'s `PROVIDERS` use. Courses and objects are read together: a tenant
   that licenses a course from a partner licenses objects from them too, and two
   lists would let the same partner be spelled two ways depending on which form
   you opened. */
function courseProviders() {
  const seen = new Set();
  (window.LMS_COURSES || []).forEach(c => { if (c && c.provider) { seen.add(c.provider); } });
  const objs = window.LMSObjectStore ? LMSObjectStore.all() : (window.LMS_OBJECT_SEED || []);
  objs.forEach(o => { if (o && o.provider) { seen.add(o.provider); } });
  if (state && state.provider) { seen.add(state.provider); }
  return [...seen].sort((a, b) => a.localeCompare(b));
}

/* `GLB-?`'s own mark, kept as a one-line local name because this file calls it
   from two places and `itemTypeIcon(obj, 12)` reads as what it is. The wrapper,
   the stroke width and the `itemType`-then-`objectType` fallback are all the
   module's now — four files were writing that fallback before asking. */
function itemTypeIcon(o, size) { return LMSLoPreview.typeMark(o, size); }

function objectSubtitleHtml(o) {
  /* THE VERSION, IN BRACKETS AFTER THE TYPE (owner call 2026-09-21: *"if an
     existing object is added, show the version as (Vx) in the bracket after
     this type text"*).
     ---------------------------------------------------------------------------
     Only for an object that came from the LIBRARY. A pending one — created in
     this course and not committed — has no version yet, and printing "(V1)" on
     it would claim a library record that does not exist. That is also the fact
     the line is being asked for: an author looking at a borrowed object wants
     to know WHICH version of it this course is pointing at, because the library
     copy can move on without them. */
  /* 🚩 AN SDS LABEL, NOT BRACKETS (owner call 2026-10-27: *"make the version a
     sds label here"*). `(V1)` was punctuation doing a badge's job — it read as
     part of the type's NAME (*File & PDF (V1)*) rather than as a separate fact
     about which copy this course points at, which is the whole reason the line
     carries it. A label detaches it without giving it a line of its own. */
  const version = (!o.pending && o.versionNo)
    ? ` <span class="sds-badge sds-badge--neutral sds-badge--compact sds-badge--plain lms-ver-label">V${o.versionNo}</span>` : '';
  /* 🚩 NO DURATION PART AT ALL WHEN THERE IS NO DURATION (owner call
     2026-10-27: *"when the duration is not added dont show this dot and timer
     icon with --, show these only when duration is added or detected"*).
     -------------------------------------------------------------------------
     `durationLabel` returns `—` for null, which is the right answer for a
     TABLE CELL — a column with a gap in it is a column you cannot scan — and
     the wrong one here: a meta line is a list of the facts that EXIST, so an
     em-dash with a clock beside it spends a separator, an icon and a glyph on
     saying nothing. The part is dropped and `parts` is joined, so the `·`
     before it goes with it rather than being left dangling. */
  const parts = [
    /* THE ITEM'S OWN GLYPH, not a generic page (owner call 2026-09-30: *"this
       icon and the icon appearing at the bottom of preview container should be
       same. see if we can stick to sds icons"*).
       ---------------------------------------------------------------------
       It was `deco('file')` — one document outline for every item — so a video
       announced itself with a page icon while the source bar 500px below it
       showed a film camera. Two glyphs, one object, in the same pane.
       `itemTypeIcon` reads `LMSLoPreview.TYPE_ICON`, the registered per-type set
       `OBJ-01`'s rows, `DOM-97`'s outline and the type picker all draw, so the
       question "what is this" now has one answer wherever it is asked. */
    [itemTypeIcon(o, 12), objectTypeLabel(o), version],
  ];
  if (o.durationMinutes != null) {
    parts.push([deco('clock', 12), LMSLoPreview.durationLabel(o.durationMinutes), '']);
  }
  /* `html` is appended UNESCAPED and the text is not — the label is markup this
     function built, the type name came off a record. */
  return parts
    .map(([icon, text, html]) => `<span class="cb-meta__part">${icon}${esc(text)}${html || ''}</span>`)
    .join('<span class="cb-meta__sep" aria-hidden="true">·</span>');
}

/* What kind of thing this is. One definition, so the preview header, the section
   cards and anything later all name a type the same way. */
function objectTypeLabel(o) {
  return o.itemType === 'assessment'
    ? 'Assessment'
    : (LMSLoPreview.TYPE_LABEL[o.objectType] || o.objectType || 'Object');
}

/* =============================================================================
   Settings tab — level 3 · scoped from Course settings(Sheet1).csv, MVP only
   -----------------------------------------------------------------------------
   Seven categories, matching [Figma 162-16164]'s sub-tab strip. Each entry names
   its CSV rows so scope can be reconciled against the sheet rather than argued
   about from memory.
   ============================================================================= */

/* `rows` is the CSV row range each category was scoped from. It is **provenance,
   not UI** — it used to print under every settings page, which put build-time
   bookkeeping in front of an admin who has no idea what "rows 1–10" refers to.
   Kept here so the sheet and the build can still be reconciled line by line. */
const SETTINGS_TABS = [
  { key: 'classification', label: 'Classification', rows: '1–10', render: setClassification },
  /* NO SKILLS AND NO COMPETENCIES CATEGORY (owner call 2026-09-28) — *"remove
     skills and competencies from here since we have kept it outside now as a tab
     in course builder"*. They were categories here between 2026-09-09 and
     2026-09-28 (rows 8–9 and 10), which was the right call while the only other
     home was a card in the overview that linked somewhere else. `skills` is a
     DESTINATION now, beside Course Overview in both shells — see `DETAIL_VIEWS`
     and `renderCourseSkills` — and two places editing one taxonomy is the thing
     that call was made to end, in the other direction.

     Nothing else moves with them. Rows 8–10 leave the settings sheet entirely
     rather than folding back into Classification, which is where they lived
     before 2026-09-09 and is why the overview's "Add skills" used to land on a
     section nobody editing settings was looking at. `V2_ERROR_HOME` and
     `CONTENT_TAB_ERRORS` route the missing-skill error to that destination, so a
     blocked publish does not open a settings page the field is not on. */
  /* Language is its own category (owner call 2026-09-02, against the language
     spec sheet). It had been the first group inside Duration & Validity, which
     put a content decision — which languages this course exists in — under a
     heading about how long it lasts and when it expires. Placed before Duration
     so the reading order an admin already has is unchanged. */
  { key: 'language', label: 'Language', rows: '11–14', render: setLanguage },
  { key: 'duration', label: 'Duration & Validity', rows: '15–17, 19–20', render: setDuration },
  /* *Enrolment and approvals* (owner call 2026-09-29). It was *Enrolment &
     Access*, and Access left with the fields that meant it — catalogue
     visibility and self-enrolment. 🚩 SPELLED `Enrolment`, one L, against the
     owner's typed *Enrollment*: every other label on this page is the British
     form (Enrolment Validity, Enrolment Approvals, Self-Enrolment) and one
     American spelling among them reads as a typo rather than a choice. Say so
     and it changes everywhere in one pass. */
  { key: 'enrollment', label: 'Enrolment and approvals', rows: '25', render: setEnrollment },
  { key: 'navigation', label: 'Navigation & Completion', rows: '37, 40–42', render: setNavigation },
  /* PROMOTED OUT OF Navigation & Completion (owner call 2026-09-29: *"convert
     this into a new primary section in the left nav"*). It was that section's
     third group, which put *can a learner take this again, and when does it come
     round* under a heading about the ORDER items unlock in. Four settings that
     answer to each other, with their own internal logic — which is what a
     category is — and now with a scrollspy destination of their own. */
  /* *Retake, Recurrence and Compliance* (owner call 2026-10-13). The section has
     held four settings since it was promoted on 2026-09-29, and the old name
     covered two of them: the acknowledgement statement — *I confirm I have read
     and understood this policy* — is neither a retake nor a schedule, and it is
     the one setting in here an auditor asks about by name. A category whose
     title names half its contents is a category people stop scrolling past.

     🚩 The KEY is unchanged. `retakes` is in `SETTING_FIELD_CAT`, in the
     scrollspy, in `?tab=` links and in the stepper's routing; renaming it would
     break every one of those to make a string match a label nobody sees. */
  { key: 'retakes', label: 'Retake, Recurrence and Compliance', rows: '43–44', render: setRetakes, stack: true },
  /* 🚩 SCORING IS HIDDEN, NOT REMOVED (owner call 2026-09-29: *"hide scoring
     section for now"*). `hidden` is read by `VISIBLE_SETTINGS_TABS` below and
     nothing else, so `setScoring` and its four fields are untouched and this is
     one word to reverse.

     Its fields cannot go stale while it is away: `passingScore` IS validated
     (0–100) and would otherwise be an error with nowhere to send the admin, but
     nothing can change it with the section off screen, so it stays at whatever it
     loaded with — which is always valid. If Scoring stays hidden for long, that
     is the thing to re-check, not the rendering. */
  { key: 'scoring', label: 'Scoring', rows: '47–48, 50–51', render: setScoring, hidden: true },
  /* ONE CATEGORY, not two (owner call 2026-09-29: *"convert certification and
     feedback into one section"*). Both are what happens AFTER a learner finishes
     — the certificate they are issued, and the survey and rating they are asked
     for — and two categories of one group each made the nav longer without making
     either easier to find. The two group headings inside it are what tell them
     apart, and they are exactly the kind that earn a heading: a real change of
     subject partway down. */
  { key: 'certification', label: 'Certification and feedback', rows: '54–57',
    /* STACKED, at one column's width — the same call Retakes took (owner call
       2026-09-29: *"keep these 1 below other"*), and for the same reason, which
       arrived here the moment the group headings came off: three toggles in a
       two-column grid put Certificate and Survey on one row as though they were
       a choice between them, with Rating starting a second row alone. They are
       three consecutive decisions about what happens after a learner finishes,
       and a list is what that is. */
    stack: true,
    render: () => setCertification() + setFeedback() },
  /* LAST, AND THE CALL SAID SO (owner call 2026-10-13: *"custom field to be
     added — keep this as last section"*).
     -------------------------------------------------------------------------
     It is the only category whose CONTENTS are not this product's. Every other
     section is a list of settings we designed, named and wrote help for; this
     one is whatever the tenant decided to track, and it is empty on a course
     nobody has added a field to. Both of those make it a bad thing to meet on
     the way to Classification and a good thing to find at the end — the same
     reasoning that puts *Other* last in any list, held here by the owner's call
     rather than inferred from it.

     🚩 `stack: true`, like Retakes and Certification. A custom field is a label
     the tenant wrote and a box of free text, and two of those side by side in
     the settings grid read as a pair with a relationship — which is the one
     thing custom fields never have. They are a list. */
  /* 🚩 HIDDEN, NOT REMOVED (owner call 2026-11-02: *"remove custom fields for
     now"*) — the same `hidden` Scoring uses above, read by `VISIBLE_SETTINGS_TABS`
     and nothing else, so `setCustomFields`, `CUSTOM_PARAM` and every handler
     stay wired and this is one word to reverse. Safe to hide for the reason the
     section was built to tolerate: a custom field never blocks a publish
     (`customRows()` is filtered out of validation), so there is no error that
     could route the admin to a category that is off screen. Any value already on
     the course is kept — `customFields` is tracked and saved whether or not the
     section is drawn — it simply has no editor until this comes back. */
  { key: 'custom', label: 'Custom fields', rows: '—', render: setCustomFields, stack: true, hidden: true },
];

/* What the nav draws and the page renders. `SETTINGS_TABS` stays the full
   declaration — a hidden category is still a category, and filtering it out of
   the source would lose the row that says so. */
const VISIBLE_SETTINGS_TABS = SETTINGS_TABS.filter(t => !t.hidden);

/* Which settings category holds a given field. Only the fields something links
   TO need an entry — `TPL-10`'s facts list is the only caller so far. */
const SETTING_FIELD_CAT = {
  difficultyLevel: 'classification',
  certificateEnabled: 'certification',
  certificateTemplate: 'certification',
  certificateValidityMonths: 'certification',
};

/**
 * The settings page, with its category nav in one of two positions.
 *
 * One page, not seven. Horizontal sub-tabs hid six categories behind the
 * seventh, which is wrong for settings: you configure a course by working DOWN
 * it, and half these settings only make sense next to another one — Max Attempts
 * and the per-assessment limit, Recurrence and certificate validity — while tabs
 * put them in different rooms. Everything is on one scroll, and the nav is a map
 * of it rather than a set of doors. It tracks position too, so it answers "where
 * am I" as well as "where can I go".
 *
 * @param {'side'|'pills'} nav  `side` is the column, `pills` a sticky row across
 *   the top. 🚩 ONLY `side` HAS A CALLER since 2026-09-28: `SIDE_PANELS.settings`
 *   passes it (owner call 2026-09-09 — *"use the 2 column layout here"*), and
 *   `pills` was what `CRS-03.V2`'s stage passed, where the left of the page
 *   belonged to the rail. Kept rather than inlined: it is four conditionals over
 *   one shared page, the CSS is live on other surfaces (`lms-settings-fields.js`
 *   defaults to pills), and a panel too narrow for the column would want it back.
 *
 * ONE page either way. The sections, the ids they are anchored by, the error
 * badges and the scrollspy are all identical: the spy binds to `[data-cb-subtab]`
 * inside `.cb-settings-page`, so both navs drive it without knowing about each
 * other, and the click handler that scrolls to a section is likewise shared.
 */
/* 🚩 THE CATEGORY NAV IS HIDDEN (owner call 2026-10-05: *"hide navigation for
   now"*), behind `SETTINGS_NAV` — the PILL row came back 2026-10-12; this is
   now about the side COLUMN only.
   ---------------------------------------------------------------------------
   The page is one scrolling column of seven sections and reads perfectly well
   without jump links; what it loses is the error BADGES, which were the fastest
   way to see which category a blocked publish was about. The banner still lists
   every one of them by name and still scrolls to the field, and step 3's mark
   still says the step has a problem — so nothing is unreachable, it is one hop
   longer.
   🚩 FLAGGED, NOT DELETED. The nav, its scrollspy, its badges and `settingsTab`
   are all still here and still correct; "for now" is the owner's word and this
   is what makes putting it back a one-line change. */
/* 🚩 PER VARIANT SINCE 2026-10-12 (owner call: *"bring back the top scroll pill
   tabs"*). The 10-05 call was one flag over both navs because both were hidden by
   it; bringing one back makes them two decisions, and a single flag would have
   taken the 212px COLUMN back into the settings side panel as well — a surface
   the call did not mention. So `pills` is on and `side` stays off, and each is
   still the one-word change the 10-05 note promised.
   What comes back with the row is what went out with it: the scrollspy that
   tracks position, the error BADGES per category, and `settingsNavOffset()`,
   which measures this bar so a clicked section does not land underneath it. */
const SETTINGS_NAV = { side: false, pills: true };

function settingsPageHtml(nav) {
  const pills = nav === 'pills';
  const showNav = SETTINGS_NAV[nav] === true;
  return `
    <div class="cb-full__body cb-settings-page${pills ? ' cb-settings-page--pills' : ''}${
      showNav ? '' : ' cb-settings-page--nonav'}">
      ${showNav ? `
      <nav class="cb-vnav${pills ? ' cb-vnav--pills' : ''}" aria-label="Settings categories">
        ${VISIBLE_SETTINGS_TABS.map(t => `
          <button class="cb-vnav__item${t.key === state.settingsTab ? ' is-active' : ''}"
                  type="button" data-cb-subtab="${esc(t.key)}"
                  aria-current="${t.key === state.settingsTab}"
            ><span class="cb-vnav__label">${esc(t.label)}</span
            ><span class="cb-vnav__badge" hidden>${ICONS.errorFill}</span></button>`).join('')}
      </nav>` : ''}

      <div class="cb-sections" id="cbSections">
        ${/* 🚩 NO PER-SURFACE GLB-45 BANNER HERE EITHER (owner call 2026-11-02 —
             *"Details + Configuration"*, the same removal as Course Details).
             Configuration's changed fields carry their own revert beside their
             chips, and the shell banner reports the record as a whole; a
             form-scoped Discard between the two was the duplicated middle term.
             The error alert below is unaffected and keeps its place. */''}
        <div id="cbErrAlert"></div>
        ${VISIBLE_SETTINGS_TABS.map(t => `
          <section class="cb-set-section" id="set-${esc(t.key)}" aria-label="${esc(t.label)}">
            <h2 class="cb-set-title">${esc(t.label)}</h2>
            ${/* No context argument any more. It carried `skills: false`, which
                 kept the pair out of Classification while they had a category of
                 their own here; neither the flag nor the categories survive the
                 2026-09-28 call — skills are a destination, and this page has no
                 opinion about them. */''}
            <div class="cb-settings${t.stack ? ' cb-settings--stack' : ''}">${t.render()}</div>
          </section>`).join('')}
      </div>
    </div>`;
}

/**
 * Paint the error state: a badge on every nav category that contains a bad field,
 * and the summary alert above the sections.
 *
 * Which field belongs to which category is read back out of the **rendered DOM**
 * rather than kept in a lookup table. A table is a second source of truth that
 * drifts the moment a field moves between categories — exactly what happened when
 * skills and topics moved out of Course Overview — and it drifts silently, because a
 * stale entry still looks plausible. The DOM already knows.
 */
function syncSettingsErrors() {
  const alertHost = $('cbErrAlert');
  const nav = document.querySelector('.cb-vnav');
  /* 🚩 THE BANNER DOES NOT DEPEND ON THE NAV (2026-10-05). This bailed when
     either was missing, which was safe while they always shipped together — and
     would have silently taken the banner down with `SETTINGS_NAV`. The nav
     is optional from here on: its badges are updated when it exists and skipped
     when it does not. */
  if (!alertHost) { return; }

  /* Group the visible errors by the section that physically contains the field. */
  const groups = new Map();                       // sectionKey -> [{key, label, message}]
  {
    /* 🚩 NOT GATED ON `state.showErrors` any more (2026-10-04). `.has-error` is
       painted by `shownError`, which now decides per key — so this collects
       whatever is actually red, and the banner cannot claim a problem the fields
       below it are not showing. */
    /* 🚩 SCOPED TO THE PAGE THIS NAV BELONGS TO, and ONE ROW PER KEY
       (owner-reported 2026-10-05: the banner listed Space and Category twice
       each). A document-wide query can see a settings page that is on its way
       out as well as the one coming in — `rerender` replaces the node, and this
       runs either side of that — so a repaint could count every red field twice.
       Scoping removes the usual cause and the `seen` set removes the rest: a
       field has one error, so it gets one row, whatever the DOM is doing. */
    const seen = new Set();
    const scope = alertHost.closest('.cb-settings-page') || document;
    scope.querySelectorAll('.cb-set-section .cb-field.has-error').forEach(f => {
      const key = f.dataset.cbKey;
      const message = state.errors[key];
      if (!message || seen.has(key)) { return; }
      seen.add(key);
      const section = f.closest('.cb-set-section');
      const sectionKey = section.id.replace('set-', '');
      const labelEl = f.querySelector('.cb-field__label');
      /* The label carries the info dot and the required asterisk as children;
         `firstChild` is the text node, which is the name on its own. */
      const label = labelEl && labelEl.firstChild
        ? String(labelEl.firstChild.textContent).trim()
        : key;
      if (!groups.has(sectionKey)) { groups.set(sectionKey, []); }
      groups.get(sectionKey).push({ key, label, message });
    });
  }

  if (nav) { nav.querySelectorAll('[data-cb-subtab]').forEach(btn => {
    const bad = groups.has(btn.dataset.cbSubtab);
    const badge = btn.querySelector('.cb-vnav__badge');
    if (badge) { badge.hidden = !bad; }
    btn.classList.toggle('has-error', bad);
    /* Named for a screen reader too — a red glyph is not information on its own. */
    if (bad) {
      const n = groups.get(btn.dataset.cbSubtab).length;
      btn.setAttribute('aria-describedby', '');
      btn.setAttribute('aria-label',
        `${btn.querySelector('.cb-vnav__label').textContent} — ${n} ${n === 1 ? 'error' : 'errors'}`);
    } else {
      btn.removeAttribute('aria-label');
    }
  }); }

  const flat = [...groups.values()].flat();

  /* THIS PANEL'S OWN ERRORS ONLY (owner call 2026-09-30: *"show only the errors
     in this panel in this banner"*).
     -------------------------------------------------------------------------
     Content errors were listed here too, marked *on Content*, on the reasoning
     that otherwise an admin fixes everything the banner shows, presses publish,
     and is thrown to a tab holding a problem the summary never mentioned — which
     reads as the form having lied about what was left.

     That reasoning held while this was the ONLY banner. Course Overview has its
     own now (same component, its own `contentErrorKeys()` list), so each surface
     reports what it holds and the gap the mixed list was covering is closed from
     the other side. A banner that lists seven problems when the panel behind it
     has two was answering a question the reader had not asked yet.

     🚩 What this drops is the SUMMARY: nothing now says *and two more elsewhere*.
     The structure panel's red mark on Course Overview is what carries that —
     added the same day, for the same reason. */

  alertHost.innerHTML = flat.length ? errorAlertHtml(flat, { blocking: false }) : '';
}

/* The Content tab's fields are not in the settings DOM, so their names cannot be
   read back out of it the way the rest are. */
const CONTENT_ERROR_LABELS = {
  title: 'Course Name',
  /* 2026-12-15, with the field's move under the name — the same `|| key`
     fallback the `thumb` note below describes printed *spaceId*. */
  spaceId: 'Space',
  description: 'Course Description',
  outline: 'Course Structure',
  skills: 'Skills',
  /* 🚩 `thumb` WAS MISSING and the fallback printed the raw key — the panel's
     banner read *thumb — Add a thumbnail…* for as long as that banner has listed
     content errors. Spotted 2026-09-30 while giving Course Overview its own
     banner, which reads from this same map. A `|| key` fallback is why it never
     threw and never got noticed. */
  thumb: 'Thumbnail',
};

/**
 * `GLB-18` · SDS Alert, error variant (Figma 25906-102726).
 *
 * Long lists collapse to five with a Show More, as the SDS pattern does — a course
 * with a dozen unset fields would otherwise push the form itself off the screen,
 * which hides the thing the alert is telling you to go and fix.
 */
const ALERT_PEEK = 5;
function errorAlertHtml(items, opts) {
  const many = items.length > ALERT_PEEK;
  const shown = state.errAlertExpanded ? items : items.slice(0, ALERT_PEEK);
  /* 🚩 *before publishing* IS NOW ONLY TRUE ON THE FORM (2026-10-04). Since the
     settings panel stopped gating a publish, its banner saying so was the page
     promising a block that no longer happens — and an admin who then published
     successfully would learn to disbelieve the next one. The form's banner keeps
     the phrase, because there it is exactly what happens. */
  const title = `${items.length} ${items.length === 1 ? 'field needs' : 'fields need'} attention${
    (opts && opts.blocking === false) ? '' : ' before publishing'}`;
  return `
    <div class="sds-alert sds-alert--error" role="alert" id="cbAlert">
      <span class="sds-alert__icon">${ICONS.errorFill}</span>
      <div class="sds-alert__body">
        <p class="sds-alert__title">${title}</p>
        <ul class="sds-alert__list">
          ${shown.map(it => `
            <li><button class="sds-alert__link" type="button" data-cb-errgoto="${esc(it.key)}"
                        >${esc(it.label)} — ${esc(it.message)}${
                          it.otherTab ? ' <span class="sds-alert__where">on Content</span>' : ''
                        }</button></li>`).join('')}
        </ul>
        ${many ? `<button class="sds-alert__more" type="button" data-cb-act="err-more">${
          state.errAlertExpanded ? 'Show less' : `Show ${items.length - ALERT_PEEK} more`}</button>` : ''}
      </div>
      <button class="sds-alert__close" type="button" data-cb-act="err-dismiss"
              aria-label="Dismiss">${ICONS.close}</button>
    </div>`;
}

/**
 * `GLB-18` · SDS Alert, INFO-BLUE variant — the course's objects that the library
 * has moved past (owner call 2026-11-25: *"If there any new versions available,
 * have a blue info alert banner here to say 1 new version available with a list
 * of the LO name to redirect it to that LO, similar to how we do in error
 * pattern handling"*).
 *
 * 🚩 THE ERROR ALERT'S SHAPE, THE OBJECT PANE'S COLOUR. A title that counts, a
 * bulleted list of `__link` rows that each go to the thing (`errorAlertHtml`'s
 * `[data-cb-errgoto]`), and the same peek-five-then-Show-more — but blue, with
 * the up-arrow glyph, because this is the object pane's *the library has moved
 * on* banner (`versionAlertHtml` in `DOM-78`) summarised one level up: nothing
 * is wrong, and the update itself is still taken inside each object.
 *
 * Same predicate as the rail's blue mark (`placementIsBehind`), so the list and
 * the marks cannot disagree. No dismiss: it goes when the last pin is updated.
 */
function versionUpdatesAlertHtml() {
  /* Built here, not as a const beside the function: `VER_GLYPH` is declared
     ~4000 lines further down, and a top-level read of it here is a TDZ error. */
  const VER_GLYPH_16 = VER_GLYPH.replace('width="14" height="14"', 'width="16" height="16"');
  const seen = new Set();
  const behind = allObjects().filter(o => {
    const id = o.ref || o.id;
    if (seen.has(id) || !placementIsBehind(o)) { return false; }
    seen.add(id);
    return true;
  });
  if (!behind.length) { return ''; }
  const n = behind.length;
  const many = n > ALERT_PEEK;
  const shown = state.verAlertExpanded ? behind : behind.slice(0, ALERT_PEEK);
  return `
    <div class="sds-alert sds-alert--infoBlue cb-ver-alert" role="status">
      <span class="sds-alert__icon">${VER_GLYPH_16}</span>
      <div class="sds-alert__body">
        <p class="sds-alert__title">${n} new version${n === 1 ? '' : 's'} available</p>
        <ul class="sds-alert__list">
          ${shown.map(o => {
            const id = o.ref || o.id;
            const rec = resolve(o) || {};
            return `<li><button class="sds-alert__link" type="button" data-cb-vergoto="${esc(id)}"
                    >${esc(rec.title || 'Untitled object')} <span class="sds-alert__where">v${
                      esc(String(effectiveVersion(o)))} → v${esc(String(libraryVersion(id)))}</span></button></li>`;
          }).join('')}
        </ul>
        ${many ? `<button class="sds-alert__more" type="button" data-cb-act="ver-more">${
          state.verAlertExpanded ? 'Show less' : `Show ${n - ALERT_PEEK} more`}</button>` : ''}
      </div>
      <!-- Update all (owner call 2026-12-15: "add a CTA on the right to update
           all"). GLB-18's __action slot, the one each object's own banner
           carries Update now in, so the pair read as one control at two
           scopes. -->
      <button class="cb-link-btn sds-alert__action" type="button"
              data-cb-act="ver-update-all">Update all</button>
    </div>`;
}

/* -----------------------------------------------------------------------------
   Re-rendering without losing the reader's place
   -----------------------------------------------------------------------------
   Every control here writes to `state` and re-renders its whole pane, because a
   change to one field can add, remove or re-tier another. Rewriting `innerHTML`
   costs two things the reader owns: the scroll position, and the focused control.
   Flipping a toggle two-thirds down Settings threw them back to the top.

   `scrollerSel` is re-queried after the write rather than held as a node, because
   in Settings the scroller (`.cb-settings-page`) is itself inside the rewritten
   subtree and the old node is detached by then. Pass `null` when the scroller is
   the host itself and therefore survives.
   -------------------------------------------------------------------------- */
/* 🚩 THE ANCHOR IS THE FOCUSED CONTROL, NOT THE SCROLL NUMBER (owner-reported
   2026-10-06: *"when i am trying to fill this data, the page scrolls
   automatically and does not stay in place"*).
   ---------------------------------------------------------------------------
   Restoring `scrollTop` cannot hold the reader's place on this page, and not
   because of a bug: fixing a settings field REMOVES its row from the banner at
   the top and its inline message under the label, so the content above the
   field is shorter after the repaint than before. Put the same number back and
   the field has still moved — it was 114px higher the moment the last digit
   landed, mid-typing.
   Chrome also adds its own correction across an `innerHTML` swap. Measured on
   this page: the only assignment was `rerender`'s own restore to 485, and the
   pane settled at 579. Chasing that number was the wrong question — what the
   reader is watching is the field under the caret, so that is what is held
   still, and whatever the browser did is absorbed by the same correction.

   `after` runs BETWEEN the write and the restore. The settings branch passes
   `syncSettingsErrors` + `bindSettingsScrollspy`, and the first of those is
   exactly what changes the banner's height — measuring before it ran would
   anchor to a layout that is about to move again. */
/* Wire every `GLB-46` the markup just put on screen. Separate from `rerender`
   so a caller that writes `innerHTML` itself can reach it too. */
function mountVideoPlayers(host) {
  if (!host || !window.LMSVideoPlayer) { return; }
  host.querySelectorAll('[data-lms-vid]').forEach(el => LMSVideoPlayer.mount(el));
}

function rerender(host, scrollerSel, html, after) {
  if (!host) { return; }
  const before = scrollerSel ? document.querySelector(scrollerSel) : host;
  const keepScroll = before ? before.scrollTop : 0;
  const keepFocus = focusedControlSelector(host);
  /* Where the caret's control was sitting in the viewport. Null when nothing in
     this host had focus — a repaint nobody is typing into, where the scroll
     number is the only thing there is to keep. */
  const anchorTop = keepFocus && document.activeElement
    ? document.activeElement.getBoundingClientRect().top : null;

  host.innerHTML = html;
  if (typeof after === 'function') { after(); }
  /* 🚩 `GLB-46` MOUNTS HERE, not in each branch that can draw a film (2026-11-02).
     `renderView` has a dozen early returns and the trailer tile is reachable
     from two of them; a mount per branch is the *rule applied at four of five
     call sites* this file keeps meeting. This is the one place a view's markup
     becomes DOM, the component's own `WeakMap` makes a second call on the same
     node a no-op, and a host with no video costs one `querySelectorAll`. */
  mountVideoPlayers(host);

  const scroller = scrollerSel ? document.querySelector(scrollerSel) : host;
  if (scroller && keepScroll) { scroller.scrollTop = keepScroll; }
  restoreFocus(host, keepFocus);

  if (scroller && anchorTop != null) {
    const el = host.querySelector(keepFocus);
    /* `getBoundingClientRect` forces the layout this reads, so the drift is
       measured against the finished page rather than a stale box. */
    const drift = el ? el.getBoundingClientRect().top - anchorTop : 0;
    if (drift) { scroller.scrollTop += drift; }
  }
}

/* Identity survives a re-render only through the `data-cb-*` key, never the node —
   the node is gone. Ordered most-specific first: a select trigger carries both
   `data-cb-select-trigger` and `data-cb-select`, and the trigger is what had focus. */
const FOCUS_KEYS = ['data-cb-toggle', 'data-cb-radio', 'data-cb-reset', 'data-cb-field',
                    'data-cb-select-trigger', 'data-cb-select', 'data-cb-subtab',
                    'data-cb-rte',
                    /* 🚩 `data-cb-secfield` JOINED THEM 2026-11-02, when the
                       section name became a required field — see the section
                       pane's input handler. It was absent for as long as that
                       pane never repainted while being typed into; the moment
                       emptying the name repaints to draw its error, a missing
                       entry here is focus landing nowhere mid-word. Unique
                       within the pane: the two values are `title` and
                       `description`, and the pane shows one section. */
                    'data-cb-secfield',
                    'data-cb-sec-title', 'data-cb-rte-target'];
/* The segment search is an id, not a data-key, so it is restored by id — see
   `restoreFocus`, which falls back to this list. */

function focusedControlSelector(host) {
  const el = document.activeElement;
  if (!el || !host || !host.contains(el)) { return null; }
  for (const key of FOCUS_KEYS) {
    const v = el.getAttribute(key);
    if (v != null) { return `[${key}="${CSS.escape(v)}"]`; }
  }
  return null;
}

function restoreFocus(host, sel) {
  if (!sel || !host) { return; }
  const el = host.querySelector(sel);
  if (!el) { return; }
  /* `preventScroll` is the whole point: focusing normally scrolls the control
     into view, which would undo the scroll restore immediately above. */
  el.focus({ preventScroll: true });
  /* A text field refocused mid-edit must not select-all — that turns the next
     keystroke into a replacement of everything already typed. */
  if (el.setSelectionRange && /^(text|number|search|url|tel)$/.test(el.type || '')) {
    const end = el.value.length;
    try { el.setSelectionRange(end, end); } catch (_) { /* number inputs refuse */ }
  }
}

/**
 * Which category the reader is in, from scroll position.
 *
 * Deliberately not `IntersectionObserver`: with seven sections of very different
 * heights, several are on screen at once and "intersecting" does not answer the
 * question. The topmost section whose heading has passed the container's top edge
 * does — it is the one you are reading.
 */
/**
 * Scroll the settings page to a section — instantly, by assignment.
 *
 * The target is measured from bounding rects, not `offsetTop`, so it does not
 * depend on which ancestor happens to be the offset parent; the 12-column grid put
 * another element between the section and the scroller.
 *
 * Not animated, and that is a decision rather than an omission. The platform's
 * smooth APIs (`scrollIntoView({behavior:'smooth'})`, `scrollTo({behavior})`, and
 * CSS `scroll-behavior`) are silently no-ops wherever scroll animation is
 * unavailable — the click then does *nothing*, which is far worse than not gliding.
 * A hand-written rAF tween has its own failure: rAF is throttled when the page is
 * not painting, so the scroll stalls part-way and the highlight settles on whatever
 * section it happened to stop at. An assignment always lands.
 */
/**
 * How much of the scroller's top edge the nav is sitting on.
 *
 * Zero in classic, where the nav is a column beside the form. In `CRS-03.V2` the
 * pills are a sticky bar ACROSS the top, so a section scrolled to `top: 0` lands
 * underneath them and loses its own heading — which is the one line that tells you
 * the click worked. Measured rather than hard-coded: the bar wraps to two rows at
 * narrow widths, and a constant would be wrong at exactly the widths where the
 * overlap is worst.
 */
function settingsNavOffset() {
  const nav = document.querySelector('.cb-settings-page .cb-vnav');
  if (!nav || getComputedStyle(nav).position !== 'sticky') { return 0; }
  /* The SIDE nav overlaps nothing — it is a column beside the form, sticky so it
     stays in view, and counting its height put the spy's line 200px into the
     scroller. Same fix as `GLB-26`'s `navOffset`, where this surfaced first. */
  if (!nav.classList.contains('cb-vnav--pills')) { return 0; }
  return Math.round(nav.getBoundingClientRect().height);
}

/**
 * Open the settings page on a category, or on the field inside one.
 *
 * Extracted from the `[data-cdt-setting-go]` handler when Skills and Competencies
 * became settings categories (owner call 2026-09-09) and the overview's two Add
 * buttons needed the same trip. One route, so a card added later cannot arrive by
 * a slightly different one.
 *
 * The target may be a CATEGORY (`certification`) or a FIELD (`difficultyLevel`).
 * A field is mapped to the category that holds it — without this
 * `difficultyLevel` matched no category, the tab was left untouched, and it only
 * appeared to work because Classification happens to be the default AND happens
 * to be where Difficulty lives. That is a coincidence, not a route.
 */
function goToSetting(key) {
  /* VISIBLE only. A hidden category renders no section, so scrolling to it would
     be scrolling to nothing and the panel would open on Classification with no
     explanation — worse than the link saying it cannot go there. */
  const cat = VISIBLE_SETTINGS_TABS.some(x => x.key === key) ? key : SETTING_FIELD_CAT[key];
  /* `openSidePanel` TOGGLES — a second press on an open panel closes it. Going
     to a setting is not a toggle, so an already-open panel is left open and only
     scrolled.

     This branched on the shell until 2026-09-28, because settings was a rail
     destination in V2 and a panel here, and the overview cards that route to it
     are the same component either way. One shell, one branch. */
  if (sidePanelKey !== 'settings') { openSidePanel('settings'); }
  /* SCROLL to the category rather than setting `state.settingsTab`.
     ---------------------------------------------------------------------------
     Setting the tab does not work and looks like it does: the settings scrollspy
     runs on bind, measures a page still at `scrollTop: 0`, reads Classification
     as the topmost section and writes that over whatever was set.

     Scrolling is the honest instruction anyway: the spy then reports the category
     from where the page actually is, so the pill and the content cannot
     disagree. */
  /* After the panel has rendered — in classic the section does not exist in the
     DOM until `openSidePanel` has painted it, so measuring in the same tick
     scrolls nothing. */
  requestAnimationFrame(() => {
    const secEl = cat ? document.getElementById(`set-${cat}`) : null;
    if (secEl) { scrollSettingsTo(secEl); }
    focusSettingField(cat, key);
  });
}

/* The field itself, if one was named — a category is long enough that landing on
   it is not the same as showing the right row. Scoped to the side panel, which is
   the only surface that shows settings now. */
function focusSettingField(cat, key) {
  if (cat && key !== cat) {
    const row = document.querySelector(`#cbSidePanel [data-cb-key="${key}"]`);
    if (row) {
      const ctl = row.querySelector('input, select, textarea, [contenteditable]');
      if (ctl) { ctl.focus({ preventScroll: true }); }
    }
  }
}

function scrollSettingsTo(sec) {
  const page = document.querySelector('.cb-settings-page');
  if (!page) { return; }
  /* 🚩 THE BOX THAT ACTUALLY SCROLLS (2026-10-05). This read `.cb-settings-page`,
     which was the scroller inside the side panel and is `overflow: visible` in
     the pane — so every pill click and every jump from the publish summary was
     setting `scrollTop` on an element with nothing to scroll, and moving
     nothing. Same correction `focusErrorField` and the scrollspy took. */
  const box = settingsScroller(page) || page;
  const from = box.scrollTop;
  const delta = sec.getBoundingClientRect().top - box.getBoundingClientRect().top
              - settingsNavOffset();
  /* Clamped: a target near the end must not ask for a scrollTop the container
     cannot reach, or the highlight lands on whatever the scroll actually stopped
     at instead of what was clicked. */
  box.scrollTop = Math.max(0, Math.min(from + delta, box.scrollHeight - box.clientHeight));
}

/**
 * The element that actually scrolls this page. In the side panel it is the page
 * itself (`overflow: auto`); in `CRS-03`'s pane the page is `overflow: visible`
 * and the PANE scrolls — see the note on `.cb-settings-page--pills`. Asked of the
 * DOM rather than branched on the host, so neither surface has to be named here
 * and a third would work without changing this.
 */
function settingsScroller(page) {
  if (!page) { return null; }
  let e = page;
  while (e && e !== document.body) {
    const oy = getComputedStyle(e).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && e.scrollHeight > e.clientHeight) { return e; }
    e = e.parentElement;
  }
  return page;
}

function bindSettingsScrollspy() {
  const page = document.querySelector('.cb-settings-page');
  const body = settingsScroller(page) || page;
  const col = document.getElementById('cbSections');
  const sections = [...document.querySelectorAll('.cb-set-section')];
  /* Nothing to highlight without a nav — the padding below still has to be set,
     so this bails AFTER that rather than before it. */
  if (!page || !body || !sections.length) { return; }

  /* Let the last section reach the top of the scroller.
     ------------------------------------------------------------------------
     Without this the final sections cannot be scrolled to at all: the page runs
     out of scroll while they are still halfway down, so their nav items can never
     highlight and clicking them lands somewhere short. That used to be patched by
     "if scrolled to the very end, highlight the last item" — which then stole the
     highlight from whatever you HAD navigated to, because at maximum scroll the
     end-of-scroll test is true no matter which item you clicked.

     Padding the end fixes the cause instead: every section can now reach the top,
     so the plain topmost-past-the-edge rule is correct everywhere and the special
     case is gone. Only the shortfall, so no more blank space than needed — plus a
     little, because landing the last section exactly ON the 24px tolerance leaves
     its highlight one rounding pixel from failing. */
  if (col) {
    const last = sections[sections.length - 1];
    const shortfall = body.clientHeight - last.offsetHeight - settingsNavOffset() - 8;
    col.style.paddingBottom = `${Math.max(0, Math.round(shortfall))}px`;
  }

  const sync = () => {
    /* The same offset the click applies, or the two disagree: land a section just
       under the sticky bar and a spy measuring from the scroller's own top edge
       still reads the section ABOVE it as current. */
    const top = body.getBoundingClientRect().top + settingsNavOffset() + 24;
    let current = sections[0];
    sections.forEach(sec => { if (sec.getBoundingClientRect().top <= top) { current = sec; } });
    const key = current.id.replace('set-', '');
    if (key === state.settingsTab) { return; }
    state.settingsTab = key;
    page.querySelectorAll('[data-cb-subtab]').forEach(b => {
      const on = b.dataset.cbSubtab === key;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-current', String(on));
    });
  };

  /* 🚩 THE OLD LISTENER COMES OFF FIRST (owner-reported 2026-10-06: *"the browser
     hanged and did not publish successfully"*).
     -------------------------------------------------------------------------
     This used to bind to `.cb-settings-page`, which `rerender` REPLACES on every
     repaint — so each old listener died with the node that carried it and the
     leak could not happen. Moving the scroller to `#cbPaneBody` (2026-10-05, so
     the pills could stick) kept the bind and lost the cleanup: the pane is never
     replaced, so every repaint added another `scroll` handler to the same
     element. Typing in a settings field repaints whenever the error set changes,
     so a few minutes of editing left dozens of them, each walking every section
     with `getBoundingClientRect()` on every scroll frame — which is the hang.

     Kept on the module rather than on the element: `removeEventListener` needs
     the SAME function reference, and a fresh closure over `sections` is created
     on every call. */
  if (spyBound) { spyBound.el.removeEventListener('scroll', spyBound.fn); }
  body.addEventListener('scroll', sync, { passive: true });
  spyBound = { el: body, fn: sync };
  sync();
}

/* The scrollspy's live `scroll` binding — see the note at the end of
   `bindSettingsScrollspy`. One at a time, always. */
let spyBound = null;


/* =============================================================================
   Skills and competencies
   -----------------------------------------------------------------------------
   TWO taxonomies, one control. Skills come from `_skills.seed.js` (technical and
   regulatory capability, exported from the HCM taxonomy); competencies from
   `_competencies.seed.js` (behavioural and managerial). Both are searched and
   added the same way, and both render as `DOM-127` proficiency cards, because the
   thing an admin does after adding either is identical: say which level of it
   this course develops.

   Tags are NOT part of this and were moved back out (owner call 2026-09-02).
   A tag is catalogue search, never writes to a profile, has no taxonomy behind it
   and no proficiency to set — it belongs with Category in Classification, which
   is where it now lives.
   ============================================================================= */

/** @param {'skill'|'competency'} kind */
function profTaxonomy(kind) {
  return (kind === 'competency'
    ? window.LMS_COMPETENCY_TAXONOMY
    : window.LMS_SKILL_TAXONOMY) || [];
}

const profList = kind => (kind === 'competency' ? state.competencies : state.skills);

const PROF_COPY = {
  skill: {
    label: 'Skills',
    placeholder: 'Search the skill taxonomy…',
    /* Split in two for `DOM-132` (owner call 2026-09-02): the illustrated empty
       state has a title and a body line, where this used to be one sentence in a
       bare `<p>`. The title is the state, the body is the way out — which is the
       split the Figma frame makes and the reason it reads at a glance. */
    emptyTitle: 'No skills yet',
    emptySub: 'Search above to add the ones this course develops.',
    info: 'From the HCM taxonomy — there is no free-text skill anywhere in this product. Skills also roll up automatically from whatever content the course contains.',
  },
  competency: {
    label: 'Competencies',
    placeholder: 'Search the competency framework…',
    emptyTitle: 'No competencies yet',
    emptySub: 'Search above to add the ones this course develops.',
    info: 'Behavioural and managerial capability, from the competency framework. Held separately from skills because the two are assessed differently and roll up differently.',
  },
};

/**
 * The cards, the search box and — for skills only — the AI suggestions.
 *
 * No AI box for competencies: `aiSkillSuggestions()` reads the course's content
 * to guess at skills, and nothing in a video's title suggests Ethical Judgement.
 * An empty suggestion panel would be a feature that looks broken.
 */
/**
 * @param {'skill'|'competency'} kind
 * @param {{empty?: boolean}} [opts] `empty: false` drops the illustrated empty
 *   state. The classic settings pair passes it (owner call 2026-09-09): there the
 *   block is a FIELD, and `DOM-132`'s 122px illustration inside a field — twice
 *   over, once per taxonomy — is bigger than the control it is explaining. On
 *   `CRS-03.V2`'s Skills and competencies destination the block is the whole page,
 *   which is what that empty state is for, so it keeps it.
 */
function profBlockHtml(kind, opts) {
  const showEmpty = !opts || opts.empty !== false;
  const items = profList(kind);
  const copy = PROF_COPY[kind];
  const taken = new Set(items.map(x => x.id));
  const anyLeft = profTaxonomy(kind).some(x => !taken.has(x.id));

  return `
    <div class="cb-prof" data-prof-kind="${esc(kind)}">
      <div class="cb-prof__addrow">
      <div class="cb-typeahead">
        <input class="sds-input" type="text" autocomplete="off" role="combobox"
               id="cbProf-${esc(kind)}" data-prof-search="${esc(kind)}"
               aria-expanded="false" aria-controls="cbProfList-${esc(kind)}"
               placeholder="${esc(anyLeft ? copy.placeholder : 'Everything is already added')}"
               ${anyLeft ? '' : 'disabled'}>
        <div class="lo-add-menu cb-typeahead__menu" id="cbProfList-${esc(kind)}" hidden></div>
      </div>
      ${/* 🚩 AUTOFILL (owner call 2026-12-15: *"add a tertiary CTA with AI icon
           to say Get recommendations to automatically fetch skills and
           proficiencies based on the name and descriptions and add them to this
           skills list. write a better copy for the CTA name"*). *Autofill
           skills*, not *Get recommendations*: it ADDS them, with a level each,
           where a recommendation would wait to be accepted — that is what the
           suggestion pills below already do. Verb + object, 15 characters. A LINK button in `text-link-default`, icon
           included (owner call, same day: *"use blue link color"*).
           Same keyword stand-in as the pills (§12.3), §12.326. */''}
      ${/* And for competencies (owner call, same day: *"add for competencies as
           well"*) — *Autofill competencies*, the same act on the other list. */''}
      <button class="cf-btn--link cb-prof__autofill" type="button"
              data-cb-autofill="${esc(kind)}"${anyLeft ? '' : ' disabled'}>${ICONS.sparkle}Autofill ${
              kind === 'competency' ? 'competencies' : 'skills'}</button>
      </div>

      ${/* Suggestions sit ABOVE the list (owner call): they are part of adding,
            which happens at the top of this block, and below the cards they were
            separated from the search box by everything already added — a
            suggestion is only useful while you are still choosing. */''}
      ${/* 🚩 HIDDEN FOR NOW (owner call 2026-12-15: *"hide this for now"*),
           behind `SHOW_AI_SKILL_PILLS` — kept, not removed, so flipping the
           switch brings it back. *Autofill* above is the AI route meanwhile. */''}
      ${kind === 'skill' && SHOW_AI_SKILL_PILLS ? aiBox('AI Suggested Skills', aiSkillSuggestions(), 'skill') : ''}

      ${items.length
        ? `<div class="cb-prof__cards">
            ${items.map((x, i) => LMSProficiencyCard.html({
              kind, index: i, name: x.name, level: x.level, hint: x.description,
              /* Added by *Autofill* or an AI pill (2026-12-15) — §12.326. */
              ai: x.source === 'ai',
            })).join('')}
          </div>`
        : (showEmpty ? LMSEmptyState.html({
            illus: 'box',
            mod: 'fill',
            title: copy.emptyTitle,
            body: esc(copy.emptySub),
          }) : '')}
    </div>`;
}

/** Classification's tags field — what used to sit beside skills. */
function tagsBlockHtml() {
  return `
    <div class="cb-stack">
      ${field('Linked Tags / Topics', 'topics', topicsHtml(), {
        info: 'Words that help learners find this course in the catalog. Type anything you like — unlike skills, tags are free text and they never write anything to an employee profile.' })}
      ${aiBox('AI Suggested Topics', aiTopicSuggestions(), 'topic')}
    </div>`;
}

/* NO SETTINGS RENDERER FOR EITHER TAXONOMY (owner call 2026-09-28). `setSkills`,
   `setCompetencies` and `skillsAndCompetenciesHtml` all lived here and all
   rendered the same two `profBlockHtml` calls into the settings page; the
   `skills` destination renders them now, once, through the same block. Kept as a
   note rather than deleted silently because three functions disappearing from
   the middle of the settings renderers is otherwise a gap with no reason in it —
   see `SETTINGS_TABS` for the call. */

/** Rows 1–10. */
function setClassification() {
  const derived = derivedCourseType();
  const src = derivedSource();
  return `
    ${/* NO `Identification` HEADING (owner call 2026-09-29: *"remove this
         header"*), by the rule the `Duration and access` removal minutes earlier
         established: a group heading at the TOP of a section marks no change of
         subject, because there is nothing above it to change from — the section
         title *Classification* is one line up.

         Classification now has no group headings at all, which is the honest end
         of this week's consolidation: `Derived` went on 09-28, `Tags and topics`
         and this one on 09-29, and what is left is one flat list of the facts
         that identify a course. A heading would only come back if a genuinely
         different subject joined it. */''}
    ${/* 🚩 LOCKED ONCE THE COURSE HAS BEEN LIVE (owner call 2026-10-26:
         *"course code will not be editable after first time publish"*).
         -----------------------------------------------------------------
         The field's own hint has asked for this since it was written — *try
         not to change it once the course is live* — and a hint is the weakest
         form a rule can take: it explains the consequence to the one admin who
         reads it and does nothing about the one who does not. The consequence
         is real and outside this product: the code is what reports and
         integrations join on, so renaming it after launch silently splits a
         course's history in somebody else's system.

         🚩 IT IS A FIELD THAT BECOMES READ-ONLY, NOT A FIELD THAT IS DISABLED.
         The no-disabled-buttons rule is about CONTROLS that refuse without
         saying why; this is the opposite shape — the control is gone and the
         VALUE is stated, with the padlock the three derived facts in this same
         section already wear and a tooltip that gives the reason. There is
         nothing to press and nothing to be refused by.

         🚩 *EVER LIVE*, NOT *CURRENTLY PUBLISHED* — see `everLive`. A course
         taken down to Unpublished has already been reported on under this
         code, and unlocking it there would be the rule reopening exactly where
         it matters most. */''}
    ${everLive()
      ? readonly('Course Code', state.code || '—',
          'Generated from the course name when you first save it, and unique to this course. '
            + 'Reports and integrations use it, so it is fixed once the course has been published.')
      : field('Course Code', 'code', `
      <input class="sds-input" id="cbCode" type="text" value="${esc(state.code)}"
             placeholder="e.g. CRS-AML-01" data-cb-field="code">`,
      { info: 'Generated from the course name when you first save it, and unique to this course. Reports and integrations use it, so try not to change it once the course is live.' })}

    ${/* SPACE WAS HERE, above Category (owner call 2026-09-09), until
         2026-12-15 — it is on the overview form under Course Name now. See the
         note there. */''}

    ${/* 🚩 The `*` is back with the check (2026-10-05). A form that marks a field
         required and does not enforce it — or enforces one it has not marked — is
         the same broken promise in two directions; `validate` and this flag move
         together or not at all. */''}
    ${field('Category', 'folderId', folderSelectHtml(), {
      required: true,
      info: 'Where this course is filed. Categories come from the shared list and can nest up to five levels deep. Question Bank categories are a separate list.' })}

    ${field('Difficulty Level', 'difficultyLevel',
      select('difficultyLevel', DIFFICULTY, state.difficultyLevel, 'Not set'),
      { info: 'How demanding this course is. The levels come from your global settings, and are not the same scale as the proficiency levels on skills.' })}

    ${/* PROVIDER (owner call 2026-09-29: *"move providers to identification as
         well"*). Whose course this is — the same question Course Code and Space
         answer in their own way. It sat under *Commercial* beside Cost, which
         read it as part of what a course costs rather than part of what it is.

         🚩 AFTER DIFFICULTY LEVEL, not after the derived fields (owner call
         2026-10-13: *"keep the provider after difficulty level"*). It had been
         last since 09-29 on the reasoning that Course Type and Version are READ
         and this is TYPED, so placing it above them would strand one editable
         field under two locked ones — and that reasoning is what now moves it.
         Source joined the locked group on 2026-10-13, making it THREE, and
         Provider underneath them was itself the stranded field the note was
         worried about: one input at the bottom of a run of padlocks, which reads
         as part of the derived block until you try to click it.

         The section now runs everything an admin SETS (Code, Space, Category,
         Difficulty, Provider) before everything the record STATES (Course Type,
         Source, Version). 🚩 That is a READING ORDER, not two visual blocks: the
         two-column grid pairs whatever is adjacent in source, so Provider lands
         beside Course Type and the three locked fields make an L rather than a
         band. Good enough, and deliberately not fixed with a `--wide` or a
         `--newrow` — forcing the break would spend a whole row of air to draw a
         boundary the padlock already draws on each field. If the two groups ever
         need to be visibly separate, that is a heading, which §2026-09-29 took
         off this section on purpose. */''}
    ${/* A DROPDOWN, NOT A TEXT BOX (owner call 2026-09-30: *"provider should be a
         dropdown similar to how it is in LO settings"*) — `GLB-23` with the
         create row, which is exactly what `DOM-78` draws for the same field.
         -------------------------------------------------------------------
         Typed free, this field produced a different spelling of one partner per
         course: *Skillsoft*, *SkillSoft*, *skillsoft*. The list is DERIVED from
         what the library already names — the same way `DOM-78` and `DOM-145`
         build theirs, no seed of its own and nothing invented — so it can only
         offer parties the tenant actually deals with, and **Add provider**
         covers the first course from a new one. */''}
    ${field('Provider', 'provider',
      LMSDropdown.html({
        value: state.provider || '',
        placeholder: 'No provider',
        options: courseProviders().map(n => ({ value: n, label: n })),
        /* `data-cb-field` so the generic field handler writes it — the hidden
           input reports on a bubbling `change` and reads exactly like the text
           box it replaced. */
        attrs: 'data-cb-field="provider"',
        ariaLabel: 'Provider',
        create: {
          label: 'Add provider',
          placeholder: 'Provider name',
          /* Providers have no records of their own, so the name is both halves
             of the pair `GLB-23` expects back. */
          run: name => ({ id: name, name }),
        },
      }),
      { info: 'Who this course came from, if it was not built in-house.' })}

    ${/* NO `Derived` SECTION ANY MORE (owner call 2026-09-28: *"move this and
         version to the identification section"*). Course Type and Version sat
         under a heading whose only claim was "these two are computed" — which the
         padlock on each row already says, on every read-only field in this form,
         including ones that were never under it. A heading that groups by HOW a
         value is produced rather than by what it is about is a heading an admin
         has to translate: they came here to identify the course, and its type and
         its version are two of the facts that identify it. Last in the group
         because they are the two you read rather than set. */''}
    ${readonly('Course Type', derived.label,
      'Worked out from what is in the course. Self-paced items only make it e-learning, instructor-led sessions only make it ILT, and a mix makes it blended.')}

    ${/* SOURCE (owner call 2026-10-13). Beside Course Type, because they are the
         same kind of fact read the same way: both are DERIVED from the outline,
         both are locked, and both answer *what is this course made of* — one by
         how it is delivered, the other by where it comes from. Putting it
         anywhere else in this section would separate the two readings of one
         thing. See `derivedSource` for what decides it. */''}
    ${readonly('Source', src.label,
      'Whether this course depends on anything hosted outside your tenant. Worked out from its content: any item pulled in from somewhere else makes the whole course an external integration, because one is enough for a licence or a link to be somebody else\u2019s to break.',
      /* The COUNT, as the readonly action slot — a course reading *External
         integration* with twelve items raises exactly one question, which is
         *which of them*, and the number is the cheapest honest half of that
         answer. Not a link: there is nowhere to send them that filters the
         outline by hosting, and a link that lands on the unfiltered list is
         worse than a number. */
      src.external
        ? `<span class="cb-readonly__note">${src.external} item${src.external === 1 ? '' : 's'} hosted elsewhere</span>`
        : '')}
    ${/* SEE VERSIONS (owner call 2026-09-28). The number on its own says where the
         course is and not how it got there, and the history was reachable only
         from the record kebab — a menu an admin reading the settings page is not
         in. The link opens `GLB-14` OVER this panel and hands it a way back, so
         this is a step into the history rather than a departure from settings.

         NOT AT v1 (owner call 2026-09-29: *"if it is v1 there there will no see
         versions button"*). A first version has no history to compare itself
         against — the panel would open on a single row saying the course has only
         ever been saved once, which the `v1` beside the link already says in two
         characters. The condition is the NUMBER PRINTED NEXT TO IT, deliberately:
         the link appears exactly when that number is greater than one, so the
         reader can see for themselves why it is there or not. */''}
    ${readonly('Version', `v${state.versionNo}`,
      'Goes up every time you change the course content. Learners stay on the version they started until they enrol again.',
      state.versionNo > 1
        ? '<button class="cb-readonly__link" type="button" data-cb-versions>See versions</button>'
        : '')}

    ${/* NO `Status` ROW (owner call 2026-09-28: *"remove this since we are showing
         the status outside"*). It is a `.course-table__status` badge beside the
         course name in `GLB-15`'s breadcrumb now — on screen from every
         destination, where this printed it on one section of one panel you had to
         open. One statement of the record's state, in the place the record is
         named. `state.status` is unchanged; only this reading of it is gone. */''}



    ${/* NO TAGS FIELD (owner call 2026-09-30: *"remove tags from here"*).
         -------------------------------------------------------------------
         They were moved INTO this section on 2026-09-29 — *"move tags also into
         identification section without separate header"* — and off the page
         entirely a day later. What both calls have in common is that a tag was
         never load-bearing here: it is catalogue search text, it has no framework
         behind it, no proficiency, and it writes nothing to a profile (§11, and
         the reason tags and skills are two different words in this product).
         Classification is now the facts that say what the record IS.

         🚩 `state.topics` HAS NO EDITOR. It is still on the record, still loaded,
         still saved, and `CRS-04` still renders it — so a course with tags shows
         them to a learner and nobody can change them. The twelfth field in this
         position; see §12.131, which asks for one sweep rather than a thirteenth
         entry. The AI suggestion box went with the field, and `aiTopicSuggestions`
         has no caller now. */''}`;
}

/* Rows 11–14 */
function setLanguage() {
  const chosen = state.availableLanguages || [];
  const rest = LANGUAGES.filter(l => !chosen.includes(l));
  /* One available language IS the default — the spec is explicit, and offering a
     one-item dropdown would be asking a question with one answer. Several, and
     the author picks. None, and there is nothing to pick from yet. */
  const single = chosen.length === 1;
  const options = (single ? chosen : chosen).map(l => [l, l]);

  /* No group heading. The section is already titled Language by `SETTINGS_TABS`,
     and every other section's inner headings name a group WITHIN it — Identification
     and Derived under Classification — so "Language / Language" read as a missing
     subtitle rather than a hierarchy. */
  return `
    ${field('Available languages', 'availableLanguages', `
      <div class="cb-chips">
        ${chosen.map(l => `
          <span class="sds-pill cb-chip">${esc(l)}
            <button class="lap-skill-x" type="button" data-cb-lang-remove="${esc(l)}"
                    aria-label="Remove ${esc(l)}">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
          </span>`).join('')}
      </div>
      ${rest.length ? langAddHtml(rest) : `<p class="cb-field__hint">Every language is already listed.</p>`}`,
      { info: 'The languages this course is actually available in. Add one for each version of the content you have — nothing is detected automatically from the files you upload.' })}

    ${field('Default language', 'defaultLanguage',
      chosen.length
        ? (single
            ? `<p class="cb-readonly">${esc(chosen[0])} <span class="cb-readonly__note">the only available language</span></p>`
            : select('defaultLanguage', options, state.defaultLanguage))
        : `<p class="cb-readonly"><span class="cb-readonly__note">Add an available language to set a default.</span></p>`,
      { info: 'What a learner sees when the course has nothing in their own language. They always get their own where it exists, and this one where it does not.' })}`;
}

/** The picker that adds one language to the available list. */
function langAddHtml(rest) {
  return `
    <div class="folder-filter cb-select" data-cb-select="langAdd">
      <button class="folder-filter__trigger" type="button" data-cb-select-trigger="langAdd"
              aria-expanded="false" aria-haspopup="listbox">
        <span class="folder-filter__value"><span class="folder-filter__label is-placeholder">Add a language</span></span>
        <span class="folder-filter__chevron">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 6l4 4 4-4" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </span>
      </button>
      <div class="folder-filter__list" role="listbox" data-cb-select-list="langAdd" hidden>
        ${rest.map(l => `
          <button class="folder-filter__option" type="button" data-cb-lang-add="${esc(l)}">
            <span class="folder-filter__option-name">${esc(l)}</span></button>`).join('')}
      </div>
    </div>`;
}

/**
 * What the Course Validity field says under itself.
 *
 * Three different sentences, because the field is in three different situations
 * and one generic line would be wrong in two of them:
 *
 *   · a course MIGRATED off the old days field, which is the only case where the
 *     form has to admit it lost something. The old number is still on the record
 *     and is printed, so the admin can set the window FROM it rather than from
 *     memory — *was 365 days of access* is the whole of what they need to know,
 *     and inventing a start date for them (see `migrateSettings`) would have
 *     hidden the one decision only they can make.
 *   · an OPEN window — the end is empty, so say what that means. It is the
 *     answer §12.174 was about, and an answer nobody can see is not one.
 *   · everything else — what the optional half is for, once.
 */
function validityHint() {
  if (state.courseValidityDays != null && !state.courseValidityFrom) {
    return `This course used to expire ${state.courseValidityDays} days after each learner enrolled. `
         + 'That is not a date, so it could not be converted — set the window this course should actually be open for.';
  }
  if (state.courseValidityFrom && !state.courseValidityTo) {
    return 'No end date — this course never expires.';
  }
  return 'Leave the end date empty if it never expires.';
}

/* Rows 15–17, 19–20 */
function setDuration() {
  return `
    ${/* NO `Duration and access` HEADING (owner call 2026-09-29: *"remove this
         header"*). It was the FIRST group inside a section already called
         *Duration & Validity*, so it said the section's own name again one line
         below it, in a smaller weight — the reader had not gone anywhere between
         the two. A group heading earns its place by marking a CHANGE of subject
         partway down; the one at the top of a section cannot, because there is
         nothing above it to change from. *Commercial* below still does. */''}
    ${/* *ESTIMATED* TRAINING DURATION (owner call 2026-10-13). One word, and it
         is the one the field was missing: this number is TYPED, not counted —
         its own info dot has said *you set it here rather than it being counted
         up* since the field was built — and *Training Duration* beside a course
         whose items carry real durations reads as the sum of them. It is not the
         sum; it is the author's estimate of how long a learner will take, which
         includes the reading, the thinking and the second attempt that no item
         duration knows about. Compliance and CPD reports quote this figure, so
         the label saying out loud that it is an estimate is worth the width. */''}
    ${field('Estimated Training Duration', 'durationMinutes', `
      <span class="cb-suffix">
        <input class="sds-input cb-input--narrow" id="cbDuration" type="number" min="0"
               value="${state.durationMinutes == null ? '' : state.durationMinutes}"
               data-cb-field="durationMinutes" placeholder="—">
        <span>minutes</span>
      </span>`,
      { required: true,
        info: 'How long this course takes, in minutes. You set it here rather than it being counted up, and it is what CPD and compliance reports use — so give a figure you would stand behind.' })}

    ${/* COURSE CREDITS, BESIDE THE DURATION (owner call 2026-10-13). Two facts
         about how much this course is WORTH, and the grid's right-hand cell on
         that row was empty — so this both answers the question the duration
         raises (*and what does a learner get for those 95 minutes?*) and tidies
         the hole. Optional, as asked: most courses carry no formal credit, and
         a `*` on a field that is blank on nine courses in ten is an asterisk
         nobody believes. See `state.credits` for why it is typed and not
         summed. */''}
    ${field('Course Credits', 'credits', `
      <span class="cb-suffix">
        <input class="sds-input cb-input--narrow" id="cbCredits" type="number" min="0" step="0.5"
               value="${state.credits == null ? '' : state.credits}"
               data-cb-field="credits" placeholder="—">
        <span>credits</span>
      </span>`,
      { info: 'Formal CPD or CEU credits a learner earns for completing this course. Leave it empty if the course carries none. You set it here rather than it being added up from the items — a credit is awarded for the course as a whole, by whoever accredited it.' })}

    ${/* A DATE WINDOW, NOT A NUMBER OF DAYS (owner call 2026-10-13: *"Course
         Validity to have date range picker"*, confirmed as an ABSOLUTE window
         replacing the days).
         -------------------------------------------------------------------
         It was *N days of access*, counted from each learner's own enrolment —
         so the course had as many expiry dates as it had enrolments, and not one
         of them could be read off the record. An admin running a licence term, a
         policy year or a campaign is asking a question about the CALENDAR, and
         the field could not answer it.

         🚩 AND IT CLOSES §12.174. The days field was made required on 2026-10-05
         and the *leave it empty for unlimited* sentence had to go with the
         asterisk, which left no way to say a course never expires. A pair of
         dates can carry both answers without contradicting itself: the FROM is
         required, so the course always has a start; the TO is optional, and
         empty means it never closes. The flag that could not be resolved as one
         box resolves as two, because they are two different questions. */''}
    ${field('Course Validity', 'courseValidityFrom',
      LMSSettingsFields.dateRange(
        ['courseValidityFrom', 'courseValidityTo'],
        [state.courseValidityFrom, state.courseValidityTo],
        { openEnded: true, min: state.courseValidityFrom || '' }),
      { required: true, wide: true,
        /* The hint carries what the asterisk cannot: that only HALF of this
           field is required. A `*` on a pair says *answer this*, and without the
           sentence an admin reads it as both. */
        hint: validityHint(),
        info: 'The dates this course is open. The same dates for everyone, unlike Enrolment Validity, which is counted from each learner\u2019s own enrolment. Leave the end date empty if it never expires.' })}

    ${field('Enrolment Validity', 'enrollmentValidityDays', `
      <span class="cb-suffix">
        <input class="sds-input cb-input--narrow" id="cbEnrolValidity" type="number" min="0"
               value="${state.enrollmentValidityDays == null ? '' : state.enrollmentValidityDays}"
               data-cb-field="enrollmentValidityDays" placeholder="—">
        <span>days to finish</span>
      </span>`,
      { required: true,
        /* Same change, same reason — see Course Validity above. */
        info: 'How long after enrolling a learner has to finish, in days. Different from Course Validity, which is about how long they can still open it.' })}

    ${/* Under Duration and access, with the two validity fields: all three answer
          "for how long can this be opened". Course Validity and Enrolment Validity
          bound access by TIME; this one bounds it by the learner's own progress.
          ITS OWN ROW, STILL HALF WIDTH (owner calls 2026-09-30: *"move this to
          below enrolment validity"*, then *"use the half width like other toggle
          settings"*). It was last in source order already — what put it in the
          wrong place was the two-column grid, which laid the four fields out as
          Duration | Course Validity over Enrolment Validity | Access after
          completion. So it sat BESIDE Enrolment Validity and directly UNDER
          Course Validity, which is the one relationship it does not have.
          🚩 The first fix spanned both columns, which solved the row and broke
          something else: a toggle row puts its switch at its own right edge, so
          at full width the switch flew out to the far side of the form, a whole
          column from the words it belongs to. `newRow` moves it to column one of
          the next row and leaves the width alone. */''}
    ${toggle('accessRetention', 'Access after completion', '', state.accessRetention,
      'On, learners can still open the material after they have finished the course. Off, it closes to them once they complete it.',
      true)}

    ${/* NO `Commercial` GROUP (owner call 2026-09-29: *"remove this section"*).
         It had held Cost and Provider on the reading that both are about buying
         the course from someone. Provider left for Identification minutes earlier
         in the same pass — it answers WHOSE course this is, a fact about the
         record — which left Cost alone under a heading, and the heading and the
         field went together.

         🚩 `state.cost` AND `state.currency` NOW HAVE NO EDITOR. Both are still on
         the record, still saved, still read back by anything that wants them —
         and nothing in `CRS-03` can change them, so a seeded cost is frozen at
         whatever the seed says. This is the same shape as §12.119 (`outcomes`) and
         it is recorded as §12.126 rather than left to be rediscovered. The field
         itself was doing very little — its own info dot said the number *does not
         reach cost centres or finance reporting* — but "does little" and "cannot
         be set at all" are different states and the record should not quietly sit
         in the second. `CURRENCIES` stays declared for the same reason: it is the
         list that would come back with the field. */''}`;
}

/* Rows 22–26 */
/* =============================================================================
   Enrolment and approvals — TWO settings (owner call 2026-09-29)
   -----------------------------------------------------------------------------
   *"Enrollment section will have only 2 settings: 1. Requires Enrollment
   Approval … 2. Prerequisite Courses: all of them must be completed first (AND
   only)"*.

   🚩 FOUR FIELDS LEFT THIS SECTION AND HAVE NO EDITOR ANYWHERE — `selfEnroll`,
   `mandatoryAssignment`, `catalogVisibility` and `completionApprovals` (CSV rows
   22, 23, 24 and 26). They are still on the record and still saved; nothing in
   `CRS-03` can change them. Recorded as §12.127, the same shape as §12.126
   (`cost`) and §12.119 (`outcomes`) — three in two days, which is itself the
   finding.
   ========================================================================== */
function setEnrollment() {
  return `
    ${/* ONE QUESTION PER CONTROL. This was a single `Enrolment Approvals` select
         where `'none'` meant *no approval* and every other value meant *yes, by
         this chain* — so an admin turning approvals off and an admin choosing
         who approves were making the same gesture on the same control, and the
         chain they had picked vanished the moment they said no. The toggle owns
         whether, the select owns who, and the select is only on screen when the
         answer to whether is yes. */''}
    ${/* `group()`, so the chain stacks UNDER its toggle (owner call 2026-09-30:
         *"show this field below its setting like we do it for certificate
         selection"*).
         ---------------------------------------------------------------------
         The two were separate grid children, so the select took the next free
         cell — the right-hand column, BESIDE the toggle that reveals it. A
         dependant sitting level with its trigger reads as a second, unrelated
         setting, which is precisely what `.cb-group` exists to prevent: one grid
         cell for a control plus whatever it reveals, and the revealed field
         indented against a left rule so it is visibly the toggle's.
         Certification has done this since it was built — `setCertification`
         wraps its template and validity the same way. This section simply never
         did, and the miss was invisible until the toggle was on. */''}
    ${group(
      toggle('enrollmentApprovalRequired', 'Requires enrolment approval', '', state.enrollmentApprovalRequired,
        'Learners cannot start the course until someone approves their enrolment. Off, anyone it is assigned or available to can begin straight away.'),
      state.enrollmentApprovalRequired ? field('Approval chain', 'enrollmentApprovals',
        select('enrollmentApprovals', APPROVAL_CHAINS, state.enrollmentApprovals),
        { tier: 'enrollmentApprovals',
          info: 'Chains are set up globally. Choosing a different one here overrides the global chain for this course alone — and later changes to the global chain will no longer reach it.' }) : '')}

    ${prerequisiteFieldHtml()}`;
}

/**
 * The prerequisite courses field.
 *
 * AND ONLY, and the copy says so rather than offering a rule nobody asked for:
 * the owner specified *"all of them must be completed first (AND only)"*, so
 * there is no any/all switch and no per-row operator. If an OR ever arrives it is
 * a new control, not a hidden mode of this one.
 *
 * Rows rather than chips (`.cb-chip`, which topics and languages use). A chip is
 * a short word you recognise at a glance; a course title is a sentence, and eight
 * of them wrapped into a chip field would be a paragraph with crosses in it. The
 * rows carry the same status badge `CRS-01` draws, because an admin about to
 * gate a course on another one needs to know whether that other one is even
 * published.
 */
function prerequisiteFieldHtml() {
  const ids = state.prerequisiteCourseIds || [];
  /* Read through the picker's own `courses()` — the same twenty-three-row walk
     the panel lists, so a title here and a title there cannot disagree. Falls
     back to the bare id for a course that has since been deleted, which is
     honest: something is gating this course and it is no longer in the
     catalogue. */
  const all = window.LMSAddToCourse ? LMSAddToCourse.courses() : [];
  const rows = ids.map(id => all.find(c => c.id === id) || { id, title: id, status: null });

  /* `[SDS: Button] --link` (owner call 2026-09-29: *"this should be sds link
     button"*). It was `.cb-link-btn`, a local class that predates the variant and
     duplicated it — the component carries the colour, the reset, the icon gap and
     the 32px height now, and this surface states nothing of its own. */
  const add = `<button class="cf-btn cf-btn--link cb-prereq__add" type="button" data-cb-prereq-add>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           stroke-width="1.9" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
      ${ids.length ? 'Add more courses' : 'Add courses'}
    </button>`;

  const list = rows.length ? `
    <ul class="cb-prereq">
      ${rows.map(c => {
        const meta = (window.LMSAddToCourse && LMSAddToCourse.STATUS_META[c.status]) || null;
        return `<li class="cb-prereq__row">
          <span class="cb-prereq__name">${esc(c.title)}</span>
          ${meta ? `<span class="course-table__status" data-tone="${meta.tone}">${esc(meta.label)}</span>` : ''}
          ${/* Remove lives ON the row, so the admin never opens the panel to take
               one off — the owner asked for exactly that. The panel is still the
               way to add, and it opens pre-ticked, so the two cannot disagree. */''}
          <button class="cb-prereq__x" type="button" data-cb-prereq-remove="${esc(c.id)}"
                  aria-label="Remove ${esc(c.title)}" data-tooltip="Remove">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </li>`;
      }).join('')}
    </ul>` : '';

  return field('Prerequisite courses', 'prerequisiteCourseIds',
    `${list}${add}`,
    { wide: true,
      info: 'Every one of these must be completed before a learner can enrol in this course. All of them, not any — there is no either/or.' });
}

/* The chains an admin can pick, once approval is required. `'none'` is NOT here:
   it was the old select's way of saying "no approval", which is the toggle's
   answer now, and leaving it would have been two controls able to disagree about
   the same fact. `APPROVALS` keeps it for anything still reading that list. */
const APPROVAL_CHAINS = APPROVALS.filter(([v]) => v !== 'none');

/* Rows 37, 40–44 */
function setNavigation() {
  return `
    ${/* No leading group heading — `setScoring`'s rule, applied across the page on
         2026-09-29: the section title above already says "Navigation &
         Completion", and two headings saying the same thing read as two groups. */''}
    ${/* ONE BELOW THE OTHER, and the radios ACROSS (owner call 2026-09-29: *"make
         these one below other. free navigation and sequencial radios can be side
         by side"*). The two fields had been the settings grid's two columns, so
         Navigation's radios ran down the left while Completion Rule sat alone on
         the right with a column of air beneath it — two unrelated questions made
         to look like a pair by the grid rather than by anything about them.

         Full width apiece, and Navigation's own two options take the row instead:
         a closed set of two, four words each, does not need a column of its own
         height to be read. */''}
    ${field('Navigation', 'sequencing',
      radioGroup('sequencing', SEQUENCING, state.sequencing, { inline: true }),
      { wide: true,
        info: 'Whether learners can move through the course in any order, or have to finish each item before the next one opens.' })}

    ${/* NO `Completion` HEADING either (owner call 2026-09-29: *"remove this
         header"*). It named the second half of a section already called
         *Navigation & Completion* — the title says both halves, so the heading
         was one of them said twice. What separates the two groups now is the
         space between them, which is what separates every other pair of groups
         on this page since the rules came off. */''}
    ${group(
      field('Completion Rule', 'completionRule',
        select('completionRule', COMPLETION, state.completionRule),
        { wide: true, tier: 'completionRule',
          /* 🚩 THE ONE PLACE THE 2026-10-13 MIGRATION SHOWS ITS WORKING. A
             course that was set to *Pass an assessment* or *Attend the ILT
             session* has been moved to *Complete all items* by
             `migrateSettings`, and a rule that changed itself between two
             openings of the same form is exactly the kind of thing that gets
             discovered by a learner. Said here, on the field, until the next
             save — not as a toast, which is gone before the admin has found the
             field it is about. */
          hint: state.migratedCompletionFrom
            ? `This was “${state.migratedCompletionFrom}”, which is no longer a rule. `
              + 'Tick that item under “Complete specific items” if it still has to be the one that counts.'
            : '',
          info: 'What a learner has to do before the course counts as finished.' }),
      state.completionRule === 'percent' ? field('Percentage required', 'completionThreshold', `
        <span class="cb-suffix">
          <input class="sds-input cb-input--narrow" id="cbThreshold" type="number" min="1" max="100"
                 value="${esc(state.completionThreshold)}" data-cb-field="completionThreshold">
          <span>% of items</span>
        </span>`) : '',
      /* WHICH ITEMS (owner call 2026-09-30: *"specific item should show up a
         multiselect dropdown selector of all the content items added to the
         course"*). The rule named a subset and never asked which — *Complete
         specific items* was a choice with no second half, so a course could be
         saved claiming a rule it had no data for.
         -------------------------------------------------------------------
         The options are THIS COURSE'S OUTLINE, not the library: the question is
         which of the things already in the course must be finished. Sections are
         excluded — `allObjects` flattens them away — because a learner completes
         items, not chapters.

         🚩 EMPTY IS A REAL STATE and it is the course's problem, not this
         field's: a course whose outline is empty has nothing to pick, and the
         placeholder says so rather than offering an empty list. Validation is
         §12.136 — nothing yet refuses a publish with the rule set and no items,
         which is the same shape of gap the rule had before today. */
      state.completionRule === 'specific_items'
        ? field('Items that must be completed', 'completionItems',
            completionItemsHtml(),
            { wide: true, info: 'Only these count toward completion. The rest stay optional.' })
        : '')}`;
}

/* `GLB-23`'s multi over the course's own items — chips in the field, like every
   other multi since 2026-09-30. */
function completionItemsHtml() {
  const items = allObjects();
  if (!items.length) {
    return `<p class="cb-field__hint">Add content to the course first — there is
              nothing to choose from yet.</p>`;
  }
  return LMSDropdown.html({
    multi: true,
    values: (state.completionItems || []).slice(),
    placeholder: 'Choose items',
    /* The node's own title, falling back to the library record's — an outline
       node holds a REFERENCE, and a pending one carries its title directly. The
       same resolution `renderOutline` does; there is no shared helper for it,
       which is why this reads both. */
    options: items.map(o => {
      const rec = LMSObjectStore && (o.ref || o.id) ? LMSObjectStore.get(o.ref || o.id) : null;
      return { value: o.id, label: (rec && rec.title) || o.title || 'Untitled' };
    }),
    attrs: 'data-cb-completion-items',
    ariaLabel: 'Items that must be completed',
  });
}

/* =============================================================================
   Retakes and recurrence — a CATEGORY of its own (owner call 2026-09-29)
   -----------------------------------------------------------------------------
   *"convert this into a new primary section in the left nav"*. It was the third
   group inside Navigation & Completion, which put *can a learner take this
   again, and when does it come round* under a heading about the ORDER items
   unlock in — two different questions about time that happen to share a word.

   Promoted rather than moved somewhere else: it is four settings that answer to
   each other (a retake toggle, a recurrence schedule, an attempt cap, and what a
   new version does to people who already finished), and a group that size with
   its own internal logic is what a category is. It also earns the scrollspy — an
   admin looking for *when does this come round again* now has a destination to
   land on rather than a heading to scroll past.
   ========================================================================== */
function setRetakes() {
  /* CAN THIS COURSE RECUR AT ALL. Recurrence re-enrols a learner on a clock that
     starts when they FINISHED — which an ILT course cannot honour: an
     instructor-led session happens on a date the organisation sets, not on each
     learner's own anniversary, so "every 12 months from completion" would be a
     promise the timetable cannot keep. Read from `derivedCourseType()`, so it
     follows the course's CONTENT rather than a flag someone has to remember to
     set; adding an ILT session turns the control off by itself. */
  const type = derivedCourseType();
  const hasIlt = type.key === 'ilt' || type.key === 'blended';

  return `
    ${toggle('retakeAllowed', 'Allow retake', '', state.retakeAllowed,
      'Learners can take the course again after finishing it. Off, a completion is final and they cannot start it a second time.')}

    ${hasIlt
      /* SAID, not hidden. The admin came here to set a recurrence and the
         control has to account for itself — a field that silently disappears
         when an ILT session is added is a page that changed its mind without
         telling anybody. `readonly` is the existing shape for a value the form
         states rather than asks for. */
      ? readonly('Recurrence interval', 'Not available for instructor-led courses',
          'Recurrence counts from the date each learner finished, and an instructor-led session runs on a date the organisation sets — the two cannot both be true. Remove the ILT sessions to set a recurrence.')
      /* A NUMBER OF MONTHS (owner call 2026-10-13) — see the note where
         `RECURRENCE` used to be declared. The empty box IS *does not recur*,
         which is why the placeholder says so in words rather than showing a dash:
         a blank numeric field is otherwise read as unanswered, and here it is an
         answer. The hint states the same fact a second time for the case the
         placeholder cannot cover — once a number has been typed and removed, the
         box is empty and the placeholder is back, but a reader who was mid-edit
         deserves the sentence rather than the grey text. */
      : field('Recurrence interval', 'recurrenceMonths', `
          <span class="cb-suffix">
            <input class="sds-input cb-input--narrow" id="cbRecurrence" type="number" min="1" max="120"
                   value="${state.recurrenceMonths == null ? '' : state.recurrenceMonths}"
                   data-cb-field="recurrenceMonths" placeholder="Never">
            <span>months</span>
          </span>`,
          { hint: recurrenceLabel(state.recurrenceMonths),
            info: 'How often learners have to take the course again, in months. The clock starts on the date each of them completed it. Leave it empty if the course never comes round. Use it for yearly policies such as POSH, or where a skill or certificate expires. Not available on instructor-led courses.' })}

    ${toggle('acknowledgementRequired', 'Acknowledgement required', '', state.acknowledgementRequired,
      'Learners have to accept a statement before the course counts as complete. Use it where finishing the content is not the whole obligation — a policy they have to say they have read and will follow.')}

    ${state.acknowledgementRequired ? field('Acknowledgement statement', 'acknowledgementStatement', `
      <textarea class="sds-input cb-textarea" id="cbAckStatement" rows="3"
                placeholder="e.g. I confirm I have read and understood this policy and will comply with it."
                data-cb-field="acknowledgementStatement">${esc(state.acknowledgementStatement)}</textarea>`,
      { wide: true,
        info: 'The exact words the learner accepts, shown with a tick box at the end of the course. Kept if you turn the toggle off, so switching it back on does not mean retyping it.' }) : ''}

    ${/* 🚩 `maxAttempts` AND `recompletionScope` LEFT THIS SECTION (owner call
         2026-09-29: three settings, and neither is one of them). Both are still
         on the record and neither has an editor anywhere — §12.127, which is
         where the count of these is kept. `RECOMPLETION` is still declared, as
         the list that would come back with the field. */''}`;
}

/* Rows 47–48, 50–51 */
function setScoring() {
  /* No leading group heading: the section title above it already says "Scoring",
     and two headings that say the same thing read as two groups. */
  return `
    ${field('Score Calculation', 'scoreCalculation',
      select('scoreCalculation', SCORE_CALC, state.scoreCalculation),
      { info: 'Objective questions are scored the moment a learner submits. Anything needing a human stays pending, so a machine-markable result is never held up by it.' })}
    ${field('Passing Score', 'passingScore', `
      <span class="cb-suffix">
        <input class="sds-input cb-input--narrow" id="cbPassing" type="number" min="0" max="100"
               value="${esc(state.passingScore)}" data-cb-field="passingScore">
        <span>%</span>
      </span>`,
      { tier: 'passingScore', info: 'The minimum score for a Pass status.' })}
    ${field('Attempt Limit per assessment', 'attemptLimitPerAssessment', `
      <span class="cb-suffix">
        <input class="sds-input cb-input--narrow" id="cbAttemptLimit" type="number" min="0"
               value="${esc(state.attemptLimitPerAssessment)}" data-cb-field="attemptLimitPerAssessment">
        <span>attempts</span>
      </span>`,
      { info: 'How many times a learner can retake one assessment. Zero means unlimited. Separate from the course-wide limit under Navigation and Completion.' })}

    <h2 class="cb-sec__title">Subjective grading</h2>
    ${field('Evaluator', 'evaluatorRole',
      select('evaluatorRole', EVALUATORS, state.evaluatorRole),
      { info: 'Who grades file-upload and long-form submissions — the parts that cannot be machine-checked.' })}`;
}

/* Rows 54–55 */
/* The certificate templates. Named because `TPL-10`'s certificate card prints
   the chosen one's LABEL on Course overview, and an inline array in the settings
   field would have meant the preview either repeated the list or showed the raw
   key (owner call 2026-09-07). */
const CERT_TEMPLATES = [
  ['default', 'Global default'],
  ['compliance', 'Compliance'],
  ['completion', 'Completion'],
];

function setCertification() {
  return `
    ${/* NO GROUP HEADINGS IN THIS SECTION AT ALL (owner call 2026-09-29:
         *"remove these header inside this section"*) — `Certificate`, `Survey`
         and `Rating` all off.

         🚩 They came off once for restating their own section titles, went back
         when the two sections merged (a shared section needs its subjects named),
         and are off again now. What settles it is that each toggle's LABEL
         already names its subject — *Issue a certificate on completion*,
         *Post-completion survey*, *Course rating and comments* — so the heading
         above each was the same word twice, in two weights, one line apart. A
         heading earns its place when the rows under it do NOT say what they are;
         these do. */''}
    ${group(
      toggle('certificateEnabled', 'Issue a certificate on completion',
        '', state.certificateEnabled,
        'The certificate learners receive when they finish. It uses your global default unless you pick a different one here.'),
      state.certificateEnabled ? field('Template', 'certificateTemplate',
        select('certificateTemplate', CERT_TEMPLATES,
               state.certificateTemplate),
        { tier: 'certificateTemplate',
          /* PREVIEW, BESIDE THE TEMPLATE NAME (owner call 2026-10-13: *"add a
             CTA to preview certificate beside template"*).
             ---------------------------------------------------------------
             Three template names and no way to see any of them: *Compliance*
             and *Completion* are words, and what an admin is choosing between
             is two documents. The first time anybody saw which one they had
             picked was when a learner finished the course.

             `labelAction` puts it at the right end of the LABEL row rather than
             under the control, which is where the 2026-10-05 preview-video
             switch established the slot: a link inside the control would move
             every time the control did, and this one has to stay put while the
             select beneath it changes value. It reads the CURRENT selection, so
             it is *preview this template* and never *preview a certificate*. */
          labelAction: `<button class="cb-readonly__link" type="button" data-cb-act="cert-preview">Preview certificate</button>` }) : '',
      state.certificateEnabled ? field('Certificate Validity', 'certificateValidityMonths', `
        <span class="cb-suffix">
          <input class="sds-input cb-input--narrow" id="cbCertValidity" type="number" min="0"
                 value="${state.certificateValidityMonths == null ? '' : state.certificateValidityMonths}"
                 data-cb-field="certificateValidityMonths" placeholder="Never expires">
          <span>months</span>
        </span>`,
        { info: 'How long the certificate stays valid for. Leave it empty if it never expires. An expiring certificate is what triggers re-certification, so this works with the recurrence interval.' }) : '')}`;
}

/* =============================================================================
   Custom fields — the tenant's own (owner call 2026-10-13)
   -----------------------------------------------------------------------------
   *"this is basically a dropdown of some custom parameters which user can select
   and they get added as text field and user can add details to each field"*.

   So the section is a PICKER plus a growing list, not a form of eight boxes.
   That distinction is the whole design: a tenant may define twenty parameters
   and a given course may use two of them, and rendering all twenty — most of
   them blank forever — would make this the longest category in the panel and the
   least informative. What the admin sees is what this course actually carries.

   The picker is `GLB-23`, offering only the parameters NOT already on the course,
   and it disappears when there are none left rather than opening onto an empty
   list. Each added field is an ordinary `field()` with its parameter's own info
   dot and a remove control on the label row — `labelAction`, the same slot the
   certificate preview uses, because *this field can be taken off again* is a
   fact about the field and not about the value in it.
   ========================================================================== */
function customRows() { return (state.customFields || []).filter(f => CUSTOM_PARAM[f.key]); }

const REMOVE_X = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';

function setCustomFields() {
  const rows = customRows();
  const used = new Set(rows.map(f => f.key));
  const rest = CUSTOM_PARAMETERS.filter(([k]) => !used.has(k));
  /* 🚩 NO `.cb-settings` WRAPPER OF ITS OWN. The page shell supplies one around
     every section's `render()` — unlike `GLB-26.page`, which has a `bare` escape
     this one does not — so emitting a second would make the whole section a
     single grid CELL and collapse it to one column's width. */
  const note = text => `<p class="cb-note">${esc(text)}</p>`;

  /* EMPTY IS THE NORMAL STATE and it is explained rather than drawn as a
     problem. A course with no custom fields is not missing anything — it is a
     course whose tenant's extra parameters do not apply to it — so this is a
     sentence and not `DOM-132`'s empty state, which is the shape for a list that
     is expected to have things in it. */
  return `
    ${rows.length ? '' : note('Nothing yet. Your organisation defines these parameters centrally; add the ones this course needs.')}
    ${rows.map(f => {
      const def = CUSTOM_PARAM[f.key];
      return field(def.label, `custom:${f.key}`, `
        <input class="sds-input" type="text" value="${esc(f.value || '')}"
               placeholder="Add details" data-cb-custom="${esc(f.key)}"
               aria-label="${esc(def.label)}">`,
        { info: def.hint,
          labelAction: `<button class="cb-field__rm" type="button"
                                data-cb-custom-remove="${esc(f.key)}"
                                aria-label="Remove ${esc(def.label)}"
                                data-tooltip="Remove this field">${REMOVE_X}</button>` });
    }).join('')}

    ${/* THE PICKER GOES WHEN THE LIST IS EXHAUSTED, rather than staying as a
         control that opens onto nothing. A dropdown with no options is the same
         refusal as a disabled button and carries even less explanation — and the
         sentence that replaces it says the one thing an admin in that position
         needs, which is that the shortage is in the GLOBAL list and not in this
         course. */''}
    ${rest.length
      ? field('Add a field', 'customAdd', LMSDropdown.html({
          value: '',
          placeholder: 'Choose a parameter',
          options: rest.map(([k, l]) => ({ value: k, label: l })),
          attrs: 'data-cb-custom-add',
          ariaLabel: 'Add a custom field',
        }), { info: 'The parameters your organisation has defined. Picking one puts it on this course as a text field; it is removed from this list until you take it off again.' })
      : note('Every parameter your organisation has defined is already on this course.')}`;
}

/* Rows 56–57 */
function setFeedback() {
  return `
    ${/* No heading — see `setCertification`. The toggle names itself. */''}
    ${group(
      toggle('surveyEnabled', 'Post-completion survey',
        '', state.surveyEnabled,
        'Ask learners for feedback when they finish. Whether the survey is compulsory, and whether it has to be done before the course counts as complete, are set globally. Keep it short — a long survey costs completions.'),
      /* *FORM*, NOT *TEMPLATE* (owner call 2026-10-13: *"change post completion
         survey template to form"*). A template is a LAYOUT — it is the right word
         three settings up, where the certificate template decides what a document
         looks like and nothing about what it contains. A survey is its questions,
         and *which questions are we asking* is not a layout decision. The two
         fields were called the same thing one scroll apart while meaning
         different kinds of thing, which is the whole of the case. 🚩 The
         `surveyTemplate` KEY is unchanged — it is the schema's, it is in
         `TIER_DEFAULTS`, and renaming a column to match a label is a migration
         this change does not need. */
      state.surveyEnabled ? field('Form', 'surveyTemplate',
        select('surveyTemplate', [['default', 'Global default (minimal)'], ['detailed', 'Detailed']],
               state.surveyTemplate),
        { tier: 'surveyTemplate',
          info: 'Which set of questions learners are asked when they finish. The forms come from your global feedback settings.' }) : '')}


    ${toggle('courseRating', 'Course rating and comments',
      '', state.courseRating,
      'Collected with the feedback survey, so learners are asked once rather than twice.')}`;
}


/* =============================================================================
   Field primitives
   ============================================================================= */

const ICONS = {
  info: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
  pencil: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  gear: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 8.9 19a1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 8.4a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  sparkle: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 1.6 4.8L18.4 9.4 13.6 11l-1.6 4.8L10.4 11 5.6 9.4l4.8-1.6Z"/><path d="M18 15.5 18.7 18l2.5.7-2.5.8-.7 2.5-.8-2.5-2.5-.8 2.5-.7Z"/></svg>',
  /* Paperclip, the universal mark for "a file rides along with this". Not the
     upload arrow — that one means "put a file in", and this button opens a list
     that may already have files in it. */
  /* Counter-clockwise arrow — "bring that back", not "undo the last thing".
     Restore adds the old version on top, so the glyph must not read as a rollback. */
  restore: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
  clip: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21.4 11.05 12.3 20.2a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.9-7.8"/></svg>',
  upload: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4m0 0L8 8m4-4 4 4"/><path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
  /* `ILT-02`'s two, byte for byte: a referenced event's session rows are drawn
     with `DOM-139`'s classes here, and the glyph that says in-person-or-online
     has to be the same shape on both pages or it stops being read by shape. */
  room: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-6h6v6"/></svg>',
  link: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>',
  trash: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"/><path d="M9 7V4h6v3"/></svg>',
  /* Same path as `lms-nav.js`'s eye — the Preview action in the nav bar and the
     Preview action on a row must not be two different glyphs. */
  /* 🚩 Same glyph `LMSStructurePanel.ICON.kebab` carries — the fourth copy of
     that unexported-icon-set debt in this project. */
  /* The same right chevron `CRS-03.V2`'s rail draws inline twice and
     `LMSStructurePanel.ICON.chevronRight` carries — named here so the third and
     fourth copies in THIS file can go when that icon set is finally exported. */
  chevronRight: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg>',
  kebab: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>',
  eye: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
  back: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>',
  /* Filled, not outlined. An error marker has to read at 14px against a text label,
     and an outline circle at that size reads as an info dot. The glyph is knocked
     out in the page colour so it stays legible on the fill. */
  errorFill: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 7v6M12 16.5v.5" stroke="var(--sds-bg-neutralWhite-default)" stroke-width="2.2" stroke-linecap="round"/></svg>',
  /* `GLB-18`'s INFO glyph — the error's circle with the dot and stroke swapped
     round, so the two read as the same family at the same size and differ only
     in what they are saying. There is no warning glyph: the triangle written
     here on 2026-10-04 lasted one screenshot (owner: *"this should not sound
     like a warning"*), and a shape nothing uses is a shape that comes back
     meaning something else. */
  infoFill: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 11v6M12 7.5v.5" stroke="var(--sds-bg-neutralWhite-default)" stroke-width="2.2" stroke-linecap="round"/></svg>',
  close: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  plus: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  plusSmall: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/></svg>',
  calendar: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
};

/**
 * One grid cell holding a control and whatever it reveals.
 *
 * Without it a conditionally-shown field is just the next child of a two-column
 * auto-flow grid, so it lands in whichever cell comes next — Certification's
 * Template appeared in column two, level with the toggle that revealed it and
 * reading as an unrelated setting. Grouped, dependants stack under their trigger,
 * which is the only place they mean anything.
 */
function group(...parts) {
  return `<div class="cb-group">${parts.filter(Boolean).join('')}</div>`;
}

/* The one place that decides whether an error is visible. `state.errors` is always
   current, and reading it directly in a renderer is the bug this exists to
   prevent.

   TWO RULES, SPLIT ON 2026-10-04 WITH THE PUBLISH GATE:

   · A CONTENT error waits for `state.showErrors` — the form's required fields
     are empty on every new course, and painting them red before the admin has
     asked to publish flags a course for being new.

   · A SETTINGS error shows AS SOON AS IT EXISTS. 🚩 This is the other half of
     dropping settings from the gate: the only settings that can still be invalid
     are the completion threshold and the passing score, both of which have valid
     defaults and can only be wrong if somebody typed into them — a field they
     are looking at, in a panel they opened. Waiting for a publish press to go
     red there would mean typing 500 into a percentage and being told nothing,
     on the one surface that no longer blocks. */
/**
 * The error to DRAW for a key, or undefined to stay quiet.
 *
 * 🚩 NOTHING IS RED BEFORE IT HAS BEEN ASKED FOR (owner-reported 2026-10-05:
 * *"the errors are being surfaced when i am landing on the settings page for the
 * first time, these should only surface if i did not select all needed settings
 * and click on save and publish"*).
 * ---------------------------------------------------------------------------
 * This used to gate only `CONTENT_TAB_ERRORS` on `state.showErrors` and return
 * settings errors unconditionally. That was right while the only settings errors
 * were a completion threshold or a passing score somebody had TYPED — you cannot
 * break those without visiting the field, so showing them at once was live
 * feedback rather than an accusation. Required settings fields changed that: an
 * untouched course now has five of them empty, and landing on step 3 painted the
 * page red before the admin had done anything at all. Same complaint as the
 * 2026-10-04 one about the settings panel, arriving through a different door.
 *
 * 🚩 `touched` KEEPS THE LIVE FEEDBACK the flat gate would have cost. A field the
 * admin has edited reports immediately — typing `150` into a percentage should
 * say so on the keystroke, not wait for a publish — while one they have never
 * been near stays quiet until they ask. Both halves of the rule come from the
 * same principle: say it about what they did, not about what they have not got
 * to yet.
 */
function shownError(key) {
  /* 🚩 GUARDED. `touched` is `TRANSIENT` now, but records written before
     2026-10-06 carry a flattened `{}` under that key and a reader on an old
     draft would throw here — which is exactly the blank-form bug this guard is
     the second half of. Cheap, and it makes the function independent of how it
     was reached. */
  if (!(state.touched instanceof Set)) { state.touched = new Set(); }
  if (state.showErrors || state.touched.has(key)) { return state.errors[key]; }
  return undefined;
}

function field(label, key, control, opts) {
  const o = opts || {};
  /* `quietError` draws the `has-error` outline but NOT the message. It exists for
     one shape: a field nested inside another field on the SAME key — the skills
     block is `field('skills', …)` wrapping `field('skills', …)` so the taxonomy
     tabs sit under one label — where both halves looked up the same error and
     printed it, giving two identical red lines (owner call 2026-10-01). The
     message belongs to the INNER one, directly under the input it is about; the
     outer keeps the outline so the card still reads as the thing in error. */
  const err = o.quietError ? '' : shownError(key);
  /* `tier` renders UNDER the control, with the hints. Appended to the control
     string it sat inline beside the select — reading as a second, disabled field
     rather than as a note about the one it belongs to. */
  return `
    <div class="cb-field${(err || (o.quietError && shownError(key))) ? ' has-error' : ''}${o.fill ? ' cb-field--fill' : ''}${o.wide ? ' cb-field--wide' : ''}${o.half ? ' cb-field--half' : ''}" data-cb-key="${esc(key)}">
      ${/* `hideLabel` omits the label ROW, for a field whose card title already
           names it — the About the Course card holds one control and titling it
           twice was the page repeating itself (owner call 2026-09-07). The
           guidance the info dot carried lives on in the editor's placeholder.
           `aria-label` keeps the control named for a screen reader, which
           cannot see the card's heading as this field's label. */''}
      ${/* 🚩 `labelAction` — markup at the RIGHT END of the label row (2026-10-05).
           A field whose control can be swapped for another needs the switch
           beside its NAME, not inside the control it replaces: the preview video
           toggles between a dropzone and a URL box, and a link living in one of
           them would disappear with it. Generic rather than built into that one
           field, because *this field has another way in* is a shape and not a
           special case. When absent the label renders exactly as before. */''}
      ${o.hideLabel ? ''
        : `<span class="cb-field__labelrow">
             <label class="cb-field__label">${esc(label)}${o.required ? '<span class="cb-req">*</span>' : ''}${infoDot(o.info)}</label>
             ${o.labelAction || ''}
           </span>`}
      ${control}
      ${err ? `<p class="cb-field__err">${esc(err)}</p>`
            : (o.hint ? `<p class="cb-field__hint">${esc(o.hint)}</p>` : '')}
      ${o.tier ? tierBadge(o.tier) : ''}
      ${/* 🚩 `GLB-45`'s `Previous:` CHIP, LAST AND INSIDE THE FIELD (2026-10-21).
           -----------------------------------------------------------------
           INSIDE, because `.cb-settings` lays the form out as a two-column grid
           and a chip emitted as the field's SIBLING becomes a third grid CELL —
           it would land beside the NEXT setting rather than under its own. The
           identical trap `lo-authoring-panel.js` documents on `withPrev`, which
           had to do it with string surgery because its renderers are shared;
           here every field on both surfaces goes through this one function, so
           the chip can simply be the last child.

           LAST, so the reading order is value → why it is wrong → what it used
           to be. The error and the hint are about the value in front of you; the
           chip is about a value that is not on screen, which makes it the note
           furthest from the control.

           `noPrev` is for a field NESTED INSIDE ANOTHER ON THE SAME KEY — the
           skills block is `field('skills', …)` wrapping `field('skills', …)` so
           the taxonomy tabs sit under one label, and both halves would print the
           same chip. Same shape, same reason and the same answer as
           `quietError` directly above. */''}
      ${o.noPrev ? '' : coursePrevSlot(key)}
    </div>`;
}

/* Focusable, so the explanation is reachable without a pointer — `GLB-16` shows
   on focus as well as hover. */
function infoDot(text) {
  if (!text) { return ''; }
  return `<span class="lms-info-dot" tabindex="0" role="note"
                aria-label="${esc(text)}" data-tooltip="${esc(text)}">${ICONS.info}</span>`;
}

/* A value the admin cannot set. Shown rather than hidden, because "where does
   Course Type come from?" is a question the page should answer on its face. */
/**
 * A value the form states rather than asks for.
 *
 * 🚩 NO PADLOCK (owner call 2026-10-27: *"remove lock icons from all derived
 * fields"*). The absence of a field IS the statement — a value printed as text
 * where every sibling is an input already reads as *you cannot set this here* —
 * and the glyph was spending a tooltip on a fact the info dot beside the label
 * states in full. Both of the reasons the lock used to carry (*derived from the
 * outline*, *fixed at the first publish*) are in each caller's `info` string, so
 * nothing was lost with it. Removed here and on `.lap-fixed` in the object
 * authoring panel in the same pass, so read-only reads one way across the app.
 *
 * @param {string} [action] optional trailing link, already marked up. A
 *   read-only value can still have somewhere to go — Version is the case that
 *   forced this (owner call 2026-09-28) — and that is not the same as being
 *   editable.
 */
function readonly(label, value, info, action) {
  return `
    <div class="cb-field">
      <span class="cb-field__label">${esc(label)}${infoDot(info)}</span>
      <p class="cb-readonly">${esc(value)}${action || ''}</p>
    </div>`;
}

function select(key, options, value, emptyLabel) {
  const current = (options.find(([v]) => v === value) || [])[1] || emptyLabel || 'Select';
  return `
    <div class="folder-filter cb-select" data-cb-select="${esc(key)}">
      <button class="folder-filter__trigger" type="button" data-cb-select-trigger="${esc(key)}"
              aria-expanded="false" aria-haspopup="listbox">
        <span class="folder-filter__value"><span class="folder-filter__label">${esc(current)}</span></span>
        <span class="folder-filter__chevron">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 6l4 4 4-4" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </span>
      </button>
      <div class="folder-filter__list" role="listbox" data-cb-select-list="${esc(key)}" hidden>
        ${emptyLabel ? `<button class="folder-filter__option${value == null ? ' folder-filter__option--selected' : ''}"
                 type="button" data-cb-set="${esc(key)}" data-value="">
           <span class="folder-filter__option-name">${esc(emptyLabel)}</span></button>` : ''}
        ${options.map(([v, l]) => `
          <button class="folder-filter__option${value === v ? ' folder-filter__option--selected' : ''}"
                  type="button" data-cb-set="${esc(key)}" data-value="${esc(v)}">
            <span class="folder-filter__option-name">${esc(l)}</span></button>`).join('')}
      </div>
    </div>`;
}

/**
 * One dropdown showing the current value, not `DOM-96`'s name-plus-Change pair.
 *
 * `DOM-96` splits the two because in the authoring panels the folder sits among
 * mixed content, where a static value reads as a fact and a separate trigger reads
 * as the way to alter it. Here it is one field in a column of selects — Difficulty
 * beneath it — and the split made Category look like a different kind of control
 * answering a different kind of question.
 */
/**
 * Which content space this course belongs to.
 *
 * `GLB-32` holds the membership on the SPACE, not as a field on the course, so
 * one record cannot be claimed by two — which is why this reads `spaceOf` rather
 * than a `state.spaceId`, and writes through `place`. `state.spaceId` is only
 * what the control is showing until the form is next built.
 *
 * Written on CHANGE, not on save. A space is an access boundary, and leaving a
 * course visible to the wrong people until someone remembers to press Save is the
 * one field where a deferred write is a security answer rather than a UX one —
 * the same call `DOM-93` makes for an object.
 */
/**
 * The space this course is in, resolved the way the FIELD resolves it.
 *
 * 🚩 `state.spaceId` IS NOT THE ANSWER ON ITS OWN, and reading it as one was a
 * real bug (2026-10-05): a course loaded from the store has its space held by
 * `GLB-32`, not on `state`, so `state.spaceId` is `undefined` until somebody
 * touches the control. `validate()` read the bare key the day Space became
 * required and reported every existing course as missing a space while the
 * dropdown beside it showed one.
 *
 * Three sources in priority order, which is the order the form has always used:
 *   1. what the admin picked this session (`state.spaceId`, including `''`)
 *   2. what the store says holds this course
 *   3. the space the course is being created INSIDE (`?space=`)
 */
function effectiveSpaceId() {
  const held = state.id ? LMSSpaceStore.spaceOf('course', state.id) : null;
  const incoming = state.id ? null : LMSSpaceStore.currentId();
  return state.spaceId !== undefined
    ? state.spaceId
    : (held ? held.id : (incoming || ''));
}

function spaceSelectHtml() {
  if (!window.LMSSpaceStore) { return ''; }
  /* CREATED INSIDE A SPACE → THAT SPACE IS ALREADY CHOSEN (owner call 2026-09-29:
     *"space should be auto selected when i am creating inside a space"*).
     ---------------------------------------------------------------------------
     `GLB-20.save()` has ALWAYS placed a new course in `?space=` on create — it
     had to, or a course built inside a space was saved and then filtered straight
     out of the listing that created it. So the field reading *No space* was the
     form contradicting what saving would do, and the admin had no way to know
     which of the two was right until the toast.

     A default, not a lock: `state.spaceId !== undefined` still wins, so the
     moment the admin touches the control their answer is the answer — including
     *No space*. This only fills the blank. */
  const chosen = effectiveSpaceId();
  /* 🚩 A CONTEXT STRIP, NOT A FIELD (owner call 2026-12-23: *"I want the top
     space selector to look very simple like this … clicking on the space name
     opens the search and select like sds single select dropdown. This is just a
     simpler version of sds dropdown field"*, Figma LMS 900-37576). `GLB-59`:
     *Space: <name> ▾ | Course*. The name is `GLB-23` No Stroke with the menu
     search row, so the pick, the `change` and `place()` are the dropdown's own.
     Still `field()` underneath with the label row hidden, so `spaceId`'s
     required error paints under the strip and `patchFieldError` finds it.
     The info dot went with the label row — the strip has no label to hang it on. */
  /* The space item is `GLB-59`'s shared one (`LMSContextStrip.space`), with
     this page's own value and attr: `CRS-03` keeps its writer below (required,
     placed on save for a new course) rather than the module's. */
  const strip = window.LMSContextStrip
    ? LMSContextStrip.space({ kind: 'course', value: chosen || '', attrs: 'data-cb-space' }) : '';
  return field('Space', 'spaceId', `
    <div class="lms-ctx">
      ${strip}
      ${LMSContextStrip.type(LMSContextStrip.ICONS.book, 'Course')}
    </div>`, { required: true, hideLabel: true });
}

/* CATEGORY — `GLB-23` since 2026-09-09, and one of the four private copies that
   component was extracted from is gone with it.
   ---------------------------------------------------------------------------
   The migration was not the point; the CREATE ROW was (owner call: *"user will
   have an add category option in the dropdown itself"*), and building that into
   a private copy would have been the fifth implementation of a dropdown in this
   file. `GLB-23` also fixes something this copy had wrong and nobody had hit
   yet: its list is `position: absolute` inside the field, so inside the settings
   PANEL it would have been clipped by the panel's own scroll.

   `name` is no longer a parameter — the component derives the label from the
   value and the options, which is one fewer thing for a caller to get out of
   step with the record. */
/* The Category field's error state, patched rather than re-rendered — see the
   `change` handler for why the whole body must not repaint on a tick. `touch()`
   has already re-validated by the time this runs, so `state.errors` is current.
   The field's own `.cb-field` wrapper and its `<p>` are the only two things the
   value changes. */
/**
 * Re-validate and repaint the error surfaces WITHOUT rebuilding the form.
 *
 * 🚩 Owner-reported 2026-10-05: *"if it is solved in page, the error does not go
 * away from banner"*. Picking a space or a category called `touch()` and nothing
 * else — right while neither field could be in error, and stale the moment both
 * became required: `state.errors` still held the old answer, so the banner, the
 * pill badge and the field all kept reporting a problem the admin had just
 * fixed.
 *
 * Not `renderAll()`, which is the obvious fix and the wrong one: Category is
 * `GLB-23`'s MULTI, which fires `change` once per tick, and a host that repaints
 * on that replaces the control mid-interaction — the dropdown reads as closing
 * on every pick (§16). So this validates, patches the two fields in place, and
 * lets `syncSettingsErrors` redraw the banner and the badges from the result.
 */
function refreshSettingsErrors() {
  validate();
  patchFieldError('spaceId');
  patchFolderError();
  syncSettingsErrors();
  /* The stepper's mark reads `settingsErrorKeys()`, so it has to be told too —
     otherwise step 3 stays red after the last settings error is cleared. */
  LMSStructurePanel.render();
}

/** `patchFolderError` for any key — same three jobs, told which field. */
function patchFieldError(key) {
  const wrap = document.querySelector(`[data-cb-key="${CSS.escape(key)}"]`);
  if (!wrap) { return; }
  const err = state.errors && state.errors[key];
  wrap.classList.toggle('has-error', !!err);
  let p = wrap.querySelector('.cb-field__err');
  if (err && !p) {
    p = document.createElement('p');
    p.className = 'cb-field__err';
    wrap.appendChild(p);
  }
  if (p) {
    if (err) { p.textContent = err; } else { p.remove(); }
  }
}

/**
 * Rewrite a field's HINT without rebuilding the form.
 *
 * 🚩 THE SAME CLASS OF BUG `patchFieldError` EXISTS FOR, found the same way
 * (2026-10-13). The `input` handler deliberately repaints only when the ERROR
 * SET changes — a full render per keystroke fights the caret — which is right,
 * and which leaves anything ELSE derived from the value stale until something
 * unrelated happens to render. Two fields now have a hint that is computed from
 * their own value: the recurrence interval says *Every 18 months*, and Course
 * Validity says whether the window is open-ended. Typing into either produced a
 * correct `state` under a sentence describing the previous one.
 *
 * Only ever touches `.cb-field__hint`, and only when the field is not in error —
 * `field()` renders the error message INSTEAD of the hint, so writing one while
 * the other is showing would put two notes under one control.
 */
function patchHint(key, text) {
  const wrap = document.querySelector(`[data-cb-key="${CSS.escape(key)}"]`);
  if (!wrap || wrap.querySelector('.cb-field__err')) { return; }
  let p = wrap.querySelector('.cb-field__hint');
  if (!text) { if (p) { p.remove(); } return; }
  if (!p) {
    p = document.createElement('p');
    p.className = 'cb-field__hint';
    /* After the control, before the tier badge — the order `field()` renders. */
    const tier = wrap.querySelector('.cb-tier');
    wrap.insertBefore(p, tier || null);
  }
  p.textContent = text;
}

function patchFolderError() {
  const wrap = document.querySelector('[data-cb-key="folderId"]');
  if (!wrap) { return; }
  const err = state.errors && state.errors.folderId;
  wrap.classList.toggle('has-error', !!err);
  let p = wrap.querySelector('.cb-field__err');
  if (err && !p) {
    p = document.createElement('p');
    p.className = 'cb-field__err';
    wrap.appendChild(p);
  }
  if (p) {
    if (err) { p.textContent = err; } else { p.remove(); }
  }
}

/* The categories this course is in. A course saved before the field was multi
   has `folderId` and no `folderIds`, so it opens showing the one it has —
   `DOM-78` reads its own the same way and for the same reason. */
function folderIdList() {
  if (state.folderIds && state.folderIds.length) { return state.folderIds.slice(); }
  return state.folderId ? [state.folderId] : [];
}

function folderSelectHtml() {
  const rows = [];
  const walk = parentId => (courseFolders || [])
    .filter(f => (f.parentId || null) === parentId)
    .forEach(f => { rows.push(f); walk(f.id); });
  walk(null);
  return LMSDropdown.html({
    /* MULTI-SELECT, with the selection as chips in the field — the same control
       `DOM-78` has drawn for this field since 2026-09-22, and the same chips
       every multi now shows. See the pattern note on `GLB-23` in the component
       registry. */
    multi: true,
    values: folderIdList(),
    placeholder: 'Not set',
    options: rows.map(f => ({ value: f.id, label: f.name, depth: f.depth || 0 })),
    attrs: 'data-cb-folder-input',
    ariaLabel: 'Category',
    /* At the ROOT. A parent picker inside a dropdown row is a second decision in
       a space with room for one, and a top-level category can be moved later
       from `CRS-01`. */
    create: {
      label: 'Add category',
      placeholder: 'Category name',
      run: name => LMSFolders.add(name, null),
      failText: 'That could not be added — the tree may be at its depth limit.',
    },
  });
}

/**
 * The SDS radio: a drawn ring with a drawn dot, plus a screen-reader-only real
 * `<input>` for semantics and keyboard.
 *
 * It used to render a NATIVE input styled with a border, and a `.csp-radio-dot`
 * span as its SIBLING. Two things were wrong with that. The dot's rule is
 * `.csp-radio-input.is-selected .csp-radio-dot` — a DESCENDANT selector, which an
 * `<input>` can never satisfy — so the span was an always-transparent 8px block
 * sitting in the flex row, pushing the label 24px from the ring instead of 8. And
 * the ring itself was the browser's radio rather than SDS's, so this control did
 * not match the same control on the five other pages that draw it.
 *
 * This is `DOM-83`'s pattern (`lo-authoring-panel.js`), which was already right.
 * `data-cb-radio` moved to the LABEL: a click anywhere in the row then matches
 * directly, instead of depending on the label forwarding its click to a hidden
 * input.
 */
/**
 * @param {{inline?: boolean}} [opts] lay the options across a row instead of down
 *   a column. For a SHORT, closed set where the choice reads as one decision —
 *   Navigation's two (owner call 2026-09-29) — a column of two spends a whole
 *   field's height on a question with two words in each answer. Stacked stays the
 *   default: it is right for anything longer than three, and for options whose
 *   hints run past a few words.
 */
function radioGroup(key, options, value, opts) {
  const inline = !!(opts && opts.inline);
  return `<div class="csp-radio-group${inline ? ' csp-radio-group--inline' : ''}" role="radiogroup">
    ${options.map(([v, l, hint]) => `
      <label class="csp-radio-row cb-radio" data-cb-radio="${esc(key)}" data-value="${esc(v)}">
        <span class="csp-radio-input${value === v ? ' is-selected' : ''}">
          <span class="csp-radio-dot"></span>
        </span>
        <input type="radio" name="cb-${esc(key)}" class="sds-sr-only"
               ${value === v ? 'checked' : ''}>
        <span class="csp-radio-label">${esc(l)}
          ${hint ? `<span class="cb-radio__hint">${esc(hint)}</span>` : ''}</span>
      </label>`).join('')}
  </div>`;
}

/**
 * @param {boolean} [newRow] start a fresh grid row in column ONE, keeping the
 *   half-width every other setting in this form has. Not `--wide`: spanning both
 *   columns (tried 2026-09-30) put the switch out at the far right edge, a full
 *   column away from its label, where every other toggle here sits against the
 *   end of its own 334px cell. What this field needed was the ROW, not the
 *   width. Opt-in, because auto-placement is right for everything else.
 */
function toggle(key, label, hint, value, info, newRow) {
  return `
    <div class="cb-field${newRow ? ' cb-field--newrow' : ''}" data-cb-key="${esc(key)}">
      ${/* SWITCH FIRST — see `.cb-toggle-row`. The text block follows it and the
           hint and tier badge stack under the label, to the right of the switch. */''}
      <div class="cb-toggle-row">
        <button class="sds-toggle" role="switch" data-cb-toggle="${esc(key)}"
                aria-checked="${value ? 'true' : 'false'}" aria-label="${esc(label)}"></button>
        <div>
          <span class="cb-field__label">${esc(label)}${infoDot(info)}</span>
          ${hint ? `<p class="cb-field__hint">${esc(hint)}</p>` : ''}
          ${tierBadge(key)}
        </div>
      </div>
      ${/* OUTSIDE `.cb-toggle-row`, which is the label-and-switch pair: a chip
           inside it would be placed by that row's `space-between` and end up
           under the switch at the far right, a column away from the words it is
           about. Under the whole field, like the hint above it. */''}
      ${coursePrevSlot(key)}
    </div>`;
}

/* `GLB-03`. Derived from the tier default, never tracked, so it cannot drift out
   of step with the value it describes. */
function tierBadge(key) {
  const d = TIER_DEFAULTS[key];
  if (!d) { return ''; }
  return inherited(key)
    ? `<span class="cb-tier">Inherited from ${esc(d.tier)}</span>`
    : `<span class="cb-tier cb-tier--over">Overridden
         <button class="cb-tier__reset" type="button" data-cb-reset="${esc(key)}">Reset to ${esc(d.tier)}</button>
       </span>`;
}

/* The design's thumbnail is a big blue tile with a plus, not a dropzone strip —
   the course card is the most visible thing about a course, so the control for it
   is the largest thing in the section. */
/**
 * The course-level summary — `DOM-103`, the same strip the learner sees.
 *
 * Not a second stat component: it emits `.cpv-stats` markup so `CRS-03` and `CRS-04`
 * cannot drift into showing the admin one set of numbers and the learner another.
 * Only the width and the overlap are this page's; the card is the shared one.
 *
 * Empty until there is content, and it says so rather than printing five zeroes —
 * "0 Modules · 0 min" reads as a broken calculation, where a sentence explains that
 * the numbers are derived and will arrive.
 */
function courseSummaryHtml() {
  const items = allObjects();
  if (!items.length) {
    return `
      <div class="cb-summary-empty">
        <p class="cb-summary-empty__title">Add content to see the course summary</p>
        <p class="cb-summary-empty__body">Level, length and what learners get are worked
           out from the content — this is the strip they see before enrolling.</p>
      </div>`;
  }

  const stat = (icon, value, label) => `
    <div class="cpv-stat">
      <span class="cpv-stat__deco">${window.LMSDeco ? LMSDeco.icon(icon, 32) : ''}</span>
      <span class="cpv-stat__text">
        <span class="cpv-stat__value">${esc(value)}</span>
        <span class="cpv-stat__label">${esc(label)}</span>
      </span>
    </div>`;

  /* Resolved first. `allObjects()` returns outline NODES — a reference plus the
     per-course flags — so reading `durationMinutes` off one gives undefined and the
     total prints as "—" while the learner page, which resolves, shows the real
     figure. The two must agree; that is the whole reason this shares `DOM-103`. */
  const records = items.map(resolve);

  const assessments = records.filter(o => (o.itemType || 'object') === 'assessment').length;
  const modules = records.length - assessments;
  const mins = records.reduce((n, o) => n + (Number(o.durationMinutes) || 0), 0);
  const level = (DIFFICULTY.find(([v]) => v === state.difficultyLevel) || [])[1] || '—';

  return `
    <div class="cpv-stats">
      ${stat('levels', level, 'Level')}
      ${stat('stack', String(modules), modules === 1 ? 'Module' : 'Modules')}
      ${stat('clock', mins ? LMSLoPreview.durationLabel(mins) : '—', 'Course Duration')}
      ${stat('help', String(assessments), assessments === 1 ? 'Assessment' : 'Assessments')}
      ${stat('rosette', state.certificateEnabled ? '1' : '0', 'Certificate')}
    </div>`;
}

/**
 * The hero slot — an image, or a short preview video.
 *
 * A video gets real `controls`: the admin is checking the trailer they just attached,
 * and a still frame with a decorative play triangle would not let them. The learner's
 * copy in `CRS-04` is the one that plays on click.
 */
/**
 * A custom description section: a title and a body, and a way to take it back out.
 *
 * The title is a plain field rather than free text inside the editor, because it is a
 * heading the learner page renders as a heading — leaving it inside the prose would
 * make its styling the admin's problem and let two sections disagree about what a
 * heading looks like.
 */
function extraSectionHtml(sec, i) {
  const titleId = `cbXsecTitle-${sec.id}`;
  return `
    <div class="cdt-card cdt-extra cb-xsec" data-cb-xsec="${esc(sec.id)}">
      <div class="cb-xsec__head">
        <!-- A labelled field like every other on the page, not a bare box carrying its
             own name in a placeholder. A placeholder disappears the moment you type,
             so the only label the field had went away exactly when the value it
             described arrived. -->
        <div class="cb-field cb-xsec__title-field">
          <label class="cb-field__label" for="${esc(titleId)}">Section title</label>
          <input class="sds-input" type="text" id="${esc(titleId)}" value="${esc(sec.title)}"
                 placeholder="e.g. Requirements" data-cb-sec-title="${esc(sec.id)}">
        </div>
        <button class="cb-icon-btn cb-xsec__remove" type="button" data-cb-xsec-remove="${esc(sec.id)}"
                aria-label="Remove ${esc(sec.title || `section ${i + 1}`)}"
                data-tooltip="Remove section">${ICONS.trash}</button>
      </div>
      ${rteHtml(sec.id, sec.html, 'What goes in this section')}
    </div>`;
}

/* A text link, not a button: adding a section is a minor, reversible act sitting
   under a field, and a filled button there would compete with Save and Publish. */
/* FULL-WIDTH, and it reads as a control rather than a footnote (owner call
   2026-09-07). It was a small text link under the About block — right when it
   was a minor afterthought at the end of a form, wrong now that each section it
   creates is a bordered card in a column of bordered cards: the button that
   makes one should be the same width as the thing it makes. */
function addSectionLinkHtml() {
  const left = MAX_EXTRA_SECTIONS - state.extraSections.length;
  if (left <= 0) {
    return `<p class="cb-xsec__cap">All ${MAX_EXTRA_SECTIONS} extra sections added.</p>`;
  }
  return `
    <button class="cdt-addsec" type="button" data-cb-act="add-desc-section">
      ${ICONS.plusSmall} Add new section
      <span class="cdt-addsec__note">${left} of ${MAX_EXTRA_SECTIONS} left</span>
    </button>`;
}

/* TWO SLOTS (owner call 2026-09-09: *"user should be able to upload both
   thumbnail and the preview video as well where thumbnail is mandatory"*).
   Split into the STILL, which fills the artwork strip and is required, and the
   FOOT under it, which carries the required message and the optional trailer. */
function thumbStillHtml() {
  const err = state.showErrors && state.errors.thumb;
  if (state.thumbUrl) {
    return `
      <div class="cb-thumb-tile cb-thumb-tile--set">
        <img class="cb-thumb-tile__img" src="${esc(state.thumbUrl)}" alt="">
        ${/* 🚩 ONE DELETE ICON, NO *REPLACE* (owner call 2026-11-02: *"we dont
             have this replace remove pattern, just keep on delete icon here once
             a image is added. user can delete and upoad new if they want to
             change"*).
             -------------------------------------------------------------
             The pair was two words for what is nearly one act: *Replace* opened
             the same file dialog *Remove* then *Add* opens, so the only thing it
             bought was a click — and it bought it by putting two controls on a
             picture, where the destructive one is the smaller target and sits
             beside a benign one with a similar shape. Delete alone makes the
             tile's two states the whole model: empty, which uploads; filled,
             which can be emptied.
             🚩 ICON, NOT THE WORD. A labelled *Remove* over artwork is a block
             of text competing with the image for the same corner; the bin is
             the glyph this product already uses for *this record goes* (the
             section bin, `OBJ-01`'s kebab), and the accessible name and the
             tooltip carry the word for anyone who needs it. */''}
        <button class="cb-thumb-del" type="button" data-cb-act="thumb-remove"
                aria-label="Remove thumbnail" data-tooltip="Remove">${ICONS.trash}</button>
      </div>`;
  }
  /* The hint carries the limit so it is read before the file dialog rather than
     as an error after it. The label no longer says "or preview video": that is
     its own control below, and one slot offering two things is how the still
     came to be replaceable by a trailer. */
  return `
    <button class="cb-thumb-tile${err ? ' cb-thumb-tile--error' : ''}" type="button"
            data-cb-act="thumb-pick">
      ${/* 🚩 AN UPLOAD ARROW, NOT A PLUS (owner call 2026-10-05: *"use upload icon
           here rather than plus icon"*). A plus means *add one more* — it is the
           glyph on *Add content* and on every create menu in this product — and
           this tile does not add anything to a list, it takes a file off the
           admin's disk. `ICONS.upload` is the one already drawn for that, and
           the dropzones elsewhere in the builder use it.
           🚩 The class keeps its name: `.cb-thumb-tile__plus` is a 54px ringed
           circle, which is the SLOT rather than the glyph in it, and renaming it
           would touch `CRS-09`'s hero override for no gain. */''}
      <span class="cb-thumb-tile__plus">${ICONS.upload}</span>
      <span class="cb-thumb-tile__text">
        <span class="cb-thumb-tile__label">Add a thumbnail<span class="cb-thumb-tile__req"> *</span></span>
        <span class="cb-thumb-tile__hint">JPG, PNG or GIF up to 2 MB</span>
      </span>
    </button>`;
}

/**
 * Why this URL cannot be a preview video, or '' if it can.
 *
 * 🚩 TWO CHECKS, AND THE SECOND IS THE USEFUL ONE. `new URL()` catches what is
 * not an address at all; the extension catches what is an address but not a
 * file a `<video>` can play — a YouTube watch page is a perfectly valid URL and
 * would give the admin a player showing nothing. The preview has no transcoding
 * behind it, so what goes in the `src` has to already be playable.
 *
 * 🚩 EMBEDS ARE NOT SUPPORTED AND THE MESSAGE SAYS SO rather than failing
 * silently — a YouTube link is the most likely thing to be pasted here and
 * *that is not a video file* would leave the admin re-reading their own URL.
 */
function previewUrlProblem(raw) {
  const v = String(raw || '').trim();
  if (!v) { return 'Paste a link to the video.'; }
  let u;
  try { u = new URL(v); } catch (e) { return 'That is not a valid web address.'; }
  if (!/^https?:$/.test(u.protocol)) { return 'The link must start with http:// or https://.'; }
  if (/(?:youtube\.com|youtu\.be|vimeo\.com)/i.test(u.hostname)) {
    return 'Paste a direct video file link — YouTube and Vimeo pages cannot be played here.';
  }
  if (!/\.(mp4|webm|ogg|ogv|m4v)(\?|#|$)/i.test(u.pathname + u.search)) {
    return 'The link must point at an MP4, WebM or Ogg file.';
  }
  return '';
}

function thumbFootHtml() {
  const video = state.previewUrl
    ? `<div class="cb-thumb-vid cb-thumb-vid--set">
         ${/* 🚩 `GLB-46`, NOT `<video controls>` (owner call 2026-11-02: *"we
              dont need so many video controllers here, just have a play pause
              button and full screen icon and time stamp, no seeker needed"*).
              The native bar put eight controls — seeker, volume slider, PiP,
              cast and a kebab offering Download — on a 220 × 110 tile, and drew
              a different eight in every engine. Mounted after the markup is in
              the document, the same contract `GLB-37` and the SCORM player
              take. */''}
         ${/* 🚩 THE NAME AND THE DELETE RIDE IN `GLB-46`'s BAR, and
              `.cb-thumb-vid__row` is gone (2026-11-02). That row was itself
              pinned to `bottom: 0` over the player — the strip the owner's
              earlier call put there so the pair would not add height — which is
              exactly where the new control bar goes. Two strips on a 165px tile
              is each one hiding half of the other, so they merged: the name
              takes the `lead` slot (what is playing, beside the play button)
              and the delete the `tail` (the host's own action, beside
              fullscreen).
              🚩 The DELETE is still the single icon the owner called for — only
              its address changed, not the pattern. */''}
         ${window.LMSVideoPlayer
           ? LMSVideoPlayer.html({
               src: state.previewUrl,
               lead: `<span class="lms-vid__name">${esc(state.previewName || 'Preview video')}</span>`,
             })
           : `<video class="cb-thumb-vid__player" src="${esc(state.previewUrl)}"
                     controls preload="metadata" playsinline></video>`}
         ${/* 🚩 THE DELETE LEFT THE BAR (owner call 2026-12-09: *"place delete
              button on top right for both video and thumbnail"*). It was the
              bar's `tail`; it is now the thumbnail's own `.cb-thumb-del`,
              top-right over the player, so the two tiles share one control in
              one corner. The bar keeps the name and the playback controls. */''}
         <button class="cb-thumb-del" type="button" data-cb-act="preview-remove"
                 aria-label="Remove preview video" data-tooltip="Remove">${ICONS.trash}</button>
       </div>`
    /* A LINK, not a second tile. The still is required and the trailer is not,
       so the two must not read as equal slots — the same reason `DOM-134`'s
       *Build with AI* sits under its primary button rather than beside it. */
    /* The label and its limit are ONE BLOCK, the way the still's are
       (`.cb-thumb-tile__text`). They were two loose children of a row, which is
       why the limit sat out to the right on its own line once the control became
       a centred tile — a wrapper is the fix rather than a margin, because what
       was wrong is that they were not a pair. */
    /* The video tile takes the same glyph, for the same reason and because the
       two sit side by side doing the same job — one plus and one arrow in a pair
       of file pickers reads as a mistake rather than a distinction. */
    /* 🚩 THE URL BOX (owner call 2026-10-05). A text field and an Add button, not
       a field that commits on blur: a URL is wrong until it is finished, and
       validating as you type would call every half-typed address invalid. Add is
       the moment the admin says *this one*.
       `type="url"` for the keyboard it brings on a phone; the real check is
       `previewUrlProblem` below, because the browser's own is about syntax and
       says nothing about whether the thing is a video. */
    : state.previewMode === 'url'
      ? `<div class="cb-vidurl">
           <div class="cb-vidurl__row">
             <input class="sds-input cb-vidurl__input" type="url" id="cbPreviewUrl"
                    placeholder="https://… .mp4"
                    aria-label="Preview video URL"
                    value="${esc(state.previewDraft)}">
             <button class="cf-btn cf-btn--secondary" type="button" data-cb-act="preview-url-add">Add</button>
           </div>
           ${state.previewUrlError
             ? `<p class="cb-field__err">${esc(state.previewUrlError)}</p>`
             : '<p class="cb-vidurl__hint">A direct link to an MP4, WebM or Ogg file.</p>'}
         </div>`
      : `<button class="cb-thumb-vid__add" type="button" data-cb-act="preview-pick">
         ${ICONS.upload}
         <span class="cb-thumb-vid__text">
           <span class="cb-thumb-vid__label">Add a preview video</span>
           <span class="cb-thumb-vid__hint">MP4 up to 20 MB</span>
         </span>
       </button>`;

  /* NO THUMBNAIL ERROR HERE (owner call 2026-09-30: *"this error should not be
     there since it is not mandatory"*).
     -------------------------------------------------------------------------
     The owner is right about the field they were pointing at and the cause is a
     DUPLICATE, not a wrong rule. This function draws the PREVIEW VIDEO — which
     is optional and has no error of its own — and it was also printing the
     THUMBNAIL's, so a required-field message sat under the one field on the form
     that cannot be required. The thumbnail still is required and still says so:
     `field('Thumbnail', 'thumb', …)` draws `shownError('thumb')` as
     `.cb-field__err` under its own tile, which is where it always belonged.

     This line predates that: the two tiles were once one block with a shared
     foot, and when they became two labelled fields the message stayed with the
     foot instead of moving to the field it belongs to. */
  return `<div class="cb-thumb-foot">
    ${video}
  </div>`;
}

/* `skillsHtml()` is gone. It rendered skills as pills reading "Code of Conduct
   L2" — a level stated without its scale, which an admin could neither read nor
   change. `DOM-127`'s proficiency card replaced it, and both taxonomies now go
   through `profBlockHtml`. */

function topicsHtml() {
  return `
    <div class="cb-chips">
      ${state.topics.map((t, i) => `
        <span class="sds-pill cb-chip">${esc(t)}
          <button class="lap-skill-x" type="button" data-cb-topic-remove="${i}"
                  aria-label="Remove ${esc(t)}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </span>`).join('')}
    </div>
    <input class="sds-input" id="cbTopic" type="text" autocomplete="off"
           placeholder="Type a topic and press Enter">`;
}

function stub(page, title, lead, bullets) {
  const md = t => esc(t)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  return `
    <div class="cb-stub">
      <span class="cb-stub__badge">${esc(page)}</span>
      <h2 class="cb-stub__title">${esc(title)}</h2>
      <p class="cb-stub__lead">${md(lead)}</p>
      <ul class="cb-stub__list">${bullets.map(b => `<li>${md(b)}</li>`).join('')}</ul>
    </div>`;
}

/**
 * `GLB-02` over either taxonomy.
 *
 * One function for both, keyed by `kind`, because the two differ only in which
 * array they read and what the no-match line is allowed to say. `L2` is the
 * reason that line matters: neither a skill nor a competency can be created
 * here, so a search that finds nothing has to say why rather than offering a
 * "create" that would break the taxonomy lock.
 */
function renderProfList(kind, term) {
  const box = $(`cbProf-${kind}`);
  const list = $(`cbProfList-${kind}`);
  if (!box || !list) { return; }
  const q = String(term || '').trim().toLowerCase();
  if (!q) { list.hidden = true; box.setAttribute('aria-expanded', 'false'); return; }
  const taken = new Set(profList(kind).map(x => x.id));
  const hits = profTaxonomy(kind)
    .filter(x => !taken.has(x.id) &&
      (x.name.toLowerCase().includes(q) || (x.category || '').toLowerCase().includes(q)))
    .slice(0, 8);
  const noun = kind === 'competency' ? 'Competencies' : 'Skills';
  list.innerHTML = hits.length
    ? hits.map(x => `
        <button class="lo-add-item" type="button" data-prof-add="${esc(kind)}:${esc(x.id)}">
          <span class="lo-add-item__label">${esc(x.name)}</span>
          <span class="lo-add-item__sub">${esc(x.category || '')}</span>
        </button>`).join('')
    : `<p class="cb-typeahead__empty">Nothing in the framework matches “${esc(term)}”.
         ${noun} cannot be created here.</p>`;
  list.hidden = false;
  box.setAttribute('aria-expanded', 'true');
}

/**
 * Add one, at the scale's midpoint.
 *
 * `2` (Intermediate) rather than 1: a course that develops a capability takes a
 * learner somewhere, and starting every card at Beginner would make the level
 * read as "not set yet" when it is a real claim the admin has to make.
 */
/**
 * Write a level.
 *
 * Repaints the ONE card rather than the page: `renderBody` would rebuild the
 * whole form, and dragging along a slider fires this on every stop crossed — a
 * full re-render per pixel loses the pointer capture and makes the drag stutter.
 */
function setProfLevel(kind, index, level) {
  const item = profList(kind)[index];
  if (!item) { return; }
  const next = LMSProficiencyCard.clamp(level);
  if (item.level === next) { return; }
  item.level = next;
  touch();
  const host = document.querySelector(`[data-prof-card="${kind}:${index}"]`);
  if (host) {
    host.outerHTML = LMSProficiencyCard.html({
      kind, index, name: item.name, level: next, hint: item.description,
    });
  } else {
    renderBody();
  }
}

function addProf(kind, id, source) {
  const x = profTaxonomy(kind).find(y => y.id === id);
  if (!x || profList(kind).some(y => y.id === id)) { return; }
  profList(kind).push(Object.assign({ id: x.id, name: x.name, level: 2, description: x.description },
    source ? { source } : {}));
  touch();
}

/* SHOW THE CARD THE ADD JUST MADE (owner call 2026-09-30: *"when i am searching
   and adding skills, the skills get added below and the page does not scroll so
   it stays hidden until scrolled. this is not a good experience"*).
   ---------------------------------------------------------------------------
   The typeahead sits ABOVE the list it appends to, so the further down the list
   grows the further the new card falls below the fold — and the admin's eye is
   on the search box, which does not move. Adding four skills in a row gave no
   feedback at all after the first one or two: the field cleared, and nothing
   visible changed.

   THE LAST CARD IS THE NEW ONE. `addProf` pushes, so the index is
   `length - 1`, and `DOM-127` addresses itself as `kind:index` — no id has to be
   threaded through the render to find it again.

   NEARNESS, NOT CENTRING. A card already on screen must not move: scrolling a
   list every time you add to it is its own kind of jumpy. The card is brought
   just inside the scroller's edge with 24px of air, and only when it is outside
   — which means the common case of adding the first two or three skills scrolls
   nothing at all.

   BY ASSIGNMENT, not `scrollIntoView({behavior:'smooth'})` — see the note above
   `settingsNavOffset`. The platform's smooth APIs are silent no-ops wherever
   scroll animation is unavailable, and there the add would go on doing nothing
   visible, which is the bug this exists to fix. An assignment always lands. */
function revealProf(kind) {
  const i = profList(kind).length - 1;
  if (i < 0) { return; }
  const card = document.querySelector(`[data-prof-card="${kind}:${i}"]`);
  if (!card) { return; }
  /* The nearest scrolling ancestor rather than a known id: this block renders on
     `DOM-149` today and rendered on `CRS-03.5` two days ago, and a hard-coded
     `#cbPaneBody` would have had to move with it. */
  let pane = card.parentElement;
  while (pane && pane !== document.body && !/(auto|scroll)/.test(getComputedStyle(pane).overflowY)) {
    pane = pane.parentElement;
  }
  if (!pane || pane === document.body) { return; }
  const c = card.getBoundingClientRect();
  const p = pane.getBoundingClientRect();
  const GAP = 24;
  if (c.bottom > p.bottom - GAP) { pane.scrollTop += c.bottom - p.bottom + GAP; }
  else if (c.top < p.top + GAP) { pane.scrollTop += c.top - p.top - GAP; }
}


/* =============================================================================
   Validation, footer, save
   ============================================================================= */

/* `course.code` is UNIQUE, but a course editing itself must not collide with its
   own code — otherwise every seeded course opens permanently unpublishable. */
/* ---------------------------------------------------------------------------
   THE GENERATED COURSE CODE (owner call 2026-10-04)
   ---------------------------------------------------------------------------
   `course.code` is UNIQUE and it is the course's stable identity in every report
   and integration — which is exactly why it should not be the thing standing
   between an admin and their first publish. The product knows the title; it can
   mint the code.

   THE SHAPE IS THE SEED'S: `CRS-<WORD>-<NN>`, matching `CRS-OPS-01`,
   `CRS-INFOSEC-26` and the five others `_course-folders.seed.js` lists — so a
   generated code is indistinguishable from a seeded one, which is the point. The
   word comes from the title's most distinctive token, skipping the small words
   that every course title shares.

   🚩 UNIQUENESS IS CHECKED, NOT ASSUMED. The suffix walks up from 01 until the
   code is free, against both the seeded list and anything `GLB-20` holds — two
   courses called *Branch Operations* a minute apart must not collide. */
const CODE_STOPWORDS = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'for', 'to',
  'in', 'on', 'at', 'with', 'your', 'our', 'course', 'training', 'intro',
  'introduction', 'basics', 'essentials', 'fundamentals', '2025', '2026', '2027']);

function codeWordFrom(title) {
  const words = String(title || '').toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
  const meaty = words.filter(w => !CODE_STOPWORDS.has(w.toLowerCase()) && w.length > 2);
  /* The longest meaningful word, not the first: *Introduction to Cash Handling*
     should read CASH, and a title that is nothing but small words falls back to
     whatever it does have rather than producing `CRS--01`. */
  const pick = (meaty.length ? meaty : words).slice().sort((a, b) => b.length - a.length)[0];
  return (pick || 'NEW').slice(0, 8);
}

function codeTaken() {
  const taken = new Set((window.LMS_COURSE_CODES || []).map(c => String(c).toLowerCase()));
  /* Anything created since the seed, too — `GLB-20` is where those live. */
  if (window.LMSCourseStore) {
    LMSCourseStore.ids().forEach(id => {
      if (id === state.id) { return; }
      const rec = LMSCourseStore.get(id);
      const c = rec && rec.details && rec.details.code;
      if (c) { taken.add(String(c).toLowerCase()); }
    });
  }
  return taken;
}

/**
 * Give the course a code if it has none. Idempotent, and it never overwrites one
 * an admin typed — the field stays editable and a hand-written code wins.
 */
function ensureCode() {
  if (String(state.code || '').trim()) { return state.code; }
  /* 🚩 NO TITLE, NO CODE. Caught in testing: `doPublish` called this before the
     content gate, so a blocked publish on a blank course minted `CRS-NEW-01`
     from an empty title — and because `ensureCode` never overwrites, that
     placeholder then stuck to the course for ever. A code is derived FROM the
     name, so there is nothing to derive until there is one; the next save after
     the course is named mints it properly. */
  if (!String(state.title || '').trim()) { return ''; }
  const word = codeWordFrom(state.title);
  const taken = codeTaken();
  for (let n = 1; n < 100; n += 1) {
    const candidate = `CRS-${word}-${String(n).padStart(2, '0')}`;
    if (!taken.has(candidate.toLowerCase())) { state.code = candidate; return candidate; }
  }
  /* 99 courses sharing one distinctive word is not a case worth a second scheme,
     but it must still produce something unique rather than nothing. */
  state.code = `CRS-${word}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
  return state.code;
}

function codeClashes() {
  const code = state.code.trim().toLowerCase();
  const own = ((window.LMS_COURSE_DETAILS || {})[state.id] || {}).code;
  if (own && own.toLowerCase() === code) { return false; }
  return (window.LMS_COURSE_CODES || []).some(c => c.toLowerCase() === code);
}

/* ---- A section's name is a required field --------------------------------
   (owner call 2026-11-02, with the SDS field it is drawn as — see
   `renderSectionView`.)

   🚩 ONE KEY PER SECTION, not one shared `sectionTitle`. Every other required
   thing on this course is a single `state` key, so a single error key was the
   obvious shape — and it is wrong here for two reasons. The pane paints red by
   asking `shownError(key)`, so a shared key would redden the section you are
   LOOKING AT because a different one is blank; and the banner prints one row
   per key, so three unnamed sections would collapse into one row that points at
   whichever section the handler happened to resolve.

   The id is in the key instead. That makes the error addressable — the banner
   row knows which section to open, and `focusErrorField` reads the id straight
   back out of it — and it makes the set self-clearing: `validate()` rebuilds
   `state.errors` from the outline each time, so deleting an unnamed section
   takes its error with it rather than leaving an orphan nothing can reach.

   🚩 A PREFIX, NOT A SEPARATE ERROR BAG. `state.errors` is the one object the
   banner, the stepper, `shownError`, `focusErrorField` and the publish gate all
   read; a second store for these would be a second answer to *what is wrong
   with this course*, and the five readers would have to agree to check both. */
const SEC_TITLE_PREFIX = 'secTitle:';
function secTitleKey(id) { return SEC_TITLE_PREFIX + id; }
function isSecTitleKey(key) { return String(key).indexOf(SEC_TITLE_PREFIX) === 0; }
function secTitleKeyId(key) { return String(key).slice(SEC_TITLE_PREFIX.length); }
/** The sections in outline order — the list every reader of these keys counts against. */
function outlineSections() { return state.outline.filter(x => x.kind === 'section'); }

/**
 * What the banner calls a content error.
 *
 * A section has no fixed name to print — that is the field in error — so it is
 * named by its POSITION, which is how the outline beside the banner identifies
 * it too. `Section 2 — A section needs a name.` reads as a place to go; a row
 * saying `Section Name` three times does not.
 */
function contentErrorLabel(key) {
  if (!isSecTitleKey(key)) { return CONTENT_ERROR_LABELS[key] || key; }
  const i = outlineSections().findIndex(x => x.id === secTitleKeyId(key));
  return i < 0 ? 'Section Name' : `Section ${i + 1}`;
}

function validate() {
  const e = {};
  if (!String(state.title).trim()) { e.title = 'A course needs a name.'; }
  /* Required as of the Figma 201:26218 redesign, which marks it with an asterisk. A
     `*` the form does not enforce is a promise it does not keep — the same reason
     Category is checked. */
  /* Course Description's required check went with the field (2026-11-25).
  if (!String(state.description).trim()) {
    e.description = 'One line for the catalogue card.';
  }
  */
  /* 🚩 NO *A CODE IS REQUIRED* (owner call 2026-10-04). The code is GENERATED
     now — `ensureCode()` mints one from the title on first save — so an empty
     one is a course nobody has saved yet, not a mistake anybody made. It was the
     single worst offender in the old gate: a required field on a panel the admin
     had never opened, failing a publish for a value the product could produce
     itself.
     🚩 THE CLASH CHECK STAYS. `course.code` is UNIQUE in the schema and a
     duplicate is real data corruption — and unlike the required check, it can
     only fire on a code somebody TYPED, which is a field they visited. */
  if (String(state.code).trim() && window.LMS_COURSE_CODES && codeClashes()) {
    e.code = `“${state.code.trim()}” is already used by another course.`;
  }
  const t = Number(state.completionThreshold);
  if (state.completionRule === 'percent' && (!Number.isFinite(t) || t < 1 || t > 100)) {
    e.completionThreshold = 'A percentage between 1 and 100.';
  }
  const p = Number(state.passingScore);
  if (!Number.isFinite(p) || p < 0 || p > 100) { e.passingScore = 'A percentage between 0 and 100.'; }

  /* 🚩 SPACE AND CATEGORY ARE REQUIRED AGAIN (owner call 2026-10-05: *"make
     spaces and category mandatory so that we can check error handling in
     settings page as well"*).
     -------------------------------------------------------------------------
     Category was made OPTIONAL on 2026-10-04, in the call that took the publish
     gate off the settings panel — a course filed nowhere was judged a
     findability cost the admin can weigh rather than an error. That reasoning is
     untouched; what changed is that Publish Settings is now a PAGE in the same
     flow (step 3) rather than a panel nobody had opened, so a required field on
     it is a field the admin has been sent to. The 10-04 complaint was about
     blaming someone for not visiting a surface — the stepper is what sends them.

     🚩 THESE DO NOT BLOCK PUBLISH, and that is deliberate. `doPublish` gates on
     `contentErrorKeys()` only; both of these are settings keys, so they paint the
     field red, badge their pill, fill the settings banner and appear as warnings
     in the publish summary — which is the error handling the owner asked to be
     able to exercise — without re-opening the 10-04 decision about what stops a
     publish. Say the word and `CONTENT_TAB_ERRORS` is where that changes. */
  if (!String(effectiveSpaceId() || '').trim()) {
    e.spaceId = 'Pick a space — it decides who can reach this course at all.';
  }
  /* `folderIdList()`, not the bare `folderId` — the field is MULTI and a course
     saved with `folderIds` and no legacy `folderId` would otherwise validate as
     uncategorised while showing its categories as chips. Same class of bug as
     `effectiveSpaceId`: the check has to ask the question the field answers. */
  if (!folderIdList().length) {
    e.folderId = 'Pick a category so this course can be found.';
  }

  /* 🚩 THE THREE DURATION FIELDS (owner call 2026-10-05: *"make these also
     mandatory fields"*). A POSITIVE number each — `0 minutes` and `0 days` are
     not answers, they are a course nobody can take and a deadline already past,
     and `type="number" min="0"` lets both through. The empty case and the zero
     case get different sentences because they are different mistakes: one is
     unanswered, the other is answered wrongly. */
  /* 🚩 THE MESSAGE DOES NOT REPEAT THE LABEL. Both banners print *<Field> —
     <message>*, so *Course Validity — Course Validity is required* is the name
     said twice; every other message in this function is a sentence that reads
     after a dash. */
  [['durationMinutes', 'minutes', 'How long this course takes.'],
   ['enrollmentValidityDays', 'days', 'How long a learner has to finish.']].forEach(([key, unit, ask]) => {
    const v = state[key];
    if (v == null || v === '') { e[key] = ask; return; }
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0) { e[key] = `Give a number of ${unit} above zero.`; }
  });

  /* 🚩 COURSE VALIDITY IS NO LONGER IN THAT LOOP — it is a window now, and the
     two halves are not required the same way (2026-10-13).
     -------------------------------------------------------------------------
     The START is required, because a course that is open has to be open from
     some date and no default can be guessed. The END is optional and empty means
     *never expires* — which is the answer §12.174 said the old single field
     could not hold, and the reason it can be held now is that a blank TO is
     unambiguous in a way a blank number never was: the FROM beside it proves the
     admin answered the question.

     The ORDER check is separate from both and fires on a pair that is fully
     answered: a window that closes before it opens is a course nobody can take
     on any date, which is not a thing anybody means to save. Reported on the
     FROM key, because that is the field the error paints and the one the banner
     links to — `dateRange` renders both inputs inside one `cb-field`, so there
     is one error surface for the pair and the key has to be the one it carries. */
  /* 🚩 OPTIONAL, AND STILL CHECKED WHEN FILLED. *Non-mandatory* means an empty
     box is a valid answer; it does not mean −3 credits is. The two cases are
     different and only one of them is a mistake, so empty says nothing and a bad
     number says what is wrong with it. `0` is refused with the rest: a course
     worth zero credits is a course carrying none, which is what empty means, and
     two ways to say one thing is how a report ends up counting it twice. */
  if (state.credits != null && state.credits !== '') {
    const c = Number(state.credits);
    if (!Number.isFinite(c) || c <= 0) {
      e.credits = 'A number above zero, or leave it empty if the course carries no credits.';
    }
  }

  if (!String(state.courseValidityFrom || '').trim()) {
    e.courseValidityFrom = 'The date this course opens.';
  } else if (state.courseValidityTo && state.courseValidityTo < state.courseValidityFrom) {
    e.courseValidityFrom = 'The end date is before the start date.';
  }

  /* MANDATORY (owner call 2026-09-09). The catalogue grid, search results and
     every list row draw this image; without it they fall back to a placeholder,
     which is a published course that looks unfinished everywhere it appears. The
     preview video stays optional — it is a trailer. */
  if (!state.thumbUrl) {
    e.thumb = 'Add a thumbnail — it is what the catalog card and every list row show.';
  }

  /* These two used to be prose returned by `publishBlocker`, which meant they could
     stop a publish but could not be pointed at. As field errors they land on the
     field that fixes them, count towards their section, and appear in the banner
     like everything else. */
  if (!state.skills.length) {
    e.skills = 'Link at least one skill. A course that develops nothing cannot be published.';
  }
  if (!allObjects().length) {
    e.outline = 'Add at least one item — an empty course cannot be taken.';
  }

  /* 🚩 EVERY SECTION NEEDS A NAME (owner call 2026-11-02: the field is drawn
     with an asterisk, and *"a `*` the form does not enforce is a promise it
     does not keep"* is the rule this function already states twice above).
     -------------------------------------------------------------------------
     The name is the heading the learner reads above the items, and it is the
     only thing the outline row prints — an unnamed section is a row that cannot
     be told apart from the next one or clicked back open.

     🚩 ONLY THE PANE CAN PRODUCE ONE. The structure panel's inline rename takes
     an empty box as a CANCEL (`commitRename`), so this check exists for the
     field that can actually clear the value, and the two surfaces that edit one
     title do not disagree about whether blank is allowed — one refuses to
     write it, the other writes it and says what is wrong. */
  outlineSections().forEach(sec => {
    if (!String(sec.title || '').trim()) {
      e[secTitleKey(sec.id)] = 'A section needs a name — it is the heading learners see above its items.';
    }
  });

  /* 🚩 THE STEPPER IS REPAINTED HERE, not by each caller (owner-reported
     2026-10-06: *"when all errors are resolved, this still shows the
     exclamation mark"*).
     -----------------------------------------------------------------------
     Step 1's mark is DERIVED from `state.errors`, so every path that rewrites
     that object owes the panel a repaint — and only `refreshSettingsErrors`
     was paying it. The overview's own field handler called `renderBody()`,
     which is `renderView` + `renderSidePanel` and never touches the structure
     panel, so clearing the last overview error repainted the form, dropped the
     banner, and left the step beside it still red until something unrelated
     happened to render.
     Fixing it at the six call sites would have left the seventh to be found the
     same way. Putting it in `validate()` makes the invariant structural: the
     errors and the mark that reports them cannot be written apart.
     🚩 Only when the SET actually changed — `validate()` runs on every
     keystroke in a valid field, and a panel repaint per character would fight
     the drag handles and the caret in an inline rename.
     🚩 No recursion: the panel's `steps()` reads `state.errors` through
     `errorKeys()`, which is a plain `Object.keys`. It never validates. And
     `render()` returns early before `init`, so the boot-time `validate()` on
     line ~9600 is a no-op rather than a throw. */
  const before = Object.keys(state.errors || {}).sort().join('|');
  state.errors = e;
  if (Object.keys(e).sort().join('|') !== before && window.LMSStructurePanel) {
    LMSStructurePanel.render();
  }
  return Object.keys(e).length === 0;
}

/* Which errors live on which tab, so a publish attempt can send the admin to the
   one that needs work. Everything not named here is a Settings field. */
/* `skills` JOINS THEM (owner call 2026-09-28). It is not a settings field any
   more — the category was removed from `SETTINGS_TABS` — and leaving it in the
   settings bucket sent a blocked publish to a panel the field is not on, where
   `focusErrorField` then found nothing to scroll to and returned in silence. */
const CONTENT_TAB_ERRORS = ['title', 'spaceId', 'outline', 'thumb', 'skills'];   /* 'spaceId' in 2026-12-15 — the field moved to the overview form */   /* 'description' out 2026-11-25 with its field */   /* the tile is on the overview card, not in Settings */

/* `V2_ERROR_HOME`, `v2ErrorsFor` and `v2ErrorDestination` were removed with the
   two-panel shell (2026-09-28). They mapped each error key to one of that rail's
   destinations, for routing a blocked publish and for the per-destination error
   badge. This shell has two places an error can be — the pane and the settings
   panel — which is the split `CONTENT_TAB_ERRORS` above already draws, and
   `doPublish` reads it directly. */

function errorKeys() { return Object.keys(state.errors); }
/* 🚩 A PREDICATE, NOT `CONTENT_TAB_ERRORS.includes` (2026-11-02). A section's
   name error carries its id in the key, so it can never be a member of a fixed
   list — and the three places that asked the list directly would each have
   classified it as a SETTINGS field, which is the one thing it is not. One
   function, so the split cannot be drawn two ways. */
function isContentError(key) { return CONTENT_TAB_ERRORS.includes(key) || isSecTitleKey(key); }
/* Of those, the ones step 2 owns — the outline and the sections in it. The rest
   are fields on the overview form. See `steps()`, which has had to make this
   distinction by hand (`k !== 'outline'`) since 2026-10-05. */
function isStructureError(key) { return key === 'outline' || isSecTitleKey(key); }
function settingsErrorKeys() { return errorKeys().filter(k => !isContentError(k)); }
function contentErrorKeys() { return errorKeys().filter(k => isContentError(k)); }

/* 🚩 UNCALLED SINCE 2026-09-28, and now also WRONG — it asks `validate()`, which
   still reports settings errors that no longer block a publish (2026-10-04). Left
   in place rather than deleted because the name is the one thing a future reader
   would search for when wiring a disabled-publish tooltip; `contentErrorKeys()`
   is what that should ask. */
function publishBlocker() {
  return contentErrorKeys().length ? 'Fix the highlighted fields first.' : null;
}

/* The only thing left for the footer to have done. There is no status badge and
   no footer bar: saving is confirmed by a toast, and a persistent "Draft · v1"
   chip repeated what the breadcrumb and the Settings tab already say.

   Patched in place rather than re-rendering the nav — `touch()` runs on every
   keystroke, and rebuilding the bar that often would drop any menu open in it. */
function renderFoot() {
  /* Save and Publish is never disabled.
     ---------------------------------------------------------------------------
     A disabled primary action is a dead end: it states that something is wrong
     without saying what, and a disabled button fires no hover so its own tooltip
     cannot explain itself either. Pressing it is how the admin ASKS what is wrong —
     it validates, reveals the errors, and takes them to the first one. */
  validate();
  const btn = document.querySelector('[data-nav-act="publish"]');
  if (btn) { btn.disabled = false; }
  const gate = document.querySelector('[data-nav-gate="publish"]');
  if (gate) { gate.removeAttribute('data-tooltip'); }
}

/* A draft saves whatever is there.
   ---------------------------------------------------------------------------
   It used to refuse until the course was valid, which contradicts what a draft is
   for. Half-finished work is the normal state of one, and being unable to put it
   down is what makes people publish something before it is ready. Publishing is the
   gate; saving is not. */
/* 🚩 ONE EXCEPTION TO *a draft saves whatever is there*: THE SPACE (owner call
   2026-10-13: *"space behaviour — mandatory on new creation and save"*).
   ---------------------------------------------------------------------------
   Every other required field can wait for publish, because the cost of a blank
   one is a course that is worse than it should be. A space is not that kind of
   field. It is the ACCESS BOUNDARY — `GLB-32` holds the membership and it is
   what decides who can reach this record at all — so a course saved without one
   is a record sitting outside every boundary the tenant has drawn, visible to
   whoever the fallback happens to let in. That is a security answer, not a
   quality one, and it is the same call `DOM-93` makes for a learning object.

   AND IT IS WHY THE WRITE IS NOT DEFERRED EITHER: `spaceSelectHtml` writes the
   space on CHANGE rather than on save, so by the time anybody presses Save the
   boundary is already correct. This gate is about the course that has never had
   one — which, after today, cannot be created.

   🚩 IT IS THE ONLY SETTINGS ERROR THAT BLOCKS A SAVE. Category, the durations
   and the validity window all still save half-finished, and deliberately: a
   draft you cannot put down is what makes people publish before they are
   ready. */
function spaceGate() {
  if (String(effectiveSpaceId() || '').trim()) { return false; }
  state.showErrors = true;
  validate();
  closeSidePanel();
  /* The overview form since 2026-12-15 — the field is under Course Name. */
  state.view = 'info';
  renderAll();
  focusErrorField('spaceId');
  LMSToast.error('Pick a space before saving — it decides who can reach this course at all.');
  return true;
}

/* `GLB-57` — does this course go through maker/checker for this admin? */
function needsApproval() { return !!(window.LMSApproval && state.id && LMSApproval.needs('course', state.id)); }
/* `GLB-57`'s OTHER HALF (owner call 2026-12-02) — is this course's held edit
   waiting on THIS admin's approval? Seeded on `crs_25`. */
/* `GLB-57` — submitted and waiting on the approver: the course is read only
   (owner call 2026-12-24). See `applyApprovalLock`. */
function isPendingApproval() {
  return !!(window.LMSApproval && state.id && LMSApproval.isPending && LMSApproval.isPending('course', state.id));
}
function isReviewing() { return !!(window.LMSApproval && state.id && LMSApproval.reviewing('course', state.id)); }

function doSave(opts) {
  if (spaceGate()) { return; }
  validate();
  /* Read BEFORE `persist()`, which mints the id and may move the version — the
     entry has to report where the record came FROM. */
  const before = { isNew: !state.id, versionNo: state.versionNo, status: state.status };
  persist();
  logCourseSave('draft', before);
  renderAll();
  const n = errorKeys().length;
  /* `silent` — a submission saves through here and says so itself. */
  if (opts && opts.silent) { return; }
  LMSToast.success(`“${state.title.trim() || 'Untitled course'}” saved as a draft.${
    n ? ` ${n} ${n === 1 ? 'field still needs' : 'fields still need'} attention before publishing.` : ''}`);
}

/**
 * Write the course out through `GLB-20`, so other pages can see it.
 *
 * Before this existed, Save only flipped `dirty` and `savedAt` — nothing left the
 * page, so `CRS-04` in another tab rendered the seed rather than what had just been
 * built. A new course also gets its id here: it has none until it is first saved,
 * which is the moment it stops being a thing that exists only in this tab.
 */
/**
 * Append this save to the history.
 *
 * L13: saving an edit IS the new version, so there is no separate command and no
 * decision to make here — the entry is written by the act of saving. The snapshot
 * is what Restore later reads back, which is why it is taken from `state` at this
 * moment rather than reconstructed afterwards.
 *
 * 🚩 `by` is hard-coded: there is no auth model in the preview, so every save is
 * attributed to the same person. In production this is the acting user. §12.36.
 */
/**
 * @param {boolean} [moves] does this save advance the version number. The
 *   publish path passes its own answer, decided BEFORE the baseline is
 *   re-stamped — see `doPublish`; a restore passes `true`. Left out, it is a
 *   plain save, and only a course that has never been published advances.
 *   🚩 A DRAFT SAVE OF A LIVE COURSE NEVER MOVES THE NUMBER (2026-12-29). It
 *   did, for a major change: re-order, *Save as draft*, and v3 became v4 with
 *   learners still on v3, so *Publish without version change* had nothing left
 *   to keep. The number moves when learners get something, and the publisher
 *   decides (owner: *"so that user has the control of when to change the
 *   version or not"*). `ASM-02.C`'s draft save has always worked this way.
 * @param {boolean} [inPlace] published WITHOUT a version change: the current
 *   entry takes the new content, so Restore and Preview of that version give
 *   what learners on it now have.
 *
 * 🚩 **A MINOR SAVE WRITES NO VERSION AT ALL** (owner call 2026-10-21), and that
 * is a narrow amendment to `L13`, not a reversal of it.
 * ---------------------------------------------------------------------------
 * `L13` says saving an edit IS the new version, and the reasoning behind it
 * stands: there is no explicit *create a new version* command, because that
 * would imply an unversioned edit path. What the owner's call adds is that a
 * COURSE's number is a promise about its CONTENT — `CRS-04` tells a learner
 * which version they are on and `GLB-14` lets an admin compare two — so
 * advancing it because somebody fixed a typo in the description makes the
 * history unreadable at exactly the moment anyone needs to find the save that
 * dropped a lesson.
 *
 * So the ENTRY goes with the number. A minor save that left a history row behind
 * would be a version list with duplicate numbers in it, which is worse than
 * either behaviour on its own: `GLB-14`'s Restore addresses a row by `no`.
 *
 * 🚩 ONLY ONCE THE COURSE HAS BEEN PUBLISHED. A draft has no published version
 * for a change to be minor relative to, so every save there is a version
 * exactly as before.
 */
function versionSnapshot() {
  return {
    details: {
      title: state.title, description: state.description,
      fullDescription: state.fullDescription,
      durationMinutes: state.durationMinutes, status: state.status,
    },
    outline: JSON.parse(JSON.stringify(state.outline || [])),
  };
}

function recordVersion(moves, inPlace) {
  const seeded = (window.LMS_COURSE_VERSIONS || {})[state.id] || [];
  const list = (state.versions || seeded).slice();
  const advance = moves === undefined ? !state[UNPUB_KEY] : !!moves;
  if (!advance) {
    /* The history is untouched and so is the number. Adopting the list is still
       worth doing: a seeded course had none in `state` until now, and the
       version panel reads `state.versions` before it falls back to the seed. */
    state.versionNo = list.reduce((n, v) => Math.max(n, v.no), 0) || state.versionNo || 1;
    state.versions = inPlace
      ? list.map(v => (v.no === state.versionNo ? Object.assign({}, v, { snapshot: versionSnapshot() }) : v))
      : list;
    return;
  }
  const next = list.reduce((n, v) => Math.max(n, v.no), 0) + 1;
  list.unshift({
    no: next,
    at: new Date().toISOString().slice(0, 16),
    by: { name: 'You', imageUrl: null },
    snapshot: versionSnapshot(),
  });
  state.versions = list;
  state.versionNo = next;
}

/**
 * @param {{versionMoves?: boolean, inPlace?: boolean}} [opts] the publish
 *   path's own answers, decided before the baseline moved under them — see
 *   `recordVersion`.
 */
function persist(opts) {
  /* Read BEFORE the id is minted — everything below it needs to know whether this
     save is the one that created the record. */
  const wasNew = !state.id;
  if (!state.id) { state.id = uid('crs'); state.mode = 'edit'; }
  /* 🚩 THE CODE IS MINTED HERE, at the first save, which is the first moment the
     course is a record at all (owner call 2026-10-04). Not on every keystroke in
     the title — a code that changed as somebody typed would be a different
     identity every second — and not at publish, which would leave drafts in the
     listing with a blank Code column. `ensureCode` never overwrites a typed one. */
  ensureCode();
  state.savedAt = Date.now();
  state.dirty = false;
  recordVersion(opts && opts.versionMoves, opts && opts.inPlace);
  /* `GLB-55` · THE LISTING'S ANSWER, WRITTEN BY THE ONE PLACE THAT KNOWS IT
     (owner call 2026-11-25: a filled alert beside the course's name on
     `CRS-01` when it has unpublished changes). A course's changes are its
     fields AND its outline — `allCourseChanges` — and that diff needs
     `COURSE_TRACKED` and the outline baselines, which are this page's. So the
     save records the verdict and `CRS-01` reads it, rather than `CRS-01`
     loading this file. Written on every save, publish included (the baseline
     has already moved by then, so it reads false). 🚩 Only CRS-03 writes it:
     a status change from `CRS-01`/`CRS-10` leaves it as it was, which is
     right — none of them moves the baseline either (§12.269). */
  if (window.LMSUnpublished) {
    state.hasUnpublishedChanges = allCourseChanges().groups.length > 0;
  }

  /* Split back into the two shapes the seed uses, so a stored course and a seeded
     one are read the same way and `CRS-04` needs no branch for either.

     TRANSIENT keys are dropped. `state` carries the course AND this session's UI —
     which tab is open, which settings category, whether errors are being shown, the
     current validation result. Saving those made them part of the record: reopening
     restored a stranger's tab position and error state, and `CRS-04` received a
     details object with `showErrors` and `errAlertExpanded` in it. A field belongs
     here only if it would survive a page reload in production.

     `savedAt` is deliberately NOT in this list. It is when the record was last
     written, which is a fact about the record and the listing's *Last modified*
     column; `dirty` beside it is about this editor's unsaved buffer and is not.

     The list itself is `TRANSIENT`, declared beside `loadCourse` because the
     reader has to honour it too — see the note there. */
  const details = {};
  Object.keys(state).forEach(k => {
    if (k === 'outline' || TRANSIENT.includes(k)) { return; }
    details[k] = state[k];
  });
  if (window.LMSCourseStore) { LMSCourseStore.save(state.id, details, state.outline); }

  /* THE FIRST SAVE HONOURS THE FIELD, not the URL.
     ---------------------------------------------------------------------------
     `GLB-20.save()` places a brand-new record into `?space=` — a safety net for
     hosts that have no space control at all. This one HAS one, and until now the
     net overrode it: choosing a different space (or *No space*) before the first
     save and pressing Save landed the course in whatever space the admin happened
     to be looking at, silently. Only on create; every later save leaves the
     placement alone, which is the store's own rule and the reason the Space field
     is how a course moves after that. */
  if (wasNew && state.spaceId !== undefined && window.LMSSpaceStore) {
    LMSSpaceStore.place('course', state.id, state.spaceId || null);
  }

  /* Keep the URL honest: a reload after saving a new course should reopen it, not
     start a blank one. `replaceState` rather than a navigation — the page is already
     showing the right thing. */
  const url = new URL(location.href);
  if (url.searchParams.get('id') !== state.id) {
    url.searchParams.set('id', state.id);
    url.searchParams.delete('objects');     // consumed; it seeded this course once
    history.replaceState(null, '', url);
  }
  /* `GLB-45`'s second commit point. A save is unambiguously the work being put
     down, so everything in it becomes reportable against the published baseline
     — including edits on the surface the admin is still standing on, which a view
     switch would not have caught. */
  commitCourseEdits();
  return state.id;
}

/**
 * Open `CRS-04` in a new tab — but only for a course that exists outside this one.
 *
 * The learner view reads the course store, so an unsaved course would render either
 * the last saved version or nothing at all. Rather than preview a lie, an unsaved
 * course asks first. A new tab because previewing is a comparison: you look at the
 * learner view *against* the builder, and replacing the builder with it would make
 * that impossible.
 */
function doPreview() {
  const unsaved = state.dirty || !state.savedAt || !state.id;
  if (unsaved) { askSaveThenPreview(); return; }
  openPreviewTab();
}

/**
 * *Copy link* from the record ⋮ (2026-12-10) — the course twin of `GLB-31`'s,
 * `GLB-47`'s and `GLB-52`'s `share`: the builder URL for this record, the same
 * success toast, and the URL itself in the error toast when the clipboard is
 * refused rather than a copy that did not happen.
 */
function copyCourseLink() {
  if (!state.id) { return; }
  const url = new URL(`course-builder.html?id=${encodeURIComponent(state.id)}`, window.location.href).href;
  const name = state.title.trim() || 'Untitled course';
  const done = ok => {
    if (ok) { LMSToast.success(`Link to “${name}” copied — anyone with access to this course can open it.`); }
    else { LMSToast.error(`Could not reach the clipboard here. The link is ${url}`); }
  };
  const fallback = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  };
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(url).then(() => done(true), () => done(fallback()));
  } else { done(fallback()); }
}

/**
 * Leave the builder without saving — the draft ⋮'s *Discard* (2026-12-09).
 *
 * `OBJ-02`'s `leave()` in course form: nothing unsaved, nothing to ask, so it
 * just goes back to `CRS-01`. Unsaved work gets one confirm first, worded the
 * way `OBJ-02`'s discard dialog words it for a new record and a saved one.
 */
function discardAndLeave() {
  const go = () => {
    location.href = window.LMSSpaceStore ? LMSSpaceStore.go('course-listing.html') : 'course-listing.html';
  };
  if (!state.dirty) { go(); return; }
  const isNew = !state.id || !state.savedAt;
  LMSConfirm.open({
    title: isNew ? 'Discard This Course?' : 'Discard Changes?',
    /* Copy checked against `db-content-writer-auditor` (2026-12-09): a
       destructive confirm says what goes and that it cannot be undone (§11
       Modals), and its button names the object (B). */
    body: isNew
      ? 'This course has not been saved yet. Discarding it removes everything entered so far and cannot be undone.'
      : 'Changes made since the last save will be lost and cannot be undone. The saved draft stays as it is.',
    confirmLabel: isNew ? 'Discard course' : 'Discard changes',
    danger: true,
    onConfirm: go,
  });
}

function openPreviewTab() {
  /* `noopener` because the new tab has no business reaching back into the builder.
     🚩 IT SAYS WHERE IT CAME FROM, AND WHAT IS PENDING (owner call 2026-12-15:
     *"when inside the course builder with some unpublished changes … it should
     mention that this version has some unpublished changes"*). `CRS-04`'s
     banner cannot work this out for itself — the published baseline and the
     outline diff live here — so the builder hands over the answer its own
     shell banner already gives: `draft=1` for a course never published,
     `changes=1` for one whose draft has moved since. */
  const published = !!(window.LMSUnpublished && state[UNPUB_KEY]);
  const pending = published && allCourseChanges().groups.length > 0;
  const flag = !published ? '&draft=1' : (pending ? '&changes=1' : '');
  window.open(`course-preview.html?id=${encodeURIComponent(state.id)}&from=builder${flag}`,
              '_blank', 'noopener');
}

function askSaveThenPreview() {
  const isNew = !state.id;
  LMSConfirm.open({
    title: 'Save as a Draft First?',
    /* Says what will happen to the course, not just what the button does. "Nobody is
       enrolled" is the fact that makes saving safe, and it is the thing an admin
       hesitating over the button is actually unsure about. */
    body: isNew
      ? 'The learner preview reads a saved course, and this one has never been saved. '
        + 'Saving it as a draft does not publish it or enrol anyone.'
      : 'You have changes that are not saved yet. The preview shows the saved course, '
        + 'so it would not include them. Saving as a draft does not publish anything.',
    confirmLabel: 'Save draft and preview',
    onConfirm() {
      doSave();
      openPreviewTab();
    },
  });
}

/* =============================================================================
   GLB-45 · Unpublished changes, for the COURSE   ·   `CRS-03`
   -----------------------------------------------------------------------------
   Owner call 2026-10-21: *"lets implement the unpublished changes scenario for
   courses as well… For course details and course configuration, if there are
   unsaved changes, the previous value shows up at the field level and also a
   banner on the top with changes and discard CTA."*

   The module (`lms-unpublished.js`) owns the mechanism — baseline, diff,
   discard, the banner and the `Previous:` chip. This section owns the three
   things that are the COURSE's:

     1 · WHAT IS TRACKED      `COURSE_TRACKED`, and what is deliberately not.
     2 · WHEN AN EDIT COUNTS  `commitCourseEdits()` — the builder has no
                              per-field save, so "committed" has to mean
                              something else. See below.
     3 · WHAT A PLACEMENT IS  `PLACEMENT_TRACKED` — an object edited inside a
                              course is not the library object, and the pane's
                              banner is about the placement.

   ── WHY THIS IS NOT JUST `OBJ-02`'S CODE WITH A DIFFERENT TABLE ─────────────
   On a learning object the editor SAVES: the baseline is the last published
   record, the comparison is against the last SAVED record, and the module's own
   header is explicit that an unsaved edit is not an unpublished change. The
   course builder has no such moment. One form holds the whole course, `touch()`
   runs on every keystroke, and nothing reaches the store until Save and Publish
   or a plain Save — so "compare two saved states" would mean the banner never
   appeared until the admin had already pressed the button it is advising them
   about.

   🚩 **SO THE COMMIT POINT IS LEAVING THE SURFACE** (owner call 2026-10-21:
   *"if user switches from one object or section to different section, they start
   appearing on all the previous LOs that got edited"*). Moving off a view is
   this builder's equivalent of putting the work down: the edits on the surface
   you just left become reportable, chips appear on the fields you changed, and
   the outline marks every row you touched. Typing into the field in front of you
   says nothing — the same restraint the LO editor gets for free from its save
   button, bought here with an explicit commit.

   Three commit points, and there are only three: a view switch, a save, and a
   load. Anything else that advanced the committed state would turn the chips
   back into keystroke reporting.
   ============================================================================= */

/** The baseline's key on the record, which is the module's to name. */
const UNPUB_KEY = (window.LMSUnpublished || {}).KEY || 'publishedSnapshot';

/* Values are copied, never shared: `state.skills`, `state.folderIds` and
   `state.customFields` are mutated IN PLACE by their handlers, so a committed
   snapshot holding the same array would move with the live one and every edit
   would report itself immediately — which is the behaviour the commit point
   above exists to prevent. */
const cloneValue = v => {
  if (v == null || typeof v !== 'object') { return v; }
  try { return JSON.parse(JSON.stringify(v)); } catch (e) { return v; }
};

/* ---- 1 · What a course tracks between publishes --------------------------
   🚩 **THE `key` IS THE FORM'S KEY, NOT THE RECORD'S.** `field()` and `toggle()`
   stamp `data-cb-key` from what the caller passes them, and the chip has to land
   in THAT field — so `thumb` is the key here even though the value lives on
   `state.thumbUrl`, and `keys` names the state columns the entry actually reads.
   Getting this backwards puts a correct chip under no field at all.

   🚩 **A FIELD WITH NO EDITOR IS NOT TRACKED.** `selfEnroll`,
   `mandatoryAssignment`, `catalogVisibility`, `completionApprovals`,
   `maxAttempts`, `recompletionScope`, `skillGapAutoEnroll`, `cost`, `currency`
   and `learningObjective` are all still on the record and all lost their
   controls between 2026-09-02 and 2026-10-13 (see their notes in `state`). They
   cannot change, so tracking them could only ever produce a chip hanging under
   nothing — and would quietly make `migrateSettings` look like an admin edit the
   first time one of them was reshaped.

   🚩 **MINOR IS THE DEFAULT HERE, WHICH IS THE OPPOSITE OF AN OBJECT.** See
   `COURSE_MAJOR_KEYS` below — the entries carry no `minor` flag of their own and
   it is stamped on at the bottom of this file section, because the owner's rule
   is a short list of what IS major against everything else.
   ------------------------------------------------------------------------- */

/* Shared formatters, so two fields answering the same kind of question cannot
   answer it in two different wordings. */
const UP_ONOFF = v => (v ? 'On' : 'Off');
const UP_PICK = list => v => {
  const hit = (list || []).find(([k]) => k === v);
  return hit ? hit[1] : (v == null || v === '' ? 'Not set' : String(v));
};
const UP_NUM = unit => v => (v == null || v === '' ? 'Not set' : `${v}${unit || ''}`);
const UP_TEXT = v => {
  const text = String(v == null ? '' : v).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) { return 'Empty'; }
  return text.length > 60 ? `${text.slice(0, 60).trim()}…` : text;
};

const COURSE_TRACKED = [
  /* ---- Course Details · the overview form ------------------------------- */
  { key: 'title', label: 'Course Name', where: 'info' },
  /* `description` UNTRACKED 2026-11-25 — its field was removed, and a field
     with no editor is not tracked (header above).
  { key: 'description', label: 'Course Description', where: 'info', show: UP_TEXT }, */
  /* THE PICTURE, as *changed* and not as a URL. A chip printing a blob URL or a
     200-character asset path under the thumbnail tile would be unreadable and
     would stretch the form; what the admin needs to know is that the published
     course has a different one. */
  { key: 'thumb', label: 'Thumbnail', where: 'info', keys: ['thumbUrl'],
    get: r => r.thumbUrl || null,
    set: (r, v) => { r.thumbUrl = v || null; },
    show: v => (v ? 'A different image' : 'No thumbnail') },
  { key: 'previewVideo', label: 'Preview video', where: 'info', keys: ['previewUrl'],
    get: r => r.previewUrl || null,
    set: (r, v) => { r.previewUrl = v || null; },
    show: v => (v ? 'A different video' : 'None') },
  { key: 'fullDescription', label: 'About the course', where: 'info', show: UP_TEXT },
  /* ONE FIELD, TWO TAXONOMIES. The form draws Skills and Competencies as two
     tabs inside a single `field('…', 'skills')`, so there is one place for a
     chip and it has to speak for both — reporting them separately would put a
     second chip under a tab that may not be the one on screen. */
  { key: 'skills', label: 'Skills and competencies', where: 'info',
    keys: ['skills', 'competencies'],
    /* 🚩 THE WHOLE CHIP, NOT A FINGERPRINT — and this cost a crash before it was
       a comment (2026-10-21). `get` first returned `id:level` STRINGS, which
       compares perfectly and cannot be put back: `discard()` writes whatever
       `get` produced, so `state.skills` became `{s: […], c: […]}` and the next
       render died on `(r.skills || []).map is not a function`.
       The rule the object editor's `source` field already states: **A COMPOSITE
       FIELD MUST SAY HOW TO PUT ITSELF BACK**, and what it hands over has to
       carry everything the form needs to RENDER, not just enough to compare. */
    get: r => ({
      s: (r.skills || []).map(x => ({ id: x.id, name: x.name, level: x.level == null ? null : x.level })),
      c: (r.competencies || []).map(x => ({ id: x.id, name: x.name, level: x.level == null ? null : x.level })),
    }),
    set: (r, v) => {
      r.skills = ((v && v.s) || []).map(x => Object.assign({}, x));
      r.competencies = ((v && v.c) || []).map(x => Object.assign({}, x));
    },
    show: v => {
      const s = (v && v.s) ? v.s.length : 0;
      const c = (v && v.c) ? v.c.length : 0;
      if (!s && !c) { return 'None'; }
      return [s ? `${s} skill${s === 1 ? '' : 's'}` : '',
              c ? `${c} competenc${c === 1 ? 'y' : 'ies'}` : ''].filter(Boolean).join(', ');
    } },

  /* ---- Course Configuration · the settings page -------------------------- */
  { key: 'code', label: 'Course Code', where: 'settings' },
  { key: 'spaceId', label: 'Space', where: 'info',   /* overview form since 2026-12-15 */
    show: id => {
      if (!id) { return 'No space'; }
      const all = (window.LMSSpaceStore && LMSSpaceStore.all) ? LMSSpaceStore.all() : [];
      const hit = all.find(s => s.id === id);
      return (hit && hit.name) || id;
    } },
  /* CATEGORY IS MULTI AND STORED TWICE — `folderId` is the first of them, which
     is what the column, the filter and `GLB-30`'s cards read. The field's
     comparable value is *the categories this course is in*, so it asks
     `folderIdList()`'s question rather than reading either key: a course saved
     before Category went multi has `folderId` and no array, and comparing the
     raw key would report a change nobody made on its first save. Same shape, and
     the same bug, as `folderIds` in `lo-authoring-panel.js`. */
  { key: 'folderId', label: 'Category', where: 'settings', keys: ['folderId', 'folderIds'],
    get: r => ((r.folderIds && r.folderIds.length) ? r.folderIds.slice()
             : (r.folderId ? [r.folderId] : [])),
    set: (r, v) => {
      const ids = (v || []).slice();
      r.folderIds = ids;
      r.folderId = ids.length ? ids[0] : null;
    },
    show: ids => {
      const names = (ids || []).map(id => {
        const f = (window.LMSFolders && LMSFolders.byId) ? LMSFolders.byId(id) : null;
        return (f && f.name) || id;
      });
      return names.length ? names.join(', ') : 'Not filed';
    } },
  { key: 'difficultyLevel', label: 'Difficulty Level', where: 'settings', show: UP_PICK(DIFFICULTY) },
  /* The form calls the field *Linked Tags / Topics* and the record calls the
     column `tags`; the key follows the form, for the reason at the top of the
     table. */
  { key: 'topics', label: 'Linked Tags / Topics', where: 'settings', keys: ['tags'],
    get: r => (r.tags || []).slice().sort(),
    set: (r, v) => { r.tags = (v || []).slice(); },
    show: v => ((v && v.length) ? v.join(', ') : 'None') },
  { key: 'availableLanguages', label: 'Available languages', where: 'settings',
    show: v => ((v && v.length) ? v.join(', ') : 'None') },
  { key: 'defaultLanguage', label: 'Default language', where: 'settings' },
  { key: 'durationMinutes', label: 'Estimated Training Duration', where: 'settings',
    show: v => (v == null ? 'Not set'
      : (window.LMSLoPreview ? LMSLoPreview.durationLabel(v) : `${v} min`)) },
  { key: 'credits', label: 'Course Credits', where: 'settings', show: UP_NUM('') },
  /* THE WINDOW, as one field. The form draws a date RANGE under one label, and a
     from-date that moved while the to-date did not is one edit to one control —
     two chips under one picker would read as two separate changes. */
  { key: 'courseValidityFrom', label: 'Course Validity', where: 'settings',
    keys: ['courseValidityFrom', 'courseValidityTo'],
    get: r => ({ from: r.courseValidityFrom || null, to: r.courseValidityTo || null }),
    set: (r, v) => {
      r.courseValidityFrom = (v && v.from) || null;
      r.courseValidityTo = (v && v.to) || null;
    },
    show: v => {
      if (!v || !v.from) { return 'Not set'; }
      return `${v.from} → ${v.to || 'no end date'}`;
    } },
  { key: 'enrollmentValidityDays', label: 'Enrolment Validity', where: 'settings',
    show: v => (v == null ? 'Not set' : `${v} day${v === 1 ? '' : 's'}`) },
  { key: 'provider', label: 'Provider', where: 'settings' },
  { key: 'enrollmentApprovalRequired', label: 'Requires enrolment approval',
    where: 'settings', show: UP_ONOFF },
  { key: 'enrollmentApprovals', label: 'Approval chain', where: 'settings', show: UP_PICK(APPROVALS) },
  { key: 'prerequisiteCourseIds', label: 'Prerequisite courses', where: 'settings',
    get: r => (r.prerequisiteCourseIds || []).slice().sort(),
    set: (r, v) => { r.prerequisiteCourseIds = (v || []).slice(); },
    show: ids => {
      if (!ids || !ids.length) { return 'None'; }
      const titles = ids.map(id => {
        const rec = window.LMSCourseStore ? LMSCourseStore.get(id) : null;
        return (rec && rec.details && rec.details.title) || id;
      });
      return titles.join(', ');
    } },
  { key: 'sequencing', label: 'Navigation', where: 'settings', show: UP_PICK(SEQUENCING) },
  { key: 'completionRule', label: 'Completion Rule', where: 'settings', show: UP_PICK(COMPLETION) },
  { key: 'completionItems', label: 'Items that must be completed', where: 'settings',
    get: r => (r.completionItems || []).slice().sort(),
    set: (r, v) => { r.completionItems = (v || []).slice(); },
    show: v => ((v && v.length) ? `${v.length} item${v.length === 1 ? '' : 's'}` : 'None') },
  { key: 'completionThreshold', label: 'Percentage required', where: 'settings', show: UP_NUM('%') },
  { key: 'accessRetention', label: 'Access after completion', where: 'settings', show: UP_ONOFF },
  { key: 'retakeAllowed', label: 'Allow retake', where: 'settings', show: UP_ONOFF },
  { key: 'recurrenceMonths', label: 'Recurrence interval', where: 'settings',
    show: v => (v == null ? 'Does not recur' : recurrenceLabel(v)) },
  { key: 'acknowledgementRequired', label: 'Acknowledgement required', where: 'settings', show: UP_ONOFF },
  { key: 'acknowledgementStatement', label: 'Acknowledgement statement', where: 'settings', show: UP_TEXT },
  { key: 'scoreCalculation', label: 'Score Calculation', where: 'settings', show: UP_PICK(SCORE_CALC) },
  { key: 'evaluatorRole', label: 'Evaluator', where: 'settings', show: UP_PICK(EVALUATORS) },
  { key: 'passingScore', label: 'Passing Score', where: 'settings', show: UP_NUM('%') },
  { key: 'attemptLimitPerAssessment', label: 'Attempt Limit per assessment',
    where: 'settings', show: UP_NUM('') },
  { key: 'certificateEnabled', label: 'Issue a certificate on completion',
    where: 'settings', show: UP_ONOFF },
  { key: 'certificateTemplate', label: 'Template', where: 'settings', show: UP_PICK(CERT_TEMPLATES) },
  { key: 'certificateValidityMonths', label: 'Certificate Validity', where: 'settings',
    show: v => (v == null ? 'Never expires' : `${v} month${v === 1 ? '' : 's'}`) },
  { key: 'surveyEnabled', label: 'Post-completion survey', where: 'settings', show: UP_ONOFF },
  { key: 'surveyTemplate', label: 'Form', where: 'settings',
    show: UP_PICK([['default', 'Global default (minimal)'], ['detailed', 'Detailed']]) },
  { key: 'courseRating', label: 'Course rating and comments', where: 'settings', show: UP_ONOFF },
  /* The tenant's own fields. Counted rather than named for the reason resources
     are in the object dialog: this changes by gaining and losing ROWS, and a
     list of parameter keys in a 12px chip is not readable. */
  { key: 'customFields', label: 'Custom fields', where: 'settings',
    /* The ROWS, normalised — not `key=value` strings. Same rule as `skills`
       above: `get` feeds `discard()`, so a rendering of the value is not a value.
       In insertion order, deliberately: the order is the admin's and a sort
       would make reordering the fields invisible. */
    get: r => (r.customFields || []).map(f => ({ key: f.key, value: f.value == null ? '' : f.value })),
    set: (r, v) => { r.customFields = (v || []).map(f => Object.assign({}, f)); },
    show: v => ((v && v.length) ? `${v.length} field${v.length === 1 ? '' : 's'}` : 'None') },
];

/* =============================================================================
   WHAT MOVES A COURSE'S VERSION (owner call 2026-10-21)
   -----------------------------------------------------------------------------
   The owner's list, verbatim in shape:

     MINOR — no version upgrade
       course metadata (name, code, description, thumbnail, provider, category…)
       · skill/competency mapping · difficulty level · access retention · credits
       · navigation · language · enrolment and validity · certificate and
       recurrence · review/feedback and rating · every other configuration
       setting in the versioning matrix

     MAJOR — upgrades the version
       adding a learning object · removing a tagged learning object · replacing a
       placement with another object · RE-ORDERING placements · modifying the
       completion rule

   🚩 **FOR A COURSE, MINOR IS THE DEFAULT AND MAJOR IS THE SHORT LIST — THE
   EXACT INVERSE OF A LEARNING OBJECT.** `TRACKED` in `lo-authoring-panel.js`
   flags what is minor and lets major be the default, because for an object the
   one thing that matters (the attached file) is major and everything round it is
   not. A course is the other shape: its fields are almost all metadata and
   configuration, and what makes a course a different course is its CONTENT —
   which does not live in the field table at all. Flagging 38 of 41 entries
   `minor: true` would be 38 chances to forget one, and forgetting one means a
   silent version bump nobody can explain.

   So the table declares nothing and this set declares the exception. The same
   test still decides membership: **did a learner who completed this course
   complete something different?** A renamed course, a re-filed category, a new
   certificate template — no. A lesson added or taken away, the running order
   changed, the bar for completion moved — yes.

   🚩 **THE COMPLETION RULE IS THE GROUP, NOT THE ONE FIELD.** The owner wrote
   *modifying the completion rule*; the form draws that as three dependent
   controls — the rule, the items it names, and the percentage it requires — and
   they are one answer to one question. Moving the threshold from 80% to 90% is
   not a setting change, it is a learner who had completed the course no longer
   having completed it, which is the test above answered yes. The other two
   fields in that settings section (`sequencing`, labelled *Navigation*, and
   `accessRetention`) are named MINOR in the owner's list and stay minor, which
   is what makes this a group rather than a section. §12.194 records it for
   confirmation.

   🚩 STRUCTURE IS MAJOR AND IS NOT IN THIS SET, because it is not a field — see
   `contentDelta` and `courseVersionMoves`.
   ============================================================================= */
const COURSE_MAJOR_KEYS = new Set(['completionRule', 'completionItems', 'completionThreshold']);

/* Stamped rather than typed, for the reason the block above gives. A pass over
   the table beats 38 repetitions of one flag. */
COURSE_TRACKED.forEach(f => { f.minor = !COURSE_MAJOR_KEYS.has(f.key); });

/* State keys a tracked entry reads — `keys` where it declares them, its own key
   otherwise. Used by `trackedCopy` and by the discard, both of which move state
   COLUMNS rather than form fields. */
const trackedKeys = f => (f.keys || [f.key]);

/* 🚩 THE RULE A COMPOSITE FIELD HAS TO FOLLOW, CHECKED RATHER THAN REMEMBERED.
   ---------------------------------------------------------------------------
   `get` feeds three things — the comparison, the baseline snapshot AND
   `discard()` — so an entry that folds several columns into one comparable value
   must also declare `set`, or discarding writes that synthetic value to the form
   key and leaves the real columns holding the edit. It is not a quiet failure:
   `skills` shipped with a string fingerprint and no `set` for one afternoon, and
   the first discard put `{s: […], c: […]}` into `state.skills` and killed the
   next render.

   One line at module scope beats a comment: it names the offender in the console
   the first time the file is loaded, which is before anybody can press Discard.
   Not a throw — a mis-declared field should not take the builder down with it. */
(function checkTrackedSetters() {
  const bad = COURSE_TRACKED.filter(f => {
    if (typeof f.set === 'function') { return false; }
    const keys = trackedKeys(f);
    return typeof f.get === 'function' && (keys.length !== 1 || keys[0] !== f.key);
  }).map(f => f.key);
  if (bad.length && window.console) {
    console.warn('[GLB-45] COURSE_TRACKED entries need a `set` to be discardable:', bad.join(', '));
  }
})();

/* ---- 2 · The committed buffer -------------------------------------------
   A copy of the tracked state columns as of the last commit point. The diff runs
   against THIS and not against live `state`; see the section header for why, and
   `commitCourseEdits` for the three places it moves.
   ------------------------------------------------------------------------- */
let committedCourse = null;
/* Per-placement overrides at the same moment, keyed by object id. */
let committedPlacements = {};
/* 🚩 THE OVERRIDES THE OPEN PANE WOULD WRITE IF IT SAVED RIGHT NOW — `{ id,
   overrides }`, or null when no pane is editing a placement (owner call
   2026-10-26: *"now that we are showing previous value live on edit, the alert
   icon also appear immediately as soon as the changes are detected"*).
   ---------------------------------------------------------------------------
   A THIRD buffer beside the committed copy, and it earns its place the same way
   that one does: the node does not hold a placement's edits until save, so
   anything that wants to know *is this row different RIGHT NOW* has nowhere
   else to read. The 2026-10-22 live-chips call solved this inside the pane by
   handing `placementChanges` a record; the rail is outside the pane, is painted
   by a different module, and had no such route — so the value the pane derives
   is kept here for the frame or two the rail needs it.

   🚩 IT IS WRITTEN BY `pendingChanges`, the hook the pane already calls on
   every keystroke, rather than by a second derivation on a second signal. Two
   places computing *what would this placement override* is how the chip under
   the name and the mark on the rail start disagreeing about the same edit —
   which is the bug being fixed, in its next form.

   Cleared wherever the pane stops being about this placement — a new mount and
   a release — and NOT on save, which looks like the obvious third one and is
   wrong. `committedPlacements` only moves at a commit point (`commitCourseEdits`
   — a view switch, a persist, a load), and a pane save is none of them: the
   overrides are on the node and the committed copy has not caught up, so
   clearing here would take the mark off a row that genuinely differs and leave
   it off until the admin happened to switch views. The buffer is re-derived
   from the live record on the next keystroke anyway, which after a save equals
   what was saved. A stale entry here is a mark that will not go away; clearing
   it too eagerly is a mark that never arrives. */
let livePlacement = null;
/* 🚩 `pendingCourseCache` STOOD HERE and went with the committed reading on
   2026-10-26 — see the note where `pendingCourseChanges` used to be. */

function trackedCopy(src) {
  const out = {};
  COURSE_TRACKED.forEach(f => {
    trackedKeys(f).forEach(k => { out[k] = cloneValue(src[k]); });
  });
  return out;
}

/** Flatten a two-level outline to its object/assessment/ILT nodes. */
function flattenOutline(outline) {
  const out = [];
  (outline || []).forEach(n => {
    if (n.kind !== 'section') { out.push(n); }
    else { (n.items || []).forEach(i => out.push(i)); }
  });
  return out;
}

/**
 * Every placement's overrides, copied, keyed by the object they point at.
 *
 * @param nodes a flat node list; defaults to the LIVE outline. The parameter
 *   exists for `setCourseStatus`, which publishes the STORED course rather than
 *   the one on screen — see the note there.
 *
 * 🚩 KEYED BY OBJECT ID, which assumes one placement per object in a course.
 * That assumption is not new: `outlineNodeFor` has found nodes by `ref` since
 * placements were built, so the whole override mechanism already shares it. Two
 * placements of one object would collapse to the last one here, as they already
 * do there. §12.
 */
function placementCopy(nodes) {
  const out = {};
  (nodes || allObjects()).forEach(o => {
    if ((o.itemType || 'object') !== 'object' || o.pending) { return; }
    out[o.ref || o.id] = cloneValue(o.overrides || {}) || {};
  });
  return out;
}

/**
 * The same stamp for the VERSION PINS — which placement was published on which
 * library version (2026-10-27).
 *
 * 🚩 A SECOND MAP AND NOT A KEY IN THE FIRST, for the reason `publishedOutline`
 * is also its own: `placementCopy`'s values ARE override maps and get merged
 * into a record by `placementRecord`. A `version` smuggled in there would reach
 * the record as a field, and the one thing a baseline must not do is invent a
 * value that was never on it.
 *
 * Written wherever `placementCopy` is — they are one fact about one moment, and
 * a pin stamped at a different instant from the overrides beside it is how a
 * placement starts reporting an update nobody made.
 */
function placementVersionCopy(nodes) {
  const out = {};
  (nodes || allObjects()).forEach(o => {
    if ((o.itemType || 'object') !== 'object' || o.pending) { return; }
    const v = effectiveVersion(o);
    if (v) { out[o.ref || o.id] = v; }
  });
  return out;
}

/**
 * The work on screen becomes work this page will report.
 *
 * 🚩 THREE CALL SITES AND NO MORE: `selectView` (and `openObjectPanel`, which
 * switches the view by hand), `persist`, and `loadCourse`. A fourth would start
 * reporting keystrokes — see the section header.
 */
/* 🚩 THE COURSE HALF OF THIS NO LONGER HAS A READER (2026-10-26) — the
   chips, the banner and the step marks read live `state` now, see the note
   where `pendingCourseChanges` used to be. `committedPlacements` is still the
   outline rail's reading for every row the pane is not open on, so the function
   stays and `committedCourse` is written beside it rather than being half
   removed. */
function commitCourseEdits() {
  committedCourse = trackedCopy(state);
  committedPlacements = placementCopy();
}

/**
 * Stamp the course's current values as the published baseline.
 *
 * 🚩 ONLY WHERE THE COURSE BECOMES PUBLISHED — `doPublish`, `setCourseStatus`,
 * and the load-time backfill below. The module's header is the argument: a draft
 * save must never move this, or *Previous:* stops meaning *what learners are
 * getting* and starts meaning *what the last person typed*.
 *
 * The placements go with it in the same breath. Two keys and one call site is
 * the point — a course's unpublished changes are its fields AND its outline's
 * local edits, and a baseline that covered one of them would make the structure
 * panel and the form disagree about when the course was last published.
 */
function stampCoursePublished() {
  if (!window.LMSUnpublished) { return; }
  /* 🚩 THE PENDING PIN BECOMES THE REAL ONE FIRST (2026-10-27). Publishing is
     the moment an adopted version reaches learners, so this is where
     `versionPending` stops being a draft intention and becomes what the course
     IS on — and it has to happen BEFORE the stamp below, or the baseline would
     record the old pin and the freshly published course would report its own
     update as still pending. */
  allObjects().forEach(o => {
    if ((o.itemType || 'object') !== 'object' || o.pending) { return; }
    if (o.versionPending) { o.version = o.versionPending; delete o.versionPending; }
  });
  state[UNPUB_KEY] = LMSUnpublished.snapshot(state, COURSE_TRACKED)[UNPUB_KEY];
  state.publishedPlacements = placementCopy();
  state.publishedVersions = placementVersionCopy();
  /* 🚩 THE ORDER, SEPARATELY FROM THE OVERRIDES (2026-10-21), because
     RE-ORDERING IS A MAJOR CHANGE and a map keyed by object id cannot see one:
     the same five ids in a different sequence are the same five keys. A flat
     list of refs in outline order catches every move that matters — within a
     section, between sections, and a whole section being dragged, since
     `allObjects()` walks the tree in render order. Sections themselves are not
     recorded: a renamed or re-described section is metadata, and a MOVED one
     shows up here as its objects moving, which is the thing a learner meets. */
  state.publishedOutline = outlineRefs();
  /* 🚩 AND THE WHOLE TREE WITH IT (2026-10-27), which is what makes *discard
     everything* possible at all. `publishedOutline` is a flat list of ids — it
     can SEE a reorder and cannot UNDO one, and it knows nothing about sections,
     overrides or version pins. The tree holds all four, so restoring it puts
     membership, order, every placement's course-local edits and every version
     pin back in a single assignment. A deep clone, or the baseline would be the
     live array and would move with it. */
  state.publishedOutlineTree = cloneValue(state.outline) || [];
  commitCourseEdits();
}

/** The outline as an ordered list of object ids — the shape a reorder is visible in. */
function outlineRefs() {
  return allObjects()
    .filter(o => (o.itemType || 'object') === 'object' && !o.pending)
    .map(o => o.ref || o.id);
}

/** What the committed course holds that the published version does not. */
/* 🚩 THE COMMITTED READING IS GONE (owner call 2026-10-26: *"live edit
   marker should also work for course details and course configuration"*).
   -----------------------------------------------------------------------------
   `pendingCourseChanges()` stood here and diffed `committedCourse` — the
   tracked columns as of the last COMMIT POINT — so the chips, the banner and
   the step marks all reported work that had been PUT DOWN and stayed quiet
   about the field under the caret. That was a real argument and it is written
   out below on `liveCourseChanges`; it has now lost twice. The object pane went
   live on 2026-10-22, the outline rail's mark followed it earlier today, and
   this is the same call reaching the last surface that waited: an admin typing
   into Course Name watched the pane beside them light up and their own form say
   nothing.

   So the readers — `coursePrevSlot` (and its field-level `revertCourseField`),
   `stepUnpubNote`, `allCourseChanges` for the shell banner — all read
   `liveCourseChanges()` now, and `pendingCourseChanges` is deleted rather than
   left as a second answer to one question. (`courseBannerHtml` and
   `discardCourseChanges` were two more readers until the per-surface banners
   were removed on 2026-11-02 — see their tombstones.) `committedCourse` keeps being written by `commitCourseEdits` (which
   must run anyway, for `committedPlacements`) and has no reader left on the
   course half; left in place because the placement half of that function is
   load-bearing and a half-removed buffer is worse than an unread one.

   🚩 `pendingCourseCache` WENT WITH IT, and is not replaced. It existed
   because `field()` asks ~40 times per settings repaint — true, and the diff it
   was saving is 41 small fields, so the cache was buying microseconds at the
   price of an invalidation rule. A live reading needs that rule to be right on
   every keystroke rather than at three commit points, which is a much easier
   thing to get wrong than it is to be slow. */

/**
 * What the course WOULD publish right now — live `state`, uncommitted edits and
 * all.
 *
 * 🚩 THE BANNER AND THE PUBLISH DIALOG ASK DIFFERENT QUESTIONS, and answering
 * both with one diff is wrong in a way that only shows up at the last moment.
 * The banner reports work that has been PUT DOWN (see the commit point) and must
 * stay quiet about the field under the caret. A publish is about to write live
 * state, so its summary has to read live state — otherwise an admin who fixes
 * the last two settings and presses Save and Publish in the same breath gets a
 * summary that names neither, which is the one moment the summary exists for.
 *
 * `lo-authoring-panel.js` draws the identical line between `pendingChanges()`
 * and `liveChanges()`, and for the identical reason — recorded there on
 * 2026-10-13 after the same bug reached the owner.
 */
/**
 * Has this course EVER been live?
 *
 * 🚩 THE STATUS IS WHAT KNOWS, and `unpublished` counts — it is the state a
 * published course is taken DOWN to, so a course sitting in it has already been
 * seen, enrolled in and reported on. The baseline is the fallback and not the
 * primary test for the reason §12.55 records: a missing snapshot means *we have
 * not recorded it*, never *it did not happen*, and a course published before
 * `GLB-45` existed has no snapshot at all.
 *
 * 🚩 `archived` COUNTS, AND IT IS THE ONE GUESS HERE. A draft can be archived
 * without ever going live, so the status does not actually answer the question
 * — and `crs_6` in the seed proves the data cannot either: archived, v4, and no
 * baseline recorded. What settles it is the ASYMMETRY of being wrong. Locking
 * the code of an archived course that was never published costs nothing
 * anybody will ever notice; unlocking one that WAS published lets somebody
 * rename the key a finance report joins on. And it is self-correcting:
 * restoring an archived course puts it back in a status this function reads
 * honestly, so a never-published one unlocks the moment it is in use again.
 *
 * Lifted from `learning-object-page.js`'s `everLive`, which draws the same line
 * for the same reason (its list is `published`/`unpublished`, because an object
 * is not the thing a report joins on); kept as two copies rather than a shared
 * helper because the two records' status vocabularies are allowed to diverge
 * and a shared predicate would quietly stop them.
 */
function everLive() {
  return state.status === 'published' || state.status === 'unpublished'
      || state.status === 'archived'
      || (!!window.LMSUnpublished && LMSUnpublished.published(state));
}

function liveCourseChanges() {
  if (!window.LMSUnpublished || !state[UNPUB_KEY]) { return []; }
  return LMSUnpublished.diff(
    Object.assign({}, trackedCopy(state), { [UNPUB_KEY]: state[UNPUB_KEY] }), COURSE_TRACKED);
}

/**
 * The `Previous:` chip for one form key, in a SLOT that is always rendered.
 *
 * 🚩 THE SLOT IS WHY THE CHIP CAN APPEAR AS YOU TYPE (2026-10-26). The form
 * is not re-rendered on a keystroke and must not be — the caret is in it — so a
 * chip that is only emitted when there is something to say has nowhere to be
 * put when there starts being something. `lms-authoring-panel.js` hit this
 * exact wall on 2026-10-22 and answered it the same way; the class is that
 * one's, verbatim, because this is the same slot doing the same job and a
 * second name for it is how the two patchers start disagreeing.
 *
 * `data-prev-val` carries the previous VALUE so `syncCoursePending` can tell
 * *nothing changed* from *the chip is already right* without comparing markup
 * the browser has reformatted. An empty slot has no box.
 */
/* The previous VALUE for one key, as text. `GLB-45`'s diff already computed it
   (`previousText`); this is the same one-liner `lo-authoring-panel.js` keeps as
   `prevOf`, and both exist so the slot's `data-prev-val` and the chip inside it
   can never be derived differently. */
function coursePrevOf(changes, key) {
  const hit = (changes || []).find(c => c.key === key);
  return hit ? String(hit.previousText == null ? '' : hit.previousText) : '';
}

/* `line-arrow-rotate-right-2`, the node's own reset glyph — the same inline SVG
   `lo-authoring-panel.js` draws as `I.revert`, because this is that editor's
   field-level revert arriving on the course form (owner call 2026-11-02) and
   two drawings of one control is how they start meaning different things. */
const REVERT_ICON = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
  + ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>';

/* What the `.lms-prev-slot` holds: the `Previous:` chip, and — new on 2026-11-02
   — a revert button beside it. ONE helper, so the full render (`coursePrevSlot`)
   and the keystroke patch (`syncCoursePending`) cannot draw the slot two ways;
   the identical split `lo-authoring-panel.js` keeps with `slotInnerHtml`.
   The button rides the chip's own 20px line (see `.lms-prev-slot .lms-revert`) —
   the CONTENT case the object editor already styles, where there is no input
   edge to hang a 32px control on. Absent when there is no change, because the
   whole slot is. */
function coursePrevSlotInner(key, val) {
  if (!val || !window.LMSUnpublished) { return ''; }
  /* The chip alone while the edit waits on this admin (`GLB-57`, 2026-12-02):
     the same reason the banner drops its discard — reverting the maker's field
     is not the approver's answer; *Send Back* is. */
  if (isReviewing()) { return LMSUnpublished.chipHtml(val); }
  return LMSUnpublished.chipHtml(val)
    + `<button class="lms-revert" type="button" data-cb-revert="${esc(key)}"
         aria-label="Revert to the published value" data-tooltip="Revert">${REVERT_ICON}</button>`;
}

function coursePrevSlot(key, changes) {
  if (!window.LMSUnpublished) { return ''; }
  const list = changes || liveCourseChanges();
  const val = coursePrevOf(list, key);
  return `<span class="lms-prev-slot" data-prev-for="${esc(key)}" data-prev-val="${esc(val)}">${
    coursePrevSlotInner(key, val)}</span>`;
}

/**
 * Put ONE course field back to what the published course says — the field-level
 * undo that replaces the per-surface banner (owner call 2026-11-02: *"user has
 * option to revert at field level"*, with the banner removed).
 *
 * 🚩 NO CONFIRM, like the object editor's `revertField` and for the same reason:
 * it moves one field whose old value is on screen in the chip beside the button,
 * and typing is the undo. The banner's Discard asked first because it threw away
 * a whole form with nowhere to recover it; this is not that.
 * 🚩 NOT A PERSIST. It behaves like any other edit on this form — `state` moves,
 * the course is marked dirty, and the next save writes it. `touch()` reclears the
 * chip through `syncCoursePending` (the field stops differing from the baseline),
 * and `renderAll` puts the published value back into the control.
 * 🚩 THROUGH THE MODULE over a one-field subset, so a composite field (`skills`,
 * the validity window, the category pair) goes back through its own `set` — the
 * rule `checkTrackedSetters` enforces, and the same call `discardAllCourseChanges`
 * makes over the whole table.
 */
function revertCourseField(key) {
  if (!window.LMSUnpublished) { return; }
  const field = COURSE_TRACKED.find(f => f.key === key);
  if (!field) { return; }
  if (!liveCourseChanges().some(c => c.key === key)) { return; }
  const back = LMSUnpublished.discard(
    Object.assign({}, trackedCopy(state), { [UNPUB_KEY]: state[UNPUB_KEY] }), [field]);
  trackedKeys(field).forEach(k => { state[k] = back[k]; });
  touch();
  renderAll();
}

/* 🚩 `courseBannerHtml` / `courseBannerInnerHtml` DELETED 2026-11-02 (owner
   call: *"remove this banner for course details page edits… Details +
   Configuration"*). They drew the per-surface `GLB-45` banner — one `.cb-unpub-
   slot` per form, scoped to that form's fields, with a *Discard all changes* for
   them. Both are gone: a field is now reverted at the field (`revertCourseField`
   + the revert button in `coursePrevSlot`), and the whole record is still
   reported and discarded by the SHELL banner (`shellBannerInnerHtml`,
   `#cbUnpubAll`). What these two were — a Discard scoped between the field and
   the record — is the term the owner removed. `.cb-unpub-slot` and `data-cb-
   banner` have no emitter left; the CSS rule for the slot is kept harmless. */

/* The groups `GLB-45` folds a course diff into — the two surfaces that edit one,
   named as the stepper names them. `groupChanges` does the folding; it is shared
   with the object dialog so the two publish summaries cannot describe one field
   table differently. */
/* 🚩 THE OWNER'S ORDER, AND IT IS NOT THE STEPPER'S BY ACCIDENT (2026-10-21):
   *Course Details · Course Content · Course Configuration*. It is steps 1, 2 and
   3 — what the course IS, what is in it, how it behaves — so the summary reads
   back as a walk through the builder the admin has just come out of, rather
   than as two field groups with the content bolted on the end, which is where
   it was. `Course Content` is appended by the caller because it is not a field
   group; the slot it lands in is reserved by putting Configuration last. */
/* 🚩 `icon` ADDED 2026-10-22, for `GLB-45`'s change CARDS — the same table
   serves the publish summary's cards and `discardCourseChanges`'s label
   lookup, so the two cannot name one surface differently. The glyphs are the
   object dialog's: a document for what the course IS, a gear for how it
   behaves. (`Course Content` is not here — see the splice in the summary.) */
const COURSE_CHANGE_GROUPS = [
  { where: 'info',     label: 'Course Details',       icon: 'file' },
  { where: 'settings', label: 'Course Configuration', icon: 'gear' },
];

/* 🚩 `discardCourseChanges(where)` DELETED 2026-11-02 with the per-surface
   banners that were its only caller (owner call). It put ONE form's tracked
   fields back to the published course and asked first through `GLB-11` — the
   form-scoped Discard the banner carried. Its two replacements already
   existed: `revertCourseField` for a single field (no confirm — the old
   value is in the chip and typing is the undo) and `discardAllCourseChanges`
   for the whole record from the shell banner. A Discard scoped to one of
   two forms was the middle term the owner removed. `COURSE_CHANGE_GROUPS`
   stays — the publish summary and the shell discard still read it. */

/* =============================================================================
   DISCARDING THE WHOLE COURSE  (owner call 2026-10-27)
   -----------------------------------------------------------------------------
   *"when there are any changes in the course, there is no way to discard all
   changes at once, so move this section a little down and have a banner at top
   level to discard all changes done to this course in all sections at once."*

   🚩 THIS DOES NOT CONTRADICT `courseBannerHtml`'s RULE — it is the reason that
   rule held. That note refuses a discard-everything button ON a per-surface
   banner, because *a control whose blast radius depends on where you happen to
   be standing* is the thing to avoid. This one is not standing anywhere: it
   lives in the SHELL, above both panels and outside all three surfaces, where
   its subject is unambiguously the record. The three scoped banners keep their
   scoped Discards and say the same thing about less.

   🚩 AND IT RESTORES THE OUTLINE TREE, NOT A LIST OF FIELDS. A course's
   unpublished changes are its own fields PLUS everything on the outline —
   membership, order, each placement's overrides and each version pin — and
   three separate undos run in sequence is three chances to leave one behind.
   `publishedOutlineTree` is the whole of the second half in one assignment.
   ============================================================================= */

/** Every surface's diff at once: the two field groups and the outline. */
function allCourseChanges() {
  const fields = window.LMSUnpublished ? liveCourseChanges() : [];
  const content = contentDelta();
  const groups = COURSE_CHANGE_GROUPS
    .map(g => ({ label: g.label, n: fields.filter(c => c.where === g.where).length }))
    .filter(g => g.n);
  if (content) { groups.splice(1, 0, { label: 'Course Content', text: content.text }); }
  return { fields, content, groups };
}

/**
 * The shell banner — one sentence about the whole record, with one way out.
 *
 * 🚩 IT NAMES THE SECTIONS, not a field count. The scoped banners already say
 * *this form has changes*; what this one adds is the thing none of them can —
 * *and so do the other two*. A bare count would be the same information the
 * step notes already carry, one line higher up.
 */
function shellBannerInnerHtml(summary) {
  if (!window.LMSUnpublished) { return ''; }
  /* Submitted and waiting (owner call 2026-12-24): the owner's sentence and
     *Recall*, whatever the diff says — no discard, nothing here is editable. */
  if (isPendingApproval()) {
    return LMSUnpublished.bannerHtml(LMSApproval.pendingBanner('course', state.id));
  }
  const sum = summary || allCourseChanges();
  if (!sum.groups.length) { return ''; }
  const names = sum.groups.map(g => g.label);
  const where = names.length === 1 ? names[0]
    : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  /* 🚩 NO `discardLabel` ANY MORE (2026-10-28). These were the words this
     banner asked for on 2026-10-27, and they became `GLB-45`'s DEFAULT the next
     day on the owner's call — the reasoning turned out to hold for every
     caller, not just this one. Passing them again would be an override that
     happens to match, which is the state the two were in for one day and is
     how a shared default quietly stops being shared. */
  /* While the edit waits on this admin (`GLB-57`, 2026-12-02) the banner
     says whose it is, and offers no discard: the approver refuses with
     *Send Back*, not by throwing the maker's work away. */
  if (isReviewing()) {
    return LMSUnpublished.bannerHtml({ text: LMSApproval.reviewBannerText('course', state.id), discard: false });
  }
  return LMSUnpublished.bannerHtml({
    text: `This course has unpublished changes in ${where}`,
  });
}

/**
 * Put the WHOLE record back to what the published course shows.
 *
 * 🚩 THE OUTLINE GOES BACK AS A TREE. Everything a course holds about its
 * content lives on those nodes, so one assignment undoes the lot — including
 * objects ADDED since the publish, which simply are not in the baseline, and
 * pending objects created in this session, which have never been anywhere
 * else. The confirm says so; a discard that silently kept a row the admin had
 * added would be the one case where *all changes* meant *most changes*.
 *
 * 🚩 AND IT DEGRADES RATHER THAN LYING. A course whose baseline predates the
 * tree (2026-10-27) can still have its FIELDS and its placements restored from
 * the maps that have always been stamped — what it cannot undo is membership
 * and order, so that case says what it is about to do instead of quietly doing
 * less than the button promises.
 */
function discardAllCourseChanges() {
  if (!window.LMSUnpublished) { return; }
  const sum = allCourseChanges();
  if (!sum.groups.length) { return; }
  const tree = state.publishedOutlineTree;
  const lines = sum.groups.map(g => `${g.label} (${g.text || `${g.n} field${g.n === 1 ? '' : 's'}`})`);
  /* ONE LINE PER SECTION, not per field. The shell dialog's subject is the whole
     record — three sections with a dozen fields between them would be a list
     nobody finishes, and the scoped dialogs already name fields. The DETAIL is
     what the section is losing, in that section's own vocabulary: field names
     for a form, the outline's own *2 added, order changed* for the content. */
  const rows = sum.groups.map(g => ({
    label: g.label,
    detail: g.text || sum.fields.filter(c => (COURSE_CHANGE_GROUPS
      .find(x => x.label === g.label) || {}).where === c.where).map(c => c.label).join(', '),
  }));

  LMSConfirm.open({
    title: 'Discard All Unpublished Changes?',
    bodyHtml: LMSUnpublished.discardBodyHtml({
      lead: 'Everything in this course goes back to what the published version shows.',
      rows,
      notes: [
        tree
          ? 'Items added since the last publish are removed, and any object created here is discarded with them.'
          : 'Fields and item edits go back. Items added, removed or re-ordered since the last publish stay as they are.',
        'The published course is untouched — learners see no change either way.',
        'The library copies of these learning objects are untouched too.',
      ],
    }),
    confirmLabel: 'Discard all changes',
    danger: true,
    onConfirm() {
      /* FIELDS — both groups through the module, so composite fields go back
         through their own `set`. The same call `discardCourseChanges` makes,
         over the whole table rather than one `where`. */
      const back = LMSUnpublished.discard(
        Object.assign({}, trackedCopy(state), { [UNPUB_KEY]: state[UNPUB_KEY] }), COURSE_TRACKED);
      COURSE_TRACKED.forEach(f => { trackedKeys(f).forEach(k => { state[k] = back[k]; }); });

      /* THE OUTLINE — one assignment where the baseline allows it, and the
         per-placement restore where it does not. */
      if (tree) { state.outline = cloneValue(tree) || []; }
      else { allObjects().slice().forEach(o => restorePlacementToBaseline(o.ref || o.id)); }

      commitCourseEdits();
      persist();
      /* The pane is an EDITOR standing on a node this has just replaced, so it
         is released rather than repainted — the same move the scoped placement
         discard makes, for the same reason. `renderView` remounts it on
         whatever the restored outline holds, or on nothing if the row it was
         open on was added since the publish. */
      releasePaneEditor();
      renderAll();
      if (window.LMSAuditLog) {
        LMSAuditLog.append({
          entityType: 'course', entityId: state.id,
          action: 'course.all_changes_discarded',
          summary: `Discarded every unpublished change in this course: ${lines.join(', ')}. `
                 + 'The published course and the library objects were not affected.',
        });
      }
      /* NEUTRAL, not green — a reversal is not an achievement. */
      LMSToast.neutral('All changes discarded. This course is back to its published version.');
    },
  });
}

/**
 * One placement's overrides and version pin, back to the baseline, silently.
 *
 * Extracted from `discardPlacementChanges`'s confirm (2026-10-27) so the
 * fallback above and the scoped dialog cannot restore a placement two different
 * ways. The DIALOG stays where it was: the scoped one names fields, this one is
 * reached from a confirm that has already named everything.
 */
function restorePlacementToBaseline(objectId) {
  const node = outlineNodeFor(objectId);
  if (!node) { return; }
  const baseline = (state.publishedPlacements || {})[objectId];
  /* No baseline at all means the row was ADDED since the publish — there is
     nothing to restore it TO, and removing it is the tree path's job. */
  if (!baseline) { return; }
  const next = cloneValue(baseline) || {};
  if (Object.keys(next).length) { node.overrides = next; } else { delete node.overrides; }
  delete node.versionPending;
}

/* ---- 3 · A PLACEMENT's unpublished changes -------------------------------
   An existing object edited inside a course does NOT change the library: the
   changed fields are stored on the outline node as `overrides` and `resolve()`
   merges them over the library record on every render (owner call 2026-09-08).
   So the pane's banner here cannot be the object's — the object may be perfectly
   in sync with what its own learners get — and it is the COURSE's: *this
   placement shows something the published course does not*.

   🚩 **THE COMPARISON IS OVERRIDE-TO-OVERRIDE, NOT VALUE-TO-VALUE.** Comparing
   the resolved values against a resolved baseline would flag a row whenever the
   LIBRARY object changed underneath it — and a library change is already live
   for learners the instant it is published, because a course holds a reference
   and not a copy. The row would be reporting somebody else's published work as
   this course's unpublished work. What this course owns is its own delta, so
   that is what moves.
   ------------------------------------------------------------------------- */

/* The LO pane's own surfaces, so the editor's Settings dot lights for a duration
   change and its name field gets the chip — `pendingIn` reads `where` straight
   off the diff. Mapped to `GLB-20`'s `OVERRIDABLE`, which is the authority on
   what a placement may differ by; anything it does not allow cannot change here. */
const PLACEMENT_TRACKED = [
  { key: 'title', label: 'Name', where: 'main' },
  { key: 'descriptionHtml', label: 'Description', where: 'main', show: UP_TEXT },
  { key: 'contentHtml', label: 'Content', where: 'main',
    show: html => (String(html || '').replace(/<[^>]*>/g, ' ').trim() ? 'Edited' : 'Empty') },
  { key: 'durationMinutes', label: 'Duration', where: 'settings',
    show: v => (v == null ? 'Not set' : `${v} min`) },
  { key: 'provider', label: 'Provider', where: 'settings' },
  { key: 'skills', label: 'Skills', where: 'settings',
    get: r => (r.skills || []).map(s => s.name || s.id).sort(),
    show: v => ((v && v.length) ? v.join(', ') : 'None') },
  { key: 'competencies', label: 'Competencies', where: 'settings',
    get: r => (r.competencies || []).map(c => c.name || c.id).sort(),
    show: v => ((v && v.length) ? v.join(', ') : 'None') },
  { key: 'tags', label: 'Tags', where: 'settings',
    get: r => (r.tags || []).slice().sort(),
    show: v => ((v && v.length) ? v.join(', ') : 'None') },
  /* 🚩 TWO KEYS COME OUT OF THIS BLOB BEFORE IT IS COMPARED, AND THEY HAVE TO.
     -------------------------------------------------------------------------
     `showAs` and `mobilePlayable` are DEFAULTED BY THE EDITOR when its settings
     pane opens — `hydrate` writes `o.showAs || showAsDefault(type)` and
     `mobilePlayable` defaults to `true` — while a seeded library record stores
     neither. So the first Save on an untouched placement writes a `settings`
     override that differs from the library only by those two defaults, and the
     outline row would have carried an orange *Unpublished changes* mark for a
     pass in which the admin changed nothing. That is the single worst failure
     this feature can have: a mark nobody can clear and nobody caused.

     `lo-authoring-panel.js` solves the same thing one level up, with a `same`
     per field that normalises absent to the type's default — which cannot be
     done from here, because `showAsDefault` is the panel's and the default
     depends on the object type. Dropping the two keys is the honest version of
     the same fix: it trades a false positive for a false negative, and a change
     this course never reports is better than a change it invents.

     🚩 THE COST, RECORDED: launch mode and mobile playability changed INSIDE a
     course are not reported as unpublished changes. §12. The fix is for the
     panel to export its defaults, which is an owner call about one more export
     rather than a design question. */
  { key: 'settings', label: 'Object settings', where: 'settings',
    get: r => {
      const v = Object.assign({}, r.settings || {});
      delete v.showAs;
      delete v.mobilePlayable;
      return v;
    },
    show: () => 'Changed' },
];

/* =============================================================================
   A PLACEMENT IS PINNED TO A LIBRARY VERSION  (owner call 2026-10-27)
   -----------------------------------------------------------------------------
   *"if the LO that is being used in the course got updated in the library with a
   version bump, it should reflect in the course edit mode at that object level
   … this LO is still on a older version (v1). Latest version — v3, with a CTA
   update now."*

   🚩 THIS IS `GLB-45`'s OWN RULE, ONE LEVEL OUT. The object dialog already
   promises that *an upgrade protects existing courses — they stay on the version
   they have, new ones get the new version*. Until today nothing in this file
   implemented the first half: `resolve()` merged whatever the library held RIGHT
   NOW, so a library publish silently changed every live course using it, which
   is exactly what the version upgrade exists to prevent.

   TWO NUMBERS ON THE NODE, and the pair is what makes the round trip work:
     `version`         the library version this placement was PUBLISHED against —
                       what learners get. Moves only at publish.
     `versionPending`  the version the draft has adopted, written by *Update now*
                       and deleted by a discard. Absent most of the time.
   A node with NEITHER follows the library, which is every placement seeded
   before today — so this feature is opt-in per placement and changes nothing
   anywhere it has not been asked for.

   🚩 AND THE UPDATE IS A DIFF, NOT A SWITCH. Adopting a version does not write
   values onto the node; it moves the pin, and the placement diff — which already
   compares *what this course shows* against *what the published course showed* —
   starts reporting the fields the new version changed, with `Previous:` chips
   and the amber banner, exactly as a hand edit would. That is why a discard
   restores the blue notice without any special case: it deletes the pending pin,
   and the diff goes quiet on its own.
   ============================================================================= */

/** Every version the library holds for an object, newest first. */
function objectVersions(objectId) {
  return (window.LMSObjectStore && LMSObjectStore.versions(objectId)) || [];
}

/**
 * The version the LIBRARY is on now.
 *
 * The RECORD's own number wins over the history list: a record saved in this
 * session carries a `versionNo` the seeded history has no entry for yet, and
 * answering from the list would report a library that had not moved.
 */
function libraryVersion(objectId) {
  const rec = (window.LMSObjectStore && LMSObjectStore.get(objectId)) || null;
  if (rec && rec.versionNo) { return rec.versionNo; }
  const list = objectVersions(objectId);
  return list.length ? list[0].no : null;
}

/** The version this placement SHOWS — the pending adoption if there is one. */
function effectiveVersion(node) {
  if (!node) { return null; }
  return node.versionPending || node.version || null;
}

/** The version the PUBLISHED course shows. Stamped with the rest of the baseline. */
function publishedVersion(objectId) {
  return (state.publishedVersions || {})[objectId] || null;
}

/**
 * The fields a given version carried — but only where it is BEHIND the library.
 *
 * 🚩 NOTHING FOR THE CURRENT VERSION, deliberately. A snapshot is a partial row
 * (title, status, duration — see `_versions.seed.js`), so merging the LATEST
 * one would pin those three fields to the moment the version was cut and let
 * every other field follow the library. Returning nothing means a placement on
 * the current version reads the live record, which is what it should do and
 * what it did before this existed.
 */
function versionFields(objectId, no) {
  if (!no) { return null; }
  const latest = libraryVersion(objectId);
  if (!latest || no >= latest) { return null; }
  const v = objectVersions(objectId).find(x => x.no === no);
  if (!v || !v.snapshot) { return null; }
  /* 🚩 `versionNo` COMES WITH THE SNAPSHOT, and it is not in the snapshot: the
     seed stores what a version CONTAINED, not which version it was — the number
     is the key it is filed under. Without this the resolved row carries the
     library's `versionNo`, so a pane showing v1's title and v1's duration
     labelled itself *(V3)* in the line directly above them. */
  return Object.assign({ versionNo: no }, v.snapshot);
}

/**
 * Is this placement showing an older version than the library has published?
 *
 * Takes a resolved ROW or a raw node — `resolve()` does not carry the pin onto
 * the row (it is a fact about the placement, not about the object), so the node
 * is looked up either way.
 */
function placementIsBehind(o) {
  if (!isLibraryPlacement(o)) { return false; }
  const id = o.ref || o.id;
  const eff = effectiveVersion(outlineNodeFor(id) || o);
  const latest = libraryVersion(id);
  return !!(eff && latest && eff < latest);
}

/**
 * Placements whose GREEN confirmation banner the admin has closed.
 *
 * 🚩 NOT ON THE NODE, deliberately. Everything on the outline node is course
 * DATA — it is cloned into the published copy, counted by the publish summary
 * and restored by a discard. *I have read this message* is none of those: it is
 * an acknowledgement of a notice, it means nothing to a second admin opening
 * the same course, and a dismissal written onto the node would travel into the
 * published course as a field learners' course carries forever.
 *
 * Module-level rather than pane-level because the pane does not survive: the
 * adoption rebuilds it (`releasePaneEditor` + `renderView`), and so does every
 * outline change after it, so a dismissal held in the editor would last until
 * the next render and no longer. Cleared wherever the pin itself moves — a
 * revert, a discard, a fresh adoption, a publish — so the next banner of the
 * same kind is a new message rather than one that was already closed.
 */
const versionNoticeDismissed = new Set();

/**
 * What the pane's notice says — and WHICH of the two notices it is.
 *
 * 🚩 ONE SOURCE FOR BOTH STATES (owner call 2026-10-29). They are the two ends
 * of one round trip: blue *you are behind*, pressed, becomes green *you are up
 * to date* with the way back in it. Asking two different questions in two
 * different places is how the pane ends up showing both, or neither — the
 * adoption makes `placementIsBehind` false in the same write that creates the
 * confirmation, so the second state has to be read before the first is asked.
 *
 * `from` is the version being left behind in both: the one on offer to go back
 * to once the update is taken, which is what the revert control needs to name.
 */
function versionNoticeFor(objectId) {
  const node = outlineNodeFor(objectId);
  if (!node) { return null; }
  /* A pending pin IS the adoption — see the two-numbers note above. It exists
     only between *Update now* and the publish that makes it `version`. */
  if (node.versionPending && node.versionPending !== node.version) {
    if (versionNoticeDismissed.has(objectId)) { return null; }
    return { adopted: true, from: node.version || null, to: node.versionPending };
  }
  if (!placementIsBehind(node)) { return null; }
  return { from: effectiveVersion(node), to: libraryVersion(objectId) };
}

/**
 * The library record with one set of overrides merged over it — the record as
 * the course showed it at that moment.
 *
 * Both sides of the placement diff are built this way, so the `Previous:` chip
 * reads a real VALUE: where the published course had no override for a field,
 * previous is the library's own value, which is exactly what the course was
 * showing.
 *
 * 🚩 AND AT A VERSION (2026-10-27), for the same reason. *What the course was
 * showing* is the version it was pinned to, so a side built at the wrong pin
 * would make an update report no change — or report one that never happened.
 * The same three-layer stack `resolve()` builds, and it has to be: two readings
 * of *what does this placement show* is how the chip and the row disagree.
 */
function placementRecord(objectId, overrides, versionNo) {
  const base = (window.LMSObjectStore && LMSObjectStore.get(objectId)) || {};
  return Object.assign({}, base, versionFields(objectId, versionNo) || {}, overrides || {});
}

/**
 * What this placement shows that the published course does not.
 *
 * Empty for a course that has never been published, for a PENDING object (it is
 * not in the library and goes live with the course — there is nothing for it to
 * differ from), and for a row ADDED since the last publish. 🚩 That last one is
 * deliberate: a row with no published counterpart has no *Previous* to show, so
 * a chip under its name would have to invent one. The publish summary counts it
 * instead, under Course Structure.
 */
function placementChanges(objectId, live) {
  if (!window.LMSUnpublished || !objectId) { return []; }
  const baseline = state.publishedPlacements;
  if (!baseline || !baseline[objectId]) { return []; }
  /* `live` reads the node itself rather than the committed copy — the publish
     summary's reading, for the reason `liveCourseChanges` states. Everything
     else (the banner, the chips, the outline mark) takes the committed one. */
  /* 🚩 THREE READINGS, AND THE ARGUMENT SAYS WHICH (2026-10-22):
       `true`    — the outline NODE as it stands, the publish summary's reading
                   (see `liveCourseChanges` for why that one has to be live)
       an object — overrides handed in by a caller that has values the node does
                   not have yet. `GLB-45`'s pane writes its overrides on SAVE,
                   so the real-time chips the owner asked for cannot come from
                   the node; the editor builds the record and this derives the
                   overrides it WOULD write.
       absent    — the committed copy, which is what the outline mark still
                   takes: a row in the rail is about the placement as it stands,
                   not about what somebody is typing in a pane over it. */
  const overrides = live === true
    ? ((outlineNodeFor(objectId) || {}).overrides || {})
    : (live && typeof live === 'object' ? live : committedPlacements[objectId]);
  /* 🚩 EACH SIDE AT ITS OWN PIN (2026-10-27). `now` is what this course shows,
     which is the version the draft is on; `was` is what the published course
     shows, which is the version it was published against. Building both at the
     same pin is what would make *Update now* report nothing: the two records
     would differ only by overrides, and an adopted version writes none. */
  const now = placementRecord(objectId, overrides,
                              effectiveVersion(outlineNodeFor(objectId)));
  const was = placementRecord(objectId, baseline[objectId], publishedVersion(objectId));
  const snap = LMSUnpublished.snapshot(was, PLACEMENT_TRACKED)[UNPUB_KEY];
  return LMSUnpublished.diff(Object.assign({}, now, { [UNPUB_KEY]: snap }), PLACEMENT_TRACKED);
}

/* =============================================================================
   DOES PUBLISHING THIS MOVE THE VERSION (owner call 2026-10-21)
   -----------------------------------------------------------------------------
   Two sources, read LIVE because this decides what a save actually writes:
   the FIELD diff (minor unless the key is in `COURSE_MAJOR_KEYS`) and the
   STRUCTURE delta (adding, removing, replacing or re-ordering a placement).

   🚩 **A COURSE THAT HAS NEVER BEEN PUBLISHED IS OUTSIDE THIS RULE ENTIRELY.**
   No baseline means no answer — there is no published version for a change to be
   minor or major RELATIVE TO — so `recordVersion` keeps `L13`'s behaviour there
   and every save is a version, exactly as it was. The rule starts the moment the
   course first goes live, which is the moment the number starts meaning
   something to anyone outside this editor. Same line `versioned()` draws for an
   object, and the reason the amendment to `L13` is narrow rather than a
   replacement of it.

   🚩 **ONE MAJOR THING MAKES THE WHOLE PUBLISH MAJOR**, so this asks `some`,
   never `every`: a pass that renames the course AND drops a lesson is a new
   version, and the rename does not dilute it. `LMSUnpublished.isMinor` states
   the same rule from the other side for the field half.
   ============================================================================= */
function courseVersionMoves() {
  if (!state[UNPUB_KEY]) { return true; }     // never published — see above
  const content = contentDelta();
  if (content && (content.added || content.removed || content.reordered)) { return true; }
  return liveCourseChanges().some(c => !c.minor);
}

/* =============================================================================
   WRITING THE COURSE'S LOG (owner call 2026-10-21: *"implement the same for
   course audit log as well"*)
   -----------------------------------------------------------------------------
   The learning object's shape, applied here — and the pieces it needs already
   exist, which is why this is short. `GLB-45` built `liveCourseChanges()` and
   `contentDelta()` to answer *what is about to go live* for the publish dialog;
   an audit entry asks the same question in the past tense, so the log and the
   dialog read ONE delta rather than each deriving their own. Two derivations of
   *what changed* is how a summary and a log start disagreeing about one save.

   🚩 **ONE ENTRY PER SAVE, NOT ONE PER FIELD** — the rule the object's log
   already follows (owner call 2026-10-13: *"if multiple changes happened during
   a publish, summarize them into 1 text"*). A publish that moved five settings
   and added a lesson is one act by one person at one moment; six rows would make
   the log longest exactly where it is hardest to read.
   ============================================================================= */

/** `Name, Category and 2 more` — the fields, capped so one save is one line. */
function changeNames(changes) {
  const names = (changes || []).map(c => c.label);
  if (!names.length) { return ''; }
  return listPhrase(names);
}

/**
 * Append the entry for a save.
 *
 * @param status   'published' when this save released it, else a draft save.
 * @param before   the record as it was BEFORE — a `{versionNo, status}` pair, so
 *                 the entry can report a version move and a first save.
 *
 * 🚩 WHAT IT COMPARES DEPENDS ON THE ACT, the same split `OBJ-02`'s `logSave`
 * draws: a draft save reports what moved since the last COMMIT, which is what
 * the admin just did; a publish reports what moved since the last PUBLISHED
 * version, which is what learners are about to receive — the whole held-back
 * set, not the keystrokes since the previous draft. Both are already computed
 * for the banners and the dialog; this only chooses between them.
 */
function logCourseSave(status, before) {
  if (!window.LMSAuditLog || !state.id) { return; }
  const was = before || {};

  if (was.isNew) {
    LMSAuditLog.append({
      entityType: 'course', entityId: state.id, action: 'course.created',
      summary: `Created as a draft${state.code ? ` with the code ${state.code}` : ''}.`,
    });
    return;
  }

  const fields = liveCourseChanges();
  const content = contentDelta();
  const names = changeNames(fields);
  const versionMoved = was.versionNo != null && was.versionNo !== state.versionNo;

  /* NOTHING MOVED — and that is not an entry. A save that changed no tracked
     field and no content is somebody pressing the button twice. The exception is
     a PUBLISH, which is an event even when it carries no change: it is the
     moment the record reached learners. */
  if (!names && !content && status !== 'published') { return; }

  const bits = [];
  if (names) { bits.push(`Changed ${names}`); }
  if (content) { bits.push(`Course content: ${content.text}`); }
  if (!bits.length) { bits.push(status === 'published' ? 'Published with no change since the last version' : 'Saved'); }
  if (versionMoved) { bits.push(`New version v${state.versionNo}`); }

  LMSAuditLog.append({
    entityType: 'course', entityId: state.id,
    action: status === 'published' ? 'course.published' : 'course.draft_saved',
    summary: `${bits.join('. ')}.`,
    /* 🚩 THE VERSION PAIR AS THE OLD→NEW CHIPS, which is also what hangs the
       merged panel's Preview/Restore kebab on THIS row rather than deriving a
       second one for the version it produced — see `versionOfEntry` in
       `DOM-128`. Absent exactly when the version did not move, which after the
       minor/major rule is most saves. */
    before: versionMoved ? `v${was.versionNo}` : null,
    after: versionMoved ? `v${state.versionNo}` : null,
  });
}

/* `GLB-45`'s mark on an outline row (owner call 2026-10-21: *"the LOs that have
   unpublished changes will have an orange alert icon with on hover 'unpublished
   changes' beside the duration line"*).

   🚩 NO `tabindex`. The listing's mark is focusable because it sits in a table
   cell; this one is inside the row's `<button>`, and a focusable span inside a
   button is both invalid and a second tab stop on every row of the outline. The
   tooltip still opens on hover, and the row's `aria-label` is the screen
   reader's route — §12 records that the keyboard cannot reach this one note.

   The same filled amber glyph as `OBJ-01`'s column, deliberately: it is the same
   fact about the same kind of thing, and a second drawing of it would make the
   reader learn two marks for one state. */
const UNPUB_GLYPH = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
  + '<circle cx="12" cy="12" r="9" fill="currentColor"/>'
  + '<path d="M12 7.5v5.5M12 16.2v.3" stroke="var(--sds-bg-neutralWhite-default)"'
  + ' stroke-width="2.2" stroke-linecap="round"/></svg>';

/**
 * The mark itself, built once for every surface that shows it.
 *
 * Three callers now — an outline row, step 1 and step 3 — and the glyph, the
 * token, the tooltip and the accessible name are the same fact in all three. A
 * second copy of this string is how one of them quietly ends up a different
 * orange, or loses its tooltip, or says something slightly different about the
 * same state. `extra` is the only thing that varies: each surface sizes its own
 * box, because an 11px sub-line and a 15px step label have different room.
 */
function unpubMarkHtml(extra) {
  return ` <span class="lo-unpub-mark${extra ? ' ' + extra : ''}" role="note"
                 aria-label="Unpublished changes"
                 data-tooltip="Unpublished changes">${UNPUB_GLYPH}</span>`;
}

/**
 * The same fact with WORDS, for a step row (owner call 2026-10-27: *"at this
 * levels — have a text along with this alert icon 'unpublished changes' and put
 * it below the title as subtext. At a object level, only icon suffices"*).
 *
 * 🚩 THE SPLIT IS ABOUT REPETITION, NOT ABOUT IMPORTANCE. An outline row's
 * mark sits in a list of rows that all wear it the same way, so one hover
 * teaches the whole rail — and a 56px row carrying a grip, a type glyph, two
 * lines of text and a kebab has no width for a second phrase anyway. There are
 * exactly THREE steps, they never repeat, and whichever one an admin meets
 * first is the only one that could have taught them what the glyph means. So
 * the step says it.
 *
 * 🚩 AND IT STOPS BEING A TOOLTIP. `data-tooltip` and `aria-label` both carried
 * the string the row now prints; keeping either would be the same words twice,
 * and a `cursor: help` over text that is already the help.
 */
function unpubNoteHtml() {
  /* 🚩 A SECONDARY STATUS TAG, NOT A COLOURED NOTE (owner call 2026-10-28: *"use
     secondary status tags for this"*). `.crm-chk` — the registered dot+word
     badge (`DOM-71.1`) — in the amber `warning` tone. The exclamation glyph goes:
     the colour it carried now lives in the 7px dot, and the word returns to body
     grey, which is what makes it read as a note about the step rather than a
     second alert competing with the row's own state. */
  return `<span class="crm-chk spanel__step-tag" data-tone="warning">Unpublished changes</span>`;
}

/* 🚩 LIVE AS OF 2026-10-26, through `livePlacement` — see its note. The
   committed reading used to be deliberate here (*"a row in the rail is about
   the placement as it stands, not about what somebody is typing in a pane over
   it"*), and that argument died when the pane started showing its previous-value
   chips on every keystroke: the mark and the chips are one fact, and the rail
   was reporting it one save behind the pane three inches to its right.
   Only the row the pane is OPEN on reads live; every other row still takes the
   committed copy, because nothing is being typed into them. */
function placementIsChanged(o) {
  if (!o || (o.itemType || 'object') !== 'object' || o.pending) { return false; }
  const key = o.ref || o.id;
  const live = livePlacement && livePlacement.id === key ? livePlacement.overrides : undefined;
  return placementChanges(key, live).length > 0;
}

/**
 * The blue mark — this placement is behind the library (2026-10-27).
 *
 * 🚩 ICON ONLY, like the amber one beside it, and for the same reason the step
 * notes were given words and the rows were not: the rail repeats, so one hover
 * teaches every row, and a 56px row has no width for a phrase. The PANE is
 * where this gets its sentence.
 *
 * 🚩 AN UP ARROW, NOT A SECOND EXCLAMATION. Both marks can be on one row — a
 * placement can be behind the library AND carry this course's own edits — so
 * the difference between them cannot be colour alone.
 */
const VER_GLYPH = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
  + '<circle cx="12" cy="12" r="9" fill="currentColor"/>'
  + '<path d="M12 16.5V8m0 0 3.2 3.2M12 8l-3.2 3.2" stroke="var(--sds-bg-neutralWhite-default)"'
  + ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function verMarkHtml(to) {
  const label = `New version available${to ? ` (v${to})` : ''}`;
  return ` <span class="lo-unpub-mark lo-ver-mark spanel__unpub" role="note"
                 aria-label="${esc(label)}"
                 data-tooltip="${esc(label)}">${VER_GLYPH}</span>`;
}

/* BOTH, WHERE BOTH ARE TRUE, and the version mark leads — it is the standing
   fact about the source, the amber one is this session's state, and that is the
   order the pane's two banners take as well. */
function outlineItemMark(o) {
  return (placementIsBehind(o) ? verMarkHtml(libraryVersion(o.ref || o.id)) : '')
    + (placementIsChanged(o) ? unpubMarkHtml('spanel__unpub') : '');
}

/**
 * The same mark on STEP 2 (owner call 2026-10-26: *"add a alert icon beside
 * 'course content' also when any object has changes"*).
 *
 * The gap steps 1 and 3 closed on 2026-10-21, one level down and left open:
 * those two read a FIELD table, this step has no fields of its own — it is a
 * heading over the outline — so it was skipped, and *does anything in this
 * course hold an edit* had no answer from a collapsed section.
 *
 * 🚩 IT IS THE ROWS' OWN PREDICATE, not a second diff. `placementIsChanged`
 * is what draws each row's mark, so the step cannot light while every row under
 * it is clean, or stay dark over one that is not — which is the only invariant
 * that matters for a summary mark sitting above the things it summarises.
 *
 * 🚩 OBJECTS ONLY, as the call says. A row ADDED or REMOVED since the last
 * publish is a change to the course and this stays dark for it — deliberately,
 * because the rows agree: `placementIsChanged` returns false for a placement
 * with no published counterpart (it has no *Previous* to show), and a step
 * lighting for something none of its rows will own would send an admin looking
 * for a mark that is not there. The publish summary counts structure under
 * Course Structure, which is where that fact currently lives. §12 records the
 * question.
 */
/* 🚩 STEP 2's TWO STATUSES COLLAPSE TO ONE TAG, AND IT COUNTS OBJECTS (owner
   calls 2026-10-28: *"for course content we don't need these 2 status, just say
   '2 changes available' and on hover show these 2 in the tooltip"*, then
   2026-10-29: *"if there are version changes available show 'N new version
   available'. If there are only unpublished changes then say 'N unpublished
   changes'. if there are both then show 'Z changes available', on hover show 'N
   Version updates available' & 'N Unpublished changes'"*).
   ---------------------------------------------------------------------------
   Course Content is the one step that can carry BOTH a behind-the-library
   placement (*New versions available*) AND this course's own edits (*Unpublished
   changes*) — see the note above. Two stacked secondary tags under a heading in a
   three-step rail is the clutter the first call cut.

   🚩 THE NUMBER WAS COUNTING THE WRONG THING, and that is what the second call
   fixes. It counted the KINDS present, not the objects: a course where four
   placements had all fallen behind the library said *1 change available*, which
   is a sentence about the product's own taxonomy rather than about the course.
   It now counts ROWS — `filter().length` where it was `.some()` — so the number
   is the one an admin can go and find in the outline below it.

   🚩 THREE SHAPES, AND THE TOOLTIP EXISTS IN EXACTLY ONE OF THEM:

     one kind  → *3 new versions available* · *2 unpublished changes*
     both      → *5 changes available*, hover: *3 Version updates available*
                                               *2 Unpublished changes*

   The rule under that is worth more than the strings: **a label that names what
   it counts needs no hover; a label that only counts does.** That is the same
   rule the split notes followed when they dropped their tooltips on 2026-10-27
   (*the line already said the words*) and the collapsed tag followed when it
   took one back a day later — stated here once instead of being rediscovered a
   third time.

   🚩 Z IS A SUM AND MAY EXCEED THE NUMBER OF ROWS. One placement can be behind
   the library AND hold this course's edits, so it is counted on both lines. That
   is deliberate: the two numbers in the tooltip have to add up to the number on
   the tag, or the hover contradicts the thing it is explaining — and *2 changes*
   on one row is two true statements about it, not one row double-counted.

   Amber wins the dot the moment there is an unpublished edit (the
   author-actionable state); blue when the only thing waiting is a version to
   adopt. */
function contentChangeState() {
  const items = allObjects();
  return {
    ver: items.filter(placementIsBehind).length,
    unpub: items.filter(placementIsChanged).length,
  };
}
function contentChangesTagHtml(s) {
  const ver = (s && s.ver) || 0;
  const unpub = (s && s.unpub) || 0;
  if (!ver && !unpub) { return ''; }

  /* The owner's own words in both places, and they differ by design: the TAG
     says *new versions available* (what the object is), the TOOLTIP says
     *Version updates available* (what you would do about it). The tooltip only
     ever appears beside *Unpublished changes*, where naming the action is what
     tells the two lines apart. */
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const verLabel = plural(ver, 'new version available', 'new versions available');
  const unpubLabel = plural(unpub, 'unpublished change', 'unpublished changes');

  const both = ver && unpub;
  const label = both
    ? `${ver + unpub} changes available`
    : (ver ? verLabel : unpubLabel);
  const tipLines = both
    ? [
      { glyph: VER_GLYPH, cls: 'lo-ver-mark',
        text: plural(ver, 'Version update available', 'Version updates available') },
      { glyph: UNPUB_GLYPH, cls: 'lo-unpub-mark',
        text: plural(unpub, 'Unpublished change', 'Unpublished changes') },
    ]
    : [];
  const tip = tipLines.map(l => l.text).join('\n');
  /* 🚩 THE HOVER IS A LEGEND, SO ITS ROWS WEAR THE MARKS THEY NAME (owner call
     2026-10-29: *"use the icons inside the tooltip"*).
     -------------------------------------------------------------------------
     The two lines describe exactly the two glyphs the outline rows below this
     tag are already wearing — the blue up-arrow and the amber exclamation — and
     in words alone the reader had to match phrase to glyph from memory. With
     the marks in it the tooltip stops being a sentence about the rail and
     becomes a key to it.

     🚩 THE SAME CONSTANTS AND THE SAME COLOUR CLASSES the rows use, not a
     second pair drawn at tooltip size. `VER_GLYPH`/`UNPUB_GLYPH` are what
     `verMarkHtml` and `unpubMarkHtml` emit, and `.lo-ver-mark`/`.lo-unpub-mark`
     are where the blue and the orange live — so a change to either mark reaches
     its own legend entry, which is the only way a legend stays true.

     🚩 BOTH ATTRIBUTES, AND THE TEXT ONE IS NOT DECORATION. `GLB-16` keys its
     listeners on `data-tooltip` and falls back to it, and `aria-label` carries
     the same words for anything that is not looking at pixels. The markup here
     is entirely this function's own — two constants and a number — which is the
     condition `data-tooltip-html` is documented under. */
  const tipHtml = tipLines.map(l =>
    `<span class="sds-tip__line"><span class="sds-tip__icon ${l.cls}">${l.glyph}</span>`
    + `${esc(l.text)}</span>`).join('');

  const tone = unpub ? 'warning' : 'info';
  /* `data-changes` is the identity `syncContentStepMark` compares so a keystroke
     only rebuilds the tag when something it renders actually moves. 🚩 IT CARRIES
     THE NUMBERS NOW, not just which states are present: with counts on the label
     a fifth object falling behind changes the text without changing the pair of
     flags, and the old key would have held the stale number on screen. The
     tooltip is newline-joined — `lms-tooltip.js` renders `\n` as `pre-line`. */
  return `<span class="crm-chk spanel__step-tag spanel__step-tag--count" data-tone="${tone}"`
    + ` data-changes="v${ver}u${unpub}"`
    + ` role="note" aria-label="${esc(tip ? label + ': ' + tip.replace('\n', ', ') : label)}"`
    + (tip ? ` data-tooltip="${esc(tip)}" data-tooltip-html="${esc(tipHtml)}"` : '')
    + `>${esc(label)}</span>`;
}
function contentUnpubNote() {
  return contentChangesTagHtml(contentChangeState());
}

/** A secondary status tag in the blue `info` tone — see `unpubNoteHtml`. Kept as
    the generic builder for `syncStepNote`; step 2 draws the collapsed count tag
    (`contentChangesTagHtml`) instead, and steps 1 and 3 never carry this one. */
function verNoteHtml() {
  return `<span class="crm-chk spanel__step-tag spanel__step-tag--ver" data-tone="info">New versions available</span>`;
}

/**
 * The rail's mark, patched IN PLACE on a keystroke.
 *
 * 🚩 NOT `LMSStructurePanel.render()`. That rebuilds every row of the
 * outline — sections, drag handles, kebabs, the lot — and this runs on every
 * character typed into the pane's name field. It would also drop any menu the
 * admin had open on another row. One span is added or removed, and the row it
 * belongs to is found by the same `data-sp-select` the panel uses to select it.
 *
 * Deliberately tolerant of the row not being there: the rail is a different
 * module and the admin can collapse the section the open object sits in, in
 * which case there is nothing to patch and nothing to fix — the mark is drawn
 * correctly by `outlineItemMark` the moment the section expands.
 */
function syncOutlineMark(objectId) {
  const row = document.querySelector(`[data-sp-select="lo:${CSS.escape(objectId)}"]`);
  const sub = row && row.querySelector('.spanel__item-sub');
  if (!sub) { return; }
  const want = !!placementChanges(objectId,
    livePlacement && livePlacement.id === objectId ? livePlacement.overrides : undefined).length;
  const has = sub.querySelector('.lo-unpub-mark');
  if (want === !!has) { return; }
  if (!want) { has.remove(); return; }
  /* BEFORE THE STATUS CHIP, which is where the renderer puts it — appending
     would put the mark after the chip on a live edit and before it on the next
     full render, so the row would quietly reorder itself on save. */
  const chip = sub.querySelector('.spanel__status');
  const html = unpubMarkHtml('spanel__unpub');
  if (chip) { chip.insertAdjacentHTML('beforebegin', html); }
  else { sub.insertAdjacentHTML('beforeend', html); }
}

/* =============================================================================
   GLB-45 · BRINGING EVERY MARK UP TO DATE WITHOUT A RENDER
   -----------------------------------------------------------------------------
   Owner calls 2026-10-26: *"the alert icon also appear immediately as soon as
   the changes are detected"* and *"live edit marker should also work for course
   details and course configuration"*.

   🚩 PATCHING, NOT RENDERING, AND THE REASON IS THE CARET. These run on every
   keystroke. `renderAll()` would rebuild the form the admin is typing in and
   take the caret with it; `LMSStructurePanel.render()` would rebuild every
   section, handle and kebab in the rail and drop any row menu that was open.
   So each of these writes the smallest thing that can change: one span, one
   slot's contents, one banner.

   🚩 AND THE MARKUP THEY WRITE IS THE RENDERER'S, not a second drawing of
   it. Every one of them calls the same `unpubMarkHtml` / `chipHtml` /
   `bannerHtml` the full render calls, and inserts at the position the full
   render uses — otherwise the surface quietly reshapes itself the next time
   something repaints it, which is the kind of bug that only ever appears on
   somebody else's screen.
   ============================================================================= */

/**
 * One step's notes, brought up to date without a render. `key` is the step's key.
 *
 * TWO NOTES AS OF 2026-10-27 — blue *New versions available* and amber
 * *Unpublished changes* — so this takes the WANTED STATE of both rather than a
 * single boolean. Compared as flags and never as markup: two notes toggling
 * independently on one keystroke is exactly the case a "is there one?" test
 * gets wrong, and a string compare of generated HTML is a whitespace bug
 * waiting for its first reformat.
 *
 * Rewritten as a pair, in the renderer's own order, at the renderer's own
 * position — after the LABEL and inside the text column, which is where
 * `stepRowHtml` puts `st.note`. Anchored on the label rather than the column so
 * the insert point is the node the full render writes after.
 */
function syncStepNote(key, want) {
  const text = document.querySelector(`[data-sp-step="${key}"] .spanel__step-text`);
  if (!text) { return; }
  const w = want || {};
  const hasVer = !!text.querySelector('.spanel__step-tag--ver');
  const hasUnpub = !!text.querySelector('.spanel__step-tag:not(.spanel__step-tag--ver):not(.spanel__step-tag--count)');
  if (hasVer === !!w.ver && hasUnpub === !!w.unpub) { return; }
  text.querySelectorAll('.spanel__step-tag').forEach(n => n.remove());
  const label = text.querySelector('.spanel__step-label');
  const html = (w.ver ? verNoteHtml() : '') + (w.unpub ? unpubNoteHtml() : '');
  if (label && html) { label.insertAdjacentHTML('afterend', html); }
}

/**
 * The COURSE form's chips, its banner and the two field steps' marks.
 *
 * Called from `touch()`, which every edit to the record goes through — the
 * same place and the same shape as `lo-authoring-panel.js`'s `syncPending`,
 * which this is the course-level twin of.
 *
 * 🚩 BOTH SURFACES AT ONCE, not the one on screen. The overview form and the
 * settings page are separate views and only one is mounted, so the queries
 * simply find nothing for the other — but the STEPS are always mounted, and a
 * step is exactly the thing an admin reads to find out about the surface they
 * are not standing on. Scoping this to the current view would leave the other
 * step stale, which is the gap the step marks were added to close.
 */
function syncCoursePending() {
  if (!window.LMSUnpublished) { return; }
  const changes = liveCourseChanges();

  document.querySelectorAll('#cbPaneBody [data-prev-for]').forEach(slot => {
    const key = slot.getAttribute('data-prev-for');
    const val = coursePrevOf(changes, key);
    if (slot.getAttribute('data-prev-val') === val) { return; }
    slot.setAttribute('data-prev-val', val);
    /* The chip AND its revert button, through the one helper the full render
       uses — a patch that wrote only the chip would delete the button beside it,
       the same trap `lo-authoring-panel.js` documents on its own slot. */
    slot.innerHTML = coursePrevSlotInner(key, val);
  });

  /* 🚩 THE `[data-cb-banner]` LOOP WENT WITH THE PANE BANNERS (owner call
     2026-11-02: *"remove this banner for course details page edits, user has
     option to revert at field level"*). Course Details and Course Configuration
     no longer draw `courseBannerHtml`, so there is no `.cb-unpub-slot` to patch;
     the per-field revert above is the undo those banners used to carry, and the
     SHELL banner below still reports the record as a whole. */

  /* The shell banner is about the WHOLE record, so a course-field edit and an
     object edit both move it — which is why it rides here rather than in either
     of the two more specific sync passes. */
  syncShellBanner();

  /* Steps 1 and 3 are COURSE FIELDS, so they have no version note to carry —
     a pin belongs to a placement, and neither of these steps holds one. */
  syncStepNote('overview', { unpub: changes.some(c => c.where === 'info') });
  syncStepNote('publish', { unpub: changes.some(c => c.where === 'settings') });
  /* Step 2 is about the OUTLINE, not about these fields — but a course edit
     and an object edit both land here, and asking is cheaper than working out
     which one this was. */
  syncContentStepMark();
}

/** Step 2's collapsed count tag, patched in place — see `contentChangesTagHtml`.
    Its own path rather than `syncStepNote`: step 2 draws ONE tag that counts both
    states, where steps 1 and 3 draw at most one named tag. */
function syncContentStepMark() {
  const text = document.querySelector('[data-sp-step="content"] .spanel__step-text');
  if (!text) { return; }
  const s = contentChangeState();
  const want = `v${s.ver}u${s.unpub}`;
  const existing = text.querySelector('.spanel__step-tag--count');
  const have = existing ? (existing.getAttribute('data-changes') || '') : '';
  if (have === want) { return; }
  text.querySelectorAll('.spanel__step-tag').forEach(n => n.remove());
  const html = contentChangesTagHtml(s);
  const label = text.querySelector('.spanel__step-label');
  if (label && html) { label.insertAdjacentHTML('afterend', html); }
}

/**
 * The mark for a STEP, from the surface that step opens (owner call 2026-10-21:
 * *"if course configuration and course details have unpublished changes, they
 * should also have the orange exclaimation mark"*).
 *
 * WHY THE STEPS NEED IT. The banners only exist once you are standing on the
 * surface, and the two of them are one click apart — so an admin on Course
 * Details could not tell whether Course Configuration was also holding an edit
 * without going and looking. That is the same gap `OBJ-01`'s listing mark closed
 * for the library, one level down: *which of these is waiting on me* had no
 * answer from the only place that can show both.
 *
 * 🚩 THE STEP'S `where` IS THE FIELD TABLE'S `where`, not a second mapping. A
 * field cannot be on the Configuration page and in the Details step — they are
 * the same fact, declared once in `COURSE_TRACKED`.
 */
function stepUnpubNote(where) {
  if (!liveCourseChanges().some(c => c.where === where)) { return ''; }
  return unpubNoteHtml();
}

/**
 * *Update now* — take the library's current version into this course's draft.
 *
 * 🚩 IT MOVES THE PIN AND WRITES NOTHING ELSE (owner call 2026-10-27: *"once
 * user clicks on update now, the LO shows all the updates that got changed with
 * previous values at field level and the banner gets changed to 'this object
 * has some unpublished changes'"*).
 * -----------------------------------------------------------------------------
 * Copying the new version's values onto the node would get the same pixels and
 * the wrong record: they would become this course's OVERRIDES — frozen, no
 * longer following the library, and indistinguishable from values an admin had
 * typed. Moving `versionPending` instead leaves the placement a link, and the
 * placement diff does the rest on its own, because it now builds its two sides
 * at two different pins. The chips, the amber banner, the row's mark and step
 * 2's note all follow from that one write.
 *
 * 🚩 `versionPending`, NOT `version`. The adoption is a DRAFT intention until
 * the course is published — which is what makes it discardable, and the whole
 * second half of the owner's round trip: *when user discards, the version
 * banner will still show up since the version change is still pending*.
 *
 * 🚩 AN OVERRIDDEN FIELD DOES NOT MOVE, and should not. `resolve()` layers
 * overrides over the pinned version, so a course that renamed this object keeps
 * its name through the update — the same precedence an override already has
 * against a library edit, and the reason the toast counts what actually changed
 * rather than promising the whole version.
 */
function adoptLibraryVersion(objectId) {
  const node = outlineNodeFor(objectId);
  if (!node) { LMSToast.error('That item is no longer in this course.'); return; }
  const to = libraryVersion(objectId);
  const from = effectiveVersion(node);
  if (!to || !from || from >= to) { return; }

  node.versionPending = to;
  /* A fresh adoption is a fresh message: a banner closed before the last
     revert must not stay closed for the one this press produces. */
  versionNoticeDismissed.delete(objectId);
  touch();
  commitCourseEdits();

  const changes = placementChanges(objectId);
  const name = placementRecord(objectId, node.overrides, to).title || 'this item';

  /* The pane IS the editor and it reads the node, so it is rebuilt rather than
     repainted — the same move `discardPlacementChanges` makes for the same
     reason. The rail's title, mark and step note follow. */
  releasePaneEditor();
  renderView();
  LMSStructurePanel.render();

  if (window.LMSAuditLog) {
    LMSAuditLog.append({
      entityType: 'course', entityId: state.id,
      action: 'course.item_version_adopted',
      summary: `Updated “${name}” from v${from} to v${to} in this course. `
             + 'The change reaches learners when the course is published.',
    });
  }
  /* 🚩 NO SUCCESS TOAST ANY MORE (owner call 2026-10-29) WHERE THE BANNER SAYS
     IT. The green confirmation stands at the head of the pane with the changed
     fields chipped underneath it — a toast repeating *updated to v3, 4 fields
     change* is the same sentence twice, and the transient one is the copy that
     disappears before the admin has finished reading the chips it is about.
     The EMPTY case keeps its toast, and only that case: *nothing moved* is a
     fact with no chips to show it, so with the toast gone there would be no
     answer at all to why the pane looks untouched. */
  if (!changes.length) {
    LMSToast.success(`“${name}” updated to v${to}. `
      + 'This course overrides everything that moved, so nothing changes for learners.');
  }
}

/**
 * *Update all* — `adoptLibraryVersion` over every placement the overview's blue
 * alert lists (owner call 2026-12-15: *"add a CTA on the right to update all"*).
 *
 * 🚩 THE SAME WRITE, N TIMES, AND ONE RENDER. Each placement moves only its
 * PENDING pin, exactly as the per-object *Update now* does, so every object it
 * touches lands in the same state that press leaves it in: green banner in its
 * own pane, chips on the fields that moved, *Revert* one click away, and the
 * course's draft carrying the change until it is published. Nothing is
 * adopted that the single-object path would refuse.
 *
 * 🚩 THE SAME LIST AS THE ALERT: `placementIsBehind`, de-duplicated by object,
 * so the button updates what the alert names and nothing else.
 *
 * 🚩 A TOAST HERE, unlike the single press. That one stands beside its own
 * green banner; this one is pressed on the overview, where none of the green
 * banners are on screen, so without it the only answer is an alert that has
 * gone away.
 */
function adoptAllLibraryVersions() {
  const seen = new Set();
  const behind = allObjects().filter(o => {
    const id = o.ref || o.id;
    if (seen.has(id) || !placementIsBehind(o)) { return false; }
    seen.add(id);
    return true;
  });
  if (!behind.length) { return; }

  let n = 0;
  behind.forEach(o => {
    const id = o.ref || o.id;
    const node = outlineNodeFor(id);
    if (!node) { return; }
    const to = libraryVersion(id);
    const from = effectiveVersion(node);
    if (!to || !from || from >= to) { return; }
    node.versionPending = to;
    versionNoticeDismissed.delete(id);
    n += 1;
    if (window.LMSAuditLog) {
      const name = placementRecord(id, node.overrides, to).title || 'this item';
      LMSAuditLog.append({
        entityType: 'course', entityId: state.id,
        action: 'course.item_version_adopted',
        summary: `Updated “${name}” from v${from} to v${to} in this course. `
               + 'The change reaches learners when the course is published.',
      });
    }
  });
  if (!n) { return; }

  touch();
  commitCourseEdits();
  state.verAlertExpanded = false;
  releasePaneEditor();
  renderView();
  LMSStructurePanel.render();

  LMSToast.success(n === 1 ? '1 object updated to the latest version'
                           : `${n} objects updated to the latest version`);
}

/**
 * *Revert* — give back the version this placement was on, from the banner that
 * confirmed taking it (owner call 2026-10-29).
 *
 * 🚩 IT IS THE EXACT INVERSE OF `adoptLibraryVersion`, AND NOTHING MORE. It
 * drops the pending pin and leaves every override alone — a title this course
 * had rewritten before the update survives the undo, because it was never part
 * of what the update did. That is also what separates this from the banner's
 * *Discard changes* a few pixels below: discard puts the whole placement back
 * to the published course, fields included; this puts back one number.
 *
 * 🚩 NO CONFIRM. It throws away nothing — the version it is reverting from is
 * still in the library and *Update now* returns in the blue banner this press
 * restores, so the round trip is two clicks in either direction. `revertField`
 * draws the same line for the same reason: ask before a loss, not before a
 * reversal.
 */
function revertLibraryVersion(objectId) {
  const node = outlineNodeFor(objectId);
  if (!node || !node.versionPending) { return; }
  const from = node.versionPending;
  const to = node.version || null;
  delete node.versionPending;
  versionNoticeDismissed.delete(objectId);
  touch();
  commitCourseEdits();

  const name = placementRecord(objectId, node.overrides, to).title || 'this item';

  releasePaneEditor();
  renderView();
  LMSStructurePanel.render();

  if (window.LMSAuditLog) {
    LMSAuditLog.append({
      entityType: 'course', entityId: state.id,
      action: 'course.item_version_reverted',
      summary: `Put “${name}” back on v${to} in this course, undoing the update to v${from}. `
             + 'Nothing had reached learners — the update was never published.',
    });
  }
  LMSToast.success(`“${name}” is back on v${to}.`);
}

/**
 * Close the green confirmation without touching the adoption.
 *
 * The update STAYS — the chips, the amber banner and step 2's mark all remain,
 * because they are about unpublished changes and those are still unpublished.
 * What goes is the sentence announcing it, which has been read. See
 * `versionNoticeDismissed` for why that is not written to the node.
 */
function dismissVersionNotice(objectId) {
  if (objectId) { versionNoticeDismissed.add(objectId); }
}

/**
 * Put one placement back to what the published course shows.
 *
 * Only the CHANGED fields move, and only this placement's: an override the
 * published course already carried stays, because it is part of what is live.
 */
function discardPlacementChanges(objectId, panelChanges) {
  /* 🚩 THE PANE'S OWN LIST WINS (2026-10-22). Since the banner went live, it
     can be standing over changes that exist ONLY in the pane — typed and not
     saved, so the node has no override for them yet and `placementChanges`
     with no argument (the committed reading) returns nothing. Discard then
     returned silently and the banner it was offered from stayed on screen.
     The panel already hands its list to `onDiscard`; this takes it, and falls
     back to its own reading for any caller that does not. */
  const changes = (panelChanges && panelChanges.length)
    ? panelChanges : placementChanges(objectId);
  if (!changes.length) { return; }
  const node = outlineNodeFor(objectId);
  if (!node) { return; }
  const baseline = (state.publishedPlacements || {})[objectId] || {};
  const n = changes.length;
  /* 🚩 AN ADOPTED VERSION IS ONE OF THE THINGS BEING DISCARDED (owner call
     2026-10-27: *"when user discards, the version banner will still show up
     since the version change is still pending"*). It is not in `changes` —
     that list is fields — but it is their CAUSE, and a discard that put the
     fields back while leaving the pin forward would leave a placement claiming
     v3 and showing v1's values. The dialog says so rather than reverting it
     silently. */
  const pin = node.versionPending || null;
  /* 🚩 THE PUBLISHED NAME, NOT THE EDITED ONE. The sentence is *back to what the
     published course shows for “X”* — so naming it with the override the admin
     is about to throw away made the dialog quote the new title as if it were the
     old one. Caught by reading the rendered dialog, not the code. */
  /* 🚩 AT THE PUBLISHED PIN TOO (2026-10-27), for the same reason the published
     OVERRIDES are used rather than the live ones: with a version adopted, the
     library's current record carries a name this course has never shown, and
     the dialog would quote the new name while promising to go back to the old
     one. */
  const name = placementRecord(objectId, baseline, publishedVersion(objectId)).title
    || (node.overrides && node.overrides.title) || 'this item';

  LMSConfirm.open({
    title: 'Discard Unpublished Changes?',
    bodyHtml: LMSUnpublished.discardBodyHtml({
      lead: `${n} ${n === 1 ? 'field goes' : 'fields go'} back to what the published course `
          + `shows for “${name}”.`,
      rows: changes.map(c => ({
        label: c.label,
        detail: c.previousText || 'its published value',
      })),
      notes: [
        pin ? `This course goes back to v${publishedVersion(objectId) || 1} of this object, `
            + `and v${pin} stays on offer.` : null,
        'The library copy of this learning object is untouched.',
      ],
    }),
    confirmLabel: 'Discard changes',
    danger: true,
    onConfirm() {
      /* 🚩 THE OVERRIDES GO BACK, NOT THE VALUES. A placement's unpublished
         change IS its override having moved, so the undo is to restore the
         override map for the changed keys — writing resolved values onto the
         node would FREEZE fields that were following the library, which is the
         opposite of a discard. */
      const next = Object.assign({}, node.overrides || {});
      changes.forEach(c => {
        if (c.key in baseline) { next[c.key] = cloneValue(baseline[c.key]); }
        else { delete next[c.key]; }
      });
      if (Object.keys(next).length) { node.overrides = next; } else { delete node.overrides; }
      /* The pin goes with them, which is what puts the blue notice back. */
      delete node.versionPending;
      touch();
      commitCourseEdits();
      /* The pane is the editor and it reads the node, so it has to be rebuilt
         rather than repainted — `releasePaneEditor` then `renderView` remounts
         it on the restored values. The outline's title follows. */
      releasePaneEditor();
      renderView();
      LMSStructurePanel.render();
      if (window.LMSAuditLog) {
        LMSAuditLog.append({
          entityType: 'course', entityId: state.id,
          action: 'course.item_changes_discarded',
          summary: `Discarded ${n} unpublished change${n === 1 ? '' : 's'} to “${name}” in this course: `
                 + `${changes.map(c => c.label).join(', ')}. The library object was not affected.`,
        });
      }
      LMSToast.neutral(`Changes to “${name}” discarded for this course.`);
    },
  });
}

/**
 * What the outline has gained, lost and had edited since the course was last
 * published.
 *
 * 🚩 COUNTED **AND** NAMED (owner call 2026-10-29: *"mention the name of the
 * object here. handle added and removed similar to how we handled resources in
 * the LO publish panel, for edited — show the name of the object with edit
 * icon"*). The counts stay — `text` is what the BANNER and the step marks read,
 * where *2 added, 1 edited* is the whole sentence — and `DOM-131`'s card now
 * reads the three node lists instead, one row per object.
 *
 * 🚩 WHAT MADE THIS POSSIBLE WAS `publishedOutlineTree`, added 2026-10-27 for
 * *discard everything*. The reason this function counted rather than named was
 * never a design call: `publishedPlacements` maps ids to overrides and records
 * no `itemType`, so a REMOVED object could only be named by guessing which
 * repository to resolve its id against — and a wrong guess renders another
 * object's title, which is worse than a number. The tree keeps the NODES, so a
 * removed row is resolved exactly the way a live one is. 🚩 §12 had this as a
 * GAP, not as a decision, which is why it closes without an owner call on the
 * reasoning.
 *
 * 🚩 EDITED COUNTS TOO, and leaving it out was a real hole (caught by reading
 * the rendered dialog 2026-10-21). Changing a lesson's duration inside a course
 * appeared nowhere: it is not a tracked COURSE field — it lives on the outline
 * node — and the row count had not moved, so the summary said *Course Details,
 * Course Configuration* over a publish that also changed the content. An edit to
 * a lesson is the thing a learner notices most.
 *
 * Read LIVE, like everything else in that dialog — see `liveCourseChanges`.
 */
function contentDelta() {
  const baseline = state.publishedPlacements;
  if (!baseline) { return null; }
  const items = allObjects();
  const had = new Set(Object.keys(baseline));
  const live = items.filter(o => (o.itemType || 'object') === 'object' && !o.pending);
  const now = new Set(live.map(o => o.ref || o.id));

  /* 🚩 ONE ROW PER OBJECT, NOT PER PLACEMENT. The counts these lists replace
     were `[...now]` and `[...had]` — SETS of ids — so a course holding the same
     object twice reported one addition, and a named list built from the nodes
     would report two rows with the same title. `byId` keeps the set semantics
     and hands back a node to resolve, which is the whole difference between
     this and `live.filter(...)`. */
  const byId = nodes => {
    const seen = new Map();
    nodes.forEach(n => { const k = n.ref || n.id; if (!seen.has(k)) { seen.set(k, n); } });
    return [...seen.values()];
  };

  /* A node created this session has no `ref` to be in the baseline under, which
     is why `pending` rows are appended rather than filtered — they are new by
     definition and `now` cannot see them. */
  const addedNodes = byId(live.filter(o => !had.has(o.ref || o.id))
    .concat(items.filter(o => o.pending)));
  /* 🚩 FROM THE TREE, NOT FROM THE PLACEMENT MAP — see the header. The tree
     is what carries `itemType`, so `resolve` reads the same repository the row
     was rendered from before it was deleted. Filtered to real objects for the
     same reason the live side is: a section is not a row a learner meets. */
  const removedNodes = byId(flattenOutline(state.publishedOutlineTree)
    .filter(n => n && n.kind !== 'section' && (n.itemType || 'object') === 'object')
    .filter(n => !now.has(n.ref || n.id)));
  /* 🚩 AND THE COUNT STILL COMES FROM THE IDS, which is not belt-and-braces:
     `publishedOutlineTree` has only been written since 2026-10-27, so a course
     published before that has a placement map and NO tree — `discardAllCourseChanges`
     guards on exactly this. Counting the nodes alone would have made a removal
     disappear from the card, from the banner's sentence and from the version
     reason on those courses, which is the one failure this summary cannot have.
     The names are what degrade: `removedNames` comes back short, and the card
     falls back to the count row it drew before today. */
  const removedIds = [...had].filter(id => !now.has(id));
  /* Only rows that existed at the last publish can be UPDATED — a row added
     since is counted as added, and counting it twice would make three changes
     out of one. */
  const updatedNodes = byId(live.filter(o => had.has(o.ref || o.id)
    && placementChanges(o.ref || o.id, true).length));

  const added = addedNodes.length;
  const removed = removedIds.length;
  const updated = updatedNodes.length;

  /* 🚩 A REORDER IS ONLY A REORDER WHEN NOTHING WAS ADDED OR REMOVED. Inserting
     a lesson at the top shifts every id after it, so the sequences differ — and
     reporting *1 added, order changed* for one insertion would be the summary
     counting one action twice and the version section naming the wrong reason
     for the upgrade. Compared on the surviving ids only, so a genuine drag is
     still caught in the same breath as an unrelated addition. */
  const was = (state.publishedOutline || []).filter(id => now.has(id));
  const isNow = live.map(o => o.ref || o.id).filter(id => had.has(id));
  const reordered = state.publishedOutline
    ? was.join('|') !== isNow.join('|')
    : false;

  const bits = [];
  if (added) { bits.push(`${added} added`); }
  if (removed) { bits.push(`${removed} removed`); }
  if (updated) { bits.push(`${updated} updated`); }
  /* Last, and in words rather than a count: *order changed* is one fact about
     the list, not a number of rows. */
  if (reordered) { bits.push('order changed'); }
  if (!bits.length) { return null; }
  /* The node's own title through `resolve`, which is where a missing library
     record becomes *No longer in the library* rather than blank — the one state
     a list of names must not render as an empty row. */
  const names = nodes => nodes.map(n => (resolve(n) || n).title || 'Untitled');
  return {
    added, removed, updated, reordered, text: bits.join(', '),
    addedNames: names(addedNodes),
    removedNames: names(removedNodes),
    updatedNames: names(updatedNodes),
  };
}

/* =============================================================================
   DOM-131 · Pre-publish summary
   -----------------------------------------------------------------------------
   Six checks between pressing Save and Publish and learners seeing a change
   (owner call 2026-09-02). Not a validation gate — `validate()` has already
   passed by the time this opens, and anything that BLOCKS a publish is a red
   field on a rail destination, not a line in a dialog. This is the last read of
   what is about to go live, which is a different job: an admin who has been
   editing seven surfaces for an hour cannot hold all of it in their head, and
   publishing is the one action here with an audience.

   Every line is derived from state, so the dialog cannot claim something the
   record does not say. Where a check has nothing to read, it says so plainly and
   stays a check rather than being dropped — a summary that silently omits what it
   could not verify is worse than one that admits it.

   🚩 §12.58: two of the six are only partly readable. There is no per-assessment
   WEIGHT anywhere (the owner's sheet shows "carries 70% weight"), and no ALT TEXT
   field for a thumbnail.
   ============================================================================= */

/* 🚩 `CHECK_ICON`, `publishChecks()` AND `settingsSummary()` WERE DELETED HERE on
   2026-10-04, with the redesign that replaced the seven check rows with the
   course card and five settings (owner call). They had no other caller.

   What those checks carried and where it went, so nothing is lost by accident:
     Structure · Thumbnail        → the card itself draws both
     Completion criteria          → a settings row on the right
     Scored assessment            → reported a value nobody had asked about
     Audience · Instructor access → same, and both are `CRS-11`'s subject now
     Content readiness            → the ONE side effect, kept as `pub-side`

   🚩 §12.58 went with them: *no per-assessment weight and no thumbnail alt text
   anywhere in the record* was recorded against those checks, and it is still
   true of the record — it simply no longer has a surface complaining about it. */

function openPublishSummary(onConfirm, review) {
  const labelOf = (list, v) => (list.find(([k]) => k === v) || [])[1] || 'Not set';
  const items = allObjects();
  const folder = (state.folderId && window.LMSFolders && LMSFolders.byId)
    ? (LMSFolders.byId(state.folderId) || {}).name : null;
  const durLabel = m => (window.LMSLoPreview ? LMSLoPreview.durationLabel(m) : `${m} min`);

  /* ---- LEFT · the course card ---------------------------------------------
     Owner call 2026-10-04: *"show course card in the left that we built"*. It IS
     the one we built — `GLB-30`'s, through its exported renderer, so the cover,
     the status badge and the owner chip are the same ones `OBJ-01`'s Add-to-
     course panel and `CAT-02`'s grid draw. 🚩 A second card here would be a fork
     of a registered component, and this dialog is the worst place for one: it is
     a PREVIEW of what the admin is about to publish, so it has to look like what
     everyone else will see it as.

     🚩 *lessons*, NOT *items*. `CRS-04` has called them lessons since it was
     built — *4 of 6 lessons* — and this card is standing in for the learner's
     view of the course, so it takes the learner's word. The default meta line
     (`N items · E-learning`) is the LIBRARY's phrasing, which is right in a
     picker and wrong here. */
  const n = items.length;
  const card = window.LMSAddToCourse && LMSAddToCourse.card
    ? LMSAddToCourse.card({
        id: state.id || 'new',
        title: state.title.trim() || 'Untitled course',
        /* 🚩 STATUS AND DIFFICULTY LEFT OUT (owner call 2026-11-02: *"remove
           'beginner' and 'published' tags"*, with the Figma `[720-29389]`). The
           card used to pass `status: 'published'` for a cover badge and
           `difficulty` for a *Beginner* pill; both are gone — `noStatus`
           suppresses the badge the component draws unconditionally, and dropping
           `difficulty` is all it takes to drop the pill (the foot renders it only
           when there is one). */
        thumbUrl: state.thumbUrl,
        count: n,
        contributors: [],
      }, {
        /* `static` — no radio, no tick: there is nothing to choose in this
           dialog, and a selectable-looking card would say otherwise. */
        static: true,
        /* No status badge, no meta icon — the compact card follows the Figma
           `[720-29389]`: cover · name · plain-text meta · Preview link. */
        noStatus: true,
        noMetaIcon: true,
        meta: `${n} lesson${n === 1 ? '' : 's'}${
          state.durationMinutes ? ` · ${durLabel(state.durationMinutes)}` : ''}`,
        /* 🚩 THE SKILLS AS PILLS (owner call 2026-11-27: *"add skills pill in
           this card as well"*) — what the course develops is the product's
           moat (§1), and the summary card said nothing about it. `.sds-pill`,
           the passive tag; three, then *+N* with the rest on its tooltip. */
        bodyExtra: (() => {
          const names = (state.skills || []).map(sk => sk.name).filter(Boolean);
          if (!names.length) { return ''; }
          const shown = names.slice(0, 3);
          const rest = names.slice(3);
          return `<span class="atc-card__skills">${shown.map(nm => `<span class="sds-pill">${esc(nm)}</span>`).join('')}${
            rest.length ? `<span class="sds-pill" tabindex="0" data-tooltip="${esc(rest.join('\n'))}">+${rest.length}</span>` : ''}</span>`;
        })(),
        /* 🚩 THE CARD'S OWN FOOT, not a button beside the dialog's two (owner
           call 2026-10-04: *"have secondary, preview full course button in this
           card itself"*). It belongs to the CARD because it is about the thing
           the card is showing — and keeping it out of the footer leaves that row
           saying exactly what it said before: two answers, no third option that
           is neither.
           🚩 BOUND BY HAND BELOW, not by `data-cb-act`. I wrote it as a
           `data-cb-act` first on the assumption that the builder's delegated
           handler would catch it — it would not: that listener is bound to
           `.cb-shell`, and `GLB-19` appends its modal to `<body>`, which is
           outside the shell. The click went nowhere and the test caught it. */
        /* 🚩 A LINK BUTTON WITH THE EXTERNAL MARK (owner call 2026-10-04: *"make
           this a link button with added open in new tab icon"*). It was a
           secondary button, which gave the card a control at the same weight as
           the dialog's own two — three buttons for a two-way decision. A link is
           the right weight for *go and look at this*, and the icon is the one
           `OBJ-01` already uses for a destination that leaves the page, because
           this one genuinely opens a tab. Not a bare `<a href>`: the draft has
           to be written before the preview can resolve, which is a function and
           not a URL. */
        foot: `<button class="cf-btn--link pub-card__preview" type="button">Preview full course${
          '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/></svg>'
        }</button>`,
      })
    : '';

  /* ---- RIGHT · the five settings the owner named --------------------------
     Completion criteria · Category · Order · Enrolment · Certificate. The test
     each one passes is *would an admin be unhappy to discover this AFTER
     learners had it?* — and the reason this half exists at all is that the
     publish gate stopped checking the settings panel this morning: a default
     nobody has seen is a choice nobody made.

     🚩 THE SEVEN CHECK ROWS ARE GONE with the redesign, and one of them was
     load-bearing — see the note on `sideEffect` below. */
  /* 🚩 EVERY ROW READS THE SAME, AND EVERY ROW IS EDITABLE (owner call
     2026-10-05: *"dont show this different colored here, keep everything in
     normal form and have edit icon against each. that will close the popup and
     redirect the user to that particular setting"*).
     -------------------------------------------------------------------------
     Category used to draw amber with a note when it was empty, from the morning
     it became optional — a warning about a value that was a legitimate answer.
     It is REQUIRED again as of today, which means an empty one can no longer
     reach this dialog at all: the gate stops it on the settings page. So the
     colour was describing a state that cannot happen, and the note with it.

     What replaces the warning is a way to act: `goto` names the settings
     section each fact lives in, and the pencil beside it closes the dialog and
     puts the admin there. A summary whose whole job is *is this right?* needed
     an answer to *no* that was not "press Cancel and go looking". */
  const facts = [
    { label: 'Completion criteria', goto: 'navigation',
      value: state.completionRule === 'percent'
        ? `${labelOf(COMPLETION, state.completionRule)} — ${state.completionThreshold}%`
        : labelOf(COMPLETION, state.completionRule) },
    { label: 'Category', goto: 'classification', value: folder || 'Not filed' },
    { label: 'Order', goto: 'navigation', value: labelOf(SEQUENCING, state.sequencing) },
    { label: 'Enrolment', goto: 'enrollment',
      value: state.enrollmentApprovalRequired ? 'Needs approval' : 'No approval needed' },
    { label: 'Certificate', goto: 'certification',
      value: state.certificateEnabled ? 'Issued on completion' : 'None' },
  ];

  /* 🚩 THE *Needs attention* ROWS ARE GONE. They existed because settings errors
     did not block a publish, so this dialog was the last place they could be
     said. They block again as of today — the summary cannot open while one is
     outstanding — so the rows could never render. */

  const factRows = facts.map(f => `
    <div class="pub-set">
      <span class="pub-set__text">
        <span class="pub-set__label">${esc(f.label)}</span>
        <span class="pub-set__value">${esc(f.value)}</span>
      </span>
      ${f.goto ? `<button class="pub-set__edit" type="button" data-pub-goto="${esc(f.goto)}"
                          aria-label="Edit ${esc(f.label)}" data-tooltip="Edit in Course Configuration">${
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>'
      }</button>` : ''}
    </div>`).join('');

  /* 🚩 ONE SURVIVOR FROM THE CHECK ROWS, and it is here because it is the only
     one that described a SIDE EFFECT rather than a value: publishing this course
     publishes every draft object in it (owner call 2026-09-22), which changes
     records outside the course and cannot be undone by closing this dialog.
     Shown only when it applies, so a course of published objects says nothing.
     Everything else the seven rows carried is either on the card now (structure,
     thumbnail) or was reporting a value nobody had asked about. */
  const notLive = items
    .filter(it => (it.itemType || 'object') === 'object')
    .map(resolve)
    .filter(o => o && o.status && o.status !== 'published');
  /* `GLB-18`, the SDS alert — its INFO variant (owner calls 2026-10-04: *"use
     the sds alert banner component"*, then *"use info color, this should not
     sound like a warning. keep it neutral grey"*).
     🚩 THE SECOND CALL CORRECTED THE FIRST READING OF MINE. I built it amber on
     the reasoning that publishing somebody else's drafts is a consequence worth
     flagging — which is true, and amber made it sound like a mistake about to
     happen. It is not: it is what publishing a course DOES, every time, by
     design (owner call 2026-09-22). Neutral grey states it; amber argued with
     it. The variant was added rather than the error one reused for the same
     reason either way — nothing here is an error. */
  const sideEffect = notLive.length
    ? `<div class="sds-alert sds-alert--info pub-side" role="status">
         <span class="sds-alert__icon">${ICONS.infoFill}</span>
         <div class="sds-alert__body">
           <p class="sds-alert__title">${notLive.length} ${notLive.length === 1 ? 'object' : 'objects'} will be published with this course</p>
           ${/* 🚩 THE OWNER'S OWN SENTENCE (2026-10-04), and it is better than
                either of mine. I wrote the consequence as a RISK twice — *this
                reaches every other course they appear in*, then *this makes them
                live in every course that uses them* — and both read as a warning
                dressed in grey, which is the thing the colour change an hour
                earlier was correcting. Reuse is the POINT of the library: an
                object going live is it becoming available, not escaping. Same
                fact, and the admin is told what they gain rather than what they
                might have missed. */''}
           <p class="sds-alert__text">Once published, ${notLive.length === 1 ? 'this' : 'these'}
             will be available for reuse across courses.</p>
         </div>
       </div>`
    : '';

  /* =========================================================================
     GLB-45 · WHAT THIS PUBLISH ACTUALLY CHANGES (owner call 2026-10-21: *"use
     the right section where we show settings details while publishing to show
     the summary of changes"*).
     -------------------------------------------------------------------------
     The five settings below answer *is this configured right*. This answers a
     different question and it is the one an admin pressing Publish on a LIVE
     course is actually asking: *what moves for learners when I do this?* Until
     now the dialog could not say — it reads values, not deltas — so republishing
     a course after an hour of edits looked exactly like publishing one nothing
     had happened to.

     🚩 FOLDED BY `groupChanges`, the module's own, which `OBJ-02`'s publish
     dialog also uses. Two publish dialogs describing one field table are two
     chances to describe it differently; what each host supplies is its GROUPS —
     the surfaces it is edited on — and nothing else.

     🚩 STRUCTURE IS COUNTED AND APPENDED, NOT TRACKED. The outline is
     deliberately not a field in `COURSE_TRACKED` — a tracked field is one the
     banners' Discard can put back, and *discard the course structure* is not an
     action this product has. It belongs in the summary all the same: adding
     three lessons is the largest thing a republish can do, and a summary that
     named a renamed course and said nothing about three new lessons would be
     worse than no summary.

     EMPTY FOR A FIRST PUBLISH, and correctly so: a draft going live has no
     published version for anything to differ from. The block is omitted rather
     than printing *Nothing has changed*, because the card beside it is already
     the answer to *what is going live* in that case.
     ===================================================================== */
  /* *Already published* = there is a baseline to differ from. See the note on
     the two shapes below for why that, and not `state.status`. */
  const republish = !!(window.LMSUnpublished && state[UNPUB_KEY]);

  /* 🚩 THE CARDS ARE `GLB-45`'s OWN, SHARED WITH `OBJ-02` (2026-10-22, owner
     call: *"use this similar pattern for course versioning and changes as
     well"*).
     -------------------------------------------------------------------------
     This was a two-column run — *Course Details · Course Name, Course
     Description* — naming the SURFACE and listing the fields on it. The object
     dialog's rebuild the same day replaced that with one card per surface,
     each row carrying the VALUE as well as the field, and the two dialogs
     summarise one module's diff: a second rendering of it here is how they
     start describing one field table differently. So `cardsHtml` moved into
     the module and this supplies only what is local — the panes, their icons
     and their order.

     🚩 THREE ACROSS, LIKE THE OBJECT DIALOG (owner call 2026-10-29: *"use
     horizontal layout for the changes detected boxes, not vertical stack"*).
     They were stacked because they lived in a 316px column beside the course
     card, where three across would have been 90px each. The republish dialog
     is 816 now and the cards have two thirds of it, so the row — the part of
     the frames' layout that was only ever a function of having the width — is
     back. See `.pub-split--impact`.

     🚩 STRUCTURE IS COUNTED AND APPENDED, NOT TRACKED. The outline is
     deliberately not a field in `COURSE_TRACKED` — a tracked field is one the
     banners' Discard can put back, and *discard the course structure* is not
     an action this product has. It belongs in the summary all the same: adding
     three lessons is the largest thing a republish can do. */
  const content = contentDelta();

  /* 🚩 THE CONTENT CARD NAMES ITS OBJECTS (owner call 2026-10-29: *"mention
     the name of the object here. handle added and removed similar to how we
     handled resources in the LO publish panel, for edited — show the name of
     the object with edit icon"*).
     -------------------------------------------------------------------------
     It read *1 removed · 1 updated*, which is a true sentence that cannot be
     acted on: an admin who did not expect a removal has no way to tell from it
     WHICH lesson left, and the outline behind the dialog is showing the list
     without the row. Named, the same two lines are a thing to check.

     🚩 REMOVED FIRST, ADDED SECOND — the object dialog's Resources order and
     its reason: what is LEAVING sits next to the heading, because it is the
     half an admin cannot see anywhere else on screen. Updated comes last; it is
     the row that is still there.

     🚩 THE TREATMENT IS THE RESOURCE ROW'S, NOT A SECOND ONE. Removed is a
     bin and the name STRUCK THROUGH; added is a plus and the name in green;
     updated is the pencil and the name plain — the same glyph and tone trio
     `listRowsHtml` draws, through the same `plainRowHtml` renderer, so the two
     dialogs cannot drift apart. 🚩 Updated takes NO tone deliberately: green
     and struck are statements about MEMBERSHIP, and an object that was edited
     neither joined nor left.

     🚩 `order changed` KEEPS ITS COUNT-LESS ROW, and it is the one fact here
     that is not about an object: a reorder is a property of the LIST, so there
     is no name to put on it and no tone to give it — colouring it either way
     would be the card taking a side on a move that is neither a gain nor a
     loss. Last, after the rows it describes.

     🚩 CAPPED AT `GLB-45`'s OWN `listMax`, AND THE CAP IS STATED. Fifteen
     lessons added to a course would otherwise make this card four times the
     height of the two beside it and the dialog a scroller; truncating silently
     would make it look like six rows moved. The cap is across the WHOLE card,
     not per kind, because the height it protects is the card's. */
  const contentRows = [];
  if (content) {
    /* 🚩 AND THE COUNT ROW SURVIVES AS THE FALLBACK, for the one case that
       cannot be named: a course last published before `publishedOutlineTree`
       existed has no node to resolve a removal from (see `contentDelta`). The
       row it drew before today is still true — *1 removed* — so the card says
       that rather than dropping a fact it could not spell. Unstruck, because
       there is no name to strike: the modifier is the colour, and crossing out
       the card's own sentence is a different statement. */
    const rows = []
      .concat(content.removedNames.length
        ? content.removedNames.map(t => ({ icon: 'trash', tone: 'removed', strike: true, text: t }))
        : (content.removed ? [{ icon: 'trash', tone: 'removed', text: `${content.removed} removed` }] : []))
      .concat(content.addedNames.map(t => ({ icon: 'plus', tone: 'added', text: t })))
      .concat(content.updatedNames.map(t => ({ icon: 'pencil', text: t })));
    const max = (window.LMSUnpublished && LMSUnpublished.listMax) || 6;
    contentRows.push(...rows.slice(0, max));
    if (rows.length > max) {
      contentRows.push({ more: true, text: `+${rows.length - max} more` });
    }
    if (content.reordered) { contentRows.push({ icon: 'order', text: 'Order changed' }); }
  }

  /* *Course Content*, the words the structure panel's own heading uses — the
     admin is being told about the list they built in that rail, so it is named
     the way that rail names it. Spliced into the MIDDLE rather than pushed, so
     the three cards run Details → Content → Configuration; see the group
     table for why that order and not the stepper's. */
  const cardDefs = [];
  COURSE_CHANGE_GROUPS.forEach(g => {
    if (g.where === 'settings' && contentRows.length) {
      cardDefs.push({ label: 'Course Content', icon: 'list', rows: contentRows });
    }
    cardDefs.push(g);
  });
  if (contentRows.length && !cardDefs.some(d => d.rows)) {
    cardDefs.push({ label: 'Course Content', icon: 'list', rows: contentRows });
  }

  const changesHtml = window.LMSUnpublished
    ? LMSUnpublished.cardsHtml(liveCourseChanges(), cardDefs)
    : '';

  /* =========================================================================
     VERSION CHANGE — the second section (owner call 2026-10-21: *"Similar to how
     we handled this for LOs Summary"*).
     -------------------------------------------------------------------------
     The object dialog's split, in this dialog's row shape: the LABEL is the
     ANSWER (*No change* · *Upgraded*) and the VALUE is the EVIDENCE (`v2` ·
     `v2 → v3`). An admin comparing two of these reads the left-hand word alone,
     and both states say what the version will BE afterwards, so the two readings
     are the same promise in the same place.

     🚩 THE REASON IS NAMED, which the object's version row does not have to do:
     for an object, major means the FILE and there is only one of them. A course
     can be made major by five different things and four of them are undoable in
     one click, so the line that says WHICH is the line that makes the row worth
     reading rather than merely true.

     🚩 *PUBLISH WITHOUT VERSION CHANGE* IS OFFERED WHENEVER THE VERSION WOULD
     MOVE (owner call 2026-12-29: *"I want this toggle on the popups for
     courses, assessments where there is a version upgrade … so that user has
     the control of when to change the version or not"*). It was withheld here
     because every major trigger on a course is a fact and not an opinion; the
     publisher now decides anyway. Off by default, so the product's own answer
     still stands unless somebody changes it.
     🚩 NOT WHERE IT WOULD DO NOTHING: the approver's landing summary (*View
     details* only) and the reject dialog publish nothing, so they show the
     version line without it.
     ===================================================================== */
  const version = state.versionNo || 1;
  const upgrades = courseVersionMoves();
  const canKeep = republish && upgrades && !(review && (review.reject || review.landing));
  /* A recalled submission reopens on the choice it was sent with. */
  let keepVersion = canKeep && needsApproval() && LMSApproval.keptVersion('course', state.id);
  /* =========================================================================
     WHAT A COURSE VERSION UPGRADE DOES TO ENROLMENTS (owner call 2026-10-21).
     -------------------------------------------------------------------------
     🚩 THIS IS THE FIRST STATEMENT ANYWHERE IN THE PRODUCT OF WHAT A COURSE
     VERSION *MEANS*, and it is the fact that makes the whole upgrade safe to
     press: **existing enrolments stay where they are.** Without it the row says
     a number is about to change and leaves the admin to guess whether four
     hundred people half-way through are about to be moved onto a re-ordered
     course — which is exactly the guess that makes somebody not publish.

     ON THE VERSIONS, NOT ON THE SECTION HEADING. The sentence is about the two
     numbers beside it (who gets `v4`, who stays on `v3`), not about the idea of
     a version change, and a dot on the heading would be answering a question
     nobody asked yet.

     🚩 ONLY WHERE THE VERSION MOVES. On *No change* there is no new version for
     anybody to be enrolled onto, so the sentence would be describing something
     that is not happening. */
  const VERSION_NOTE = 'Any new learner enrolling to this course will be enrolled to '
    + 'this new version. Learners already enrolled will continue on the current version.';
  /* 🚩 THE MODULE'S LINE, NOT A SECOND VERSION ROW (2026-10-22). It was a
     heading over a label/value pair in this dialog's own row shape; it is now
     `GLB-45`'s *Version Impact : Upgraded* `v2` → `v3` — the same line, the
     same chips and the same green-is-where-you-land rule as the object dialog,
     because the two were already saying the same sentence in two typefaces.

     🚩 THE REASON SURVIVES AS THE LINE'S `note`, and it is the one thing the
     object dialog does not need: for an object major means the FILE and there
     is only one of them, while a course can be made major by five different
     things, four of which undo in one click. Naming which is what makes the
     line worth reading rather than merely true.

     🚩 AND THE `GLB-16` DOT STAYS ON THE NUMBERS (`after`, not on the label):
     the sentence is about who gets `v4` and who stays on `v3`. */
  const versionHtml = () => {
    if (!window.LMSUnpublished) { return ''; }
    const moves = upgrades && !keepVersion;
    return LMSUnpublished.impactHtml({
      label: moves ? 'Upgraded' : 'No Change',
      from: moves ? version : null,
      to: moves ? version + 1 : version,
      after: '',
      note: moves
        ? VERSION_NOTE
        : (keepVersion
          ? `Your changes go live in v${version}. Learners already enrolled get them too.`
          : 'Details and settings only — nobody has to re-take this course.'),
      trailing: canKeep ? LMSUnpublished.keepToggleHtml(keepVersion) : '',
    });
  };

  const pubOpts = ({
    /* =====================================================================
       THE NAME CAME OUT (owner call 2026-10-21: *"make this only 'Publish
       Changes'"*) — the same call `GLB-45`'s object dialog took the same day.
       ---------------------------------------------------------------------
       It was *Publish “<name>”*, so the heading's width depended on what
       somebody had called their course: at 48 characters it ran to the dialog's
       edge and sat a line away from the close button. The course's name is on
       the CARD directly below it, in the breadcrumb behind the dialog, and in
       the form the admin has been typing in — the only thing it was doing in
       the heading was making the heading long.

       🚩 TWO TITLES, BECAUSE THERE ARE TWO DIALOGS. *Publish changes* is true of
       a republish and false of a first publish: that shape has no baseline, so
       there are no changes to publish — the body says so by showing the settings
       readout instead of a delta, and a heading claiming otherwise would be the
       one line on screen contradicting everything under it. Same branch, same
       `republish` flag, and both are short and nameless, which is what the call
       is about. */
    title: needsApproval() ? LMSApproval.title('course', state.id) : (republish ? 'Publish changes' : 'Publish course'),
    /* =====================================================================
       TWO SHAPES, AND THE REPUBLISH ONE IS THE WIDE ONE (owner call
       2026-10-29: *"use the large sds modal size with width 816 for all
       scenarios. Keep the preview and version impact on the left side (1/3rd
       of the modal), and changes detected boxes and objects being published on
       the right side"*).
       ---------------------------------------------------------------------
       🚩 LEFT IS THE COURSE, RIGHT IS THE PUBLISH. The card is a picture of
       the record — name, length, difficulty, a way to go and look at it — and
       nothing on it changes when the admin presses the button. Everything else
       in the dialog is a statement about what pressing it DOES: which version
       learners land on, which panes moved, which objects go live alongside. So
       the rule between the two columns is a real division and not a gutter.

       🚩 THE VERSION LINE IS ON THE RIGHT, WITH THE REST OF THE OUTCOME
       (owner call 2026-10-29: *"move the version impact also to the right side
       and add a vertical divider between the left and right content"*). It sat
       under the card for one build, on the reading that *this course goes from
       v3 to v4* is a fact about the record. It is not — it is a fact about THIS
       PUBLISH, which is the question the whole right column answers, and the
       card was the only thing it had to say for itself over there.

       🚩 AND IT LEADS THAT COLUMN. The version is the ANSWER the admin came
       for and the cards are the evidence for it, so the one bold line goes
       first and the cards follow — the order `GLB-45`'s object dialog settled
       on the same week, for the same reason.

       🚩 ONE THIRD / TWO THIRDS, and the split is what makes the row of
       cards possible: at 816 the right column is ~492, which is three cards at
       the measure the object dialog's frames use. See `.pub-split--impact`.

       🚩 THE ALERT MOVED INSIDE THE RIGHT COLUMN. It was full-bleed under
       both columns, which is where a footnote about the whole dialog goes — but
       *4 objects will be published with this course* is a consequence of the
       content delta sitting directly above it, so it belongs to that column and
       not to the card. The FIRST-PUBLISH shape keeps it full-bleed: there is no
       delta there for it to belong to.

       🚩 THE FIRST PUBLISH IS UNTOUCHED (owner call 2026-10-22: *"do not
       touch the first time publish popup"*) — 520px, the card beside the five
       settings rows, the alert underneath. The five rows exist to answer *is
       this configured right*, which is the question of a first publish; the
       republish column carries the DELTA instead (owner call 2026-10-21: *"When
       publishing changes to a already published course, we do not need to show
       all settings on the right column"*). Keyed on the BASELINE and not on
       `state.status`, which is what `GLB-45` means by *already published*
       everywhere else on this page.
       ===================================================================== */
    bodyHtml: republish
      /* 🚩 THREE ROWS ACROSS THE FULL WIDTH (owner call 2026-11-02: *"convert
         this popup into 3 rows content using full width of the popup. make a
         smaller version of the course preview card and place it horizontally on
         the left side of version impact in the first row. Make the 3 change
         boxes use the full popup width in 2nd row. object published will be in
         3rd row."*).
         -------------------------------------------------------------------
         This reverses the 1/3-2/3 COLUMN split of 2026-10-29 — the card and the
         version line beside each other was right while the change boxes lived in
         the column under the version line and needed two thirds to make a row of
         three. Freeing the boxes to the full width is what the owner is after,
         and it costs the column: the card is now a compact HORIZONTAL card
         sharing ROW 1 with the version impact, the boxes take ROW 2 edge to edge,
         and the objects-published alert is ROW 3. The three pieces are the same
         three — `card`, `changesHtml`, `sideEffect` — rearranged, not rebuilt. */
      ? `
      <div class="pub-split pub-split--impact">
        ${/* 🚩 NO COURSE CARD ON A REPUBLISH (owner call 2026-12-08: *"remove
             this from publish changes panel for courses, it makes sense only on
             first publish"*). The admin is changing a course they already know;
             the card restated it and the dialog is about the DELTA. Row 1 is the
             version impact alone. The first-publish shape below keeps the card. */''}
        <div class="pub-split--impact__head">
          <div class="pub-split--impact__version">${versionHtml()}</div>
        </div>
        <div class="pub-split--impact__changes">${changesHtml}</div>
        ${sideEffect}
      </div>`
      : `
      ${/* THE ASSESSMENT AND ILT DIALOGS' LAYOUT (owner call 2026-11-27:
           *"design this also better like we did for ILT first time publish
           popup in terms of spacing and section sizes"*) — two equal columns
           32 apart (`--half`) and a *Settings* heading over the facts. */''}
      <div class="pub-split pub-split--half">
        <div class="pub-split__card">${card}</div>
        <div class="pub-split__facts"><h4 class="pub-split__facts-h">Settings</h4>${factRows}</div>
      </div>
      ${sideEffect}`,
    confirmLabel: needsApproval() ? LMSApproval.confirmLabel('course', state.id) : 'Publish',
    /* 🚩 PUBLISH ALONE AT THE FOOT (owner call 2026-10-05: *"Only publish will be
       at the botton"*). The secondary slot held *Edit settings*, which was the
       only way to act on something this dialog showed you — now every row has
       its own pencil pointing at the exact section, so one button covering all
       five was both vaguer and further away. `GLB-19`'s `hideCancel` is the
       supported way to say the dialog asks one thing; the X and Escape still
       dismiss it, which is what *not now* means here. */
    hideCancel: true,
    /* 🚩 NO `onCancel` ANY MORE. It routed a pressed *Edit settings* to the
       panel; with the button gone, every dismissal is a dismissal and the admin
       stays on the course they were editing — which is what the 2026-10-04 call
       asked for in the first place (*"why is the settings panel opening on
       close, land him on the course itself"*). `GLB-19`'s `reason` argument,
       added for that call, now has no consumer here; it is still used nowhere
       else, so it stays available rather than being removed. */
    onConfirm: () => onConfirm({ keepVersion }),
  });
  /* 🚩 THE APPROVER'S REVIEW (`GLB-57`, owner call 2026-12-02: *"when the
     approver lands, he sees the change summary popup with "approve and
     publish" and "view details" button"*). The SAME body — card, version line,
     change boxes — handed to `LMSApproval.reviewSummary`, which adds Maya's
     note above it and owns the title and the two buttons. Confirming runs
     `onConfirm`, which is the ordinary publish: approving IS publishing. */
  /* The reject dialog shows the same body (owner call 2026-12-03: *"have a
     reject button which shows the popup with summary of changes along with a
     rejection reason box"*). Back to `CRS-01` once decided — the approver's
     part is done. Deferred so the toast is read (it dies with the page). */
  if (review && review.reject) {
    LMSApproval.openReject({
      kind: 'course', id: state.id, name: state.title.trim() || 'Untitled course',
      bodyHtml: pubOpts.bodyHtml,
      onDone: () => {
        renderRecordNav();
        setTimeout(() => {
          location.href = window.LMSSpaceStore ? LMSSpaceStore.go('course-listing.html') : 'course-listing.html';
        }, 1200);
      },
    });
    return;
  }
  if (review) {
    LMSApproval.reviewSummary({
      kind: 'course', id: state.id, name: state.title.trim() || 'Untitled course',
      bodyHtml: pubOpts.bodyHtml,
      landing: !!review.landing,
      onApprove: () => onConfirm({ keepVersion }),
    });
  } else {
    LMSConfirm.open(pubOpts);
  }

  /* `GLB-19` builds its modal synchronously, so the button exists by the time
     `open()` returns. The listener dies with the node when the dialog closes,
     which is why there is nothing to unbind. */
  const verRow = canKeep && document.querySelector('.cf-modal .pub-split--impact__version');
  if (verRow) {
    verRow.addEventListener('click', e => {
      if (!e.target.closest('[data-pubimp-keep]')) { return; }
      keepVersion = !keepVersion;
      verRow.innerHTML = versionHtml();
      /* The row was replaced, and the switch that was pressed with it. */
      verRow.querySelector('[data-pubimp-keep]').focus();
    });
  }
  const previewBtn = document.querySelector('.cf-modal .pub-card__preview');
  if (previewBtn) { previewBtn.addEventListener('click', () => handleAction('preview-full')); }

  /* 🚩 THE PER-FACT PENCILS, bound the same way and for the same reason: the
     shell's delegated handler is on `.cb-shell` and `GLB-19` appends its modal to
     `<body>`, so a click in here never reaches it. That is the trap the Preview
     button fell into first, and these are the same shape.
     CLOSE, THEN ROUTE. The dialog is a question about values the admin is being
     sent to change, so leaving it open behind the settings page would be a
     stale summary over the thing that invalidates it. */
  document.querySelectorAll('.cf-modal [data-pub-goto]').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.pubGoto;
      LMSConfirm.close();
      state.settingsTab = tab;
      selectView('settings');
      /* After the view has painted — the section does not exist until it has. */
      requestAnimationFrame(() => {
        const sec = document.getElementById(`set-${tab}`);
        if (sec) { scrollSettingsTo(sec); }
      });
    });
  });
}

function doPublish(opts) {
  const o = opts || {};
  /* Read BEFORE the dialog: `reviewSummary` records the approval before it
     calls back, so asked inside the callback this would already be false. */
  const reviewing = isReviewing();
  validate();

  /* 🚩 THE GATE IS THE PAGE, NOT THE PANEL (owner call 2026-10-04: *"its wrong
     to show error for pages that user has not even visited. So while creating a
     course and trying to publish, show only the in page errors"*).
     -----------------------------------------------------------------------
     This replaces a rule that stood from 2026-09-30 and was wrong in a way that
     only showed up once somebody made a course from scratch: `validate()`
     checked every required field in the product, most of which live in a panel
     the admin had not opened, so a first publish failed on a Course Code and a
     Category nobody had been asked for — and the red dot on the settings tile
     was the interface blaming them for not visiting a page it had never sent
     them to.

     Two changes make the panel droppable from the gate rather than merely
     ignored: the code is GENERATED (`ensureCode`) and the category is OPTIONAL.
     What is left in the settings bucket — the completion threshold and the
     passing score — have valid defaults and can only be wrong if somebody typed
     into them, which means a page they HAVE visited. Those no longer block
     either; they surface as a warning row in the summary, where the admin is
     already deciding and has an Edit settings button under their thumb.

     🚩 AND SETTINGS ARE BACK IN IT (owner call 2026-10-05: *"spaces is mandatory
     but still save and publish does not land on settings page to fix the error,
     summary shows only when all in page errors are solved"*).
     -------------------------------------------------------------------------
     The 10-04 rule above is not reversed — its complaint was that the settings
     lived in a PANEL nobody had been sent to, and the gate was blaming an admin
     for not visiting a surface the product never offered them. Publish Settings
     is step 3 of the stepper now: it is on screen, numbered, in sequence, and
     reachable in one press. A required field there is a field the admin has been
     shown, which is the exact condition the 10-04 call was asking for.

     So the gate is every error again — but it ROUTES, which is the half that was
     missing in September. Content errors land on the overview; settings errors
     land on the settings page with the banner, the badged pill and the red field
     already painted. The admin is never told to fix something without being put
     in front of it.

     CONTENT FIRST when both are wrong: step 1 comes before step 3, and a course
     with no name is a worse place to start than a course with no category. */
  const content = contentErrorKeys();
  const settings = settingsErrorKeys();
  if (content.length || settings.length) {
    /* This press is the moment errors become visible — see `shownError`. */
    state.showErrors = true;
    /* The panel covers the pane we are routing to, so it closes even if the
       admin opened it by hand a moment ago. */
    closeSidePanel();
    /* 🚩 THE OVERVIEW STILL WINS WHEN IT HAS ANYTHING (2026-11-02). Content
       errors are now two kinds — fields on the overview form and sections in
       the outline — and `'info'` is only the right destination for the first.
       Asked in this order, step 1 keeps the precedence the comment above
       describes, and a course whose ONLY content problem is an unnamed section
       opens that section instead of a form with nothing red on it. */
    const firstSec = content.find(isSecTitleKey);
    if (content.some(k => !isSecTitleKey(k))) { state.view = 'info'; }
    else if (firstSec) {
      state.activeSectionId = secTitleKeyId(firstSec);
      state.view = `sec:${secTitleKeyId(firstSec)}`;
    } else { state.view = 'settings'; }
    renderAll();
    const n = content.length + settings.length;
    LMSToast.error(`${n} ${n === 1 ? 'field needs' : 'fields need'} attention before publishing.`);
    return;
  }

  /* 🚩 THE FORM IS CLEAN, SO NOTHING IS RED ANY MORE. Clearing this before the
     summary matters: the admin may have fixed the last field a second ago, and
     a dialog opening over a page still painted with errors reads as publishing
     in spite of them. */
  state.showErrors = false;
  /* Minted HERE and not at the top of this function: the title is guaranteed by
     the gate above, which is the only state in which a derived code means
     anything. */
  ensureCode();
  renderAll();

  /* The form is clean, so the decision is the admin's rather than the form's.
     `DOM-131` reads back what is about to go live — including every setting they
     never opened a panel to choose — and asks. */
  openPublishSummary(({ keepVersion }) => {
    /* 🚩 SEND FOR APPROVAL INSTEAD (`GLB-57`, owner call 2026-11-27). The
       edits are SAVED — held beside the live version, as a draft save holds
       them — and the submission is recorded; nothing goes live and no
       baseline moves, because publishing is the approver's act. */
    if (needsApproval()) {
      doSave({ silent: true });
      LMSApproval.submit('course', state.id, { keepVersion });
      LMSApproval.toast('course', state.id, state.title.trim() || 'Untitled course');
      /* Repainted INTO the lock (owner call 2026-12-24): no bar button, the
         pending banner with *Recall*, nothing editable. */
      renderAll();
      return;
    }
    /* 🚩 READ FIRST, AND THE ORDER OF THE NEXT FOUR LINES IS THE WHOLE POINT.
       -----------------------------------------------------------------------
       `courseVersionMoves()` compares live state against the PUBLISHED
       baseline, and three lines below this the baseline becomes live state — so
       asked any later it answers *nothing has changed* and no publish would ever
       move a version. Captured here, it is also exactly the answer the dialog
       the admin just read was showing, which is the property that matters more:
       a summary that promises `v2 → v3` and a save that writes `v2` is worse
       than either outcome. */
    const versionMoves = courseVersionMoves() && !keepVersion;
    /* Read in the same breath and for the same reason — `stampCoursePublished()`
       below replaces the baseline all three of these are measured against. */
    const publishChanges = liveCourseChanges();
    const publishContent = contentDelta();
    state.showErrors = false;
    state.status = 'published';
    /* Pending objects join the library HERE (owner call 2026-09-08), before the
       course is persisted — so what gets saved is an outline of references
       rather than a set of inline records. Existing objects are deliberately
       untouched: their course-local overrides stay this placement's, and
       publishing a course is not a decision about the shared object. */
    const made = commitPendingObjects();
    state.status = 'published';
    /* 🚩 `GLB-45`'s ONE CALL SITE ON THIS PATH, and it is AFTER
       `commitPendingObjects` — corrected 2026-10-21, having first been written
       the other way round on a reasoning that was exactly backwards.
       -----------------------------------------------------------------------
       I stamped it BEFORE, so that an object created in this session would be
       reported as *added* by the publish that added it. It already is: the
       dialog's body is built inside `openPublishSummary` and this callback runs
       only when the admin presses Publish, so the summary has been rendered and
       read long before anything here executes. What stamping early actually did
       was leave those freshly committed objects OUT of the new baseline — so the
       NEXT publish would report them as added a second time, and the version
       after that would upgrade for content that had been live all along.
       The baseline must describe the outline as it is going live, which is
       after the pending nodes have become real refs. */
    stampCoursePublished();

    /* EVERYTHING ELSE GOES LIVE WITH IT (owner call 2026-09-22: *"if not, when
       the user is publishing the course, all LOs in other than published state
       will be published automatically"*).
       -----------------------------------------------------------------------
       AFTER `commitPendingObjects`, deliberately: an object created in this
       session is not in the library until that runs, and publishing it before it
       exists would write to nothing. So a pending object is committed, then
       caught here like any other — one rule, not two.

       It reverses the comment three lines up: publishing a course WAS "not a
       decision about the shared object", and now it is, because the owner's call
       makes it one. That is a real consequence and worth naming — an object
       shared by five courses goes live when ANY of them publishes. It is also
       the only reading that makes sense of the pair: `DOM-100` stopped refusing
       unpublished content on the way in (same day), so something has to take it
       live on the way out or a course would ship with holes in it.

       `L2` still refuses, and out loud: an object with no skill cannot be
       published, and the admin is told which ones and why rather than being left
       to find them. */
    const pending = unpublishedItems();
    const lifted = [];
    const refused = [];
    pending.forEach(o => {
      const why = publishBlockedReason(o);
      if (why) { refused.push(o); return; }
      if ((o.itemType || 'object') === 'assessment') {
        if (window.LMSAssessmentStore) {
          const rec = LMSAssessmentStore.get(o.ref || o.id);
          if (rec) { LMSAssessmentStore.save(Object.assign({}, rec, { status: 'published' })); }
        }
      } else if (window.LMSObjectStore) {
        const rec = LMSObjectStore.get(o.ref || o.id);
        if (rec) { LMSObjectStore.save(Object.assign({}, rec, { status: 'published' }), { source: 'CRS-03' }); }
      }
      lifted.push(o);
    });

    /* 🚩 THE ENTRY IS BUILT BEFORE `persist()` AND APPENDED AFTER IT, and the
       split is forced: `liveCourseChanges()` reads the baseline, which
       `stampCoursePublished()` above has just replaced — so the FIELDS have to
       be read before this line — while the version number it reports is only
       settled by `persist()`. Captured here, written below. */
    const pubBefore = { isNew: false, versionNo: state.versionNo, status: 'published' };
    const pubFields = changeNames(publishChanges);
    const pubContent = publishContent;
    persist({ versionMoves, inPlace: keepVersion });
    if (window.LMSAuditLog) {
      const bits = [];
      if (pubFields) { bits.push(`Changed ${pubFields}`); }
      if (pubContent) { bits.push(`Course content: ${pubContent.text}`); }
      if (!bits.length) { bits.push('Published with no change since the last version'); }
      const moved = state.versionNo !== pubBefore.versionNo;
      if (moved) { bits.push(`New version v${state.versionNo}`); }
      if (keepVersion) { bits.push(`Published without version change, still v${state.versionNo}`); }
      LMSAuditLog.append({
        entityType: 'course', entityId: state.id, action: 'course.published',
        summary: `${bits.join('. ')}.`,
        before: moved ? `v${pubBefore.versionNo}` : null,
        after: moved ? `v${state.versionNo}` : null,
      });
    }
    renderAll();
    if (lifted.length) {
      LMSToast.success(`${lifted.length} item${lifted.length === 1 ? '' : 's'} published with the course.`);
    }
    /* NAMED, AND WITH THEIR OWN REASON — there are two now (archived, and `L2`'s
       missing skill) and they need different things done about them, so one
       toast per reason rather than one list with a guessed explanation. "2 could
       not be published" would send an admin looking through the outline for
       which two and why. */
    if (refused.length) {
      const by = {};
      refused.forEach(o => {
        const why = publishBlockedReason(o);
        (by[why] = by[why] || []).push(o.title || 'Untitled');
      });
      Object.keys(by).forEach(why => {
        const names = by[why].map(t => `“${t}”`).join(', ');
        LMSToast.error(`${names} ${by[why].length === 1 ? 'was' : 'were'} not published. ${why}`);
      });
    }
    if (made.length) {
      LMSToast.success(`${made.length} new learning object${made.length === 1 ? '' : 's'} added to the library.`);
      /* The "went in as a draft" warning that used to sit here is GONE (2026-09-22):
         the publish pass above takes every committed object live, so the only
         ones left as drafts are the ones `L2` refused — and `refused` already
         names them, which is strictly better than counting them. Two toasts
         about one set of objects is one toast too many. */
    }
    /* The approver's press names the maker it releases (`GLB-57`). */
    if (reviewing) {
      LMSApproval.approvedToast('course', state.id, state.title.trim());
    } else {
      LMSToast.success(`“${state.title.trim()}” published.`, {
        /* Publishing is reversible here — `status` goes back — and the summary is
           the moment an admin might notice the one thing they meant to change. */
      });
    }

    /* 🚩 PUBLISH HANDS OVER TO `CRS-10`, ON *Course details* (owner call
       2026-10-06: *"on publish redirect user to the course management page in
       course details tab so that user can go ahead and assign the users from
       there"*).
       -----------------------------------------------------------------------
       Publishing is where authoring ENDS and distribution begins, and until now
       it left the admin on the builder — a form whose work is finished, with
       the next step (assigning learners) on a page they had to know to go
       looking for. `?tab=details` rather than straight to the roster: the course
       has just gone live and the first thing to confirm is WHAT went live, with
       Learner Management one tab away. `CRS-10` validates the tab against
       `TABS`, so this stays a legal address if the row ever changes.

       🚩 AFTER THE TOASTS, AND DEFERRED. The toasts above are this page's and
       die with it, so navigating in the same tick would publish in silence — no
       confirmation of the course, the objects lifted with it, or the ones `L2`
       refused. The delay lets them be read, and `persist()` has already run, so
       the record and every object are written before anything moves. The refusal
       toasts matter most here: they name work still to do, and arriving on
       `CRS-10` having never seen them is how an object quietly stays a draft. */
    setTimeout(() => {
      location.href = LMSSpaceStore.go(
        `course-management.html?id=${encodeURIComponent(state.id)}&tab=details`);
    }, refused.length ? 2600 : 1200);
  }, reviewing ? { landing: !!o.landing } : null);
}

/* PREVIEW IS THE COURSE'S, ALWAYS, AND IT OPENS IN A NEW TAB (owner call
   2026-09-23: *"we don't need this split here, it will always be course preview
   here that opens in new tab"*).

   It was briefly a menu — *Preview assessment* · *Preview course* — while the
   assessment pane was open, on the reasoning that the pane had no preview of its
   own. The owner's call is the simpler read of the same fact this bar already
   states: **everything in it is the course's.** Save and Publish saves the
   course, the crumb names the course, and the preview is the learner's view of
   the course — which is a page in its own tab, not a panel over the builder, so
   it is not the kind of thing a pane's record would share a control with anyway.
   A menu offering two answers implied the button had been ambiguous; it never
   was.

   🚩 That leaves `GLB-41` unreachable from `CRS-03` — an assessment authored in
   the pane cannot be sat from here. See §12.114. The extraction stands on its own
   (it removed three copies of one panel) and the other three hosts are unchanged. */

function handleNavAction(key) {
  if (key === 'preview') { doPreview(); return; }
  if (key === 'publish') { doPublish(); return; }
  if (key === 'publish:more') {
    /* Plain Save lives here now the footer is gone — Save and Publish is one
       decision, saving without publishing is another, and the split button is
       exactly the control for that pair. */
    /* SAVE AS DRAFT, and — when there is something to discard — DISCARD ALL
       CHANGES (owner call 2026-11-02: *"add a option to discard all changes in
       this menu as well"*).
       -----------------------------------------------------------------------
       The 2026-09-30 call that cut this menu to one item (*"keep only 'save as
       draft'"*) was about not listing what you CANNOT do here — *Save and
       duplicate* and *Schedule publish…* were both unbuilt toasts. Discard all
       changes is the opposite: a real action that already exists, with its own
       `GLB-11` confirm, offered today only from `GLB-45`'s shell banner. A
       second route to it beside Save does not reopen that call — it is still a
       list of things you can actually do.
       🚩 Duplicate is NOT lost — the record kebab beside this button carries
       *Clone course*. Scheduled publish has no route and is unmentioned: §12.140.

       🚩 WITHHELD WHEN THERE IS NOTHING TO DISCARD, which is the same gate the
       shell banner keeps — `allCourseChanges().groups.length` is zero on a draft
       that has never been published (no baseline to differ from) and on a
       published course nobody has edited since. A *Discard all changes* that
       discards nothing is a destructive-looking control that does nothing, which
       is worse than its absence. Computed once here rather than read from a
       flag, because the diff is what the banner itself is derived from.
       🚩 `danger`, like *Delete course* in the record kebab — it throws away
       every edit across all three surfaces with nowhere to recover them, and
       `discardAllCourseChanges` asks first exactly as the banner's does (it is
       the same function). */
    /* 🚩 ONE ROW WHILE REVIEWING — *Reject* since 2026-12-03 (owner call:
       *"instead of send back, have a reject button which shows the popup with
       summary of changes along with a rejection reason box and primary CTA as
       confirm and secondary as send back"*; *Send Back* before). The edits are
       the maker's, so neither a draft save nor a discard is the approver's to
       make. The dialog is the publish summary's body through
       `openPublishSummary(…, { reject })` — no publish gate: refusing a
       submission does not need it to be publishable. */
    if (isReviewing()) {
      LMSMenu.open(document.querySelector('[data-nav-act="publish:more"]'), [
        { value: 'reject', label: LMSApproval.REVIEW.reject },
      ], v => {
        if (v !== 'reject') { return; }
        validate();
        openPublishSummary(() => {}, { reject: true });
      });
      return;
    }
    /* 🚩 *Discard all changes* LEFT THIS MENU (owner call 2026-12-24: *"remove
       discard changes from here"*). The caret holds the save decision only;
       throwing the edits away stays one press away on the shell banner's revert
       icon, which calls the same `discardAllCourseChanges`. The note above
       about withholding the row is history. */
    LMSMenu.open(document.querySelector('[data-nav-act="publish:more"]'), [
      { value: 'save', label: 'Save as draft' },
    ], v => {
      if (v === 'save') { doSave(); }
    });
    return;
  }
  if (key === 'more') {
    /* The record's own actions, as opposed to the save decisions in the split
       button beside it. Same set and same order as `CRS-01`'s row kebab, because
       they act on the same thing — the only difference is that here the record is
       already open, so "Assign learners" is a tab away rather than a menu item.

       🚩 THAT CLAIM WAS FALSE UNTIL 2026-10-03, and this is the third copy of one
       menu that proves why the claim has to be checked rather than asserted.
       Three owner calls had been applied to `CRS-01` and `CRS-10` and missed
       here: *Export course* was removed as a row that had never done anything
       (it still toasted *lands with the publish flow*), *Archive course* became a
       *Change status* submenu of the moves a course can actually make, and
       *Duplicate course* became `DOM-154` instead of a toast. `Move to space`
       (`GLB-29`) was never here at all. Brought into line in one pass. */
    /* 🚩 POST-DRAFT ONLY, AND SHORTER THAN `CRS-01`'s ROW KEBAB (owner call
       2026-12-09: *"in post draft states they can be there but remove clone,
       move to space in those cases as well"*). The ⋮ is not drawn on a draft
       (`renderRecordNav`), so this menu is always for a course past draft:
       *Audit log* and *Change status* — superseded 2026-12-10 by *Copy link*
       and *Audit log* (see below). *Clone course* and *Move to space* left
       the builder; they stay on `CRS-01`'s row kebab. *Delete course* stays
       draft-only (owner call 2026-10-03), so it no longer appears here. The
       `duplicate`, `move` and `delete` branches below stay for their other
       callers' sake and can no longer be reached from here. */
    const DRAFT = (state.status || 'draft') === 'draft';
    /* 🚩 A DRAFT GETS ONE ITEM, *Discard* (owner call 2026-12-09: *"add a kebab
       menu on the right with only discard option like we have while creating
       learning objects"*). The same single-item menu `OBJ-02` shows for an
       object that has never been saved (`openRecordMenu`), and the same act:
       leave without saving. A saved draft keeps its last save; only what has
       not been saved is thrown away. */
    if (DRAFT) {
      LMSMenu.open(document.querySelector('[data-nav-act="more"]'),
        [{ value: 'discard', label: 'Discard', danger: true }],
        v => { if (v === 'discard') { discardAndLeave(); } });
      return;
    }
    /* 🚩 COPY LINK AND AUDIT LOG, NOTHING ELSE (owner call 2026-12-10: *"make
       it consistent across everything object - LO, assessment, ILT, course.
       when in draft, it should only say discard, after first publish it should
       say copy link and audit log"*). The same pair `OBJ-02`, `ASM-02` and
       `ILT-02` show past draft. *Change status* left the builder with this
       call; the status moves stay on `CRS-01`'s row kebab and `CRS-10`'s bar.
       Audit log is still the one read-only view (owner call 2026-10-21). */
    LMSMenu.open(document.querySelector('[data-nav-act="more"]'), [
      { value: 'share', label: 'Copy link' },
      { value: 'audit', label: 'Audit log' },
    ],
    v => {
      /* `versions` is no longer emitted; `openVersionPanel` survives for the
         ONE caller that still has it — Publish settings' *See versions*, which
         opens from inside a panel and has a back step. See its note. */
      if (v === 'audit') { openAuditPanel(); return; }
      if (v === 'share') { copyCourseLink(); return; }
      if (v === 'duplicate') {
        if (!window.LMSDuplicateCourse || !state.id) {
          /* A course that has never been saved has nothing to copy — `GLB-20`
             holds no record for it, so the duplicate would be an empty shell
             with a name. Saving first is the honest instruction. */
          LMSToast.show('Save this course once before duplicating it.');
          return;
        }
        LMSDuplicateCourse.open({
          id: state.id,
          title: state.title,
          onDone: newId => {
            /* 🚩 TWO ENTRIES ON TWO RECORDS, the same pair a cloned learning
               object writes: the copy's log has to say where it came from, or it
               appears in the listing with a history that starts at *Created* and
               no trace of its origin — and the ORIGINAL's has to say it was
               taken, because that is a fact about it an auditor asking *who
               copied this* cannot get anywhere else. */
            if (window.LMSAuditLog) {
              LMSAuditLog.append({
                entityType: 'course', entityId: newId, action: 'course.created',
                summary: `Created as a draft by cloning “${state.title.trim() || 'Untitled course'}”.`
                       + ' Nothing is shared with the original — it is a separate record from this point on.',
              });
              LMSAuditLog.append({
                entityType: 'course', entityId: state.id, action: 'course.cloned',
                summary: 'Cloned into a new course, which starts as a draft at v1.',
              });
            }
            location.href = LMSSpaceStore
              ? LMSSpaceStore.go(`course-builder.html?id=${encodeURIComponent(newId)}`)
              : `course-builder.html?id=${encodeURIComponent(newId)}`;
          },
        });
        return;
      }
      if (v === 'move') {
        if (!window.LMSMoveTo || !window.LMSSpaceStore || !state.id) {
          LMSToast.show('Save this course once before moving it to a space.');
          return;
        }
        LMSMoveTo.open({
          ids: [state.id],
          mode: 'spaces',
          noun: 'courses',
          itemSpaceId: cid => {
            const sp = LMSSpaceStore.spaceOf('course', cid);
            return sp ? sp.id : null;
          },
          onMoveItems: (ids, spaceId, where) => {
            ids.forEach(cid => LMSSpaceStore.place('course', cid, spaceId));
            /* 🚩 A MOVE IS AN ACCESS CHANGE — the space is the boundary that
               decides who can reach the record (`GLB-32`), so moving one changes
               who can see it without changing anything visible on the record.
               Exactly what a log is for, and the same reason the object's move
               is audited. */
            if (window.LMSAuditLog) {
              ids.forEach(cid => LMSAuditLog.append({
                entityType: 'course', entityId: cid, action: 'course.moved',
                summary: `Moved to ${where}.`,
              }));
            }
            /* 🚩 THE PUBLISH-SETTINGS SPACE FIELD IS THE SAME FACT, so it is
               re-rendered — two controls over one value, and the one that was
               not clicked has to agree with the one that was. */
            state.spaceId = spaceId || null;
            renderAll();
            LMSToast.show(`Moved to ${where}.`, { type: 'success' });
          },
        });
        return;
      }
      if (v.indexOf('status:') === 0) { setCourseStatus(v.slice(7)); return; }
      if (v === 'delete') {
        /* `CRS-01` owns this — its dialog has the enrolment count the decision
           turns on, and duplicating that logic here is how the two would end up
           disagreeing about when a delete is allowed. */
        LMSToast.show('Delete is on the course row in CRS-01, where the record and its history are owned.');
      }
    });
    return;
  }
  LMSToast.show('CRS-03 · that action is not built yet.');
}

/* =============================================================================
   DOM-115 · Version history — through the shared module
   -----------------------------------------------------------------------------
   The panel itself is `lms-version-history.js`; this page supplies the record's
   history and performs the write. That split is deliberate: the module owns the
   SHAPE of the rule — Restore is absent from the latest row, Preview opens in a
   new tab — and only the host knows which store the record lives in.

   `courseVersions()` prefers what this session has saved over the seed, because a
   save made a moment ago has to appear above entries written months earlier.
   ============================================================================= */

/* =============================================================================
   CRS-03.8 · Learners — REMOVED WITH THE V2 SHELL (owner call 2026-09-28)
   -----------------------------------------------------------------------------
   The roster was a rail destination and nothing else: `renderLearners` was called
   from `renderV2Stage` alone, and this shell has no route to it. Deleted with the
   rail rather than left as ~200 lines no caller can reach — `ENROL_STATUS`,
   `ENROL_SOURCE`, `courseRoster`, `learnerProgress`, `learnerSummary`,
   `isOverdue`, the three summary tiles, the table and `shortDate` all went.

   `_roster.seed.js` is untouched on disk but 🚩 NO PAGE LOADS IT ANY MORE — this
   was its only host, so `window.LMS_COURSE_ROSTER` is now undefined everywhere.
   The file is kept as the export of `enrollment` for whoever rebuilds this view
   or builds the reporting surface that wants the same rows; it is data waiting
   for a consumer, not a live seed.
   The sitemap's `CRS-03.8` goes back to unbuilt; §12.57's 🚩 (Progress and Waiver
   have no data of their own) stays live for whoever builds it next, since it is a
   fact about the schema and not about this surface. See §12.122.
   ============================================================================= */

/* =============================================================================
   DOM-128 · Audit log — through the shared module
   -----------------------------------------------------------------------------
   The same split as `DOM-115` above, minus the write: an audit log is immutable
   (`GLB-14`), so this host supplies the record and its entries and has nothing to
   perform. A course saved in this session appears in Version history immediately
   because `persist()` mints a version — it does NOT appear here, because nothing
   in this preview appends to the log. 🚩 §12.55.
   ============================================================================= */

function courseAuditEntries() {
  return state.id ? LMSAuditLog.forEntity('course', state.id) : [];
}

/* `(N)` beside a menu label, or nothing at all (owner call 2026-09-08: "don't
   need subtext, put the number beside the version history like 'Version history
   (2)'").
   ---------------------------------------------------------------------------
   Both rows carried a `hint` subtext — "3 versions", "5 entries", "One version
   so far", "Nothing recorded yet" — a second line under every row saying in a
   sentence what a number says in three characters, and doubling the menu's
   height to do it. `OBJ-01`'s row kebab already used `(N)` inline, so this is
   that pattern applied to the second menu rather than a new one.

   VERSION HISTORY TAKES THE NUMBER; THE AUDIT LOG DOES NOT (owner call, same
   day). The two counts are not the same kind of fact: a version count is a
   property of the record that an admin weighs before opening it — three versions
   means there is something to compare — where the audit log's entry count only
   says how much scrolling is ahead. Neither is that useful; one is.

   ZERO PRINTS NOTHING. "Version history (0)" is a number arguing with itself; a
   bare label reads as "nothing to see", which is the same fact more quietly, and
   the panel says so properly when opened. */
const countSuffix = n => (n > 0 ? ` (${n})` : '');

function openAuditPanel() {
  LMSAuditLog.open({
    title: state.title.trim() || 'Untitled course',
    entries: courseAuditEntries(),
    /* 🚩 THE VERSIONS COME IN HERE NOW (2026-10-21, the `DOM-115` merge) — the
       same list, the same preview and the same restore the standalone panel was
       handed, folded into the one timeline. Unlike an object, a course HAS a
       learner-facing page at a version (`CRS-04?v=`), so Preview is real here
       and the kebab usually carries two items rather than one. */
    versions: courseVersions(),
    versionAction: 'course.version_created',
    entityType: 'course', entityId: state.id,
    /* Only once there is something saved to read — `CRS-04` renders from the
       store, so a never-saved course would open a blank learner page. */
    previewHref: persistedOnce()
      ? no => `course-preview.html?id=${encodeURIComponent(state.id)}&v=${no}`
      : null,
    onRestore: restoreVersion,
  });
}

function courseVersions() {
  const seeded = (window.LMS_COURSE_VERSIONS || {})[state.id] || [];
  return (state.versions || seeded).slice().sort((a, b) => b.no - a.no);
}

const persistedOnce = () => !!(window.LMSCourseStore && LMSCourseStore.get(state.id));

/**
 * `GLB-30` in PICK mode — the course catalogue as a multi-select.
 *
 * The same panel `OBJ-01`'s *Add to course* opens, which is what the owner asked
 * for by name. It is a variant of that panel rather than a second one: the list
 * it draws is the expensive part (twenty-three rows layered from the seed and the
 * store, not the three `LMSCourseStore.ids()` knows), and two copies of that walk
 * would disagree the first time either changed.
 *
 * Opens PRE-TICKED and returns the whole set, so un-ticking inside the panel is a
 * removal and this needs no diff. Removing from the field's own rows does not go
 * through here at all.
 */
function openPrereqPicker() {
  if (!window.LMSAddToCourse) {
    LMSToast.error('The course picker is not loaded on this page.');
    return;
  }
  LMSAddToCourse.open({
    mode: 'pick',
    /* A TABLE, NOT CARDS (owner call 2026-12-07: *"i want prerequisite course
       in course builder also to use table grid instead of cards"*) — `GLB-30`'s
       `view: 'table'`, the same one `ASG-02`'s *Add courses* uses. */
    view: 'table',
    /* Published courses only (owner call 2026-12-07). */
    publishedOnly: true,
    title: 'Add courses',
    meta: 'All of them must be completed before a learner can enrol',
    selected: state.prerequisiteCourseIds || [],
    /* 🚩 THIS COURSE IS NOT IN THE LIST (owner call 2026-10-13: *"do not show the
       course that i am working on in this list"*), reversing the call made when
       the picker was built.
       ---------------------------------------------------------------------
       It used to be SHOWN and rejected on pick, on the reasoning that a course
       missing from a list with no explanation is worse than one that cannot be
       chosen. That reasoning is wrong about this particular absence: *the course
       I am editing* is the one record whose absence from its own prerequisite
       list needs no explaining, because nobody looking for it expects to find
       it. What the old shape actually produced was an inviting, tickable card
       that answered with an error — a control offering something it would then
       refuse, which is the thing this project's no-disabled-buttons rule exists
       to avoid, arriving through the other door.
       A new course has no id yet, so there is nothing to exclude and nothing to
       filter — `exclude` takes an empty array and the panel is unchanged. */
    exclude: state.id ? [state.id] : [],
    onPick: ids => {
      /* THE CHECK STAYS, as a backstop rather than as the mechanism. `exclude`
         is what an admin experiences; this is what guarantees the record, and it
         costs one line. It can now only fire if the panel is opened with a stale
         `exclude` — so it no longer toasts, because a filter the admin cannot
         see doing its job should not announce itself. */
      const self = state.id;
      const clean = ids.filter(id => id !== self);
      state.prerequisiteCourseIds = clean;
      touch();
      /* 🚩 `renderBody()`, NOT `renderSidePanel()` (owner-reported 2026-11-11:
         *"when i am adding prerequisites, why it is not getting added here"*).
         This was written on 2026-09-29, when Course Configuration WAS a side
         panel and the pane behind it showed something else. On 2026-10-05 the
         settings became a page in the pane — and `renderSidePanel()` returns
         at its first line when no panel is open, so the pick was written to
         the record and drawn nowhere: the field kept reading *Add courses*
         until something else repainted it. `renderBody()` paints the pane AND
         whichever panel is open, which is correct on both hosts and is what
         every other settings mutation already calls. */
      renderBody();
    },
  });
}

/* 🚩 `openVersionPanel` IS GONE (2026-10-21, the `DOM-115` merge). Both its
   callers — the record kebab and Publish settings' *See versions* — open
   `openAuditPanel()` now, which was handed its `versions`, `previewHref` and
   `onRestore` unchanged. What did NOT come across is the back step
   (`backLabel`/`onBack`), which the merged panel has no equivalent for; see the
   note at the `[data-cb-versions]` handler for why that costs nothing today.
   DELETED rather than flagged: a second opener that still works is how the
   second panel comes back one surface at a time. `restoreVersion` below is
   untouched and still does the write. */

/**
 * Restore = save the old snapshot as a NEW version on top.
 *
 * The version being restored stays in the list, and so does the one that was
 * current — which is what makes this safe to try. `persist()` mints the new entry
 * through `recordVersion()`, so restoring goes through exactly the same path as
 * any other save rather than a special case that could drift from it.
 *
 * Returns the updated list so the panel repaints from what was actually written.
 */
function restoreVersion(no) {
  const v = courseVersions().find(x => x.no === no);
  if (!v) { return null; }
  const d = (v.snapshot && v.snapshot.details) || {};
  Object.keys(d).forEach(k => { state[k] = d[k]; });
  if (v.snapshot && v.snapshot.outline) { state.outline = JSON.parse(JSON.stringify(v.snapshot.outline)); }

  touch();
  const wasNo = state.versionNo;
  /* 🚩 A RESTORE ALWAYS MOVES THE VERSION, whatever the minor/major rule would
     say about the fields it brought back: the record is being put into a state
     it was in before, and the history has to be able to name the save that did
     it. `versionMoves: true` says so rather than letting `courseVersionMoves()`
     decide — a restore that changed only the title would otherwise write nothing
     to the history at all, which is a restore with no record of itself. */
  persist({ versionMoves: true });
  if (window.LMSAuditLog) {
    LMSAuditLog.append({
      entityType: 'course', entityId: state.id, action: 'course.restored',
      summary: `v.${no} restored as v.${state.versionNo}. Nothing was removed — v.${no} is still in the history.`,
      before: `v${wasNo}`, after: `v${state.versionNo}`,
    });
  }
  renderAll();
  LMSToast.show(`v.${no} restored as v.${state.versionNo}. Nothing was removed — v.${no} is still in the history.`,
    { type: 'success' });
  return courseVersions();
}

/* =============================================================================
   Wiring
   ============================================================================= */

LMSStructurePanel.init({
  mount: 'structurePanel',
  /* `info` is deliberately not passed on. The panel would render a hint dot for it,
     and the same sentence is already printed under the pane's own title — a tooltip
     that repeats what is on screen beside it is a control that does nothing, and two
     of them in a four-row menu is most of the menu. The string stays on
     `DETAIL_VIEWS` because `viewHead()` is what prints it. */
  /* A row in this menu means "the pane to the right becomes this". Course
     Material does not do that — it opens a panel — so it moved into the icon
     tiles below with Settings and User assignments (owner call 2026-09-08, per
     [Figma 323-17120 / 317-16250]), leaving Course Overview alone here.

     SKILLS & COMPETENCIES JOINS IT (owner call 2026-09-28). It qualifies on the
     same test the exclusion above is made of: it IS a pane, not a panel. The
     rule has not changed — the list of things that satisfy it has. */
  groups: () => DETAIL_VIEWS
    .filter(v => v.key === 'info')
    /* `errors` so the row can carry the same red mark the settings nav does
       (owner call 2026-09-30). The COUNT is worked out here and not in the
       panel: that module knows what rows exist and nothing about validation.
       `contentErrorKeys()` is already the split between what this form owns and
       what Publish settings does — the same list `focusErrorField` routes by —
       so the mark and the route cannot disagree about which tab a problem is on. */
    .map(v => ({ key: v.key, label: v.label, icon: v.icon,
                 /* `state.showErrors`, not `state.errors` — this page paints
                    nothing red until the admin has ASKED to publish, which is
                    what `shownError` enforces for every field and what the
                    owner's *"while publishing"* asks for. A mark that appeared
                    the moment a new course was opened would flag a course for
                    being new. */
                 errors: (v.key === 'info' && state.showErrors)
                   ? contentErrorKeys().length : 0 })),
  /* TWO tiles. `material` keeps its `DETAIL_VIEWS` key so the pane route still
     exists for anything that addresses it directly; what changed is how it is
     REACHED from the panel. */
  /* `where` places each one in the heading its region belongs to (owner call
     2026-09-09, `[Figma qQgKJmYhSgDt0UUZdRoMWW 331-18698]`): material is
     CONTENT, so it heads Course Content; settings is the record's, so it heads
     Course Details. */
  tiles: () => [
    { key: 'material', label: 'Course resources', icon: 'clip', where: 'structure',
      count: courseMaterialTotal,
      tip: n => (n
        ? `${n} resource${n === 1 ? '' : 's'} come with this course`
        : 'Add resources to this course') },
    /* 🚩 NO ALERT DOT (owner call 2026-10-04: *"its wrong to show error for pages
       that user has not even visited"*). The dot was the visible half of the old
       gate — it appeared after a blocked publish and counted
       `settingsErrorKeys()`, which on a new course meant a Course Code and a
       Category the admin had never been asked for. It was the interface blaming
       somebody for not visiting a page it had never sent them to.
       Nothing replaces it, because nothing in this panel blocks a publish any
       more: the code is generated, the category is optional, and the two numeric
       fields left can only be wrong if somebody typed into them — in which case
       they are already red on the field, and the publish summary names them with
       an Edit settings button beside it. */
    /* 🚩 THE SETTINGS GEAR IS GONE FROM THE HEADING (2026-10-05) — Publish
       Settings is STEP 3 now, at the foot of the panel where an author reaches
       it. It was a corner control on the *Course Details* heading, which put the
       last thing you do in the course above the first. `openSidePanel('settings')`
       is still how it opens; `onSelect` routes the step to it. */
    /* 🚩 NO User assignments TILE (owner call 2026-09-30: *"hide this from
       here"*). Who is enrolled is `CRS-10`'s User Management tab now — a table
       with a roster, statuses, due dates and an Assign users button — and a
       panel on the BUILDER offering the same decision is the same job in two
       places, with the smaller surface winning by being closer to hand.

       The panel itself is NOT deleted: `SIDE_PANELS.assignments` still renders,
       and `?tab=assignments` still opens it, so any link already carrying that
       address keeps working. 🚩 Nothing emits one any more — `CRS-01`'s row
       kebab used to and moved to `CRS-10` — so the panel is now reachable only
       by typing the URL. Left rather than removed because `CRS-11` (the assign
       panel `CRS-10`'s button is waiting on) is the next thing to be built, and
       what is in here is most of it. §12. */
  ],
  onTile: openSidePanel,
  /* ===========================================================================
     THE THREE STEPS (owner call 2026-10-05, `[Figma qQgKJmYhSgDt0UUZdRoMWW
     517-42431 / 522-43302 / 522-43592]`)
     ---------------------------------------------------------------------------
     Describe it, fill it, decide how it goes out. The panel had been two
     unrelated groups — *Course Details* holding a one-row menu, *Course Content*
     holding the outline — with Publish settings as a gear in the first one's
     corner, which put the LAST thing an author does in the heading above the
     first.

     THE STATE OF EACH STEP IS WORKED OUT HERE, not in the panel: that module
     knows what rows exist and nothing about whether a course is described or
     publishable. Same division `groups().errors` already follows.

     🚩 `error` BEATS `done`, and only after a blocked publish. `state.showErrors`
     is the same gate every field on this page uses (owner call 2026-10-04: *"its
     wrong to show error for pages that user has not even visited"*) — a step
     marked red the moment a new course opens would be flagging it for being new.
     ======================================================================== */
  steps: () => {
    /* 🚩 `outline` IS STEP 2's, NOT STEP 1's (owner call 2026-10-05: *"if no
       content is added, this should also show the error sign"*).
       -----------------------------------------------------------------------
       `contentErrorKeys()` carries it because it is not a SETTINGS field, which
       is the split that list was built to make — but it is not a field on the
       overview form either. It belongs to the structure panel, which
       `focusErrorField` has known since it was written: *`outline` is the
       exception in kind rather than in route*. So an empty course was turning
       step 1 red for a problem that is fixed in step 2, and step 2 reported
       nothing. Each step now claims exactly what it owns. */
    /* 🚩 `isStructureError`, NOT `k !== 'outline'` (2026-11-02). A section's
       missing name is fixed in step 2 like the empty outline it joins, and the
       hand-written exclusion would have sent it to step 1 — the exact bug the
       note above records, arriving a second time by the same route. */
    const overviewErrs = state.showErrors
      ? contentErrorKeys().filter(k => !isStructureError(k)).length : 0;
    const contentErrs = state.showErrors
      ? contentErrorKeys().filter(isStructureError).length : 0;
    /* DONE means *this step has what it needs*, which for the overview is the
       absence of the errors the publish gate would raise — the same list, asked
       before the gate rather than by it. */
    const overviewDone = !contentErrorKeys().filter(k => !isStructureError(k)).length;
    const hasContent = (resolvedOutline() || []).length > 0;
    const onOverview = state.view === 'info';

    const stepState = (isError, isDone, isCurrent) =>
      isError ? 'error' : isCurrent ? 'current' : isDone ? 'done' : 'todo';

    /* 🚩 `current` IS REPORTED SEPARATELY as well as folded into the state
       (owner-reported 2026-10-06: *"i am on the settings page but publish
       settings is not bold"*). `stepState` ranks the four so ONE mark can be
       drawn, and `error` has to outrank `current` there — a red bang says more
       than a blue number. But the rank also decided the bold, which is a
       different question: the mark reports the step's condition, the bold
       reports where the admin is standing. Arriving at a step BECAUSE it has
       errors is the one case where both are true, and it was the case that lost
       the bold. The panel now takes both and resolves them itself. */
    const onContent = !onOverview && state.view !== 'settings';
    const onSettings = state.view === 'settings';

    return [
      { key: 'overview', n: 1, label: viewLabel('info'), select: 'info',
        current: onOverview,
        /* `GLB-45` — see `stepUnpubNote`. The step's key maps to the field
           table's `where`, which is the only mapping there is. */
        note: stepUnpubNote('info'),
        state: stepState(overviewErrs > 0, overviewDone, onOverview) },
      /* 🚩 NO `select`. Course Content is a HEADING for the outline under it —
         there is no pane called "the content", the content IS the rows. A
         clickable step here would be a control whose only honest behaviour is
         to do nothing. Its `act` carries what the old heading's corner did: the
         resources paperclip and its count. */
      { key: 'content', n: 2, label: 'Course Content', tiles: 'structure',
        current: onContent,
        /* `GLB-45`, from the rows rather than from a field table — see
           `contentUnpubNote`. */
        note: contentUnpubNote(),
        state: stepState(contentErrs > 0, hasContent, onContent) },
      /* 🚩 STEP 3 REPORTS ITS OWN ERRORS (owner-reported 2026-10-05: *"the error
         mark did not come on this even though settings had errors"*). It was
         hardcoded to `false, false` — written when nothing on the settings page
         could fail, which stopped being true the moment Space and Category
         became required. The mark reads `settingsErrorKeys()`, the exact list
         the settings banner and the pill badges read, so the step cannot
         disagree with the page it opens.
         DONE is the absence of those errors — the same shape as step 1, whose
         done is the absence of `contentErrorKeys()`. */
      /* DONE needs BOTH: nothing wrong AND somebody has been here. A PUBLISHED
         course counts as having been — its settings went through the gate, so
         the tick is reporting a decision that was actually made. */
      { key: 'publish', n: 3, label: 'Course Configuration', select: 'settings',
        current: onSettings,
        note: stepUnpubNote('settings'),
        state: stepState(state.showErrors && settingsErrorKeys().length > 0,
                         !settingsErrorKeys().length
                           && (state.settingsSeen || state.status === 'published'),
                         onSettings) },
    ];
  },
  active: () => state.view,
  outline: resolvedOutline,
  /* `GLB-45` on the row's sub-line. The panel owns the slot, this owns the
     meaning — see `outlineItemMark`. */
  itemMark: outlineItemMark,
  onSelect: selectView,
  onAdd: openAddMenu,
  /* 🚩 THE EMPTY SECTION'S OWN ADD (owner call 2026-10-07). It aims the
     insertion at the section that was pressed rather than wherever the last
     click left `activeSectionId` — the box names its section and the content has
     to land in that one — and it opens the menu WITHOUT *Section*, which is the
     second half of the same call. See `openAddMenu`'s note for why that row is
     omitted rather than disabled. */
  onAddToSection: (sectionId, anchor) => {
    const sec = findSection(sectionId);
    if (!sec) { return; }
    state.activeSectionId = sec.id;
    openAddMenu(anchor, { noSection: true });
  },
  /* The classic shell gets it too — same builder, same course, and an agent
     that appears in one shell and not the other would read as a bug. */
  secondary: {
    label: 'Build with AI',
    icon: '<img src="../src/assets/img/sds-icon-darwin-ai.svg" width="16" height="16" alt="">',
    onClick: () => aiBuildStructure(),
  },
  onRowMenu: openRowMenu,
  /* The section row's bin (2026-10-01). Straight to `confirmDeleteSection`, which
     is the same `GLB-19` gate the one-entry menu called — the control changed,
     the confirmation did not. A bin that deleted on one click would be the wrong
     half of this change: the menu's cost was a pointless first click, not a
     useful pause. */
  onSectionDelete: id => {
    const sec = findSection(id);
    if (!sec) { return; }
    state.activeSectionId = sec.id;
    confirmDeleteSection(sec);
  },
  /* 🚩 THIS WAS MISSING, and it was invisible until 2026-09-08.
     -------------------------------------------------------------------------
     The V2 panel passed `onSectionRename` and this one never did, so it fell
     through to the module's NOOP: the classic panel would open the rename box,
     take the new name, commit it — and call nothing. Nobody noticed because
     rename was UNREACHABLE here: the wide variant's pencil does not render at
     313px, and the kebab's Rename entry was removed on 2026-09-02. Making the
     section name itself rename on click (owner call) gave it a route, and the
     no-op surfaced immediately as a rename that silently did not stick.

     The lesson is about defaults: a callback that defaults to a no-op turns a
     missing wire into a feature that appears to work. */
  onSectionRename: renameSection,
  onSectionToggle: id => {
    const sec = findSection(id);
    if (sec) { sec.collapsed = !sec.collapsed; LMSStructurePanel.render(); }
  },
  onMove: moveNode,
});

let courseFolders = window.LMS_COURSE_FOLDERS || [];
LMSFolders.init({
  get: () => courseFolders,
  set: next => { courseFolders = next; },
  countKey: 'courseCount',
});

/* ---- Delegated events ---------------------------------------------------- */

function closeSelects(except) {
  document.querySelectorAll('.cb-shell .folder-filter__list').forEach(l => {
    if (l !== except) {
      l.hidden = true;
      const wrap = l.closest('.folder-filter');
      wrap.classList.remove('folder-filter--open');
      const trg = wrap.querySelector('.folder-filter__trigger');
      if (trg) { trg.setAttribute('aria-expanded', 'false'); }
    }
  });
}

const shell = $('cbShell');

function pickRadio(row) {
  state[row.dataset.cbRadio] = row.dataset.value;
  touch();
  renderBody();
}

/* Arrow keys inside a radio group move the selection by firing `change` on the
   input — never `click` — so a click handler alone leaves the group keyboard-dead:
   the ring would move and the record would not. The input is `.sds-sr-only`
   rather than `tabindex="-1"` for the same reason, so it stays in the tab order
   and the browser's own group semantics keep working. */
shell.addEventListener('change', e => {
  const row = e.target.closest('[data-cb-radio]');
  if (row && e.target.type === 'radio') { pickRadio(row); }

  /* THE CUSTOM-FIELD PICKER. Before the generic `[data-cb-field]` branch, because
     it is a `GLB-23` whose pick is not a value to STORE but an instruction to add
     a row — writing `state.customAdd = 'cost_centre'` and stopping would put the
     parameter's key in a field nobody reads.
     🚩 A FULL `renderBody()` IS CORRECT HERE, against the rule in §16 about
     repainting over an open multi-select: this dropdown is a SINGLE select, so
     the interaction is over by the time `change` fires — and the repaint is the
     whole point, since the new row and the picker's own shortened list are both
     things the pick has just changed. */
  const cAdd = e.target.closest('[data-cb-custom-add]');
  if (cAdd && e.target.type === 'hidden') {
    const key = e.target.value;
    if (key && CUSTOM_PARAM[key] && !customRows().some(f => f.key === key)) {
      state.customFields = customRows().concat([{ key, value: '' }]);
      touch();
      renderBody();
      /* Straight into the box that just appeared. The admin picked a parameter
         in order to fill it in, and leaving the caret in the picker makes the
         next thing they do a hunt for a field that was not there a moment ago.
         `preventScroll` per §16 — a bare `focus()` reveals the field by
         scrolling every ancestor, the document included. */
      const box = document.querySelector(`[data-cb-custom="${CSS.escape(key)}"]`);
      if (box) { box.focus({ preventScroll: true }); }
    }
    return;
  }

  /* A `GLB-23` CARRYING `data-cb-field` reports here, not on `input` — its value
     lives on a hidden input that dispatches a bubbling `change`, and the generic
     field handler below is bound to `input`. So Provider would have rendered
     correctly and written nothing. One line, and it covers any future dropdown
     that takes the same attribute rather than earning its own branch. */
  const dd = e.target.closest('[data-cb-field]');
  if (dd && e.target.type === 'hidden') {
    state[dd.dataset.cbField] = e.target.value;
    state.touched.add(dd.dataset.cbField);
    touch();
    /* 🚩 EVERY `GLB-23` FIELD RE-VALIDATES, not just the two that happen to be
       required today (owner call 2026-10-05: *"validate errors live on page,
       like if select a space, that error should go away"*). This branch serves
       every dropdown that writes a plain `state` key — Difficulty, Provider,
       Course Type — and it only called `touch()`, which does not validate. None
       of those can fail yet, and that is exactly the kind of "fine until it is
       not" the two required fields just demonstrated: Space was in this same
       shape yesterday. Refreshing here means the next field to be made mandatory
       clears itself without anybody remembering to come back. */
    refreshSettingsErrors();
    return;
  }

  /* CATEGORY — `GLB-23` reports the pick, and a category CREATED in its own row
     reports identically, so one handler covers both. `renderBody()` because the
     field carries a required marker and an error badge that have to clear. */
  /* The completion items. Same rule as Category: a multi fires per tick, so no
     repaint — and nothing else on screen depends on the value. */
  const ci = e.target.closest('[data-cb-completion-items]');
  if (ci) {
    state.completionItems = String(ci.value || '').split(',').filter(Boolean);
    touch();
    return;
  }

  const cat = e.target.closest('[data-cb-folder-input]');
  if (cat) {
    const ids = String(cat.value || '').split(',').filter(Boolean);
    state.touched.add('folderId');
    state.folderIds = ids;
    /* The first is the one every other surface reads. §12.108. */
    state.folderId = ids[0] || null;
    touch();
    /* NOT `renderBody()`, which is what this did while the field was single.
       A multi fires `change` once per tick, and repainting replaces the dropdown
       the tick came from — so the list closed on the first pick and the second
       cost a second opening. The field's own error state is patched in place,
       and since 2026-10-05 so are the three other surfaces that report it: the
       settings banner, the pill badge and step 3's mark. `refreshSettingsErrors`
       re-validates first, because none of them can be right until it has. */
    refreshSettingsErrors();
    return;
  }

  /* SPACE — written straight through to `GLB-32`, not held for Save. The
     membership lives on the space rather than on the course, so `place` is the
     only write there is, and it moves the course out of whatever space held it
     before: a record belongs to exactly one. See `spaceSelectHtml`. */
  const sp = e.target.closest('[data-cb-space]');
  if (sp) {
    /* Snapshotted BEFORE `touch()`, which re-validates — the `data-cb-field`
       handler's note says why. */
    const errorsBefore = JSON.stringify(state.errors);
    state.spaceId = sp.value || '';
    state.touched.add('spaceId');
    if (state.id && window.LMSSpaceStore) {
      LMSSpaceStore.place('course', state.id, sp.value || null);
    }
    touch();
    /* 🚩 ON THE OVERVIEW FORM SINCE 2026-12-15, so its error is in THAT form's
       banner, which `refreshSettingsErrors` never reaches — picking a space
       cleared the field and left *Space — Pick a space* listed above it. The
       form's own route, as for Course Name: redraw when the error set moved.
       Safe here where Category's MULTI is not (see `refreshSettingsErrors`):
       this is a single pick, and the list has closed by the time it fires. */
    validate();
    if (JSON.stringify(state.errors) !== errorsBefore) { renderBody(); }
    LMSStructurePanel.render();
  }
});

/* Enter in the preview-video URL box is Add (2026-10-05) — a one-field row with
   a button beside it is a form, and a form that ignores Enter makes the admin
   reach for the mouse to finish something they just typed. */
shell.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.target.id !== 'cbPreviewUrl') { return; }
  e.preventDefault();
  handleAction('preview-url-add');
});

shell.addEventListener('input', e => {
  /* THE SECTION PANE'S FIELDS. Before `[data-cb-field]` and separate from it,
     because these write to an outline NODE rather than to `state` — the same
     reason `unlockOnPrevious` has always had its own handler. The section is
     read from `state.view` rather than carried on the element: the pane shows
     exactly one, so an id on every input would be the same id written twice. */
  const sf = e.target.closest('[data-cb-secfield]');
  if (sf) {
    const sec = state.view.startsWith('sec:') ? findSection(state.view.slice(4)) : null;
    if (!sec) { return; }
    /* Snapshotted BEFORE the mutation, for the same reason the `[data-cb-field]`
       branch below does it: `touch()` re-validates on its way to `renderFoot()`,
       so reading `state.errors` afterwards compares the new set against itself
       and a fix never looks like a change. */
    const errorsBefore = JSON.stringify(state.errors);
    sec[sf.dataset.cbSecfield] = sf.value;
    /* 🚩 TOUCHED, so the name reports on the keystroke rather than waiting for a
       publish (2026-11-02, with the required mark). `shownError` decides per key
       and the key is this section's — see `secTitleKey`. Clearing a name you are
       looking at is the one case where the error has to arrive immediately: the
       admin did it a character ago and nothing else on screen would say so. */
    if (sf.dataset.cbSecfield === 'title') { state.touched.add(secTitleKey(sec.id)); }
    touch();
    /* The outline row prints the name and nothing else this pane edits, so only
       a title keystroke is worth a repaint — and it has to be the PANEL alone.
       `renderAll()` would rebuild the pane under the caret. */
    if (sf.dataset.cbSecfield === 'title') { LMSStructurePanel.render(); }
    /* 🚩 AND THE PANE, BUT ONLY WHEN THE ERROR SET MOVED. That is once on the
       keystroke that empties the field and once on the one that refills it —
       never while a valid name is being typed, which is what would otherwise
       fight the caret. `renderView` goes through `rerender`, which keeps the
       scroll and puts focus back on `[data-cb-secfield="title"]`; that selector
       only resolves because the key is now in `FOCUS_KEYS`.
       `renderView`, not `renderBody`: nothing in the side panel reads a section. */
    if (JSON.stringify(state.errors) !== errorsBefore) { renderView(); }
    return;
  }

  /* A CUSTOM FIELD'S VALUE. Its own branch rather than `data-cb-field`, because
     it writes into a LIST and not onto a `state` key — the same reason the
     section pane's fields above have one. No repaint: nothing on screen is
     derived from the text, and a render per keystroke would fight the caret. */
  const cf = e.target.closest('[data-cb-custom]');
  if (cf) {
    const row = customRows().find(x => x.key === cf.dataset.cbCustom);
    if (row) { row.value = cf.value; touch(); }
    return;
  }

  const f = e.target.closest('[data-cb-field]');
  if (f) {
    const key = f.dataset.cbField;
    const num = f.type === 'number';
    /* Snapshotted BEFORE the mutation, because `touch()` re-validates on its way to
       `renderFoot()` — reading `state.errors` after it has run compares the new
       errors against themselves, so a fix never looked like a change and the field
       stayed red until something else happened to re-render. */
    const errorsBefore = JSON.stringify(state.errors);

    state[key] = num ? (f.value === '' ? null : Number(f.value)) : f.value;
    state.touched.add(key);
    touch();
    if (key === 'title') { renderRecordNav(); }
    /* The two hints that are computed from the field's own value — see
       `patchHint`. Here rather than in a repaint, because a repaint on every
       keystroke is the thing this handler exists to avoid. */
    if (key === 'recurrenceMonths') { patchHint(key, recurrenceLabel(state.recurrenceMonths)); }
    if (key === 'courseValidityFrom' || key === 'courseValidityTo') {
      patchHint('courseValidityFrom', validityHint());
      /* The TO input's `min` is the FROM's value, so the browser's own picker
         greys out the impossible half — but only if it is told when the FROM
         moves. Patched rather than re-rendered for the same reason as the hint. */
      const to = document.querySelector('[data-cb-field="courseValidityTo"]');
      if (to) { to.min = state.courseValidityFrom || ''; }
    }

    /* Only worth a redraw when the ERROR SET actually changed: typing in a valid
       field has nothing to repaint, and a full render on every keystroke fights
       the caret. `renderBody` restores scroll and focus, so the redraw itself is
       safe.
       🚩 NO LONGER GATED ON `state.showErrors` (2026-10-05). It was, because
       nothing could be red before a publish attempt — and `shownError` now
       decides that per key, so a field the admin has TOUCHED reports on the
       keystroke while the rest stay quiet. Leaving the gate here would have made
       the new rule unreachable: `touched` let the error through and nothing
       repainted to draw it. */
    validate();
    if (JSON.stringify(state.errors) !== errorsBefore) {
      renderBody();
      return;
    }
    /* THE PANE READS SETTINGS TOO (2026-09-28). Course overview's facts strip
       prints Level and Certificate off `courseDetailModel()`, and both are set in
       the panel — so typing a certificate validity left the strip saying "No
       expiry" over a field reading 12 until something else happened to repaint.
       The toggles were always fine; they go through the change handler, which
       calls `renderBody`.

       `renderView`, not `renderBody`: the panel must NOT be repainted, because
       the caret is in it — which is the whole reason this branch exists. The pane
       is a different surface and is covered by the panel, so nothing is being
       typed into it. Gated on the panel being open for exactly that reason: with
       it closed, the field being typed IS in the pane and this would fight the
       caret the comment above is about. */
    if (sidePanelKey && state.view === 'info') { renderView(); }
    renderFoot();
    return;
  }
  const profSearch = e.target.closest('[data-prof-search]');
  if (profSearch) { renderProfList(profSearch.dataset.profSearch, profSearch.value); }
  if (e.target.id === 'cbSegSearch') { renderSegmentList(e.target.value); }
  const surface = e.target.closest('[data-cb-rte-target]');
  if (surface) { writeRte(surface.dataset.cbRteTarget, surface.innerHTML); }

  const secTitle = e.target.closest('[data-cb-sec-title]');
  if (secTitle) {
    const sec = state.extraSections.find(x => x.id === secTitle.dataset.cbSecTitle);
    /* No re-render: retyping the title would move the caret on every keystroke. The
       learner page reads `state` when it renders, so nothing here needs repainting. */
    if (sec) { sec.title = secTitle.value; touch(); }
  }
});

/* 🚩 THREE HANDLERS CAME OUT HERE (2026-09-30) with the dead section view that
   was their only emitter: `data-cb-sec-name` (the old inline name field),
   `data-cb-required` (the per-item Required checkbox — see the note where that
   view was deleted; the flag is now unsettable) and `data-cb-goto`. Listeners
   for markup nothing renders are how a file grows a second, stale answer to a
   question — which is what today's name collision was. */

/* Arrow keys, Home and End on a focused card. Bound before the shell's other
   keydown work so a slider in focus does not also trigger a page shortcut. */
/** Append an empty objective and put the cursor in it. Empty is fine: it is a
    field the admin has opened, and `outcomesHtml` filters blanks out of the
    learner's list so nobody sees an empty bullet. */
function addObjective() {
  state.outcomes.push('');
  touch();
  renderBody();
  /* SYNCHRONOUS. `renderBody` → `renderView` writes the DOM immediately, so
     the field exists the moment it returns — and focusing inside a
     `requestAnimationFrame` did not stick, because by the next frame something
     downstream of the render had moved focus again. Measured both ways: sync
     lands on the new field, rAF lands nowhere. */
  const fields = document.querySelectorAll('[data-cdt-outcome-edit]');
  const last = fields[fields.length - 1];
  if (last) { last.focus(); }
}

/* ---- Objectives: one FIELD each, plus an add link ------------------------
   Owner call 2026-09-07, replacing "type into one box and press Enter". That
   was compact and unintuitive — nothing said Enter would commit, clicking away
   lost the draft, and an objective already in the list could not be corrected
   without deleting it. Now each objective is its own input.

   Written on INPUT, not on blur: `renderBody()` replaces the field, so waiting
   for blur meant the value was read off an element that no longer existed the
   moment anything else re-rendered. Writing per keystroke also means no draft
   can be lost, which was the complaint.

   No re-render per keystroke either — the array is updated in place and the
   field already shows what was typed. Re-rendering would move the caret to the
   end on every character, which is the bug §16 records about the search boxes. */
shell.addEventListener('input', e => {
  const box = e.target.closest('[data-cdt-outcome-edit]');
  if (!box) { return; }
  const i = Number(box.dataset.cdtOutcomeEdit);
  /* A real guard. This was a no-op with a nonsense condition — `!x === undefined`
     is always false — which would have written `state.outcomes[NaN]` if the
     index attribute were ever missing, quietly adding a NaN key to the array. */
  if (!Number.isInteger(i) || i < 0 || i >= state.outcomes.length) { return; }
  state.outcomes[i] = box.value;
  touch();
});

/* Enter adds the NEXT field rather than committing a hidden draft — a keyboard
   user typing five objectives should not reach for the mouse between them. */
shell.addEventListener('keydown', e => {
  const box = e.target.closest('[data-cdt-outcome-edit]');
  if (!box || e.key !== 'Enter') { return; }
  e.preventDefault();
  addObjective();
});

shell.addEventListener('keydown', e => {
  const slider = e.target.closest('[data-prof-slider]');
  if (!slider) { return; }
  const [kind, i] = slider.dataset.profSlider.split(':');
  const item = profList(kind)[Number(i)];
  if (!item) { return; }
  const next = LMSProficiencyCard.levelFromKey(e.key, item.level);
  if (next == null) { return; }
  e.preventDefault();
  setProfLevel(kind, Number(i), next);
  /* The card was replaced, so focus has to be put back on the new one or the
     next arrow press goes nowhere. */
  const back = document.querySelector(`[data-prof-slider="${kind}:${i}"]`);
  if (back) { back.focus(); }
});

shell.addEventListener('keydown', e => {
  if (e.target.id === 'cbTopic' && e.key === 'Enter') {
    e.preventDefault();
    const v = e.target.value.trim();
    if (v && !state.topics.includes(v)) { state.topics.push(v); touch(); renderBody(); }
  }
});

shell.addEventListener('click', e => {
  const t = e.target;

  /* =========================================================================
     GLB-45 · DISCARD, FROM THE BANNER ON THIS SURFACE
     -------------------------------------------------------------------------
     🚩 GATED ON THE VIEW, and it has to be. `data-unpub-discard` is the
     module's attribute and THREE banners can emit it on this page — Course
     Details, Course Configuration, and the one the LO pane draws inside the
     mounted editor. The pane's belongs to `DOM-78`, which binds its own
     delegated handler to its own roots and routes the press to
     `discardPlacementChanges` through `st.onDiscard`; this listener is on
     `.cb-shell`, which CONTAINS that pane, so without the gate one click would
     run both — discarding a placement and then a whole form.

     The view is the discriminator rather than a second attribute because it is
     already the truth: `info` and `settings` are the only two views that can
     host these banners, and neither can host the editor. A `data-cb-*` alias
     would have worked too and would have meant the course's banner was no
     longer the component's banner.
     ===================================================================== */
  /* 🚩 FOUR BANNERS NOW, AND THE SHELL'S IS CHECKED FIRST (2026-10-27). It
     emits the module's own `data-unpub-discard` like the other three, and it is
     the one that cannot be told apart by the VIEW — it is up on every view,
     including the two the gate below admits. So it is discriminated by WHERE IT
     IS: the only banner outside `#cbContent`, which is also the whole reason it
     is allowed to discard everything. Before the gate, or an admin standing on
     Course Details would press *Discard all changes* and get that one form. */
  if (t.closest('#cbUnpubAll [data-unpub-discard]')) {
    discardAllCourseChanges();
    return;
  }

  /* 🚩 THE PER-SURFACE BANNER DISCARD BRANCH WENT WITH THE BANNERS (owner call
     2026-11-02). `courseBannerHtml('info')` / `('settings')` are no longer
     rendered, so nothing on the `info` or `settings` views emits
     `data-unpub-discard` except the shell banner (caught above) and the LO pane's
     own banner (a `lo:` view, routed by `DOM-78`). A field-level revert replaces
     what this branch did; see `revertCourseField`. */
  const cbRevert = t.closest('[data-cb-revert]');
  if (cbRevert) { revertCourseField(cbRevert.getAttribute('data-cb-revert')); return; }

  const subtab = t.closest('[data-cb-subtab]');
  if (subtab) {
    /* Scroll to it — the section is already on the page, so re-rendering would
       throw away the reader's position for no reason.
       -----------------------------------------------------------------------
       Tweened by hand rather than with `scrollIntoView({behavior:'smooth'})` or
       `scrollTo({behavior:'smooth'})`. Both of those are silently no-ops wherever
       the platform's scroll animation is unavailable — the click does nothing at
       all, which is far worse than not animating. `scroll-behavior: smooth` in CSS
       has the same failure, and worse: it makes even a plain `scrollTop` assignment
       animate, so the deterministic fallback stops working too. */
    const sec = document.getElementById(`set-${subtab.dataset.cbSubtab}`);
    if (sec) { scrollSettingsTo(sec); }
    return;
  }

  /* An alert row takes you to the field it is about. The field is already on the
     page — the alert is a summary of one long form, not a separate screen. */
  const errGoto = t.closest('[data-cb-errgoto]');
  if (errGoto) { focusErrorField(errGoto.dataset.cbErrgoto); return; }

  const trigger = t.closest('[data-cb-select-trigger]');
  if (trigger) {
    e.stopPropagation();
    const wrap = trigger.closest('.folder-filter');
    const list = wrap.querySelector('.folder-filter__list');
    const willOpen = list.hidden;
    closeSelects(willOpen ? list : null);
    list.hidden = !willOpen;
    wrap.classList.toggle('folder-filter--open', willOpen);
    trigger.setAttribute('aria-expanded', String(willOpen));
    return;
  }

  /* TAKE A CUSTOM FIELD OFF. No confirm: the parameter goes straight back into
     the picker, so putting it back is one click and the typed value is the only
     thing lost — which a confirm dialog on every removal is a poor trade for.
     🚩 The VALUE does go. Keeping it against the day the field is re-added would
     mean a course carrying data for a parameter it does not use, and a field
     that comes back already filled in with something the admin deleted. */
  const cRm = t.closest('[data-cb-custom-remove]');
  if (cRm) {
    state.customFields = customRows().filter(f => f.key !== cRm.dataset.cbCustomRemove);
    touch(); renderBody();
    return;
  }

  const set = t.closest('[data-cb-set]');
  if (set) {
    const key = set.dataset.cbSet;
    const raw = set.dataset.value;
    state[key] = raw === '' ? null : (/^\d+$/.test(raw) ? Number(raw) : raw);
    closeSelects(); touch(); renderBody();
    return;
  }

  const radio = t.closest('[data-cb-radio]');
  if (radio) { pickRadio(radio); return; }

  /* Language chips. Add and remove keep `defaultLanguage` honest, because the
     spec makes it dependent: it must always be one of the available languages or
     the runtime fallback points at content that does not exist. */
  const langAdd = t.closest('[data-cb-lang-add]');
  if (langAdd) {
    const l = langAdd.dataset.cbLangAdd;
    if (!state.availableLanguages.includes(l)) { state.availableLanguages.push(l); }
    /* First one in becomes the default, per the spec — and a later pick does not
       steal it, because the author may already have chosen a fallback. */
    if (state.availableLanguages.length === 1) { state.defaultLanguage = l; }
    closeSelects(); touch(); renderBody();
    return;
  }
  const langRm = t.closest('[data-cb-lang-remove]');
  if (langRm) {
    const l = langRm.dataset.cbLangRemove;
    state.availableLanguages = state.availableLanguages.filter(x => x !== l);
    /* Dropping the language that WAS the default leaves the fallback pointing at
       content the course no longer has, so it moves to the first one left. Blank
       is not a state the field can be in with languages still listed. */
    if (state.defaultLanguage === l) {
      state.defaultLanguage = state.availableLanguages[0] || 'English';
    }
    touch(); renderBody();
    return;
  }

  const tog = t.closest('[data-cb-toggle]');
  if (tog) { const k = tog.dataset.cbToggle; state[k] = state[k] ? 0 : 1; touch(); renderBody(); return; }

  const reset = t.closest('[data-cb-reset]');
  if (reset) { const k = reset.dataset.cbReset; state[k] = TIER_DEFAULTS[k].value; touch(); renderBody(); return; }

  const rte = t.closest('[data-cb-rte]');
  if (rte) {
    e.preventDefault();
    /* Scoped to the editor the button belongs to. Reaching for a fixed id applied
       every command to the first box on the page regardless of which toolbar was
       pressed — invisible while there was only one. */
    const surf = rte.closest('.cb-rte').querySelector('[data-cb-rte-target]');
    if (surf) {
      surf.focus();
      document.execCommand(rte.dataset.cbRte, false, null);
      writeRte(surf.dataset.cbRteTarget, surf.innerHTML);
    }
    return;
  }

  /* The Category select's open/close/pick trio is gone — `GLB-23` owns all three
     and reports on a bubbling `change`. See `onCategoryChange` below. */

  const autofill = t.closest('[data-cb-autofill]');
  if (autofill) { autofillProf(autofill.dataset.cbAutofill); return; }

  const ai = t.closest('[data-cb-ai]');
  if (ai) {
    const isSkill = ai.dataset.cbAi === 'skill';
    if (isSkill) {
      addProf('skill', ai.dataset.value, 'ai');
    } else {
      if (!state.topics.includes(ai.dataset.value)) { state.topics.push(ai.dataset.value); }
    }
    touch(); renderBody();
    /* The suggestion pills sit above the list too, so accepting one has exactly
       the same problem as picking from the typeahead. Topics are chips beside
       their own field and need nothing. */
    if (isSkill) { revealProf('skill'); }
    return;
  }

  /* ---- What you'll learn · TPL-10 -------------------------------------- */
  /* NO `[data-cdt-skills-go]` / `[data-cdt-competencies-go]` ROUTES. They served
     the overview's two link cards, which became the `skills` destination on
     2026-09-28; nothing emits either attribute now, and the settings categories
     they pointed at are gone with them. `state.view = 'skills'` is the route.

     `[data-cdt-structure-go]` went the same way. It served the overview's Course
     content card, removed 2026-09-28, and called `selectV2('structure')` — a V2
     destination. This shell has no structure VIEW: the outline is the left panel
     and is always on screen, so there was nowhere for it to go even before the
     shell was removed. */
  if (t.closest('[data-cdt-autofill]')) { aiAutofillAbout(); return; }
  /* A fact's edit icon, and the certificate card's — both name the settings
     CATEGORY they belong to, so one handler serves every one of them. The
     category is selected before the view renders, or the settings page would
     open on Classification and then jump. */
  /* The skills view's two segments. `renderView`, not a local repaint: the tab
     changes which FIELD is mounted, and `DOM-127`'s typeahead binds on render —
     swapping the block under it by hand would leave the old listeners on a node
     that is no longer in the document. */
  const skillTab = t.closest('[data-cb-skill-tab]');
  if (skillTab) { skillsTab = skillTab.dataset.cbSkillTab; renderView(); return; }

  /* Publish settings' *See versions*, now the same panel as everything else
     (2026-10-21). 🚩 IT LOST ITS BACK STEP, and that is the one real cost of the
     merge on this page: the standalone panel could return to the settings SIDE
     PANEL it was opened over, and `DOM-128` has no `onBack`. It costs nothing
     here any more — Publish settings has been a PAGE since 2026-10-05, not a
     panel, so closing the log puts the admin back on it with their scroll
     intact. The `from: 'settings'` argument was describing a shell that no
     longer exists. §12.197 records the back step as the thing to add if a
     stacked caller ever returns. */
  if (t.closest('[data-cb-versions]')) { openAuditPanel(); return; }

  /* ---- Prerequisite courses -------------------------------------------- */
  if (t.closest('[data-cb-prereq-add]')) { openPrereqPicker(); return; }
  const prereqX = t.closest('[data-cb-prereq-remove]');
  if (prereqX) {
    const id = prereqX.dataset.cbPrereqRemove;
    state.prerequisiteCourseIds = (state.prerequisiteCourseIds || []).filter(x => x !== id);
    touch();
    /* `renderBody()` — the same stale call `openPrereqPicker` carried, fixed
       with it (2026-11-11). Unreachable as a bug only because no row could be
       drawn to press remove on. */
    renderBody();
    return;
  }

  const setGo = t.closest('[data-cdt-setting-go]');
  if (setGo) { goToSetting(setGo.dataset.cdtSettingGo); return; }
  const outAdd = t.closest('[data-cdt-outcome-add]');
  if (outAdd) { addObjective(); return; }
  const outRm = t.closest('[data-cdt-outcome-remove]');
  if (outRm) {
    state.outcomes.splice(Number(outRm.dataset.cdtOutcomeRemove), 1);
    touch(); renderBody();
    return;
  }

  /* ---- Skills and competencies · DOM-127 ------------------------------- */

  const profAdd = t.closest('[data-prof-add]');
  if (profAdd) {
    const [kind, id] = profAdd.dataset.profAdd.split(':');
    addProf(kind, id);
    renderBody();
    revealProf(kind);
    return;
  }
  /* The card addresses itself as `kind:index` — see `DOM-127`. Splitting here
     rather than passing three data attributes keeps the component ignorant of
     what the host stores. */
  const profSet = t.closest('[data-prof-set]');
  if (profSet) {
    const [kind, i, level] = profSet.dataset.profSet.split(':');
    setProfLevel(kind, Number(i), Number(level));
    return;
  }
  const profRm = t.closest('[data-prof-remove]');
  if (profRm) {
    const [kind, i] = profRm.dataset.profRemove.split(':');
    profList(kind).splice(Number(i), 1);
    touch(); renderBody();
    return;
  }
  /* A press anywhere on the track, not only on a label. */
  const profSlider = t.closest('[data-prof-slider]');
  if (profSlider && !t.closest('[data-prof-set]')) {
    const [kind, i] = profSlider.dataset.profSlider.split(':');
    setProfLevel(kind, Number(i), LMSProficiencyCard.levelFromClick(profSlider, e.clientX));
    return;
  }
  const topicRm = t.closest('[data-cb-topic-remove]');
  if (topicRm) { state.topics.splice(Number(topicRm.dataset.cbTopicRemove), 1); touch(); renderBody(); return; }

  const segAdd = t.closest('[data-cb-seg-add]');
  if (segAdd) { addSegment(segAdd.dataset.cbSegAdd); return; }
  const segRm = t.closest('[data-cb-seg-remove]');
  if (segRm) { removeSegment(segRm.dataset.cbSegRemove); return; }

  const xsecRm = t.closest('[data-cb-xsec-remove]');
  if (xsecRm) { removeDescriptionSection(xsecRm.dataset.cbXsecRemove); return; }

  const matOpen = t.closest('[data-cb-material-open]');
  if (matOpen) { openMaterialPanel(matOpen.dataset.cbMaterialOpen); return; }

  /* A material row's DELETE — course material and object attachments both. The
     rows are rendered by one function, so this is one branch. It was a kebab
     opening a one-item menu until 2026-09-22; `GLB-38` carries the reasoning. */
  const matDel = t.closest('[data-cb-mat-del]');
  if (matDel) { removeMaterialRow(matDel); return; }

  /* A group heading in the Course material panel — go to that object.
     CLOSES THE PANEL FIRST, and that is the whole point rather than tidiness:
     the panel is a 760px overlay over the pane the object opens in, so selecting
     behind it would land correctly and show nothing. */
  /* `versionUpdatesAlertHtml`'s rows — open that object in the pane, where its
     own blue banner carries *Update now*. */
  const verGoto = t.closest('[data-cb-vergoto]');
  if (verGoto) { selectView(`lo:${verGoto.dataset.cbVergoto}`); return; }

  const matGoto = t.closest('[data-cb-mat-goto]');
  if (matGoto) {
    closeSidePanel();
    selectView(`lo:${matGoto.dataset.cbMatGoto}`);
    return;
  }

  /* An object's attachment, acted on from the Course material panel.
     `data-cb-attach-obj` carries the OWNING object and is what distinguishes
     these rows from the ones inside `DOM-112` itself — that panel is a sibling of
     the shell, so its clicks never reach here and it keeps using `attachObjId`.

     Removing is not here — it is the row's delete, routed above for both lists
     by `data-cb-mat-del`. Preview opens in `DOM-112`, where it already works,
     rather than being rendered a second time here. */
  const attOpen = t.closest('[data-cb-attach-open][data-cb-attach-obj]');
  if (attOpen) {
    openAttachPanel(attOpen.dataset.cbAttachObj, attOpen.dataset.cbAttachOpen);
    return;
  }

  const act = t.closest('[data-cb-act]');
  if (act) { handleAction(act.dataset.cbAct, act.dataset.cbId); return; }

  if (!t.closest('.folder-filter')) { closeSelects(); }
  /* Close whichever taxonomy menu is open when the click lands elsewhere. */
  if (!t.closest('[data-prof-search], .cb-typeahead__menu')) {
    document.querySelectorAll('[id^="cbProfList-"]').forEach(l => { l.hidden = true; });
  }
});

/**
 * Scroll a bad field into view and put the cursor in it.
 *
 * Scrolled to a fixed inset rather than flush to the top: a field pinned to the
 * very edge of the scroller loses its own label, which is the part naming what is
 * wrong. Focus goes to the first control so the fix can start with a keystroke.
 */
/**
 * Scroll the overview pane to the field an alert row names, and flash it.
 *
 * SEPARATE from the settings scroller below rather than parameterised, because
 * almost nothing about the two is shared: a different scroller, a different
 * inset, and — the part that resists generalising — three of the five targets
 * are not `[data-cb-key]` nodes at all. The settings panel is a uniform stack of
 * `field()` calls; this form is a name input, a thumbnail pair, a rich-text
 * block and a skills picker, and the structure panel is not even on it.
 *
 * Runs AFTER `renderAll`, which replaces these nodes — resolving a target before
 * that would hand it a node no longer in the document, scroll nothing and report
 * no error. That is the bug this helper's first draft had.
 */
function scrollContentError(key) {
  const pane = $('cbPaneBody');
  if (!pane) { return; }

  /* `outline` is the odd one: the course structure is in the PANEL to the left,
     which is its own scroller and is always visible. So the target is the empty
     state that carries the message — the error only exists while the outline is
     empty, so that node is always the one to point at. */
  const target = key === 'outline'
    ? document.querySelector('.spanel__empty') || document.querySelector('.spanel__outline')
    /* The name is a bespoke block, not a `field()` — it has no `data-cb-key` and
       is addressed by its own class. 🚩 Two nodes answer to `[data-cb-key="skills"]`:
       `skillsBlockHtml` wraps a labelled `field()` around an unlabelled one with
       the same key. `querySelector` takes the outer, which is the one with the
       label on it and the right target — but the duplicate is real and worth
       fixing at source. */
    /* 🚩 THE `title` SPECIAL CASE WENT with the bespoke markup (2026-10-04).
       The name is a `field()` now, so it carries `data-cb-key="title"` and is
       found by the same query as everything else. */
    : document.querySelector(`.cb-oform [data-cb-key="${CSS.escape(key)}"]`);
  if (!target) { return; }

  /* Scroll only what OWNS the target. The outline lives in the panel's own
     scroller, so moving the pane would be moving the wrong box — `scrollIntoView`
     there, and the measured offset for anything on the form, where the inset
     matters because a field flush to the top edge reads as cut off. */
  if (key === 'outline') {
    target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  } else {
    const INSET = 24;
    const delta = target.getBoundingClientRect().top - pane.getBoundingClientRect().top - INSET;
    pane.scrollTop = Math.max(0, Math.min(pane.scrollTop + delta, pane.scrollHeight - pane.clientHeight));
  }

  target.classList.add('is-flash');
  setTimeout(() => target.classList.remove('is-flash'), 1200);

  /* Focus without a second scroll — the browser's own would undo the inset. The
     thumbnail's control is a button and the structure panel's is nothing, which
     is why this is optional rather than assumed. */
  const control = target.querySelector('input, textarea, [contenteditable], [data-cb-select-trigger]');
  if (control) { control.focus({ preventScroll: true }); }
}

function focusErrorField(key) {
  /* A content error is on the pane the settings panel is covering, so this
     closes the panel rather than scrolling inside it. */
  if (isContentError(key)) {
    closeSidePanel();
    /* The taxonomy had a pane of its own for two days (2026-09-28 → 09-30) and is
       a field on Course Overview again, so the missing-skill row and the missing-
       title row send you to the same place. Before 09-28 it was a settings field
       and this branch never saw it at all. */
    /* EVERY content key lands on the overview form — it is the only content pane
       left. `outline` is the exception in kind rather than in route: it belongs
       to the structure PANEL, which is beside the form and always on screen, so
       the pane still has to be the right one underneath it. */
    /* 🚩 A SECTION ERROR OPENS THAT SECTION'S PANE, which is the whole reason
       the id is in the key: *the overview form* is the right answer for every
       other content error and the wrong one here — the field is not on it.
       `activeSectionId` goes with the view, because the structure panel reads
       that to mark which row is open and a pane without its row lit reads as
       having arrived from nowhere. */
    if (isSecTitleKey(key)) {
      const secId = secTitleKeyId(key);
      state.activeSectionId = secId;
      state.view = `sec:${secId}`;
    } else if (key !== 'outline') { state.view = 'info'; }
    renderAll();
    /* AND THEN SCROLL (owner reported 2026-09-30: *"scroll on click is not
       working"*). This branch used to stop at the re-render, which was right for
       exactly as long as the only banner was inside the settings panel: from
       there a content row's whole job was to CLOSE the panel and switch the
       pane, and the field it named was on a short form near the top. The same
       component now sits ON that form, where the row above the fold and the
       field it names can be a screen apart — so the half of the behaviour that
       was never needed is the half that is now the point. */
    scrollContentError(key);
    return;
  }

  /* 🚩 A SETTINGS FIELD IS ON STEP 3's PAGE NOW, not behind a panel
     (owner-reported 2026-10-05: *"clicking here opens the panel"*). This line
     read `openSidePanel('settings')` from the days when the only way to a
     settings field was an overlay; since the settings moved into the pane, a
     banner row inside that very page was opening a SECOND copy of itself on top
     of the one being read. Selecting the view is a no-op when it is already
     current, which is the common case — the banner usually runs from the page it
     points into. */
  if (state.view !== 'settings') { selectView('settings'); }

  const page = document.querySelector('.cb-settings-page');
  const fieldEl = document.querySelector(`.cb-set-section [data-cb-key="${CSS.escape(key)}"]`);
  if (!page || !fieldEl) { return; }

  /* The box that scrolls, which since 2026-10-05 is the PANE and not this page —
     scrolling the page would have set `scrollTop` on an element with nothing to
     scroll and moved nothing. */
  const box = settingsScroller(page) || page;
  const INSET = 24;
  const delta = fieldEl.getBoundingClientRect().top - box.getBoundingClientRect().top - INSET;
  box.scrollTop = Math.max(0, Math.min(box.scrollTop + delta, box.scrollHeight - box.clientHeight));

  fieldEl.classList.add('is-flash');
  setTimeout(() => fieldEl.classList.remove('is-flash'), 1200);

  const control = fieldEl.querySelector('input, [data-cb-select-trigger], textarea, [contenteditable]');
  if (control) { control.focus({ preventScroll: true }); }
}

/**
 * @param {string} key
 * @param {string} [id] the object this action is about. Classic omits it and the
 *   object comes from `state.view`; `CRS-03.V2`'s rows pass it, because a list
 *   where every row carries the same three buttons has no "current" object.
 */
function handleAction(key, id) {
  /* 🚩 FROM INSIDE `DOM-131`, which is why it does not go through `doPreview()`.
     That one asks *save first?* when the course is dirty — a second `GLB-19`
     dialog, and `GLB-19` allows one at a time, so it would have closed the
     publish dialog the admin is standing in to ask a question they have already
     answered by getting this far. The form is valid at this point (the gate
     passed), so the draft is simply written and the preview opens in its own
     tab, leaving the decision where it was. */
  if (key === 'preview-full') {
    if (state.dirty || !state.savedAt || !state.id) { persist(); }
    openPreviewTab();
    return;
  }
  /* `GLB-44`, handed the course's OWN facts — not a generic specimen. The whole
     value of the preview is that the admin sees THIS course's title, code,
     validity and skills in the layout they have picked, so a sheet showing
     "Course name" where the title should be would answer a different question
     than the one they asked. */
  if (key === 'cert-preview') {
    if (!window.LMSCertPreview) {
      LMSToast.show('Certificate preview (`GLB-44`) is not loaded on this page.');
      return;
    }
    LMSCertPreview.open({
      template: state.certificateTemplate,
      courseTitle: state.title.trim() || 'Untitled course',
      code: state.code,
      validityMonths: state.certificateValidityMonths,
      durationMinutes: state.durationMinutes,
      skills: state.skills,
    });
    return;
  }
  if (key === 'add-desc-section') { addDescriptionSection(); return; }
  if (key === 'segment-new') {
    /* The builder panel is deliberately not built — owner call. Named so it reads as
       unbuilt work rather than a dead button. */
    LMSToast.show('User Assignment builder (`GLB-07`) — not built yet. It opens as a panel from here.');
    return;
  }
  if (key === 'ver-more') { state.verAlertExpanded = !state.verAlertExpanded; renderView(); return; }
  if (key === 'ver-update-all') { adoptAllLibraryVersions(); return; }
  if (key === 'err-more') {
    state.errAlertExpanded = !state.errAlertExpanded;
    syncSettingsErrors();
    /* 🚩 AND THE FORM'S OWN BANNER (2026-11-02). `syncSettingsErrors` repaints
       the SETTINGS panel's alert, which was the only one that could ever grow
       past `ALERT_PEEK`: the overview's list is `contentErrorKeys()`, and that
       was a fixed five keys, so Show More never rendered there to be pressed.
       A section's missing name is the sixth — one per unnamed section — so the
       button is now reachable on the form, where it toggled the flag and
       repainted a surface the reader was not looking at.
       Gated on the view because `renderView` is a no-op cost anywhere else, and
       on this one it goes through `rerender`, so the scroll survives the press. */
    if (state.view === 'info') { renderView(); }
    return;
  }
  if (key === 'err-dismiss') {
    /* Dismisses the summary, not the errors. The fields stay red and the nav keeps
       its badges — the publish gate has not moved, so pretending otherwise would
       be a lie the next publish attempt immediately contradicts. */
    const host = $('cbErrAlert');
    if (host) { host.innerHTML = ''; }
    return;
  }
  /* One input, two targets. A second `<input type="file">` would be a second
     thing to keep out of the render (§16) for no gain — what differs is the
     `accept` list, and that is one attribute. */
  /* 🚩 THE URL-MODE BRANCH WENT WITH *REPLACE* (2026-11-02). It read: *Replace
     on a URL-sourced video goes back to the URL box, not to the file dialog —
     a file picker opening over a video the admin pasted a link to would be
     answering a question they did not ask* (2026-10-05). Replace was its only
     reachable caller: `preview-pick` is now fired by the empty dropzone alone,
     and that dropzone is the `else` of `previewMode === 'url'`, so the test
     could never be true. Deleted rather than kept — unreachable code that looks
     like a rule is the thing the next reader trusts. The behaviour it protected
     is intact by a different route: Delete clears the video and the empty state
     draws the URL box again, because `previewMode` is untouched by the removal. */
  if (key === 'thumb-pick' || key === 'preview-pick') {
    thumbTarget = key === 'preview-pick' ? 'video' : 'image';
    const input = $('cbThumbFile');
    input.accept = thumbTarget === 'video'
      ? 'video/mp4,video/webm'
      : 'image/jpeg,image/png,image/gif,image/webp';
    input.click();
    return;
  }
  if (key === 'thumb-remove') {
    if (state.thumbUrl) { URL.revokeObjectURL(state.thumbUrl); }
    state.thumbUrl = null; state.thumbName = null;
    state.thumbKind = state.previewUrl ? 'video' : null;
    touch(); renderView();
    return;
  }
  /* THE MODE SWITCH. Clears the draft and its message on the way out: a URL the
     admin abandoned by going back to Upload is not waiting for them if they
     return, which is what *switch* means here rather than *hide*. */
  if (key === 'preview-mode') {
    state.previewMode = state.previewMode === 'url' ? 'upload' : 'url';
    state.previewDraft = '';
    state.previewUrlError = '';
    renderView();
    const box = $('cbPreviewUrl');
    if (box) { box.focus(); }
    return;
  }

  if (key === 'preview-url-add') {
    /* Read from the DOM, not from `state.previewDraft`: the input is not
       repainted on every keystroke (that would fight the caret), so the element
       holds the current value and the state holds the last committed one. */
    const box = $('cbPreviewUrl');
    const raw = box ? box.value : state.previewDraft;
    state.previewDraft = raw;
    const problem = previewUrlProblem(raw);
    state.previewUrlError = problem;
    if (problem) {
      renderView();
      const again = $('cbPreviewUrl');
      if (again) { again.focus(); }
      return;
    }
    /* 🚩 NO `revokeObjectURL` ON THE WAY IN — the outgoing value may be a blob
       from an upload and must be released, but only if it IS one. Revoking a
       plain https URL is harmless and revoking nothing is not, so the guard is
       the same one `preview-remove` uses. */
    if (state.previewUrl && state.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(state.previewUrl);
    }
    state.previewUrl = raw.trim();
    /* The file name is what the player's row prints. A URL has no name, so the
       last path segment is the closest honest thing — it is what the admin
       would call it too. */
    try { state.previewName = decodeURIComponent(new URL(raw).pathname.split('/').pop()) || 'Preview video'; }
    catch (e) { state.previewName = 'Preview video'; }
    state.thumbKind = state.thumbKind || 'video';
    state.previewDraft = '';
    touch(); renderView();
    return;
  }

  if (key === 'preview-remove') {
    /* Blobs only — a pasted https URL is not ours to revoke. */
    if (state.previewUrl && state.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(state.previewUrl);
    }
    state.previewUrl = null; state.previewName = null;
    state.thumbKind = state.thumbUrl ? 'image' : null;
    touch(); renderView();
    return;
  }
  if (key === 'material-pick') {
    uploadTarget = { kind: 'course' };
    $('cbMaterialFile').click();
    return;
  }
  if (key === 'lo-attach') {
    openAttachPanel(id || state.view.slice(3));
    return;
  }
  if (key === 'lo-attach-pick') {
    /* One file input for both levels, routed by target — a second input would be
       a second copy of the size limit and the extension handling. */
    uploadTarget = { kind: 'object', id: attachObjId };
    $('cbMaterialFile').click();
    return;
  }
  /* `lo-edit` still arrives from the OUTLINE's row actions (`DOM-97` draws a
     pencil per row); the pane's own head no longer has one, because the pane is
     the edit surface. Both land in the same place. */
  if (key === 'lo-edit' || key === 'lo-settings') {
    openObjectPanel(id || state.view.slice(3), key === 'lo-settings' ? 'settings' : 'edit');
    return;
  }
  /* The paperclip on the pane's name row (2026-09-30). It opens the COURSE's
     attachments panel for this object, which is what the editor's `onResources`
     callback did for the pill it replaced — the same panel, reached from the
     chrome row instead of the foot. Resolved the same way `lo-settings` resolves
     its id, so it works whether the click came with one or from the view. */
  if (key === 'lo-resources') {
    const ref = id || state.view.slice(3);
    const node = findObject(ref);
    openAttachPanel(node ? (node.ref || node.id) : ref);
  }
}

/* One picker for both kinds rather than a menu that asks first. An admin has a file
   in mind, not a format decision to make — the file itself says which it is, so
   asking would be making them answer a question the computer can. */
/* Which slot the next file lands in — set by the action, read by the change
   handler, exactly like `uploadTarget` above it. */
let thumbTarget = 'image';

const THUMB_LIMITS = {
  image: 2 * 1024 * 1024,          // 2 MB, as before
  /* A trailer, not the course. 20 MB is roughly a minute of 720p, which is the
     length a preview should be; anything longer belongs in the outline as a real
     learning object where it can be tracked. */
  video: 20 * 1024 * 1024,
};

$('cbThumbFile').addEventListener('change', e => {
  const f = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!f) { return; }

  const kind = (f.type || '').startsWith('video/') ? 'video'
             : (f.type || '').startsWith('image/') ? 'image'
             : null;
  if (!kind) {
    LMSToast.error(`“${f.name}” is not an image or a video.`);
    return;
  }
  /* The SLOT decides, not the file. `accept` already filters the dialog, but a
     file can still arrive by drag or by a platform that ignores it, and putting
     a video into the thumbnail slot is the bug this split exists to fix. */
  if (thumbTarget && kind !== thumbTarget) {
    LMSToast.error(thumbTarget === 'image'
      ? `The thumbnail has to be an image. “${f.name}” is a video — add it as the preview instead.`
      : `The preview has to be a video. “${f.name}” is an image — add it as the thumbnail instead.`);
    return;
  }

  const limit = THUMB_LIMITS[kind];
  if (f.size > limit) {
    LMSToast.error(`“${f.name}” is ${(f.size / 1048576).toFixed(1)} MB. The limit for a `
      + `${kind === 'video' ? 'preview video' : 'thumbnail image'} is ${limit / 1048576} MB.`);
    return;
  }

  if (kind === 'video') {
    if (state.previewUrl) { URL.revokeObjectURL(state.previewUrl); }
    state.previewUrl = URL.createObjectURL(f);
    state.previewName = f.name;
  } else {
    if (state.thumbUrl) { URL.revokeObjectURL(state.thumbUrl); }
    state.thumbUrl = URL.createObjectURL(f);
    state.thumbName = f.name;
  }
  /* What `CRS-04` renders in the hero: the trailer when there is one, the still
     otherwise. The still is still REQUIRED either way — it is what the
     catalogue grid and every list row draw, where a video cannot play. */
  state.thumbKind = state.previewUrl ? 'video' : 'image';
  touch(); renderView();
  if (kind === 'video') {
    LMSToast.success(`“${f.name}” added as the course preview. Learners see it before they enrol.`);
  }
});

$('cbMaterialFile').addEventListener('change', e => {
  const files = [...(e.target.files || [])];
  e.target.value = '';
  const tooBig = files.filter(f => f.size > 2 * 1024 * 1024);
  const added = files.filter(f => f.size <= 2 * 1024 * 1024).map(f => {
    const ext = (f.name.split('.').pop() || '').toLowerCase();
    const isImage = IMAGE_EXTS.includes(ext);
    return {
      id: uid('mat'), name: f.name, sizeBytes: f.size,
      /* The real extension. Images used to be rewritten to 'pdf' here purely so
         `formatIcon` would give them a badge, which stamped a red PDF marker on
         every uploaded screenshot. `img` is a format key now, so the lie is gone. */
      ext,
      /* An image previews as itself, from the bytes the browser already holds —
         there is nothing for the document converter to do. */
      imageUrl: isImage ? URL.createObjectURL(f) : null,
    };
  });

  /* Object attachments go to the OBJECT through `GLB-17`, so they do NOT touch
     `state` and must not mark the course dirty — nothing about the course changed.
     Course material is course data and does. */
  if (uploadTarget.kind === 'object' && uploadTarget.id) {
    if (added.length) {
      /* Only repaint on a WRITE. A refused save (a dead reference) has already
         said why; repainting anyway would redraw the same empty list under the
         file the admin just chose and read as the upload having worked. */
      if (addObjectAttachments(uploadTarget.id, added)) {
        renderAttachPanel();
        renderView();
        /* The row's resource count and the structure panel's badge both read
           this list, and a count that lags the list it counts is worse than no
           count — the same reason the course-material branch below repaints
           three things. */
        LMSStructurePanel.render();
      }
    }
  } else {
    added.forEach(m => state.materials.push(m));
    /* `renderBody` — course material's list is in the side panel, and an upload
       that does not appear reads as an upload that failed. `LMSStructurePanel`
       too: its Course Content heading carries the count badge, and a badge that
       lags the list it counts is worse than no badge. */
    if (added.length) { touch(); renderBody(); LMSStructurePanel.render(); }
  }
  if (tooBig.length) {
    LMSToast.error(`${tooBig.length} file${tooBig.length === 1 ? '' : 's'} over the 2 MB limit — not added.`);
  }
});

/* Drag a file anywhere onto the material pane. The dropzone is the affordance,
   but nobody aims for it once they have seen one work.

   🚩 THIS GATE HAS GONE STALE TWICE. It first read `state.view` alone, so the V2
   shell ignored every drop while its dropzone went on saying "Drag and drop to
   upload"; V2 was taught about, and then Course material moved out of the pane
   and into the side panel, so the other half went stale in turn. V2 is gone
   (2026-09-28) and two places are left — the panel and the pane — still named in
   ONE list here rather than tested at each of the three handlers below, which is
   what let the drift happen unnoticed in the first place. */
const onMaterialView = () =>
  sidePanelKey === 'material' || state.view === 'material';

/* And WHICH dropzone lights up. `shell.querySelector` took the first in document
   order, which is the pane's — an LO editor mounted behind the panel has one of
   its own, so the drag lit a zone underneath the panel the file was over. */
const materialDropzones = () => {
  const host = sidePanelKey === 'material' ? $('cbSideBody') : shell;
  return [...host.querySelectorAll('.cb-drop')];
};

shell.addEventListener('dragover', e => {
  if (!onMaterialView() || !e.dataTransfer.types.includes('Files')) { return; }
  e.preventDefault();
  e.dataTransfer.dropEffect = 'copy';
  const z = materialDropzones()[0];
  if (z) { z.classList.add('is-over'); }
});
/* Cleared when the pointer leaves the SHELL, not when it leaves whichever child
   it happened to cross: `e.target === shell` never fires in V2, where the drop
   lands two containers deep, so the zone stayed lit after a cancelled drag. */
shell.addEventListener('dragleave', e => {
  if (!shell.contains(e.relatedTarget)) {
    materialDropzones().forEach(z => z.classList.remove('is-over'));
  }
});
shell.addEventListener('drop', e => {
  if (!onMaterialView() || !e.dataTransfer.files.length) { return; }
  e.preventDefault();
  materialDropzones().forEach(z => z.classList.remove('is-over'));
  const dt = new DataTransfer();
  [...e.dataTransfer.files].forEach(f => dt.items.add(f));
  $('cbMaterialFile').files = dt.files;
  $('cbMaterialFile').dispatchEvent(new Event('change'));
});

/* `fillFolderList` deleted 2026-09-09 with the hand-rolled Category select it
   filled — `GLB-23` builds its own list. Deleted rather than left orphaned. */

document.addEventListener('click', e => { if (!e.target.closest('.cb-shell')) { closeSelects(); } });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') { return; }
  const open = document.querySelector('.cb-shell .folder-filter__list:not([hidden])');
  if (open) { closeSelects(); return; }
  const menu = [...document.querySelectorAll('[id^="cbProfList-"]')].find(l => !l.hidden);
  if (menu) { menu.hidden = true; return; }
  const segs = $('cbSegList');
  if (segs && !segs.hidden) { segs.hidden = true; return; }
  /* Last, so Escape closes the innermost thing first — a select inside the panel
     should not take the whole panel with it. */
  if (openMaterialId) { closeMaterialPanel(); return; }
  /* Inside the attachments panel, a file being viewed is one level in: Escape
     steps back to the list before it closes the panel. */
  if (attachViewingId) { attachViewingId = null; renderAttachPanel(); return; }
  if (attachObjId) { closeAttachPanel(); return; }
  /* The version panel closes itself — the module binds its own Escape. */
});

/* On the PANEL, not on `#cbShell`. The panel is an overlay and a sibling of the
   shell, not a descendant, so the shell's delegated click handler never sees it —
   which is why the rows' Preview and Remove did nothing at first. `data-cb-act`
   still routes through the shell's handler for the dropzone, because the dropzone
   emits an action key rather than a row id, and `handleAction` is bound globally. */
$('cbAttachPanel').addEventListener('click', e => {
  const t = e.target;

  const open = t.closest('[data-cb-attach-open]');
  if (open) { attachViewingId = open.dataset.cbAttachOpen; renderAttachPanel(); return; }

  /* This panel's rows carry the same delete, and `attachObjId` is the object it
     is showing — so `removeMaterialRow` falls back to it rather than needing the
     id stamped on every button here. `DOM-112` is a sibling of the shell, so its
     clicks never reach the shell's own branch and this one is not a duplicate. */
  const del = t.closest('[data-cb-mat-del]');
  if (del) { removeMaterialRow(del); return; }

  /* The dropzone lives inside this panel too, so its action key has to be picked
     up here rather than relying on the shell. */
  const act = t.closest('[data-cb-act]');
  if (act) { handleAction(act.dataset.cbAct); }
});

$('cbAttachClose').addEventListener('click', closeAttachPanel);
$('cbAttachBackdrop').addEventListener('click', closeAttachPanel);
$('cbAttachBack').addEventListener('click', () => { attachViewingId = null; renderAttachPanel(); });

/* Close on the X and on the backdrop. The backdrop is the expected way out of a
   right-hand panel, and it is the one an admin reaches for after skimming a file. */
$('cbSideClose').addEventListener('click', closeSidePanel);
$('cbSideBackdrop').addEventListener('click', closeSidePanel);
/* The material preview's close, backdrop and Back moved into `GLB-38` with the
   panel; the Back HANDLER is still this page's and is passed at open time.
   🚩 `openMaterialId` is the one thing left behind: it is what the Escape order
   above and the delete-while-open guard both read, and neither is `GLB-38`'s to
   know. `LMSMaterials.previewId()` reports the same fact for a host that would
   rather ask than track. */


/* =============================================================================
   Edit mode — `?id=crs_1`
   -----------------------------------------------------------------------------
   `CRS-01` links here with the course id. Without one the builder opens on a new
   course, which is the create path and the same surface (§12.22).
   ============================================================================= */

/**
 * Keys `state` carries that are THIS SESSION rather than the record.
 *
 * Honoured in both directions, which is why it lives out here. `persist` drops
 * them on the way out so they never reach a stored record; `loadCourse` drops
 * them on the way in so a record stored before this list was right cannot put
 * them back. One of those alone is not enough: the writer protects records
 * written from now on, and the reader protects the ones already written.
 *
 * The V2 shell keys are the reason the second half exists. `ui`, `v2view` and
 * `profTab` were added when `CRS-03.V2` was built and nobody added them here, so
 * every save wrote the shell the admin happened to be in INTO the course — and
 * `loadCourse` copies every key of `details` onto `state`, so opening a
 * previously-saved course with `?ui=v2` set `state.ui` back to `'classic'` a few
 * lines after the query parameter had chosen V2. The result was the classic
 * layout wearing V2's chrome and a query parameter that looked like it did
 * nothing. Which shell you were looking at was not a property of the course.
 *
 * 🚩 THOSE FOUR KEYS STAY LISTED, and must (2026-09-28). The shell is gone and
 * nothing writes them any more, but courses SAVED BEFORE TODAY still carry them
 * in the store — this list is the only thing that stops `loadCourse` copying a
 * stale `ui: 'v2'` back onto `state`. Removing them from here would not tidy
 * anything; it would resurrect the fields from old records. `profTab` is the
 * same story from 2026-09-09.
 */
/* 🚩 THIS LIST IS LOAD-BEARING IN BOTH DIRECTIONS — `persist` skips these on the
   way out and `loadCourse` skips them on the way in. A session key that is left
   off it is SAVED into the record and then restored over the live one, and
   2026-10-06 is the day that stopped being merely untidy: `touched` is a `Set`,
   JSON flattened it to `{}`, and the restored object threw on `.has()` during
   the first render — so a saved draft reopened BLANK. The symptom looked like
   the save failing; the save was fine and the read killed the paint.
   The rule, restated because it was not enough on its own: a field belongs in
   `state` and OUT of this list only if it would survive a page reload in
   production. Everything below is this editor's own session. */
const TRANSIENT = ['tab', 'view', 'settingsTab', 'dirty', 'errors',
                   'showErrors', 'errAlertExpanded', 'verAlertExpanded', 'mode',
                   'ui', 'v2view', 'profTab', 'v2open', 'activeSectionId',
                   /* Added 2026-10-06 with the stepper and the preview-video
                      URL mode. `touched` is the one that broke; the other four
                      would have been restored as somebody else's UI. */
                   'touched', 'settingsSeen',
                   /* `migrateSettings` leaves this behind to explain ONE load —
                      which rule a retired one was converted to. It is about this
                      opening of the form, not about the course: the record now
                      genuinely holds `all_items`, and the next save makes that
                      permanent, after which there is nothing left to explain. */
                   'migratedCompletionFrom',
                   'previewMode', 'previewDraft', 'previewUrlError'];

/**
 * Bring a loaded record onto today's vocabulary.
 *
 * Three settings changed SHAPE on 2026-10-13 — two completion rules retired, the
 * recurrence interval became a number, and Course Validity became a date window
 * — and every course saved before today still carries the old shape. A renderer
 * meeting an unknown value does not throw; it draws a blank, which is worse,
 * because the field then reads as unanswered while the record says otherwise and
 * the next save writes the blank back.
 *
 * So the conversion happens ONCE, on load, in one place — not as a fallback
 * inside each renderer, which is how a migration becomes permanent and ends up
 * being re-derived by whoever touches the field next.
 *
 * 🚩 IT IS SILENT, deliberately. The admin did not make these changes and cannot
 * undo them, so a toast on open would be telling somebody about a decision taken
 * elsewhere at the moment they are least able to act on it. What it must NOT do
 * is lose information: a retired completion rule becomes *Complete all items*
 * AND leaves a note on the field saying which rule it replaced, so the one case
 * where the migration guessed is visible on the form rather than only here.
 */
function migrateSettings() {
  /* A retired completion rule. `all_items` rather than `specific_items`,
     which would need a list of items this function has no way to choose. */
  if (RETIRED_COMPLETION[state.completionRule]) {
    state.migratedCompletionFrom = RETIRED_COMPLETION[state.completionRule];
    state.completionRule = 'all_items';
  }
  /* The recurrence string. `'recurrence' in state` rather than a truthiness test:
     `'none'` is a real stored value and has to be converted to `null` like the
     rest, or a course that explicitly did not recur would be indistinguishable
     from one that had never been asked. */
  if (typeof state.recurrence === 'string') {
    state.recurrenceMonths = RECURRENCE_LEGACY[state.recurrence] != null
      ? RECURRENCE_LEGACY[state.recurrence]
      : (Number(String(state.recurrence).replace(/[^0-9]/g, '')) || null);
    delete state.recurrence;
  }
  /* Course Validity's days → a window. 🚩 IT CANNOT BE CONVERTED, and pretending
     otherwise would be the worst thing this function could do: *365 days from
     each learner's enrolment* has no start date on the record, so any `from`
     chosen here would be invented. The old number is kept under its own key so
     nothing is destroyed, the window is left empty, and the field says what
     happened — see `setDuration`. An admin answering one question is the honest
     outcome; a made-up date they never see is not. */
  /* `courseValidityDays` IS LEFT WHERE IT IS — it is not renamed to a legacy key
     and not deleted. It is the record's own column, it is what every course
     saved before today holds, and the field reads it directly to say so. A
     second key holding the same number would be the first thing to drift. */
  state.customFields = (state.customFields || [])
    /* A parameter that has since been removed from the tenant's list leaves a
       row with no label. Dropped rather than drawn unlabelled, which is a text
       box nobody can identify. */
    .filter(f => f && CUSTOM_PARAM[f.key]);
}

/**
 * One outline OBJECT node, read back.
 *
 * 🚩 `overrides` WAS BEING DROPPED, and it was invisible until `GLB-45` (2026-10-21).
 * ---------------------------------------------------------------------------
 * `persist` writes `state.outline` whole, so a placement's course-local edits
 * were SAVED correctly — and this reader rebuilt each node from four named keys,
 * so they vanished on the next load. Exactly the failure the section comment
 * above warns about in its own words (*"a new property that is not listed here
 * survives in memory and vanishes on the next reload — which looks like the
 * toggle not saving"*), and it had been true of `overrides` since placements
 * were built on 2026-09-08: rename an object inside a course, save, reload, and
 * the course showed the library's name again.
 *
 * It surfaced now because `GLB-45` reports those overrides as the course's
 * unpublished changes — a mark on the outline row and a banner in the pane — and
 * a feature that reports a value the next reload throws away is a feature that
 * lies. Fixed here rather than worked around there.
 *
 * `pending`, `iltRecord` and `asmRecord` are still deliberately absent: a
 * pending object joins the library at publish (`commitPendingObjects`), and the
 * two builder records are rebuilt from their stores by `fromSeed`.
 *
 * 🚩 AND THE VERSION PINS, ADDED 2026-10-27 — by walking into the trap this
 * comment describes. `version` was put on the seed's node and dropped here on
 * the way in, so the pinned placement resolved to the library's current record
 * and the whole out-of-date state was invisible with every other part of it
 * working. `versionPending` goes with it or *Update now* would survive until
 * the next reload and no further, which is the same bug one step later.
 */
const nodeIn = n => {
  const out = { kind: 'object', ref: n.ref, id: n.ref, itemType: n.itemType || 'object' };
  if (n.overrides && Object.keys(n.overrides).length) {
    out.overrides = Object.assign({}, n.overrides);
  }
  if (n.version) { out.version = n.version; }
  if (n.versionPending) { out.versionPending = n.versionPending; }
  return out;
};

function loadCourse(id) {
  /* Through the store, so reopening a course shows what was last SAVED rather than
     the seed it started from. `GLB-20` falls back to the seed for a course nobody has
     edited, so a first open is unchanged. */
  const rec = window.LMSCourseStore ? LMSCourseStore.get(id) : null;
  const outline = rec ? rec.outline : (window.LMS_COURSE_OUTLINES || {})[id];
  const details = rec ? rec.details : (window.LMS_COURSE_DETAILS || {})[id];
  if (!outline && !details) { return false; }

  state.mode = 'edit';
  state.id = id;
  Object.keys(details || {}).forEach(k => {
    if (TRANSIENT.includes(k)) { return; }
    /* Arrays and objects are copied, not shared with the seed — editing the
       course must not mutate the seed for the next load. */
    const v = details[k];
    state[k] = Array.isArray(v) ? v.map(x => (x && typeof x === 'object' ? Object.assign({}, x) : x)) : v;
  });
  state.outline = (outline || []).map(n => n.kind === 'section'
    ? { kind: 'section', id: n.id, title: n.title, collapsed: !!n.collapsed,
        /* Named explicitly or it would be dropped: this mapping rebuilds each
           section field by field rather than cloning, so a new property that is
           not listed here survives in memory and vanishes on the next reload —
           which looks like the toggle not saving. */
        unlockOnPrevious: n.unlockOnPrevious ? 1 : 0,
        /* `description` (2026-09-30) — and the comment above is exactly why this
           line exists: the field was written, saved and then silently dropped on
           the next load until it was named here. `|| ''` because every section
           saved before today has none. */
        description: n.description || '',
        items: (n.items || []).map(nodeIn) }
    : nodeIn(n));

  migrateSettings();

  /* An object's used-in count is derived from the courses that reference it, so
     the repository's column tells the truth about this course's content. */
  state.outline.forEach(() => {});
  allObjects()
    .filter(o => (o.itemType || 'object') === 'object')
    .forEach(o => {
      const rec = LMSObjectStore.get(o.ref || o.id);
      if (rec) { LMSObjectStore.setUsedIn(rec.id, Math.max(1, rec.usedInCount || 0)); }
    });

  /* =======================================================================
     GLB-45 · A COURSE THAT WAS ALREADY LIVE WHEN THIS FEATURE ARRIVED
     -----------------------------------------------------------------------
     `stampCoursePublished()` runs at publish, so every course seeded as
     `published` — the whole existing catalogue — carries no baseline, and
     without this branch it never gets one: the banner and the chips would work
     only on courses published since the day the feature shipped, which is every
     course nobody has touched.

     The backfill is sound precisely BECAUSE no baseline exists: a published
     course with nothing held back is, by definition, showing learners exactly
     what it holds. So the record AS LOADED is a truthful published baseline, and
     this is the one moment it is in hand un-edited — doing it later would stamp
     somebody's edit as its own baseline and report nothing as changed.

     🚩 AFTER `migrateSettings()`, which is the whole reason it sits at the
     bottom of this function rather than beside the other status handling. Three
     settings changed SHAPE on 2026-10-13 and the migration rewrites them on
     load; a baseline taken before it would hold the OLD shape, and the first
     render would report Recurrence interval and Course Validity as unpublished
     changes on every legacy course — a migration the admin did not make and
     cannot undo, reported to them as their own edit.

     🚩 NOT FOR A DRAFT, DELIBERATELY. A draft has never been live, so there is
     no published version for anything to be *Previous* to, and giving it one
     would hang chips off a course learners have never seen. Same line the object
     editor draws in `versioned()`.
     =================================================================== */
  if (state.status === 'published' && !state[UNPUB_KEY]) {
    stampCoursePublished();
    /* SEED-ONLY `heldBack` (2026-11-25): the published values of fields the
       seeded record has since moved on from, laid over the baseline so a seeded
       course can open WITH a pending change — `_objects.seed.js`'s device, and
       what gives `CRS-01`'s `GLB-55` mark a row to stand on. */
    if (state.heldBack) { Object.assign(state[UNPUB_KEY], state.heldBack); }
  }
  /* The first of `GLB-45`'s three commit points, whatever the status. The
     COURSE diff no longer reads the buffer (2026-10-26), but `placementChanges`
     still does for every row the pane is not open on, and a null one would make
     the outline's marks answer *nothing* for the whole first render. */
  commitCourseEdits();
  return true;
}

if (window.LMS_OBJECT_SEED) { LMSObjectStore.init(window.LMS_OBJECT_SEED); }
if (window.LMSCourseStore) {
  LMSCourseStore.init(window.LMS_COURSE_DETAILS, window.LMS_COURSE_OUTLINES);
}

/**
 * Start a new course from a selection made in `OBJ-01`.
 *
 * The ids arrive in the URL rather than through storage: the handoff is one hop,
 * it survives a reload and a shared link, and it is visible in the address bar when
 * something goes wrong. A `localStorage` baton would have to be written, read and
 * then cleared, and a failure anywhere in that leaves a stale course waiting to
 * ambush the next person who opens the builder.
 *
 * Only the course is new — the objects are the library's, referenced exactly as the
 * picker references them. Nothing is copied.
 */
function seedFromObjects(ids) {
  const found = ids.filter(id => LMSObjectStore.get(id));
  if (!found.length) { return false; }

  state.outline = found.map(id => ({ kind: 'object', ref: id, id, itemType: 'object' }));
  found.forEach(id => {
    const rec = LMSObjectStore.get(id);
    LMSObjectStore.setUsedIn(id, Math.max(1, rec.usedInCount || 0));
  });
  /* Unsaved from the first frame: this course exists only in the browser until it
     is saved, and the header should not imply otherwise. */
  state.dirty = true;

  const missing = ids.length - found.length;
  LMSToast.success(
    `${found.length} learning object${found.length === 1 ? '' : 's'} added. Name the course to save it.` +
    (missing ? ` ${missing} could not be found in the library.` : ''));
  return true;
}

const params = new URLSearchParams(location.search);
/* NO `?ui` PARAMETER ANY MORE (owner call 2026-09-28: *"remove the course
   builder v2 from code carefully, keep only the current version"*).
   ---------------------------------------------------------------------------
   `CRS-03.V2` was a second shell over this same record — a left rail of
   destinations and one stage — selected by `?ui=v2`, with classic the default
   since 2026-09-08. It is deleted: the rail, the stage, the drop overlay, the
   `CRS-03.8` Learners destination and every `state.ui` branch. `?ui=v2` and
   `?ui=classic` are now both ignored rather than refused, so the links that
   still carry one open this builder instead of 404ing while the callers are
   cleaned up.

   🚩 THE LESSON THIS LINE COST TWICE, kept because it is about defaults and not
   about V2: inverting a default silently re-points every link that was relying
   on it, and the ones to check are exactly the links that named the old default
   on purpose. There are many entry points here — `CRS-01`'s row Edit and its
   title, the Assign users item, `OBJ-01`'s add-to-course navigation, the AI
   panel's toast, `ASM-01`, and the Create course menu — and the flip on
   2026-09-04 missed one of them for three days. */
/* THE ASSESSMENT STORE IS SEEDED HERE TOO (2026-09-30). Every other page that
   reads assessments calls this; `CRS-03` never did, because it only ever read
   `LMS_ASSESSMENT_SEED` directly. That stopped being harmless the moment this
   pane could SAVE one: an uninitialised store has no seed to merge against, so
   `get()` returned null for a perfectly real assessment and the save would have
   written a partial record over it. */
if (window.LMSAssessmentStore && window.LMS_ASSESSMENT_SEED) {
  LMSAssessmentStore.init(window.LMS_ASSESSMENT_SEED);
}

const courseId = params.get('id');
const seedIds = (params.get('objects') || '').split(',').map(s => s.trim()).filter(Boolean);

if (courseId && !loadCourse(courseId)) {
  LMSToast.show(`No seeded outline for “${courseId}” — opening a new course instead.`);
} else if (!courseId && seedIds.length) {
  seedFromObjects(seedIds);
}

/* `?tab=` opens the record with one of its side panels already up. `CRS-01`'s
   row kebab uses it for *Assign users*, which is not a surface of its own — it is
   `CRS-03.3` — so the menu item lands on the panel rather than opening a
   duplicate of it somewhere else.

   The parameter name is unchanged even though there are no tabs any more: it is
   the ADDRESS of a destination, and every link that already carries it is right.
   Validated against `SIDE_PANELS`, so `?tab=content` and anything unrecognised
   open the record with no panel up rather than a blank one.

   Recorded here, opened after `renderAll()` — `markSideTile()` reads the tiles
   out of the outline panel, which does not exist until the first render. */
const incomingPanel = (() => {
  const tab = params.get('tab');
  return tab && SIDE_PANELS[tab] ? tab : null;
})();

/**
 * The section-settings toggle.
 *
 * On `document`, NOT on `#cbShell` like every other toggle on this page. `GLB-19`
 * appends its dialog to `document.body`, so a click inside it never reaches the
 * shell's delegated handler — which is exactly how this shipped not working the
 * first time: the branch was right, the listener it sat in could not see the
 * element.
 *
 * It also cannot go through the `state[key]` toggle: the value lives on the
 * outline NODE, so that it travels with the section when it is dragged, is caught
 * by the outline snapshot the version history takes, and goes away with the
 * section when it is deleted.
 */
document.addEventListener('click', e => {
  const secTog = e.target.closest && e.target.closest('[data-cb-sec-toggle]');
  if (!secTog || secTog.disabled) { return; }
  const sec = findSection(secTog.dataset.cbSecToggle);
  if (!sec) { return; }
  sec.unlockOnPrevious = sec.unlockOnPrevious ? 0 : 1;
  /* The attribute is set here rather than by a repaint: the dialog is `GLB-19`'s
     markup, not this page's, so nothing in `renderAll` would redraw it. */
  secTog.setAttribute('aria-checked', sec.unlockOnPrevious ? 'true' : 'false');
  touch();
  LMSStructurePanel.render();
});

/* An edit made anywhere else — `OBJ-01`, or this page in another tab — repaints
   the outline and, if it is open, the object being previewed. */
LMSObjectStore.subscribe(evt => {
  if (evt.source === 'CRS-03') { return; }     // this page already repainted
  LMSStructurePanel.render();
  if (state.view.startsWith('lo:')) { renderView(); }
});

/* 🚩 VALIDATE BEFORE THE FIRST PAINT (owner-reported 2026-10-05: step 3 showed a
   tick on a course with two settings fields missing).
   ---------------------------------------------------------------------------
   `state.errors` starts empty and nothing filled it until the admin typed or
   pressed Publish, so the first render asked `settingsErrorKeys()` a question
   `validate()` had not answered yet and got `[]` back — every step read as clean
   on arrival and only corrected itself on the next keystroke. Harmless while the
   marks were decorative; load-bearing now that they are how an author knows
   which step needs them.
   🚩 It paints NOTHING red: `shownError` gates on `state.showErrors`, which is
   still false until a publish is attempted. This fills the facts the stepper
   reads, not the ones the form shows. */
validate();
renderAll();

/* `?tab=` — see `incomingPanel`. */
if (incomingPanel) { openSidePanel(incomingPanel); }

/* 🚩 THE APPROVER LANDS ON THE SUMMARY (`GLB-57`, owner call 2026-12-02:
   *"when the approver lands, he sees the change summary popup with "approve
   and publish" and "view details" button. if user clicks on view details, user
   lands in the edit mode with changes at field level highlighted"*).
   The same press as the bar's *Approve and Publish* — gate first, then the
   summary — but with ONE button, *View details*, which only closes it (owner
   call 2026-12-03: *"have only view details as button which basically closes
   this popup"*). Every held field on the form already carries `GLB-45`'s
   `Previous:` chip; nothing else needs drawing. Deferred a task (not a frame:
   a tab opened in the background runs no frames, and the dialog must be there
   when it is brought forward) so it opens over a painted page. */
if (isReviewing() && !incomingPanel) {
  setTimeout(() => doPublish({ landing: true }), 0);
}

/* `?ai=1` — START ON THE AGENT (owner call 2026-09-28: *"add an option to 'Create
   with AI' in this menu below Create course"*, on `CRS-01`'s Add course).
   ---------------------------------------------------------------------------
   Creating with AI is not a second builder, it is this one opened with the agent
   already asked — the same `aiBuildStructure()` the outline panel's *Build with
   AI* runs, so there is one agent and one prompt however you arrive. A param
   rather than a second entry point for the same reason `?tab=` is one: the
   builder is the destination, and what you want it to be doing on arrival is part
   of its address.

   Deferred a frame. `LMSAiPanel` mounts during this file's own boot and the panel
   it opens renders over the shell, so asking before the first paint would open it
   against a page with no outline for the answer to land in. */
if (params.get('ai') === '1') { requestAnimationFrame(() => aiBuildStructure()); }

/* A message handed over by whoever navigated here — `DOM-114` uses it to report
   what it added, because it reports AND leaves in the same gesture, and a toast on
   the page being left is a toast nobody reads.

   An inline banner rather than a toast, for two reasons. It is the right shape:
   an arrival message should persist until it is read and dismissed, where a toast
   expires in 4.5 seconds whether or not anyone looked. And it is reliable:
   `LMSToast.show()` raised at the tail of boot mounts its host but never inserts
   the toast — the same call works perfectly a moment later, so something in the
   boot sequence interferes with it. Not chased further because the banner is the
   better control here regardless; recorded in master reference §12.37 rather than
   left as a mystery in the code.

   Consumed from the URL so a reload does not re-announce it. */
(function announceIncoming() {
  const note = params.get('added');
  if (!note) { return; }

  const bar = document.createElement('div');
  bar.className = 'cb-arrival';
  bar.setAttribute('role', 'status');
  bar.innerHTML = `<span class="cb-arrival__text"></span>
    <button class="cb-arrival__x" type="button" aria-label="Dismiss">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>
    </button>`;
  /* textContent, not innerHTML — the note arrives from a query string. */
  bar.querySelector('.cb-arrival__text').textContent = note;
  bar.querySelector('.cb-arrival__x').addEventListener('click', () => bar.remove());
  $('cbShell').insertBefore(bar, $('cbShell').firstChild);

  const url = new URL(location.href);
  url.searchParams.delete('added');
  history.replaceState(null, '', url);
})();
