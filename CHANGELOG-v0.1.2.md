# Lot Map for OpenCode v0.1.2

## Fixed

- Correct memory classification for Code Mode execute operations.
- Recognize dot and bracket notation for supported memory providers.
- Recognize qualified direct tool names while preserving existing MCP prefixes.
- Reclassify calls when session.tool.called supplies the relevant input.
- Avoid duplicate memory counters across tool lifecycle events.

## Privacy and limitations

- Bounded lexical analysis with an 8000 UTF-16 code unit limit.
- Inspected code is never executed, evaluated or retained in activity state.
- Mixed providers and unrelated tool categories retain the generic fallback.
- Multiple calls from one provider in a single execute count as one observed operation.
- Dynamic JavaScript constructs may not be recognized.

## Validation

- 27 automated tests passed.
- Clean installation verified in an isolated environment.
- Real TUI validation with Graphify and Obsidian on OpenCode v2.3.0.
- Same-provider and mixed-provider counter behavior verified.
- No new production dependencies.

Full TUI type checking and automatic Graphify-Obsidian synchronization remain unverified or unimplemented.

The original MIT license and upstream authorship credits are preserved.
