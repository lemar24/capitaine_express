# Phase 10 - Fond de brousse et bénéfice partenaire (v0.12)

## Bénéfice clair sur les tours partenaires

Nouvelle logique pour les tours livrés aux partenaires (BEAC, RAZEL, ACC...) :

- On introduit le **fond de brousse** : le capital nécessaire pour aller acheter
  le produit (250 000 FCFA par défaut, modifiable dans Paramètres).
- Pour un tour partenaire, peu importe le prix négocié (confidentiel, fixé par
  la direction), on considère le fond de brousse comme la part "capital", et
  **tout le reste est compté comme bénéfice**.
- Exemple : prix négocié 400 000, fond de brousse 250 000 -> bénéfice = 150 000 par tour.
- Le bénéfice n'est jamais négatif (si le prix est sous le fond de brousse, bénéfice = 0).

### Où ça apparaît
- **Saisie d'un tour partenaire** : la modal affiche le bénéfice estimé en direct
  (prix - fond de brousse).
- **Versement de fin de journée** : une ligne verte montre le bénéfice réalisé
  sur les tours partenaires du jour.
- **Rapport mensuel** : nouvelle colonne "Dont partenaires" dans le tableau par
  camion, et dans l'export Excel. On voit enfin clairement combien rapportent
  les partenaires.

### Réglage
Paramètres > Montants de versement : nouveau champ "Fond de brousse" configurable.

## Installation
Migration automatique (le réglage fond_de_brousse = 250000 est créé au démarrage).
1. Ctrl + C
2. Décompresse capitaine-express-v0.12.zip
3. Copie en écrasant (préserve node_modules/ et data/)
4. npm run dev
5. F5

## Pour tester
1. Saisie d'un tour avec partenaire + un prix (ex. 400000) -> bénéfice estimé 150000 affiché
2. Section versement -> ligne verte "Bénéfice sur tours partenaires"
3. Rapport mensuel -> colonne "Dont partenaires"
4. Paramètres -> ajuste le fond de brousse si besoin
