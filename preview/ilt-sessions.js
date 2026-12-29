/* =============================================================================
   ILT-01 · Sessions
   -----------------------------------------------------------------------------
   The fifth page on the shared table surface, scoped to the MVP the owner's ILT
   field sheet defines (ILT details1, 2026-08-27). What that sheet marks "Yes" is
   here; what it marks No or Backlog is not, and `_ilt.seed.js` records which.

   **Read on a time axis, not a folder tree.** Every other listing here filters by
   folder first, because a course or an object lives on a shelf. A session lives on
   a date — "what is coming up", "what happened", "what needs an instructor" — so
   the permanent control beside the search box is a time range, and there is no
   tree panel. The sitemap's second view for this page is a Calendar for the same
   reason; it is not built, and the toggle says so.

   **Three schema columns are deliberately unused**, because the sheet puts them
   out of MVP: `recurrence_rule` (no recurrence for ILT at all),
   `waitlist_enabled`/`waitlist_mode` (backlog — a full session is simply full),
   and the OU availability set (backlog, "will be solved with LO Repository").
   That last one is why this page has no availability column: the audience is not
   yet a thing an admin sets here.

   **Cancel is the leading bulk action, not delete.** A session that has been sat
   is a record — `GLB-14` makes attendance immutable — so cancelling closes it and
   tells the registrants, while deleting only ever applies to a draft nobody has
   registered for. The strip enforces that distinction rather than trusting the
   admin to remember it.
   ============================================================================= */

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/* The page's idea of "now". A fixed instant, not `Date.now()`: the seed is dated
   around it, and a preview whose "upcoming" quietly empties as real time passes
   stops demonstrating the states it was built to show.
   FROM THE SEED as of 2026-09-09 (`LMS_ILT_NOW`), not a literal here — `ILT-02`
   needs the same instant, and two copies is how the list came to call a session
   upcoming while the builder called it completed. */
const NOW = new Date(window.LMS_ILT_NOW || '2026-08-27T12:30:00');

/* ---- Display labels — kept beside the data so wording cannot drift -------- */

/* `ilt_session.status` in schema.sql. `full` and `running` are derived truths the
   seed states outright so the list can be read without recomputing them. */
/* The Category cell's pencil — the one `OBJ-01` and `ASM-01` use.
   DECLARED HERE, with the other top-of-file constants, rather than beside the
   category helpers further down: something on this page renders a row during
   load before that point, and a `const` is in its temporal dead zone until its
   own line runs — so the first paint threw `ILT_PENCIL is not defined` while the
   finished page looked correct. Caught in the console, not on screen. */
const ILT_PENCIL = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';

const STATUS_META = {
  draft:     { label: 'Draft',     tone: 'neutral' },
  scheduled: { label: 'Scheduled', tone: 'info' },
  full:      { label: 'Full',      tone: 'warning' },
  running:   { label: 'In session', tone: 'success' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'error' },
};

/* Two values, not the schema's three. The sheet says "In person + Online"; the
   schema's `blended` is not offered here because a session happens in one place
   or on a link — blended is a property of the COURSE that contains it. 'online'
   is what the schema calls 'virtual'. */
const DELIVERY_LABEL = { in_person: 'In person', online: 'Online' };

/* `WHEN_RANGES` IS GONE (2026-09-09) — see the note in `ilt-sessions.html`.
   Time was the axis a list of SESSIONS was read on; the list is EVENTS now, and
   an offering is neither upcoming nor past — it has batches that are both. */
const COLUMNS = [
  { key: 'select',      label: '',                  width: 48,  sortable: false },
  /* 🚩 ITS OWN COLUMN, beside the checkbox and before the name — `ASM-01`'s
     placement and the SDS node's. A chevron inside the Event cell would move
     the title by 24px on every row and make the column's left edge depend on
     whether a row can unfold. 44px holds a 28px hit target with air. */
  { key: 'expand',      label: '',                  width: 44,  sortable: false },
  /* THE ORDER IS THE OWNER'S, 2026-11-12: *"Name · Status · Category · Type ·
     Sessions · Instructors · Seats · Next session on · Created by · created on
     · Last modified by"*, given in the same sitting as `OBJ-01`'s and
     `ASM-01`'s. The three listings now share a shape — **what it IS · where it
     is filed · what it costs a learner · who touched it** — and differ only in
     the middle band.
     🚩 *Name*, NOT *Event*. The table is the events, so *Event* named the ROW
     rather than the cell; `OBJ-01` corrected the identical mistake when
     *Learning Object* became *Name*, and the owner's list says Name here too.
     🚩 STATUS MOVES FROM LAST TO SECOND. It was at the far right behind
     Provider, which put the one fact that decides whether a learner can book
     anything at the end of a 1600px row.
     🚩 *Next session on*, NOT *Next session* — the old header read as a label
     for the session itself rather than for a date, which is what the cell
     holds.
     🚩 AMENDED THE SAME DAY, twice and by the same owner: *Type* comes out of
     the visible set (it is in the gear — see its entry below) and *Seats* moves
     ahead of *Sessions*. The shape the three listings share is unchanged; both
     calls land in the middle band, which is the band that was always allowed to
     differ. */
  { key: 'title',       label: 'Name',              width: 300 },
  /* 🚩 THE EVENT'S FOUR STATES, NOT ITS BATCHES' FIVE (owner call 2026-11-12,
     with the row actions). See `evRecordStatus` for the whole argument and
     §12.239 (2) for the defect it closes. The roll-up this cell used to hold is
     `sessionState` below — renamed rather than deleted, because it answers a
     real question and nothing else on the row answers it. */
  { key: 'status',      label: 'Status',            width: 150 },
  { key: 'folder',      label: 'Category',          width: 180 },
  /* 🚩 *Courses used in* (owner call 2026-11-23: *"add used in column for ILTs
     as well with well seeded data so that it shows the correct number"*) —
     `OBJ-01`'s and `ASM-01`'s column, same label and the same `DOM-129` cell,
     so the three listings answer *where is this used* in one shape. COUNTED
     from the course outlines through `GLB-30`'s `courses()` (an event sits in an
     outline as an `ilt` item), never stored — the lesson `OBJ-01` paid for when
     a stored `usedInCount` disagreed with its own panel for weeks. After
     Category and before Seats: where it is filed, then where it is used, then
     what it holds. */
  { key: 'usedIn',      label: 'Courses used in',   width: 150 },
  /* 🚩 SEATS BEFORE SESSIONS (owner call 2026-11-12: *"bring seats before
     sessions"*). The two are read together — *how many batches, how full* — and
     the fuller question is the one an admin acts on, so it leads. The count
     still sits beside it, one column to the right, where it goes on being the
     way in. */
  { key: 'seats',       label: 'Seats',             width: 170 },
  /* The count IS the way in: it reads as a number and clicks through to the
     batches it counts. */
  { key: 'sessions',    label: 'Sessions',          width: 130 },
  { key: 'instructor',  label: 'Instructors',       width: 190 },
  { key: 'next',        label: 'Next session on',   width: 150 },
  /* 🚩 THE AUTHORSHIP TRIO, AND ON THIS TABLE IT IS INVENTED DATA — see the
     flag on `window.LMS_ILT_EVENTS` in `_ilt.seed.js`. `OBJ-01` and `ASM-01`
     derive theirs from `owner_id` and `created_at`, which their tables really
     have; **there is no `ilt_event` table in `schema.sql` at all** — the event
     is a preview construct that `buildEvents()` assembles out of sessions — so
     an owner, a created date and a last-toucher are three facts the model
     cannot supply. Seeded so the owner's columns can be seen, recorded in §12
     so nobody reads them as evidence the model has them. */
  /* 🚩 *Owners*, PLURAL, SINCE 2026-11-12 (owner call: *"change 'created by'
     to 'owners' in all 3 tables"*). It read *Created by* from 2026-10-28, and
     the rename is a correction of MEANING rather than of wording: the cell has
     always drawn the record's `owner`, which is who the record belongs to now,
     not who typed it first. The two differ the moment ownership is handed over,
     and a column headed *Created by* that silently follows the current owner is
     the kind of label that is wrong only in the cases anybody would check it.
     🚩 PLURAL ACROSS ALL FOUR LISTINGS, including the three where a row holds
     exactly one person. `CRS-01`'s cell has always been able to hold several
     (*Priya Sharma +2*), which §12.256 raised as a singular header over a
     plural cell; the owner has answered it by pluralising the header rather
     than by trimming the cell. A plural header over one name reads fine; a
     singular one over three does not. */
  /* 🚩 *Created by* AGAIN (owner call 2026-11-24: *"replace this with created
     by in all tables"*), reversing 2026-11-12's *Owners*. The cell draws the
     record's creator — `createdBy`, falling back to `owner` where a record
     predates the field. */
  { key: 'createdBy',   label: 'Created by',    width: 190 },
  { key: 'createdAt',   label: 'Created on',        width: 150 },
  /* 🚩 *Last modified ON*, a date (owner call 2026-11-12: *"Make this column,
     last modified on in all 3 tables instead of modified by"*). See the long
     note on `OBJ-01`'s copy for why the date is the better of the two.
     🚩 ON THIS TABLE IT IS STILL INVENTED. The swap settles half of §12.255 for
     the other two listings — `updated_at` is a real column on `learning_object`
     and `assessment` — and settles nothing here, because there is no
     `ilt_event` table for it to be a column OF. `lastModified` is seeded beside
     the rest of the trio and flagged there. */
  { key: 'lastModified',label: 'Last modified on',  width: 170 },
  /* ---- Off by default, still in the gear ----------------------------------
     🚩 *Provider* STAYS IN `COLUMNS` even though the owner's order does not
     name it, and that is the opposite of what `OBJ-01` did with *Last modified*
     an hour earlier. The difference is where each one started: *Last modified*
     was a VISIBLE column that the new order drops, so it leaves the shape;
     *Provider* has been in `DEFAULT_HIDDEN` all along, so it was never in the
     order to be dropped from — a list of visible columns says nothing about it.
     Removing it here would have taken it out of the GEAR as well, which is a
     capability the owner did not ask to lose. */
  { key: 'provider',    label: 'Provider',          width: 150 },
  /* 🚩 *Type* IS OFF BY DEFAULT FROM 2026-11-12 (owner call: *"hide type
     column"*). It demotes the same way `sessionState` did rather than leaving
     the table: an event's delivery is a roll-up of its batches' — *Mixed* on
     any offering that runs both ways — so on the busiest rows it is the one
     cell that cannot tell you where anything actually happens. The nested rows
     print each batch's own place and link, and the Type FILTER is untouched, so
     "show me the online ones" still works without the column. In the gear for
     tenants who run one mode only, where the value is constant and therefore
     worth seeing. */
  { key: 'delivery',    label: 'Type',              width: 120 },
  /* 🚩 THE OLD *Status* COLUMN, UNDER THE NAME IT ALWAYS MEANT (2026-11-12).
     *The liveliest state across N batches* is a useful answer and it is not the
     answer the shared column order asks `Status` for, so it moves rather than
     going: hidden by default, in the gear, keyed `sessionState` and labelled
     *Session state* so the two vocabularies can never again be read as one.
     Off by default because the Sessions count beside it is the way into the
     batches, and the nested rows print every batch's own state in full. */
  { key: 'sessionState', label: 'Session state',    width: 160 },
];

/**
 * Off by default — available through `DOM-74`, not gone.
 *
 * An ILT list is scanned to answer "is this session ready to run": does it have an
 * instructor, a room, and how full is it. Duration is implied by the time range
 * beside it, provider repeats the event's in almost every case, the registration
 * deadline only matters in the days around it, and QR is a per-session setting
 * rather than something you compare across rows.
 */
const DEFAULT_HIDDEN = ['provider', 'sessionState', 'delivery'];

let sessions = [];
/* The rows. One per event, holding live references to its sessions — so a change
   to a session (a cancellation, a seat) is visible here without a second copy to
   keep in step. Built once at boot and after any write that adds or removes a
   session. */
let events = [];
/* 25, not 10 (owner call 2026-09-09). Ten rows left most of the page empty
   below the table — the listing looked like it had run out rather than paged. */
let currentPage = 1, pageSize = 25;
/* NEXT SESSION, ASCENDING (2026-09-09). It was `date`, a column that left with
   the session rows — so the list opened in insertion order and the third click
   on any header (asc → desc → off) fell back to that same non-order. With the
   time tabs gone this column IS the "what is coming up" answer, so it is where
   the list starts. */
let sortKey = 'next', sortDir = 'asc';
let searchTerm = '';
let hiddenCols = new Set(DEFAULT_HIDDEN);
let pendingDeleteIds = [];
let pendingCancelIds = [];

/* ---- Derived -------------------------------------------------------------- */

/* =============================================================================
   THE EVENTS COME THROUGH `GLB-51` NOW, NOT OFF THE SEED (2026-11-12)
   -----------------------------------------------------------------------------
   Owner call: *"implement same actions and functionalities like Learning object
   and Assessments table for ILT as well"*. Every verb that call asks for —
   Clone, Publish, Unpublish, Archive, Delete — writes to a RECORD, and until
   today this page read `window.LMS_ILT_EVENTS` directly, which is a frozen
   array a write cannot survive (§12.239 (1)). `LMSIltStore.apply()` is the seed
   with that page's edits merged over it, the same shape `OBJ-01` and `ASM-01`
   have read for months.

   🚩 ONE READER, so a row and a kebab cannot disagree about one record.
   `eventById` was the page's only door onto the seed and it stays the only
   door — pointed at the store. Anything still reading `LMS_ILT_EVENTS`
   directly would show a clone that does not exist to the filter panel, or a
   deleted event to the Event facet, which is exactly how `GLB-21` describes
   its own pre-store days. */
const iltEvents = () => (window.LMSIltStore ? LMSIltStore.apply() : (window.LMS_ILT_EVENTS || []));
const eventById = id => iltEvents().find(e => e.id === id) || null;

/* THE CATEGORY SHELF (`GLB-28`), shared with `OBJ-01`, `ASM-01` and `CRS-01`.
   ILT events carry a category as of 2026-09-09 (owner call) — one level, one
   tree, so a workshop files beside the objects that teach the same thing. */
let iltFolders = (window.LMSContentFolders
  ? LMSContentFolders.init(window.LMS_CONTENT_FOLDERS || [])
  : (window.LMS_CONTENT_FOLDERS || []).slice());
if (window.LMSFolders) {
  LMSFolders.init({
    get: () => iltFolders,
    set: next => {
      iltFolders = next;
      if (window.LMSContentFolders) { LMSContentFolders.set(next); }
    },
    countKey: 'iltCount',
  });
}
const iltCategoryName = id => (window.LMSFolders && id ? LMSFolders.nameOf(id) : null);

