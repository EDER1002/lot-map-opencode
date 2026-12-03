# Code Mode Lexical Analyzer

## Purpose

Recognize supported memory-provider calls inside OpenCode Code Mode execute operations.

## Supported syntax

- Dot notation for provider and method names.
- Bracket notation with static string keys.
- Qualified direct tool names.
- Existing MCP memory-provider prefixes.
- Configured custom memory providers.

## Input limits

- Maximum input length: 8000 UTF-16 code units.
- Malformed, non-string and oversized inputs retain the generic fallback.
- Analysis is static, bounded and conservative.

## Limitations

- This is not a complete JavaScript parser.
- Dynamic provider names and optional chaining may not be recognized.
- Calls inside template interpolations may not be recognized.
- Comments, strings and regular expressions do not count as tool calls.
- Mixed providers or unrelated tool categories retain the generic fallback.

## Counter semantics

- Multiple calls to one provider inside execute count as one observed memory operation.
- Lifecycle events must not duplicate operation counters.
- Provider counters survive recent-entry retention.
- Exposed child sessions contribute to aggregated counters.

## Privacy

- Inspected code is never executed or evaluated by Lot Map.
- Source code, arguments, credentials and note contents are not retained in activity state.
- Custom providers retain generic labels.

## Validation

- 27 automated tests passed.
- Real Graphify and Obsidian TUI validation on OpenCode v2.3.0.
- Clean isolated installation verified.

Full TUI type checking remains unverified.

Lot Map is a passive activity monitor, not a memory service or synchronization engine.
