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
import type { AgentId, RegistryEntry, Scope, SkillRole } from '../schemas/index.js';
import { auditInstalledSkills } from './doctor.js';
import {
  formatRiskBadge,
  getSkillRole,
  installSkillsBatch,
  padVisible,
  ROLE_META,
  ROLE_ORDER,
  truncateText,
} from './helpers.js';
import { formatSkillCardLines } from './info.js';
import { runListCommand } from './list.js';

export interface InitOptions {
  offline?: boolean;
}

type MainAction = 'install' | 'explore' | 'list' | 'doctor' | 'exit';
type WizardStep = 'scope' | 'agents' | 'mode' | 'pick' | 'confirm' | 'install';
type SelectionMode = 'preset' | 'role' | 'search';

const BACK_VALUE = '__back__';

async function runExploreFlow(
  skills: RegistryEntry[],
): Promise<{ installSkill?: RegistryEntry }> {
  while (true) {
    const roleChoice: SkillRole | typeof BACK_VALUE | symbol = await p.select<
      SkillRole | typeof BACK_VALUE
    >({
      message: 'Choose a role to explore:',
      options: [
        ...ROLE_ORDER.map((role) => {
          const count = skills.filter((s) => getSkillRole(s) === role).length;
          return {
            value: role,
            label: `${ROLE_META[role].label} ${pc.dim(`(${count})`)}`,
            hint: ROLE_META[role].tagline,
          };
        }),
        {
          value: BACK_VALUE,
          label: pc.dim('← Back to main menu'),
        },
      ],
    });

    if (p.isCancel(roleChoice) || roleChoice === BACK_VALUE) {
      return {};
    }

    const pool = skills.filter((s) => getSkillRole(s) === roleChoice);

    while (true) {
      const skillChoice: string | symbol = await p.select<string>({
        message: `${ROLE_META[roleChoice].label} — pick a skill to inspect:`,
        options: [
          ...pool.map((s) => ({
            value: s.id,
            label: s.name,
            hint: truncateText(s.usedFor ?? s.description, 52),
          })),
          {
            value: BACK_VALUE,
            label: pc.dim('← Back to roles'),
          },
        ],
      });

      if (p.isCancel(skillChoice) || skillChoice === BACK_VALUE) {
        break;
      }

      const skill = pool.find((s) => s.id === skillChoice);
      if (!skill) continue;

      p.note(formatSkillCardLines(skill).join('\n'), `Skill Guide · ${skill.id}`);

      const nextAction: 'install' | 'another' | 'roles' | 'home' | symbol = await p.select({
        message: 'Next:',
        options: [
          {
            value: 'install' as const,
            label: pc.green(`✓ Install ${skill.id}`),
          },
          {
            value: 'another' as const,
            label: '← View another skill',
          },
          {
            value: 'roles' as const,
            label: '← Back to roles',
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
      if (nextAction === 'roles') {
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
  let selectedMap = new Map<string, RegistryEntry>(
    (preselectedSkills ?? []).map((s) => [s.id, s]),
  );
  const skipPickOnce = Boolean(preselectedSkills && preselectedSkills.length > 0);
  let hasSkippedPick = false;

  while (step !== 'install') {
    if (step === 'scope') {
      const choice: Scope | typeof BACK_VALUE | symbol = await p.select<
        Scope | typeof BACK_VALUE
      >({
        message: `${pc.dim('[1/4]')} Install scope:`,
        initialValue: scope,
        options: [
          {
            value: 'workspace',
            label: 'Workspace (this project)',
            hint: 'Writes skilz.lock.json for team sync',
          },
          {
            value: 'global',
            label: 'Global (all projects)',
            hint: 'Links into your home directory',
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
        message: `${pc.dim('[2/4]')} Target agents ${pc.dim('(Space toggle · Enter next · Esc back)')}:`,
        initialValues: initial,
        options: ALL_AGENT_IDS.map((id) => {
          const targetDir =
            scope === 'workspace' ? AGENTS[id].workspaceDir : `~/${AGENTS[id].globalDir}`;
          const badge = detected.includes(id) ? `${pc.green('detected')} · ` : '';
          return {
            value: id,
            label: AGENTS[id].label,
            hint: `${badge}${targetDir}`,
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
        message: `${pc.dim('[3/4]')} How do you want to pick skills?`,
        initialValue: mode,
        options: [
          {
            value: 'preset',
            label: 'Curated preset',
            hint: `${presets.length} ready-made packs (dev, frontend, video, low-token)`,
          },
          {
            value: 'role',
            label: 'Browse by role',
            hint: 'Developer, Designer, Video Editor, Writer, QA & Security',
          },
          {
            value: 'search',
            label: 'Search by keyword',
            hint: 'Find skills fast (e.g. ffmpeg, ai-video, security)',
          },
          {
            value: BACK_VALUE,
            label: pc.dim('← Back to agents'),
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
          message: `${pc.dim('[3/4]')} Choose a preset:`,
          options: [
            ...presets.map((preset) => ({
              value: preset.id,
              label: `${preset.name} ${pc.dim(`(${preset.skills.length} skills)`)}`,
              hint: truncateText(preset.description, 52),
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
        selectedMap = new Map();
        if (chosen) {
          for (const id of chosen.skills) {
            const entry = byId.get(id);
            if (entry) selectedMap.set(entry.id, entry);
          }
        }
        step = 'confirm';
        continue;
      }

      if (mode === 'role') {
        // Compact role-by-role picker with multi-role selection bag (never dumps 31 items at once!)
        let pickingRoles = true;
        let goBackToMode = false;

        while (pickingRoles) {
          const bagCount = selectedMap.size;
          const bagLabel =
            bagCount > 0 ? ` ${pc.green(`(${bagCount} selected)`)}` : '';

          const roleChoice: SkillRole | '__review__' | typeof BACK_VALUE | symbol = await p.select<
            SkillRole | '__review__' | typeof BACK_VALUE
          >({
            message: `${pc.dim('[3/4]')} Pick a role${bagLabel}:`,
            options: [
              ...(bagCount > 0
                ? [
                    {
                      value: '__review__' as const,
                      label: pc.green(`✓ Continue to review (${bagCount} selected)`),
                    },
                  ]
                : []),
              ...ROLE_ORDER.map((role) => {
                const inRole = registry.skills.filter((s) => getSkillRole(s) === role);
                const pickedInRole = inRole.filter((s) => selectedMap.has(s.id)).length;
                const countTag =
                  pickedInRole > 0
                    ? pc.green(`${pickedInRole}/${inRole.length}`)
                    : pc.dim(`${inRole.length}`);
                return {
                  value: role,
                  label: `${ROLE_META[role].label} (${countTag})`,
                  hint: ROLE_META[role].tagline,
                };
              }),
              {
                value: BACK_VALUE,
                label: pc.dim('← Back'),
              },
            ],
          });

          if (p.isCancel(roleChoice) || roleChoice === BACK_VALUE) {
            goBackToMode = true;
            pickingRoles = false;
            continue;
          }

          if (roleChoice === '__review__') {
            pickingRoles = false;
            continue;
          }

          const rolePool = registry.skills.filter((s) => getSkillRole(s) === roleChoice);
          const initialInRole = rolePool
            .filter((s) => selectedMap.has(s.id))
            .map((s) => s.id);

          const pickedIds = await p.multiselect<string>({
            message: `${ROLE_META[roleChoice].label} ${pc.dim('(Space toggle · Enter save · Esc back)')}:`,
            options: rolePool.map((s) => {
              const ready = isSkillCached(s.id) || s.source.type === 'local';
              return {
                value: s.id,
                label: `${s.name} ${pc.dim(`(${s.id})`)}`,
                hint: `${ready ? 'offline' : 'github'} · ${truncateText(s.usedFor ?? s.description, 44)}`,
              };
            }),
            initialValues: initialInRole,
            required: false,
          });

          if (p.isCancel(pickedIds)) {
            continue;
          }

          // Update selections for this role while preserving selections from other roles
          const pickedSet = new Set(pickedIds);
          for (const s of rolePool) {
            if (pickedSet.has(s.id)) {
              selectedMap.set(s.id, s);
            } else {
              selectedMap.delete(s.id);
            }
          }
        }

        if (goBackToMode) {
          step = 'mode';
        } else if (selectedMap.size > 0) {
          step = 'confirm';
        } else {
          step = 'mode';
        }
        continue;
      }

      // Keyword search mode
      const keyword = await p.text({
        message: `${pc.dim('[3/4]')} Search skills ${pc.dim('(Esc to go back)')}:`,
        placeholder: 'e.g. video, ffmpeg, ai, frontend, security',
      });

      if (p.isCancel(keyword)) {
        step = 'mode';
        continue;
      }

      const q = keyword.trim().toLowerCase();
      const matches = q
        ? registry.skills.filter((s) =>
            [
              s.id,
              s.name,
              s.description,
              s.usedFor ?? '',
              s.why ?? '',
              s.category,
              getSkillRole(s),
              ...s.tags,
            ]
              .join(' ')
              .toLowerCase()
              .includes(q),
          )
        : registry.skills.slice(0, 12);

      if (matches.length === 0) {
        p.log.warn(`No skills matched "${keyword}". Try another keyword or browse by role.`);
        step = 'mode';
        continue;
      }

      const pickedIds = await p.multiselect<string>({
        message: `Matches for "${keyword || 'popular'}" (${matches.length}) ${pc.dim('(Space toggle · Enter review · Esc back)')}:`,
        options: matches.map((s) => ({
          value: s.id,
          label: `${s.name} ${pc.dim(`(${s.id})`)}`,
          hint: truncateText(s.usedFor ?? s.description, 48),
        })),
        initialValues: matches.filter((s) => selectedMap.has(s.id)).map((s) => s.id),
        required: true,
      });

      if (p.isCancel(pickedIds)) {
        step = 'mode';
        continue;
      }

      for (const id of pickedIds) {
        const entry = byId.get(id);
        if (entry) selectedMap.set(entry.id, entry);
      }
      step = 'confirm';
      continue;
    }

    if (step === 'confirm') {
      const selectedEntries = Array.from(selectedMap.values());

      const agentSummary = selectedAgents.map((id) => AGENTS[id].label).join(', ');
      const skillLines = selectedEntries
        .map((s) => {
          const ready = isSkillCached(s.id) || s.source.type === 'local';
          const dot = ready ? pc.green('●') : pc.dim('○');
          const summary = truncateText(s.usedFor ?? s.description, 42);
          return `  ${dot} ${padVisible(pc.bold(s.id), 20)} ${padVisible(formatRiskBadge(s.risk), 13)} ${pc.dim(summary)}`;
        })
        .join('\n');

      const elevated = selectedEntries.filter((s) => s.risk !== 'text-only');
      const riskNotice =
        elevated.length > 0
          ? `\n\n${pc.yellow('!')} ${pc.yellow(`Includes non-text-only: ${elevated.map((e) => `${e.id} (${e.risk})`).join(', ')}`)}`
          : '';

      p.note(
        [
          `${pc.bold('Scope:')}  ${scope === 'workspace' ? 'Workspace (writes skilz.lock.json)' : 'Global (home directory)'}`,
          `${pc.bold('Agents:')} ${pc.cyan(agentSummary)}`,
          '',
          `${pc.bold(`Skills (${selectedEntries.length}):`)} ${pc.dim('(● offline  ○ github)')}`,
          `${skillLines}${riskNotice}`,
        ].join('\n'),
        'Review plan',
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

  const selectedEntries = Array.from(selectedMap.values());
  if (selectedEntries.length === 0) {
    return 'home';
  }

  const spinner = p.spinner();
  spinner.start(
    `Installing ${selectedEntries.length} skill(s) for ${selectedAgents.length} agent(s)...`,
  );

  const result = await installSkillsBatch(selectedEntries, selectedAgents, scope, {
    offline: options.offline,
    onProgress: (msg) => spinner.message(msg),
  });

  spinner.stop('Done.');

  for (const item of result.installed) {
    p.log.success(
      `${padVisible(pc.bold(item.entry.id), 20)} ${padVisible(formatRiskBadge(item.entry.risk), 13)} ${pc.dim(`${item.linkMethod} · ${item.cacheSource}`)}`,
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
  if (!process.stdin.isTTY) {
    console.error(
      pc.yellow(
        'Interactive mode requires a TTY terminal. Use non-interactive commands like `skilz add <skill>`, `skilz search`, or `skilz --help`.',
      ),
    );
    process.exitCode = 1;
    return;
  }

  const offlineBadge = options.offline ? ` ${pc.yellow('[offline]')}` : '';
  p.intro(
    `${pc.bgCyan(pc.black(' skilz '))} ${pc.dim('AI Agent Skills Package Manager')}${offlineBadge}`,
  );

  const registry = loadRegistry();

  while (true) {
    const action: MainAction | symbol = await p.select<MainAction>({
      message: 'Main menu:',
      options: [
        {
          value: 'install',
          label: 'Install skills',
          hint: 'Presets, role browser, or keyword search',
        },
        {
          value: 'explore',
          label: 'Explore skills',
          hint: `Browse ${registry.skills.length} skills by role — see what each does & why`,
        },
        {
          value: 'list',
          label: 'Installed skills',
          hint: 'View active workspace & global skills',
        },
        {
          value: 'doctor',
          label: 'Health check (doctor)',
          hint: 'Audit symlinks, SKILL.md, and conflicts',
        },
        {
          value: 'exit',
          label: pc.dim('Exit'),
        },
      ],
    });

    if (p.isCancel(action) || action === 'exit') {
      p.outro(pc.dim('Bye! Run `skilz --help` anytime.'));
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
          ? pc.green(`✓ Checked ${totalChecked} installed skill link(s): all healthy.`)
          : allIssues
              .map(
                (i) =>
                  `${i.severity === 'error' ? pc.red('✗') : pc.yellow('!')} [${i.agent}] ${i.skillDirName}: ${i.message}`,
              )
              .join('\n');

      p.note(summary, 'skilz doctor');
    }
  }
}
