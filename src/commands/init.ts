import * as p from '@clack/prompts';
import pc from 'picocolors';
import {
  AGENTS,
  ALL_AGENT_IDS,
  detectInstalledAgents,
  isSkillCached,
  loadPresets,
  loadRegistry,
} from '../core/index.js';
import type { AgentId, RegistryEntry, Scope } from '../schemas/index.js';
import { auditInstalledSkills } from './doctor.js';
import { formatRiskBadge, installSkillsBatch, padVisible } from './helpers.js';
import { formatSkillCardLines } from './info.js';
import { runListCommand } from './list.js';

export interface InitOptions {
  offline?: boolean;
}

type MainAction = 'install' | 'explore' | 'list' | 'doctor' | 'exit';
type WizardStep = 'scope' | 'agents' | 'mode' | 'pick' | 'confirm' | 'install';
type SelectionMode = 'preset' | 'cherry-pick' | 'search';

const BACK_VALUE = '__back__';

const CATEGORY_LABELS: Record<string, string> = {
  workflow: 'Workflow & Planning',
  engineering: 'Engineering & Debugging',
  frontend: 'Frontend & Motion',
  design: 'Design & Aesthetics',
  quality: 'Quality, Testing & Security',
  utility: 'Productivity & Utilities',
};

async function runExploreFlow(
  skills: RegistryEntry[],
): Promise<{ installSkill?: RegistryEntry }> {
  const categories = Array.from(new Set(skills.map((s) => s.category)));

  while (true) {
    const catChoice: string | symbol = await p.select<string>({
      message: 'Choose a category to explore:',
      options: [
        {
          value: 'all',
          label: `All skills (${skills.length})`,
          hint: 'Browse the full catalog',
        },
        ...categories.map((cat) => {
          const count = skills.filter((s) => s.category === cat).length;
          return {
            value: cat,
            label: `${CATEGORY_LABELS[cat] ?? cat} (${count})`,
            hint: skills
              .filter((s) => s.category === cat)
              .slice(0, 3)
              .map((s) => s.id)
              .join(', '),
          };
        }),
        {
          value: BACK_VALUE,
          label: pc.dim('← Back to main menu'),
        },
      ],
    });

    if (p.isCancel(catChoice) || catChoice === BACK_VALUE) {
      return {};
    }

    const pool = catChoice === 'all' ? skills : skills.filter((s) => s.category === catChoice);

    while (true) {
      const skillChoice: string | symbol = await p.select<string>({
        message: 'Select a skill to see what it does and why you need it:',
        options: [
          ...pool.map((s) => ({
            value: s.id,
            label: `${s.name} ${pc.dim(`(${s.id})`)}`,
            hint: s.usedFor ?? s.description.slice(0, 68),
          })),
          {
            value: BACK_VALUE,
            label: pc.dim('← Back to categories'),
          },
        ],
      });

      if (p.isCancel(skillChoice) || skillChoice === BACK_VALUE) {
        break;
      }

      const skill = pool.find((s) => s.id === skillChoice);
      if (!skill) continue;

      p.note(formatSkillCardLines(skill).join('\n'), `Skill Guide · ${skill.id}`);

      const nextAction: 'install' | 'another' | 'categories' | 'home' | symbol = await p.select({
        message: 'What would you like to do next?',
        options: [
          {
            value: 'install' as const,
            label: pc.green(`✓ Install ${skill.id}`),
            hint: 'Pick scope and agents for this skill',
          },
          {
            value: 'another' as const,
            label: '← View another skill in this category',
          },
          {
            value: 'categories' as const,
            label: '← Back to categories',
          },
          {
            value: 'home' as const,
            label: pc.dim('← Main menu'),
          },
        ],
      });

      if (p.isCancel(nextAction) || nextAction === 'another') {
        continue;
      }
      if (nextAction === 'install') {
        return { installSkill: skill };
      }
      if (nextAction === 'categories') {
        break;
      }
      return {};
    }
  }
}

