import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { findBashMatch, findReadMatch, parseDenyRules, type DenyRule } from './rules.ts';

// Pi no lee .claude/settings.json: esta extensión aplica su permissions.deny para que haya una sola lista
const PATH_TOOLS = new Set(['read', 'grep', 'find', 'ls']);

function findProjectRoot(cwd: string): string {
  let dir = cwd;
  while (!existsSync(join(dir, '.claude', 'settings.json'))) {
    const parent = dirname(dir);
    if (parent === dir) return cwd;
    dir = parent;
  }
  return dir;
}

function loadRules(root: string): DenyRule[] {
  const settings = JSON.parse(readFileSync(join(root, '.claude', 'settings.json'), 'utf8'));
  return parseDenyRules(settings?.permissions?.deny);
}

export default function (pi: ExtensionAPI) {
  pi.on('tool_call', async (event, ctx) => {
    const input = event.input as Record<string, unknown>;
    const root = findProjectRoot(ctx.cwd);
    let rules: DenyRule[];
    try {
      rules = loadRules(root);
    } catch (error) {
      if (ctx.hasUI) ctx.ui.notify(`deny-guard: no pude leer .claude/settings.json (${String(error)})`, 'warning');
      return undefined;
    }

    let match: DenyRule | undefined;
    if (event.toolName === 'bash' && typeof input.command === 'string') {
      match = findBashMatch(input.command, ctx.cwd, root, rules);
    } else if (PATH_TOOLS.has(event.toolName) && typeof input.path === 'string') {
      match = findReadMatch(input.path, ctx.cwd, root, rules);
    }
    if (!match) return undefined;

    return {
      block: true,
      reason: `Bloqueado por la regla "${match.source}" de .claude/settings.json (permissions.deny). Si de verdad hace falta, pedile al dueño que lo corra él.`,
    };
  });
}
