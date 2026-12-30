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
    console.log('');
    console.log(pc.bold(`Presets (${presets.length})`));
    console.log(pc.dim(`  ${'─'.repeat(72)}`));
    for (const preset of presets) {
      console.log(
        `  ${padVisible(pc.magenta(pc.bold(preset.id)), 20)} ${pc.bold(preset.name)} ${pc.dim(`(${preset.skills.length} skills)`)}`,
      );
      console.log(`  ${' '.repeat(20)} ${preset.description}`);
      console.log(`  ${' '.repeat(20)} ${pc.dim(`includes: ${preset.skills.join(', ')}`)}`);
      console.log('');
    }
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
      const ready = isSkillCached(skill.id) || skill.source.type === 'local';
      const sourceText = ready ? pc.green('offline-ready') : pc.dim('github');
      const usedFor = skill.usedFor ?? skill.description;
      const why = skill.why;

      console.log(
        `  ${padVisible(pc.cyan(pc.bold(skill.id)), 20)} ${padVisible(pc.dim(skill.category), 13)} ${padVisible(formatRiskBadge(skill.risk), 14)} ${sourceText}`,
      );
      console.log(`  ${pc.dim('Use for:')} ${usedFor}`);
      if (why) {
        console.log(`  ${pc.dim('Why:')}     ${pc.green(why)}`);
      }
      console.log('');
    }

    console.log(
      pc.dim('Tip: Run `skilz info <id>` for full details or `skilz add <id>` to install.'),
    );
  }
}
