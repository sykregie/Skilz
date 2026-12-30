import { existsSync, readdirSync } from 'node:fs';
import pc from 'picocolors';
import {
  ensureSkillCached,
  findRegistryEntry,
  getCacheRoot,
  loadRegistry,
} from '../core/index.js';
import type { RegistryEntry } from '../schemas/index.js';

export async function runUpdateCommand(skillId?: string): Promise<void> {
  const registry = loadRegistry();
  let targets: RegistryEntry[] = [];

  if (skillId) {
    const entry = findRegistryEntry(skillId, registry);
    if (!entry) {
      console.error(pc.red(`Skill "${skillId}" not found in registry.`));
      process.exitCode = 1;
      return;
    }
    targets = [entry];
  } else {
    const cacheRoot = getCacheRoot();
    if (!existsSync(cacheRoot)) {
      console.log(pc.dim('Local cache is empty (~/.skilz/cache). Nothing to update.'));
      return;
    }
    const cachedIds = readdirSync(cacheRoot).filter((d) => !d.startsWith('.'));
    targets = cachedIds
      .map((id) => findRegistryEntry(id, registry))
      .filter((e): e is RegistryEntry => Boolean(e));

    if (targets.length === 0) {
      console.log(pc.dim('No cached registry skills found to update.'));
      return;
    }
  }

  console.log(pc.cyan(`Refreshing ${targets.length} cached skill(s)...`));
  let failures = 0;

  for (const entry of targets) {
    try {
      const res = await ensureSkillCached(entry, { force: true });
      console.log(`  ${pc.green('✓')} ${pc.bold(entry.id)} updated ${pc.dim(`(${res.source})`)}`);
    } catch (err) {
      failures++;
      console.error(
        `  ${pc.red('✗')} ${pc.bold(entry.id)}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  if (failures > 0) {
    process.exitCode = 1;
  }
}
