# DreamWave — Project Status

**Last Updated:** 2026-12-29  
**Active App Folder:** `-DREAM-WAVE/client/` (React + Vite SPA) and `-DREAM-WAVE/server/` (Node/Express + Mongoose API)  
**Active Demo Database:** `dreamwave_demo` (MongoDB Atlas)  
**Git State:**
- **Outer repo (`AA-Dream-Wave-2/`):** Branch `Charan-gurajapu`, pushed to GitHub (`origin`), including commit `95a7330` (*Fix institution students route, update app, remove unused route files*) and follow-up `543d21d`. **Not merged into `main`.**
- **Inner repo (`-DREAM-WAVE/`):** Separate local Git repository on branch `chore/cleanup-unused-routes` (latest commit `7cff27d`) with **no remote** configured.

---

## 1. Overview & Tech Stack

DreamWave is a multi-portal learning, career, and campus platform with four portals (**Student**, **Institution**, **Company**, **Admin**), public directories, a PDF digital library, and Gemini + Groq AI features.

| Layer | Active Stack | Notes |
| :--- | :--- | :--- |
| **Frontend (`-DREAM-WAVE/client/`)** | React 18, Vite 5, React Router 6, Tailwind CSS 3, Framer Motion, Axios, `pdfjs-dist`, `@react-pdf/renderer` | 4-theme Stitch design system (`delulu-daylight`, `barely-working`, `green-flag-energy`, `midnight-intelligence`) on the Student portal; fixed themes on Institution/Company/Admin/Public. |
| **Backend (`-DREAM-WAVE/server/`)** | Node.js 20, Express 4, Mongoose 7, Socket.IO 4, JWT + rotating HttpOnly refresh cookies, `bcryptjs`, `express-rate-limit`, `helmet`, `multer`, `pdfkit` | 74 mounted routers (`1,352` endpoints; 15 unmounted legacy route files removed). |
| **Database** | MongoDB Atlas (`dreamwave_demo` seeded via `npm run seed:demo`) | Automated server tests run isolated against `mongodb-memory-server`. |
| **AI Providers** | **Primary:** Google Gemini (`gemini-flash-lite-latest`) · **Fallback:** Groq (`openai/gpt-oss-120b`, `reasoning_effort: 'low'`) via `openai` SDK | OpenAI (`api.openai.com`) removed from active code; automatic single fallback on `429`/`503`/timeout and retry on `json_validate_failed`. |
| **External Services** | Resend (email OTP — currently sandbox sender), Twilio Verify (SMS OTP, not live-tested), Stripe (backend V1 only, no UI) | Do not trigger live email/SMS/Stripe during demos. |
| **Parallel `web/` Folder (`-DREAM-WAVE/web/`)** | `dreamwave-web` — Next.js `15.1.7`, React 19, TypeScript, TanStack Query, shadcn/ui, `socket.io-client` | Separate "Dream Wave Enterprise Frontend" scaffold; **not** part of the active `client/` + `server/` runtime. |

---

## 2. Status by Portal

| Portal | Backend API Status | Browser UI Status | Notes |
| :--- | :---: | :---: | :--- |
| **Student** | **WORKING** (Core + AI) | **NOT TESTED** *(in browser)* | Auth, Dashboard, Goals (incl. `DELETE`), Roadmap + Tasks AI, Mentor AI, Learn AI, Planner/Focus, Profile + Avatar uploads, Research Workspace + CSV export, Community (`POST`/`DELETE`), Career/Resume/Applications, and Digital Library PDFs all verified via API. Student-only routers enforce `requireRole('student')` (`403` for other roles). |
| **Institution** | **WORKING** (Core CRUD) | **NOT TESTED** *(in browser)* | Dashboard, Courses, Departments, Analytics, Placements, Research, and **Students** CRUD all verified via API (`institutionStudents.js` route-shadowing bug fixed). 12 parallel enterprise/Lasya sub-routers remain backend-only (`0` UI callers). |
| **Company** | **WORKING** (Core CRUD) | **NOT TESTED** *(in browser)* | Dashboard, Jobs, Internships, Applications, and Analytics verified via API (`200`, `403` for wrong role). Parallel `/api/recruitment` ATS remains backend-only. |
| **Admin** | **PARTIAL** (RBAC verified; no seeded admin) | **NOT TESTED** *(in browser)* | `/api/admin/*` properly enforces `401` (no token) and `403` (non-admin). **Read-only check confirmed `0` admin accounts exist in `dreamwave_demo`.** |
| **Public / Shared** | **WORKING** | **NOT TESTED** *(in browser)* | `/health`, `/api/health`, `/ready`, `/api/search` (anonymous `200`), `/api/discovery/feed`, `/api/{institution,company}/public/*`, `/api/library/*` (all 8 seeded demo PDFs return `200 application/pdf`), and `/notifications` (now wrapped in `PrivateRoute` for all 4 roles). |

