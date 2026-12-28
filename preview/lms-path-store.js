/* =============================================================================
   GLB-58 · Path store   ·   `lms-path-store.js`   ·   `window.LMSPathStore`
   -----------------------------------------------------------------------------
   `PTH-01` lists paths and `PTH-02` builds them, so a save in the builder has to
   be what the list reads — the same reason `GLB-20` (`LMSCourseStore`) exists
   for courses. Seed first (`_paths.seed.js` → `LMS_PATHS`), then whatever the
   builder wrote to `localStorage` on top, keyed by id.

   THE RECORD (`[LP-PRD]` §6c — the field table is the source; nothing here is
   a field the PRD does not list):

     identity     id · code (*Auto Numbering LP*, read-only) · title · about
                  (rich text) · thumbUrl · previewVideo
     filing       spaceId (derived from `GLB-32`, which owns membership) ·
                  categoryIds[] · difficulty ('' = Not set) · languages[]
     duration     durationMinutes — null means *the sum of the items*; a number
                  is a manual value and is kept when items change (PRD 6c.1)
     lifecycle    status (draft · published · unpublished · archived) ·
                  version (whole numbers, v1 on first publish — BR-3) ·
                  source ('manual' · 'import' · 'integration') · heldChanges
     outline      [ section | item ] — items may sit before the first section
                    section  { kind:'section', id, name, description, gated, items[] }
                    item     { kind:'course'|'assessment', id, ref, required,
                               evaluator?, version? (assessments are pinned) }
     config       prereqPathIds[] · navigation ('free' | 'sequential') ·
                  completionRule ('all' | 'percent' | 'specific') · threshold ·
                  requiredItemIds[] · validFrom · validTo · accessRetention ·
                  credits · approvalRequired · approvalChain · certificate ·
                  certTemplate · certValidityMonths · socialSharing

   `mode` stays on the record because `PTH-01` still shows it (owner call
   2026-12-11, *"Keep Mode as is"*) — the PRD has no mode; see §12.319.

   🚩 `courseIds` and `skillIds` are DERIVED, not stored: they are the courses
   in the outline and the roll-up of those courses' skills (O-13). `PTH-01`
   reads them, and a second copy would disagree with the outline on the first
   edit.
   ============================================================================= */