/* Which row's Category cell is open as a picker — one at a time, as everywhere
   else. Keyed by the EVENT, because that is what carries the category. */
let refilingEventId = null;

const roomById = id => (window.LMS_ROOMS || []).find(r => r.id === id) || null;
const instructorById = id => (window.LMS_INSTRUCTORS || []).find(i => i.id === id) || null;
const selectedEvents = () => events.filter(e => e.selected);
/* Bulk still acts on SESSIONS — cancelling and deleting are things you do to a
   batch, and `ILT-05` is written against session ids. Selecting an event selects
   everything under it, which is what "cancel these two events" means. */
const selectedSessions = () => selectedEvents().flatMap(e => e.sessions);

/* Rebuilt rather than mutated: the event's derived facts (its next date, its
   seats, its state) are all functions of the list, and a stale row is worse than
   a rebuilt one on a page this size. `selected` survives the rebuild. */
function buildEvents() {
  const was = new Set(events.filter(e => e.selected).map(e => e.id));
  const byEvent = new Map();
  sessions.forEach(s => {
    if (!byEvent.has(s.eventId)) { byEvent.set(s.eventId, []); }
    byEvent.get(s.eventId).push(s);
  });
  events = iltEvents()
    .filter(ev => byEvent.has(ev.id) || LMSSpaceStore.scope('ilt', [ev], e => e.id).length)
    .map(ev => Object.assign(Object.create(null), ev, {
      sessions: byEvent.get(ev.id) || [],
      selected: was.has(ev.id),
    }));
}

/* ---- What an EVENT is, read from its batches ------------------------------
   Every one of these is a summary and none is stored: an event has no date, no
   capacity and no instructor of its own in the model (`[MAP]` B6.1), and writing
   one onto it would be a second place for the same fact to live. */
const evSessions = ev => ev.sessions || [];
const evUpcoming = ev => evSessions(ev)
  .filter(x => x.status !== 'cancelled' && endOf(x) >= NOW)
  .sort((a, b) => startOf(a) - startOf(b));
const evNext = ev => evUpcoming(ev)[0] || null;
const evInstructors = ev => {
  const ids = [...new Set(evSessions(ev).flatMap(x => x.instructorIds || []))];
  return ids.map(instructorById).filter(Boolean);
};
const evSeats = ev => evSessions(ev)
  .filter(x => x.status !== 'cancelled')
  .reduce((a, x) => ({ taken: a.taken + seatsTaken(x), cap: a.cap + (x.capacityMax || 0) }),
          { taken: 0, cap: 0 });
/* Type is the union: an event with a classroom day and an online follow-up is
   genuinely both, and saying "In person" for it would be wrong on half its
   batches. */
const evDelivery = ev => {
  const kinds = [...new Set(evSessions(ev).map(x => x.delivery))];
  return kinds.length > 1 ? 'mixed' : (kinds[0] || 'in_person');
};
/* The event's state is the most LIVE state under it, not a count: an offering
   with one scheduled batch and four completed ones is running. Draft is what is
   left when nothing is live and nothing has run. */
const EV_STATE_ORDER = ['full', 'scheduled', 'draft', 'completed', 'cancelled'];
const evStatus = ev => {
  const all = evSessions(ev).map(x => x.status);
  return EV_STATE_ORDER.find(k => all.includes(k)) || 'draft';
};

/* ---- The EVENT's own status, which is a different question ----------------
   `evStatus` above answers *what is happening under this offering?* and is the
   liveliest of its batches. This answers *may it be offered at all?* — the
   four-state content question every other record on the product answers, which
   `ILT-02` has written since 2026-11-10 and `GLB-51` has persisted since today.

   🚩 THESE TWO ARE NOT INTERCHANGEABLE AND THE COLUMN SWAP IS THE WHOLE POINT
   (owner call 2026-11-12). §12.239 (2) recorded the defect plainly: the Status
   column spoke the SESSION vocabulary, so an ARCHIVED event listed exactly like
   a live one — the one fact that decides whether a learner can book anything
   was the one fact the listing could not show. Status is the event's now; the
   batch roll-up keeps its meaning under a name that says what it is
   (`sessionState`, off by default, in the gear).

   An event with no batches is still `draft` to `evStatus` and may well be
   `published` to this — and both are true. */
const EV_STATUS_ORDER = ['draft', 'published', 'unpublished', 'archived'];
const evRecordStatus = ev => {
  /* 🚩 THE SPACE'S ARCHIVE WINS, DERIVED AND NEVER WRITTEN — `GLB-32`'s rule,
     the same one `ASM-01`'s row reads. A record on an archived shelf reads
     Archived everywhere without its own status changing, which is why `GLB-52`
     hides the lifecycle group rather than offering an Unarchive that would
     write the derived value onto a record that is really Published. */
  if (window.LMSSpaceStore && LMSSpaceStore.archivedBySpace && LMSSpaceStore.archivedBySpace(ev)) {
    return 'archived';
  }
  return (ev && ev.status) || 'published';
};
const evStatusMeta = ev => (window.LMSIltStore
  ? LMSIltStore.statusMeta(evRecordStatus(ev)) : null)
  || { label: 'Published', tone: 'success' };
/* `evFaults` IS GONE (2026-11-12) — it existed only to count the batches behind
   the name-column flag, and the flag went with the owner's call. The per-batch
   `faults()` it wrapped is untouched and still drives the nested rows. */

const startOf = s => new Date(s.startAt);
const endOf = s => new Date(s.endAt);

/* "Auto calculated" per the sheet — derived from the start/end pair, never stored,
   so it cannot disagree with the times shown beside it. */
function durationMinutes(s) {
  return Math.max(0, Math.round((endOf(s) - startOf(s)) / 60000));
}
function durationLabel(s) {
  const m = durationMinutes(s);
  const h = Math.floor(m / 60), r = m % 60;
  if (!m) { return '—'; }
  return h ? `${h}h${r ? ' ' + r + 'm' : ''}` : `${r}m`;
}

const seatsTaken = s => (s.registrations || {}).registered || 0;
const seatsLeft = s => Math.max(0, s.capacityMax - seatsTaken(s));

/**
 * Is registration closed, and why.
 *
 * Three different reasons a session cannot be registered for, and they are not
 * interchangeable: the deadline passed, the seats ran out, or the session is not
 * open in the first place. An admin fixing one needs to know which.
 */
function registrationState(s) {
  if (s.status === 'draft') { return { open: false, why: 'not published' }; }
  if (s.status === 'cancelled') { return { open: false, why: 'cancelled' }; }
  if (s.status === 'completed' || s.status === 'running') { return { open: false, why: 'already started' }; }
  if (!seatsLeft(s)) { return { open: false, why: 'full' }; }
  if (s.registrationClosesAt && new Date(s.registrationClosesAt) < NOW) {
    return { open: false, why: 'deadline passed' };
  }
  return { open: true, why: null };
}

/**
 * Everything wrong with this session, as short phrases.
 *
 * This is the column an ILT admin actually opens the page for. All four are real
 * operational faults that the individual columns each show a piece of but none
 * states outright:
 *
 *  - booked past the ROOM's capacity, which the seats column cannot show because
 *    it measures against the session cap, not the room
 *  - no instructor, or no room/link, on something that is meant to run
 *  - the same instructor in two overlapping sessions — `ILT-04`'s reason to exist
 */
function faults(s) {
  const out = [];
  if (s.status === 'cancelled' || s.status === 'completed') { return out; }

  const room = roomById(s.roomId);
  if (room && s.capacityMax > room.capacity) {
    out.push({ kind: 'room_overbooked',
      text: `Capacity ${s.capacityMax} exceeds ${room.name.split(' · ').pop()} (${room.capacity} seats)` });
  }
  if (s.status !== 'draft') {
    if (!s.instructorIds.length) { out.push({ kind: 'no_instructor', text: 'No instructor assigned' }); }
    if (s.delivery === 'in_person' && !s.roomId) { out.push({ kind: 'no_room', text: 'No room assigned' }); }
    if (s.delivery === 'online' && !s.virtualLink) { out.push({ kind: 'no_link', text: 'No joining link' }); }
  }
  clashesFor(s).forEach(other => {
    out.push({ kind: 'instructor_clash',
      text: `Instructor also in “${other.title}” at the same time` });
  });
  return out;
}

/**
 * Sessions overlapping this one that share an instructor.
 *
 * Compared against every session, not just the visible page: a clash does not stop
 * being a clash because the other half of it is filtered out of view. Cancelled and
 * draft sessions are excluded on both sides — neither occupies anyone's time.
 */
function clashesFor(s) {
  if (!s.instructorIds.length || s.status === 'draft' || s.status === 'cancelled') { return []; }
  const aStart = startOf(s), aEnd = endOf(s);
  return sessions.filter(o => {
    if (o.id === s.id || o.status === 'draft' || o.status === 'cancelled') { return false; }
    if (!o.instructorIds.some(i => s.instructorIds.includes(i))) { return false; }
    return startOf(o) < aEnd && endOf(o) > aStart;   // strict overlap, not touching
  });
}

/* ---- Formatting ----------------------------------------------------------- */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/* Weekday included: an ILT is scheduled around working days, and "Tue 15 Sep"
   answers a question "15/09/2026" does not. */
function dateLabel(d) {
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
function timeLabel(d) {
  const h = String(d.getHours()).padStart(2, '0');
  return `${h}:${String(d.getMinutes()).padStart(2, '0')}`;
}
/* Short timezone tag. The sheet asks for localisation on the registration
   deadline, and a session time without its zone is ambiguous the moment two
   offices read the same list. */
const tzLabel = tz => (tz || '').split('/').pop().replace(/_/g, ' ');

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/* ---- Filtering, sorting, paging ------------------------------------------- */

/* Same rule for the facets: the filter asks a question about the offering, and
   an offering answers yes if any of its batches does. */
const EVENT_FACETS = () => FACETS.filter(f => f.onEvent);
const SESSION_FACETS = () => FACETS.filter(f => !f.onEvent);

const evMatchesFilters = (ev, set) => {
  /* The event-level facets are ANDed against the record itself, before the
     batches are consulted at all — an archived event is archived whether or not
     a batch of it happens to match the other chips. */
  if (!EVENT_FACETS().every(f => !set[f.key].length || set[f.key].some(v => f.match(ev, v)))) {
    return false;
  }
  const list = evSessions(ev);
  /* 🚩 WITH NO BATCHES, only the event-level chips can have an opinion. This
     used to read *every* facet as empty; with a Status facet on the record, an
     event with no sessions must still survive a Status filter that matches it,
     or filtering to Draft would hide exactly the events most likely to be one. */
  if (!list.length) { return SESSION_FACETS().every(f => !set[f.key].length); }
  return list.some(x => matchesFilters(x, set));
};

function visibleRows() {
  const t = searchTerm.trim().toLowerCase();
  return applySort(events.filter(ev => {
    if (!evMatchesFilters(ev, activeFilters)) { return false; }
    if (!t) { return true; }
    /* The event, its category, and everything its batches are found by — an
       admin who searches an instructor's name still expects the offering they
       teach on, now that the batch is not a row. */
    const list = evSessions(ev);
    return [ev.name, ev.code, ev.description, iltCategoryName(ev.folderId),
            ...list.map(x => x.title),
            ...list.map(x => (roomById(x.roomId) || {}).name),
            ...list.flatMap(x => (x.instructorIds || []).map(i => (instructorById(i) || {}).name))]
      .filter(Boolean).some(v => String(v).toLowerCase().includes(t));
  }));
}

/* See `cell('createdAt')`. */
function iltDateCell(iso) {
  if (!iso) { return '<td><span class="course-table__empty-cell">—</span></td>'; }
  const [y, m, d] = String(iso).split('-');
  return `<td>${+d}/${+m}/${y}</td>`;
}

/* See `cell('createdBy')`. */
function iltPersonCell(p) {
  if (!p || !p.name) { return '<td><span class="course-table__empty-cell">—</span></td>'; }
  return `<td><span class="course-table__contributor">
    <span class="course-table__avatar"><img src="${esc(p.imageUrl || '')}" alt=""></span>
    <span class="course-table__contributor-name">${esc(p.name)}</span></span></td>`;
}

/* THE COURSES THAT PLACE THIS EVENT — `GLB-30`'s outline walk, the call
   `ASM-01`'s `asmUsedInLive` and `OBJ-01`'s `usedInLive` make. One resolution
   per row, read by the count, the hover and the panel, so they cannot disagree.
   No position: `courses()` keeps refs as a Set. */
function evUsedIn(ev) {
  if (!window.LMSAddToCourse || !ev) { return []; }
  return LMSAddToCourse.courses()
    .filter(c => c.holds && c.holds.has(ev.id))
    .map(c => ({ courseId: c.id, courseTitle: c.title, courseStatus: c.status, position: null }));
}

function sortValue(ev, key) {
  switch (key) {
    case 'title':      return (ev.name || '').toLowerCase();
    /* Unfiled sorts last ascending — `\uffff` past every real name, the sentinel
       `OBJ-01` and `ASM-01` use for the same column. */
    case 'folder':     return (iltCategoryName(ev.folderId) || '\uffff').toLowerCase();
    case 'delivery':   return (DELIVERY_LABEL[evDelivery(ev)] || '').toLowerCase();
    case 'sessions':   return evSessions(ev).length;
    case 'usedIn':     return evUsedIn(ev).length;
    /* An event with nothing upcoming sorts to the end ascending — see `sinks`,
       which is what actually parks it there; this keeps the compare total. */
    case 'next':       return evNext(ev) ? startOf(evNext(ev)).getTime() : Infinity;
    case 'instructor': return (evInstructors(ev)[0] || {}).name ? evInstructors(ev)[0].name.toLowerCase() : '\uffff';
    case 'seats':      return evSeats(ev).cap ? evSeats(ev).taken / evSeats(ev).cap : -1;
    case 'provider':   return (ev.provider || '\uffff').toLowerCase();
    case 'status':     return EV_STATUS_ORDER.indexOf(evRecordStatus(ev));
    case 'sessionState': return EV_STATE_ORDER.indexOf(evStatus(ev));
    /* Guarded like `OBJ-01`'s pair: an event seeded before 2026-11-12 carries
       none of the three, and an unguarded read throws INSIDE the sort, which
       takes the whole table down rather than mis-ordering one column. */
    case 'createdBy':  return ((ev.createdBy || ev.owner || {}).name || '\uffff').toLowerCase();
    case 'modifiedBy': return ((ev.modifiedBy || ev.owner || {}).name || '\uffff').toLowerCase();
    case 'createdAt':  return ev.createdAt || '\uffff';
    case 'lastModified': return ev.lastModified || '\uffff';
    default:           return 0;
  }
}

/* Sessions with no value for the sorted column, which sink in BOTH directions —
   the same rule `QBK-01` applies. "No deadline set" is not an early deadline. */
function sinks(ev, key) {
  if (key === 'next') { return !evNext(ev); }
  if (key === 'instructor') { return !evInstructors(ev).length; }
  if (key === 'seats') { return !evSeats(ev).cap; }
  if (key === 'sessions') { return !evSessions(ev).length; }
  return false;
}

function applySort(list) {
  if (!sortKey) { return list; }
  const dir = sortDir === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    const ra = sinks(a, sortKey) ? 1 : 0, rb = sinks(b, sortKey) ? 1 : 0;
    if (ra !== rb) { return ra - rb; }
    const x = sortValue(a, sortKey), y = sortValue(b, sortKey);
    if (x < y) { return -1 * dir; }
    if (x > y) { return 1 * dir; }
    /* Equal: fall back to the event's code so the order is stable across renders
       rather than depending on the sort's implementation. */
    return String(a.code || a.id).localeCompare(String(b.code || b.id));
  });
}

