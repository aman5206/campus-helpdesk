# Changelog

## v1.8.2 — 2026-12-11
### Added
- **Shift Report Download / Print Button (Meghna / Admin Only):** Restricted Shift Report Download / Print controls (`Download / Print Report`, `Download JSON`, `Download CSV`) in `frontend/js/map.js` and `frontend/js/app.js` strictly to Duty Staff (`Meghna Rao`) and `Admin / HOD`, reused existing Shift Report summary/P0/cluster/follow-up data, and added dedicated `@media print` styling in `frontend/css/style.css`.

## v1.8.1 — 2026-12-11
### Added & Fixed
- Added asthma / fight Hinglish triggers (`asthma`, `asthama`, `damma`, `saans lene me dikkat`, `saans phool rahi hai`, `saans phool raha hai`, `inhaler nahi mil raha`, `asthma attack`, `saans lene me takleef` -> P0 Medical + Warden; `bukhaar hai`, `tabiyat kharab hai`, `pet me dard hai`, `sir me dard hai`, `chakkar aa raha hai`, `dast lag gaye`, `khansi aa rahi hai`, `kamzori lag rahi hai` -> High Medical + Warden; `ladai ho gayi`, `fight ho gayi`, `maar peet ho rahi hai`, `bacche lad rahe hain`, `ladai ho rahi hai`, `jhagda ho gaya` -> P0 Security + Warden), fixed docs numbers to `35/35` tests and `0.363 ms/msg` (`100%` category, `100%` priority, `100%` joint, `5/5` P0 recall), removed demo PIN from `README.md`, fixed `2027` date in `frontend/js/triage.js`, `backend/routes/requests.js`, and `backend/db.js`, fixed `M17` wording, unified map size wording to `1000x680`, and added starter-vs-app guidance at the top of `README.md` and `START-HERE.md`.

## v1.8.0 — 2026-12-11
### Removed & Verified
- **UI Language Switch System Removed (English-Only UI):** Removed the English / Hindi / Hinglish dropdown from both Sign-In and Top Bar (`frontend/index.html`), deleted `frontend/js/i18n.js`, removed all `data-i18n*` attributes and `UI_TRANSLATIONS`, cleared any saved `campus-helpdesk-lang-v1` entry from `localStorage` on page load (`frontend/js/app.js`), and restored plain English text across every view, table, label, handoff card, Notification Log, Campus Map, Student Hub, and Anonymous Reports (`app.js`, `staff.js`, `team.js`, `whatif.js`, `benchmark.js`, `map.js`).
- **Hinglish Emergency Keyword Detection Kept Intact:** Preserved all Hinglish + English emergency keyword rules in `backend/triage.js` and `frontend/js/triage.js` (e.g. `"lift me fas gaya hoon saans ghut rahi hai"`, `"behosh ho gaya"`, `"socket se spark aa raha hai"`).

## v1.7.0 — 2026-12-11
### Fixed
- **Bug 1 — Complete Centralized `i18n.js` (`English | हिंदी | Hinglish`) Saved in `localStorage`:** Created `frontend/js/i18n.js` with strict pure Devanagari (`hi`), Roman Hindi (`hinglish`), and English (`en`) dictionaries synced across Sign-In and Top Bar for all roles and pages (menus, headers, forms, filter dropdowns, Staff Review, handoff tags, SLA labels, Notification Log, Campus Map, Student Hub, and Anonymous Reports). Persisted in `localStorage` (`campus-helpdesk-lang-v1`) across reloads, login/logout, and form submissions.
- **Bug 2 — Complete Hinglish Emergency Keyword Engine (`backend/triage.js`, `frontend/js/triage.js`):** Added every Hinglish phrase + spelling variant across Breathing/Heart/Unconscious, Bleeding/Injury, Fire/Smoke/Electricity/Gas, Trapped/Lift (`lift me fas gaya`, `saans ghut rahi hai`, `atk gaya`, `band ho gaya`), Poisoning/Mess Illness, Security/Violence, Flooding, and Direct SOS (`Bachao!`, `Ambulance bulao!`, `Call 108/112`) with Negation Guard checked FIRST (`not urgent`, `hostel urgent care form` remain Low).
- **Bug 3 — Shared Inline `<svg id="campusMap">` (`1000×680`, `min-height: 420px`) in BOTH `"Log a message"` & `"Campus Map"` (`frontend/js/map.js`, `frontend/index.html`, `frontend/css/style.css`):** Replaced text-only placeholder with the exact sample building layout (`Neelkanth Hostel`, `Labs Block C`, `Academic Block A/B`, `Student Office`, `Library`, `Mess`, `Admin Block`, `Sports Ground`, `MAIN GATE`) and exact M01–M40 pin coordinates (`Room 217`, `Room 318`, `C204`, `C207`, `C105`, `Desk 2`, `B114`, `A302`), rendered on page load AND inside the dialog with click + drag pin drop, Zoom `−` / `+` / `Reset`, SQLite `(building, map_x, map_y)` saving, and highlighted team pins.
- **Verified:** `35/35` backend tests passing + `100%` `M01`–`M40` benchmark (`5/5` P0 recall).

