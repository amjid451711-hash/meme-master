#!/usr/bin/env bash
# Retry the EAS Android preview build until it submits (or attempts run out).
# The egress proxy intermittently kills api.expo.dev GraphQL calls with
# "socket hang up" at a random step; each attempt restarts cleanly and a
# failed attempt creates no build, so retrying is safe.
# Uses the eas-cli binary directly (npx sometimes swallows the CLI's output
# entirely, leaving an empty log); falls back to npx if the cache is gone.
# The node-fetch retry preload (eas-fetch-retry-preload.cjs) retries
# connection-reset requests up to 4x — measured 20/20 vs 17/20 without it.
cd ~/workspace/meme-master/apps/mobile || exit 1
PRELOAD="$(cd "$(dirname "$0")" && pwd)/eas-fetch-retry-preload.cjs"
EAS_BIN=$(ls -d ~/.npm/_npx/*/node_modules/eas-cli/bin/run 2>/dev/null | head -1)
if [ -n "$EAS_BIN" ]; then
  EAS_CMD="node -r $PRELOAD $EAS_BIN"
else
  EAS_CMD="npx eas-cli@latest"
fi
echo "using: $EAS_CMD"
for attempt in 1 2 3 4 5 6 7 8 9 10; do
  echo "=== attempt $attempt $(date -u +%H:%M:%S) ==="
  $EAS_CMD build --platform android --profile preview --non-interactive < /dev/null > "/tmp/eas_retry_$attempt.log" 2>&1
  code=$?
  echo "exit=$code"
  tail -4 "/tmp/eas_retry_$attempt.log"
  # Did a build get created (even if this attempt's tail died)?
  count=$($EAS_CMD build:list --platform android --limit 1 --json 2>/dev/null | python3 -c "import sys,json; print(len(json.load(sys.stdin)))" 2>/dev/null || echo 0)
  echo "builds listed: $count"
  if [ "$count" != "0" ]; then
    echo "BUILD_SUBMITTED attempt=$attempt"
    $EAS_CMD build:list --platform android --limit 1 --json 2>/dev/null | python3 -c "import sys,json; b=json.load(sys.stdin)[0]; print('id:', b.get('id')); print('status:', b.get('status')); print('url:', 'https://expo.dev/accounts/shahidnisar/projects/meme-master/builds/' + str(b.get('id')))"
    exit 0
  fi
  # Stop only on a clear NON-transient error; everything else (including
  # empty logs / silent exits / socket hangups) is retried.
  if grep -qiE "FREE_TIER|ValidationError|UNAUTHORIZED|not found|Invalid|already exists|EAS_BUILD.*DISABLED|TOO_MANY_PENDING" "/tmp/eas_retry_$attempt.log"; then
    echo "NON_TRANSIENT_FAILURE attempt=$attempt — stopping"
    exit 2
  fi
  sleep 5
done
echo "ALL_ATTEMPTS_FAILED"
exit 3
