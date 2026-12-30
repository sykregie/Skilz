import { existsSync, realpathSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PresetSchema,
  RegistrySchema,
  type Preset,
  type Registry,
  type RegistryEntry,
} from '../schemas/index.js';

/**
 * Resolves the package root containing `registry/`, `presets/`, and `skills/`.
 * Works from `src/core/registry.ts` (tsx/vitest), bundled `dist/cli.js`,
 * and symlinked binaries (`~/.local/bin/skilz` or npm global shims) across all OSes.
 */
export function resolvePackageRoot(): string {
  const rawFile = fileURLToPath(import.meta.url);
  let resolvedFile = rawFile;
  try {
    resolvedFile = realpathSync(rawFile);
  } catch {
    // Keep rawFile if realpathSync fails
  }

  const currentDir = dirname(resolvedFile);
  const candidates = [
    resolve(currentDir, '..', '..'), // src/core -> root
    resolve(currentDir, '..'),       // dist -> root
    process.cwd(),
  ];

  for (const dir of candidates) {
    if (existsSync(join(dir, 'registry', 'registry.json'))) {
      return dir;
    }
  }

  throw new Error(
    `Could not locate registry/registry.json from ${currentDir}. Reinstall skilz or run from the repository root.`,
  );
}

export function loadPackageVersion(rootDir = resolvePackageRoot()): string {
  try {
    const pkgPath = join(rootDir, 'package.json');
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8')) as { version?: string };
    return pkg.version ?? '0.1.0';
  } catch {
    return '0.1.0';
  }
}

export function loadRegistry(rootDir = resolvePackageRoot()): Registry {
  const registryPath = join(rootDir, 'registry', 'registry.json');
  const raw = JSON.parse(readFileSync(registryPath, 'utf-8'));
  return RegistrySchema.parse(raw);
}

export function loadPresets(rootDir = resolvePackageRoot()): Preset[] {
  const presetsDir = join(rootDir, 'presets');
  if (!existsSync(presetsDir)) {
    return [];
  }
  const files = readdirSync(presetsDir)
    .filter((f) => f.endsWith('.json'))
    .sort();

  return files.map((file) => {
    const raw = JSON.parse(readFileSync(join(presetsDir, file), 'utf-8'));
    return PresetSchema.parse(raw);
  });
}

export function findRegistryEntry(
  skillId: string,
  registry?: Registry,
): RegistryEntry | undefined {
  const reg = registry ?? loadRegistry();
  return reg.skills.find((s) => s.id === skillId);
}

export function findPreset(presetId: string, presets?: Preset[]): Preset | undefined {
  const list = presets ?? loadPresets();
  return list.find((p) => p.id === presetId);
}

export function searchRegistry(query: string, registry?: Registry): RegistryEntry[] {
  const reg = registry ?? loadRegistry();
  const q = query.trim().toLowerCase();
  if (!q) return reg.skills;

  return reg.skills.filter((skill) => {
    const haystack = [
      skill.id,
      skill.name,
      skill.description,
      skill.category,
      skill.author,
      ...skill.tags,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Expands a mixed list of skill IDs and preset IDs into deduplicated RegistryEntry items.
 */
export function resolveTargets(
  targets: string[],
  options?: { registry?: Registry; presets?: Preset[] },
): { entries: RegistryEntry[]; unknown: string[] } {
  const registry = options?.registry ?? loadRegistry();
  const presets = options?.presets ?? loadPresets();
  const byId = new Map(registry.skills.map((s) => [s.id, s]));
  const presetById = new Map(presets.map((p) => [p.id, p]));

  const resolved = new Map<string, RegistryEntry>();
  const unknown: string[] = [];

  for (const raw of targets) {
    const key = raw.trim().toLowerCase();
    if (!key) continue;

    const preset = presetById.get(key);
    if (preset) {
      for (const skillId of preset.skills) {
        const entry = byId.get(skillId);
        if (entry) resolved.set(entry.id, entry);
      }
      continue;
    }

    const skill = byId.get(key);
    if (skill) {
      resolved.set(skill.id, skill);
      continue;
    }

    unknown.push(raw);
  }

  return { entries: Array.from(resolved.values()), unknown };
}