## v1.6.0 — 2026-12-11
### Updated & Cleaned
- **Polished Full-Width Campus Map & Shared `mapPins` (`backend/routes/requests.js`, `frontend/js/map.js`, `css/style.css`):** Expanded SVG map to full card width above detail panels (`min-height: 250px` interactive picker inside `"Log a message"` with Clear pin + drag support, `lab · C Block` auto-prefix, cluster pins for `Room 217 (+2 Me Too)` & `Desk 2 (+2 Me Too)`, separate Red P0 pins for `C204` & `C207`, `B114`, `A302`), shared via `mapPins` across Student, Staff, Warden, Admin, and Receiving Teams with pulsing `"Your ticket"` team highlights.
- **Strict Role-Based Left Menu & Data Cleanup (`frontend/index.html`, `frontend/js/app.js`, `frontend/js/staff.js`, `backend/routes/campus.js`):** Each role (`Student`, `Staff`, `warden`, `Receiving Team`, `Admin`) now sees ONLY its exact permitted nav items, duplicate header `"Log a message"` button was removed, `Staff Review` is hidden from Warden UI, Staff (`Meghna`) gained PIN-gated Anonymous Report access, and empty filtered states display clear `"No data yet"` messages.

## v1.5.0 — 2026-12-11
### Added & Updated
- **Task 1 — `Hostel Warden` Category (`backend/triage.js`, `frontend/js/triage.js`, `frontend/js/staff.js`, `backend/routes/assign.js`):** Added `Hostel Warden` right before `Other` in Category dropdowns and AI suggestions; Staff choosing `Hostel Warden` auto-routes to `warden` with structured handoff, Notification Log, and Audit Log entries. Kept unified dropdown login (`Hostel Warden · Warden` 4th in dropdown).
- **Task 2 — Health-to-Warden Emergency Rule (No Approval Wait):** Matched all English + Hinglish health keywords (`unconscious`, `not breathing`, `vomiting`, `vomit`, `chest pain`, `bleeding`, `seizure`, `fever severe`, `diarrhoea severe`, `dog bite`, `allergic`, `saans nahi aa rahi`, `behosh ho gaya`, etc.) to `Medical + Warden` (`P0` if life-threatening, `High` otherwise), dispatching simultaneously to Meghna (`Dual-Staff`), Medical Team (`Dual-Field`), and Warden (`Dual-Warden`) + auto P0 dispatch log + `5m` auto-escalation to `Senior + Warden + Admin/HOD`.
- **Task 3 — Rebuilt Offline SVG Campus Map & Student Pin Marking (`frontend/js/map.js`, `app.js`, `team.js`, `backend/db.js`, `requests.js`):** Interactive `1000x680` offline SVG campus map with all campus buildings, roads, legend, Zoom `+`/`-`/`Reset`, priority-colored ticket pins, clickable/draggable intake pin picker persisting `(map_x, map_y, building)` in SQLite, visible across all roles, and pulsing `"Your ticket"` highlights for assigned receiving teams.
- **Task 4 — Data Cleanup & Verification:** Cleaned `backend/data/app.db` to clean `M01`–`M40` seed state and verified automated tests + `100%` `M01`–`M40` benchmark (`5/5` P0 recall).