---

## 3. Recent Changes

- **Institution -> Students route-shadowing fixed:** `server/routes/institutionStudents.js` was mounted at `/api/institution/students` ahead of `server/routes/institution.js`, breaking list shape and student creation. Moved it to `/api/institution/enterprise/students` in `server/server.js`. Verified `GET` (`200` `{ items }`), `POST` (`201` `{ item }`), `PUT` (`200`), and `DELETE` (`200`) on `dreamwave_demo` (test records deleted).
- **Institution Placements & Research verified:** Confirmed `institutionPlacements.js` and `institutionResearch.js` do **not** shadow `institution.js`; full API CRUD (`GET`/`POST`/`PUT`/`DELETE`) works on `dreamwave_demo` with no code changes needed.
- **Phase 1 route cleanup (15 unmounted route files removed):** After scanning 2,068 files across `client/`, `web/`, `server/`, tests, scripts, and configs (`0` references found), removed: `billing.js`, `collab.js`, `documents.js`, `graph.js`, `habits.js`, `jobs.js`, `learning.js`, `lms.js`, `media.js`, `ops.js`, `orgs.js`, `personalization.js`, `productivity.js`, `resume.js`, `settings.js`.
- **Earlier demo-readiness fixes now included on `Charan-gurajapu`:**
  - Gemini primary + Groq fallback AI layer (with retry on Groq `json_validate_failed`, `503 AI_UNAVAILABLE` on exhaustion, and `reasoning_effort: 'low'` for `gpt-oss` models).
  - Student `requireRole('student')` guards added across 10 student routers (all 15 student endpoints verified `student=200`, `inst=403`, `comp=403`, `noToken=401`).
  - Removed dead `researchApi` export; fixed authenticated CSV blob export in `ResearchWorkspace.jsx` and `Reports.jsx`.
  - Wrapped `/notifications` in `PrivateRoute` for all logged-in roles.
  - Seeded `dreamwave_demo` with demo accounts, institutions, companies, jobs, internships, and 8 locally stored sample PDFs; fixed PDF reader offline assets, dark-theme tokens on Student pages, top-bar profile avatar sync, and `ProgressRing` widget.

---

## 4. Verification Summary

### API & Automated Tests (Verified)
- **Health endpoint:** `GET /api/health` -> `HTTP 200` (`{"success":true,"status":"ok","mongo":"up","version":"1.0.0"}`).
- **Selected in-memory server tests (`mongodb-memory-server`, post-Phase 1):** **`53 / 53` passed (`0` failed)** across `authHardening`, `sessionSecurity`, `goalsRoadmap`, `tasksProductivity`, `mentor`, `community`, `studentProfile`, `careerHub`, `libraryIntelligence`, and `planner`.
- **Full sequential server suite (`--test-concurrency=1 --test-force-exit`):** `303` pass, `41` fail, `86` cancelled — **`0` regressions** vs prior `HEAD` commit (all failures are pre-existing legacy `ResearchProject` schema drift, status-code expectation drift, and `server.js` port-5001 listen conflicts).
- **Live API CRUD & AI checks on `dreamwave_demo`:** Institution Students/Placements/Research CRUD, Student Goals/Tasks/Community CRUD, Research CSV export (`200 text/csv`), all 8 Library PDFs (`200 application/pdf`), anonymous `/api/search`, Mentor AI, Goal Clarify AI, Lesson AI, and Roadmap + 28 Daily Tasks AI (with verified `0` partial records and unchanged credits on failure).

### Client Build & Lint (Verified)
- `cd .\-DREAM-WAVE\client; npm run lint` -> **PASS** (`0` errors).
- `cd .\-DREAM-WAVE\client; npm run build` -> **PASS** (`822` modules transformed, built cleanly).

