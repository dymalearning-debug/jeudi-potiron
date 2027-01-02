import { estEnPause, lundiDe } from './calendrier.ts';
import {
  ecrireCommandes, ecrirePauses, lireCatalogue, lireCommandes, lireFamilles, lirePauses,
} from './depot.ts';
import type { Commande, Famille, Ligne } from './types.ts';

/** Participation aux frais, en centimes, par commande distribuée. */
export const PARTICIPATION = 100;

/** Ce que la famille a commandé pour ce jeudi, ou sa commande habituelle. */
export function lignesDe(fam: Famille, jeudi: string): Ligne[] {
  const commande = lireCommandes().find((c) => c.fam === fam.id && c.jeudi === jeudi);
  return commande ? commande.lignes : fam.habituelle;
}

/** Les commandes de toutes les familles pour ce jeudi. */
export function commandesDeLaSemaine(jeudi: string): Commande[] {
  return lireFamilles().map((fam) => ({ fam: fam.id, jeudi, lignes: lignesDe(fam, jeudi) }));
}

/** Le total des produits d'une commande, en centimes, sans la participation. */
export function totalFamille(lignes: Ligne[]): number {
  const catalogue = lireCatalogue();
  let total = 0;
  for (const ligne of lignes) {
    const produit = catalogue.find((p) => p.id === ligne.produit);
    if (produit) total += produit.prix * ligne.quantite;
  }
  return total;
}

export function commandesHorsPause(commandes: Commande[], jeudi: string): Commande[] {
  const pauses = lirePauses();
  const lundi = lundiDe(jeudi);
  return commandes.filter((commande) => !estEnPause({ id: commande.fam }, lundi, pauses));
}

/** Le total des produits de la semaine, en centimes, sans les familles en pause. */
export function totalSemaine(commandes: Commande[], jeudi: string): number {
  let total = 0;
  for (const commande of commandesHorsPause(commandes, jeudi)) {
    total += totalFamille(commande.lignes);
  }
  return total;
}

/** Le nombre de commandes à distribuer, sans les familles en pause. */
export function nombreDeCommandes(commandes: Commande[], jeudi: string): number {
  return commandesHorsPause(commandes, jeudi).filter((commande) => commande.lignes.length > 0).length;
}

/** Les quantités à préparer par produit, sans les familles en pause. */
export function quantitesParProduit(commandes: Commande[], jeudi: string): Map<string, number> {
  const quantites = new Map<string, number>();
  for (const { lignes } of commandesHorsPause(commandes, jeudi)) {
    for (const { produit, quantite } of lignes) {
      quantites.set(produit, (quantites.get(produit) ?? 0) + quantite);
    }
  }
  return quantites;
}

/** Les quantités par producteur et produit, dans l'ordre du catalogue. */
export function quantitesParProducteur(
  jeudi: string, commandes = commandesDeLaSemaine(jeudi),
): Map<string, Map<string, number>> {
  const quantites = quantitesParProduit(commandes, jeudi);
  const producteurs = new Map<string, Map<string, number>>();
  for (const produit of lireCatalogue()) {
    let produits = producteurs.get(produit.producteur);
    if (!produits) {
      produits = new Map<string, number>();
      producteurs.set(produit.producteur, produits);
    }
    produits.set(produit.id, quantites.get(produit.id) ?? 0);
  }
  return producteurs;
}

export function enregistrerCommande(fam: Famille, jeudi: string, lignes: Ligne[]): void {
  const autres = lireCommandes().filter((c) => c.fam !== fam.id || c.jeudi !== jeudi);
  const gardees = lignes.filter((ligne) => ligne.quantite !== 0);
  ecrireCommandes([...autres, { fam: fam.id, jeudi, lignes: gardees }]);
}

/** Met la semaine en pause, ou la reprend si elle l'était déjà. */
export function basculerPause(fam: Famille, jeudi: string): void {
  const lundi = lundiDe(jeudi);
  const pauses = lirePauses();
  if (estEnPause(fam, lundi, pauses)) {
    ecrirePauses(pauses.filter((pause) => pause.fam !== fam.id || pause.lundi !== lundi));
  } else {
    ecrirePauses([...pauses, { fam: fam.id, lundi }]);
  }
}
