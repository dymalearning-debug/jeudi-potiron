import { commandesDeLaSemaine, nombreDeCommandes, quantitesParProducteur, totalSemaine } from '../src/commandes.ts';
import { lireCatalogue } from '../src/depot.ts';
import { euros } from '../src/pages.ts';

const [jeudi, ...autres] = process.argv.slice(2);
const date = new Date(`${jeudi}T00:00:00Z`);
if (!jeudi || autres.length || !/^\d{4}-\d{2}-\d{2}$/.test(jeudi)
  || date.getUTCDay() !== 4 || date.toISOString().slice(0, 10) !== jeudi) {
  console.error('Indiquez un jeudi au format AAAA-MM-JJ : npm run chiffres -- 2027-01-14');
  process.exit(1);
}

const commandes = commandesDeLaSemaine(jeudi);
const quantites = quantitesParProducteur(jeudi, commandes);
console.log(`Commandes : ${nombreDeCommandes(commandes, jeudi)}`);
console.log(`Total des produits : ${euros(totalSemaine(commandes, jeudi))}`);
for (const produit of lireCatalogue()) {
  const quantite = quantites.get(produit.producteur)?.get(produit.id);
  if (quantite === undefined) throw new Error(`Quantité introuvable pour le produit ${produit.id}`);
  console.log(`${produit.nom} : ${quantite}`);
}
