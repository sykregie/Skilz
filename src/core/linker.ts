import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readlinkSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { LinkMethod } from '../schemas/index.js';

export interface LinkOptions {
  platform?: NodeJS.Platform;
  /** Internal hook for unit testing Windows/permission fallback behavior */
  symlinkFn?: (target: string, path: string, type?: string) => void;
}

export interface LinkResult {
  targetPath: string;
  sourcePath: string;
  method: LinkMethod;
}

/**
 * Links a cached skill directory into an agent's skill target folder.
 * - Linux/macOS: creates a directory symlink (`dir`).
 * - Windows: attempts a directory `junction` first, and automatically falls back to a clean
 *   directory copy if permission errors (EPERM/EACCES) occur—never crashes on symlink privileges.
 */
export function linkSkill(
  cacheSourcePath: string,
  agentTargetPath: string,
  options?: LinkOptions,
): LinkResult {
  const sourcePath = resolve(cacheSourcePath);
  const targetPath = resolve(agentTargetPath);
  const platform = options?.platform ?? process.platform;
  const doSymlink =
    options?.symlinkFn ??
    ((target: string, path: string, type?: string) =>
      symlinkSync(target, path, type as 'dir' | 'junction' | undefined));

  if (!existsSync(sourcePath)) {
    throw new Error(`Cache source path does not exist: ${sourcePath}`);
  }

  mkdirSync(dirname(targetPath), { recursive: true });

  // Clean up any existing symlink or directory at targetPath
  removeSkillLink(targetPath);

  if (platform === 'win32') {
    try {
      doSymlink(sourcePath, targetPath, 'junction');
      return { targetPath, sourcePath, method: 'junction' };
    } catch {
      cpSync(sourcePath, targetPath, { recursive: true });
      return { targetPath, sourcePath, method: 'copy' };
    }
  }

  try {
    doSymlink(sourcePath, targetPath, 'dir');
    return { targetPath, sourcePath, method: 'symlink' };
  } catch {
    // Graceful fallback to directory copy if filesystem/OS forbids symlinks
    cpSync(sourcePath, targetPath, { recursive: true });
    return { targetPath, sourcePath, method: 'copy' };
  }
}

/**
 * Removes an installed skill symlink, junction, or copied directory without touching the cache.
 */
export function removeSkillLink(agentTargetPath: string): boolean {
  const targetPath = resolve(agentTargetPath);
  try {
    const stat = lstatSync(targetPath);
    if (stat.isSymbolicLink()) {
      rmSync(targetPath, { force: true });
      return true;
    }
    rmSync(targetPath, { recursive: true, force: true });
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return false;
    }
    throw err;
  }
}

export interface LinkInspection {
  exists: boolean;
  isSymlink: boolean;
  broken: boolean;
  resolvedTarget?: string;
}

export function inspectSkillLink(agentTargetPath: string): LinkInspection {
  const targetPath = resolve(agentTargetPath);
  try {
    const stat = lstatSync(targetPath);
    if (stat.isSymbolicLink()) {
      const rawTarget = readlinkSync(targetPath);
      const resolvedTarget = resolve(dirname(targetPath), rawTarget);
      const broken = !existsSync(resolvedTarget);
      return { exists: true, isSymlink: true, broken, resolvedTarget };
    }
    return { exists: true, isSymlink: false, broken: false };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return { exists: false, isSymlink: false, broken: false };
    }
    throw err;
  }
}