window.LMSPathStore = (function () {
  'use strict';
  const KEY = 'lms.paths.v1';
  const clone = v => (v == null ? v : JSON.parse(JSON.stringify(v)));

  let over = {};
  try { over = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { over = {}; }
  const write = () => { try { localStorage.setItem(KEY, JSON.stringify(over)); } catch (e) { /* quota */ } };

  const CONFIG_DEFAULTS = {
    prereqPathIds: [], navigation: 'free', completionRule: 'all', threshold: 80,
    requiredItemIds: [], validFrom: '', validTo: '', accessRetention: true,
    credits: '', approvalRequired: false, approvalChain: 'global_chain',
    certificate: true, certTemplate: 'default', certValidityMonths: '', socialSharing: false,
  };

  let seq = 0;
  const uid = p => `${p}_${Date.now().toString(36)}${(seq++).toString(36)}`;

  /* A seed row with no outline lists its courses as top-level required items —
     the seed predates sections and carries only `courseIds`. */
  function normalise(p) {
    const r = clone(p);
    if (!Array.isArray(r.outline)) {
      r.outline = (r.courseIds || []).map((ref, i) => ({ kind: 'course', id: `itm_${r.id}_${i}`, ref, required: true }));
    }
    r.config = Object.assign({}, CONFIG_DEFAULTS, r.config || {});
    /* A SEED row states its certificate as `certMonths` (null = none); its
       `ordering` is the Navigation it was seeded with. */
    if (!p.config && 'certMonths' in p) {
      r.config.certificate = p.certMonths != null;
      r.config.certValidityMonths = p.certMonths == null ? '' : p.certMonths;
      r.config.navigation = p.ordering === 'sequential' ? 'sequential' : 'free';
    }
    r.about = r.about != null ? r.about : (r.description ? `<p>${r.description}</p>` : '');
    r.categoryIds = r.categoryIds || [];
    r.languages = r.languages || [];
    r.difficulty = r.difficulty || '';
    r.durationMinutes = r.durationMinutes == null ? null : r.durationMinutes;
    r.version = r.version || (r.status === 'draft' ? 0 : 1);
    r.source = r.source || 'manual';
    r.heldChanges = !!r.heldChanges;
    return derive(r);
  }

  /* Items in outline order, sections flattened. */
  function items(rec) {
    const out = [];
    (rec.outline || []).forEach(n => {
      if (n.kind === 'section') { (n.items || []).forEach(x => out.push(x)); } else { out.push(n); }
    });
    return out;
  }

  function courseSkills(ref) {
    const d = (window.LMS_COURSE_DETAILS || {})[ref];
    return d && Array.isArray(d.skills) ? d.skills.map(s => s.id) : [];
  }

  function derive(r) {
    const its = items(r);
    r.courseIds = its.filter(x => x.kind === 'course').map(x => x.ref);
    r.assessmentIds = its.filter(x => x.kind === 'assessment').map(x => x.ref);
    const rolled = [];
    r.courseIds.forEach(id => courseSkills(id).forEach(s => { if (!rolled.includes(s)) { rolled.push(s); } }));
    /* A seed path whose courses carry no skill detail keeps its seeded list. */
    r.skillIds = rolled.length ? rolled : (r.skillIds || []);
    return r;
  }

  function seedIds() { return (window.LMS_PATHS || []).map(p => p.id); }

  function all() {
    const ids = seedIds().concat(Object.keys(over).filter(id => !seedIds().includes(id)));
    return ids.map(get).filter(Boolean);
  }

  function get(id) {
    if (!id) { return null; }
    if (over[id] && over[id].deleted) { return null; }
    if (over[id]) { return derive(clone(over[id])); }
    const s = (window.LMS_PATHS || []).find(p => p.id === id);
    return s ? normalise(s) : null;
  }

  /* *Auto Numbering LP* — the next free `LP-0001` style code. Seeded paths keep
     the codes `LMS Data` gave them. */
  function nextCode() {
    const used = all().map(p => p.code);
    let n = 1;
    while (used.includes(`LP-${String(n).padStart(4, '0')}`)) { n += 1; }
    return `LP-${String(n).padStart(4, '0')}`;
  }

  function blank(spaceId) {
    return normalise({
      id: uid('pth'), code: '', title: '', about: '', thumbUrl: '', previewVideo: '',
      spaceId: spaceId || '', mode: 'program', status: 'draft', version: 0, source: 'manual',
      outline: [], enrolled: 0, owner: { name: 'Ravi Agarwal' }, updatedAt: '', config: {},
    });
  }

  /* `save` writes the whole record. The first save assigns the code (hidden on
     create) and files the path in its Space through `GLB-32` — the same rule
     `GLB-20` follows, so a path made inside a space is listed in it. */
  function save(rec) {
    const r = derive(clone(rec));
    const isNew = !over[r.id] && !seedIds().includes(r.id);
    if (!r.code) { r.code = nextCode(); }
    r.updatedAt = new Date().toISOString().slice(0, 10);
    over[r.id] = r;
    write();
    if (window.LMSSpaceStore && r.spaceId && (isNew || !LMSSpaceStore.holds(LMSSpaceStore.get(r.spaceId), 'path', r.id))) {
      LMSSpaceStore.place('path', r.id, r.spaceId);
    }
    return derive(clone(r));
  }

  function exists(id) { return (!!over[id] && !over[id].deleted) || (seedIds().includes(id) && !(over[id] && over[id].deleted)); }
  function reset() { over = {}; write(); }

  /* ---- The publish gate — `[LP-PRD]` §8 ------------------------------------
     Here, not in `PTH-02`, because `PTH-01`'s row and bulk *Publish* have to
     refuse exactly what the builder refuses (owner call 2026-12-11: actions on
     the list *"similar to what we have for courses"*). Returns
     `{ blocks: { details, content, config }, warnings }`, each `{ key: msg }`;
     `forDraft` checks only what blocks a SAVE (name, duplicate name — #10). */
  const SUBJECTIVE = ['short_answer', 'essay', 'long_answer', 'file_upload'];
  const courseRec = ref => (window.LMS_COURSES || []).find(c => c.id === ref) || null;
  const assessmentRec = ref => (window.LMS_ASSESSMENT_SEED || []).find(a => a.id === ref) || null;
  const isSubjective = a => !!a && (a.items || []).some(i => SUBJECTIVE.includes(i.questionType));
  const isArchived = a => !!a && (a.status === 'archived' || a.status === 'retired');

  function prereqChain(rec, pathId, seen) {
    const p = pathId === rec.id ? rec : get(pathId);
    const out = [];
    ((p && p.config && p.config.prereqPathIds) || []).forEach(id => {
      if (seen.has(id)) { return; }
      seen.add(id); out.push(id); out.push(...prereqChain(rec, id, seen));
    });
    return out;
  }

  function validate(rec, forDraft) {
    const b = { details: {}, content: {}, config: {} };
    const w = {};
    const name = String(rec.title || '').trim();
    if (!name) { b.details.title = 'This is a required field'; }
    else if (all().some(p => p.id !== rec.id && String(p.title || '').trim().toLowerCase() === name.toLowerCase())) {
      b.details.title = 'A path with this name already exists. Use a different name.';
    }
    if (forDraft) { return { blocks: b, warnings: w }; }

    if (!rec.spaceId && !(window.LMSSpaceStore && LMSSpaceStore.spaceOf('path', rec.id))) {
      b.config.spaceId = 'This is a required field';
    }
    const its = items(rec);
    if (!its.some(it => it.required)) { b.content.general = 'Add at least one required item to publish this path.'; }
    its.filter(it => it.kind === 'assessment').forEach(it => {
      const a = assessmentRec(it.ref);
      if (isArchived(a)) { b.content[it.id] = `${a.title} is archived. Remove or replace it.`; }
      else if (isSubjective(a) && !it.evaluator) { b.content[it.id] = `Choose an evaluator for ${a.title}.`; }
      /* §8 #12 — the same assessment inside one of this path's courses. */
      const host = its.filter(x => x.kind === 'course').find(c =>
        JSON.stringify((window.LMS_COURSE_OUTLINES || {})[c.ref] || []).includes(`"${it.ref}"`));
      if (host && a) { w[it.id] = `${a.title} is also in ${(courseRec(host.ref) || {}).title}. Learners will take it separately in each place.`; }
    });

    const c = rec.config;
    if (c.completionRule === 'percent') {
      const t = Number(c.threshold);
      if (!Number.isInteger(t) || t < 1 || t > 100) { b.config.threshold = 'Enter a whole number from 1 to 100'; }
    }
    if (c.completionRule === 'specific') {
      const ids = its.map(x => x.id);
      if (!c.requiredItemIds.length || c.requiredItemIds.some(id => !ids.includes(id))) {
        b.config.requiredItemIds = 'Choose required items that are still in the path.';
      }
    }
    if (c.credits !== '' && c.credits != null && (Number(c.credits) < 0 || Number.isNaN(Number(c.credits)))) {
      b.config.credits = 'Enter 0 or more';
    }
    if (c.validFrom && c.validTo && c.validTo < c.validFrom) { b.config.validFrom = 'End date cannot be before start date'; }
    c.prereqPathIds.forEach(id => {
      const p = get(id);
      if (!p) { return; }
      if (prereqChain(rec, id, new Set()).includes(rec.id)) {
        b.config.prereqPathIds = `${p.title} already needs this path first. Remove one of the two.`;
      } else if (p.status !== 'published') {
        w.prereqPathIds = `${p.title} isn't published. Learners can't complete it to meet this prerequisite.`;
      }
    });
    return { blocks: b, warnings: w };
  }
  const blockCount = v => Object.values(v.blocks).reduce((n, x) => n + Object.keys(x).length, 0);

  /* ---- Lifecycle moves from `PTH-01` ----------------------------------------
     BR-1: *Transitions as for courses*. */
  function setStatus(id, status) {
    const r = get(id);
    if (!r) { return null; }
    /* The builder's rule: a first publish is v1, and publishing an
       unpublished path again keeps its version (a published one cannot be
       published from the list). */
    if (status === 'published') { r.version = Math.max(1, r.version || 0); r.heldChanges = false; }
    r.status = status;
    return save(r);
  }

  /* §8 #15 — published paths that need this one first. */
  function prerequisiteOf(id) {
    return all().filter(p => p.id !== id && p.status === 'published' && (p.config.prereqPathIds || []).includes(id));
  }

  /* PRD *Clone — Yes, as a draft*: a new record at v0 with nobody on it and no
     code until it saves (`DOM-154`'s rule for a course). */
  function duplicate(id, title, spaceId) {
    const src = get(id);
    if (!src) { return null; }
    const r = clone(src);
    Object.assign(r, { id: uid('pth'), code: '', title, status: 'draft', version: 0, heldChanges: false,
                       enrolled: 0, spaceId: spaceId || src.spaceId || '', source: 'manual' });
    const saved = save(r);
    if (window.LMSSpaceStore && saved.spaceId) { LMSSpaceStore.place('path', saved.id, saved.spaceId); }
    return saved;
  }

  function move(id, spaceId) {
    const r = get(id);
    if (!r) { return null; }
    r.spaceId = spaceId;
    const out = save(r);
    if (window.LMSSpaceStore) { LMSSpaceStore.place('path', id, spaceId); }
    return out;
  }

  /* BR-1 *Deleted (never-published drafts)*. A seed row is hidden by a
     tombstone, since the seed itself cannot be edited. */
  const canDelete = r => !!r && r.status === 'draft' && !(r.version > 0);
  function remove(id) {
    if (!canDelete(get(id))) { return false; }
    over[id] = { id, deleted: true };
    write();
    /* Out of its space too, or the space's tab count keeps counting it. */
    if (window.LMSSpaceStore) { LMSSpaceStore.place('path', id, null); }
    return true;
  }

  return { all, get, save, blank, items, exists, nextCode, reset, uid, CONFIG_DEFAULTS,
           validate, blockCount, setStatus, prerequisiteOf, duplicate, move, canDelete, remove };
}());
