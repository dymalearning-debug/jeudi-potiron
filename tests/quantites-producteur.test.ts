import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { quantitesParProducteur } from '../src/commandes.ts';
import { ecrirePauses, lireFamilles, lirePauses, utiliserDossier } from '../src/depot.ts';

const copie = mkdtempSync(join(tmpdir(), 'jeudi-potiron-'));

before(() => {
  cpSync(join(import.meta.dirname, '..', 'donnees'), copie, { recursive: true });
  utiliserDossier(copie);
});

after(() => rmSync(copie, { recursive: true }));

test('le 21 janvier, les quantités par producteur suivent le catalogue sans pause', () => {
  const quantites = quantitesParProducteur('2027-01-21');
  assert.deepEqual([...quantites].map(([producteur, produits]) => [producteur, [...produits]]), [
    ['Étienne', [
      ['panier', 54],
      ['pommes-de-terre', 18],
      ['carottes', 12],
      ['potiron', 6],
      ['salade', 12],
    ]],
    ['Mathilde', [
      ['oeufs', 48],
      ['pommes', 12],
      ['jus', 18],
    ]],
  ]);
});

test('le 28 janvier, les quantités excluent Fontanel et Roussel en pause', () => {
  const familles = lireFamilles();
  const nomsEnPause = lirePauses()
    .filter((pause) => pause.lundi === '2027-01-25')
    .map((pause) => familles.find((famille) => famille.id === pause.fam)?.nom)
    .sort();
  assert.deepEqual(nomsEnPause, ['Fontanel', 'Roussel']);

  const quantites = quantitesParProducteur('2027-01-28');
  assert.deepEqual([...quantites].map(([producteur, produits]) => [producteur, [...produits]]), [
    ['Étienne', [
      ['panier', 52],
      ['pommes-de-terre', 18],
      ['carottes', 11],
      ['potiron', 5],
      ['salade', 10],
    ]],
    ['Mathilde', [
      ['oeufs', 46],
      ['pommes', 11],
      ['jus', 18],
    ]],
  ]);
});

test('les produits restent dans le catalogue avec une quantité nulle si toutes les familles sont en pause', () => {
  ecrirePauses(lireFamilles().map((famille) => ({ fam: famille.id, lundi: '2027-01-18' })));

  const quantites = quantitesParProducteur('2027-01-21');
  assert.deepEqual([...quantites].map(([producteur, produits]) => [producteur, [...produits]]), [
    ['Étienne', [
      ['panier', 0],
      ['pommes-de-terre', 0],
      ['carottes', 0],
      ['potiron', 0],
      ['salade', 0],
    ]],
    ['Mathilde', [
      ['oeufs', 0],
      ['pommes', 0],
      ['jus', 0],
    ]],
  ]);
});
