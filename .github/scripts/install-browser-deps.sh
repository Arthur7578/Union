#!/usr/bin/env bash
# Installs the Ubuntu packages the Playwright browsers need (about 140 MB).
#
# The runners fetch them from Azure's Ubuntu mirror. It usually takes seconds,
# but some runners get about 160 kB/s: 15 minutes, which pushed e2e past its
# 20-minute limit, on main too (2026-12-27). So the first attempt has a time
# limit; past it, the download carries on from Ubuntu's own server, keeping
# the packages already fetched.
#
# Usage: install-browser-deps.sh chromium webkit   (from apps/web)
set -euo pipefail

limit="${FIRST_ATTEMPT_SECONDS:-150}"
mirrors="${APT_MIRRORS_FILE:-/etc/apt/apt-mirrors.txt}"

# As root, so that the time limit can also stop apt, which Playwright starts.
as_root() { sudo env "PATH=$PATH" "$@"; }

if as_root timeout --kill-after=10 "$limit" npx playwright install-deps "$@"; then
  exit 0
fi

echo "::warning::Browser packages not installed within ${limit}s, trying again from archive.ubuntu.com"
if [ -f "$mirrors" ]; then
  as_root sed -i '/azure\.archive\.ubuntu\.com/d' "$mirrors"
  # Never leave apt without a server.
  if ! grep -q 'archive\.ubuntu\.com' "$mirrors"; then
    echo 'http://archive.ubuntu.com/ubuntu/' | as_root tee -a "$mirrors" > /dev/null
  fi
fi
# In case the first attempt was stopped while installing.
as_root dpkg --configure -a
as_root npx playwright install-deps "$@"
