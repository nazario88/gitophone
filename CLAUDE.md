# Gitophone

Transforme une année de commits GitHub en musique. En ligne : https://nazario88.github.io/gitophone/

Le fonctionnement et le rôle de chaque fichier sont dans `README.md`. Ici, seulement ce qui piège.

## Publier

- Site statique sans build, servi par GitHub Pages depuis `main` : **pousser, c'est publier** (une à deux minutes, puis jusqu'à 10 minutes de cache).
- Incrémenter `?v=` dans `index.html` quand `style.css` ou `js/app.js` changent. Les autres modules n'ont pas de version : après un déploiement, recharger avec Ctrl+F5 avant de conclure à un bug.
- Tests : `npm test`, et `PHP=… node test/relay.mjs` pour le relais. Le parcours complet du relais n'est joué que si `SETUP_KEY` est fourni.
- Sous un chemin contenant des parenthèses (`Program Files (x86)`), passer aussi `PHP_EXT=<dossier ext>` : sinon PHP ne charge pas curl.

## Relais d'autorisation

- La source est `relay/`, la copie en production est `toolbox/git-de-barbarie/` dans le dépôt d'innospira.fr. Modifier ici, puis recopier là-bas (son push déploie).
- Garder ce chemin et l'identifiant de message `git-de-barbarie` (ancien nom du projet) : l'adresse est enregistrée comme Callback URL de la GitHub App « Gitophone ». Changer l'un oblige à changer l'autre.
- Le secret de l'application n'existe que sur le serveur, dans `config.php`, jamais versionné. Pour refaire l'installation : supprimer ce fichier et mettre une nouvelle empreinte de clé dans `SETUP_HASH`.
- Le `.htaccess` du relais annule le cache d'un an imposé par innospira.fr. Ne pas le retirer.

## Pièges de l'API GitHub

- Pseudo inconnu : la recherche de commits ignore le filtre et renvoie les commits de tout le monde. `sources.js` vérifie donc l'auteur de chaque résultat.
- Sans compte, environ 10 recherches par minute, et moins si elles sont lourdes. Ne pas multiplier les essais sur de gros comptes.
- Avec autorisation, seule la branche principale de chaque dépôt est lue.

## À préserver

- Aucune donnée conservée. Le jeton reste dans une variable, puis est révoqué. Les liens de partage privés ne contiennent pas les noms de projets.
- La musique est déterministe. Modifier `compose.js` change les morceaux déjà partagés.
- Design : application audio sombre, graphe de contributions et pistes. La première version (rose, style fête foraine, manivelle) a été rejetée.
- Textes en français dans `index.html`, en anglais dans `js/i18n.js` : modifier les deux.
