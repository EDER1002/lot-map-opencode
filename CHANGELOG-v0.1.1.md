# 0.1.1 — local test update

- Classify Graphify, Obsidian, OpenViking, generic memory and RAG MCP calls by known tool-name prefixes.
- Recognize direct CLI invocations and file operations in `graphify-out` or `.obsidian`; optional `memoryPaths` (absolute roots) and `memoryToolPrefixes` allow custom matching. Not a vault scanner; ordinary notes are not identified without configuration. Complex shell scripts are not parsed.
- Track separate memory-provider counts and active calls, aggregated across exposed child sessions; names of custom paths/tools are not displayed or saved in activity state.
- Keep the turn-active indicator between observed execution/step events. This is not proof of model inference; missing terminal events can leave it active.
- All 19 synthetic tests pass. Real OpenCode TUI/Obsidian/MCP validation remains pending.
- No automatic connection to Obsidian or Graphify, no new dependencies, no access to notes, no changes to OpenCode settings.
