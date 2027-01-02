import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, Server } from 'node:http';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { clotureDe, estEnPause, estOuverte, jeudiDe, lundiDe, maintenantAParis } from './calendrier.ts';
import {
  basculerPause, commandesDeLaSemaine, commandesHorsPause, enregistrerCommande, lignesDe, nombreDeCommandes, quantitesParProducteur, totalSemaine,
} from './commandes.ts';
import { lireCatalogue, lireFamilles, lirePauses, nombreDeLectures, trouverFamille } from './depot.ts';
import { pageAccueil, pageAide, pageEmargement, pageErreur, pageFamille, pageProducteurs, pageSemaine } from './pages.ts';

type Demande = { maintenant: string; id: number; parametres: URLSearchParams };
type Reponse = { code: number; corps?: string; type?: string; vers?: string };

const FEUILLE_DE_STYLE = readFileSync(join(import.meta.dirname, '..', 'public', 'style.css'), 'utf8');

const routes: [string, RegExp, (demande: Demande) => Reponse][] = [
  ['GET', /^\/$/, accueil],
  ['GET', /^\/familles$/, choisirFamille],
  ['GET', /^\/familles\/(\d+)$/, maCommande],
  ['POST', /^\/familles\/(\d+)\/commande$/, envoyerCommande],
  ['POST', /^\/familles\/(\d+)\/pause$/, envoyerPause],
  ['GET', /^\/semaine$/, semaine],
  ['GET', /^\/emargement$/, emargement],
  ['GET', /^\/producteurs$/, producteurs],
  ['GET', /^\/aide$/, () => ({ code: 200, corps: pageAide() })],
  ['GET', /^\/style\.css$/, () => ({ code: 200, corps: FEUILLE_DE_STYLE, type: 'text/css' })],
];

function accueil({ maintenant }: Demande): Reponse {
  const jeudi = jeudiDe(maintenant);
  const pauses = lirePauses();
  const familles = lireFamilles();
  const enPause = familles.filter((fam) => estEnPause(fam, lundiDe(jeudi), pauses)).length;
  return {
    code: 200,
    corps: pageAccueil({ jeudi, cloture: clotureDe(jeudi), ouverte: estOuverte(jeudi, maintenant), familles, enPause }),
  };
}

function choisirFamille({ parametres }: Demande): Reponse {
  return { code: 303, vers: `/familles/${Number(parametres.get('id'))}` };
}

function maCommande({ maintenant, id, parametres }: Demande): Reponse {
  const fam = trouverFamille(id);
  if (!fam) return { code: 404 };
  const jeudi = jeudiDe(maintenant);
  return {
    code: 200,
    corps: pageFamille({
      fam,
      jeudi,
      catalogue: lireCatalogue(),
      lignes: lignesDe(fam, jeudi),
      cloture: clotureDe(jeudi),
      ouverte: estOuverte(jeudi, maintenant),
      enPause: estEnPause(fam, lundiDe(jeudi), lirePauses()),
      enregistree: parametres.has('enregistree'),
    }),
  };
}

function envoyerCommande({ maintenant, id, parametres }: Demande): Reponse {
  const fam = trouverFamille(id);
  if (!fam) return { code: 404 };
  const jeudi = jeudiDe(maintenant);
  if (!estOuverte(jeudi, maintenant)) return { code: 403 };
  const lignes = lireCatalogue().map((produit) => ({
    produit: produit.id,
    quantite: quantiteValide(parametres.get(produit.id)),
  }));
  if (lignes.some((ligne) => ligne.quantite === undefined)) return { code: 400 };
  enregistrerCommande(fam, jeudi, lignes as { produit: string; quantite: number }[]);
  return { code: 303, vers: `/familles/${id}?enregistree` };
}

