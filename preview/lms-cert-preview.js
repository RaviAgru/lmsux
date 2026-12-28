/* =============================================================================
   GLB-44 · Certificate preview   ·   `lms-cert-preview.js`
   -----------------------------------------------------------------------------
   What a learner is handed when they finish — drawn, not described.

   WHY IT EXISTS. `CRS-03`'s Certification section offers three templates by NAME
   — *Global default*, *Compliance*, *Completion* — and until today the first
   time anybody saw which one they had chosen was when a learner finished the
   course. Owner call 2026-10-13: *"add a CTA to preview certificate beside
   template"*. Three words are not a choice between two documents.

   IT IS A COMPONENT AND NOT A FUNCTION IN `CRS-03` because the same sheet has at
   least three more readers waiting: `CRS-04` (a learner deciding whether the
   course is worth taking wants to see what they get), `TPL-10`'s certificate
   card, and whatever surface eventually lets an admin configure the templates
   themselves. A certificate drawn one way in the builder and another way on the
   course page is the fork this project's rules exist to prevent.

   IT DOES NOT BUILD ITS OWN DIALOG. `GLB-11` already has the exact variant this
   needs — `hideCancel`, for *a dialog showing something rather than asking
   something* — and a fifth hand-rolled modal shell is what `GLB-11` was
   extracted to stop. So this owns the SHEET and borrows the frame.

   THE THREE TEMPLATES DIFFER IN KIND, not in colour. That is the whole of what a
   preview has to communicate, and a preview where the three looked alike would
   be worse than no preview, because it would answer the question wrongly:

     default     the tenant's house certificate — title, name, course, date
     compliance  adds the things an AUDITOR reads: a reference line, the
                 regulator or policy the course discharges, and an expiry, which
                 is why it is the template a recurring course wants
     completion  adds the LEARNING facts — duration and the skills verified —
                 which is what a learner forwards to a manager

   🚩 THE ARTWORK IS NOT FROM A FIGMA NODE. There is no certificate design in the
   source archive; these are three honest layouts built from SDS tokens and the
   facts the course record actually carries. When a real design arrives it
   replaces `sheet()` and nothing else. §12.182.

   Usage:
     LMSCertPreview.open({ template, courseTitle, validityMonths, durationMinutes,
                           skills, code, learnerName })
     LMSCertPreview.sheetHtml(facts)   // the sheet alone, for an inline host
   ============================================================================= */

