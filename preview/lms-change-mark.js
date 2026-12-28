/* =============================================================================
   GLB-55 · Pending-changes mark   ·   `lms-change-mark.js`
   -----------------------------------------------------------------------------
   The filled amber alert beside a record's NAME on a listing, saying the record
   is holding something learners are not getting yet. Owner call 2026-11-25:
   *"for the objects, assessments and courses with unplublished changes, show a
   filled alert beside the name, which on hover show 'some changes are
   unpublished' and if for course any objects have version updates, then show
   that text also in the hover tooltip"*.

   🚩 THE SAME GLYPH AS `CRS-03`'s OUTLINE ROW (`UNPUB_GLYPH` in
   `course-builder.js`) AND THE SAME BOX (`.lo-unpub-mark`, 20px target around a
   14px glyph, `icon-feedback-alert`). It is the same fact about the same kind of
   thing, so it is the same mark — one drawing, three listings.

   🚩 PRESENTATIONAL. It does not decide whether a record has unpublished
   changes — each listing asks the one place that knows (`GLB-45`'s diff with
   the editor's own field table, or the course's saved flag; see the hosts).
   The one fact it does compute is a course's out-of-date placements, because
   that is not a property of the course record at all: it is the course's pins
   read against the library, and it moves when somebody ELSE publishes.

     LMSChangeMark.html({ unpublished: true, versionUpdates: 2 })   // '' if neither
     LMSChangeMark.courseVersionUpdates(outline)                    // a count
   ============================================================================= */

window.LMSChangeMark = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const GLYPH = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
    + '<circle cx="12" cy="12" r="9" fill="currentColor"/>'
    + '<path d="M12 7.5v5.5M12 16.2v.3" stroke="var(--sds-bg-neutralWhite-default)"'
    + ' stroke-width="2.2" stroke-linecap="round"/></svg>';

  /* The owner's words, sentence case. The version line was `CRS-03`'s step-2
     wording (*N new versions available*) until the owner's call the same day:
     *"for versions make it - New versions available for N objects"* — it counts
     OBJECTS, which is what the admin will go and open. */
  const UNPUB_TEXT = 'Some changes are unpublished';
  const APPROVAL_TEXT = 'Some changes are pending approval';
  const verText = n => `New versions available for ${n} object${n === 1 ? '' : 's'}`;

  /**
   * @param {{ unpublished?: boolean, versionUpdates?: number }} facts
   * @returns {string} the mark, or '' when there is nothing to say.
   *
   * 🚩 A COURSE WITH ONLY VERSION UPDATES STILL GETS THE MARK, with only that
   * line. The request names the version text as an addition to the tooltip;
   * a course whose objects moved on is holding something learners are not
   * getting either, and a mark that appeared only when BOTH were true would
   * hide the second fact on exactly the rows that have nothing else to say.
   */
  function html(facts) {
    const f = facts || {};
    const lines = [];
    /* `approval` (2026-12-02, first user `ILT-01`): the record is under
       `GLB-57`'s maker/checker, so its held changes wait on a checker — the
       words `DOM-145`'s strip and banner use for the same record. */
    if (f.unpublished) { lines.push(f.approval ? APPROVAL_TEXT : UNPUB_TEXT); }
    if (f.versionUpdates > 0) { lines.push(verText(f.versionUpdates)); }
    if (!lines.length) { return ''; }
    /* Newline-joined: `GLB-16` renders `\n` as `pre-line`, one fact a line.
       🚩 BULLETED WHEN THERE IS MORE THAN ONE (owner call 2026-11-25: *"use
       bullet points for these"*) — two facts read as a list, not as one
       sentence that wrapped. One fact stays a plain sentence: a single bullet
       is a list of one. The accessible name is the facts joined into one. */
    const tip = lines.length > 1 ? lines.map(l => `• ${l}`).join('\n') : lines[0];
    return `<span class="lo-unpub-mark lms-change-mark" role="img" tabindex="0"
                  aria-label="${esc(lines.join('. '))}" data-tooltip="${esc(tip)}">${GLYPH}</span>`;
  }

  /** The version the library is on now — `CRS-03`'s `libraryVersion`, restated. */
  function libraryVersion(id) {
    if (!window.LMSObjectStore) { return null; }
    const rec = LMSObjectStore.get(id);
    if (rec && rec.versionNo) { return rec.versionNo; }
    const list = LMSObjectStore.versions(id) || [];
    return list.length ? list[0].no : null;
  }

  /**
   * How many of a course's library placements are pinned behind the library.
   *
   * 🚩 `CRS-03`'s `placementIsBehind` RULE, RESTATED HERE because the builder's
   * copy is page code and a listing cannot load the page: an OBJECT node, not a
   * pending one, whose effective pin (`versionPending || version`) is below the
   * library's current version. A node with no pin follows the library and is
   * never behind. If the rule moves, it moves in both — §12.269.
   */
  function courseVersionUpdates(outline) {
    let n = 0;
    const walk = nodes => (nodes || []).forEach(node => {
      if (!node) { return; }
      if (node.kind === 'section') { walk(node.items); return; }
      if ((node.itemType || 'object') !== 'object' || node.pending) { return; }
      const pin = node.versionPending || node.version || null;
      const latest = libraryVersion(node.ref || node.id);
      if (pin && latest && pin < latest) { n += 1; }
    });
    walk(outline);
    return n;
  }

  return { html, courseVersionUpdates, GLYPH };
})();
