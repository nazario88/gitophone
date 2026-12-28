# Git de Barbarie

Ton année de commits GitHub, jouée à l'orgue de Barbarie : **https://nazario88.github.io/git-de-barbarie/**

![Un carton perforé composé à partir de commits](og.png)

*Your year of GitHub commits, played on a barrel organ. The site is available in English.*

## Comment ça marche

Le graphe de contributions ressemble déjà à un carton perforé. Ici, une semaine est une mesure à 7/8 et un jour est une croche.

- Les cinq projets les plus actifs ont chacun leur instrument, les autres se partagent les grelots.
- L'heure du commit donne la hauteur de la note.
- Un mois plus nocturne que la moyenne de l'année passe en mineur.
- Une semaine chargée fait entrer les accords, puis les percussions.
- Les longues pauses sont repliées après deux mesures de silence.

Mêmes commits, même musique : rien n'est tiré au hasard d'une écoute à l'autre.

## Vie privée

Il n'y a ni serveur, ni compte, ni cookie, ni mesure d'audience. Le navigateur interroge l'API publique de GitHub, et la politique de sécurité de la page (CSP) lui interdit de contacter un autre domaine. Les fichiers restent sur ta machine. Le lien de partage d'un fichier contient la partition, sans les noms de projets.

GitHub Pages, qui héberge le site, garde ses propres journaux de visite.

## Limites

- Seuls les commits publics sont visibles par pseudo. Pour les dépôts privés, le site donne une commande `git log` et lit le fichier obtenu.
- Au-delà de 500 commits publics, le morceau est composé à partir d'un échantillon pondéré.
- L'API de GitHub accepte environ dix recherches par minute et par adresse IP.

## Développer

Aucune dépendance, aucune compilation. Sers le dossier avec n'importe quel serveur statique, puis :

```sh
npm test
```

| Fichier | Rôle |
|---|---|
| `js/sources.js` | API GitHub et lecture de fichier |
| `js/score.js` | commits vers partition, encodage du lien |
| `js/compose.js` | partition vers notes |
| `js/organ.js` | synthèse des instruments, export WAV |
| `js/player.js` | lecture et manivelle |
| `js/card.js`, `js/video.js` | carton, affiche, vidéo |

Code sous licence MIT. Polices [Shrikhand](https://github.com/jonpinhorn/shrikhand) et [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk) sous licence SIL OFL 1.1. Projet indépendant, sans lien avec GitHub.
