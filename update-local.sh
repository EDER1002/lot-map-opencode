#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
config="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
dest="$config/plugins/lot-map-opencode"
[[ "${1:-}" == '--apply' ]] || { echo 'Cierra OpenCode cuando no tenga tareas activas. Después ejecuta bash update-local.sh --apply'; exit 0; }
[[ -d "$dest" && ! -L "$dest" ]] || { echo 'No se encontró una instalación regular; no se modificó nada.' >&2; exit 1; }
command -v node >/dev/null
node -e 'const p=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));if(p.name!=="lot-map-opencode"||p.version!=="0.1.0")process.exit(1)' "$dest/package.json" || { echo 'Se requiere Lot Map v0.1.0; no se modificó nada.' >&2; exit 1; }
(cd "$dest" && sha256sum --check --status "$root/base-code.sha256") || { echo 'Código instalado distinto del original; no se modificó nada.' >&2; exit 1; }
if [[ -e "$dest/src/memory.ts" || -L "$dest/src/memory.ts" ]]; then echo 'Ya existe src/memory.ts; no se modificó nada.' >&2; exit 1; fi
# Keep backups outside plugin discovery, and stage before moving the installed plugin.
backup="$(mktemp -d "$config/.lot-map-backup-v0.1.0.XXXXXX")"
stage="$(mktemp -d "$config/.lot-map-update.XXXXXX")"
rollback(){
  local rc=$?
  if [[ ! -e "$dest" && -d "$backup/lot-map-opencode" ]]; then mv -T -- "$backup/lot-map-opencode" "$dest" || echo "Restaura manualmente desde $backup" >&2; fi
  rm -rf -- "$stage"
  exit "$rc"
}
trap rollback EXIT
cp -a -- "$dest/." "$stage/"
# Only replace known implementation files; preserve other existing files.
for file in src/activity.ts src/types.ts src/tui.tsx src/memory.ts; do cp --remove-destination -- "$root/$file" "$stage/$file"; done
# Preserve locally customized package metadata; only bump the version.
node -e 'const fs=require("fs"),p=process.argv[1],j=JSON.parse(fs.readFileSync(p,"utf8"));j.version="0.1.1";fs.writeFileSync(p,JSON.stringify(j,null,2)+"\n")' "$stage/package.json"
cp --remove-destination -- "$root/CHANGELOG-v0.1.1.md" "$stage/CHANGELOG-v0.1.1.md"
mv -T -- "$dest" "$backup/lot-map-opencode"
mv -T --no-clobber -- "$stage" "$dest"
[[ ! -d "$stage" ]] || { echo 'Destino ocupado; copia anterior en respaldo.' >&2; exit 1; }
trap - EXIT
printf 'Actualizado a v0.1.1: %s\nRespaldo: %s\nNo se modificó la configuración ni el repositorio GitHub.\n' "$dest" "$backup/lot-map-opencode"
