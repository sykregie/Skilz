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
import { formatRiskBadge, installSkillsBatch, padVisible } from './helpers.js';

export interface InitOptions {
  offline?: boolean;
}

type WizardStep = 'scope' | 'agents' | 'mode' | 'pick' | 'confirm' | 'install';
type SelectionMode = 'preset' | 'cherry-pick' | 'search';

const BACK_VALUE = '__back__';

export async function runInitCommand(options: InitOptions = {}): Promise<void> {
  const offlineBadge = options.offline ? ` ${pc.yellow('[offline]')}` : '';
  p.intro(`${pc.bgCyan(pc.black(' skilz '))} ${pc.dim('AI Agent Skills Package Manager')}${offlineBadge}`);

  const registry = loadRegistry();
  const presets = loadPresets();
  const byId = new Map(registry.skills.map((s) => [s.id, s]));

  let step: WizardStep = 'scope';
  let scope: Scope = 'workspace';
  let selectedAgents: AgentId[] = [];
  let mode: SelectionMode = 'preset';
  let selectedEntries: RegistryEntry[] = [];

  while (step !== 'install') {
    if (step === 'scope') {
      const choice: Scope | 'exit' | symbol = await p.select<Scope | 'exit'>({
        message: `${pc.dim('[1/4]')} Where should skills be installed?`,
        initialValue: scope,
        options: [
          {
            value: 'workspace',
            label: 'Workspace (current project)',
            hint: 'Writes skilz.lock.json for team sync',
          },
          {
            value: 'global',
            label: 'Global (personal home directory)',
            hint: 'Available across all projects',
          },
          {
            value: 'exit',
            label: pc.dim('Exit'),
          },
        ],
      });

      if (p.isCancel(choice) || choice === 'exit') {
        p.cancel('Cancelled.');
        return;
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
        message: `${pc.dim('[2/4]')} Select target coding agents ${pc.dim('(Space to toggle, Enter to continue, Esc to go back)')}:`,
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
      step = 'mode';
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
            label: 'Curated preset',
            hint: `${presets.length} conflict-free bundles`,
          },
          {
            value: 'cherry-pick',
            label: 'Cherry-pick individual skills',
            hint: `${registry.skills.length} skills grouped by category`,
          },
          {
            value: 'search',
            label: 'Filter by keyword / category',
            hint: 'Quick search before selecting',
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
        const presetId = await p.select<string>({
          message: `${pc.dim('[3/4]')} Choose a preset:`,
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

      // cherry-pick or search
      let pool = registry.skills;
      if (mode === 'search') {
        const keyword = await p.text({
          message: `${pc.dim('[3/4]')} Filter skills by keyword ${pc.dim('(leave empty for all, Esc to go back)')}:`,
          placeholder: 'e.g. frontend, workflow, git, design',
        });

        if (p.isCancel(keyword)) {
          step = 'mode';
          continue;
        }

        const q = keyword.trim().toLowerCase();
        if (q) {
          pool = registry.skills.filter((s) =>
            [s.id, s.name, s.description, s.category, ...s.tags].join(' ').toLowerCase().includes(q),
          );
        }
        if (pool.length === 0) {
          p.log.warn(`No skills matched "${keyword}". Showing all skills instead.`);
          pool = registry.skills;
        }
      }

      const grouped: Record<string, Array<{ value: string; label: string; hint: string }>> = {};
      for (const skill of pool) {
        const groupKey = skill.category.toUpperCase();
        const ready = isSkillCached(skill.id) || skill.source.type === 'local';
        const statusTag = ready ? 'offline-ready' : 'github';
        if (!grouped[groupKey]) grouped[groupKey] = [];
        grouped[groupKey].push({
          value: skill.id,
          label: `${skill.name} ${pc.dim(`(${skill.id})`)}`,
          hint: `${skill.risk} · ${statusTag} — ${skill.description.slice(0, 62)}`,
        });
      }

      const pickedIds = await p.groupMultiselect<string>({
        message: `${pc.dim('[3/4]')} Select skills ${pc.dim('(Space to toggle, Enter to review, Esc to go back)')}:`,
        options: grouped,
        initialValues: selectedEntries.map((s) => s.id).filter((id) => pool.some((s) => s.id === id)),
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
          return `  ${padVisible(pc.bold(s.id), 18)} ${padVisible(formatRiskBadge(s.risk), 14)} ${srcLabel}`;
        })
        .join('\n');

      const elevated = selectedEntries.filter((s) => s.risk !== 'text-only');
      const riskNotice =
        elevated.length > 0
          ? `\n\n${pc.yellow('!')} ${pc.yellow(`Includes non-text-only skill(s): ${elevated.map((e) => `${e.id} (${e.risk})`).join(', ')}`)}`
          : '';

      p.note(
        [
          `${pc.bold('Scope:')}  ${scope === 'workspace' ? 'Workspace (writes skilz.lock.json)' : 'Global (home directory)'}`,
          `${pc.bold('Agents:')}\n${agentLines}`,
          `${pc.bold(`Skills (${selectedEntries.length}):`)}\n${skillLines}${riskNotice}`,
        ].join('\n\n'),
        'Review installation plan',
      );

      const action = await p.select<'install' | 'pick' | 'agents' | 'scope' | 'exit'>({
        message: `${pc.dim('[4/4]')} Proceed with installation?`,
        options: [
          {
            value: 'install',
            label: pc.green(`✓ Install ${selectedEntries.length} skill(s)`),
          },
          {
            value: 'pick',
            label: '← Back to skill selection',
          },
          {
            value: 'agents',
            label: '← Change target agents',
          },
          {
            value: 'scope',
            label: '← Change scope',
          },
          {
            value: 'exit',
            label: pc.dim('✕ Cancel'),
          },
        ],
      });

      if (p.isCancel(action) || action === 'exit') {
        p.cancel('Installation cancelled.');
        return;
      }

      step = action;
    }
  }

  if (selectedEntries.length === 0) {
    p.outro('No skills selected.');
    return;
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
}
