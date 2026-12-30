import { describe, it, expect, afterEach } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditInstalledSkills } from '../src/commands/doctor.js';
import { linkSkill } from '../src/core/linker.js';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('skilz doctor auditor', () => {
  it('passes healthy skills and ignores stray non-directory files', () => {
    const ws = makeTempDir('skilz-doc-ok-');
    const skillDir = join(ws, '.agents', 'skills', 'clean-commit');
    mkdirSync(skillDir, { recursive: true });
    writeFileSync(
      join(skillDir, 'SKILL.md'),
      '---\nname: clean-commit\ndescription: Crafts clean Conventional Commits messages.\n---\n# Clean Commit\n',
    );
    // Stray regular file should be ignored, not flagged as a broken skill
    writeFileSync(join(ws, '.agents', 'skills', 'README.txt'), 'notes');

    const { checked, issues } = auditInstalledSkills('workspace', { cwd: ws });
    expect(checked).toBe(1);
    expect(issues).toHaveLength(0);
  });

  it('detects broken symlinks, invalid frontmatter, and duplicate frontmatter names', () => {
    const ws = makeTempDir('skilz-doc-err-');
    const cacheDir = makeTempDir('skilz-doc-cache-');

    // 1. Broken symlink
    const cachedSkill = join(cacheDir, 'ghost-skill');
    mkdirSync(cachedSkill, { recursive: true });
    writeFileSync(join(cachedSkill, 'SKILL.md'), 'test');
    linkSkill(cachedSkill, join(ws, '.claude', 'skills', 'ghost-skill'), { platform: 'linux' });
    rmSync(cachedSkill, { recursive: true, force: true });

    // 2. Duplicate frontmatter name across two folders
    const dupA = join(ws, '.agents', 'skills', 'dup-a');
    const dupB = join(ws, '.agents', 'skills', 'dup-b');
    mkdirSync(dupA, { recursive: true });
    mkdirSync(dupB, { recursive: true });
    const dupMd = '---\nname: shared-name\ndescription: Duplicate skill frontmatter name test.\n---\n';
    writeFileSync(join(dupA, 'SKILL.md'), dupMd);
    writeFileSync(join(dupB, 'SKILL.md'), dupMd);

    // 3. Missing SKILL.md
    mkdirSync(join(ws, '.cursor', 'skills', 'empty-skill'), { recursive: true });

    const { checked, issues } = auditInstalledSkills('workspace', { cwd: ws });
    expect(checked).toBe(4);
    expect(issues.some((i) => i.message.includes('Broken symlink'))).toBe(true);
    expect(issues.some((i) => i.message.includes('Duplicate frontmatter skill name'))).toBe(true);
    expect(issues.some((i) => i.message.includes('Missing SKILL.md'))).toBe(true);
  });
});
