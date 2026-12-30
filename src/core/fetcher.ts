import { execFile } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import type { RegistryEntry } from '../schemas/index.js';

const execFileAsync = promisify(execFile);

export interface FetchResult {
  method: 'git-sparse' | 'github-tarball' | 'github-raw';
  destDir: string;
}

const FETCH_TIMEOUT_MS = 30_000;

async function commandExists(cmd: string): Promise<boolean> {
  try {
    await execFileAsync(cmd, ['--version'], { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

/**
 * Normalizes a relative POSIX subpath from registry.json and prevents path traversal.
 */
function sanitizeSubpath(subpath: string): string {
  const trimmed = subpath.trim().replace(/\\/g, '/');
  if (!trimmed || trimmed === '.' || trimmed === './') return '.';
  const normalized = posix.normalize(trimmed).replace(/^\/+/, '');
  if (normalized === '..' || normalized.startsWith('../') || normalized.includes('/../')) {
    throw new Error(`Invalid subpath "${subpath}": path traversal is not allowed`);
  }
  return normalized;
}

function assertInsideDir(parentDir: string, childPath: string): void {
  const parent = resolve(parentDir);
  const child = resolve(childPath);
  if (child !== parent && !child.startsWith(parent + sep)) {
    throw new Error(`Refusing to access path outside "${parent}": ${child}`);
  }
}

/**
 * Fetches an upstream GitHub skill using shallow git sparse-checkout.
 */
async function fetchViaGitSparse(
  repo: string,
  ref: string,
  subpath: string,
  destDir: string,
): Promise<FetchResult> {
  const workDir = mkdtempSync(join(tmpdir(), 'skilz-git-'));
  const repoUrl = `https://github.com/${repo}.git`;
  const cleanSubpath = sanitizeSubpath(subpath);

  try {
    const cloneArgs = [
      'clone',
      '--depth',
      '1',
      '--filter=blob:none',
      '--sparse',
      '--branch',
      ref,
      repoUrl,
      workDir,
    ];

    try {
      await execFileAsync('git', cloneArgs, { timeout: 45_000 });
    } catch {
      // Fallback if ref is a commit SHA rather than a branch/tag
      await execFileAsync('git', ['init'], { cwd: workDir, timeout: 10_000 });
      await execFileAsync('git', ['remote', 'add', 'origin', repoUrl], {
        cwd: workDir,
        timeout: 10_000,
      });
      await execFileAsync('git', ['sparse-checkout', 'init', '--cone'], {
        cwd: workDir,
        timeout: 10_000,
      });
      if (cleanSubpath !== '.') {
        await execFileAsync('git', ['sparse-checkout', 'set', cleanSubpath], {
          cwd: workDir,
          timeout: 10_000,
        });
      }
      await execFileAsync('git', ['fetch', '--depth', '1', 'origin', ref], {
        cwd: workDir,
        timeout: 45_000,
      });
      await execFileAsync('git', ['checkout', 'FETCH_HEAD'], {
        cwd: workDir,
        timeout: 15_000,
      });
    }

    if (cleanSubpath !== '.') {
      await execFileAsync('git', ['sparse-checkout', 'set', cleanSubpath], {
        cwd: workDir,
        timeout: 15_000,
      });
    }

    const sourceDir =
      cleanSubpath === '.' ? workDir : join(workDir, ...cleanSubpath.split('/'));
    assertInsideDir(workDir, sourceDir);

    if (!existsSync(sourceDir)) {
      throw new Error(`Subdirectory "${cleanSubpath}" not found in ${repo}@${ref}`);
    }

    rmSync(destDir, { recursive: true, force: true });
    mkdirSync(destDir, { recursive: true });
    cpSync(sourceDir, destDir, {
      recursive: true,
      filter: (src) => !src.split(/[\\/]/).includes('.git'),
    });

    return { method: 'git-sparse', destDir };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

/**
 * Fallback when `git` is unavailable: download GitHub archive tarball and extract with `tar`,
 * or fall back to fetching `SKILL.md` directly via raw.githubusercontent.com.
 */
async function fetchViaGitHubFallback(
  repo: string,
  ref: string,
  subpath: string,
  destDir: string,
): Promise<FetchResult> {
  const cleanSubpath = sanitizeSubpath(subpath);
  const hasTar = await commandExists('tar');

  if (hasTar) {
    const workDir = mkdtempSync(join(tmpdir(), 'skilz-tar-'));
    try {
      const tarballUrl = `https://codeload.github.com/${repo}/tar.gz/${encodeURIComponent(ref)}`;
      const res = await fetch(tarballUrl, {
        redirect: 'follow',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} downloading ${tarballUrl}`);
      }
      const tarPath = join(workDir, 'archive.tar.gz');
      const buf = Buffer.from(await res.arrayBuffer());
      writeFileSync(tarPath, buf);

      const extractDir = join(workDir, 'extracted');
      mkdirSync(extractDir, { recursive: true });
      await execFileAsync('tar', ['-xzf', tarPath, '-C', extractDir], { timeout: 30_000 });

      const topEntries = readdirSync(extractDir);
      const rootFolder = topEntries[0];
      if (!rootFolder) {
        throw new Error('Downloaded tarball was empty');
      }

      const sourceDir =
        cleanSubpath === '.'
          ? join(extractDir, rootFolder)
          : join(extractDir, rootFolder, ...cleanSubpath.split('/'));
      assertInsideDir(extractDir, sourceDir);

      if (!existsSync(sourceDir)) {
        throw new Error(`Subdirectory "${cleanSubpath}" not found in archive for ${repo}@${ref}`);
      }

      rmSync(destDir, { recursive: true, force: true });
      mkdirSync(destDir, { recursive: true });
      cpSync(sourceDir, destDir, { recursive: true });
      return { method: 'github-tarball', destDir };
    } finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  }

  // Minimal fallback: fetch SKILL.md directly from raw.githubusercontent.com
  const rawPath = cleanSubpath === '.' ? 'SKILL.md' : `${cleanSubpath}/SKILL.md`;
  const rawUrl = `https://raw.githubusercontent.com/${repo}/${encodeURIComponent(ref)}/${rawPath}`;
  const res = await fetch(rawUrl, {
    redirect: 'follow',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${rawUrl}`);
  }
  const text = await res.text();
  rmSync(destDir, { recursive: true, force: true });
  mkdirSync(destDir, { recursive: true });
  writeFileSync(join(destDir, 'SKILL.md'), text, 'utf-8');
  return { method: 'github-raw', destDir };
}

export async function fetchUpstreamSkill(
  entry: RegistryEntry,
  destDir: string,
): Promise<FetchResult> {
  if (entry.source.type !== 'github') {
    throw new Error(`Skill "${entry.id}" is not a GitHub upstream skill`);
  }

  const { repo, ref, path: subpath } = entry.source;
  const hasGit = await commandExists('git');

  if (hasGit) {
    try {
      return await fetchViaGitSparse(repo, ref, subpath, destDir);
    } catch {
      // Fall back to tarball/raw fetch if git sparse-checkout fails
      return fetchViaGitHubFallback(repo, ref, subpath, destDir);
    }
  }

  return fetchViaGitHubFallback(repo, ref, subpath, destDir);
}
