import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { test } from 'node:test';
import type { TestContext } from 'node:test';

const script = join(import.meta.dirname, '..', 'scripts', 'resume-semaine.ts');

function preparerDepot(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), 'resume-semaine-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args: string[]) => execFileSync('git', args, { cwd });
  git('init', '--quiet', '--template=');

  const copilot = process.platform === 'win32'
    ? join(cwd, 'node_modules', '@github', 'copilot', 'npm-loader.js')
    : join(cwd, 'copilot');
  mkdirSync(dirname(copilot), { recursive: true });
  writeFileSync(copilot, `#!/usr/bin/env node
console.log(JSON.stringify({
  args: process.argv.slice(2),
  lancementAutorise: process.env.COPILOT_ALLOW_PROCESS_SPAWN,
  autorisationGlobale: process.env.COPILOT_ALLOW_ALL,
}));
`, { mode: 0o755 });

  return {
    commit(titre: string, ageEnJours: number) {
      const date = new Date(Date.now() - ageEnJours * 86_400_000).toISOString();
      execFileSync('git', [
        '-c', 'user.name=Test', '-c', 'user.email=test@example.test',
        'commit', '--quiet', '--allow-empty', '--no-gpg-sign', '-m', titre, '-m', 'Corps à ne pas transmettre',
      ], { cwd, env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } });
    },
    resumer() {
      return spawnSync(process.execPath, [script], {
        cwd, encoding: 'utf8',
        env: { ...process.env, PATH: `${cwd}${delimiter}${process.env.PATH}`, COPILOT_ALLOW_ALL: 'true' },
      });
    },
  };
}

test('le résumé transmet uniquement les titres récents dans une demande en français, sans outils', (t) => {
  const depot = preparerDepot(t);
  depot.commit('Ancien changement', 8);
  depot.commit('Des œufs & des « paniers » à "partager" %PATH%', 2);
  depot.commit('Un horaire plus pratique', 1);

  const resultat = depot.resumer();
  assert.equal(resultat.status, 0, resultat.stderr);
  const { args, lancementAutorise, autorisationGlobale } = JSON.parse(resultat.stdout);
  const [option, prompt, ...options] = args;
  assert.equal(option, '-p');
  assert.match(prompt, /exactement trois phrases en français, à lire à voix haute à Tiphaine, qui ne code pas/);
  assert.equal(prompt.split('\n\n')[1],
    'Un horaire plus pratique\nDes œufs & des « paniers » à "partager" %PATH%');
  assert.deepEqual(options, [
    '--silent', '--no-custom-instructions', '--available-tools=__resume_sans_outils__',
    '--disable-builtin-mcps', '--deny-tool=shell', '--deny-tool=write', '--max-ai-credits', '30',
  ]);
  assert.equal(lancementAutorise, 'false');
  assert.equal(autorisationGlobale, 'false');
});

test('en l’absence de commit récent, le script affiche un message sans appeler Copilot', (t) => {
  const depot = preparerDepot(t);
  depot.commit('Ancien changement', 8);

  const resultat = depot.resumer();
  assert.equal(resultat.status, 0, resultat.stderr);
  assert.equal(resultat.stdout.trim(), 'Aucun commit au cours des sept derniers jours.');
});
