import { z } from 'zod';
import { SKILL_ID_REGEX } from './skill.js';

export const PresetSchema = z.object({
  id: z.string().regex(SKILL_ID_REGEX, 'Preset ID must be lowercase kebab-case'),
  name: z.string().min(2).max(80),
  description: z.string().min(10).max(400),
  skills: z
    .array(z.string().regex(SKILL_ID_REGEX, 'Skill reference must be kebab-case'))
    .min(1, 'Preset must contain at least one skill'),
  tags: z.array(z.string().min(1)).optional().default([]),
});

export type Preset = z.infer<typeof PresetSchema>;
