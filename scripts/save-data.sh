#!/usr/bin/env bash
# Commit and push data/ from a workflow, safely.
#   bash scripts/save-data.sh "<commit message>" "<commands that rebuild the data from data/raw>"
# If someone else pushed in the meantime and the files clash (history files change on every run),
# nothing is lost: this resets to the latest version, puts this run's raw scrape files back,
# re-runs the rebuild commands on top, and tries again (up to 4 times).
# Writes pushed=yes|no to $GITHUB_OUTPUT when it is set.
# CARRY="data/checks.json ..." (optional): extra files whose changes from this run are added again after a clash, record by record
# (scripts/merge-data.mjs), so a change saved by someone else in the meantime stays.
set -u
MSG="$1"; REBUILD="${2:-true}"
BRANCH="${GITHUB_REF_NAME:-$(git rev-parse --abbrev-ref HEAD)}"
out() { [ -n "${GITHUB_OUTPUT:-}" ] && echo "pushed=$1" >> "$GITHUB_OUTPUT"; return 0; }
git config user.name "homepros10-bot"
git config user.email "homepros10-bot@users.noreply.github.com"
commit() { git add -A data; if git diff --cached --quiet; then return 1; fi; git commit -q -m "$MSG"; }
START=$(git rev-parse HEAD)
if ! commit; then echo "Nothing changed"; out no; exit 0; fi
KEEP=$(mktemp -d)
for f in ${CARRY:-}; do # before and after this run, taken once
  git show "$START:$f" > "$KEEP/was-$(basename "$f")" 2>/dev/null || rm -f "$KEEP/was-$(basename "$f")"
  [ -f "$f" ] && cp "$f" "$KEEP/$(basename "$f")"
done
for i in 1 2 3 4; do
  if git pull -q --rebase origin "$BRANCH" && git push -q origin "HEAD:$BRANCH"; then echo "Saved: $MSG"; out yes; exit 0; fi
  echo "Save clashed with a newer version (attempt $i). Rebuilding on top of it."
  git rebase --abort 2>/dev/null || true
  cp -r data/raw "$KEEP/" 2>/dev/null || true   # this run's scrape results
  git fetch -q origin "$BRANCH" && git reset -q --hard "origin/$BRANCH"
  cp -r "$KEEP/raw/." data/raw/ 2>/dev/null || true
  for f in ${CARRY:-}; do node scripts/merge-data.mjs "$KEEP/was-$(basename "$f")" "$KEEP/$(basename "$f")" "$f" || { echo "Merging $f failed"; exit 1; }; done
  bash -c "$REBUILD" || { echo "Rebuild failed"; exit 1; }
  if ! commit; then echo "Nothing left to save"; out no; exit 0; fi
  sleep $((i * 5))
done
echo "Could not save after 4 attempts"; out no; exit 1
