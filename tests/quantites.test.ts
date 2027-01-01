import assert from 'node:assert/strict';
import { once } from 'node:events';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { lireCommandes, utiliserDossier } from '../src/depot.ts';
import { creerServeur } from '../src/serveur.ts';

const copie = mkdtempSync(join(tmpdir(), 'jeudi-potiron-'));
const serveur = creerServeur(() => '2027-01-12T19:30');
let adresse = '';

before(async () => {
  cpSync(join(import.meta.dirname, '..', 'donnees'), copie, { recursive: true });
  utiliserDossier(copie);
  serveur.listen(0, '127.0.0.1');
  await once(serveur, 'listening');
  const info = serveur.address();
  assert.ok(info && typeof info !== 'string');
  adresse = `http://127.0.0.1:${info.port}`;
});

after(async () => {
  await new Promise<void>((resolve) => serveur.close(() => resolve()));
  rmSync(copie, { recursive: true });
});

function commander(panier: string) {
  return fetch(`${adresse}/familles/1/commande`, {
    method: 'POST',
    body: new URLSearchParams({ panier }),
    redirect: 'manual',
  });
}

function commandeDeNguyen() {
  return lireCommandes().find((c) => c.fam === 1 && c.jeudi === '2027-01-14');
}

test('une quantité négative est refusée et rien n’est enregistré', async () => {
  const avant = commandeDeNguyen();
  const reponse = await commander('-3');
  assert.equal(reponse.status, 400);
  assert.ok((await reponse.text()).includes('<h1>Demande refusée</h1>'));
  assert.deepEqual(commandeDeNguyen(), avant);
});

test('une quantité de 21 est refusée et rien n’est enregistré', async () => {
  const avant = commandeDeNguyen();
  const reponse = await commander('21');
  assert.equal(reponse.status, 400);
  await reponse.text();
  assert.deepEqual(commandeDeNguyen(), avant);
});

test('une quantité de 20 est acceptée', async () => {
  const reponse = await commander('20');
  assert.equal(reponse.status, 303);
  assert.deepEqual(commandeDeNguyen()?.lignes, [{ produit: 'panier', quantite: 20 }]);
});
