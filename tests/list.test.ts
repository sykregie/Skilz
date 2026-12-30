import { describe, it, expect, afterEach, vi } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runListCommand } from '../src/commands/list.js';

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

describe('skilz list --json', () => {
  it('prints empty JSON list when no skills are installed', () => {
    const ws = makeTempDir('skilz-list-empty-');
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      runListCommand({ cwd: ws, json: true });
      const payload = JSON.parse(String(logSpy.mock.calls[0]?.[0]));
      expect(payload).toEqual({ scope: 'workspace', skills: [] });
    } finally {
      logSpy.mockRestore();
    }
  });

  it('prints installed skills with risk, cache status, and agents', () => {
    const ws = makeTempDir('skilz-list-ok-');
    const skillDir = join(ws, '.agents', 'skills', 'clean-commit');
    mkdirSync(skillDir, { recursive: true });
    writeFileSync(join(skillDir, 'SKILL.md'), '---\nname: clean-commit\ndescription: Test\n---\n');
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      runListCommand({ cwd: ws, json: true });
      const payload = JSON.parse(String(logSpy.mock.calls[0]?.[0]));
      expect(payload.scope).toBe('workspace');
      expect(payload.skills).toHaveLength(1);
      expect(payload.skills[0]).toMatchObject({
        id: 'clean-commit',
        risk: 'text-only',
        agents: [{ id: 'antigravity', broken: false }],
      });
      expect(typeof payload.skills[0].cached).toBe('boolean');
    } finally {
      logSpy.mockRestore();
    }
  });
});
