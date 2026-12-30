import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  createEmptyLockfile,
  readLockfile,
  recordInstalledSkill,
  removeSkillFromLockfile,
  writeLockfile,
} from '../src/core/lockfile.js';
import type { RegistryEntry } from '../src/schemas/index.js';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

const SAMPLE_ENTRY: RegistryEntry = {
  id: 'clean-commit',
  name: 'Clean Commit',
  description: 'Crafts atomic Conventional Commits messages with zero fluff.',
  category: 'utility',
  tags: ['git'],
  license: 'MIT',
  risk: 'text-only',
  author: 'skilz-community',
  source: { type: 'local', path: 'skills/clean-commit' },
};

describe('Lockfile Management & Reconciliation', () => {
  it('writes, reads, merges agents, and removes skills cleanly', () => {
    const dir = mkdtempSync(join(tmpdir(), 'skilz-lock-'));
    tempDirs.push(dir);

    expect(readLockfile(dir)).toBeNull();

    let lock = createEmptyLockfile(['antigravity']);
    lock = recordInstalledSkill(lock, SAMPLE_ENTRY, ['antigravity', 'claude-code'], 'symlink');
    writeLockfile(lock, dir);

    const loaded = readLockfile(dir);
    expect(loaded).not.toBeNull();
    expect(loaded?.agents).toEqual(['antigravity', 'claude-code']);
    expect(loaded?.skills['clean-commit']?.agents).toEqual(['antigravity', 'claude-code']);

    // Adding another agent merges without duplicating
    const updated = recordInstalledSkill(loaded!, SAMPLE_ENTRY, ['claude-code', 'cursor'], 'symlink');
    expect(updated.skills['clean-commit']?.agents).toEqual([
      'antigravity',
      'claude-code',
      'cursor',
    ]);

    // Removing a subset of agents retains the skill for the remaining agents
    const partial = removeSkillFromLockfile(updated, 'clean-commit', ['cursor']);
    expect(partial.skills['clean-commit']?.agents).toEqual(['antigravity', 'claude-code']);

    // Removing with no agent filter deletes the skill entry entirely
    const cleared = removeSkillFromLockfile(partial, 'clean-commit');
    expect(cleared.skills['clean-commit']).toBeUndefined();
  });

  it('throws a clear error message on malformed skilz.lock.json', () => {
    const dir = mkdtempSync(join(tmpdir(), 'skilz-lock-bad-'));
    tempDirs.push(dir);

    writeFileSync(join(dir, 'skilz.lock.json'), '{ not valid json', 'utf-8');
    expect(() => readLockfile(dir)).toThrow(/Malformed JSON in skilz\.lock\.json/);

    writeFileSync(join(dir, 'skilz.lock.json'), JSON.stringify({ version: 99 }), 'utf-8');
    expect(() => readLockfile(dir)).toThrow(/Invalid skilz\.lock\.json/);
  });
});
