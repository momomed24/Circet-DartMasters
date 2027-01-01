# NejjarNite

Jeu original de type battle royale, jouable dans le navigateur (mobile et ordinateur) contre des bots.
Première page : le salon. Chacun choisit, appuie sur PRÊT ; la partie démarre quand tout le monde a confirmé.

Personnages : Malek, Jennah, Mjido, Mohammed, Sandy, Rayen, Jassim, Sajeed, Hilal.

Coffres : une arme et deux soins. Inventaire de 5 cases. Constructions modifiables (fenêtre, porte, muret, trappe, rotation) ou destructibles.

Véhicules : voitures et motos à conduire. Pouvoirs et tenues en boutique.

En ligne : jusqu'à 9 appareils avec un code de partie (liaison directe entre appareils, mise en relation par le service public PeerJS). L'hôte doit garder son écran allumé.

Progression sauvegardée sur l'appareil : niveaux (XP), défis qui rapportent des pièces, boutique de tenues et de pioches. Aucun argent réel.

La partie commence dans un bus volant : saute quand tu veux, pilote ta chute, ouvre le planeur. Île de 640 m, 9 lieux, jusqu'à 49 bots. Toucher la mini-carte l'agrandit.

## Lancer
Les modules JavaScript exigent un serveur web : `python3 -m http.server` dans ce dossier, puis http://localhost:8000.
Une fois publié (GitHub Pages ou hébergement classique), ouvrir `/jeu/`.

## Rendu
| Effet | Où |
|---|---|
| Matériaux PBR, normal mapping | sol, bois, brique, pierre, métal (textures générées par le code) |
| Alpha mapping | feuillage et herbe |
| Shadow mapping | soleil, ombres douces qui suivent le joueur |
| Éclairage par image | le ciel pré-filtré éclaire la scène |
| Émissif | fenêtres, coffres, armes, phares, visières |
| Réflexion planaire | mer et étangs (désactivée en mode « Fluide ») |
| Particules GPU | tirs, impacts, butin, poussières |
| Vernis (clearcoat) | voitures, armes, armures |
| Lumière volumétrique | rayons de soleil (approximation par nappes lumineuses, légère pour mobile) |

Three.js r170 (licence MIT) est inclus dans `vendor/`.
