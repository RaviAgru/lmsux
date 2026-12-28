/* =============================================================================
   DOM-98 · Learning-object preview stage — shared
   -----------------------------------------------------------------------------
   Extracted from `learning-objects.js`, which owned the only copy. `CRS-03`'s
   course-structure section shows a selected learning object exactly as `OBJ-06`
   does — same stage, same description — so this is one component with two
   consumers, not two implementations that will drift.

   It carries the type vocabulary as well as the stage, because anything that
   renders an object needs both: the label, the SDS format mark and the type icon
   travel with the thing they describe.

   What each type previews as, and why:

     video      poster + play, with source and duration stated
     audio      the player's own controls
     document   `DOM-87` renders the CONVERTER's pages — never a browser plugin,
                so PDF/Word/PowerPoint/Excel all go through one path
     rich_text  the authored HTML on a sheet, styled as written
     iframe     the frame itself, plus a strip naming the origin
     scorm      `DOM-94` unzips and runs it for real, with a live SCORM runtime
     xapi       cannot render inline — says so, and offers a launch

   `mount()` must run AFTER the returned HTML is in the document: the document
   viewer binds to its own toolbar and the SCORM player unzips asynchronously into
   a container this only reserves.
   ============================================================================= */

window.LMSLoPreview = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---- Type vocabulary ---------------------------------------------------- */

  const TYPE_LABEL = {
    video: 'Video', document: 'File & PDF', scorm: 'SCORM', xapi: 'xAPI',
    cmi5: 'cmi5', rich_text: 'Free Text', rich_page: 'HTML Content',
    iframe: 'iFrame Embed', audio: 'Audio',
    aicc: 'AICC', image: 'Image',
  };
  const FORMAT_LABEL = { pdf: 'PDF', ppt: 'PPT', doc: 'DOC', xlsx: 'XLSX', gsuite: 'Google Suite' };
  const STATUS_META = {
    /* FOUR statuses, four tones, all distinct — settled 2026-09-02 after Archived
       became a status an admin actually sees. It had been sharing `neutral` with
       Draft, which are opposite meanings (never published yet · taken out of
       service) wearing the same badge in a column people scan.
       **Archived is the yellow one** (owner call): it is the state that wants a
       second look. That pushed `unpublished` off `warning` and onto `info` —
       blue for "was live, now not", which is a quieter fact than the archive and
       still not the grey that means "never was". Nothing here is arbitrary any
       more, but nor is any of it named by SDS: there are exactly four tones and
       four statuses. 🚩 §12.69. */
    draft:       { label: 'Draft',       tone: 'neutral' },
    published:   { label: 'Published',   tone: 'success' },
    unpublished: { label: 'Unpublished', tone: 'info' },
    archived:    { label: 'Archived',    tone: 'warning' },
  };
  /* A 24-grid glyph living on the 16 canvas: one scale, stated once. 1.7 was
     the old wrapper's stroke width; at 0.667 it lands on 1.13, near enough to
     Sapien's 1 that the odd one out does not read as a different family. */
  const LEGACY = paths =>
    `<g transform="scale(0.6667)" stroke="currentColor" stroke-width="1.5" `
    + `stroke-linecap="round" stroke-linejoin="round">${paths}</g>`;

  /* =========================================================================
     THE LO TYPE MARKS — SAPIEN'S OWN ARTWORK, EXPORTED FROM THE OWNER'S FRAME
     -------------------------------------------------------------------------
     Owner call 2026-11-12, with the frame: *"Use the icons in this frame …
     most of these are icons are from sds. the ones marked as new needs to be
     exported as svg and used but keep them consistent at all places."*
     `[Figma qQgKJmYhSgDt0UUZdRoMWW 782-50703 "LO Icons"]`.

     WHAT WAS HERE BEFORE: nine glyphs drawn by hand on a 24 grid — a Feather-ish
     set that looked like a design system and was not one. The frame answers the
     question those drawings were guessing at, and seven of its nine are SDS
     instances (Play · Microphone · Text File · file-globe · Code · File-Multiple
     Check · Pencil Square); the two marked NEW are components local to the LMS
     file (Class Lesson for an ILT, Browser Code 2 for an iFrame embed), which
     is why they are exported rather than referenced.

     🚩 THE GRID CHANGES WITH THEM — 16, not 24. Sapien draws these on a 16px
     canvas with a 12px live area and a 1px stroke; re-plotting them onto a 24
     grid would mean redrawing them, which is the thing this replaces. So
     `typeMark` emits `viewBox="0 0 16 16"` and no `stroke-width`, leaving SVG's
     own default of 1 — the Figma value, which is why the export omits it.
     🚩 EVERY PATH IS `currentColor`, converted from the `#4D4D4D` the export
     hard-codes, so an `icon-*` token on the parent still colours the mark.
     🚩 IDS ARE STRIPPED. Figma names every path (`id="Vector_2"`), and these
     marks are inlined dozens of times per page — a table of twenty rows would
     otherwise carry twenty elements with one id.
     🚩 THE FILES ARE THE SOURCE OF TRUTH and live beside this map, in
     `LMS App/src/assets/icons/lo-*.svg`. A preview page cannot fetch (every
     other asset here is a `.js` global for the same reason), so the payloads are
     inlined here — but the Angular build should `<use>` the files, and the two
     must not drift: re-export to the files, then re-inline.
     🚩 WHAT THE FRAME DOES NOT ANSWER: `xapi`, `cmi5`, `aicc` and `image` are
     not on it. They keep their 24-grid drawings, scaled into the new canvas by
     `LEGACY_SCALE` rather than redrawn — an honest stand-in that looks like the
     others until the owner adds them. §12 records the gap.
     ========================================================================= */
  const TYPE_ICON = {
    video:      '<path d="M3.26562 12.5393C3.26867 12.7165 3.32025 12.8895 3.41473 13.0395C3.50921 13.1894 3.64299 13.3107 3.80152 13.3899C3.95984 13.4793 4.13858 13.5264 4.32041 13.5264C4.50225 13.5264 4.68099 13.4793 4.8393 13.3899L12.1974 8.839C12.3575 8.76187 12.4925 8.64112 12.587 8.49065C12.6815 8.34016 12.7317 8.16607 12.7317 7.98836C12.7317 7.81065 12.6815 7.63655 12.587 7.48608C12.4925 7.33559 12.3575 7.21485 12.1974 7.13772L4.8393 2.62084C4.68099 2.53138 4.50225 2.48438 4.32041 2.48438C4.13858 2.48438 3.95984 2.53138 3.80152 2.62084C3.64299 2.7001 3.50921 2.82131 3.41473 2.97128C3.32025 3.12125 3.26867 3.29425 3.26562 3.47147V12.5393Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/>',
    audio:      '<g> <g> <path d="M7.53613 13.5218V11.8227C7.53613 11.5587 7.74388 11.3447 8.00015 11.3447C8.25642 11.3447 8.46417 11.5587 8.46417 11.8227V13.5218C8.46417 13.7858 8.25642 13.9998 8.00015 13.9998C7.74388 13.9998 7.53613 13.7858 7.53613 13.5218Z" fill="currentColor"/> <path d="M10.0099 5.02661C10.0099 3.88302 9.1099 2.95597 7.99971 2.95597C6.88954 2.95597 5.98957 3.88302 5.98956 5.02661V7.15046L5.99953 7.36238C6.10256 8.40643 6.95899 9.2211 7.99971 9.2211C9.10989 9.2211 10.0099 8.29404 10.0099 7.15046V5.02661ZM10.9379 7.15046C10.9379 8.82201 9.62243 10.1771 7.99971 10.1771C6.42776 10.1771 5.14392 8.90546 5.06515 7.30636L5.06152 7.15046V5.02661C5.06153 3.35506 6.377 2 7.99971 2C9.62244 2 10.9379 3.35505 10.9379 5.02661V7.15046Z" fill="currentColor"/> <path d="M3 7.15084C3 6.88685 3.20775 6.67285 3.46402 6.67285C3.72029 6.67285 3.92804 6.88685 3.92804 7.15084C3.92804 9.46738 5.75112 11.3453 8 11.3453C10.2489 11.3453 12.072 9.46739 12.072 7.15084C12.072 6.88685 12.2797 6.67285 12.536 6.67285C12.7923 6.67285 13 6.88685 13 7.15084C13 9.99535 10.7614 12.3013 8 12.3013C5.23858 12.3013 3 9.99535 3 7.15084Z" fill="currentColor"/> </g> </g> </g> </g> </g>',
    document:   '<path d="M12.7658 12.6538C12.7658 12.8782 12.6744 13.0935 12.5119 13.2522C12.3494 13.4108 12.1289 13.5 11.8991 13.5H4.09909C3.86923 13.5 3.64879 13.4108 3.48626 13.2522C3.32373 13.0935 3.23242 12.8782 3.23242 12.6538V3.34615C3.23242 3.12174 3.32373 2.90652 3.48626 2.74783C3.64879 2.58915 3.86923 2.5 4.09909 2.5H9.73242L12.7658 5.46154V12.6538Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/> <path d="M5.83203 6.88477H7.56536" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/> <path d="M5.83203 9.96191H10.1654" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/>',
    scorm:      '<g> <path d="M11.6423 2.45374H4.35818C3.91119 2.45374 3.54883 2.83576 3.54883 3.30701V12.693C3.54883 13.1643 3.91119 13.5463 4.35818 13.5463H11.6423C12.0893 13.5463 12.4517 13.1643 12.4517 12.693V3.30701C12.4517 2.83576 12.0893 2.45374 11.6423 2.45374Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/> <path d="M5.97656 11.6923H10.0233" stroke="currentColor" stroke-width="0.8" stroke-linecap="round" stroke-linejoin="round"/> </g> <g> <path d="M8.00025 9.27944C9.54509 9.27944 10.7974 8.02714 10.7974 6.48231C10.7974 4.9375 9.54509 3.68518 8.00025 3.68518C6.45544 3.68518 5.20312 4.9375 5.20312 6.48231C5.20312 8.02714 6.45544 9.27944 8.00025 9.27944Z" stroke="currentColor" stroke-width="0.8" stroke-linecap="round" stroke-linejoin="round"/> <path d="M5.20312 6.48254H10.7974" stroke="currentColor" stroke-width="0.8" stroke-linecap="round" stroke-linejoin="round"/> <path d="M9.07547 6.48231C9.02262 7.50519 8.64586 8.48475 7.99965 9.27944C7.35343 8.48475 6.97667 7.50519 6.92383 6.48231C6.97667 5.45943 7.35343 4.47985 7.99965 3.68518C8.64586 4.47985 9.02262 5.45943 9.07547 6.48231Z" stroke="currentColor" stroke-width="0.8" stroke-linecap="round" stroke-linejoin="round"/> </g>',
    rich_page:  '<path d="M6.85742 12.0001L9.14314 4.00012" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/> <path d="M11.2571 10.8576L14 8.00045L11.2571 5.14331M4.74286 5.14331L2 8.00045L4.74286 10.8576" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/>',
    rich_text:  '<g> <path fill-rule="evenodd" clip-rule="evenodd" d="M2 4.32773C2 3.54752 2.63249 2.91504 3.4127 2.91504H6.61205C6.88742 2.91504 7.11065 3.13827 7.11065 3.41364C7.11065 3.689 6.88742 3.91223 6.61205 3.91223H3.4127C3.18322 3.91223 2.99719 4.09826 2.99719 4.32773V12.5546C2.99719 12.784 3.18321 12.9701 3.4127 12.9701H11.6396C11.8691 12.9701 12.0551 12.7841 12.0551 12.5546V9.35524C12.0551 9.07987 12.2783 8.85665 12.5537 8.85665C12.8291 8.85665 13.0523 9.07987 13.0523 9.35524V12.5546C13.0523 13.3348 12.4198 13.9673 11.6396 13.9673H3.4127C2.6325 13.9673 2 13.3348 2 12.5546V4.32773Z" fill="currentColor"/> <path fill-rule="evenodd" clip-rule="evenodd" d="M12.0228 2.46065C12.0228 2.46065 12.0228 2.46065 12.0228 2.46066L13.571 4.00893C13.9431 4.38093 13.9431 4.98411 13.5711 5.35612C13.5711 5.35613 13.5711 5.35614 13.571 5.35615L8.9563 9.97094C8.90691 10.0203 8.844 10.054 8.7755 10.0677L5.78162 10.6665C5.66561 10.6897 5.54569 10.6534 5.46204 10.5697C5.37838 10.4861 5.34207 10.3661 5.36528 10.2501L5.96405 7.25627C5.97775 7.18777 6.01142 7.12486 6.06081 7.07547L10.6756 2.46065L10.6756 2.46065C11.0476 2.08865 11.6507 2.08863 12.0228 2.46065ZM11.176 2.96103L6.63694 7.5001L6.16326 9.8685L8.53167 9.39482L13.0707 4.85575L13.0707 4.85572C13.1664 4.76007 13.1664 4.60501 13.0707 4.50936L13.0707 4.50933L11.5224 2.96103L11.5224 2.96102C11.4267 2.86538 11.2717 2.86536 11.176 2.96103Z" fill="currentColor"/> <path fill-rule="evenodd" clip-rule="evenodd" d="M10.57 2.35504C11.0004 1.92463 11.6983 1.92461 12.1287 2.35505L12.1294 2.35576L13.677 3.90331C13.677 3.90331 13.677 3.90332 13.677 3.90331C14.1075 4.33373 14.1075 5.03163 13.677 5.46206L9.06224 10.0769C8.99196 10.1472 8.90246 10.1951 8.805 10.2145L5.81112 10.8133C5.64607 10.8463 5.47545 10.7947 5.35643 10.6757C5.23742 10.5566 5.18576 10.386 5.21877 10.221L5.81755 7.2271C5.83704 7.12964 5.88494 7.04014 5.95521 6.96987L10.5688 2.35626L10.57 2.35504ZM10.7815 2.56658L6.16675 7.1814C6.13824 7.20991 6.1188 7.24623 6.11089 7.28577L5.51212 10.2796C5.49872 10.3466 5.51968 10.4158 5.56797 10.4641C5.61626 10.5124 5.68549 10.5334 5.75245 10.52L8.74633 9.9212C8.78587 9.91329 8.82219 9.89386 8.8507 9.86534L13.4654 5.25055C13.4653 5.25064 13.4655 5.25045 13.4654 5.25055C13.7788 4.93692 13.779 4.42836 13.4655 4.11487L11.9172 2.56659C11.604 2.25338 11.0964 2.25299 10.7827 2.56543L10.7815 2.56658ZM11.4167 3.06693C11.3795 3.02972 11.3192 3.02972 11.2819 3.06696L6.7749 7.57401L6.35411 9.67799L8.45809 9.25719L12.9651 4.75014C12.9651 4.75015 12.9651 4.75014 12.9651 4.75014C13.0021 4.71309 13.0024 4.65311 12.9657 4.61584L11.4167 3.06693C11.4167 3.06694 11.4167 3.06692 11.4167 3.06693ZM11.0704 2.85543C11.2245 2.70135 11.4743 2.70136 11.6283 2.85542L13.1759 4.40303L13.1767 4.40373C13.3308 4.5578 13.3307 4.8076 13.1766 4.96166L8.63761 9.50075C8.61673 9.52163 8.59013 9.53586 8.56117 9.54166L6.19276 10.0153C6.14372 10.0251 6.09302 10.0098 6.05766 9.97443C6.0223 9.93907 6.00695 9.88837 6.01675 9.83933L6.49044 7.47093C6.49623 7.44197 6.51046 7.41537 6.53134 7.39449L11.0704 2.85543Z" fill="currentColor"/> </g> </g> </g> </g>',
    iframe:     '<path d="M13.0769 2H2.92308C2.41328 2 2 2.41328 2 2.92308V13.0769C2 13.5867 2.41328 14 2.92308 14H13.0769C13.5867 14 14 13.5867 14 13.0769V2.92308C14 2.41328 13.5867 2 13.0769 2Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/> <path d="M2 4.5H14.0001" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/> <path d="M6.5 8L5 9.5L6.5 11" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/> <path d="M9.5 8L11 9.5L9.5 11" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/>',
    assessment: '<g> <path d="M12.3978 3.377C12.3978 3.03135 12.1165 2.75102 11.7696 2.75096H4.23134C3.8845 2.75102 3.60321 3.03135 3.60315 3.377V12.623C3.60331 12.9686 3.88456 13.249 4.23134 13.249H11.7696C12.1164 13.249 12.3977 12.9686 12.3978 12.623V3.377ZM13.1514 12.623C13.1512 13.3835 12.5327 13.9999 11.7696 14H4.23134C3.46825 13.9999 2.84977 13.3835 2.84961 12.623V3.377C2.84967 2.61646 3.46818 2.00006 4.23134 2H11.7696C12.5328 2.00006 13.1513 2.61646 13.1514 3.377V12.623Z" fill="currentColor" stroke="currentColor" stroke-width="0.3" stroke-linecap="round" stroke-linejoin="round"/> </g> <g> <path d="M11.0181 4.55627C11.2261 4.55645 11.3949 4.72455 11.3949 4.93206C11.3949 5.13956 11.2261 5.30767 11.0181 5.30784L8.00177 5.30784C7.79361 5.30784 7.625 5.13967 7.625 4.93206C7.625 4.72444 7.79361 4.55627 8.00177 4.55627L11.0181 4.55627Z" fill="currentColor" stroke="currentColor" stroke-width="0.2" stroke-linecap="round" stroke-linejoin="round"/> <path d="M6.225 4.15746C6.37066 4.00935 6.60922 4.00722 6.7579 4.15234C6.90649 4.29749 6.90932 4.53525 6.76376 4.68342L5.72655 5.73827C5.65569 5.81029 5.55875 5.85075 5.45753 5.85077C5.35633 5.85077 5.25939 5.81026 5.18852 5.73827L4.71719 5.25833C4.57158 5.11013 4.57363 4.8724 4.72232 4.72725C4.87101 4.58215 5.10957 4.58497 5.25522 4.7331L5.4568 4.93837L6.225 4.15746Z" fill="currentColor" stroke="currentColor" stroke-width="0.2" stroke-linecap="round" stroke-linejoin="round"/> </g> <g> <path d="M11.0181 7.62463C11.2261 7.62481 11.3949 7.79291 11.3949 8.00042C11.3949 8.20792 11.2261 8.37603 11.0181 8.3762L8.00177 8.3762C7.79361 8.3762 7.625 8.20803 7.625 8.00042C7.625 7.7928 7.79361 7.62463 8.00177 7.62463L11.0181 7.62463Z" fill="currentColor" stroke="currentColor" stroke-width="0.2" stroke-linecap="round" stroke-linejoin="round"/> <path d="M6.225 7.22533C6.37066 7.07722 6.60922 7.07509 6.7579 7.22021C6.90649 7.36536 6.90932 7.60312 6.76376 7.75129L5.72655 8.80614C5.65569 8.87816 5.55875 8.91862 5.45753 8.91864C5.35633 8.91864 5.25939 8.87813 5.18852 8.80614L4.71719 8.3262C4.57158 8.178 4.57363 7.94027 4.72232 7.79512C4.87101 7.65002 5.10957 7.65284 5.25522 7.80097L5.4568 8.00624L6.225 7.22533Z" fill="currentColor" stroke="currentColor" stroke-width="0.2" stroke-linecap="round" stroke-linejoin="round"/> </g> <g> <path d="M11.0162 10.6929C11.2242 10.693 11.3929 10.8611 11.3929 11.0687C11.3929 11.2762 11.2242 11.4443 11.0162 11.4444L7.99982 11.4444C7.79166 11.4444 7.62305 11.2763 7.62305 11.0687C7.62305 10.861 7.79166 10.6929 7.99982 10.6929L11.0162 10.6929Z" fill="currentColor" stroke="currentColor" stroke-width="0.2" stroke-linecap="round" stroke-linejoin="round"/> <path d="M6.225 10.2937C6.37066 10.1456 6.60922 10.1434 6.7579 10.2886C6.90649 10.4337 6.90932 10.6715 6.76376 10.8197L5.72655 11.8745C5.65569 11.9465 5.55875 11.987 5.45753 11.987C5.35633 11.987 5.25939 11.9465 5.18852 11.8745L4.71719 11.3946C4.57158 11.2464 4.57363 11.0086 4.72232 10.8635C4.87101 10.7184 5.10957 10.7212 5.25522 10.8693L5.4568 11.0746L6.225 10.2937Z" fill="currentColor" stroke="currentColor" stroke-width="0.2" stroke-linecap="round" stroke-linejoin="round"/> </g>',
    ilt:        '<path d="M5 5C5.82843 5 6.5 4.32843 6.5 3.5C6.5 2.67157 5.82843 2 5 2C4.17157 2 3.5 2.67157 3.5 3.5C3.5 4.32843 4.17157 5 5 5Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/> <path d="M2 10.25H3.5L4 14H6.5L7 7.25H9.375C9.99632 7.25 10.5 6.74632 10.5 6.125C10.5 5.50368 9.99632 5 9.375 5H5C3.34315 5 2 6.34315 2 8V10.25Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/> <path d="M8.5 2H13C13.5523 2 14 2.44772 14 3V9C14 9.55228 13.5523 10 13 10H9" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/>',
    /* 🚩 `audio` AND `rich_text` COME FROM THE ICON LIBRARY ITSELF, not from the
       LO Icons frame (owner call 2026-11-12, with the node links: *"fix the
       stroke width of audio and free text icons"*).
       `[Figma V7v9u58ygmjUXjQF8KpA1S Microphone 1879-36834 · Pencil Square
       1-28631]`, both **Size=Small**.
       The frame's two were visibly heavier than the other seven, and the cause
       was the SIZE they were taken at: an SDS icon is drawn per size — the
       Small is its own symbol with its own geometry, not the Medium scaled —
       and these two had come off a larger variant. Taking the Small symbol is
       the whole fix; nothing in CSS could have reached it, because every icon
       in this library is an EXPANDED OUTLINE (filled geometry, no stroke), so
       there is no `stroke-width` to set. §12.259 records that for the rest. */
    /* ---- Not on the owner's frame: 24-grid holdovers, scaled ------------- */
    xapi:     LEGACY('<circle cx="12" cy="12" r="9"/><path d="M8 12h8M12 8v8"/>'),
    cmi5:     LEGACY('<circle cx="12" cy="12" r="9"/><path d="M9 12h6"/>'),
  };
  /* The unknown mark is LEGACY too — a bare 24-grid circle on a 16 canvas would
     have drawn a ring half again too big around everything this map misses. */
  const typeIcon = t => TYPE_ICON[t] || LEGACY('<circle cx="12" cy="12" r="9"/>');

  /**
   * The finished mark, wrapper included (2026-09-30).
   *
   * `typeIcon` returns PATHS, so for years every caller wrote its own `<svg>`
   * around them — and four of them did, at three stroke widths. Nothing about
   * that wrapper is a caller's decision; only the SIZE is. So the module returns
   * the icon and the caller says how big.
   *
   * @param {object|string} o an item (read `itemType` then `objectType`) or a
   *   bare type key. Taking the record is the useful form: an assessment and an
   *   ILT event have no `objectType`, and every caller was writing the same
   *   two-step fallback before asking.
   */
  function typeMark(o, size) {
    const key = (o && typeof o === 'object')
      ? ((o.itemType && o.itemType !== 'object') ? o.itemType : o.objectType)
      : o;
    const n = size || 16;
    /* 🚩 16 GRID AND NO `stroke-width` (2026-11-12, with the Figma artwork) —
       SVG's default of 1 is the Sapien value, which is why the export omits it.
       The paths carry their own `stroke`/`linecap`/`linejoin`; the wrapper keeps
       only what is the CALLER's business, which is the size. */
    return `<svg width="${n}" height="${n}" viewBox="0 0 16 16" fill="none"
                 stroke="currentColor" stroke-linecap="round"
                 stroke-linejoin="round" aria-hidden="true">${typeIcon(key)}</svg>`;
  }

  /* ---- SDS document-format icons ------------------------------------------
   * Figma: Sapien Design System 8738:36612. A white page with a folded corner,
   * a coloured label band and 10px bold caps. Colours come from the SDS graph
   * palette; the outline is icon/neutralGrey/subtle-C.
   *
   * 🚩 SDS has no Google Suite mark — using the turquoise DOCX colour with a
   * "GS" label until one exists.
   * ----------------------------------------------------------------------- */
  const FORMAT_ICON_COLOR = {
    mp3:    'var(--sds-bg-graph-yellow-6)',
    txt:    'var(--sds-bg-graph-blue-6)',
    html:   'var(--sds-bg-graph-purple-6)',
    url:    'var(--sds-bg-graph-turquoise-6)',
    pdf:    'var(--sds-bg-graph-red-6)',
    doc:    'var(--sds-bg-graph-blue-6)',
    ppt:    'var(--sds-bg-graph-vermillion-6)',
    xlsx:   'var(--sds-bg-graph-green-6)',
    gsuite: 'var(--sds-bg-graph-turquoise-6)',
    mp4:    'var(--sds-bg-graph-purple-6)',
    pkg:    'var(--sds-bg-graph-lime-6)',
    /* Images. Course material accepts JPEG, PNG and GIF, and without a
       key of their own they were being relabelled as PDF at upload just to get a
       badge — which put a red PDF marker on every screenshot. */
    img:    'var(--sds-bg-graph-turquoise-6)',
  };
  const FORMAT_ICON_TEXT = {
    pdf: 'PDF', doc: 'DOC', ppt: 'PPT', xlsx: 'XLSX', gsuite: 'GS', mp4: 'MP4', pkg: 'PKG',
    mp3: 'MP3', txt: 'TXT', html: 'HTML', url: 'URL', img: 'IMG',
  };

  /** Which format mark a row should carry, given its type and file format. */
  function formatKeyFor(o) {
    if (o.fileFormat) { return o.fileFormat; }
    switch (o.objectType) {
      case 'video':     return 'mp4';
      case 'audio':     return 'mp3';
      case 'scorm':
      case 'xapi':
      case 'cmi5':      return 'pkg';
      case 'rich_text': return 'txt';
      case 'rich_page': return 'html';
      case 'iframe':    return 'url';
      default:          return null;
    }
  }

  function formatIcon(key, size) {
    const w = size || 26;
    const h = Math.round(w * 32 / 26);
    const fill = FORMAT_ICON_COLOR[key];
    const text = FORMAT_ICON_TEXT[key];
    if (!fill) {
      return `<svg width="${w}" height="${h}" viewBox="0 0 26 32" fill="none" aria-hidden="true">
        <path d="M2 3a2 2 0 0 1 2-2h11l9 9v20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z" fill="#fff" stroke="var(--sds-icon-neutralGrey-subtleC)"/>
        <path d="M15 1v7a2 2 0 0 0 2 2h7" fill="none" stroke="var(--sds-icon-neutralGrey-subtleC)"/></svg>`;
    }
    // Long labels need a wider band, so the band width tracks the text length.
    const bandW = text.length >= 4 ? 22 : 17;
    return `<svg width="${w}" height="${h}" viewBox="0 0 26 32" fill="none" aria-hidden="true">
      <path d="M2 3a2 2 0 0 1 2-2h11l9 9v20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z" fill="#fff" stroke="var(--sds-icon-neutralGrey-subtleC)"/>
      <path d="M15 1v7a2 2 0 0 0 2 2h7" fill="none" stroke="var(--sds-icon-neutralGrey-subtleC)"/>
      <rect x="0.5" y="14" width="${bandW}" height="11" rx="2" fill="${fill}"/>
      <text x="${0.5 + bandW / 2}" y="21.8" text-anchor="middle" fill="#fff"
            font-family="DarwinSans, sans-serif" font-size="7.5" font-weight="600">${text}</text>
    </svg>`;
  }

  function durationLabel(mins) {
    if (mins == null) { return '—'; }
    if (mins < 60) { return `${mins} min`; }
    const h = Math.floor(mins / 60), m = mins % 60;
    return m ? `${h}h ${m}m` : `${h}h`;
  }

  /**
   * A video's duration is read from the media itself, so it is exact. For files
   * and packages it is a human estimate of time-to-read or time-to-complete.
   * Marking the difference matters: these values feed CPD and transcript
   * reporting, where an estimate and a measurement are not the same claim.
   */
  const isEstimatedDuration = o => o.objectType !== 'video';

  /* Where a package's bytes come from, in order:
       1. `packageBytes` — kept in memory when a zip is uploaded this session
       2. the seeded package — embedded base64, so it works on file:// too
     Never a fetch: `fetch()` fails on file:// and these pages must open by
     double-click (LMS App/README.md). */
  function packageBytesFor(o) {
    if (o.packageBytes && o.packageBytes.length) { return o.packageBytes; }
    if (o.packageSeeded && typeof window.LMS_SCORM_PACKAGE_BYTES === 'function') {
      return window.LMS_SCORM_PACKAGE_BYTES();
    }
    return null;
  }

  const PLAY_ICON = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';

  /* ---- The stage ---------------------------------------------------------- */

  function stage(o, opts) {
    const o2 = opts || {};
    /* The SCORM host needs a unique id when two consumers can be on one page. */
    const scormHostId = o2.scormHostId || 'loScormHost';
    const thumb = o.thumbnailUrl
      ? `<img class="lo-stage__img" src="${esc(o.thumbnailUrl)}" alt="" onerror="this.remove()">` : '';

    if (o.objectType === 'video') {
      const external = o.sourceKind === 'url';
      return `<div class="lo-stage">${thumb}
        <div class="lo-stage__inner">
          <button class="lo-play" aria-label="Play ${esc(o.title)}">${PLAY_ICON}</button>
          <div class="lo-stage__note">
            ${external
              ? `Hosted on ${esc(o.provider)} — opens in the embedded player`
              : 'Uploaded file · plays inline'}
            <br>${durationLabel(o.durationMinutes)}${o.credits != null ? ` · ${o.credits} credits` : ''}
          </div>
        </div></div>`;
    }

    if (o.objectType === 'audio') {
      return `<div class="lo-stage lo-stage--audio">
        <div class="lo-stage__inner">
          <button class="lo-play" aria-label="Play ${esc(o.title)}">${PLAY_ICON}</button>
          <div class="lo-stage__note">
            Audio · ${durationLabel(o.durationMinutes)}
          </div>
        </div></div>`;
    }

    if (o.objectType === 'document') {
      /* Spec: consumption is an in-app inline viewer, never download-only.
         DOM-87 renders the converter's page HTML, so PDF, Word, PowerPoint and
         Excel all go through one path — no browser plugin involved. */
      const viewer = window.LMSDocViewer && LMSDocViewer.html({
        pages: o.docPages, kind: o.docKind,
        formatLabel: FORMAT_LABEL[o.fileFormat] || 'Document',
      });
      if (viewer) { return viewer; }
      // No converted pages yet: say so rather than draw a fake page.
      return `<div class="lo-doc-page lo-doc-page--unsupported">
          ${formatIcon(formatKeyFor(o), 40)}
          <p class="lo-doc-page__note">
            <strong>Not converted yet.</strong><br>
            The inline viewer renders pages produced by the document converter.
            This file has not been through it.
          </p>
        </div>`;
    }

    /* Free text previews as the page it is: the authored HTML rendered on a sheet,
       with the same styling the editor applied — the point of the type is that
       what was written is what is seen, so a plain-text dump would misrepresent
       it. */
    if (o.objectType === 'rich_text') {
      if (!o.contentHtml) {
        return `<div class="lo-doc-page lo-doc-page--unsupported">
            <p class="lo-doc-page__note"><strong>Nothing written yet.</strong><br>
            This page has no content.</p>
          </div>`;
      }
      return `<div class="lo-page">
          <div class="lo-page__sheet"><div class="lo-page__body">${o.contentHtml}</div></div>
        </div>`;
    }

    /* An HTML Content object previews as the page it composes to, through the same
       `DOM-117` renderer the editor's own preview uses — one renderer, so what the
       admin arranged and what the learner sees cannot diverge.

       `pageBlocks` first, `contentHtml` only as the fallback: the blocks are the
       source and the HTML is a projection saved beside them, so a record written
       before the composer existed still shows something. */
    if (o.objectType === 'rich_page') {
      const html = (window.LMSPageComposer && Array.isArray(o.pageBlocks) && o.pageBlocks.length)
        ? LMSPageComposer.toHtml(o.pageBlocks)
        : (o.contentHtml || '');
      if (!html) {
        return `<div class="lo-doc-page lo-doc-page--unsupported">
            <p class="lo-doc-page__note"><strong>Nothing on the page yet.</strong><br>
            This page has no sections.</p>
          </div>`;
      }
      return `<div class="lo-page">
          <div class="lo-page__sheet"><div class="lo-page__body">${html}</div></div>
        </div>`;
    }

    /* An iFrame Embed previews as the thing itself — the frame and nothing else.
       Sandboxed without `allow-same-origin`, so the framed page runs in an opaque
       origin and cannot reach this document. */
    if (o.objectType === 'iframe') {
      if (!o.embedUrl) {
        return `<div class="lo-stage lo-stage--pkg">
            <div class="lo-stage__inner">
              <div class="lo-stage__note">No embed URL on this object — nothing to frame.</div>
            </div></div>`;
      }
      /* The URL sits in a strip attached to the top of the frame, the way the
         document viewer's toolbar does. Without it nothing on screen says where
         the framed page came from, and "which site is this?" is the first
         question anyone asks of an embed. */
      return `<div class="lo-embed">
          <div class="lo-embed__bar">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 4v5"/>
            </svg>
            <a class="lo-embed__url" href="${esc(o.embedUrl)}" target="_blank"
               rel="noreferrer noopener" data-tooltip="Open in a new tab">${esc(o.embedUrl)}</a>
          </div>
          <iframe class="lo-embed__frame" src="${esc(o.embedUrl)}" title="${esc(o.title)}"
                  sandbox="allow-scripts allow-forms allow-popups"
                  referrerpolicy="no-referrer" loading="lazy"></iframe>
        </div>`;
    }

    /* SCORM renders for real: DOM-94 unzips the package in the browser, rewrites
       its relative assets to blob URLs and gives it a live SCORM runtime to talk
       to. The mount is async, so the stage is a container the player fills. */
    if (o.objectType === 'scorm' && packageBytesFor(o)) {
      return `<div class="lo-scorm" id="${esc(scormHostId)}"></div>`;
    }

    /* A SCORM object with no bytes: a record saved in a previous session. Says
       which, rather than offering a launch that cannot happen. */
    if (o.objectType === 'scorm') {
      return `<div class="lo-doc-page lo-doc-page--unsupported">
          ${formatIcon('pkg', 40)}
          <p class="lo-doc-page__note">
            <strong>No package stored on this record.</strong><br>
            The zip lives on the server in production. In this preview a package is
            only renderable if it is the seeded one, or was uploaded during this
            session — re-upload it from Edit to preview it.
          </p>
        </div>`;
    }

    // xAPI and anything else that cannot render inline.
    const mode = o.showAs === 'embedded' ? 'Embedded (inline)' : 'Pop-up (new tab)';
    return `<div class="lo-stage lo-stage--pkg">
        <div class="lo-stage__inner">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom:8px">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
            <path d="m3.3 7 8.7 5 8.7-5M12 22V12"/>
          </svg>
          <div class="lo-stage__note">
            ${esc(TYPE_LABEL[o.objectType] || o.objectType)} package · launches as <strong>${mode}</strong><br>
            Packages cannot render inline — launch to preview.
          </div>
          <button class="cf-btn cf-btn--primary" style="margin-top:12px" id="loLaunch">Launch preview</button>
        </div></div>`;
  }

  /* The description belongs to the content, not to the metadata: it says what the
     object teaches, which is what you read straight after watching it.

     FIVE LINES, THEN A *View more* (owner call 2026-10-26).
     -----------------------------------------------------------------------
     🚩 Not because the prose matters less — because it sits ABOVE Resources in
     the same column, and a description of any real length pushed that block
     entirely below the fold, where an admin who did not think to scroll never
     learned the object had resources at all. Clamped, the first resource rows
     land in view and scrolling becomes a choice rather than the only way to
     discover the block exists. Its own `max-height` scroll went with it: a
     nested scrollbar inside a scrolling panel was the thing doing the hiding.

     The cut is a LINE count, not a pixel height — this is prose at a known
     line-height, and `-webkit-line-clamp` is still the only cross-browser way
     to cut at a line. The button ships in the markup and is HIDDEN when
     nothing overflows, measured at mount rather than guessed from a character
     count: the same prose clamps at one panel width and not another. Same
     shape as `DOM-128`'s `.al-entry__more`. */
  function description(o) {
    return o.descriptionHtml
      ? `<div class="lo-desc is-clamped">
           <p class="lo-desc__title">Description</p>
           <div class="lo-desc__body">${o.descriptionHtml}</div>
           <button class="lo-desc__more" type="button" data-lo-desc-more
                   aria-expanded="false" hidden>View more</button>
         </div>`
      : '';
  }

  /** Reveal the control only when there is something behind it.
      🚩 Skips an OPEN block on purpose: expanded prose no longer overflows, so
      re-measuring it would hide the only way back to collapsed. */
  function measureDescription(root) {
    const wrap = (root || document).querySelector('.lo-desc');
    if (!wrap || wrap.classList.contains('is-open')) { return; }
    const body = wrap.querySelector('.lo-desc__body');
    const more = wrap.querySelector('[data-lo-desc-more]');
    if (!body || !more) { return; }
    more.hidden = body.scrollHeight <= body.clientHeight + 1;
  }

  /** Toggle, given the pressed button. The consumer owns the delegation, since
      the panel it lives in already has one click listener. */
  function toggleDescription(btn) {
    const wrap = btn && btn.closest('.lo-desc');
    if (!wrap) { return; }
    const open = wrap.classList.toggle('is-open');
    btn.textContent = open ? 'View less' : 'View more';
    btn.setAttribute('aria-expanded', String(open));
  }

  /**
   * Two layout modes, because the two kinds of stage want opposite things. A
   * document viewer or a live embed must fill its pane exactly — the viewer so
   * its toolbar stays put while pages scroll under it, the embed because a frame
   * sized in percentages collapses to nothing without a definite height — and
   * neither works if the container scrolls. Every other stage is one fixed-ratio
   * block, and that block plus a description is often taller than the pane, so
   * there the container scrolls instead.
   */
  function fillsPane(html) {
    return html.indexOf('doc-viewer') !== -1
        || html.indexOf('lo-embed') !== -1
        || html.indexOf('lo-page') !== -1
        || html.indexOf('lo-scorm') !== -1;
  }

  /** Run after the stage HTML is in the document. */
  function mount(o, opts) {
    const o2 = opts || {};
    measureDescription(o2.root);
    if (window.LMSDocViewer) { LMSDocViewer.mount(); }
    const pkg = o.objectType === 'scorm' ? packageBytesFor(o) : null;
    if (pkg && window.LMSScormPlayer) {
      LMSScormPlayer.mount(o2.scormHostId || 'loScormHost', {
        bytes: pkg, name: o.title, standard: 'scorm', showAs: o.showAs,
        /* PASSED THROUGH, not consumed here. `DOM-94` already runs a real SCORM
           runtime and logs every call the package makes; a host that cares what
           the package REPORTED — `CRS-08` marks a lesson complete when the SCO
           sets `lesson_status` — needs those calls, and an admin previewing an
           object does not. Absent, the player behaves exactly as before. */
        onLog: o2.onScorm || null,
      });
    }
  }

  /** Blob URLs outlive the DOM that referenced them, so a consumer that tears
      down a stage has to say so or leak every asset in the package. */
  function destroy() {
    if (window.LMSScormPlayer) { LMSScormPlayer.destroy(); }
  }

  return {
    TYPE_LABEL, FORMAT_LABEL, STATUS_META, TYPE_ICON, typeIcon, typeMark,
    FORMAT_ICON_COLOR, FORMAT_ICON_TEXT, formatKeyFor, formatIcon,
    durationLabel, isEstimatedDuration, packageBytesFor,
    stage, description, measureDescription, toggleDescription,
    fillsPane, mount, destroy,
  };
})();
