/* =============================================================================
   DOM-128 · Audit log — shared, read-only
   -----------------------------------------------------------------------------
   What happened to a record, who did it, and when. Reached from `CRS-01`'s row
   kebab, `CRS-03`'s More actions and `CRS-10`'s record kebab, and built to
   `audit_log` in `LMS Data/schema.sql` — which is one of the few tables in this
   schema with a rule written above it:

       -- Immutable. Never UPDATE or DELETE rows here.  [Master §7.4, GLB-14]

   So this panel CANNOT EDIT ITSELF. No Delete, no edit, no clear — the value of
   an audit log is exactly that it cannot be rewritten by the person it is a
   record of.

   🚩 It no longer SAYS so. The footer that stated it came out on 2026-10-22
   (owner call) — it existed to mark the difference from the version-history
   panel this one resembles, and that panel was merged into this one the day
   before. The rule is enforced in `append()` and in the schema; it is the
   absence of controls that communicates it now.

   ── 2026-10-21 · `DOM-115` MERGED IN, AND THE RULE THAT SURVIVED IT ─────────
   Owner call: *"we have to merge version history into audit log itself. We dont
   need 2 different panels. Version upgrades will also be a log in the audit log
   but will have the kebab menu with them to preview or restore."*

   The two panels were the two read-only views of one past — *what did it look
   like then* and *who changed what, and when* — and keeping them apart meant an
   admin had to know which question they had before they could open anything.
   They are one list now: a version upgrade is an EVENT like any other, and the
   rows that are one get a kebab.

   🚩 **THIS DOES NOT MAKE THE LOG EDITABLE, AND THE DISTINCTION IS THE WHOLE
   REASON THE MERGE IS SAFE.** Restore ADDS a version on top (`DOM-115`'s own
   rule, now enforced here): it writes a new entry to the RECORD, which writes a
   new entry to this log. Nothing in the log is changed, removed or rewritten —
   the panel still only ever appends, and an auditor reading it afterwards sees
   both the restore and everything it restored past. A Delete or an Edit here
   would still be refused for the reason above; *Restore* is not one.

   🚩 **A VERSION ROW IS NOT A SECOND ROW FOR THE SAME SAVE.** Where an appended
   entry already names the version it produced (`object.published` carries
   `v2 → v3`), that entry gets the kebab; only versions no entry claims are
   derived into rows of their own. Otherwise a publish would appear twice — once
   as what the admin did and once as what it produced — which is the *one entry
   per save* rule broken by the merge that was supposed to tidy it.

   ── 2026-10-03 · THE TIMELINE, PORTED FROM CALIBRATION ──────────────────────
   Owner call: *"build the audit log panel which looks like this [Figma
   747-80609], we have built it for calibration in past."* So this is a PORT of
   `calibration-sds/shared/audit-log-panel.js` — its three-column grid (date ·
   rail · content), its node glyphs, its old→new chips, its comment box, its
   search and its filter chips — and not a second design of the same thing.

   What came across unchanged, because it was right there and is right here:

     · **Date in its own column.** An audit log is scanned by WHEN, and a date
       inline with the text makes the reader parse a sentence to find it.
     · **A glyph per event family.** The rail is how you find the publish among
       forty assignments without reading any of them.
     · **The comment box.** Calibration puts a reviewer's note in a tinted box;
       here it holds the message a learner wrote asking to be enrolled, which is
       the same kind of thing — words a person wrote that somebody has to read.

   What changed, and why:

     · **No AI summary card.** Calibration's opens with a generated paragraph
       counting rating moves. The equivalent here would be summarising a course's
       history to an admin who opened the panel to check one fact, and §12.55
       means half of what it counted would be derived rather than recorded —
       a confident summary of a reconstruction.
     · **Buckets are this product's.** *Increased · Decreased · Calibrated* are
       calibration's verbs. A course's are *the course changed* and *the people
       on it changed*, which is also the split the owner named.
     · **Tokens by name, one stylesheet.** The calibration panel injects its own
       CSS with hex fallbacks; `.al-*` lives in `lms-preview.css` with the rest.

   An entry is five facts and shows all five:

     actor      who — the `hcm_employee` behind `actor_id`
     action     the event key, dotted (`course.published`). Rendered through
                `META` to a human label, a family and a pill, with the raw key
                kept in the DOM as a title so the vocabulary stays greppable
                against the schema.
     before → after   the change, as the table stores it: text, either side may
                be null (a creation has no before)
     reason     when the actor gave one. Optional in the table and often absent,
                so it is a line that appears rather than a field that empties.
     at         when

   …and two the enrolment entries add: `people` (the learners an event touched)
   and `comment` (what one of them wrote).

   Usage:
     LMSAuditLog.open({
       title: 'Operations Talent Mapping',   // the RECORD; the head prints
                                             // "Audit log — Operations Talent Mapping"
       entries: LMSAuditLog.forEntity('course', 'crs_1'),
     });

     LMSAuditLog.forEntity(type, id)   // newest first, from `_audit.seed.js`

   🚩 Master reference §12.55: the table exists but nothing WRITES to it. Every
   publish, override and recompletion in this preview happens without an entry
   being appended, so what the panel shows is the seed plus what
   `_audit.seed.js` derives — not a log of the session.
   ============================================================================= */

