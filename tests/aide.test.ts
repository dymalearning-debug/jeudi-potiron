import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { creerServeur } from '../src/serveur.ts';

async function origineDuServeur(t: import('node:test').TestContext): Promise<string> {
  const serveur = creerServeur(() => '2027-01-12T20:00');
  serveur.listen(0, '127.0.0.1');
  await once(serveur, 'listening');
  t.after(() => new Promise<void>((resolve, reject) => {
    serveur.close((erreur) => erreur ? reject(erreur) : resolve());
  }));
  const adresse = serveur.address();
  assert.ok(adresse && typeof adresse !== 'string');
  return `http://127.0.0.1:${adresse.port}`;
}

test('la page d’aide décrit les étapes du mardi soir', async (t) => {
  const origine = await origineDuServeur(t);
  const reponse = await fetch(`${origine}/aide`);
  const html = await reponse.text();

  assert.equal(reponse.status, 200);
  assert.match(html, /20 h/);
  assert.match(html, /Producteurs/);
  assert.match(html, /familles en pause/);
  assert.match(html, /envoyer son texte à chacun/i);
});

test('le menu donne accès à l’aide', async (t) => {
  const origine = await origineDuServeur(t);
  const reponse = await fetch(origine);
  const html = await reponse.text();

  assert.equal(reponse.status, 200);
  assert.match(html, /<nav>.*<a href="\/aide">Aide<\/a>.*<\/nav>/);
});
