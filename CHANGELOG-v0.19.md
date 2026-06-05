# Phase 16 - Affichage des pannes corrige (v0.19)

Correction de l'affichage des pannes signale apres test.

## 1. Pannes dans la saisie journaliere (module en cours)
Les pannes n'apparaissaient pas sur la page "Saisie journaliere" (ni dans les
indicateurs du haut, ni dans les cartes des camions), alors que le total etait
pourtant calcule cote serveur.

Corrige :
- Nouvel indicateur "Pannes" dans la barre du haut (total du jour)
- Chaque carte camion affiche maintenant : Tours · Recette · Depenses · Pannes ·
  Versement
- Visible aussi bien pour la direction que pour la saisisseuse

## 2. Somme des pannes dans le rapport mensuel
Dans le tableau principal du rapport, la colonne Pannes de la ligne "Total"
affichait un tiret au lieu de la somme -> on ne pouvait pas voir le total des
pannes. Corrige : le total des pannes s'affiche maintenant.

De plus, la table "Pannes du mois" a maintenant une ligne "Total pannes" (nombre
et cout total cumules).

## Installation
1. Ferme la fenetre du lanceur
2. Decompresse, copie en ecrasant (preserve node_modules/ et data/)
3. Double-clique "Mettre a jour apres nouvelle version.bat"
4. Relance "Demarrer Capitaine Express.bat"

## Pour verifier
1. Saisie journaliere : ajoute une panne a un camion -> elle apparait dans la
   carte du camion et dans l'indicateur "Pannes" en haut
2. Rapport mensuel : la ligne Total montre la somme des pannes, et la table
   "Pannes du mois" a une ligne de total
