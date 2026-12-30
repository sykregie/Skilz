import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import matter from 'gray-matter';
import { SkillFrontmatterSchema, type SkillFrontmatter } from '../schemas/index.js';

export interface ParsedSkill {
  frontmatter: SkillFrontmatter;
  body: string;
  filePath: string;
}

export interface FrontmatterValidationResult {
  valid: boolean;
  data?: SkillFrontmatter;
  body?: string;
  errors: string[];
}

export function parseSkillMarkdown(
  content: string,
  filePath = 'SKILL.md',
): FrontmatterValidationResult {
  try {
    const parsed = matter(content);
    const result = SkillFrontmatterSchema.safeParse(parsed.data);
    if (!result.success) {
      return {
        valid: false,
        errors: result.error.issues.map(
          (i) => `${filePath}: ${i.path.join('.') || 'frontmatter'} — ${i.message}`,
        ),
      };
    }
    return {
      valid: true,
      data: result.data,
      body: parsed.content.trim(),
      errors: [],
    };
  } catch (err) {
    return {
      valid: false,
      errors: [
        `${filePath}: failed to parse YAML frontmatter — ${err instanceof Error ? err.message : String(err)}`,
      ],
    };
  }
}

export function readSkillFromDir(skillDir: string): FrontmatterValidationResult {
  const skillFile = join(skillDir, 'SKILL.md');
  if (!existsSync(skillFile)) {
    return {
      valid: false,
      errors: [`Missing SKILL.md in ${skillDir}`],
    };
  }
  const content = readFileSync(skillFile, 'utf-8');
  return parseSkillMarkdown(content, skillFile);
}
