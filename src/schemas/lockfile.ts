import { z } from 'zod';
import { SKILL_ID_REGEX } from './skill.js';
import { RiskTierSchema } from './registry.js';

export const AgentIdSchema = z.enum([
  'antigravity',
  'claude-code',
  'cursor',
  'gemini-cli',
  'opencode',
]);
export type AgentId = z.infer<typeof AgentIdSchema>;

export const ScopeSchema = z.enum(['workspace', 'global']);
export type Scope = z.infer<typeof ScopeSchema>;

export const LinkMethodSchema = z.enum(['symlink', 'junction', 'copy']);
export type LinkMethod = z.infer<typeof LinkMethodSchema>;

export const LockfileSkillSchema = z.object({
  id: z.string().regex(SKILL_ID_REGEX),
  sourceType: z.enum(['github', 'local']),
  repo: z.string().optional(),
  ref: z.string().optional(),
  path: z.string(),
  risk: RiskTierSchema,
  installedAt: z.string().datetime(),
  agents: z.array(AgentIdSchema).min(1),
  linkMethod: LinkMethodSchema,
});
export type LockfileSkill = z.infer<typeof LockfileSkillSchema>;

export const LockfileSchema = z.object({
  version: z.literal(1),
  updatedAt: z.string().datetime(),
  agents: z.array(AgentIdSchema),
  skills: z.record(z.string(), LockfileSkillSchema),
});
export type Lockfile = z.infer<typeof LockfileSchema>;
