#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
config="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
dest="$config/plugins/lot-map-opencode"
if ! command -v opencode >/dev/null; then echo 'OpenCode no está disponible en PATH.' >&2; exit 1; fi
version="$(opencode --version)"
printf 'OpenCode: %s\n' "$version"
if ! grep -Eq '(^|[^0-9])2\.[0-9]+\.[0-9]+' <<< "$version"; then echo 'Se requiere OpenCode v2; no se modificó nada.' >&2; exit 1; fi
if [[ -e "$dest" || -L "$dest" ]]; then echo "Ya existe $dest; no se sobrescribirá." >&2; exit 1; fi
mkdir -p -- "$config/plugins"
stage="$(mktemp -d "$config/.lot-map-install.XXXXXX")"
trap 'rm -rf -- "$stage"' EXIT
cp -R -- "$root/src" "$root/package.json" "$root/tui.tsx" "$root/LICENSE" "$root/README.md" "$stage/"
mkdir -p "$stage/docs"
cp -- "$root/docs/INSTALL.md" "$root/docs/observer-pilot-rc3.md" "$stage/docs/"
cp -- "$root/CHANGELOG.md" "$stage/"
# Fail rather than replace an existing destination, even if it appeared after the check.
mv -T --no-clobber -- "$stage" "$dest"
if [[ -d "$stage" ]]; then echo 'Destino ocupado; no se sobrescribió.' >&2; exit 1; fi
printf 'Instalado en %s\nReinicia OpenCode, abre una sesión y escribe /lot-map.\n' "$dest"
printf 'No se modificaron opencode.json(c), cli.json, MCP ni otros plugins.\n'
