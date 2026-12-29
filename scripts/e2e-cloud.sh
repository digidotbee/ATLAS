#!/usr/bin/env bash
# M1 part 2: build the app against the running local Supabase (`npx supabase@2.122.1 start`)
# and run the e2e-cloud browser flows. Needs Docker. CI runs this in the `cloud` job.
set -euo pipefail
cd "$(dirname "$0")/.."

SUPABASE="${SUPABASE_BIN:-npx --yes supabase@2.122.1}"
status="$($SUPABASE status -o env)"
value() { printf '%s\n' "$status" | sed -n "s/^$1=\"\(.*\)\"$/\1/p"; }
api_url="$(value API_URL)"
publishable_key="$(value PUBLISHABLE_KEY)"
mailpit_url="$(value MAILPIT_URL)"
# Only the local stack's own key: e2e-cloud/deletion.spec.ts runs the cleanup Worker with it.
secret_key="$(value SECRET_KEY)"
if [[ -z "$api_url" || "$publishable_key" != sb_publishable_* ]]; then
  echo "supabase status printed no API URL or publishable key. Is the local stack running (supabase start)?" >&2
  exit 1
fi

VITE_SUPABASE_URL="$api_url" VITE_SUPABASE_PUBLISHABLE_KEY="$publishable_key" npx vite build --outDir dist-cloud --emptyOutDir
SUPABASE_API_URL="$api_url" SUPABASE_PUBLISHABLE_KEY="$publishable_key" SUPABASE_SECRET_KEY="$secret_key" \
  MAILPIT_URL="${mailpit_url:-http://127.0.0.1:24324}" npx playwright test -c "${PLAYWRIGHT_CLOUD_CONFIG:-playwright.cloud.config.ts}" "$@"
