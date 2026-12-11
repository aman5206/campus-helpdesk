# Campus Helpdesk Triage (PS-02)

> **Live Demo:** `[Live Demo URL]` · **Repository:** https://github.com/aman5206/campus-helpdesk · **Demo Video:** `[Demo Video URL]`

---

## 1. Inspiration

Every morning on campus, helpdesk duty staff inherit dozens of scattered hostel, Wi-Fi, lab, fee, and exam messages written in hurried English and transliterated Hindi (Hinglish). When a student is trapped in a hostel lift (`M36`), smells something burnt with a lab fire alarm in `C204` (`M05`), sees a smoking sparking socket in `C207` (`M27`), or reports vomiting after mess water (`M17`), **waiting in a staff approval queue is dangerous**.

We built **Campus Helpdesk Triage** on top of the preserved `Synapse_Kit2` starter repository so **P0/High emergencies notify the field specialist directly with zero staff delay**, while Low/Medium requests follow `6-stage triage -> AI recommendation (separate from assigned team) -> Staff approval -> Team execution -> Student confirmation`.

---

## 2. Demo / Try It Out

### Demo Accounts (JWT + HTTP-Only Cookie + CSRF Authenticated)
All demo accounts use password `demo123` (configurable via `.env`). Confidential Anonymous Report review uses HOD/Warden PIN `2026`.
| Role | Account Name | Login ID | Capabilities |
|---|---|---|---|
| **Student** | Aman Verma / Sara Khan | `aman`, `sara` | **Role menu (`5` items):** `My Requests`, `Log a message` (with clickable/draggable Campus Map pin), `Campus Map`, `Student Hub`, `Anonymous Report` (submit/track) |
| **Duty Staff** | Meghna Rao | `staff` | **Role menu (`7` items):** `Requests`, `Staff Review`, `Campus Map`, `Shift Report`, `Anonymous Reports` (PIN `2026`), `What-If Lab`, `Benchmark` |
| **Receiving Teams** | Network, Facilities, Accounts, Student Services, Labs, Exam Cell, **Plumber, Electrician, Carpenter, Mechanic, Medical Team, Security Team** | `team-network`, `team-facilities`, `team-accounts`, `team-student`, `team-labs`, `team-exams`, `team-plumber`, `team-electrician`, `team-carpenter`, `team-mechanic`, `team-medical`, `team-security` | **Role menu (`2` items):** `My Team Queue` (acknowledge alerts, pulsing `"Your ticket"` pin highlight, photo proof, Work Done) & `Campus Map` |
| **Hostel Warden** | Hostel Warden | `warden` (4th in dropdown: `Hostel Warden · Warden`) | **Role menu (`4` items):** `Hostel P0 / High Requests` (private notes, hostel alerts, no Staff Review / no close), `Campus Map`, `Anonymous Reports` (PIN `2026`), `Shift Report (Hostel)` |
| **Admin / HOD** | Dr. R. Nair | `admin` | **Role menu (`4` items):** `Anonymous Reports` (PIN `2026`), `Shift Report`, `Benchmark`, `Campus Map` |
| **Faculty** | Prof. K. Mehta | `teacher` | Upload notes to `Student Hub`, view privacy-redacted `Anonymous Report`, & `Campus Map` |

---

## 3. The Problem (Measured on `M01`–`M40`)

Auditing the unmodified `Synapse_Kit2` starter (`rules.js`, `ai.js`, `store.js`, `DEVLOG.md`) across all 40 benchmark messages (`M01`–`M40`) revealed:
1. **47.5% Priority Accuracy & 0/5 P0 Recall (`5` Urgent Under-Prioritized):** Legacy `priorityFor()` missed `M05`, `M09`, `M17`, `M27`, and `M36`.
2. **100% False-Positive High Rate on `M04` & `M07`:** Naive `includes("urgent")` flagged `"not urgent"` (`M04`) and `"hostel urgent care form"` (`M07`) as High.
3. **Case-Sensitivity & First-Line Miss (`M08`):** `"  wIfI won't let me join..."` failed `/\bwifi\b/` and fell into `Other`.
4. **Urgent Queue Bottleneck & Truncated Handoffs:** Even true emergencies waited for manual staff approval and lost room numbers/timings via `subject.slice(0, 78)`.
5. **No Proactive Prevention or Security:** Duplicate floods (`M01–M03`, `M10–M12`), browser-only `localStorage`, and no student confirmation before close.

---

## 4. Our Solution & Features

