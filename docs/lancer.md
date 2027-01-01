# Installer et lancer

Exécuter les commandes dans un terminal, à la racine du projet.

## Installer

Il faut Node.js 24.2 ou une version ultérieure, avec npm. Vérifier les versions :

```sh
node --version
npm --version
```

Installer les dépendances à partir du fichier de verrouillage :

```sh
npm ci
```

## Lancer

```sh
npm start
```

Ouvrir http://localhost:3000. Choisir une famille sur la page d'accueil ; le lien « Tableau de la semaine » affiche les commandes de la semaine. Pour arrêter le serveur, appuyer sur `Ctrl+C` dans le terminal.

Par défaut, l'application utilise la date et l'heure de Paris et affiche la prochaine distribution du jeudi, jour même compris. Les commandes ferment le mardi à 20 h.

## Ouvrir une semaine précise

Arrêter d'abord le serveur s'il fonctionne, puis le relancer avec une date et une heure au format `AAAA-MM-JJTHH:mm` :

```sh
npm start -- --aujourdhui 2027-01-11T10:00
```

Ouvrir http://localhost:3000 : l'application se comporte comme si nous étions le lundi 11 janvier 2027 à 10 h, et affiche la distribution du jeudi 14 janvier. La date reste fixe jusqu'à l'arrêt du serveur. Pour revenir à l'heure réelle, arrêter le serveur et relancer `npm start`.

Cette option ne crée pas de copie des données : enregistrer une commande ou une pause modifie les fichiers JSON locaux dans `donnees/`, y compris avec une date fixée.

Après un essai, pour annuler les modifications non indexées des fichiers suivis dans `donnees/` :

```sh
git restore donnees
```

Attention : cette commande efface aussi les autres modifications non indexées de ces fichiers. Elle ne retire pas les modifications déjà indexées ; vérifier l'état avec `git status` avant de créer un commit.

## Consulter les chiffres sans lancer le serveur

```sh
npm run chiffres -- 2027-01-14
```

Indiquer la date du jeudi au format `AAAA-MM-JJ`. La commande affiche le nombre de commandes, le total des produits hors participation et la quantité à préparer pour chaque produit. Les familles en pause ne sont pas comptées.

## Résumer les changements de la semaine

Avec GitHub Copilot CLI installé dans le `PATH` et connecté à votre compte :

```sh
npm run resume
```

La commande envoie à Copilot les titres des commits des sept derniers jours sur la branche courante et demande trois phrases en français, sans jargon, à lire à Tiphaine. Les outils de Copilot sont désactivés. Le seuil est fixé à 30 crédits ; la dernière réponse peut le dépasser avant que Copilot bloque tout nouvel appel.

## Tests et types

Dans un autre terminal à la racine du projet, ou après avoir arrêté le serveur :

```sh
npm test
npm run types
```

La première commande exécute les tests ; la seconde vérifie les types TypeScript sans générer de fichiers.
