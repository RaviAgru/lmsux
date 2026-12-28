/* =============================================================================
   Version history — courses, learning objects and assessments
   -----------------------------------------------------------------------------
   **L13: versioning is implicit — saving an edit IS the new version.** There is no
   "create version" command anywhere in this product, so this is a log of saves,
   not of a thing the admin chose to do. Every entry therefore has an author and a
   timestamp and nothing to configure.

   One file for three record types, not three files: the shape is identical, the
   rule is identical, and `DOM-115` reads all of them through the same module. Three
   copies of this header is three places for the restore rule to drift.

   Each entry carries a `snapshot` of what the record looked like at that save.
   That is what makes Restore possible, and it is why restoring is not a rollback:
   restoring v1 writes v1's snapshot as a NEW version on top of the current one, so
   nothing is lost and the history only ever grows. A destructive rollback would
   contradict L13 the moment somebody wanted the newer version back.

   Snapshots are partial — the fields that visibly differ between saves. In
   production a version is a full row copy or a diff; the preview stores what it
   needs to demonstrate a restore honestly and no more.

   🚩 There is no version table for ANY of the three. `course.version_no`,
   `learning_object.version_no` and `assessment` carry a single integer, which
   records that a record is on v3 but not what v1 and v2 were, and gives the author
   and timestamp of each save nowhere to live. Master reference §12.36.

   Ids match the `versionNo` already on the seeded records, so a record that says
   it is on v3 has three entries here rather than contradicting itself.

   Newest first — the panel reads top-down and the latest save is the one an admin
   is checking against.

   A .js global, not .json: preview pages never fetch. See LMS App/README.md.
   ============================================================================= */