### Browser UI Testing (`NOT TESTED`)
- **All live browser UI click-through checks are `NOT TESTED`** for the current build — Chrome remote debugging (`DevToolsActivePort`) was unavailable during verification. Visual rendering, console errors, and interactive clicks across Student, Institution, Company, and Admin screens still need a manual browser pass before the demo.

---

## 5. Known Issues & Pending Items

- **No Admin account in `dreamwave_demo`:** Re-verified read-only (`ADMIN_COUNT = 0`). Needs explicit approval to seed a demo admin user before demoing `/admin`.
- **Groq free-tier TPM limit (`8,000 TPM`):** When Gemini returns transient `503`s on two roadmaps generated back-to-back with zero wait, Groq fallback can hit `429 RATE_LIMITED` on the second roadmap's final chunk (handled cleanly with retryable `429` and zero partial data).
- **Tracked secret hygiene (inner repo history):** `-DREAM-WAVE/server/.env.real` was committed in inner-repo commit `2599f03` (`.gitignore` now ignores `.env.*` / `.env.real` in both repos, but credentials should be rotated and untracked from the inner repo).
- **Phase 2 unused endpoints & duplicate modules still pending:** 9 unreferenced endpoints inside active routers, quarantined `server/src/mj/`, legacy `/api/books` and `/api/research`, ~35 backend-only enterprise/verify-script routers, and overlapping Student AI Hub pages (`Dashboard`, `DailyLife`, `PersonalOperating`, `CommandCenter`, `IntelligenceHome`).
- **Branch merge pending:** `Charan-gurajapu` has not been merged into `main`.

---

## 6. Post-Demo Cleanup Plan

*(Do **NOT** execute these before the hackathon demo; see `ROUTE_USAGE_AUDIT.md` and `DUPLICATION_AUDIT.md` for full details.)*

1. **Phase 2 — Unused endpoints in active routers:** Confirm OTP verification flow, then remove confirmed-unused endpoints (`aaid-login`, `verify-email-otp`, `verify-mobile-otp`, `server/routes/ai.js`, `/intelligence/brain/metrics`, `/report/analytics`, `/planner/adapt/suggest`, `/profile/certificate`).
2. **Phase 3 — Backend-only mounted routers:** Review and decide keep vs archive for `/api/mj` (`server/src/mj/`, 156 files), legacy `/api/books`, legacy `/api/research`, and the ~35 enterprise/verify-script routers.
3. **Frontend & shared deduplication:** Merge the 4 `SeoHead`/`LibrarySeo` components, alias `institutionService`/`companyService` to `shared/services/api.js`, point `AnalyticsPage.jsx` to `researchService.list()`, and consolidate the 4 overlapping Student AI Hub pages.
4. **Deployment hardening:** Verify `VITE_API_URL` (Vercel) and `CLIENT_URL` / `AUTH_CHALLENGE_SECRET` / AI keys (Render), add CSP/HSTS headers to `client/vercel.json`, and untrack `server/.env.real` in the inner repo.

---

## 7. How to Run Locally

1. **Configure environment:** Ensure `-DREAM-WAVE/server/.env` has `MONGODB_URL` (pointing to `dreamwave_demo`), `JWT_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GROQ_API_KEY`, `GROQ_MODEL`, `AI_PROVIDER_PRIMARY=gemini`, and `AI_PROVIDER_FALLBACK=groq` (see `-DREAM-WAVE/server/.env.example`).
2. **Seed demo data (optional, idempotent):**
   ```powershell
   cd .\-DREAM-WAVE\server
   npm run seed:demo
   ```
3. **Start backend API (`http://localhost:5001`):**
   ```powershell
   cd .\-DREAM-WAVE\server
   npm start
   ```
4. **Start frontend Vite dev server (`http://localhost:5173`):**
   ```powershell
   cd .\-DREAM-WAVE\client
   npm run dev
   ```
5. **Run isolated in-memory server tests (uses `mongodb-memory-server`, not Atlas):**
   ```powershell
   cd .\-DREAM-WAVE\server
   node --require ./tests/mongoSetup.js --test --test-concurrency=1 tests/authHardening.test.js tests/goalsRoadmap.test.js tests/community.test.js tests/studentProfile.test.js
   ```
