# Lot Map for OpenCode

**Real-time activity visualization and optional, project-scoped memory observability for OpenCode v2.**

![Version](https://img.shields.io/badge/version-0.1.4-blue) ![License](https://img.shields.io/badge/license-MIT-green) ![Tests](https://img.shields.io/badge/tests-69%20passed-brightgreen) ![Status](https://img.shields.io/badge/status-experimental-orange)

[English](#overview) · [Español](#español) · [Installation / Instalación](docs/INSTALL.md) · [Changelog](CHANGELOG.md) · [Releases](https://github.com/EDER1002/lot-map-opencode/releases)

## Overview

Lot Map is an independent adaptation of [Lot Map for Claude Code](https://github.com/alexeyw/lot-map) by [Aleksei Volodin (@alexeyw)](https://github.com/alexeyw). Its native terminal UI turns OpenCode events into a live Braille activity map with a compact sidebar, an expanded `/lot-map` view and an optional local AI-Memory observer.

![Real OpenCode project panel](docs/screenshots/project-a.png)

*Actual RC.3 screenshot on Arch Linux/Kitty, cropped to the plugin. Counts are a point-in-time example, not defaults. The v0.1.4 release preserves the RC.3 runtime source.*

### Features

- Animated stations for model, user, memory, files, terminal, network, browser, agents, skills and hooks; elapsed times and recent event feed.
- Passive MCP classification, including AI-Memory, Graphify, Obsidian, OpenViking, RAG and configurable providers. Code Mode dot/bracket calls are recognized without evaluating source code. Mixed or unrecognized calls use a conservative fallback; multiple calls within a single execute do not imply separate tool events.
- Optional aggregate SQLite reads from a local personal AI-Memory store: captured sessions, observations, summaries, query signals, review records, proposals, parked claims and other recorded failures.
- General mode with no SQLite metrics; authorized project mode based on the visible session's exact location. Switches clear stale snapshots and pulse baselines. Project pulses never increment MCP session counters.
- One-time private policy (0600), reduced motion, bounded activity state, protected install/update and backup. No extra MCP server, LLM requests, desktop automation or plugin telemetry.

### Quick start

Linux, OpenCode v2, Bash and GNU utilities; Node.js is needed for testing/uninstall, Python 3 with SQLite for the optional observer. Tested on Arch Linux/Kitty; other platforms and remote or shared stores are not certified.

Download and verify the ZIP from Releases (run `sha256sum -c lot-map-opencode-v0.1.4.zip.sha256` next to the ZIP), extract and enter its directory, then:

```bash
bash install.sh
```

Restart idle OpenCode instances, open a conversation and type `/lot-map`. Existing installations are never overwritten by the installer. For RC.3, run `bash update-local.sh` first, then `bash update-local.sh --apply` after closing idle instances. For earlier versions, see [migration and rollback](docs/INSTALL.md).

### Enable persistent project metrics (optional)

Run from the extracted source directory. Replace example paths with your own registered, canonical project roots. Only list projects you explicitly authorize:

```bash
python3 -I -B scripts/configure-observer.py --workspace default \
  --project /absolute/path/to/project-a \
  --project /absolute/path/to/project-b
```

If validation succeeds, repeat with `--apply`. Launch OpenCode normally thereafter. The file `${XDG_CONFIG_HOME:-$HOME/.config}/opencode/lot-map-memory.json` remains private and outside the repository. Use `--replace --apply` with the complete approved list to change it; `--disable --apply` to remove it. Restart idle instances after changes. No exports are required. See [installation guide](docs/INSTALL.md) for details.

| General mode | Another authorized project |
| --- | --- |
| ![General mode](docs/screenshots/general-mode.png) | ![Independent project metrics](docs/screenshots/project-b.png) |

*Actual RC.3 panel crops, captured in separate local OpenCode contexts. The two projects' counters were checked independently.*

### Architecture & privacy

```mermaid
flowchart TD
  OC[OpenCode v2 events] --> A[Bounded activity / classifier]
  A --> V[Lot Map Braille UI]
  R[Visible session location] --> P{Exact private allowlist match?}
  P -->|No| G[General mode: no SQLite metrics]
  P -->|Yes| S[Read-only SQLite aggregates]
  S --> C[Scoped observer / stale result rejection]
  C --> V
  G --> V
```

The event path retains generic labels, correlation/model identifiers, timestamps and counters, not prompts, inspected code, commands, arguments, output, error text or file paths. The observer separately processes local directory paths and reads aggregate metadata, including exact matching of a known maintenance message; it does not display raw error messages, notes or conversation content. It neither installs nor manages the memory providers, invokes a reviewer, changes scheduler settings, approves proposals or writes to the memory database. Project metrics are aggregate, **not per-conversation statistics**. The local policy is an allowlist, not a multi-user authorization system. See [security](SECURITY.md).

### Validation

69 automated tests (50 TypeScript, 19 Python/SQLite) passed on RC.3 in the laboratory and on the user's Arch Linux system. The final package repeats the automated suite. Real RC.3 smoke tests confirmed normal launch, a general chat without SQLite metrics, and separately opened authorized projects with distinct aggregate counters. The RC.2 pulse was observed by the tester and the renderer is covered by automated tests. [Validation details and limitations](docs/VALIDATION.md).

**Not yet verified in the live SDK:** switching between two authorized projects within the same OpenCode instance, a fresh natural six-hour scheduler review, and broad SDK/platform/performance compatibility. The tests do not typecheck the full target TUI SDK. Missing or unauthorized locations fall back to general mode. The scheduler initialized indicator is historical, not proof of active scheduled review or LLM health. The project does not offer automatic Graphify rebuilds or Obsidian vault monitoring.

Run tests with Node.js 22+ and TypeScript available on PATH:

```bash
npx --yes --package=typescript@5.9.3 tsc -p tsconfig.test.json
node scripts/test-marker.cjs
node --test tests/*.test.cjs
npm run test:observer
```

### Configuration and removal

The optional explicit registration example (an entry, not a whole `cli.json`):

```json
{"package":"/absolute/path/to/lot-map-opencode","options":{"language":"es","sidebar":true,"motion":"full","rows":7,"includeSubagents":true,"theme":"dark"}}
```

`sidebar:false` hides the compact summary; `motion:"reduced"` reduces animation; `includeSubagents:false` limits activity to the visible session; `rows` is clamped to 3–12. `memoryPaths` and `memoryToolPrefixes` configure custom memory classification. Language and theme depend on the engine; some new observer labels remain in Spanish. The expanded Braille renderer requires enough columns. Do not register the same plugin twice. To remove a local installation, use `bash uninstall.sh` (moves it outside discovery); to remove observer policy separately, use the configurator's disable option.

## Español

**Lot Map es un plugin nativo para OpenCode v2 que visualiza en tiempo real la actividad de modelos, herramientas MCP, agentes, skills, archivos, terminal, red y hooks.** Conserva el motor Braille original y añade un observador opcional de metadatos de AI-Memory.

### Novedades v0.1.4

- Modo general sin métricas SQLite y modo proyecto con alcance exacto autorizado.
- Política persistente privada (0600); después de configurarla una vez, se inicia OpenCode de forma normal.
- Lectura SQLite local de solo lectura: sesiones, observaciones, resúmenes, señales de consulta, revisiones, propuestas y registros de mantenimiento.
- Pulsos visuales de cambios agregados independientes de los contadores MCP. Los cambios de sesión descartan resultados anteriores y no generan pulsos por la primera lectura.
- Clasificación de AI-Memory, Graphify, Obsidian y otros proveedores sin ejecutar ni conservar el código inspeccionado.
- Diferencia entre claims apartados por mantenimiento y otros fallos registrados; diferencia entre inicialización del scheduler y revisión transversal.

### Instalación y configuración

Descarga el ZIP y su SHA-256 desde Releases, verifica el archivo, extráelo y ejecuta `bash install.sh`. Reinicia OpenCode cuando no tenga tareas activas y escribe `/lot-map`. El instalador no sobrescribe una instalación existente. Si tienes RC.3, usa `bash update-local.sh` (simulación) y después `bash update-local.sh --apply` con OpenCode inactivo. Para otras versiones y rollback consulta [la guía bilingüe](docs/INSTALL.md).

Para activar el observador, ejecuta el configurador del apartado en inglés con las rutas absolutas de tus proyectos registrados. Primero sin `--apply`; luego con `--apply`. No se modifican `opencode.jsonc`, `cli.json`, hooks, servicios MCP ni el scheduler. Para quitar la política usa `--disable --apply`. Para retirar el plugin, `bash uninstall.sh` conserva una copia.

### Seguridad y validación

El observador solo es compatible con instalaciones personales locales. Si no puede identificar una ruta exacta autorizada, se mantienen las animaciones normales, sin cifras de otros proyectos. La clasificación de eventos no guarda prompts, argumentos, salidas ni código inspeccionado. La política y las bases de datos nunca deben subirse a GitHub. El observador no ejecuta aprendizaje automático ni aprueba propuestas.

Se aprobaron 69 pruebas de RC.3 en laboratorio y en Arch Linux. Se confirmó el modo general y dos proyectos autorizados abiertos por separado; no se ha confirmado el cambio real entre ambos dentro de una misma instancia ni una nueva revisión natural del scheduler. La v0.1.4 mantiene el código de ejecución de RC.3; los cambios finales son de empaquetado, documentación y actualización. Sigue siendo una adaptación experimental, no una certificación de todos los SDK o sistemas operativos. Consulta [validación](docs/VALIDATION.md) y [seguridad](SECURITY.md).

## Credits / Créditos

Original concept, drawing engine and command classification: **Aleksei Volodin ([@alexeyw](https://github.com/alexeyw))**, [Lot Map for Claude Code](https://github.com/alexeyw/lot-map), upstream commit [`66e4dc8`](https://github.com/alexeyw/lot-map/commit/66e4dc8fc67b1480bdaa690679e5fe845bd689d0). OpenCode adaptation: **EDER1002**. Contributions, issues and feedback are welcome. Independent adaptation; no affiliation or endorsement is implied.

The original [MIT license](LICENSE) and copyright notices are preserved. Se conserva la licencia MIT original y sus avisos de autoría.
