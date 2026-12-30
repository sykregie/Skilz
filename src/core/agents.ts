import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import type { AgentId, Scope } from '../schemas/index.js';

export interface AgentDefinition {
  id: AgentId;
  label: string;
  workspaceDir: string;
  globalDir: string;
  /** Parent config dirs used to auto-detect whether the user uses this agent */
  detectWorkspacePaths: string[];
  detectGlobalPaths: string[];
}

export const AGENTS: Record<AgentId, AgentDefinition> = {
  antigravity: {
    id: 'antigravity',
    label: 'Google Antigravity',
    workspaceDir: '.agents/skills',
    globalDir: '.gemini/config/skills',
    detectWorkspacePaths: ['.agents', '.agent'],
    detectGlobalPaths: ['.gemini/config', '.gemini/antigravity'],
  },
  'claude-code': {
    id: 'claude-code',
    label: 'Claude Code',
    workspaceDir: '.claude/skills',
    globalDir: '.claude/skills',
    detectWorkspacePaths: ['.claude'],
    detectGlobalPaths: ['.claude'],
  },
  cursor: {
    id: 'cursor',
    label: 'Cursor',
    workspaceDir: '.cursor/skills',
    globalDir: '.cursor/skills',
    detectWorkspacePaths: ['.cursor'],
    detectGlobalPaths: ['.cursor'],
  },
  'gemini-cli': {
    id: 'gemini-cli',
    label: 'Gemini CLI',
    workspaceDir: '.gemini/skills',
    globalDir: '.gemini/skills',
    detectWorkspacePaths: ['.gemini'],
    detectGlobalPaths: ['.gemini'],
  },
  opencode: {
    id: 'opencode',
    label: 'OpenCode',
    workspaceDir: '.opencode/skills',
    globalDir: '.config/opencode/skills',
    detectWorkspacePaths: ['.opencode'],
    detectGlobalPaths: ['.config/opencode', '.opencode'],
  },
};

export const ALL_AGENT_IDS: AgentId[] = Object.keys(AGENTS) as AgentId[];

export function getAgentSkillsRoot(
  agentId: AgentId,
  scope: Scope,
  options?: { cwd?: string; home?: string },
): string {
  const agent = AGENTS[agentId];
  const base =
    scope === 'workspace'
      ? resolve(options?.cwd ?? process.cwd())
      : resolve(options?.home ?? homedir());
  const rel = scope === 'workspace' ? agent.workspaceDir : agent.globalDir;
  return join(base, ...rel.split('/'));
}

export function getAgentSkillPath(
  agentId: AgentId,
  skillId: string,
  scope: Scope,
  options?: { cwd?: string; home?: string },
): string {
  if (!skillId || skillId === '.' || skillId === '..' || /[\\/]/.test(skillId)) {
    throw new Error(`Invalid skill directory name "${skillId}"`);
  }
  const root = getAgentSkillsRoot(agentId, scope, options);
  const fullPath = resolve(root, skillId);
  if (!fullPath.startsWith(root + sep)) {
    throw new Error(`Refusing to resolve skill path outside ${root}`);
  }
  return fullPath;
}

/**
 * Auto-detects agents whose configuration directories already exist in the workspace or home directory.
 */
export function detectInstalledAgents(
  scope: Scope,
  options?: { cwd?: string; home?: string },
): AgentId[] {
  const cwd = resolve(options?.cwd ?? process.cwd());
  const home = resolve(options?.home ?? homedir());
  const detected: AgentId[] = [];

  for (const agentId of ALL_AGENT_IDS) {
    const def = AGENTS[agentId];
    const checkWorkspace = def.detectWorkspacePaths.some((p) =>
      existsSync(join(cwd, ...p.split('/'))),
    );
    const checkGlobal = def.detectGlobalPaths.some((p) =>
      existsSync(join(home, ...p.split('/'))),
    );
    const skillsDirExists = existsSync(
      dirname(getAgentSkillPath(agentId, '_probe', scope, { cwd, home })),
    );

    if (
      skillsDirExists ||
      (scope === 'workspace' ? checkWorkspace || checkGlobal : checkGlobal)
    ) {
      detected.push(agentId);
    }
  }

  return detected;
}
