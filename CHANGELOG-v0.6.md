# Phase 4 - Dashboard KPI et export Excel (v0.6)

L'appli devient un vrai outil de pilotage stratégique : tu peux maintenant voir tes tendances en un coup d'œil, comparer tes camions visuellement, identifier où va l'argent.

## Ce qui arrive de nouveau

### Dashboard KPI

Nouvel item dans la sidebar sous *Analyse*. Une page dense d'analyses sur 3, 6, 12 ou 24 mois (sélecteur de période en haut à droite) :

**4 cartes KPI principales** :
- Chiffre d'affaires (avec moyenne mensuelle)
- Charges totales (avec part en % du CA)
- Bénéfice net (avec marge globale en %)
- Tours réalisés (avec moyenne par journée)

**Évolution mensuelle CA et bénéfice** : courbe sur la période choisie avec 3 lignes superposées (CA bleu, bénéfice vert, charges rouge en pointillés). Tu vois instantanément si ton activité progresse ou stagne.

**Nombre de tours par mois** : histogramme bleu mois par mois. Pratique pour voir la saisonnalité.

**Répartition des dépenses** : camembert qui décompose tes charges par catégorie (carburant, sable, pièces, entretien, etc.) avec les pourcentages. Tu vois immédiatement où va l'argent.

**Performance par camion** : histogramme horizontal qui compare le CA et le bénéfice de chacun de tes camions. Tu identifies vite qui rapporte le plus.

**Top pannes par coût** : tableau qui liste les types de pannes les plus coûteuses, avec nombre d'occurrences, coût total et coût moyen.

**Bloc "À retenir"** en pied : synthèse compacte avec icônes :
- Meilleur camion (CA)
- Plus grosse dépense (% des charges)
- Coût total des pannes (% des charges)
- Marge moyenne sur la période

### Export Excel du rapport mensuel

Le bouton **Exporter Excel** est maintenant disponible dans la page Rapport mensuel (à côté du bouton Imprimer / PDF). Au clic, télécharge un fichier `.xlsx` avec 5 feuilles bien structurées :

- **Synthèse** : KPIs, évolution vs mois précédent, faits marquants
- **Détail par camion** : ligne par camion avec immatriculation, chauffeur, jours, tours, recette, dépenses, pannes, bénéfice
- **Tours** : toutes les lignes de tours par camion et par type
- **Dépenses** : toutes les dépenses par catégorie et par camion
- **Pannes** : uniquement si des pannes ont été saisies

Le fichier est nommé automatiquement `rapport-capitaine-express-2026-05.xlsx`.

## Installation chez toi

C'est la première version qui demande des **nouvelles librairies**. Procédure :

1. **Arrête le serveur** dans le terminal (`Ctrl + C`)
2. **Décompresse** `capitaine-express-v0.6.zip`
3. **Copie tous les fichiers** vers ton projet existant en écrasant — préserve `node_modules/` et `data/capitaine-express.db`
4. **Installe les nouvelles dépendances** :
   ```
   npm install
   ```
   Cette commande va lire le `package.json` mis à jour et installer `xlsx` et `recharts` automatiquement. Ça prend 30 secondes.
5. **Relance** : `npm run dev`
6. **Rafraîchis** ton navigateur (F5)

Tu dois voir « v0.6 · Phase 4 » dans la sidebar, et le Dashboard KPI doit être actif (plus d'étiquette « bientôt »).

## Pour tester

Si tu as déjà saisi des journées, va directement dans **Dashboard KPI** et tu verras tes données analysées sous forme de graphiques. Sinon :

1. Saisis quelques journées dans **Journée en cours** avec tours, dépenses, éventuellement des pannes
2. Va dans **Dashboard KPI** → la courbe d'évolution se remplit, les camions apparaissent dans le comparatif
3. Change la période (3 / 6 / 12 / 24 mois) en haut à droite pour voir comment les graphiques s'adaptent
4. Va dans **Rapport mensuel** → clique sur **Exporter Excel** → un fichier `.xlsx` se télécharge
5. Ouvre le fichier dans Excel (ou LibreOffice/Google Sheets) → tu vois les 5 feuilles bien rangées

## Reste à venir (v0.7+)

- **Import des historiques Excel 2025-2026** : un écran d'upload où tu déposes tes anciens fichiers et l'appli les digère pour avoir tout l'historique en base
- **Authentification 2 comptes** : direction (accès complet) + saisisseuse (saisie uniquement)
- **Sauvegardes automatiques** vers cloud (Google Drive, OneDrive…)
- **Module restaurant** (l'autre branche de ta structure avec les 6 serveuses)

À ce stade, l'appli est **complète pour le pilotage opérationnel et stratégique** de Capitaine Express. Tu peux :
- Saisir le quotidien en autonomie totale (toi ou la saisisseuse)
- Sortir des rapports mensuels propres pour le promoteur (PDF + Excel)
- Voir tes tendances sur 12-24 mois pour anticiper

Bravo, on arrive sur quelque chose de très utilisable !
