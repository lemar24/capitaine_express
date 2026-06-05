# Phase 3 - Analyse et rapports (v0.5)

L'appli devient un vrai outil de pilotage : tu ne fais plus seulement saisir au quotidien, tu peux aussi analyser et imprimer des rapports propres.

## Ce qui arrive de nouveau

### Vue mensuelle

Nouvel item dans la sidebar sous *Saisie quotidienne*. Un tableau synoptique format **calendrier** :

- En ligne : les **jours du mois** (1 à 28/30/31 selon le mois), avec le jour de la semaine en abréviation
- En colonne : tes **camions actifs**
- À l'intersection : nombre de tours et recette du jour pour ce camion
- **Code couleur** : vert pour clôturée, orange pour en cours, gris pour pas de saisie
- Les week-ends sont visuellement distingués (fond gris léger)
- Une **ligne « Total »** en bas pour le total par camion sur le mois
- Une **colonne « Total »** à droite pour le total par jour tous camions confondus
- Navigation **Mois précédent / Mois suivant / Ce mois**
- Clic sur une cellule remplie → ouvre la page détail de cette journée pour consultation ou correction

### Rapport mensuel

Nouvel item dans la sidebar sous *Analyse*. C'est la version formatée et imprimable qu'on avait validée dans la maquette du début :

**En-tête** avec le mois, le nombre de camions actifs, le nombre de jours travaillés et la date de génération.

**4 cartes KPI** en gros :
- Chiffre d'affaires (avec évolution % vs mois précédent)
- Charges totales (avec part en % du CA)
- Bénéfice net (vert si positif, rouge si négatif, avec évolution %)
- Tours réalisés (avec moyenne par camion)

**Tableau récapitulatif par camion** : Jours actifs, Tours, Recette, Dépenses, Pannes, Bénéfice (coloré). Ligne « Total » en pied.

**Détail des tours et dépenses** : pour chaque camion ayant tourné, deux mini-tableaux côte à côte :
- Répartition des tours par type (Tour normal, BEAC, ACC, etc.)
- Répartition des dépenses par catégorie (achat sable, carburant, pièces, etc.)

**Pannes du mois** : tableau récapitulatif n'apparaît que s'il y a eu des pannes.

**Synthèse automatique** dans un encadré bleu en bas qui pointe :
- Le camion avec le meilleur bénéfice
- Le camion avec la plus grosse dépense
- L'évolution du CA et du bénéfice vs mois précédent
- Le coût moyen et la recette moyenne par tour

### Impression PDF

Bouton « Imprimer / PDF » en haut à droite. Au clic :
- La sidebar et les contrôles disparaissent
- La mise en page passe en format A4 propre
- Tu choisis « Enregistrer au format PDF » dans la boîte d'impression de Chrome/Edge
- Tu obtiens un PDF prêt à envoyer au promoteur, archiver, ou partager

Les sauts de page sont automatiques pour ne pas couper les tableaux en deux.

## Comportements intelligents

- **Évolution vs mois précédent** : calculée automatiquement. Si le mois précédent n'a pas de données, l'évolution est masquée plutôt que d'afficher quelque chose d'incohérent.
- **Sections vides** : les tableaux sans données ne sont pas affichés (ex : section Pannes absente si aucune panne).
- **Couleurs sémantiques** : bénéfice positif en vert, négatif en rouge. Évolution positive en vert, négative en rouge.
- **Format des nombres** : tous les montants sont formatés avec espaces de milliers à la française, et alignés à droite dans les colonnes numériques.

## Installation chez toi

Procédure habituelle :

1. **Arrête le serveur** : `Ctrl + C` dans le terminal VS Code
2. **Décompresse** `capitaine-express-v0.5.zip` quelque part
3. **Copie tous les fichiers** vers ton projet existant en écrasant — préserve `node_modules/` et `data/capitaine-express.db`
4. **Relance** `npm run dev`
5. **Rafraîchis** ton navigateur (F5)

Pas de nouveau paquet npm. La sidebar doit afficher « v0.5 · Phase 3 » et tu dois voir « Vue mensuelle » sous *Saisie quotidienne* et « Rapport mensuel » sous *Analyse*, tous deux sans étiquette « bientôt ».

## Pour tester en conditions réelles

Si tu as déjà saisi des journées dans la v0.4, elles apparaîtront automatiquement. Sinon :

1. Va dans **Journée en cours** et saisis 2 ou 3 journées tests
2. Va dans **Vue mensuelle** : tu vois tes journées dans la grille
3. Clique une cellule → tu retombes sur la page détail
4. Va dans **Rapport mensuel** : le rapport s'affiche avec KPI + tableau + synthèse
5. Clique sur **Imprimer / PDF** : la boîte d'impression du navigateur s'ouvre, choisis « Enregistrer au format PDF »

Si tu veux tester la comparaison mois précédent, saisis une journée fictive dans le mois passé pour que le calcul d'évolution puisse se faire.

## Reste à venir (v0.6+)

- **Dashboard KPI avec graphiques** : courbes d'évolution sur 12 mois, analyses par chauffeur et par type de panne (nécessite la lib recharts)
- **Import des rapports historiques 2025 et début 2026** depuis fichiers Excel
- **Authentification 2 comptes** : direction (complet) + saisisseuse (saisie uniquement)
- **Sauvegardes automatiques** vers cloud (Google Drive, OneDrive…)
- **Module restaurant** (l'autre branche de ta structure avec les 6 serveuses)

À ce stade, l'appli est pleinement utilisable pour remplacer le cahier de la saisisseuse **et** produire les rapports mensuels au format clair que ton promoteur peut lire.
