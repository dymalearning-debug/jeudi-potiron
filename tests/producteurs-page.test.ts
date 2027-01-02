import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { pageProducteurs } from '../src/pages.ts';
import { creerServeur } from '../src/serveur.ts';

test('la page affiche les quantités fournies, même nulles, en échappant les noms', () => {
  const html = pageProducteurs({
    jeudi: '2027-04-01',
    catalogue: [{ id: 'jus', nom: 'Jus & pomme', producteur: 'Léa <Martin>', prix: 350 }],
    quantites: new Map([['Léa <Martin>', new Map([['jus', 0]])]]),
  });

  assert.match(html, /jeudi 1er avril/);
  assert.match(html, /Léa &lt;Martin&gt;/);
  assert.match(html, /<td>Jus &amp; pomme<\/td>\s*<td>0<\/td>/);
});

test('le 28 janvier, la page présente les quantités par producteur sans les pauses', async (t) => {
  const serveur = creerServeur(() => '2027-01-28T10:00');
  serveur.listen(0, '127.0.0.1');
  await once(serveur, 'listening');
  t.after(() => new Promise<void>((resolve, reject) => {
    serveur.close((erreur) => erreur ? reject(erreur) : resolve());
  }));
  const adresse = serveur.address();
  assert.ok(adresse && typeof adresse !== 'string');
  const origine = `http://127.0.0.1:${adresse.port}`;
  const accueil = await fetch(origine);
  assert.match(await accueil.text(), /<a href="\/producteurs">Producteurs<\/a>/);

  const reponse = await fetch(`${origine}/producteurs`);
  const html = await reponse.text();
  assert.equal(reponse.status, 200);
  assert.match(html, /jeudi 28 janvier/);
  assert.ok(html.indexOf('Étienne') < html.indexOf('Mathilde'));
  assert.match(html, /<td>Panier de légumes<\/td>\s*<td>52<\/td>/);
  assert.match(html, /<td>Pommes de terre, 2 kg<\/td>\s*<td>18<\/td>/);
  assert.match(html, /<td>Carottes, 1 kg<\/td>\s*<td>11<\/td>/);
  assert.match(html, /<td>Potiron, la part de 1 kg<\/td>\s*<td>5<\/td>/);
  assert.match(html, /<td>Salade<\/td>\s*<td>10<\/td>/);
  assert.match(html, /<td>Œufs, boîte de 6<\/td>\s*<td>46<\/td>/);
  assert.match(html, /<td>Pommes, 2 kg<\/td>\s*<td>11<\/td>/);
  assert.match(html, /<td>Jus de pomme, 1 L<\/td>\s*<td>18<\/td>/);
});

test('la page utilise la semaine courante pour les quantités', async (t) => {
  const serveur = creerServeur(() => '2027-01-21T10:00');
  serveur.listen(0, '127.0.0.1');
  await once(serveur, 'listening');
  t.after(() => new Promise<void>((resolve, reject) => {
    serveur.close((erreur) => erreur ? reject(erreur) : resolve());
  }));
  const adresse = serveur.address();
  assert.ok(adresse && typeof adresse !== 'string');
  const reponse = await fetch(`http://127.0.0.1:${adresse.port}/producteurs`);
  const html = await reponse.text();
  assert.equal(reponse.status, 200);
  assert.match(html, /jeudi 21 janvier/);
  assert.match(html, /<td>Panier de légumes<\/td>\s*<td>54<\/td>/);
});
