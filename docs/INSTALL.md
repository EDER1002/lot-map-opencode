# Installation, upgrade and rollback / Instalación, actualización y restauración

## Fresh installation / Instalación nueva

Requirements: Linux, OpenCode v2, Bash, GNU coreutils/findutils; Python 3 and local AI-Memory SQLite for optional observation. Node.js 22+ for tests and uninstall. From extracted release: `bash install.sh`. It refuses to overwrite an existing plugin. Restart idle OpenCode clients and use `/lot-map` in a conversation. Default: no SQLite metrics without the private policy. No host settings are edited.

## RC.3 → v0.1.4

1. Run `bash update-local.sh` (dry run). It compares the exact runtime hashes and file inventory of RC.3, refuses unknown changes and symlinks.
2. Close idle OpenCode instances after all tasks finish. Run `bash update-local.sh --apply`. Keep the printed backup path. Existing policy and README are preserved; complete new docs are in the release archive. The runtime source is unchanged.
3. Restart normally, check `/lot-map`. Confirm the installed manifest version: `node -p 'require(process.argv[1]).version' "${XDG_CONFIG_HOME:-$HOME/.config}/opencode/plugins/lot-map-opencode/package.json"`.

Older installations: the RC.3 hash updater intentionally refuses older or modified builds. Review your current local changes and manual registration. Close idle clients, use `bash uninstall.sh` to move a recognized local installation to a backup, then `bash install.sh`. If installation fails, restore the backup before restarting. Do not overwrite unknown files or register two copies. Do not stop AI-Memory or other MCP services.

## Observer policy / Política del observador

Use your actual registered roots; exact matching is required. Do not authorize a home directory just to include everything. Default workspace `default`, database `~/.local/share/ai-memory/db/memory.sqlite`. Override database with `--db` only for a trusted local personal store. A dry run validates scope without writing:

```bash
python3 -I -B scripts/configure-observer.py --workspace default --project /absolute/path/project-a
# If dry run is successful, repeat with --apply.
```

Specify `--project` once for each approved project (1–32). `--replace --apply` replaces the entire list explicitly; `--disable --apply` removes only the policy. Restart idle clients after changing it. `LOT_MAP_MEMORY_OBSERVER=0` disables observation for a launch. Unknown directories, missing session location, invalid policy or failed reads do not authorize extra scope. The policy is not copied into the repository or release. The observer queries roughly every 15 seconds when scoped; route checks are separate.

## Restore previous version / Restaurar versión anterior

Close idle OpenCode clients first. Substitute the exact backup path printed by the updater (or uninstall). Do not use the backup while any relevant plugin instance is active. Preserve the failed version and do not delete the memory policy unless desired. RC.3 and v0.1.4 share the same policy format.

```bash
bash -c '
set -euo pipefail
CONFIG="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
DEST="$CONFIG/plugins/lot-map-opencode"
read -r -p "Exact plugin backup directory: " BACKUP
test -d "$BACKUP" && test ! -L "$BACKUP" && test -d "$DEST"
FAILED="$(mktemp -d "$CONFIG/.lot-map-restored.XXXXXX")"
mv -T -- "$DEST" "$FAILED/lot-map-opencode"
if ! mv -T --no-clobber -- "$BACKUP" "$DEST" || [[ -d "$BACKUP" ]]; then
  [[ -e "$DEST" ]] || mv -T -- "$FAILED/lot-map-opencode" "$DEST"
  exit 1
fi
printf "Current candidate preserved in %s\n" "$FAILED"
'
```

If an old install was already removed and the destination is absent, simply move the trusted backup to the original path with no-clobber after verifying both paths. Restart and verify version. For a normal removal, `bash uninstall.sh` preserves the plugin; observer policy removal is separate.

**ES:** El instalador no sobrescribe; el actualizador acepta únicamente la base exacta RC.3. Primero simulación, luego `--apply` cuando no haya tareas activas. Para versiones anteriores conserva respaldo con `uninstall.sh` antes de instalar. No se alteran AI-Memory ni sus servicios, ni las configuraciones de OpenCode. Configura los proyectos autorizados una vez y reinicia las instancias inactivas. Para restaurar, utiliza el directorio exacto del respaldo y conserva el candidato en otra ruta. El modo general nunca debe presentar cifras de proyectos ajenos.
