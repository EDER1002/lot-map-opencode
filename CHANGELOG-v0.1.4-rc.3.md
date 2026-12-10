# 0.1.4-rc.3 — Dynamic session scope

- General mode keeps the existing session events, MCP counts and graphics without SQLite statistics.
- Project mode uses the current session's own `location.directory`, matched against a user-approved list of canonical repository roots in a separate private policy. No fallback to the launch directory, home, other projects or global totals.
- A single scoped observer resets its baseline and pulse on session/directory changes. In-flight results from invalidated scopes are discarded. No parallel SQLite helpers in one plugin instance.
- One-time local policy configuration (dry run by default, mode 0600 on apply); no modifications to OpenCode configuration, hooks or AI-Memory scheduler.
- Existing RC.2 aggregate metrics, parked claims and project pulse retained. Exact-path checks reject changed symlink targets.
- Limitations: local personal use only, not remote/multi-user. Requires the real TUI SDK to expose the session's location. Exact root matching deliberately excludes nested or unknown directories. No automatic authorization of newly discovered projects. General mode is available inside an open conversation; no session events exist before a conversation is opened. SQLite polling remains 15 s; route checks 500 ms. Live OpenCode validation pending.
