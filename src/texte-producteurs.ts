import { commandesDeLaSemaine } from './commandes.ts';
import { lireCatalogue } from './depot.ts';

/** Le message à envoyer au producteur : ce qu'il doit apporter ce jeudi. */
export function texteProducteur(producteur: string, jeudi: string): string {
  const quantites = new Map<string, number>();
  for (const commande of commandesDeLaSemaine(jeudi)) {
    for (const ligne of commande.lignes) {
      quantites.set(ligne.produit, (quantites.get(ligne.produit) ?? 0) + ligne.quantite);
    }
  }
  const lignes = lireCatalogue()
    .filter((produit) => produit.producteur === producteur)
    .map((produit) => `- ${produit.nom} : ${quantites.get(produit.id) ?? 0}`);
  return `Bonjour ${producteur}, voici les quantités pour jeudi :\n${lignes.join('\n')}\nMerci !`;
}
