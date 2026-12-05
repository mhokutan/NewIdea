#!/bin/sh
# Uploads services/mia-site/worker.mjs as the "miaperatransportation" Worker and keeps its existing static assets.
set -e
cd "$(dirname "$0")/../services/mia-site"
curl -sf -X PUT "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/workers/scripts/miaperatransportation" \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  -F 'metadata={"main_module":"worker.mjs","compatibility_date":"2026-10-01","keep_assets":true,"bindings":[{"type":"assets","name":"ASSETS"}]};type=application/json' \
  -F "worker.mjs=@worker.mjs;type=application/javascript+module" | python3 -c "import sys,json;d=json.load(sys.stdin);print('ok' if d.get('success') else d.get('errors'))"
