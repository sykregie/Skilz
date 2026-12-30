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
}

export function runListCommand(options: ListOptions = {}): void {
  const scope: Scope = options.global ? 'global' : 'workspace';
  const cwd = process.cwd();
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

  if (skillAgents.size === 0) {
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

  for (const [skillId, agents] of Array.from(skillAgents.entries()).sort()) {
    const regEntry = findRegistryEntry(skillId, registry);
    const cached = isSkillCached(skillId);
    const riskText = regEntry ? formatRiskBadge(regEntry.risk) : pc.dim('custom');
    const cacheText = cached ? pc.green('cached') : pc.yellow('uncached');

    const agentBadges = agents.map((a) => {
      const inspection = inspectSkillLink(getAgentSkillPath(a, skillId, scope, { cwd }));
      const label = AGENTS[a].id;
      return inspection.broken ? pc.red(`${label} (broken)`) : pc.cyan(label);
    });

    console.log(
      `  ${padVisible(pc.bold(skillId), 20)} ${padVisible(riskText, 14)} ${padVisible(cacheText, 11)} ${agentBadges.join(', ')}`,
    );
  }
}
