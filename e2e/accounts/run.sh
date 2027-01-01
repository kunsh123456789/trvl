#!/bin/bash
# Tests accounts against a real Supabase running on this computer (needs Docker). Start it once with:
#   npx supabase start -x realtime,imgproxy,studio,edge-runtime,logflare,vector,supavisor,postgres-meta
set -e; cd "$(dirname "$0")/../.."
eval "$(npx supabase status -o env 2>/dev/null | grep -E '^(API_URL|PUBLISHABLE_KEY)=')"
export NEXT_PUBLIC_SUPABASE_URL=$API_URL NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$PUBLISHABLE_KEY NEXT_DIST=.next-accounts
[ -n "$SKIP_BUILD" ] || npm run build
npx playwright test -c e2e/accounts/playwright.config.ts --trace off "$@"
