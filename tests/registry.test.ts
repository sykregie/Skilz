import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { RegistrySchema, PresetSchema } from '../src/schemas/index.js';

const ROOT = resolve(import.meta.dirname, '..');

describe('Registry & Presets Schema Validation', () => {
  it('validates registry/registry.json against RegistrySchema', () => {
    const raw = JSON.parse(readFileSync(join(ROOT, 'registry/registry.json'), 'utf-8'));
    const parsed = RegistrySchema.safeParse(raw);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.skills.length).toBeGreaterThanOrEqual(12);
    }
  });

  it('validates all presets/*.json and ensures every referenced skill exists in registry', () => {
    const registry = RegistrySchema.parse(
      JSON.parse(readFileSync(join(ROOT, 'registry/registry.json'), 'utf-8')),
    );
    const skillIds = new Set(registry.skills.map((s) => s.id));

    const presetFiles = readdirSync(join(ROOT, 'presets')).filter((f) => f.endsWith('.json'));
    expect(presetFiles.length).toBeGreaterThanOrEqual(3);

    for (const file of presetFiles) {
      const raw = JSON.parse(readFileSync(join(ROOT, 'presets', file), 'utf-8'));
      const preset = PresetSchema.parse(raw);
      for (const skillId of preset.skills) {
        expect(skillIds.has(skillId), `Preset "${preset.id}" references unknown skill "${skillId}"`).toBe(true);
      }
    }
  });

  it('rejects duplicate skill IDs in RegistrySchema', () => {
    const invalid = {
      version: '1.0.0',
      updatedAt: '2026-12-30T00:00:00.000Z',
      skills: [
        {
          id: 'dup-skill',
          name: 'Dup One',
          description: 'First duplicate skill entry for testing.',
          category: 'utility',
          tags: ['test'],
          license: 'MIT',
          risk: 'text-only',
          author: 'tester',
          source: { type: 'local', path: 'skills/dup-skill' },
        },
        {
          id: 'dup-skill',
          name: 'Dup Two',
          description: 'Second duplicate skill entry for testing.',
          category: 'utility',
          tags: ['test'],
          license: 'MIT',
          risk: 'text-only',
          author: 'tester',
          source: { type: 'local', path: 'skills/dup-skill' },
        },
      ],
    };
    const result = RegistrySchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });
});
