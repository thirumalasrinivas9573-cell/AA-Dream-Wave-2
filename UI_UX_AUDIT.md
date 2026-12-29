# DreamWave Frontend UI/UX Audit Report

**Audit Type:** Strictly Read-Only Codebase Audit (No files modified, refactored, or installed)  
**Target Codebase:** `-DREAM-WAVE/client/` (Active React + Vite SPA)  
**Repository Notes:** The workspace root `AA-Dream-Wave-2/` contains the project inside `-DREAM-WAVE/`. Alongside the active `-DREAM-WAVE/client/` SPA, the repository also contains an unused Next.js tree (`-DREAM-WAVE/web/`), a quarantined archive (`-DREAM-WAVE/dream-wave-ai/`), and 13 orphaned TypeScript files inside `client/src/`. This audit covers the active runtime client loaded by `-DREAM-WAVE/client/index.html` -> `src/main.jsx`.

---

## 1. PROJECT SNAPSHOT

### 1.1 Frontend Stack & Exact Versions (`-DREAM-WAVE/client/package.json`)

| Category | Package / Technology | Version | Notes |
|---|---|---|---|
| **UI Framework** | `react`, `react-dom` | `^18.2.0` | StrictMode enabled in `client/src/main.jsx` |
| **Build Tool / Dev Server** | `vite`, `@vitejs/plugin-react` | `^5.0.8`, `^4.2.1` | Node engine `>=20.9.0 <21` |
| **Styling** | `tailwindcss`, `postcss`, `autoprefixer` | `^3.4.19`, `^8.5.26`, `^10.5.4` | Coexists with 29 custom `.css` files (~7,000+ lines) and 1,346 inline `style={{}}` objects |
| **Animations** | `framer-motion` | `^10.16.16` | Used in 16 active `.jsx` files (plus 3 orphaned `.tsx` files) |
| **Routing** | `react-router-dom` | `^6.20.0` | `BrowserRouter` with `future={{ v7_startTransition: true }}` |
| **HTTP Client** | `axios` | `^1.6.2` | Single centralized instance (`90s` timeout, JWT + HttpOnly refresh interceptor) |
| **Auth / Cloud SDK** | `firebase` | `^10.14.1` | Configured in `client/src/shared/firebase/config.js` |
| **PDF Generation** | `@react-pdf/renderer` | `^4.9.0` | Used for Roadmap & R&D Report PDF export (`RoadmapPdf.jsx`, `ReportPdf.jsx`) |
| **PDF Viewer** | `react-pdf`, `pdfjs-dist` | `^10.4.1`, `^5.6.205` | Used in Digital Library `PdfReader.jsx` |
| **Linting** | `eslint`, `@eslint/js`, `eslint-plugin-react`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh` | `^9.39.5` | `npm run lint` (`eslint src`) |
| **State Management Library** | **NOT PRESENT** | — | Active app uses React Context (`ThemeContext`, `AuthContext`, `PlatformDataContext`) + custom hooks. (`zustand` is referenced only in orphaned `store/*.ts` and is not installed.) |
| **UI Component Library** (MUI, Chakra, Radix, shadcn, AntD) | **NOT PRESENT** | — | Custom primitives live in `client/src/shared/components/ui/index.jsx` |
| **Icon Library** (Lucide, Heroicons, Phosphor, React Icons) | **NOT PRESENT** (npm) / **Material Symbols Outlined** (CDN) | CDN variable font | Loaded via Google Fonts in `client/index.html:15`. Raw Unicode emojis are also used extensively. (`lucide-react` is imported only in orphaned `layouts/*.tsx` and is not installed.) |
| **Charting Library** (Recharts, Chart.js, D3, ECharts) | **NOT PRESENT** | — | Hand-rolled SVG + Framer Motion charts (`AnimatedChart.jsx`, `VisualLearning.jsx`) and CSS flex bar charts |
| **Toast / Notification Library** (Sonner, react-hot-toast) | **NOT PRESENT** | — | Uses inline `.alert` banners and `Gamification.jsx` overlays |
| **3D / WebGL / Lottie / GSAP** | **NOT PRESENT** | — | 3D/particle backgrounds use vanilla HTML5 2D `<canvas>` (`Futuristic3DBg.jsx`, `NeuralBg.jsx`) |

### 1.2 Client Folder Structure (`-DREAM-WAVE/client/src/`, 2–3 levels deep)

```text
-DREAM-WAVE/client/
├── index.html                        # Loads /src/main.jsx, 8 Google Fonts, Material Symbols, FOUC theme script
├── package.json
├── tailwind.config.js                # darkMode: 'class', Stitch CSS var tokens, wave/ink palettes
├── vite.config.js                    # Active Vite config (port 5173, /api -> 127.0.0.1:5001, @shared/@student/@institution/@company)
├── vite.config.ts                    # Duplicate stale config (proxies to :5000, no aliases)
├── public/
│   ├── favicon.svg                   # Unused custom SVG wave icon (overridden in index.html by inline emoji SVG)
│   ├── robots.txt & _redirects
│   └── fonts/                        # 5 static NotoSans .ttf files (used exclusively by @react-pdf/renderer)
└── src/
    ├── main.jsx / App.jsx / AppRouter.jsx   # Active entry & root router
    ├── index.css                     # 806-line global CSS (Tailwind directives + Stitch 4-theme matrix + V10 theme)
    ├── modules/
    │   ├── admin/pages/              # AdminLogin.jsx, AdminDashboard.jsx
    │   ├── career/                   # components/, hooks/, pages/ (4), styles/career.css (952 lines)
    │   ├── companies/                # Public company directory: components/ (2), pages/ (5)
    │   ├── company/                  # Authenticated Company portal: components/ (2), layouts/ (2), pages/ (21), routes.jsx, services/, styles/, theme.js
    │   ├── digital-library/          # components/ (7), pages/ (6), services/, styles/library.css (400 lines)
    │   ├── discovery/                # components/ (1), pages/ (3)
    │   ├── institution/              # Authenticated Institution portal: components/ (3), hooks/, layouts/ (2), pages/ (21), routes.jsx, services/, styles/, theme.js
    │   ├── institutions/             # Public institution directory: components/ (2), pages/ (3)
    │   ├── profiles/pages/           # Empty directory
    │   ├── search/pages/             # SearchPage.jsx
    │   └── student/                  # Authenticated Student portal:
    │       ├── components/           # AnimatedChart, CinematicPlayer, LessonVideoEngine, MessageRenderer, VisualLearning + community/ (8), dashboard/ (1), goals/ (1), intelligence/ (1), planner/ (1), profile/ (7), roadmap/ (1), tasks/ (1)
    │       ├── hooks/                # 7 hooks (useCommunity, useFocusSession, useIntelligence, useMentor, usePlanner, useStudentProfile, useTasks)
    │       ├── layouts/              # StudentLayout.jsx, StudentSidebar.jsx
    │       ├── pages/                # 32 page/PDF files
    │       ├── routes.jsx
    │       ├── styles/               # 18 separate CSS files
    │       └── theme.js
    ├── shared/
    │   ├── auth/                     # portalSession.js, usePortalAuth.js
    │   ├── components/               # animations/ (4), auth/ (4 + 2 css), platform/ (2 + 1 css), portal/ (1), ui/ (index.jsx + css), DownloadPdfButton, ErrorBoundary, Gamification, SeoHead, ThemeToggle
    │   ├── context/                  # AuthContext.jsx, PlatformDataContext.jsx, ThemeContext.jsx
    │   ├── firebase/                 # config.js
    │   ├── hooks/                    # useNotifications, usePdfExport, useScrollReveal, useUnifiedSearch
    │   ├── pages/                    # Landing.jsx, StatusPage.jsx, status-pages.css
    │   ├── pdf/                      # PdfDocument, markdownToPdf, pdfComponents, pdfStyles, fonts, fontkitGuard, sanitizeText
    │   ├── services/                 # api.js (727 lines) + 14 domain service wrappers
    │   └── utils/                    # downloadBlob.js, safeUrl.js
    └── [ORPHANED LEGACY TS FILES]    # main.tsx, App.tsx, context/AuthContext.tsx, layouts/{AppLayout,PublicLayout}.tsx,
                                      # services/{api,endpoints}.ts, store/{authStore,themeStore}.ts, styles/index.css, types/index.ts, utils/{assets,cn}.ts
```

### 1.3 How to Run the Client Locally

- **Client only** (from `-DREAM-WAVE/client/`):
  ```powershell
  cd -DREAM-WAVE\client
  npm run dev
  ```
  Runs Vite at **`http://localhost:5173`** (`strictPort: true`, `host: true`) and proxies `/api/*` to `http://127.0.0.1:5001` (configured in `client/vite.config.js`).
- **Client + Backend Server together** (from `-DREAM-WAVE/`):
  ```powershell
  cd -DREAM-WAVE
  npm run dev:legacy
  ```
  *(Note: Root `npm run dev` starts `server` + unused Next.js `web/`, NOT `client/`. Use `npm run dev:legacy` or `npm run client` + `npm run server`.)*
- **Environment variables:** Copy `-DREAM-WAVE/client/.env.example` to `.env.local` if pointing to a remote backend (`VITE_API_URL`) or Firebase keys (`VITE_FIREBASE_*`). For local dev with Vite proxy, `/api` works out of the box.

---

## 2. SCREEN INVENTORY

> **Live Browser Check Note:** Port `5173` was already bound locally during this audit (`strictPort: true` reported port in use). Automated Chrome DevTools verification could not connect because Chrome remote debugging (`DevToolsActivePort`) was not enabled on the host machine, so live visual inspection was skipped. Every route URL below is verified directly from `AppRouter.jsx` and the three portal route files for direct screenshot capture at `http://localhost:5173`.

### 2.1 Public, Auth, Discovery, Search, Directories & Digital Library (28 Routes)

| Route Path | Live Local URL | File Path (`client/src/...`) | Portal / Role | One-Line Purpose | Status |
|---|---|---|---|---|---|
| `/` | `http://localhost:5173/` | `shared/pages/Landing.jsx` | Public | Split-screen dark portal selector (Student/College/Company) with direct login & forgot-password OTP flow. | **Fully built** (no links to public catalog) |
| `/login` | `http://localhost:5173/login` | `shared/pages/Landing.jsx` | Public | Alias for Landing portal login screen. | **Fully built** |
| `/student/login` | `http://localhost:5173/student/login` | `modules/student/pages/Login.jsx` | Public -> Student | Student portal sign-in wrapping `PortalLoginForm` (`#8B5CF6`). | **Fully built** (wrapper) |
| `/student/signup` | `http://localhost:5173/student/signup` | `modules/student/pages/Signup.jsx` | Public -> Student | Student registration form (name, email, password). | **Fully built** (hardcoded orange theme) |
| `/institution/login` | `http://localhost:5173/institution/login` | `modules/institution/pages/Login.jsx` | Public -> Institution | Institution portal sign-in wrapping `PortalLoginForm`. | **Fully built** (wrong orange accent) |
| `/institution/signup` | `http://localhost:5173/institution/signup` | `modules/institution/pages/Signup.jsx` | Public -> Institution | Two-step institution signup wrapping `PortalSignupForm`. | **Fully built** |
| `/company/login` | `http://localhost:5173/company/login` | `modules/company/pages/Login.jsx` | Public -> Company | Company portal sign-in wrapping `PortalLoginForm`. | **Fully built** |
| `/company/signup` | `http://localhost:5173/company/signup` | `modules/company/pages/Signup.jsx` | Public -> Company | Two-step company signup wrapping `PortalSignupForm`. | **Fully built** |
| `/admin/login` | `http://localhost:5173/admin/login` | `modules/admin/pages/AdminLogin.jsx` | Public -> Admin | Admin sign-in wrapping `PortalLoginForm` (no signup). | **Fully built** (shows unused portal switcher tabs) |
| `/discover` | `http://localhost:5173/discover` | `modules/discovery/pages/DiscoveryPage.jsx` | Public / Auth | Unified discovery hub with 15 content rails, promotion feed, and auth-only AI picks. | **Fully built** (6 rails have unclickable cards) |
| `/discover/:id` | `http://localhost:5173/discover/:id` | `modules/discovery/pages/PromotionDetail.jsx` | Public | Single promotion detail view with external link and engagement counts. | **Partially built** (infinite load on error) |
| `/notifications` | `http://localhost:5173/notifications` | `modules/discovery/pages/NotificationsPage.jsx` | Auth (Shared) | Multi-category notification center with read/pin/archive/priority/delete controls. | **Fully built** |
| `/search` | `http://localhost:5173/search` | `modules/search/pages/SearchPage.jsx` | Public / Auth | Unified debounced search across 16 entity types with 9 URL-synced filters and reporting. | **Fully built** |
| `/institutions` | `http://localhost:5173/institutions` | `modules/institutions/pages/Directory.jsx` | Public | Filterable public institution directory with 3-item compare picker (`dw_compare`). | **Fully built** |
| `/institutions/compare` | `http://localhost:5173/institutions/compare?ids=...` | `modules/institutions/pages/Compare.jsx` | Public | Side-by-side 16-metric comparison table for up to 3 institutions. | **Fully built** |
| `/institutions/:slug` | `http://localhost:5173/institutions/:slug` | `modules/institutions/pages/PublicProfile.jsx` | Public | 10-tab public institution profile with Apply, Follow, Save, AI Insights, Reviews, Contact. | **Partially built** (infinite load on 404/error) |
| `/companies` | `http://localhost:5173/companies` | `modules/companies/pages/Directory.jsx` | Public | Filterable public employer directory with quick chips and 3-item compare picker. | **Fully built** |
| `/companies/compare` | `http://localhost:5173/companies/compare?ids=...` | `modules/companies/pages/Compare.jsx` | Public | Side-by-side 16-metric comparison table for up to 3 companies. | **Fully built** |
| `/companies/:slug` | `http://localhost:5173/companies/:slug` | `modules/companies/pages/PublicProfile.jsx` | Public | 10-tab public company profile with inline jobs/internships, AI Insights, Reviews, Contact. | **Partially built** (infinite load on 404/error) |
| `/companies/jobs/:jobId` | `http://localhost:5173/companies/jobs/:jobId` | `modules/companies/pages/JobDetail.jsx` | Public | Standalone public job listing with Apply & Save actions. | **Partially built** (infinite load on error) |
| `/companies/internships/:internshipId` | `http://localhost:5173/companies/internships/:internshipId` | `modules/companies/pages/InternshipDetail.jsx` | Public | Standalone public internship listing with Apply action (no Save). | **Partially built** (infinite load on error) |
| `/library` | `http://localhost:5173/library` | `modules/digital-library/pages/LibraryHome.jsx` | Public / Auth | Digital Library home with category chips, search, KPIs, personal shelf, and AI/goal rows. | **Fully built** |
| `/library/search` | `http://localhost:5173/library/search` | `modules/digital-library/pages/LibrarySearch.jsx` | Public / Auth | Advanced 7-facet library search with suggestion chips and virtualized book grid. | **Fully built** |
| `/library/books/:id` | `http://localhost:5173/library/books/:id` | `modules/digital-library/pages/BookDetail.jsx` | Public / Auth | Book metadata, cover, rights badge, TOC, `KnowledgeTools`, Read/Save/Download CTAs. | **Partially built / CRASHES** (missing `LibrarySkeleton`/`LibraryState` imports) |
| `/library/collections/:id` | `http://localhost:5173/library/collections/:id` | `modules/digital-library/pages/CollectionDetail.jsx` | Public | Curated reading collection / learning path detail page. | **Partially built** (infinite load on error) |
| `/library/org` | `http://localhost:5173/library/org` | `modules/digital-library/pages/OrgLibraryDesk.jsx` | Auth (`institution`, `company`, `admin`) | Organization publishing desk to submit licensed books and create collections. | **Fully built** |
| `/library/read/:id` | `http://localhost:5173/library/read/:id` | `modules/digital-library/pages/PdfReader.jsx` | Auth | `react-pdf` reader with zoom, dark invert, text search, highlights/notes, auto-indexing, AI Reading Assistant. | **Fully built** |
| `/students/:username` | `http://localhost:5173/students/:username` | `modules/student/pages/PublicPortfolio.jsx` | Public | Public SEO-enabled student portfolio with skills, projects, credentials, and knowledge graph. | **Fully built** |
| `/401`, `/403`, `/500`, `*` | `http://localhost:5173/404` | `shared/pages/StatusPage.jsx` | Public | Error/status screen reading `status` prop or router state message. | **Fully built** |
| `/dev/pdf-test` *(DEV only)* | `http://localhost:5173/dev/pdf-test` | `modules/student/pages/DevPdfTestPage.jsx` | Dev only | Internal `@react-pdf/renderer` Indic/emoji diagnostic harness. | **Fully built** (dev tool) |

### 2.2 Student & Career Portal (33 Protected Routes under `/student/*`)

| Route Path | Live Local URL | File Path (`client/src/...`) | Portal / Role | One-Line Purpose | Status |
|---|---|---|---|---|---|
| `/student/dashboard` | `http://localhost:5173/student/dashboard` | `modules/student/pages/Dashboard.jsx` | Student | Main workspace overview: KPIs, Today's Plan, Plan My Day modal, Deadlines, Insights, Mentor resume. | **Partially built / Buggy** (raw icon strings, broken `InsightGrid` props) |
| `/student/goals` | `http://localhost:5173/student/goals` | `modules/student/pages/Goals.jsx` | Student | Goal CRUD, filters, analytics, milestones, progress logs, notes, and AI Smart Goal Builder. | **Fully built** |
| `/student/roadmap` | `http://localhost:5173/student/roadmap` | `modules/student/pages/Roadmap.jsx` | Student | 8-tab goal-linked learning roadmap editor with AI generation, adaptation diff, and PDF export. | **Fully built** |
| `/student/learn` | `http://localhost:5173/student/learn` | `modules/student/pages/Learn.jsx` | Student | AI Learning Studio generating multi-scene lessons, quiz, SVG mind map, script, and 2 canvas video players. | **Fully built** (layout/quiz/contrast bugs) |
| `/student/tasks` | `http://localhost:5173/student/tasks` | `modules/student/pages/Tasks.jsx` | Student | 5-view task manager (list, kanban, calendar, timeline, analytics) with focus hooks & roadmap generator. | **Fully built** |
| `/student/planner` | `http://localhost:5173/student/planner` | `modules/student/pages/StudyPlanner.jsx` | Student | AI daily/weekly study planner with overload warnings, overdue queue, reschedule, and preferences. | **Fully built** |
| `/student/focus` | `http://localhost:5173/student/focus` | `modules/student/pages/FocusMode.jsx` | Student | Distraction-free Zen focus timer (no `StudentLayout`); requires `?task=<id>`. | **Partially built / Buggy** (dead-ends from sidebar; timer sync freeze bug) |
| `/student/mentor` | `http://localhost:5173/student/mentor` | `modules/student/pages/Mentor.jsx` | Student | Context-aware AI Mentor chat with 4 faith personas (Sage/Arjuna/Grace/Nur), 7 modes, 5 depths. | **Partially built / Buggy** (first message erased on new chat; ignores query params) |
| `/student/intelligence` | `http://localhost:5173/student/intelligence` | `modules/student/pages/IntelligenceHome.jsx` | Student | Unified AI Home with Brain Q&A, Daily Brief, Learning Plan, recommendations, insights, memory. | **Fully built** (duplicates `LearningDashboardPanel`) |
| `/student/daily-life` | `http://localhost:5173/student/daily-life` | `modules/student/pages/DailyLife.jsx` | Student | Daily operating briefing with 4 priority buckets, risk signals, mentor links, and task breakdown. | **Fully built** (mentor deep-links ignored) |
| `/student/personal-ai` | `http://localhost:5173/student/personal-ai` | `modules/student/pages/PersonalOperating.jsx` | Student | Personal AI OS dashboard: 4 health scores, today plan, overload alerts, weekly review, controls. | **Fully built** (overlaps `DailyLife`/`IntelligenceHome`) |
| `/student/knowledge` | `http://localhost:5173/student/knowledge` | `modules/student/pages/KnowledgeCenter.jsx` | Student | Personal Knowledge Graph search, sync, relationship edge evidence explorer, and grounded Q&A. | **Fully built** |
| `/student/agent` | `http://localhost:5173/student/agent` | `modules/student/pages/AgentWorkspace.jsx` | Student | Multi-agent specialist network & classic tool-plan runner with live debounced plan preview & confirmations. | **Fully built** |
| `/student/workflows` | `http://localhost:5173/student/workflows` | `modules/student/pages/WorkflowCenter.jsx` | Student | Autonomous project workflow planner/executor with pending write approvals, pause/resume, event log. | **Partially built** ("Edit plan" sends hardcoded dummy override) |
| `/student/memory` | `http://localhost:5173/student/memory` | `modules/student/pages/MemoryManagement.jsx` | Student | AI Memory 2.0 CRUD, 4 memory toggles, AI proposal approvals, 12 category tabs, archive/forget. | **Fully built** |
| `/student/command-center` | `http://localhost:5173/student/command-center` | `modules/student/pages/CommandCenter.jsx` | Student | AI Command bar with quick command chips, decision feedback/override, progress bottleneck, history. | **Fully built** |
| `/student/research` | `http://localhost:5173/student/research` | `modules/student/pages/ResearchHome.jsx` | Student | Grounded research workspaces list and new project creator. | **Fully built** |
| `/student/research/:id` | `http://localhost:5173/student/research/:id` | `modules/student/pages/ResearchWorkspace.jsx` | Student | 8-tab research workspace (sources, evidence extraction, chat, notes, claims, synthesis, report, CSV). | **Fully built** (no PDF button; `gaps` key bug) |
| `/student/academics` | `http://localhost:5173/student/academics` | `modules/student/pages/AcademicsHome.jsx` | Student | Academic profile, period setup, upcoming exam/assignment priority card, and subject grid. | **Fully built** |
| `/student/academics/subjects/:id` | `http://localhost:5173/student/academics/subjects/:id` | `modules/student/pages/SubjectWorkspace.jsx` | Student | 6-tab subject workspace (overview, AI syllabus extractor, notes, assignments, exams, revision). | **Partially built** (Revision tab is a **Placeholder**; dumps raw JSON) |
| `/student/reports` | `http://localhost:5173/student/reports` | `modules/student/pages/Reports.jsx` | Student | 5-step source-grounded R&D Report generator with PDF (`ReportPdf.jsx`) & CSV export. | **Fully built** (eager PDF bundle leak; raw markdown display) |
| `/student/resume` & `/student/career/resume` | `http://localhost:5173/student/career/resume` | `modules/student/pages/Resume.jsx` -> `modules/career/pages/ResumeBuilder.jsx` | Student (Career) | 10-section multi-resume builder, 3 templates, 900ms autosave, live preview, rules ATS scorer, server PDF. | **Fully built** (no generative AI yet) |
| `/student/career` | `http://localhost:5173/student/career` | `modules/career/pages/CareerDashboard.jsx` | Student (Career) | Career Hub with readiness ring, 8 stats, quick actions, applications, and notifications. | **Partially built** (contains "Future AI integration" **Placeholder** card) |
| `/student/career/jobs` | `http://localhost:5173/student/career/jobs` | `modules/career/pages/OpportunityExplorer.jsx` (`JobExplorer`) | Student (Career) | Paginated job search with 7–8 filters, bookmarking, and resume-attached `ApplyDialog`. | **Fully built** |
| `/student/career/internships` | `http://localhost:5173/student/career/internships` | `modules/career/pages/OpportunityExplorer.jsx` (`InternshipExplorer`) | Student (Career) | Paginated internship explorer with filters, bookmarking, and `ApplyDialog`. | **Fully built** |
| `/student/career/applications` | `http://localhost:5173/student/career/applications` | `modules/career/pages/ApplicationTracker.jsx` | Student (Career) | Application pipeline tracker with 8 status filters, 5-step timeline, and withdraw confirmation. | **Fully built** |
| `/student/books` | `http://localhost:5173/student/books` | `modules/student/pages/Books.jsx` | Student | Student bookshelf catalog with search, categories, continue reading, bookmarking, PDF reader launch. | **Partially built** ("AI Discovery" is plain text search) |
| `/student/community` | `http://localhost:5173/student/community` | `modules/student/pages/Community.jsx` | Student | 7-tab social feed with post composer, likes/bookmarks/comments, projects, groups, collaborations. | **Fully built** (sidebar hidden `<1024px`) |
| `/student/profile` | `http://localhost:5173/student/profile` | `modules/student/pages/Profile.jsx` | Student | 10-tab student digital identity & portfolio manager with media uploads and AI profile assistant. | **Fully built** |
| `/student/settings` | `http://localhost:5173/student/settings` | `modules/student/pages/Settings.jsx` | Student | Privacy visibility & 12 toggles, 4 Stitch theme picker, language selector, notifications, device sessions. | **Fully built** (language has no client i18n) |
| `/student/certificates` | `http://localhost:5173/student/certificates` | `modules/student/pages/CertificatesPage.jsx` | Student | Searchable, filterable credentials gallery with file upload and CRUD dialog. | **Fully built** |
| `/student/analytics` | `http://localhost:5173/student/analytics` | `modules/student/pages/AnalyticsPage.jsx` | Student | High-level telemetry with 5 stat cards and 4 horizontal bars (goals, tasks, reports, posts). | **Partially built** (silent error swallowing) |

### 2.3 Institution Portal (19 Protected Routes under `/institution/*`)

| Route Path | Live Local URL | File Path (`client/src/modules/institution/pages/...`) | Portal / Role | One-Line Purpose | Status |
|---|---|---|---|---|---|
| `/institution/dashboard` | `http://localhost:5173/institution/dashboard` | `Dashboard.jsx` | Institution | Campus overview with auto-bootstrap, 12 KPI cards, quick actions, recent admissions/events/announcements. | **Fully built** |
| `/institution/admissions` | `http://localhost:5173/institution/admissions` | `Admissions.jsx` | Institution | Dual-table admissions manager for inbound student applications and manual records. | **Fully built** |
| `/institution/analytics` | `http://localhost:5173/institution/analytics` | `Analytics.jsx` | Institution | 11 KPI cards, CSS progress bars for admissions & course enrollment, top packages, reviews. | **Fully built** |
| `/institution/placements` | `http://localhost:5173/institution/placements` | `Placements.jsx` | Institution | 4 placement summary KPIs above `InstCrudPage` placement records. | **CRUD wrapper + stats** (KPIs stale after CRUD) |
| `/institution/profile` | `http://localhost:5173/institution/profile` | `Profile.jsx` | Institution | Full public campus profile editor (identity, messages, 7 campus areas, coordinates, achievements, social). | **Fully built** (raw camelCase labels; pipe-delimited inputs) |
| `/institution/reports` | `http://localhost:5173/institution/reports` | `Reports.jsx` | Institution | Operational snapshot KPIs, 6 record preview cards, Regenerate, and JSON download. | **Fully built** |
| `/institution/settings` | `http://localhost:5173/institution/settings` | `Settings.jsx` | Institution | Minimal display name, logo/banner URL, and contact form duplicating subset of `Profile.jsx`. | **Partially built** (no password/security controls) |
| `/institution/students` | `http://localhost:5173/institution/students` | `Students.jsx` | Institution | Student enrollment CRUD table & form. | **CRUD wrapper** (`InstCrudPage`) |
| `/institution/faculty` | `http://localhost:5173/institution/faculty` | `Faculty.jsx` | Institution | Faculty directory CRUD with comma-separated `subjects` serialization. | **CRUD wrapper** (`InstCrudPage`) |
| `/institution/departments` | `http://localhost:5173/institution/departments` | `Departments.jsx` | Institution | Academic departments CRUD. | **CRUD wrapper** (`InstCrudPage`) |
| `/institution/courses` | `http://localhost:5173/institution/courses` | `Courses.jsx` | Institution | Courses/programs CRUD with optional external Brochure link per row. | **CRUD wrapper** (`InstCrudPage`) |
| `/institution/events` | `http://localhost:5173/institution/events` | `Events.jsx` | Institution | Campus events CRUD (hackathon, seminar, workshop, conference, etc.). | **CRUD wrapper** (`InstCrudPage`) |
| `/institution/news` | `http://localhost:5173/institution/news` | `News.jsx` | Institution | Campus news CRUD (`promotions` filtered to `category: 'news'`). | **CRUD wrapper** (`InstCrudPage`) |
| `/institution/announcements` | `http://localhost:5173/institution/announcements` | `Announcements.jsx` | Institution | Official announcements CRUD (`promotions` filtered to `category: 'announcement'`). | **CRUD wrapper** (`InstCrudPage`) |
| `/institution/promotions` | `http://localhost:5173/institution/promotions` | `Promotions.jsx` | Institution | Multi-category Discovery promotions CRUD (11 categories). | **CRUD wrapper** (`InstCrudPage`) |
| `/institution/gallery` | `http://localhost:5173/institution/gallery` | `Gallery.jsx` | Institution | Campus image URL list/add/delete (no image preview or upload). | **CRUD wrapper** (`InstCrudPage`) |
| `/institution/videos` | `http://localhost:5173/institution/videos` | `Videos.jsx` | Institution | Campus video URL list/add/delete (no video preview or upload). | **CRUD wrapper** (`InstCrudPage`) |
| `/institution/scholarships` | `http://localhost:5173/institution/scholarships` | `Scholarships.jsx` | Institution | Scholarship programs CRUD. | **CRUD wrapper** (`InstCrudPage`) |
| `/institution/research` | `http://localhost:5173/institution/research` | `Research.jsx` | Institution | Research projects & publications CRUD. | **CRUD wrapper** (`InstCrudPage`) |

### 2.4 Company Portal (19 Protected Routes under `/company/*`)

| Route Path | Live Local URL | File Path (`client/src/modules/company/pages/...`) | Portal / Role | One-Line Purpose | Status |
|---|---|---|---|---|---|
| `/company/dashboard` | `http://localhost:5173/company/dashboard` | `Dashboard.jsx` | Company | Executive hiring/org overview with auto-bootstrap, 10 metrics, quick actions, notifications. | **Fully built** |
| `/company/applications` | `http://localhost:5173/company/applications` | `Applications.jsx` | Company | Candidate application pipeline with status filter, resume link, Shortlist/Interview/Hire/Reject actions. | **Fully built** |
| `/company/candidates` | `http://localhost:5173/company/candidates` | `Candidates.jsx` | Company | Client-side deduplicated applicant directory grouped by `studentId` with search. | **Fully built** (no error state) |
| `/company/analytics` | `http://localhost:5173/company/analytics` | `Analytics.jsx` | Company | 8 KPI cards, CSS bars for applications by status, top jobs, and internship performance. | **Fully built** |
| `/company/profile` | `http://localhost:5173/company/profile` | `Profile.jsx` | Company | Full public company & careers page editor (culture, techStack, branches/offices, social). | **Fully built** (raw camelCase labels; pipe-delimited inputs) |
| `/company/reports` | `http://localhost:5173/company/reports` | `Reports.jsx` | Company | Operational hiring summary counters with Regenerate and JSON download. | **Partially built** (summary counters only) |
| `/company/settings` | `http://localhost:5173/company/settings` | `Settings.jsx` | Company | Minimal display name, logo/banner URL, and contact subset of `Profile.jsx`. | **Partially built** (never clears stale `msg`/`error`) |
| `/company/followers` | `http://localhost:5173/company/followers` | `Followers.jsx` | Company | Read-only table of students following the company. | **Fully built** |
| `/company/jobs` | `http://localhost:5173/company/jobs` | `Jobs.jsx` | Company | 18-field job postings CRUD. | **CRUD wrapper** (`CompanyCrudPage`; inline `mapRow` loop risk) |
| `/company/internships` | `http://localhost:5173/company/internships` | `Internships.jsx` | Company | 15-field internships CRUD with skills/boolean normalization. | **CRUD wrapper** (`CompanyCrudPage`; inline `mapRow` loop risk) |
| `/company/interviews` | `http://localhost:5173/company/interviews` | `Interviews.jsx` | Company | Interview scheduling CRUD (`datetime-local`, venue/meetingUrl, feedback, status). | **CRUD wrapper** (`CompanyCrudPage`) |
| `/company/departments` | `http://localhost:5173/company/departments` | `Departments.jsx` | Company | Company departments CRUD. | **CRUD wrapper** (`CompanyCrudPage`) |
| `/company/employees` | `http://localhost:5173/company/employees` | `Employees.jsx` | Company | Employee directory CRUD. | **CRUD wrapper** (`CompanyCrudPage`) |
| `/company/projects` | `http://localhost:5173/company/projects` | `Projects.jsx` | Company | Internal projects CRUD. | **CRUD wrapper** (`CompanyCrudPage`) |
| `/company/training` | `http://localhost:5173/company/training` | `Training.jsx` | Company | Training programs CRUD. | **CRUD wrapper** (`CompanyCrudPage`) |
| `/company/announcements` | `http://localhost:5173/company/announcements` | `Announcements.jsx` | Company | Company announcements CRUD (`promotions` category `'announcement'`). | **CRUD wrapper** (`CompanyCrudPage`) |
| `/company/events` | `http://localhost:5173/company/events` | `Events.jsx` | Company | Career/hiring events CRUD (10 event types). | **CRUD wrapper** (`CompanyCrudPage`) |
| `/company/gallery` | `http://localhost:5173/company/gallery` | `Gallery.jsx` | Company | Company image URL list/add/delete (no thumbnails/upload). | **CRUD wrapper** (`CompanyCrudPage`) |
| `/company/videos` | `http://localhost:5173/company/videos` | `Videos.jsx` | Company | Company video URL list/add/delete (no preview/upload). | **CRUD wrapper** (`CompanyCrudPage`) |

### 2.5 Admin Portal (1 Protected Route)

| Route Path | Live Local URL | File Path (`client/src/...`) | Portal / Role | One-Line Purpose | Status |
|---|---|---|---|---|---|
| `/admin` | `http://localhost:5173/admin` | `modules/admin/pages/AdminDashboard.jsx` | Admin | 16-tab monolithic moderation & operations console (Overview, Analytics, Approvals, Users, Institutions, Companies, Books, Jobs, Internships, Courses, Events, Scholarships, Reviews, Reports, Security, Notifications). | **Partially built** (4 tabs read-only; no logout; broken empty state; no tab loader) |

*(Legacy redirect routes preserved in `AppRouter.jsx` & `modules/company/routes.jsx`: `/i/:slug` -> `/institutions/:slug`, `/c/:slug` -> `/companies/:slug`, `/college/*` -> `/institution/*`, `/signup` -> `/student/signup`, `/dashboard`, `/goals`, `/roadmap`, `/learn`, `/tasks`, `/mentor`, `/reports`, `/resume`, `/books`, `/community`, `/profile`, `/settings`, `/certificates`, `/analytics` -> `/student/*`, plus 11 legacy company sub-route aliases.)*

### 2.6 Main User Flows per Portal

1. **Public / Discovery / Library Flow:**
   `/` (portal selector & direct sign-in; lacks navigation links to public catalog) -> Direct visit to `/discover`, `/search`, `/institutions`, `/companies`, or `/library` -> Browse/filter directories or compare up to 3 orgs (`/institutions/compare`, `/companies/compare`) -> View 10-tab public profile (`/institutions/:slug`, `/companies/:slug`) or job/internship detail -> Unauthenticated interactive actions (Apply, Follow, Save, Review) hard-redirect via `window.location.href = '/student/login'`; Contact form works anonymously. Library users browse `/library` -> `/library/books/:id` -> `/library/read/:id` (PDF blob requires auth).
2. **Student Portal Flow:**
   `/student/login` or `/student/signup` -> `PrivateRoute` (`roles=['student']`) -> `/student/dashboard` -> Core loops:
   - *Learning:* `/student/goals` (Smart Goal Builder) -> `/student/roadmap` (AI Generate + PDF export) -> `/student/tasks` (Kanban/List/Calendar + generate from roadmap) -> `/student/planner` (Daily/Weekly AI schedule) -> `/student/focus?task=:id` -> `/student/learn` (AI Studio lessons/video/quiz) & `/student/academics` -> `/student/academics/subjects/:id`.
   - *AI & Research:* `/student/mentor` (Sage/Arjuna/Grace/Nur chat), `/student/intelligence`, `/student/daily-life`, `/student/personal-ai`, `/student/command-center`, `/student/agent`, `/student/workflows`, `/student/memory`, `/student/knowledge`, `/student/research` -> `/student/research/:id` -> `/student/reports`.
   - *Career & Social:* `/student/profile` (10 tabs + `/students/:username`) -> `/student/career` -> `/student/career/resume` -> `/student/career/jobs` & `/internships` -> `/student/career/applications` -> `/student/community`.
3. **Institution Portal Flow:**
   `/institution/signup` (2-step `portalInit` -> `portalComplete`) or `/institution/login` -> `PrivateRoute` (`roles=['institution']`) -> `/institution/dashboard` (auto-calls `POST /institution/bootstrap`) -> Manage public profile (`/institution/profile` -> live at `/institutions/:slug`), review inbound student applications (`/institution/admissions`), CRUD academic & campus modules (`students`, `faculty`, `departments`, `courses`, `placements`, `scholarships`, `research`, `events`, `news`, `announcements`, `promotions`, `gallery`, `videos`), view `/institution/analytics` & JSON `/institution/reports`.
4. **Company Portal Flow:**
   `/company/signup` (2-step) or `/company/login` -> `PrivateRoute` (`roles=['company']`) -> `/company/dashboard` (auto-calls `POST /company/bootstrap`) -> Post Jobs/Internships -> Manage `/company/applications` pipeline (Shortlist/Interview/Hire/Reject) -> View deduplicated `/company/candidates` & schedule `/company/interviews` -> Manage org (`departments`, `employees`, `projects`, `training`) & brand (`announcements`, `events`, `gallery`, `videos`, `followers`, `/company/profile` -> live at `/companies/:slug`) -> View `/company/analytics` & JSON `/company/reports`.
5. **Admin Portal Flow:**
   `/admin/login` -> `PrivateRoute` (`roles=['admin']`) -> `/admin` -> Switch across 16 tabs to approve/suspend institutions & companies, publish/reject promotions, moderate reviews, manage/suspend users & roles, add/archive books, close jobs, resolve content reports, inspect audit logs, and broadcast in-app notifications.

---

## 3. DESIGN SYSTEM AS IT EXISTS TODAY

### 3.1 Colors

#### A. Stitch UI 4-Theme Matrix (`client/src/index.css:27-139`, `ThemeContext.jsx`)

| CSS Variable | `delulu-daylight` (`:root`, light) | `barely-working` (dark) | `green-flag-energy` (light) | `midnight-intelligence` (dark) | Tailwind Token (`tailwind.config.js`) |
|---|---|---|---|---|---|
| `--bg-canvas` | `#f9f9ff` | `#0f131c` | `#e4fff9` | `#0a1325` | `bg-canvas` |
| `--bg-surface` | `#ffffff` | `#1c2028` | `#ffffff` | `#171f32` | `bg-surface` |
| `--bg-surface-elevated` | `#e7eeff` | `#262a33` | `#d2f5ef` | `#212a3d` | `bg-surface-elevated` |
| `--primary` | `#005f9c` | `#b7c7ea` | `#00685e` | `#aac7ff` | `brand-primary` |
| `--primary-hover` | `#0079c4` | `#5a6988` | `#1c8277` | `#0466c8` | `brand-hover` |
| `--secondary` | `#006878` | `#b3c7f1` | `#2d685f` | `#5de6ff` | `brand-secondary` |
| `--text-heading` | `#001c3b` | `#dfe2ee` | `#00201d` | `#dae2fc` | `content-heading` |
| `--text-body` | `#5a7089` | `#a09fa5` | `#4f6f69` | `#9fb3d1` | `content-body` |
| `--text-muted` | `#707882` | `#c5c6ce` | `#6e7977` | `#8b919e` | `content-muted` |
| `--border-subtle` | `rgba(60, 150, 220, 0.12)` | `rgba(188, 191, 198, 0.12)` | `rgba(110, 168, 158, 0.18)` | `rgba(0, 229, 255, 0.12)` | `border-divider` |
| `--border-focus` | `rgba(0, 95, 156, 0.4)` | `rgba(183, 199, 234, 0.4)` | `rgba(0, 104, 94, 0.4)` | `rgba(34, 211, 238, 0.4)` | `border-focus` |

#### B. Legacy V10 Global & `.dark` Overrides (`client/src/index.css:143-225`)
*Warning: `.dark` appears after the `[data-theme]` blocks at equal specificity `(0,1,0)`, clobbering legacy alias vars (`--bg-primary`, `--bg-card`, `--text-primary`, `--text-muted`, `--purple`, `--accent`, `--border`) for both dark Stitch themes!*
- `:root` additions: `--purple-mid: #7C69DC`, `--purple-light: #6E5BC9`, `--text-disabled: #B5B0C8`, `--success: #059669`, `--warning: #D97706`, `--danger: #DC2626`, `--info: #0284C7`, `--bg-glass: rgba(201,182,228,0.15)`, `--bg-hover: rgba(140,122,230,0.08)`, `--border-purple: rgba(140,122,230,0.35)`, `--border-hover: rgba(140,122,230,0.5)`.
- `.dark` overrides: `--bg-primary: #0A0D14`, `--bg-secondary: #111625`, `--bg-card: rgba(17,22,37,0.88)`, `--bg-elevated: #182032`, `--purple: #9D8DF1`, `--purple-mid: #8C7AE6`, `--purple-light: #B4A7F7`, `--accent: #9D8DF1`, `--accent-hover: #B4A7F7`, `--text-primary: #F1F3F9`, `--text-secondary: #A6B0C3`, `--text-muted: #6C768A`, `--text-disabled: #4B5565`, `--border: rgba(255,255,255,0.09)`, `--success: #10B981`, `--warning: #F59E0B`, `--danger: #EF4444`, `--info: #38BDF8`.
- Tailwind static scales (`tailwind.config.js:25-45`): `wave-50..950` (`#f0fdfa` to `#042f2e`), `ink-50..950` (`#f8fafc` to `#020617`).

#### C. Portal-Isolated Hardcoded Palettes (Do NOT respond to Stitch themes)
- **Institution (`modules/institution/theme.js`, `institution.css`):** Hardcoded light — `--inst-bg: #F8FAFC`, `--inst-card: #FFFFFF`, `--inst-navy: #1E3A5F`, `--inst-blue: #2563EB`, `--inst-blue-light: #3B82F6`, `--inst-emerald: #059669`, `--inst-text: #0F172A`, `--inst-muted: #64748B`, `--inst-border: #E2E8F0`, sidebar gradient `#0B1B33 -> #132A4A`.
- **Company (`modules/company/theme.js`, `company.css`):** Hardcoded dark — base `#070B14`, sidebar `#0B1220`, `--company-surface: rgba(15,23,42,0.72)`, `--company-accent: #2563EB`, `--company-accent-2: #1D4ED8`, `--company-accent-light: #60A5FA`, `--company-text: #F8FAFC`, `--company-muted: #94A3B8`, `--company-border: rgba(96,165,250,0.16)`.
- **Digital Library (`modules/digital-library/styles/library.css`):** Global `:root` leak — `--lib-bg: #0B1220`, `--lib-bg-soft: #111827`, `--lib-panel: #151C2C`, `--lib-text: #E8EEF7`, `--lib-muted: #94A3B8`, `--lib-accent: #0EA5A4`, `--lib-accent-2: #38BDF8`, `--lib-warm: #F8FAFC`.
- **Landing / Auth (`Landing.jsx`, `PortalLoginForm.jsx`, `PortalSignupForm.jsx`, `student/pages/Signup.jsx`):** Hardcoded dark `#030712` / `#020817` with accents `#8B5CF6` (Student), `#38BDF8` (College), `#F97316` / `#FF6B00` / `#EA580C` (Company & all Signup forms).
- **Admin (`AdminDashboard.jsx`):** Hardcoded dark `#0B1220`, `#111827`, `#1F2937`, `#38BDF8`, `#93C5FD`, `#9CA3AF`.
- **Career (`modules/career/styles/career.css`):** `--career-cyan: #22d3ee`, `--career-blue: #3b82f6`, `--career-green: #10b981`, plus 100 lines of `.dark .career-*` overrides (`#0b121d`, `#0d1624`, `#cbd5e1`).
- **Platform (`shared/components/platform/platform.css`):** Hardcoded dark slate `#0f172a`, `#111827`, `#1e293b`, `#38bdf8`.
- **Student legacy CSS (`modules/student/theme.js`, `student.css` + 17 student CSS files):** Lavender/periwinkle palette (`#8C7AE6`, `#A7D8F0`, `#3A3153`, `#5D5477`, `#8B84A3`, `#F8F6FC`, `#F3EEFA`).

#### D. Hardcoded Hex Sprawl
Static codebase scan found **240 unique hard-coded hex values** across active `.js`/`.jsx`/`.css` files. Most frequent: `#3A3153` (116x), `#64748B` (98x), `#94A3B8` (82x), `#FFFFFF`/`#FFF` (135x), `#8C7AE6` (58x), `#5D5477` (51x), `#8B5CF6` (50x), `#CBD5E1` (45x), `#2563EB` (43x), `#E2E8F0` (43x), `#38BDF8` (41x), `#8B84A3` (37x), `#F8FAFC` (36x), `#10B981` (29x), `#C084FC` (27x).

### 3.2 Typography

- **Google Fonts loaded in `client/index.html:14` (8 families, weights 400–700):** `Outfit` + `Plus Jakarta Sans` (`delulu-daylight`), `Sora` + `IBM Plex Sans` (`barely-working`), `Lexend` + `Be Vietnam Pro` (`green-flag-energy`), `Space Grotesk` + `Manrope` (`midnight-intelligence`).
- **Additional runtime CSS `@import` fonts:** `Libre Franklin` & `Source Sans 3` (`institution.css:1`), `DM Sans` & duplicate `IBM Plex Sans` (`company.css:1`), duplicate `DM Sans` & `Source Serif 4` (`library.css:1`). **12 Google Font families loaded total.**
- **Local fonts (`client/public/fonts/`):** 5 static `.ttf` Noto Sans files (Regular, Bold, Italic, Devanagari, Telugu) — used **only** by `@react-pdf/renderer`, never loaded for web UI.
- **Unloaded fonts referenced in CSS/JSX:** `'Inter'` (`index.css:247`, `Landing.jsx:75`, `PortalLoginForm.jsx:55`, `PortalSignupForm.jsx:84`), `'JetBrains Mono'` & `'Fira Code'` (`index.css:505`).
- **Critical Font Override Bug (`index.css:7-12` vs `index.css:246-259`):** Line 10 sets `body { font-family: var(--font-body); }`, which is immediately overwritten at line 247 by `body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; }` — disabling theme-switched fonts everywhere that does not explicitly use Tailwind `font-body`/`font-heading`. Also `font-weight: 800`/`900` is used across headings while Google Fonts only loads up to `700`.
- **Global Type Scale (`index.css:281-286`):** `html: 16px`, `h1: clamp(1.5rem, 3vw, 2rem) / 800`, `h2: clamp(1.125rem, 2.5vw, 1.5rem) / 700`, `h3: 1.0625rem / 600`, `h4: 0.9375rem / 600`, `p: 0.9rem`, `small: 0.8rem`.
- **Micro-font Anomalies:** `career.css`, `library.css`, `platform.css`, and `NotificationsPage.jsx` use unreadable sub-11px sizes (`0.48rem–0.68rem`, i.e., `7.7px–10.9px`).

### 3.3 Spacing, Border Radius, Shadows & Breakpoints

- **Border Radius:** Stitch `--radius-card` (`1.75rem` / `1.625rem` / `1.5rem`, mapped to Tailwind `rounded-stitch`); V10 CSS `--r-xs: 6px`, `--r-sm: 10px`, `--r: 14px`, `--r-lg: 18px`, `--r-xl: 26px`, `--r-2xl: 34px`; Institution cards `14px`, Company cards `16px`, Auth cards `24px–25px`, Tailwind `rounded-xl` (`12px`) / `rounded-2xl` (`16px`).
- **Shadows:** CSS `--shadow-sm`, `--shadow`, `--shadow-lg`, `--shadow-purple`, `--shadow-glow`; Tailwind `shadow-glass`, `shadow-oceanic`, `shadow-oceanicLg`, `shadow-oceanicSm`. **Invalid Tailwind v4 utilities in v3.4:** `shadow-xs` (`ThemeToggle.jsx:50,78`, `StudentLayout.jsx:118,157`), `backdrop-blur-xs` (`StudentLayout.jsx:86`), and `pb-safe` (`StudentLayout.jsx:186`) generate no CSS in Tailwind v3.4.19.
- **Content Max Widths:** Student `1440px`, Institution & Company `1240px`, Global `.container` `1200px`, Library `1180px`, Admin `1100px`.
- **Breakpoints (25+ ad-hoc values across 29 CSS files):** `360px`, `450px`, `480px`, `520px`, `600px`, `640px`, `680px`, `700px`, `720px`, `760px`, `768px`, `780px`, `800px`, `820px`, `840px`, `899px/900px`, `950px`, `960px`, `980px`, `1024px`, `1080px`, `1100px`, `1180px`, `1280px`, `1300px`, `1320px`. Sidebar collapse breakpoints disagree across portals (`768px` Student, `800px` Admin, `900px` Institution & Company).

### 3.4 Dark / Light Mode Implementation

- **Implemented:** Yes, via `ThemeContext.jsx` + `data-theme` attribute + `.dark` class on `<html>`, persisted to `localStorage['dreamwave_theme']` (default `'delulu-daylight'`) and synced to backend via `profileApi.preferences({ theme })`. Inline FOUC-prevention script runs in `client/index.html:17-29`.
- **Coverage Gaps:**
  - `ThemeToggle` is only rendered inside the **Student portal** (`StudentLayout`, `StudentSidebar`, `Settings.jsx`).
  - **Permanently dark portals (ignore light themes):** Company, Admin, Discovery, Search, Digital Library, Landing, and all Login/Signup pages.
  - **Permanently light portals (ignore dark themes):** Institution portal, Public Institutions Directory/Compare/Profile, Public Companies Directory/Compare/Profile.
  - `.theme-transition` CSS class (`index.css:228-242`) is dead code (never added to DOM by `ThemeContext`).

### 3.5 Major Design System Inconsistencies

1. **Four competing styling paradigms:** Tailwind + Stitch tokens (`StudentLayout`, `StudentSidebar`, `ThemeToggle`, `Mentor`, `Dashboard`) vs legacy `index.css` utilities + 18 module CSS files (`Goals`, `Roadmap`, `Tasks`, `Planner`, `Career`, `Library`) vs custom prefixed CSS (`institution.css`, `company.css`) vs 1,346 raw inline `style={{}}` blocks (`Landing`, `PortalLoginForm`, `AdminDashboard`, `Learn`, public directories).
2. **Hardcoded purple `.btn-primary` (`index.css:329`):** Uses `linear-gradient(135deg, #8C7AE6, #7C69DC)` instead of `var(--primary)`, clashing with Ocean Blue (`delulu-daylight`) and Mint Teal (`green-flag-energy`).
3. **Conflicting Portal Accent Colors:** `Landing.jsx` uses `#38BDF8` (cyan) for Institution, `InstitutionLogin.jsx:19` passes `#F97316` (orange), `PortalSignupForm.jsx` ignores its `_accent` prop and hardcodes `#F97316`/`#FF6B00` for both Institution & Company, while Institution interior is Navy/Blue (`#1E3A5F`/`#2563EB`) and Company interior is Dark Blue (`#2563EB`).
4. **Dead CSS scope in `student.css`:** `.student-module` is only applied on `student/pages/Login.jsx`, never on `StudentLayout.jsx`, so all responsive and focus rules scoped to `.student-module` in `student.css:111-172` never execute inside the Student portal.
5. **Broken `skeleton` override (`index.css:385` vs `627`):** The light-mode lavender `.skeleton` rule is overwritten later in the same file by a dark-mode `rgba(255,255,255,0.04)` gradient, rendering skeletons nearly invisible on light themes.
6. **Invalid CSS color concatenation in `AIOrb.jsx`:** `Mentor.jsx:250` passes `color="var(--primary)"` to `AIOrb`, which builds `${color}ff` (`var(--primary)ff`), invalidating orb gradients and glow shadows.

---

## 4. COMPONENT INVENTORY

### 4.1 Reusable Components

| Category | File Path (`client/src/...`) | Exports | Adoption & Notes |
|---|---|---|---|
| **Core UI Primitives** | `shared/components/ui/index.jsx` (+ `shared-ui.css`) | `Card`, `Button`, `FormField`, `DataTable`, `Dialog`, `LoadingState`, `ErrorState`, `EmptyState` | Used in Student (27+ files), Career (6), `NotificationsPage`, `UnifiedSearchResults`, `DeviceSessions`. **0 usage** in Institution, Company, or Admin. `DataTable` has **0 consumers** anywhere. `FormField` does not bind `htmlFor` to child inputs. |
| **Theme Switcher** | `shared/components/ThemeToggle.jsx` | `ThemeSelector`, `ThemeToggle` | `segmented` & `dropdown` variants. Student portal only. |
| **Auth Forms & Security** | `shared/components/auth/PortalLoginForm.jsx` | `PortalLoginForm` | 610-line split login + OTP + forgot-password flow. |
| | `shared/components/auth/PortalSignupForm.jsx` | `PortalSignupForm` | 2-step org signup (ignores `_accent` prop). |
| | `shared/components/auth/OtpInput.jsx` (+ `otp-input.css`) | `OtpInput`, `mapOtpError` | 6-digit OTP box grid with paste & keyboard nav. |
| | `shared/components/auth/DeviceSessions.jsx` (+ `device-sessions.css`) | `DeviceSessions` | Active session list + revoke confirmation `Dialog`. |
| **Animations & Gamification** | `shared/components/animations/AIOrb.jsx` | `AIOrb` | Framer Motion orb (`idle`/`thinking`/`responding`/`neural`). |
| | `shared/components/animations/Futuristic3DBg.jsx` | `Futuristic3DBg` | Fullscreen 2D canvas 3D octahedron + 70–75 particles. |
| | `shared/components/animations/NeuralBg.jsx` | `NeuralBg` | Container 2D canvas node network. |
| | `shared/components/animations/TaskCompleteEffect.jsx` | `XPBurst`, `ConfettiBurst`, `AnimatedCheckmark`, `SkillMasteredCard` | Only `XPBurst` & `ConfettiBurst` used (`Tasks.jsx`). |
| | `shared/components/Gamification.jsx` | `XPBurst`, `AchievementBanner`, `TaskCompleteCelebration`, `StreakFlame`, `XPRing`, `useGamification`, `GamificationProvider` | `GamificationProvider` is a **no-op** (`<>{children}</>`); only `XPRing` is imported (`StudentSidebar.jsx`). |
| **Utilities & Platform** | `shared/components/ErrorBoundary.jsx` | `ErrorBoundary` | Top-level React error boundary (`main.jsx`). |
| | `shared/components/DownloadPdfButton.jsx` | `DownloadPdfButton` | PDF export CTA with loading state. |
| | `shared/components/SeoHead.jsx` | `SeoHead` | Used only by `PublicPortfolio.jsx`. |
| | `shared/components/platform/NotificationItem.jsx` | `NotificationItem` | Used by `NotificationsPage.jsx`. |
| | `shared/components/platform/UnifiedSearchResults.jsx` | `UnifiedSearchResults`, `SearchSuggestions` | Used by `SearchPage.jsx`. |
| | `shared/components/portal/PublicProfileActions.jsx` | `PublicProfileActions` | Follow/Bookmark/Share/Review bar (dark input clash on light profiles). |
| **Institution Portal** | `modules/institution/components/InstCrudPage.jsx` | `InstCrudPage` | Generic search/create/edit/delete table powering 13 Institution pages. |
| | `modules/institution/components/InstPageHeader.jsx`, `InstStatCard.jsx` | `InstPageHeader`, `InstStatCard` | Portal header and KPI card. |
| **Company Portal** | `modules/company/components/CompanyCrudPage.jsx` | `CompanyCrudPage` | Generic search/create/edit/delete table powering 11 Company pages. |
| | `modules/company/components/CompanyPageHeader.jsx` | `CompanyPageHeader`, `CompanyMetricGrid` | Portal header and KPI grid. |
| **Public Directories & Discovery** | `modules/companies/components/{CompanyCard,SeoHead}.jsx` | `CompanyCard`, `SeoHead` | Hardcoded light white cards + SEO. |
| | `modules/institutions/components/{InstitutionCard,SeoHead}.jsx` | `InstitutionCard`, `TYPE_LABEL`, `SeoHead` | Hardcoded light white cards + SEO. |
| | `modules/discovery/components/DiscoverySection.jsx` | `DiscoverySection`, `DiscoveryCard` | Horizontal scrollable dark slate rails. |
| **Digital Library** | `modules/digital-library/components/*` (7 files) | `BookCard`, `CollectionCard`, `KnowledgeTools`, `GoalResourcePanel`, `LibrarySeo`, `LibrarySkeleton`, `LibraryState`, `VirtualBookGrid`, `MyLibrarySections`, `LibraryInsights`, `ReaderComponents`, `ReadingAssistantPanel` | Full library UI & AI tools kit. |
| **Student & Career Workspaces** | `modules/student/components/*` (26 files), `modules/career/components/*` (2 files) | `AnimatedChart`, `VisualLearning`, `CinematicPlayer`, `LessonVideoEngine`, `MessageRenderer`, `DashboardWidgets`, `GoalWorkspace`, `RoadmapWorkspace`, `TaskWorkspace`, `PlannerWorkspace`, `IntelligenceWidgets`, `Community` panels (8), `Profile` panels/dialogs (7), `CareerWorkspace`, `ResumeWorkspace` | Domain-specific workspace assemblies (many 400–974 lines). |

### 4.2 Duplicated & Inconsistent Components

1. **4 separate `SeoHead` implementations:** `shared/components/SeoHead.jsx`, `modules/companies/components/SeoHead.jsx`, `modules/institutions/components/SeoHead.jsx`, `modules/digital-library/components/LibrarySeo.jsx`.
2. **Duplicated CRUD shells & cards:** `CompanyCrudPage.jsx` vs `InstCrudPage.jsx` (~90% identical), `CompanyPageHeader` vs `InstPageHeader`, `CompanyCard` vs `InstitutionCard`, and 4 separate stat card patterns (`InstStatCard`, `CompanyMetricGrid`, `.stat-card`, `DashboardStat`).
3. **Duplicated Gamification effects:** `XPBurst`, Confetti, and Celebration modal exist in **both** `shared/components/Gamification.jsx` and `shared/components/animations/TaskCompleteEffect.jsx` with incompatible props/colors.
4. **Duplicated Login UI:** `shared/pages/Landing.jsx` (804 lines) duplicates nearly the entire split-screen login + OTP + forgot-password JSX of `PortalLoginForm.jsx` (610 lines) instead of composing it.
5. **4 inconsistent Suspense loaders:** `AppRouter.jsx` (`.page-loader` + spinner + text), `student/routes.jsx` (spinner only), `institution/routes.jsx` (plain `#64748B` text, no spinner), `company/routes.jsx` (plain `#94A3B8` text, no spinner).

### 4.3 Layout Structure per Portal

| Portal | Shell Component & Mounting | Top Navbar / Header | Desktop Sidebar | Mobile Navigation | Footer |
|---|---|---|---|---|---|
| **Student** | `StudentLayout.jsx` + `StudentSidebar.jsx` — **manually imported per page** (causes layout remount on route change; `FocusMode.jsx` omits it) | Fixed `64px` (`h-16`) frosted bar: hamburger (`<768px`), global search (`#global-search-input`, `⌘K`), XP/Level pill, Notifications bell, `ThemeToggle` dropdown, avatar | Fixed `72px` hover-expand rail (`hover:w-[260px]`, `>=768px`), 5 groups / **30 links** with Material Symbols, rail footer (`ThemeToggle` segmented + Sign Out) | Framer Motion slide-in drawer (`w-72`) + fixed floating bottom bar (`h-14`, 4 links + Menu) below `768px` | **NOT PRESENT** |
| **Institution** | `InstitutionLayout.jsx` + `InstitutionSidebar.jsx` via persistent `<Outlet />` | Mobile-only sticky topbar (`<=899px`): `☰` + title. No desktop header, search, bell, or theme toggle | Fixed `248px` sticky dark navy sidebar (`>=900px`), 5 groups / 19 text-only links (no icons) + Sign Out | CSS `translateX` drawer (`<=899px`); stays mounted/tabbable when closed | **NOT PRESENT** |
| **Company** | `CompanyLayout.jsx` + `CompanySidebar.jsx` via persistent `<Outlet />` | Mobile-only sticky topbar (`<=899px`): `☰` + title. No desktop header, search, bell, or theme toggle | Fixed `248px` sticky dark `#0B1220` sidebar (`>=900px`), 4 groups / 19 text-only links (no icons) + Sign out | CSS `translateX` drawer (`<=899px`); stays mounted/tabbable when closed | **NOT PRESENT** |
| **Admin** | Inline inside `AdminDashboard.jsx` (no layout shell) | Static `<header>` (`#0B1220`): `← Home`, `"Admin Console"`, Discovery & Notifications links (**no Sign Out**) | CSS Grid `220px 1fr` vertical `<nav>` with 16 tab buttons | **NOT PRESENT** (16 buttons stack vertically above content `<=800px`) | **NOT PRESENT** |
| **Public** | **NOT PRESENT** (orphaned `PublicLayout.tsx` is unused) | No shared navbar; ad-hoc back links per page | **NOT PRESENT** (except `PdfReader` internal sidebar) | **NOT PRESENT** | **NOT PRESENT** |

---

## 5. ANIMATIONS AND INTERACTIONS

### 5.1 Complete Framer Motion Usage Inventory (16 Active `.jsx` Files)

*(3 additional files import `framer-motion` but are orphaned: `App.tsx`, `layouts/AppLayout.tsx`, `layouts/PublicLayout.tsx`.)*

| File (`client/src/...`) | Component(s) | What Is Animated | Key Props / Variants / Transitions |
|---|---|---|---|
| `modules/student/layouts/StudentLayout.jsx` | `motion.div`, `motion.main`, `AnimatePresence` | Mobile backdrop fade; main content page fade-slide | Backdrop: `opacity 0->1->0`. Main: `pageVariants` (`initial: {opacity:0, y:12}`, `animate: {opacity:1, y:0, duration:0.22, ease:[0.4,0,0.2,1]}`, `exit: {opacity:0, y:-6}`) — **`exit` never fires** (not inside `AnimatePresence` with route key). |
| `modules/student/layouts/StudentSidebar.jsx` | `motion.aside` | Mobile drawer slide-in/out | `initial={{ x: -300 }}`, `animate={{ x: 0 }}`, `exit={{ x: -300 }}`, `spring(stiffness: 300, damping: 30)`. |
| `shared/components/ThemeToggle.jsx` | `motion.div`, `AnimatePresence` | Segmented active pill; dropdown menu | Segmented: `layoutId="activeStitchTheme"` `spring(450, 35)` (clashes when mounted twice on `/student/settings`). Dropdown: `opacity/y/scale`, `0.14s easeOut`. |
| `shared/pages/Landing.jsx` | `motion.div`, `motion.button`, `AnimatePresence` | Hero column slide-in, staggered feature cards, auth glass card, error alert, submit button | Hero: `x:-30->0 (0.8s, [0.16,1,0.3,1])`; features: `y:15->0 (delay 0.15*i+0.3)`; card: `scale:0.95, y:20->0 (0.7s)`; button: `whileHover: scale 1.015`, `whileTap: 0.985`. |
| `shared/components/auth/PortalLoginForm.jsx` | `motion.div`, `motion.button` | Split login hero, staggered bullets, form card, submit button | Identical transitions to `Landing.jsx`. |
| `shared/components/auth/PortalSignupForm.jsx` | `motion.div` | Signup card entrance | `initial={{ opacity: 0, y: 20 }}`, `animate={{ opacity: 1, y: 0 }}`. |
| `shared/components/animations/AIOrb.jsx` | `motion.div`, `useAnimation` | Core orb, blur halo, 2 rings, 6 sparks, 3 thinking dots, 7 neural bars | 5 `useAnimation()` controllers + up to 17 `repeat: Infinity` loops (`y`, `scaleY`, `rotate`, `scale`, `opacity`). |
| `shared/components/animations/TaskCompleteEffect.jsx` | `motion.div`, `motion.svg`, `motion.circle`, `motion.path` | 12 confetti particles, XP float-up, SVG checkmark `pathLength`, mastery modal | Confetti `0.7s easeOut`; XP `1.2s easeOut`; Checkmark `pathLength 0->1`; Modal `spring(300, 25)` + trophy wiggle. |
| `shared/components/Gamification.jsx` | `motion.div`, `AnimatePresence` | `XPBurst`, `AchievementBanner` (with shine sweep + 4.5s countdown bar), `TaskCompleteCelebration` | Spring banners (`stiffness: 400–500`), linear 4.5s `scaleX: 1->0` timer bar. |
| `modules/student/pages/Mentor.jsx` | `motion.div`, `AnimatePresence` | Chat message bubble entry | `AnimatePresence initial={false}`, `initial={{ opacity: 0, y: 8 }}`, `animate={{ opacity: 1, y: 0 }}`. |
| `modules/student/pages/Learn.jsx` | `motion.circle`, `motion.line`, `motion.div`, `motion.button`, `motion.span`, `AnimatePresence` | SVG Mind Map (pulsing center ring, `pathLength` lines, spring nodes), Quiz slides & expandable explanation, scene cards, progress bar, loading badges | Infinite SVG radius pulse (`r: [52,58,52]`, `3s`), `whileHover: { x: 4 }`, `height: 0 -> 'auto'`, linear progress width. |
| `modules/student/pages/AnalyticsPage.jsx` | `motion.div` | Staggered stat cards | `opacity: 0->1, y: 10->0`, `delay: i * 0.05`. |
| `modules/student/components/AnimatedChart.jsx` | `motion.div`, `motion.span`, `motion.circle`, `useInView` | Bar chart `scaleY`, progress bar width + infinite shimmer sweep, stat card pulse, donut `strokeDasharray` | Viewport-triggered (`useInView once: true`), elastic bar ease `[0.34,1.56,0.64,1]`, infinite horizontal shimmer `x: ['-100%','200%']`. |
| `modules/student/components/VisualLearning.jsx` | `motion.div`, `useInView` | Flowchart nodes/connectors, hierarchy tree branches, comparison cards | `useInView once: true`, staggered `spring(300, 25)` and `scaleY`/`scaleX` connectors. |
| `modules/student/components/CinematicPlayer.jsx` | `motion.div`, `motion.button`, `AnimatePresence` | Play overlay with pulsing `boxShadow`, seek bar width, scene dot `whileHover: scale 1.4`, completion buttons | Infinite `boxShadow` glow loop (`2s`), `whileTap: scale 0.9`. |
| `modules/student/components/LessonVideoEngine.jsx` | `motion.div`, `motion.button`, `AnimatePresence` | Play overlay with pulsing `boxShadow`, seek bar, scene dot hover, completion buttons | Mirrors `CinematicPlayer.jsx` controls. |

### 5.2 CSS Animations, Canvas Loops & Micro-Interactions

- **20 CSS `@keyframes`:** 19 in `client/src/index.css` (`shimmer`, `spin`, `pageFadeIn`, `fadeIn`, `slideUp`, `scaleIn`, `pulse`, `float`, `gradientShift`, `pulseRing`, `shimmerBar`, `aiPulse`, `xpFlash`, `modalIn`, `orbGlow`, `badgePulse`, `xpRingPulse`, `orbSpark`, `flameDance`) + 1 in `library.css` (`library-shimmer`).
- **CSS Micro-interactions:** `.btn` radial hover glow (`::after`) + lift (`translateY(-2px) scale(1.02)`) + press (`scale(0.97)`); `.card-lift:hover` (`translateY(-5px)`); `.progress-fill::after` continuous shimmer bar (disabled `<=768px`); `.reveal` / `.reveal.visible` IntersectionObserver scroll-reveal (`useScrollReveal.js`).
- **HTML5 2D Canvas Loops (4 engines):** `Futuristic3DBg.jsx` (Landing & Login), `NeuralBg.jsx` (Signup & Learn), `LessonVideoEngine.jsx` (Learn, 960×540 + `speechSynthesis`), `CinematicPlayer.jsx` (Learn, 960×540).

### 5.3 Transitions, Loading, Skeletons, Empty & Error States

- **Page Transitions:** Only `StudentLayout.jsx` animates entrance (`y: 12 -> 0`), and its `exit` variant never runs. Institution, Company, Admin, and Public pages have **no** route transitions (aside from CSS `pageFadeIn` on `.page-content`).
- **Loading & Skeletons:** Student/Career pages largely use `LoadingState` (which uses the broken light-mode `.skeleton`). `LibraryHome`/`LibrarySearch` use custom `LibrarySkeleton`. Institution/Company CRUD pages show inline `"Loading…"` text; `Profile.jsx`/`Settings.jsx` (Inst & Company) and `AdminDashboard.jsx` tab switches have **no loading indicator**.
- **Empty & Error States:** Consistent `EmptyState`/`ErrorState` in Student/Career/Notifications/Search. **Missing or broken** in `PromotionDetail`, `InstitutionPublicProfile`, `CompanyPublicProfile`, `JobDetail`, `InternshipDetail`, `CollectionDetail` (all stuck on `"Loading..."` forever on 404/failure), `AdminDashboard` (`Panel` empty check `!Array.isArray(children)` is always false), `AnalyticsPage` (swallows all errors), and `BookDetail` (crashes before rendering either).

### 5.4 Janky, Heavy, or Inconsistent Animations

- **`Futuristic3DBg.jsx` (Heavy):** Continuous 60fps `rAF` doing `O(n²)` distance checks (`2,775` pairs/frame at `particleCount=75`), 3 full-viewport radial gradient `fillRect` passes, and per-particle `ctx.shadowBlur` on every frame — never pauses when tab is backgrounded (`document.hidden`), ignores `prefers-reduced-motion`, and ignores `devicePixelRatio`.
- **`AIOrb.jsx` & `NeuralBg.jsx`:** Ignore `prefers-reduced-motion` (`useReducedMotion` is not used anywhere in the codebase, so CSS `@media (prefers-reduced-motion: reduce)` does **not** stop Framer Motion or Canvas loops!).
- **Duplicate `layoutId="activeStitchTheme"` (`ThemeToggle.jsx:56`):** Navigating to `/student/settings` mounts two segmented `ThemeToggle` instances simultaneously (sidebar + settings page) sharing the same `layoutId`, causing Framer Motion layout-projection jump artifacts.
- **Unnecessary GPU layer promotion (`index.css:554-556`):** `.card { will-change: transform; transform: translateZ(0); }` promotes *every* card on every page onto its own compositor layer, inflating GPU memory and breaking `position: fixed` descendants inside cards.

---

## 6. UX PROBLEMS DETECTED FROM CODE

### 6.1 Navigation Confusion, Too Many Clicks & Unclear CTAs

1. **Severe Student Sidebar Overload (`StudentSidebar.jsx:8-69`):** **30 navigation links** across 5 groups, including **10+ overlapping AI/planning destinations** (`Dashboard`, `Daily Life`, `My Intelligence`, `AI Command`, `AI Studio`, `AI Mentor`, `AI Agent`, `Workflows`, `AI Memory`, `My Knowledge`, `AI Home`, `Study Planner`) with overlapping copy (`"Personal AI Operating Layer"` appears on both `DailyLife` and `PersonalOperating`). Duplicate Material Symbol `badge` is used for both `Internships` and `Profile`.
2. **Broken Cross-Page Deep Links:** `DailyLife.jsx:122,253`, `IntelligenceWidgets.jsx:305`, and `SubjectWorkspace.jsx:310` navigate to `/student/mentor?action=...&q=...` or `?mode=study`, but `Mentor.jsx` never calls `useSearchParams()` — silently dropping the user's intent. Similarly `SubjectWorkspace.jsx:286` links to `?exam=...` which is never read.
3. **Dead-End Sidebar Route (`FocusMode.jsx`):** Clicking **Focus Mode** in the Student sidebar opens `/student/focus` without `?task=<id>`, hitting a dead-end `EmptyState` with no task picker or link back to Tasks/Planner.
4. **Disconnected Landing Page (`Landing.jsx`):** Provides zero navigation links to public features (`/discover`, `/institutions`, `/companies`, `/library`, `/search`).
5. **Missing Admin Sign Out (`AdminDashboard.jsx:128-133`):** Admin console header has no Logout button.
6. **Duplicate `Cmd/Ctrl+K` Shortcut Collision:** Both `StudentLayout.jsx:39` and `Dashboard.jsx:183` bind global `keydown` for `Cmd/Ctrl+K` on Dashboard, simultaneously focusing the header search input AND opening a modal search dialog.
7. **Unclickable Cards (`DiscoveryPage.jsx:117-151`):** 6 discovery rails (Courses, Events, Scholarships, Hackathons, Competitions, Research) render cards visually identical to linked cards but pass no `to` prop.

### 6.2 Forms Without Validation or Proper Feedback

- **Native browser dialogs:** Blocking `window.confirm()` / `window.prompt()` used in `Profile.jsx`, `CertificatesPage.jsx`, `ResumeBuilder.jsx`, `ApplicationTracker.jsx`, `MemoryManagement.jsx`, `Community.jsx`, `SearchPage.jsx`, `Admissions.jsx`, `InstCrudPage.jsx`, and `CompanyCrudPage.jsx`.
- **Broken date editing in CRUD forms:** `InstCrudPage.jsx:64` and `CompanyCrudPage.jsx:52` pass raw ISO timestamps (`2026-05-01T00:00:00.000Z`) directly into `<input type="date">` / `datetime-local`, which HTML5 clears on edit.
- **Minimal validation in CRUD & Public Contact Forms:** `InstCrudPage` and `CompanyCrudPage` only set `required` on `fields[0]` and default everything to `type="text"` (no `email`/`url` validation). `InstitutionPublicProfile` & `CompanyPublicProfile` contact forms use `type="text"` for email/phone. `Reports.jsx` silently returns if submitted empty.
- **Hostile developer-facing form UX:** Raw camelCase schema keys rendered as visible labels (`brochureUrl`, `chairmanMessage`, `officeTour`, `pdfUrl`, `coverUrl`) in `institution/Profile.jsx`, `company/Profile.jsx`, `OrgLibraryDesk.jsx`; pipe-delimited textareas (`title|year|description`); raw comma-separated Mongo `_id` pasting in `OrgLibraryDesk.jsx:140`.
- **Stale/missing submission feedback:** `company/Settings.jsx:28-36` never clears previous `msg`/`error` on save; `Books.jsx:82-89` (`toggleFavorite`) gives zero feedback; `AdminDashboard.jsx:111-124`, `PublicProfileActions.jsx:31-51`, `Community.jsx:61-69` lack `try/catch` (unhandled rejections).

### 6.3 Missing Loading, Empty, Error States & Runtime UI Bugs

1. **Runtime Crash (`BookDetail.jsx:62-63`):** Renders `<LibrarySkeleton>` and `<LibraryState>` without importing them -> `ReferenceError` on mount.
2. **Broken Student Dashboard Widgets (`Dashboard.jsx` & `DashboardWidgets.jsx`):**
   - `DashboardPanel` renders icon strings (`"wb_sunny"`, `"flag"`, `"history"`, `"bolt"`, `"auto_awesome"`, `"calendar_month"`, `"psychology"`) as literal text (missing `material-symbols-outlined` class).
   - `Dashboard.jsx:526` puts raw emojis (`'✓'`, `'📅'`) inside `<span className="material-symbols-outlined">`.
   - `Dashboard.jsx:415-438` passes `{id, title, message, url}` to `InsightGrid` which expects `{key, label, value, detail, to}`, forcing fallback placeholder text on every load.
3. **Broken `Learn.jsx` Quiz & Layout:** `lg:grid-cols-3` container (`line 720`) has only 2 children (leaving 1/3 of desktop screen blank); `QuizEngine` (`line 151`) compares numeric index `i` to boolean `q.correct` on `true_false` questions so the right answer never highlights green; `generateScript()` has an empty `catch {}`.
4. **Infinite Loaders on 404/Error:** `PromotionDetail`, `InstitutionPublicProfile`, `CompanyPublicProfile`, `JobDetail`, `InternshipDetail`, `CollectionDetail`.
5. **Broken Empty State (`AdminDashboard.jsx:450`):** `!children?.length && !Array.isArray(children)` is always false for `.map()` results.
6. **Silent Failure (`AnalyticsPage.jsx`):** All 4 API calls `.catch(() => ({ data: [] }))`, showing `"Live Data"` with all zeroes on network outage.

### 6.4 Accessibility Gaps

Static scan across 182 `.jsx` files + 29 `.css` files: **`135` `<label>` tags vs only `13` `htmlFor` attributes**; `7` CSS `outline: none` declarations; `354` `aria-*` attributes.

- **Keyboard-Inaccessible Desktop Student Sidebar (`StudentSidebar.jsx:164`):** Expands only on `:hover` (`hover:w-[260px]`), lacks `focus-within:w-[260px]`, and collapsed `<NavLink>` items have no `title` or `aria-label`.
- **Keyboard-Inaccessible Actions:** `Mentor.jsx:232` conversation delete button is `opacity-0 group-hover:opacity-100` (invisible to touch & keyboard users); `InstitutionLayout.jsx` & `CompanyLayout.jsx` keep closed mobile drawers mounted in DOM without `inert` or `aria-hidden`, creating invisible focus traps; `ThemeToggle` segmented variant uses `role="radio"` inside `role="group"` instead of `role="radiogroup"`.
- **Unassociated / Missing Form Labels:** `shared/components/ui/index.jsx` (`FormField`), `Landing.jsx`, `PortalLoginForm.jsx`, `PortalSignupForm.jsx`, `student/Signup.jsx`, `Settings.jsx`, `FocusMode.jsx`, `AcademicsHome.jsx`, `AdminDashboard.jsx`, `Candidates.jsx`, `ReaderComponents.jsx`, `PublicProfileActions.jsx`, and public contact forms.
- **Missing ARIA Roles & `alt` Text:** Portal switcher tabs on `Landing.jsx`/`PortalLoginForm.jsx` lack `tablist`/`tab`/`aria-selected`; error banners on `Landing.jsx`/`PortalLoginForm.jsx` lack `role="alert"`; `PdfReader.jsx:273` progress bar lacks `role="progressbar"`; `PromotionDetail.jsx:23` and `InstitutionPublicProfile.jsx:381` use empty `alt=""` on content photos; password toggles use `👁️` without `aria-label`; `Mentor.jsx:14` uses invalid Material Symbol `cross`.
- **Contrast Failures:** `PublicProfileActions.jsx:72-74` renders `rgba(0,0,0,0.3)` inputs with inherited dark text on light public profiles; `Landing.jsx:500,654` uses `#64748B` at `0.74rem` on dark `#030712`; `library.css` uses `opacity: .82` on `0.57rem` muted text.

### 6.5 Mobile Responsiveness Problems

1. **Horizontal Overflow on Auth Screens (`Landing.jsx:110`, `PortalLoginForm.jsx:90`):** `gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))'` overflows all viewports `< 392px` (e.g., 360px–375px phones); `PortalLoginForm.jsx:296` portal tabs use `whiteSpace: 'nowrap'` with `"College / Institution"` inside a 3-tab row.
2. **Unusable Mobile PDF Reader (`PdfReader.jsx:312`):** Hardcodes `<Page width={Math.round(760 * zoom / 100)} />` regardless of screen width, forcing horizontal pan on all phones/tablets at 100% zoom.
3. **Hidden Mobile Community Features (`Community.jsx:151`):** Entire right sidebar (`CreatorPanel`, Trending, Learning Groups, Student Discovery) is `hidden lg:block` — completely inaccessible below `1024px`.
4. **Admin Console Mobile Wall (`AdminDashboard.jsx:135,440`):** Stacks 16 full-width vertical nav buttons (~700px tall) above main content below `800px` with no drawer.
5. **Sidebar Footer Overflow (`StudentSidebar.jsx:148,243` + `ThemeToggle.jsx:48`):** Segmented `ThemeToggle` has 4 buttons with `min-w-[110px]` (`440px` minimum width) inside a `260px` desktop rail / `288px` mobile drawer.
6. **Hardcoded Multi-Column Grids:** `Reports.jsx:133` (`gridTemplateColumns: '240px 1fr'`), `Learn.jsx:865` (`1fr 1fr`), and `index.css:804` flipping `.grid-4` back from 1 column (`<=640px`) to 2 columns (`<=480px`) with `!important`.

---

## 7. AI FEATURE SCREENS

> **Important Factual Correction:** **"Krishna" is NOT PRESENT anywhere in `client/src/`** (0 matches across the entire client). In the active UI (`modules/student/pages/Mentor.jsx`), the AI Mentor uses four selectable personas: **Sage** (`general`), **Arjuna** (`hindu`/Vedic), **Grace** (`christian`), and **Nur** (`muslim`). Similarly, `/student/reports` is an **R&D Reports** generator backed by `researchService`, not a Career Report screen.

### 7.1 AI Screens Presentation, Transport & Fallback Summary

| AI Feature | File(s) (`client/src/...`) | UI Presentation | Loading / Streaming Behavior | Failure & Fallback UX |
|---|---|---|---|---|
| **AI Mentor / Chat** *(Sage / Arjuna / Grace / Nur)* | `modules/student/pages/Mentor.jsx`, `hooks/useMentor.js`, `components/MessageRenderer.jsx` | 4 faith persona cards + 7 mentor mode pills + 3-col layout (searchable history sidebar, chat pane with `AIOrb` + 5-level depth dropdown + single-line `<input>`, 8 quick-action chips + 4 prompts). No voice, no attachments, no markdown tables/links. | **Request-response only** (`POST /api/mentor/chat`, 90s timeout, **NO SSE/streaming**). Shows `AIOrb state="thinking"` + pulsing composing text + `Stop` button (`AbortController`). | Handles `ERR_CANCELED`, `401`, `429` (appends rate-limit bubble), generic error bubble. **Bug:** `useMentor.js:57,77` wipes the user's first message when auto-creating a new conversation. Unused hook features: `suggestions`, `rename`, `pin`, `saveToMemory`, `clear`. |
| **Roadmap Generator** | `modules/student/pages/Roadmap.jsx`, `components/roadmap/RoadmapWorkspace.jsx`, `RoadmapPdf.jsx` | Goal dropdown + 4 KPI cards + 8 vertical tabs (Overview, Stages, Weekly/Monthly Plans, Resources, Projects, Revision, Assessments). Card/list/form editor — **no flowchart/timeline graph**. Includes AI Generate confirm `Dialog`, Adapt diff `Dialog`, and lazy `@react-pdf/renderer` export. | **Request-response** (`150s` timeout on `/roadmap/generate`, **no streaming**). `LoadingState` + `requestId` race guard. | Amber fallback banner when `data.fallback === true`, AI transparency panel (confirmed vs inferred), PDF auto-retry `safeMode` with dismissible notice. |
| **Resume Builder** | `modules/student/pages/Resume.jsx` -> `modules/career/pages/ResumeBuilder.jsx`, `ResumeWorkspace.jsx` | Top selector bar + 3 templates (`modern`/`classic`/`compact`) + 2-col 10-section editor & live HTML preview + `ATSPanel`. **No generative AI writer exists** — ATS is a deterministic rules/keyword engine explicitly labeled `"Rules engine · AI-ready"`. | 900ms debounced autosave + synchronous `POST /career/resumes/:id/analyze` + server blob PDF download. | Handles `409` concurrent-edit conflict; `ErrorState` banner on load/save failure. |
| **R&D Reports** *(no Career Report screen)* | `modules/student/pages/Reports.jsx`, `ReportPdf.jsx` | Create form + sticky `240px` workspace sidebar + counts + quality review notes + raw unparsed markdown sections + PDF & CSV export. | **5 sequential synchronous REST calls** (`create` -> `collectSources` -> `extractEvidence` -> `synthesize` -> `generateReport`), **no streaming or per-step progress**. | Single `"Generating report…"` button; mid-pipeline failure leaves orphaned workspace in DB; CSV `<a href>` lacks Bearer auth header. |
| **AI Learning Studio** | `modules/student/pages/Learn.jsx`, `LessonVideoEngine.jsx`, `CinematicPlayer.jsx`, `VisualLearning.jsx` | Topic/category/difficulty form + goal chips -> 6 tabs (`Lesson`, `Quiz`, `Mind Map`, `Practice`, `Video Script`, `Resources`) + 2 lazy-loaded 960×540 canvas video players (one with browser `speechSynthesis` TTS). | **Request-response** (`lessonApi.generate()`); displays `AIOrb` + 4 cosmetic staggered badges. | `generateScript()` swallows errors silently (`catch {}`); main error banner on lesson failure. |
| **AI Agent Workspace** | `modules/student/pages/AgentWorkspace.jsx` | Prompt textarea + 7 chips + mode toggle (`Specialist network` hardcoding `READ_ONLY` vs `Classic tool plan`) + 400ms debounced live plan preview + structured result card (facts, inferences, recommendations, conflicts, confirm/cancel writes) + specialist/tool/history cards. | **Request-response** (`agentApi.run` / `runNetwork`, **no streaming**). `LoadingState` + `"Running…"`. | `ErrorState`, partial availability banner (`availability.failed`), human-in-the-loop Confirm/Cancel for write actions. |
| **Workflow Center** | `modules/student/pages/WorkflowCenter.jsx` | Prompt textarea -> 2-col workflow list & step inspector (`AWAITING_APPROVAL` box, Approve/Reject/Edit, Pause/Resume/Cancel, verification, event log). | **Request-response** (`busy` disables buttons). | `ErrorState` with retry + `statusMsg` banner. **Bug:** `"Edit plan"` (`line 170`) hardcodes `{ userOverride: 'Do Task B first' }`. |
| **AI Memory 2.0** | `modules/student/pages/MemoryManagement.jsx` | 4 privacy/memory toggles + summary card + pending AI proposal cards (Remember/Dismiss) + manual creator + search + 12 category filter tabs + inline Edit/Archive/Forget. | **Request-response** (`LoadingState`, `busy`). | `ErrorState` with retry; mutation errors share neutral `message` banner. |
| **Command Center** | `modules/student/pages/CommandCenter.jsx` | Ask textarea + `quickCommands` chips + Today Primary Action with Helpful/Not helpful/Override + Result + Insights + Bottleneck + History. | **Request-response** (`"Thinking…"`). | Synthesizes inline fallback `{ state: 'ERROR', offlineNote }` keeping UI usable; shows `partialFailures`. |
| **AI Home / Daily Life / Personal AI / Knowledge Center** | `IntelligenceHome.jsx`, `DailyLife.jsx`, `PersonalOperating.jsx`, `KnowledgeCenter.jsx` | 4 overlapping personal-AI dashboards: Brain Q&A + 12 panels (`IntelligenceHome`, duplicates `LearningDashboardPanel`); 4 priority buckets + breakdown (`DailyLife`); 4 health scores + weekly review + controls (`PersonalOperating`); Graph search/sync + edge evidence + grounded Q&A (`KnowledgeCenter`). | **Request-response** (`LoadingState` per widget/page). | `ErrorState` with retry; `DailyLife` has dedicated onboarding `EmptyState`; `PersonalOperating`/`KnowledgeCenter` synthesize inline failure objects. |
| **Research Workspace** | `modules/student/pages/ResearchHome.jsx`, `ResearchWorkspace.jsx` | Workspace index + 8-tab grounded workspace (source collect, evidence extract, single-turn grounded chat, notes, claims, synthesis, review/approve report, CSV). | **Request-response** (`busy` disables controls across tabs). | `ErrorState` on load; inline `role="alert"` on action errors; blocks report approval if unsupported factual claims exist. |
| **Digital Library AI** | `modules/digital-library/components/{LibraryIntelligence,ReadingAssistantPanel}.jsx`, `PdfReader.jsx` | `KnowledgeTools` (7 tools + indexing status) + `ReadingAssistantPanel` (4 quick chips + grounded citations + hallucination warning + AI practice questions) + client-side 80-page auto-indexer. | **Request-response** (`libraryApi.ai`, `readingAssistant`, `practiceQuestions`). | Shows `!answer.sourceGrounded` warning. **Bugs:** `roadmap` mode output is never rendered (`LibraryIntelligence.jsx:76-95`); `BookDetail.jsx:132` omits `onResult`, making Reading Assistant a no-op there. |
| **Public AI Insights & Recs** | `DiscoveryPage.jsx`, `institutions/PublicProfile.jsx`, `companies/PublicProfile.jsx` | Auth-only `"AI recommended for you"` rail; `"AI Insights"` tab & AI Trust/Rating score badges on public Institution & Company profiles. | **Request-response** (`discoveryApi.recommendations`, `publicInsights`). | Silently hides section or displays empty values on error. |

---

## 8. ASSETS AND CONTENT

### 8.1 Logos, Images, Illustrations, Icons & Fonts

- **Brand Logo Asset:** **NOT PRESENT** as an image/SVG file inside `client/src/`. Portals render either a Material Symbol (`waves` inside a gradient box in `StudentSidebar.jsx:88,171`), raw emojis (`🎓`, `🏛️`, `🏢`, `🌊`), or plain text (`"DW"` in `AdminLogin.jsx:8`).
- **Raster Images & Illustrations (`.png`, `.jpg`, `.webp`, `.gif`):** **NOT PRESENT** anywhere in `-DREAM-WAVE/client/` (0 files). All three asset directories (`client/src/assets/`, `modules/institution/assets/`, `modules/company/assets/`) contain only `.gitkeep`.
- **SVG Assets:** Only **1 file** exists: `-DREAM-WAVE/client/public/favicon.svg` (a `#0f172a` + `#14b8a6`/`#2dd4bf` wave icon), which is **unused** because `client/index.html:11` overrides `<link rel="icon">` with an inline data-URI emoji (`🌊`).
- **Icons:** `Material Symbols Outlined` via Google Fonts CDN (used in `StudentLayout`, `StudentSidebar`, `ThemeToggle`, `Mentor`, `Dashboard`) mixed inconsistently with Unicode emojis and `☰` in Institution/Company/Admin/Auth screens.
- **PDF Fonts (`client/public/fonts/`):** `NotoSans-Regular.ttf`, `NotoSans-Bold.ttf`, `NotoSans-Italic.ttf`, `NotoSansDevanagari-Regular.ttf`, `NotoSansTelugu-Regular.ttf`.

### 8.2 Placeholder Text, Dummy Data & Hardcoded Copy Visible in UI

- **Lorem Ipsum:** **NOT PRESENT.** Dashboards, directories, library, and CRUD tables all pull from live APIs.
- **Visible Placeholder / Future-Integration Stubs & Hardcoded Strings:**
  1. `modules/career/components/CareerWorkspace.jsx:134-137` (on `/student/career`): Literal card `"Interview Preparation"` -> `"Future AI integration"` / `"Integration contract ready"`.
  2. `modules/career/components/ResumeWorkspace.jsx:105`: `"Rules engine · AI-ready"` and `"Semantic analysis and role-specific AI recommendations connect through this versioned analysis contract in a future release."`
  3. `modules/student/pages/SubjectWorkspace.jsx:306-312`: Revision tab is a 1-sentence stub; lines `228` & `300` dump raw `<pre>{JSON.stringify(...)}</pre>` directly to students.
  4. `modules/student/pages/WorkflowCenter.jsx:170`: `"Edit plan"` button sends hardcoded `{ userOverride: 'Do Task B first' }`.
  5. `modules/student/pages/Dashboard.jsx:427-437` + `DashboardWidgets.jsx:226-227`: Prop mismatch forces fallback copy `"Ready for recommendation"` / `"Personalized results will appear when this insight source is connected."` and injects fake `"Learning Velocity: 0 tasks completed this week. High study momentum!"`.
  6. `shared/pages/Landing.jsx:244-253,655` & `PortalLoginForm.jsx:176,522`: Hardcoded `"AI Core Online • 256-Bit Encrypted Sessions • v1.0.0"` and `"OAuth & JWT Protected"` (no OAuth login exists).
  7. `modules/admin/pages/AdminDashboard.jsx:424`: `"Email and push channels are prepared (pending status) for workers."`
  8. `modules/student/pages/Books.jsx:120-124`: `"AI Knowledge Discovery"` executes a plain catalog keyword search (`libraryApi.list({ q, sort: 'popular' })`).
  9. `modules/student/pages/AnalyticsPage.jsx:38,122`: Hardcoded `"Target: 80%+"` and `"Live Data"` badge even if fetches fail.
  10. Hardcoded INR symbol `₹` across 11 public/institution/company pages; legacy `/i/{slug}` hint in `institution/Dashboard.jsx:51`.

---

## 9. TECHNICAL CONSTRAINTS FOR A REDESIGN

### 9.1 Tightly Coupled Logic to Preserve (Props, State, Hooks, APIs)

1. **Root Provider Tree (`client/src/App.jsx`):** Must maintain `ThemeProvider` -> `AuthProvider` -> `PlatformDataProvider` -> `GamificationProvider` -> `AppRouter`.
2. **Auth & Multi-Portal Isolation (`AuthContext.jsx`, `portalSession.js`, `usePortalAuth.js`, `AppRouter.jsx`):**
   - Preserve `localStorage` keys `token`, `dw_has_session`, `dw_active_portal`, `dw_remember_email`, `dw_selected_portal`, `dreamwave_theme` and `sessionStorage` keys `dw_selected_portal`, `dw_otp_challenge`, `dw_compare`, `dw_company_compare`.
   - Preserve `window` event `dw:session-expired` dispatched by `shared/services/api.js` on refresh failure.
   - Keep `AuthOutlet` (eager login routes never behind `PrivateRoute` or `PageLoader`) and `PrivateRoute` strict role checks (never coerce missing role to `'student'`).
   - Preserve 2-step org signup contract (`authApi.portalInit` -> `registrationToken` -> `authApi.portalComplete`) and `goToPortal()` redirect behavior.
3. **Auto-Bootstrap Calls:** `institution/pages/Dashboard.jsx` & `Profile.jsx` call `institutionService.bootstrap()` before loading; `company/pages/Dashboard.jsx` & `Profile.jsx` call `companyService.bootstrap()`. Removing these breaks newly registered org accounts.
4. **URL Params & Legacy Redirects:** Preserve all query params on `/search`, `/institutions`, `/companies`, `/library`, `/library/search`, `/library/read/:id?from=student`, `/student/goals?goalId=`, `/student/roadmap?goalId=`, `/student/tasks?view=&goalId=&taskId=`, `/student/focus?task=`, and all legacy redirect routes in `AppRouter.jsx:172-206` and `modules/company/routes.jsx:54-64`.
5. **Security & Media Lifecycles:**
   - Keep `safeExternalUrl` / `openBlob` (`shared/utils/safeUrl.js`) for external links & blob previews.
   - Keep `PdfReader.jsx` worker configuration, authenticated blob `URL.createObjectURL`/`revokeObjectURL` cleanup, `escapeHtml` in `customTextRenderer`, 600ms debounced `saveProgress()`, and `pagehide`/unmount `recordSession()` (15s threshold + `clientEventId`).
   - Keep `@shared/pdf` `fontkitGuard` & Indic `.ttf` font registration in `usePdfExport.js` so Telugu/Hindi/emoji PDFs do not crash `@react-pdf/renderer`.
   - Keep monolithic `shared/services/api.js` (727 lines) export names intact across all modules.

### 9.2 What Would Break If JSX / Styling Is Replaced Naively

- **DOM ID Selectors:** `StudentLayout.jsx:41` looks up `document.getElementById('global-search-input')` for `Cmd/Ctrl+K`; `ResumeBuilder.jsx` / `career.css` targets `#career-resume-preview`; `SeoHead` scripts target `#dw-jsonld` and `#dw-company-jsonld`.
- **FOUC Script Contract (`client/index.html:17-29`):** Renaming `data-theme` IDs (`delulu-daylight`, `barely-working`, `green-flag-energy`, `midnight-intelligence`) or `dreamwave_theme` storage key without updating `index.html` and `ThemeContext.jsx` together will break initial paint and dark mode detection.
- **Scroll Reveal Class Contract (`useScrollReveal.js`):** Elements relying on `.reveal` / `.reveal.visible` stay at `opacity: 0` if `useScrollReveal()` is removed from `StudentLayout`.
- **Layout Mounting Mismatch:** Institution & Company pages render inside `<Outlet />` (so redesigning `InstitutionLayout`/`CompanyLayout` updates all 19 routes at once), whereas every Student page imports `<StudentLayout>` individually (so moving `StudentLayout` to a route `<Outlet />` requires removing `<StudentLayout>` from ~30 Student & Career pages).
- **Raw `/api/...` Links:** `Reports.jsx:167` & `ResearchWorkspace.jsx:426` hardcode `<a href="/api/research/...">` (breaks when `VITE_API_URL` points to a separate host).

### 9.3 Performance Concerns

- **Production Bundle Sizes (verified in `-DREAM-WAVE/client/dist/assets/`):**
  - `pdf.worker.min-*.mjs`: **1,215.1 KB** (1.2 MB)
  - `react-pdf.browser-*.js` (`@react-pdf/renderer`): **858.8 KB**
  - `PdfReader-*.js`: **467.6 KB**
  - `browser-module-*.js` (`firebase` / pdf runtime): **355.3 KB**
  - `vendor-react`: **160.9 KB**, `index-*.js`: **130.2 KB**, `vendor-motion`: **101.1 KB**, `index-*.css`: **64.5 KB**, `vendor-axios`: **47.4 KB**.
- **Eager PDF Bundle Leak (`Reports.jsx:5`):** Importing `{ usePdfExport, DownloadPdfButton } from '@shared/pdf'` pulls the entire `@react-pdf/renderer` + fontkit stack eagerly into the `Reports` route instead of lazy-loading on click like `Roadmap.jsx`.
- **Continuous Re-Render / Effect Loop (`StudentLayout.jsx:32-35`):** `useNotifications()` returns a fresh unmemoized object every render -> `StudentLayout` includes `notifications` in `useEffect` deps -> calling `notifications.load()` toggles `notificationsLoading` in `PlatformDataContext` -> re-renders `StudentLayout` -> repeats continuously on every Student page except `/student/dashboard`.
- **Unmemoized `AuthContext` Provider Value (`AuthContext.jsx:156-172`):** Creates a new object literal on every render.
- **Un-debounced Search & Effect Loop Risk (`CompanyCrudPage.jsx:24-38`, `InstCrudPage.jsx:48`):** Fires an API request on every keystroke; `Jobs.jsx` & `Internships.jsx` pass inline `mapRow` arrows into `load`'s dependency array.
- **Heavy Monoliths & Canvas Overhead:** `Learn.jsx` + `LessonVideoEngine.jsx` + `CinematicPlayer.jsx` (**2,740 lines** + 60fps 960×540 canvas); `Futuristic3DBg.jsx` (60fps O(n²) canvas + `shadowBlur`); `useCommunity.js` fires **7 parallel API calls** on mount even on mobile where 4 panels are `hidden lg:block`; 12 Google Fonts loaded across `index.html` and CSS `@import`.

---

## 10. TOP 10 IMPROVEMENT OPPORTUNITIES (RANKED BY IMPACT)

| Rank | Improvement Opportunity | Impact & Why It Matters | Files Involved (`client/src/...`) |
|---|---|---|---|
| **1** | **Unify Design System & Fix `index.css` Theme Cascade Collision** | Fixes the broken Stitch 4-theme matrix (`.dark` overwriting `barely-working`/`midnight-intelligence`, `body` clobbering `--font-body` with unloaded `'Inter'`, purple `.btn-primary`, invisible light `.skeleton`, Tailwind v4 no-op `shadow-xs`/`backdrop-blur-xs`) and brings Institution, Company, Admin, Library, Discovery, and Auth onto one coherent token system. | `index.css`, `tailwind.config.js`, `shared/context/ThemeContext.jsx`, `client/index.html`, `modules/institution/styles/institution.css`, `modules/company/styles/company.css`, `modules/digital-library/styles/library.css`, `modules/career/styles/career.css`, `shared/components/platform/platform.css` |
| **2** | **Consolidate Student IA & Redesign Navigation Shell** | Reduces 30 sidebar links and 10+ overlapping AI pages into a clear 6–8 section information architecture; moves `StudentLayout` to a persistent `<Outlet />` route; fixes keyboard `focus-within` expansion on the rail; fixes the `useNotifications` continuous effect loop and duplicate `Cmd+K` shortcut. | `modules/student/layouts/StudentLayout.jsx`, `modules/student/layouts/StudentSidebar.jsx`, `modules/student/routes.jsx`, `shared/hooks/useNotifications.js`, `modules/student/pages/{Dashboard,IntelligenceHome,DailyLife,PersonalOperating,CommandCenter}.jsx` |
| **3** | **Fix Broken Runtime & Visual Bugs on High-Traffic Screens** | Resolves `BookDetail.jsx` `ReferenceError` crash, `Dashboard.jsx` raw Material Symbol strings & `InsightGrid` prop mismatch, `useMentor.js` first-message wipe + ignored `?action=`/`?q=` query params, `FocusMode.jsx` dead-end & timer freeze, `Learn.jsx` 2-of-3 grid + `true_false` quiz bug, and `AIOrb` `var(--primary)ff` invalid CSS. | `modules/digital-library/pages/BookDetail.jsx`, `modules/student/pages/{Dashboard,Mentor,FocusMode,Learn}.jsx`, `modules/student/components/dashboard/DashboardWidgets.jsx`, `modules/student/hooks/{useMentor,useFocusSession}.js`, `shared/components/animations/AIOrb.jsx` |
| **4** | **Redesign Landing & Auth Experience (Single Unified Component + Public Nav)** | Merges duplicated `Landing.jsx` (804 lines) & `PortalLoginForm.jsx` (610 lines); adds public nav links to Discover/Institutions/Companies/Library; fixes `<392px` `minmax(360px,1fr)` mobile overflow; fixes portal accent contradictions (`PortalSignupForm` orange hardcode); replaces heavy `Futuristic3DBg` `shadowBlur` canvas with lightweight GPU-friendly motion honoring `prefers-reduced-motion`. | `shared/pages/Landing.jsx`, `shared/components/auth/{PortalLoginForm,PortalSignupForm}.jsx`, `modules/student/pages/Signup.jsx`, `modules/institution/pages/Login.jsx`, `modules/admin/pages/AdminLogin.jsx`, `shared/components/animations/Futuristic3DBg.jsx` |
| **5** | **Upgrade AI Feature UX (Mentor, Roadmap, Agents, Reports, Workflows)** | Adds clear step-by-step progress to 5-step `Reports.jsx` pipeline + formatted markdown rendering; replaces hardcoded `"Do Task B first"` in `WorkflowCenter.jsx`; exposes unused Mentor controls (`rename`, `pin`, `suggestions`, `clear`); fixes `KnowledgeTools` missing `roadmap` output & `BookDetail` assistant hook; adds visual timeline/graph view to `Roadmap.jsx`. | `modules/student/pages/{Mentor,Roadmap,Reports,WorkflowCenter,AgentWorkspace}.jsx`, `modules/student/components/MessageRenderer.jsx`, `modules/digital-library/components/LibraryIntelligence.jsx` |
| **6** | **Unify Portal Shells, CRUD Tables & Shared UI Primitives** | Adopts `shared/components/ui` (`Button`, `Dialog`, `DataTable`, `LoadingState`, `ErrorState`, `EmptyState`) across Institution, Company, and Admin portals; merges duplicated `InstCrudPage` & `CompanyCrudPage`; adds desktop topbar/search/ThemeToggle to Inst & Company; adds Sign Out & collapsible mobile drawer to `AdminDashboard`; eliminates all 10 `window.confirm`/`window.prompt` calls. | `shared/components/ui/index.jsx`, `modules/institution/components/InstCrudPage.jsx`, `modules/company/components/CompanyCrudPage.jsx`, `modules/institution/layouts/*`, `modules/company/layouts/*`, `modules/admin/pages/AdminDashboard.jsx` |
| **7** | **Eliminate Accessibility Gaps Across All Portals** | Associates all `<label htmlFor>` inputs (fixing `FormField` and auth/profile/admin forms), adds `focus-visible` rings where `outline: none` strips them, adds `inert`/`aria-hidden` to closed mobile drawers, makes `Mentor` delete button keyboard/touch accessible, fixes `PublicProfileActions` contrast on light profiles, adds `prefers-reduced-motion` support to Framer Motion & Canvas. | `shared/components/ui/index.jsx`, `modules/student/layouts/StudentSidebar.jsx`, `modules/institution/layouts/InstitutionLayout.jsx`, `modules/company/layouts/CompanyLayout.jsx`, `shared/components/portal/PublicProfileActions.jsx`, `modules/student/pages/Mentor.jsx`, `shared/components/ThemeToggle.jsx` |
| **8** | **Fix Mobile Responsiveness & Breakpoint Standardization** | Standardizes 25+ ad-hoc breakpoints onto Tailwind's `sm/md/lg/xl` scale; makes `PdfReader` responsive to viewport width instead of fixed `760px`; exposes `Community` sidebar tabs on `<1024px`; fixes `ThemeToggle` segmented width overflow in `StudentSidebar`; fixes `Reports`/`Learn` inline grids and sub-11px micro-fonts in `career.css`/`library.css`/`platform.css`. | `modules/digital-library/pages/PdfReader.jsx`, `modules/student/pages/{Community,Reports,Learn}.jsx`, `modules/career/styles/career.css`, `modules/digital-library/styles/library.css`, `shared/components/platform/platform.css`, `shared/components/ThemeToggle.jsx` |
| **9** | **Add Proper Error/404/Loading States & Clean Up Placeholder Stubs** | Fixes 6 public pages stuck in infinite `"Loading..."` on error; fixes `AdminDashboard` broken empty-state check & missing tab loaders; removes raw `<pre>{JSON.stringify}</pre>` & stub Revision tab in `SubjectWorkspace`; resolves `CareerWorkspace` `"Future AI integration"` placeholder card and `AnalyticsPage` silent error swallowing. | `modules/discovery/pages/PromotionDetail.jsx`, `modules/institutions/pages/PublicProfile.jsx`, `modules/companies/pages/{PublicProfile,JobDetail,InternshipDetail}.jsx`, `modules/digital-library/pages/CollectionDetail.jsx`, `modules/admin/pages/AdminDashboard.jsx`, `modules/student/pages/{SubjectWorkspace,AnalyticsPage}.jsx`, `modules/career/components/CareerWorkspace.jsx` |
| **10** | **Trim Bundle Weight, Dead Code & Font Bloat** | Fixes eager `@react-pdf/renderer` barrel import in `Reports.jsx` (saves ~859 KB from route chunk); trims 12 Google Fonts down to 1–2 pairs; deletes 13 orphaned `.ts`/`.tsx` files, duplicate `vite.config.ts`, no-op `GamificationProvider`, and duplicate `SeoHead`/gamification files; adds debouncing & memoization to `CompanyCrudPage`/`InstCrudPage` and `AuthContext`; wires up real SVG brand logo & `public/favicon.svg`. | `modules/student/pages/Reports.jsx`, `client/index.html`, `client/vite.config.ts`, `shared/context/AuthContext.jsx`, `shared/components/Gamification.jsx`, `modules/company/components/CompanyCrudPage.jsx`, `client/src/{App,main}.tsx`, `client/src/layouts/*`, `client/src/store/*` |
