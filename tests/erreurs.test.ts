import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { creerServeur } from '../src/serveur.ts';

for (const cas of [
  {
    nom: 'une adresse inexistante',
    chemin: '/adresse-inexistante',
    horloge: () => '2027-01-12T19:30',
    code: 404,
    titre: 'Page introuvable',
    detail: "Cette page n'existe pas.",
  },
  {
    nom: 'une panne',
    chemin: '/',
    horloge: () => { throw new Error('Panne simulée'); },
    code: 500,
    titre: 'Une erreur est survenue',
    detail: 'Veuillez réessayer plus tard.',
  },
]) {
  test(`la page pour ${cas.nom} est en français`, async (t) => {
    const serveur = creerServeur(cas.horloge);
    serveur.listen(0, '127.0.0.1');
    await once(serveur, 'listening');
    t.after(() => new Promise<void>((resolve, reject) => {
      serveur.close((erreur) => erreur ? reject(erreur) : resolve());
    }));

    const adresse = serveur.address();
    assert.ok(adresse && typeof adresse !== 'string');
    const reponse = await fetch(`http://127.0.0.1:${adresse.port}${cas.chemin}`);
    const html = await reponse.text();

    assert.equal(reponse.status, cas.code);
    assert.match(reponse.headers.get('content-type') ?? '', /^text\/html; charset=utf-8$/);
    assert.ok(html.includes(`<title>${cas.titre} · Jeudi Potiron</title>`));
    assert.ok(html.includes(`<h1>${cas.titre}</h1>`));
    assert.ok(html.includes(`<p>${cas.detail}</p>`));
    assert.ok(html.includes('<a href="/">Retour à l’accueil</a>'));
  });
}
