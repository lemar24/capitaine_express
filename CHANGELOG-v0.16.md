# Phase 13 - Catégories, confidentialité, filtres, reset (v0.16)

Cette version intègre tes retours après test.

## 1. Module catégories de dépenses
Nouveau menu "Catégories de dépenses" (Référentiels, direction). Tu peux créer,
renommer et supprimer les catégories proposées lors de la saisie d'une dépense.
La saisie utilise désormais ces catégories au lieu d'une liste figée.

## 2. Bénéfice partenaire masqué à la saisisseuse
La saisisseuse peut choisir un partenaire et noter le tour, mais ne voit AUCUNE
information stratégique : ni le bénéfice, ni le fond de brousse. Ces montants
n'apparaissent que pour la direction (dans la saisie du tour et dans le versement).

## 3. Filtre des versements par camion
Nouveau menu "Versements par camion" (Analyse, direction). Choisis un camion et une
période (boutons rapides 2/3/7/30 derniers jours, ou dates personnalisées) pour voir
l'argent versé, attendu, et l'écart, jour par jour avec les totaux.

## 4. Remise à zéro depuis l'application (marche en ligne)
Dans Paramètres > "Zone de danger" (direction) : un bouton de réinitialisation qui
- demande de taper REINITIALISER pour confirmer,
- fait une sauvegarde automatique avant d'effacer,
- propose deux modes : effacer seulement la saisie (garder le paramétrage), ou tout
  effacer sauf les comptes et paramètres.
Pratique quand l'appli est en ligne (pas besoin de terminal) pour repartir propre
avant de saisir les vraies données.

## 5. Pannes = charges (clarifié)
Une note rappelle dans la section pannes que les pannes sont automatiquement comptées
dans les charges (bilans et rapports). Pas besoin de les ressaisir en dépense.
On garde les pannes dans une section séparée pour le suivi mécanique par camion.

## Rappel sur le fond de brousse
Les 250 000 sont donnés une seule fois (fonds de roulement que le chauffeur garde),
ce n'est pas par tour. Le versement = somme des surplus de chaque tour. Le modèle est
conforme à ça.

## Installation
Migration automatique (table catégories + retrait de la contrainte sur les dépenses,
sans perte de données).
1. Ctrl + C (ou ferme la fenêtre du lanceur)
2. Décompresse, copie en écrasant (préserve node_modules/ et data/)
3. Double-clique "Mettre a jour apres nouvelle version.bat" (ou npm run build)
4. Relance "Demarrer Capitaine Express.bat"

## Pour tester
1. Catégories de dépenses -> crée "Gardiennage", puis ajoute une dépense avec
2. Connecte-toi en saisisseuse -> tour partenaire : aucun bénéfice visible
3. Versements par camion -> choisis un camion + "3 derniers jours"
4. Paramètres > Zone de danger -> teste un reset "saisie" (tape REINITIALISER)
