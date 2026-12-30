# skilz

An open-source, offline-first CLI package manager and curated hub for AI coding agent skills following the open `SKILL.md` standard.

Fetch once from a central registry, interactively cherry-pick curated skills or conflict-free presets, and automatically link them into the native discovery folders of your coding agents.

---

## Quickstart

```bash
# Launch the interactive TUI picker
npx skilz

# Install a curated preset into the current workspace
npx skilz add core-dev

# Install specific skills globally for specific agents
npx skilz add frontend-design humanizer --global --agent antigravity claude-code

# Install completely offline from local cache / bundled community skills
npx skilz add minimal-starter --offline
```

---

## Commands

| Command | Description |
| --- | --- |
| `skilz` / `skilz init` | Interactive TUI: explore what each skill does & why you need it, or install with full Back navigation. |
| `skilz info <skill-or-preset>` | Show a clean card explaining what a skill/preset is used for, why you need it, risk tier, and install command. |
| `skilz add <skill-or-preset...>` | Non-interactive install (`--agent`, `--global`, `--offline`). |
| `skilz remove [skills...]` | Interactive or direct removal of agent links without deleting `~/.skilz/cache`. |
| `skilz list` | Display installed skills, target agents, cache status, and risk tier (`--global`). |
| `skilz search <query>` | Search the registry and presets by name, category, tag, or description. |
| `skilz sync` | Restore all workspace skills recorded in `skilz.lock.json` (`--offline`). |
| `skilz update [skill]` | Refresh cached upstream skills via shallow git sparse-checkout (or GitHub tarball/raw fallback). |
| `skilz doctor` | Audit installed skills for broken symlinks, missing `SKILL.md`, invalid frontmatter, or duplicate names. |
| `skilz create <skill-name>` | Scaffold a valid community skill folder (`SKILL.md`, optional `references/` & `scripts/`) ready for a PR. |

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
- **Offline-first local cache:** Downloaded skills are stored canonically in `~/.skilz/cache/<skill-id>/` (overrideable via `SKILZ_CACHE_DIR`).
- **Cross-OS linking:** Uses symlinks on Linux/macOS; on Windows attempts directory junctions (`junction`) first and automatically falls back to a clean directory copy if symlink privileges are unavailable.
- **Team reproducibility:** Workspace installs write `skilz.lock.json` so teammates can run `skilz sync` to restore the exact setup.
- **Curated presets & community skills:** Conflict-free bundles live in `presets/` (`core-dev`, `frontend-craft`, `full-stack`, `low-token`, `minimal-starter`), and 9 offline-ready community skills live in `skills/`.

---

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for Track A (adding a skill or registry entry) and Track B (CLI development).

## License

[MIT](./LICENSE)
