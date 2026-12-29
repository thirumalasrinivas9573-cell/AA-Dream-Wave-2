# DreamWave — Full Route Audit Report (Updated Post-Verification & Fixes)

**Initial Audit Date:** 2026-12-28  
**Remediation & Re-Verification Date:** 2026-12-28  
**Database Verified:** `dreamwave_demo` (confirmed via `MONGODB_URL` before every write/delete test; all temporary test records cleaned up)  
**Active Servers:** Backend `http://127.0.0.1:5001` (`primary=gemini(gemini-flash-lite-latest)`, `fallback=groq(openai/gpt-oss-120b)`), Frontend `http://localhost:5173` (`npm run lint` = 0 errors, `npm run build` = passed).

---

## 1. Executive Summary

### Route Inventory Footprint (Post-Cleanup)
| Layer | Total Discovered | Notes |
| :--- | :---: | :--- |
| **Backend Routes (Mounted)** | **1,395** | Across **74** mounted route files in `server/server.js` ( zero route files deleted) |
| **Unmounted Backend Route Files** | **15** | Present in `server/routes/` (`billing.js`, `collab.js`, `documents.js`, `graph.js`, `habits.js`, `jobs.js`, `learning.js`, `lms.js`, `media.js`, `ops.js`, `orgs.js`, `personalization.js`, `productivity.js`, `resume.js`, `settings.js`) |
| **Frontend Routes** | **102+** | `AppRouter.jsx` (52) + `student/routes.jsx` (33) + `institution/routes.jsx` (19) + `company/routes.jsx` (19 + 11 legacy redirects) |
| **Frontend API Calls** | **537** | After removing the 14 dead/unimported `researchApi` methods from `client/src/shared/services/api.js` |
| **Frontend Calls with No Backend Route** | **0** | All active frontend service calls match mounted backend routes |
| **Backend Routes with No Frontend Caller** | **904** | Unused/legacy sub-module endpoints across mounted routers |

### Tested Status Counts (Live Runtime Audit — Post-Fixes)
| Scope | `WORKING` | `BROKEN` | `NEEDS ATTENTION` | `NOT TESTED` |
| :--- | :---: | :---: | :---: | :---: |
| **Backend Core & AI Endpoints (66 active audited)** | **62** | **0** | **0** | **4** *(Email/SMS/Stripe skipped by rule)* |
| **Removed Dead Client API Helpers (`researchApi`)** | — | — | — | **14** *(Dead code removed; never imported by UI)* |
| **Frontend Route Guards & Production Build** | **Verified** | **0** | **0** | **Visual DOM checks** *(Chrome remote debugging port unavailable)* |

> **Audit Correction on `/student/research`:** The initial audit marked `/student/research` `BROKEN` based on testing the unused `researchApi` export in `client/src/shared/services/api.js` without confirming whether the UI imported it. Code inspection confirmed `ResearchHome.jsx`, `ResearchWorkspace.jsx`, and `Reports.jsx` actually use `researchService` -> `researchWorkspaceApi` (`/api/research/workspace/*`), which is mounted and working. The 14 unused `researchApi` calls were dead code and have been removed; the plain `<a href>` CSV export link in `ResearchWorkspace.jsx` and `Reports.jsx` (which lacked Bearer auth) was fixed to download via `researchWorkspaceApi.exportReport` (`Blob`).