const totalPages = () => Math.max(1, Math.ceil(visibleRows().length / pageSize));
function pagedRows() {
  const start = (currentPage - 1) * pageSize;
  return visibleRows().slice(start, start + pageSize);
}

/* ---- Cells ---------------------------------------------------------------- */

const visibleColumns = () => COLUMNS.filter(c => !hiddenCols.has(c.key));

/**
 * Seats as a fraction plus a bar.
 *
 * The number is what is read and the bar qualifies it, so the number comes first —
 * the same order `ASM-01`'s pass rate uses. Tone is the operational reading: full
 * is a state to act on, nearly-full is a warning, and a cancelled session's seats
 * are history rather than a target.
 */
function seatsCell(s) {
  const taken = seatsTaken(s), max = s.capacityMax;
  const pct = max ? Math.min(100, Math.round((taken / max) * 100)) : 0;
  if (s.status === 'cancelled') {
    return `<span class="ilt-seats ilt-seats--void" data-tooltip="${taken} were registered when this was cancelled.">${taken} registered</span>`;
  }
  const tone = taken >= max ? 'error' : pct >= 80 ? 'in-progress' : 'success';
  const left = seatsLeft(s);
  const tip = taken >= max ? 'Full. No waitlist in this release, so registration is closed.'
            : `${left} seat${left === 1 ? '' : 's'} left of ${max}.`;
  return `<span class="ilt-seats" data-tooltip="${esc(tip)}">
      <span class="ilt-seats__num course-table__num">${taken}/${max}</span>
      <span class="sds-progress-bar sds-progress-bar--small sds-progress-bar--${tone}">
        <span class="sds-progress-bar__track"><span class="sds-progress-bar__fill" style="--sds-progress-value:${pct}%"></span></span>
      </span>
    </span>`;
}


/* Where it happens. An online session's "location" is its link, and saying
   "Online" with no link when one is required is the fault, not the label. */
function locationCell(s) {
  if (s.delivery === 'online') {
    return s.virtualLink
      ? `<span class="course-table__1line"><span class="ilt-link" data-tooltip="${esc(s.virtualLink)}">Online link</span></span>`
      : `<span class="ilt-missing" data-tooltip="An online session needs a joining link.">No link</span>`;
  }
  const room = roomById(s.roomId);
  if (!room) { return `<span class="ilt-missing" data-tooltip="An in-person session needs a room.">No room</span>`; }
  const over = s.capacityMax > room.capacity;
  return `<span class="ilt-room${over ? ' is-over' : ''}"
      data-tooltip="${esc(room.name)} · ${room.capacity} seats${over ? ` — this session is capped at ${s.capacityMax}, which the room cannot hold.` : ''}">
      ${esc(room.name)}</span>`;
}

/* `GLB-55` BESIDE THE EVENT'S NAME (owner call 2026-12-02: *"add
   unpublished changes marker for ILT table as well"*) — the mark `OBJ-01`,
   `ASM-01` and `CRS-01` already carry. An event is holding changes when any
   of its live sessions is: a session is what publishes (`DOM-145`). 🚩 The
   listing reads the SEED's `publishedWas`, the fact `DOM-145`'s baseline is
   built from, because nothing stores a session's held edits (§12.88) — so a
   publish in `ILT-02` does not clear this mark after a reload. Under `GLB-57`
   the tooltip says *pending approval*, as the builder's strip does. */
function eventChangeMark(ev) {
  if (!window.LMSChangeMark) { return ''; }
  /* A submission is waiting too when nothing on the seed row differs — a first
     publish, a cancellation, an event-only edit (2026-12-29). */
  const waiting = !!(window.LMSApproval && (LMSApproval.isPending('ilt', ev.id) || LMSApproval.reviewing('ilt', ev.id)));
  const held = waiting || (window.LMS_ILT_SESSIONS || []).some(s =>
    s.eventId === ev.id && s.publishedWas && s.status !== 'cancelled' && s.status !== 'draft');
  return LMSChangeMark.html({
    unpublished: held,
    /* Pending approval for the maker AND the checker (`GLB-57`'s approver
       side, 2026-12-02) — either way the edits are waiting on approval. */
    approval: !!(window.LMSApproval && (LMSApproval.needs('ilt', ev.id) || LMSApproval.reviewing('ilt', ev.id))),
  });
}

function cell(ev, c) {
  switch (c.key) {
    case 'expand': {
      const n = evSessions(ev).length;
      const on = expanded.has(ev.id);
      /* An event with no batch still gets the control, and it still opens — on
         an empty state that says what is missing. `ASM-01` withholds the chevron
         from a FOLDER, which has no question set by nature; an event with no
         sessions is a record with a gap, which is a different thing and the one
         an admin most needs to see. */
      return `<td class="course-table__cell--expand">
        <button class="asm-exp${on ? ' is-open' : ''}" data-ilt-expand="${esc(ev.id)}"
                type="button" aria-expanded="${on}"
                aria-label="${on ? 'Collapse' : 'Expand'} sessions in ${esc(ev.name)}"
                data-tooltip="${on ? 'Hide sessions' : (n ? `Show ${n} session${n === 1 ? '' : 's'}` : 'No sessions yet')}">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
        </button></td>`;
    }

    case 'select':
      return `<td class="course-table__cell--check"><input type="checkbox" class="course-table__checkbox" data-sel="${ev.id}" ${ev.selected ? 'checked' : ''} aria-label="Select ${esc(ev.name)}"></td>`;

    case 'title': {
      /* NO FLAG IN THIS COLUMN (owner call 2026-11-12: *"dont have this flag in
         first column"*). It counted the batches that needed attention, so it
         appeared on most rows at once and turned the name column — the one an
         admin scans to FIND a record — into a wall of amber that said nothing
         about which record was worse. The faults are not lost: each one is on
         its own batch in the nested row, named against the thing it is about,
         one expand away. */
      /* THE TITLE OPENS `ILT-03`; THE PENCIL EDITS (owner call 2026-11-11:
         *"clicking on a ILT takes user to a page where user can manage the
         waitlist and attendance for that ILT… We have done this when you click
         on a course"*).
         -------------------------------------------------------------------
         🚩 THIRD DESTINATION FOR THIS ONE BUTTON, AND THE FIRST THAT IS A PAGE.
         It opened `ILT-02` until 2026-09-21 — three routes to one editor — then
         `DOM-145`'s learner preview, on the reading that *what a learner is
         offered is the question you ask of a row*. That reading was right about
         the question and wrong about the answer being a PANEL: `CRS-01`'s title
         opens `CRS-10`, a record's own management page, and an event is the
         same kind of record. A row title that opens a transient overlay is the
         one title in the product you cannot bookmark, link or come back to.
         The learner preview is not lost — it is the kebab's *Preview*, which is
         where the 2026-09-21 call put its second route anyway. The count still
         opens the builder: unfolding the batches is exactly what it promises. */
      /* 🚩 SUPERSEDED 2026-12-15 — the code line is back (owner call: *"make
         this first column as title subtitle for the name and the unique code of
         that item"*), as `.cell-stack__sub--code`, the subtext every listing's
         first column now shares. The 09-21 note below is kept as the record.
         NO CODE LINE UNDER THE NAME (owner call 2026-09-21: *"remove the
         subheader text"*). `ILT-AML-01` is the tenant's own reference and it
         was printed on every row of the busiest column to be read by almost
         nobody — the Event column's job is the name. It is still SEARCHABLE
         (`matchesQuery` reads it) and still on the record in `ILT-02`, so
         nothing is lost but the line. */
      return `<td><span class="ilt-title-cell">
          <span class="ilt-title-cell__top"><a
             class="course-table__link ilt-title"
             href="${esc(LMSSpaceStore.go('ilt-management.html?id=' + encodeURIComponent(ev.id)))}"
             data-tooltip="Manage registrations and attendance"
             >${esc(ev.name)}</a>${eventChangeMark(ev)}</span>
          <span class="cell-stack__sub cell-stack__sub--code">${esc(ev.code || '—')}</span></span></td>`;
    }

    case 'folder': {
      if (refilingEventId === ev.id) {
        return `<td class="lo-cat-cell">${LMSDropdown.html({
          value: ev.folderId || '',
          placeholder: 'No category',
          options: (window.LMSFolders ? LMSFolders.tree() : [])
            .map(f => ({ value: f.id, label: f.name })),
          attrs: `data-ilt-folder="${esc(ev.id)}"`,
          ariaLabel: `Category for ${esc(ev.name)}`,
          create: window.LMSFolders ? {
            label: 'Add category',
            run: n => LMSFolders.add(n, null),
            failText: 'That could not be added.',
          } : null,
        })}</td>`;
      }
      const name = iltCategoryName(ev.folderId);
      return `<td class="lo-cat-cell">
        <span class="lo-cat">
          ${name
            ? `<span class="course-table__1line">${esc(name)}</span>`
            : '<span class="course-table__empty-cell">—</span>'}
          <button type="button" class="lo-rename__pencil" data-ilt-cat-edit="${esc(ev.id)}"
                  aria-label="Change the category for ${esc(ev.name)}"
                  data-tooltip="Change category">${ILT_PENCIL}</button>
        </span>
      </td>`;
    }

    case 'delivery': {
      const k = evDelivery(ev);
      const label = k === 'mixed' ? 'Mixed' : DELIVERY_LABEL[k];
      return `<td><span class="sds-pill ilt-delivery ilt-delivery--${k}"${
        k === 'mixed' ? ' data-tooltip="Some batches are in person and some are online."' : ''
      }>${label}</span></td>`;
    }

    /* THE COUNT, and the way in. It links rather than reading as text: the whole
       point of folding the batches away is that this is where you unfold them. */
    /* 🚩 THE COUNT UNFOLDS THE ROW; IT NO LONGER NAVIGATES (owner call
       2026-11-11: *"clicking on this should expand the row to show nested
       table"*).
       -----------------------------------------------------------------------
       This is the promise the cell has been making since 2026-09-21, when the
       title took the learner preview and the note here read: *The count still
       opens the builder: unfolding the batches is exactly what it promises.*
       That was the honest reading of a cell whose destination was the only
       place batches could be seen. Now they can be seen HERE, and a control
       labelled *3 sessions* that leaves the page to show you three sessions is
       a link apologising for a missing fold.
       🚩 IT IS A BUTTON, NOT A LINK, and it keeps `.course-table__link`'s
       appearance. The element has to match what it does — a count that opens a
       disclosure is not a navigation, and leaving it an `<a href>` would put a
       real URL in the status bar, in the middle-click menu and in
       *Open in new tab*, all of which would now go somewhere the click does
       not. The pencil and the title still reach `ILT-02`, so nothing lost a
       route.
       🚩 THE TOOLTIP SAYS BOTH THINGS — what the click does and the fact the
       cell was already carrying, because *2 still to run* is the reason an
       admin looks at this column and it must not be spent on the new verb. */
    case 'usedIn':
      return `<td>${window.LMSUsedIn
        ? LMSUsedIn.cellHtml(evUsedIn(ev), { attr: 'data-ilt-usedin', id: ev.id })
        : '<span class="course-table__empty-cell">—</span>'}</td>`;

    case 'sessions': {
      const n = evSessions(ev).length;
      const up = evUpcoming(ev).length;
      const on = expanded.has(ev.id);
      if (!n) {
        return `<td><span class="course-table__empty-cell"
          data-tooltip="No batches yet — open the event to add one.">None yet</span></td>`;
      }
      return `<td><button type="button" class="course-table__link ilt-count"
        data-ilt-expand="${esc(ev.id)}" aria-expanded="${on}"
        data-tooltip="${esc(`${on ? 'Hide the sessions' : 'Show the sessions'} · ${up} still to run`)}"
        >${n} session${n === 1 ? '' : 's'}</button></td>`;
    }

    case 'next': {
      const nx = evNext(ev);
      if (!nx) {
        return `<td><span class="course-table__empty-cell"
          data-tooltip="Nothing upcoming — every batch has run, or none has a date yet.">—</span></td>`;
      }
      const st = startOf(nx);
      const today = sameDay(st, NOW);
      return `<td><span class="ilt-date${today ? ' is-today' : ''}"
        data-tooltip="${esc(`${nx.title} · ${dateLabel(st)} ${timeLabel(st)}`)}">${dateLabel(st)}</span></td>`;
    }

    /* `GLB-34`'s **lead** variant — the same cell `CRS-01`'s Contributors column
       draws (owner call 2026-09-21: *"use the same component used in the
       contributor column in the courses table"*). A named first instructor with
       `+N` beside it, rather than the overlapped stack this column used to
       carry: a column of faces answers "how many" and a column of names answers
       "who", and "who" is the question asked of a table of records. `ILT-02`'s
       session head keeps the stack — a card has no room for a name.
       The UNION across batches: an offering taught by three people in rotation
       is taught by three people. */
    case 'instructor':
      return `<td>${LMSPeople.cell(evInstructors(ev), {
        label: 'Instructors',
        lead: true,
        empty: 'Unassigned',
        emptyTip: 'No batch of this event has an instructor yet.',
      })}</td>`;

    /* Summed across the batches that can still take anyone. Two numbers an admin
       reads as one: how many seats this offering has put out, and how many are
       taken. */
    case 'seats': {
      const { taken, cap } = evSeats(ev);
      if (!cap) {
        return `<td><span class="course-table__empty-cell"
          data-tooltip="No capacity set on any batch.">—</span></td>`;
      }
      const pct = Math.min(100, Math.round((taken / cap) * 100));
      const tone = pct >= 100 ? 'full' : pct >= 80 ? 'warn' : 'ok';
      return `<td><span class="ilt-seats" data-tooltip="${esc(
        `${taken} registered of ${cap} seats, across ${evSessions(ev).filter(x => x.status !== 'cancelled').length} batches.`)}">
        <span class="ilt-seats__num course-table__num">${taken} / ${cap}</span>
        <span class="ilt-seats__bar" aria-hidden="true"><span class="ilt-seats__fill is-${tone}" style="width:${pct}%"></span></span>
      </span></td>`;
    }

    case 'provider':  return `<td><span class="ilt-provider">${esc(ev.provider || '—')}</span></td>`;

    /* `course-table__contributor` + `__avatar` are the registered classes, and
       the avatar is a positioned 24px frame with the image INSIDE it — not an
       `<img>` wearing the avatar class. One renderer for both people columns,
       `OBJ-01`'s rule: a second copy of this markup is how one of them ends up
       with the picture unclipped. */
    /* The CREATOR since 2026-11-24, when the header went back to *Created by*;
       `GLB-51` backfills `createdBy` from `owner`, so seeded events still draw. */
    case 'createdBy':  return iltPersonCell(ev.createdBy || ev.owner);
    case 'modifiedBy': return iltPersonCell(ev.modifiedBy || ev.owner);
    /* One date renderer for both — `Created on` and `Last modified on` are the
       same cell from different fields, and a second copy is how one of them
       ends up on a different format. */
    case 'createdAt':    return iltDateCell(ev.createdAt);
    case 'lastModified': return iltDateCell(ev.lastModified);

    case 'status': {
      /* The EVENT's badge — `GLB-51`'s labels and tones, which are `ILT-02`'s
         crumb badge and `OBJ-01`'s and `ASM-01`'s columns, all one map. */
      const m = evStatusMeta(ev);
      const bySpace = window.LMSSpaceStore && LMSSpaceStore.archivedBySpace
        && LMSSpaceStore.archivedBySpace(ev);
      return `<td><span class="course-table__status" data-tone="${m.tone}"${
        bySpace ? ' data-tooltip="Archived with its space — the event\u2019s own status is unchanged."' : ''
      }>${m.label}</span></td>`;
    }

    case 'sessionState': {
      const m = STATUS_META[evStatus(ev)];
      const counts = evSessions(ev).length;
      return `<td><span class="course-table__status" data-tone="${m.tone}"${
        counts ? ` data-tooltip="${esc('The liveliest state across ' + counts + ' batch' + (counts === 1 ? '' : 'es') + '.')}"` : ''
      }>${m.label}</span></td>`;
    }
    default: return '<td></td>';
  }
}

