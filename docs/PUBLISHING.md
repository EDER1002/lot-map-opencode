# Maintainer release procedure / Publicación del mantenedor

This package is a full source release, not a Git history replacement. It does not include credentials, a `.git` directory, private policy, databases or the original conversation screenshots. Cropped panel images show real historical aggregate numbers; review them before making the repository public. The manifest remains `private: true` to prevent accidental npm publication; distribute with GitHub Releases, not `npm publish`.

## 1. Review archive and source against the remote

Download both `lot-map-opencode-v0.1.4.zip` and `lot-map-opencode-v0.1.4.zip.sha256` to `~/Descargas`. Use your authenticated Git/GitHub CLI locally. This procedure expects the existing public v0.1.3 runtime; if the remote changed, stop and reconcile rather than overriding the newer files. It clones into a new directory and does not touch your active repositories or installation.

```bash
bash -c '
set -Eeuo pipefail
cd "$HOME/Descargas"
sha256sum -c lot-map-opencode-v0.1.4.zip.sha256
REPO="$HOME/Descargas/lot-map-v014-publicacion"
test ! -e "$REPO"
TEMP="$(mktemp -d)"
trap "rm -rf -- \"\$TEMP\"" EXIT
unzip -q lot-map-opencode-v0.1.4.zip -d "$TEMP"
ROOT="$TEMP/lot-map-opencode-v0.1.4"
gh auth status
git clone --branch main https://github.com/EDER1002/lot-map-opencode.git "$REPO"
cd "$REPO"
(cd "$REPO" && sha256sum -c "$ROOT/base-v0.1.3.sha256")
if git ls-remote --exit-code --tags origin refs/tags/v0.1.4 >/dev/null; then
    echo "Tag v0.1.4 already exists; stop." >&2; exit 1
else
    test "$?" -eq 2 || exit 1
fi
cp -a "$ROOT/." "$REPO/"
# Stage only files from the verified release archive (no pre-existing local work).
while IFS= read -r -d "" f; do git add -- "${f#./}"; done < <(cd "$ROOT" && find . -type f -print0)
git diff --cached --check
git diff --cached --stat
git diff --cached --name-status
printf "\nPreview only: nothing committed or pushed. Review %s\n" "$REPO"
'
```

Check the staged diff and public screenshots before proceeding. If a hash mismatch occurs, preserve the clone and report the mismatch; do not skip the check. The remote public base may differ, since this package was built from the local validated RC.3. The branch is never force-pushed.

## 2. Publish the reviewed commit and release

Only after reviewing the files and confirming the public screenshots are suitable:

```bash
bash -c '
set -Eeuo pipefail
cd "$HOME/Descargas/lot-map-v014-publicacion"
ZIP="$HOME/Descargas/lot-map-opencode-v0.1.4.zip"
(cd "$HOME/Descargas" && sha256sum -c lot-map-opencode-v0.1.4.zip.sha256)
gh auth status
git diff --cached --check
git diff --quiet
test -z "$(git ls-files --others --exclude-standard)"
git fetch origin main
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)"
if git ls-remote --exit-code --tags origin refs/tags/v0.1.4 >/dev/null; then
    echo "Tag already exists; stop." >&2; exit 1
else
    test "$?" -eq 2 || exit 1
fi
git commit -m "Release v0.1.4: intelligent memory ecosystem"
git push origin HEAD:main
COMMIT="$(git rev-parse HEAD)"
gh release create v0.1.4 "$ZIP" "$ZIP.sha256" \
  --repo EDER1002/lot-map-opencode \
  --target "$COMMIT" \
  --title "Lot Map v0.1.4 — Intelligent Memory Ecosystem" \
  --notes-file RELEASE_NOTES.md --draft
gh release view v0.1.4 --repo EDER1002/lot-map-opencode
'
```

The commit is public after `git push`; the release is initially a draft. Inspect the draft and assets at https://github.com/EDER1002/lot-map-opencode/releases and publish it using GitHub's interface or `gh release edit v0.1.4 --repo EDER1002/lot-map-opencode --draft=false`. If branch protection blocks the push, create a pull request instead; never force-push or disable protections. If release creation fails after the push, inspect the existing tag/release and use the exact pushed commit before retrying, without repeating the commit or overwriting a tag.

**ES:** Primero valida el ZIP y crea una copia nueva del repositorio. Revisa el diff, las capturas y el alcance antes de publicar. El segundo bloque crea un commit y lo sube sin forzar; crea el release como borrador para revisión. Solo después publica el release. No incluyas el ZIP dentro del commit ni datos privados. No se necesita publicar un paquete npm.
