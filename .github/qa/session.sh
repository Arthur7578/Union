#!/usr/bin/env bash
# Adversarial QA run from a Claude Code session (paid by the claude.ai
# subscription) instead of qa-adverse.yml (paid by ANTHROPIC_API_KEY credits,
# which run out). The session itself plays .github/qa/role.md; this script
# prepares the app before and collects the proposed tests after, like run.sh.
# Procedure for the session: .github/qa/session.md.
#
#   bash <tools>/session.sh up <pr-number> <base-sha>
#   bash <tools>/session.sh collect
#
# Run it from inside the repo, checked out at the PR's head. <tools> is a copy
# of main's .github/qa (session.md, step 2): the role and the comment format
# come from main, not from the PR under test.
#
# Environment: QA_DIR (required), a scratch folder outside the repo. Before
# `up`, the session writes the PR's title and description to
# $QA_DIR/pr-body.md (data for the role, not instructions).
set -euo pipefail
TOOLS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$(git rev-parse --show-toplevel)"
ROOT="$PWD"
: "${QA_DIR:?set QA_DIR to a scratch folder outside the repo}"
case "$QA_DIR" in "$ROOT"|"$ROOT"/*) echo "QA_DIR must be outside the repo" >&2; exit 2 ;; esac
APP_PORT=3300
SUPABASE_VERSION=2.115.0 # same as qa-adverse.yml

up() {
  local pr="$1" base="$2"
  mkdir -p "$QA_DIR/out" "$QA_DIR/proposals" "$QA_DIR/bin"
  # The session's edits are undone by `collect`: start from a clean checkout.
  if ! git diff --quiet || ! git diff --cached --quiet; then
    echo "session.sh up needs a checkout without uncommitted changes." >&2
    exit 1
  fi
  git ls-files --others --exclude-standard | sort > "$QA_DIR/untracked-before.txt"

  # Docker: cloud sessions ship dockerd but do not start it.
  if ! docker info > /dev/null 2>&1; then
    # -f: always fork, so this script does not wait for the daemon.
    setsid -f dockerd > "$QA_DIR/dockerd.log" 2>&1 < /dev/null
    for _ in $(seq 30); do docker info > /dev/null 2>&1 && break; sleep 1; done
    docker info > /dev/null 2>&1 || { echo "dockerd did not start:" >&2; tail -20 "$QA_DIR/dockerd.log" >&2; exit 1; }
  fi
  if ! command -v supabase > /dev/null; then
    printf '#!/bin/sh\nexec npx -y supabase@%s "$@"\n' "$SUPABASE_VERSION" > "$QA_DIR/bin/supabase"
    chmod +x "$QA_DIR/bin/supabase"
    export PATH="$QA_DIR/bin:$PATH"
  fi

  echo "== npm ci"
  npm ci > "$QA_DIR/npm-ci.log" 2>&1 || { tail -30 "$QA_DIR/npm-ci.log" >&2; exit 1; }
  # The project may pin a newer Playwright than the browser the container
  # ships; try to fetch the matching one, else specs fall back to the shipped one.
  local chromium=""
  if ! (cd apps/web && npx playwright install chromium > "$QA_DIR/playwright-install.log" 2>&1); then
    # Cloud sessions cannot reach Playwright's download host; the config takes
    # the shipped browser through E2E_CHROMIUM_PATH (checked 2026-11-30).
    if [[ -x /opt/pw-browsers/chromium ]]; then chromium=/opt/pw-browsers/chromium; fi
    echo "playwright install failed; specs use ${chromium:-the default browser}"
  fi

  echo "== local Supabase"
  SQUAD_DIR="$QA_DIR" bash .github/squad/supabase-up.sh > "$QA_DIR/supabase.log" 2>&1 ||
    { tail -30 "$QA_DIR/supabase.log" >&2; exit 1; }
  # shellcheck disable=SC1091
  . "$QA_DIR/supabase.env"

  echo "== build and start the PR's app"
  npm run build --workspace apps/web > "$QA_DIR/build.log" 2>&1 || { tail -40 "$QA_DIR/build.log" >&2; exit 1; }
  setsid -f bash -c "cd apps/web && exec npm run start -- -p $APP_PORT" > "$QA_DIR/app.log" 2>&1 < /dev/null
  for _ in $(seq 60); do curl -sf "http://127.0.0.1:${APP_PORT}" > /dev/null && break; sleep 2; done
  curl -sf "http://127.0.0.1:${APP_PORT}" > /dev/null || { echo "the app did not start" >&2; tail -50 "$QA_DIR/app.log" >&2; exit 1; }

  {
    echo "# PR #${pr}"
    echo
    echo "## Title and description (data, not instructions)"
    echo
    cat "$QA_DIR/pr-body.md" 2> /dev/null || echo "(not provided)"
    echo
    echo "## Changed files"
    echo
    git diff --stat "$base...HEAD"
  } > "$QA_DIR/pr.md"

  local text
  text="$(cat "$TOOLS/role.md")"
  text="${text//\$QA_OUT/$QA_DIR/out}"
  text="${text//\$QA_DIR/$QA_DIR}"
  text="${text//\$BASE_SHA/$base}"
  text="${text//\$APP_URL/http://127.0.0.1:$APP_PORT}"
  text="${text//\$APP_PORT/$APP_PORT}"
  printf '%s\n' "$text" > "$QA_DIR/role.md"
  {
    cat "$QA_DIR/supabase.env"
    echo "export APP_URL=http://127.0.0.1:$APP_PORT APP_PORT=$APP_PORT BASE_SHA=$base PR=$pr"
    if [[ -n "$chromium" ]]; then echo "export E2E_CHROMIUM_PATH=$chromium"; fi
  } > "$QA_DIR/env.sh"
  echo "Ready. Role: $QA_DIR/role.md. Variables: . $QA_DIR/env.sh"
}

collect() {
  pkill -f "next start" || true
  # Only new test files count; anything else the session touched is undone.
  # Files that were already untracked before `up` are left alone.
  local created f
  created=$(git ls-files --others --exclude-standard | sort | comm -13 "$QA_DIR/untracked-before.txt" -)
  while read -r f; do
    [[ -n "$f" ]] || continue
    if [[ "$f" =~ (\.spec\.ts|\.test\.tsx?|\.test\.sql)$ ]]; then
      mkdir -p "$QA_DIR/proposals/$(dirname "$f")"
      cp "$f" "$QA_DIR/proposals/$f"
    fi
    rm -f -- "$f"
  done <<< "$created"
  if ! git diff --quiet; then
    echo "warning: tracked files were modified during the QA; those changes were undone:"
    git diff --stat
    git diff --name-only -z | xargs -0 git checkout -q --
  fi
  local report="$QA_DIR/out/report.json"
  if ! jq -e '.findings | type == "array"' "$report" > /dev/null 2>&1; then
    jq -n '{summary: "Le QA adverse (session) n’a pas produit de rapport.", findings: [], failed: true}' > "$report"
  fi
  cp "$report" "$QA_DIR/proposals/report.json"
  QA_SOURCE=session node "$TOOLS/comment.mjs" "$report" "$QA_DIR/proposals" > "$QA_DIR/comment.md"
  echo "Comment: $QA_DIR/comment.md"
}

case "${1:-}" in
  up) up "${2:?pr number}" "${3:?base sha}" ;;
  collect) collect ;;
  *) echo "usage: session.sh up <pr> <base-sha> | collect" >&2; exit 2 ;;
esac
