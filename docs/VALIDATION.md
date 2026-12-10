# Validation record / Registro de validación

Date: 2026-12-10. Candidate RC.3: 50 TypeScript + 19 Python/SQLite tests passed on Arch Linux/Kitty, OpenCode v2, AI-Memory 3.4.5. The final v0.1.4 release preserves all runtime source files from RC.3 and repeats the automated tests (see `test-results-v0.1.4.txt`).

| Check / Comprobación | Evidence / Evidencia |
|---|---|
| RC.3 installation and policy | Local terminal: exact RC.2 base accepted, backup created, version RC.3, two registered projects authorized, policy 0600 |
| General mode | Real panel crop; no SQLite metrics shown |
| Authorized project A | Real panel crop: 1,731 observations, 15 sessions, 1 summary, 13 parked claims, 0 other recorded claim failures |
| Authorized project B | Real panel crop: 712 observations, 3 sessions, 3 parked claims, 0 other recorded claim failures |
| Memory provider coexistence | Earlier live individual calls to AI-Memory `memory_status`, Graphify `graph_stats`, Obsidian `vault_stats` succeeded; Graphify warned of a possibly stale graph |
| Capture and finalization | Earlier live SQLite reads increased with ordinary work; targeted manual finalize changed open sessions 1→0 and summaries 0→1 |
| Animation | RC.2 tester observed animation; synthetic tests cover project pulses, real Braille renderer and reduced motion |
| Isolation | Separate live launches displayed different scopes; synthetic tests cover A→B→A, stale results, general mode and exact authorization |
| Scheduler | Configuration enabled, interval 21,600 seconds; historical report shows two runs and two proposals, one approved and one pending; no new scheduled review verified |

Pending: live switching between authorized projects inside one instance, sustained performance tests, full SDK typechecking, additional platforms and new natural scheduler execution. No claim of production-grade or comprehensive security verification. Historical data does not guarantee future health. Screenshots were cropped to show only the map/panel and point-in-time aggregate metrics.

**ES:** Validación real en Arch Linux de inicio normal, modo general y dos proyectos por separado; captura y finalización manual también verificadas. El cambio de proyecto dentro de una sola instancia está probado mediante simulación, no en el SDK real. No se ha confirmado una nueva revisión natural del scheduler. Las capturas no contienen las conversaciones de origen. Los resultados históricos no garantizan el estado presente del sistema.
