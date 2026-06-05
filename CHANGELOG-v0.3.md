# Phase 1 complète - Pack des référentiels (v0.3)

## Nouveautés

Cinq nouveaux écrans entièrement fonctionnels qui complètent la phase de paramétrage :

### Affectations
- Liaison camion + chauffeur + motoboy avec dates de début et fin
- Auto-suggestion du motoboy rattaché quand on choisit le chauffeur
- Statut visuel "active" ou "archivée" calculé selon la date du jour
- Action "Clôturer" qui pose la date de fin à aujourd'hui en un clic
- Filtres : Actives / Archivées / Toutes
- Suppression définitive possible (pas de soft delete sur les affectations)

### Catalogue pièces
- Liste des pièces groupables par catégorie (mécanique, électrique, fluide, carrosserie, consommable, outil, autre)
- Barre de recherche par nom
- Filtres rapides par catégorie avec compteurs
- Édition du prix par défaut (avec archivage automatique de l'ancien prix dans l'historique)
- Ajout de nouvelles pièces depuis l'écran

### Catalogue pannes
- Liste des types de panne avec coût standard
- Avertissement automatique si des pannes sont sans coût standard
- Édition du coût (qui sera repris automatiquement lors de la saisie d'une panne du jour)
- Ajout de nouveaux types

### Partenaires
- Gestion des entreprises clientes (RAZEL, BEAC, ACC, H A O…)
- Types de relation : entreprise, institution, fournisseur, partenaire, autre
- Contact, téléphone cliquable, email
- Lien automatique vers les types de tours associés

### Types de tours
- Définition des différents types de tours réalisables
- Lien vers un partenaire spécifique si applicable
- Prix de vente par défaut (repris automatiquement à la saisie)
- Flag "pour le compte de la structure" qui distingue les tours dont le versement va à la structure

### Améliorations transversales
- Tableau de bord enrichi : 8 cartes statistiques cliquables (au lieu de 6)
- Compteur d'affectations actives en plus
- Toutes les sections de la barre de navigation sont désormais accessibles (sauf la saisie quotidienne et l'analyse qui restent pour la suite)

## Comment installer

1. **Arrête le serveur** : Ctrl+C dans le terminal VS Code
2. **Décompresse** `capitaine-express-v0.3.zip`
3. **Copie tout** depuis le dossier décompressé vers ton projet existant, en écrasant les fichiers
   - Préserve toujours `node_modules/` et `data/capitaine-express.db`
4. **Relance** `npm run dev`
5. **Rafraîchis** ton navigateur

Aucun nouveau paquet npm requis.

## Vérifications après mise à jour

- La barre de navigation à gauche affiche maintenant **Affectations**, **Catalogue pièces**, **Catalogue pannes**, **Partenaires**, **Types de tours** sans étiquette « bientôt »
- Le tableau de bord affiche 8 cartes statistiques cliquables
- Le bas de la sidebar indique « v0.3 · Phase 1 »

## Suite prévue (v0.4)

La phase 1 est terminée. La phase suivante attaque la **saisie journalière** :

- Écran journée du jour avec une carte par camion (comme dans la maquette validée au début)
- Sélection automatique du chauffeur via l'affectation en cours
- Ajout des tours du jour avec récupération auto du prix selon le type
- Ajout des dépenses et pannes du jour avec récupération auto des coûts catalogue
- Versement et clôture de la journée

Quand tu as renseigné toutes tes données (camions, chauffeurs, motoboys, affectations, vérifié les catalogues), on enchaîne avec la saisie journalière qui est le module le plus utilisé au quotidien.
