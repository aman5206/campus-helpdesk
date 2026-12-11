# System Architecture

## 1. Stack Overview

- **Frontend:** Segmented ES Modules + HTML5 + CSS3 (`frontend/`), preserving the `Synapse_Kit2` starter palette (`--paper: #f3f1e9`, `--surface: #fffef9`, `--evergreen: #263f34`, `--accent: #88402c`) and served via `npx http-server -p 8000 -c-1`.
- **Backend:** Node.js + Express (`backend/server.js`) on port `3000`.
- **Database:** Built-in `node:sqlite` (`backend/data/app.db`) storing `requests`, `request_updates`, `audit_logs`, `p0_dispatches`, `team_notifications`, `preventive_tasks`, `dismissed_predictions`, `anonymous_reports`, and `hub_notes`, seeded from `backend/data/messages.json`.
- **Authentication:** Self-contained JWT (`jsonwebtoken`) issuing role-scoped tokens for `Student`, `Staff`, `warden`, `Team` (`network`, `facilities`, `accounts`, `student`, `labs`, `exams`, `plumber`, `electrician`, `carpenter`, `mechanic`, `medical`, `security`), `Admin`, and `Teacher`.

---

## 2. Segmented File Map

```text
campus-helpdesk/
├── [starter files preserved: PS.md, IDEAS.md, DEVLOG.md, START-HERE.md, ai.js, rules.js, store.js, view.js, desk.js, desk.css, index.html]
├── frontend/
│   ├── index.html              # Workspace shell (Requests, What-If Lab, Benchmark, Campus Map, Shift Report, Anonymous Report, Student Hub)
│   ├── css/style.css           # Starter colour palette & layout + KPI/cluster/map/footer styles
│   ├── js/
│   │   ├── app.js              # JWT login, offline fallback, direct P0 state, predictive actions, Student Hub, Anonymous Reports
│   │   ├── triage.js           # Client-side mirror of specialist rule engine, legacy baseline, and SLA clock
│   │   ├── staff.js            # Staff desk, Predictive Alerts & Preventive Tasks, P0 banner, Notification Log, Student confirmation & P0 ETA
│   │   ├── team.js             # Receiving Team queue, Dispatch Acknowledge, Preventive Tasks, worker photo proof, Mark Work Done
│   │   ├── whatif.js           # What-If / SLA & Staffing Scenario Lab sliders + offline predictive mirror
│   │   ├── benchmark.js        # Before/After benchmark view over M01-M40
│   │   └── map.js              # Offline SVG campus need map with clickable room pins, hotspot forecast trends & navigation guide
│   └── data/messages.json      # Local M01-M40 fallback dataset
├── backend/
│   ├── server.js               # Express entry point on port 3000
│   ├── db.js                   # SQLite schema, M01-M40 seeder (with direct P0 alerts), notification & preventive task tables
│   ├── triage.js               # Upgraded rule engine, department routing table, directNotify metadata & Gemini backup
│   ├── predictive.js           # Rule-based Predictive System (Repeat-Issue, Hotspot, SLA Risk, Peak-Load, Likely Next Failure)
│   ├── legacy.js               # Unmodified Synapse_Kit2 rules preserved for benchmarking
│   ├── benchmark.js            # CLI & API benchmark runner over M01-M40
│   ├── routes/
│   │   ├── auth.js             # /api/auth/accounts, /login, /me + requireAuth middleware
│   │   ├── requests.js         # Requests CRUD, /acknowledge, /check-escalation, /emergency-help, /confirm-fix, /predictive/*
│   │   ├── triage.js           # /api/triage/suggest, /benchmark, /whatif
│   │   ├── assign.js           # /api/assign/:id/review, /updates, /cluster/bulk, /team-status
│   │   └── campus.js           # /api/campus/anonymous-reports & /api/campus/hub
│   └── tests/helpdesk.test.js  # 35 automated unit + HTTP integration tests (0.363 ms/msg benchmark)
└── docs/                       # README.md, EVALUATION.md, ARCHITECTURE.md, GLOSSARY.md
```

---

## 3. Core Workflow & Direct Urgent Dispatch

1. **Report & Triage:** Student submits text + optional photo -> `POST /api/requests` runs `suggestTriage()`.
   - **If P0 or High urgent (`directNotify = true`):** Auto-assigns to the specialist department (`Security + Facilities`, `Electrician`, `Medical + Warden`, `Warden + Lift Tech`, `Network Services`, `Exam Cell`), sends an immediate `team_notifications` dispatch (`"Notified directly — no approval needed"`), logs `'Notified Directly'` in `audit_logs`, and pushes `"Help is on the way — [team], [person], ETA"` to the student.
   - **If Low or Medium (`directNotify = false`):** Stays in `status = 'new'` for `AI suggests -> Staff reviews & approves -> Team assigned`.
2. **Auto-Escalation Watchdog:** If a P0 notification goes unacknowledged for `5 minutes` (`15 minutes` for High), `checkAndApplyAutoEscalations()` sets `escalated_to_senior = 1`, dispatches a 2nd notification to Senior / Chief Warden, and records `'Auto-Escalated (Timeout)'`.
3. **Team Execution & Student Confirmation:** Receiving Team acknowledges the dispatch, attaches optional worker photo proof, and marks Work Done (`pending_confirmation`). The ticket closes (`resolved`) **only** when the reporting student confirms `"Yes, it is fixed"`.
4. **Predictive System:** `backend/predictive.js` scans `M01`–`M40` + live records using deterministic rules (`Sample data` tag) to surface Repeat-Issue Warnings, Hotspot Forecasts, SLA Breach Risks, Peak-Load Forecasts (feeding What-If Lab), and Likely Next Failures, allowing Staff to dismiss or spawn Preventive Tasks.
