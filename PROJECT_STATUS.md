# DreamWave — Project Status Audit Report

**Audit Date:** 2026-12-11  
**Audit Mode:** Strictly Read-Only (No code modified, refactored, fixed, or installed)  
**Active Codebase Audited:** `-DREAM-WAVE/client/` (React + Vite SPA) & `-DREAM-WAVE/server/` (Node/Express + Mongoose API)  
**Note on Parallel Trees:** `-DREAM-WAVE/web/` (Next.js) and `-DREAM-WAVE/dream-wave-ai/` (quarantined archive) exist in the repo but are not part of the active client+server runtime.

**Status Labels Used:**
- `WORKING` — Frontend, backend, and DB are connected and verified end-to-end
- `PARTIAL` — Some layers exist, but the flow is incomplete, split, or buggy
- `UI ONLY` — Screen exists with dummy/hardcoded data and no real backend
- `BACKEND ONLY` — Mounted API & DB logic exist, but no UI in `client/src/` calls it
- `NOT STARTED` — Nothing implemented
- `BROKEN` — Implemented, but crashes or fails at runtime
- `UNVERIFIED` — Could not be verified live (reason stated)

---

## 1. OVERALL SUMMARY

| Layer | Estimated Completion | Evidence Basis |
|---|---:|---|
| **Frontend (`client/`)** | **72%** | Vite production build passes (`819` modules, `6.0s`), ~100 routes exist, but ESLint fails (`35` errors, `2` warnings), `BookDetail.jsx` crashes on mount, `Dashboard.jsx` has broken icons/widgets, `StudentLayout` has a continuous notification re-render loop, and 3 portals ignore the Stitch theme system. |
| **Backend (`server/`)** | **68%** | Massive codebase (`73` mounted route groups / `1,394` live endpoints; `300/354` automated tests pass), but two merged codebases caused severe collisions (`/api/search` 401 shadow, `/api/community` crash, `/api/adaptive` & `/api/learning` crashes, `DELETE /api/goals/:id` crash, `POST /api/report/generate` crash), `16` route files are unmounted, and ~45 mounted groups are `BACKEND ONLY`. |
| **Database (MongoDB / Mongoose)** | **70%** | MongoDB Atlas connects cleanly (`ac-enuxpau-shard-00-00.fh06ya6.mongodb.net`, `/ready` = `200`). `222` model files (`225` models) exist with good core indexes, but `17` files (`19` models) are unreachable, `25` are effectively read-only, core entities are duplicated (`Company` vs `CompanyProfile`, `Book` vs `LibraryBook`), and almost no seed data exists. |
| **AI Integration** | **42%** | Single-provider **Google Gemini only** (`gemini-flash-latest` via OpenAI SDK) — **Groq is NOT PRESENT** and no multi-provider fallback exists. Live `npm run verify` Gemini probe hung `>95s`. Streaming is 100% broken, `clarifyGoal` always returns `[]`, silent fallbacks steal credits, and the entire V3/V4 "AI Brain / Personal OS / Agents / Workflows / Memory" stack (~10,000+ lines) makes **zero** LLM calls (100% deterministic rules). |
| **Deployment Readiness** | **45%** | `render.yaml`, `client/vercel.json`, `client/netlify.toml`, and `.github/workflows/ci.yml` exist, but deploying as-is **will crash on Render boot** (`render.yaml` specifies `OPENAI_API_KEY` instead of fatal `GEMINI_API_KEY`), Vercel is blocked by CORS, Netlify CSP blocks the theme boot script, Render persistent disk misses library/community uploads, and unmasked credentials exist in tracked markdown files. |

### 5-Line Plain-Language Summary
DreamWave has an impressively broad codebase spanning four portals (Student, Institution, Company, Admin), public directories, a PDF digital library, career/resume tools, and dozens of AI/analytics modules, with a live Express server and MongoDB Atlas cluster already running locally. However, the project is suffering from **multi-branch merge drift**: two overlapping backend architectures were combined into `server/`, breaking live features like Community posts, Global Search, Goal deletion, and Adaptive Learning, while leaving ~45 mounted API modules completely unwired to the UI. On the AI side, only Google Gemini is wired (no Groq or provider fallback), live Gemini calls hung during verification, and the flagship V3/V4 "AI Agents / Brain / Workflows" screens are entirely rule-based rather than LLM-driven. The frontend builds cleanly into a production bundle, yet high-visibility screens (`Dashboard`, `Mentor`, `BookDetail`, `FocusMode`) have concrete UI/runtime bugs and ESLint fails with 35 errors. Before a hackathon demo or production launch, 1–2 days of focused bug-fixing and config alignment are required to make core demo flows rock-solid and deployable.

---

## 2. ENVIRONMENT AND SERVICES HEALTH

### 2.1 Build, Lint, Server Startup & Automated Tests Results

| Check | Command | Exit / Result | Details |
|---|---|---|---|
| **Client Production Build** | `cd -DREAM-WAVE\client; npm run build` | **PASS** (`exit 0`, `6.00s`) | `819` modules transformed. Warning: `react-pdf.browser-*.js` (`879.42 kB` / `306.63 kB` gzip) exceeds `700 kB` `chunkSizeWarningLimit`. `pdf.worker.min-*.mjs` is `1,244.25 kB`. |
| **Client ESLint** | `cd -DREAM-WAVE\client; npm run lint` | **FAIL** (`exit 1`) | **37 problems (`35` errors, `2` warnings)**: 25 unused imports/variables in `Dashboard.jsx` alone; unused `React`/`AnimatedStat`/`Link`/`Button`/`AnimatePresence` in `Login.jsx` (student/company/inst), `Signup.jsx`, `Landing.jsx`, `Mentor.jsx`, `Settings.jsx`, `AnalyticsPage.jsx`; 2 `react-hooks/exhaustive-deps` warnings in `AgentWorkspace.jsx` & `Tasks.jsx`. |
| **Live Server Health** | `GET http://127.0.0.1:5001/api/health`, `/health`, `/ready` | **UP** (`HTTP 200`) | Server is already running on port `5001`. `/api/health` returned `{"success":true,"status":"ok","mongo":"up","version":"1.0.0"}`. Public probes: `/api/discovery/home` (`200`), `/api/institution/public` (`200`), `/api/company/public` (`200`), `/api/library/home` (`200`), **`/api/search?q=test` (`401 Unauthorized` — confirmed shadowing bug)**. |
| **Server Credential Verify** | `cd -DREAM-WAVE\server; npm run verify` (`scripts/verify-connection.js`) | **PARTIAL / HUNG** (cancelled at `95s`) | MongoDB Atlas **connected cleanly** (`ac-enuxpau-shard-00-00.fh06ya6.mongodb.net`). Gemini client initialized (`gemini-flash-latest` via `generativelanguage.googleapis.com/v1beta/openai/`), then **hung with no response for >95 seconds** (likely 429/quota retry loop or network stall amplified by OpenAI SDK `maxRetries: 2`). |
| **Server Automated Tests** | `cd -DREAM-WAVE\server; npm test` | **FAIL** (`exit 1`, `78.8s`) | **354 tests / 40 suites -> 300 PASS, 54 FAIL.** Failure root causes: **(1)** 10 full-server suites (`ai.quality`, `api.consistency`, `db.integrity`, `lms.enterprise`, `performance.bench`, `production.release`, `rc.acceptance`, `scalability.reliability`, `security.hardening`, `smoke`) crashed with `EADDRINUSE 0.0.0.0:5001` + double `mongoose.connect` because port 5001 is already running; **(2)** 5 `community` tests failed with `TypeError: communityService.text is not a function` & `Post` schema drift; **(3)** `v3Research`, `v3ResearchIntelligence`, `v4PersonalKnowledgeIntelligence`, `v3Academic`, `v3Intelligence`, `v3LearningIntelligence`, `v3CoreAi` failed on `ResearchProject` (`user` required / `DRAFT`/`ACTIVE` enum invalid) and `CareerProfile` (`userId` required) schema drift. |
| **Other `verify:*` Scripts** | `server/package.json` (`verify:partnerships`, etc. — 39 scripts) | **SKIPPED (NOT READ-ONLY)** | Inspection of `server/scripts/verify-*.js` confirmed **38 of 39 scripts write directly to live `MONGODB_URL`** (8 without any cleanup). Intentionally skipped to keep this audit strictly read-only. |

### 2.2 External Services Health Matrix