async function runInstallWizard(
  options: InitOptions,
  preselectedSkills?: RegistryEntry[],
): Promise<'done' | 'home'> {
  const registry = loadRegistry();
  const presets = loadPresets();
  const byId = new Map(registry.skills.map((s) => [s.id, s]));

  let step: WizardStep = 'scope';
  let scope: Scope = 'workspace';
  let selectedAgents: AgentId[] = [];
  let mode: SelectionMode = 'preset';
  let selectedEntries: RegistryEntry[] = preselectedSkills ? [...preselectedSkills] : [];
  const skipPickOnce = Boolean(preselectedSkills && preselectedSkills.length > 0);
  let hasSkippedPick = false;

  while (step !== 'install') {
    if (step === 'scope') {
      const choice: Scope | typeof BACK_VALUE | symbol = await p.select<
        Scope | typeof BACK_VALUE
      >({
        message: `${pc.dim('[1/4]')} Where should skills be installed?`,
        initialValue: scope,
        options: [
          {
            value: 'workspace',
            label: 'Workspace (current project)',
            hint: 'Saves skilz.lock.json so teammates can run skilz sync',
          },
          {
            value: 'global',
            label: 'Global (personal home directory)',
            hint: 'Available automatically in all your projects',
          },
          {
            value: BACK_VALUE,
            label: pc.dim('← Back to main menu'),
          },
        ],
      });

      if (p.isCancel(choice) || choice === BACK_VALUE) {
        return 'home';
      }

      scope = choice;
      step = 'agents';
      continue;
    }

    if (step === 'agents') {
      const detected = detectInstalledAgents(scope);
      const initial =
        selectedAgents.length > 0
          ? selectedAgents
          : detected.length > 0
            ? detected
            : (['antigravity', 'claude-code'] as AgentId[]);

      const picked = await p.multiselect<AgentId>({
        message: `${pc.dim('[2/4]')} Select target coding agents ${pc.dim('(Space toggle · Enter next · Esc back)')}:`,
        initialValues: initial,
        options: ALL_AGENT_IDS.map((id) => {
          const targetDir =
            scope === 'workspace' ? AGENTS[id].workspaceDir : `~/${AGENTS[id].globalDir}`;
          const detectedTag = detected.includes(id) ? `${pc.green('detected')} · ` : '';
          return {
            value: id,
            label: AGENTS[id].label,
            hint: `${detectedTag}${targetDir}`,
          };
        }),
        required: true,
      });

      if (p.isCancel(picked)) {
        step = 'scope';
        continue;
      }

      selectedAgents = picked;
      if (skipPickOnce && !hasSkippedPick) {
        hasSkippedPick = true;
        step = 'confirm';
      } else {
        step = 'mode';
      }
      continue;
    }

    if (step === 'mode') {
      const choice: SelectionMode | typeof BACK_VALUE | symbol = await p.select<
        SelectionMode | typeof BACK_VALUE
      >({
        message: `${pc.dim('[3/4]')} How would you like to choose skills?`,
        initialValue: mode,
        options: [
          {
            value: 'preset',
            label: 'Pick a curated preset',
            hint: `${presets.length} ready-made bundles (e.g. core-dev, full-stack, low-token)`,
          },
          {
            value: 'cherry-pick',
            label: 'Cherry-pick individual skills',
            hint: `${registry.skills.length} skills grouped by category`,
          },
          {
            value: 'search',
            label: 'Filter by keyword',
            hint: 'Quickly narrow down by topic (e.g. frontend, security, git)',
          },
          {
            value: BACK_VALUE,
            label: pc.dim('← Back to agent selection'),
          },
        ],
      });

      if (p.isCancel(choice) || choice === BACK_VALUE) {
        step = 'agents';
        continue;
      }

      mode = choice;
      step = 'pick';
      continue;
    }

    if (step === 'pick') {
      if (mode === 'preset') {
        const presetId: string | symbol = await p.select<string>({
          message: `${pc.dim('[3/4]')} Choose a curated preset:`,
          options: [
            ...presets.map((preset) => ({
              value: preset.id,
              label: preset.name,
              hint: `${preset.skills.length} skills · ${preset.description}`,
            })),
            {
              value: BACK_VALUE,
              label: pc.dim('← Back'),
            },
          ],
        });

        if (p.isCancel(presetId) || presetId === BACK_VALUE) {
          step = 'mode';
          continue;
        }

        const chosen = presets.find((pr) => pr.id === presetId);
        selectedEntries = chosen
          ? chosen.skills
              .map((id) => byId.get(id))
              .filter((s): s is RegistryEntry => Boolean(s))
          : [];
        step = 'confirm';
        continue;
      }

      let pool = registry.skills;
      if (mode === 'search') {
        const keyword = await p.text({
          message: `${pc.dim('[3/4]')} Filter skills by keyword ${pc.dim('(Enter for all · Esc back)')}:`,
          placeholder: 'e.g. debug, frontend, security, git',
        });

        if (p.isCancel(keyword)) {
          step = 'mode';
          continue;
        }

        const q = keyword.trim().toLowerCase();
        if (q) {
          pool = registry.skills.filter((s) =>
            [s.id, s.name, s.description, s.usedFor ?? '', s.why ?? '', s.category, ...s.tags]
              .join(' ')
              .toLowerCase()
              .includes(q),
          );
        }
        if (pool.length === 0) {
          p.log.warn(`No skills matched "${keyword}". Showing all skills instead.`);
          pool = registry.skills;
        }
      }

      const grouped: Record<string, Array<{ value: string; label: string; hint: string }>> = {};
      for (const skill of pool) {
        const groupKey = CATEGORY_LABELS[skill.category] ?? skill.category.toUpperCase();
        const ready = isSkillCached(skill.id) || skill.source.type === 'local';
        const statusTag = ready ? 'offline' : 'github';
        if (!grouped[groupKey]) grouped[groupKey] = [];
        grouped[groupKey].push({
          value: skill.id,
          label: `${skill.name} ${pc.dim(`(${skill.id})`)}`,
          hint: `[${statusTag}] ${skill.usedFor ?? skill.description.slice(0, 62)}`,
        });
      }

      const pickedIds = await p.groupMultiselect<string>({
        message: `${pc.dim('[3/4]')} Select skills ${pc.dim('(Space toggle · Enter review · Esc back)')}:`,
        options: grouped,
        initialValues: selectedEntries
          .map((s) => s.id)
          .filter((id) => pool.some((s) => s.id === id)),
        required: true,
      });

      if (p.isCancel(pickedIds)) {
        step = 'mode';
        continue;
      }

      selectedEntries = pickedIds
        .map((id) => byId.get(id))
        .filter((s): s is RegistryEntry => Boolean(s));
      step = 'confirm';
      continue;
    }

    if (step === 'confirm') {
      const agentLines = selectedAgents
        .map((id) => {
          const dir = scope === 'workspace' ? AGENTS[id].workspaceDir : `~/${AGENTS[id].globalDir}`;
          return `  ${pc.cyan(AGENTS[id].label)} ${pc.dim(`→ ${dir}`)}`;
        })
        .join('\n');

      const skillLines = selectedEntries
        .map((s) => {
          const ready = isSkillCached(s.id) || s.source.type === 'local';
          const srcLabel = ready ? pc.green('offline-ready') : pc.dim('download');
          const summary = s.usedFor ?? s.description;
          return [
            `  ${padVisible(pc.bold(s.id), 18)} ${padVisible(formatRiskBadge(s.risk), 14)} ${srcLabel}`,
            `    ${pc.dim(summary)}`,
          ].join('\n');
        })
        .join('\n');

      const elevated = selectedEntries.filter((s) => s.risk !== 'text-only');
      const riskNotice =
        elevated.length > 0
          ? `\n\n${pc.yellow('!')} ${pc.yellow(`Includes non-text-only skill(s): ${elevated.map((e) => `${e.id} (${e.risk})`).join(', ')}`)}`
          : '';

      p.note(
        [
          `${pc.bold('Scope:')}   ${scope === 'workspace' ? 'Workspace (writes skilz.lock.json)' : 'Global (home directory)'}`,
          `${pc.bold('Agents:')}\n${agentLines}`,
          `${pc.bold(`Skills (${selectedEntries.length}):`)}\n${skillLines}${riskNotice}`,
        ].join('\n\n'),
        'Review installation plan',
      );

      const action: 'install' | 'pick' | 'agents' | 'scope' | 'home' | symbol = await p.select({
        message: `${pc.dim('[4/4]')} Ready to install?`,
        options: [
          {
            value: 'install' as const,
            label: pc.green(`✓ Install ${selectedEntries.length} skill(s)`),
          },
          {
            value: 'pick' as const,
            label: '← Change selected skills',
          },
          {
            value: 'agents' as const,
            label: '← Change target agents',
          },
          {
            value: 'scope' as const,
            label: '← Change scope',
          },
          {
            value: 'home' as const,
            label: pc.dim('← Cancel to main menu'),
          },
        ],
      });

      if (p.isCancel(action) || action === 'home') {
        return 'home';
      }

      step = action === 'pick' ? 'mode' : action;
    }
  }

  if (selectedEntries.length === 0) {
    return 'home';
  }

  const spinner = p.spinner();
  spinner.start(
    `Installing ${selectedEntries.length} skill(s) into ${selectedAgents.length} agent folder(s)...`,
  );

  const result = await installSkillsBatch(selectedEntries, selectedAgents, scope, {
    offline: options.offline,
    onProgress: (msg) => spinner.message(msg),
  });

  spinner.stop('Done.');

  for (const item of result.installed) {
    p.log.success(
      `${padVisible(pc.bold(item.entry.id), 18)} ${padVisible(formatRiskBadge(item.entry.risk), 14)} ${pc.dim(`${item.linkMethod} · ${item.cacheSource}`)}`,
    );
  }

  for (const fail of result.failed) {
    p.log.error(`${pc.bold(fail.entry.id)}: ${fail.error}`);
  }

  if (scope === 'workspace' && result.installed.length > 0) {
    p.log.info(`Saved ${pc.cyan('skilz.lock.json')} in workspace root.`);
  }

  p.outro(
    result.failed.length === 0
      ? pc.green(`Installed ${result.installed.length} skill(s) successfully.`)
      : pc.yellow(`Installed ${result.installed.length} skill(s), ${result.failed.length} failed.`),
  );

  return 'done';
}

