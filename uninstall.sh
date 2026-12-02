#!/usr/bin/env bash
set -euo pipefail
config="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
dest="$config/plugins/lot-map-opencode"
if [[ ! -d "$dest" || -L "$dest" ]]; then echo 'No hay una instalación regular para retirar.'; exit 0; fi
if ! node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));if(j.name!=="lot-map-opencode")process.exit(1)' "$dest/package.json"; then echo 'Identidad no reconocida; no se modificó nada.' >&2; exit 1; fi
backup="$config/lot-map-disabled-$(date +%Y%m%d-%H%M%S)-$$"
mv -T --no-clobber -- "$dest" "$backup"
printf 'Plugin retirado de la carpeta de descubrimiento. Copia conservada en %s\n' "$backup"
