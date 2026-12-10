# Lot Map v0.1.4-rc.1 — experimental candidate

- Opt-in AI-Memory project metadata observer, separated from the existing session event counters.
- Read-only SQLite snapshot via Python standard library; exact workspace and repository path match, ambiguity rejected.
- Fourteen allowlisted numeric fields, ten compact summary lines, differences between consecutive snapshots (not event reconstruction).
- Poll every 15 seconds after each read; subprocess timeout 2.5 seconds, database lock timeout 150 ms, query progress budget 0.8 seconds. No overlapping polling. Stop on plugin unload.
- No new MCP, model calls, hooks, writes, credentials, prompt content, network traffic, or database copies.
- No automatic approval or learning scheduler changes. Decision and application counts are distinct; no assumption about approval semantics. Scheduler metadata is not proof of a six-hour cadence.
- Existing event engine and provider routing unchanged. Graphify/Obsidian continue to use visible OpenCode events.
- New updater accepts only exact v0.1.3 source from development archive, default dry run, backup outside plugin discovery.
- Candidate: real OpenCode TUI and installed AI-Memory database still require local verification. No publication or installation performed.