export async function runInitCommand(options: InitOptions = {}): Promise<void> {
  const offlineBadge = options.offline ? ` ${pc.yellow('[offline]')}` : '';
  p.intro(
    `${pc.bgCyan(pc.black(' skilz '))} ${pc.dim('AI Agent Skills Package Manager')}${offlineBadge}`,
  );

  const registry = loadRegistry();

  while (true) {
    const action: MainAction | symbol = await p.select<MainAction>({
      message: 'What would you like to do?',
      options: [
        {
          value: 'install',
          label: 'Install skills',
          hint: 'Guided setup: pick scope, agents, and presets or individual skills',
        },
        {
          value: 'explore',
          label: 'Explore skills (what each does & why you need it)',
          hint: `Browse all ${registry.skills.length} curated skills with clear explanations`,
        },
        {
          value: 'list',
          label: 'View installed skills',
          hint: 'See active skills in workspace and global folders',
        },
        {
          value: 'doctor',
          label: 'Run health check (doctor)',
          hint: 'Audit symlinks, SKILL.md frontmatter, and conflicts',
        },
        {
          value: 'exit',
          label: pc.dim('Exit'),
        },
      ],
    });

    if (p.isCancel(action) || action === 'exit') {
      p.outro(pc.dim('Bye! Run `skilz --help` anytime to see all commands.'));
      return;
    }

    if (action === 'install') {
      const outcome = await runInstallWizard(options);
      if (outcome === 'done') return;
      continue;
    }

    if (action === 'explore') {
      const { installSkill } = await runExploreFlow(registry.skills);
      if (installSkill) {
        const outcome = await runInstallWizard(options, [installSkill]);
        if (outcome === 'done') return;
      }
      continue;
    }

    if (action === 'list') {
      console.log('');
      runListCommand({ global: false });
      console.log('');
      runListCommand({ global: true });
      console.log('');
      continue;
    }

    if (action === 'doctor') {
      const ws = auditInstalledSkills('workspace');
      const gl = auditInstalledSkills('global');
      const totalChecked = ws.checked + gl.checked;
      const allIssues = [...ws.issues, ...gl.issues];
      const summary =
        allIssues.length === 0
          ? pc.green(`✓ Checked ${totalChecked} installed skill link(s): everything is healthy.`)
          : allIssues
              .map((i) => `${i.severity === 'error' ? pc.red('✗') : pc.yellow('!')} [${i.agent}] ${i.skillDirName}: ${i.message}`)
              .join('\n');

      p.note(summary, 'skilz doctor');
    }
  }
}
