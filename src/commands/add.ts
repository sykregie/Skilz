import pc from 'picocolors';
import { resolveTargets } from '../core/index.js';
import type { Scope } from '../schemas/index.js';
import {
  formatAgentList,
  formatRiskBadge,
  installSkillsBatch,
  parseAgentFlags,
  resolveDefaultAgents,
} from './helpers.js';

export interface AddOptions {
  agent?: string[];
  global?: boolean;
  offline?: boolean;
}

export async function runAddCommand(targets: string[], options: AddOptions): Promise<void> {
  if (targets.length === 0) {
    console.error(pc.red('Please provide at least one skill or preset ID. Example: skilz add core-dev'));
    process.exitCode = 1;
    return;
  }

  const scope: Scope = options.global ? 'global' : 'workspace';
  const agents = parseAgentFlags(options.agent) ?? resolveDefaultAgents(scope);

  const { entries, unknown } = resolveTargets(targets);
  if (unknown.length > 0) {
    console.error(pc.yellow(`Unknown skill or preset(s): ${unknown.join(', ')}`));
  }

  if (entries.length === 0) {
    console.error(pc.red('No valid skills or presets to install. Run `skilz search <query>` to browse.'));
    process.exitCode = 1;
    return;
  }

  console.log(
    pc.cyan(`Installing ${entries.length} skill(s) [${scope}] for ${formatAgentList(agents)}...`),
  );

  const result = await installSkillsBatch(entries, agents, scope, {
    offline: options.offline,
  });

  for (const item of result.installed) {
    console.log(
      `  ${pc.green('✓')} ${pc.bold(item.entry.id)} ${pc.dim(`(${item.linkMethod}, ${item.cacheSource})`)} [${formatRiskBadge(item.entry.risk)}]`,
    );
  }

  for (const fail of result.failed) {
    console.error(`  ${pc.red('✗')} ${pc.bold(fail.entry.id)}: ${fail.error}`);
  }

  if (result.failed.length > 0) {
    process.exitCode = 1;
  } else if (scope === 'workspace') {
    console.log(pc.dim('Updated skilz.lock.json'));
  }
}