| Service | Status | Evidence & Configuration Notes |
|---|---|---|
| **MongoDB Atlas** | `WORKING` | Verified live via `/api/health` (`mongo: up`), `/ready` (`200`), and `verify-connection.js` (`ac-enuxpau-shard-00-00.fh06ya6.mongodb.net`). |
| **JWT & Session Auth** | `WORKING` (with bypass caveat) | HS256 access tokens (`15m`) + rotating SHA-256 refresh tokens in `RefreshToken` collection (`dw_refresh` HttpOnly cookie) with replay detection. Caveat: `signup`/`login`/`portalInit` auto-mark `emailVerified: true` (skipping OTP verification). |
| **Gemini API** | `BROKEN` / `UNVERIFIED` (live response) | `GEMINI_API_KEY` & `GEMINI_MODEL` are set in `server/.env`, and client initializes `gemini-flash-latest`. However, live probe (`npm run verify`) hung for `>95s` without returning a completion. |
| **Groq API** | `NOT STARTED` | **NOT PRESENT** anywhere in `server/` or `client/`. No primary/fallback LLM provider switching exists in the canonical runtime. |
| **OpenAI API** | `NOT STARTED` (canonical) / `PARTIAL` (quarantined) | `OPENAI_API_KEY` is set in `server/.env` but **unused** by canonical `server/` (`utils/openaiClient.js` routes to Gemini). Only quarantined `src/mj/ai/providers/OpenAIProvider.js` (imported by `knowledgeDiscoveryService.js` for embeddings) reads `MJ_OPENAI_API_KEY` (not set in `server/.env`). |
| **Email (Resend / Nodemailer)** | `PARTIAL` (Sandbox Only) | `RESEND_API_KEY` & `EMAIL_FROM` are set in `server/.env`, but startup logs warn: **`EMAIL_FROM` uses Resend testing sender `onboarding@resend.dev`** (OTP emails only deliver to the Resend account owner until a custom domain is verified). `emailNotificationService.js` is a stub; `nodemailer` (`utils/sendEmail.js`) is only imported by unmounted routes. |
| **SMS OTP (Twilio Verify)** | `UNVERIFIED` (Configured) | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID` are set in `server/.env`, and `tests/twilioAuth.endpoints.test.js` passes (mocked). Live SMS send not executed to avoid side effects/charges. |
| **Payments (Stripe)** | `PARTIAL` / `BACKEND ONLY` | `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` are **missing** from `server/.env`. Mounted `/api/payment` is V1-only (hardcodes `$9.99/mo`, never handles cancellation); full V2 `/api/billing` is unmounted; `client/` has 0 payment UI. |
| **Socket.IO (Real-time)** | `BACKEND ONLY` | Mounted in `server.js`, emits notifications/events, but `client/package.json` does **not** install `socket.io-client` and `client/src/` has 0 socket connections. |
| **Firebase** | `UNVERIFIED` / `PARTIAL` | All 7 `VITE_FIREBASE_*` keys are set in `client/.env.local` (`client/src/shared/firebase/config.js`), but `server/package.json`'s `firebase` & `firebase-admin` have **0 server imports**. |
| **File Storage** | `PARTIAL` (Local Disk Only) | Files saved to local disk (`uploads/student-profiles`, `uploads/community-media`, `uploads/library`, `uploads/`). No S3/Cloudinary/R2 integration; `routes/assets.js` is unmounted (`404` on `/api/assets/:filename`). |

### 2.3 Environment Variables Audit (NAMES ONLY — Never Values)

- **Present & SET in `-DREAM-WAVE/server/.env` (20 vars):** `JWT_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRE`, `JWT_REFRESH_EXPIRE`, `JWT_EXPIRE`, `CLIENT_URL`, `EXTRA_CORS_ORIGINS`, `ADMIN_EMAIL`, `NODE_ENV`, `PORT`, `MONGODB_URL`, `MONGODB_URI`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `RESEND_API_KEY`, `EMAIL_FROM`, `TWILIO_VERIFY_SERVICE_SID`.
- **Present & SET in `-DREAM-WAVE/client/.env.local` (7 vars):** `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID`.
- **Required by Active Prod Runtime (`server/server.js` + `utils/validateEnv.js`), Missing from `server/.env`:**
  - `AUTH_CHALLENGE_SECRET` (**FATAL in production** if missing or `<32` chars; falls back to `JWT_SECRET` in dev)
  - `TRUST_PROXY` (needed behind Render/proxy for accurate rate-limiting & IP logging)
  - `COOKIE_REFRESH_ONLY` (recommended `true` in prod)
  - `STUDENT_ASSET_ROOT`, `COMMUNITY_MEDIA_ROOT`, `LIBRARY_STORAGE_ROOT` (needed on Render persistent disk)
- **Optional / Feature Vars Missing from `server/.env`:** `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `MJ_API_KEY` (`/api/mj` returns 503 in prod without it), `PUBLIC_APP_URL`, `OPENAI_TIMEOUT_MS`, `GEMINI_BASE_URL`, `MJ_OPENAI_API_KEY`.
- **Unused Legacy Vars Still Present in `server/.env` (from dormant `config/env.js`):** `OPENAI_API_KEY`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRE`, `JWT_REFRESH_EXPIRE`, `JWT_EXPIRE`, `ADMIN_EMAIL` (and duplicate `MONGODB_URI` alongside `MONGODB_URL`).
- **Missing in `client/.env.local` (Required for Production Build):** `VITE_API_URL` (local dev works via Vite proxy, but production Vercel/Netlify builds break without it).

---

## 3. FEATURE-BY-FEATURE STATUS TABLE

| Feature | Portal | Status | Frontend File(s) (`client/src/...`) | API Route(s) | DB Model(s) | Notes / Problems |
|---|---|---|---|---|---|---|
| **Signup / Login / Logout** | All 4 Portals | `WORKING` (OTP bypassed) | `shared/pages/Landing.jsx`, `shared/components/auth/{PortalLoginForm,PortalSignupForm,OtpInput}.jsx`, `modules/*/pages/{Login,Signup}.jsx` | `POST /api/auth/{signup,login,logout,logout-all,portal/init,portal/complete,forgot-password,reset-password}` | `User`, `RefreshToken`, `Otp`, `PasswordReset`, `LoginHistory` | Works end-to-end; `signup`/`login`/`portalInit` auto-set `emailVerified: true` (skipping OTP). Resend uses sandbox `onboarding@resend.dev`. Admin console has no Logout button. |
| **JWT Refresh & Sessions** | All 4 Portals | `WORKING` | `shared/services/api.js`, `shared/context/AuthContext.jsx`, `shared/components/auth/DeviceSessions.jsx` | `POST /api/auth/refresh`, `GET/DELETE /api/auth/sessions*` | `RefreshToken`, `User` | Rotating single-use refresh tokens with replay-detection family revocation. Cross-origin Safari ITP risk in prod (`SameSite=None`). Netlify preview URLs fail `requireTrustedOrigin` (`403`). |
| **Role-Based Access Control (RBAC)** | All 4 Portals | `PARTIAL` | `AppRouter.jsx` (`PrivateRoute`, `AuthOutlet`) | `middleware/{roleGuard,requireRole,auth,institutionPermission,companyPermission}.js` | `User`, `InstitutionMember`, `Company` | Core portal routes enforce roles, but 3 inconsistent role-guard middlewares exist (`roleGuard` grants admin bypass; `requireRole` is strict), and ~15 mounted routers (`/api/goals`, `/api/tasks`, `/api/mj`, `/api/ai/orchestration`, `/api/agent`, etc.) lack role guards (any authenticated role can call them). |
| **Student Dashboard** | Student | `PARTIAL` | `modules/student/pages/Dashboard.jsx`, `components/dashboard/DashboardWidgets.jsx` | `GET /api/dashboard/student`, `GET /api/intelligence/insights`, `GET /api/mentor/conversations` | `User`, `StudentProfile`, `Goal`, `Task`, `Roadmap`, `LibraryProgress`, `Application`, `Notification`, `PortalEvent`, `Job`, `Internship` | Backend orchestration tests pass (`5/5`), but frontend `Dashboard.jsx` renders raw Material Symbol icon text (`"wb_sunny"`, `"flag"`), breaks `InsightGrid` props (always shows placeholder copy), has 25 ESLint unused-var errors, and `StudentLayout` triggers a continuous `useNotifications` loop. |
| **AI Mentor Chat** | Student | `PARTIAL` | `modules/student/pages/Mentor.jsx`, `hooks/useMentor.js`, `components/MessageRenderer.jsx` | `POST /api/mentor/chat`, `/api/mentor/conversations*` | `Chat`, `User`, `StudentMemory`, `Goal`, `Task`, `Roadmap` | Genuine Gemini LLM + DB context + `7/7` mentor unit tests pass. **Bugs:** live Gemini probe hung `>95s`; `useMentor.js:57,77` wipes the user's first message on new chat; ignores `?action=`/`?q=`/`?mode=` URL params; `AIOrb` gets invalid `var(--primary)ff`; no streaming; `Mentor` uses Sage/Arjuna/Grace/Nur (no "Krishna"). |
| **AI Roadmap Generator** | Student | `PARTIAL` | `modules/student/pages/Roadmap.jsx`, `RoadmapWorkspace.jsx`, `RoadmapPdf.jsx` | `GET/POST/PUT /api/roadmap*`, `POST /api/roadmap/generate` | `Roadmap`, `Goal`, `Task`, `UserProfile`, `LearningProfile` | Manual CRUD + PDF export work (`goalsRoadmap` tests pass). AI generation makes 2 heavy Gemini JSON calls (`aiRoadmapService` + `aiTaskService`) with risk of `max_tokens: 8192` truncation on 25–30 day task generation; live Gemini currently stalled. |
| **Goal Tracking & Intelligence** | Student | `PARTIAL` (Delete `BROKEN`) | `modules/student/pages/Goals.jsx`, `components/goals/GoalWorkspace.jsx` | `/api/goals/*`, `/api/goals/intelligence/*` | `Goal`, `LibraryBook`, `Roadmap`, `Task` | Create/list/update/milestones/progress/weekly review work (`goalIntelligence` tests pass). **Bugs:** `DELETE /api/goals/:id` (`goalController.js:404`) always crashes (`500`, missing `knowledgeGraphService.removeEdgesForEntity`); `clarifyGoal` typo (`refefinedGoals`) always returns `[]`. |
| **Tasks, Study Planner & Focus Mode** | Student | `WORKING` (Focus Mode `PARTIAL`) | `modules/student/pages/{Tasks,StudyPlanner,FocusMode}.jsx`, `hooks/{useTasks,usePlanner,useFocusSession}.js` | `/api/tasks/*`, `/api/planner/*` | `Task`, `ScheduleItem`, `PlannerEvent`, `PlannerPreferences`, `FocusSession` | Tasks & Planner tests pass (`tasksProductivity`, `planner`). **Focus Mode bugs:** visiting `/student/focus` from sidebar without `?task=<id>` hits dead-end empty state; `useFocusSession.js` timer freezes when backend returns non-null `elapsedSeconds`. |
| **AI Learning Studio (Lessons / Video / Quiz)** | Student | `PARTIAL` | `modules/student/pages/Learn.jsx`, `LessonVideoEngine.jsx`, `CinematicPlayer.jsx`, `VisualLearning.jsx` | `POST /api/lesson/{generate,video-script}`, `GET /api/lesson/topics` | `Goal`, `Task` (in-memory `responseCache`) | Calls Gemini JSON (no DB persistence of generated lessons; `context` omitted from cache key). Frontend bugs: `lg:grid-cols-3` has only 2 children; `QuizEngine` `true_false` highlight bug; `generateScript` swallows errors silently. |
| **Career Guidance & Hub** | Student (Career) | `PARTIAL` | `modules/career/pages/{CareerDashboard,OpportunityExplorer}.jsx`, `CareerWorkspace.jsx` | `GET/PUT /api/career/{dashboard,profile,readiness,opportunities,notifications}` | `CareerProfile`, `Job`, `Internship`, `CompanyProfile`, `Application`, `Resume`, `Bookmark` | Backend Career Hub tests pass (`6/6`). `CareerDashboard` embeds a visible `"Interview Preparation — Future AI integration"` placeholder card. Extended Lasya career APIs (`/api/career/readiness/*`, `/api/career/command-center/*`, `/api/student/career-copilot/*`) are `BACKEND ONLY`. |
| **Resume Builder & ATS** | Student (Career) | `WORKING` (ATS rules-only) | `modules/student/pages/Resume.jsx` -> `modules/career/pages/ResumeBuilder.jsx`, `ResumeWorkspace.jsx` | `/api/career/resumes*`, `POST /api/career/resumes/:id/analyze`, `GET /api/career/resumes/:id/pdf` | `Resume`, `StudentProfile` | Full CRUD, 3 templates, 900ms autosave, server PDF export, public share token (`careerHub` tests pass). ATS is deterministic keyword matching (`engine: 'rules-v1'`), no generative AI writing yet. Duplicate `routes/resume.js` is unmounted. |
| **Application Tracker** | Student (Career) | `WORKING` | `modules/career/pages/ApplicationTracker.jsx`, `OpportunityExplorer.jsx` | `POST /api/career/opportunities/:type/:id/apply`, `GET /api/career/applications`, `POST /api/career/applications/:id/withdraw` | `Application`, `Job`, `Internship`, `Resume` | Full apply -> track 5-step pipeline -> withdraw flow verified in `careerHub.test.js` (`6/6` pass). |
| **Reference Books & Digital Library** | Public / Student / Org | `PARTIAL` (`BookDetail` `BROKEN`) | `modules/digital-library/pages/*` (6), `modules/student/pages/Books.jsx` | `/api/library/*`, `/api/books/*` | `LibraryBook`, `LibraryProgress`, `LibraryAnnotation`, `LibraryReadingSession`, `LibraryCollection`, `LibraryDocumentChunk`, `Book`, `UserBook` | Live `/api/library/home` returns `200`; `libraryIntelligence` & `libraryKnowledgeCenter` tests pass. **Bugs:** `BookDetail.jsx:62-63` crashes with `ReferenceError` (missing `LibrarySkeleton`/`LibraryState` imports); `KnowledgeTools` never renders `roadmap` output; `PdfReader` fixed `760px` width breaks mobile; `/api/books` upload/finish hits `Notification.create` `ValidationError`. |
| **Gamification (XP, Streaks, Levels, Badges)** | Student | `UI ONLY` / `PARTIAL` | `shared/components/Gamification.jsx`, `shared/components/animations/TaskCompleteEffect.jsx`, `StudentSidebar.jsx`, `StudentLayout.jsx` | `GET /api/auth/me`, `GET /api/dashboard/student`, `GET /api/adaptive/achievements` (`BROKEN`) | `User` (`level`, `credits`, `streak`), `AdaptiveProfile` (`BROKEN`), `Habit` (unmounted) | `User.level` (`1`) and `User.streak` (`0`) are **never incremented anywhere in the backend**; `User` has no `xp` or `badges` fields; `GamificationProvider` in `App.jsx` is a no-op; `/api/adaptive/achievements` crashes (`TypeError`). Only ad-hoc task/reading streak calculations exist. |
| **Academics Support** | Student | `PARTIAL` | `modules/student/pages/{AcademicsHome,SubjectWorkspace}.jsx` | `/api/academics/*` | `AcademicProfile`, `AcademicSubject`, `AcademicConcept`, `AcademicNote`, `AcademicAssignment`, `AcademicExam`, `QuestionPaper` | Core CRUD wired, but `v3Academic` test failed on graph edge sync; `SubjectWorkspace` Revision tab is a placeholder stub and syllabus/paper analysis dumps raw `<pre>{JSON.stringify(...)}</pre>`; Institution academic models (`ClassSection`, `TimetableEntry`, `AttendanceRecord`) are unmounted. |
| **Institution Portal** | Institution | `WORKING` (Core) / `PARTIAL` | `modules/institution/pages/*` (21 pages), `InstCrudPage.jsx` | `/api/institution/*`, `/api/institution/students/*` | `Institution`, `InstitutionStudent`, `Faculty`, `Department`, `Course`, `Admission`, `Placement`, `PortalEvent`, `Promotion`, `Gallery`, `Scholarship`, `Research` | Core dashboard/profile/admissions/analytics/reports/CRUD work. **Bugs:** `/api/institution/students` split-brain (`GET/POST` hit `institutionStudents.js`, `PUT/DELETE` hit `institution.js`); `getCourseInsights` permanently caches failure string; `Placements` KPIs go stale after CRUD; raw camelCase form labels & pipe-delimited inputs; Lasya sub-modules (`alumni`, `incubation`, `programs`, etc.) are `BACKEND ONLY`. |
| **Company Portal** | Company | `WORKING` (V1) / `PARTIAL` | `modules/company/pages/*` (21 pages), `CompanyCrudPage.jsx` | `/api/company/*` | `CompanyProfile`, `Job`, `Internship`, `Application`, `Interview`, `Employee`, `Department`, `CompanyProject`, `CompanyTraining`, `PortalEvent`, `Promotion`, `Gallery` | Core dashboard/jobs/internships/applications/candidates/interviews/analytics work. **Bugs:** `crudList` runs `$text` on models lacking text indexes (`CompanyProject`, `CompanyTraining`, `PortalEvent`); `Jobs`/`Internships` inline `mapRow` effect-loop risk; un-debounced search; Recruitment V2 (`/api/recruitment`) uses separate `Company`/`Recruitment*` models and is `BACKEND ONLY`. |
| **Admin Portal** | Admin | `PARTIAL` | `modules/admin/pages/{AdminLogin,AdminDashboard}.jsx` | `/api/admin/*` | `AdminLog`, `User`, `Institution`, `CompanyProfile`, `Promotion`, `Review`, `ContentReport`, `LibraryBook`, `Job`, `PlatformAnalytics` | Approvals, user suspension/role changes, reviews, reports, books, jobs, broadcast work. **Problems:** 4 tabs (`Internships`, `Courses`, `Events`, `Scholarships`) are read-only; no Logout button; broken `Panel` empty state (`!Array.isArray(children)`); no tab loading indicator; `addBook`/`sendBroadcast` lack `try/catch`. |
| **Notifications** | Auth (Shared) | `WORKING` (In-App only) | `modules/discovery/pages/NotificationsPage.jsx`, `StudentLayout.jsx`, `NotificationItem.jsx` | `/api/notifications/*` | `Notification` | In-app list/read/pin/archive/restore/delete/priority work. Real-time Socket.IO emits have **no client listener**; `emailNotificationService.js` is a stub; `PlatformNotification` (`/api/platform-notifications`) is `BACKEND ONLY`. |
| **Dark / Light Mode (Stitch 4-Theme Matrix)** | Student (only) | `PARTIAL` / `BROKEN` (cascade) | `shared/context/ThemeContext.jsx`, `shared/components/ThemeToggle.jsx`, `index.css`, `client/index.html` | `PUT /api/profile/preferences` | `StudentProfile` | 4 themes exist (`delulu-daylight`, `barely-working`, `green-flag-energy`, `midnight-intelligence`), but `.dark` in `index.css:181` overwrites both dark Stitch themes, `body` line 247 overwrites `--font-body` with unloaded `'Inter'`, and Institution/Company/Admin/Library/Discovery/Auth ignore `ThemeContext` completely. |
| **Profile & Settings** | Student / Org | `WORKING` (Student) / `PARTIAL` (Org) | `modules/student/pages/{Profile,PublicPortfolio,Settings,CertificatesPage}.jsx`, `modules/{institution,company}/pages/{Profile,Settings}.jsx` | `/api/profile/*`, `GET/PUT /api/{institution,company}/me` | `StudentProfile`, `User`, `Institution`, `CompanyProfile` | Student 10-tab profile, media uploads, AI bio assistant, public portfolio, and device sessions work (`studentProfile` tests pass). `routes/settings.js` (account deletion/contact) is **unmounted**; Settings language selector has no client i18n; Inst/Company `Settings.jsx` lacks password/session controls. |
| **Community Network** | Student | `BROKEN` | `modules/student/pages/Community.jsx`, `hooks/useCommunity.js`, `components/community/*` (8) | `/api/community/*` | `Post`, `LearningGroup`, `CollaborationRequest`, `StudentFollow`, `StudentBlock`, `CommunityFollow`, `CommunityReport` | **Confirmed broken by `npm test` (`0/5` pass):** `communityController.js` calls 6 non-existent methods (`communityService.text`, `attachAuthors`, `fetchFeed`, etc.) and writes invalid `Post` schema fields/enum values. Sidebar hidden `<1024px`. |
| **Global Search** | Public / Auth | `BROKEN` | `modules/search/pages/SearchPage.jsx`, `UnifiedSearchResults.jsx` | `GET /api/search`, `/api/search/{unified,filters}`, `DELETE /api/search/history` | `SearchIndex`, `SearchIndexEntry`, `SearchQuery` | **Confirmed `401` live on `GET /api/search?q=test`:** `server.js:307` mounts `knowledgeDiscovery.js` (`router.use(auth)`) ahead of `search.js` (`L336`), blocking anonymous search and hijacking `GET /api/search`. `searchController` also calls missing `communityService` helpers. |
| **Discovery & Public Directories** | Public | `PARTIAL` | `modules/discovery/pages/*`, `modules/{institutions,companies}/pages/*` | `/api/discovery/*`, `/api/{institution,company}/public*` | `Institution`, `CompanyProfile`, `Promotion`, `Job`, `Internship`, `Course`, `Review` | Live `/api/discovery/home`, `/api/institution/public`, `/api/company/public` all return `200`. **Bugs:** 6 public detail pages stuck on infinite loading on 404/error; 6 discovery rails have unclickable cards; `PublicProfileActions` lacks `try/catch` and has dark input contrast clash on light pages. |
| **Research Workspace & R&D Reports** | Student | `WORKING` (Workspace) / `BROKEN` (Legacy `/api/report`) | `modules/student/pages/{ResearchHome,ResearchWorkspace,Reports,ReportPdf}.jsx` | `/api/research/workspace/*` (active); `/api/report/*` & `/api/research/*` (legacy/broken) | `ResearchWorkspace`, `Report`, `ResearchProject` | Active UI uses `researchService` -> `/api/research/workspace/*` (100% deterministic, zero LLM calls) + client PDF export (`ReportPdf.jsx`). **Issues:** `Reports.jsx` leaks ~859 kB `@react-pdf/renderer` eagerly; raw `<a href="/api/...">` CSV links fail cross-origin; legacy `POST /api/report/generate` fails on `Notification.create` `ValidationError`; `ResearchProject` schema drift breaks `v3Research` & `v4PersonalKnowledge` tests. |
| **AI Brain / OS / Agents / Workflows / Memory / Knowledge** | Student | `PARTIAL` (Rule-based, 0% LLM) | `modules/student/pages/{IntelligenceHome,DailyLife,PersonalOperating,CommandCenter,AgentWorkspace,WorkflowCenter,MemoryManagement,KnowledgeCenter}.jsx` | `/api/intelligence/*`, `/api/agent/*`, `/api/memory/*` | `StudentMemory`, `MemoryAuditLog`, `AgentExecution`, `WorkflowExecution`, `IntelligenceDecision`, `IntelligenceEvent`, `KnowledgeNode`, `KnowledgeEdge` | Most V4 suites pass (`v4UnifiedBrain`, `v4SpecialistNetwork`, `v4PersonalOperatingLayer`, `v4WorkflowEngine`, `v4Memory2`, `v4ContinuousIntelligence`), **but NONE of these call an LLM** (100% deterministic rules/regex/DB). `WorkflowCenter` "Edit plan" hardcodes `"Do Task B first"`; `IntelligenceHome` duplicates `LearningDashboardPanel`; `v4PersonalKnowledge` tests fail on `ResearchProject` schema drift. |
| **Adaptive Learning & LMS** | Student / Org | `BROKEN` / `BACKEND ONLY` | **No UI** (`routes/learning.js`, `routes/lms.js` unmounted) | `/api/adaptive/*` (`BROKEN`), `/api/learning/*` (`BROKEN`) | `AdaptiveProfile`, `LearningProfile`, `LearningPlan`, `StudySession`, `Lms*` (unmounted) | `adaptiveController` calls 8 missing methods on `adaptiveLearningService`; `adaptiveLearningService` passes `userId` to `LearningProfile` which requires `user`. |
| **Payments / Billing (Stripe)** | All | `BACKEND ONLY` (`PARTIAL`) | **No UI** | `/api/payment/*` (mounted V1); `/api/billing/*` (unmounted V2) | `User`, `StripeWebhookEvent` (unused at runtime) | `STRIPE_SECRET_KEY` not configured; V1 hardcodes `$9.99/mo` and never downgrades canceled subscriptions; V2 unmounted & missing `User` fields. |
| **Ecosystem / Partnerships / Recruitment V2 / Marketplace / MJ** | Inst / Company / Student | `BACKEND ONLY` | **No UI** | `/api/{partnerships,recruitment,marketplace,operations,events,projects,personalization,ai/orchestration,mj,institution/{alumni,incubation,programs,command-center,bi,executive-intelligence}}` | `Company`, `InstitutionCompanyPartnership`, `InstitutionAlumni*` (15), `InstitutionStartup`, `Recruitment*` (6), `CampusOpportunity`, etc. | ~45 mounted route groups with zero client UI wiring. `/api/mj` voice STT/TTS are stubs and `/api/mj` lacks role guards. |

---

## 4. AI FEATURES DEEP CHECK

### 4.1 Provider Architecture & Primary/Fallback Reality
- **Single External Provider:** Canonical `server/` uses **ONLY Google Gemini** via `services/geminiService.js` + `utils/openaiClient.js` (`openai` SDK v4 pointed at `https://generativelanguage.googleapis.com/v1beta/openai/`, default model `gemini-flash-latest`).
- **Groq API:** **NOT PRESENT.** Zero references, zero SDK, zero env vars.
- **Multi-Provider Fallback:** **NOT PRESENT** in canonical runtime. (Only quarantined `server/src/mj/ai/FallbackManager.js` defines `openai`/`gemini` switching, but its `OpenAIProvider.js:51` sends `GEMINI_MODEL || 'gemini-3.5-flash'` directly to `api.openai.com` — guaranteed `404`.)
- **Live Verification Outcome:** `npm run verify` connected to MongoDB Atlas, initialized `[GeminiService] (model: gemini-flash-latest)`, and **hung for >95 seconds with no response**.

### 4.2 Feature-by-Feature AI Audit

| AI Feature | Server File(s) | Real LLM or Deterministic? | Prompt & Context Summary | On Failure / Error Handling | Silent Fallback Hiding Errors? | Output Varies by User Input? |
|---|---|---|---|---|---|---|
| **Mentor Chat** (`/api/mentor/chat`) | `controllers/mentorController.js`, `services/mentorPromptService.js`, `studentContextEngine.js` | **Real LLM** (Gemini) | Faith persona + 7 mentor modes + 5 depths + safety rules + conversation summary + last 10 msgs + DB goals/tasks/roadmap/memory. | Returns HTTP `429` or `500`. | **No** (honest error) | **Yes** (when Gemini responds) |
| **Roadmap Generator** (`/api/roadmap/generate`) | `controllers/roadmapController.js`, `services/{aiRoadmapService,aiTaskService}.js` | **Real LLM** (2 sequential Gemini JSON calls) | Delimited (`===`) goal + `UserProfile`/`LearningProfile`/`LearningProgress` -> stages/plans -> 25–30 day daily tasks. | Throws HTTP `502` (`AI_SERVICE_ERROR`). | **No** (`buildFallbackRoadmap` is dead code) | **Yes** (risk of `8192`-token JSON truncation on tasks) |
| **Learning Studio** (`/api/lesson/generate`, `/video-script`) | `controllers/lessonController.js`, `services/aiLessonService.js` | **Real LLM** (Gemini JSON) | Topic + category + difficulty + optional context -> 4–6 scenes, 5 quiz Qs, mind map, practice, resources. | Throws `502` -> controller returns `500`. | **No** (`FALLBACK_LESSON` is dead code) | **Yes** (bug: cache key omits `context`) |
| **Goal Intelligence** (`/api/goals/intelligence/*`, `/:id/ai-plan`) | `services/goalIntelligenceService.js`, `controllers/goalController.js` | **Hybrid** (5 Gemini JSON endpoints; review/conflicts deterministic) | Ambition + category + user's `LibraryBook` titles / goal milestones + roadmap. | Throws `429`/`500`/`502`. | **No** — **BUT `clarifyGoal:L124` typo `refefinedGoals` ALWAYS returns `refinedGoals: []`!** | **Yes** (except broken `clarifyGoal`) |
| **Study Planner AI** (`/api/planner/plan/*`) | `services/plannerIntelligenceService.js` | **Hybrid** (schedule 100% deterministic; Gemini only for 1–2 sentence `aiSummary`/`aiTips` & task breakdown) | User's scheduled items / single task title & description. | Catches error, sets `aiReady: false`; task breakdown returns 3 static subtasks (`Review/Practice/Apply: <title>`). | **Honest flag** (`aiReady: false`) | Schedule varies by DB tasks; breakdown fallback is static template |
| **Digital Library AI** (`/api/library/books/:id/ai`, `/reading-assistant`, `/practice-questions`) | `controllers/libraryController.js`, `services/libraryReadingAssistantService.js` | **Real LLM** (Gemini) | Retrieved document page chunks + book metadata + goal context + question. | `runBookAi` returns HTTP `200` with `{ error, fallback: book.description }`; `readingAssistant` returns `aiReady: false`; `practiceQuestions` throws `500` on API error. | **Partial** (`runBookAi` returns `200` on failure) | **Yes** (page-grounded) |
| **R&D Reports & Research Workspace** (`/api/research/workspace/*`) | `services/researchWorkspaceService.js` | **100% Deterministic** (0 LLM calls) | Heuristic keyword/evidence extraction + template synthesis over collected sources. | Standard HTTP errors on DB/validation failure. | N/A (no LLM) | Varies by collected sources/DB records only |
| **Legacy Report / Books / Research AI** (`/api/report/generate`, `/api/books/*`, `/api/research/:id/ai/*`) | `services/aiService.js`, `controllers/{report,book,research}Controller.js` | **Real LLM** (Gemini via `aiService`) | User stats / book catalog / 12k chars doc text. | Catches all errors, returns static boilerplate (`Atomic Habits`/`Deep Work`, generic 3-bullet advice), caches fallback for 90s! | **YES — SILENT FALLBACK + CREDIT LEAK!** Saves garbage fallback to DB & keeps user's AI credit. | **No on failure** (identical static template for every user) |
| **V3/V4 Agents, Specialist Network, Workflows, Memory, Unified Brain, Personal OS, Command Center, Knowledge Center** | `services/agent/*`, `services/{unifiedBrain,personalOperatingLayer,personalDailyIntelligence,aiCommandRouter,continuousIntelligence,memory,personalKnowledgeIntelligence}Service.js` | **100% Deterministic** (0 LLM calls across ~10k+ lines!) | Regex intent classifiers (`classifyTemplate`, `routeBrainIntent`) + token-overlap scoring + MongoDB aggregations + string templates. | Standard HTTP errors; Command Center/Personal OS return inline `{ state: 'ERROR' }`. | N/A (marketed as AI but never calls an LLM) | Varies by user's MongoDB records & regex matches only (not LLM reasoning) |
| **Public Institution & Company Insights** (`/api/{institution,company}/public/:slug/insights`, `/courses/:id/insights`) | `controllers/{institution,companyPortal}Controller.js` | **Real LLM** (Gemini, 7-day DB cache) | Org/course/placement/job records from MongoDB. | **Unauthenticated + no `aiLimiter`!** On Gemini error, silently caches heuristic fallback for 7 days (`public`), or **permanently poisons DB cache** (`getCourseInsights:L488-511`) with `"AI insights pending configuration."`! | **YES** (silent cache poisoning) | Varies by org DB records |
| **Resume ATS** (`/api/career/resumes/:id/analyze`) | `controllers/careerController.js:96-117` | **100% Deterministic** (`engine: 'rules-v1'`) | Checks 5 sections + summary length + exact keyword match. | Standard HTTP errors. | **No** (UI explicitly labels `"Rules engine · AI-ready"`) | Varies by resume fields & pasted keywords |
| **Legacy `/api/ai/*` & `streamMode`** | `controllers/aiController.js`, `services/aiService.js:393`, `utils/openaiClient.js:42` | **Real LLM** (Gemini) — `streamMode` **100% BROKEN** | Raw `JSON.parse` without `response_format` or fence stripping. | `aiController` silently returns `{ success: true, steps/phases/books: [] }` on parse fail. `openaiClient.js` crashes `stream: true` -> `streamMode` always returns static fallback. | **YES** | Broken on markdown-fenced JSON & streaming |

### 4.3 Error Handling for 429 / 503 / Timeouts & Retry Amplification
- **Retry Multiplication Bug:** `geminiService.js:86-90` creates `new OpenAI(...)` **without `maxRetries: 0`** (SDK defaults to 2 retries = **3 attempts**). Outer wrappers (`openaiService.robustAiCall`: 3 attempts; `aiService.chatCompletion`: 2 attempts; `geminiService.executeWithRetry`: 2 retries) multiply this to **6–9 upstream HTTP calls per user request** on 429/503/timeout, explaining multi-minute hangs and quota exhaustion.
- **Missing `aiLimiter`:** `aiLimiter` (`40 req/min`) is ONLY mounted on `/api/ai`, `/api/mentor`, `/api/agent`. All other Gemini endpoints (`/api/roadmap`, `/api/lesson`, `/api/report`, `/api/goals`, `/api/planner`, `/api/library`, `/api/institution/public/:slug/insights`, `/api/company/public/:slug/insights`) lack dedicated AI rate limits.

---

## 5. BACKEND AUDIT

### 5.1 API Route Inventory Summary (`server/server.js`)
**Totals:** **73 mounted route groups** (72 unique route files, **1,390 handlers**) + **4 root probes** = **1,394 live endpoints**. Additionally, **16 route files (309 handlers)** sit in `server/routes/` completely unmounted.

| Route Prefix | Auth / Role | Endpoints | Status & Frontend Wiring |
|---|---|---:|---|
| `/health`, `/api/health`, `/ready`, `/api/test` | Public | 4 | Implemented · `BACKEND ONLY` (probes) |
| `/api/auth` | 8 `auth`, 24 public (`requireTrustedOrigin` on refresh/logout) | 32 | 30 Impl, 2 Retired (`410`) · **FE_USED** |
| `/api/dashboard` | `auth` + `requireStudent` | 1 | Implemented · **FE_USED** |
| `/api/goals` | `auth` (no role guard) | 26 | Implemented (`DELETE /:id` `BROKEN`) · **FE_USED** |
| `/api/tasks` | `auth` (no role guard) | 10 | Implemented · **FE_USED** |
| `/api/planner` | `auth` (no role guard) | 25 | Implemented · **FE_USED** |
| `/api/roadmap` | `auth` (no role guard) | 6 | Implemented · **FE_USED** |
| `/api/lesson` | `auth` (no role guard) | 3 | Implemented · **FE_USED** |
| `/api/mentor` | `aiLimiter` + `auth` + `requireStudent` | 12 | Implemented · **FE_USED** |
| `/api/intelligence` | `auth` + `requireStudent` | 65 | Implemented (0% LLM) · **FE_USED** |
| `/api/agent` | `aiLimiter` + `auth` (no role guard) | 22 | Implemented (0% LLM) · **FE_USED** |
| `/api/memory` | `auth` + `requireStudent` | 21 | Implemented (0% LLM) · **FE_USED** |
| `/api/academics` | `auth` + `requireStudent` | 26 | Implemented · **FE_USED** |
| `/api/career` | 1 public PDF, 17 `auth` + `requireStudent` | 18 | Implemented · **FE_USED** |
| `/api/profile` | 1 public, 1 optAuth, 20 `auth` + `requireStudent` | 22 | 21 Impl, 1 Retired (`410`) · **FE_USED** |
| `/api/library` | 7 public, 1 optAuth, 39 `auth` (org roles on publish) | 47 | Implemented (`L50` `optionalAuth` broken by `L29` `auth`) · **FE_USED** |
| `/api/books` | `protect` (no role guard, `zodValidate`) | 35 | Implemented (upload/finish `BROKEN` on `Notification`) · **FE_USED** (2 calls) |
| `/api/community` | 1 public media, 37 `auth` | 38 | **`BROKEN`** (missing service methods + schema drift) · **FE_USED** |
| `/api/discovery` | 3 public, 1 optAuth, 5 `auth`/org roles | 9 | Implemented · **FE_USED** |
| `/api/search` (L307 `knowledgeDiscovery` + L336 `search`) | L307 `auth`+`resolveOrg` **shadows** L336 `optionalAuth` | 11 + 4 | **`BROKEN` COLLISION** (anonymous returns `401`; `GET /` hijacked) · **FE_USED** |
| `/api/interaction` | 1 public, 11 `auth` + `requireRole('student')` | 12 | Implemented · **FE_USED** |
| `/api/notifications` | `auth` (`POST /` admin) | 9 | Implemented · **FE_USED** |
| `/api/content-reports` | `auth` | 2 | Implemented · **FE_USED** |
| `/api/research/workspace` | `auth` (no role guard) | 16 | Implemented (deterministic) · **FE_USED** (`Reports`, `Research*`) |
| `/api/research` | `protect` (`zodValidate`) | 42 | **Contract mismatch** with `client` `researchApi` (15+ 404s) |
| `/api/report` | `protect` (`zodValidate`) | 6 | `POST /generate` **`BROKEN`** (`Notification` validation) · Legacy |
| `/api/daily` | `auth` | 2 | Implemented · **FE_USED** |
| `/api/institution` (+ L325 `/institution/students`) | 8 public, rest `auth` + `institution` (+ admin bypass) | 63 + 33 | Implemented (**split-brain** on `GET/POST` vs `PUT/DELETE /students`) · **FE_USED** |
| `/api/company` | 10 public, 50 `auth` + `company` (+ admin bypass) | 60 | Implemented · **FE_USED** |
| `/api/admin` | `auth` + `requireRole('admin')` | 30 | Implemented · **FE_USED** |
| `/api/adaptive`, `/api/learning` | `protect` / `auth` | 16 + 17 | **`BROKEN`** (missing methods & `LearningProfile.user` bug) · `BACKEND ONLY` |
| `/api/payment` | 2 `auth`, 1 public Stripe webhook | 3 | Partial V1 (`$9.99`, no cancel handling) · `BACKEND ONLY` |
| `/api/mj` | `auth` + MJ API key (no role guard!) | 32 | Voice STT/TTS are **stubs** · `BACKEND ONLY` |
| **42 other mounted Lasya/V5 groups** (`/api/partnerships`, `/api/recruitment` [67], `/api/institution/{alumni [55],placements [37],incubation [29],research [28],programs,command-center,foundation,intelligence,bi,executive-intelligence,talent-intelligence,campus-command-center}`, `/api/company/{programs,talent}`, `/api/operations`, `/api/ecosystem/intelligence`, `/api/marketplace`, `/api/events`, `/api/career/{readiness,command-center,execution}`, `/api/opportunities/intelligence`, `/api/applications/workspace`, `/api/student/{recruitment,opportunities,programs,ecosystem,talent,career-copilot}`, `/api/ai/{orchestration,*}`, `/api/personalization`, `/api/projects`, `/api/platform-notifications`, `/api/activity`) | Mostly `auth` + role/permission guards (`ai/orchestration`, `personalization`, `projects`, `ai` lack role guards) | ~755 | Implemented (except `GET /career-copilot/hub/:studentId` 403 deny stub) · **`BACKEND ONLY`** (0 calls in `client/src/`) |

**Unmounted Route Files (16 files, 309 handlers):** `assets.js` *(causes 404 on `/api/assets/:filename`)*, `billing.js`, `collab.js`, `documents.js`, `graph.js`, `habits.js`, `jobs.js`, `learning.js`, `lms.js`, `media.js`, `ops.js`, `orgs.js`, `personalization.js`, `productivity.js`, `resume.js`, `settings.js`.

### 5.2 Validation, Error Handling, Rate Limiting & CORS
- **Input Validation:** Global `rejectMongoOperators` (`middleware/requestSecurity.js:9-26`) blocks `$` and `.` keys across body/query/params (good NoSQLi defense). Only **4 of 73** mounted routers use `zodValidate` (`adaptive`, `books`, `report`, `research`); 69 rely on manual checks. `express.json({ limit: '10mb' })` is overly generous globally. `middleware/requestTimeout.js` is not mounted.
- **Error Handling (`server.js:380-410`):** Inline error handler handles `ValidationError`, duplicate key `11000`, JWT, CORS, and hides 5xx details in prod. **Missing:** `CastError`/`BSONError` (returns `500` instead of `400`) and global `MulterError` (oversized library/book uploads return `500`).
- **Rate Limiting (`server.js:186-217`):** In-memory `express-rate-limit` (`loginLimiter` 20/15m prod; `authLimiter` 40/15m; `aiLimiter` 40/1m on only 3 prefixes; `apiLimiter` 500/15m). Won't share state across >1 instance. Unauthenticated public contact/insights endpoints lack dedicated limiters.
- **CORS (`server.js:100-126`):** `credentials: true`. **Security flaw:** Unconditionally allows `/\.netlify\.app$/` and `/\.netlify\.live$/` even in production! Meanwhile `*.vercel.app` is NOT auto-allowed, and comma-separated `CLIENT_URL` fails exact string equality (`L115`).

### 5.3 Security Basics & Exposed Secrets Check
- **Password Hashing:** `bcryptjs` cost `10` (`models/User.js:190-205`), 8+ chars + letter + number, blocks reuse of last 5 passwords, 5-attempt / 15m account lockout (`423`).
- **Token Handling:** Rotating SHA-256 refresh tokens with replay detection + active-family DB check on every access JWT (`middleware/auth.js:13-37`). Access JWT stored in browser `localStorage` (standard XSS risk). `AUTH_CHALLENGE_SECRET` not enforced distinct from `JWT_SECRET`.
- **File Uploads:** Profile & Community uploads enforce magic-byte validation + random 48-hex filenames (`nosniff`). **Gaps:** Library PDF upload (`routes/library.js:9-18`) checks MIME header only (no `%PDF` magic-byte check); `config/multer.js` allows `application/octet-stream` fallback; `/api/community/media/:filename` is public.
- **Exposed Secrets in Git-Tracked Docs (CRITICAL):**
  - No non-example `.env` files are tracked in git or git history.
  - **HOWEVER, unmasked credentials/IDs are committed in git-tracked markdown files** (values intentionally omitted):
    - `-DREAM-WAVE/SIGNUP_ERROR_FIX.md` (line `132`): unmasked `mongodb+srv://` connection string with credentials!
    - `-DREAM-WAVE/ACTION_REQUIRED.md` (lines `63`, `67`): unmasked Twilio Account SIDs (`AC...`) committed in git (lines `51`, `59` are masked).
  - Unresolved git merge conflict markers (`<<<<<<< HEAD` / `>>>>>>> feature/ui-threejs`) exist in `-DREAM-WAVE/.gitignore` (lines `66–75`).

---

## 6. DATABASE AUDIT

### 6.1 Mongoose Models Overview (`222` files / `225` registered models)
- **Active Read+Write Core Models (~180 files):** Cover Auth (`User`, `RefreshToken`, `Otp`, `PasswordReset`, `PhoneOtpState`, `LoginHistory`), Student Core (`StudentProfile`, `UserProfile`, `Goal`, `Roadmap`, `Task`, `ScheduleItem`, `PlannerEvent`, `PlannerPreferences`, `FocusSession`, `Chat`), Academics (`AcademicProfile`, `AcademicSubject`, `AcademicConcept`, `AcademicNote`, `AcademicAssignment`, `AcademicExam`, `QuestionPaper`), Career (`CareerProfile`, `Resume`, `Application`, `Bookmark`, `Follow`, `Review`, `InterviewSession`), Digital Library (`LibraryBook`, `LibraryProgress`, `LibraryAnnotation`, `LibraryReadingSession`, `LibraryCollection`, `LibraryDocumentChunk`, `LibraryAuthor`, `LibraryPublisher`, `LibraryTag`, `Book`, `UserBook`), Intelligence/Memory/Agent (`StudentMemory`, `MemoryAuditLog`, `AgentExecution`, `WorkflowExecution`, `IntelligenceDecision`, `IntelligenceEvent`, `IntelligenceRecommendationState`, `KnowledgeNode`, `KnowledgeEdge`), Research (`ResearchWorkspace`, `ResearchProject`, `ResearchSource`, `ResearchSourceChunk`, `ResearchClaim`, `ResearchNote`, `Document`), Portals (`Institution`, `InstitutionStudent`, `Faculty`, `Department`, `Course`, `Admission`, `Placement`, `Scholarship`, `Research`, `CompanyProfile`, `Job`, `Internship`, `Interview`, `Employee`, `CompanyProject`, `CompanyTraining`, `PortalEvent`, `PortalCertificate`, `Promotion`, `Gallery`, `ContactInquiry`, `HiringAnalytics`), Admin/Platform (`AdminLog`, `AuditLog`, `ContentReport`, `Notification`, `PlatformAnalytics`, `PlatformEvent`, `SearchIndex`, `SearchIndexEntry`, `SearchQuery`), plus ~55 active-but-`BACKEND ONLY` Lasya models (`Company`, `InstitutionCompanyPartnership`, `InstitutionAlumni*` [15], `InstitutionStartup`/`Incubation*` [10], `InstitutionResearch*` [4], `InstitutionProgram`, `CampusOpportunity`, `Recruitment*` [6], `Event*` [3], `PlatformNotification`).
- **Effectively Read-Only / Dead-Writer Models (25 files):** Imported by analytics/intelligence/search readers, but their write endpoints live in unmounted routes or don't exist: `AcademicYear`, `AdaptiveProfile`, `AttendanceRecord`, `Branch`, `ClassSection`, `CollabProject`, `Community`, `Discussion`, `Habit`, `InternshipCategory`, `JobApplication`, `JobCategory`, `KnowledgeGraphEdge`, `LearningProgress`, `LibraryCategory`, `MediaItem`, `MediaProgress`, `OrgInvite`, `OrgMembership`, `Organization`, `ProductivityNote`, `Quiz`, `Semester`, `Subject`, `TimetableEntry`.
- **Completely Unused / Unreachable Models (17 files / 19 models):** Zero runtime callers reachable from `server.js`: `AiPrompt.js`, `CollabConversation.js`, `CollabMessage.js`, `CollabTeam.js`, `CompanyMessage.js`, `LmsAssignment.js`, `LmsCourse.js`, `LmsEnrollment.js` (`LmsEnrollment` + `LmsCertificate`), `LmsLesson.js`, `LmsModule.js`, `LmsQuiz.js` (`LmsQuiz` + `LmsQuizAttempt`), `LmsSubmission.js`, `MentorBooking.js`, `MentorProfile.js`, `OpsSnapshot.js`, `OrgNotification.js`, `SecurityEvent.js`, plus `StripeWebhookEvent.js` (only called by unmounted `billingController`).

### 6.2 Relations, Indexes & Seed Data Gaps
- **Split / Duplicated Domains:** `CompanyProfile` (Portal V1) vs `Company` (Recruitment V2) with **no FK linking them**; `Institution`/`CompanyProfile` vs legacy `Organization`/`OrgMembership`; `Job`/`Application` vs `RecruitmentJob`/`RecruitmentApplication` vs `JobApplication`; `LibraryBook` vs `Book`/`UserBook`; `Notification` vs `PlatformNotification`. `User.js` lacks `'team'` plan enum and `stripeCustomerId`/`stripeSubscriptionId` needed by `stripeService.js`.
- **Schema Drift Causing Runtime/Test Crashes:** `Post.js` vs `communityController.js`; `LearningProfile.js` (`user` vs `userId`); `Notification.js` (`userId`/`body` vs `user`/`message`); `ResearchProject.js` (`user` required + status enum vs V3/V4 research services).
- **Index Bugs & Gaps:**
  - `companyPortalController.js:278` executes `$text` queries on models with `title` that **lack a text index** (`CompanyProject`, `CompanyTraining`, `PortalEvent`, `PortalCertificate`).
  - `models/Report.js:23,25` declares duplicate `{ user: 1, createdAt: -1 }`.
  - Missing compound indexes on `PortalEvent` (`{ status: 1, startDate: 1 }`), `Job`/`Internship` (`{ companyId: 1, status: 1, deadline: 1 }`), and `Admission`/`Employee`/`Faculty`/`Interview`/`Placement`.
  - Startup index scripts (`ensureMultiPortalIndexes.js`, `ensureCoreIndexes.js`) properly maintain `{ email, role }`, `{ phone, role }`, `institutions.ownerId`, `companyprofiles.ownerId`, and `roadmaps.{ userId, goalId }`.
- **Seed Data:** Only **1** seed script exists (`server/scripts/seed-phase2.js`: 1 admin user + 1 sample book if empty). **Zero seed data** for `JobCategory`, `InternshipCategory`, `LibraryCategory`, sample institutions, companies, courses, jobs, or demo student accounts. `server/data/careerDataset.js` is only an in-memory 10-career prompt lookup.

---

## 7. FRONTEND AUDIT

*(Cross-referenced with [UI_UX_AUDIT.md](file:///c:/Users/ROG%20STRIX%20G16/Documents/Projects/AA-Dream-Wave-2/UI_UX_AUDIT.md) and verified against live client build & lint.)*

- **Real API vs Dummy/Hardcoded Data:** Almost all ~100 routes fetch real APIs (no lorem ipsum or fake catalog arrays). Visible hardcoded/stub surfaces: `CareerWorkspace.jsx:134-137` (`"Interview Preparation — Future AI integration"`), `ResumeWorkspace.jsx:105` (`"Rules engine · AI-ready"`), `WorkflowCenter.jsx:170` (hardcoded `{ userOverride: 'Do Task B first' }`), `SubjectWorkspace.jsx:228,300,306-312` (stub Revision tab + raw `<pre>{JSON.stringify}</pre>`), `Dashboard.jsx:427-437` (hardcoded fallback insight + broken `InsightGrid` props), `Books.jsx:120-124` ("AI Knowledge Discovery" is plain text search), `Landing.jsx:244-253,655` (`"OAuth & JWT Protected"` with no OAuth UI).
- **Broken Routes, Dead Links & Missing States:**
  - `BookDetail.jsx:62-63` throws `ReferenceError` on mount (`LibrarySkeleton`/`LibraryState` unimported).
  - `/search` fails with `401` for anonymous users (backend `/api/search` shadowing).
  - `/student/community` fails with `500` on post/group creation (backend `communityService.text` bug).
  - `/student/focus` dead-ends when opened from sidebar without `?task=<id>`.
  - Deep links to `/student/mentor?action=...&q=...` (from `DailyLife`, `IntelligenceWidgets`, `SubjectWorkspace`) are silently ignored by `Mentor.jsx`.
  - 6 public pages (`PromotionDetail`, `InstitutionPublicProfile`, `CompanyPublicProfile`, `JobDetail`, `InternshipDetail`, `CollectionDetail`) hang on infinite `"Loading..."` on 404/error.
  - `AdminDashboard.jsx:450` empty state never renders; no tab loaders; no Logout button.
  - **ESLint:** `35` errors, `2` warnings (25 errors in `Dashboard.jsx`).
- **Unused / Duplicate Components:** 13 orphaned `.ts`/`.tsx` files (`main.tsx`, `App.tsx`, `layouts/*`, `store/*`, `services/*`, `styles/index.css`); duplicate `client/vite.config.ts`; 4 separate `SeoHead` components; duplicated `InstCrudPage` vs `CompanyCrudPage`; duplicated `Landing.jsx` (804 lines) vs `PortalLoginForm.jsx` (610 lines); no-op `GamificationProvider`; unused `DataTable`; duplicated `XPBurst`/`Confetti` across `Gamification.jsx` & `TaskCompleteEffect.jsx`.

---

## 8. DEPLOYMENT STATUS

### 8.1 Platform Config Verification

| Platform | Config File | Current Config | Correct? |
|---|---|---|---|
| **Render (Backend)** | `-DREAM-WAVE/render.yaml` | `rootDir: server`, `buildCommand: npm ci --omit=dev`, `startCommand: npm start`, `healthCheckPath: /health`, Node `20.19.0`, disk `/var/data/dream-wave` (1 GB) | **NO — CRASHES ON BOOT** (`OPENAI_API_KEY` listed instead of required `GEMINI_API_KEY`) |
| **Vercel (Frontend)** | `-DREAM-WAVE/client/vercel.json` | SPA rewrite `/((?!assets/).*) -> /index.html`, output `dist`, basic headers (no CSP/HSTS). Requires setting Root Directory = `client` in Vercel UI + `VITE_API_URL`. | **PARTIAL** (Backend CORS blocks `*.vercel.app` unless `CLIENT_URL` set) |
| **Netlify (Frontend)** | `-DREAM-WAVE/client/netlify.toml` | `base = "."`, `publish = "dist"`, `command = "npm run build"`, SPA redirect, strict CSP + HSTS | **PARTIAL** (CSP blocks inline theme script; deploy previews fail refresh/logout) |
| **GitHub Actions CI** | `-DREAM-WAVE/.github/workflows/ci.yml` | 3 jobs (`client`: lint/build/audit; `server`: test/audit; `web`: typecheck/lint/build/audit) | **FAILING TODAY** (`client` lint has 35 errors; `server` tests have real code failures & CI omits `GEMINI_API_KEY`) |

### 8.2 Things That Work Locally But WILL FAIL in Production
1. **Render Boot Crash (`render.yaml:37` vs `server.js:41-44`):** `server.js` calls `process.exit(1)` if `GEMINI_API_KEY` is missing; `render.yaml` declares `OPENAI_API_KEY` instead.
2. **Render Boot Crash on Missing Twilio / Resend (`server.js:47-60`):** Dev only logs warnings, but `NODE_ENV=production` throws fatal errors if `RESEND_API_KEY`, `EMAIL_FROM`, or any of the 3 `TWILIO_*` vars are missing — even though OTP is bypassed in signup/login!
3. **Resend Sandbox Blocks Real User Emails:** `EMAIL_FROM=onboarding@resend.dev` cannot deliver password-reset/OTP emails to anyone except the Resend account owner.
4. **Vercel CORS 403 (`server.js:100-121`):** Local Vite proxy hides CORS; production backend blocks `*.vercel.app` unless exact origin is in `CLIENT_URL` / `EXTRA_CORS_ORIGINS`.
5. **Netlify CSP Breaks Theme Init (`client/netlify.toml:26` vs `client/index.html:17-29`):** `script-src 'self'` blocks the inline FOUC theme script in production.
6. **Netlify Deploy Previews Break Token Refresh (`server.js:113` vs `middleware/requestSecurity.js:28-44`):** CORS allows `*.netlify.app`, but `requireTrustedOrigin` on `/api/auth/refresh` & `/logout` rejects them with `403` after 15 minutes.
7. **Render Ephemeral Storage Wipes Uploads (`render.yaml:35-36`):** Only `STUDENT_ASSET_ROOT` points to `/var/data/dream-wave`; `COMMUNITY_MEDIA_ROOT`, `LIBRARY_STORAGE_ROOT`, and `server/uploads/` wipe on every deploy.
8. **Missing `VITE_API_URL` Silently Returns HTML:** Without `VITE_API_URL`, frontend hits `/api/*` on Vercel/Netlify, which SPA-rewrites to `index.html` (`200 OK` HTML instead of JSON).
9. **Cross-Site Cookie Blocking (Safari/Brave/Firefox ETP):** Hosting frontend on `*.vercel.app` and API on `*.onrender.com` makes `dw_refresh` a third-party cookie (`SameSite=None; Secure`), which strict browsers drop — breaking silent session refresh unless sharing a parent domain.
10. **Heavy `puppeteer` in Prod Dependencies (`server/package.json:78`):** Downloads Chromium during Render builds and risks OOM on Render Starter (512 MB RAM); plus no MongoDB in-memory fallback in prod (`server.js:256`).

---

## 9. BUGS AND BLOCKERS (RANKED BY SEVERITY)

### Critical
1. **Unmasked MongoDB Credentials & Twilio SIDs in Git-Tracked Docs** — `-DREAM-WAVE/SIGNUP_ERROR_FIX.md:132`, `-DREAM-WAVE/ACTION_REQUIRED.md:63,67`  
   *Cause:* Real connection string / account SIDs pasted into troubleshooting markdown files and committed.  
   *Suggested fix:* Rotate MongoDB password & review Twilio SIDs immediately; redact both files and scrub git history (`git filter-repo`).
2. **`render.yaml` Boot Crash (`OPENAI_API_KEY` vs `GEMINI_API_KEY`)** — `-DREAM-WAVE/render.yaml:37`, `server/server.js:41-44`  
   *Cause:* Server migrated to Gemini (`GEMINI_API_KEY` fatal), but `render.yaml` was not updated.  
   *Suggested fix:* Replace `OPENAI_API_KEY` with `GEMINI_API_KEY` + `GEMINI_MODEL` in `render.yaml`.
3. **Live Gemini API Probe Hung `>95s` + Retry Amplification (Up to 9 Calls)** — `server/services/geminiService.js:86-90`, `server/services/openaiService.js:6-70`  
   *Cause:* `gemini-flash-latest` stalled/rate-limited; OpenAI SDK default `maxRetries: 2` multiplies outer 3-attempt retry loops up to 9 calls; no Groq/secondary provider fallback.  
   *Suggested fix:* Set `maxRetries: 0` on OpenAI SDK client, verify active Gemini model (`gemini-2.0-flash` / `gemini-2.5-flash`) & quota, add strict per-call timeout (`15-25s`) and optional Groq fallback provider.
4. **Community Portal Completely Broken at Runtime (`500`)** — `server/controllers/communityController.js:41-82`, `server/services/communityService.js`, `server/models/Post.js:50,63`  
   *Cause:* `communityController` calls 6 methods removed during merge (`communityService.text`, `attachAuthors`, `fetchFeed`, etc.) and writes invalid `Post` enum values (`PUBLIC`/`Question`).  
   *Suggested fix:* Reconcile `communityService.js` exports and `Post.js` schema enums with `communityController.js` and re-run `tests/community.test.js`.
5. **Global Search Broken (`401` Anonymous & Route Shadowed)** — `server/server.js:307` vs `server.js:336`  
   *Cause:* `routes/knowledgeDiscovery.js` (`router.use(auth)`) is mounted on `/api/search` before `routes/search.js`.  
   *Suggested fix:* Move `knowledgeDiscovery.js` to `/api/knowledge-search` (or after `search.js` with distinct subpaths).
6. **`BookDetail.jsx` Runtime Crash (`ReferenceError`)** — `client/src/modules/digital-library/pages/BookDetail.jsx:62-63`  
   *Cause:* Renders `<LibrarySkeleton>` and `<LibraryState>` without importing them from `../components/LibraryWorkspace`.  
   *Suggested fix:* Import `{ LibrarySkeleton, LibraryState }` from `../components/LibraryWorkspace`.
7. **`DELETE /api/goals/:id` Always Crashes (`500`)** — `server/controllers/goalController.js:404`  
   *Cause:* Calls non-existent `knowledgeGraphService.removeEdgesForEntity(...)` synchronously before `.catch()`.  
   *Suggested fix:* Export `removeEdgesForEntity` in `knowledgeGraphService.js` or call the actual cleanup method with a guard.

### High
8. **AI Streaming 100% Broken** — `server/utils/openaiClient.js:42-52`, `server/services/aiService.js:393-407`  
   *Cause:* Proxy asserts `response.choices[0].message.content` is a string even when `stream: true` returns an `AsyncIterable`.  
   *Suggested fix:* Bypass the non-empty content assertion when `params?.stream === true`.
9. **Student Dashboard Broken Icons, Broken `InsightGrid` & Continuous `useNotifications` Loop** — `client/src/modules/student/pages/Dashboard.jsx:415-438,526`, `DashboardWidgets.jsx:29,219-233`, `StudentLayout.jsx:32-35`, `shared/hooks/useNotifications.js:18`  
   *Cause:* Missing `material-symbols-outlined` class; mismatched insight prop keys; unmemoized object returned by `useNotifications` triggering infinite `useEffect`.  
   *Suggested fix:* Memoize `useNotifications` return value, fix `DashboardPanel` icon span class, align `InsightGrid` item shape, remove 25 unused imports/vars.
10. **Mentor Chat Erases First User Message & Ignores Deep Links** — `client/src/modules/student/hooks/useMentor.js:57,77`, `modules/student/pages/Mentor.jsx`  
    *Cause:* `startConversation()` runs `setMessages([])` right after optimistic append of user's message; `Mentor.jsx` never reads `useSearchParams()`.  
    *Suggested fix:* Preserve the user message after creating the conversation; wire `useSearchParams()` for `?q=`, `?action=`, `?mode=`.
11. **Silent AI Fallbacks Steal Paid Credits & Poison Caches** — `server/services/aiService.js:285-370,538-656`, `controllers/institutionController.js:488-511`  
    *Cause:* `aiService` catches errors and returns static templates without throwing (preventing `refundAiCredit()`), caches failures for 90s; `getCourseInsights` permanently stores `"AI insights pending configuration."` in MongoDB.  
    *Suggested fix:* Throw typed errors on LLM failure (or return `fallback: true` so callers refund credits and skip caching).
12. **`POST /api/report/generate` & `/api/books` Upload/Finish Fail on `Notification.create`** — `server/controllers/reportController.js:61`, `bookController.js:387,597`, `models/Notification.js:4-12`  
    *Cause:* Passes `{ user, type: 'success', message }` instead of schema fields `{ userId, type, body }`.  
    *Suggested fix:* Update `Notification.create` payloads to match `models/Notification.js`.
13. **`/api/adaptive` & `/api/learning` Both Crash at Runtime** — `server/controllers/adaptiveController.js`, `server/services/adaptiveLearningService.js:49-59`, `models/LearningProfile.js:5`  
    *Cause:* Missing service methods + `userId` vs `user` schema mismatch.  
    *Suggested fix:* Align `adaptiveLearningService` exports and `LearningProfile` key (`user`).
14. **ResearchProject Schema Drift Breaks 25+ Research/Knowledge Tests** — `server/models/ResearchProject.js` vs `services/researchIntelligenceService.js` & `personalKnowledgeIntelligenceService.js:687`  
    *Cause:* Model requires `user` and lowercase status enum while V3/V4 services pass `studentId` and `DRAFT`/`ACTIVE`, plus wrong method name `getResearchIntelligence`.  
    *Suggested fix:* Unify `ResearchProject` schema or point V3/V4 services to `ResearchWorkspace`.
15. **Production CORS Wildcard Hole (`*.netlify.app`) + Unauthenticated LLM Insights Endpoints** — `server/server.js:113-114`, `routes/{institution,company}.js`  
    *Cause:* Wildcard Netlify regex with `credentials: true` in prod; public insights endpoints trigger Gemini with no auth or `aiLimiter`.  
    *Suggested fix:* Gate `*.netlify.app` behind explicit `EXTRA_CORS_ORIGINS` (add Vercel origin too); apply `aiLimiter` to public insights and compute lazily/cached.
16. **Stitch 4-Theme CSS Cascade Self-Sabotage** — `client/src/index.css:181-269,329,627`  
    *Cause:* `.dark` overrides `[data-theme]` dark variables; second `body` rule overrides `--font-body` with unloaded `'Inter'`; light `.skeleton` overwritten by dark rule.  
    *Suggested fix:* Remove duplicate legacy `.dark` and second `body` overrides; map `.btn-primary` to `var(--primary)`.

### Medium
17. **`clarifyGoal()` Typo Always Returns `[]`** (`server/services/goalIntelligenceService.js:124` — `parsed.refefinedGoals`).
18. **`routes/assets.js` & `routes/settings.js` Unmounted** (`server/server.js`) -> `/api/assets/:filename` returns 404.
19. **`/api/institution/students` Split-Brain CRUD** (`server.js:325` vs `333`) & `$text` crash in `companyPortalController.crudList:278` on unindexed models.
20. **`FocusMode.jsx` Dead-End & Timer Freeze** (`client/src/modules/student/pages/FocusMode.jsx`, `useFocusSession.js:33-36`).
21. **6 Public Detail Pages Hang on Infinite Load on 404/Error** (`PromotionDetail`, `InstitutionPublicProfile`, `CompanyPublicProfile`, `JobDetail`, `InternshipDetail`, `CollectionDetail`).
22. **Client ESLint Fails (`35` Errors)** blocking `.github/workflows/ci.yml`.
23. **`WorkflowCenter.jsx:170` Hardcoded `"Do Task B first"`** + `Reports.jsx:5` eager `@react-pdf/renderer` barrel leak (`879 kB` chunk).
24. **Unresolved Merge Conflict Markers in `-DREAM-WAVE/.gitignore:66-75`** + `Landing.jsx`/`PortalLoginForm.jsx` `<392px` horizontal overflow + `PdfReader.jsx` fixed `760px` width.
25. **`AdminDashboard.jsx` Missing Logout, Broken Empty State (`L450`), Missing Tab Loaders** + `server.js` missing `CastError`/`MulterError` handlers.

### Low
26. **Gamification `User.level`/`streak` Never Updated** on backend; no-op `GamificationProvider`.
27. **13 Orphaned `.ts`/`.tsx` Files, Duplicate `vite.config.ts`, 16 Unmounted Routes, 17 Unused Models, Dead `nodemailer`/`firebase-admin` Deps.**
28. **`Learn.jsx` 2-of-3 Grid & `true_false` Quiz Highlight Bug** + `AIOrb.jsx` `var(--primary)ff` invalid CSS + `Mentor.jsx` invalid `cross` icon + `ThemeToggle` duplicate `layoutId`.
29. **Render Disk Missing `COMMUNITY_MEDIA_ROOT` / `LIBRARY_STORAGE_ROOT`** + Resend `onboarding@resend.dev` sandbox sender + `Report.js` duplicate index.

---

## 10. WHAT'S LEFT TO BUILD (PRIORITIZED TODO)

### (a) Must-Have for a Hackathon Demo
| # | Task | Effort | Dependencies |
|---|---|---|---|
| 1 | **Fix Gemini API connectivity & add Groq/secondary fallback** (set `maxRetries: 0`, verify valid model/key/quota, add 20s timeout + optional Groq fallback so Mentor/Roadmap/Studio respond in `<5s`) | Medium (1–3h) | Valid `GEMINI_API_KEY` (and optional `GROQ_API_KEY`) |
| 2 | **Fix high-visibility Student UI bugs** (`Dashboard.jsx` icon classes & `InsightGrid` props, `StudentLayout` `useNotifications` loop, `Mentor.jsx`/`useMentor.js` first-message wipe + query params, `BookDetail.jsx` missing imports) | Medium (1–3h) | None |
| 3 | **Fix broken live backend routes** (`server.js` `/api/search` collision, `DELETE /api/goals/:id` missing `removeEdgesForEntity`, `communityController`/`communityService`/`Post` mismatch) | Medium (1–3h) | None |
| 4 | **Fix `index.css` Stitch theme cascade** (remove `.dark` / `body` `'Inter'` clobbering so all 4 themes look clean on demo) | Small (<1h) | None |
| 5 | **Seed realistic demo dataset** (2–3 institutions, 2–3 companies with open jobs/internships, 5–10 library books, 1 demo student with goals/tasks/roadmap) | Small (<1h) | MongoDB Atlas connection |
| 6 | **Clean up `Client ESLint` errors (35 -> 0) & redact exposed credentials** in `SIGNUP_ERROR_FIX.md` / `ACTION_REQUIRED.md` + rotate compromised MongoDB password | Small (<1h) | MongoDB Atlas console access |

### (b) Should-Have (Production Readiness)
| # | Task | Effort | Dependencies |
|---|---|---|---|
| 7 | **Fix Production Deployment Configs** (`render.yaml` `GEMINI_API_KEY` + persistent disk paths for community/library; add Vercel origin to CORS & remove wildcard `*.netlify.app`; fix `netlify.toml` CSP hash; verify Resend domain for `EMAIL_FROM`; remove `puppeteer` or move to worker) | Medium (1–3h) | Render, Vercel/Netlify, Resend accounts |
| 8 | **Fix AI reliability & credit accounting** (fix `openaiClient.js` streaming bug, `clarifyGoal` `refefinedGoals` typo, stop silent fallbacks from stealing credits or poisoning `getCourseInsights` DB cache, add `aiLimiter` to all LLM routes) | Medium (1–3h) | Task #1 |
| 9 | **Add real error/404 states to 6 public pages, Admin Logout + empty state, & `FocusMode` task picker** | Medium (1–3h) | None |
| 10 | **Fix `Notification.create` schema mismatch in `reportController`/`bookController`, mount `assets.js`, and add `CastError`/`MulterError` handlers** | Small (<1h) | None |
| 11 | **Consolidate Student IA & Redesign Unified Portal Shells** (reduce 30 sidebar links, move `StudentLayout` to `<Outlet />`, unify Stitch theme tokens across Institution/Company/Admin/Auth/Public) | Large (3h+) | Task #4 + Stitch designs |
| 12 | **Fix Mobile Responsiveness & Accessibility** (`Landing`/`Login` `minmax(360px)` overflow, responsive `PdfReader`, keyboard-accessible `StudentSidebar`, `<label htmlFor>` bindings) | Large (3h+) | Task #11 |

### (c) Nice-to-Have (Post-Hackathon / Scale)
| # | Task | Effort | Dependencies |
|---|---|---|---|
| 13 | **Wire Real Gamification Backend** (XP/level/streak awards on task/goal/lesson completion + real badges) | Medium (1–3h) | None |
| 14 | **Enable Real SSE Streaming for Mentor Chat & Multi-Step Progress for R&D Reports** | Medium (1–3h) | Task #8 |
| 15 | **Wire Socket.IO Client for Live Notifications & Real Email Notifications via Resend** | Medium (1–3h) | Verified Resend domain |
| 16 | **Unify Duplicate Domains & Prune Dead Code** (merge `Company`/`CompanyProfile`, `Book`/`LibraryBook`, remove 13 orphaned `.ts`/`.tsx` files, 16 unmounted routes, 17 unused models, `vite.config.ts`) | Large (3h+) | Backend regression tests |
| 17 | **Wire Billing/Stripe V2 UI + Re-enable Real Email/Phone OTP Verification on Signup** | Large (3h+) | Stripe account, verified Resend domain, Twilio |

---

## 11. DEMO READINESS

### 11.1 Safest 4 Flows to Demo Right Now (Step-by-Step)
*(All 4 below avoid the stalled live Gemini API, the `/api/search` 401 bug, the `/api/community` crash, and the `BookDetail` crash.)*

1. **Flow 1 — Multi-Portal Auth & Public Ecosystem Browse (`WORKING`):**
   - Open `http://localhost:5173/` -> showcase the 3-portal switcher (Student / College / Company).
   - Navigate directly to `http://localhost:5173/discover`, `http://localhost:5173/institutions`, and `http://localhost:5173/companies` (all verified `HTTP 200` against live Atlas DB).
   - Select 2–3 institutions or companies -> click **Compare** -> view side-by-side comparison table (`/institutions/compare` or `/companies/compare`).
   - Open a valid public profile (`/institutions/:slug` or `/companies/:slug`) to show the 10-tab public profile.
2. **Flow 2 — Student Productivity Loop: Goals -> Tasks -> Study Planner (`WORKING`):**
   - Sign in at `http://localhost:5173/student/login` -> go to `/student/goals` -> create a Goal, add milestones, log progress *(do NOT click Delete during the demo!)*.
   - Open `/student/tasks` -> create/complete tasks across List, Kanban, Calendar, and Timeline views (triggers Confetti + XP burst animation).
   - Open `/student/planner` -> switch Today/Week tabs, create/complete a schedule block, and launch Focus Mode **from a task/schedule item** (so `?task=<id>` is populated).
3. **Flow 3 — Career Hub, Resume Builder & Application Tracker (`WORKING`):**
   - Open `http://localhost:5173/student/career/resume` -> create a profile-seeded resume, switch Modern/Classic/Compact templates with live side-by-side preview, run deterministic **ATS Score** analysis with target keywords, and download the generated PDF.
   - Open `/student/career/jobs` -> filter open jobs, bookmark one, click **Apply** attaching the saved resume -> verify it appears in `/student/career/applications` with the 5-step timeline.
4. **Flow 4 — Institution / Company Portal Operations + Student Profile & Portfolio (`WORKING`):**
   - Sign in at `/company/login` -> `/company/dashboard` -> post a Job (`/company/jobs`) -> review inbound applications (`/company/applications`, shortlist/interview) -> check `/company/analytics` & `/company/reports` JSON export.
   - Or in Student Portal: open `/student/profile` (10-tab digital identity) -> customize portfolio -> open live public portfolio at `/students/:username`, or open `/student/research` -> create a Research Workspace -> run deterministic source synthesis & export `ReportPdf` PDF.

### 11.2 Flows That Will Likely Fail in a Live Demo (AVOID or FIX FIRST)
1. **Any Live Gemini AI Action (`/student/mentor`, `/student/roadmap` AI Generate, `/student/learn` Generate):** `npm run verify` hung `>95s` on `gemini-flash-latest`. Unless Gemini key/model/quota is verified responding in `<5s` beforehand, live AI generation will spin/timeout on stage.
2. **Student Community (`/student/community`):** Creating a post or group crashes with `500` (`communityService.text is not a function`).
3. **Global Search (`/search` or header `⌘K` when logged out):** Returns `401 Unauthorized` (live-verified) due to `/api/search` route shadowing.
4. **Digital Library Book Detail (`/library/books/:id`):** Immediate white-screen `ReferenceError` (`LibrarySkeleton is not defined`). *(Direct `/library` home and `/library/read/:id` work, just skip clicking into `/library/books/:id` until fixed!)*
5. **Deleting a Goal (`DELETE /api/goals/:id`):** Immediate `500` crash (`removeEdgesForEntity is not a function`).
6. **Student Dashboard (`/student/dashboard`) as the Hero Opening Screen:** Raw icon strings (`wb_sunny`, `flag`) and broken `InsightGrid` fallback text are immediately visible on screen, and `StudentLayout` continuously polls notifications.
7. **Opening Focus Mode (`/student/focus`) from the Sidebar:** Hits a dead-end empty screen with no task selector.
8. **Workflow Center "Edit plan" (`/student/workflows`):** Sends hardcoded `"Do Task B first"` without asking the user.
