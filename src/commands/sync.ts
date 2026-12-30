import pc from 'picocolors';
import {
  ensureSkillCached,
  findRegistryEntry,
  getAgentSkillPath,
  linkSkill,
  loadRegistry,
  readLockfile,
} from '../core/index.js';
import type { RegistryEntry } from '../schemas/index.js';

export interface SyncOptions {
  offline?: boolean;
}

export async function runSyncCommand(options: SyncOptions = {}): Promise<void> {
  const cwd = process.cwd();
  const lockfile = readLockfile(cwd);

  if (!lockfile) {
    console.log(pc.yellow('No skilz.lock.json found in the current workspace.'));
    return;
  }

  const lockedSkills = Object.values(lockfile.skills);
  if (lockedSkills.length === 0) {
    console.log(pc.dim('skilz.lock.json contains no skills to restore.'));
    return;
  }

  const registry = loadRegistry();
  console.log(pc.cyan(`Restoring ${lockedSkills.length} skill(s) from skilz.lock.json...`));

  let failures = 0;

  for (const locked of lockedSkills) {
    try {
      const regEntry: RegistryEntry = findRegistryEntry(locked.id, registry) ?? {
        id: locked.id,
        name: locked.id,
        description: `Locked skill ${locked.id}`,
        category: 'utility',
        tags: ['locked'],
        license: 'UNKNOWN',
        risk: locked.risk,
        author: 'unknown',
        source:
          locked.sourceType === 'github' && locked.repo
            ? {
                type: 'github',
                repo: locked.repo,
                ref: locked.ref ?? 'main',
                path: locked.path,
              }
            : {
                type: 'local',
                path: locked.path,
              },
      };

      const cached = await ensureSkillCached(regEntry, { offline: options.offline });

      for (const agentId of locked.agents) {
        const targetPath = getAgentSkillPath(agentId, locked.id, 'workspace', { cwd });
        linkSkill(cached.cachePath, targetPath);
      }

      console.log(
        `  ${pc.green('✓')} ${pc.bold(locked.id)} → ${pc.cyan(locked.agents.join(', '))} ${pc.dim(`(${cached.source})`)}`,
      );
    } catch (err) {
      failures++;
      console.error(
        `  ${pc.red('✗')} ${pc.bold(locked.id)}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  if (failures > 0) {
    process.exitCode = 1;
  } else {
    console.log(pc.green('Workspace skills are in sync with skilz.lock.json.'));
  }
}
