import { z } from 'zod';

export const SKILL_ID_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const SkillFrontmatterSchema = z
  .object({
    name: z
      .string()
      .min(2, 'Skill name must be at least 2 characters')
      .max(64, 'Skill name must be at most 64 characters')
      .regex(
        SKILL_ID_REGEX,
        'Skill name must be lowercase kebab-case (a-z, 0-9, hyphens)',
      ),
    description: z
      .string()
      .min(10, 'Skill description must be at least 10 characters')
      .max(1024, 'Skill description must be at most 1024 characters'),
    license: z.string().min(1).optional(),
    compatibility: z.string().min(1).optional(),
    metadata: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
    'allowed-tools': z.union([z.string(), z.array(z.string())]).optional(),
  })
  .passthrough();

export type SkillFrontmatter = z.infer<typeof SkillFrontmatterSchema>;
