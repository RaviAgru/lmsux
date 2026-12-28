/* =============================================================================
   HCM employees beyond the rosters — `CRS-11`'s directory and segment members
   -----------------------------------------------------------------------------
   PREVIEW-AUTHORED (2026-12-01, owner call: *"when i am searching for user
   segments, there are a lot of segments with 0 employees and the ones with
   employees are already assigned, so it becomes tough to test this flow — fix
   the seed by adding users to other user segments as well"*).

   WHY THIS FILE EXISTS. `CRS-11`'s directory was only ever the people who
   appear on some course's roster (`lms.db`'s `hcm_employee` was exported
   through `enrollment` and nowhere else) — twenty-four people, and once
   `crs_1` was seeded with all of them, every segment on that course read
   *N already assigned*. Separately, a segment's members are RESOLVED from its
   `definition` (`_segments.seed.js` has no member lists), and the roster
   people carry a department and nothing else — so every segment defined on
   tenure, reports, job family, employment type, role, region or a skill gap
   resolved to nobody.

   So: twenty-four more people, on NO course roster, each carrying the HCM
   attributes the ten segment definitions ask about. Picked so every segment
   has assignable members and several have a mix of assignable and
   already-assigned (Engineering, Finance & Treasury):

     Branch Operations — India      5   (Department + Country)
     All new joiners (0–90 days)    5   (joinedAt after 2026-09-02)
     People managers               10   (managesTeam)
     Engineering — all              4 + the roster's engineers
     Retail floor staff             3   (Job family Retail + Full-time)
     Finance & Treasury             4 + the roster's finance people
     Contractors — all              3
     Missing Code of Conduct L2     6   (gaps)
     Overdue compliance 2026          computed from the rosters, unchanged
     Branch managers — EMEA         3   (Role + Region)

   🚩 Names and attributes are invented for the preview. Ids continue the
   `hcm_employee` sequence (`emp_025` on) so they cannot collide with a roster
   row. No schema backs `gaps`, `region` or `managesTeam` here — §12.286.

   A .js global, not .json: preview pages never fetch. See LMS App/README.md.
   ============================================================================= */