/**
 * Row actions — Roster · Edit · kebab.
 *
 * EDIT IS LIVE as of 2026-09-09 (owner call: *"wire the edit icon for ILTs to the
 * builder now that we have the ILT creation flow"*). It opens `ILT-02` on this
 * event — the same destination the row's title and its session count use, because
 * there is one place an ILT is edited and three ways into it is not three places.
 *
 * The other two stay inert and say why: the roster is `ILT-03` and the kebab's
 * actions (duplicate, archive) have no owner yet. A disabled control that names
 * its surface is honest; a live one that swallows the click is not.
 */
const ROW_ACTIONS = ev => `<td class="course-table__cell--actions"><div class="row-actions">
  ${/* NO EYE (owner call 2026-09-21: *"move the preview icon inside the kebab
       menu"*). The learner preview is now the TITLE's job and the kebab keeps
       it as a named row — two routes to it, neither of them a third sticky icon
       on every row. `DOM-145` still owns the panel either way: this page mounts
       the component headlessly and asks it, so there is one preview in the
       product and not a listing's copy of one. */''}
  <a class="row-actions__btn" href="${esc(LMSSpaceStore.go('ilt-event.html?id=' + encodeURIComponent(ev.id)))}"
     data-tooltip="Edit this event and its sessions" aria-label="Edit ${esc(ev.name)}">
    <svg class="row-actions__icon" viewBox="-0.7 -0.7 25.4 25.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
  </a>
  <div class="row-actions__kebab-wrap">
    <button class="row-actions__btn" type="button" data-ilt-act="menu" data-ilt-id="${esc(ev.id)}"
            aria-haspopup="menu" aria-expanded="false" data-tooltip="More actions"
            aria-label="More actions for ${esc(ev.name)}">
      <svg class="row-actions__icon" viewBox="-0.25 -0.25 24.5 24.5" fill="currentColor"><circle cx="12" cy="5" r="1.55"/><circle cx="12" cy="12" r="1.55"/><circle cx="12" cy="19" r="1.55"/></svg>
    </button>
  </div>
</div></td>`;

/* ---- Render --------------------------------------------------------------- */

const SORT_ICO = '<span class="sort-ico"><svg width="10" height="14" viewBox="0 0 10 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline class="sort-up" points="2 5.5 5 2.5 8 5.5"/><polyline class="sort-down" points="2 8.5 5 11.5 8 8.5"/></svg></span>';


/* =============================================================================
   `DOM-91.I` · THE NESTED SESSION TABLE — an event unfolds into its batches
   -----------------------------------------------------------------------------
   Owner call 2026-11-11: *"ILTs will have expandable rows which will show
   sessions list as well with nested different columns which are relevant to
   sessions like number of seats, instructors, capacity, no. of slots, etc."*,
   with `[Figma DuPLkPMVKuVkX7ljVIgDp7 913-33086]` — SDS Data Table · nested — as
   the pattern.

   🚩 IT IS `DOM-91`, NOT A NEW COMPONENT. `ASM-01` has expanded an assessment
   into its questions since 2026-08-20 and the anatomy is already settled there:
   a chevron in its own column beside the checkbox, the parent row tinted while
   open, and a child TABLE inside one full-width cell with its own header and its
   own columns. The SDS node draws the same three things, which is the useful
   confirmation — what this file takes from the node is the detail `ASM-01`
   predates: the child block is a BORDERED, ROUNDED container inset inside the
   tint rather than a bare table, and its header carries the listing's own tint
   rather than a second blue.

   🚩 WHY NESTED AND NOT A WIDER TABLE, which is the same argument `DOM-91`
   makes about questions and is worth restating because it decides the columns:
   the parent row answers *is this offering healthy* — how many batches, when is
   the next one, how full across all of them. A child row answers *can this
   batch run* — its own date, its own room, its own instructor, its own seats.
   Those are different questions, so they get different columns; a single table
   wide enough for both would answer neither.

   🚩 AND IT IS WHY THE EVENT'S OWN CELLS STAY AS THEY ARE. *Next session*,
   *Instructors* and *Seats* on the parent are UNIONS across batches, and the
   nested table is where the union comes apart. Replacing them with the first
   batch's values would make the row a lie about an event with three.
   ============================================================================= */

/* Which events are unfolded. Not persisted and not on the record: it is a
   property of looking, like `ASM-01`'s and like `CRS-10`'s event accordion. */
const expanded = new Set();

/* A batch's columns. SIX, and the two the parent cannot express are why this
   exists at all: WHERE and WHEN, which are per-batch by definition.
   🚩 *Slots* IS IN BECAUSE THE OWNER ASKED FOR IT and it is honest here, though
   it reads `1` on every seeded row — the flat `ilt_session` seed predates the
   slot level, so `fromSeed` derives exactly one sitting per session. A batch
   that genuinely meets twice will say 2 the moment the store exists. Recorded
   with the rest of the ILT gaps rather than hidden by dropping the column. */
/* 🚩 *Session* IS FIXED AND *Location* IS THE FLUID ONE — not the other way
   round, which is how this started. Under `table-layout: fixed` a table that
   is wider than the sum of its `<col>` widths scales EVERY sized column up to
   fill the row, so pinning Session at 220 while the rest stayed fixed just
   gave it 244 at 1440. Exactly one column has to absorb the slack, and
   Location is the one that can: its text already clips through
   `.ilt-nest__wt`, where the owner's ask was that Session stop eating the row
   on a long batch name. */
const NEST_COLUMNS = [
  { key: 'session',    label: 'Session',     width: 300 },
  { key: 'when',       label: 'When',        width: 170 },
  { key: 'where',      label: 'Location',    width: null },
  { key: 'instructor', label: 'Instructor',  width: 170 },
  { key: 'slots',      label: 'Slots',       width: 70 },
  { key: 'seats',      label: 'Seats',       width: 150 },
  { key: 'status',     label: 'Status',      width: 110 },
];

/* How many sittings a batch has. Read through `DOM-145`'s own migration so this
   column tracks the record rather than the seed's shape — see the note above. */
function slotCount(s) {
  if (!window.LMSIltBuilder) { return 1; }
  const rec = LMSIltBuilder.fromSeed(s.eventId);
  const hit = (rec && rec.sessions || []).find(x => x.id === s.id);
  return hit ? (hit.slots || []).length : 1;
}

function nestSessionRow(s) {
  const st = startOf(s);
  const dated = s.startAt && !isNaN(st);
  const online = s.delivery === 'online';
  const people = (s.instructorIds || []).map(instructorById).filter(Boolean);
  const m = STATUS_META[s.status] || STATUS_META.draft;
  const n = slotCount(s);

  return `<tr${s.status === 'cancelled' ? ' class="ilt-row--cancelled"' : ''}>
    <td>
      <span class="ilt-nest__name">
        ${/* The batch's own faults, on the batch — the parent's flag counts
             these and this is where the count comes apart into reasons. */''}
        ${faults(s).length
          ? `<span class="ilt-flag" tabindex="0" role="note"
                   data-tooltip="${esc(faults(s).map(f => f.text).join(' · '))}"
                   aria-label="This session needs attention">
               <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 3l9.5 17H2.5L12 3z"/><path d="M12 10v4M12 17v.5"/></svg>
             </span>`
          : ''}
        ${/* 🚩 NO UNCONDITIONAL `data-tooltip` HERE. `GLB-16` never overwrites a
             tooltip somebody else set, so a hard-coded one would have made the
             measured rule a no-op — and a tooltip that repeats a name you can
             already read in full is noise on every short row. `markTruncated`
             adds it only where the text is actually cut. */''}
        <span class="ilt-nest__title">${esc(s.title || 'Untitled session')}</span>
      </span>
      ${s.code ? `<span class="ilt-nest__code">${esc(s.code)}</span>` : ''}
    </td>
    <td>${dated
      ? `<span class="ilt-nest__when">${esc(dateLabel(st))}<span class="ilt-nest__sub">${esc(timeLabel(st))}</span></span>`
      : '<span class="course-table__empty-cell" data-tooltip="No date set on this batch.">—</span>'}</td>
    <td><span class="ilt-nest__where">
      <span class="iev-slot__mark${online ? ' is-online' : ''}" aria-hidden="true">
        ${online
          ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M15 10.5 21 7v10l-6-3.5z"/><rect x="3" y="6" width="12" height="12" rx="2"/></svg>'
          : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21.5s7-5.9 7-11.5a7 7 0 1 0-14 0c0 5.6 7 11.5 7 11.5Z"/><circle cx="12" cy="10" r="2.5"/></svg>'}
      </span>
      <span class="ilt-nest__wt">${esc(online
        ? 'Online'
        : (roomById(s.roomId) || {}).name || 'No room yet')}</span>
    </span></td>
    <td>${LMSPeople.cell(people, { label: 'Instructor', lead: true, empty: 'Unassigned' })}</td>
    ${/* Tabular, and tooltipped with what the number means — a column of 1s is
         only confusing if nothing says why. */''}
    <td><span class="course-table__num"
              data-tooltip="${n === 1 ? 'Meets once.' : `Meets ${n} times.`}">${n}</span></td>
    <td>${seatsCell(s)}</td>
    <td><span class="course-table__status" data-tone="${m.tone}">${esc(m.label)}</span></td>
  </tr>`;
}

function nestedRow(ev, colspan) {
  const list = evSessions(ev).slice().sort((a, b) => {
    const x = a.startAt || '', y = b.startAt || '';
    if (!x && !y) { return 0; }
    if (!x) { return 1; }
    if (!y) { return -1; }
    return x.localeCompare(y);
  });

  const body = list.length
    ? `<table class="ilt-nest__table">
         <colgroup>${NEST_COLUMNS.map(c => `<col${c.width ? ` style="width:${c.width}px"` : ''}>`).join('')}</colgroup>
         <thead><tr>${NEST_COLUMNS.map(c => `<th>${esc(c.label)}</th>`).join('')}</tr></thead>
         <tbody>${list.map(nestSessionRow).join('')}</tbody>
       </table>`
    /* An event with no batch cannot be registered for, so the empty state is
       the next action rather than a shrug — `DOM-91`'s own rule. */
    : `<div class="ilt-nest__table ilt-nest__empty">
         <strong>No sessions yet</strong>
         Nobody can register for this event until it has a batch with a date, a room and an instructor.
       </div>`;

  return `<tr class="ilt-nest-row" data-nest="${esc(ev.id)}">
    <td class="ilt-nest__cell" colspan="${colspan}"><div class="ilt-nest">${body}</div></td>
  </tr>`;
}

