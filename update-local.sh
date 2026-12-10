#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
config="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
dest="$config/plugins/lot-map-opencode"
[[ $# -le 1 && ( $# -eq 0 || "${1:-}" == '--apply' ) ]] || { echo 'Usage: bash update-local.sh [--apply]' >&2; exit 2; }
[[ -d "$dest" && ! -L "$dest" ]] || { echo 'No regular installation found.' >&2; exit 1; }
[[ -z "$(find "$dest" -type l -print -quit)" ]] || { echo 'Symlinks found; manual migration required.' >&2; exit 1; }
(cd "$dest" && sha256sum --check --status "$root/base-v0.1.4-rc.3.sha256") || { echo 'Installed runtime does not match RC.3; nothing changed. See docs/INSTALL.md.' >&2; exit 1; }
# Reject unrecognized runtime files and preserve all unrelated installed files.
expected="$(cd "$root" && find src -type f -printf '%P\n' | LC_ALL=C sort)"
actual="$(cd "$dest" && find src -type f -printf '%P\n' | LC_ALL=C sort)"
[[ "$expected" == "$actual" ]] || { echo 'Unexpected runtime files; nothing changed.' >&2; exit 1; }
for f in CHANGELOG.md docs/INSTALL.md; do [[ ! -e "$dest/$f" ]] || { echo "Existing $f; nothing changed." >&2; exit 1; }; done
if [[ "${1:-}" != '--apply' ]]; then
  echo 'Exact RC.3 runtime verified. Dry run: nothing changed.'
  echo 'After closing idle OpenCode instances, use --apply.'
  exit 0
fi
backup="$(mktemp -d "$config/.lot-map-backup-v0.1.4-rc.3.XXXXXX")"
stage="$(mktemp -d "$config/.lot-map-update.XXXXXX")"
rollback(){
  local rc=$?
  if [[ ! -e "$dest" && -d "$backup/lot-map-opencode" ]]; then mv -T -- "$backup/lot-map-opencode" "$dest" || echo "Restore manually from $backup" >&2; fi
  rm -rf -- "$stage"
  exit "$rc"
}
trap rollback EXIT
cp -a -- "$dest/." "$stage/"
cp --remove-destination -- "$root/package.json" "$root/CHANGELOG.md" "$stage/"
mkdir -p -- "$stage/docs"
cp --remove-destination -- "$root/docs/INSTALL.md" "$stage/docs/"
# Keep installed README and local configuration intact; full documentation in release archive.
mv -T -- "$dest" "$backup/lot-map-opencode"
mv -T --no-clobber -- "$stage" "$dest"
[[ ! -d "$stage" ]] || { echo "Destination occupied; backup retained at $backup" >&2; exit 1; }
trap - EXIT
printf 'Updated to v0.1.4.\nBackup: %s/lot-map-opencode\n' "$backup"