window.LMS_EMPLOYEES = [
  { id: 'emp_025', name: 'Arjun Mehta',     department: 'Branch Operations', country: 'India',          region: 'APAC', joinedAt: '2023-04-10', managesTeam: true,  jobFamily: 'Banking',    employmentType: 'Full-time',  role: 'Branch Manager',      gaps: [] },
  { id: 'emp_026', name: 'Kavya Reddy',     department: 'Branch Operations', country: 'India',          region: 'APAC', joinedAt: '2026-10-05', managesTeam: false, jobFamily: 'Banking',    employmentType: 'Full-time',  role: 'Teller',              gaps: ['Code of Conduct'] },
  { id: 'emp_027', name: 'Sanjay Pillai',   department: 'Branch Operations', country: 'India',          region: 'APAC', joinedAt: '2021-06-01', managesTeam: false, jobFamily: 'Banking',    employmentType: 'Contractor', role: 'Cash Officer',        gaps: [] },
  { id: 'emp_028', name: 'Neha Joshi',      department: 'Branch Operations', country: 'India',          region: 'APAC', joinedAt: '2026-11-02', managesTeam: false, jobFamily: 'Banking',    employmentType: 'Full-time',  role: 'Teller',              gaps: ['Code of Conduct'] },
  { id: 'emp_029', name: 'Rohan Das',       department: 'Branch Operations', country: 'India',          region: 'APAC', joinedAt: '2019-03-15', managesTeam: true,  jobFamily: 'Banking',    employmentType: 'Full-time',  role: 'Branch Manager',      gaps: [] },
  { id: 'emp_030', name: 'Oliver Bennett',  department: 'Branch Operations', country: 'United Kingdom', region: 'EMEA', joinedAt: '2020-01-20', managesTeam: true,  jobFamily: 'Banking',    employmentType: 'Full-time',  role: 'Branch Manager',      gaps: [] },
  { id: 'emp_031', name: 'Sophie Laurent',  department: 'Branch Operations', country: 'France',         region: 'EMEA', joinedAt: '2022-08-08', managesTeam: true,  jobFamily: 'Banking',    employmentType: 'Full-time',  role: 'Branch Manager',      gaps: ['Code of Conduct'] },
  { id: 'emp_032', name: 'Lukas Weber',     department: 'Branch Operations', country: 'Germany',        region: 'EMEA', joinedAt: '2018-05-02', managesTeam: true,  jobFamily: 'Banking',    employmentType: 'Full-time',  role: 'Branch Manager',      gaps: [] },
  { id: 'emp_033', name: 'Ines Duarte',     department: 'Retail',            country: 'Portugal',       region: 'EMEA', joinedAt: '2024-02-11', managesTeam: false, jobFamily: 'Retail',     employmentType: 'Full-time',  role: 'Store Associate',     gaps: [] },
  { id: 'emp_034', name: 'Grace Owusu',     department: 'Retail',            country: 'United Kingdom', region: 'EMEA', joinedAt: '2026-09-21', managesTeam: false, jobFamily: 'Retail',     employmentType: 'Full-time',  role: 'Store Associate',     gaps: ['Code of Conduct'] },
  { id: 'emp_035', name: 'Carlos Mendes',   department: 'Retail',            country: 'Brazil',         region: 'LATAM', joinedAt: '2023-07-01', managesTeam: true, jobFamily: 'Retail',     employmentType: 'Full-time',  role: 'Store Lead',          gaps: [] },
  { id: 'emp_036', name: 'Amira Haddad',    department: 'Retail',            country: 'UAE',            region: 'EMEA', joinedAt: '2025-03-03', managesTeam: false, jobFamily: 'Retail',     employmentType: 'Part-time',  role: 'Store Associate',     gaps: [] },
  { id: 'emp_037', name: 'Pooja Bhat',      department: 'Engineering',       country: 'India',          region: 'APAC', joinedAt: '2024-01-15', managesTeam: false, jobFamily: 'Technology', employmentType: 'Full-time',  role: 'Software Engineer',   gaps: [] },
  { id: 'emp_038', name: 'Ethan Brooks',    department: 'Engineering',       country: 'United States',  region: 'AMER', joinedAt: '2022-11-01', managesTeam: true,  jobFamily: 'Technology', employmentType: 'Full-time',  role: 'Engineering Manager', gaps: [] },
  { id: 'emp_039', name: 'Mina Park',       department: 'Engineering',       country: 'South Korea',    region: 'APAC', joinedAt: '2026-10-20', managesTeam: false, jobFamily: 'Technology', employmentType: 'Contractor', role: 'Data Engineer',       gaps: [] },
  { id: 'emp_040', name: 'Tariq Aziz',      department: 'Engineering',       country: 'UAE',            region: 'EMEA', joinedAt: '2021-09-09', managesTeam: false, jobFamily: 'Technology', employmentType: 'Full-time',  role: 'QA Engineer',         gaps: ['Code of Conduct'] },
  { id: 'emp_041', name: 'Helen Zhao',      department: 'Finance',           country: 'Singapore',      region: 'APAC', joinedAt: '2020-04-04', managesTeam: true,  jobFamily: 'Finance',    employmentType: 'Full-time',  role: 'Finance Manager',     gaps: [] },
  { id: 'emp_042', name: 'Victor Okafor',   department: 'Treasury',          country: 'Nigeria',        region: 'EMEA', joinedAt: '2023-02-14', managesTeam: false, jobFamily: 'Finance',    employmentType: 'Full-time',  role: 'Treasury Analyst',    gaps: [] },
  { id: 'emp_043', name: 'Lucia Romano',    department: 'Treasury',          country: 'Italy',          region: 'EMEA', joinedAt: '2025-06-30', managesTeam: false, jobFamily: 'Finance',    employmentType: 'Contractor', role: 'Treasury Analyst',    gaps: [] },
  { id: 'emp_044', name: 'David Cohen',     department: 'Finance',           country: 'Israel',         region: 'EMEA', joinedAt: '2019-10-10', managesTeam: false, jobFamily: 'Finance',    employmentType: 'Full-time',  role: 'Accountant',          gaps: ['Code of Conduct'] },
  { id: 'emp_045', name: 'Anjali Kumar',    department: 'Human Resources',   country: 'India',          region: 'APAC', joinedAt: '2026-09-30', managesTeam: false, jobFamily: 'People',     employmentType: 'Full-time',  role: 'HR Associate',        gaps: [] },
  { id: 'emp_046', name: 'Samuel Adeyemi',  department: 'Risk & Compliance', country: 'United Kingdom', region: 'EMEA', joinedAt: '2018-12-01', managesTeam: true,  jobFamily: 'Risk',       employmentType: 'Full-time',  role: 'Compliance Manager',  gaps: [] },
  { id: 'emp_047', name: 'Yuki Tanaka',     department: 'Sales',             country: 'Japan',          region: 'APAC', joinedAt: '2024-05-05', managesTeam: false, jobFamily: 'Sales',      employmentType: 'Full-time',  role: 'Account Executive',   gaps: [] },
  { id: 'emp_048', name: 'Fatima Sheikh',   department: 'Sales',             country: 'India',          region: 'APAC', joinedAt: '2022-03-03', managesTeam: true,  jobFamily: 'Sales',      employmentType: 'Full-time',  role: 'Sales Manager',       gaps: [] },
];
