import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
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
  const deny = settings?.permissions?.deny;
  if (!Array.isArray(deny)) throw new Error('no tiene la lista permissions.deny');
  return parseDenyRules(deny);
}

export default function (pi: ExtensionAPI) {
  pi.on('tool_call', async (event, ctx) => {
    const input = event.input as Record<string, unknown>;
    const isGuarded = event.toolName === 'bash' || PATH_TOOLS.has(event.toolName);
    if (!isGuarded) return undefined;

    const root = findProjectRoot(ctx.cwd);
    let match: DenyRule | undefined;
    try {
      const rules = loadRules(root);
      if (event.toolName === 'bash' && typeof input.command === 'string') {
        match = findBashMatch(input.command, ctx.cwd, root, rules);
      } else if (typeof input.path === 'string') {
        match = findReadMatch(input.path, ctx.cwd, root, rules);
      }
    } catch (error) {
      const settingsPath = join(root, '.claude', 'settings.json');
      if (event.toolName !== 'bash' && typeof input.path === 'string' && resolve(ctx.cwd, input.path) === settingsPath) return undefined;
      // Falla cerrado: un settings.json roto no puede apagar la protección; edit/write siguen libres para arreglarlo
      return {
        block: true,
        reason: `deny-guard no pudo aplicar .claude/settings.json (${error instanceof Error ? error.message : String(error)}). Mientras tanto bloquea bash y las lecturas; arreglá el archivo con edit.`,
      };
    }
    if (!match) return undefined;

    return {
      block: true,
      reason: `Bloqueado por la regla "${match.source}" de .claude/settings.json (permissions.deny). Si de verdad hace falta, pedile al dueño que lo corra él.`,
    };
  });
}
