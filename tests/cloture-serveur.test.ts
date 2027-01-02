import assert from 'node:assert/strict';
import { once } from 'node:events';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { lireCommandes, lirePauses, utiliserDossier } from '../src/depot.ts';
import { creerServeur } from '../src/serveur.ts';

async function preparer(t: import('node:test').TestContext, horloge: () => string) {
  const source = join(import.meta.dirname, '..', 'donnees');
  const copie = mkdtempSync(join(tmpdir(), 'jeudi-potiron-cloture-'));
  cpSync(source, copie, { recursive: true });
  utiliserDossier(copie);
  const serveur = creerServeur(horloge);
  serveur.listen(0, '127.0.0.1');
  await once(serveur, 'listening');
  t.after(async () => {
    await new Promise<void>((resolve, reject) => {
      serveur.close((erreur) => erreur ? reject(erreur) : resolve());
    });
    utiliserDossier(source);
    rmSync(copie, { recursive: true });
  });
  const adresse = serveur.address();
  assert.ok(adresse && typeof adresse !== 'string');
  return { serveur, copie, origine: `http://127.0.0.1:${adresse.port}` };
}

test('une commande envoyée à 19 h 59 est enregistrée', async (t) => {
  const { origine } = await preparer(t, () => '2027-01-19T19:59');
  const reponse = await fetch(`${origine}/familles/1/commande`, {
    method: 'POST', body: 'jus=2', redirect: 'manual',
  });
  assert.equal(reponse.status, 303);
  assert.equal(reponse.headers.get('location'), '/familles/1?enregistree');
  assert.deepEqual(lireCommandes().find((c) => c.fam === 1 && c.jeudi === '2027-01-21'), {
    fam: 1, jeudi: '2027-01-21', lignes: [{ produit: 'jus', quantite: 2 }],
  });
});

for (const heure of ['20:00', '20:40']) {
  test(`une commande envoyée à ${heure} est refusée sans écriture`, async (t) => {
    const { origine, copie } = await preparer(t, () => `2027-01-19T${heure}`);
    const avant = readFileSync(join(copie, 'commandes.json'), 'utf8');
    const reponse = await fetch(`${origine}/familles/1/commande`, {
      method: 'POST', body: 'jus=2', redirect: 'manual',
    });
    assert.equal(reponse.status, 403);
    assert.match(await reponse.text(), /La clôture est fixée au mardi à 20 h/);
    assert.equal(readFileSync(join(copie, 'commandes.json'), 'utf8'), avant);
  });
}

test('une quantité invalide après la clôture est refusée sans écriture', async (t) => {
  const { origine, copie } = await preparer(t, () => '2027-01-19T20:00');
  const avant = readFileSync(join(copie, 'commandes.json'), 'utf8');
  const reponse = await fetch(`${origine}/familles/1/commande`, {
    method: 'POST', body: 'panier=-3', redirect: 'manual',
  });
  assert.equal(reponse.status, 403);
  assert.match(await reponse.text(), /La clôture est fixée au mardi à 20 h/);
  assert.equal(readFileSync(join(copie, 'commandes.json'), 'utf8'), avant);
});

test('un panier ajouté le jeudi matin pour le soir même est refusé sans écriture', async (t) => {
  const { origine, copie } = await preparer(t, () => '2027-01-21T09:00');
  const avant = readFileSync(join(copie, 'commandes.json'), 'utf8');
  assert.deepEqual(lireCommandes().find((c) => c.fam === 1 && c.jeudi === '2027-01-21')?.lignes, [
    { produit: 'panier', quantite: 1 },
    { produit: 'pommes-de-terre', quantite: 1 },
    { produit: 'jus', quantite: 1 },
  ]);
  const reponse = await fetch(`${origine}/familles/1/commande`, {
    method: 'POST', body: 'panier=2&pommes-de-terre=1&jus=1', redirect: 'manual',
  });
  assert.equal(reponse.status, 403);
  assert.match(await reponse.text(), /La clôture est fixée au mardi à 20 h/);
  assert.equal(readFileSync(join(copie, 'commandes.json'), 'utf8'), avant);
});

test('une pause envoyée à 19 h 59 est enregistrée', async (t) => {
  const { origine } = await preparer(t, () => '2027-01-19T19:59');
  const reponse = await fetch(`${origine}/familles/1/pause`, { method: 'POST', redirect: 'manual' });
  assert.equal(reponse.status, 303);
  assert.deepEqual(lirePauses().find((p) => p.fam === 1 && p.lundi === '2027-01-18'), {
    fam: 1, lundi: '2027-01-18',
  });
});

test('à 20 h 00, une pause et sa reprise sont refusées sans écriture', async (t) => {
  let maintenant = '2027-01-19T20:00';
  const { origine, copie } = await preparer(t, () => maintenant);
  const chemin = join(copie, 'pauses.json');
  const avant = readFileSync(chemin, 'utf8');
  let reponse = await fetch(`${origine}/familles/1/pause`, { method: 'POST', redirect: 'manual' });
  assert.equal(reponse.status, 403);
  assert.match(await reponse.text(), /La clôture est fixée au mardi à 20 h/);
  assert.equal(readFileSync(chemin, 'utf8'), avant);

  maintenant = '2027-01-19T19:59';
  reponse = await fetch(`${origine}/familles/1/pause`, { method: 'POST', redirect: 'manual' });
  assert.equal(reponse.status, 303);
  const enPause = readFileSync(chemin, 'utf8');
  maintenant = '2027-01-19T20:00';
  reponse = await fetch(`${origine}/familles/1/pause`, { method: 'POST', redirect: 'manual' });
  assert.equal(reponse.status, 403);
  assert.match(await reponse.text(), /La clôture est fixée au mardi à 20 h/);
  assert.equal(readFileSync(chemin, 'utf8'), enPause);
});

test('une commande reçue après la clôture est refusée même si son envoi a commencé avant', async (t) => {
  let maintenant = '2027-01-19T19:59';
  const { serveur, origine, copie } = await preparer(t, () => maintenant);
  const avant = readFileSync(join(copie, 'commandes.json'), 'utf8');
  const recue = once(serveur, 'request');
  const requete = request(`${origine}/familles/1/commande`, { method: 'POST' });
  const reponse = once(requete, 'response');
  requete.write('jus=');
  await recue;
  maintenant = '2027-01-19T20:00';
  requete.end('2');
  const [resultat] = await reponse;
  resultat.resume();
  assert.equal(resultat.statusCode, 403);
  assert.equal(readFileSync(join(copie, 'commandes.json'), 'utf8'), avant);
});
