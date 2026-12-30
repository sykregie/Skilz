import { describe, it, expect, afterEach } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspectSkillLink, linkSkill, removeSkillLink } from '../src/core/linker.js';
import { getAgentSkillPath } from '../src/core/agents.js';
import { getSkillCachePath } from '../src/core/cache.js';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('Cross-OS Linker', () => {
  it('creates a symlink on Linux/macOS and preserves cache when removed', () => {
    const base = makeTempDir('skilz-link-');
    const cacheSkill = join(base, 'cache', 'clean-commit');
    const targetSkill = join(base, 'workspace', '.agents', 'skills', 'clean-commit');
    mkdirSync(cacheSkill, { recursive: true });
    writeFileSync(join(cacheSkill, 'SKILL.md'), '---\nname: clean-commit\ndescription: Clean commit skill.\n---\n');

    const result = linkSkill(cacheSkill, targetSkill, { platform: 'linux' });
    expect(result.method).toBe('symlink');

    const inspection = inspectSkillLink(targetSkill);
    expect(inspection.exists).toBe(true);
    expect(inspection.isSymlink).toBe(true);
    expect(inspection.broken).toBe(false);

    const removed = removeSkillLink(targetSkill);
    expect(removed).toBe(true);
    expect(existsSync(targetSkill)).toBe(false);
    // Cache must still exist!
    expect(existsSync(join(cacheSkill, 'SKILL.md'))).toBe(true);
  });

  it('attempts Windows junction first and falls back to clean copy on EPERM', () => {
    const base = makeTempDir('skilz-win-');
    const cacheSkill = join(base, 'cache', 'token-saver');
    const targetSkill = join(base, 'workspace', '.claude', 'skills', 'token-saver');
    mkdirSync(cacheSkill, { recursive: true });
    writeFileSync(join(cacheSkill, 'SKILL.md'), 'hello-token-saver', 'utf-8');

    const attemptedTypes: Array<string | undefined> = [];
    const result = linkSkill(cacheSkill, targetSkill, {
      platform: 'win32',
      symlinkFn: (_target, _path, type) => {
        attemptedTypes.push(type);
        const err = new Error('operation not permitted') as NodeJS.ErrnoException;
        err.code = 'EPERM';
        throw err;
      },
    });

    expect(attemptedTypes).toEqual(['junction']);
    expect(result.method).toBe('copy');
    expect(existsSync(join(targetSkill, 'SKILL.md'))).toBe(true);
    expect(readFileSync(join(targetSkill, 'SKILL.md'), 'utf-8')).toBe('hello-token-saver');

    const inspection = inspectSkillLink(targetSkill);
    expect(inspection.exists).toBe(true);
    expect(inspection.isSymlink).toBe(false);
    expect(inspection.broken).toBe(false);
  });

  it('detects broken symlinks when cache directory is deleted', () => {
    const base = makeTempDir('skilz-broken-');
    const cacheSkill = join(base, 'cache', 'temp-skill');
    const targetSkill = join(base, 'workspace', '.cursor', 'skills', 'temp-skill');
    mkdirSync(cacheSkill, { recursive: true });
    writeFileSync(join(cacheSkill, 'SKILL.md'), 'test');

    linkSkill(cacheSkill, targetSkill, { platform: 'linux' });
    rmSync(cacheSkill, { recursive: true, force: true });

    const inspection = inspectSkillLink(targetSkill);
    expect(inspection.exists).toBe(true);
    expect(inspection.isSymlink).toBe(true);
    expect(inspection.broken).toBe(true);
  });

  it('blocks path traversal attempts in agent and cache path helpers', () => {
    expect(() => getAgentSkillPath('antigravity', '../outside', 'workspace')).toThrow();
    expect(() => getAgentSkillPath('claude-code', 'a/b', 'workspace')).toThrow();
    expect(() => getSkillCachePath('../escape')).toThrow();
    expect(() => getSkillCachePath('bad\\path')).toThrow();
  });
});
