/* =============================================================================
   Competency framework — PREVIEW DATA, not an export
   -----------------------------------------------------------------------------
   Every other taxonomy in this folder is exported from `LMS Data/lms.db`. This
   one is not, because **there is no competency entity anywhere**: not in
   `schema.sql`, not in the sitemap, not in the master reference. Competencies
   arrived as an owner call on 2026-09-02 — "skills and competencies, two
   segmented tabs, search and add in each" — and the tab cannot be demonstrated
   against nothing.

   So this is a stand-in with the shape the UI needs (`id`, `code`, `name`,
   `category`, `description`) and plausible content: behavioural and managerial
   capability, which is what a competency framework normally holds and what the
   skill taxonomy in `_skills.seed.js` deliberately does not — that file is
   technical and regulatory capability, tagged to content.

   🚩 Master reference §12.50 asks the question this file cannot answer: is a
   competency a SECOND HCM taxonomy, a grouping OF skills, or another word for
   one? Until that is settled, nothing here should be treated as spec, and the
   ids must not be referenced from anywhere but this preview.

   `L2` still holds: there is no free-text competency either. The typeahead only
   ever offers what this file contains.
   ============================================================================= */

window.LMS_COMPETENCY_TAXONOMY = [
  {
    id: 'cmp_001',
    code: 'CUST-FOCUS',
    name: 'Customer Focus',
    category: 'Core / Service',
    description: 'Puts the customer’s outcome ahead of the process.',
  },
  {
    id: 'cmp_002',
    code: 'COLLAB',
    name: 'Collaboration',
    category: 'Core / Working with others',
    description: 'Works across teams without needing to own the work.',
  },
  {
    id: 'cmp_003',
    code: 'COMMS',
    name: 'Communication',
    category: 'Core / Working with others',
    description: 'Says the difficult thing clearly and early.',
  },
  {
    id: 'cmp_004',
    code: 'ACCOUNT',
    name: 'Accountability',
    category: 'Core / Judgement',
    description: 'Owns the result, including when it goes wrong.',
  },
  {
    id: 'cmp_005',
    code: 'ADAPT',
    name: 'Adaptability',
    category: 'Core / Judgement',
    description: 'Changes approach when the evidence changes.',
  },
  {
    id: 'cmp_006',
    code: 'DEC-MAKING',
    name: 'Decision Making',
    category: 'Managerial / Judgement',
    description: 'Decides with incomplete information and says why.',
  },
  {
    id: 'cmp_007',
    code: 'PEOPLE-DEV',
    name: 'Developing People',
    category: 'Managerial / People',
    description: 'Grows the people who report to them, on purpose.',
  },
  {
    id: 'cmp_008',
    code: 'STRAT-THINK',
    name: 'Strategic Thinking',
    category: 'Managerial / Direction',
    description: 'Connects today’s work to where the business is going.',
  },
  {
    id: 'cmp_009',
    code: 'CHANGE-LEAD',
    name: 'Leading Change',
    category: 'Managerial / Direction',
    description: 'Takes a team through a change they did not ask for.',
  },
  {
    id: 'cmp_010',
    code: 'ETH-JUDG',
    name: 'Ethical Judgement',
    category: 'Core / Judgement',
    description: 'Holds the line when holding it is expensive.',
  },
];
