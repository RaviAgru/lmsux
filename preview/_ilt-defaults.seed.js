/* =============================================================================
   ILT global defaults — `SET-06`'s values, and the feedback-form library
   -----------------------------------------------------------------------------
   🚩 THIS IS A STAND-IN FOR A SURFACE THAT DOES NOT EXIST YET, and it is here
   because the 2026-11-10 session-settings spec cannot be built without one.
   Five of its thirteen fields are defined as *copied from the global X when the
   session is created*:

     Full Capacity Behaviour  ← Session Capacity Full Behavior
     Waitlist Offer Window    ← Waitlist Offer Window Hours
     Auto Manage Waitlist     ← Auto Manage Waitlist
     Session Feedback Form    ← Default ILT Session Feedback Form
     (and the Feedback section is hidden entirely by Enable Feedback on ILTs)

   The sitemap has those globals at **`SET-06` · ILT Defaults — Not started**, and
   the feedback templates at `SET-04` · Notifications & Templates, also not
   started. Rather than hard-code five numbers inside `DOM-145` and lose the fact
   that they are a TIER — which is the whole point of a copied default — they are
   declared here, in one object, with the names the spec uses. When `SET-06` is
   built it replaces this file and nothing in the builder changes.

   🚩 EVERY VALUE IS A DEFAULT FOR A NEW SESSION, NOT A LIVE OVERRIDE. The spec
   says *copied … when the session is created*, which is a different thing from
   inherited: a session created today keeps the number it was given even if the
   global moves tomorrow. That is deliberate — a batch already being registered
   for must not silently change its waitlist rules — and it is why the builder
   reads this once, in `addSession`, and never again.

   🚩 `sessionCapacityFullBehavior` IS DELIBERATELY EMPTY, to exercise the
   spec's own fallback: *"When the global field is empty, the session defaults to
   Show as full."* An empty global is a real state (nobody has configured
   `SET-06` yet) and it is the state every tenant starts in.
   ============================================================================= */

window.LMS_ILT_DEFAULTS = {
  /* Gates the whole Feedback section on the session panel. */
  enableFeedbackOnIlts: true,
  /* THE TENANT'S TIME ZONE, which a session inherits when it is created. The
     seed carries `timezone` on every session (`_ilt.seed.js`) and the builder
     never read it, so the slot panel's times were shown in no stated zone at
     all. IANA, because that is what the seed uses and what survives DST. */
  timezone: 'Asia/Kolkata',
  /* Empty on purpose — see above. */
  sessionCapacityFullBehavior: '',
  waitlistOfferWindowHours: 24,
  autoManageWaitlist: true,
  /* An id from the library below, or '' for *no tenant default*, in which case
     the session's field starts empty and a template must be picked before the
     session can be published. */
  defaultIltSessionFeedbackForm: 'ffm_session_standard',
};

/* THE FEEDBACK FORM TEMPLATE LIBRARY (`SET-04`). The session field offers these
   and nothing else — 🚩 there is **no None option**, by the spec: feedback is
   either switched off for the tenant or a form is chosen. */
window.LMS_FEEDBACK_FORMS = [
  { id: 'ffm_session_standard', name: 'Standard session feedback' },
  { id: 'ffm_workshop_long',    name: 'Workshop feedback (long)' },
  { id: 'ffm_compliance',       name: 'Compliance briefing feedback' },
  { id: 'ffm_nps',              name: 'Single-question NPS' },
];
