import { z } from 'zod';
import { SKILL_ID_REGEX } from './skill.js';

export const RiskTierSchema = z.enum(['text-only', 'runs-scripts', 'network']);
export type RiskTier = z.infer<typeof RiskTierSchema>;

export const SkillCategorySchema = z.enum([
  'workflow',
  'engineering',
  'design',
  'frontend',
  'video',
  'content',
  'quality',
  'utility',
]);
export type SkillCategory = z.infer<typeof SkillCategorySchema>;

export const SkillRoleSchema = z.enum([
  'developer',
  'designer',
  'video-editor',
  'writer',
  'qa-security',
]);
export type SkillRole = z.infer<typeof SkillRoleSchema>;

export const UpstreamSourceSchema = z.object({
  type: z.literal('github'),
  repo: z
    .string()
    .regex(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/, 'Repo must be in owner/name format'),
  ref: z.string().min(1, 'Git ref (branch, tag, or commit) is required').default('main'),
  path: z
    .string()
    .refine(
      (p) => !p.startsWith('/') && !p.includes('..'),
      'Subdirectory path must be relative and cannot contain ".."',
    )
    .default('.'),
});

export const LocalSourceSchema = z.object({
  type: z.literal('local'),
  path: z
    .string()
    .min(1)
    .refine(
      (p) => !p.startsWith('/') && !p.includes('..'),
      'Local path must be relative and cannot contain ".."',
    ),
});

export const SkillSourceSchema = z.discriminatedUnion('type', [
  UpstreamSourceSchema,
  LocalSourceSchema,
]);
export type SkillSource = z.infer<typeof SkillSourceSchema>;

export const RegistryEntrySchema = z.object({
  id: z
    .string()
    .regex(SKILL_ID_REGEX, 'Skill ID must be lowercase kebab-case'),
  name: z.string().min(2).max(80),
  description: z.string().min(10).max(500),
  /** Plain-English summary of what this skill is used for */
  usedFor: z.string().min(6).max(240).optional(),
  /** Clear explanation of why a developer benefits from installing this skill */
  why: z.string().min(10).max(320).optional(),
  role: SkillRoleSchema.optional(),
  category: SkillCategorySchema,
  tags: z.array(z.string().min(1).max(32)).min(1),
  license: z.string().min(1),
  risk: RiskTierSchema,
  author: z.string().min(1),
  homepage: z.string().url().optional(),
  source: SkillSourceSchema,
});
export type RegistryEntry = z.infer<typeof RegistryEntrySchema>;

export const RegistrySchema = z
  .object({
    $schema: z.string().optional(),
    version: z.string().regex(/^\d+\.\d+\.\d+$/, 'Version must be semver'),
    updatedAt: z.string().min(1),
    skills: z.array(RegistryEntrySchema).min(1),
  })
  .superRefine((data, ctx) => {
    const seen = new Set<string>();
    for (let i = 0; i < data.skills.length; i++) {
      const skill = data.skills[i];
      if (!skill) continue;
      if (seen.has(skill.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate skill id "${skill.id}" in registry`,
          path: ['skills', i, 'id'],
        });
      }
      seen.add(skill.id);
    }
  });
export type Registry = z.infer<typeof RegistrySchema>;