### Summary of Completed Fixes (Items 1–5)
1. **[CORRECTED & FIXED] Item 1 — Research Dead Code & Authenticated CSV Export:** Removed unused `researchApi` (0 imports across `client/`), kept `researchWorkspaceApi`, and replaced plain `<a href="/api/research/workspace/.../export">` links in `ResearchWorkspace.jsx` and `Reports.jsx` with authenticated blob downloads via `researchService.downloadReportCsv` (`HTTP 200`, `text/csv`, sensible `.csv` filename, visible error handling; `HTTP 401` without token).
2. **[FIXED] Item 2 — Student Role Guards (`requireRole('student')`):** Added `requireRole('student')` to `goals.js`, `tasks.js`, `roadmap.js`, `planner.js`, `lesson.js`, `report.js`, `research.js`, `researchWorkspace.js`, `agentOrchestration.js`, and 3 unguarded `/brain/*` routes in `intelligence.js` (alongside already-guarded `academics.js`, `profile.js`, `career.js`, `memory.js`). Live-verified all 15 routers: `student=200`, `institution=403`, `company=403`, `noToken=401`.
3. **[FIXED & VERIFIED] Item 3 — Roadmap & Daily Tasks AI Generation:** Tuned token budgets and chunk concurrency in `aiRoadmapService.js` (`maxTokens: 3500`) and `aiTaskService.js` (14 days in two sequential 7-day chunks, `40-80` word task descriptions, `maxTokens: 3500`) to prevent JSON `finish_reason: length` truncation and free-tier TPM bursts. Verified live on two distinct goals (`Quantum Computing & Qubit Circuits` vs `Artisan Sourdough & French Pastry Baking`): both returned `HTTP 200`, `architecture.source: "ai"`, `fallback: false`, and 28 domain-specific tasks answered by Gemini (`gemini-flash-lite-latest`) and Groq (`openai/gpt-oss-120b`). Verified failure path returns `429`/`503` `{ success: false, code, retryable: true }` with `0` fallback data saved and renders `<ErrorState>` in `Roadmap.jsx`.
4. **[VERIFIED — NO CODE CHANGE NEEDED] Item 4 — Community Post Creation:** Sending the exact payload from `CreatePostPanel.jsx` (`{ content, postType: 'LEARNING_UPDATE', visibility: 'PUBLIC', topics, skills, media }`) to `POST /api/community` returned `HTTP 201` (`success: true`), and cleanup `DELETE /api/community/posts/:id` returned `HTTP 200`. (Initial audit `400` was caused by synthetic test fields `{ text, type }`.)
5. **[FIXED] Item 5 — `/notifications` Route Guard:** Wrapped `/notifications` in `PrivateRoute` in `client/src/AppRouter.jsx` with `roles={PORTALS}` (`['student', 'institution', 'company', 'admin']`), redirecting logged-out users to `/${selectedPortal}/login` (default `/student/login`) instead of rendering an unauthenticated page. Verified `npm run lint` and `npm run build` pass cleanly.

---

## 2. Backend Route Audit Table

All endpoints below were executed live against `http://127.0.0.1:5001` (`dreamwave_demo`) using demo Student, Institution, and Company accounts.

