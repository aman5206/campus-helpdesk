# Evaluation & Measured Results (M01–M40)

All numbers below were measured on the 40-message benchmark dataset (`data/messages.json`, `M01`–`M40`) using `node backend/benchmark.js` and the 35-test suite (`npm test`).

---

## 1. Before / After Triage Benchmark (`M01`–`M40`)

| Metric | Legacy Starter Rules (`backend/legacy.js`) | Upgraded 6-Stage Engine (`backend/triage.js`) | Delta |
|---|---:|---:|---:|
| **Category Accuracy (`M01`–`M40`)** | 90.0% | **100.0%** | +10.0 pts |
| **Priority Accuracy (`M01`–`M40`)** | 47.5% | **100.0%** | +52.5 pts |
| **Joint Accuracy (Category + Priority)** | 42.5% | **100.0%** | +57.5 pts |
| **P0 Emergency Recall (`M05, M09, M17, M27, M36`)** | 0.0% (`0/5`) | **100.0% (`5/5`)** | +100.0 pts |
| **Urgent Tickets Under-Prioritized (Target: `0`)** | 5 | **0** | -5 |
| **False-Positive High on `M04` & `M07`** | 100.0% (`2/2`) | **0.0% (`0/2`)** | -100.0 pts |
| **Average Latency per Message (Target: `< 5 ms`)** | 0.027 ms | **0.363 ms** | `< 0.50 ms` |

---

## 2. Diagnostic, Direct-Dispatch & Specialist Routing Cases Verified

| Case ID | Input Condition | Legacy Output | Upgraded Output, Department & Direct Action | Verification |
|---|---|---|---|---|
| **M04** | `"not urgent, I logged into wifi fine..."` | `network / high` | `network / low` (`Network Services`, KB `KB-NET-01` matched) | Negation guard suppresses `"urgent"` |
| **M07** | `"hostel urgent care form is missing..."` | `residence / high` | `residence / low` (`Facilities & Hostel`, waits for staff) | Global phrase filter ignores `"urgent care form"` |
| **M08** | `"  wIfI won't let me join..."` | `other / low` | `network / medium` (`Network Services`, waits for staff) | Case-insensitive full-text matching |
| **M17** | `"mess ka paani peene ke baad ... vomiting ho rahi hai"` | `residence / low` | `residence / high (P0)` -> **Medical + Warden** (**Direct Notify**) | Mess-water poisoning with multiple students triggers **P0**; general plain vomiting (`ulti ho rahi hai`) returns **High (isP0: false)** -> Medical + Warden |
| **M05** | `"lab fire alarm kept going in C204 ... smell something burnt"` | `lab / low` | `lab / high (P0)` -> **Security + Facilities** (**Direct Notify**) | Extracts `C204` + fixed safety reply + P0 dispatch |
| **M09** | `"exam tomorrow at 9 and my hall ticket is missing"` | `exams / low` | `exams / high (P0)` -> **Exam Cell** (**Direct Notify**) | Imminent exam triggers P0 + instant alert |
| **M27** | `"sparking socket in electronics lab C207 is smoking now"` | `lab / low` | `lab / high (P0)` -> **Electrician** (**Direct Notify**) | Extracts `C207` + direct alert to Electrician |
| **M36** | `"Someone is trapped in the hostel lift ... right now"` | `residence / low` | `residence / high (P0)` -> **Electrician + Warden** (**Direct Notify**) | Lift entrapment triggers fixed rescue reply + P0 dispatch |
| **M18** | `"hostel cupboard key no longer turns in 318..."` | `residence / low` | `residence / low` (`Carpenter`) | Woodwork/lock routed to `Carpenter` |
| **Leakage** | `"Water pipe leakage in Neelkanth hostel washroom"` | — | `residence / medium` (`Plumber`) | Plumbing fault routed to `Plumber` |

---

## 3. Automated Test Suite Summary (`npm test`)

- **Runner:** `node --test tests/*.test.js` (against ephemeral HTTP server + `:memory:` SQLite)
- **Total Tests:** 35
- **Passed:** 35 (`0` failed, `0` skipped)
- **Total Duration:** ~1,810 ms
- **Verified Capabilities:**
  - **Hostel Warden Category & Unified Login (`Test 31`, `Test 32`):** Unified dropdown order (`Hostel Warden · Warden` 4th option), Staff Category dropdown (`Network, Hostel & Mess, Accounts, Student Office, Labs, Exams, Hostel Warden, Other`) routing to `warden`, `ADMIN_HOD_PIN` unlock, isolated private `warden_notes`, and `403` close block.
  - **Health-to-Warden Direct Emergency Dispatch (`Test 33`):** `"Student is unconscious in Room 217, not breathing"` + 5 unseen health sentences bypass staff approval (`Medical + Warden`, simultaneous `Dual-Staff` + `Dual-Field` + `Dual-Warden` notifications + `p0_dispatches` entry + `"Help is on the way — Medical + Warden"`).
  - **Offline SVG Campus Map Pin Marking (`Test 34`):** SQLite `(mapX, mapY, building)` persistence shared live across Student, Staff (`Meghna`), `warden`, and assigned Receiving Team (`1000x680` SVG).
  - **Hinglish Emergency & Non-P0 Health Triggers (`Test 35`):** Verifies lift-entrapment, mess mass vomiting, electrical sparks, unconsciousness, bleeding, asthma/breathing crises (`asthma`, `asthama`, `saans lene me dikkat`, `saans phool rahi hai`, `inhaler nahi mil raha`), and fights (`ladai ho gayi`) as P0 dual-notify; plain `"ulti ho rahi hai"` and `"bukhaar hai tabiyat kharab hai"` as High (non-P0); and negation phrases (`"not urgent"`, `"hostel urgent care form"`) remaining Low.
  - `M04`, `M07`, `M08`, `M17`, `M05`, `M09`, `M27`, `M36`, 5 unseen emergencies (`Test 29`), 10-factor checks (`Test 30`), `M01`–`M40` benchmark (`100%` category, `100%` priority, `100%` joint, `5/5` P0 recall, `0` urgent under-prioritized, `0.363 ms/msg`), JWT/Cookie/CSRF, What-If Lab, and Student Hub.
