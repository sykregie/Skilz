#!/usr/bin/env bash
set -euo pipefail

REPO="sykregie/Skilz"

if ! gh auth status >/dev/null 2>&1; then
  echo "Please authenticate GitHub CLI first: gh auth login"
  exit 1
fi

echo "1/3 Updating repository description and topics..."
gh repo edit "$REPO" \
  --description "Offline-first CLI package manager & curated hub for AI coding agent skills (Antigravity, Claude Code, Cursor, Gemini CLI, OpenCode)." \
  --add-topic ai-agents \
  --add-topic claude-code \
  --add-topic cursor \
  --add-topic antigravity \
  --add-topic gemini-cli \
  --add-topic opencode \
  --add-topic skill-md \
  --add-topic cli \
  --add-topic typescript \
  --add-topic developer-tools

echo "2/3 Creating v0.1.0 release from CHANGELOG.md..."
if ! gh release view v0.1.0 --repo "$REPO" >/dev/null 2>&1; then
  gh release create v0.1.0 \
    --repo "$REPO" \
    --title "skilz v0.1.0" \
    --notes-file CHANGELOG.md
else
  echo "  v0.1.0 release already exists, skipping."
fi

echo "3/3 Creating starter 'good first issue' tasks for contributors..."
gh label create "good first issue" --repo "$REPO" --color "7057ff" --description "Good for newcomers" 2>/dev/null || true

gh issue create --repo "$REPO" \
  --title "Add a data-science / Python ML preset" \
  --label "good first issue" \
  --body "Add a curated \`presets/data-science.json\` preset bundling Python/ML/data skills and verify with \`npm run validate:registry\`. See \`CONTRIBUTING.md\` Track A."

gh issue create --repo "$REPO" \
  --title "Add \`skilz cache clean\` command to prune unused cached skills" \
  --label "good first issue" \
  --body "Add a \`skilz cache clean\` subcommand that lists cached skills in \`~/.skilz/cache\` not referenced by the current workspace and removes them on confirmation. See \`CONTRIBUTING.md\` Track B."

gh issue create --repo "$REPO" \
  --title "Add \`skilz list --json\` flag for scripting and CI pipelines" \
  --label "good first issue" \
  --body "Support \`--json\` output on \`skilz list\` and \`skilz doctor\` so teams can integrate skill audits into CI pipelines. See \`CONTRIBUTING.md\` Track B."

echo "Done! Check https://github.com/$REPO"
