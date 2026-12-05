#!/usr/bin/env bash
# Smoke test of the four routes against a running server: bash scripts/smoke-api.sh [base-url]
# Uses member-local / admin-local access codes in development (VT_MEMBER_CODE / VT_ADMIN_CODE in production).
B=${1:-http://localhost:3000}
T=$(mktemp -d)
J=$T/cookies.txt
C="curl -s --max-time 90"
EMAIL="smoke-$(date +%s)@example.com"
step() { printf '\n== %s\n' "$1"; }

step "join (simulated membership)"; $C -c $J -b $J -H 'content-type: application/json' -d "{\"name\":\"Smoke Builder\",\"email\":\"$EMAIL\"}" $B/api/auth/join
step "key before paying (expect 402)"; $C -o /dev/null -w '%{http_code}' -c $J -b $J -X POST $B/api/keys
step "pay \$10 (test mode)"; $C -c $J -b $J -X POST $B/api/pay
step "create API key"; K=$($C -c $J -b $J -X POST $B/api/keys | node -pe 'JSON.parse(require("fs").readFileSync(0)).token'); echo "${K:0:7}…"
step "REST: PUT /api/v1/draft"; $C -X PUT -H "authorization: Bearer $K" -H 'content-type: application/json' -d '{"tagline":"Builds things fast","story":"Started in a garage."}' $B/api/v1/draft
step "REST with a bad key (expect 401)"; $C -o /dev/null -w '%{http_code}' -X PUT -H 'authorization: Bearer vt_bad' -d '{}' $B/api/v1/draft
step "MCP initialize"; $C -X POST -H "authorization: Bearer $K" -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"smoke","version":"1"}}}' $B/api/mcp
step "MCP tools/list"; $C -X POST -H "authorization: Bearer $K" -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' $B/api/mcp | head -c 160
step "MCP save_profile"; $C -X POST -H "authorization: Bearer $K" -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"save_profile","arguments":{"location":"Belgium","price":"Free"}}}' $B/api/mcp | head -c 220
step "MCP without a key (expect 401)"; $C -o /dev/null -w '%{http_code}' -X POST -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":4,"method":"tools/list"}' $B/api/mcp
step "PDF brief"; $C -c $J -b $J -o $T/brief.pdf -w '%{http_code} %{content_type} %{size_download} bytes' $B/api/brief.pdf
step "upload a JPEG (expect a clear 422)"; $C -c $J -b $J -F "file=@design/brands/hey-quad/landing.png" $B/api/upload | head -c 200
step "upload a transparent PNG"; $C -c $J -b $J -F "file=@assets/template.png" $B/api/upload | head -c 260
step "dashboard view"; $C -c $J -b $J $B/api/draft | node -pe 'const d=JSON.parse(require("fs").readFileSync(0)); JSON.stringify({status:d.status, routes:Object.keys(d.routes)})'
step "submit"; $C -c $J -b $J -X POST $B/api/draft | head -c 120
echo
rm -rf "$T"
