# DreamWave — Duplication Audit (`DUPLICATION_AUDIT.md`)

**Audit Date:** 2026-12-28  
**Mode:** Strictly read-only audit (no source files edited, moved, or deleted; no `.env` files opened; no secrets printed).  
**Order:** Student Portal -> Institution Portal -> Company Portal -> Admin Portal -> Shared Code.  
**Structure:** Separates **True Duplicates**, **Harmless Navigation Shortcuts**, **Different Names for the Same Concept**, and **Old vs New Versions Living Side-by-Side**, followed by a small-batch removal plan with hackathon demo freeze markers.

---

## 1. Student Portal

### 1.1 True Duplicates

#### S-D1: Five Overlapping "Student Home / AI Hub" Pages (4 AI Hubs + Dashboard)
- **Locations:**
  - `client/src/modules/student/pages/Dashboard.jsx` (`/student/dashboard`)
  - `client/src/modules/student/pages/DailyLife.jsx` (`/student/daily-life` — V3)
  - `client/src/modules/student/pages/PersonalOperating.jsx` (`/student/personal-ai` — V4 P3)
  - `client/src/modules/student/pages/CommandCenter.jsx` (`/student/command-center` — V4 P8)
  - `client/src/modules/student/pages/IntelligenceHome.jsx` (`/student/intelligence` — V3 + V4 P1)
  - All 5 are simultaneously linked in `client/src/modules/student/layouts/StudentSidebar.jsx`.
