# Phase 8 - Corrections et améliorations de saisie (v0.10)

Cette version corrige les bugs et intègre les demandes de ton dernier test.

## 1. Bug du nombre de tours corrigé
Les bilans comptaient le nombre de lignes au lieu de la quantité. Désormais un tour
avec nombre=2 compte bien 2 partout (détail journée, vue mensuelle, rapports).

## 2. Kilométrage simplifié
Un seul champ « km parcourus » rapporté par le chauffeur (plus de compteur début/fin).
Comparé à l'estimation : 160 km par tour par défaut (au lieu de 30), modifiable dans
Types de tours. L'écart signale si le chauffeur sous-déclare.

## 3. Versement par tour modifiable
- 80 000 FCFA en ville, 90 000 (ou plus) hors-ville
- Le montant est éditable tour par tour dans la modal (hors-ville peut être 90k, 95k...)
- Les montants par défaut sont configurables dans Paramètres > Montants de versement

## 4. Pannes avec quantité
Champ « nombre » pour saisir plusieurs fois la même panne. Les pannes comptent comme
charges dans tous les bilans. Un badge "× N" s'affiche sur les pannes multiples.

## 5. Dépenses
Ajout / modification / suppression fonctionnent comme pour les pannes.

## 6. Suivi des pneus - vraie action
La page « Suivi des pneus » a maintenant un bouton « Enregistrer un changement de pneu » :
position (10 emplacements), date, coût, marque, motif, kilométrage. L'historique fusionne
ces enregistrements directs ET les pannes pneus saisies dans les journées (badge "via journée").
Les changements directs sont supprimables ; ceux venant d'une journée se gèrent depuis la journée.

## 7. Gestion des comptes (Admin)
Dans Paramètres (direction uniquement) : création, désactivation et suppression de comptes
saisisseuse ou direction. Garde-fous : impossible de supprimer le dernier compte direction
ou son propre compte.

## Installation
Migrations DB automatiques au démarrage (sans perte de données).
1. Ctrl + C
2. Décompresse capitaine-express-v0.10.zip
3. Copie en écrasant (préserve node_modules/ et data/)
4. npm run dev
5. F5

Pas de nouvelle dépendance npm.

## Pour tester
1. Journée : ajoute un tour avec nombre=2 → le bilan affiche bien 2 tours
2. Coche/décoche « dépassé la ville » → surplus 80k/90k, et modifie-le manuellement
3. Ajoute une panne avec nombre=3 → badge ×3, comptée comme charge
4. Renseigne les km parcourus → comparaison avec l'estimation (160/tour)
5. Suivi des pneus → bouton « Enregistrer un changement » → remplis et valide
6. Paramètres → crée un compte saisisseuse, teste la connexion, puis supprime-le
7. Paramètres → ajuste les montants de surplus

## Prochaine étape : module STOCK
Le catalogue de pièces actuel sera remplacé par un vrai module d'inventaire :
achat d'une pièce → entrée en stock → comptée comme dépense → sortie quand utilisée.
C'est un module conséquent, on l'attaque en focus dédié après validation de cette v0.10.
