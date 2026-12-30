import pc from 'picocolors';
import {
  findPreset,
  findRegistryEntry,
  isSkillCached,
  loadPresets,
  loadRegistry,
} from '../core/index.js';
import type { RegistryEntry } from '../schemas/index.js';
import { formatRiskBadge, getSkillRole, padVisible, ROLE_META } from './helpers.js';

export function formatSkillCardLines(skill: RegistryEntry): string[] {
  const ready = isSkillCached(skill.id) || skill.source.type === 'local';
  const roleLabel = ROLE_META[getSkillRole(skill)].label;
  const sourceLabel =
    skill.source.type === 'local'
      ? pc.green('bundled (offline-ready)')
      : ready
        ? `${pc.green('cached')} ${pc.dim(`(${skill.source.repo})`)}`
        : pc.dim(`github:${skill.source.repo}`);

  const usedFor = skill.usedFor ?? skill.description;
  const why = skill.why ?? skill.description;

  const lines = [
    `${pc.bold(pc.cyan(skill.name))} ${pc.dim(`(${skill.id})`)}`,
    `${pc.dim('Role:')}      ${roleLabel}   ${pc.dim('Risk:')} ${formatRiskBadge(skill.risk)}   ${pc.dim('License:')} ${skill.license}`,
    `${pc.dim('Source:')}    ${sourceLabel}`,
    '',
    `${pc.bold('What it is used for:')}`,
    `  ${usedFor}`,
    '',
    `${pc.bold('Why you need it:')}`,
    `  ${pc.green(why)}`,
    '',
    `${pc.dim('Tags:')}      ${skill.tags.join(', ')}`,
    `${pc.dim('Install:')}   ${pc.cyan(`skilz add ${skill.id}`)}`,
  ];

  if (skill.homepage) {
    lines.push(`${pc.dim('Upstream:')}  ${pc.underline(skill.homepage)}`);
  }

  return lines;
}

export function runInfoCommand(target: string): void {
  const key = target.trim().toLowerCase();
  const registry = loadRegistry();
  const presets = loadPresets();

  const skill = findRegistryEntry(key, registry);
  if (skill) {
    console.log('');
    for (const line of formatSkillCardLines(skill)) {
      console.log(`  ${line}`);
    }
    console.log('');
    return;
  }

  const preset = findPreset(key, presets);
  if (preset) {
    const byId = new Map(registry.skills.map((s) => [s.id, s]));
    console.log('');
    console.log(`  ${pc.bold(pc.magenta(preset.name))} ${pc.dim(`(preset · ${preset.id})`)}`);
    console.log(`  ${preset.description}`);
    console.log('');
    console.log(`  ${pc.bold(`Included skills (${preset.skills.length}):`)}`);
    console.log(pc.dim(`  ${'─'.repeat(70)}`));
    for (const skillId of preset.skills) {
      const entry = byId.get(skillId);
      if (!entry) continue;
      console.log(
        `  ${padVisible(pc.cyan(entry.id), 20)} ${padVisible(formatRiskBadge(entry.risk), 14)} ${entry.usedFor ?? entry.description}`,
      );
    }
    console.log('');
    console.log(`  ${pc.dim('Install:')} ${pc.cyan(`skilz add ${preset.id}`)}`);
    console.log('');
    return;
  }

  console.error(pc.red(`No skill or preset found with ID "${target}".`));
  console.error(pc.dim('Run `skilz search` to browse available skills and presets.'));
  process.exitCode = 1;
}