window.LMSAuditLog = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const $ = id => document.getElementById(id);

  /* ---- the rail's glyphs ----------------------------------------------------
     One per FAMILY, not one per action: the rail answers *what kind of thing
     happened here*, and eleven glyphs would be a legend nobody has. Ported from
     the calibration panel's `IC`, at the 13px it uses — the node is 28px and the
     glyph has to sit inside a 1.5px ring without touching it. */
  const GLYPH = {
    version: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>',
    status:  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9Z"/><path d="M10 21a2 2 0 0 0 4 0"/></svg>',
    people:  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    request: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    /* 🚩 A PENCIL, NOT THE SLIDERS (owner call 2026-10-22: *"use edit icon in
       the timeline for normal edits"*). The sliders glyph came across from
       calibration, where this family is *somebody moved a control*; here it
       covers draft saves, resource changes, content updates and overrides —
       all of which are one thing, SOMEBODY EDITED THE RECORD, and the product
       already draws that as a pencil everywhere else. It also has to be
       legible against the `upgrade` arrow below it, and three sliders against
       an arrow at 13px is not a distinction anyone makes at a glance. */
    setting: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    /* 🚩 THE VERSION UPGRADE'S OWN MARK (same call: *"a up arrow mark for the
       audit log which show version upgrade"*), and it is chosen by the ENTRY
       rather than by its family — see `isUpgrade`. A version move is the one
       event in this log that changes what a learner can be enrolled onto, and
       it was wearing the same document glyph as *Object created*: the rail's
       whole job is to let you find it without reading, and it could not. */
    upgrade: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>',
    skill:   '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 15 9l7 .6-5.3 4.6L18.3 21 12 17 5.7 21l1.6-6.8L2 9.6 9 9z"/></svg>',
    done:    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    system:  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  };

  /* Ported from `DOM-115` with the panel. The counter-clockwise arrow is *bring
     that back*, NOT *undo the last thing* — restore adds the old version on top,
     so the glyph must not read as a rollback. */
  const ICON_RESTORE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>';
  const ICON_EYE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
  const ICON_KEBAB = '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>';

  const IC_SEARCH = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>';
  const IC_X = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  /* ---- the vocabulary -------------------------------------------------------
     The dotted keys `seed.sql` actually uses, each mapped to the four things the
     row needs: a human label, a rail family, an optional status pill, and the
     bucket it filters into. A key with no entry here falls back to its own key
     rather than to "Unknown" — an unlabelled event is a gap in this map, and
     showing the raw key makes that obvious instead of hiding it behind a
     euphemism.

     🚩 PUBLISH/UNPUBLISH/ARCHIVE SHARE ONE LABEL and differ by PILL, which is
     the Figma's shape (*Changed status* + a coloured chip) and is also the
     truer reading: they are one event with three destinations, and a reader
     scanning the column wants the three to line up rather than to be three
     different sentences starting with three different words. */
  const META = {
    'course.version_created':          { label: 'New version created', family: 'version', bucket: 'course' },
    /* 🚩 *Published changes*, NOT *Changed status* (2026-10-21) — aligned with
       `object.published`, which has read that way since the object log was
       built. The trio note below still holds for unpublish and archive; publish
       leaves it because publishing an ALREADY-PUBLISHED course changes no
       status, and that is now most publishes: `CRS-03`'s Save and Publish
       releases held edits on a live course. *Changed status* over a summary
       reading *Changed Course Name and Difficulty Level* was the label arguing
       with the line under it. The PILL stays, so the three still line up on the
       one thing they share — where the record ended up.
       The deeper reason: a reader moving between an object's log and a course's
       should meet the same words for the same act, which is the rule the keys
       added below are written to. */
    'course.published':                { label: 'Published changes', family: 'status', bucket: 'course', pill: { label: 'Published', tone: 'success' } },
    'course.unpublished':              { label: 'Changed status', family: 'status', bucket: 'course', pill: { label: 'Unpublished', tone: 'neutral' } },
    /* `GLB-45` on the COURSE (2026-10-21), the pair `object.changes_discarded`
       already carries for the library. Registered rather than left to
       `metaOf`'s fallback, which prints the raw key: a log reading
       *course.changes_discarded* is the database leaking into the one surface
       whose whole job is to be read by a person.
       TWO ENTRIES, NOT ONE, because they undo different things and an auditor
       asking *who reverted this* needs to know which: the first puts a form
       back, the second puts one item's course-local edits back and leaves the
       library object alone. */
    'course.changes_discarded':        { label: 'Unpublished changes discarded', family: 'setting', bucket: 'course' },
    'course.item_changes_discarded':   { label: 'Item changes discarded', family: 'setting', bucket: 'course' },
    'course.archived':                 { label: 'Changed status', family: 'status', bucket: 'course', pill: { label: 'Archived', tone: 'neutral' } },
    'object.version_created':          { label: 'Object version created', family: 'version', bucket: 'course' },
    'setting.override':                { label: 'Setting overridden', family: 'setting', bucket: 'course' },
    'enrollment.recompletion_applied': { label: 'Re-completion required', family: 'people', bucket: 'learners' },
    'enrollment_rule.created':         { label: 'Enrolment rule created', family: 'setting', bucket: 'learners' },
    'enrollment.assigned':             { label: 'Assigned the course', family: 'people', bucket: 'learners' },
    'enrollment.requested':            { label: 'Requested enrolment', family: 'request', bucket: 'learners' },
    'enrollment.completed':            { label: 'Completed the course', family: 'done', bucket: 'learners' },
    'assessment.attempt_locked':       { label: 'Attempt locked', family: 'setting', bucket: 'learners' },
    'skill.verified_written':          { label: 'Verified proficiency written', family: 'skill', bucket: 'learners' },
    'path.published':                  { label: 'Path published', family: 'version', bucket: 'course' },
    /* A PATH's list moves (2026-12-11, `PTH-01`'s row and bulk actions) —
       the `course.*` words for the same acts. */
    'path.unpublished':                { label: 'Changed status', family: 'status', bucket: 'course', pill: { label: 'Unpublished', tone: 'neutral' } },
    'path.archived':                   { label: 'Changed status', family: 'status', bucket: 'course', pill: { label: 'Archived', tone: 'neutral' } },
    'path.unarchived':                 { label: 'Changed status', family: 'status', bucket: 'course', pill: { label: 'Unpublished', tone: 'neutral' } },
    'path.drafted':                    { label: 'Changed status', family: 'status', bucket: 'course', pill: { label: 'Draft', tone: 'neutral' } },
    'path.cloned':                     { label: 'Cloned', family: 'version', bucket: 'course' },
    'path.moved':                      { label: 'Moved', family: 'setting', bucket: 'course' },

    /* ---- The rest of a COURSE's vocabulary (2026-10-21) -----------------
       Owner call: *"implement the same for course audit log as well"* — the
       learning-object list, applied to the entity beside it. The keys mirror
       `object.*` deliberately: the two records go through the same acts (create,
       save, publish, unpublish, archive, unarchive, clone, move, restore) and a
       reader moving between the two panels should meet the same words for the
       same thing.

       🚩 **THIS CLOSES §12.55.** That entry has stood since 2026-10-03 recording
       that `audit_log` existed and NOTHING wrote to it; 2026-10-13 closed the
       learning-object half and the note in this module said so explicitly —
       *courses still do not write, and the asymmetry is deliberate rather than
       overlooked*. It is no longer either: a course's log is now its own history
       rather than a reconstruction of one.

       🚩 `course.content_changed` IS THE COURSE'S `object.resources_changed` —
       the list-shaped field that changes by gaining and losing ROWS, where the
       summary says which. For a course that list is the OUTLINE, which is also
       what `GLB-45` counts for its publish summary, so the two read the same
       delta rather than each deriving one. */
    'course.created':            { label: 'Course created', family: 'version', bucket: 'course' },
    'course.draft_saved':        { label: 'Saved as draft', family: 'setting', bucket: 'course' },
    'course.restored':           { label: 'Restored an earlier version', family: 'version', bucket: 'course' },
    'course.unarchived':         { label: 'Changed status', family: 'status', bucket: 'course', pill: { label: 'Unpublished', tone: 'neutral' } },
    'course.cloned':             { label: 'Cloned', family: 'version', bucket: 'course' },
    'course.moved':              { label: 'Moved', family: 'setting', bucket: 'course' },
    'course.content_changed':    { label: 'Course content updated', family: 'setting', bucket: 'course' },

    /* ---- Learning objects (2026-10-13) ----------------------------------
       Owner call: *"add an audit log here in the menu and build that panel, it
       will have all the changes that this LO has gone through, including version
       upgrades, field changes, settings changes"*.

       🚩 **ONE ENTRY PER SAVE, NOT ONE PER FIELD** (*"if multiple changes
       happened during a publish, summarize them into 1 text instead creating 1
       item for each change"*). A publish that moved five settings is one act by
       one person at one moment, and splitting it into five rows makes the log
       longer precisely where it is least readable — an auditor scanning for
       *when did the file change* would meet five identical timestamps and have
       to reassemble the event themselves. The fields go in `summary`.

       The buckets are an OBJECT's: what the record IS (`object`) versus where it
       is used (`usage`). `course`/`learners` are a course's split and would be
       two chips naming things a learning object does not have. */
    'object.created':            { label: 'Object created', family: 'version', bucket: 'object' },
    'object.version_created':    { label: 'New version created', family: 'version', bucket: 'object' },
    'object.published':          { label: 'Published changes', family: 'status', bucket: 'object', pill: { label: 'Published', tone: 'success' } },
    'object.draft_saved':        { label: 'Saved as draft', family: 'setting', bucket: 'object' },
    'object.changes_discarded':  { label: 'Unpublished changes discarded', family: 'setting', bucket: 'object' },
    'object.unpublished':        { label: 'Changed status', family: 'status', bucket: 'object', pill: { label: 'Unpublished', tone: 'neutral' } },
    'object.archived':           { label: 'Changed status', family: 'status', bucket: 'object', pill: { label: 'Archived', tone: 'neutral' } },
    /* ---- The rest of the object vocabulary (owner list, 2026-10-21) -----
       *Create · Edit/Save · Publish/Unpublish/Archive/Clone/Move To ·
       Unarchive · New Version Created · Restore · Resources added, removed or
       replaced · Bulk actions.*

       🚩 **A BULK ACTION IS NOT ITS OWN EVENT KEY.** Publishing forty objects
       from the bulk bar is forty publishes, and an auditor opening ONE of them
       wants to read *Published changes* under the same label as every other
       publish — a separate `object.bulk_published` would hide half the publishes
       from anyone filtering for them, and a reader of one record's log does not
       care how many others moved with it. What they DO care about is that nobody
       sat and did this deliberately to their record, so the fact rides in the
       SUMMARY (*"as part of a bulk action on 40 objects"*) where it qualifies
       the event instead of replacing it.

       🚩 **UNARCHIVE IS `Changed status` WITH A PILL**, like publish and
       unpublish, because it IS one: the three are one event with three
       destinations, and a reader scanning the column wants them to line up
       rather than be three sentences starting with three different words. The
       pill says Unpublished because that is where a restore lands — never back
       to whatever it was before. */
    'object.restored':           { label: 'Restored an earlier version', family: 'version', bucket: 'object' },
    'object.unarchived':         { label: 'Changed status', family: 'status', bucket: 'object', pill: { label: 'Unpublished', tone: 'neutral' } },
    'object.cloned':             { label: 'Cloned', family: 'version', bucket: 'object' },
    'object.moved':              { label: 'Moved', family: 'setting', bucket: 'object' },
    /* 🚩 ONE KEY FOR ADDED, REMOVED AND REPLACED. A resource list changes by
       gaining and losing rows and the SUMMARY says which — the same reading
       `GLB-45`'s publish dialog takes of the same field, and three keys would be
       three filters over one idea. */
    'object.resources_changed':  { label: 'Resources updated', family: 'setting', bucket: 'object' },
    /* Usage, not the record: these are about the COURSES that hold it. */
    'object.frozen_in_courses':  { label: 'Kept at the previous version in courses', family: 'setting', bucket: 'usage' },
    'object.added_to_course':    { label: 'Added to a course', family: 'people', bucket: 'usage' },

    /* ---- Assessments (2026-11-04) ---------------------------------------
       Owner call: *"options for assessments should be same like other video
       audio type LOs"* — said of `OBJ-01`'s row kebab in a merged space, where
       an assessment had one item (*Edit*) beside an object's nine. Copy link
       and Audit log are two of the items that came with that, and an audit log
       is nothing without a vocabulary to print.

       🚩 THE KEYS MIRROR `object.*` DELIBERATELY, the same rule the course set
       above was written to: an assessment goes through the same acts a learning
       object does — create, save, publish, archive, unarchive, clone, move —
       and a reader moving between the two panels should meet the same words for
       the same thing. The LABELS are identical for that reason; only the key's
       prefix says which entity it is about.

       🚩 THE SET MIRRORS THE OBJECT'S COMPLETELY AS OF 2026-11-12, including
       the one key that could not before. This note used to say
       `assessment.unarchived` PILLS AS *Draft* rather than *Unpublished* —
       the one place the two sets diverged, because an assessment had three
       statuses and no `unpublished` for an unarchive to land on, and the pill's
       job is to say where the record actually ended up. The owner's lifecycle
       call gave the entity the object's fourth status (§12.224), so the pill
       says *Unpublished* here exactly as it does there, and
       `assessment.unpublished` joins it as a key that had nothing to describe
       until there was a verb that wrote it.

       🚩 `assessment.attempt_locked` ALREADY EXISTED above, in the course set,
       and stays there: it is an event about a LEARNER's attempt inside a course,
       not a change to the assessment record, and moving it would take it out of
       the panel that shows it. */
    'assessment.created':        { label: 'Assessment created', family: 'version', bucket: 'assessment' },
    'assessment.version_created':{ label: 'New version created', family: 'version', bucket: 'assessment' },
    'assessment.published':      { label: 'Published changes', family: 'status', bucket: 'assessment', pill: { label: 'Published', tone: 'success' } },
    'assessment.draft_saved':    { label: 'Saved as draft', family: 'setting', bucket: 'assessment' },
    'assessment.changes_discarded': { label: 'Unpublished changes discarded', family: 'setting', bucket: 'assessment' },
    'assessment.archived':       { label: 'Changed status', family: 'status', bucket: 'assessment', pill: { label: 'Archived', tone: 'neutral' } },
    'assessment.unpublished':    { label: 'Changed status', family: 'status', bucket: 'assessment', pill: { label: 'Unpublished', tone: 'neutral' } },
    'assessment.unarchived':     { label: 'Changed status', family: 'status', bucket: 'assessment', pill: { label: 'Unpublished', tone: 'neutral' } },
    'assessment.cloned':         { label: 'Cloned', family: 'version', bucket: 'assessment' },
    'assessment.moved':          { label: 'Moved', family: 'setting', bucket: 'assessment' },
    'assessment.questions_changed': { label: 'Questions updated', family: 'setting', bucket: 'assessment' },
    /* Usage, not the record: what this assessment GATES. */
    'assessment.added_to_course':{ label: 'Added to a course', family: 'people', bucket: 'usage' },

    /* ---- ILT EVENTS (2026-11-12) ------------------------------------------
       Owner call: *"implement same actions and functionalities like Learning
       object and Assessments table for ILT as well"*. `GLB-52`'s kebab offers
       *Audit log* on an event row, and until today there was no `ilt.*` key in
       this map at all — the panel would have opened on an empty list and called
       it history, which is the defect §12.55 records about the log as a whole.

       🚩 THE KEYS MIRROR `object.*`, the rule the course and assessment sets
       above are both written to: an event goes through the same acts — create,
       publish, unpublish, archive, unarchive, clone, move, delete — and an
       admin moving between the three panels should meet the same words for the
       same thing. Only the prefix says which entity it is about.

       🚩 NO `ilt.version_created` AND NO `ilt.changes_discarded`. An event has
       no version history and no unpublished-changes baseline (`GLB-45` needs a
       published snapshot to diff against, and §12.88 records that an event has
       nowhere to keep one). A key with nothing that writes it is a row that can
       never appear, and three of those would make the ILT panel look like it is
       missing entries rather than like the record has none.

       🚩 `ilt.deleted` EXISTS AND THE OTHER TWO SETS HAVE NO EQUIVALENT, which
       is not an oversight either way. A deleted object or assessment is
       tombstoned and its log is unreachable — there is no row left to open it
       from. An event's delete is gated on having NO sessions (B6.9), so the act
       is worth recording for the ones that get through, and `GLB-29`'s space
       move can still surface it from the space's own history. */
    'ilt.created':      { label: 'Event created', family: 'version', bucket: 'ilt' },
    'ilt.published':    { label: 'Published changes', family: 'status', bucket: 'ilt', pill: { label: 'Published', tone: 'success' } },
    'ilt.draft_saved':  { label: 'Saved as draft', family: 'setting', bucket: 'ilt' },
    'ilt.archived':     { label: 'Changed status', family: 'status', bucket: 'ilt', pill: { label: 'Archived', tone: 'neutral' } },
    'ilt.unpublished':  { label: 'Changed status', family: 'status', bucket: 'ilt', pill: { label: 'Unpublished', tone: 'neutral' } },
    'ilt.unarchived':   { label: 'Changed status', family: 'status', bucket: 'ilt', pill: { label: 'Unpublished', tone: 'neutral' } },
    'ilt.cloned':       { label: 'Cloned', family: 'version', bucket: 'ilt' },
    'ilt.moved':        { label: 'Moved', family: 'setting', bucket: 'ilt' },
    'ilt.deleted':      { label: 'Event deleted', family: 'status', bucket: 'ilt' },
    /* THE FIGMA SHAPES (owner call 2026-12-02, `[Figma qQgKJmYhSgDt0UUZdRoMWW
       870-36856]` *Audit History - ILT*): one entry per save, its changes
       grouped by SESSION under *View details*. Sentence case per SDS; the
       frame's Title Case (*Made Changes*) is the frame's. */
    'ilt.edited':             { label: 'Made changes', family: 'setting', bucket: 'ilt' },
    'ilt.sessions_published': { label: 'Made changes and published sessions', family: 'status', bucket: 'ilt' },
    'ilt.event_published':    { label: 'Published event', family: 'status', bucket: 'ilt' },
    'ilt.status_changed':     { label: 'Changed status', family: 'status', bucket: 'ilt' },
    /* A session cancelled or reinstated — its own status, one level down. The
       summary names the session (*Cancelled session "…"*). */
    'ilt.session_status':     { label: 'Changed session status', family: 'status', bucket: 'ilt' },
    /* Usage, not the record: the batches under this offering. (The courses
       that place it were here too, until 2026-12-01.) */
    'ilt.session_added':  { label: 'Session added', family: 'people', bucket: 'usage' },
    /* `ilt.added_to_course` REMOVED (owner call 2026-12-01: an ILT's log holds
       only edits and status changes to the ILT, no course links). */
    /* 🚩 THE REST OF THE BATCH STRUCTURE (2026-11-27, owner call: *"seed some
       good data in this ILTs audit log where some sessions are added/removed,
       slots are added/removed"*). `session_added` had no opposite and the
       slot level (B6.4) had no keys at all, so a batch that was scrapped or a
       sitting that was folded into another left no trace. Same bucket as
       `session_added` — the batches are where the event is used. A removal
       wears the bell (`status`), because people may have been registered on
       what went; a slot change is an edit (`setting`, the pencil). */
    'ilt.session_removed':{ label: 'Session removed', family: 'status', bucket: 'usage' },
    'ilt.slot_added':     { label: 'Time slot added', family: 'setting', bucket: 'usage' },
    'ilt.slot_removed':   { label: 'Time slot removed', family: 'setting', bucket: 'usage' },
  };

  const metaOf = action => META[action] || { label: action, family: 'system', bucket: 'course' };

  /* =========================================================================
     VERSIONS, FOLDED INTO THE TIMELINE (owner call 2026-10-21)
     -------------------------------------------------------------------------
     The host hands over its version list and the two ways to act on one; this
     decides which rows carry a kebab and builds rows for the versions that no
     entry already accounts for. The host keeps the STORE — only it knows where
     the record lives — exactly the split `DOM-115` kept.
     ===================================================================== */

  /**
   * The version an entry produced, or null.
   *
   * 🚩 PARSED FROM `after` AS WELL AS READ FROM `versionNo`, because the writers
   * that already exist say it the first way: `logSave` in `OBJ-02` puts the pair
   * in the old→new chips (`v2` → `v3`) because that is what those chips are for,
   * and asking every one of them to also set a new field would be a migration
   * for a fact already in the row. A new writer should set `versionNo`; both are
   * understood, and that is deliberate rather than lax.
   */
  /**
   * Does this entry report a version going UP?
   *
   * 🚩 READ OFF THE ENTRY, NOT OFF ITS FAMILY (owner call 2026-10-22). A
   * version move can arrive on more than one action — `object.version_created`
   * makes one, and an `object.published` that carries `v1 → v2` IS the entry
   * that made it (see the kebab's note) — so keying the glyph on `family`
   * would mark some upgrades and miss others. The pair itself is the fact.
   *
   * Both sides must be versions and the number must have RISEN. `before`/
   * `after` are a generic pair in this log — `draft → published`,
   * `completed:14 → reset:14` — and a restore writes a move that goes nowhere
   * interesting; an arrow pointing up over either would be the rail lying
   * about what happened.
   */
  const V_RE = /^v\.?(\d+)$/i;
  function isUpgrade(r) {
    const a = V_RE.exec(String(r.before || ''));
    const b = V_RE.exec(String(r.after || ''));
    return !!(a && b && Number(b[1]) > Number(a[1]));
  }

  /* =========================================================================
     THE LOG STARTS AT THE FIRST PUBLISH (owner call 2026-10-22: *"logs are
     created only on first publish, draft state creation or edits are not
     recorded in audit log"*).
     -------------------------------------------------------------------------
     An audit log answers *what did learners get, and who decided it*. Nothing
     before the first publish is any of that: a draft is a thing that does not
     exist for learners yet, so creating one, saving it four times and
     discarding half of it are moves inside somebody's workspace rather than
     events in a record's life. Logging them made the first screenful of every
     object's log a list of its own gestation, with the one line that mattered
     — *this went live* — at the bottom.

     🚩 ONE GATE, NOT EIGHTEEN WRITERS. `append()` refuses these and
     `forEntity()` hides the ones already written or seeded, so the rule holds
     for the eighteen existing call sites, for the seeds, for anything in
     `localStorage` from before today, and for the next writer somebody adds
     without reading this. 🚩 It is a DISPLAY-AND-WRITE rule, not a deletion:
     nothing in the store is removed, because this module does not remove.

     🚩 WHAT A DISCARDED OR DRAFT-SAVED CHANGE LOSES IS NOTHING, because the
     publish that eventually releases it carries the whole set in `details` —
     the diff is against the last PUBLISHED version (`GLB-45`), not against the
     last save, so a field edited across four drafts appears once, in the entry
     that put it in front of a learner.
     ===================================================================== */
  const NOT_LOGGED = new Set([
    'object.created',   'course.created',   'assessment.created',
    'object.draft_saved', 'course.draft_saved', 'assessment.draft_saved',
    'object.changes_discarded', 'course.changes_discarded', 'assessment.changes_discarded',
    'course.item_changes_discarded',
    /* A resource edit is held back with everything else until a publish
       releases it, so it is a draft edit by the rule above. */
    'object.resources_changed',
    /* 🚩 AN ILT LOGS ONLY PUBLISHES AND STATUS CHANGES (owner call 2026-12-02:
       *"audit log is recorded only on publishing of sessions after changes or
       changing statuses"*). Adding or removing a session or a time slot, an
       edit, a clone, a move and the creation are all draft work until a
       publish carries them; the publish entry lists them in its details
       (*Time slot added*, *Time slots*), grouped by session. */
    'ilt.created', 'ilt.cloned', 'ilt.moved', 'ilt.edited',
    'ilt.session_added', 'ilt.session_removed', 'ilt.slot_added', 'ilt.slot_removed',
  ]);
  const logged = r => !!r && !NOT_LOGGED.has(r.action);

  /* =========================================================================
     FOUR SHAPES, ONE LINE EACH (owner call 2026-10-22)
     -------------------------------------------------------------------------
       first publish      file glyph   · Version published — v1
       edits published    pencil       · Changes published to v1
       status change      pencil       · Status changed — v1
       version upgrade    green arrow  · Version upgraded with changes — v1 → v2

     🚩 ONE LINE, NOT TWO. Every entry used to print its action's LABEL
     (*Published changes*) and then its own `summary` (*Published v2 as "Cash
     Handling SOP"*), which is the same fact told twice in two registers — and
     the version, the thing that distinguishes these four shapes from each
     other, was in neither: it was a chip on a third row. The headline carries
     it, so the shapes are told apart by reading one line.

     🚩 THE VERSION IS `atVersion`, WHICH IS NOT `versionNo`. `versionOfEntry`
     reads `versionNo`/`after` to decide which row CLAIMS a version and
     therefore carries the Preview/Restore kebab; `atVersion` only says which
     version this happened *at*. A status change at v1 must print *— v1* and
     must NOT grow a second Restore menu for a version it did not make.
     ===================================================================== */
  const PUBLISH_RE = /\.published$/;
  const V_NUM = v => { const m = V_RE.exec(String(v || '')); return m ? Number(m[1]) : null; };

  /** Which of the four shapes this entry is, or null for everything else. */
  function shapeOf(r) {
    if (!PUBLISH_RE.test(String(r.action || ''))) {
      return isStatusPair(r) ? 'status' : null;
    }
    if (isUpgrade(r)) { return 'upgrade'; }
    /* A publish that names a version and has nothing before it IS the first
       one — the entry that made v1. A publish with no version at all is a
       later release inside the version it is already on. */
    return V_NUM(r.after) === 1 && r.before == null ? 'first' : 'changes';
  }

  /** The version this entry happened at, for the headline only. */
  function atVersion(r) {
    if (r.atVersion != null) { return Number(r.atVersion); }
    return V_NUM(r.after) || V_NUM(r.before);
  }

  function headline(r, m) {
    const v = atVersion(r);
    const vt = v == null ? '' : `v${v}`;
    switch (shapeOf(r)) {
      case 'first':    return `Version published${vt ? ` — ${vt}` : ''}`;
      case 'upgrade':  return `Version upgraded with changes — ${esc(r.before)} → ${esc(r.after)}`;
      case 'changes':  return `Changes published${vt ? ` to ${vt}` : ''}`;
      case 'status':   return `Status changed${vt ? ` — ${vt}` : ''}`;
      default:         return esc(m.label);
    }
  }

  /* A `before`/`after` pair that is two STATUSES rather than two versions —
     `draft → published`, `published → archived`. Drawn as the product's own
     status badges, not as this panel's red/green chips: the record's status
     has a badge on `CRS-01`'s Status column and on `OBJ-01`'s, and a log that
     renders *Archived* in a third shape is a third vocabulary for one fact. */
  const STATUSES = { draft: 'Draft', published: 'Published', unpublished: 'Unpublished', archived: 'Archived',
    /* ILT session states (2026-12-02), in `DOM-145`'s tones. */
    scheduled: 'Scheduled', cancelled: 'Cancelled', progress: 'In progress', completed: 'Completed' };
  const STATUS_TONE = { draft: 'neutral', published: 'success', unpublished: 'neutral', archived: 'warning',
    scheduled: 'info', cancelled: 'neutral', progress: 'warning', completed: 'success' };
  const isStatusPair = r => !!(STATUSES[String(r.before || '').toLowerCase()]
                            && STATUSES[String(r.after || '').toLowerCase()]);

  const statusBadge = key => {
    const k = String(key || '').toLowerCase();
    return `<span class="course-table__status" data-tone="${STATUS_TONE[k] || 'neutral'}">${esc(STATUSES[k] || key)}</span>`;
  };

  /**
   * The rail's family for ONE entry, which is not always its action's family.
   *
   * 🚩 TWO OVERRIDES, BOTH ABOUT THE VERSION (owner calls 2026-10-22).
   *
   *   1. An UPGRADE wins outright — the green node and the up arrow. See
   *      `isUpgrade`.
   *   2. A PUBLISH THAT MOVED NO VERSION reads as an EDIT, not as a status
   *      event (*"use edit icon for these minor change publish logs in normal
   *      white, no highlight. only highlight the version upgrades in green
   *      with up arrow"*). It was wearing the `status` family's amber bell,
   *      which is the same mark `Unpublished` and `Archived` wear — so a
   *      routine in-place correction was drawn at the weight of a record being
   *      taken down, and sat louder in the rail than the upgrade beside it.
   *      Mapped to `setting`, which carries both halves of the call in one
   *      change: the pencil, and no node rule of its own, so it falls through
   *      to the plain white base.
   *
   * 🚩 ONLY PUBLISHES. `object.unpublished` and `*.archived` keep the bell —
   * those are not edits, they change whether learners can reach the record at
   * all, and *highlight only upgrades* was said about the publish rows.
   */
  function nodeFamily(r, m) {
    switch (shapeOf(r)) {
      case 'upgrade': return 'upgrade';   // green ring, up arrow
      case 'first':   return 'version';   // the document mark — the record begins
      case 'changes':                     // an edit, in the plain white node
      case 'status':  return 'setting';
      default:        return m.family;
    }
  }

  function versionOfEntry(r) {
    if (r.versionNo != null) { return Number(r.versionNo); }
    const m = /^v\.?(\d+)$/i.exec(String(r.after || ''));
    return m ? Number(m[1]) : null;
  }

  /** Newest first, whatever order the host keeps them in. */
  const sortedVersions = () => (view.versions || []).slice().sort((a, b) => b.no - a.no);

  /**
   * The entries to draw: the host's, plus a row for every version none of them
   * claims.
   *
   * 🚩 A DERIVED VERSION ROW IS MARKED `derived`, like every other reconstructed
   * row in this panel — it was not recorded when it happened, it was read back
   * off the record afterwards, and the panel already has a word for that. A
   * seeded object's whole history is derived, in which case nothing is marked
   * (see `noteHtml`); one derived row among appended ones is marked, which is
   * the only moment the distinction tells a reader anything.
   */
  function merged() {
    const entries = (view.entries || []).slice();
    if (!view.versions || !view.versions.length) { return entries; }
    const claimed = new Set();
    entries.forEach(r => {
      const no = versionOfEntry(r);
      if (no != null) { claimed.add(no); }
    });
    sortedVersions().forEach(v => {
      if (claimed.has(v.no)) { return; }
      entries.push({
        entityType: view.entityType, entityId: view.entityId,
        action: view.versionAction || 'object.version_created',
        at: v.at,
        actor: v.by || null,
        versionNo: v.no,
        /* The host's own sentence where it has one. `DOM-115` derived a summary
           when it did not; that derivation is NOT ported, because this panel has
           something better beside it — the appended entries — and inventing
           *Saved. No change detail was recorded* for a row sitting under a real
           one would be the reconstruction arguing with the record. */
        summary: v.summary || null,
        derived: true,
      });
    });
    return entries.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  }

  /**
   * What a version row's kebab would hold — asked by the RENDERER and by the
   * click, so a kebab is only drawn where it has something to open.
   *
   * `DOM-115` learned this the hard way (owner-reported 2026-09-21: *"nothing
   * happens on clicking this, the menu does not show up"*): both items are
   * conditional — Preview needs a `previewHref`, Restore is absent on the LATEST
   * version because restoring the version you are on is a no-op dressed as an
   * action — and on an object's latest row that left a button that was handled,
   * guarded, and did nothing, which reads as broken rather than as empty.
   */
  function versionMenu(no) {
    if (no == null) { return []; }
    const latest = sortedVersions()[0];
    const items = [];
    /* 🚩 TWO WAYS TO PREVIEW, BECAUSE THE TWO ENTITIES PREVIEW DIFFERENTLY
       (owner call 2026-10-21: *"it should have the preview option"*).
       -----------------------------------------------------------------------
       A COURSE has a learner-facing page and a version is an address on it
       (`course-preview.html?id=…&v=N`), so `previewHref` returns a URL and the
       panel opens a tab. A LEARNING OBJECT has no such page — `OBJ-06` is a
       PANEL on the listing, not a route — so there is no href to return and the
       host does the opening itself through `onPreview`.
       Both, rather than forcing one shape: making the course host open its own
       tab would move `noopener` and the comparison argument out of this module
       into two call sites, and making the object host invent a URL would mean
       inventing a page. */
    if (view.previewHref || view.onPreview) { items.push(['preview', `Preview v.${no}`, ICON_EYE]); }
    if (view.onRestore && !(latest && latest.no === no)) {
      items.push(['restore', `Restore v.${no}`, ICON_RESTORE]);
    }
    return items;
  }

  /* Which events are worth marking as consequential. Not styling for its own
     sake: these are the three an auditor scans for, because each changed what a
     learner is required to do rather than what an admin sees. */
  const NOTABLE = new Set([
    'enrollment.recompletion_applied',
    'skill.verified_written',
    'setting.override',
  ]);

  /* 🚩 TWO BUCKETS, NOT SIX. The owner's own split — *changes made to the course*
     and *assigned to employees* — is the one an admin arrives with, and a chip
     row that mirrors the `META` families would be eight chips answering a
     question nobody asked. */
  const COURSE_BUCKETS = [
    { key: 'course',   label: 'Course changes' },
    { key: 'learners', label: 'Learners' },
  ];
  /* An OBJECT's split (2026-10-13): what the record is, and where it is used.
     Passed by the caller rather than derived from the entries, because a chip
     row that appears only once an event of that kind exists is a filter that
     changes shape as the log grows. */
  const OBJECT_BUCKETS = [
    { key: 'object', label: 'Object changes' },
    { key: 'usage',  label: 'Usage' },
  ];
  /* An ASSESSMENT's split (2026-11-04) — the object's, one entity over. Same
     two questions: what the record is, and where it is used. */
  const ASSESSMENT_BUCKETS = [
    { key: 'assessment', label: 'Assessment changes' },
    { key: 'usage',      label: 'Usage' },
  ];
  /* An ILT EVENT's split (2026-11-12) — the object's again. The second half is
     not theoretical here: an event's batches and the courses that place it are
     exactly the *where is this used* question, and both write into it. */
  /* One bucket since 2026-12-02: *Usage* held session and slot adds and
     removes, which are no longer logged on their own (see `NOT_LOGGED`). */
  const ILT_BUCKETS = [
    { key: 'ilt',   label: 'Event changes' },
  ];
  /* What the open panel is filtering by. Set from `open()`. */
  let buckets = COURSE_BUCKETS;

  let mounted = false;
  let open_ = false;
  /* The open panel's state, so a chip or a keystroke re-renders the list without
     the caller having to hand the entries back. */
  let view = { entries: [], bucket: 'all', q: '',
               versions: null, previewHref: null, onPreview: null, onRestore: null,
               versionAction: null, entityType: null, entityId: null };

  /* =========================================================================
     THE LOG IS WRITABLE NOW — seed + appended, the shape every other store here
     uses (2026-10-13).
     -------------------------------------------------------------------------
     🚩 This closes the live half of §12.55, which recorded that the table
     existed and **nothing wrote to it**: every publish and override in the
     preview happened without an entry, so the panel showed the seed and called
     it history. An audit log that cannot see what you just did is a demo of an
     audit log. Saving a learning object now appends.

     APPEND-ONLY IN FACT, not just in the footer's promise. There is no `update`
     and no `remove`, the array is only ever pushed to, and `reset()` exists for
     the preview's own data-clearing and nothing else. The panel's footer says
     entries are never removed; this is the half that makes that true.

     🚩 COURSES STILL DO NOT WRITE. `CRS-03` appends nothing, so a course's log is
     the seed exactly as before — §12.55 stays open for that half, and the
     asymmetry is deliberate rather than overlooked: the owner's call was about
     learning objects, and wiring course publishes is the same mechanism applied
     to a different save path. */
  const WKEY = 'lms.audit.v1';
  let written = null;

  function readWritten() {
    if (written) { return written; }
    try {
      const raw = localStorage.getItem(WKEY);
      written = raw ? JSON.parse(raw) : [];
    } catch (e) {
      /* Private browsing or a full quota. The log still works for the session —
         it just cannot outlive the page, which beats failing to open. */
      written = [];
    }
    return written;
  }

  function flush() {
    try { localStorage.setItem(WKEY, JSON.stringify(written || [])); } catch (e) { /* see above */ }
  }

  /**
   * Append one entry. Returns it, so a caller can log and report in one line.
   *
   * @param e.entityType · e.entityId   what it is about
   * @param e.action                    a `META` key
   * @param e.summary   the ONE line that stands in for several field changes —
   *                    see the note on the object vocabulary for why a publish
   *                    is one entry rather than one per field
   * @param e.before · e.after          the old→new chips, for a single-value change
   */
  function append(e) {
    if (!e || !e.entityType || !e.entityId || !e.action) { return null; }
    /* 🚩 THE DRAFT-STATE GATE — see `NOT_LOGGED`. Refused here rather than at
       each of the eighteen call sites, so the rule cannot be missed by the
       next writer. Returns null like every other refusal; no caller reads the
       value, and the ones that do would be asking *did this get logged*,
       which null answers correctly. */
    if (!logged(e)) { return null; }
    readWritten();
    const row = Object.assign({
      /* 🚩 No auth model in the preview, so every entry is the same person — the
         same hard-coding `CRS-03`'s versions and `restoreObjectVersion` carry.
         §12.36. In production this is the acting user. */
      actor: { name: 'Maya Rao', imageUrl: 'https://i.pravatar.cc/48?img=45' },
      at: new Date().toISOString().slice(0, 16),
    }, e);
    /* 🚩 A TIE-BREAKER, because `at` IS ONLY PRECISE TO THE MINUTE and the log
       is now written in BURSTS (2026-10-21).
       -----------------------------------------------------------------------
       `at` is `toISOString().slice(0, 16)` — the shape the seed uses, chosen
       when nothing wrote at all and two entries could not share a timestamp.
       They share one constantly now: publishing a course writes its publish
       entry while `commitPendingObjects` writes one per object, a bulk archive
       writes twelve, and a clone writes two. `forEntity` sorts newest-first on
       the string, which is a TIE for all of them — and a stable sort then keeps
       insertion order, so a burst renders oldest-first inside a list that is
       otherwise newest-first. The reader meets a publish above the save that
       preceded it and a clone's two halves in the wrong order.
       A counter, not a finer timestamp: the DISPLAY is to the minute (`parts()`
       prints `09:05`), so seconds would be precision the panel then hides, and
       this says exactly what it is — the order they were written in. */
    row.seq = (written.length ? (written[written.length - 1].seq || 0) : 0) + 1;
    written.push(row);
    flush();
    return row;
  }

  /** The preview's data-clearing only. NOT an admin action — see the header. */
  function resetWritten() { written = []; flush(); }

  function forEntity(type, id) {
    return (window.LMS_AUDIT_LOG || []).concat(readWritten())
      /* 🚩 THE DRAFT-STATE GATE, applied on the way OUT as well as on the way
         in — see `NOT_LOGGED`. `append()` stops new ones; this hides the ones
         already in `localStorage` from before the rule and any the seeds
         derive. */
      .filter(logged)
      .filter(r => r.entityType === type && r.entityId === id)
      .slice()
      /* Newest first. Appended entries carry a full ISO minute and the seed's
         carry the same shape, so one string compare orders both — with `seq`
         breaking the ties that minute-precision creates on every burst. A seeded
         row has no `seq` and sorts as 0, which puts it under anything written in
         the same minute: correct, since the seed is always the older history. */
      .sort((a, b) => String(b.at).localeCompare(String(a.at))
                   || ((b.seq || 0) - (a.seq || 0)));
  }

  function mount() {
    if (mounted) { return; }
    mounted = true;
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="csp-backdrop" id="alBackdrop"></div>
      <aside class="overlay-panel lo-panel al-panel" id="alPanel" aria-label="Audit log" aria-hidden="true">
        ${/* 🚩 ONE LINE, NO SUB-LINE (owner call 2026-10-27: *"header of this
             panel should be 'Audit Log - LO Name', remove subtext and keep the
             height of panel header 56px"*).
             -----------------------------------------------------------------
             The head was `.cb-mat__id` — a title over a `.cb-mat__meta` line —
             which is `GLB-29`'s shape for a PREVIEW, where the type, version
             and duration are facts about the thing being looked at. Here they
             were not: the panel is a history, the version printed on the
             sub-line was whatever the record stands at NOW, and the timeline
             below already prints a version against every row that moved it.
             So the sub-line was a fact restated worse, and dropping it is what
             makes the 56px exact — `.lo-panel__head` has been `min-height: 56px`
             since 2026-10-04, and a two-line stack is what pushed past it. */''}
        <div class="lo-panel__head">
          <h2 class="lo-panel__title" id="alTitle">—</h2>
          <button class="sds-btn-icon" type="button" id="alClose" aria-label="Close" data-tooltip="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        </div>
        <div class="al-tools">
          <div class="al-search">
            ${IC_SEARCH}
            <input class="al-search__input" id="alSearch" type="search" autocomplete="off"
                   placeholder="Search this log" aria-label="Search this log">
          </div>
          <div class="al-chips" id="alChips"></div>
        </div>
        <div class="lo-panel__body lo-panel__body--scroll" id="alBody"></div>
        ${/* 🚩 THE IMMUTABILITY FOOTER IS GONE (owner call 2026-10-22: *"remove
             this text"*). It read *This log cannot be edited or cleared.
             Entries are appended and never removed.* and was added on
             2026-10-03 to state the one way this panel differs from the
             version-history panel it resembles. That argument expired when the
             two were MERGED on 2026-10-21: there is no second panel left to be
             mistaken for, the only controls in here are Preview and Restore —
             neither of which edits a row — and a standing banner saying what
             the surface will not do is a caveat about an absence. The RULE is
             unchanged and still enforced where it lives (`append()` only ever
             appends; `audit_log` is immutable by `LMS Data/schema.sql` and
             master §7.4); it is simply no longer narrated. */''}
      </aside>`;
    while (wrap.firstElementChild) { document.body.appendChild(wrap.firstElementChild); }
    $('alClose').addEventListener('click', close);
    $('alBackdrop').addEventListener('click', close);
    $('alSearch').addEventListener('input', e => { view.q = e.target.value; paint(); });
    $('alChips').addEventListener('click', e => {
      const chip = e.target.closest('[data-al-bucket]');
      if (!chip) { return; }
      view.bucket = chip.dataset.alBucket;
      paint();
    });
    /* One handler for every *show more* on the page, bound once — the entries are
       rebuilt on every filter keystroke and a listener per row would leak one
       per render. */
    $('alBody').addEventListener('click', e => {
      /* ▸ View details. Toggled on the trigger's own `aria-expanded`, which is
         both the state a screen reader reads and the hook the caret rotates
         off — one source, so the arrow cannot point the wrong way. */
      const det = e.target.closest('[data-al-details]');
      if (det) {
        const open = det.getAttribute('aria-expanded') === 'true';
        det.setAttribute('aria-expanded', String(!open));
        det.textContent = open ? 'View details' : 'Hide details';
        const box = det.parentElement && det.parentElement.querySelector('.al-details__list');
        if (box) {
          box.classList.toggle('is-hidden', open);
          /* Measured only once visible — a hidden value has no width to clip. */
          if (!open && window.LMSTooltip && LMSTooltip.markTruncated) {
            LMSTooltip.markTruncated(box, '.al-detail__from, .al-detail__to');
          }
        }
        return;
      }

      const more = e.target.closest('[data-al-more]');
      if (more) {
        const box = more.closest('.al-entry__comment, .al-entry__people');
        if (box) { box.classList.toggle('is-open'); more.textContent = box.classList.contains('is-open') ? 'Show less' : 'Show more'; }
        return;
      }

      /* ---- the version row's kebab (2026-10-21) --------------------------
         Built on OPEN rather than rendered into every row, because both items
         are conditional and an empty menu must not open at all — `DOM-115`'s
         rule, ported with its reason. */
      const mk = e.target.closest('[data-al-menu]');
      if (mk) {
        e.stopPropagation();
        const already = mk.getAttribute('aria-expanded') === 'true';
        closeRowMenus();
        if (already) { return; }
        const no = Number(mk.dataset.alMenu);
        const items = versionMenu(no);
        if (!items.length) { return; }
        const menu = document.createElement('div');
        menu.className = 'row-actions__menu';
        menu.setAttribute('role', 'menu');
        /* Icons, because two items that read as a wall of text are two items you
           have to finish reading to tell apart. */
        menu.innerHTML = items.map(([k, label, icon]) =>
          `<button class="row-actions__menu-item row-actions__menu-item--icon" role="menuitem"
                   data-al-${k}="${no}"><span class="row-actions__menu-icon">${icon}</span>${label}</button>`).join('');
        mk.parentElement.appendChild(menu);
        mk.setAttribute('aria-expanded', 'true');
        return;
      }

      const pv = e.target.closest('[data-al-preview]');
      if (pv) {
        closeRowMenus();
        const no = Number(pv.dataset.alPreview);
        if (view.onPreview) {
          /* The host opens its own surface. It decides what happens to THIS
             panel — `OBJ-01` closes it, because `OBJ-06` is an overlay of the
             same kind and stacking two of them is the z-index fight §16 keeps
             warning about. */
          view.onPreview(no);
          return;
        }
        const href = view.previewHref && view.previewHref(no);
        /* A NEW TAB, so the old version sits beside the current one rather than
           replacing it — comparing is the reason to open a version at all, and
           this panel is over the page you would be comparing against. */
        if (href) { window.open(href, '_blank', 'noopener'); }
        return;
      }

      const rs = e.target.closest('[data-al-restore]');
      if (rs && view.onRestore) {
        closeRowMenus();
        /* 🚩 THE HOST WRITES AND THE HOST ANSWERS. It returns the new version
           list, so the panel repaints from what was actually written rather than
           from what it assumed would be; returning nothing means the host
           declined — a confirm dismissed, a record gone — and the panel is left
           exactly as it was rather than guessing.
           🚩 The entries are re-read too, because a restore APPENDS to this log:
           the row for it exists by the time this returns, and repainting only
           the versions would show the new version with no record of where it
           came from. */
        const next = view.onRestore(Number(rs.dataset.alRestore));
        if (Array.isArray(next)) {
          view.versions = next;
          if (view.entityType && view.entityId) {
            view.entries = forEntity(view.entityType, view.entityId);
          }
          paint();
        }
        return;
      }

      /* Anywhere else inside the body dismisses an open menu. */
      closeRowMenus();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && open_) { e.stopPropagation(); close(); }
    });
  }

  function open(o) {
    mount();
    const opts = o || {};
    /* The caller's split, or a course's. Reset on every open so a panel reused
       for an object and then a course does not keep the first one's chips. */
    buckets = opts.buckets || COURSE_BUCKETS;
    /* 🚩 THE TOOLS ROW IS OPTIONAL (owner call 2026-10-13: *"remove search and
       filters from this panel"*, on an OBJECT's log).
       -----------------------------------------------------------------------
       Scoped to the caller rather than deleted, because the two logs are not the
       same size. A COURSE's runs to enrolments, assignments, re-completions and
       skill writes across hundreds of learners — which is what the search and
       the two buckets were ported for on 2026-10-03, and finding one publish in
       that is the job they do. An OBJECT's is its own save history: a handful of
       entries, all of one kind, where a filter reading *Object changes 3* beside
       *All 3* is two chips partitioning a list into itself, and a search box
       over four rows is furniture.

       🚩 So `CRS-01`, `CRS-03` and `CRS-10` are UNCHANGED and still have both.
       If they should lose them too that is one word — `tools: false` at those
       call sites — but it reverses a design the owner approved for a different
       surface, and doing it silently because an object's panel is quieter would
       be the wrong way to find that out. */
    const tools = opts.tools !== false;
    const toolsEl = document.querySelector('.al-tools');
    if (toolsEl) { toolsEl.hidden = !tools; }
    /* Reset, or a panel opened without tools keeps whatever the last one typed
       and silently filters the next log to nothing. */
    if (!tools) { $('alSearch').value = ''; }
    view = { entries: opts.entries || [], bucket: 'all', q: '',
             /* `DOM-115`'s three arguments, unchanged in meaning: the list, the
                way to look at one, and the way to bring one back. A host that
                passes none gets the panel exactly as it was. */
             versions: opts.versions || null,
             previewHref: typeof opts.previewHref === 'function' ? opts.previewHref : null,
             /* `no => void` — the host opens its own preview surface. Takes
                precedence over `previewHref`; see `versionMenu`. */
             onPreview: typeof opts.onPreview === 'function' ? opts.onPreview : null,
             onRestore: typeof opts.onRestore === 'function' ? opts.onRestore : null,
             /* Which `META` key a derived version row speaks with — an object's
                and a course's are different words for one event, and this panel
                serves both. */
             versionAction: opts.versionAction || null,
             entityType: opts.entityType || null,
             entityId: opts.entityId || null };
    /* 🚩 THE PANEL NAMES ITSELF (owner call 2026-10-27). `title` is the
       RECORD's name and always was; what changed is that *Audit log* is now
       prefixed here rather than carried by the panel's `aria-label` alone. The
       head said only *Cash Handling SOP*, which is the same words `OBJ-06`'s
       preview head and `DOM-93`'s editor head open with — three panels over one
       object, identical at the top, and nothing on screen saying which. Joined
       here rather than at four call sites so they cannot drift. */
    $('alTitle').textContent = opts.title ? `Audit log — ${opts.title}` : 'Audit log';
    $('alSearch').value = '';
    paint();
    open_ = true;
    $('alBackdrop').classList.add('is-open');
    $('alPanel').classList.add('is-open');
    $('alPanel').setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => $('alClose').focus());
  }

  /* One place, because three handlers and `close()` all need it and a menu left
     open in a panel that is then reopened is a popover with no owner. */
  function closeRowMenus() {
    const body = $('alBody');
    if (!body) { return; }
    body.querySelectorAll('.row-actions__menu').forEach(m => m.remove());
    body.querySelectorAll('[data-al-menu]').forEach(b => b.setAttribute('aria-expanded', 'false'));
  }

  function close() {
    if (!open_) { return; }
    closeRowMenus();
    open_ = false;
    $('alBackdrop').classList.remove('is-open');
    $('alPanel').classList.remove('is-open');
    $('alPanel').setAttribute('aria-hidden', 'true');
  }

  /* ---- filtering ------------------------------------------------------------
     Search runs over everything the row PRINTS — actor, label, the before and
     after, the reason, the names and the message — rather than over the raw
     record, so a search that matches nothing on screen cannot match a row. */
  function matches(r) {
    const q = view.q.trim().toLowerCase();
    if (!q) { return true; }
    const hay = [
      r.actor && r.actor.name, metaOf(r.action).label, r.action,
      (metaOf(r.action).pill || {}).label, r.before, r.after, r.reason, r.comment,
      /* 🚩 THE SUMMARY IS THE SEARCHABLE PART of an object's log — it is where
         every field NAME lives, so *duration* or *launch mode* finds nothing
         without it. Omitting it would make the search box look broken on the
         one entity type whose entries are mostly summary. */
      r.summary,
      (r.people || []).join(' '),
    ].filter(Boolean).join(' ').toLowerCase();
    return hay.indexOf(q) > -1;
  }

  const inBucket = r => view.bucket === 'all' || metaOf(r.action).bucket === view.bucket;

  /* True when NOTHING in this log was recorded — set before any row renders,
     because each row asks it. */
  let allDerived = false;

  function paint() {
    /* The host's entries PLUS the versions none of them claims — see `merged`. */
    const all = merged();
    const shown = all.filter(r => inBucket(r) && matches(r));
    allDerived = all.length > 0 && all.every(r => r.derived);
    $('alChips').innerHTML = chipsHtml(all);
    $('alBody').innerHTML = all.length
      ? (shown.length ? noteHtml() + listHtml(shown) : noMatchHtml())
      : emptyHtml();
  }

  /* 🚩 NO PROVENANCE BANNER (owner call 2026-10-13: *"remove this text"*).
     ---------------------------------------------------------------------------
     It read *Reconstructed from this course's save history and its roster.
     Nothing in the preview appends to the audit table…* — build-time bookkeeping
     in front of an admin who does not know what "the preview" is, which is the
     same leak the settings page's `Row N ·` CSV prefixes were removed for on
     2026-09-29. It had also gone stale twice over: entries ARE appended now for
     learning objects (§12.55), and the sentence said *this course's* on an
     object's panel, which is where the owner met it.

     🚩 THE PER-ROW `reconstructed` TAG STAYS, and its `!allDerived` guard now
     carries the whole job: a derived row is marked when it sits BESIDE a real
     one, which is the only moment the distinction tells a reader anything. A log
     that is uniformly derived says nothing about it, which is the right amount —
     the provenance of every row being identical is not a fact worth a banner. */
  function noteHtml() { return ''; }

  function chipsHtml(all) {
    const chip = (key, label, n, active) =>
      `<button class="al-chip${active ? ' is-active' : ''}" type="button" data-al-bucket="${key}">
         ${esc(label)} <span class="al-chip__n">${n}</span></button>`;
    let html = chip('all', 'All', all.length, view.bucket === 'all');
    buckets.forEach(b => {
      const n = all.filter(r => metaOf(r.action).bucket === b.key).length;
      /* A chip with nothing behind it is a filter that empties the panel — it
         claims there is a kind of event here when there is not. */
      if (!n) { return; }
      html += chip(b.key, b.label, n, view.bucket === b.key);
    });
    /* ONE KIND, NO CHIPS (2026-12-02). With a single bucket in play — an
       ILT's log, since only publishes and status changes are recorded —
       *All 8 · Event changes 8* is one filter offered twice. */
    const kinds = buckets.filter(b => all.some(r => metaOf(r.action).bucket === b.key)).length;
    return kinds < 2 ? '' : html;
  }

  function listHtml(entries) {
    return `<ol class="al-list">${entries.map(rowHtml).join('')}</ol>`;
  }

  /* `Show more` past this many characters / names. Low enough that the box stays
     a glance and high enough that most messages never clip. */
  const CLIP_CHARS = 150;
  const CLIP_NAMES = 4;

  function rowHtml(r) {
    const m = metaOf(r.action);
    const d = parts(r.at);
    const shape = shapeOf(r);
    const fam = nodeFamily(r, m);

    /* 🚩 THE VERSION PAIR IS IN THE HEADLINE NOW, so a row that is one of the
       four shapes does NOT also print it as chips — *Version upgraded with
       changes — v1 → v2* over a `v1 → v2` chip row is the same two numbers
       twice. What is left here is the pair that is NOT a version and NOT a
       status: `completed:14 → reset:14` and anything a future writer invents.
       before → after only when there is a change to show: a creation has no
       before, and an arrow with nothing on its left is a broken sentence. */
    const change = (!shape && (r.before != null || r.after != null)) ? `
      <p class="al-change">
        ${r.before != null ? `<span class="al-change__from">${esc(r.before)}</span>
          <span class="al-change__arrow" aria-hidden="true">→</span>` : ''}
        ${r.after != null ? `<span class="al-change__to">${esc(r.after)}</span>` : ''}
      </p>` : '';

    /* 🚩 `course-table__status`, THE REGISTERED STATUS BADGE — not a `.al-pill`
       of this panel's own. Calibration's port carries its own `.alp-pill`
       variants; here the course's status already has a badge on `CRS-01`'s
       Status column and on `CRS-10`'s crumb, and a log that renders *Published*
       in a different shape from the two surfaces it describes is a third
       vocabulary for one fact. */
    /* 🚩 A STATUS CHANGE SHOWS BOTH STATUSES, not just the one it landed on
       (owner call 2026-10-22). `m.pill` names the destination — *Unpublished*
       — which answers *where is it now* and loses *where was it*, and on a log
       whose job is the second question that is the wrong half.
       🚩 AND ONLY A STATUS CHANGE GETS BADGES AT ALL (owner call 2026-10-26:
       *"we need to show the status tags only when the status changes"*). Every
       publish used to print a lone green *Published* under its headline, so the
       badge appeared on most entries in the log and meant nothing on any of
       them — a column of green that was the state the record was already in,
       not something the entry did. Reserved for `published → archived` and its
       kind, the badge row is once again a thing that happened. `m.pill` stays
       on the META table because the search haystack reads its label. */
    const pill = shape === 'status'
      ? `<p class="al-entry__pillrow al-entry__pillrow--pair"><span class="al-detail__k">Status:</span>${statusBadge(r.before)}
           <span class="al-change__arrow" aria-hidden="true">→</span>${statusBadge(r.after)}</p>`
      : '';

    /* The learners an event touched. 🚩 NAMES, NOT A COUNT ALONE — *Assigned 12
       learners* is the headline and *who* is the question that follows it, and a
       log that cannot answer the second one sends the reader to the roster to
       work out what this entry was about. */
    const people = (r.people && r.people.length) ? peopleHtml(r.people) : '';

    const comment = r.comment ? commentHtml(r.comment) : '';

    /* 🚩 THE KEBAB RIDES ON WHATEVER ROW PRODUCED THE VERSION, which is not
       always a derived one: a publish that moved `v2 → v3` is the entry that
       made v3, so Preview and Restore belong on IT rather than on a second row
       repeating the same moment. `versionOfEntry` is what makes that work for
       the writers that already exist — see its note.
       One kebab, not two bare icons (`DOM-115`'s 2026-09-04 call): Restore and
       Preview are both rare and one of them is consequential, and a pair of
       icons on every version row reads as the row's primary content with
       Restore one mis-click from the version you were reading. */
    const vno = versionOfEntry(r);
    const acts = versionMenu(vno);
    const kebab = acts.length ? `
      <span class="al-entry__acts">
        <div class="row-actions__kebab-wrap">
          <button class="cb-icon-btn" type="button" data-al-menu="${vno}"
                  aria-haspopup="menu" aria-expanded="false"
                  aria-label="Actions for v.${vno}" data-tooltip="Actions">${ICON_KEBAB}</button>
        </div>
      </span>` : '';

    return `
      <li class="al-entry${NOTABLE.has(r.action) ? ' al-entry--notable' : ''}${
        vno != null ? ' al-entry--version' : ''}">
        ${/* DATE OVER TIME IN THE LEFT COLUMN (Figma 870-36856, 2026-12-02):
             *5 Sep, 2024* over *12:30 AM*. The time used to close the entry
             under its content; the column now answers *when* on its own. */''}
        <p class="al-entry__date">${esc(d.dmy)}<small>${esc(d.time12)}</small></p>
        <span class="al-entry__rail" aria-hidden="true">
          ${/* The rail's family is not always the action's — see `nodeFamily`. */''}
          ${/* 🚩 THE GLYPHS STAY (owner call 2026-12-02: *"other than the
               timeline icons (they can be as they are now), implement this
               layout"*). Figma 870-36856 draws a plain grey dot here. */''}
          <span class="al-entry__node al-entry__node--${fam}">${GLYPH[fam] || GLYPH.system}</span>
        </span>
        <div class="al-entry__main">
          <p class="al-entry__who">
            ${r.actor && r.actor.imageUrl
              ? `<img class="al-entry__avatar" src="${esc(r.actor.imageUrl)}" alt="" loading="lazy" onerror="this.remove()">`
              : ''}
            <span class="al-entry__actor">${esc((r.actor && r.actor.name) || 'System')}</span>
            ${/* Marked PER ROW only in a MIXED log — see `noteHtml`. A chip on
                 every line is a fact about the preview repeated sixteen times,
                 which is how a caveat stops being read. */''}
            ${r.derived && !allDerived ? '<span class="al-entry__src">reconstructed</span>' : ''}
          </p>
          ${/* ONE LINE — see `headline`. Already escaped there, because the
               upgrade shape interpolates two values of its own. */''}
          ${/* 🚩 THE ONE LINE IS THE SUMMARY WHEN THERE IS ONE (owner call
               2026-12-02: *"we have only one text support, so merge these
               lines into the subtext below the avatar"*). *Session added* over
               *Added "… Day 3".* was two lines saying one thing; the sentence
               names the session, so it wins, and the action key stays on the
               tooltip. The four shapes keep their headline. */''}
          <p class="al-entry__action" data-tooltip="${esc(r.action)}">${(r.summary && !shape) ? esc(r.summary) : headline(r, m)}${
            r.count ? ` <span class="al-entry__count">· ${r.count} ${r.count === 1 ? 'learner' : 'learners'}</span>` : ''}</p>
          ${pill}
          ${/* THE SUMMARY — one line standing in for several field changes, which
               is what keeps a five-setting publish a single entry. Rendered
               before the old→new chips because those describe ONE value and this
               describes the set: read the sentence, then the detail if there is
               any. */''}
          ${/* 🚩 SUPPRESSED ON THE FOUR SHAPES. Their headline already says what
               happened and `▸ View details` says which fields moved; a
               `summary` between the two — *Published v2 as "Cash Handling
               SOP"* — was the same sentence in a third voice. Everything
               outside the four (the learners bucket, a clone, a move) still
               leads with its label and explains itself here. */''}
          ${/* ONE LINE UNDER THE AVATAR (owner call 2026-12-01), and since
               2026-12-02 that line IS the summary (above) — View details holds
               only the field rows. */''}
          ${change}
          ${detailsHtml(r)}
          ${people}
          ${comment}
          ${/* 🚩 NO REASON LINE (owner call 2026-10-28: *"remove this text"*, on
               *Cash-room procedure under revision; branches to use the printed
               SOP meanwhile.*). An entry already carries the headline, the
               status pills and `▸ View details`; the reason was a fourth line
               of prose under them, and it was the only free text in the log —
               which made the list's rhythm depend on whether somebody had
               happened to type something. The value is still RECORDED on the
               entry (`r.reason`) and still written by the dialogs that ask for
               it; it is the LIST that stops printing it. */''}
        </div>
        ${kebab}
      </li>`;
  }

  /* =========================================================================
     ▸ View details — THE FIELDS BEHIND A SUMMARY (owner call 2026-10-22)
     -------------------------------------------------------------------------
     An entry's `summary` is one line standing in for several field changes,
     which is what keeps a five-setting publish a single row (*one entry per
     save*, 2026-10-13). That rule is right for the list and wrong for the one
     reader who opened the panel to find out WHICH setting moved — until now
     the answer was *reconstruct it from the two version snapshots*, and the
     log is the thing that was supposed to stop anybody doing that.

     🚩 COLLAPSED, AND THAT IS THE WHOLE POINT. Four field rows printed on
     every publish would undo the grouping rule by rendering what it folds. The
     disclosure keeps the list scannable by WHEN and puts the detail one click
     away, which is the shape the owner drew (*▸ View details*).

     🚩 IT REUSES `.al-change`, the panel's existing old→new pair — the same
     red-to-green chips the version row already draws. A second way to show
     *this became that* inside the same entry would be two vocabularies for one
     idea, three lines apart.

     🚩 NO PER-FIELD SEVERITY TAG (owner call 2026-10-26). The rows used to
     carry a *Minor* chip off `GLB-45`'s `minor` flag; the diff still carries
     the flag and the version row above already states whether the version
     moved, so the chip was a second severity vocabulary inside an entry that
     had answered the question one line earlier. */
  /* 🚩 RESTRUCTURED TO `[Figma qQgKJmYhSgDt0UUZdRoMWW 831-60835]` (owner call
     2026-11-24: *"we dont have this chevron based view and hide details, it is
     a link button that moves opens and show at end as hide details"*).
     ---------------------------------------------------------------------------
     · THE TRIGGER IS A LINK BUTTON, NO CARET. Collapsed it reads *View details*
       under the summary; opened, the details render ABOVE it and the same
       button — now at the END of the block — reads *Hide details*, so the
       control that closes the list sits where the reader finishes it.
     · EACH CHANGE IS ONE LINE — *Name: ~~old~~ → new* — label in the label
       grey, the old value struck through, the new one in the title colour.
       It replaces the label-over-pair stack: the strike says *was* without
       needing a second line, and the frame draws it this way.
     · ROWS SIT IN GROUPS, each with its own left rule and, where the entry
       names one, a heading (`d.group` — the frame's *Question 1*, *Settings*).
       No writer sets `group` today, so every entry renders one unheaded
       group; the heading is not invented for them.
     · Long values truncate to one line (the frame's *General Shift…*) and
       `GLB-16` gives the full text on hover — only where it is actually cut. */
  function detailsHtml(r) {
    const list = r.details || [];
    if (!list.length) { return ''; }
    const groups = [];
    list.forEach(d => {
      const key = d.group || '';
      let g = groups.find(x => x.key === key);
      if (!g) { g = { key, rows: [] }; groups.push(g); }
      g.rows.push(d);
    });
    /* A value as the row draws it (2026-12-02, Figma 870-36856): a STATUS
       word is the product's status tag, as in the frame's *Published →
       Archived*; a LIST shows its first three and *+N more*, with the whole
       list on the tooltip. */
    const valHtml = (v, cls) => {
      if (Array.isArray(v)) {
        /* Two names, then the count OUTSIDE the clipped span, so a long
           list ellipsises its names and never its *+N more*. */
        const head = v.slice(0, 2).join(', ');
        const more = v.length > 2 ? `<span class="al-detail__more">+${v.length - 2} more</span>` : '';
        return `<span class="al-detail__list"><span class="${cls}" data-tooltip="${esc(v.join(', '))}">${esc(head)}</span>${more}</span>`;
      }
      return `<span class="${cls}">${esc(v)}</span>`;
    };
    const isStatus = v => typeof v === 'string' && !!STATUSES[v.toLowerCase()];
    const pair = d => {
      if (isStatus(d.from) && isStatus(d.to)) {
        return `${statusBadge(d.from)}<span class="al-detail__arrow" aria-hidden="true">→</span>${statusBadge(d.to)}`;
      }
      return `${d.from != null ? `${valHtml(d.from, d.to != null ? 'al-detail__from' : 'al-detail__from')}${d.to != null
        ? '<span class="al-detail__arrow" aria-hidden="true">→</span>' : ''}` : ''}${d.to != null ? valHtml(d.to, 'al-detail__to') : ''}`;
    };
    const body = groups.map(g => `
      <div class="al-details__group">
        ${g.key ? `<p class="al-details__head">${esc(g.key)}</p>` : ''}
        <ul class="al-details__rows">${g.rows.map(d => `
          <li class="al-detail${isStatus(d.from) && isStatus(d.to) ? ' al-detail--status' : ''}">
            <span class="al-detail__k">${esc(d.label)}:</span>
            ${/* The arrow only BETWEEN two values (2026-11-27): a removal
                 carries the old value alone, struck through, and an arrow
                 pointing at nothing read as a value that failed to load. */''}
            ${pair(d)}
          </li>`).join('')}
        </ul>
      </div>`).join('');
    /* The entry's own id, so two expanded entries cannot share a state. */
    const id = esc(r.id || r.at || '');
    /* ONE CHANGE IS SHOWN, NOT FOLDED (Figma 870-36856: *Made Changes ·
       Edited Status: Published → Archived*, no link). A disclosure that hides
       a single line costs a click to reveal what would have fit. */
    if (list.length === 1) {
      return `<div class="al-details al-details--inline"><div class="al-details__list">${body}</div></div>`;
    }
    return `
      <div class="al-details">
        <div class="al-details__list is-hidden">${body}</div>
        <button class="al-details__trigger" type="button" data-al-details="${id}"
                aria-expanded="false">View details</button>
      </div>`;
  }

  function peopleHtml(names) {
    const clipped = names.length > CLIP_NAMES;
    const head = names.slice(0, CLIP_NAMES).map(esc).join(', ');
    const rest = names.slice(CLIP_NAMES).map(esc).join(', ');
    return `<p class="al-entry__people${clipped ? ' is-clipped' : ''}">
      <span class="al-entry__names">${head}${clipped ? `<span class="al-entry__rest">, ${rest}</span>` : ''}</span>
      ${clipped ? `<button class="al-entry__more" type="button" data-al-more>Show more</button>` : ''}
    </p>`;
  }

  function commentHtml(text) {
    const clipped = String(text).length > CLIP_CHARS;
    return `<div class="al-entry__comment${clipped ? ' is-clipped' : ''}">
      <p class="al-entry__quote">${esc(text)}</p>
      ${clipped ? `<button class="al-entry__more" type="button" data-al-more>Show more</button>` : ''}
    </div>`;
  }

  /* `21 Feb` / `2026` / `09:05`, split because the date column holds the first
     two and the row holds the third. Written out rather than `21/2/2026`: an
     audit entry is read once by someone who has to quote it, and a numeric date
     is ambiguous across the regions this product ships to. */
  function parts(iso) {
    const d = new Date(iso);
    if (isNaN(d)) { return { dm: String(iso || ''), y: '', time: '', dmy: String(iso || ''), time12: '' }; }
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const p = n => String(n).padStart(2, '0');
    return {
      dm: `${d.getDate()} ${MONTHS[d.getMonth()]}`,
      y: String(d.getFullYear()),
      time: `${p(d.getHours())}:${p(d.getMinutes())}`,
      dmy: `${d.getDate()} ${MONTHS[d.getMonth()]}, ${d.getFullYear()}`,
      time12: `${d.getHours() % 12 || 12}:${p(d.getMinutes())} ${d.getHours() < 12 ? 'AM' : 'PM'}`,
    };
  }

  /* An empty log is a fact about the record, not a failure — and the reason it is
     empty matters, so it is stated. */
  function emptyHtml() {
    return `
      <div class="al-empty">
        <p class="al-empty__title">Nothing recorded yet</p>
        <p class="al-empty__body">Entries appear here when the record is published, versioned,
          overridden or re-assigned. Nothing has happened to this one that the log captures.</p>
      </div>`;
  }

  /* A different thing from an empty log, and said differently: the record HAS a
     history, the filter is hiding it. */
  function noMatchHtml() {
    return `
      <div class="al-empty">
        <p class="al-empty__title">No matching activity</p>
        <p class="al-empty__body">Nothing in this log matches that search or filter. Clear it to see
          everything that happened to this record.</p>
      </div>`;
  }

  return { open, close, forEntity, append, resetWritten,
           OBJECT_BUCKETS, COURSE_BUCKETS, ASSESSMENT_BUCKETS, ILT_BUCKETS,
           isOpen: () => open_, LABEL: Object.keys(META)
    .reduce((o, k) => { o[k] = META[k].label; return o; }, {}) };
})();