### 2.1 Health, Auth & Public Discovery / Search / Library
| Method | Path | Role | Status | Evidence |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/health` | public | `WORKING` | `HTTP 200` |
| `GET` | `/api/health` | public | `WORKING` | `HTTP 200` (`mongo: up`) |
| `GET` | `/ready` | public | `WORKING` | `HTTP 200` (`READY`) |
| `GET` | `/api/test` | public | `WORKING` | `HTTP 200` |
| `POST` | `/api/auth/login` | public | `WORKING` | `student=200, inst=200, comp=200, badPwd=401` |
| `GET` | `/api/auth/me` | authenticated | `WORKING` | `valid=200, noToken=401` |
| `GET` | `/api/search?q=demo` | public | `WORKING` | `valid=200` |
| `GET` | `/api/search/unified?q=demo` | public | `WORKING` | `valid=200` |
| `GET` | `/api/discovery/feed` | public | `WORKING` | `valid=200` |
| `GET` | `/api/institution/public` | public | `WORKING` | `valid=200` |
| `GET` | `/api/institution/public/:slug` | public | `WORKING` | `valid=200, badSlug=404` |
| `GET` | `/api/company/public` | public | `WORKING` | `valid=200` |
| `GET` | `/api/company/public/filters` | public | `WORKING` | `valid=200` |
| `GET` | `/api/company/public/:slug` | public | `WORKING` | `valid=200, badSlug=404` |
| `GET` | `/api/library/home` | public | `WORKING` | `valid=200` |
| `GET` | `/api/library/books` | public | `WORKING` | `valid=200` |
| `GET` | `/api/library/books/:id` | public | `WORKING` | `valid=200, badId=400` |
| `GET` | `/api/library/books/:id/pdf` | authenticated | `WORKING` | `valid=200 (application/pdf), noToken=401` |
| `GET` | `/api/library/collections` | public | `WORKING` | `valid=200` |
| `GET` | `/api/library/categories` | public | `WORKING` | `valid=200` |

### 2.2 Student Portal Routes & Cross-Portal Role Guard Verification
| Method | Path | Role | Status | Evidence |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/dashboard/student` | student | `WORKING` | `student=200, inst=403, comp=403, noToken=401` |
| `GET` | `/api/goals` | student | `WORKING` | `student=200, inst=403, comp=403, noToken=401` *(Fixed: `requireRole('student')`)* |
| `GET` | `/api/goals/analytics` | student | `WORKING` | `student=200, inst=403, comp=403, noToken=401` |
| `GET` | `/api/goals/:id` | student | `WORKING` | `student=200, noToken=401, badId=400` |
| `POST/DELETE` | `/api/goals` (CRUD) | student | `WORKING` | `create=201, delete=200, invalidBody=400, inst=403` |
| `GET` | `/api/roadmap` | student | `WORKING` | `student=200, inst=403, comp=403, noToken=401` *(Fixed: `requireRole('student')`)* |
| `GET` | `/api/roadmap/:goalId` | student | `WORKING` | `student=200, noToken=401, badId=400` |
| `GET` | `/api/tasks` | student | `WORKING` | `student=200, inst=403, comp=403, noToken=401` *(Fixed: `requireRole('student')`)* |
| `GET` | `/api/tasks/analytics` | student | `WORKING` | `student=200, noToken=401` |
| `GET` | `/api/tasks/:id` | student | `WORKING` | `student=200, noToken=401, badId=400` |
| `GET` | `/api/mentor/conversations` | student | `WORKING` | `student=200, inst=403, noToken=401` |
| `GET` | `/api/lesson/suggestions` | student | `WORKING` | `student=200, inst=403, comp=403, noToken=401` *(Fixed: `requireRole('student')`)* |
| `GET` | `/api/notifications` | authenticated | `WORKING` | `valid=200, noToken=401` |
| `GET` | `/api/profile` | student | `WORKING` | `student=200, inst=403, comp=403, noToken=401` |
| `GET` | `/api/profile/completeness` | student | `WORKING` | `student=200, noToken=401` |
| `GET` | `/api/career/resumes` | student | `WORKING` | `student=200, inst=403, comp=403, noToken=401` |
| `GET` | `/api/career/opportunities` | student | `WORKING` | `student=200, noToken=401` |
| `GET` | `/api/career/applications` | student | `WORKING` | `student=200, noToken=401` |
| `GET` | `/api/planner/today` | student | `WORKING` | `student=200, inst=403, comp=403, noToken=401` *(Fixed: `requireRole('student')`)* |
| `GET` | `/api/report` | student | `WORKING` | `student=200, inst=403, comp=403, noToken=401` *(Fixed: `requireRole('student')`)* |
| `GET` | `/api/community/feed` | authenticated | `WORKING` | `valid=200, noToken=401` |
| `GET` | `/api/community/groups` | authenticated | `WORKING` | `valid=200, noToken=401` |
| `POST` | `/api/community` | authenticated | `WORKING` | `HTTP 201` with exact UI payload `{ content, postType: 'LEARNING_UPDATE', visibility: 'PUBLIC', topics, skills, media }`; `DELETE /api/community/posts/:id` `HTTP 200` |
| `GET` | `/api/academics/overview` | student | `WORKING` | `student=200, inst=403, comp=403, noToken=401` |
| `GET/POST` | `/api/research/workspace` | student | `WORKING` | `student=200/201, inst=403, comp=403, noToken=401` *(Active Research UI API)* |
| `GET` | `/api/research/workspace/:id/reports/:reportId/export` | student | `WORKING` | `student=200 (text/csv; 12 CSV rows), noToken=401` *(UI fixed to use authenticated blob download)* |
| `GET` | `/api/research/projects` | student | `WORKING` | `student=200, inst=403, comp=403, noToken=401` *(Fixed: `requireRole('student')`)* |
| `—` | `/api/research/overview` & 13 `researchApi` helpers | — | *Dead Code Removed* | Never imported anywhere in `client/`; removed from `client/src/shared/services/api.js` |
| `GET` | `/api/intelligence/home` | student | `WORKING` | `student=200, inst=403, comp=403, noToken=401` |
| `GET` | `/api/intelligence/brain/context` | student | `WORKING` | `student=200, inst=403, comp=403, noToken=401` *(Fixed: `requireStudent` on `/brain/*`)* |
| `GET` | `/api/intelligence/insights` | student | `WORKING` | `student=200, noToken=401` |
| `GET` | `/api/intelligence/daily-life` | student | `WORKING` | `student=200, noToken=401` |
| `GET` | `/api/intelligence/personal` | student | `WORKING` | `student=200, noToken=401` |
| `GET` | `/api/intelligence/personal/controls` | student | `WORKING` | `student=200, noToken=401` |
| `GET` | `/api/agent/tools` | student | `WORKING` | `student=200, inst=403, comp=403, noToken=401` *(Fixed: `requireRole('student')`)* |
| `GET` | `/api/agent/executions` | student | `WORKING` | `student=200, noToken=401` |
| `GET` | `/api/agent/specialists` | student | `WORKING` | `student=200, noToken=401` |
| `GET` | `/api/memory` | student | `WORKING` | `student=200, inst=403, comp=403, noToken=401` |

