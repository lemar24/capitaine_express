# Phase 2 - Saisie journalière (v0.4)

C'est la version où l'appli devient vraiment utile au quotidien. La saisisseuse peut désormais arrêter le cahier papier.

## Ce que tu peux faire maintenant

### Écran « Journée en cours »

Tu choisis une date (par défaut aujourd'hui) et tu vois :
- 4 cartes KPI synthétiques : Tours du jour, Recette brute, Dépenses, Versement reçu
- Une carte par camion actif avec :
  - Chauffeur et motoboy auto-déduits de l'affectation en cours
  - Statut visuel : Pas démarré, En cours, Clôturé, Sans affectation
  - Stats compactes : tours, recette, dépenses, versement
- Bouton « Démarrer la journée » qui crée la journée et bascule la carte en mode actif

Navigation rapide : Veille / Lendemain / Aujourd'hui en un clic.

### Page détail d'une journée

Clic sur une carte de camion → vue détaillée avec trois sections :

**Tours du jour**
- Ajout d'un tour avec auto-remplissage du prix unitaire depuis le type de tour
- Auto-association au partenaire si le type est lié à un partenaire
- Calcul automatique du montant total (nombre × prix unitaire)
- Édition et suppression d'un tour

**Dépenses du jour**
- 13 catégories pré-définies (achat sable, carburant, frais route, pièce, entretien, lavage, vidange, soudure, remorquage, salaire, M.O. mécanicien, M.O. électricien, autre)
- Si catégorie « pièce » : sélection depuis le catalogue avec auto-remplissage du prix
- Calcul automatique du montant (quantité × prix unitaire)
- Case à cocher « prélevé sur recette » qui impacte le versement attendu
- Édition et suppression

**Pannes du jour**
- Sélection depuis le catalogue avec auto-remplissage du coût standard
- Coût modifiable ponctuellement
- Édition et suppression

### Versement de fin de journée

Bloc dédié en bas de la page détail :
- Calcul automatique : recette brute – dépenses prélevées = versement attendu
- Saisie du montant reçu
- Calcul de l'écart avec alerte visuelle si différent
- Sélection du mode de paiement (cash, Orange Money, MTN MoMo, virement, chèque, mixte)
- Commentaire libre

### Clôture de journée

Une fois le versement saisi, bouton « Clôturer la journée » qui verrouille toutes les saisies. Reversible : bouton « Rouvrir » pour modifier après coup si nécessaire.

## Comportements intelligents

- **Pas d'affectation** = la carte le signale et le bouton démarrer est désactivé. Il faut d'abord créer une affectation dans la section dédiée.
- **Une seule journée par camion par date** : le schéma impose cette unicité, donc pas de doublons possibles.
- **Versement recalculé côté serveur** à chaque enregistrement, par cohérence : les montants affichés sont toujours basés sur ce qui est réellement en base.
- **Édition impossible quand clôturée** : tous les boutons d'ajout/modification disparaissent quand la journée est verrouillée.

## Installation chez toi

1. **Arrête le serveur** : Ctrl+C dans le terminal VS Code
2. **Décompresse** `capitaine-express-v0.4.zip`
3. **Copie tous les fichiers** vers ton projet existant en écrasant — préserve `node_modules/` et `data/capitaine-express.db`
4. **Relance** `npm run dev`
5. **Rafraîchis** ton navigateur (F5)

Aucun nouveau paquet npm. Tu peux vérifier que tu es bien sur la v0.4 en regardant le bas-gauche de la sidebar : la version doit afficher « v0.4 · Phase 2 ».

Note importante : si le compteur « Affectations actives » du tableau de bord affichait « — » sur ta v0.3, ce sera réglé après cette mise à jour (le serveur sera bien restarté avec les bons endpoints).

## Pour tester en conditions réelles

Une fois la v0.4 installée, la séquence à suivre pour un test bout en bout :

1. Aller dans **Camions** et créer un camion test si pas déjà fait
2. Aller dans **Chauffeurs** et créer un chauffeur si pas déjà fait
3. Optionnel : créer un **motoboy** rattaché au chauffeur
4. Aller dans **Affectations** et créer l'affectation camion ↔ chauffeur ↔ motoboy
5. Aller dans **Journée en cours**
6. La carte de ton camion doit afficher le chauffeur affecté, statut « Pas démarré »
7. Cliquer **Démarrer la journée**
8. La carte bascule en « En cours ». Cliquer dessus pour ouvrir le détail
9. Ajouter 1 ou 2 tours, 1 ou 2 dépenses, 1 panne
10. Saisir le versement, voir l'écart calculé automatiquement
11. Cliquer **Clôturer la journée**
12. Revenir à la liste des camions, vérifier que la carte affiche « Clôturée »

## Suite (v0.5)

La phase 2 est terminée — l'outil est utilisable au quotidien. Reste à construire la partie **Analyse et rapports** :

- **Rapport mensuel** : génération PDF + Excel au format clarifié qu'on avait validé ensemble
- **Vue mensuelle** : tableau synoptique de toutes les journées du mois
- **Dashboard KPI** : analyses transverses (par camion, par chauffeur, par type de panne, comparaisons temporelles)
- **Import des rapports historiques** (Excel 2025 et début 2026)

Et la finition (v0.6) :
- Authentification 2 comptes (direction + saisisseuse)
- Sauvegardes automatiques vers cloud
- Module restaurant (l'autre branche de ta structure)
