# Security Policy

## Security Model

`skilz` indexes open-source `SKILL.md` skills and links them into local AI coding agent directories. Every skill in `registry/registry.json` is explicitly tagged with a **risk tier**:

| Risk Tier | Meaning |
| --- | --- |
| `text-only` | Pure markdown instructions (`SKILL.md` and optional text references). No executable scripts or network calls. |
| `runs-scripts` | Includes helper scripts or guides the agent to run local CLI tools (e.g., FFmpeg, Playwright, Remotion). |
| `network` | Communicates with local or remote HTTP services (e.g., a self-hosted ComfyUI server). |

### Safeguards Built Into `skilz`
- **No blind mirroring:** Upstream repositories are referenced by explicit `owner/repo`, `ref`, and relative subdirectory `path`.
- **Path-traversal protection:** Cache, agent target, and sparse-checkout subpaths are validated so no skill or lockfile can read or write outside its intended directory.
- **Automated PR scanning:** `scripts/validate-registry.ts` runs in CI on every Pull Request to validate schemas and flag suspicious shell patterns (`curl | sh`, `wget | sh`, `rm -rf`, `eval`, or environment variable exfiltration) for manual maintainer review.
- **Pre-install review:** The interactive TUI displays risk tiers and highlights non-`text-only` skills before anything is installed.

## Reporting a Vulnerability

If you discover a security issue in the `skilz` CLI or a malicious entry in the registry:

1. **Do not** open a public issue with exploit details.
2. Use GitHub's **Private Vulnerability Reporting** ("Report a vulnerability" under the Security tab of this repository), or contact the maintainers directly.
3. Include steps to reproduce and affected versions. We aim to acknowledge reports within 48 hours.