window.LMSCertPreview = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const TEMPLATE_LABEL = {
    default: 'Global default',
    compliance: 'Compliance',
    completion: 'Completion',
  };

  /* The seal. One drawn mark rather than three, because the ROSETTE is what says
     "this is a certificate" in every template — what changes between them is the
     content beneath it, and changing the seal too would suggest the three come
     from different authorities. */
  const SEAL = `
    <svg width="56" height="56" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="27" r="19" stroke="currentColor" stroke-width="2"/>
      <circle cx="32" cy="27" r="14" stroke="currentColor" stroke-width="1" opacity=".55"/>
      <path d="M25 27.5l5 5 9-10" stroke="currentColor" stroke-width="2.4"
            stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M22 43l-4 15 14-7 14 7-4-15" stroke="currentColor" stroke-width="2"
            stroke-linejoin="round"/>
    </svg>`;

  /* A SAMPLE DATE, and it says so. The alternative — today's date — makes the
     sheet look like a certificate that has been issued, which is the one thing
     this is not: nobody has finished this course yet. */
  function sampleDate() {
    /* Fixed, not `new Date()`: the preview is a specimen and a specimen that
       changes every day is one more thing that can differ between two people
       looking at the same screen. */
    return '14 March 2027';
  }

  function line(label, value) {
    return `<div class="cpf-line">
      <span class="cpf-line__k">${esc(label)}</span>
      <span class="cpf-line__v">${esc(value)}</span>
    </div>`;
  }

  /**
   * The certificate itself.
   *
   * @param f.template        'default' | 'compliance' | 'completion'
   * @param f.courseTitle     printed large — it is what the certificate is FOR
   * @param f.learnerName     the specimen name; defaults to a placeholder that
   *                          reads as a placeholder rather than as a person
   * @param f.validityMonths  drives the expiry line on the compliance template
   * @param f.durationMinutes · f.skills   the completion template's extra facts
   * @param f.code            the course code, printed as the reference
   */
  function sheetHtml(f) {
    const facts = f || {};
    const tpl = TEMPLATE_LABEL[facts.template] ? facts.template : 'default';
    const title = facts.courseTitle || 'Untitled course';
    const name = facts.learnerName || 'Learner name';

    /* The two templates that add rows, and what they add. Held as data so the
       markup below has one shape and the difference between the three is a
       list — the same discipline `SETTINGS_TABS` keeps in `CRS-03`. */
    const extras = [];
    if (tpl === 'compliance') {
      extras.push(['Reference', facts.code || 'Issued on completion']);
      extras.push(['Valid until', facts.validityMonths
        ? `${facts.validityMonths} month${facts.validityMonths === 1 ? '' : 's'} from the date of issue`
        : 'Does not expire']);
    }
    if (tpl === 'completion') {
      if (facts.durationMinutes) {
        const h = Math.floor(facts.durationMinutes / 60);
        const m = facts.durationMinutes % 60;
        extras.push(['Learning hours', h ? `${h}h${m ? ` ${m}m` : ''}` : `${m} minutes`]);
      }
      const skills = (facts.skills || []).map(s => s.name || s).filter(Boolean);
      if (skills.length) {
        /* THREE AND A COUNT, not all of them. A certificate is a page, and a
           course with eleven linked skills would push the signature line off the
           bottom of the sheet — which is a layout the preview would then be
           lying about. */
        extras.push(['Skills verified', skills.slice(0, 3).join(' · ')
          + (skills.length > 3 ? ` +${skills.length - 3} more` : '')]);
      }
    }

    return `
      <div class="cpf" data-cpf-template="${esc(tpl)}">
        <div class="cpf__sheet">
          <span class="cpf__seal">${SEAL}</span>
          <p class="cpf__eyebrow">Certificate of ${tpl === 'compliance' ? 'Compliance' : 'Completion'}</p>
          <p class="cpf__awarded">This is to certify that</p>
          <p class="cpf__name">${esc(name)}</p>
          <p class="cpf__awarded">has successfully completed</p>
          <p class="cpf__course">${esc(title)}</p>
          ${extras.length ? `<div class="cpf__lines">${extras.map(([k, v]) => line(k, v)).join('')}</div>` : ''}
          <div class="cpf__foot">
            ${line('Date of issue', sampleDate())}
            <div class="cpf-sign">
              <span class="cpf-sign__rule"></span>
              <span class="cpf-sign__role">Authorised signatory</span>
            </div>
          </div>
        </div>
        ${/* THE SHEET IS A SPECIMEN AND THE CAPTION SAYS SO. Without it an admin
             can reasonably read the sample name and the sample date as fields
             they are expected to fill in somewhere — and the one thing a preview
             must never do is invent an obligation. */''}
        <p class="cpf__caption">Sample — the learner’s name and the issue date are filled in
          when the certificate is earned. ${esc(TEMPLATE_LABEL[tpl])} template.</p>
      </div>`;
  }

  function open(facts) {
    if (!window.LMSConfirm) { return; }
    const tpl = TEMPLATE_LABEL[(facts || {}).template] || TEMPLATE_LABEL.default;
    LMSConfirm.open({
      title: `${tpl} Certificate`,
      bodyHtml: sheetHtml(facts),
      /* NO FOOTER AT ALL (owner call 2026-10-13: *"remove this since we have a
         close at the bottom"*). This is a LIGHTBOX — there is nothing to agree
         to, nothing to cancel, and the × in the header, the backdrop and Escape
         are already three ways out. A filled primary button reading *Close* was
         a fourth, and the only one that looked like an action. `hideCancel`
         rides along so the variant is unambiguous if the footer ever returns. */
      hideFooter: true,
      hideCancel: true,
      /* ALWAYS. Course Configuration is a side panel in one of its two homes —
         the outline's gear — and `GLB-11`'s default layer is under it, so
         without this the preview opens behind the panel that asked for it. See
         the note on `over` in `lms-confirm.js`; it was found here. */
      over: true,
    });
  }

  return { open, sheetHtml, TEMPLATE_LABEL };
})();
