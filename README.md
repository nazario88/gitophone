# Git de Barbarie

Écoute ton année de code : **https://nazario88.github.io/git-de-barbarie/**

![Un graphe de contributions et les pistes musicales qui en sont tirées](og.png)

*Your year of GitHub commits, as music. The site is available in English.*

## Comment ça marche

Le graphe de contributions se lit comme une partition. Une semaine est une mesure à 7/8 et un jour est une croche.

- Les cinq projets les plus actifs ont chacun leur instrument, les autres se partagent les grelots.
- L'heure du commit donne la hauteur de la note.
- Un mois plus nocturne que la moyenne de l'année passe en mineur.
- Une semaine chargée fait entrer les accords, puis les percussions.
- Les longues pauses sont repliées après deux mesures de silence.

Mêmes commits, même musique : rien n'est tiré au hasard d'une écoute à l'autre.

## Vie privée

Il n'y a ni compte, ni cookie, ni mesure d'audience, ni base de données. Le navigateur interroge l'API de GitHub, et la politique de sécurité de la page (CSP) limite les domaines qu'il peut contacter. Le lien de partage d'un morceau privé contient la partition, sans les noms de projets.

GitHub Pages, qui héberge le site, garde ses propres journaux de visite.

## Dépôts privés

Deux chemins : un fichier produit par une commande `git log` et lu sur place, ou une autorisation GitHub en lecture seule.

L'autorisation passe par `relay/index.php`, parce que GitHub n'échange un code contre un jeton que depuis un serveur. Le relais remet le jeton à la page et n'écrit ni jeton ni journal. La page lit les dates, puis fait révoquer le jeton.

Pour l'activer sur ta copie : adapte `SITE` et `SETUP_HASH` dans `relay/index.php`, dépose le dossier sur un hébergement PHP 8.1, ouvre `?a=setup&key=…` pour créer la GitHub App, puis renseigne `RELAY` dans `js/private.js` et le domaine dans la CSP de `index.html`.

## Limites

- Seuls les commits publics sont visibles par pseudo. Pour les dépôts privés, voir ci-dessous.
- Avec une autorisation, seule la branche principale de chaque dépôt est lue.
- Au-delà de 500 commits publics, le morceau est composé à partir d'un échantillon pondéré.
- L'API de GitHub accepte environ dix recherches par minute et par adresse IP.

## Développer

Aucune dépendance, aucune compilation. Sers le dossier avec n'importe quel serveur statique, puis :

```sh
npm test
PHP=/chemin/vers/php node test/relay.mjs   # le relais, contre un faux GitHub
```

| Fichier | Rôle |
|---|---|
| `js/sources.js` | API GitHub et lecture de fichier |
| `js/score.js` | commits vers partition, encodage du lien |
| `js/compose.js` | partition vers notes |
| `js/organ.js` | synthèse des instruments, export WAV |
| `js/player.js` | lecture |
| `js/view.js`, `js/video.js` | graphe, pistes, image, vidéo |
| `js/private.js`, `relay/` | autorisation GitHub |

Code sous licence MIT. Police [Instrument Sans](https://github.com/Instrument/instrument-sans) sous licence SIL OFL 1.1. Projet indépendant, sans lien avec GitHub.
