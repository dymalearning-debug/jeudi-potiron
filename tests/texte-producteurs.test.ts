import assert from 'node:assert/strict';
import { test } from 'node:test';
import { texteProducteur } from '../src/texte-producteurs.ts';

test('le message d’Étienne donne ses cinq produits', () => {
  assert.equal(texteProducteur('Étienne', '2027-01-21'), `Bonjour Étienne, voici les quantités pour jeudi :
- Panier de légumes : 54
- Pommes de terre, 2 kg : 18
- Carottes, 1 kg : 12
- Potiron, la part de 1 kg : 6
- Salade : 12
Merci !`);
});
