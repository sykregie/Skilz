import pc from 'picocolors';
import {
  AGENTS,
  ALL_AGENT_IDS,
  detectInstalledAgents,
  ensureSkillCached,
  getAgentSkillPath,
  linkSkill,
  createEmptyLockfile,
  readLockfile,
  recordInstalledSkill,
  writeLockfile,
} from '../core/index.js';
import {
  AgentIdSchema,
  type AgentId,
  type LinkMethod,
  type RegistryEntry,
  type RiskTier,
  type Scope,
  type SkillRole,
} from '../schemas/index.js';

export const ROLE_ORDER: SkillRole[] = [
  'developer',
  'designer',
  'video-editor',
  'writer',
  'qa-security',
];

export const ROLE_META: Record<SkillRole, { label: string; short: string; tagline: string }> = {
  developer: {
    label: 'Developer',
    short: 'Developer',
    tagline: 'Coding, planning, debugging, APIs, MCP, git',
  },
  designer: {
    label: 'Designer & Frontend',
    short: 'Designer',
    tagline: 'UI craft, typography, taste, motion',
  },
  'video-editor': {
    label: 'Video Editor & AI Media',
    short: 'Video Editor',
    tagline: 'Remotion, FFmpeg, Manim, ComfyUI, free AI video',
  },
  writer: {
    label: 'Writer & Content',
    short: 'Writer',
    tagline: 'Humanized copy, READMEs, technical specs & RFCs',
  },
  'qa-security': {
    label: 'QA, Testing & Security',
    short: 'QA & Security',
    tagline: 'PR review, unit/E2E tests, AppSec audits',
  },
};

export function getSkillRole(entry: RegistryEntry): SkillRole {
  if (entry.role) return entry.role;
  switch (entry.category) {
    case 'design':
    case 'frontend':
      return 'designer';
    case 'video':
      return 'video-editor';
    case 'content':
      return 'writer';
    case 'quality':
      return 'qa-security';
    default:
      return 'developer';
  }
}

export function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

// eslint-disable-next-line no-control-regex
const ANSI_REGEX = /\u001b\[[0-9;]*m/g;

export function stripAnsi(text: string): string {
  return text.replace(ANSI_REGEX, '');
}

/**
 * Pads a string (which may contain ANSI color codes) to a fixed visible column width.
 */
export function padVisible(text: string, width: number): string {
  const visibleLen = stripAnsi(text).length;
  if (visibleLen >= width) return text;
  return text + ' '.repeat(width - visibleLen);
}

export function formatRiskBadge(risk: RiskTier): string {
  switch (risk) {
    case 'text-only':
      return pc.green('text-only');
    case 'runs-scripts':
      return pc.yellow('runs-scripts');
    case 'network':
      return pc.red('network');
  }
}

export function parseAgentFlags(rawAgents?: string[] | string): AgentId[] | null {
  if (!rawAgents) return null;
  const list = Array.isArray(rawAgents) ? rawAgents : [rawAgents];
  const expanded = list
    .flatMap((item) => item.split(','))
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  if (expanded.length === 0) return null;

  const validated: AgentId[] = [];
  for (const item of expanded) {
    if (item === 'all') {
      return [...ALL_AGENT_IDS];
    }
    const parsed = AgentIdSchema.safeParse(item);
    if (!parsed.success) {
      throw new Error(
        `Unknown agent "${item}". Supported agents: ${ALL_AGENT_IDS.join(', ')} (or "all")`,
      );
    }
    validated.push(parsed.data);
  }
  return Array.from(new Set(validated));
}

export function resolveDefaultAgents(scope: Scope, cwd = process.cwd()): AgentId[] {
  const detected = detectInstalledAgents(scope, { cwd });
  if (detected.length > 0) return detected;
  return ['antigravity', 'claude-code'];
}

export interface InstallBatchResult {
  installed: Array<{
    entry: RegistryEntry;
    agents: AgentId[];
    linkMethod: LinkMethod;
    cacheSource: 'cache-hit' | 'local-copy' | 'fetched';
  }>;
  failed: Array<{
    entry: RegistryEntry;
    error: string;
  }>;
}

export async function installSkillsBatch(
  entries: RegistryEntry[],
  agents: AgentId[],
  scope: Scope,
  options?: {
    cwd?: string;
    offline?: boolean;
    force?: boolean;
    onProgress?: (msg: string) => void;
  },
): Promise<InstallBatchResult> {
  const cwd = options?.cwd ?? process.cwd();
  const installed: InstallBatchResult['installed'] = [];
  const failed: InstallBatchResult['failed'] = [];

  let lockfile = scope === 'workspace' ? (readLockfile(cwd) ?? createEmptyLockfile(agents)) : null;

  for (const entry of entries) {
    try {
      options?.onProgress?.(`Preparing ${entry.id}...`);
      const cached = await ensureSkillCached(entry, {
        offline: options?.offline,
        force: options?.force,
      });

      let lastMethod: LinkMethod = 'symlink';
      for (const agentId of agents) {
        const targetPath = getAgentSkillPath(agentId, entry.id, scope, { cwd });
        const linkRes = linkSkill(cached.cachePath, targetPath);
        lastMethod = linkRes.method;
      }

      if (lockfile) {
        lockfile = recordInstalledSkill(lockfile, entry, agents, lastMethod);
      }

      installed.push({
        entry,
        agents,
        linkMethod: lastMethod,
        cacheSource: cached.source,
      });
    } catch (err) {
      failed.push({
        entry,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  if (lockfile && installed.length > 0) {
    writeLockfile(lockfile, cwd);
  }

  return { installed, failed };
}

export function formatAgentList(agents: AgentId[]): string {
  return agents.map((a) => AGENTS[a].label).join(', ');
}
