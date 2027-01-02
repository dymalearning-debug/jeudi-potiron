import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pageEmargement } from '../src/pages.ts';

test('la feuille porte la date, la famille et sa commande', () => {
  const html = pageEmargement({
    jeudi: '2027-01-21',
    familles: [{ id: 1, nom: 'Nguyen', telephone: '01 99 00 00 00', habituelle: [] }],
    catalogue: [{ id: 'jus', nom: 'Jus de pomme, 1 L', producteur: 'Mathilde', prix: 350 }],
    commandes: [{ fam: 1, jeudi: '2027-01-21', lignes: [{ produit: 'jus', quantite: 3 }] }],
  });
  assert.match(html, /Émargement du 21\/01\/2027/);
  assert.match(html, /Nguyen/);
  assert.match(html, /3 × Jus de pomme, 1 L/);
});
