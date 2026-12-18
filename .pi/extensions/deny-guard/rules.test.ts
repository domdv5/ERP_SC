import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import denyGuard from './index.ts';
import { findBashMatch, findReadMatch, parseDenyRules } from './rules.ts';

const root = resolve(import.meta.dirname, '..', '..', '..');
const backend = join(root, 'backend');
const rules = parseDenyRules(JSON.parse(readFileSync(join(root, '.claude', 'settings.json'), 'utf8')).permissions.deny);

type Handler = (event: unknown, ctx: unknown) => Promise<{ block: boolean; reason: string } | undefined>;

function loadHandler(): Handler {
  let handler: Handler | undefined;
  denyGuard({ on: (_name: string, registered: Handler) => (handler = registered) } as never);
  if (!handler) throw new Error('deny-guard no registró tool_call');
  return handler;
}

describe('deny-guard con la lista real de .claude/settings.json', () => {
  it('bloquea los comandos irreversibles, también dentro de otros comandos', () => {
    const blocked = [
      'npx prisma migrate reset --force',
      'cd backend && pnpm prisma migrate reset',
      'npx prisma db push --force-reset',
      'git reset --hard HEAD~1',
      'git clean -fd',
      'git checkout -- .',
      'git checkout .',
      'git checkout . 2>&1',
      'git restore .',
      'git stash drop',
      'git stash clear',
      'git push --force origin x',
      'git push -f origin x',
      'git push origin x --force-with-lease',
      'git push origin main',
      'git push origin HEAD:main',
      'gh pr merge 12 --squash',
      'git status && git reset --hard',
      'cd backend && git clean -fd',
      'sleep 1 & git clean -fd',
      '(git clean -fd)',
      'if true; then git clean -fd; fi',
      'FORCE=1 git clean -fd',
      'git -C backend clean -fd',
      'git push origin x \\\n  --force-with-lease',
      'do git clean -fd',
    ];
    for (const command of blocked) assert.ok(findBashMatch(command, root, root, rules), `debió bloquear: ${command}`);
  });

  it('deja pasar los comandos cercanos que no destruyen nada', () => {
    const allowed = [
      'git status',
      'git push -u origin chore/deny-rules',
      'git push origin feature/remaining-fix',
      'git push -u origin feat && gh pr create --base main',
      'git restore backend/src/a.ts',
      'git checkout -- backend/src/a.ts',
      'git checkout main',
      'npx prisma migrate dev',
      'npx prisma generate',
      'cat backend/.env.example',
      'pnpm test 2>&1 | tail -5',
      'git stash',
      'docker compose ps',
      'dotnet --version',
    ];
    for (const command of allowed) assert.equal(findBashMatch(command, root, root, rules)?.source, undefined, `no debió bloquear: ${command}`);
  });

  it('protege los .env por bash desde la raíz y desde backend/', () => {
    for (const command of ['cat backend/.env', 'cat < backend/.env', 'cat <backend/.env', '0<frontend/.env.local cat', 'export $(xargs <backend/.env)', 'head -5 ./frontend/.env.local']) {
      assert.ok(findBashMatch(command, root, root, rules), `debió bloquear: ${command}`);
    }
    for (const command of ['cat .env', 'head ./.env', 'cat ../frontend/.env.local']) {
      assert.ok(findBashMatch(command, backend, root, rules), `debió bloquear desde backend: ${command}`);
    }
    assert.equal(findBashMatch('cat .env.example', backend, root, rules), undefined);
  });

  it('protege los .env por read desde la raíz y desde backend/', () => {
    // La barra invertida solo separa carpetas en Windows; en Linux es parte del nombre
    const windowsOnly = process.platform === 'win32' ? ['backend\\.env'] : [];
    for (const path of ['backend/.env', './backend/.env', ...windowsOnly, 'frontend/.env.local', join(root, 'frontend/.env')]) {
      assert.ok(findReadMatch(path, root, root, rules), `debió bloquear: ${path}`);
    }
    for (const path of ['.env', '../frontend/.env']) assert.ok(findReadMatch(path, backend, root, rules), `debió bloquear desde backend: ${path}`);
    for (const path of ['backend/.env.example', 'backend/src/main.ts', 'frontend/.envrc']) {
      assert.equal(findReadMatch(path, root, root, rules), undefined, `no debió bloquear: ${path}`);
    }
  });

  it('una regla Read con comodín no rompe la revisión de bash', () => {
    const withGlob = parseDenyRules(['Read(/secrets/**)']);
    assert.doesNotThrow(() => findBashMatch('pnpm test', root, root, withGlob));
  });

  it('una regla nueva que empieza como palabra de shell (do, if) sigue funcionando', () => {
    const custom = parseDenyRules(['Bash(docker compose down*)', 'Bash(ifconfig*)']);
    assert.ok(findBashMatch('docker compose down -v', root, root, custom));
    assert.ok(findBashMatch('ifconfig eth0 down', root, root, custom));
  });
});

describe('deny-guard como extensión', () => {
  it('bloquea con el motivo de la regla y deja pasar edit', async () => {
    const handler = loadHandler();
    const ctx = { cwd: root, hasUI: false };
    const result = await handler({ toolName: 'bash', input: { command: 'git stash drop stash@{99}' } }, ctx);
    assert.equal(result?.block, true);
    assert.match(result?.reason ?? '', /Bash\(git stash drop\*\)/);
    assert.equal(await handler({ toolName: 'edit', input: { path: 'backend/.env' } }, ctx), undefined);
  });

  it('falla cerrado si settings.json está roto, pero deja edit para arreglarlo', async () => {
    const project = mkdtempSync(join(tmpdir(), 'deny-guard-'));
    mkdirSync(join(project, '.claude'));
    writeFileSync(join(project, '.claude', 'settings.json'), '{ "permissions": { "deny": [ "Bash(git clean*)", ] } }');
    const handler = loadHandler();
    const ctx = { cwd: project, hasUI: false };
    for (const event of [
      { toolName: 'bash', input: { command: 'git status' } },
      { toolName: 'read', input: { path: 'README.md' } },
    ]) {
      const result = await handler(event, ctx);
      assert.equal(result?.block, true, `debió bloquear ${event.toolName}`);
      assert.match(result?.reason ?? '', /no pudo aplicar \.claude\/settings\.json/);
    }
    assert.equal(await handler({ toolName: 'edit', input: { path: '.claude/settings.json' } }, ctx), undefined);
    assert.equal(await handler({ toolName: 'read', input: { path: '.claude/settings.json' } }, ctx), undefined);
  });

  it('falla cerrado si settings.json no tiene permissions.deny', async () => {
    const project = mkdtempSync(join(tmpdir(), 'deny-guard-'));
    mkdirSync(join(project, '.claude'));
    writeFileSync(join(project, '.claude', 'settings.json'), '{ "hooks": {} }');
    const handler = loadHandler();
    for (const event of [
      { toolName: 'bash', input: { command: 'git status' } },
      { toolName: 'read', input: { path: 'README.md' } },
    ]) {
      assert.equal((await handler(event, { cwd: project, hasUI: false }))?.block, true, `debió bloquear ${event.toolName}`);
    }
  });
});
