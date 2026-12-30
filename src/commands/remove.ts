import { existsSync, readdirSync } from 'node:fs';
import * as p from '@clack/prompts';
import pc from 'picocolors';
import {
  ALL_AGENT_IDS,
  getAgentSkillPath,
  getAgentSkillsRoot,
  readLockfile,
  removeSkillFromLockfile,
  removeSkillLink,
  writeLockfile,
} from '../core/index.js';
import type { AgentId, Scope } from '../schemas/index.js';
import { parseAgentFlags } from './helpers.js';

export interface RemoveOptions {
  agent?: string[];
  global?: boolean;
}

function collectInstalledSkills(agents: AgentId[], scope: Scope, cwd = process.cwd()): Set<string> {
  const found = new Set<string>();
  for (const agentId of agents) {
    const root = getAgentSkillsRoot(agentId, scope, { cwd });
    if (!existsSync(root)) continue;
    for (const name of readdirSync(root)) {
      if (!name.startsWith('.')) found.add(name);
    }
  }
  return found;
}

export async function runRemoveCommand(skills: string[], options: RemoveOptions): Promise<void> {
  const scope: Scope = options.global ? 'global' : 'workspace';
  const targetAgents = parseAgentFlags(options.agent) ?? ALL_AGENT_IDS;
  const cwd = process.cwd();

  let toRemove = skills;

  if (toRemove.length === 0) {
    if (!process.stdin.isTTY) {
      console.error(
        pc.yellow(
          'Interactive removal requires a TTY. Pass skill IDs directly: `skilz remove <skill-id>`',
        ),
      );
      process.exitCode = 1;
      return;
    }

    const installed = Array.from(collectInstalledSkills(targetAgents, scope, cwd)).sort();
    if (installed.length === 0) {
      console.log(pc.dim(`No installed skills found in ${scope} scope.`));
      return;
    }

    const picked = await p.multiselect<string>({
      message: `Select skills to remove from ${scope} scope (local cache is preserved):`,
      options: installed.map((id) => ({ value: id, label: id })),
      required: true,
    });

    if (p.isCancel(picked)) {
      p.cancel('Removal cancelled.');
      return;
    }
    toRemove = picked;
  }

  let lockfile = scope === 'workspace' ? readLockfile(cwd) : null;
  let removedCount = 0;

  for (const skillId of toRemove) {
    let removedForSkill = false;
    for (const agentId of targetAgents) {
      const targetPath = getAgentSkillPath(agentId, skillId, scope, { cwd });
      if (removeSkillLink(targetPath)) {
        removedForSkill = true;
      }
    }

    if (removedForSkill) {
      removedCount++;
      console.log(`  ${pc.green('✓')} Removed ${pc.bold(skillId)} ${pc.dim('(cache kept)')}`);
    } else {
      console.log(`  ${pc.dim('-')} ${skillId} was not installed in selected agent folders`);
    }

    if (lockfile) {
      lockfile = removeSkillFromLockfile(
        lockfile,
        skillId,
        options.agent ? targetAgents : undefined,
      );
    }
  }

  if (lockfile && removedCount > 0) {
    writeLockfile(lockfile, cwd);
    console.log(pc.dim('Updated skilz.lock.json'));
  }
}
