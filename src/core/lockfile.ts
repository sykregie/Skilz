import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  LockfileSchema,
  type AgentId,
  type LinkMethod,
  type Lockfile,
  type RegistryEntry,
} from '../schemas/index.js';

export const LOCKFILE_NAME = 'skilz.lock.json';

export function getLockfilePath(cwd = process.cwd()): string {
  return join(resolve(cwd), LOCKFILE_NAME);
}

export function createEmptyLockfile(agents: AgentId[] = []): Lockfile {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    agents: Array.from(new Set(agents)),
    skills: {},
  };
}

export function readLockfile(cwd = process.cwd()): Lockfile | null {
  const lockPath = getLockfilePath(cwd);
  if (!existsSync(lockPath)) {
    return null;
  }
  try {
    const raw = JSON.parse(readFileSync(lockPath, 'utf-8'));
    const parsed = LockfileSchema.safeParse(raw);
    if (!parsed.success) {
      const details = parsed.error.issues
        .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
        .join('; ');
      throw new Error(
        `Invalid ${LOCKFILE_NAME} (${details}). Fix the file or delete it and re-run \`skilz init\`.`,
      );
    }
    return parsed.data;
  } catch (err) {
    if (err instanceof SyntaxError) {
      throw new Error(
        `Malformed JSON in ${LOCKFILE_NAME}: ${err.message}. Fix the syntax or delete it and re-run \`skilz init\`.`,
      );
    }
    throw err;
  }
}

export function writeLockfile(lockfile: Lockfile, cwd = process.cwd()): string {
  const lockPath = getLockfilePath(cwd);
  const validated = LockfileSchema.parse({
    ...lockfile,
    updatedAt: new Date().toISOString(),
  });
  writeFileSync(lockPath, `${JSON.stringify(validated, null, 2)}\n`, 'utf-8');
  return lockPath;
}

export function recordInstalledSkill(
  lockfile: Lockfile,
  entry: RegistryEntry,
  agents: AgentId[],
  linkMethod: LinkMethod,
): Lockfile {
  const existing = lockfile.skills[entry.id];
  const mergedAgents = Array.from(new Set([...(existing?.agents ?? []), ...agents]));
  const mergedTopAgents = Array.from(new Set([...lockfile.agents, ...agents]));

  return {
    ...lockfile,
    updatedAt: new Date().toISOString(),
    agents: mergedTopAgents,
    skills: {
      ...lockfile.skills,
      [entry.id]: {
        id: entry.id,
        sourceType: entry.source.type,
        repo: entry.source.type === 'github' ? entry.source.repo : undefined,
        ref: entry.source.type === 'github' ? entry.source.ref : undefined,
        path: entry.source.path,
        risk: entry.risk,
        installedAt: new Date().toISOString(),
        agents: mergedAgents,
        linkMethod,
      },
    },
  };
}

export function removeSkillFromLockfile(
  lockfile: Lockfile,
  skillId: string,
  agentsToRemove?: AgentId[],
): Lockfile {
  const existing = lockfile.skills[skillId];
  if (!existing) return lockfile;

  const nextSkills = { ...lockfile.skills };

  if (!agentsToRemove || agentsToRemove.length === 0) {
    delete nextSkills[skillId];
  } else {
    const removeSet = new Set(agentsToRemove);
    const remainingAgents = existing.agents.filter((a) => !removeSet.has(a));
    if (remainingAgents.length === 0) {
      delete nextSkills[skillId];
    } else {
      nextSkills[skillId] = {
        ...existing,
        agents: remainingAgents,
      };
    }
  }

  return {
    ...lockfile,
    updatedAt: new Date().toISOString(),
    skills: nextSkills,
  };
}
