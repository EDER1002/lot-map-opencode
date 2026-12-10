# Lot Map v0.1.4-rc.2 — Intelligent Memory Observer

Candidate, not a stable release. Based on the exact RC.1 source validated on Arch Linux.

- Separate claims parked by abandoned-session maintenance from other claims with a recorded failure. The exact v3.4.5 message is matched in SQLite; no error text is returned. Other failures are historical markers, not live health.
- Separate scheduler initialization metadata from cross-session experience-review metadata. Neither proves scheduler liveness or successful scheduled review.
- Add opt-in launch-directory project discovery, with explicit workspace and database; use nearest Git boundary or exact non-Git directory. Explicit project takes precedence; unknown or ambiguous matches fail closed. Does not follow session/project switches.
- Group panel by capture, learning and recorded system state. Positive changes create one decorative inbound memory pulse in the expanded map only; no synthetic session event, feed entry, provider count or station count. First read and recovery after a read failure do not replay history.
- Upgrade from verified RC.1 with backup outside plugin discovery. Existing configs and services untouched. No new dependencies.

Pending: live RC.2 SDK/TUI validation, actual scheduled review of the newly finalized session, and Graphify freshness monitoring. Provider counters remain actual tool activity, not health probes; no automatic Graphify/Obsidian calls.
