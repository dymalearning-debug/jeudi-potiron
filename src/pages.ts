import { PARTICIPATION, totalFamille } from './commandes.ts';
import { libelleSemaine } from './calendrier.ts';
import type { Commande, Famille, Ligne, Produit } from './types.ts';

const FORMAT_EUROS = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const COMPARATEUR_NOMS = new Intl.Collator('fr', { sensitivity: 'base' });

/** 360 centimes s'écrivent « 3,60 € ». */
export function euros(centimes: number): string {
  return FORMAT_EUROS.format(centimes / 100).replace(/\s/g, ' ');
}

/** À employer pour tout texte saisi par quelqu'un. */
export function echapper(texte: string): string {
  return texte
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function jourCourt(jour: string): string {
  return jour.slice(0, 10).split('-').reverse().join('/');
}

function menu(): string {
  return '<nav><a href="/">Accueil</a> <a href="/semaine">Tableau de la semaine</a> <a href="/emargement">Émargement</a> <a href="/producteurs">Producteurs</a> <a href="/aide">Aide</a></nav>';
}

function page(titre: string, contenu: string): string {
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${echapper(titre)} · Jeudi Potiron</title>
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <header><a class="marque" href="/">Jeudi Potiron</a>${menu()}</header>
  <main>
    <h1>${echapper(titre)}</h1>
    ${contenu}
  </main>
</body>
</html>
`;
}

export function pageAide(): string {
  return page('Aide', `
    <p>Le mardi après 20 h :</p>
    <ol>
      <li>Ouvrir Producteurs.</li>
      <li>Vérifier les familles en pause.</li>
      <li>Envoyer son texte à chacun.</li>
    </ol>`);
}

type Accueil = { jeudi: string; cloture: string; ouverte: boolean; familles: Famille[]; enPause: number };

export function pageAccueil({ jeudi, cloture, ouverte, familles, enPause }: Accueil): string {
  const choix = familles.map((fam) => `<option value="${fam.id}">${echapper(fam.nom)}</option>`);
  const pauses = enPause > 0 ? `<p class="note">Paniers en pause pour le ${echapper(libelleSemaine(jeudi))} : ${enPause}.</p>` : '';
  return page('Les commandes de la semaine', `
    <dl class="reperes">
      <div><dt>Distribution</dt><dd>${jourCourt(jeudi)}</dd></div>
      <div><dt>Clôture</dt><dd>${jourCourt(cloture)}, 20 h</dd></div>
      <div><dt>Commandes</dt><dd class="${ouverte ? 'ouvert' : 'clos'}">${ouverte ? 'ouvertes' : 'closes'}</dd></div>
    </dl>
    <p>Le jeudi de 18 h 00 à 19 h 30, sous le préau de la maison des associations.</p>
    <p>Un panier non retiré reste dû.</p>
    ${pauses}
    <form class="choix" action="/familles">
      <label for="id">Votre famille</label>
      <select id="id" name="id">${choix.join('')}</select>
      <button>Voir ma commande</button>
    </form>`);
}

type MaCommande = {
  fam: Famille; jeudi: string; catalogue: Produit[]; lignes: Ligne[]; cloture: string; ouverte: boolean;
  enPause: boolean; enregistree: boolean;
};

export function pageFamille({ fam, jeudi, catalogue, lignes, cloture, ouverte, enPause, enregistree }: MaCommande): string {
  const bloque = ouverte ? '' : ' disabled';
  const rangees = catalogue.map((produit) => {
    const quantite = lignes.find((ligne) => ligne.produit === produit.id)?.quantite ?? 0;
    return `<tr>
        <td><label for="${produit.id}">${echapper(produit.nom)}</label></td>
        <td class="montant">${euros(produit.prix)}</td>
        <td><input type="number" id="${produit.id}" name="${produit.id}" min="0" max="20" step="1" value="${quantite}"${bloque}></td>
      </tr>`;
  });
  const total = totalFamille(lignes);
  const resume = enPause
    ? `<p class="note pause">Votre panier est en pause pour le ${echapper(libelleSemaine(jeudi))}.</p>`
    : `<dl class="reperes">
      <div><dt>Produits</dt><dd>${euros(total)}</dd></div>
      <div><dt>Participation</dt><dd>${euros(PARTICIPATION)}</dd></div>
      <div><dt>À payer</dt><dd>${euros(total + PARTICIPATION)}</dd></div>
    </dl>`;
  return page(`Famille ${fam.nom}`, `
    ${enregistree ? '<p class="note">Votre commande est enregistrée.</p>' : ''}
    <p class="note">${ouverte
      ? `À modifier avant le ${echapper(libelleSemaine(cloture.slice(0, 10)))} à 20 h.`
      : 'Les commandes sont closes pour cette semaine.'}</p>
    ${resume}
    <form method="post" action="/familles/${fam.id}/commande">
      <table>
        <thead><tr><th>Produit</th><th class="montant">Prix</th><th>Quantité</th></tr></thead>
        <tbody>${rangees.join('')}</tbody>
      </table>
      <button${bloque}>Enregistrer ma commande</button>
    </form>
    <form method="post" action="/familles/${fam.id}/pause">
      <button class="discret"${bloque}>${enPause ? 'Reprendre cette semaine' : 'Mettre ma semaine en pause'}</button>
    </form>`);
}

type Semaine = { familles: Famille[]; catalogue: Produit[]; commandes: Commande[]; total: number; nombre: number };

function commandesParNomFamille(familles: Famille[], commandes: Commande[]): Commande[] {
  const nomFamilleDe = new Map(familles.map((fam) => [fam.id, fam.nom]));
  return [...commandes].sort((a, b) =>
    COMPARATEUR_NOMS.compare(nomFamilleDe.get(a.fam) ?? '', nomFamilleDe.get(b.fam) ?? ''),
  );
}

export function pageSemaine({ familles, catalogue, commandes, total, nombre }: Semaine): string {
  const nomDe = new Map(catalogue.map((produit) => [produit.id, produit.nom]));
  const rangees = commandesParNomFamille(familles, commandes).map((commande) => {
    const fam = familles.find((f) => f.id === commande.fam);
    const detail = commande.lignes.map((ligne) => `${ligne.quantite} × ${nomDe.get(ligne.produit) ?? ligne.produit}`);
    return `<tr data-fam="${commande.fam}">
        <td class="numero">${commande.fam}</td>
        <td><a href="/familles/${commande.fam}">${echapper(fam?.nom ?? '')}</a></td>
        <td>${echapper(detail.join(' · '))}</td>
        <td class="montant">${euros(totalFamille(commande.lignes))}</td>
      </tr>`;
  });
  return page('Tableau de la semaine', `
    <dl class="reperes">
      <div><dt>Commandes</dt><dd>${nombre}</dd></div>
      <div><dt>Produits</dt><dd>${euros(total)}</dd></div>
      <div><dt>À encaisser</dt><dd>${euros(total + nombre * PARTICIPATION)}</dd></div>
    </dl>
    <table>
      <thead><tr><th class="numero">N°</th><th>Famille</th><th>Commande</th><th class="montant">Produits</th></tr></thead>
      <tbody>${rangees.join('')}</tbody>
    </table>`);
}

type Emargement = { jeudi: string; familles: Famille[]; catalogue: Produit[]; commandes: Commande[] };

export function pageEmargement({ jeudi, familles, catalogue, commandes }: Emargement): string {
  const nomDe = new Map(catalogue.map((produit) => [produit.id, produit.nom]));
  const rangees = commandesParNomFamille(familles, commandes).map((commande) => {
    const fam = familles.find((f) => f.id === commande.fam);
    const detail = commande.lignes.map((ligne) => `${ligne.quantite} × ${nomDe.get(ligne.produit)}`);
    return `<tr>
        <td>${echapper(fam?.nom ?? '')}</td>
        <td>${echapper(detail.join(' · '))}</td>
        <td class="signature"></td>
      </tr>`;
  });
  return page(`Émargement du ${jourCourt(jeudi)}`, `
    <table>
      <thead><tr><th>Famille</th><th>Commande</th><th>Signature</th></tr></thead>
      <tbody>${rangees.join('')}</tbody>
    </table>`);
}

type Producteurs = { jeudi: string; catalogue: Produit[]; quantites: Map<string, Map<string, number>> };

export function pageProducteurs({ jeudi, catalogue, quantites }: Producteurs): string {
  const nomDe = new Map(catalogue.map((produit) => [produit.id, produit.nom]));
  const sections = [...quantites].map(([producteur, produits]) => {
    const rangees = [...produits].map(([id, quantite]) =>
      `<tr><td>${echapper(nomDe.get(id) ?? id)}</td><td>${quantite}</td></tr>`,
    );
    return `<section>
      <h2>${echapper(producteur)}</h2>
      <table>
        <thead><tr><th>Produit</th><th>Quantité</th></tr></thead>
        <tbody>${rangees.join('')}</tbody>
      </table>
    </section>`;
  });
  return page(`Producteurs du ${libelleSemaine(jeudi)}`, sections.join(''));
}

export function pageErreur(code: number): string {
  const titre = code === 403 ? 'Commandes closes' : code === 404 ? 'Page introuvable'
    : code === 400 ? 'Demande refusée' : 'Une erreur est survenue';
  const detail = code === 403 ? 'La clôture est fixée au mardi à 20 h ; aucune modification n’est possible pour cette semaine.'
    : code === 404 ? "Cette page n'existe pas."
    : code === 400 ? 'Chaque quantité doit être un nombre entier de 0 à 20. Rien n’a été enregistré.'
    : 'Veuillez réessayer plus tard.';
  return page(titre, `<p>${detail}</p><p><a href="/">Retour à l’accueil</a></p>`);
}
