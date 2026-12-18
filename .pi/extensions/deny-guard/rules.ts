import { relative, resolve } from 'node:path';

export type DenyRule = { tool: 'Bash' | 'Read'; pattern: string; source: string };

const RULE_SHAPE = /^(Bash|Read)\((.+)\)$/;

export function parseDenyRules(entries: unknown): DenyRule[] {
  if (!Array.isArray(entries)) return [];
  return entries.flatMap((entry) => {
    if (typeof entry !== 'string') return [];
    const match = RULE_SHAPE.exec(entry.trim());
    if (!match) return [];
    return [{ tool: match[1] as DenyRule['tool'], pattern: match[2], source: entry }];
  });
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function globToRegex(glob: string): RegExp {
  return new RegExp(`^${glob.split('*').map(escapeRegex).join('[\\s\\S]*')}$`);
}

const REDIRECTION = /\s*\d*[<>]>?&?\s*[^\s;|&()]+/g;
const SEGMENT_PREFIX = /^(?:(?:then|do|else|if|while|until)(?:\s+|$)|[!({]\s*|\w+=\S*\s+)+/;

function normalizeSegment(segment: string): string {
  return segment
    .trim()
    .replace(SEGMENT_PREFIX, '')
    .replace(/[)}\s]+$/, '')
    .replace(/^git\s+-C\s+\S+\s+/, 'git ');
}

// Cada tramo de `a && b; c | d` se revisa solo, como en Claude Code: `cd x && git clean` no se escapa y `gh pr create --base main` no se bloquea
function splitCommand(command: string): string[] {
  return command
    .replace(/\\\r?\n/g, ' ')
    .replace(REDIRECTION, '')
    .split(/&&|\|\||[;|&\n]/)
    .map(normalizeSegment)
    .filter((segment) => segment.length > 0);
}

function toProjectPath(rulePath: string): string {
  return rulePath.replace(/^\.?\//, '');
}

function mentionsPath(command: string, projectPath: string): boolean {
  const pathPattern = projectPath.split('/').map(escapeRegex).join('[\\\\/]');
  return new RegExp(`(^|[\\s'"=/\\\\<>])${pathPattern}(?![\\w.-])`, 'i').test(command);
}

// La regla es relativa a la raíz del proyecto; el comando, a la carpeta donde corre
function pathFromCwd(rulePath: string, cwd: string, root: string): string {
  return relative(cwd, resolve(root, toProjectPath(rulePath))).replace(/\\/g, '/');
}

export function findBashMatch(command: string, cwd: string, root: string, rules: DenyRule[]): DenyRule | undefined {
  const segments = splitCommand(command);
  return rules.find((rule) =>
    rule.tool === 'Bash'
      ? segments.some((segment) => globToRegex(rule.pattern).test(segment))
      : mentionsPath(command, toProjectPath(rule.pattern)) || mentionsPath(command, pathFromCwd(rule.pattern, cwd, root)),
  );
}

export function findReadMatch(path: string, cwd: string, root: string, rules: DenyRule[]): DenyRule | undefined {
  const target = resolve(cwd, path.replace(/^@/, ''));
  return rules.find((rule) => {
    if (rule.tool !== 'Read') return false;
    return relative(resolve(root, toProjectPath(rule.pattern)), target) === '';
  });
}