function renderTable() {
  const COLS = visibleColumns();
  document.querySelector('.course-table').className =
    'course-table' + (density !== 'comfort' ? ' course-table--' + density : '');

  /* 80 — DOWN FROM 104 (2026-09-21). 104 paid for three icons; the eye left
     when the title took the learner preview, so the row carries the same pencil
     and kebab every other listing does and takes the same width. `table-layout`
     is fixed, so this `<col>` is what sizes the sticky cell: left at 104 the
     column kept 24px of dead space to the left of the pencil. */
  $('colgroup').innerHTML = COLS.map(c => `<col style="width:${c.width}px">`).join('')
    + '<col style="width:80px">';
  $('thead').innerHTML = '<tr>' + COLS.map(c => c.key === 'select'
    ? '<th class="course-table__cell--check"><input type="checkbox" class="course-table__checkbox" id="selAll" aria-label="Select all events"></th>'
    : `<th class="sortable${sortKey === c.key ? (sortDir === 'asc' ? ' is-sorted-asc' : ' is-sorted-desc') : ''}" data-sort="${c.key}" style="text-align:${c.align || 'left'}" aria-sort="${sortKey === c.key ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}" data-tooltip="Sort by ${esc(c.label)}">${esc(c.label)}${SORT_ICO}</th>`
  ).join('') + '<th class="course-table__cell--actions">Actions</th></tr>';

  $('iltTable').style.minWidth = (COLS.reduce((n, c) => n + c.width, 0) + 104) + 'px';

  const rows = pagedRows();
  $('tbody').innerHTML = rows.length
    /* ONE class attribute. Two — selected and cancelled — and the parser keeps the
       first and silently drops the second, so a cancelled row would never dim. */
    ? rows.map(ev => {
        const open = expanded.has(ev.id);
        const cls = [ev.selected && 'course-table__row--selected',
                     open && 'course-table__row--expanded',
                     evStatus(ev) === 'cancelled' && 'ilt-row--cancelled'].filter(Boolean).join(' ');
        return `<tr${cls ? ` class="${cls}"` : ''}>${
          COLS.map(c => cell(ev, c)).join('')}${ROW_ACTIONS(ev)}</tr>`
          /* The child is a SIBLING row, not a nested table inside the parent's
             cell: a `<tr>` cannot contain another `<tr>`, and the colspan is
             every visible column plus the sticky actions one. */
          + (open ? nestedRow(ev, COLS.length + 1) : '');
      }).join('')
    : `<tr><td colspan="${COLS.length + 1}" class="qbk-empty">${emptyStateHtml()}</td></tr>`;

  /* 🚩 THE CHILD IS SIZED TO THE VIEWPORT, NOT TO ITS CELL — `DOM-91`'s rule and
     its reason: the cell spans every parent column, which on this table is well
     past 1600px, so a `width: 100%` child stretched to match and pushed its own
     columns off screen. Sticky-left plus a measured width keeps it in view while
     the parent's columns scroll under the same gesture. */
  const sc = document.querySelector('.course-table__scroll');
  if (sc) { sc.style.setProperty('--ilt-nest-w', sc.clientWidth + 'px'); }

  const n = visibleRows().length;
  $('totalLabel').textContent = `${n} Event${n === 1 ? '' : 's'}`;
  markTruncated();
  renderPagination();
  /* `DOM-132`'s listing empty state (2026-10-06, owner: *"follow the same empty
     state UI and handling for all other pages as well"*). The behaviour — which
     chrome to hide, which of the two empties this is, when the walkthrough may
     play — lives in `forListing`; this supplies only the three facts the page
     knows about itself. */
  if (window.LMSEmptyState && LMSEmptyState.forListing) {
    LMSEmptyState.forListing({
      id: 'iltEmpty',
      page: 'ilt-sessions.html',
      shell: '.course-listing__shell',
      toolbar: '.course-listing__toolbar',
      count: visibleRows().length,
      narrowed: !!searchTerm.trim() || activeFilterCount() > 0,
      noMatchTitle: 'No events match',
    });
  }
  renderBulkBar();

  const all = rows.length > 0 && rows.every(ev => ev.selected);
  const sa = $('selAll');
  if (sa) { sa.checked = all; sa.indeterminate = rows.some(ev => ev.selected) && !all; }
}

/* Names the reason the table is empty, because the fix differs for each — and on
   this page the commonest reason is the time range, not a filter. */
function emptyStateHtml() {
  if (searchTerm.trim()) {
    return `<strong>Nothing matches “${esc(searchTerm.trim())}”</strong>
            <span>Search covers events, their categories, and the sessions,
                  instructors and rooms under them.</span>`;
  }
  if (activeFilterCount()) {
    return `<strong>No events match these filters</strong><span>Clear one to widen the list.</span>`;
  }
  return `<strong>No ILT events yet</strong>
          <span>Create one, and its sessions live inside it.</span>`;
}

/* A tooltip only where the text is actually cut off — the same measured rule
   `CRS-01` and `QBK-01` use, applied to the three columns that can overflow. */
function markTruncated() {
  /* `GLB-16` now. The hand-rolled version this replaces had two special cases —
     skip an `.ilt-event` that already carries a tooltip, and only ever clear an
     `.ilt-title` — and the module's own rule covers both by construction: it
     never overwrites a tooltip somebody else set, and it only removes the ones
     it set itself (which is what `data-tooltip-truncated` marks). */
  if (!window.LMSTooltip) { return; }
  /* 🚩 THE NESTED TABLE'S TWO TRUNCATING CELLS JOIN THE LIST (owner call
     2026-11-11: *"the content in this column is overflowing, truncate and show
     full in hover tooltip"*). A child row is in `tbody` like any other, so the
     same measured rule covers it — and it has to, because the nested columns
     are FIXED widths (`NEST_COLUMNS`) holding free text: *Delhi NCR · Conference
     Hall B* is longer than any width that leaves room for the five columns
     beside it, so clipping there is by construction rather than by accident.
     🚩 CALLED AGAIN ON EVERY EXPAND, not only on first render — `renderTable`
     runs on the chevron, which is what makes this work without its own hook. */
  LMSTooltip.markTruncated($('tbody'), '.ilt-title, .ilt-event, .ilt-nest__wt, .ilt-nest__title, .ilt-nest__code');
}
window.addEventListener('resize', markTruncated);

/* ---- Row actions ----------------------------------------------------------
   The eye and the kebab, both answered by the component that owns the thing
   they act on. Nothing here re-implements a panel or a rule: `DOM-145` has the
   learner preview, and B6.9 has the delete rule.
   ========================================================================== */

/* THE PREVIEW, MOUNTED HEADLESSLY. `DOM-145`'s preview belongs to a builder
   instance, and this page has no builder — so it mounts one into a detached
   node purely to borrow the panel, and destroys it when the panel closes. The
   alternative was a second copy of the learner's screen on this page, which is
   the thing every extraction this week has been avoiding. */
let previewBuilder = null;
function openEventPreview(ev) {
  if (!window.LMSIltBuilder) { toast('The ILT builder is not loaded on this page.'); return; }
  const record = LMSIltBuilder.fromSeed(ev.id);
  if (!record) { toast('That event is no longer in the module.'); return; }
  if (previewBuilder) { previewBuilder.destroy(); previewBuilder = null; }
  /* Detached, not hidden: the builder renders its card into this node and
     nothing ever puts it in the document, so there is no second copy of the
     event on screen and nothing to hide with CSS. */
  const host = document.createElement('div');
  previewBuilder = LMSIltBuilder.mount(host, {
    record,
    onPreviewClose: () => {
      if (previewBuilder) { previewBuilder.destroy(); previewBuilder = null; }
    },
  });
  previewBuilder.openPreview();
}

/* =============================================================================
   THE ROW KEBAB — `GLB-52`'s LIST NOW (owner call 2026-11-12)
   -----------------------------------------------------------------------------
   *"implement same actions and functionalities like Learning object and
   Assessments table for ILT as well"*. The menu was three items — Preview, Add
   a session, and a Delete that is disabled on most rows — against `OBJ-01`'s
   and `ASM-01`'s nine. Everything that acts on the EVENT RECORD is the module's
   now, which is the same split both other listings make and for the same
   reason: the verbs are identical across three entities and the LISTS are not.

   NO EDIT, still (owner call 2026-09-21: *"since we have edit outside, remove
   it from the kebab menu"*) — the row's pencil is two icons away.

   THREE BRANCHES STAY HERE, and each needs something `GLB-52` has not got:

     preview       `DOM-145`'s learner panel, which belongs to a BUILDER
                   INSTANCE. This page has none, so `openEventPreview` mounts
                   one headlessly — a module with no DOM cannot.
     add-session   opens the builder with an intention (owner call 2026-09-09),
                   which is a navigation this page owns.
     move_folder   acts on a multi-select and opens `GLB-29` over this page's id
                   set. 🚩 THE KEY IS `move_folder`, the same name `OBJ-01` and
                   `ASM-01` dispatch on, and on all three it now opens the SPACE
                   picker — see `openIltMoveToSpace`.

   Everything else — Copy link, Audit log, Clone, the four status verbs, Delete
   — goes to `LMSIltActions.run`, which returns false for anything it does not
   answer. That is what makes the three above a list rather than a guess.

   B6.9's delete rule is unchanged and is now stated by the module: *"Delete an
   event — blocked while any session exists or any course places it. Archive
   instead."* The count comes from this page, because sessions are assembled
   here. */
function openEventMenu(ev, anchorEl) {
  if (!window.LMSIltActions) { return; }
  const items = LMSIltActions.menuFor(ev, 'row', {
    sessionCount: evSessions(ev).length,
    /* 🚩 PLACEMENTS ARE NOT COUNTED YET and the omission is deliberate rather
       than forgotten. B6.9 blocks a delete on *any course places it*, and
       nothing in the preview resolves an event id to the courses that place it
       — `LMSUsedIn` answers for objects. Passing 0 would be a claim; passing
       nothing says *none known*, which is what the module's doc states and what
       is true. §12.88 territory: when the usage graph covers events this is one
       argument. */
    spaceArchived: !!(window.LMSSpaceStore && LMSSpaceStore.archivedBySpace
      && LMSSpaceStore.archivedBySpace(ev)),
  });
  LMSMenu.open(anchorEl, items, v => {
    if (v === 'preview') { openEventPreview(ev); return; }
    /* Adding a session happens in the builder, where the panel that collects the
       critical details is (owner call 2026-09-09) — so this is Edit with an
       intention, not a second creation route. */
    if (v === 'add-session') {
      location.href = LMSSpaceStore.go(`ilt-event.html?id=${encodeURIComponent(ev.id)}`);
      return;
    }
    if (v === 'move_folder') { openIltMoveToSpace([ev.id]); return; }
    LMSIltActions.run(v, ev, {
      /* The batches, for the two verbs that have something to say about them:
         Archive counts who is booked, Publish counts what is still draft. */
      sessions: evSessions(ev),
      /* A clone lands on the original's shelf, so the admin should be looking
         at the page it landed on — which is this one, re-read. */
      onCloned: () => { currentPage = 1; },
      /* A delete can empty the last page; staying there shows an empty grid
         under a pager that says there are records. */
      onRemoved: () => { currentPage = 1; },
    });
  }, { align: 'right' });
}

/* MOVE TO A SPACE — `GLB-29` in `mode: 'spaces'`, which already answers for
   objects (`OBJ-01`, owner call 2026-09-09), courses (`CRS-01`/`CRS-10` and
   `CRS-03`) and assessments (`ASM-01`, earlier today). This is the fourth
   ENTITY and the kind is `'ilt'`. The module owns the picker and every
   legality rule; this page owns what a move WRITES (`GLB-32.place`) and the
   sentence that reports it.

   🚩 THE KIND IS `'ilt'`, which is `GLB-32`'s key for `iltEventIds`. The
   membership lists are per kind, so the literal decides which array is read for
   the origin and which one is written on the move — `OBJ-01` records what a
   wrong one costs: the record vanishes from both spaces. */
function openIltMoveToSpace(ids) {
  if (!window.LMSSpaceStore || !window.LMSMoveTo) { return; }
  LMSMoveTo.open({
    ids: ids,
    mode: 'spaces',
    noun: 'events',
    itemSpaceId: id => {
      const sp = LMSSpaceStore.spaceOf('ilt', id);
      return sp ? sp.id : null;
    },
    onMoveItems: (moveIds, spaceId, where) => {
      /* 🚩 THE PAGE'S ROW, NOT THE STORE'S RECORD. `eventById` answers from
         `GLB-51`, and a stored event has no `sessions` — `buildEvents` hangs
         those off the row. Resolving from the store made the log entry below
         say *Moved to X.* on an offering with three batches and drop the clause
         that says they went too. */
      const moved = moveIds.map(id => events.find(ev => ev.id === id) || eventById(id)).filter(Boolean);
      if (!moved.length) { return; }
      moved.forEach(ev => LMSSpaceStore.place('ilt', ev.id, spaceId));
      /* A MOVE IS AN ACCESS CHANGE, which is why it is logged at all: the space
         is the boundary that decides who can reach the record (`GLB-32`), so
         moving one changes who can see it without changing anything on the
         record itself. 🚩 AND IT MOVES THE BATCHES WITH IT — a session belongs
         to a space THROUGH its event (see the boot scope below), so every
         registration under this offering changes hands in one click. The log
         entry says so; one line of history for a move that large is the least
         this can do. */
      if (window.LMSIltActions) {
        const tail = moved.length > 1 ? ` As part of a bulk action on ${moved.length} events.` : '';
        moved.forEach(ev => {
          const n = evSessions(ev).length;
          LMSIltActions.log(ev, 'ilt.moved', `Moved to ${where}.${
            n ? ` Its ${n} session${n === 1 ? '' : 's'} moved with it.` : ''}${tail}`);
        });
      }
      const n = moved.length;
      clearSelection();
      reloadFromStore();
      currentPage = 1;
      renderTable();
      /* A WAY ONWARD TO WHERE IT WENT (`GLB-13`, owner call 2026-10-21) — the
         record leaves this listing the moment the move lands, so the toast is
         the only thing on screen that still knows where it is. Suppressed where
         it would be a lie: no destination, or a destination that is the space
         already in the URL. */
      const msg = n === 1 ? `“${moved[0].name}” moved to ${where}.`
                          : `${n} events moved to ${where}.`;
      const elsewhere = spaceId && spaceId !== LMSSpaceStore.currentId();
      toast(msg, elsewhere ? {
        actionLabel: 'Go to space',
        onAction: () => { location.href = LMSSpaceStore.link('ilt-sessions.html', spaceId); },
      } : undefined);
    },
  });
}

/* Re-read the store and rebuild the rows. 🚩 `ILT-01` HOLDS COPIES: `events` is
   assembled by `buildEvents` out of scoped sessions and store records, so a
   `GLB-52` write lands in `GLB-51` and is invisible here until the rows are
   rebuilt. The same reason `ASM-01.syncFromStore` exists, with one extra: the
   SESSION scope is keyed on event membership, so a move or a delete changes
   which batches belong to this page at all. */
function reloadFromStore() {
  sessions = LMSSpaceStore
    .scope('ilt', (window.LMS_ILT_SESSIONS || []), s => s.eventId)
    .map(s => ({ ...s, selected: false }));
  buildEvents();
}

document.addEventListener('click', e => {
  /* The count opens `DOM-129` — the panel `OBJ-01` and `ASM-01` open. A zero
     is not a control (the shared cell draws it as plain text). */
  const ui = e.target.closest('[data-ilt-usedin]');
  if (ui) {
    e.stopPropagation();
    const ev = events.find(x => x.id === ui.dataset.iltUsedin) || eventById(ui.dataset.iltUsedin);
    if (ev && window.LMSUsedIn) {
      const entries = evUsedIn(ev);
      LMSUsedIn.open({ title: ev.name, kind: 'ILT', claimed: entries.length, entries });
    }
    return;
  }
  const exp = e.target.closest('[data-ilt-expand]');
  if (exp) {
    const id = exp.getAttribute('data-ilt-expand');
    if (expanded.has(id)) { expanded.delete(id); } else { expanded.add(id); }
    renderTable();
    return;
  }
  const btn = e.target.closest('[data-ilt-act]');
  if (!btn) { return; }
  const ev = events.find(x => x.id === btn.dataset.iltId);
  if (!ev) { return; }
  /* 🚩 `preview` CAME OFF THIS SWITCH ON 2026-11-11 with the button that sent
     it — the row title is an anchor to `ILT-03` now, and the learner preview
     reaches `openEventPreview` from the kebab's own entry instead. A branch
     kept "just in case" on a hook nothing emits is a branch nobody will ever
     see fail. */
  if (btn.dataset.iltAct === 'menu') { openEventMenu(ev, btn); }
});

