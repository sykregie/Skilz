import pc from 'picocolors';
import { isSkillCached, loadPresets, searchRegistry } from '../core/index.js';
import type { RegistryEntry, SkillRole } from '../schemas/index.js';
import {
  formatRiskBadge,
  getSkillRole,
  padVisible,
  ROLE_META,
  ROLE_ORDER,
  truncateText,
} from './helpers.js';

export interface SearchOptions {
  role?: string;
  category?: string;
}

export function runSearchCommand(query: string, options: SearchOptions = {}): void {
  let results = searchRegistry(query);
  const roleFilter = options.role?.trim().toLowerCase();
  const categoryFilter = options.category?.trim().toLowerCase();

  if (roleFilter) {
    results = results.filter((s) => getSkillRole(s) === roleFilter);
  }
  if (categoryFilter) {
    results = results.filter((s) => s.category === categoryFilter);
  }

  const presets =
    roleFilter || categoryFilter
      ? []
      : loadPresets().filter((preset) => {
          const q = query.trim().toLowerCase();
          if (!q) return true;
          return [preset.id, preset.name, preset.description, ...preset.tags]
            .join(' ')
            .toLowerCase()
            .includes(q);
        });

  if (results.length === 0 && presets.length === 0) {
    console.log(pc.yellow(`No skills or presets matched your filter.`));
    console.log(
      pc.dim(`Available roles: ${ROLE_ORDER.join(', ')} (e.g. \`skilz search --role video-editor\`)`),
    );
    return;
  }

  if (presets.length > 0) {
    console.log('');
    console.log(pc.bold(`Presets (${presets.length})`));
    console.log(pc.dim(`  ${'─'.repeat(74)}`));
    for (const preset of presets) {
      console.log(
        `  ${padVisible(pc.magenta(pc.bold(preset.id)), 18)} ${padVisible(preset.name, 24)} ${pc.dim(`${preset.skills.length} skills`)}`,
      );
    }
    console.log('');
  }

  if (results.length === 0) return;

  // Compact grouped table when showing many skills (> 6) so the terminal never feels chunky
  if (results.length > 6) {
    const grouped = new Map<SkillRole, RegistryEntry[]>();
    for (const skill of results) {
      const role = getSkillRole(skill);
      const list = grouped.get(role) ?? [];
      list.push(skill);
      grouped.set(role, list);
    }

    console.log(pc.bold(`Skills (${results.length})`));
    for (const role of ROLE_ORDER) {
      const list = grouped.get(role);
      if (!list || list.length === 0) continue;

      console.log('');
      console.log(`  ${pc.bold(pc.cyan(ROLE_META[role].label))} ${pc.dim(`(${list.length})`)}`);
      console.log(pc.dim(`  ${'─'.repeat(74)}`));

      for (const skill of list) {
        const ready = isSkillCached(skill.id) || skill.source.type === 'local';
        const tag = ready ? pc.green('●') : pc.dim('○');
        const summary = truncateText(skill.usedFor ?? skill.description, 44);
        console.log(
          `  ${tag} ${padVisible(pc.bold(skill.id), 20)} ${padVisible(formatRiskBadge(skill.risk), 13)} ${pc.dim(summary)}`,
        );
      }
    }

    console.log('');
    console.log(
      pc.dim(
        '● offline-ready  ○ github  ·  Run `skilz info <id>` for full details or `skilz search -r video-editor` to filter.',
      ),
    );
    return;
  }

  // Rich card view when focused (≤ 6 results)
  console.log(pc.bold(`Skills (${results.length})`));
  console.log(
    pc.dim(
      `  ${padVisible('ID', 20)} ${padVisible('ROLE', 15)} ${padVisible('RISK', 14)} SOURCE`,
    ),
  );
  console.log(pc.dim(`  ${'─'.repeat(74)}`));

  for (const skill of results) {
    const ready = isSkillCached(skill.id) || skill.source.type === 'local';
    const sourceText = ready ? pc.green('offline-ready') : pc.dim('github');
    const roleShort = ROLE_META[getSkillRole(skill)].short;
    const usedFor = skill.usedFor ?? skill.description;

    console.log(
      `  ${padVisible(pc.cyan(pc.bold(skill.id)), 20)} ${padVisible(pc.dim(roleShort), 15)} ${padVisible(formatRiskBadge(skill.risk), 14)} ${sourceText}`,
    );
    console.log(`  ${pc.dim('Use for:')} ${usedFor}`);
    if (skill.why) {
      console.log(`  ${pc.dim('Why:')}     ${pc.green(skill.why)}`);
    }
    console.log('');
  }

  console.log(
    pc.dim('Tip: Run `skilz info <id>` for full details or `skilz add <id>` to install.'),
  );
}
