# Lot Map v0.1.3

## Fixed

- Recognize ai-memory as a memory provider in Code Mode.
- Prevent supported ai-memory calls from being classified as network activity.

## Compatibility

- Preserve Graphify and Obsidian classification.
- Support the obsidian-general namespace.
- Preserve conservative classification for mixed-provider calls.

## Tests

- Add regression coverage for memory provider namespaces.
- Verify that quoted examples are not counted as memory calls.

## Privacy

- No dynamic evaluation of Code Mode source.
- No new runtime dependencies.
- No personal vaults or OpenCode configurations included.
