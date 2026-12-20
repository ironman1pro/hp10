#!/usr/bin/env bash
# Starts the next city of the scrape plan (scrape-plan.yml), so planned cities run one after another,
# up to PLAN_PER_DAY a day (scripts/plan.ts more decides). Run from a workflow with GH_TOKEN set
# and permission actions: write.
#
# Every data-writing workflow shares one queue (concurrency group "data-writes"), and GitHub keeps
# only ONE run waiting in it: a newer waiting run cancels the older one. So if something is already
# waiting (an added business, the daily publish, the weekly update), this starts nothing. That run
# calls this script when it ends, and the next city starts then.
set -u
eval "$(npx tsx scripts/plan.ts more)"
[ "${MORE:-}" = "yes" ] || exit 0
WAITING=$(gh api "repos/$GITHUB_REPOSITORY/actions/runs?status=pending&per_page=1" --jq '.total_count' 2>/dev/null || echo 0)
if [ "${WAITING:-0}" != "0" ]; then
  echo "Another run is waiting its turn; it starts the next city when it ends."
  exit 0
fi
gh workflow run scrape-plan.yml --repo "$GITHUB_REPOSITORY" --ref "$GITHUB_REF_NAME" && echo "Started the next city."
