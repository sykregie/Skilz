# Changelog

All notable changes to `skilz` are documented in this file.
This project adheres to [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.1] - 2026-12-31

### Added
- `--json` output flag on `skilz list` and `skilz doctor` for scripting and CI pipelines (#4 by @zgndia).
- Terminal demo GIF in `README.md`.

### Changed
- Renamed npm package to `skilz-cli` (keeping the `skilz` CLI binary).
- Optimized GitHub Actions CI matrix to avoid macOS runner queue timeouts.

## [0.1.0] - 2026-12-31

### Added
- Offline-first TypeScript CLI (`skilz`) bundled with `tsup` for Node.js 20+.
- Interactive terminal UI (`skilz` / `skilz init`) with role-based browsing, multi-role selection bag, skill guide explorer, pre-install review, and full Back navigation.
- Non-interactive CLI commands: `add`, `remove`, `list`, `search` (with `--role` and `--category`), `info`, `sync`, `update`, `doctor`, and `create`.
- Support for workspace and global scopes across **Google Antigravity**, **Claude Code**, **Cursor**, **Gemini CLI**, and **OpenCode**.
- Cross-OS linking engine: symlinks on Linux/macOS, directory junctions with automatic clean-copy fallback on Windows.
- Shallow `git sparse-checkout` upstream fetcher with GitHub tarball and raw fallback, plus `~/.skilz/cache` offline storage.
- Curated catalog of **31 skills** across 5 roles (`Developer`, `Designer & Frontend`, `Video Editor & AI Media`, `Writer & Content`, `QA, Testing & Security`) and **6 presets**.
- Automated registry & security PR validator (`scripts/validate-registry.ts`) and multi-OS GitHub Actions CI (Ubuntu, macOS, Windows).
