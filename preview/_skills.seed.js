/* =============================================================================
   Skill taxonomy — exported from LMS Data/lms.db (`skill`, status = active)
   -----------------------------------------------------------------------------
   The single source for GLB-02 (skill typeahead). L2 locks skills to the HCM
   taxonomy: there is no free-text skill anywhere in this product, so the
   typeahead only ever offers what this file contains.

   Deprecated and merged skills are excluded — they must not be attachable to
   new content, only readable on content that already carries them.

   A .js global, not .json: see LMS App/README.md on why preview pages never
   fetch. Do not hand-edit — re-export from lms.db.
   ============================================================================= */

window.LMS_SKILL_TAXONOMY = [
  {
    "id": "skl_004",
    "code": "CONDUCT",
    "name": "Code of Conduct",
    "category": "Compliance & Risk / Ethics"
  },
  {
    "id": "skl_002",
    "code": "AML-KYC",
    "name": "AML & KYC",
    "category": "Compliance & Risk / Financial Crime"
  },
  {
    "id": "skl_003",
    "code": "DATA-PRIV",
    "name": "Data Privacy & Protection",
    "category": "Compliance & Risk / Privacy"
  },
  {
    "id": "skl_028",
    "code": "INCIDENT",
    "name": "Incident Reporting",
    "category": "Compliance & Risk / Safety"
  },
  {
    "id": "skl_005",
    "code": "WORK-SAFE",
    "name": "Workplace Safety",
    "category": "Compliance & Risk / Safety"
  },
  {
    "id": "skl_001",
    "code": "SEC-AWARE",
    "name": "Information Security Awareness",
    "category": "Compliance & Risk / Security"
  },
  {
    "id": "skl_023",
    "code": "FIN-ANALYSIS",
    "name": "Financial Analysis",
    "category": "Data & Analytics / Finance"
  },
  {
    "id": "skl_024",
    "code": "FIN-MODEL",
    "name": "Financial Modelling",
    "category": "Data & Analytics / Finance"
  },
  {
    "id": "skl_022",
    "code": "DATA-VIZ",
    "name": "Data Visualisation",
    "category": "Data & Analytics / Reporting"
  },
  {
    "id": "skl_021",
    "code": "STAKEHOLDER",
    "name": "Stakeholder Management",
    "category": "Leadership / Influence"
  },
  {
    "id": "skl_018",
    "code": "COACHING",
    "name": "Coaching & Feedback",
    "category": "Leadership / People"
  },
  {
    "id": "skl_020",
    "code": "HIRING",
    "name": "Hiring & Interviewing",
    "category": "Leadership / People"
  },
  {
    "id": "skl_019",
    "code": "PERF-MGMT",
    "name": "Performance Management",
    "category": "Leadership / People"
  },
  {
    "id": "skl_026",
    "code": "BRANCH-OPS",
    "name": "Branch Operations",
    "category": "Operations / Branch"
  },
  {
    "id": "skl_027",
    "code": "CASH-HANDLE",
    "name": "Cash Handling Procedures",
    "category": "Operations / Branch"
  },
  {
    "id": "skl_025",
    "code": "CUST-SERVICE",
    "name": "Customer Service Excellence",
    "category": "Operations / Customer"
  },
  {
    "id": "skl_017",
    "code": "PROD-KNOW",
    "name": "Product Knowledge",
    "category": "Sales / Enablement"
  },
  {
    "id": "skl_013",
    "code": "CONS-SELL",
    "name": "Consultative Selling",
    "category": "Sales / Method"
  },
  {
    "id": "skl_014",
    "code": "NEGOTIATE",
    "name": "Negotiation",
    "category": "Sales / Method"
  },
  {
    "id": "skl_016",
    "code": "OBJ-HANDLE",
    "name": "Objection Handling",
    "category": "Sales / Method"
  },
  {
    "id": "skl_015",
    "code": "CRM-HYG",
    "name": "CRM Hygiene",
    "category": "Sales / Operations"
  },
  {
    "id": "skl_011",
    "code": "API-DESIGN",
    "name": "API Design",
    "category": "Technical / Architecture"
  },
  {
    "id": "skl_008",
    "code": "SYS-DESIGN",
    "name": "System Design",
    "category": "Technical / Architecture"
  },
  {
    "id": "skl_007",
    "code": "SQL",
    "name": "SQL & Data Querying",
    "category": "Technical / Data"
  },
  {
    "id": "skl_010",
    "code": "CLOUD-AWS",
    "name": "Cloud Infrastructure (AWS)",
    "category": "Technical / Infrastructure"
  },
  {
    "id": "skl_006",
    "code": "PYTHON",
    "name": "Python Programming",
    "category": "Technical / Languages"
  },
  {
    "id": "skl_009",
    "code": "CODE-REV",
    "name": "Code Review",
    "category": "Technical / Practices"
  },
  {
    "id": "skl_012",
    "code": "TEST-AUTO",
    "name": "Test Automation",
    "category": "Technical / Practices"
  }
];
