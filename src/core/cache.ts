import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { SKILL_ID_REGEX, type RegistryEntry } from '../schemas/index.js';
import { fetchUpstreamSkill } from './fetcher.js';
import { resolvePackageRoot } from './registry.js';

export interface EnsureCachedOptions {
  cacheDir?: string;
  packageRoot?: string;
  offline?: boolean;
  force?: boolean;
}

export interface CacheResult {
  skillId: string;
  cachePath: string;
  source: 'cache-hit' | 'local-copy' | 'fetched';
}

export function getCacheRoot(customCacheDir?: string): string {
  if (customCacheDir) return resolve(customCacheDir);
  if (process.env.SKILZ_CACHE_DIR) return resolve(process.env.SKILZ_CACHE_DIR);
  return join(homedir(), '.skilz', 'cache');
}

export function getSkillCachePath(skillId: string, customCacheDir?: string): string {
  if (!SKILL_ID_REGEX.test(skillId)) {
    throw new Error(`Invalid skill ID "${skillId}"`);
  }
  const root = getCacheRoot(customCacheDir);
  const fullPath = resolve(root, skillId);
  if (!fullPath.startsWith(root + sep)) {
    throw new Error(`Refusing to resolve cache path outside ${root}`);
  }
  return fullPath;
}

export function isSkillCached(skillId: string, customCacheDir?: string): boolean {
  if (!SKILL_ID_REGEX.test(skillId)) return false;
  const dir = getSkillCachePath(skillId, customCacheDir);
  return existsSync(dir);
}

/**
 * Ensures a skill exists in the local canonical cache (`~/.skilz/cache/<skill-id>/`).
 * - Local community skills are copied from this package's `skills/` directory (always works offline).
 * - Upstream GitHub skills use the local cache if present (unless `force: true`), or fetch online unless `offline: true`.
 */
export async function ensureSkillCached(
  entry: RegistryEntry,
  options?: EnsureCachedOptions,
): Promise<CacheResult> {
  const cacheRoot = getCacheRoot(options?.cacheDir);
  mkdirSync(cacheRoot, { recursive: true });
  const cachePath = getSkillCachePath(entry.id, cacheRoot);

  if (!options?.force && existsSync(cachePath)) {
    return { skillId: entry.id, cachePath, source: 'cache-hit' };
  }

  if (entry.source.type === 'local') {
    const pkgRoot = options?.packageRoot ?? resolvePackageRoot();
    const localSrc = resolve(pkgRoot, ...entry.source.path.split('/'));
    if (!localSrc.startsWith(resolve(pkgRoot) + sep)) {
      throw new Error(`Refusing to read local skill outside package root: ${entry.source.path}`);
    }
    if (!existsSync(localSrc)) {
      throw new Error(`Local skill directory not found: ${localSrc}`);
    }
    rmSync(cachePath, { recursive: true, force: true });
    mkdirSync(cachePath, { recursive: true });
    cpSync(localSrc, cachePath, { recursive: true });
    return { skillId: entry.id, cachePath, source: 'local-copy' };
  }

  if (options?.offline) {
    throw new Error(
      `Skill "${entry.id}" is not cached locally and --offline was specified. Run without --offline once to cache it.`,
    );
  }

  await fetchUpstreamSkill(entry, cachePath);
  return { skillId: entry.id, cachePath, source: 'fetched' };
}
