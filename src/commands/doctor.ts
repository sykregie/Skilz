import { existsSync, lstatSync, readdirSync } from 'node:fs';
import pc from 'picocolors';
import {
  AGENTS,
  ALL_AGENT_IDS,
  getAgentSkillPath,
  getAgentSkillsRoot,
  inspectSkillLink,
  readSkillFromDir,
} from '../core/index.js';
import type { AgentId, Scope } from '../schemas/index.js';

export interface DoctorOptions {
  global?: boolean;
  json?: boolean;
  cwd?: string;
}

export interface DoctorIssue {
  severity: 'error' | 'warning';
  agent: AgentId;
  skillDirName: string;
  message: string;
}

export function auditInstalledSkills(
  scope: Scope,
  options?: { cwd?: string; home?: string },
): { checked: number; issues: DoctorIssue[] } {
  const issues: DoctorIssue[] = [];
  let checked = 0;

  for (const agentId of ALL_AGENT_IDS) {
    const root = getAgentSkillsRoot(agentId, scope, options);
    if (!existsSync(root)) continue;

    const declaredNames = new Map<string, string[]>();
    const entries = readdirSync(root).filter((n) => {
      if (n.startsWith('.')) return false;
      try {
        const stat = lstatSync(getAgentSkillPath(agentId, n, scope, options));
        return stat.isDirectory() || stat.isSymbolicLink();
      } catch {
        return false;
      }
    });

    for (const dirName of entries) {
      checked++;
      const skillPath = getAgentSkillPath(agentId, dirName, scope, options);
      const linkInfo = inspectSkillLink(skillPath);

      if (linkInfo.broken) {
        issues.push({
          severity: 'error',
          agent: agentId,
          skillDirName: dirName,
          message: `Broken symlink → ${linkInfo.resolvedTarget ?? 'unknown target'}`,
        });
        continue;
      }

      const parsed = readSkillFromDir(skillPath);
      if (!parsed.valid) {
        for (const err of parsed.errors) {
          issues.push({
            severity: 'error',
            agent: agentId,
            skillDirName: dirName,
            message: err,
          });
        }
        continue;
      }

      const frontmatterName = parsed.data!.name;
      const list = declaredNames.get(frontmatterName) ?? [];
      list.push(dirName);
      declaredNames.set(frontmatterName, list);

      if (frontmatterName !== dirName) {
        issues.push({
          severity: 'warning',
          agent: agentId,
          skillDirName: dirName,
          message: `Folder name "${dirName}" differs from frontmatter name "${frontmatterName}"`,
        });
      }
    }

    for (const [name, dirs] of declaredNames.entries()) {
      if (dirs.length > 1) {
        issues.push({
          severity: 'error',
          agent: agentId,
          skillDirName: dirs.join(', '),
          message: `Duplicate frontmatter skill name "${name}" across folders: ${dirs.join(', ')}`,
        });
      }
    }
  }

  return { checked, issues };
}

export function runDoctorCommand(options: DoctorOptions = {}): void {
  const scope: Scope = options.global ? 'global' : 'workspace';
  const { checked, issues } = auditInstalledSkills(scope, { cwd: options.cwd });
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');

  if (options.json) {
    console.log(
      JSON.stringify(
        {
          scope,
          checked,
          errors: errors.length,
          warnings: warnings.length,
          issues,
        },
        null,
        2,
      ),
    );
    if (errors.length > 0) {
      process.exitCode = 1;
    }
    return;
  }

  console.log(pc.bold(`skilz doctor (${scope} scope)`));

  if (checked === 0) {
    console.log(pc.green('✓ No installed skills found to audit; environment looks clean.'));
    return;
  }

  for (const issue of issues) {
    const icon = issue.severity === 'error' ? pc.red('✗') : pc.yellow('!');
    console.log(
      `  ${icon} [${pc.cyan(AGENTS[issue.agent].id)}] ${pc.bold(issue.skillDirName)}: ${issue.message}`,
    );
  }

  console.log('');
  if (errors.length === 0 && warnings.length === 0) {
    console.log(pc.green(`✓ Audited ${checked} installed skill link(s): all healthy.`));
  } else {
    console.log(
      `Audited ${checked} skill(s): ${pc.red(`${errors.length} error(s)`)}, ${pc.yellow(`${warnings.length} warning(s)`)}.`,
    );
    if (errors.length > 0) {
      process.exitCode = 1;
    }
  }
}
