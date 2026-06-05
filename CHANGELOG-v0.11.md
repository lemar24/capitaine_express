# Phase 9 - Tours partenaires, jantes, remise a zero (v0.11)

## 1. Tours partenaires sans surplus
Quand un tour est livre a un partenaire (BEAC, RAZEL, ACC...), le chauffeur ne verse
AUCUN surplus a la direction. Raison : c'est la direction qui negocie et fixe le prix
avec le partenaire, et ces montants sont confidentiels.

Concretement dans la saisie d'un tour :
- Si tu choisis un partenaire, les options "traversee ville" et "surplus" disparaissent
- Un message explique : "Tour partenaire - pas de surplus chauffeur"
- Ce tour compte 0 dans le versement attendu de la journee
- Le calcul de versement affiche separement les tours partenaires (a 0 FCFA)

## 2. Controle des jantes par roue
La page "Suivi des pneus" gere maintenant aussi les JANTES, pas seulement les pneus :
- Deux boutons : "Changement de pneu" et "Changement de jante"
- Une bascule Pneus / Jantes sur le schema du camion pour voir l'etat de chaque type
- Le selecteur pneu/jante est aussi dans le formulaire
- L'historique affiche le type (Pneu ou Jante) pour chaque changement
- Chacune des 10 positions a donc un suivi pneu ET un suivi jante independants

## 3. Remise a zero des donnees (script reset)
Nouveau script pour repartir propre apres tes tests. Depuis le dossier du projet :

  node server/reset-donnees.js test
     -> Efface uniquement la saisie quotidienne (journees, tours, depenses,
        pannes, versements, changements de pneus).
     -> GARDE ton parametrage : camions, chauffeurs, motoboys, catalogues,
        partenaires, types de tours, comptes, parametres.
     -> C'est CE QU'IL TE FAUT apres la phase de test.

  node server/reset-donnees.js tout
     -> Efface toutes les donnees metier y compris les referentiels,
        SAUF les comptes utilisateurs et les parametres.

Une sauvegarde de securite est creee automatiquement avant tout effacement
(dans data/backups/avant-reset-...).

## Installation
Migrations DB automatiques au demarrage (sans perte de donnees).
1. Ctrl + C
2. Decompresse capitaine-express-v0.11.zip
3. Copie en ecrasant (preserve node_modules/ et data/)
4. npm run dev
5. F5

Pas de nouvelle dependance npm.

## Pour tester
1. Saisie d'un tour AVEC partenaire -> surplus disparait, message affiche, versement = 0 pour ce tour
2. Saisie d'un tour SANS partenaire -> surplus 80k/90k comme avant
3. Suivi des pneus -> bouton "Changement de jante", bascule Pneus/Jantes sur le schema
4. Quand les tests sont finis : node server/reset-donnees.js test (repart propre)