(function () {
  'use strict';

  const PEOPLE = {
    priya:  { name: 'Priya Sharma',   imageUrl: 'https://i.pravatar.cc/48?img=47' },
    arun:   { name: 'Arun Sethi',     imageUrl: 'https://i.pravatar.cc/48?img=12' },
    maya:   { name: 'Maya Rao',       imageUrl: 'https://i.pravatar.cc/48?img=45' },
    ravi:   { name: 'Ravi Krishnan',  imageUrl: 'https://i.pravatar.cc/48?img=33' },
    farida: { name: 'Farida Qureshi', imageUrl: 'https://i.pravatar.cc/48?img=26' },
  };

  /* ---- Courses ---------------------------------------------------------- */

  window.LMS_COURSE_VERSIONS = {
    crs_1: [
      { no: 3, at: '2026-08-14T12:24', by: PEOPLE.priya,
        snapshot: { details: {
          title: 'Operations Talent Mapping',
          description: 'What every branch operations hire needs before their first shift.',
          durationMinutes: 95, status: 'published' } } },
      { no: 2, at: '2026-07-30T10:24', by: PEOPLE.priya,
        snapshot: { details: {
          title: 'Operations Talent Mapping',
          /* The description was tightened at v3 — restoring v2 brings this back,
             which is the difference an admin can actually see in the preview. */
          description: 'Induction for new branch operations hires. Covers the handbook, customer conversations, controls and safety.',
          durationMinutes: 110, status: 'published' } } },
      { no: 1, at: '2026-07-11T10:10', by: PEOPLE.arun,
        snapshot: { details: {
          title: 'Branch Operations Induction (draft)',
          description: 'First pass — structure only, content to follow.',
          durationMinutes: 60, status: 'draft' } } },
    ],
    crs_2: [
      { no: 2, at: '2026-08-02T16:40', by: PEOPLE.farida,
        snapshot: { details: {
          title: 'Information Security Awareness 2026',
          description: 'The annual security and privacy refresher. Mandatory for all staff.',
          durationMinutes: 45, status: 'published' } } },
      { no: 1, at: '2026-01-19T09:05', by: PEOPLE.ravi,
        snapshot: { details: {
          title: 'Information Security Awareness 2025',
          description: 'Last year’s refresher, carried over as the starting point.',
          durationMinutes: 40, status: 'archived' } } },
    ],
    /* On v1: never edited since it was created. The panel has a real single-entry
       state to render, where Restore is meaningless because there is nothing to
       restore TO. */
    crs_3: [
      { no: 1, at: '2026-08-06T14:12', by: PEOPLE.maya,
        snapshot: { details: {
          title: 'Data Privacy & Protection',
          description: 'How we handle personal data, and what to do when something goes wrong.',
          status: 'draft' } } },
    ],
  };

  /* ---- Learning objects -------------------------------------------------- */
  /* Only the objects whose seeded `versionNo` is > 1 carry history worth showing;
     a v1 object renders the single-entry state, which is correct and is a state
     `DOM-115` has to handle anyway. */

  /* 🚩 NO OBJECT VERSION IS A DRAFT (owner call 2026-11-24: *"previous
     version can never be in draft state"*). A version numbers what learners
     were given (`versionOf`: *a draft has no version*), so every snapshot here
     was a publish. Three v1s (`obj_030`, `obj_023`, `obj_033`) were seeded as
     `draft`, and two of their titles said so; they read *published* now, and
     `_audit.seed.js`'s derived log — which already skipped anything not
     published — gains their first-publish rows as a result. */
  window.LMS_OBJECT_VERSIONS = {
    obj_003: [   // Data Privacy Policy 2026 · v3
      { no: 3, at: '2026-08-11T15:02', by: PEOPLE.maya,
        snapshot: { title: 'Data Privacy Policy 2026', status: 'published', durationMinutes: 15 } },
      { no: 2, at: '2026-05-20T11:30', by: PEOPLE.maya,
        snapshot: { title: 'Data Privacy Policy 2026 (Q2 revision)', status: 'published', durationMinutes: 18 } },
      { no: 1, at: '2026-01-08T09:15', by: PEOPLE.ravi,
        snapshot: { title: 'Data Privacy Policy 2025', status: 'unpublished', durationMinutes: 12 } },
    ],
    obj_030: [   // AML Red Flags Checklist · v3
      { no: 3, at: '2026-08-19T17:45', by: PEOPLE.farida,
        snapshot: { title: 'AML Red Flags Checklist', status: 'published', durationMinutes: 10 } },
      { no: 2, at: '2026-06-02T13:20', by: PEOPLE.farida,
        snapshot: { title: 'AML Red Flags Checklist (expanded)', status: 'published', durationMinutes: 14 } },
      { no: 1, at: '2026-02-14T08:50', by: PEOPLE.arun,
        snapshot: { title: 'AML Red Flags Checklist (pilot)', status: 'published', durationMinutes: 8 } },
    ],
    /* 🚩 ALIGNED WITH THE WRITTEN AUDIT LOG (2026-10-22). `_audit.seed.js`
       spells this object's history out field by field — *Name: Cash Handling →
       Cash Handling SOP*, *Duration: 10 min → 15 min* — and these snapshots are
       what Preview and Restore show for the same two versions. They said
       `Cash Handling SOP v1` and `12`, so the log and the thing it describes
       disagreed about what v1 was called and how long v2 is. The log is the
       owner's text; the snapshots move to it. */
    /* 🚩 THESE TWO CARRY CONTENT (2026-10-27, owner call: *"this should be the
       same preview panel like we have for LO … seed some data if needed"*).
       -------------------------------------------------------------------------
       Every other snapshot in this file is title/status/duration, which is all
       `DOM-115`'s list and `DOM-128`'s derived rows ever needed. A PREVIEW needs
       the thing itself — so `obj_013`, the object whose history is written out
       in full in `_audit.seed.js`, gets `docPages` and a description on both of
       its versions. v1 is the pre-revision SOP: no dual-control rule, a lower
       escalation threshold and no written-report step, which is exactly the kind
       of change an admin opens an old version to check.
       🚩 THE KEYS ARE THE RECORD'S OWN (`docPages`, `descriptionHtml`), because
       `versionRecord()` merges a snapshot straight over the record and
       `LMSLoPreview.stage` reads the record. A snapshot with its own vocabulary
       would need a translation layer between the history and the renderer, and
       that layer is where the two would start disagreeing.
       §12.36 is unchanged: there is still no version TABLE, and snapshots are
       still partial by construction. What moved is that a partial snapshot may
       now include content where the preview needs it. */
    obj_013: [   // Cash Handling SOP · v2
      { no: 2, at: '2026-07-22T10:05', by: PEOPLE.priya,
        snapshot: {
          title: 'Cash Handling SOP', status: 'published', durationMinutes: 15,
          descriptionHtml: '<p>Dual control, counting and escalation for the cash room. '
            + 'Read before your first till shift.</p>',
          docPages: [
            "<h1>Cash Handling</h1><p class='doc-meta'>Standard Operating Procedure · Branch Operations</p>"
            + '<h2>Dual control</h2><p>The cash room is opened by <strong>two</strong> authorised staff. '
            + 'Never one. Both names are logged against every opening and closing.</p>'
            + '<h2>Counting</h2><p>Count twice, by different people. Any discrepancy above INR 100 escalates.</p>'
            + '<h2>Escalation</h2><p>A shortfall is reported to the Branch Manager the same day, in writing.</p>',
          ],
          /* 🚩 RESOURCES ARE VERSIONED TOO (2026-10-27). They are
             `record.attachments` — the same field `CRS-03`'s panel and
             `OBJ-02`'s clip read and write — so a snapshot carrying them needs
             no new model, and the preview renders them through `GLB-38` like
             everywhere else. v2 added the escalation form; v1 did not have it,
             which is the kind of thing *what did this version ship with* is
             actually asked about. */
          attachments: [
            { id: 'mat_o13_1', name: 'Cash count sheet.xlsx', sizeBytes: 38000, ext: 'xlsx' },
            { id: 'mat_o13_2', name: 'Shortfall escalation form.pdf', sizeBytes: 112000, ext: 'pdf' },
          ],
        } },
      { no: 1, at: '2026-03-30T16:40', by: PEOPLE.priya,
        snapshot: {
          title: 'Cash Handling', status: 'published', durationMinutes: 10,
          descriptionHtml: '<p>How the cash room is opened, counted and closed.</p>',
          docPages: [
            "<h1>Cash Handling</h1><p class='doc-meta'>Branch Operations</p>"
            + '<h2>Opening</h2><p>An authorised member of staff opens the cash room and logs the time.</p>'
            + '<h2>Counting</h2><p>Count the float at the start and end of each shift. '
            + 'Any discrepancy above INR 500 is raised with the Branch Manager.</p>',
          ],
          attachments: [
            { id: 'mat_o13_1', name: 'Cash count sheet.xlsx', sizeBytes: 38000, ext: 'xlsx' },
          ],
        } },
    ],
    obj_023: [   // Branch Safety Walkthrough · v2
      { no: 2, at: '2026-08-05T14:10', by: PEOPLE.arun,
        snapshot: { title: 'Branch Safety Walkthrough', status: 'published', durationMinutes: 22 } },
      { no: 1, at: '2026-04-18T09:00', by: PEOPLE.arun,
        snapshot: { title: 'Branch Safety Walkthrough (unedited)', status: 'published', durationMinutes: 35 } },
    ],
    obj_033: [   // Incident Escalation Matrix · v2
      { no: 2, at: '2026-07-09T11:55', by: PEOPLE.ravi,
        snapshot: { title: 'Incident Escalation Matrix', status: 'published', durationMinutes: 8 } },
      { no: 1, at: '2026-02-25T15:30', by: PEOPLE.ravi,
        snapshot: { title: 'Escalation Matrix', status: 'published', durationMinutes: 6 } },
    ],
    obj_041: [   // Bribery & Corruption Awareness · v2
      { no: 2, at: '2026-06-28T12:15', by: PEOPLE.farida,
        snapshot: { title: 'Bribery & Corruption Awareness', status: 'published', durationMinutes: 25 } },
      { no: 1, at: '2026-01-30T10:20', by: PEOPLE.farida,
        snapshot: { title: 'Anti-Bribery Awareness', status: 'unpublished', durationMinutes: 20 } },
    ],
    /* 🚩 SEEDED FOR THE OUT-OF-DATE PLACEMENT (2026-10-27). `crs_1` pins
       its copy of this object to v1, so these snapshots are not only history —
       v1's values are what the course RENDERS until somebody presses Update
       now, and v3's are what it moves to. Title and duration both move, so the
       update has more than one field to report; the name is the one an admin
       sees without opening anything. */
    obj_031: [   // New Joiner Handbook · v3
      { no: 3, at: '2026-10-24T11:20', by: PEOPLE.priya,
        snapshot: { title: 'New Joiner Handbook 2026', status: 'published', durationMinutes: 25 } },
      { no: 2, at: '2026-08-02T09:40', by: PEOPLE.priya,
        snapshot: { title: 'New Joiner Handbook 2026', status: 'published', durationMinutes: 22 } },
      { no: 1, at: '2026-06-22T10:15', by: PEOPLE.arun,
        snapshot: { title: 'New Joiner Handbook 2025', status: 'published', durationMinutes: 20 } },
    ],
    obj_001: [   // Information Security Essentials · v2
      { no: 2, at: '2026-08-01T09:40', by: PEOPLE.ravi,
        snapshot: { title: 'Information Security Essentials', status: 'published', durationMinutes: 30 } },
      { no: 1, at: '2026-01-12T14:05', by: PEOPLE.ravi,
        snapshot: { title: 'InfoSec Essentials 2025', status: 'unpublished', durationMinutes: 28 } },
    ],
  };

  /* ---- Assessments ------------------------------------------------------- */
  /* An assessment's snapshot carries the settings that change what a learner
     sits — pass mark, time limit, attempts — because those are what an admin is
     checking when they open the history of an exam. */

  window.LMS_ASSESSMENT_VERSIONS = {
    asm_001: [   // AML & KYC Certification Exam
      { no: 3, at: '2026-08-14T16:20', by: PEOPLE.farida,
        snapshot: { title: 'AML & KYC Certification Exam', status: 'published',
                    passingScore: 80, timeLimitMinutes: 45, maxAttempts: 2 } },
      { no: 2, at: '2026-05-06T10:45', by: PEOPLE.farida,
        snapshot: { title: 'AML & KYC Certification Exam', status: 'published',
                    /* The pass mark was raised at v3. Restoring v2 lowers it again —
                       a change with real consequences, which is the point of being
                       able to see and undo it. */
                    passingScore: 70, timeLimitMinutes: 60, maxAttempts: 3 } },
      { no: 1, at: '2026-02-03T13:10', by: PEOPLE.arun,
        snapshot: { title: 'AML & KYC Exam (pilot)', status: 'draft',
                    passingScore: 60, timeLimitMinutes: null, maxAttempts: 5 } },
    ],
    asm_002: [   // Data Privacy Knowledge Check
      { no: 2, at: '2026-07-18T11:00', by: PEOPLE.maya,
        snapshot: { title: 'Data Privacy Knowledge Check', status: 'published',
                    passingScore: 70, timeLimitMinutes: 20, maxAttempts: 3 } },
      { no: 1, at: '2026-03-11T09:25', by: PEOPLE.maya,
        snapshot: { title: 'Data Privacy Quiz', status: 'draft',
                    passingScore: 50, timeLimitMinutes: 15, maxAttempts: 99 } },
    ],
    asm_005: [   // Code Review Competency Test
      { no: 2, at: '2026-08-09T15:35', by: PEOPLE.ravi,
        snapshot: { title: 'Code Review Competency Test', status: 'published',
                    passingScore: 75, timeLimitMinutes: 40, maxAttempts: 2 } },
      { no: 1, at: '2026-04-02T14:00', by: PEOPLE.ravi,
        snapshot: { title: 'Code Review Test (trial)', status: 'draft',
                    passingScore: 65, timeLimitMinutes: 30, maxAttempts: 3 } },
    ],
    asm_008: [   // Consultative Selling Certification
      { no: 2, at: '2026-07-25T10:15', by: PEOPLE.priya,
        snapshot: { title: 'Consultative Selling Certification', status: 'published',
                    passingScore: 75, timeLimitMinutes: 50, maxAttempts: 2 } },
      { no: 1, at: '2026-03-19T16:50', by: PEOPLE.priya,
        snapshot: { title: 'Consultative Selling Assessment', status: 'draft',
                    passingScore: 60, timeLimitMinutes: 45, maxAttempts: 3 } },
    ],
  };
})();
