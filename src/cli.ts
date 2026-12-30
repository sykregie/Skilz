import { Command } from 'commander';
import pc from 'picocolors';
import { loadPackageVersion } from './core/index.js';
import {
  runAddCommand,
  runCreateCommand,
  runDoctorCommand,
  runInfoCommand,
  runInitCommand,
  runListCommand,
  runRemoveCommand,
  runSearchCommand,
  runSyncCommand,
  runUpdateCommand,
} from './commands/index.js';

const program = new Command();

program
  .name('skilz')
  .description('Offline-first CLI package manager and curated hub for AI coding agent skills')
  .version(loadPackageVersion());

// Default command: `skilz` launches the interactive TUI
program
  .option('--offline', 'Use only locally cached skills without network access')
  .action(async (opts: { offline?: boolean }) => {
    await runInitCommand({ offline: opts.offline });
  });

program
  .command('init')
  .description('Launch the interactive TUI to pick scope, agents, and skills')
  .option('--offline', 'Use only locally cached skills without network access')
  .action(async (opts: { offline?: boolean }) => {
    await runInitCommand({ offline: opts.offline });
  });

program
  .command('add <targets...>')
  .description('Install one or more skills or presets non-interactively')
  .option('-a, --agent <agents...>', 'Target agents (antigravity, claude-code, cursor, gemini-cli, opencode, all)')
  .option('-g, --global', 'Install into global home directories instead of current workspace')
  .option('--offline', 'Install only from local cache or bundled community skills')
  .action(async (targets: string[], opts: { agent?: string[]; global?: boolean; offline?: boolean }) => {
    await runAddCommand(targets, opts);
  });

program
  .command('remove [skills...]')
  .alias('rm')
  .description('Remove installed skill links from target agent folders (preserves local cache)')
  .option('-a, --agent <agents...>', 'Limit removal to specific agents')
  .option('-g, --global', 'Remove from global home directories')
  .action(async (skills: string[], opts: { agent?: string[]; global?: boolean }) => {
    await runRemoveCommand(skills, opts);
  });

program
  .command('list')
  .alias('ls')
  .description('List installed skills, target agents, cache status, and risk tiers')
  .option('-g, --global', 'List globally installed skills')
  .option('--json', 'Output results as JSON')
  .action((opts: { global?: boolean; json?: boolean }) => {
    runListCommand(opts);
  });

program
  .command('search [query]')
  .description('Search the curated registry by name, tag, role, category, or description')
  .option('-r, --role <role>', 'Filter by role (developer, designer, video-editor, writer, qa-security)')
  .option('-c, --category <category>', 'Filter by category (workflow, engineering, frontend, design, video, content, quality, utility)')
  .action((query = '', opts: { role?: string; category?: string }) => {
    runSearchCommand(query, opts);
  });

program
  .command('info <skill-or-preset>')
  .description('Show what a skill or preset is used for, why you need it, and how to install it')
  .action((target: string) => {
    runInfoCommand(target);
  });

program
  .command('sync')
  .description('Restore all workspace skills recorded in skilz.lock.json')
  .option('--offline', 'Restore only from local cache without network access')
  .action(async (opts: { offline?: boolean }) => {
    await runSyncCommand(opts);
  });

program
  .command('update [skill]')
  .description('Refresh cached upstream skills from GitHub')
  .action(async (skill?: string) => {
    await runUpdateCommand(skill);
  });

program
  .command('doctor')
  .description('Audit installed skills for broken symlinks, invalid frontmatter, or name conflicts')
  .option('-g, --global', 'Audit globally installed skills')
  .option('--json', 'Output results as JSON')
  .action((opts: { global?: boolean; json?: boolean }) => {
    runDoctorCommand(opts);
  });

program
  .command('create <skill-name>')
  .description('Scaffold a new community skill folder ready for a GitHub PR')
  .option('--with-references', 'Include a references/ directory with a starter guide')
  .option('--with-scripts', 'Include a scripts/ directory with a starter shell script')
  .option('--dir <path>', 'Parent directory where the skill folder should be created')
  .action(
    (
      skillName: string,
      opts: { withReferences?: boolean; withScripts?: boolean; dir?: string },
    ) => {
      runCreateCommand(skillName, opts);
    },
  );

program.parseAsync(process.argv).catch((err: unknown) => {
  console.error(pc.red(`Error: ${err instanceof Error ? err.message : String(err)}`));
  process.exit(1);
});
