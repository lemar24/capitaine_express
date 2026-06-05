# Phase 5 - Import des historiques (v0.7)

Cette version te permet de remonter tes rapports 2025-2026 dans l'appli pour avoir l'historique complet dans le dashboard et les rapports.

## L'idée

Tu as déjà des rapports mensuels pour 2025 et début 2026. Plutôt que de te demander de re-saisir journée par journée (impossible), je te propose un **import agrégé mensuel** : une ligne dans un Excel = un camion sur un mois. L'appli crée automatiquement une journée de synthèse au dernier jour du mois, avec les chiffres compactés. C'est suffisamment précis pour que le dashboard montre les bonnes tendances et que les rapports mensuels affichent les bons totaux.

## Ce qui arrive de nouveau

Nouvel item **Import historique** dans la sidebar sous *Système*. Quand tu cliques dessus, tu arrives sur une page guidée en 3 étapes :

### Étape 1 — Télécharger le modèle Excel

Un bouton *Télécharger le modèle* qui te fournit un fichier `modele-import-historique-capitaine-express.xlsx` avec :
- Une feuille **Import** avec les colonnes attendues : `mois`, `camion_numero`, `chauffeur_nom`, `nb_tours`, `recette`, `depenses`, `pannes_cout`, `versement`
- Trois lignes d'exemple à remplacer ou supprimer
- Une feuille **Instructions** qui explique chaque colonne en détail

### Étape 2 — Uploader ton fichier rempli

Un input fichier qui accepte `.xlsx`, `.xls` ou `.csv`. L'appli lit le fichier directement dans le navigateur (pas d'upload serveur).

### Étape 3 — Aperçu et validation

Avant l'import effectif, tu vois :
- Le nombre de lignes valides détectées
- La liste des problèmes éventuels (mois mal formaté, camion inexistant, etc.) avec le numéro de ligne
- Un aperçu des 5 premières lignes formaté lisiblement (mois en clair : « Janvier 2025 » au lieu de « 2025-01 », montants avec espaces)
- Bouton **Importer X lignes** quand tout est OK

### Résultat de l'import

Une fois lancé, tu vois :
- Combien de journées ont été créées
- Combien ont été ignorées (parce que déjà existantes pour ce mois et ce camion — protection anti-doublon)
- Combien d'erreurs serveur (avec le détail)

### Zone sensible

En bas de la page, une zone rouge **Effacer toutes les journées d'import** : si tu te trompes dans les chiffres et veux recommencer, ce bouton supprime uniquement les journées créées par import (marquées en interne), sans toucher à tes saisies quotidiennes normales.

## Comment ça marche en interne

Pour chaque ligne du fichier :
1. **Recherche du camion** par son numéro (il doit déjà exister)
2. **Recherche du chauffeur** par nom si fourni, sinon utilise un chauffeur générique « Chauffeur historique (import) » créé automatiquement
3. **Création d'une journée** au dernier jour du mois (`2025-01-31`, `2025-02-28`...), statut « cloturée »
4. **Création d'un tour** agrégé avec : `nombre = nb_tours`, `prix_unitaire = recette / nb_tours`, `montant_total = recette`
5. **Création d'une dépense** agrégée catégorie « autre » avec le montant total
6. **Création d'une panne** agrégée si `pannes_cout > 0`
7. **Création du versement** avec les montants fournis

Toutes ces entrées sont taggées avec un commentaire `"Import historique mensuel agrege"` pour pouvoir être identifiées et supprimées en masse si besoin.

## Installation chez toi

Procédure habituelle, **pas de nouvelle dépendance npm** cette fois (on réutilise xlsx déjà installé en v0.6) :

1. `Ctrl + C` dans le terminal
2. Décompresse `capitaine-express-v0.7.zip`
3. Copie en écrasant — préserve `node_modules/` et `data/capitaine-express.db`
4. `npm run dev`
5. F5 dans le navigateur

Tu dois voir « v0.7 · Phase 5 » dans la sidebar et l'item **Import historique** dans la section *Système*.

## Pour tester

1. Va dans **Import historique**
2. Clique **Télécharger le modèle** → un Excel se télécharge
3. Ouvre-le dans Excel. Regarde la feuille **Instructions** pour comprendre le format
4. Sur la feuille **Import**, remplace les 3 lignes d'exemple par tes vraies données (un mois à tester d'abord pour vérifier)
5. Sauvegarde le fichier
6. Reviens dans l'appli, clique **Sélectionner un fichier** et choisis ton Excel rempli
7. Vérifie l'aperçu (les chiffres, les mois lisibles, les éventuels problèmes signalés)
8. Si tout est bon → **Importer X lignes**
9. Va dans **Dashboard KPI** et étends la période à 12 ou 24 mois → tu verras la courbe d'évolution s'étendre dans le passé

Une fois confiant, tu peux préparer un fichier avec tous les mois de 2025 et début 2026 (12+ lignes par camion x 6 camions = 70-80 lignes) et tout importer d'un coup.

## Reste à venir

- **Authentification 2 comptes** (direction + saisisseuse)
- **Sauvegardes automatiques** vers Google Drive ou OneDrive
- **Module restaurant** (la 2e branche de ta structure)

À ce stade, l'outil couvre **100% du périmètre fonctionnel de Capitaine Express** : saisie quotidienne, vue mensuelle, rapports, analyses KPI, import des historiques. La suite c'est de la consolidation : sécurité, sauvegardes, et l'autre branche métier.
