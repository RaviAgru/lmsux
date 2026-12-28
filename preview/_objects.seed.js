/* =============================================================================
   OBJ-01 seed data — exported from LMS Data/lms.db
   -----------------------------------------------------------------------------
   A .js file assigning a global, NOT a .json fetched at runtime. `fetch()` is
   blocked on file://, and these preview pages must open by double-clicking with
   no server (see LMS App/README.md). A <script src> has no such restriction.

   Do not hand-edit: re-export from lms.db so the preview and the database
   cannot disagree.
   ============================================================================= */


/* =============================================================================
   TWO OBJECTS HELD FOR APPROVAL (owner call 2026-10-21)
   -----------------------------------------------------------------------------
   `GLB-45` was built for the persona who can publish their own edits. These two
   demonstrate the OTHER persona: the edit is made, it is held back, and the
   person who has to release it is somebody else. `OBJ-01` draws the same amber
   mark and opens a card naming the approver with a bell that nudges them.

   🚩 EACH NEEDS BOTH HALVES, and only together do they mean anything. The
   `approval` block says who must act; `heldBack` is what makes there be
   something to act ON — `GLB-45` draws nothing at all unless the record differs
   from its published baseline, so an `approval` on a record with no held-back
   edit would be a state no surface can render.

   🚩 `heldBack` IS THE INTENT, NOT THE BASELINE: *this one field used to say
   that*. The baseline itself is BUILT from it at load, by
   `materialiseHeldEdits` in `learning-objects.js`, through the same
   `LMSUnpublished.snapshot` + `trackedFields` every real publish uses. Writing
   the snapshot out here was the first attempt and it was wrong in a way worth
   recording: a baseline is a COMPLETE picture of the published record, so a
   partial one reads as *every field changed* — the two demo objects reported
   six pending changes each, five of which nobody had made. Deriving it also
   keeps them correct when the records around them are edited, rather than going
   stale the first time somebody changes a duration.

   🚩 SEEDED, NOT REACHABLE. There is no submit-for-approval flow and no
   permission model behind this — `canPublish` does not ask who you are. These
   two exist so the state can be seen; an admin cannot put a third object into
   it. §12.190 records what that owes.
   ============================================================================= */

