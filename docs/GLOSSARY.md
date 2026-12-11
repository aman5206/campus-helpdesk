# Glossary

- **Triage:** First-pass classification of an incoming campus support message by category, urgency (priority), specialist department, and structured next action.
- **Direct Notification (`Notified directly — no approval needed`):** Instant auto-assignment and field alert for P0 / High urgent cases without waiting for helpdesk staff approval first.
- **P0 Auto-Escalation:** Automatic escalation to Senior Lead / Chief Warden with a second notification if a field team fails to acknowledge a P0 ticket within 5 minutes (15 minutes for High).
- **Predictive System (`Sample data`):** Rule-based heuristic forecasting (no ML training) surfacing Repeat-Issue Warnings, Zone Hotspots, SLA Breach Risks, Peak-Load Forecasts, and Likely Next Failures with cited evidence.
- **Preventive Task:** Inspection work order generated from a predictive alert (e.g., inspecting all sockets in Labs Block C or checking hostel lift interlocks) that teams can mark Done.
- **Student Fix Confirmation:** Closure gate requiring the reporting student to click `"Yes, it is fixed"` after a team marks Work Done; clicking `"No, still not fixed"` reopens and escalates the ticket to a Senior Lead.
- **SLA Time Calculator:** Live countdown calculating remaining or overdue hours from ticket creation (`High`: 4h, `Medium`: 24h, `Low`: 72h).
- **Cluster (Repeat-Room Cluster):** Grouping of two or more reports for the same category and room/asset (`M01+M02+M03`, `M10+M11+M12`) without merging distinct rooms (`C204` vs `C207`, `B114` vs `A302`).
- **Anonymous Teacher Report:** Privacy-preserving submission storing no student identity, tracked via `#A-xxx` codes, where Admin/HOD sees full context and Faculty sees only issue summary and date.
- **Student Hub:** Separate academic workspace containing Attendance View, Teacher Notes upload/search, and Weekly Timetable.
