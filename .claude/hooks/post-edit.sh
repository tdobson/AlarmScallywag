#!/bin/bash
# PostToolUse(Edit|Write|MultiEdit): keep edited files clean as they are written.
#   - Zero em/en dashes in any text file (Tim's hard rule for anything a person reads).
#   - Biome format + safe lint fixes on JS/TS/JSON, and report what is left to fix.
# Exit 2 sends the message back to Claude; the edit itself has already happened.
set -uo pipefail
INPUT=$(cat)
FILE=$(printf '%s' "$INPUT" | jq -r '.tool_input.file_path // empty' 2>/dev/null || true)
[ -z "$FILE" ] || [ ! -f "$FILE" ] && exit 0
ROOT=${CLAUDE_PROJECT_DIR:-$(pwd)}
case "$FILE" in
  */node_modules/*|*/legacy/*|*/.git/*|*/dist/*|*/dist-*/*|*/android/build/*|*/.expo/*) exit 0 ;;
esac

case "$FILE" in
  *.ts|*.tsx|*.js|*.mjs|*.cjs|*.json|*.md|*.kt|*.xml|*.sh|*.gradle|*.html|*.css)
    if grep -nP '\x{2014}|\x{2013}' "$FILE" >/tmp/alarmscallywag-dash-hits.$$ 2>/dev/null; then
      {
        echo "Em/en dash found in $FILE (zero-dash rule). Replace with -, :, a comma or a new sentence:"
        head -5 /tmp/alarmscallywag-dash-hits.$$
      } >&2
      rm -f /tmp/alarmscallywag-dash-hits.$$
      exit 2
    fi
    rm -f /tmp/alarmscallywag-dash-hits.$$
    ;;
esac

case "$FILE" in
  *package-lock.json) exit 0 ;;
  *.ts|*.tsx|*.js|*.mjs|*.cjs|*.json)
    BIOME="$ROOT/node_modules/.bin/biome"
    [ -x "$BIOME" ] || exit 0
    OUT=$(cd "$ROOT" && nice -n 19 "$BIOME" check --write --no-errors-on-unmatched --colors=off "$FILE" 2>&1)
    if [ $? -ne 0 ]; then
      { echo "Biome found problems in $FILE (formatting was applied; fix these):"; printf '%s\n' "$OUT" | head -40; } >&2
      exit 2
    fi
    ;;
esac
exit 0
