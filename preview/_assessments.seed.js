/* =============================================================================
   ASM-01 seed — assessments and their question sets
   -----------------------------------------------------------------------------
   Shaped to LMS Data/schema.sql: `assessment` plus its children. Each row's
   `items` array is the union of two schema tables, because the nested table
   shows both and an admin does not think of them as separate things:

     kind: 'question'  →  assessment_question  (a fixed, named item)
     kind: 'pool'      →  assessment_pool      (a random draw of N from a set;
                                                scoped by skill it is a "skill
                                                sub-pool" — master reference §7.3)

   `passRatePct` mirrors the v_assessment_pass_rate view, not a stored column.
   `correctPct` mirrors question_analytics.difficulty_index as a percentage.

   A .js global, not .json: see LMS App/README.md on why preview pages never
   fetch.
   ============================================================================= */

window.LMS_ASSESSMENT_SEED = [
  {
    "id": "asm_001",
    "code": "ASM-AML-01",
    "title": "AML & KYC Certification Exam",
    "description": "Certifies that a front-line banker can spot structuring, tipping-off and beneficial-ownership risk in live transactions, and knows the reporting path.",
    "status": "published",
    /* 🚩 SEEDED HELD-BACK EDIT (2026-11-25), so `ASM-01` has a row wearing
       `GLB-55`'s mark and `ASM-02.C` opens with the banner: the PUBLISHED
       description was the shorter one below; the record above is the edit
       nobody has published yet. Read only while no real baseline exists —
       `DOM-147.baselineOf`. Same device as `obj_003` in `_objects.seed.js`. */
    "heldBack": { "description": "Certifies that a front-line banker can spot structuring and tipping-off risk." },
    "passingScore": 80,
    "maxAttempts": 2,
    "attemptScoring": "highest",
    "timeLimitMinutes": 45,
    "randomizeQuestions": 1,
    "randomizeOptions": 1,
    "singleSession": 1,
    "proctoring": "monitored",
    "feedbackPolicy": "after_all_attempts",
    "writeVerifiedSkill": 1,
    "isRecertExam": 0,
    "owner": {
      "name": "Farida Qureshi",
      "imageUrl": "https://i.pravatar.cc/48?img=32"
    },
    "createdAt": "2026-03-04",
    "modifiedBy": {
      "name": "Rohit Verma",
      "imageUrl": "https://i.pravatar.cc/48?img=57"
    },
    "lastModified": "2026-08-14",
    "learnersAttempted": 412,
    "learnersPassed": 338,
    "passRatePct": 82.0,
    "verifiedSkills": [
      {
        "name": "AML & KYC",
        "level": 3
      },
      {
        "name": "Code of Conduct",
        "level": 2
      }
    ],
    "attachments": [
      {
        "targetType": "course",
        "title": "AML & KYC Essentials"
      },
      {
        "targetType": "path",
        "title": "Retail Banking Compliance 2026"
      }
    ],
    "items": [
      {
        "kind": "question",
        "id": "q_1001",
        "stem": "A long-standing customer suddenly requests eight cash deposits of ₹1.8L across three branches in one week. What is the correct first action?",
        "questionType": "mcq",
        "difficulty": "medium",
        "points": 2,
        "skills": [
          "AML & KYC"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 71,
        "options": [
          {
            "id": "a",
            "text": "Process them — the customer has a long, clean history."
          },
          {
            "id": "b",
            "text": "File an internal suspicious-activity report before processing anything further."
          },
          {
            "id": "c",
            "text": "Ask the customer to consolidate into one deposit instead."
          },
          {
            "id": "d",
            "text": "Cap each deposit at ₹49,000 and process them."
          }
        ],
        "correct": "b",
        "explanation": "Structuring is the pattern here — deposits sized to stay under a reporting threshold. Tenure is not a mitigating factor, and helping the customer restructure would make you a participant."
      },
      {
        "kind": "question",
        "id": "q_1002",
        "stem": "Select every document that satisfies Officially Valid Document (OVD) requirements for a resident individual.",
        "questionType": "multi_select",
        "difficulty": "hard",
        "points": 3,
        "skills": [
          "AML & KYC"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 48,
        "options": [
          {
            "id": "a",
            "text": "Passport"
          },
          {
            "id": "b",
            "text": "Employer ID card"
          },
          {
            "id": "c",
            "text": "Voter ID"
          },
          {
            "id": "d",
            "text": "Driving licence"
          },
          {
            "id": "e",
            "text": "Utility bill older than three months"
          }
        ],
        "correct": [
          "a",
          "c",
          "d"
        ],
        "explanation": "An employer ID is not an OVD, and a utility bill over three months old fails the recency test even where it is otherwise accepted as address proof."
      },
      {
        "kind": "question",
        "id": "q_1003",
        "stem": "Enhanced Due Diligence is required for all Politically Exposed Persons, including their immediate family.",
        "questionType": "true_false",
        "difficulty": "easy",
        "points": 1,
        "skills": [
          "AML & KYC"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 88,
        "correct": true,
        "explanation": "EDD extends to close relatives and known close associates of a PEP, not just the individual."
      },
      {
        "kind": "question",
        "id": "q_1004",
        "stem": "Match each red-flag pattern to the typology it most likely indicates.",
        "questionType": "matching",
        "difficulty": "hard",
        "points": 4,
        "skills": [
          "AML & KYC"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 39,
        "pairs": [
          {
            "left": "Many small deposits just under a threshold",
            "right": "Structuring"
          },
          {
            "left": "Funds in and straight out to a third country",
            "right": "Layering"
          },
          {
            "left": "A dormant account suddenly very active",
            "right": "Account takeover"
          },
          {
            "left": "Business turnover far above its stated trade",
            "right": "Trade-based laundering"
          }
        ],
        "explanation": "Each pattern maps to one typology; the giveaway for layering is that the money does not rest."
      },
      {
        "kind": "question",
        "id": "q_1005",
        "stem": "A supplier offers you match tickets during a live tender. What must you do, and by when?",
        "questionType": "scenario",
        "difficulty": "medium",
        "points": 2,
        "skills": [
          "Code of Conduct"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 66,
        "options": [
          {
            "id": "a",
            "text": "Accept — hospitality under ₹10,000 needs no declaration."
          },
          {
            "id": "b",
            "text": "Decline, and declare the offer in the gifts register the same day."
          },
          {
            "id": "c",
            "text": "Accept and mention it to your manager afterwards."
          },
          {
            "id": "d",
            "text": "Decline; no declaration is needed once declined."
          }
        ],
        "correct": "b",
        "explanation": "An offer during a live tender is declarable whether or not it is accepted — the register records the offer, not the acceptance."
      }
    ],
    "selected": false,
    "expanded": false,
    "questionDisplay": "one_per_page",
    "feedbackTiming": "at_end"
  },
  {
    "id": "asm_002",
    "code": "ASM-PRIV-01",
    "title": "Data Privacy Knowledge Check",
    "description": "A short check on lawful basis, retention and subject-access handling. Sits after the policy read, before access to customer records is granted.",
    "status": "published",
    "passingScore": 70,
    "maxAttempts": 3,
    "attemptScoring": "highest",
    "timeLimitMinutes": 20,
    "randomizeQuestions": 1,
    "randomizeOptions": 0,
    "singleSession": 0,
    "proctoring": "off",
    "feedbackPolicy": "correct_answers",
    "writeVerifiedSkill": 1,
    "isRecertExam": 0,
    "owner": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "createdAt": "2026-04-22",
    "modifiedBy": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "lastModified": "2026-08-11",
    "learnersAttempted": 1206,
    "learnersPassed": 1039,
    "passRatePct": 86.2,
    "verifiedSkills": [
      {
        "name": "Data Privacy & Protection",
        "level": 2
      }
    ],
    "attachments": [
      {
        "targetType": "object",
        "title": "Data Privacy Policy 2026"
      },
      {
        "targetType": "course",
        "title": "Data Privacy Fundamentals"
      }
    ],
    "items": [
      {
        "kind": "question",
        "id": "q_1010",
        "stem": "Which of these is a lawful basis for processing employee biometric data?",
        "questionType": "mcq",
        "difficulty": "medium",
        "points": 2,
        "skills": [
          "Data Privacy & Protection"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 64,
        "options": [
          {
            "id": "a",
            "text": "The employee consented in their contract of employment."
          },
          {
            "id": "b",
            "text": "Legitimate interest, documented in a balancing test."
          },
          {
            "id": "c",
            "text": "A legal obligation to control site access."
          },
          {
            "id": "d",
            "text": "It is convenient for attendance tracking."
          }
        ],
        "correct": "c",
        "explanation": "Consent given as a condition of employment is not freely given, so it fails. A statutory obligation is a lawful basis; convenience never is."
      },
      {
        "kind": "question",
        "id": "q_1011",
        "stem": "A colleague emails a customer list to their personal address to work from home. Classify this event and state the reporting window.",
        "questionType": "scenario",
        "difficulty": "hard",
        "points": 4,
        "skills": [
          "Data Privacy & Protection",
          "Incident Reporting"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 52,
        "options": [
          {
            "id": "a",
            "text": "A near miss — no report needed as it stayed internal."
          },
          {
            "id": "b",
            "text": "A personal data breach, reportable within 72 hours."
          },
          {
            "id": "c",
            "text": "An IT policy violation for the manager to handle."
          },
          {
            "id": "d",
            "text": "Not a breach — the colleague is authorised to see the list."
          }
        ],
        "correct": "b",
        "explanation": "Authorised to see it internally is not authorised to move it outside controlled systems. The 72-hour clock starts at awareness, not at confirmation."
      },
      {
        "kind": "question",
        "id": "q_1012",
        "stem": "Personal data may be retained indefinitely once the customer relationship ends.",
        "questionType": "true_false",
        "difficulty": "easy",
        "points": 1,
        "skills": [
          "Data Privacy & Protection"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 93,
        "correct": false,
        "explanation": "Retention is bounded by purpose. Once the purpose ends, the retention schedule governs — indefinite retention is a breach in itself."
      }
    ],
    "selected": false,
    "expanded": false,
    "questionDisplay": "one_per_page",
    "feedbackTiming": "per_question"
  },
  {
    "id": "asm_003",
    "code": "ASM-CASH-01",
    "title": "Cash Handling Practical Assessment",
    "description": "Verifies till discipline: counting protocol, differences, escalation thresholds and the dual-control rules for the vault.",
    "status": "published",
    "passingScore": 85,
    "maxAttempts": 0,
    "attemptScoring": "latest",
    "timeLimitMinutes": 30,
    "randomizeQuestions": 0,
    "randomizeOptions": 0,
    "singleSession": 1,
    "proctoring": "lockdown",
    "feedbackPolicy": "score_only",
    "writeVerifiedSkill": 1,
    "isRecertExam": 0,
    "owner": {
      "name": "Arun Sethi",
      "imageUrl": "https://i.pravatar.cc/48?img=12"
    },
    "createdAt": "2026-02-17",
    "modifiedBy": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "lastModified": "2026-08-09",
    "learnersAttempted": 268,
    "learnersPassed": 191,
    "passRatePct": 71.3,
    "verifiedSkills": [
      {
        "name": "Cash Handling Procedures",
        "level": 3
      },
      {
        "name": "Branch Operations",
        "level": 2
      }
    ],
    "attachments": [
      {
        "targetType": "object",
        "title": "Cash Handling SOP"
      }
    ],
    "items": [
      {
        "kind": "question",
        "id": "q_1020",
        "stem": "Order the steps of an end-of-day till reconciliation, from first to last.",
        "questionType": "matching",
        "difficulty": "medium",
        "points": 3,
        "skills": [
          "Cash Handling Procedures"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 67,
        "pairs": [
          {
            "left": "First",
            "right": "Lock the drawer and stop accepting transactions"
          },
          {
            "left": "Second",
            "right": "Count with a second colleague present"
          },
          {
            "left": "Third",
            "right": "Reconcile against the system total"
          },
          {
            "left": "Fourth",
            "right": "Log any variance and have it countersigned"
          }
        ],
        "explanation": "Stopping transactions comes before counting — a drawer that is still moving cannot be reconciled."
      },
      {
        "kind": "question",
        "id": "q_1021",
        "stem": "A till is short by ₹2,400 at close. What must happen before the branch is locked?",
        "questionType": "mcq",
        "difficulty": "medium",
        "points": 2,
        "skills": [
          "Cash Handling Procedures",
          "Branch Operations"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 74,
        "options": [
          {
            "id": "a",
            "text": "Note it in the morning handover and go home."
          },
          {
            "id": "b",
            "text": "Make up the difference personally to clear the variance."
          },
          {
            "id": "c",
            "text": "Log the variance, have the duty manager countersign, and secure the drawer separately."
          },
          {
            "id": "d",
            "text": "Recount once, and if it still differs, adjust the system total."
          }
        ],
        "correct": "c",
        "explanation": "Never personally fund a variance and never adjust the system to match the count — both destroy the audit trail the variance exists to create."
      },
      {
        "kind": "question",
        "id": "q_1022",
        "stem": "State in your own words when a dual-custody count is mandatory rather than advisory.",
        "questionType": "short_answer",
        "difficulty": "hard",
        "points": 4,
        "skills": [
          "Cash Handling Procedures"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 41,
        "manualGrade": true,
        "modelAnswer": "Dual custody is mandatory whenever cash moves between custody points or leaves a secured location — vault to till, till to vault, and any transfer off site — and for every variance count. It is advisory only for routine mid-shift checks within one custodian."
      }
    ],
    "selected": false,
    "expanded": false,
    "questionDisplay": "one_per_page",
    "feedbackTiming": "at_end"
  },
  {
    "id": "asm_004",
    "code": "ASM-SEC-01",
    "title": "Information Security Annual Recertification",
    "description": "The annual re-verification of security awareness. Covers phishing, device handling and reporting, and lapses twelve months after a pass.",
    "status": "published",
    "passingScore": 75,
    "maxAttempts": 3,
    "attemptScoring": "highest",
    "timeLimitMinutes": 25,
    "randomizeQuestions": 1,
    "randomizeOptions": 1,
    "singleSession": 0,
    "proctoring": "off",
    "feedbackPolicy": "after_due_date",
    "writeVerifiedSkill": 1,
    "isRecertExam": 1,
    "owner": {
      "name": "Farida Qureshi",
      "imageUrl": "https://i.pravatar.cc/48?img=32"
    },
    "createdAt": "2026-05-30",
    "modifiedBy": {
      "name": "Farida Qureshi",
      "imageUrl": "https://i.pravatar.cc/48?img=32"
    },
    "lastModified": "2026-08-16",
    "learnersAttempted": 1840,
    "learnersPassed": 1622,
    "passRatePct": 88.2,
    "verifiedSkills": [
      {
        "name": "Information Security Awareness",
        "level": 2
      }
    ],
    "attachments": [
      {
        "targetType": "path",
        "title": "Annual Compliance Recertification"
      },
      {
        "targetType": "course",
        "title": "Information Security Essentials"
      }
    ],
    "items": [
      {
        "kind": "question",
        "id": "q_1030",
        "stem": "Which of the following is the strongest indicator of a spear-phishing attempt?",
        "questionType": "mcq",
        "difficulty": "easy",
        "points": 1,
        "skills": [
          "Information Security Awareness"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 81,
        "options": [
          {
            "id": "a",
            "text": "The message has a generic greeting."
          },
          {
            "id": "b",
            "text": "It names a real current project and a real colleague, and asks for urgency."
          },
          {
            "id": "c",
            "text": "It has a spelling mistake in the footer."
          },
          {
            "id": "d",
            "text": "It was sent outside working hours."
          }
        ],
        "correct": "b",
        "explanation": "Spear-phishing is defined by specificity. Generic greetings and typos point to bulk phishing; accurate internal detail plus time pressure is the spear signature."
      },
      {
        "kind": "question",
        "id": "q_1031",
        "stem": "Select every action required after a lost corporate laptop is discovered.",
        "questionType": "multi_select",
        "difficulty": "medium",
        "points": 3,
        "skills": [
          "Information Security Awareness",
          "Incident Reporting"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 59,
        "options": [
          {
            "id": "a",
            "text": "Report it to the service desk immediately"
          },
          {
            "id": "b",
            "text": "Wait 24 hours in case it turns up"
          },
          {
            "id": "c",
            "text": "Request a remote wipe"
          },
          {
            "id": "d",
            "text": "Change credentials used on that device"
          },
          {
            "id": "e",
            "text": "File an incident report"
          }
        ],
        "correct": [
          "a",
          "c",
          "d",
          "e"
        ],
        "explanation": "Waiting is the one wrong answer — every hour before the wipe is an hour the disk is readable."
      }
    ],
    "selected": false,
    "expanded": false,
    "questionDisplay": "all_at_once",
    "feedbackTiming": "at_end"
  },
  {
    "id": "asm_005",
    "code": "ASM-CODE-01",
    "title": "Code Review Competency Test",
    "description": "Assesses whether an engineer can review for correctness and security rather than only for style — what to block, what to comment on, what to let through.",
    "status": "published",
    "passingScore": 70,
    "maxAttempts": 3,
    "attemptScoring": "average",
    "timeLimitMinutes": 40,
    "randomizeQuestions": 0,
    "randomizeOptions": 1,
    "singleSession": 0,
    "proctoring": "off",
    "feedbackPolicy": "correct_answers",
    "writeVerifiedSkill": 1,
    "isRecertExam": 0,
    "owner": {
      "name": "Arun Sethi",
      "imageUrl": "https://i.pravatar.cc/48?img=12"
    },
    "createdAt": "2026-01-29",
    "modifiedBy": {
      "name": "Priya Nair",
      "imageUrl": "https://i.pravatar.cc/48?img=20"
    },
    "lastModified": "2026-08-07",
    "learnersAttempted": 94,
    "learnersPassed": 61,
    "passRatePct": 64.9,
    "verifiedSkills": [
      {
        "name": "Code Review",
        "level": 3
      },
      {
        "name": "Test Automation",
        "level": 2
      }
    ],
    "attachments": [
      {
        "targetType": "object",
        "title": "Code Review Checklist"
      },
      {
        "targetType": "course",
        "title": "Secure Coding Practices"
      }
    ],
    "items": [
      {
        "kind": "question",
        "id": "q_1040",
        "stem": "This diff adds a cache but no invalidation. Identify the highest-severity consequence.",
        "questionType": "scenario",
        "difficulty": "hard",
        "points": 4,
        "skills": [
          "Code Review"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 44,
        "options": [
          {
            "id": "a",
            "text": "Slower response times under load."
          },
          {
            "id": "b",
            "text": "Stale data served after an update, silently and indefinitely."
          },
          {
            "id": "c",
            "text": "Higher memory usage on the cache node."
          },
          {
            "id": "d",
            "text": "A harder-to-read diff."
          }
        ],
        "correct": "b",
        "explanation": "A cache without invalidation is a correctness bug, not a performance one. It fails silently, which is what makes it the highest severity here."
      },
      {
        "kind": "question",
        "id": "q_1041",
        "stem": "A reviewer should approve a change they would not be comfortable being paged for, provided tests pass.",
        "questionType": "true_false",
        "difficulty": "easy",
        "points": 1,
        "skills": [
          "Code Review"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 90,
        "correct": false,
        "explanation": "Approval means you would be comfortable being paged for it. Passing tests are evidence, not a substitute for that judgement."
      },
      {
        "kind": "question",
        "id": "q_1042",
        "stem": "Which review comment is most likely to get the defect fixed?",
        "questionType": "mcq",
        "difficulty": "medium",
        "points": 2,
        "skills": [
          "Code Review",
          "Coaching & Feedback"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 91,
        "options": [
          {
            "id": "a",
            "text": "“This is wrong.”"
          },
          {
            "id": "b",
            "text": "“Please fix.”"
          },
          {
            "id": "c",
            "text": "“If `items` is empty this divides by zero — line 41. Guard it, or return early?”"
          },
          {
            "id": "d",
            "text": "“I would not have done it this way.”"
          }
        ],
        "correct": "c",
        "explanation": "Observation, consequence, and a suggested fix. The other three give the author nothing to act on."
      },
      {
        "kind": "question",
        "id": "q_1043",
        "stem": "Which of these would you require a test for before approving the change?",
        "questionType": "multi_select",
        "difficulty": "medium",
        "points": 2,
        "skills": [
          "Test Automation",
          "Code Review"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 58,
        "options": [
          {
            "id": "a",
            "text": "A new branch in business logic"
          },
          {
            "id": "b",
            "text": "A rename with no behaviour change"
          },
          {
            "id": "c",
            "text": "A bug fix"
          },
          {
            "id": "d",
            "text": "A change to a public API contract"
          },
          {
            "id": "e",
            "text": "A comment correction"
          }
        ],
        "correct": [
          "a",
          "c",
          "d"
        ],
        "explanation": "Renames and comment fixes change no behaviour, so a test would assert nothing new. A bug fix without a test invites the same bug back."
      }
    ],
    "selected": false,
    "expanded": false,
    "questionDisplay": "all_at_once",
    "feedbackTiming": "at_end"
  },
  {
    "id": "asm_006",
    "code": "ASM-CONV-01",
    "title": "Difficult Conversations Scenario Assessment",
    "description": "Scenario-based. Judges how a manager opens, holds and closes a hard conversation, including the ones that end without agreement.",
    "status": "draft",
    "passingScore": 70,
    "maxAttempts": 3,
    "attemptScoring": "highest",
    "timeLimitMinutes": null,
    "randomizeQuestions": 0,
    "randomizeOptions": 0,
    "singleSession": 0,
    "proctoring": "off",
    "feedbackPolicy": "score_only",
    "writeVerifiedSkill": 1,
    "isRecertExam": 0,
    "owner": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "createdAt": "2026-06-11",
    "modifiedBy": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "lastModified": "2026-08-18",
    "learnersAttempted": 0,
    "learnersPassed": 0,
    "passRatePct": null,
    "verifiedSkills": [
      {
        "name": "Customer Service Excellence",
        "level": 2
      },
      {
        "name": "Objection Handling",
        "level": 2
      }
    ],
    "attachments": [
      {
        "targetType": "object",
        "title": "Customer Conversations Masterclass"
      }
    ],
    "items": [
      {
        "kind": "question",
        "id": "q_1050",
        "stem": "A customer threatens to escalate publicly over a fee they agreed to. Draft your opening response.",
        "questionType": "short_answer",
        "difficulty": "hard",
        "points": 5,
        "skills": [
          "Objection Handling"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": null,
        "manualGrade": true,
        "modelAnswer": "Acknowledge the strength of feeling without conceding the fee, state what you can check, and give a time by which you will come back. Do not repeat the threat back or reference the escalation."
      },
      {
        "kind": "question",
        "id": "q_1051",
        "stem": "Which response separates the stated complaint from the underlying need?",
        "questionType": "mcq",
        "difficulty": "medium",
        "points": 2,
        "skills": [
          "Customer Service Excellence"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": null,
        "options": [
          {
            "id": "a",
            "text": "“I understand you are unhappy about the fee.”"
          },
          {
            "id": "b",
            "text": "“The fee is in the terms you signed.”"
          },
          {
            "id": "c",
            "text": "“It sounds like the surprise is the problem more than the amount — is that right?”"
          },
          {
            "id": "d",
            "text": "“Let me see what I can do about the fee.”"
          }
        ],
        "correct": "c",
        "explanation": "The stated complaint is the fee; the underlying need is usually predictability. Only (c) tests that distinction out loud."
      },
      {
        "kind": "question",
        "id": "q_1052",
        "stem": "Placeholder — stem to be written after the SME review.",
        "questionType": "mcq",
        "difficulty": "medium",
        "points": 2,
        "skills": [],
        "status": "draft",
        "origin": "manual",
        "correctPct": null,
        "options": [
          {
            "id": "a",
            "text": "Placeholder option A"
          },
          {
            "id": "b",
            "text": "Placeholder option B"
          }
        ],
        "correct": "a",
        "explanation": "Placeholder — replace with the SME’s explanation."
      }
    ],
    "selected": false,
    "expanded": false,
    "questionDisplay": "one_per_page",
    "feedbackTiming": "per_question"
  },
  {
    "id": "asm_007",
    "code": "ASM-SAFE-01",
    "title": "Workplace Safety Induction Quiz",
    "description": "The induction gate. Evacuation routes, incident reporting and the two hazards that account for most branch injuries.",
    "status": "published",
    "passingScore": 70,
    "maxAttempts": 0,
    "attemptScoring": "highest",
    "timeLimitMinutes": 15,
    "randomizeQuestions": 1,
    "randomizeOptions": 1,
    "singleSession": 0,
    "proctoring": "off",
    "feedbackPolicy": "correct_answers",
    "writeVerifiedSkill": 1,
    "isRecertExam": 0,
    "owner": {
      "name": "Priya Nair",
      "imageUrl": "https://i.pravatar.cc/48?img=20"
    },
    "createdAt": "2026-03-19",
    "modifiedBy": {
      "name": "Farida Qureshi",
      "imageUrl": "https://i.pravatar.cc/48?img=32"
    },
    "lastModified": "2026-08-05",
    "learnersAttempted": 734,
    "learnersPassed": 688,
    "passRatePct": 93.7,
    "verifiedSkills": [
      {
        "name": "Workplace Safety",
        "level": 1
      }
    ],
    "attachments": [
      {
        "targetType": "object",
        "title": "Branch Safety Walkthrough"
      },
      {
        "targetType": "path",
        "title": "New Joiner Onboarding"
      }
    ],
    "items": [
      {
        "kind": "question",
        "id": "q_1060",
        "stem": "Where is the nearest fire assembly point recorded for your branch?",
        "questionType": "mcq",
        "difficulty": "easy",
        "points": 1,
        "skills": [
          "Workplace Safety"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 95,
        "options": [
          {
            "id": "a",
            "text": "On the branch intranet page only"
          },
          {
            "id": "b",
            "text": "On the emergency notice by each exit, and in the branch safety file"
          },
          {
            "id": "c",
            "text": "With the duty manager, on request"
          },
          {
            "id": "d",
            "text": "It is not recorded — staff are briefed verbally"
          }
        ],
        "correct": "b",
        "explanation": "It has to be readable at the point of exit during an evacuation, which rules out anything you would need a device or a person to reach."
      },
      {
        "kind": "question",
        "id": "q_1061",
        "stem": "Select every incident type that must be reported within 24 hours.",
        "questionType": "multi_select",
        "difficulty": "easy",
        "points": 2,
        "skills": [
          "Workplace Safety",
          "Incident Reporting"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 84,
        "options": [
          {
            "id": "a",
            "text": "Any injury requiring first aid"
          },
          {
            "id": "b",
            "text": "A near miss with no injury"
          },
          {
            "id": "c",
            "text": "Damage to premises or equipment"
          },
          {
            "id": "d",
            "text": "A verbal complaint about room temperature"
          },
          {
            "id": "e",
            "text": "Any incident involving a member of the public"
          }
        ],
        "correct": [
          "a",
          "b",
          "c",
          "e"
        ],
        "explanation": "Near misses are reportable precisely because nothing happened — they are the cheapest data you will ever get. Comfort complaints go through facilities, not incident reporting."
      }
    ],
    "selected": false,
    "expanded": false,
    "questionDisplay": "all_at_once",
    "feedbackTiming": "per_question"
  },
  {
    "id": "asm_008",
    "code": "ASM-SELL-01",
    "title": "Consultative Selling Certification",
    "description": "Certifies discovery-led selling: needs before product, objection handling that does not become pressure, and suitability of the recommendation.",
    "status": "published",
    "passingScore": 75,
    "maxAttempts": 2,
    "attemptScoring": "highest",
    "timeLimitMinutes": 35,
    "randomizeQuestions": 1,
    "randomizeOptions": 1,
    "singleSession": 1,
    "proctoring": "id_verified",
    "feedbackPolicy": "after_all_attempts",
    "writeVerifiedSkill": 1,
    "isRecertExam": 0,
    "owner": {
      "name": "Rohit Verma",
      "imageUrl": "https://i.pravatar.cc/48?img=57"
    },
    "createdAt": "2026-05-06",
    "modifiedBy": {
      "name": "Rohit Verma",
      "imageUrl": "https://i.pravatar.cc/48?img=57"
    },
    "lastModified": "2026-08-13",
    "learnersAttempted": 186,
    "learnersPassed": 121,
    "passRatePct": 65.1,
    "verifiedSkills": [
      {
        "name": "Consultative Selling",
        "level": 3
      },
      {
        "name": "Negotiation",
        "level": 2
      },
      {
        "name": "Product Knowledge",
        "level": 2
      }
    ],
    "attachments": [
      {
        "targetType": "course",
        "title": "Consultative Selling Framework"
      }
    ],
    "items": [
      {
        "kind": "question",
        "id": "q_1070",
        "stem": "Which discovery question is most likely to surface an unstated constraint?",
        "questionType": "mcq",
        "difficulty": "medium",
        "points": 2,
        "skills": [
          "Consultative Selling"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 68,
        "options": [
          {
            "id": "a",
            "text": "“What is your budget for this?”"
          },
          {
            "id": "b",
            "text": "“What would have to be true for you to move on this by quarter end?”"
          },
          {
            "id": "c",
            "text": "“Are you the decision maker?”"
          },
          {
            "id": "d",
            "text": "“Would you like a demo?”"
          }
        ],
        "correct": "b",
        "explanation": "It asks for the conditions rather than the objection, which is where unstated constraints surface. The other three are qualifying questions, not discovery."
      },
      {
        "kind": "question",
        "id": "q_1071",
        "stem": "Match each objection to the technique that addresses it without conceding price.",
        "questionType": "matching",
        "difficulty": "hard",
        "points": 4,
        "skills": [
          "Objection Handling",
          "Negotiation"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 82,
        "pairs": [
          {
            "left": "“It is too expensive.”",
            "right": "Reframe to total cost of ownership"
          },
          {
            "left": "“We already have a supplier.”",
            "right": "Find the gap the incumbent leaves"
          },
          {
            "left": "“Send me something in writing.”",
            "right": "Agree the next step before sending"
          },
          {
            "left": "“I need to think about it.”",
            "right": "Surface the unstated concern"
          }
        ],
        "explanation": "None of these concede price. “Send me something” is the one most often mistaken for progress."
      },
      {
        "kind": "question",
        "id": "q_1072",
        "stem": "Summarise the customer's need in one sentence they could repeat back.",
        "questionType": "short_answer",
        "difficulty": "medium",
        "points": 3,
        "skills": [
          "Consultative Selling"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 57,
        "manualGrade": true,
        "modelAnswer": "One sentence, in the customer’s own words, naming the outcome they want and the constraint they are under — with no product mentioned."
      },
      {
        "kind": "question",
        "id": "q_1073",
        "stem": "Match each product to the customer need it is the wrong answer for.",
        "questionType": "matching",
        "difficulty": "hard",
        "points": 3,
        "skills": [
          "Product Knowledge"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 51,
        "pairs": [
          {
            "left": "Customer wants same-day settlement",
            "right": "A 30-day credit facility"
          },
          {
            "left": "Customer wants no monthly fee",
            "right": "The premium current account"
          },
          {
            "left": "Customer wants branch service",
            "right": "The digital-only product"
          }
        ],
        "explanation": "Each pairing is the classic mis-sell: the right answer here is the wrong product, which is the point of the exercise."
      }
    ],
    "selected": false,
    "expanded": false,
    "questionDisplay": "one_per_page",
    "feedbackTiming": "at_end"
  },
  {
    "id": "asm_009",
    "code": "ASM-SQL-01",
    "title": "SQL & Data Querying Placement Test",
    "description": "Placement, not certification — it routes a learner into the right rung of the analytics path rather than passing or failing them.",
    "status": "published",
    "passingScore": 60,
    "maxAttempts": 1,
    "attemptScoring": "latest",
    "timeLimitMinutes": 50,
    "randomizeQuestions": 0,
    "randomizeOptions": 0,
    "singleSession": 1,
    "proctoring": "lockdown",
    "feedbackPolicy": "none",
    "writeVerifiedSkill": 1,
    "isRecertExam": 0,
    "owner": {
      "name": "Arun Sethi",
      "imageUrl": "https://i.pravatar.cc/48?img=12"
    },
    "createdAt": "2026-02-02",
    "modifiedBy": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "lastModified": "2026-08-04",
    "learnersAttempted": 57,
    "learnersPassed": 34,
    "passRatePct": 59.6,
    "verifiedSkills": [
      {
        "name": "SQL & Data Querying",
        "level": 2
      }
    ],
    "attachments": [
      {
        "targetType": "course",
        "title": "Excel for Financial Modelling"
      }
    ],
    "items": [
      {
        "kind": "question",
        "id": "q_1080",
        "stem": "Given this schema, write a query returning the three branches with the highest overdue ratio.",
        "questionType": "short_answer",
        "difficulty": "hard",
        "points": 5,
        "skills": [
          "SQL & Data Querying"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 36,
        "manualGrade": true,
        "modelAnswer": "A GROUP BY on branch with a ratio of overdue records to total records, NULLIF on the denominator, ORDER BY that ratio DESC, LIMIT 3."
      },
      {
        "kind": "question",
        "id": "q_1081",
        "stem": "A LEFT JOIN with a WHERE clause on the right table behaves as an INNER JOIN.",
        "questionType": "true_false",
        "difficulty": "medium",
        "points": 2,
        "skills": [
          "SQL & Data Querying"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 61,
        "correct": true,
        "explanation": "A WHERE on the right table filters out the NULL-extended rows the LEFT JOIN just produced, which is exactly what an INNER JOIN does. Put the predicate in the ON clause to keep the outer join."
      }
    ],
    "selected": false,
    "expanded": false,
    "questionDisplay": "one_per_page",
    "feedbackTiming": "at_end"
  },
  {
    "id": "asm_010",
    "code": "ASM-CONDUCT-01",
    "title": "Code of Conduct Attestation Check",
    "description": "Paired with the annual attestation. Confirms the policy was understood, not merely acknowledged with a click.",
    "status": "published",
    "passingScore": 100,
    "maxAttempts": 0,
    "attemptScoring": "latest",
    "timeLimitMinutes": null,
    "randomizeQuestions": 0,
    "randomizeOptions": 0,
    "singleSession": 0,
    "proctoring": "off",
    "feedbackPolicy": "correct_answers",
    "writeVerifiedSkill": 0,
    "isRecertExam": 0,
    "owner": {
      "name": "Farida Qureshi",
      "imageUrl": "https://i.pravatar.cc/48?img=32"
    },
    "createdAt": "2026-04-14",
    "modifiedBy": {
      "name": "Arun Sethi",
      "imageUrl": "https://i.pravatar.cc/48?img=12"
    },
    "lastModified": "2026-08-02",
    "learnersAttempted": 2140,
    "learnersPassed": 2088,
    "passRatePct": 97.6,
    "verifiedSkills": [],
    "attachments": [
      {
        "targetType": "object",
        "title": "Code of Conduct 2026"
      }
    ],
    "items": [
      {
        "kind": "question",
        "id": "q_1090",
        "stem": "I confirm I have read the Code of Conduct in full and will report any conflict of interest.",
        "questionType": "true_false",
        "difficulty": "easy",
        "points": 1,
        "skills": [
          "Code of Conduct"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 99,
        "correct": true,
        "explanation": "This is an attestation. Confirming it is the point of the question."
      },
      {
        "kind": "question",
        "id": "q_1091",
        "stem": "Which of these must be declared even if it involves no payment?",
        "questionType": "mcq",
        "difficulty": "easy",
        "points": 1,
        "skills": [
          "Code of Conduct"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 87,
        "options": [
          {
            "id": "a",
            "text": "A directorship at a family company"
          },
          {
            "id": "b",
            "text": "A friendship with a supplier’s account manager"
          },
          {
            "id": "c",
            "text": "Both of these"
          },
          {
            "id": "d",
            "text": "Neither, without a payment"
          }
        ],
        "correct": "c",
        "explanation": "Conflict of interest is about influence, not money. A relationship that could reasonably appear to affect your judgement is declarable."
      }
    ],
    "selected": false,
    "expanded": false,
    "questionDisplay": "all_at_once",
    "feedbackTiming": "per_question"
  },
  {
    "id": "asm_011",
    "code": "ASM-PERF-01",
    "title": "Performance Conversation Calibration",
    "description": "Calibrates managers to a shared rating standard so the same evidence produces the same rating across teams.",
    "status": "draft",
    "passingScore": 70,
    "maxAttempts": 3,
    "attemptScoring": "highest",
    "timeLimitMinutes": null,
    "randomizeQuestions": 0,
    "randomizeOptions": 0,
    "singleSession": 0,
    "proctoring": "off",
    "feedbackPolicy": "score_only",
    "writeVerifiedSkill": 1,
    "isRecertExam": 0,
    "owner": {
      "name": "Priya Nair",
      "imageUrl": "https://i.pravatar.cc/48?img=20"
    },
    "createdAt": "2026-06-25",
    "modifiedBy": {
      "name": "Priya Nair",
      "imageUrl": "https://i.pravatar.cc/48?img=20"
    },
    "lastModified": "2026-08-19",
    "learnersAttempted": 0,
    "learnersPassed": 0,
    "passRatePct": null,
    "verifiedSkills": [
      {
        "name": "Performance Management",
        "level": 2
      },
      {
        "name": "Coaching & Feedback",
        "level": 2
      }
    ],
    "attachments": [],
    "items": [],
    "selected": false,
    "expanded": false,
    "questionDisplay": "all_at_once",
    "feedbackTiming": "at_end"
  },
  {
    "id": "asm_012",
    "code": "ASM-BRANCH-01",
    "title": "Branch Operations Recertification",
    "description": "Re-verifies branch operating proficiency after twelve months: opening and closing controls, exception handling and audit trail.",
    "status": "published",
    "passingScore": 80,
    "maxAttempts": 2,
    "attemptScoring": "highest",
    "timeLimitMinutes": 30,
    "randomizeQuestions": 1,
    "randomizeOptions": 1,
    "singleSession": 1,
    "proctoring": "monitored",
    "feedbackPolicy": "after_all_attempts",
    "writeVerifiedSkill": 1,
    "isRecertExam": 1,
    "owner": {
      "name": "Rohit Verma",
      "imageUrl": "https://i.pravatar.cc/48?img=57"
    },
    "createdAt": "2026-01-16",
    "modifiedBy": {
      "name": "Priya Nair",
      "imageUrl": "https://i.pravatar.cc/48?img=20"
    },
    "lastModified": "2026-08-15",
    "learnersAttempted": 322,
    "learnersPassed": 247,
    "passRatePct": 76.7,
    "verifiedSkills": [
      {
        "name": "Branch Operations",
        "level": 3
      }
    ],
    "attachments": [
      {
        "targetType": "path",
        "title": "Annual Compliance Recertification"
      }
    ],
    "items": [
      {
        "kind": "question",
        "id": "q_1100",
        "stem": "Which opening-procedure deviation must be logged even when nothing is lost?",
        "questionType": "mcq",
        "difficulty": "medium",
        "points": 2,
        "skills": [
          "Branch Operations"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 70,
        "options": [
          {
            "id": "a",
            "text": "Opening two minutes late"
          },
          {
            "id": "b",
            "text": "Opening with one keyholder instead of two"
          },
          {
            "id": "c",
            "text": "A till float counted after opening rather than before"
          },
          {
            "id": "d",
            "text": "Both (b) and (c)"
          }
        ],
        "correct": "d",
        "explanation": "Both break dual control, which is the control the procedure exists to enforce. Opening late is an operational matter, not a control breach."
      }
    ],
    "selected": false,
    "expanded": false,
    "questionDisplay": "one_per_page",
    "feedbackTiming": "at_end"
  },
  {
    "id": "asm_013",
    "code": "ASM-INC-01",
    "title": "Incident Reporting Spot Check",
    "description": "Retired — replaced by the safety induction quiz. Kept readable for the records already attached to it.",
    "status": "retired",
    "passingScore": 70,
    "maxAttempts": 3,
    "attemptScoring": "highest",
    "timeLimitMinutes": 10,
    "randomizeQuestions": 1,
    "randomizeOptions": 0,
    "singleSession": 0,
    "proctoring": "off",
    "feedbackPolicy": "score_only",
    "writeVerifiedSkill": 0,
    "isRecertExam": 0,
    "owner": {
      "name": "Maya Rao",
      "imageUrl": "https://i.pravatar.cc/48?img=45"
    },
    "createdAt": "2025-11-21",
    "modifiedBy": {
      "name": "Rohit Verma",
      "imageUrl": "https://i.pravatar.cc/48?img=57"
    },
    "lastModified": "2026-06-28",
    "learnersAttempted": 488,
    "learnersPassed": 401,
    "passRatePct": 82.2,
    "verifiedSkills": [
      {
        "name": "Incident Reporting",
        "level": 1
      }
    ],
    "attachments": [],
    "items": [
      {
        "kind": "question",
        "id": "q_1110",
        "stem": "Superseded by ASM-SEC-01. Which channel is used for a near-miss report?",
        "questionType": "mcq",
        "difficulty": "easy",
        "points": 1,
        "skills": [
          "Incident Reporting"
        ],
        "status": "retired",
        "origin": "manual",
        "correctPct": 79,
        "options": [
          {
            "id": "a",
            "text": "Email to the duty manager"
          },
          {
            "id": "b",
            "text": "The incident portal"
          },
          {
            "id": "c",
            "text": "Verbally at handover"
          },
          {
            "id": "d",
            "text": "Any of these"
          }
        ],
        "correct": "b",
        "explanation": "The portal timestamps it. Email and handover leave no auditable record of when it was raised."
      },
      {
        "kind": "question",
        "id": "q_1111",
        "stem": "A near miss with no injury does not require a report.",
        "questionType": "true_false",
        "difficulty": "easy",
        "points": 1,
        "skills": [
          "Incident Reporting"
        ],
        "status": "retired",
        "origin": "manual",
        "correctPct": 91,
        "correct": false,
        "explanation": "A near miss is reportable. It is the only chance to fix the cause before someone is hurt."
      }
    ],
    "selected": false,
    "expanded": false,
    "questionDisplay": "all_at_once",
    "feedbackTiming": "at_end"
  },
  {
    "id": "asm_014",
    "code": "ASM-AI-01",
    "title": "Objection Handling — AI-generated Draft",
    "description": "Drafted from the sales playbook by the question generator. Every question still needs a human review before this can be published.",
    "status": "draft",
    "passingScore": 70,
    "maxAttempts": 3,
    "attemptScoring": "highest",
    "timeLimitMinutes": 20,
    "randomizeQuestions": 1,
    "randomizeOptions": 1,
    "singleSession": 0,
    "proctoring": "off",
    "feedbackPolicy": "score_only",
    "writeVerifiedSkill": 1,
    "isRecertExam": 0,
    "owner": {
      "name": "Rohit Verma",
      "imageUrl": "https://i.pravatar.cc/48?img=57"
    },
    "createdAt": "2026-07-08",
    "modifiedBy": {
      "name": "Rohit Verma",
      "imageUrl": "https://i.pravatar.cc/48?img=57"
    },
    "lastModified": "2026-08-20",
    "learnersAttempted": 0,
    "learnersPassed": 0,
    "passRatePct": null,
    "verifiedSkills": [
      {
        "name": "Objection Handling",
        "level": 2
      }
    ],
    "attachments": [],
    "items": [
      {
        "kind": "question",
        "id": "q_1120",
        "stem": "The customer says the rate is better elsewhere. Which reply keeps the relationship without conceding?",
        "questionType": "mcq",
        "difficulty": "medium",
        "points": 2,
        "skills": [
          "Objection Handling"
        ],
        "status": "draft",
        "origin": "ai_generated",
        "correctPct": null,
        "options": [
          {
            "id": "a",
            "text": "“I can match that rate.”"
          },
          {
            "id": "b",
            "text": "“Rates move; what matters is what you pay over the term — shall we compare both?”"
          },
          {
            "id": "c",
            "text": "“Their rate has hidden charges.”"
          },
          {
            "id": "d",
            "text": "“That rate is not sustainable for them.”"
          }
        ],
        "correct": "b",
        "explanation": "It moves the comparison to total cost without conceding price or disparaging the competitor."
      },
      {
        "kind": "question",
        "id": "q_1121",
        "stem": "Select the two techniques that reframe price as total cost of ownership.",
        "questionType": "multi_select",
        "difficulty": "medium",
        "points": 2,
        "skills": [
          "Objection Handling",
          "Negotiation"
        ],
        "status": "draft",
        "origin": "ai_generated",
        "correctPct": null,
        "options": [
          {
            "id": "a",
            "text": "Total cost over the full term"
          },
          {
            "id": "b",
            "text": "Cost of switching later"
          },
          {
            "id": "c",
            "text": "Matching the competitor’s headline rate"
          },
          {
            "id": "d",
            "text": "Claiming the competitor has hidden fees"
          }
        ],
        "correct": [
          "a",
          "b"
        ],
        "explanation": "Matching concedes the frame; unevidenced claims about a competitor are a conduct risk."
      },
      {
        "kind": "question",
        "id": "q_1122",
        "stem": "Write a one-sentence acknowledgement that does not repeat the objection back.",
        "questionType": "short_answer",
        "difficulty": "medium",
        "points": 3,
        "skills": [
          "Objection Handling"
        ],
        "status": "draft",
        "origin": "ai_generated",
        "correctPct": null,
        "manualGrade": true,
        "modelAnswer": "One sentence that names the concern in your own words and signals you have understood it — without repeating the objection verbatim."
      }
    ],
    "selected": false,
    "expanded": false,
    "questionDisplay": "all_at_once",
    "feedbackTiming": "per_question"
  },
  /* 🚩 A DRAFT FOR TESTING THE FIRST-PUBLISH DIALOG (2026-11-27, owner call: *"seed 1 each in courses, learning objects, assessments as well for testing the same"*). A copy of `asm_012`'s settings with three auto-graded questions, so it passes the publish gate (no written answer, so no evaluator needed) and opens `DOM-158`. In Branch Operations. */
  {
    "id": "asm_015",
    "code": "ASM-CASH-02",
    "title": "Cash Room Controls — Knowledge Check",
    "description": "Three quick checks on dual custody, the vault log and the end-of-day count, taken after the hands-on session.",
    "status": "draft",
    "passingScore": 80,
    "maxAttempts": 2,
    "attemptScoring": "highest",
    "timeLimitMinutes": 30,
    "randomizeQuestions": 1,
    "randomizeOptions": 1,
    "singleSession": 1,
    "proctoring": "monitored",
    "feedbackPolicy": "after_all_attempts",
    "writeVerifiedSkill": 1,
    "isRecertExam": 1,
    "owner": {
      "name": "Priya Sharma",
      "imageUrl": "https://i.pravatar.cc/48?img=47"
    },
    "createdAt": "2026-11-20",
    "modifiedBy": {
      "name": "Priya Sharma",
      "imageUrl": "https://i.pravatar.cc/48?img=47"
    },
    "lastModified": "2026-11-26",
    "learnersAttempted": 0,
    "learnersPassed": 0,
    "passRatePct": null,
    "verifiedSkills": [
      {
        "name": "Branch Operations",
        "level": 3
      }
    ],
    "attachments": [],
    "items": [
      {
        "kind": "question",
        "id": "q_1500",
        "stem": "Who must be present when the vault is opened?",
        "questionType": "mcq",
        "difficulty": "easy",
        "points": 1,
        "skills": [
          "Branch Operations"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": null,
        "options": [
          {
            "id": "a",
            "text": "Any one keyholder"
          },
          {
            "id": "b",
            "text": "Two keyholders, each holding a different key"
          },
          {
            "id": "c",
            "text": "The branch manager alone"
          },
          {
            "id": "d",
            "text": "A keyholder and a security guard"
          }
        ],
        "correct": "b",
        "explanation": "Dual custody means two people, two keys — neither can open the vault alone."
      },
      {
        "kind": "question",
        "id": "q_1501",
        "stem": "Every vault opening is written in the vault log, even when nothing is taken out.",
        "questionType": "true_false",
        "difficulty": "easy",
        "points": 1,
        "skills": [
          "Branch Operations"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": null,
        "correct": true,
        "explanation": "The log records access, not movement — an opening with no withdrawal is still an opening."
      },
      {
        "kind": "question",
        "id": "q_1502",
        "stem": "Select every step that comes before the end-of-day count is signed off.",
        "questionType": "multi_select",
        "difficulty": "medium",
        "points": 2,
        "skills": [
          "Branch Operations"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": null,
        "options": [
          {
            "id": "a",
            "text": "Both counters count the cash independently"
          },
          {
            "id": "b",
            "text": "Differences over the threshold are escalated"
          },
          {
            "id": "c",
            "text": "The till is reopened for late customers"
          },
          {
            "id": "d",
            "text": "The count is entered in the cash register log"
          }
        ],
        "correct": [
          "a",
          "b",
          "d"
        ],
        "explanation": "Reopening the till after the count starts breaks the count — it is not a step, it is the thing the count protects against."
      }
    ],
    "selected": false,
    "expanded": false,
    "questionDisplay": "one_per_page",
    "feedbackTiming": "at_end"
  },
  {
    "id": "asm_016",
    "code": "ASM-BRANCH-02",
    "title": "Branch Operations Recertification Approval",
    "description": "Re-verifies branch operating proficiency after twelve months against the 2027 branch audit standard: opening and closing controls, exception handling and audit trail.",
    "status": "published",
    /* 🚩 THE APPROVER'S RECORD (`GLB-57`, owner call 2026-12-02: *"build a
       scenario for 1 LO, 1 course, 1 assesment and ILT where when the approver
       lands, he sees the change summary popup … seed these in branch operations
       itself with same names as once seeded for save and submit scenarios with
       "approval" as suffix"*). A copy of `asm_012`, published, holding Maya
       Rao's submitted edits — the pass mark raised from 80 to 85 and the
       description naming the new audit standard, which is what her note in
       `LMS_APPROVAL_REVIEWS` says. `heldBack` is the PUBLISHED value of each,
       the device `asm_001` uses; `DOM-147.baselineOf` lays it over the
       record. `LMS_ME` is the approver, so it is NOT in `LMS_APPROVAL_RULES`.
       Filed in Branch Operations (folder `lof_005`, and the Branch Operations
       space beside `asm_012`). */
    "heldBack": {
      "description": "Re-verifies branch operating proficiency after twelve months: opening and closing controls, exception handling and audit trail.",
      "passingScore": 80
    },
    "folderId": "lof_005",
    "passingScore": 85,
    "maxAttempts": 2,
    "attemptScoring": "highest",
    "timeLimitMinutes": 30,
    "randomizeQuestions": 1,
    "randomizeOptions": 1,
    "singleSession": 1,
    "proctoring": "monitored",
    "feedbackPolicy": "after_all_attempts",
    "writeVerifiedSkill": 1,
    "isRecertExam": 1,
    "owner": {
      "name": "Rohit Verma",
      "imageUrl": "https://i.pravatar.cc/48?img=57"
    },
    "createdAt": "2026-01-16",
    "modifiedBy": {
      "name": "Priya Nair",
      "imageUrl": "https://i.pravatar.cc/48?img=20"
    },
    "lastModified": "2026-08-15",
    "learnersAttempted": 322,
    "learnersPassed": 247,
    "passRatePct": 76.7,
    "verifiedSkills": [
      {
        "name": "Branch Operations",
        "level": 3
      }
    ],
    "attachments": [
      {
        "targetType": "path",
        "title": "Annual Compliance Recertification"
      }
    ],
    "items": [
      {
        "kind": "question",
        "id": "q_1100",
        "stem": "Which opening-procedure deviation must be logged even when nothing is lost?",
        "questionType": "mcq",
        "difficulty": "medium",
        "points": 2,
        "skills": [
          "Branch Operations"
        ],
        "status": "active",
        "origin": "manual",
        "correctPct": 70,
        "options": [
          {
            "id": "a",
            "text": "Opening two minutes late"
          },
          {
            "id": "b",
            "text": "Opening with one keyholder instead of two"
          },
          {
            "id": "c",
            "text": "A till float counted after opening rather than before"
          },
          {
            "id": "d",
            "text": "Both (b) and (c)"
          }
        ],
        "correct": "d",
        "explanation": "Both break dual control, which is the control the procedure exists to enforce. Opening late is an operational matter, not a control breach."
      }
    ],
    "selected": false,
    "expanded": false,
    "questionDisplay": "one_per_page",
    "feedbackTiming": "at_end"
  }
];