## v1.4.0 — 2026-12-11
### Added & Updated
- **Rule-Based Emergency Keyword Engine (8 Groups, 10-Factor Checks):** Added all English + Hinglish emergency keywords across Fire/Smoke/Gas, Trapped/Lift, Medical Crisis, Bleeding/Injury, Poisoning, Security/Violence, Flooding Life-Risk, and Direct SOS phrases in `backend/triage.js` and `frontend/js/triage.js` (zero ML training). Enforced strict factor order (`Negation first -> Safety lock -> Keyword count -> Short-body penalty -> Signal boost -> Location/timing -> Repeat cluster -> Category+Priority -> Clamped confidence <0.60 manual_review -> Time sensitivity`).
- **Simultaneous Dual Routing for Emergencies (`backend/db.js`, `backend/routes/requests.js`):** P0/Safety matches emit BOTH `Dual-Staff` (Meghna Rao in `staff_desk`) and `Dual-Field` (field specialist) notifications simultaneously without waiting for approval, recording both in `team_notifications` and `audit_logs`.
- **Hostel Warden Login System (`warden` / `demo123`):** Added `warden` JWT role (`ADMIN_WARDEN_PASSWORD` in `.env.example`, HTTP-only cookie + CSRF), P0/Hostel visibility, hostel hotspot map, isolated per-warden `warden_notes`, hostel-level alert flag, PIN-gated (`ADMIN_HOD_PIN`) Anonymous Reports view, daily hostel shift summary, and `403` enforcement preventing wardens from closing student tickets (`resolved` requires student confirmation).
- **Verified:** `31/31` automated tests passing (`2,101 ms`) including 5 unseen emergency scenarios and full Warden security boundary tests; `M01`–`M40` benchmark at `100%` category, `100%` priority, `100%` joint accuracy, `5/5` P0 recall, `0` urgent under-prioritized, `0/2` M04/M07 false-High, `0.826 ms/msg`.

## v1.3.0 — 2026-12-11
### Added & Hardened
- **6-Stage Triage Pipeline & Confidence Thresholds (`backend/triage.js`):** Explicit `Ingestion -> Classification (Safety-First) -> Confidence Scoring (short-body penalty + keyword boost) -> Routing Cascade (<0.60 manual_review, P0/High direct_escalation, >=0.85 KB auto-suggest) -> KB Auto-Check -> Audit Logging` running offline in `0.202 ms/msg`.
- **Empath-RAG Safety Guard & Curated Campus Directory:** Plain-code safety checks run before any LLM with fixed reviewed crisis replies (`safetyModeLocked`) and a curated `CAMPUS_DIRECTORY` (last verified `2026-12-01`). Lift entrapment (`M36`) routes to `Electrician + Warden`.
- **Knowledge Base Instant Answers & Similar Tickets:** Routine doubts (`M04`, `M30`, `M32`, `M40`) surface cited KB articles (`KB-NET-01`, `KB-NET-02`, `KB-STU-01`, `KB-RES-01`) inside the intake dialog; ticket detail shows Similar Past / Room Tickets.
- **Security Hardening & HOD PIN Gate:** HTTP-only cookie (`auth_token`) + CSRF token enforcement on cookie mutations alongside Bearer JWT, `scrypt` secret hashing, separate `aiRecommendedTeam` vs `team` storage, and PIN-gated Admin/HOD access (`ADMIN_HOD_PIN`) on Anonymous Teacher Reports.
- **SLA Risk Meter, Bilingual UI Switch & Editable Voice Input:** Added Low/Medium/High SLA risk meter + `"Will Breach Today"` KPI, `EN | HI | Hinglish` UI language switch, and editable Web Speech API voice input.
- **Evaluation Harness Metric (`urgentUnderPrioritized: 0`):** Verified across all 40 messages (`M01`–`M40`) with `28/28` automated tests passing.

## v1.2.0 — 2026-12-11
### Added & Fixed
- Direct urgent notifications (`"Notified directly — no approval needed"`), 5m/15m unacknowledged auto-escalation, Rule-Based Predictive System (`Sample data` tag, Dismiss, Preventive Tasks), P0 live student ETA + 1-tap emergency help, and Notification Log.

## v1.1.0 — 2026-12-11
### Added
- Specialist teams (`Plumber`, `Electrician`, `Carpenter`, `Mechanic`), Student Fix Confirmation gate + worker photo proof, room-pinned SVG campus map + navigation guide, Anonymous Teacher Reports, and Student Hub.

## v1.0.0 — 2026-12-11
### Added
- Initial full-stack upgrade on top of `Synapse_Kit2`: Express on port `3000`, `node:sqlite` seeded with `M01`–`M40`, JWT auth, fixed triage rules, clustering, What-If Lab, Before/After benchmark, Shift Report export, and offline fallback.