| Feature | How It Works | What Sets It Apart | Technical Details | Impact |
|---|---|---|---|---|
| **1. 10-Factor Engine + `Hostel Warden` Category (`0.372 ms/msg`)** | Category dropdown order: `Network, Hostel & Mess, Accounts, Student Office, Labs, Exams, Hostel Warden, Other`; Staff choosing `Hostel Warden` routes directly to `warden` with structured handoff | Safety & Health rules run in plain code BEFORE Gemini; `<0.60` forces `manual_review` except safety/health overrides | `backend/triage.js`, `frontend/js/staff.js` | `100%` joint accuracy, `5/5` P0 recall, `0` urgent under-prioritized |
| **2. Health-to-Warden Direct Emergency Dispatch (No Approval)** | Any health keyword (`unconscious`, `not breathing`, `vomiting`, `chest pain`, `bleeding`, `seizure`, `behosh`, `saans nahi aa rahi`, etc.) dispatches **simultaneously** to **(a)** Meghna (`Dual-Staff`), **(b)** Medical Team (`Dual-Field`), & **(c)** Hostel Warden (`Dual-Warden`) + P0 Dispatch Log | Overrides low confidence & skips approval queue; shows student `"Help is on the way — Medical + Warden"`; 5m timeout escalates to `Senior + Warden + Admin/HOD` | `emitDualOrDirectNotifications()` + `HEALTH_LIFE_THREATENING_REGEX` | Instant multi-team response on health crises |
| **3. Offline SVG Campus Map & Student Pin Marking** | Offline `800x500` SVG map (Neelkanth Hostel, Lab Block C, Classroom Blocks A/B, Library, Mess, Exam Cell/Student Office, Admin Block, Lift/Stairs, Main Gate, Sports Ground, Roads, Compass, Zoom `+`/`-`/`Reset`) visible to **ALL** roles | Student clicks/drags pin in intake to auto-fill building & save `(mapX, mapY)` in SQLite; Priority colors (`Red` P0, `Amber` High, `Blue` Med, `Green` Low/Resolved); pulsing `"Your ticket"` highlight for assigned team | `frontend/js/map.js`, `app.js`, `team.js`, `backend/db.js` | Live shared pin visibility across reporter, staff, warden & team |
| **4. P0 Auto-Escalation & Notification Log** | Unacknowledged P0 (>5m) or High (>15m) sends a 2nd notification to `Senior + Warden + Admin/HOD` | Logs recipient, time, and acknowledgment in SQLite & Audit Trail | `checkAndApplyAutoEscalations()` + `/acknowledge` | Prevents dropped urgent dispatches |
| **5. Student Confirmation, Worker Proof & Live P0 ETA** | Students see `"Help is on the way — [team], [person], ETA"` + 1-tap Emergency Help; closes only on `"Yes, it is fixed"` | `"No, still not fixed"` reopens & escalates to Senior Lead (P0) | `POST /confirm-fix` + `/emergency-help` | Verified resolutions |
| **6. Knowledge Base Instant Answers & Similar Tickets** | Matches routine FAQs (`M04`, `M30`, `M32`, `M40`) in intake dialog before creating a ticket; shows matching room/category history on ticket view | Solves routine doubts without ticket clutter; cited sources only | `KNOWLEDGE_BASE` + `POST /api/triage/kb-suggest` | Deflects avoidable tickets |
| **7. Predictive Alerts, SLA Risk Meter & What-If Lab** | Forecasts Repeat-Issues, Zone Hotspots, SLA Risk (`Low/Med/High`), Peak-Load (`1x–3x`), & Likely Next Failures (`Sample data` tag) + Staff/SLA sliders | Dismiss & Create Preventive Task actions; clickable SVG room pins + navigation guide (**no team ranking**) | `backend/predictive.js` + `frontend/js/whatif.js` | Proactive maintenance |
| **8. Security, Voice Input & Offline Fallback** | HTTP-only cookie + CSRF token + Bearer JWT, `scrypt` hashing, PIN-gated (`2026`) HOD/Warden Anonymous Reports, editable Web Speech voice input & English-only UI (Hinglish emergency keywords still detected in input) | Student sees only their own complaints; Teacher sees redacted issue+date only; silent local fallback | `backend/routes/auth.js`, `campus.js`, `frontend/js/app.js` | Production-grade role boundaries |