/* ---- Pagination (DOM-71) -------------------------------------------------- */

function pageWindow() {
  const total = totalPages();
  if (total <= 7) { return Array.from({ length: total }, (_, i) => i + 1); }
  const out = [1], start = Math.max(2, currentPage - 1), end = Math.min(total - 1, currentPage + 1);
  if (start > 2) { out.push('…'); }
  for (let p = start; p <= end; p++) { out.push(p); }
  if (end < total - 1) { out.push('…'); }
  out.push(total);
  return out;
}
function renderPagination() {
  const total = visibleRows().length;
  const from = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const to = Math.min(currentPage * pageSize, total);
  $('pgCount').textContent = total === 0 ? '0 records' : `${from}–${to} of ${total} records`;
  const PREV = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>';
  const NEXT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>';
  $('pgPages').innerHTML =
    `<button class="page-btn page-btn--arrow" data-page="prev" ${currentPage <= 1 ? 'disabled' : ''} aria-label="Previous page">${PREV}</button>` +
    pageWindow().map(p => p === '…'
      ? '<span class="page-ellipsis">…</span>'
      : `<button class="page-btn${p === currentPage ? ' is-active' : ''}" data-page="${p}">${p}</button>`).join('') +
    `<button class="page-btn page-btn--arrow" data-page="next" ${currentPage >= totalPages() ? 'disabled' : ''} aria-label="Next page">${NEXT}</button>`;
}
$('pgPages').addEventListener('click', e => {
  const btn = e.target.closest('[data-page]');
  if (!btn || btn.disabled) { return; }
  const v = btn.dataset.page;
  currentPage = v === 'prev' ? Math.max(1, currentPage - 1)
             : v === 'next' ? Math.min(totalPages(), currentPage + 1)
             : Number(v);
  renderTable();
});
$('pgSize').addEventListener('change', e => { pageSize = Number(e.target.value); currentPage = 1; renderTable(); });

/* ---- Sorting ------------------------------------------------------------- */

$('thead').addEventListener('click', e => {
  const th = e.target.closest('th.sortable');
  if (!th) { return; }
  const key = th.dataset.sort;
  if (sortKey === key) {
    if (sortDir === 'asc') { sortDir = 'desc'; } else { sortKey = null; sortDir = 'asc'; }
  } else { sortKey = key; sortDir = 'asc'; }
  currentPage = 1;
  renderTable();
});

/* ---- Selection & bulk strip (DOM-72) ------------------------------------- */

const allPagesSelected = () => {
  const v = visibleRows();
  return v.length > 0 && v.every(ev => ev.selected);
};

function renderBulkBar() {
  const n = selectedEvents().length;
  $('bulkBar').hidden = n === 0;
  if (n === 0) { closeBulkMenus(); return; }
  $('babCount').textContent = n;
  $('babTotal').textContent = visibleRows().length;
  $('babSelectAll').textContent = allPagesSelected() ? 'Clear selection' : 'Select all';
  /* Nothing cancellable in the selection means the leading action would do
     nothing — disabled with the reason, rather than a button that shrugs. */
  /* The selection is EVENTS and the action is on their SESSIONS — cancelling an
     offering means cancelling the batches people are booked on, and `ILT-05` is
     written against session ids. The count says sessions for that reason. */
  const cancellable = selectedSessions().filter(canCancel);
  const btn = $('bulkCancelSessions');
  btn.disabled = !cancellable.length;
  btn.setAttribute('data-tooltip', cancellable.length
    ? `Cancel ${cancellable.length} session${cancellable.length === 1 ? '' : 's'} under ${n} event${n === 1 ? '' : 's'}`
    : 'Nothing here can be cancelled — completed and already-cancelled sessions are records.');
  renderBulkStatusMenu();
}

/* ---- The primary's menu, built from the selection ------------------------
   `OBJ-01`'s and `ASM-01`'s `renderBulkStatusMenu`, with ONE deliberate
   difference, and it is worth stating because it looks like an omission.

   🚩 THOSE TWO PAGES GATE THE CHECKBOXES: ticking a Published row disables
   every row of another status, so a selection is one status by construction and
   the menu simply reads it. THIS PAGE CANNOT, because its selection drives
   SESSION verbs as well — *Cancel sessions* across a draft event and a
   published one is an ordinary thing to want, and gating the checkbox would
   take that away to make a different button simpler.

   So the selection may be mixed, and the primary says so rather than silently
   doing something to a subset: DISABLED with the reason in its tooltip, which
   is the treatment this bar already gives *Cancel sessions* when nothing in the
   selection is cancellable. 🚩 Disabled, NOT hidden — a control that vanishes
   teaches nothing, and the fix (narrow the selection) is one the admin can act
   on only if they know what it is.

   `GLB-52.movesFor` is the vocabulary, so the row kebab, this menu and
   `ILT-02`'s record bar cannot grow three names for one transition. */
const selectionStatus = () => {
  const all = [...new Set(selectedEvents().map(evRecordStatus))];
  return all.length === 1 ? all[0] : null;
};

function renderBulkStatusMenu() {
  const btn = $('bulkStatusBtn');
  const menu = $('bulkStatusMenu');
  if (!btn || !menu || !window.LMSIltActions) { return; }
  const list = selectedEvents();
  const st = selectionStatus();
  /* An archived SHELF derives Archived onto every record on it without writing
     it (`GLB-32`), so a status verb here would write the derived value onto a
     record that is really Published. Hidden on the row kebab, refused here. */
  const bySpace = window.LMSSpaceStore && LMSSpaceStore.archivedBySpace
    && list.some(ev => LMSSpaceStore.archivedBySpace(ev));
  const moves = st && !bySpace ? LMSIltActions.movesFor(st) : [];
  btn.disabled = !moves.length;
  btn.setAttribute('data-tooltip', moves.length
    ? `Move ${list.length} event${list.length === 1 ? '' : 's'} out of ${
        (LMSIltStore.statusMeta(st) || {}).label || st}`
    : bySpace
      ? 'These events are archived with their space. Unarchive the space to change them.'
      : 'Pick events that are all in one status to move them together.');
  menu.innerHTML = moves.map(([to, label]) => `${
    to === 'archived' ? '<div class="bab-menu-divider"></div>' : ''
  }<button class="bab-menu-item" type="button" role="menuitem" data-bulk-status="${to}">${label}</button>`).join('');
}

/* Two menus on one bar, so each opener CLOSES THE OTHER before toggling itself
   — `ASM-01`'s note applies unchanged: without it the primary's card and the
   kebab's can stand open together four pixels apart, and the second press reads
   as having done nothing. */
function closeBulkMenus() {
  $('bulkKebabMenu').hidden = true;
  const sm = $('bulkStatusMenu');
  if (sm) { sm.hidden = true; }
  const sb = $('bulkStatusBtn');
  if (sb) { sb.setAttribute('aria-expanded', 'false'); }
  $('bulkKebabBtn').setAttribute('aria-expanded', 'false');
}
function clearSelection() { events.forEach(ev => (ev.selected = false)); closeBulkMenus(); renderTable(); }

/* A completed session is history and a cancelled one is already cancelled.
   `GLB-14` makes attendance immutable, so neither is a thing to cancel. */
const canCancel = s => s.status !== 'completed' && s.status !== 'cancelled';
const isDraft = s => s.status === 'draft';

document.addEventListener('change', e => {
  /* CATEGORY, refiled from the cell — written onto the EVENT, which is where it
     lives, so every session of that event reads the new value at once. */
  const cat = e.target.closest('[data-ilt-folder]');
  if (cat) {
    const ev = eventById(cat.dataset.iltFolder);
    if (ev) {
      const from = ev.folderId || null;
      const to = cat.value || null;
      if (from !== to) {
        ev.folderId = to;
        toast(`“${ev.name}” moved to ${to ? iltCategoryName(to) : 'No category'}.`);
      }
    }
    refilingEventId = null;
    renderTable();
    return;
  }

  if (e.target.id === 'selAll') {
    pagedRows().forEach(ev => (ev.selected = e.target.checked));
    renderTable();
  } else if (e.target.dataset.sel) {
    const ev = events.find(x => x.id === e.target.dataset.sel);
    if (ev) { ev.selected = e.target.checked; renderTable(); }
  }
});

$('babSelectAll').addEventListener('click', e => {
  e.stopPropagation();
  if (allPagesSelected()) { clearSelection(); return; }
  visibleRows().forEach(ev => (ev.selected = true));
  renderTable();
});
$('bulkKebabBtn').addEventListener('click', e => {
  e.stopPropagation();
  const hidden = $('bulkKebabMenu').hidden;
  closeBulkMenus();
  $('bulkKebabMenu').hidden = !hidden;
  $('bulkKebabBtn').setAttribute('aria-expanded', String(hidden));
});
$('bulkStatusBtn').addEventListener('click', e => {
  e.stopPropagation();
  if ($('bulkStatusBtn').disabled) { return; }
  const hidden = $('bulkStatusMenu').hidden;
  closeBulkMenus();
  $('bulkStatusMenu').hidden = !hidden;
  $('bulkStatusBtn').setAttribute('aria-expanded', String(hidden));
});

/* ---- The event verbs on the bar (2026-11-12) ------------------------------
   *Move to* and the four status moves. Both act on the EVENTS in the
   selection; everything else on this bar acts on their batches.

   🚩 THE LOOP IS OVER IDS RESOLVED BEFORE IT STARTS. Each `setStatus` fires the
   host's `changed`, which re-reads the store and rebuilds `events` — so a row
   object captured before the first write is a reference into an array that no
   longer exists. `OBJ-01`'s and `ASM-01`'s bulk writers carry the same note for
   the same reason. */
$('bulkMoveTo').addEventListener('click', e => {
  e.stopPropagation();
  closeBulkMenus();
  const list = selectedEvents();
  if (!list.length) { return; }
  openIltMoveToSpace(list.map(ev => ev.id));
});

$('bulkStatusMenu').addEventListener('click', e => {
  const btn = e.target.closest('[data-bulk-status]');
  if (!btn) { return; }
  e.stopPropagation();
  closeBulkMenus();
  bulkSetStatus(btn.dataset.bulkStatus);
});

function bulkSetStatus(to) {
  const picked = selectedEvents();
  const ids = picked.map(ev => ev.id);
  if (!ids.length || !window.LMSIltActions) { return; }
  const n = ids.length;

  /* ARCHIVE AND UNPUBLISH ASK; publish and unarchive do not — `GLB-31`'s rule
     on every bulk bar in the product. Both of these take an offering out of the
     catalogue, which is a question an admin is genuinely asking; coming back
     changes nothing anyone can see and undoes in one click.
     🚩 THE COUNT IS PEOPLE, NOT EVENTS, because that is what an ILT archive
     actually costs — `GLB-52.promptArchive` makes the same count for one
     record, and this is it across a selection. */
  const booked = picked.flatMap(evSessions).filter(x => x.status !== 'cancelled' && seatsTaken(x) > 0);
  const heads = booked.reduce((sum, x) => sum + seatsTaken(x), 0);
  const apply = () => {
    ids.forEach(id => LMSIltActions.setStatus(id, to));
    clearSelection();
    const word = to === 'published' ? 'published'
      : to === 'archived' ? 'archived'
      : picked.every(ev => evRecordStatus(ev) === 'archived') ? 'unarchived' : 'unpublished';
    toast(`${n} event${n === 1 ? '' : 's'} ${word}.`,
          { type: to === 'published' ? 'success' : undefined });
  };

  if ((to === 'archived' || to === 'unpublished') && window.LMSConfirm
      && !picked.every(ev => evRecordStatus(ev) === 'archived')) {
    const verb = to === 'archived' ? 'Archive' : 'Unpublish';
    LMSConfirm.open({
      title: `${verb} Events`,
      bodyHtml: `<p style="margin:0">${verb} <strong>${n}</strong> event${n === 1 ? '' : 's'}?</p>`
        + '<p style="margin:12px 0 0">They come out of the catalog and no session under them '
        + 'can take a new registration.'
        + (heads
          ? ` ${heads} ${heads === 1 ? 'person is' : 'people are'} already registered across `
            + `${booked.length} session${booked.length === 1 ? '' : 's'} — they keep their place.`
          : ' Nobody is registered on their sessions, so no learner is affected.')
        + `</p><p style="margin:12px 0 0">You can ${to === 'archived' ? 'restore them' : 'publish them again'} at any time.</p>`,
      confirmLabel: verb,
      onConfirm: apply,
    });
    return;
  }
  apply();
}

/* DELETE, ON THE EVENTS — B6.9's rule applied to a selection, which means it
   almost always refuses most of it. The split IS the message: an event with
   batches is archived, not deleted, and saying so against a count is how an
   admin learns the rule once rather than row by row. `GLB-52.remove` asks per
   record, so this does its own confirm over the deletable subset and then
   writes without asking again. */
$('bulkDeleteEvents').addEventListener('click', e => {
  e.stopPropagation();
  closeBulkMenus();
  const picked = selectedEvents();
  if (!picked.length) { return; }
  const deletable = picked.filter(ev => !evSessions(ev).length);
  const blocked = picked.length - deletable.length;
  if (!deletable.length) {
    toast(`Nothing here can be deleted — ${blocked === 1 ? 'it has' : 'all of them have'} sessions. `
          + 'Archive instead.', { type: 'error' });
    return;
  }
  const n = deletable.length;
  LMSConfirm.open({
    title: 'Delete Events',
    bodyHtml: `<p style="margin:0">Delete <strong>${n}</strong> event${n === 1 ? '' : 's'}?</p>`
      + '<p style="margin:12px 0 0">None of them has a session, so there is nothing booked to lose.'
      + (blocked ? ` ${blocked} of the selection ${blocked === 1 ? 'has batches and is' : 'have batches and are'} `
          + 'left alone — archive those instead.' : '')
      + '</p>',
    confirmLabel: 'Delete events',
    danger: true,
    onConfirm: () => {
      deletable.forEach(ev => {
        LMSIltActions.log(ev, 'ilt.deleted',
          `Deleted from the ILT library. It had no sessions.${
            n > 1 ? ` As part of a bulk action on ${n} events.` : ''}`);
        LMSIltStore.remove(ev.id);
        if (window.LMSSpaceStore) { LMSSpaceStore.place('ilt', ev.id, null); }
      });
      clearSelection();
      reloadFromStore();
      currentPage = 1;
      renderTable();
      toast(`${n} event${n === 1 ? '' : 's'} deleted.`);
    },
  });
});