### 2.3 Institution, Company & Admin Portal Routes
| Method | Path | Role | Status | Evidence |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/institution/me` | institution | `WORKING` | `valid=200, noToken=401, studentWrongRole=403` |
| `GET` | `/api/institution/courses` | institution | `WORKING` | `valid=200, noToken=401, studentWrongRole=403` |
| `GET` | `/api/institution/departments` | institution | `WORKING` | `valid=200, noToken=401, studentWrongRole=403` |
| `GET` | `/api/institution/placements` | institution | `WORKING` | `valid=200, noToken=401, studentWrongRole=403` |
| `GET` | `/api/institution/analytics` | institution | `WORKING` | `valid=200, noToken=401, studentWrongRole=403` |
| `GET` | `/api/institution/students` | institution | `WORKING` | `valid=200, noToken=401, studentWrongRole=403` |
| `GET` | `/api/company/me` | company | `WORKING` | `valid=200, noToken=401, studentWrongRole=403` |
| `GET` | `/api/company/jobs` | company | `WORKING` | `valid=200, noToken=401, studentWrongRole=403` |
| `GET` | `/api/company/internships` | company | `WORKING` | `valid=200, noToken=401, studentWrongRole=403` |
| `GET` | `/api/company/applications` | company | `WORKING` | `valid=200, noToken=401, studentWrongRole=403` |
| `GET` | `/api/company/analytics` | company | `WORKING` | `valid=200, noToken=401, studentWrongRole=403` |
| `GET` | `/api/admin/overview` | admin | `WORKING` | `noToken=401, studentWrongRole=403` (200 not tested: no seeded admin user) |
| `GET` | `/api/admin/users` | admin | `WORKING` | `noToken=401, studentWrongRole=403` |
| `GET` | `/api/admin/institutions` | admin | `WORKING` | `noToken=401, studentWrongRole=403` |
| `GET` | `/api/admin/companies` | admin | `WORKING` | `noToken=401, studentWrongRole=403` |

### 2.4 AI Routes (Live Distinct-Input Verification)
All 4 tested AI generation endpoints returned genuine, input-specific responses from **Gemini (`gemini-flash-lite-latest`)** and **Groq (`openai/gpt-oss-120b` fallback)** with zero hardcoded fallback data:

| Method | Path | Role | Status | Evidence |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/mentor/chat` | student | `WORKING` | Input 1 ("Redis caching") vs Input 2 ("GraphQL mutations"): both `HTTP 200`, distinct topic-accurate answers (`distinctRealAI=true`) |
| `POST` | `/api/goals/intelligence/clarify` | student | `WORKING` | Input 1 ("Rust systems programming") vs Input 2 ("UI/UX portfolio interviews"): both `HTTP 200`, distinct `refinedGoals` arrays (`distinctRealAI=true`) |
| `POST` | `/api/lesson/generate` | student | `WORKING` | Input 1 ("TCP Three-Way Handshake") vs Input 2 ("Photosynthesis Light Reactions"): both `HTTP 200`, distinct lesson titles & scenes (`distinctRealAI=true`) |
| `POST` | `/api/roadmap/generate` | student | `WORKING` | Goal A ("Quantum Computing & Qubit Circuits", `15.1s`) vs Goal B ("Artisan Sourdough & French Pastry Baking", `18.7s`): both `HTTP 200`, `source: "ai"`, `fallback: false`, completely distinct stages (`Linear Algebra / Qiskit` vs `Bread & Pastry Science / Starter Cultivation`) and 28 domain-specific daily tasks each. On AI rate-limit/outage, returns `429`/`503` `{ success: false, code, retryable: true }` with `0` fallback records written and renders `<ErrorState>` in `Roadmap.jsx`. |

