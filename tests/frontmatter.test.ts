import { describe, it, expect } from 'vitest';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseSkillMarkdown, readSkillFromDir } from '../src/core/frontmatter.js';

const ROOT = resolve(import.meta.dirname, '..');

describe('SKILL.md Frontmatter Parser', () => {
  it('parses valid SKILL.md frontmatter and body', () => {
    const md = `---
name: sample-skill
description: A valid skill description explaining when to use this skill.
license: MIT
---

# Sample Skill

Follow these steps.
`;
    const res = parseSkillMarkdown(md);
    expect(res.valid).toBe(true);
    expect(res.data?.name).toBe('sample-skill');
    expect(res.data?.license).toBe('MIT');
    expect(res.body).toContain('# Sample Skill');
  });

  it('rejects non-kebab-case names and short descriptions', () => {
    const md = `---
name: Bad_Name
description: Too short
---
# Bad
`;
    const res = parseSkillMarkdown(md);
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('reports missing SKILL.md in a directory', () => {
    const dir = mkdtempSync(join(tmpdir(), 'skilz-fm-'));
    try {
      const res = readSkillFromDir(dir);
      expect(res.valid).toBe(false);
      expect(res.errors[0]).toContain('Missing SKILL.md');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('handles malformed YAML gracefully without throwing', () => {
    const dir = mkdtempSync(join(tmpdir(), 'skilz-fm-bad-'));
    try {
      writeFileSync(join(dir, 'SKILL.md'), '---\nname: [unclosed\n---\nbody', 'utf-8');
      const res = readSkillFromDir(dir);
      expect(res.valid).toBe(false);
      expect(res.errors[0]).toContain('failed to parse YAML');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('validates every starter community skill in skills/', () => {
    const skillsDir = join(ROOT, 'skills');
    const folders = readdirSync(skillsDir);
    expect(folders.length).toBeGreaterThanOrEqual(3);

    for (const folder of folders) {
      const res = readSkillFromDir(join(skillsDir, folder));
      expect(res.valid, `skills/${folder}/SKILL.md invalid: ${res.errors.join('; ')}`).toBe(true);
      expect(res.data?.name).toBe(folder);
    }
  });
});