/* EXPORT CSV — `ASM-01`'s row on the kebab, over the EVENT columns this table
   shows. 🚩 *Export CSV*, not *Download*: `OBJ-01`'s Download hands back the
   FILE an object holds, and an event holds no file. This writes a spreadsheet
   OF THE LISTING, which is what the name says. */
$('bulkExport').addEventListener('click', e => {
  e.stopPropagation();
  closeBulkMenus();
  const list = selectedEvents();
  if (!list.length) { return; }
  downloadEventsCsv(list, list.length === 1 ? list[0].name : 'selected');
  toast(`Exported ${list.length} event${list.length === 1 ? '' : 's'}.`, { type: 'success' });
});

const csvCell = v => {
  const s = String(v == null ? '' : v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function eventsCsv(rows) {
  const head = ['Event ID', 'Code', 'Name', 'Status', 'Category', 'Type', 'Sessions',
                'Instructors', 'Seats taken', 'Seats', 'Next session on', 'Provider',
                'Created by', 'Created on', 'Last modified on'];
  const body = rows.map(ev => {
    const seats = evSeats(ev);
    const next = evNext(ev);
    return [
      ev.no || ev.id,
      ev.code || '',
      ev.name || '',
      (evStatusMeta(ev) || {}).label || '',
      iltCategoryName(ev.folderId) || '',
      DELIVERY_LABEL[evDelivery(ev)] || evDelivery(ev),
      evSessions(ev).length,
      evInstructors(ev).map(i => i.name).join('; '),
      seats.taken,
      seats.cap,
      next ? String(next.startAt).slice(0, 10) : '',
      ev.provider || '',
      ((ev.createdBy || ev.owner) || {}).name || '',
      ev.createdAt || '',
      ev.lastModified || '',
    ];
  });
  return [head].concat(body).map(r => r.map(csvCell).join(',')).join('\r\n');
}

function downloadEventsCsv(rows, basename) {
  /* A BOM, so Excel opens it as UTF-8 rather than mangling the curly quotes the
     seed is full of. Written as `\uFEFF` rather than as the character itself so
     it is VISIBLE in source — `ASM-01`'s note, and its warning about verifying
     it applies here too: `Blob.text()` strips a leading BOM per spec. */
  const csv = eventsCsv(rows);
  LMSZip.download(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }),
                  `${LMSZip.safeName(basename, 'events')}-ilt-events.csv`);
}
$('bulkCancelSel').addEventListener('click', e => { e.stopPropagation(); clearSelection(); });
document.addEventListener('click', e => {
  if (!e.target.closest('.hdr-menu-wrap')) { closeBulkMenus(); }

  /* Clicking away puts the Category cell back to text — `GLB-23` closes its own
     list; the cell is this page's. */
  if (refilingEventId && !e.target.closest('.lo-cat-cell') && !e.target.closest('.lms-dd__list')) {
    refilingEventId = null;
    renderTable();
  }

  const catEdit = e.target.closest('[data-ilt-cat-edit]');
  if (catEdit) {
    e.stopPropagation();
    refilingEventId = catEdit.dataset.iltCatEdit;
    renderTable();
    requestAnimationFrame(() => {
      const input = document.querySelector(`[data-ilt-folder="${CSS.escape(refilingEventId)}"]`);
      const trg = input && input.closest('[data-dd]') && input.closest('[data-dd]').querySelector('[data-dd-trigger]');
      if (trg) { trg.click(); }
    });
  }
});

$('bulkPublish').addEventListener('click', e => {
  e.stopPropagation();
  const drafts = selectedSessions().filter(isDraft);
  if (!drafts.length) { toast('Only a draft can be published.', { type: 'error' }); return; }
  /* Real gates, not decoration: a session with no instructor, no room or link, or
     booked past its room cannot be put in front of learners. */
  const blocked = drafts.filter(s => faults(s).length || !s.instructorIds.length
    || (s.delivery === 'in_person' && !s.roomId) || (s.delivery === 'online' && !s.virtualLink));
  const ok = drafts.filter(s => !blocked.includes(s));
  ok.forEach(s => (s.status = 'scheduled'));
  clearSelection();
  if (ok.length) { toast(`${ok.length} session${ok.length === 1 ? '' : 's'} published.`, { type: 'success' }); }
  if (blocked.length) {
    toast(`${blocked.length} skipped — a session needs an instructor and a room or link before it can be published.`,
          { type: 'error' });
  }
});

/* ---- ILT-05 · Cancel sessions -------------------------------------------- */

$('bulkCancelSessions').addEventListener('click', e => {
  e.stopPropagation();
  const list = selectedSessions().filter(canCancel);
  if (!list.length) { return; }
  pendingCancelIds = list.map(s => s.id);
  const people = list.reduce((n, s) => n + seatsTaken(s), 0);
  const withPeople = list.filter(s => seatsTaken(s));
  const running = list.filter(s => s.status === 'running');

  $('cxBody').innerHTML =
    `<p class="ilt-cx__lead">Cancel <strong>${list.length}</strong> session${list.length === 1 ? '' : 's'}?</p>` +
    `<ul class="ilt-cx__list">${list.map(s => `<li>
        <span class="ilt-cx__name">${esc(s.title)}</span>
        <span class="ilt-cx__meta">${dateLabel(startOf(s))} ${timeLabel(startOf(s))} · ${
          seatsTaken(s)} registered</span></li>`).join('')}</ul>` +
    (people
      ? `<p class="ilt-cx__warn"><strong>${people}</strong> registration${people === 1 ? '' : 's'} across ${
          withPeople.length} session${withPeople.length === 1 ? '' : 's'} will be notified. Their registrations stay on the record —
          <code>GLB-14</code> makes history immutable — so this is a cancellation, not a deletion.</p>`
      : `<p class="ilt-cx__note">Nobody is registered, so no notifications go out.</p>`) +
    (running.length
      ? `<p class="ilt-cx__warn">${running.length} ${running.length === 1 ? 'is' : 'are'} in session right now.</p>`
      : '') +
    /* Rebooking is `I-2`'s other branch and needs a target session picker, which
       belongs to `ILT-02`. Saying so beats a checkbox that does nothing. */
    `<p class="ilt-cx__note">Rebooking registrants into another session is part of <code>ILT-02</code> and is not built yet.</p>`;

  $('cxBlanket').hidden = false;
  $('cxModal').hidden = false;
  requestAnimationFrame(() => $('cxCancel').focus());
});
function closeCancel() { $('cxBlanket').hidden = true; $('cxModal').hidden = true; pendingCancelIds = []; }
$('cxCancel').addEventListener('click', closeCancel);
$('cxClose').addEventListener('click', closeCancel);
$('cxBlanket').addEventListener('click', closeCancel);
$('cxConfirm').addEventListener('click', () => {
  const list = sessions.filter(s => pendingCancelIds.includes(s.id));
  const people = list.reduce((n, s) => n + seatsTaken(s), 0);
  list.forEach(s => (s.status = 'cancelled'));
  closeCancel();
  clearSelection();
  toast(`${list.length} session${list.length === 1 ? '' : 's'} cancelled.${
    people ? ` ${people} registrant${people === 1 ? '' : 's'} notified.` : ''}`);
});

/* ---- Delete drafts (reuses the DOM-68 modal shell) ----------------------- */

$('bulkDelete').addEventListener('click', e => {
  e.stopPropagation();
  const sel = selectedSessions();
  const drafts = sel.filter(isDraft);
  const kept = sel.filter(s => !isDraft(s));
  if (!drafts.length) {
    toast('Only drafts can be deleted. A session that has been scheduled or sat is a record — cancel it instead.',
          { type: 'error' });
    return;
  }
  pendingDeleteIds = drafts.map(s => s.id);
  $('cfBody').innerHTML =
    `<p style="margin:0 0 12px">Delete <strong>${drafts.length}</strong> draft session${drafts.length === 1 ? '' : 's'}?</p>` +
    `<p style="margin:0;color:var(--sds-text-neutral-label)">A draft has never been published, so nobody is registered and nothing is notified.</p>` +
    (kept.length
      ? `<p style="margin:8px 0 0;color:var(--sds-text-feedback-warning)">${kept.length} of the selection ${
          kept.length === 1 ? 'is' : 'are'} not a draft and will be left alone — cancel ${
          kept.length === 1 ? 'it' : 'them'} instead.</p>`
      : '');
  $('cfBlanket').hidden = false;
  $('cfModal').hidden = false;
});
function closeConfirm() { $('cfBlanket').hidden = true; $('cfModal').hidden = true; pendingDeleteIds = []; }
$('cfCancel').addEventListener('click', closeConfirm);
$('cfClose').addEventListener('click', closeConfirm);
$('cfBlanket').addEventListener('click', closeConfirm);
$('cfConfirm').addEventListener('click', () => {
  const removed = sessions
    .map((s, i) => [i, s])
    .filter(([, s]) => pendingDeleteIds.includes(s.id));
  const n = removed.length;
  sessions = sessions.filter(s => !pendingDeleteIds.includes(s.id));
  buildEvents();
  closeConfirm();
  currentPage = 1;
  renderTable();
  toast(n === 1 ? 'Draft session deleted.' : `${n} draft sessions deleted.`);
});

/* ---- Toast --------------------------------------------------------------- */

function toast(message, opts) { return LMSToast.show(message, opts); }

/* ---- Search ------------------------------------------------------------- */

$('searchInput').addEventListener('input', e => {
  searchTerm = e.target.value;
  $('searchClear').hidden = !searchTerm;
  currentPage = 1;
  renderTable();
});
$('searchClear').addEventListener('click', e => {
  e.stopPropagation();
  searchTerm = ''; $('searchInput').value = ''; $('searchClear').hidden = true;
  currentPage = 1; renderTable(); $('searchInput').focus();
});
$('searchInput').addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    searchTerm = ''; e.target.value = ''; $('searchClear').hidden = true;
    currentPage = 1; renderTable();
  }
});

/* ---- DOM-75 · Filter panel ---------------------------------------------- */

const FACETS = [
  /* 🚩 TWO LEVELS OF FACET ON ONE PANEL (2026-11-12, with the column swap).
     Every facet here but this one asks a question of a SESSION, which is why
     `matchesFilters` takes one; this asks it of the EVENT, because the event's
     four states are the record's and a batch does not have them. Marked
     `onEvent` rather than given its own panel: an admin filtering a list of
     events does not care which level a fact lives at, and `evMatchesFilters`
     is the one place that has to.
     Ordered FIRST, matching the column order — Status is the second thing read
     on a row and the first thing filtered on. */
  { key: 'eventStatus', label: 'Status', onEvent: true,
    values: () => EV_STATUS_ORDER.filter(k => events.some(ev => evRecordStatus(ev) === k)),
    labelFor: v => (LMSIltStore.statusMeta(v) || {}).label || v,
    match: (ev, v) => evRecordStatus(ev) === v },
  /* 🚩 RENAMED FROM *Status* TO MATCH ITS COLUMN. It was the only Status this
     panel had while the column spoke the same vocabulary; with the event's
     states on the row, two facets called Status would be unreadable. */
  { key: 'status', label: 'Session state', values: () => [...new Set(sessions.map(s => s.status))],
    labelFor: v => STATUS_META[v].label, match: (s, v) => s.status === v },
  { key: 'delivery', label: 'Type', values: () => [...new Set(sessions.map(s => s.delivery))],
    labelFor: v => DELIVERY_LABEL[v], match: (s, v) => s.delivery === v },
  { key: 'folder', label: 'Category',
    values: () => [...new Set((window.LMS_ILT_EVENTS || []).map(e => e.folderId).filter(Boolean))],
    labelFor: v => iltCategoryName(v) || v,
    match: (s, v) => (eventById(s.eventId) || {}).folderId === v },
  { key: 'event', label: 'Event', values: () => (window.LMS_ILT_EVENTS || []).map(e => e.id),
    labelFor: v => (eventById(v) || {}).name || v, match: (s, v) => s.eventId === v },
  { key: 'instructor', label: 'Instructor',
    values: () => (window.LMS_INSTRUCTORS || []).map(i => i.id),
    labelFor: v => (instructorById(v) || {}).name || v,
    match: (s, v) => s.instructorIds.includes(v) },
  { key: 'location', label: 'Location',
    values: () => [...new Set((window.LMS_ROOMS || []).map(r => r.location))].concat(['online']),
    labelFor: v => v === 'online' ? 'Online (no room)' : v,
    match: (s, v) => v === 'online' ? s.delivery === 'online'
                                    : (roomById(s.roomId) || {}).location === v },
  { key: 'provider', label: 'Provider', values: () => [...new Set(sessions.map(s => s.provider))].sort(),
    labelFor: v => v, match: (s, v) => s.provider === v },
  /* The facets an ILT admin acts on. Every one of these is a session that will not
     run correctly unless somebody touches it, and none is answerable by eye. */
  { key: 'health', label: 'Needs attention',
    values: () => ['no_instructor', 'no_venue', 'room_overbooked', 'instructor_clash', 'nearly_full', 'reg_closed'],
    labelFor: v => ({ no_instructor: 'No instructor', no_venue: 'No room or link',
      room_overbooked: 'Booked past room capacity', instructor_clash: 'Instructor double-booked',
      nearly_full: 'Nearly full (80%+)', reg_closed: 'Registration closed, still upcoming' })[v],
    match: (s, v) => {
      const f = faults(s).map(x => x.kind);
      if (v === 'no_instructor') { return f.includes('no_instructor'); }
      if (v === 'no_venue') { return f.includes('no_room') || f.includes('no_link'); }
      if (v === 'room_overbooked') { return f.includes('room_overbooked'); }
      if (v === 'instructor_clash') { return f.includes('instructor_clash'); }
      if (v === 'nearly_full') {
        return s.capacityMax && seatsTaken(s) / s.capacityMax >= 0.8 && s.status !== 'cancelled';
      }
      return endOf(s) >= NOW && !registrationState(s).open
        && (s.status === 'scheduled' || s.status === 'full');
    } },
];

const emptyFilters = () => Object.fromEntries(FACETS.map(f => [f.key, []]));
let activeFilters = emptyFilters();
let draftFilters = emptyFilters();

