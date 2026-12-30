# Contributing to `skilz`

Thanks for helping grow the open-source AI agent skills ecosystem! We welcome contributions on two clear tracks.

---

## Track A: Add a Skill or Registry Entry (No Coding Required)

### Option 1: Index an existing upstream GitHub skill
We do **not** mirror third-party repositories directly. Instead, add a catalog entry to `registry/registry.json`:

1. Fork this repository and create a branch.
2. Add an entry to `registry/registry.json` with:
   - `id`: lowercase kebab-case identifier (e.g. `my-skill`)
   - `name`, `description`, `category`, `tags`, `license`, `author`
   - `risk`: `"text-only"`, `"runs-scripts"`, or `"network"`
   - `source`: `{ "type": "github", "repo": "owner/repo", "ref": "main", "path": "subdir-or-dot" }`
3. Run validation locally:
   ```bash
   npm run validate:registry
   ```
4. Open a Pull Request. CI will automatically verify schema compliance.

### Option 2: Contribute an original community skill
1. Scaffold a compliant skill folder:
   ```bash
   npx skilz-cli create my-new-skill
   ```
   Use `--with-references` or `--with-scripts` if your skill includes supplementary files.
2. Edit `skills/my-new-skill/SKILL.md` with clear YAML frontmatter (`name`, `description`, `license`) and concise, actionable instructions.
3. Add a `"type": "local"` entry for `skills/my-new-skill` in `registry/registry.json`.
4. Run `npm run validate:registry` and open a Pull Request.

> **Security Review Policy:** Our PR validator automatically flags suspicious shell patterns (e.g. `curl | sh`, `rm -rf`, `eval`, or environment variable exfiltration) for manual maintainer review. Keep skills `text-only` whenever possible.

---

## Track B: Improve the `skilz` CLI

### Local Development Setup
```bash
git clone https://github.com/sykregie/Skilz.git
cd Skilz
npm install
```

### Useful Scripts
- `npm run dev -- <command>` — run the CLI directly via `tsx` (e.g. `npm run dev -- doctor`)
- `npm run typecheck` — strict TypeScript typechecking (`tsc --noEmit`)
- `npm test` — run the Vitest unit test suite
- `npm run build` — bundle ESM output with `tsup` (`dist/cli.js` and `dist/index.js`)
- `npm run validate:registry` — validate `registry.json`, `presets/*.json`, and `skills/*/SKILL.md`

### Pull Request Checklist
- [ ] Strict TypeScript passes (`npm run typecheck`)
- [ ] All unit tests pass (`npm test`) and new behavior includes targeted tests
- [ ] Bundle builds cleanly (`npm run build`)
- [ ] Registry validator passes (`npm run validate:registry`)
