@AGENTS.md

## Claude Code notes

- Hooks live in `.claude/hooks/` and are wired in `.claude/settings.json`:
  `guard-bash.sh` (blocks pushes, raw adb, unapproved EAS builds, commit messages with
  Co-Authored-By or dashes) and `post-edit.sh` (Biome format and lint on every edited JS/TS/JSON
  file, and the zero em/en dash check on every text file). If a hook blocks you, fix the cause;
  do not work around it.
- Before saying a change is done: `npm run check` green, and for UI changes `npm run export:web`
  plus a look at the result in Firefox (the firefox-devtools MCP) or `npm run e2e`.
- Native (Kotlin) changes are only proven by `scripts/android-compile.sh` succeeding.