/* SESSION facets only — the event-level ones are applied by `evMatchesFilters`
   against the record, and running them here would hand a session to a `match`
   written for an event. */
function matchesFilters(s, set) {
  return SESSION_FACETS().every(f => !set[f.key].length || set[f.key].some(v => f.match(s, v)));
}
const activeFilterCount = () => FACETS.reduce((n, f) => n + activeFilters[f.key].length, 0);

function renderFilterPanel() {
  $('filterPanelBody').innerHTML = FACETS.map((f, i) => {
    const chosen = draftFilters[f.key];
    const badge = chosen.length ? `<span class="filter-accordion-count">${chosen.length}</span>` : '';
    const rows = f.values().map(v => {
      const others = { ...draftFilters, [f.key]: [] };
      /* Counts respect the time range too, or the panel would offer options that
         disappear the moment they are applied. */
      /* An event-level facet counts EVENTS; a session-level one counts sessions.
         Counting batches for *Archived* would print the number of batches under
         archived offerings, which is not the number of rows the chip produces. */
      const n = f.onEvent
        ? events.filter(ev => evMatchesFilters(ev, others) && f.match(ev, v)).length
        : sessions.filter(s => matchesFilters(s, others) && f.match(s, v)).length;
      return `<label class="sds-check-row">
        <input type="checkbox" ${chosen.includes(v) ? 'checked' : ''} data-facet="${f.key}" data-value="${esc(String(v))}">
        <span>${esc(f.labelFor(v))}</span><span class="ck-meta">${n}</span>
      </label>`;
    }).join('');
    const open = i === 0;
    return `<section class="filter-section">
      <button type="button" class="csp-accordion-trigger${open ? '' : ' is-collapsed'}"
              data-acc aria-expanded="${open}">
        <span class="filter-accordion-label">${f.label}${badge}</span>
        <svg class="csp-accordion-chevron" width="16" height="16" viewBox="0 0 24 24"
             fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
      </button>
      <div class="csp-accordion-body${open ? '' : ' is-hidden'}">${rows}</div>
    </section>`;
  }).join('');
}

function setFilterPanelOpen(open) {
  if (open) { draftFilters = JSON.parse(JSON.stringify(activeFilters)); renderFilterPanel(); }
  $('filterPanel').classList.toggle('is-open', open);
  $('loBackdrop').classList.toggle('is-open', open);
  $('filterPanel').setAttribute('aria-hidden', String(!open));
}
function syncFilterBadge() {
  const n = activeFilterCount();
  let dot = $('filterToggle').querySelector('.filter-dot');
  if (!n) { if (dot) { dot.remove(); } return; }
  if (!dot) { dot = document.createElement('span'); dot.className = 'filter-dot'; $('filterToggle').appendChild(dot); }
  dot.textContent = n;
}
$('filterToggle').addEventListener('click', e => { e.stopPropagation(); setFilterPanelOpen(true); });
$('filterClose').addEventListener('click', () => setFilterPanelOpen(false));
$('filterPanel').addEventListener('click', e => {
  const acc = e.target.closest('[data-acc]');
  if (acc) {
    const collapsed = acc.classList.toggle('is-collapsed');
    acc.setAttribute('aria-expanded', String(!collapsed));
    const body = acc.nextElementSibling;
    if (body) { body.classList.toggle('is-hidden', collapsed); }
  }
});
$('filterPanelBody').addEventListener('change', e => {
  const { facet, value } = e.target.dataset;
  if (!facet) { return; }
  const list = draftFilters[facet];
  if (e.target.checked) { list.push(value); } else { draftFilters[facet] = list.filter(v => v !== value); }
  renderFilterPanel();
});
$('filterClear').addEventListener('click', () => { draftFilters = emptyFilters(); renderFilterPanel(); });
$('filterApply').addEventListener('click', () => {
  activeFilters = JSON.parse(JSON.stringify(draftFilters));
  currentPage = 1; syncFilterBadge(); setFilterPanelOpen(false); renderTable();
});
$('loBackdrop').addEventListener('click', () => { setFilterPanelOpen(false); setSettingsOpen(false); });

/* ---- DOM-74 · Settings panel -------------------------------------------- */

const DENSITIES = [['compact', 'Compact'], ['comfort', 'Comfort'], ['extended', 'Extended']];
let density = 'comfort';
/* Selection, the session and its date identify the row. A session list without
   dates is not a session list. */
const LOCKED_COLS = new Set(['select', 'title', 'date']);

function renderSettings() {
  $('cspDensity').innerHTML = DENSITIES.map(([v, label]) =>
    `<label class="csp-radio-row" data-density="${v}">
       <span class="csp-radio-input${density === v ? ' is-selected' : ''}"><span class="csp-radio-dot"></span></span>
       <span class="csp-radio-label">${label}</span></label>`).join('');
  $('cspColList').innerHTML = COLUMNS.filter(c => c.key !== 'select').map(c => {
    const locked = LOCKED_COLS.has(c.key);
    return `<div class="csp-col-row${locked ? ' is-locked' : ''}">
      <input type="checkbox" id="col-${c.key}" ${hiddenCols.has(c.key) ? '' : 'checked'} ${locked ? 'disabled' : ''} data-col="${c.key}">
      <label for="col-${c.key}">${esc(c.label)}${locked ? ' (always shown)' : ''}</label>
    </div>`;
  }).join('');
}
function setSettingsOpen(open) {
  $('cspPanel').classList.toggle('is-open', open);
  $('loBackdrop').classList.toggle('is-open', open);
  $('cspPanel').setAttribute('aria-hidden', String(!open));
  if (open) { renderSettings(); }
}
$('settingsToggle').addEventListener('click', e => { e.stopPropagation(); setSettingsOpen(true); });
$('cspClose').addEventListener('click', () => setSettingsOpen(false));
$('cspDone').addEventListener('click', () => setSettingsOpen(false));
$('cspPanel').addEventListener('click', e => {
  const acc = e.target.closest('[data-accordion]');
  if (acc) { acc.classList.toggle('is-collapsed'); acc.nextElementSibling.classList.toggle('is-hidden'); return; }
  const row = e.target.closest('[data-density]');
  if (row) { density = row.dataset.density; renderSettings(); renderTable(); }
});
$('cspColList').addEventListener('change', e => {
  const key = e.target.dataset.col;
  if (!key) { return; }
  if (e.target.checked) { hiddenCols.delete(key); } else { hiddenCols.add(key); }
  renderTable();
});
$('cspResetCols').addEventListener('click', () => { hiddenCols = new Set(DEFAULT_HIDDEN); renderSettings(); renderTable(); });
$('cspReset').addEventListener('click', () => {
  density = 'comfort'; hiddenCols = new Set(DEFAULT_HIDDEN); renderSettings(); renderTable();
});

/* ---- Header stubs ------------------------------------------------------- */

/* `ILT-02` · the event builder. An event, its sessions and their time slots on
   one page — see that file's header for why all three levels live together. */
/* ---- ILT-02 · the one destination -----------------------------------------
   ONE SHELL, AND NOW ONLY ONE IN THE CODE. This was a two-row menu from
   2026-09-22 — Classic version and New version, two layouts over one builder,
   same record and same store, so an event started in one opened in the other and
   the menu was a preference rather than a fork in the data. The owner hid the
   split shell on 2026-09-29 (*"hide the new version here as well"*) and the menu,
   the caret and `aria-haspopup` came off with it: a dropdown offering a single
   choice is worse than no dropdown.

   🚩 AND IT IS DELETED NOW (owner call 2026-11-10: *"remove this version of
   standalone ILT builder from the code as well so that you dont have to verify 2
   layouts everytime we make changes to ILTs"*), which is the deletion the note
   here used to defer — it said *whoever deletes it for real takes the `split`
   branch in that page too*, and that is what went.

   🚩 `?ui=classic` CAME OFF WITH IT. It was kept EXPLICIT while it was one of two
   values, on `CRS-01`'s hard-won lesson that a bare link silently changes meaning
   the day the default moves. There is no second value to be explicit AGAINST
   now, and a parameter naming one of one option is a parameter that reads as a
   choice. `ilt-event.html` no longer looks at `ui` at all, so an old bookmark
   carrying it still opens the builder. */
$('createBtn').addEventListener('click', () => {
  /* Scoped like any other link on this page — a new event belongs to the space
     you are standing in. */
  location.href = LMSSpaceStore.go('ilt-event.html');
});
/* No calendar-toggle listener: the switcher was removed on 2026-09-09 (owner
   call). `$('viewCalendar')` would be null and binding to it would throw at boot,
   taking the whole page with it — which is the cost of leaving a handler behind
   for markup that is gone. */

/* ---- Overlay placement + tooltip portal (shared behaviour) --------------
   Same implementation as the other four listing pages. It belongs in a shared
   module — recorded as debt in the component architecture rather than forked a
   fifth time silently.
   ------------------------------------------------------------------------- */

const OVERLAY_SEL = '.row-actions__menu, .bab-menu, .sds-tooltip-card, .folder-filter__list';

function placeSideCard(trigger, card) {
  const gap = 12;
  card.classList.remove('is-left');
  card.style.top = '0px';
  card.style.left = '0px';
  const t = trigger.getBoundingClientRect();
  const c = card.getBoundingClientRect();
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;
  let left = t.right + gap;
  if (left + c.width > vw - 8) { left = t.left - c.width - gap; card.classList.add('is-left'); }
  left = Math.max(8, left);
  const centre = t.top + t.height / 2;
  const top = Math.max(8, Math.min(centre - c.height / 2, vh - c.height - 8));
  card.style.left = Math.round(left) + 'px';
  card.style.top = Math.round(top) + 'px';
  card.style.setProperty('--sds-card-caret-y', Math.round(centre - top) + 'px');
}

document.addEventListener('mouseover', e => {
  const wrap = e.target.closest('.course-table .sds-tooltip-wrapper');
  if (!wrap) { return; }
  const card = wrap.querySelector('.sds-tooltip-card');
  if (card) { placeSideCard(wrap, card); }
});

/* The tooltip portal is `GLB-16` (`lms-tooltip.js`), loaded by the page — the
   private copy that used to sit here is gone. `GLB-16`'s header says it was
   extracted FROM these copies, so the extraction landed and the originals were
   never deleted; four pages went on running a fork of a registered component,
   missing everything added to the module since. */

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') { return; }
  closeBulkMenus();
  setFilterPanelOpen(false);
  setSettingsOpen(false);
  if (!$('cxModal').hidden) { closeCancel(); }
  if (!$('cfModal').hidden) { closeConfirm(); }
});

/* ---- Boot --------------------------------------------------------------- */

/* No `LMSNav` call: the module strip auto-renders from `data-active="library"`
   and the tab row from `#libraryTabs`'s own `data-active="ilts"`. `LMSNav`
   exports only `builder()`, for `CRS-03`'s record strip. */

/* Scoped to `?space=` when there is one. A SESSION belongs to a space through
   its EVENT — B6.1 puts the event at the top of the ILT model, and a batch cannot
   be filed somewhere its own offering is not — so the membership list holds event
   ids and this maps a session to its event before asking. */
/* `GLB-51` FIRST, before anything reads an event. `buildEvents` goes through
   `iltEvents()` now, and an uninitialised store has no seed to merge against —
   so it would answer with an empty list and the page would boot with no rows
   and no error. (`GLB-21` records the identical trap on `CRS-03`.) */
if (window.LMSIltStore) { LMSIltStore.init(window.LMS_ILT_EVENTS || []); }

sessions = LMSSpaceStore
  .scope('ilt', (window.LMS_ILT_SESSIONS || []), s => s.eventId)
  .map(s => ({ ...s, selected: false }));
/* The rows are built from the sessions, once they are scoped — an event is in
   this space if its batches are. */
buildEvents();

/* ---- `GLB-52`'s host wiring ---------------------------------------------
   The module owns the verbs; this page owns the list on screen. `changed` is
   the whole contract: a write lands in `GLB-51` and this page re-reads it. */
if (window.LMSIltActions) {
  LMSIltActions.init({
    source: 'ILT-01',
    changed: () => { reloadFromStore(); renderTable(); },
    toast: (m, o) => toast(m, o),
    /* A clone's name must not clash inside the CATEGORY it lands in, and this
       page's list is the one that knows what is on that shelf. */
    siblings: () => events,
  });
}

/* DOM-76 · what a saved view means on ILT-01. The time range is part of the
   read-state here and nowhere else — "Next 30 days, in-person, by venue" is not
   the same view in September as it was in August, and that is the point. */
LMSViews.init({
  key: 'lms.views.ilt01.v1',
  resetLabel: 'See all sessions',
  capture: () => ({
    search: searchTerm,
    filters: activeFilters, sortKey, sortDir,
    density, hiddenCols: [...hiddenCols], pageSize,
  }),
  apply: v => {
    searchTerm    = v.search || '';
    activeFilters = { ...emptyFilters(), ...(v.filters || {}) };
    sortKey       = v.sortKey ?? 'date';
    sortDir       = v.sortDir || 'asc';
    density       = v.density || 'comfort';
    hiddenCols    = new Set(v.hiddenCols || []);
    pageSize      = v.pageSize || 25;
    currentPage   = 1;
    $('searchInput').value = searchTerm;
    $('searchClear').hidden = !searchTerm;
    $('pgSize').value = String(pageSize);
    syncFilterBadge(); renderSettings(); renderTable();
  },
});

(function applyIncomingQuery() {
  const params = new URLSearchParams(location.search);
  const q = params.get('q');
  if (q) {
    searchTerm = q;
    $('searchInput').value = q;
    $('searchClear').hidden = false;
  }
  /* `?when=` is ignored now — the list has no time range to set. A link that
     still carries one lands on the whole list, which is where it would have
     ended up anyway once its range emptied. */
})();

renderTable();

/* The empty state's two actions (2026-10-06). `add` forwards to the toolbar's own
   button rather than duplicating what it opens — one list of ways in, not a
   second shorter one — and `clear` undoes exactly what put the reader in the
   no-match state. 🚩 Delegated on `document`: the empty state is inserted and
   removed as the list fills and empties, so a listener bound to its buttons
   would die with the first render that had rows. */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-le-act]');
  if (!b) { return; }
  if (b.dataset.leAct === 'add') {
    const btn = document.getElementById('createBtn');
    if (btn) { btn.click(); }
    return;
  }
  searchTerm = '';
  const si = document.getElementById('searchInput'); if (si) { si.value = ''; }
  const sc = document.getElementById('searchClear'); if (sc) { sc.hidden = true; }
  FACETS.forEach(f => { activeFilters[f.key] = []; });
  renderTable();
});