window.LMS_OBJECT_SEED = [
  {
    "id": "obj_015",
    "title": "Q3 2026 Product Update Deck",
    "objectType": "document",
    "status": "draft",
    "sourceKind": "file",
    "provider": "Sales Enablement",
    "fileFormat": "ppt",
    "durationMinutes": 20,
    "credits": null,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 0,
    "usedInCount": 0,
    "skills": [],
    "owner": {
      "name": "Farida Qureshi",
      "imageUrl": "https://i.pravatar.cc/48?img=26"
    },
    "lastModified": "2026-07-28",
    "createdAt": "2026-06-18",
    "createdBy": {
      "name": "Farida Qureshi",
      "imageUrl": "https://i.pravatar.cc/48?img=26"
    },
    "modifiedBy": {
      "name": "Joseph Abraham",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": null,
    "selected": false,
    "docKind": "slide",
    "docPages": [
      "<h1>Q3 2026 Product Update</h1><p class='doc-lede'>Learning &amp; Talent · October 2026</p>",
      "<h2>What shipped</h2><ul><li>Skill-gap auto-enrolment — general availability</li><li>cmi5 and iFrame learning objects</li><li>Folder trees across Courses and Objects</li></ul>",
      "<h2>Adoption</h2><p class='doc-stat'>+18%</p><p>active learners, quarter on quarter</p><p class='doc-stat'>94%</p><p>compliance completion, held flat</p>",
      "<h2>What is next</h2><ul><li>Assessment authoring</li><li>Instructor-led scheduling</li><li>Learner-facing catalog</li></ul>"
    ],
    "pageCount": 4
  },
  {
    "id": "obj_034",
    "title": "Performance Review Guide",
    "objectType": "document",
    "status": "draft",
    "sourceKind": "file",
    "provider": "Group HR",
    "fileFormat": "doc",
    "durationMinutes": 20,
    "credits": null,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 0,
    "usedInCount": 0,
    "skills": [],
    "owner": {
      "name": "Arun Sethi",
      "imageUrl": "https://i.pravatar.cc/48?img=12"
    },
    "lastModified": "2026-07-25",
    "createdAt": "2026-05-09",
    "createdBy": {
      "name": "Priya Nair",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Isha Kapoor",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": null,
    "selected": false,
    "docKind": "page",
    "docPages": [
      "<h1>Performance Review Guide</h1><p class='doc-meta'>Group HR · For people managers</p><h2>Before the conversation</h2><ul><li>Read the self-assessment in full. Note two things you disagree with.</li><li>Collect at least three specific examples from the period under review.</li></ul><h2>During</h2><ul><li>Open with the employee's own summary, not yours.</li><li>Separate performance from potential — they are different conversations.</li></ul><h2>After</h2><p>Write the record within 48 hours, while the detail is still accurate.</p>"
    ],
    "pageCount": 1
  },
  {
    "id": "obj_045",
    "title": "Secure Coding Practices",
    "objectType": "scorm",
    "status": "unpublished",
    "sourceKind": "file",
    "provider": "Internal Engineering",
    "fileFormat": null,
    "durationMinutes": 55,
    "credits": 1.0,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 97,
    "usedInCount": 0,
    "skills": [
      "Information Security Awareness",
      "Code Review",
      "API Design",
      "Test Automation"
    ],
    "owner": {
      "name": "Kabir Shah",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "lastModified": "2026-07-09",
    "createdAt": "2026-03-17",
    "createdBy": {
      "name": "Priya Sharma",
      "imageUrl": "https://i.pravatar.cc/48?img=47"
    },
    "modifiedBy": {
      "name": "Priya Sharma",
      "imageUrl": "https://i.pravatar.cc/48?img=47"
    },
    "showAs": "popup",
    "selected": false,
    "packageSeeded": true,
    "processing": true,
    "_processingNote": "DEV REFERENCE ONLY — flags the object as still being prepared (SCORM unzip / scan). Renders the spinning sync mark beside the title in OBJ-01. Not wired to any real pipeline; remove when a real processing state exists.",
  },
  {
    "id": "obj_024",
    "title": "Customer Conversations Masterclass",
    "objectType": "video",
    "status": "unpublished",
    "sourceKind": "url",
    "provider": "Vimeo",
    "fileFormat": null,
    "durationMinutes": 52,
    "credits": 1.0,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 63,
    "usedInCount": 0,
    "skills": [
      "Customer Service Excellence"
    ],
    "owner": {
      "name": "Farida Qureshi",
      "imageUrl": "https://i.pravatar.cc/48?img=26"
    },
    "lastModified": "2026-07-02",
    "createdAt": "2026-02-01",
    "createdBy": {
      "name": "Joseph Abraham",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Kabir Shah",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": null,
    "selected": false,
    "descriptionHtml": "<p>A practical masterclass on <strong>handling high-stakes customer conversations</strong> — the ones where the outcome is still genuinely in doubt when you pick up the phone.</p><p>By the end you will be able to:</p><ul><li>Open a difficult call without conceding ground in the first ten seconds</li><li>Separate the stated complaint from the underlying need</li><li>Hold a position while keeping the relationship intact</li><li>Close with a commitment the customer can repeat back</li></ul><p><em>Recorded live with the Retail Banking frontline team. Includes three unscripted roleplays.</em></p>"
  },
  {
    "id": "obj_030",
    "title": "AML Red Flags Checklist",
    "objectType": "document",
    "status": "archived",
    "sourceKind": "file",
    "provider": "Internal Risk",
    "fileFormat": "xlsx",
    "durationMinutes": 8,
    "credits": null,
    "languages": [
      "English"
    ],
    "versionNo": 3,
    "viewCount": 2233,
    "usedInCount": 0,
    "skills": [
      "AML & KYC",
      "Branch Operations",
      "Incident Reporting"
    ],
    "owner": {
      "name": "Ravi Krishnan",
      "imageUrl": "https://i.pravatar.cc/48?img=33"
    },
    "lastModified": "2026-07-01",
    "createdAt": "2025-12-25",
    "createdBy": {
      "name": "Ananya Ghosh",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Priya Nair",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": null,
    "selected": false,
    "docKind": "sheet",
    "docPages": [
      "<h1>AML Red Flags</h1><table><thead><tr><th>#</th><th>Indicator</th><th>Action</th></tr></thead><tbody><tr><td>1</td><td>Cash deposits just under the reporting threshold</td><td>File STR</td></tr><tr><td>2</td><td>Customer reluctant to provide source of funds</td><td>Escalate to MLRO</td></tr><tr><td>3</td><td>Rapid in-and-out transfers with no business rationale</td><td>File STR</td></tr><tr><td>4</td><td>Third party controls the account but is not a signatory</td><td>Escalate to MLRO</td></tr><tr><td>5</td><td>Address shared with several unrelated accounts</td><td>Enhanced due diligence</td></tr></tbody></table><p class='doc-meta'>Internal Risk · reviewed quarterly</p>"
    ],
    "pageCount": 1
  },
  {
    "id": "obj_023",
    "title": "Branch Safety Walkthrough",
    "objectType": "video",
    "status": "archived",
    "sourceKind": "file",
    "provider": "Internal L&D",
    "fileFormat": null,
    "durationMinutes": 14,
    "credits": 0.25,
    "languages": [
      "English"
    ],
    "versionNo": 2,
    "viewCount": 1902,
    "usedInCount": 0,
    "skills": [
      "Workplace Safety"
    ],
    "owner": {
      "name": "Joseph Abraham",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "lastModified": "2026-06-30",
    "createdAt": "2025-11-17",
    "createdBy": {
      "name": "Ravi Krishnan",
      "imageUrl": "https://i.pravatar.cc/48?img=33"
    },
    "modifiedBy": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "showAs": null,
    "selected": false,
    "processing": true,
    "_processingNote": "DEV REFERENCE ONLY — flags the object as still being prepared (video transcode). Renders the spinning sync mark beside the title in OBJ-01. Not wired to any real pipeline; remove when a real processing state exists.",
    "descriptionHtml": "<p>A filmed walkthrough of a live branch, covering the <strong>physical safety checks every branch is expected to complete daily</strong>.</p><p>Covered in this video:</p><ul><li>Opening and closing sequence, including the dual-control cash room</li><li>Fire exits, extinguisher placement and assembly point</li><li>Slip, trip and fall hazards in customer-facing areas</li><li>Escalating a hazard you cannot resolve yourself</li></ul><p><em>Filmed at the Andheri East branch. Applies to all branch formats.</em></p>"
  },
  {
    "id": "obj_013",
    "title": "Cash Handling SOP",
    "objectType": "document",
    "status": "published",
    "sourceKind": "file",
    "provider": "Branch Operations",
    "fileFormat": "doc",
    "durationMinutes": 18,
    "credits": 0.25,
    "languages": [
      "English"
    ],
    "versionNo": 2,
    "viewCount": 1176,
    "usedInCount": 1,
    "skills": [
      "Cash Handling Procedures"
    ],
    "owner": {
      "name": "Joseph Abraham",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "lastModified": "2026-06-25",
    "createdAt": "2025-10-06",
    "createdBy": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "modifiedBy": {
      "name": "Farida Qureshi",
      "imageUrl": "https://i.pravatar.cc/48?img=26"
    },
    "showAs": null,
    "selected": false,
    "docKind": "page",
    "docPages": [
      "<h1>Cash Handling</h1><p class='doc-meta'>Standard Operating Procedure · Branch Operations</p><h2>Dual control</h2><p>The cash room is opened by <strong>two</strong> authorised staff. Never one. Both names are logged against every opening and closing.</p><h2>Counting</h2><p>Count twice, by different people. Any discrepancy above INR 100 escalates.</p><h2>Escalation</h2><p>A shortfall is reported to the Branch Manager the same day, in writing.</p>"
    ],
    "pageCount": 1
  },
  /* 🚩 HAND-EDITED: v1 → v3 (2026-10-27), and it is NOT a re-export. `crs_1`
     pins its copy of this object to v1 (`_course-outlines.seed.js`), which is
     the seeded case for a course sitting behind the library — the out-of-date
     banner, its Update now, and the discard that brings the banner back. The
     three snapshots are in `_versions.seed.js`; v1's values are what the course
     renders until somebody updates it.
     `LMS Data/`'s `learning_object.version_no` still says 1 for this row, so
     the two disagree until the DB is re-exported. Recorded in §12. */
  {
    "id": "obj_031",
    "title": "New Joiner Handbook 2026",
    "objectType": "document",
    "status": "published",
    "sourceKind": "url",
    "provider": "Google Workspace",
    "fileFormat": "gsuite",
    "durationMinutes": 25,
    "credits": 0.5,
    "languages": [
      "English"
    ],
    "versionNo": 3,
    "viewCount": 1644,
    "usedInCount": 0,
    "skills": [
      "Code of Conduct",
      "Stakeholder Management",
      "Customer Service Excellence"
    ],
    "owner": {
      "name": "Priya Nair",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "lastModified": "2026-06-22",
    "createdAt": "2025-08-27",
    "createdBy": {
      "name": "Kabir Shah",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Ravi Krishnan",
      "imageUrl": "https://i.pravatar.cc/48?img=33"
    },
    "showAs": null,
    "selected": false,
    "docKind": "page",
    "docPages": [
      "<h1>New Joiner Handbook</h1><p class='doc-meta'>Welcome to the team</p><h2>Your first week</h2><ol><li>Collect your device and access card</li><li>Complete the four mandatory compliance modules</li><li>Meet your buddy and your skip-level</li></ol><h2>Where things live</h2><p>Payslips, leave and expenses are all in one place — Darwinbox. Learning is under <strong>My Learning</strong>.</p>",
      "<h2>How we work</h2><p>Write things down. Decisions that live only in a meeting do not survive it.</p><h2>Asking for help</h2><p>Ask early. The cost of a question is minutes; the cost of a wrong assumption is weeks.</p>"
    ],
    "pageCount": 2
  },
  {
    "id": "obj_043",
    "title": "Accessible Design Basics",
    "objectType": "xapi",
    "status": "published",
    "sourceKind": "file",
    "provider": "Deque Systems",
    "fileFormat": null,
    "durationMinutes": 35,
    "credits": 0.5,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 276,
    "usedInCount": 0,
    "skills": [
      "Code Review",
      "API Design",
      "Test Automation"
    ],
    "owner": {
      "name": "Sneha Iyer",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "lastModified": "2026-06-18",
    "createdAt": "2025-07-17",
    "createdBy": {
      "name": "Isha Kapoor",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Sneha Iyer",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": "embedded",
    "selected": false
  },
  {
    "id": "obj_003",
    "title": "Data Privacy Policy 2026",
    "objectType": "document",
    "status": "published",
    /* 🚩 SEEDED FOR `DOM-91.V`, THE NESTED VERSION ROWS (2026-11-24, owner
       call: *"seed some data if needed to build it for one learning object"*).
       This object already carries three versions in `_versions.seed.js`; the
       held-back duration gives it a working copy on top of v3, so its Version
       cell reads *3 versions + 1 draft* and the fold shows all four. No
       `approval` block: this is the self-publishing persona's draft, which is
       `GLB-45`'s plain *Unpublished changes*, not *Pending approval*.
       `durationMinutes` below is the DRAFT's value; v3 shipped with 15. */
    "heldBack": { "durationMinutes": 15 },
    "sourceKind": "file",
    "provider": "Legal & Compliance",
    "fileFormat": "pdf",
    "durationMinutes": 18,
    "credits": 0.25,
    "languages": [
      "English"
    ],
    "versionNo": 3,
    "viewCount": 2140,
    "usedInCount": 1,
    "skills": [
      "Data Privacy & Protection"
    ],
    "owner": {
      "name": "Priya Nair",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "lastModified": "2026-11-20",
    "createdAt": "2025-06-04",
    "createdBy": {
      "name": "Arun Sethi",
      "imageUrl": "https://i.pravatar.cc/48?img=12"
    },
    "modifiedBy": {
      "name": "Ananya Ghosh",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": null,
    "selected": false,
    "pageCount": 2,
    "docKind": "page",
    "docPages": [
      "<h1>Data Privacy Policy 2026</h1><p class='doc-meta'>Legal &amp; Compliance · Version 2026.1 · Review annually</p><h2>Scope</h2><p>Applies to every employee and contractor who handles personal data on behalf of the organisation, in any system, in any country of operation.</p><h2>Principles</h2><ol><li>Collect only what is needed for a stated purpose.</li><li>Keep it only as long as that purpose requires.</li><li>Never move personal data outside approved systems.</li><li>Access is granted by role and reviewed quarterly.</li></ol>",
      "<h2>Reporting a suspected breach</h2><p>Report within <strong>24 hours</strong> to the Data Protection Officer.</p><p>Do not attempt to contain it yourself, and do not delete anything — deletion destroys the evidence needed to establish what was exposed.</p><h2>Retention</h2><table><thead><tr><th>Data</th><th>Retention</th></tr></thead><tbody><tr><td>Applicant records</td><td>12 months</td></tr><tr><td>Employee records</td><td>7 years after exit</td></tr><tr><td>Payroll</td><td>7 years</td></tr></tbody></table>"
    ]
  },
  {
    "id": "obj_033",
    "title": "Incident Escalation Matrix",
    "objectType": "document",
    "status": "published",
    "sourceKind": "file",
    "provider": "Internal Risk",
    "fileFormat": "pdf",
    "durationMinutes": 6,
    "credits": null,
    "languages": [
      "English"
    ],
    "versionNo": 2,
    "viewCount": 1088,
    "usedInCount": 0,
    "skills": [
      "Workplace Safety",
      "Branch Operations",
      "Incident Reporting"
    ],
    "owner": {
      "name": "Ravi Krishnan",
      "imageUrl": "https://i.pravatar.cc/48?img=33"
    },
    "lastModified": "2026-06-11",
    "createdAt": "2026-04-23",
    "createdBy": {
      "name": "Sneha Iyer",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Arun Sethi",
      "imageUrl": "https://i.pravatar.cc/48?img=12"
    },
    "showAs": null,
    "selected": false,
    "pageCount": 1,
    "docKind": "page",
    "docPages": [
      "<h1>Incident Escalation Matrix</h1><p class='doc-meta'>Learning &amp; Development · review annually</p><h2>Purpose</h2><p>This document supports the associated learning object in the content library.</p><h2>Contents</h2><p>Background, the decisions this affects, and what to do when the situation is not clearly covered.</p>"
    ]
  },
  {
    "id": "obj_025",
    "title": "Intro to Machine Learning",
    "objectType": "video",
    "status": "published",
    "sourceKind": "url",
    "provider": "edX",
    "fileFormat": null,
    "durationMinutes": 95,
    "credits": 2.0,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 389,
    "usedInCount": 0,
    "skills": [
      "Python Programming",
      "SQL & Data Querying",
      "Data Visualisation"
    ],
    "owner": {
      "name": "Sneha Iyer",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "lastModified": "2026-06-08",
    "createdAt": "2026-03-14",
    "createdBy": {
      "name": "Farida Qureshi",
      "imageUrl": "https://i.pravatar.cc/48?img=26"
    },
    "modifiedBy": {
      "name": "Joseph Abraham",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": null,
    "selected": false,
    "descriptionHtml": "<p>A short video module for the <strong>Python Programming</strong> track.</p><p>What this covers:</p><ul><li>Why this matters in day-to-day work</li><li>The two or three decisions people most often get wrong</li><li>What good looks like, with a worked example</li></ul><p><em>Watch in one sitting — there is no assessment attached.</em></p>"
  },
  {
    "id": "obj_041",
    "title": "Bribery & Corruption Awareness",
    "objectType": "scorm",
    "status": "published",
    "sourceKind": "file",
    "provider": "Skillsoft",
    "fileFormat": null,
    "durationMinutes": 25,
    "credits": 0.5,
    "languages": [
      "English"
    ],
    "versionNo": 2,
    "viewCount": 1194,
    "usedInCount": 0,
    "skills": [
      "AML & KYC",
      "Code of Conduct",
      "Stakeholder Management"
    ],
    "owner": {
      "name": "Ravi Krishnan",
      "imageUrl": "https://i.pravatar.cc/48?img=33"
    },
    "lastModified": "2026-05-28",
    "createdAt": "2026-01-25",
    "createdBy": {
      "name": "Priya Nair",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Isha Kapoor",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": "popup",
    "selected": false,
    "packageSeeded": true
  },
  {
    "id": "obj_022",
    "title": "Inclusive Hiring Practices",
    "objectType": "video",
    "status": "published",
    "sourceKind": "url",
    "provider": "LinkedIn Learning",
    "fileFormat": null,
    "durationMinutes": 35,
    "credits": 0.75,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 556,
    "usedInCount": 0,
    "skills": [
      "Performance Management",
      "Hiring & Interviewing",
      "Stakeholder Management"
    ],
    "owner": {
      "name": "Isha Kapoor",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "lastModified": "2026-05-19",
    "createdAt": "2025-12-10",
    "createdBy": {
      "name": "Priya Sharma",
      "imageUrl": "https://i.pravatar.cc/48?img=47"
    },
    "modifiedBy": {
      "name": "Priya Sharma",
      "imageUrl": "https://i.pravatar.cc/48?img=47"
    },
    "showAs": null,
    "selected": false,
    "descriptionHtml": "<p>A short video module for the <strong>Performance Management</strong> track.</p><p>What this covers:</p><ul><li>Why this matters in day-to-day work</li><li>The two or three decisions people most often get wrong</li><li>What good looks like, with a worked example</li></ul><p><em>Watch in one sitting — there is no assessment attached.</em></p>"
  },
  {
    "id": "obj_014",
    "title": "Giving Effective Feedback",
    "objectType": "video",
    "status": "published",
    "sourceKind": "url",
    "provider": "LinkedIn Learning",
    "fileFormat": null,
    "durationMinutes": 24,
    "credits": 0.5,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 664,
    "usedInCount": 1,
    "skills": [
      "Coaching & Feedback"
    ],
    "owner": {
      "name": "Arun Sethi",
      "imageUrl": "https://i.pravatar.cc/48?img=12"
    },
    "lastModified": "2026-05-06",
    "createdAt": "2025-10-21",
    "createdBy": {
      "name": "Joseph Abraham",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Kabir Shah",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": null,
    "selected": false,
    "descriptionHtml": "<p>A short video module for the <strong>Coaching & Feedback</strong> track.</p><p>What this covers:</p><ul><li>Why this matters in day-to-day work</li><li>The two or three decisions people most often get wrong</li><li>What good looks like, with a worked example</li></ul><p><em>Watch in one sitting — there is no assessment attached.</em></p>"
  },
  {
    "id": "obj_042",
    "title": "Negotiation Practice Lab",
    "objectType": "xapi",
    "status": "published",
    "sourceKind": "file",
    "provider": "Internal L&D",
    "fileFormat": null,
    "durationMinutes": 40,
    "credits": 0.75,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 402,
    "usedInCount": 0,
    "skills": [
      "Consultative Selling",
      "Negotiation",
      "Objection Handling",
      "Stakeholder Management"
    ],
    "owner": {
      "name": "Farida Qureshi",
      "imageUrl": "https://i.pravatar.cc/48?img=26"
    },
    "lastModified": "2026-05-06",
    "createdAt": "2025-09-14",
    "createdBy": {
      "name": "Ananya Ghosh",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Priya Nair",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": "embedded",
    "selected": false
  },
  {
    "id": "obj_001",
    "title": "Information Security Essentials",
    "objectType": "video",
    "status": "published",
    "sourceKind": "file",
    "provider": "Internal L&D",
    "fileFormat": null,
    "durationMinutes": 18,
    "credits": 0.5,
    "languages": [
      "English",
      "Bahasa"
    ],
    "versionNo": 2,
    "viewCount": 1284,
    "usedInCount": 1,
    "skills": [
      "Information Security Awareness"
    ],
    "owner": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "lastModified": "2026-05-04",
    "createdAt": "2025-08-06",
    "createdBy": {
      "name": "Ravi Krishnan",
      "imageUrl": "https://i.pravatar.cc/48?img=33"
    },
    "modifiedBy": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "showAs": null,
    "selected": false,
    "descriptionHtml": "<p>A short video module for the <strong>Information Security Awareness</strong> track.</p><p>What this covers:</p><ul><li>Why this matters in day-to-day work</li><li>The two or three decisions people most often get wrong</li><li>What good looks like, with a worked example</li></ul><p><em>Watch in one sitting — there is no assessment attached.</em></p>"
  },
  {
    "id": "obj_032",
    "title": "Q2 Regulatory Update Deck",
    "objectType": "document",
    "status": "published",
    "sourceKind": "file",
    "provider": "Legal & Compliance",
    "fileFormat": "ppt",
    "durationMinutes": 18,
    "credits": 0.25,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 721,
    "usedInCount": 0,
    "skills": [
      "Data Privacy & Protection"
    ],
    "owner": {
      "name": "Ravi Krishnan",
      "imageUrl": "https://i.pravatar.cc/48?img=33"
    },
    "lastModified": "2026-04-30",
    "createdAt": "2025-06-26",
    "createdBy": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "modifiedBy": {
      "name": "Farida Qureshi",
      "imageUrl": "https://i.pravatar.cc/48?img=26"
    },
    "showAs": null,
    "selected": false,
    "docKind": "slide",
    "docPages": [
      "<h1>Q2 Regulatory Update Deck</h1><p class='doc-meta'>Learning &amp; Development · review annually</p><h2>Purpose</h2><p>This document supports the associated learning object in the content library.</p><h2>Contents</h2><p>Background, the decisions this affects, and what to do when the situation is not clearly covered.</p>"
    ],
    "pageCount": 1
  },
  {
    "id": "obj_020",
    "title": "Leading Through Change",
    "objectType": "video",
    "status": "archived",
    "sourceKind": "url",
    "provider": "Coursera",
    "fileFormat": null,
    "durationMinutes": 42,
    "credits": 1.0,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 822,
    "usedInCount": 0,
    "skills": [
      "Coaching & Feedback",
      "Performance Management",
      "Stakeholder Management"
    ],
    "owner": {
      "name": "Arun Sethi",
      "imageUrl": "https://i.pravatar.cc/48?img=12"
    },
    "lastModified": "2026-04-14",
    "createdAt": "2025-05-04",
    "createdBy": {
      "name": "Kabir Shah",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Ravi Krishnan",
      "imageUrl": "https://i.pravatar.cc/48?img=33"
    },
    "showAs": null,
    "selected": false,
    "descriptionHtml": "<p>A short video module for the <strong>Coaching & Feedback</strong> track.</p><p>What this covers:</p><ul><li>Why this matters in day-to-day work</li><li>The two or three decisions people most often get wrong</li><li>What good looks like, with a worked example</li></ul><p><em>Watch in one sitting — there is no assessment attached.</em></p>"
  },
  {
    "id": "obj_012",
    "title": "Handling Price Objections",
    "objectType": "xapi",
    "status": "published",
    "sourceKind": "file",
    "provider": "Sales Enablement",
    "fileFormat": null,
    "durationMinutes": 20,
    "credits": 0.5,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 297,
    "usedInCount": 1,
    "skills": [
      "Negotiation",
      "Objection Handling"
    ],
    "owner": {
      "name": "Farida Qureshi",
      "imageUrl": "https://i.pravatar.cc/48?img=26"
    },
    "lastModified": "2026-04-04",
    "createdAt": "2025-03-18",
    "createdBy": {
      "name": "Isha Kapoor",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Sneha Iyer",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": "embedded",
    "selected": false
  },
  {
    "id": "obj_011",
    "title": "Consultative Selling Framework",
    "objectType": "video",
    "status": "published",
    "sourceKind": "file",
    "provider": "Sales Enablement",
    "fileFormat": null,
    "durationMinutes": 28,
    "credits": 0.5,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 418,
    "usedInCount": 1,
    "skills": [
      "Consultative Selling"
    ],
    "owner": {
      "name": "Farida Qureshi",
      "imageUrl": "https://i.pravatar.cc/48?img=26"
    },
    "lastModified": "2026-04-02",
    "createdAt": "2026-02-03",
    "createdBy": {
      "name": "Arun Sethi",
      "imageUrl": "https://i.pravatar.cc/48?img=12"
    },
    "modifiedBy": {
      "name": "Ananya Ghosh",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": null,
    "selected": false,
    "descriptionHtml": "<p>A short video module for the <strong>Consultative Selling</strong> track.</p><p>What this covers:</p><ul><li>Why this matters in day-to-day work</li><li>The two or three decisions people most often get wrong</li><li>What good looks like, with a worked example</li></ul><p><em>Watch in one sitting — there is no assessment attached.</em></p>"
  },
  {
    "id": "obj_021",
    "title": "Excel for Financial Modelling",
    "objectType": "video",
    "status": "published",
    "sourceKind": "url",
    "provider": "Udemy",
    "fileFormat": null,
    "durationMinutes": 68,
    "credits": 1.5,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 1478,
    "usedInCount": 0,
    "skills": [
      "SQL & Data Querying",
      "Data Visualisation",
      "Financial Analysis",
      "Financial Modelling"
    ],
    "owner": {
      "name": "Ananya Ghosh",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "lastModified": "2026-03-27",
    "createdAt": "2025-12-22",
    "createdBy": {
      "name": "Sneha Iyer",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Arun Sethi",
      "imageUrl": "https://i.pravatar.cc/48?img=12"
    },
    "showAs": null,
    "selected": false,
    "descriptionHtml": "<p>A short video module for the <strong>SQL & Data Querying</strong> track.</p><p>What this covers:</p><ul><li>Why this matters in day-to-day work</li><li>The two or three decisions people most often get wrong</li><li>What good looks like, with a worked example</li></ul><p><em>Watch in one sitting — there is no assessment attached.</em></p>"
  },
  {
    "id": "obj_010",
    "title": "System Design Primer",
    "objectType": "document",
    "status": "published",
    "sourceKind": "file",
    "provider": "Engineering",
    "fileFormat": "pdf",
    "durationMinutes": 40,
    "credits": 0.75,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 533,
    "usedInCount": 1,
    "skills": [
      "System Design",
      "Cloud Infrastructure (AWS)",
      "API Design"
    ],
    "owner": {
      "name": "Kabir Shah",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "lastModified": "2026-03-18",
    "createdAt": "2025-11-06",
    "createdBy": {
      "name": "Farida Qureshi",
      "imageUrl": "https://i.pravatar.cc/48?img=26"
    },
    "modifiedBy": {
      "name": "Joseph Abraham",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": null,
    "selected": false,
    "pageCount": 1,
    "docKind": "page",
    "docPages": [
      "<h1>System Design Primer</h1><p class='doc-meta'>Learning &amp; Development · review annually</p><h2>Purpose</h2><p>This document supports the associated learning object in the content library.</p><h2>Contents</h2><p>Background, the decisions this affects, and what to do when the situation is not clearly covered.</p>"
    ]
  },
  {
    "id": "obj_040",
    "title": "Fire Safety Drill Simulation",
    "objectType": "scorm",
    "status": "published",
    "sourceKind": "file",
    "provider": "SafetyFirst Ltd",
    "fileFormat": null,
    "durationMinutes": 30,
    "credits": 0.5,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 1567,
    "usedInCount": 0,
    "skills": [
      "Workplace Safety",
      "Branch Operations",
      "Incident Reporting"
    ],
    "owner": {
      "name": "Joseph Abraham",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "lastModified": "2026-03-14",
    "createdAt": "2025-09-26",
    "createdBy": {
      "name": "Priya Nair",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Isha Kapoor",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": "popup",
    "selected": false,
    "packageSeeded": true
  },
  {
    "id": "obj_009",
    "title": "SQL Joins Deep Dive",
    "objectType": "rich_page",
    "status": "published",
    "sourceKind": "url",
    "provider": "YouTube",
    "fileFormat": null,
    "durationMinutes": 35,
    "credits": 0.5,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 905,
    "usedInCount": 1,
    "skills": [
      "SQL & Data Querying"
    ],
    "owner": {
      "name": "Sneha Iyer",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "lastModified": "2026-03-12",
    "createdAt": "2025-08-18",
    "createdBy": {
      "name": "Priya Sharma",
      "imageUrl": "https://i.pravatar.cc/48?img=47"
    },
    "modifiedBy": {
      "name": "Priya Sharma",
      "imageUrl": "https://i.pravatar.cc/48?img=47"
    },
    "showAs": null,
    "selected": false
  },
  {
    "id": "obj_008",
    "title": "Python for Data Analysis",
    "objectType": "video",
    "status": "published",
    "sourceKind": "url",
    "provider": "Udemy",
    "fileFormat": null,
    "durationMinutes": 55,
    "credits": 1.0,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 742,
    "usedInCount": 1,
    "skills": [
      "Python Programming",
      "SQL & Data Querying"
    ],
    "owner": {
      "name": "Sneha Iyer",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "lastModified": "2026-03-10",
    "createdAt": "2025-07-10",
    "createdBy": {
      "name": "Joseph Abraham",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Kabir Shah",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": null,
    "selected": false,
    "descriptionHtml": "<p>A short video module for the <strong>Python Programming</strong> track.</p><p>What this covers:</p><ul><li>Why this matters in day-to-day work</li><li>The two or three decisions people most often get wrong</li><li>What good looks like, with a worked example</li></ul><p><em>Watch in one sitting — there is no assessment attached.</em></p>"
  },
  {
    "id": "obj_035",
    "title": "Data Classification Standard",
    "objectType": "document",
    "status": "published",
    "sourceKind": "file",
    "provider": "Legal & Compliance",
    "fileFormat": "pdf",
    "durationMinutes": 15,
    "credits": 0.25,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 1310,
    "usedInCount": 0,
    "skills": [
      "Data Privacy & Protection"
    ],
    "owner": {
      "name": "Priya Nair",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "lastModified": "2026-02-27",
    "createdAt": "2025-05-23",
    "createdBy": {
      "name": "Ananya Ghosh",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Priya Nair",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": null,
    "selected": false,
    "pageCount": 1,
    "docKind": "page",
    "docPages": [
      "<h1>Data Classification Standard</h1><p class='doc-meta'>Learning &amp; Development · review annually</p><h2>Purpose</h2><p>This document supports the associated learning object in the content library.</p><h2>Contents</h2><p>Background, the decisions this affects, and what to do when the situation is not clearly covered.</p>"
    ]
  },
  {
    "id": "obj_016",
    "title": "Incident Reporting Quick Guide",
    "objectType": "rich_page",
    "status": "published",
    "sourceKind": "file",
    "provider": "Internal Risk",
    "fileFormat": null,
    "durationMinutes": 10,
    "credits": 0.25,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 389,
    "usedInCount": 1,
    "skills": [
      "Incident Reporting"
    ],
    "owner": {
      "name": "Ravi Krishnan",
      "imageUrl": "https://i.pravatar.cc/48?img=33"
    },
    "lastModified": "2026-02-20",
    "createdAt": "2025-04-09",
    "createdBy": {
      "name": "Ravi Krishnan",
      "imageUrl": "https://i.pravatar.cc/48?img=33"
    },
    "modifiedBy": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "showAs": null,
    "selected": false
  },
  {
    "id": "obj_006",
    "title": "KYC Process Walkthrough",
    "objectType": "video",
    "status": "published",
    "sourceKind": "url",
    "provider": "YouTube",
    "fileFormat": null,
    "durationMinutes": 22,
    "credits": 0.5,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 1355,
    "usedInCount": 1,
    "skills": [
      "AML & KYC",
      "Customer Service Excellence"
    ],
    "owner": {
      "name": "Ravi Krishnan",
      "imageUrl": "https://i.pravatar.cc/48?img=33"
    },
    "lastModified": "2026-02-05",
    "createdAt": "2025-02-16",
    "createdBy": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "modifiedBy": {
      "name": "Farida Qureshi",
      "imageUrl": "https://i.pravatar.cc/48?img=26"
    },
    "showAs": null,
    "selected": false,
    "descriptionHtml": "<p>A short video module for the <strong>AML & KYC</strong> track.</p><p>What this covers:</p><ul><li>Why this matters in day-to-day work</li><li>The two or three decisions people most often get wrong</li><li>What good looks like, with a worked example</li></ul><p><em>Watch in one sitting — there is no assessment attached.</em></p>"
  },
  {
    "id": "obj_005",
    "title": "AML Fundamentals",
    "objectType": "scorm",
    "status": "published",
    "sourceKind": "file",
    "provider": "Internal Risk",
    "fileFormat": null,
    "durationMinutes": 45,
    "credits": 1.5,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 488,
    "usedInCount": 1,
    "skills": [
      "AML & KYC",
      "Incident Reporting"
    ],
    "owner": {
      "name": "Ravi Krishnan",
      "imageUrl": "https://i.pravatar.cc/48?img=33"
    },
    "lastModified": "2026-02-03",
    "createdAt": "2025-01-08",
    "createdBy": {
      "name": "Kabir Shah",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Ravi Krishnan",
      "imageUrl": "https://i.pravatar.cc/48?img=33"
    },
    "showAs": "popup",
    "selected": false,
    "packageSeeded": true
  },
  {
    "id": "obj_004",
    "title": "GDPR & APAC Privacy Law Primer",
    "objectType": "rich_page",
    "status": "published",
    "sourceKind": "url",
    "provider": "Coursera",
    "fileFormat": null,
    "durationMinutes": 30,
    "credits": 0.5,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 611,
    "usedInCount": 1,
    "skills": [
      "Data Privacy & Protection"
    ],
    "owner": {
      "name": "Priya Nair",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "lastModified": "2026-01-22",
    "createdAt": "2025-11-16",
    "createdBy": {
      "name": "Isha Kapoor",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Sneha Iyer",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": null,
    "selected": false
  },
  {
    "id": "obj_044",
    "title": "Anti-Harassment Training",
    "objectType": "scorm",
    "status": "published",
    "sourceKind": "file",
    "provider": "Traliant",
    "fileFormat": null,
    "durationMinutes": 45,
    "credits": 1.0,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 2871,
    "usedInCount": 0,
    "skills": [
      "Data Privacy & Protection",
      "Code of Conduct",
      "Stakeholder Management"
    ],
    "owner": {
      "name": "Arun Sethi",
      "imageUrl": "https://i.pravatar.cc/48?img=12"
    },
    "lastModified": "2026-01-16",
    "createdAt": "2025-10-04",
    "createdBy": {
      "name": "Arun Sethi",
      "imageUrl": "https://i.pravatar.cc/48?img=12"
    },
    "modifiedBy": {
      "name": "Ananya Ghosh",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": "popup",
    "selected": false,
    "packageSeeded": true
  },
  {
    "id": "obj_002",
    "title": "Phishing Recognition Simulation",
    "objectType": "scorm",
    "status": "published",
    "sourceKind": "file",
    "provider": "Internal L&D",
    "fileFormat": null,
    "durationMinutes": 25,
    "credits": 1.0,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 972,
    "usedInCount": 1,
    "skills": [
      "Information Security Awareness"
    ],
    "owner": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "lastModified": "2026-01-14",
    "createdAt": "2025-08-26",
    "createdBy": {
      "name": "Sneha Iyer",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Arun Sethi",
      "imageUrl": "https://i.pravatar.cc/48?img=12"
    },
    "showAs": "popup",
    "selected": false,
    "packageSeeded": true
  },
  {
    "id": "obj_007",
    "title": "Code of Conduct 2026",
    "objectType": "document",
    "status": "published",
    "sourceKind": "file",
    "provider": "Group HR",
    "fileFormat": "pdf",
    "durationMinutes": 12,
    "credits": 0.25,
    "languages": [
      "English",
      "Hindi",
      "Bahasa"
    ],
    "versionNo": 1,
    "viewCount": 3012,
    "usedInCount": 0,
    "skills": [
      "Code of Conduct"
    ],
    "owner": {
      "name": "Arun Sethi",
      "imageUrl": "https://i.pravatar.cc/48?img=12"
    },
    "lastModified": "2026-01-08",
    "createdAt": "2025-07-14",
    "createdBy": {
      "name": "Farida Qureshi",
      "imageUrl": "https://i.pravatar.cc/48?img=26"
    },
    "modifiedBy": {
      "name": "Joseph Abraham",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": null,
    "selected": false,
    "pageCount": 1,
    "docKind": "page",
    "docPages": [
      "<h1>Code of Conduct 2026</h1><p class='doc-meta'>Learning &amp; Development · review annually</p><h2>Purpose</h2><p>This document supports the associated learning object in the content library.</p><h2>Contents</h2><p>Background, the decisions this affects, and what to do when the situation is not clearly covered.</p>"
    ]
  },
  {
    "id": "obj_101",
    "status": "published",
    "approval": {
      "state": "pending",
      "sentAt": "2026-10-19",
      "approver": { "name": "Priya Sharma", "role": "Head of Learning",
                    "imageUrl": "https://i.pravatar.cc/48?img=47" }
    },
    "heldBack": { "title": "Handling an Irate Customer" },
    "sourceKind": "file",
    "provider": "Internal L&D",
    "fileFormat": null,
    "durationMinutes": 12,
    "credits": 0.5,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 118,
    "usedInCount": 2,
    "skills": [
      "Customer Service Excellence"
    ],
    "owner": {
      "name": "Arun Sethi",
      "imageUrl": "https://i.pravatar.cc/48?img=12"
    },
    "lastModified": "2026-08-12",
    "createdAt": "2026-01-09",
    "createdBy": {
      "name": "Priya Nair",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Isha Kapoor",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": null,
    "selected": false,
    "tags": [],
    "title": "Handling an Irate Customer — Roleplay",
    "objectType": "audio"
  },
  {
    "id": "obj_102",
    "status": "unpublished",
    "sourceKind": "url",
    "provider": "Spotify for Business",
    "fileFormat": null,
    "durationMinutes": 9,
    "credits": null,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 64,
    "usedInCount": 1,
    "skills": [
      "Coaching & Feedback"
    ],
    "owner": {
      "name": "Priya Sharma",
      "imageUrl": "https://i.pravatar.cc/48?img=47"
    },
    "lastModified": "2026-08-12",
    "createdAt": "2025-12-03",
    "createdBy": {
      "name": "Priya Sharma",
      "imageUrl": "https://i.pravatar.cc/48?img=47"
    },
    "modifiedBy": {
      "name": "Priya Sharma",
      "imageUrl": "https://i.pravatar.cc/48?img=47"
    },
    "showAs": null,
    "selected": false,
    "tags": [],
    "title": "Active Listening Micro-podcast",
    "objectType": "audio"
  },
  {
    "id": "obj_103",
    "status": "draft",
    "sourceKind": "file",
    "provider": "Learning Pool",
    "fileFormat": null,
    "durationMinutes": 40,
    "credits": 1,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 0,
    "usedInCount": 0,
    "skills": [
      "Code of Conduct",
      "AML & KYC"
    ],
    "owner": {
      "name": "Ravi Krishnan",
      "imageUrl": "https://i.pravatar.cc/48?img=33"
    },
    "lastModified": "2026-08-12",
    "createdAt": "2025-10-27",
    "createdBy": {
      "name": "Joseph Abraham",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Kabir Shah",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": null,
    "selected": false,
    "tags": [],
    "title": "Anti-Bribery Simulation (cmi5)",
    "objectType": "cmi5"
  },
  {
    "id": "obj_104",
    "status": "published",
    "sourceKind": "authored",
    "provider": "Internal L&D",
    "fileFormat": null,
    "durationMinutes": 5,
    "credits": null,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 203,
    "usedInCount": 4,
    "skills": [
      "Incident Reporting"
    ],
    "owner": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "lastModified": "2026-08-12",
    "createdAt": "2025-09-20",
    "createdBy": {
      "name": "Ananya Ghosh",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Priya Nair",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "showAs": null,
    "selected": false,
    "tags": [],
    "title": "Escalation Matrix — Quick Reference",
    "objectType": "rich_text",
    "contentHtml": "<h2>When to escalate</h2><p>Escalate the moment <strong>any one</strong> of these is true. You do not need all of them, and you do not need permission to escalate.</p><ul><li>A customer's funds are inaccessible and you cannot give a restoration time.</li><li>The same fault has been reported by three or more customers within an hour.</li><li>Any suspected data exposure, however small.</li><li>A regulator, auditor or journalist has asked a question directly.</li></ul><h2>Who to reach, in order</h2><ol><li><strong>Shift lead</strong> — always first. If unreachable for 10 minutes, skip to the next.</li><li><strong>Duty manager</strong> — carries the authority to pause a channel.</li><li><strong>Head of Operations</strong> — for anything with a regulatory clock on it.</li></ol><blockquote>If you are weighing whether it is serious enough, it is serious enough. An unnecessary escalation costs a phone call. A late one costs a licence.</blockquote><h3>What to have ready before you call</h3><p>Have these four things written down. Reading them off a note keeps a hurried call accurate:</p><ul><li>What the customer experiences, in their words.</li><li>When it started and whether it is still happening.</li><li>How many customers you know of.</li><li>What you have already tried.</li></ul><hr><h3>Logging</h3><p>Every escalation gets a record within <strong>24 hours</strong>, while the detail is still accurate. Late records are the single most common audit finding against this team.</p>"
  },
  {
    "id": "obj_105",
    "status": "published",
    "approval": {
      "state": "pending",
      "sentAt": "2026-10-20",
      "approver": { "name": "Arun Sethi", "role": "Engineering lead",
                    "imageUrl": "https://i.pravatar.cc/48?img=12" }
    },
    "heldBack": { "durationMinutes": 4 },
    "sourceKind": "authored",
    "provider": "Engineering",
    "fileFormat": null,
    "durationMinutes": 6,
    "credits": null,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 97,
    "usedInCount": 3,
    "skills": [
      "Code Review"
    ],
    "owner": {
      "name": "Arun Sethi",
      "imageUrl": "https://i.pravatar.cc/48?img=12"
    },
    "lastModified": "2026-08-12",
    "createdAt": "2025-08-14",
    "createdBy": {
      "name": "Ravi Krishnan",
      "imageUrl": "https://i.pravatar.cc/48?img=33"
    },
    "modifiedBy": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "showAs": null,
    "selected": false,
    "tags": [],
    "title": "Code Review Checklist",
    "objectType": "rich_text",
    "contentHtml": "<h2>Before you open the diff</h2><p>Read the description first. If you cannot tell what the change is <em>for</em>, ask before reviewing — a review against a guessed intent wastes both people's time.</p><h2>What to look for, in priority order</h2><ol><li><strong>Correctness</strong> — does it do what it claims, including at the edges?</li><li><strong>Failure behaviour</strong> — what happens when the network, the disk or the input is bad?</li><li><strong>Tests</strong> — would the tests fail if the logic were wrong?</li><li><strong>Readability</strong> — will the next person understand it without archaeology?</li><li><strong>Style</strong> — last, and only where a linter has not already spoken.</li></ol><blockquote>A review is not a gate you defend. It is a second pair of eyes offered to someone who asked for them.</blockquote><h3>Comments that help</h3><p>Say what you observed, why it matters, and what you would do. Compare:</p><pre>// Unhelpful\nThis is wrong.\n\n// Helpful\nIf `items` is empty this divides by zero —\nline 41. Guard it, or return early?</pre><h3>Approving</h3><p>Approve when you would be comfortable being paged for it. Anything you would not be comfortable owning is a comment, not a nit — say so plainly and say why.</p><hr><p><em>Questions about this checklist go to #eng-practices, not to the author of the code you are reviewing.</em></p>"
  },
  /* 🚩 `GLB-57` · THE APPROVER'S LEARNING OBJECT (owner call 2026-12-02: *"build
     a scenario for 1 LO, 1 course, 1 assesment and ILT where when the approver
     lands, he sees the change summary popup … seed these in branch operations
     itself with same names as once seeded for save and submit scenarios with
     "approval" as suffix"*). A copy of `obj_105` with the suffix, filed in
     Branch Operations (`lof_005`), live, holding Maya Rao's edits that
     `LMS_ME` must approve — `LMS_APPROVAL_REVIEWS` in `_approval.seed.js` names
     the maker and the note. `heldBack` is what learners have today: the older
     description and the 6-minute duration, so the review reads *Description*
     and *Duration* — the two things the note asks about. NO `approval` block:
     that is the MAKER's pending card (Priya waiting on Arun), and here Priya
     is the one being waited on. */
  {
    "id": "obj_110",
    "status": "published",
    "folderId": "lof_005",
    "heldBack": {
      "descriptionHtml": "<p>A checklist to work through when reviewing someone else's pull request, covering correctness, failure behaviour, tests, readability and style.</p>",
      "durationMinutes": 6
    },
    "sourceKind": "authored",
    "sourceName": "Authored page",
    "provider": "Engineering",
    "fileFormat": null,
    "durationMinutes": 8,
    "credits": null,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 0,
    "usedInCount": 0,
    "skills": [
      "Code Review"
    ],
    "owner": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "lastModified": "2026-12-01",
    "createdAt": "2026-11-18",
    "createdBy": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "modifiedBy": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "showAs": null,
    "selected": false,
    "tags": [],
    "title": "Code Review Checklist Approval",
    "objectType": "rich_text",
    "contentHtml": "<h2>Before you open the diff</h2><p>Read the description first. If you cannot tell what the change is <em>for</em>, ask before reviewing — a review against a guessed intent wastes both people's time.</p><h2>What to look for, in priority order</h2><ol><li><strong>Correctness</strong> — does it do what it claims, including at the edges?</li><li><strong>Failure behaviour</strong> — what happens when the network, the disk or the input is bad?</li><li><strong>Tests</strong> — would the tests fail if the logic were wrong?</li><li><strong>Readability</strong> — will the next person understand it without archaeology?</li><li><strong>Style</strong> — last, and only where a linter has not already spoken.</li></ol><blockquote>A review is not a gate you defend. It is a second pair of eyes offered to someone who asked for them.</blockquote><h3>Comments that help</h3><p>Say what you observed, why it matters, and what you would do. Compare:</p><pre>// Unhelpful\nThis is wrong.\n\n// Helpful\nIf `items` is empty this divides by zero —\nline 41. Guard it, or return early?</pre><h3>Approving</h3><p>Approve when you would be comfortable being paged for it. Anything you would not be comfortable owning is a comment, not a nit — say so plainly and say why.</p><hr><p><em>Questions about this checklist go to #eng-practices, not to the author of the code you are reviewing.</em></p>",
    "descriptionHtml": "<p>Five checks for every pull request, in the order they matter: correctness, failure behaviour, tests, readability, then style.</p>"
  },
  {
    "id": "obj_108",
    "status": "published",
    "sourceKind": "url",
    "provider": "Darwinbox Labs",
    "fileFormat": null,
    "durationMinutes": 15,
    "credits": null,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 51,
    "usedInCount": 1,
    "skills": [
      "Financial Analysis"
    ],
    "owner": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "lastModified": "2026-08-12",
    "createdAt": "2025-07-08",
    "createdBy": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "modifiedBy": {
      "name": "Farida Qureshi",
      "imageUrl": "https://i.pravatar.cc/48?img=26"
    },
    "embedUrl": "embeds/payroll-calculator.html",
    "showAs": null,
    "selected": false,
    "tags": [],
    "title": "Interactive Payroll Calculator",
    "objectType": "iframe"
  },
  {
    "id": "obj_109",
    "status": "draft",
    "sourceKind": "url",
    "provider": "Matterport",
    "fileFormat": null,
    "durationMinutes": 8,
    "credits": null,
    "languages": [
      "English"
    ],
    "versionNo": 1,
    "viewCount": 37,
    "usedInCount": 0,
    "skills": [
      "Branch Operations",
      "Workplace Safety"
    ],
    "owner": {
      "name": "Arun Sethi",
      "imageUrl": "https://i.pravatar.cc/48?img=12"
    },
    "lastModified": "2026-08-12",
    "createdAt": "2026-05-28",
    "createdBy": {
      "name": "Kabir Shah",
      "imageUrl": "https://i.pravatar.cc/48?img=60"
    },
    "modifiedBy": {
      "name": "Ravi Krishnan",
      "imageUrl": "https://i.pravatar.cc/48?img=33"
    },
    "embedUrl": "https://my.matterport.com/show/?m=SxQL3iGyoDo",
    "showAs": null,
    "selected": false,
    "tags": [],
    "title": "Branch Layout Walkthrough (360°)",
    "objectType": "iframe"
  }
];
