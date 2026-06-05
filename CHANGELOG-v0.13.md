# Phase 11 - Module Stock (v0.13)

Le catalogue de pièces (qui ne servait à rien) est remplacé par un vrai module
d'inventaire : "Stock & pièces" dans la sidebar (accès direction).

## Comment ça marche

### Articles
Crée des articles à suivre (filtres, huile, pièces, consommables...) avec :
- une unité (pièce, litre, kg...)
- un seuil d'alerte (reçois un signal quand le stock passe en dessous)
- un stock initial et un prix moyen de départ (optionnels)

### Achat (entrée en stock)
Quand tu achètes une pièce, tu enregistres l'achat :
- quantité, prix unitaire, fournisseur, date
- le stock augmente automatiquement
- le prix moyen est recalculé en moyenne pondérée
- le coût total est compté comme une dépense d'approvisionnement

### Sortie (utilisation)
Quand une pièce est utilisée (réparation d'un camion) :
- quantité, motif, camion concerné (optionnel), date
- le stock diminue automatiquement
- impossible de sortir plus que le stock disponible

### Suivi
- Tableau des articles avec stock actuel, prix moyen, valeur, et alerte stock bas
- 4 indicateurs en haut : articles suivis, valeur du stock, achats du mois, articles en alerte
- Historique complet des mouvements (entrées/sorties), filtrable par article
- Tout mouvement est annulable (le stock se réajuste)

## Permissions
Le module Stock est réservé à la direction pour cette première version.
(On pourra autoriser la saisisseuse à faire seulement les sorties plus tard.)

## Installation
Migration automatique (création des tables stock au démarrage).
1. Ctrl + C
2. Décompresse capitaine-express-v0.13.zip
3. Copie en écrasant (préserve node_modules/ et data/)
4. npm run dev
5. F5

## Pour tester
1. Sidebar > Stock & pièces
2. "Nouvel article" : crée par ex. "Filtre à huile", unité pièce, seuil d'alerte 2
3. "Enregistrer un achat" : 10 pièces à 5000 -> stock passe à 10
4. Refais un achat : 10 à 7000 -> stock 20, prix moyen devient 6000 (pondéré)
5. Sur la ligne de l'article : "− Sortie" de 19 -> stock 1, badge "stock bas" apparaît
6. Clique l'icône liste pour voir l'historique des mouvements de cet article
7. Vérifie les indicateurs en haut (valeur du stock, achats du mois, alertes)
