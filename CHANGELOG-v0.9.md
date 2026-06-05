# Phase 7 - Kilométrage, versement par zone, suivi des pneus (v0.9)

Cette version intègre tes retours de test sur le module Journée en cours.

## 1. Kilométrage
- Saisie km début / km fin de journée dans le détail
- Distance réelle calculée automatiquement (fin − début)
- Distance estimée par recoupement (nb tours × km de référence du type de tour)
- L'écart te permet de détecter les anomalies

## 2. Clarté de la date
- Bandeau de date proéminent en haut de chaque journée
- Devient vert « clôturée » quand verrouillée
- Plus de confusion entre hier et aujourd'hui pour la saisisseuse

## 3. Versement par zone (ville / hors-ville)
- Chaque tour = surplus fixe : 80 000 FCFA en ville, 90 000 FCFA hors-ville
- Case « Traversée de ville » dans la modal tour (vérifiable au GPS)
- Versement attendu = (tours ville × 80k) + (tours hors-ville × 90k)
- Montants configurables dans Paramètres

## 4. Suivi des pneus
- 10 positions (2 avant, 4 milieu, 4 arrière)
- Position obligatoire quand la panne concerne un pneu
- Nouvelle page « Suivi des pneus » : schéma visuel + historique par camion + dates

## Installation
Cette version contient des migrations DB automatiques (sans perte de données).
1. Ctrl + C
2. Décompresse capitaine-express-v0.9.zip
3. Copie en écrasant (préserve node_modules/ et data/)
4. npm run dev (les migrations s'appliquent au démarrage)
5. F5

Pas de nouvelle dépendance npm.

## Pour tester
1. Journée en cours → ouvre une journée → bandeau date visible
2. Renseigne le kilométrage → distance calculée
3. Ajoute un tour, coche/décoche « Traversée de ville » → surplus 80k/90k
4. Ajoute une panne « Changement de pneu » → champ position apparaît
5. Section Versement → montant attendu selon les tours
6. Suivi des pneus → schéma + historique du camion
7. Paramètres → ajuste les montants de surplus si besoin

## La suite
Après ton prochain test complet, dis-moi ce qui reste. Quand Capitaine Express
sera validé à 100%, on démarrera la plateforme Restaurant.
