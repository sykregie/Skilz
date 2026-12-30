import { existsSync, lstatSync, readdirSync } from 'node:fs';
import pc from 'picocolors';
import {
  AGENTS,
  ALL_AGENT_IDS,
  findRegistryEntry,
  getAgentSkillPath,
  getAgentSkillsRoot,
  inspectSkillLink,
  isSkillCached,
  loadRegistry,
} from '../core/index.js';
import type { AgentId, Scope } from '../schemas/index.js';
import { formatRiskBadge, padVisible } from './helpers.js';

export interface ListOptions {
  global?: boolean;
  json?: boolean;
  cwd?: string;
}

export interface ListedSkill {
  id: string;
  risk: string;
  cached: boolean;
  agents: Array<{ id: AgentId; broken: boolean }>;
}

export function collectInstalledSkills(
  scope: Scope,
  options?: { cwd?: string },
): ListedSkill[] {
  const cwd = options?.cwd ?? process.cwd();
  const registry = loadRegistry();
  const skillAgents = new Map<string, AgentId[]>();

  for (const agentId of ALL_AGENT_IDS) {
    const root = getAgentSkillsRoot(agentId, scope, { cwd });
    if (!existsSync(root)) continue;
    for (const entryName of readdirSync(root)) {
      if (entryName.startsWith('.')) continue;
      try {
        const stat = lstatSync(getAgentSkillPath(agentId, entryName, scope, { cwd }));
        if (!stat.isDirectory() && !stat.isSymbolicLink()) continue;
      } catch {
        continue;
      }
      const list = skillAgents.get(entryName) ?? [];
      list.push(agentId);
      skillAgents.set(entryName, list);
    }
  }

  return Array.from(skillAgents.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([skillId, agents]) => {
      const regEntry = findRegistryEntry(skillId, registry);
      return {
        id: skillId,
        risk: regEntry ? regEntry.risk : 'custom',
        cached: isSkillCached(skillId),
        agents: agents.map((a) => ({
          id: AGENTS[a].id,
          broken: inspectSkillLink(getAgentSkillPath(a, skillId, scope, { cwd })).broken,
        })),
      };
    });
}

export function runListCommand(options: ListOptions = {}): void {
  const scope: Scope = options.global ? 'global' : 'workspace';
  const skills = collectInstalledSkills(scope, { cwd: options.cwd });

  if (options.json) {
    console.log(JSON.stringify({ scope, skills }, null, 2));
    return;
  }

  if (skills.length === 0) {
    console.log(
      pc.dim(
        `No skills installed in ${scope} scope. Run \`skilz\` or \`skilz add <skill>\` to install.`,
      ),
    );
    return;
  }

  console.log(pc.bold(`Installed skills (${scope} scope)`));
  console.log(
    pc.dim(
      `  ${padVisible('SKILL', 20)} ${padVisible('RISK', 14)} ${padVisible('CACHE', 11)} AGENTS`,
    ),
  );
  console.log(pc.dim(`  ${'─'.repeat(70)}`));

  for (const skill of skills) {
    const riskText =
      skill.risk === 'custom'
        ? pc.dim('custom')
        : formatRiskBadge(skill.risk as 'text-only' | 'runs-scripts' | 'network');
    const cacheText = skill.cached ? pc.green('cached') : pc.yellow('uncached');

    const agentBadges = skill.agents.map((a) =>
      a.broken ? pc.red(`${a.id} (broken)`) : pc.cyan(a.id),
    );

    console.log(
      `  ${padVisible(pc.bold(skill.id), 20)} ${padVisible(riskText, 14)} ${padVisible(cacheText, 11)} ${agentBadges.join(', ')}`,
    );
  }
}