### Emergency Keyword Coverage (Rule-Based Only, No ML Training)
The deterministic rule engine checks negation guards first (`not urgent`, `no emergency`, `urgent care form`) and then matches 8 multilingual (English + Hinglish) emergency groups before computing confidence (`< 0.60 -> manual_review`):
1. **Fire / Smoke / Electricity / Gas:** `fire`, `smoke`, `burning smell`, `burnt smell`, `sparking`, `spark`, `short circuit`, `electric shock`, `gas leak`, `gas smell`, `explosion`, `blast`, `chemical leak`, `fumes`, `aag lag gayi`, `jalne ki smell`, `socket se spark`, `current lag gaya`
2. **Trapped / Structural:** `trapped`, `stuck in lift`, `elevator stuck`, `lift band`, `collapsed`, `ceiling fell`, `locked inside`, `can't get out`, `lift me fas gaya`, `lift atak gayi`, `fas gaya`, `phas gaya`, `atak gaya`
3. **Medical Crisis:** `unconscious`, `fainted`, `not breathing`, `can't breathe`, `choking`, `chest pain`, `heart attack`, `stroke`, `seizure`, `convulsion`, `paralysis`, `saans nahi aa rahi`, `behosh ho gaya`, `seene me dard`, `mirgi ka daura`, `bol nahi pa raha`
4. **Bleeding / Injury:** `bleeding heavily`, `blood loss`, `head injury`, `broken bone`, `fracture`, `deep cut`, `stabbed`, `burn severe`, `khoon beh raha hai`, `khoon ki ulti`, `sar phat gaya`, `haath pair toot gaya`, `accident ho gaya`
5. **Poisoning / Mass Illness:** `poisoning`, `vomiting blood`, `snake bite`, `dog bite`, `allergic reaction`, `mess ka khana kha ke ulti`, `sab bimar ho rahe hain`
6. **Security / Violence:** `intruder`, `armed`, `weapon`, `knife`, `gunshot`, `attack`, `assault`, `bomb`, `suspicious package`, `hostage`, `koi maar raha hai`, `peeche pad gaya hai`
7. **Flooding Life-Risk:** `flooding severe`, `water rising`, `drowning`, `water in lift`, `live wire in water`
8. **Direct SOS Phrases:** `Help!`, `Bachao!`, `Call an ambulance!`, `Ambulance bulao!`, `Call the police!`, `I need help right now!`, `We need a doctor immediately!`, `Someone is in danger!`, `Evacuate now!`, `This is an emergency!`

---

## 5. Added Beyond the Starter
- **10-Factor Rule-Based Emergency Scoring & Health-to-Warden Rule:** Multilingual English/Hinglish crisis & health detection (`Medical + Warden`), `safetyModeLocked` fixed replies, `<0.60` manual review gate, and curated `CAMPUS_DIRECTORY` (`lastVerified: 2026-12-01`).
- **Simultaneous Multi-Team Dispatch & 5m/15m Auto-Escalation:** P0/Health emergencies notify Duty Staff (`Meghna`), Field Specialists (`Medical`), AND `Hostel Warden` at once, with timeout escalation to `Senior + Warden + Admin/HOD`.
- **`Hostel Warden` Category (`Staff Review`), Unified Dropdown (`Hostel Warden · Warden`) & Isolated Notes:** Dedicated hostel/P0 oversight, hotspot map, PIN unlock (`2026`), daily hostel totals, and `403` close protection.
- **Interactive Offline SVG Campus Map & Student Pin Marking (`frontend/js/map.js`):** Zoomable offline SVG map visible to all roles, clickable/draggable intake pin picker persisting `(map_x, map_y, building)` in SQLite, priority colors, and pulsing `"Your ticket"` highlights for assigned teams.
- **Rule-Based Predictive System & Preventive Tasks:** Forecasts repeat rooms, block failures, SLA risk meters, hotspots, and peak loads (`Sample data` tag).
- **Knowledge Base Instant Answers, Similar Tickets & Voice Input:** Deflects routine FAQs, surfaces prior room fixes, and supports editable voice transcripts on an English-only UI (while still detecting Hinglish emergency keywords in submitted messages).
- **Student Confirmation Gate, Anonymous Reports (HOD PIN `2026`), & Separate Student Hub:** Closes tickets only on student approval, protects reporter identity, and provides Attendance/Notes/Timetable.

---

## 6. Project File Structure & Documentation

```text
campus-helpdesk/
├── frontend/                   # Segmented client UI (English-only UI, Hinglish input supported)
│   ├── index.html              # Single-page workspace shell & Log a message dialog
│   ├── css/style.css           # Preserved starter theme, dark-green/cream palette & map styling
│   ├── js/
│   │   ├── app.js              # Auth session, role menus, Student Hub, Anonymous Reports, offline fallback
│   │   ├── triage.js           # Client 10-factor rule-based triage + English/Hinglish emergency keywords
│   │   ├── staff.js            # Staff Review, 9-option Category routing, SLA calculator, Confirmation UI
│   │   ├── team.js             # Receiving Team queue, 5m/15m acknowledge, photo proof, Work Done
│   │   ├── whatif.js           # Predictive alerts panel & What-If / SLA staffing sliders
│   │   ├── benchmark.js        # Before/After evaluator across M01-M40
│   │   └── map.js              # Offline SVG Campus Map (1000x680), click/drag intake pin & Shift Report
│   └── data/messages.json      # Offline fallback seed messages (M01-M40)
├── backend/                    # Node.js + Express + SQLite REST API (port 3000)
│   ├── server.js               # App factory, CORS, health probe & Express router wiring
│   ├── db.js                   # node:sqlite schema, 18 demo accounts & M01-M40 seeding
│   ├── triage.js               # Authoritative 6-stage / 10-factor triage, KB match & Gemini backup
│   ├── legacy.js               # Original starter rules preserved for Before/After comparison
│   ├── predictive.js           # Rule-based predictive alerts & preventive task generator
│   ├── benchmark.js            # CLI benchmark runner (`npm run benchmark`)
│   ├── routes/                 # Modular auth, requests, triage, assign & campus endpoints
│   └── tests/helpdesk.test.js  # 35 automated Node tests (`npm test`)
├── docs/
│   ├── ARCHITECTURE.md         # System design, API map & data flow
│   ├── EVALUATION.md           # Measured Before/After metrics across M01-M40
│   ├── GLOSSARY.md             # Domain terms (P0, SLA, cluster, handoff, CSRF)
│   └── README.md               # Docs overview
├── .env.example                # Environment variable template (blank values, safe to commit)
├── CHANGELOG.md                # Version history (v1.0.0 - v1.8.0)
└── (Preserved starter root files: index.html, ai.js, rules.js, store.js, view.js, desk.js, desk.css, PS.md, IDEAS.md, data/messages.json)
```

