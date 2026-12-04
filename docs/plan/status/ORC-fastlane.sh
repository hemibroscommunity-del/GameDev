#!/bin/bash
# the fast lane's guarded command: fastlane.sh <PR> <head sha>
set -e; R=repos/hemibroscommunity-del/gamedev; N=$1; H=$2
git fetch -q origin main; M=$(git rev-parse origin/main); git fetch -q origin refs/pull/$N/head:refs/pr/$N; [ "$(git rev-parse refs/pr/$N)" = "$H" ] || { echo HEAD-MOVED; exit 1; }
F=$(git diff --name-only $M...$H); echo "$F" | sed 's/^/  /' | head -60
BAD=$(echo "$F" | grep -E '^(\.github/|src/networking/|server/)' | grep -vE '^server/test/' || true); [ -z "$BAD" ] || { echo "REFUSED PATHS: $BAD"; exit 1; }
# part 72, 02:25 UTC 12-04: '../../server/src/' in an import( is worker code too (node-seen.test.mjs:85, #2598: it stopped only at the LOOK). part 54, 08:40 UTC 12-02: a real import of worker code always stops; a suite that only READS a worker file as text (to pin a mirrored number: block-cue.test, #2494) stops for a LOOK, then 'seen' (finish.md part 8 rule 1: "imports nothing from server/src/")
for t in $(echo "$F" | grep -E '^server/test/' || true); do if git show $H:$t | grep -qE "(from|import\(|require\() *['\"](\.\./src/|(\.\./)+server/src/)"; then echo "WORKER IMPORT in $t"; exit 1; fi; if git show $H:$t | grep -qE "server/src/" && [ "$3" != "seen" ]; then echo "LOOK: $t names server/src/ (a text read? re-run with 'seen'):"; git show $H:$t | grep -nE "server/src/" | cut -c1-200; exit 1; fi; done
HITS=$(git diff $M...$H -- src | grep -E '^\+' | grep -vE '^\+\+\+' | grep -nE '_gold|bagGive|bagTake|\.coins|loginkey|wsClient|act\(|sendMsg|\.send\(|fetch\(' || true)
if [ -n "$HITS" ] && [ "$3" != "seen" ]; then echo "LOOK AT THESE (re-run with 'seen'):"; echo "$HITS" | cut -c1-220; exit 1; fi
C=$(gh api "$R/commits/$H/check-runs?per_page=100" --jq '[.check_runs[]|"\(.name)=\(.conclusion)"]|join(" ")'); echo "$C"
for c in test playable memory-budget lint-build; do echo " $C " | grep -q " $c=success " || { echo "NOT GREEN: $c"; exit 1; }; done
! gh api $R/pulls/$N --jq .body | grep -qiE '(close|fix|resolve)[sd]? #[0-9]+' || { echo CLOSING-KEYWORD; exit 1; }
[ "$(gh api $R/commits/main --jq .sha)" = "$M" ] || { echo MAIN-MOVED; exit 1; }
[ "$(gh api $R/pulls/$N --jq '"\(.base.ref) \(.head.sha) \(.state)"')" = "main $H open" ] || { echo PR-STATE; exit 1; }
T=$(git merge-tree --write-tree $M $H); echo "T=$T"
gh api -X POST $R/pulls/$N/ccr/ready_for_review --jq '.draft // "ready"' >/dev/null
gh api -X PUT $R/pulls/$N/merge -f merge_method=merge -f sha=$H --jq '.sha+" merged="+(.merged|tostring)'
sleep 2; git fetch -q origin main; echo "main=$(git rev-parse origin/main) tree=$(git rev-parse origin/main^{tree})"; [ "$(git rev-parse origin/main^{tree})" = "$T" ] && echo TREE-OK
