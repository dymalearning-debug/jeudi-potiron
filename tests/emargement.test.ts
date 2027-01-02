import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { pageEmargement } from '../src/pages.ts';
import { creerServeur } from '../src/serveur.ts';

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
  assert.match(html, /<th>Famille<\/th><th>Commande<\/th><th>Signature<\/th>/);
  assert.doesNotMatch(html, /Téléphone|01 99 00 00 00/);
});

test('la feuille classe les familles par nom comme le tableau de la semaine', () => {
  const html = pageEmargement({
    jeudi: '2027-01-21',
    familles: [
      { id: 1, nom: 'Zulu', telephone: '', habituelle: [] },
      { id: 2, nom: 'Émile', telephone: '', habituelle: [] },
      { id: 3, nom: 'Benoît', telephone: '', habituelle: [] },
    ],
    catalogue: [],
    commandes: [
      { fam: 1, jeudi: '2027-01-21', lignes: [] },
      { fam: 2, jeudi: '2027-01-21', lignes: [] },
      { fam: 3, jeudi: '2027-01-21', lignes: [] },
    ],
  });

  assert.deepEqual([...html.matchAll(/<tr>\s*<td>([^<]+)<\/td>/g)].map((ligne) => ligne[1]), [
    'Benoît', 'Émile', 'Zulu',
  ]);
});

for (const cas of [
  { date: '2027-01-14', nomsPresents: ['Nguyen'], nomsAbsents: ['Kervella', 'Diallo', 'Marchetti'] },
  { date: '2027-01-21', nomsPresents: ['Kervella', 'Diallo', 'Marchetti'], nomsAbsents: [] },
]) {
  test(`la feuille du ${cas.date} ne contient pas les familles en pause cette semaine`, async (t) => {
    const serveur = creerServeur(() => `${cas.date}T10:00`);
    serveur.listen(0, '127.0.0.1');
    await once(serveur, 'listening');
    t.after(() => new Promise<void>((resolve, reject) => {
      serveur.close((erreur) => erreur ? reject(erreur) : resolve());
    }));

    const adresse = serveur.address();
    assert.ok(adresse && typeof adresse !== 'string');
    const reponse = await fetch(`http://127.0.0.1:${adresse.port}/emargement`);
    const html = await reponse.text();

    assert.equal(reponse.status, 200);
    for (const nom of cas.nomsPresents) assert.ok(html.includes(`<td>${nom}</td>`));
    for (const nom of cas.nomsAbsents) assert.ok(!html.includes(`<td>${nom}</td>`));
  });
}
