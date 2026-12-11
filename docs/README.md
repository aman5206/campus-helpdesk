# Campus Helpdesk Triage — Documentation Overview

1. **Inspiration:** Campus students report urgent hostel, lab, exam, and Wi-Fi issues across messy free-text messages (including Hinglish and typos), while helpdesk staff spend shift hours manually reading every line, missing emergencies, and rewriting truncated handoffs.
2. **Demo / Try It Out:** Start the Express backend on port `3000` and serve `frontend/` via `npx http-server -p 8000` (see root [README.md](../README.md)).
3. **Problem & Real Starter Findings:** In the 40-message starter benchmark (`M01`–`M40`), legacy rules achieved only `42.5%` joint accuracy, missed `5/5` (`100%`) P0 emergencies (`M05`, `M09`, `M17`, `M27`, `M36`), and produced `100%` false-positive `High` alerts on `M04` (`"not urgent"`) and `M07` (`"urgent care form"`).
4. **Solution & Docs:**
   - [ARCHITECTURE.md](./ARCHITECTURE.md) — Segmented file map, SQLite schema, API endpoints, offline fallback flow.
   - [EVALUATION.md](./EVALUATION.md) — Measured before/after benchmark metrics and 25-test verification summary.
   - [GLOSSARY.md](./GLOSSARY.md) — Definitions of triage, SLA, P0, clusters, handoffs, and audit logs.