/** Une quantité est un entier de 0 à 20 ; un champ vide ou absent vaut 0. */
function quantiteValide(saisie: string | null): number | undefined {
  const texte = (saisie ?? '').trim();
  if (texte === '') return 0;
  if (!/^\d+$/.test(texte)) return undefined;
  const quantite = Number(texte);
  return quantite <= 20 ? quantite : undefined;
}

function envoyerPause({ maintenant, id }: Demande): Reponse {
  const fam = trouverFamille(id);
  if (!fam) return { code: 404 };
  const jeudi = jeudiDe(maintenant);
  if (!estOuverte(jeudi, maintenant)) return { code: 403 };
  basculerPause(fam, jeudi);
  return { code: 303, vers: `/familles/${id}` };
}

function semaine({ maintenant }: Demande): Reponse {
  const jeudi = jeudiDe(maintenant);
  const commandes = commandesDeLaSemaine(jeudi);
  return {
    code: 200,
    corps: pageSemaine({
      familles: lireFamilles(),
      catalogue: lireCatalogue(),
      commandes,
      total: totalSemaine(commandes, jeudi),
      nombre: nombreDeCommandes(commandes, jeudi),
    }),
  };
}

function emargement({ maintenant }: Demande): Reponse {
  const jeudi = jeudiDe(maintenant);
  return {
    code: 200,
    corps: pageEmargement({
      jeudi,
      familles: lireFamilles(),
      catalogue: lireCatalogue(),
      commandes: commandesHorsPause(commandesDeLaSemaine(jeudi), jeudi),
    }),
  };
}

function producteurs({ maintenant }: Demande): Reponse {
  const jeudi = jeudiDe(maintenant);
  return {
    code: 200,
    corps: pageProducteurs({ jeudi, catalogue: lireCatalogue(), quantites: quantitesParProducteur(jeudi) }),
  };
}

async function lireFormulaire(requete: IncomingMessage): Promise<URLSearchParams> {
  let corps = '';
  for await (const morceau of requete) corps += morceau;
  return new URLSearchParams(corps);
}

async function repondre(requete: IncomingMessage, horloge: () => string): Promise<Reponse> {
  const adresse = new URL(requete.url ?? '/', 'http://localhost');
  for (const [methode, chemin, traiter] of routes) {
    const trouve = chemin.exec(adresse.pathname);
    if (!trouve || methode !== requete.method) continue;
    const parametres = methode === 'POST' ? await lireFormulaire(requete) : adresse.searchParams;
    return traiter({ maintenant: horloge(), id: Number(trouve[1]), parametres });
  }
  return { code: 404 };
}

export function creerServeur(horloge: () => string = maintenantAParis): Server {
  return createServer(async (requete, reponse) => {
    const debut = performance.now();
    const lectures = nombreDeLectures();
    let resultat: Reponse;
    try {
      resultat = await repondre(requete, horloge);
    } catch (erreur) {
      console.error(erreur);
      resultat = { code: 500 };
    }
    const { code, vers, type = 'text/html', corps = vers ? '' : pageErreur(code) } = resultat;
    reponse.writeHead(code, { 'Content-Type': `${type}; charset=utf-8`, ...(vers && { Location: vers }) });
    reponse.end(corps);
    const duree = Math.round(performance.now() - debut);
    console.log(`${requete.method} ${requete.url} ${code}, ${duree} ms, ${nombreDeLectures() - lectures} lecture(s)`);
  });
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { aujourdhui: { type: 'string' } } });
  const fixe = values.aujourdhui;
  if (fixe && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(fixe)) {
    console.error('Date attendue : --aujourdhui 2027-01-12T19:30');
    process.exit(1);
  }
  const port = Number(process.env.PORT ?? 3000);
  creerServeur(fixe ? () => fixe : maintenantAParis).listen(port, 'localhost', () => {
    console.log(`Jeudi Potiron : http://localhost:${port}${fixe ? ` (nous sommes le ${fixe.replace('T', ' à ')})` : ''}`);
  });
}
