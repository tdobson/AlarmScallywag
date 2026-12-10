#!/bin/bash
# PreToolUse(Bash): block the few commands that are costly or hard to undo in this repo.
#   1. git commit messages with a Co-Authored-By trailer, or with em/en dashes (Tim's rules).
#   2. git push: origin is the UPSTREAM repo (cpulvermacher/EvilAlarm). Pushing needs Tim.
#      Override by putting SCALLYWAG_PUSH_OK=1 in the command once Tim has said where to push.
#   3. raw adb / emulator: the phone is shared with another( )tool (global rule: never raw adb).
#   4. eas build / submit / update: EAS builds cost credits. Override with SCALLYWAG_EAS_OK=1
#      in the command, only when Tim asked for a build.
set -uo pipefail
INPUT=$(cat)
CMD=$(printf '%s' "$INPUT" | jq -r '.tool_input.command // empty' 2>/dev/null || true)
[ -z "$CMD" ] && exit 0

block() { printf 'BLOCKED by .claude/hooks/guard-bash.sh: %s\n' "$1" >&2; exit 2; }
word() { printf '%s' "$CMD" | grep -qE "(^|[;&|(\`[:space:]\"'])$1"; }

if word 'git([[:space:]]+-[^[:space:]]+)*[[:space:]]+commit([[:space:]]|$)'; then
  if printf '%s' "$CMD" | grep -qiP '(^|\n|\\n)[[:blank:]]*co-authored-by[[:blank:]]*:'; then
    block 'no Co-Authored-By trailer: Tim is the author of all commits.'
  fi
  if printf '%s' "$CMD" | grep -qP '\x{2014}|\x{2013}'; then
    block 'commit message contains an em or en dash. Use a hyphen, colon, comma or a new sentence.'
  fi
fi

if word 'git([[:space:]]+-[^[:space:]]+)*[[:space:]]+push([[:space:]]|$)' && ! printf '%s' "$CMD" | grep -q 'SCALLYWAG_PUSH_OK=1'; then
  block 'git push needs Tim. origin is the upstream cpulvermacher/EvilAlarm repo.'
fi

# Tim's test phone is 192.0.2.60 (wireless debugging). The another tool phone is a different
# device and stays off limits. Every adb call must name .60 or be a harmless listing.
ADB_OK='adb[[:space:]]+(-s[[:space:]]+192\.0\.2\.60:[0-9]+[[:space:]]|(pair|connect|disconnect)[[:space:]]+192\.0\.2\.60(:[0-9]+)?([[:space:]]|$)|devices([[:space:]]|$)|mdns[[:space:]]+services([[:space:]]|$))'
if word 'emulator[[:space:]]+-avd'; then
  block 'no emulator (not enough RAM on devbox).'
fi
if word 'adb([[:space:]]|$)'; then
  ALL=$(printf '%s' "$CMD" | grep -oE 'adb([[:space:]]+[^[:space:];&|]+){0,3}' | wc -l)
  GOOD=$(printf '%s' "$CMD" | grep -oE "$ADB_OK" | wc -l)
  if [ "$ALL" -ne "$GOOD" ]; then
    block 'adb only for the test phone: adb -s 192.0.2.60:<port> ..., adb pair|connect 192.0.2.60:<port>, adb devices, adb mdns services. Never another( )tool's phone.'
  fi
fi

if word '(npx[[:space:]]+)?eas(-cli(@[^[:space:]]+)?)?[[:space:]]+(build|submit|update)([[:space:]]|$)' \
  && ! printf '%s' "$CMD" | grep -q 'SCALLYWAG_EAS_OK=1'; then
  block 'EAS builds cost credits. Only when Tim asked; then prefix the command with SCALLYWAG_EAS_OK=1.'
fi
exit 0
