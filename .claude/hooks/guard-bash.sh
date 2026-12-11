#!/bin/bash
# PreToolUse(Bash): block the few commands that are costly or hard to undo in this repo.
#   1. git commit messages with a Co-Authored-By trailer, or with em/en dashes (house style).
#   2. git push: `origin` may be the upstream repo (cpulvermacher/EvilAlarm). Pushing needs the
#      maintainer: put MAINTAINER_PUSH_OK=1 in the command once they have said where to push.
#   3. adb / emulator: adb may only talk to the one test device listed (as an IP address) in
#      .claude/hooks/test-device.local, which is not in git. Without that file, no adb at all.
#      Other devices on the network may belong to other tools and must not be touched.
#   4. eas build / submit / update: EAS builds cost credits. Override with MAINTAINER_EAS_OK=1
#      in the command, only when the maintainer asked for a build.
set -uo pipefail
INPUT=$(cat)
CMD=$(printf '%s' "$INPUT" | jq -r '.tool_input.command // empty' 2>/dev/null || true)
[ -z "$CMD" ] && exit 0

block() { printf 'BLOCKED by .claude/hooks/guard-bash.sh: %s\n' "$1" >&2; exit 2; }
word() { printf '%s' "$CMD" | grep -qE "(^|[;&|(\`[:space:]\"'])$1"; }

if word 'git([[:space:]]+-[^[:space:]]+)*[[:space:]]+commit([[:space:]]|$)'; then
  if printf '%s' "$CMD" | grep -qiP '(^|\n|\\n)[[:blank:]]*co-authored-by[[:blank:]]*:'; then
    block 'no Co-Authored-By trailer: the maintainer is the author of all commits.'
  fi
  if printf '%s' "$CMD" | grep -qP '\x{2014}|\x{2013}'; then
    block 'commit message contains an em or en dash. Use a hyphen, colon, comma or a new sentence.'
  fi
fi

if word 'git([[:space:]]+-[^[:space:]]+)*[[:space:]]+push([[:space:]]|$)' && ! printf '%s' "$CMD" | grep -q 'MAINTAINER_PUSH_OK=1'; then
  block 'git push needs the maintainer. Never push to the upstream cpulvermacher/EvilAlarm repo.'
fi

if word 'emulator[[:space:]]+-avd'; then
  block 'no emulator.'
fi
if word 'adb([[:space:]]|$)'; then
  DEVICE_FILE="$(dirname "$0")/test-device.local"
  DEVICE=$(head -n1 "$DEVICE_FILE" 2>/dev/null | tr -d '[:space:]')
  if ! printf '%s' "$DEVICE" | grep -qE '^[0-9]{1,3}(\.[0-9]{1,3}){3}$'; then
    block 'no adb: no test device configured in .claude/hooks/test-device.local.'
  fi
  IP=$(printf '%s' "$DEVICE" | sed 's/\./\\./g')
  ADB_OK="adb[[:space:]]+(-s[[:space:]]+$IP:[0-9]+[[:space:]]|(pair|connect|disconnect)[[:space:]]+$IP(:[0-9]+)?([[:space:]]|\$)|devices([[:space:]]|\$)|mdns[[:space:]]+services([[:space:]]|\$))"
  ALL=$(printf '%s' "$CMD" | grep -oE 'adb([[:space:]]+[^[:space:];&|]+){0,3}' | wc -l)
  GOOD=$(printf '%s' "$CMD" | grep -oE "$ADB_OK" | wc -l)
  if [ "$ALL" -ne "$GOOD" ]; then
    block "adb only for the configured test device: adb -s $DEVICE:<port> ..., adb pair|connect $DEVICE:<port>, adb devices, adb mdns services."
  fi
fi

if word '(npx[[:space:]]+)?eas(-cli(@[^[:space:]]+)?)?[[:space:]]+(build|submit|update)([[:space:]]|$)' \
  && ! printf '%s' "$CMD" | grep -q 'MAINTAINER_EAS_OK=1'; then
  block 'EAS builds cost credits. Only when the maintainer asked; then prefix the command with MAINTAINER_EAS_OK=1.'
fi
exit 0
