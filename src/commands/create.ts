import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import pc from 'picocolors';
import { SKILL_ID_REGEX } from '../schemas/index.js';

export interface CreateOptions {
  withReferences?: boolean;
  withScripts?: boolean;
  dir?: string;
}

export function runCreateCommand(skillName: string, options: CreateOptions = {}): void {
  const normalized = skillName.trim().toLowerCase();

  if (!SKILL_ID_REGEX.test(normalized)) {
    console.error(
      pc.red(
        `Invalid skill name "${skillName}". Must be lowercase kebab-case (e.g. "api-tester", "clean-commit").`,
      ),
    );
    process.exitCode = 1;
    return;
  }

  const baseDir = options.dir ? resolve(options.dir) : join(process.cwd(), 'skills');
  const targetDir = join(baseDir, normalized);

  if (existsSync(targetDir)) {
    console.error(pc.red(`Directory already exists: ${targetDir}`));
    process.exitCode = 1;
    return;
  }

  mkdirSync(targetDir, { recursive: true });

  const title = normalized
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  const template = `---
name: ${normalized}
description: Concise description of when an AI coding agent should activate ${title} and what it accomplishes.
license: MIT
---

# ${title}

Describe the purpose of this skill and when the agent should use it.

## Guidelines

1. **Step one**: Give clear, actionable instructions.
2. **Step two**: Include constraints, edge cases, and verification criteria.
3. **Output**: Specify the expected format or deliverables.
`;

  writeFileSync(join(targetDir, 'SKILL.md'), template, 'utf-8');

  const createdPaths = [join(targetDir, 'SKILL.md')];

  if (options.withReferences) {
    const refDir = join(targetDir, 'references');
    mkdirSync(refDir, { recursive: true });
    writeFileSync(
      join(refDir, 'guide.md'),
      `# ${title} Reference\n\nAdd supplementary reference docs or examples here.\n`,
      'utf-8',
    );
    createdPaths.push(join(refDir, 'guide.md'));
  }

  if (options.withScripts) {
    const scriptsDir = join(targetDir, 'scripts');
    mkdirSync(scriptsDir, { recursive: true });
    writeFileSync(
      join(scriptsDir, 'helper.sh'),
      `#!/usr/bin/env bash\nset -euo pipefail\necho "Helper script for ${normalized}"\n`,
      'utf-8',
    );
    createdPaths.push(join(scriptsDir, 'helper.sh'));
  }

  console.log(pc.green(`✓ Scaffolded skill "${normalized}" at ${targetDir}`));
  for (const p of createdPaths) {
    console.log(`  ${pc.dim('+')} ${p}`);
  }
  console.log('');
  console.log(pc.dim('Next steps:'));
  console.log(pc.dim('  1. Edit SKILL.md with clear, actionable instructions'));
  console.log(pc.dim('  2. Add an entry to registry/registry.json'));
  console.log(pc.dim('  3. Run `npm run validate:registry` before opening a PR'));
}