- **How they differ:**
  - `Dashboard.jsx` is the operational home (KPIs, Today's Plan + `PlanMyDayDialog`, Deadlines, Calendar, Recent Activity, Quick Actions, AI Insights, Mentor resume).
  - `DailyLife.jsx` and `PersonalOperating.jsx` share the same eyebrow (*Personal AI Operating Layer*) and both render Greeting, Today's priorities/plan, Recommended Next Action, Deadlines, and Goal/Project alignment (`DailyLife` adds priority buckets + task breakdown confirm; `PersonalOperating` adds health pills + notification toggles + plan ask box).
  - `IntelligenceHome.jsx` and `CommandCenter.jsx` both render an "Ask Dream Wave AI" prompt box, example chips, recommended next action, and cross-module context (`CommandCenter` adds decision feedback/override and action confirmation; `IntelligenceHome` adds legacy `IntelligenceWidgets` + `BrainAskPanel`).
- **Keep & Why:** Keep `Dashboard.jsx` as the main Student Home, and consolidate the 4 AI hub pages into **one** tabbed AI Hub (`CommandCenter.jsx` or `IntelligenceHome.jsx` hosting *Today/Briefing*, *Ask AI*, and *Controls* tabs).
- **What Needs to Move:** Move unique sub-panels into tabs under one route; redirect the other 3 paths. MongoDB collections (`intelligencedecisions`, `intelligenceevents`, `intelligencerecommendationstates`, `dailyplansnapshots`) remain untouched — **no DB migration required**.
- **Risk / Effort:** Medium risk / Medium–High effort (full merge); Low risk / Low effort to trim redundant sidebar entries.
- **Hackathon Demo:** **DO NOT TOUCH before demo** (too many coupled `intelligenceApi` endpoints).

#### S-D2: Dual Research Backends (`research.js` vs `researchWorkspace.js`) + `Reports.jsx` / `AnalyticsPage.jsx` Split
- **Locations:**
  - **Active UI & V4 Backend:** `ResearchHome.jsx` (`/student/research`), `ResearchWorkspace.jsx` (`/student/research/:id`), `Reports.jsx` (`/student/reports`) -> `researchService` -> `server/routes/researchWorkspace.js` (`/api/research/workspace`) -> `server/models/ResearchWorkspace.js`.
  - **Legacy Research Backend (0 UI callers):** `server/routes/research.js` (`/api/research`), `researchController.js`, `researchService.js`, `researchDocumentService.js`, `researchKnowledgeService.js` + 10 models (`ResearchProject.js`, `Research.js`, `ResearchNote.js`, `ResearchHighlight.js`, `ResearchBookmark.js`, `ResearchCollection.js`, `ResearchSession.js`, `ResearchSource.js`, `ResearchSourceChunk.js`, `ResearchClaim.js`).
  - **Legacy Reports Backend:** `server/routes/report.js` (`/api/report`) -> `server/models/Report.js` — still called by `AnalyticsPage.jsx` (`reportApi.getAll()`), causing `AnalyticsPage` to count the old `reports` collection while `Reports.jsx` creates reports inside `ResearchWorkspace.reports[]`.
- **How they differ:** `ResearchWorkspace` embeds sources, evidence, claims, synthesis, notes, and versioned reports in one document; legacy `ResearchProject` spreads them across 9+ separate collections.
- **Keep & Why:** Keep `researchWorkspace.js` + `ResearchWorkspace.js` + `ResearchHome`/`ResearchWorkspace`/`Reports.jsx`. Update `AnalyticsPage.jsx` to read from `researchService.list()`.
- **What Needs to Move:** Migrate any production `reports` / `researchprojects` docs into `researchworkspaces`, audit the 10 server imports of `ResearchProject` (including `personalKnowledgeIntelligenceService.js`), then retire `/api/research` and `/api/report`.
- **Risk / Effort:** High risk / High effort.
- **Hackathon Demo:** **DO NOT TOUCH backend before demo.**

#### S-D3: Dual Books / Digital Library Backends (`books.js` vs `library.js`)
- **Locations:**
  - **Active:** `server/routes/library.js` (`/api/library`), `libraryController.js`, `LibraryBook.js` (25 imports) + 9 `Library*.js` models. Used by both `LibraryHome.jsx` (`/library`) AND `Books.jsx` (`/student/books`) AND `AdminDashboard.jsx`.
  - **Legacy (0 UI callers):** `server/routes/books.js` (`/api/books`), `bookController.js`, `Book.js` (9 backend imports), `bookAccessService.js`, `bookKnowledgeService.js`, `booksApi` in `shared/services/api.js`.
- **Keep & Why:** Keep `/api/library` (`LibraryBook.js` + `libraryApi`).
- **What Needs to Move:** Migrate any legacy `books` collection docs -> `librarybooks`, update the 9 server files importing `models/Book` (e.g. cascade/search), remove `booksApi` and `/api/books`.
- **Risk / Effort:** Medium risk / Medium effort.
- **Hackathon Demo:** **DO NOT TOUCH before demo.**

#### S-D4: Three Parallel Agent Orchestration Layers
- **Locations:**
  1. `server/routes/agentOrchestration.js` (`/api/agent` — **ACTIVE**, used by `AgentWorkspace.jsx` & `WorkflowCenter.jsx`, `AgentExecution` model)
  2. `server/routes/multiAgentOrchestration.js` (`/api/ai/orchestration` — **0 UI callers**, `WorkflowExecution` model)
  3. `server/routes/aiRoutes.js` (`POST /api/ai/agent` — legacy V1/V2 single-shot agent endpoint) + `server/src/mj/orchestrator/` (`/api/mj`, 0 UI callers).
- **Keep & Why:** Keep `/api/agent` (`agentOrchestration.js`).
- **What Needs to Move:** Unmount `/api/ai/orchestration`, `/api/mj`, and legacy `POST /api/ai/agent`; archive paired services/models (`WorkflowExecution` if unused).
- **Risk / Effort:** Medium risk / Medium effort.
- **Hackathon Demo:** **DO NOT TOUCH before demo.**

#### S-D5: Three Parallel Adaptive Learning Backends
- **Locations:**
  1. `/api/intelligence/learning/*` in `server/routes/intelligence.js` (**ACTIVE** — called by `shared/services/api.js` & `IntelligenceHome.jsx`)
  2. `server/routes/adaptive.js` (`/api/adaptive` — **0 UI callers**)
  3. `server/routes/adaptiveLearning.js` (`/api/learning` — **0 UI callers**)
- **Keep & Why:** Keep `/api/intelligence/learning/*`.
- **What Needs to Move:** Reconcile `AdaptiveProfile`, `LearningProfile`, `LearningProgress`, and `LearningPlan` collections before retiring `/api/adaptive` and `/api/learning`.
- **Risk / Effort:** Medium risk / High effort.
- **Hackathon Demo:** **DO NOT TOUCH before demo.**

#### S-D6: Fragmented Student Profile & Data Models
- **Locations:**
  - **7 Profile Models for one student:** `StudentProfile.js` (29 imports), `UserProfile.js` (39 imports), `CareerProfile.js` (17 imports), `LearningProfile.js` (6 imports), `AcademicProfile.js` (1 import), `AdaptiveProfile.js` (2 imports), `PersonalizationProfile.js` (2 imports).
  - **Other overlapping student collections:**
    - Knowledge graph: `KnowledgeEdge.js` (2 imports) vs `KnowledgeGraphEdge.js` (6 imports)
    - Plans: `StudyPlan.js` (9) vs `LearningPlan.js` (1) vs `ExecutionPlan.js` (5)
    - Sessions: `StudySession.js` (3) vs `FocusSession.js` (14)
    - Schedule: `PlannerEvent.js` (3) vs `ScheduleItem.js` (3)
- **Keep & Why:** Keep `StudentProfile` (identity/portfolio), `UserProfile` (AI telemetry/preferences), `CareerProfile` (career domain), `FocusSession`, `StudyPlan`, `KnowledgeGraphEdge`. Fold `AdaptiveProfile` & `PersonalizationProfile` into `UserProfile`/`LearningProfile` post-demo.
- **What Needs to Move:** MongoDB migration scripts merging redundant collections + updating `personalizationIntelligenceService.js` and `userCascadeService.js`.
- **Risk / Effort:** High risk / High effort.
- **Hackathon Demo:** **DO NOT TOUCH before demo.**

---

### 1.2 Harmless Shortcuts (Student Portal — Keep)
| Shortcut | Locations | Why It Is Harmless |
| :--- | :--- | :--- |
| **Resume alias** | `client/src/modules/student/pages/Resume.jsx` (1-line re-export of `career/pages/ResumeBuilder.jsx`) mounted at both `/student/resume` and `/student/career/resume` | Zero duplicated logic; post-demo `/student/resume` can simply `<Navigate to="/student/career/resume" replace />`. |
| **Dashboard "Plan My Day" dialog** | `Dashboard.jsx` (`PlanMyDayDialog`) vs `StudyPlanner.jsx` (`/student/planner`) | Both call the exact same `plannerService` endpoints; convenient shortcut from Home. |
| **Tasks sub-views** | `Tasks.jsx` (`TaskCalendarView`, `TaskTimelineView`, `TaskAnalyticsView`, quick focus link) vs `StudyPlanner` / `FocusMode` / `AnalyticsPage` | Distinct cross-views over the same `Task` collection; improves UX rather than duplicating code. |
| **Student Books wrapper** | `Books.jsx` (`/student/books`) -> `/library/read/:id?from=student` + "Open Library Hub" (`/library`) | Uses the same `libraryApi` inside `StudentLayout`; keeps student sidebar intact. |
| **Legacy top-level redirects** | `AppRouter.jsx` lines 194–207 (`/dashboard`, `/goals`, `/roadmap`, `/learn`, `/tasks`, `/mentor`, `/reports`, `/resume`, `/books`, `/community`, `/profile`, `/settings`, `/certificates`, `/analytics` -> `/student/*`) | Zero-cost `<Navigate replace />` preserving query strings and bookmarks. **Keep indefinitely.** |

### 1.3 Different Names for the Same Concept (Student Portal)
- **AI Daily Hub:** `Daily Life` (`/student/daily-life`), `My Intelligence` (`/student/personal-ai`), `AI Command` (`/student/command-center`), `AI Home` (`/student/intelligence`) -> consolidate post-demo under one name.
- **AI Assistants:** `AI Mentor` (conversational chat — keep separate) vs `AI Agent` (`/student/agent`) vs `Workflows` (`/student/workflows`) -> merge `Agent` + `Workflows` into one tabbed workspace post-demo.
- **Knowledge Center collision:** `/library` (`LibraryHome.jsx`) uses the header "Knowledge Center" while `/student/knowledge` (`KnowledgeCenter.jsx`) is "My Knowledge" (personal knowledge graph). Rename `/library` header to "Digital Library" post-demo.
- **Analytics vs Reports:** `AnalyticsPage.jsx` (KPI telemetry) and `Reports.jsx` (R&D report generator) are **NOT** duplicates — only fix `AnalyticsPage.jsx` to count reports from `researchService.list()` instead of legacy `reportApi.getAll()`.

### 1.4 Old vs New Versions Side-by-Side (Student Portal)
- `server/services/coreAiIntelligenceService.js` explicitly branches between V3 `studentContextEngine` and V2 `mentorContextEngine`.
- `server/routes/intelligence.js` stacks V3 routes + V4 P1 `/brain/*` + V4 P3 `/personal/*` + V4 P4 `/knowledge/*` + V4 P8 `/command-center` & `/continuous/*` in one 65-endpoint router.
- **Hackathon Demo:** **DO NOT TOUCH before demo.**

---

## 2. Institution Portal

### 2.1 True Duplicates & Active Route-Shadowing Risk

#### I-D1: ACTIVE ROUTE SHADOWING — `institutionStudents.js` Collides with `institution.js`
- **Locations:**
  - `server/server.js`: `app.use('/api/institution/students', require('./routes/institutionStudents'))` is mounted **before** `app.use('/api/institution', institutionRoutes)`.
  - `server/routes/institutionStudents.js` defines `GET /` and `POST /` (enterprise Lasya student management requiring `resolveOrganization`, `resolveInstitutionMember`, `requirePermission('students.read')`).
  - `server/routes/institution.js` defines `GET /students`, `POST /students`, `PUT /students/:id`, `DELETE /students/:id`.
- **How they differ:** `GET /api/institution/students` and `POST /api/institution/students` from the Institution Portal (`institutionService.students`) are **intercepted** by `institutionStudents.js`, whereas `PUT` and `DELETE` fall through to `institution.js`!
- **Keep & Why:** Keep `server/routes/institution.js` for the active Institution Portal; move `institutionStudents.js` (and similarly overlapping `institutionPlacements.js` / `institutionResearch.js`) to a distinct prefix (e.g. `/api/institution/enterprise/*`) if retained.
- **What Needs to Move:** Mount paths in `server/server.js` (plus check `verify:institution-students` script).
- **Risk / Effort:** **HIGH RISK if demoing Institution -> Students!** Effort: Low (~15 min to test & separate prefix).
- **Hackathon Demo:** **CHECK BEFORE DEMO** if Institution -> Students is part of your demo script.

#### I-D2: 12 Parallel Backend-Only "Lasya / Enterprise" Institution Routers (0 UI Callers)
- **Locations:** `institutionStudents.js`, `institutionPlacements.js`, `institutionPrograms.js` (mounted twice: `/api/institution/programs` AND `/api/company/programs`), `institutionResearch.js`, `institutionIncubation.js`, `institutionAlumni.js`, `institutionCommandCenter.js`, `institutionFoundation.js`, `institutionIntelligence.js`, `institutionBusinessIntelligence.js`, `executiveIntelligence.js`, `institutionTalentIntelligence.js`, `campusCommandCenter.js`.
- **How they differ:** The active Institution Portal (`client/src/modules/institution/*`) and Public Directory (`client/src/modules/institutions/*`) exclusively call `server/routes/institution.js` (`/api/institution`). Five separate routers (`institutionCommandCenter`, `campusCommandCenter`, `executiveIntelligence`, `institutionBusinessIntelligence`, `institutionIntelligence`) all represent overlapping analytics/command-center concepts with **0 UI callers**.
- **Keep & Why:** Keep `server/routes/institution.js`; archive or isolate the unconsumed enterprise routers post-demo.
- **What Needs to Move:** Unmount routers + archive paired controllers/services/models (`InstitutionResearchProject`, `InstitutionAlumni*`, `InstitutionExecutive*`, etc.) and update `verify:institution-*` scripts.
- **Risk / Effort:** High effort / Medium–High risk (many cross-module imports).
- **Hackathon Demo:** **DO NOT TOUCH before demo** (except §I-D1 if needed).

#### I-D3: Duplicate Institution API Client (`institutionApi` vs `institutionService`)
- **Locations:** `client/src/shared/services/api.js` (`institutionApi`) vs `client/src/modules/institution/services/api.js` (`institutionService`).
- **How they differ:** **100% identical** endpoint-for-endpoint. Public directory pages import `institutionApi`; portal pages import `institutionService`.
- **Keep & Why:** Keep `institutionApi` in `shared/services/api.js` and turn `modules/institution/services/api.js` into a 1-line re-export.
- **Risk / Effort:** Very Low risk / Trivial (~5 min). **Safe post-demo cleanup.**

#### I-D4: Intra-Portal Sliced Views (`Announcements` / `News` / `Promotions` and `Gallery` / `Videos`)
- **Locations:** `institution/pages/{Announcements,News,Promotions}.jsx` all hit `/institution/promotions` (`Promotion` model); `Gallery.jsx` and `Videos.jsx` both hit `/institution/gallery` (`Gallery` model, `type: 'image'` vs `'video'`).
- **Keep & Why:** Optional post-demo merge into tabbed `Promotions` and `Media` pages; no DB migration needed.
- **Hackathon Demo:** **DO NOT TOUCH before demo** (separate sidebar items look cleaner in demo).

### 2.2 Harmless Shortcuts (Institution Portal — Keep)
- `AppRouter.jsx`: `/college/login` -> `/institution/login`, `/college/*` -> `/institution/dashboard`, `/i/:slug` -> `/institutions/:slug`.
- `institution/routes.jsx`: `profile` / `settings` redirects -> `dashboard`.

---

## 3. Company Portal

### 3.1 True Duplicates

#### C-D1: Parallel Company & Recruitment Systems (`company.js` vs `recruitment.js` + `companyTalent.js`)
- **Locations:**
  - **Active UI & Backend:** `server/routes/company.js` (`/api/company`), `admin.js`, `discovery.js`, `interaction.js` using models `CompanyProfile` (11 refs), `Job` (19 refs), `Internship` (14 refs), `JobApplication` (5 refs), `Interview` (1 ref).
  - **Parallel Enterprise ATS (0 UI callers):** `server/routes/recruitment.js` (`/api/recruitment`, 67 endpoints), `companyTalent.js` (`/api/company/talent`), `studentRecruitment.js` (`/api/student/recruitment`), `talentMarketplace.js` (`/api/marketplace`) using models `Company` (16 refs), `Organization` (13 refs), `RecruitmentJob` (16 refs), `RecruitmentInternship` (15 refs), `RecruitmentApplication` (15 refs), `RecruitmentInterview` (11 refs), `RecruitmentOffer`.
- **How they differ:** Two completely separate sets of MongoDB collections exist for companies, jobs, internships, applications, and interviews. The live frontend uses only `CompanyProfile`/`Job`/`Internship`/`JobApplication`/`Interview`.
- **Keep & Why:** Keep `server/routes/company.js` + `CompanyProfile`/`Job`/`Internship`/`JobApplication`/`Interview`.
- **What Needs to Move:** If ever consolidating, migrate enterprise ATS fields into `Job`/`Internship`/`JobApplication`/`Interview` and drop `recruitment*` collections.
- **Risk / Effort:** High risk / High effort (multi-day refactor across `talent*` and `ecosystem*` services).
- **Hackathon Demo:** **DO NOT TOUCH before demo.**

#### C-D2: Duplicate Company API Client (`companyApi` vs `companyService`)
- **Locations:** `client/src/shared/services/api.js` (`companyApi`) vs `client/src/modules/company/services/api.js` (`companyService`).
- **How they differ:** `companyApi` is a strict superset of `companyService` (adds 9 `public*` methods + `certificates`).
- **Keep & Why:** Keep `companyApi` and turn `modules/company/services/api.js` into a 1-line re-export.
- **Risk / Effort:** Very Low risk / Trivial (~5 min).

#### C-D3: Duplicate CRUD Scaffolds & Sub-Pages Between Institution and Company Portals
- **Locations:**
  - `InstCrudPage.jsx` (191 lines) vs `CompanyCrudPage.jsx` (153 lines) — ~90% identical table+form CRUD scaffolds differing mainly by CSS class prefix (`inst-*` vs `company-*`).
  - `InstPageHeader.jsx` / `InstStatCard.jsx` vs `CompanyPageHeader.jsx` / `CompanyMetricGrid`.
  - Paired pages: `Departments.jsx`, `Events.jsx`, `Gallery.jsx`, `Videos.jsx`, `Announcements.jsx` in both portals.
- **Keep & Why:** Extract a shared `PortalCrudPage` + `PortalPageHeader` parameterized by `classPrefix` post-demo; keep separate page routes per portal.
- **Risk / Effort:** Medium risk (touches ~20 portal pages) / Medium effort (~2–3 hours).
- **Hackathon Demo:** **DO NOT TOUCH before demo.**

### 3.2 Harmless Shortcuts (Company Portal — Keep)
- `AppRouter.jsx`: `/c/:slug` -> `/companies/:slug`.
- `company/routes.jsx` lines 53–64: 11 legacy nav aliases (`job-posts` -> `jobs`, `recruitment` -> `applications`, `promotions` -> `announcements`, `hr` -> `dashboard`, `screening`/`ranking` -> `candidates`, `attendance`/`performance`/`payroll` -> `employees`, `notifications` -> `dashboard`, `certificates` -> `training`). Zero-cost `<Navigate replace />` shortcuts.

---

## 4. Admin Portal

- **Frontend:** `client/src/modules/admin/pages/AdminDashboard.jsx` (`/admin`) + `AdminLogin.jsx` (`/admin/login`) -> calls `adminApi` -> `server/routes/admin.js` (`/api/admin`, 29/30 endpoints `KEEP`). **No duplicated Admin UI pages found.**
- **Backend Audit-Log Duplication:** `AdminLog.js` (used by `adminPortalController.js`) coexists with 7 other audit models (`AuditLog.js`, `InstitutionAlumniAuditLog.js`, `InstitutionExecutiveAuditLog.js`, `InstitutionInnovationAuditLog.js`, `InstitutionStudentAudit.js`, `RecruitmentAuditLog.js`, `MemoryAuditLog.js`).
  - **Keep:** `AdminLog.js` for the Admin Portal; consolidate other audit models only if/when their parent enterprise modules are pruned.
  - **Hackathon Demo:** **DO NOT TOUCH before demo.**

---

## 5. Shared Code, Discovery, Library & Platform Infrastructure

### 5.1 True Duplicates

#### SH-D1: Four SEO Head Components (`SeoHead` / `LibrarySeo`)
- **Locations:**
  1. `client/src/shared/components/SeoHead.jsx` (42 lines — safe `<` escaping in JSON-LD + `robots`, used by `PublicPortfolio.jsx`)
  2. `client/src/modules/institutions/components/SeoHead.jsx` (66 lines — Twitter cards + `type`)
  3. `client/src/modules/companies/components/SeoHead.jsx` (66 lines — byte-for-byte duplicate of institutions version except script ID)
  4. `client/src/modules/digital-library/components/LibrarySeo.jsx` (26 lines)
- **Keep & Why:** Keep `client/src/shared/components/SeoHead.jsx` (add optional Twitter tags + `type = 'website'`), update 13 imports, delete the other 3 files.
- **Risk / Effort:** Low risk / Low effort (~20 min).

#### SH-D2: Quarantined MJ Engine (`server/src/mj/`, 156 Files) vs Main Backend
- **Locations:** `server/src/mj/` + `server/routes/mj.js` (`/api/mj`, 32 endpoints, **0 UI callers**). Only referenced by `server/server.js` and 1 test (`server/tests/authHardening.test.js` importing `apiKeyMiddleware`).
- **What it duplicates:** `mj/ai/` duplicates `utils/openaiClient.js`; `mj/orchestrator/` & `mj/agents/` duplicate `services/agent/*` (`/api/agent`); `mj/memory/` duplicates `routes/memory.js`; `mj/services/CacheService.js` duplicates `services/responseCache.js`.
- **Keep & Why:** Keep main `openaiClient.js`, `/api/agent`, `/api/memory`, `responseCache.js`.
- **What Needs to Move:** Unmount `/api/mj`, delete/archive `server/src/mj/` + `routes/mj.js`, remove the `apiKeyMiddleware` case from `authHardening.test.js`. No DB migration needed.
- **Risk / Effort:** Low risk / Low effort (~30 min).
- **Hackathon Demo:** **DO NOT TOUCH before demo.**

#### SH-D3: Overlapping AI Retry/JSON Wrappers & Dual `/api/ai` Mounts
- **Locations:**
  - `server/utils/openaiClient.js` (canonical Gemini primary / Groq fallback client) + `services/geminiService.js` (Gemini adapter — NOT a duplicate).
  - `server/services/aiService.js` (`callJsonWithRetry`) vs `server/services/openaiService.js` (`robustAiCall`, 4 callers) vs direct `openai.chat.completions.create()` calls.
  - `server/routes/aiRoutes.js` (15 active routes) + `server/routes/ai.js` (2 unused routes: `/progress`, `/daily-suggestion`) both mounted at `/api/ai` in `server.js`.
- **Keep & Why:** Keep `openaiClient.js` + `aiRoutes.js`; unify JSON retry logic post-demo and remove `server/routes/ai.js`.
- **Risk / Effort:** Medium risk / Low–Medium effort.
- **Hackathon Demo:** **DO NOT TOUCH before demo.**

#### SH-D4: Duplicate Auth / Role / Security Middleware & Duplicate `io.use` Socket Auth
- **Locations:**
  - `server/middleware/auth.js` vs `server/middleware/authMiddleware.js` (3-line re-export, 1 ref)
  - `server/middleware/roleGuard.js` (18 refs, allows `'admin'` bypass + auto-runs `auth`) vs `server/middleware/requireRole.js` (124 refs, strict role match, expects `auth` first)
  - `server/middleware/requestSecurity.js` (active) vs `server/middleware/security.js` (0 refs)
  - `server/server.js` lines 145–177: **two** sequential `io.use(...)` JWT auth middlewares (first loose, second strict with issuer/audience + session family check).
- **Keep & Why:** Keep `auth.js`, `requestSecurity.js`, and only the second (strict) `io.use` block. Unify `roleGuard.js` / `requireRole.js` carefully post-demo (preserving admin-bypass semantics where intended).
- **Risk / Effort:** Trivial for `io.use` & `security.js`; Medium for `roleGuard`/`requireRole`.
- **Hackathon Demo:** **DO NOT TOUCH before demo.**

#### SH-D5: Duplicate Constants File (`server/opportunityMatching.js` vs `server/constants/opportunityMatching.js`)
- **Locations:** Root `server/opportunityMatching.js` (2 imports) vs `server/constants/opportunityMatching.js` (5 imports).
- **Keep & Why:** Keep `server/constants/opportunityMatching.js`, update 2 `require()` paths, delete root file.
- **Risk / Effort:** Very Low risk / Trivial (~5 min).

#### SH-D6: Duplicate Search & Notification Subsystems
- **Search:** `/api/search` (`routes/search.js` + `SearchIndex` — **ACTIVE UI**) vs `/api/knowledge-search` (`routes/knowledgeDiscovery.js` + `SearchIndexEntry`/`SearchQuery` — **0 UI callers**). Keep `/api/search`.
- **Notifications:** `/api/notifications` (`routes/notifications.js` + `Notification` — **ACTIVE UI**) vs `/api/platform-notifications` (`routes/platformNotifications.js` + `PlatformNotification` — **0 UI callers**) + `OrgNotification`. Keep `/api/notifications`.
- **Hackathon Demo:** **DO NOT TOUCH before demo.**

#### SH-D7: 15 Unmounted Legacy V1/V2 Route Files in `server/routes/`
- **Files:** `billing.js`, `collab.js`, `documents.js`, `graph.js`, `habits.js`, `jobs.js`, `learning.js`, `lms.js`, `media.js`, `ops.js`, `orgs.js`, `personalization.js`, `productivity.js`, `resume.js`, `settings.js` (269 dead routes total, 0 references anywhere — see `ROUTE_USAGE_AUDIT.md` §3 for the full replacement mapping).
- **Keep & Why:** Delete all 15 files post-demo; their mounted replacements are already live.

### 5.2 Confirmed Non-Duplicates (Shared)
- **`OrgLibraryDesk.jsx` (`/library/org`) vs `LibraryHome.jsx` (`/library`):** Distinct roles (org publishing desk vs public/student reader catalog). **Keep both.**
- **`digital-library/services/api.js`:** 3-line re-export facade (`libraryApi`, `knowledgeApi`). Harmless; optionally standardize on `libraryApi`.

---

## 6. Small-Batch Deduplication & Removal Plan (Lowest Risk First)

> **HACKATHON DEMO RULE:** Every batch below is **POST-DEMO** except verifying **Item 0** (`institutionStudents.js` route shadowing) if your demo includes the Institution -> Students screen.

| Batch | Changes | Risk | Pre-Demo? | Tests to Run After Batch |
| :--- | :--- | :---: | :---: | :--- |
| **Item 0 (Verify Only)** | Test `GET/POST /api/institution/students` on live server as `demo.institution@dreamwave.demo` to confirm whether `institutionStudents.js` shadowing breaks the Institution -> Students page. Fix mount prefix only if broken. | High impact if broken | **CHECK BEFORE DEMO** | Live `curl` / browser test of Institution -> Students CRUD + `npm run build` |
| **Batch 1 (Trivial / Zero DB)** | Delete the **15 unmounted route files** in `server/routes/`; delete unused `server/middleware/security.js`; remove duplicate `server/opportunityMatching.js` (update 2 imports); remove redundant first `io.use` block in `server/server.js`. | Very Low | Post-demo | `tests/smoke.test.js`, `tests/authHardening.test.js`, `tests/sessionSecurity.test.js` |
| **Batch 2 (Low Risk Frontend)** | Merge 4 `SeoHead`/`LibrarySeo` files into `shared/components/SeoHead.jsx`; turn `modules/institution/services/api.js` and `modules/company/services/api.js` into 1-line re-exports of `institutionApi`/`companyApi`; point `AnalyticsPage.jsx` to `researchService.list()`; replace `/student/resume` duplicate mount with `<Navigate to="/student/career/resume" replace />`. | Low | Post-demo | `cd -DREAM-WAVE/client; npm run lint; npm run build` |
| **Batch 3 (Low-Medium Backend)** | Remove `server/routes/ai.js` (2 unused endpoints); unmount `/api/mj` and archive `server/src/mj/` (156 files) + update `authHardening.test.js`. | Low-Medium | **DO NOT TOUCH before demo** | `tests/authHardening.test.js`, `tests/mentor.test.js`, `tests/goalsRoadmap.test.js` |
| **Batch 4 (Medium Frontend UI Consolidation)** | Consolidate the 4 Student AI Hubs (`DailyLife`, `PersonalOperating`, `CommandCenter`, `IntelligenceHome`) into one tabbed AI Hub (keep route redirects); optionally merge `AgentWorkspace` + `WorkflowCenter` into tabs; extract shared `PortalCrudPage` for Institution & Company. | Medium | **DO NOT TOUCH before demo** | `npm run lint`, `npm run build`, manual click-through of Student, Institution, and Company portals |
| **Batch 5 (High Risk Backend & DB Consolidation)** | Migrate & retire legacy `/api/books` (`Book` -> `LibraryBook`), `/api/research` + `/api/report` (`ResearchProject`/`Report` -> `ResearchWorkspace`), duplicate adaptive learning routers (`/api/adaptive`, `/api/learning`), `/api/ai/orchestration`, `/api/knowledge-search`, `/api/platform-notifications`, and decide on archiving or wiring the parallel `recruitment.js` + 12 Lasya institution enterprise routers and fragmented profile models (`AdaptiveProfile`, `PersonalizationProfile`). | High | **DO NOT TOUCH before demo** | Full sequential server test suite (`--test-concurrency=1 --test-force-exit`) + MongoDB migration dry-run on a backup of `dreamwave_demo` |
