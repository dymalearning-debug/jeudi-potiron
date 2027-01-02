import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { test } from 'node:test';

const script = join(import.meta.dirname, '..', 'scripts', 'chiffres.ts');

test('les chiffres du 14 janvier excluent les pauses et la participation', () => {
  const resultat = spawnSync(process.execPath, [script, '2027-01-14'], { encoding: 'utf8' });
  assert.equal(resultat.status, 0, resultat.stderr);
  assert.deepEqual(resultat.stdout.trim().split(/\r?\n/), [
    'Commandes : 57',
    'Total des produits : 1 055,80 €',
    'Panier de légumes : 50',
    'Pommes de terre, 2 kg : 17',
    'Carottes, 1 kg : 12',
    'Potiron, la part de 1 kg : 5',
    'Salade : 10',
    'Œufs, boîte de 6 : 47',
    'Pommes, 2 kg : 12',
    'Jus de pomme, 1 L : 17',
  ]);
});

test('les chiffres du 28 janvier excluent Fontanel et Roussel en pause', () => {
  const resultat = spawnSync(process.execPath, [script, '2027-01-28'], { encoding: 'utf8' });
  assert.equal(resultat.status, 0, resultat.stderr);
  assert.deepEqual(resultat.stdout.trim().split(/\r?\n/), [
    'Commandes : 58',
    'Total des produits : 1 081,60 €',
    'Panier de légumes : 52',
    'Pommes de terre, 2 kg : 18',
    'Carottes, 1 kg : 11',
    'Potiron, la part de 1 kg : 5',
    'Salade : 10',
    'Œufs, boîte de 6 : 46',
    'Pommes, 2 kg : 11',
    'Jus de pomme, 1 L : 18',
  ]);
});

test('le script refuse une date absente, impossible ou qui ne tombe pas un jeudi', () => {
  for (const dates of [[], ['2027-06-31'], ['2027-01-13']]) {
    const resultat = spawnSync(process.execPath, [script, ...dates], { encoding: 'utf8' });
    assert.equal(resultat.status, 1);
    assert.match(resultat.stderr, /Indiquez un jeudi au format AAAA-MM-JJ/);
    assert.equal(resultat.stdout, '');
  }
});