- **How AI & Architecture Are Documented:** Read [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/EVALUATION.md`](docs/EVALUATION.md), [`docs/GLOSSARY.md`](docs/GLOSSARY.md), and [`CHANGELOG.md`](CHANGELOG.md). Rule-based safety & category scoring always executes first offline (`0.372 ms/msg` average latency); `GEMINI_API_KEY` is used only as an optional low-confidence fallback when available, never for safety overrides or training.

---

## 7. How We Built It & Local Setup

- **Backend (`backend/`):** Node.js + Express (`port 3000`), `node:sqlite` (`backend/data/app.db`), `jsonwebtoken`, `scrypt` credential verification, HTTP-only cookies + CSRF.
- **Frontend (`frontend/`):** Segmented ES modules (`app.js`, `triage.js`, `staff.js`, `team.js`, `whatif.js`, `benchmark.js`, `map.js`) + `css/style.css` preserving starter colours, English-only UI, served via `npx http-server -p 8000 -c-1`.
- **`.env.example`:** `PORT=`, `JWT_SECRET=`, `DB_PATH=`, `GEMINI_API_KEY=`, `ADMIN_HOD_PIN=`, `ADMIN_WARDEN_PASSWORD=`, `DEMO_PASSWORD=` (copy to `.env`; real secrets stay gitignored).

### Setup & Run
1. `git clone https://github.com/aman5206/campus-helpdesk.git && cd campus-helpdesk`
2. Optional config: copy `.env.example` to `.env` if overriding defaults (`PORT=3000`, `ADMIN_HOD_PIN=2026`, `DEMO_PASSWORD=demo123`)
3. `cd backend && npm install && npm start` (API on `http://localhost:3000`)
4. In a second terminal: `cd frontend && npx http-server -p 8000 -c-1` (UI on `http://127.0.0.1:8000/`)
5. Verify tests & benchmark: `cd backend && npm test` (`35` automated tests) and `npm run benchmark` (`M01`–`M40` evaluation)

---

## 8. Team

| Member | Role | Contribution |
|---|---|---|
| **Aman** ([`@aman5206`](https://github.com/aman5206)) | Full-stack + Presentation | SQLite + Cookie/CSRF/JWT backend, 6-stage triage pipeline, direct urgent dispatch & auto-escalation, Hostel Warden console, interactive offline SVG Campus Map, Predictive System, KB & Similar Tickets, Anonymous Reports (HOD PIN), Student Hub, English-only UI with Hinglish crisis keyword matching, 35 tests, and docs |

---

## 9. Judge Q&A

1. **Why not train an ML classifier on `M01`–`M40`?** — Training on 40 messages would overfit; our deterministic 6-stage rule engine runs offline in `0.372 ms/msg` with `100%` priority accuracy and `0` urgent under-prioritized.
2. **Do urgent P0 cases wait for staff approval?** — No: P0/High safety cases trigger fixed reviewed replies and direct field alerts immediately (`"Notified directly — no approval needed"`), while `confidence < 0.60` routes to manual review.
3. **How do you prevent invented phone numbers or hallucinated answers?** — All contact numbers come strictly from `CAMPUS_DIRECTORY` (`lastVerified: 2026-12-01`) and safety/KB replies are fixed, cited templates.
4. **How is security enforced for Students and Anonymous Reports?** — Students see only their own complaints via JWT/HTTP-only cookie + CSRF checks; Anonymous Reports never store student identity and Admin/HOD view is PIN-gated (`2026`).
5. **Why are teams not ranked or compared?** — Campus trades serve distinct needs under fixed staffing, so we monitor SLA breach risk and queue load without ranking teams.
