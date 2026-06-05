# Phase 12 - Déploiement : version installable + en ligne (v0.14)

Cette version prépare deux façons d'utiliser l'application au-delà du mode
développement.

## A. Version installable Windows (semi-offline) -- RECOMMANDÉE
Une vraie application Windows : icône sur le bureau, double-clic, ça s'ouvre tout
seul, SANS terminal et SANS internet. Les données restent sur l'ordinateur.

Pour fabriquer l'installateur (sur une machine Windows avec Node + outils C++) :
  npm install
  npm run app:build
-> produit "Capitaine Express Setup 0.14.0.exe" dans le dossier installeur/

Bonus : quand l'appli tourne, elle est aussi accessible depuis un téléphone sur le
MÊME WiFi (voir le guide).

## B. Version en ligne (accès à distance)
Un Dockerfile prêt à l'emploi permet d'héberger l'appli sur internet (Render,
Railway, VPS...). Nécessite un disque persistant monté sur /data.

## Sous le capot
- Mode production : un seul processus sert l'appli compilée + l'API sur le même port
- Le chemin de la base est configurable (CAPITAINE_DATA_DIR) -> données dans un
  dossier modifiable quand l'appli est installée
- Le serveur écoute aussi sur le réseau en production (accès WiFi / en ligne)
- Application Electron (electron/main.js) qui démarre le serveur et ouvre la fenêtre

## Le guide complet
Le fichier GUIDE-DEPLOIEMENT.md (inclus) explique pas à pas :
- comment fabriquer et installer la version Windows
- comment mettre en ligne
- où sont les données, comment accéder depuis un téléphone
- quelle version choisir selon le besoin

## Note d'honnêteté
Chaque machine installée a sa propre base (offline = fiable). Le partage entre
plusieurs machines passe par la version en ligne. Une vraie synchronisation
automatique multi-machines hors-ligne est un chantier séparé, à envisager plus tard.

## Installation de cette mise à jour (mode dev habituel)
1. Ctrl + C
2. Décompresse capitaine-express-v0.14.zip
3. Copie en écrasant (préserve node_modules/ et data/)
4. npm install   (pour récupérer les nouveaux outils, optionnel si tu restes en dev)
5. npm run dev