### 2.5 Intentionally Skipped (`NOT TESTED`)
| Method | Path | Role | Status | Reason |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/send-otp` | public | `NOT TESTED` | Skipped per audit rules (sends real email via Resend) |
| `POST` | `/api/auth/phone/send-otp` | public | `NOT TESTED` | Skipped per audit rules (sends real SMS via Twilio) |
| `POST` | `/api/payment/checkout` | authenticated | `NOT TESTED` | Skipped per audit rules (creates live Stripe session) |
| `POST` | `/api/payment/webhook` | public | `NOT TESTED` | Skipped per audit rules (requires live Stripe signature) |

---

## 3. Frontend Route Audit Table

> **Note:** Vite dev server (`http://localhost:5173`) and production Vite build (`npm run lint` + `npm run build`) pass with `0` errors. Visual in-browser checks remain noted where Chrome remote debugging was unavailable, while all API contracts, route guards, and authenticated downloads are verified against the live backend.

| Path | Component | Guard / Role | Primary APIs Used | Status | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/` | `Landing` | Public | None | `NOT TESTED` | Vite serves `200`; Chrome DevTools unavailable for visual check |
| `/student/login`, `/institution/login`, `/company/login`, `/admin/login` | Portal `Login` pages | `AuthOutlet` (Public) | `POST /api/auth/login` | `NOT TESTED` | Backend login API `WORKING` (200); browser visual check not run |
| `/student/signup`, `/institution/signup`, `/company/signup` | Portal `Signup` pages | `AuthOutlet` (Public) | `POST /api/auth/signup` | `NOT TESTED` | Skipped write/email signup + Chrome DevTools unavailable |
| `/discover`, `/discover/:id` | `DiscoveryPage`, `PromotionDetail` | Public | `GET /api/discovery/feed` | `NOT TESTED` | Backend API `WORKING` (200); browser visual check not run |
| `/institutions`, `/institutions/:slug`, `/institutions/compare` | `Directory`, `PublicProfile`, `Compare` | Public | `GET /api/institution/public/*` | `NOT TESTED` | Backend APIs `WORKING` (200); browser visual check not run |
| `/companies`, `/companies/:slug`, `/companies/jobs/:jobId`, `/companies/internships/:internshipId` | `Directory`, `PublicProfile`, `JobDetail`, `InternshipDetail` | Public | `GET /api/company/public/*` | `NOT TESTED` | Backend APIs `WORKING` (200); browser visual check not run |
| `/search` | `SearchPage` | Public | `GET /api/search`, `/api/search/unified` | `NOT TESTED` | Backend APIs `WORKING` (200); browser visual check not run |
| `/library`, `/library/books/:id`, `/library/read/:id`, `/library/collections/:id` | `LibraryHome`, `BookDetail`, `PdfReader`, `CollectionDetail` | Public / Auth for PDF | `GET /api/library/*`, `/api/library/books/:id/pdf` | `NOT TESTED` | All 8 demo PDFs return `200 application/pdf`; browser visual check not run |
| `/student/dashboard` | `Dashboard` | `PrivateRoute` (`student`) | `GET /api/dashboard/student`, `/api/intelligence/insights`, `/api/mentor/conversations` | `NOT TESTED` | All 3 backend APIs `WORKING` (200) |
| `/student/goals` | `Goals` | `PrivateRoute` (`student`) | `GET/POST/DELETE /api/goals`, `/api/goals/analytics` | `NOT TESTED` | Backend CRUD + `requireRole('student')` `WORKING` (`inst=403`) |
| `/student/roadmap` | `Roadmap` | `PrivateRoute` (`student`) | `GET /api/roadmap`, `POST /api/roadmap/generate` | `NOT TESTED` | Backend + two-goal live AI generation + `<ErrorState>` handling `WORKING` |
| `/student/tasks` | `Tasks` | `PrivateRoute` (`student`) | `GET /api/tasks`, `/api/tasks/analytics` | `NOT TESTED` | Backend + `requireRole('student')` `WORKING` (`inst=403`) |
| `/student/mentor` | `Mentor` | `PrivateRoute` (`student`) | `GET /api/mentor/conversations`, `POST /api/mentor/chat` | `NOT TESTED` | Backend + live Gemini AI `WORKING` (200) |
| `/student/learn` | `Learn` | `PrivateRoute` (`student`) | `GET /api/lesson/suggestions`, `POST /api/lesson/generate` | `NOT TESTED` | Backend + live Gemini AI + `requireRole('student')` `WORKING` |
| `/student/planner`, `/student/focus` | `StudyPlanner`, `FocusMode` | `PrivateRoute` (`student`) | `GET /api/planner/today` | `NOT TESTED` | Backend + `requireRole('student')` `WORKING` |
| `/student/daily-life`, `/student/personal-ai`, `/student/intelligence` | `DailyLife`, `PersonalOperating`, `IntelligenceHome` | `PrivateRoute` (`student`) | `GET /api/intelligence/*` | `NOT TESTED` | All backend APIs + `requireStudent` `WORKING` |
| `/student/agent`, `/student/workflows`, `/student/memory`, `/student/command-center`, `/student/knowledge` | AI OS workspace pages | `PrivateRoute` (`student`) | `GET /api/agent/*`, `/api/memory` | `NOT TESTED` | Backend APIs + `requireRole('student')` `WORKING` |
| `/student/academics`, `/student/academics/subjects/:id` | `AcademicsHome`, `SubjectWorkspace` | `PrivateRoute` (`student`) | `GET /api/academics/overview` | `NOT TESTED` | Backend API + `requireStudent` `WORKING` |
| `/student/research`, `/student/research/:id` | `ResearchHome`, `ResearchWorkspace` | `PrivateRoute` (`student`) | `researchWorkspaceApi` (`/api/research/workspace/*`) | `WORKING` *(API & Build Verified)* | **Corrected:** UI uses `researchWorkspaceApi` (`200/201`); dead `researchApi` removed; CSV export fixed via authenticated `Blob` download (`200 text/csv`) |
| `/student/community` | `Community` | `PrivateRoute` (`student`) | `GET /api/community/feed`, `/groups`, `POST /api/community` | `WORKING` *(API Verified)* | Feed `200`, groups `200`, `CreatePostPanel.jsx` exact payload `POST /api/community` `201` |
| `/student/reports` | `Reports` | `PrivateRoute` (`student`) | `/api/report`, `researchWorkspaceApi` | `WORKING` *(API & Build Verified)* | `/api/report` `200` + Research CSV export fixed to use authenticated `Blob` download |
| `/student/profile`, `/student/settings`, `/student/career/*`, `/student/resume`, `/student/books`, `/student/certificates`, `/student/analytics` | Remaining student pages | `PrivateRoute` (`student`) | `/api/profile`, `/api/career/*` | `NOT TESTED` | Core backend APIs `WORKING` (200) |
| `/notifications` | `NotificationsPage` | `PrivateRoute` (`['student', 'institution', 'company', 'admin']`) | `GET /api/notifications` | `WORKING` *(Guard & Build Verified)* | **Fixed:** Wrapped in `PrivateRoute` in `AppRouter.jsx`; redirects logged-out visitors to `/${selectedPortal}/login` |
| `/institution/*` (19 pages) | `InstitutionRoutes` | `PrivateRoute` (`institution`) | `GET /api/institution/*` | `NOT TESTED` | Backend APIs `WORKING` (200 + 403 on wrong role) |
| `/company/*` (19 pages) | `CompanyRoutes` | `PrivateRoute` (`company`) | `GET /api/company/*` | `NOT TESTED` | Backend APIs `WORKING` (200 + 403 on wrong role) |
| `/admin` | `AdminDashboard` | `PrivateRoute` (`admin`) | `GET /api/admin/*` | `NOT TESTED` | Backend properly enforces `401`/`403`; no seeded admin user |

---

## 4. Remediation Log & Remaining Non-Blocking Hygiene Items

### 4.1 `[CORRECTED & RESOLVED]` — Student Research Dead Code & CSV Export Auth
- **Correction:** `/student/research` and `/student/research/:id` were never calling `researchApi`; they import `researchService` (`client/src/shared/services/researchService.js`), which wraps `researchWorkspaceApi` (`/api/research/workspace/*`).
- **Changes Applied:**
  - Removed the dead 14-method `researchApi` export from `client/src/shared/services/api.js`.
  - Audited all `client/src` files for plain `href`, `src`, or `window.open` calls to authenticated `/api` endpoints; found two (`ResearchWorkspace.jsx` and `Reports.jsx`) and replaced both with `researchService.downloadReportCsv` (`Blob` download with Bearer token, `.csv` filename slug, and visible error state).

### 4.2 `[RESOLVED]` — Student Role Guards Across All Student Routers
- **Changes Applied:** Added `requireRole('student')` to `server/routes/goals.js`, `tasks.js`, `roadmap.js`, `planner.js`, `lesson.js`, `report.js`, `research.js`, `researchWorkspace.js`, `agentOrchestration.js`, and 3 `/brain/*` routes in `intelligence.js`. Verified `student=200`, `institution=403`, `company=403`, `noToken=401` across all 15 student endpoints.

### 4.3 `[RESOLVED]` — Roadmap & Daily Task AI Generation Reliability
- **Changes Applied:** Updated `server/services/aiRoadmapService.js` (`maxTokens: 3500`) and `server/services/aiTaskService.js` (14-day schedule in 2 sequential 7-day chunks, `40-80` word task descriptions, `maxTokens: 3500`). Verified distinct AI roadmaps and 28 daily tasks on two unrelated goals (`Quantum Computing` vs `Artisan Sourdough`), plus clean `ErrorState` handling (no silent fallback) on rate-limit/provider errors.

### 4.4 `[VERIFIED]` — Community Post Creation Payload
- **Verification:** Confirmed `CreatePostPanel.jsx` sends `{ content, postType, visibility, topics, skills, media }`, which succeeds with `HTTP 201` on `POST /api/community`. No code change required.

### 4.5 `[RESOLVED]` — `/notifications` Route Guard for Logged-In Roles
- **Changes Applied:** Wrapped `/notifications` in `<PrivateRoute roles={PORTALS}>` in `client/src/AppRouter.jsx` and updated `PrivateRoute` to resolve `module || getSelectedPortal('student') || 'student'` when redirecting unauthenticated users to login.

### 4.6 Remaining Low-Priority Hygiene / Production Hardening
- **15 Unmounted Route Files (`Low`):** `server/routes/` still retains 15 unmounted route files (preserved intentionally per non-deletion constraint).
- **Vercel Security Headers (`Low`):** Consider mirroring `Content-Security-Policy` and `Strict-Transport-Security` from `client/netlify.toml` into `client/vercel.json` prior to production cutover, and verify `VITE_API_URL` (Vercel) and `CLIENT_URL` (Render) match production URLs.
