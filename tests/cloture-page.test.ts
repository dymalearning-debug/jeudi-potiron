import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clotureDe, estOuverte } from '../src/calendrier.ts';
import { pageFamille } from '../src/pages.ts';

const JEUDI = '2027-01-14';
const fam = { id: 1, nom: 'Nguyen', telephone: '01 99 00 10 19', habituelle: [] };

function pageA(heure: string): string {
  return pageFamille({
    fam, jeudi: JEUDI, catalogue: [], lignes: [], cloture: clotureDe(JEUDI),
    ouverte: estOuverte(JEUDI, heure), enPause: false, enregistree: false,
  });
}

test('avant la clôture, la page dit jusqu’à quand on peut modifier', () => {
  const page = pageA('2027-01-12T19:59');
  assert.match(page, /À modifier avant le mardi 12\/01\/2027 à 20 h\./);
  assert.doesNotMatch(page, /closes/);
});

test('à 20 h 00 pile, la page dit que les commandes sont closes', () => {
  const page = pageA('2027-01-12T20:00');
  assert.match(page, /Les commandes sont closes pour cette semaine\./);
  assert.doesNotMatch(page, /À modifier avant/);
});
