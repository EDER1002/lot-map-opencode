# Lot Map for OpenCode

**A live activity map alongside your OpenCode session.**

![Version](https://img.shields.io/badge/version-0.1.2-blue) ![License](https://img.shields.io/badge/license-MIT-green) ![Status](https://img.shields.io/badge/status-experimental-orange)

[English](#overview) · [Español](#español)

## Overview

Lot Map for OpenCode is an independent, experimental port of [Lot Map for Claude Code](https://github.com/alexeyw/lot-map), created by [Aleksei Volodin (@alexeyw)](https://github.com/alexeyw). It adapts the original visualization engine to OpenCode v2 through a native terminal UI plugin.

The map turns observed session events into visual activity across stations: model, memory, files, terminal, network, browser, agents, skills and hooks. A compact sidebar displays counters and recent activity; the `/lot-map` command opens the larger map. No additional MCP server or model calls are required.

## OpenCode & Code Mode

Version 0.1.2 recognizes memory-provider calls inside Code Mode execute operations, including dot and bracket notation.

- Supports Graphify, Obsidian, OpenViking, RAG and configured memory providers.
- Multiple calls to the same provider inside one execute count as one observed memory operation.
- Mixed providers or unrelated tool categories retain the generic fallback classification.
- Uses bounded lexical analysis of up to 8000 UTF-16 code units.
- Does not execute, evaluate or retain inspected code or arguments.
- Dynamic provider names, optional chaining and some JavaScript constructs may not be recognized.

Lot Map remains a passive activity monitor. It does not install memory providers, synchronize vaults or manage their contents.

## Features

- Braille activity map with pulses, recent routes and station counters.
- Tool lifecycle tracking, elapsed times, errors and permission events when exposed by OpenCode.
- Compact sidebar and expanded map; reduced-motion option.
- Session isolation and optional aggregation of exposed child sessions.
- Name-based routing for tools such as Firefox Playwright, Scrapling, Omni Swarm, Graphify, OpenViking, Sec Analyzer, Neon, Hardware Bridge and VSCode Runner.
- Local, bounded, in-memory activity state; no plugin telemetry or activity-log files.

## Installation

Requirements: OpenCode v2 on Linux, Bash and standard GNU utilities. The uninstall script also requires Node.js. The initial manual smoke test was performed on Arch Linux with Kitty; other environments have not been verified.

Download or clone this repository, enter its root directory and run:

```bash
bash install.sh
```

The installer copies the plugin to `${XDG_CONFIG_HOME:-$HOME/.config}/opencode/plugins/lot-map-opencode`. It refuses to overwrite an existing installation and does not edit `opencode.jsonc`, `cli.json` or other plugins.

Restart OpenCode when it is safe to do so, open a conversation and enter:

```text
/lot-map
```

The map observes new events after loading; it does not reconstruct earlier activity. The compact summary is visible when the host sidebar is shown. On builds without the panel API, the plugin attempts to use a dialog instead.

If automatic local discovery does not work, check OpenCode's plugin-loading errors first. As an alternative, move the plugin directory outside `plugins` and add its absolute path as one entry in the existing `plugins` list in the TUI configuration (`cli.json`). Preserve all existing entries and do not register the same plugin twice. Configuration APIs may vary by OpenCode build.

## Local update v0.1.1

See [changes and limitations](CHANGELOG-v0.1.1.md). New memory classification is passive; no memory service is installed or connected. Optional `memoryPaths` accepts absolute knowledge roots and `memoryToolPrefixes` accepts MCP/tool prefixes. For example, `"memoryPaths": ["/home/example/notes"], "memoryToolPrefixes": ["my-vault"]` inside plugin options. Custom roots and prefixes are displayed as generic custom memory. The local update script is for a recognized v0.1.0 installation and creates a backup outside plugin discovery.

## Configuration

For explicit plugin registration, the following is an example of an individual entry, not a complete `cli.json`:

```json
{
  "package": "/absolute/path/to/lot-map-opencode",
  "options": {
    "language": "es",
    "sidebar": true,
    "motion": "full",
    "rows": 7,
    "includeSubagents": true,
    "theme": "dark"
  }
}
```

| Option | Description |
| --- | --- |
| `sidebar: false` | Disable the compact persistent summary while keeping `/lot-map`. |
| `motion: "reduced"` | Reduce animation. The view stops scheduling frames when idle. |
| `includeSubagents: false` | Restrict activity to the current session. |
| `rows` | Recent activity rows, clamped to 3–12. |
| `language` | Select a supported language from the original engine; some new labels remain Spanish. |
| `theme` | Select the engine's visual theme. |

The expanded map uses Braille graphics with at least 50 usable columns; narrow views fall back to text.

## Privacy and scope

The plugin receives OpenCode session events, ignores streamed text/reasoning deltas and does not retain prompts, tool arguments, command strings, paths, output or error text. Shell commands are briefly inspected for classification. It retains correlation and model identifiers, generic activity labels, timestamps, states and counters, with bounded retention (64 sessions, up to 80 active and 80 completed entries per session). It does not send telemetry, write activity logs or control the desktop, keyboard or other windows.

Only activity exposed by OpenCode can be observed. Tool names provide approximate classification; internal MCP operations and individual swarm workers are not automatically visible.

## Validation and limitations

**Experimental release — v0.1.0.**

- 13 automated tests passed in the build environment, covering synthetic event handling, routing, isolation, privacy, retention and engine rendering. See [test results](docs/test-results.txt).
- A subsequent manual smoke test in a real OpenCode session on Arch Linux/Kitty confirmed plugin loading, `/lot-map`, the sidebar, expanded Braille map, model/file/terminal counters and recorded durations.
- Live animation quality, individual MCP/subagent visibility, performance under sustained load and cross-platform compatibility still require validation. No full SDK typecheck or broad version-compatibility certification has been performed.
- Kitty image rendering, desktop GUI, historical replay, per-station token costs and internal swarm-worker visualization are not implemented in this port.

To run the synthetic tests, use Node.js 22+ and TypeScript (`tsc`) available on your PATH:

```bash
npm test
```

The image in [docs/original-braille.png](docs/original-braille.png) is an illustration from the upstream project, not a screenshot of this port. No private OpenCode conversations or personal workspace screenshots are included.

## Uninstall

From the repository root:

```bash
bash uninstall.sh
```

The script moves a recognized local installation out of the discovery directory and preserves a backup. If you registered the plugin manually, remove only its own registration instead. Restart OpenCode when your ongoing work permits.

## Credits and invitation

The original concept, drawing engine and command-classification work come from **Aleksei Volodin ([@alexeyw](https://github.com/alexeyw))** and the [original Lot Map for Claude Code project](https://github.com/alexeyw/lot-map). This port is based on upstream commit [`66e4dc8`](https://github.com/alexeyw/lot-map/commit/66e4dc8fc67b1480bdaa690679e5fe845bd689d0).

Thank you, Aleksei, for making Lot Map available under the MIT license. You are warmly invited to try this OpenCode adaptation, share feedback, and contribute if you are interested. Contributions and suggestions from the wider community are also welcome through issues and pull requests.

This is an independent adaptation, not an official release of the upstream project. No endorsement, affiliation or participation by the original author is implied.

OpenCode integration references: [plugin API](https://opencode.ai/docs/build/plugins/cli/), [CLI plugins](https://opencode.ai/docs/cli/plugins/) and [API](https://opencode.ai/docs/api).

## License

[MIT](LICENSE). The original copyright and license notice are preserved in full. The adaptation is distributed under the same terms. No ownership of the upstream work is claimed.

---

## Español

Lot Map for OpenCode es una adaptación independiente y experimental de [Lot Map for Claude Code](https://github.com/alexeyw/lot-map), creado por Aleksei Volodin. Permite visualizar la actividad de OpenCode en la terminal mediante un mapa braille y un resumen lateral, sin añadir otro servidor MCP ni solicitar llamadas adicionales al modelo.

### Instalación y uso

Descarga o clona el repositorio, entra en su carpeta y ejecuta:

```bash
bash install.sh
```

El instalador no sobrescribe instalaciones existentes ni modifica `opencode.jsonc`, `cli.json` u otros plugins. Reinicia OpenCode cuando no tengas tareas activas, abre una sesión y escribe `/lot-map`. El resumen compacto aparece en la barra lateral si OpenCode la muestra.

Para ocultar el resumen de forma persistente, utiliza `sidebar: false` en la configuración explícita del plugin; consulta el ejemplo en [Configuration](#configuration). Para retirar el plugin, ejecuta `bash uninstall.sh` desde el proyecto. Si lo registraste manualmente, retira únicamente esa entrada.

### Estado y privacidad

La versión 0.1.0 superó 13 pruebas automatizadas y una comprobación manual en Arch Linux con Kitty: carga del plugin, comando, paneles y registro de actividad del modelo, archivos y terminal. Las animaciones bajo carga, la detección individual de agentes y MCP, el rendimiento y la compatibilidad con otros entornos todavía requieren pruebas.

La actividad se conserva de forma limitada en memoria. No se guardan prompts, argumentos, comandos, rutas, salidas ni textos de error; no hay telemetría ni control del escritorio. Solo se observa lo que OpenCode expone a través de sus eventos.

### Agradecimientos

Gracias a [@alexeyw](https://github.com/alexeyw) por crear el proyecto original y compartirlo bajo MIT. Tanto él como la comunidad están invitados a probar la adaptación, aportar ideas y contribuir mediante issues y pull requests. No se presupone su participación ni su respaldo oficial.

Se conserva íntegramente la [licencia MIT original](LICENSE).


## Memory provider compatibility (v0.1.3)

Lot Map recognizes ai-memory, Graphify and Obsidian activity
through supported Code Mode call patterns.

- Correct classification of the ai-memory namespace.
- Compatibility with Obsidian and obsidian-general namespaces.
- Conservative handling of mixed-provider execution.
- No evaluation of Code Mode source for classification.
- Regression tests for supported memory providers and false positives.

Lot Map visualizes memory activity. It does not install memory
servers, store their knowledge or force models to consult them.
