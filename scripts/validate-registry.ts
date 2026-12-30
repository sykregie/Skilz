import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import pc from 'picocolors';
import { parseSkillMarkdown } from '../src/core/frontmatter.js';
import { PresetSchema, RegistrySchema, SKILL_ID_REGEX } from '../src/schemas/index.js';

const ROOT = resolve(import.meta.dirname, '..');

interface SecurityFlag {
  file: string;
  line: number;
  rule: string;
  snippet: string;
}

const SUSPICIOUS_PATTERNS: Array<{ rule: string; regex: RegExp }> = [
  { rule: 'pipe-to-shell (curl|sh)', regex: /\bcurl\b[^\n|]*\|\s*(?:ba)?sh\b/i },
  { rule: 'pipe-to-shell (wget|sh)', regex: /\bwget\b[^\n|]*\|\s*(?:ba)?sh\b/i },
  { rule: 'destructive-rm-rf', regex: /\brm\s+-[a-zA-Z]*r[a-zA-Z]*f[a-zA-Z]*\b|\brm\s+-[a-zA-Z]*f[a-zA-Z]*r[a-zA-Z]*\b/ },
  { rule: 'dynamic-eval', regex: /\beval\s*\(|\beval\s+"?\$/ },
  {
    rule: 'possible-env-exfiltration',
    regex: /(?:process\.env|\$(?:AWS|OPENAI|ANTHROPIC|GITHUB|GEMINI|API)_[A-Z0-9_]+).*(?:curl|wget|fetch|http)/i,
  },
];

function walkFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry.startsWith('.')) continue;
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (stat.isFile()) {
      results.push(full);
    }
  }
  return results;
}

function scanForSuspiciousPatterns(skillsDir: string): SecurityFlag[] {
  const flags: SecurityFlag[] = [];
  if (!existsSync(skillsDir)) return flags;

  for (const file of walkFiles(skillsDir)) {
    const rel = relative(ROOT, file);
    const lines = readFileSync(file, 'utf-8').split(/\r?\n/);
    lines.forEach((line, idx) => {
      for (const { rule, regex } of SUSPICIOUS_PATTERNS) {
        if (regex.test(line)) {
          flags.push({
            file: rel,
            line: idx + 1,
            rule,
            snippet: line.trim().slice(0, 100),
          });
        }
      }
    });
  }

  return flags;
}

function main(): void {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. Validate registry/registry.json
  const registryPath = join(ROOT, 'registry', 'registry.json');
  const rawRegistry = JSON.parse(readFileSync(registryPath, 'utf-8'));
  const regResult = RegistrySchema.safeParse(rawRegistry);

  if (!regResult.success) {
    for (const issue of regResult.error.issues) {
      errors.push(`registry/registry.json [${issue.path.join('.')}]: ${issue.message}`);
    }
  }

  const registry = regResult.success ? regResult.data : null;
  const skillIds = new Set(registry?.skills.map((s) => s.id) ?? []);

  // Verify every local source path in registry exists
  if (registry) {
    for (const skill of registry.skills) {
      if (skill.source.type === 'local') {
        const localDir = resolve(ROOT, skill.source.path);
        if (!existsSync(join(localDir, 'SKILL.md'))) {
          errors.push(
            `registry/registry.json: local skill "${skill.id}" missing ${skill.source.path}/SKILL.md`,
          );
        }
      }
    }
  }

  // 2. Validate presets/*.json
  const presetsDir = join(ROOT, 'presets');
  const seenPresets = new Set<string>();
  if (existsSync(presetsDir)) {
    for (const file of readdirSync(presetsDir).filter((f) => f.endsWith('.json'))) {
      const fullPath = join(presetsDir, file);
      const raw = JSON.parse(readFileSync(fullPath, 'utf-8'));
      const parsed = PresetSchema.safeParse(raw);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          errors.push(`presets/${file} [${issue.path.join('.')}]: ${issue.message}`);
        }
        continue;
      }

      if (seenPresets.has(parsed.data.id)) {
        errors.push(`presets/${file}: duplicate preset id "${parsed.data.id}"`);
      }
      seenPresets.add(parsed.data.id);

      for (const refSkill of parsed.data.skills) {
        if (!skillIds.has(refSkill)) {
          errors.push(`presets/${file}: references unknown skill "${refSkill}"`);
        }
      }
    }
  }

  // 3. Validate local skills/*/SKILL.md
  const skillsDir = join(ROOT, 'skills');
  if (existsSync(skillsDir)) {
    for (const folder of readdirSync(skillsDir)) {
      if (folder.startsWith('.')) continue;
      const folderPath = join(skillsDir, folder);
      if (!statSync(folderPath).isDirectory()) continue;

      if (!SKILL_ID_REGEX.test(folder)) {
        errors.push(`skills/${folder}: folder name must be lowercase kebab-case`);
      }

      const skillFile = join(folderPath, 'SKILL.md');
      if (!existsSync(skillFile)) {
        errors.push(`skills/${folder}: missing required SKILL.md`);
        continue;
      }

      const parsed = parseSkillMarkdown(readFileSync(skillFile, 'utf-8'), `skills/${folder}/SKILL.md`);
      if (!parsed.valid) {
        errors.push(...parsed.errors);
      } else if (parsed.data!.name !== folder) {
        errors.push(
          `skills/${folder}/SKILL.md: frontmatter name "${parsed.data!.name}" must match folder name "${folder}"`,
        );
      }

      if (!skillIds.has(folder)) {
        warnings.push(`skills/${folder}: local skill is not yet indexed in registry/registry.json`);
      }
    }
  }

  // 4. Security scan for suspicious shell/exfiltration patterns
  const flags = scanForSuspiciousPatterns(skillsDir);
  for (const flag of flags) {
    warnings.push(
      `SECURITY REVIEW [${flag.rule}] ${flag.file}:${flag.line} -> ${flag.snippet}`,
    );
  }

  console.log(pc.bold('skilz registry & security validation'));
  console.log(
    pc.dim(
      `Checked ${registry?.skills.length ?? 0} registry entries, ${seenPresets.size} presets, and local skills/.`,
    ),
  );

  for (const warn of warnings) {
    console.log(`  ${pc.yellow('!')} ${warn}`);
  }
  for (const err of errors) {
    console.error(`  ${pc.red('✗')} ${err}`);
  }

  if (errors.length > 0) {
    console.error(pc.red(`\nValidation failed with ${errors.length} error(s).`));
    process.exit(1);
  }

  console.log(pc.green('\n✓ Registry, presets, and local skills passed validation.'));
}

main();
