import pc from 'picocolors';
import { isSkillCached, loadPresets, searchRegistry } from '../core/index.js';
import { formatRiskBadge, padVisible } from './helpers.js';

export function runSearchCommand(query: string): void {
  const results = searchRegistry(query);
  const presets = loadPresets().filter((preset) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [preset.id, preset.name, preset.description, ...preset.tags]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  if (results.length === 0 && presets.length === 0) {
    console.log(pc.yellow(`No skills or presets matched "${query}".`));
    return;
  }

  if (presets.length > 0) {
    console.log(pc.bold(`Presets (${presets.length})`));
    console.log(pc.dim(`  ${padVisible('ID', 20)} ${padVisible('NAME', 20)} SKILLS`));
    console.log(pc.dim(`  ${'─'.repeat(72)}`));
    for (const preset of presets) {
      console.log(
        `  ${padVisible(pc.magenta(preset.id), 20)} ${padVisible(preset.name, 20)} ${pc.dim(preset.skills.join(', '))}`,
      );
      console.log(`  ${' '.repeat(20)} ${pc.dim(preset.description)}`);
    }
    console.log('');
  }

  if (results.length > 0) {
    console.log(pc.bold(`Skills (${results.length})`));
    console.log(
      pc.dim(
        `  ${padVisible('ID', 20)} ${padVisible('CATEGORY', 13)} ${padVisible('RISK', 14)} SOURCE`,
      ),
    );
    console.log(pc.dim(`  ${'─'.repeat(72)}`));
    for (const skill of results) {
      const cached =
        isSkillCached(skill.id) || skill.source.type === 'local'
          ? pc.green('offline-ready')
          : pc.dim('github');
      console.log(
        `  ${padVisible(pc.cyan(skill.id), 20)} ${padVisible(pc.dim(skill.category), 13)} ${padVisible(formatRiskBadge(skill.risk), 14)} ${cached}`,
      );
      console.log(`  ${' '.repeat(20)} ${skill.description}`);
      console.log(`  ${' '.repeat(20)} ${pc.dim(`tags: ${skill.tags.join(', ')}`)}`);
    }
  }
}
