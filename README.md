# skilz

[![CI](https://github.com/sykregie/Skilz/actions/workflows/ci.yml/badge.svg)](https://github.com/sykregie/Skilz/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js >= 20](https://img.shields.io/badge/node-%3E%3D20-brightgreen.svg)](https://nodejs.org)

An offline-first CLI package manager and curated hub for AI coding agent skills following the open `SKILL.md` standard.

Fetch skills once from a central registry, explore what each skill does and why you need it, and link them cleanly into the native discovery folders of your coding agents—on Linux, macOS, and Windows.

```text
$ skilz info debug-detective

  Debug Detective (debug-detective)
  Role:      Developer   Risk: text-only   License: MIT
  Source:    bundled (offline-ready)

  What it is used for:
    Tracking down tricky bugs, test failures, and runtime crashes.

  Why you need it:
    Stops agents from making blind trial-and-error edits and locks every fix in with a regression test.

  Install:   skilz add debug-detective
```

---

## Quickstart

```bash
# Run instantly without installing
npx skilz-cli

# Or install globally to use the short `skilz` command anywhere
npm install -g skilz-cli
skilz

# Install a curated preset into the current project
npx skilz-cli add core-dev

# Install offline-ready community skills without network access
npx skilz-cli add minimal-starter --offline

# Install globally for specific agents
npx skilz-cli add frontend-design humanizer --global --agent antigravity claude-code
```

Once installed, your AI agent **automatically discovers** the linked `SKILL.md` files on its next session—just ask normally, or name a skill directly (e.g. *"use `pr-reviewer` on my git diff"*).

---

## Commands

| Command | Description |
| --- | --- |
| `skilz` / `skilz init` | Interactive terminal UI: explore skills by role, install presets or cherry-pick with Back navigation, list installed skills, or run `doctor`. |
| `skilz search [query]` | Browse or filter the registry (`-r, --role <role>`, `-c, --category <category>`). Uses a compact grouped table for large results. |
| `skilz info <id>` | Show a skill or preset card: **What it's used for**, **Why you need it**, risk tier, upstream repo, and install command. |
| `skilz add <targets...>` | Non-interactive install of skills or presets (`-a, --agent`, `-g, --global`, `--offline`). |
| `skilz remove [skills...]` | Remove links from target agent folders without deleting `~/.skilz/cache`. |
| `skilz list` | Display installed skills, risk tiers, cache status, and target agents (`-g, --global`). |
| `skilz sync` | Restore all workspace skills recorded in `skilz.lock.json` (`--offline`). |
| `skilz update [skill]` | Refresh cached upstream GitHub skills via shallow sparse-checkout (or tarball/raw fallback). |
| `skilz doctor` | Audit installed skills for broken symlinks, missing `SKILL.md`, invalid YAML frontmatter, or duplicate name conflicts. |
| `skilz create <name>` | Scaffold a valid community skill folder (`SKILL.md`, optional `--with-references` and `--with-scripts`) ready for a PR. |

---

## Curated Catalog (31 Skills, 6 Presets)

Skills are organized by **Role** so you can find what you need without scrolling through a wall of text:

- **Developer** (`-r developer`) — `superpowers`, `grill-me`, `handoff`, `agent-skills`, `ponytail`, `gsd-core`, `mcp-builder`, `skill-creator`, `clean-commit`, `token-saver`, `debug-detective`, `refactor-safe`, `api-architect`
- **Designer & Frontend** (`-r designer`) — `frontend-design`, `taste-skill`, `impeccable`, `emil-design`
- **Video Editor & AI Media** (`-r video-editor`) — `remotion-skills`, `ffmpeg-editor`, `video-editing-suite`, `manim-explainer`, `comfyui-video`, `free-ai-video-guide`, `short-form-editor`
- **Writer & Content** (`-r writer`) — `humanizer`, `doc-coauthoring`, `doc-writer`
- **QA, Testing & Security** (`-r qa-security`) — `pr-reviewer`, `test-writer`, `security-audit`, `webapp-testing`

**Curated Presets:** `core-dev`, `frontend-craft`, `full-stack`, `low-token`, `minimal-starter`, `video-creator`.

---

## Supported Agents

| Agent | CLI Flag | Workspace Path | Global Path |
| --- | --- | --- | --- |
| **Google Antigravity** | `antigravity` | `.agents/skills/<skill>/` | `~/.gemini/config/skills/<skill>/` |
| **Claude Code** | `claude-code` | `.claude/skills/<skill>/` | `~/.claude/skills/<skill>/` |
| **Cursor** | `cursor` | `.cursor/skills/<skill>/` | `~/.cursor/skills/<skill>/` |
| **Gemini CLI** | `gemini-cli` | `.gemini/skills/<skill>/` | `~/.gemini/skills/<skill>/` |
| **OpenCode** | `opencode` | `.opencode/skills/<skill>/` | `~/.config/opencode/skills/<skill>/` |

---

## Architecture

- **No third-party mirroring:** `registry/registry.json` indexes upstream skills by GitHub `owner/repo`, `ref`, subdirectory `path`, license, and risk tier (`text-only`, `runs-scripts`, `network`).
- **Offline-first local cache:** Downloaded skills live canonically in `~/.skilz/cache/<skill-id>/` (overrideable via `SKILZ_CACHE_DIR`).
- **Cross-OS linking:** Uses symlinks on Linux/macOS; on Windows attempts directory junctions (`junction`) first and falls back to a clean directory copy if symlink privileges are unavailable.
- **Team reproducibility:** Workspace installs write `skilz.lock.json` so teammates can run `skilz sync` to restore the exact skill setup.

---

## Contributing & Security

- See [CONTRIBUTING.md](./CONTRIBUTING.md) for Track A (adding a skill or registry entry—no coding required) and Track B (CLI development).
- See [SECURITY.md](./SECURITY.md) for our risk-tier security model and vulnerability reporting process.
- See [CHANGELOG.md](./CHANGELOG.md) for release notes.

## License

[MIT](./LICENSE)
