# Phase 21 - Rapport annuel, modules par utilisateur, versement au titulaire (v0.24)

## 1. Rapport annuel
Nouveau menu **"Rapport annuel"** dans Analyse (direction).
- KPIs sur 12 mois : CA, depenses variables, depenses fixes (pannes), benefice net
- Comparaison automatique avec l'annee precedente (variation en %)
- Tableau mois par mois avec ligne TOTAL
- Graphiques barres : CA mensuel + benefice net mensuel
- Detail par camion sur l'annee (tours, journees, CA, charges, benefice)
- Export Excel avec 2 feuilles (Annee, Par camion)
- Boutons annee precedente / suivante

## 2. Modules par utilisateur
Direction peut maintenant choisir exactement quels modules une saisisseuse
peut voir et utiliser.

- Au formulaire de creation d'utilisateur : **cases a cocher** pour chaque
  module (Saisie journaliere, Rapports, Stock, Dashboard...)
- Sur les comptes existants : nouveau bouton **"Modules"** qui ouvre une
  modale d'edition
- Boutons "Tout cocher" / "Tout decocher" pour aller vite
- Si rien n'est coche : ensemble par defaut (saisie, camions, chauffeurs,
  motoboys, affectations, partenaires, types tours, catalogue pannes, mois,
  pneus)
- **Parametres et Import restent toujours direction-seule**, quoi qu'il
  arrive (impossible a accorder)

Les saisisseuses existantes gardent leur acces actuel (compatibilite).

## 3. Versements crédités au titulaire
Les versements sont maintenant attribues au **chauffeur titulaire** du
camion, meme quand le mercenaire conduisait ce jour-la.

- **Versements par camion** (filtre) : nouvelle colonne "Titulaire (compte
  du versement)". Si le mercenaire conduit, la mention "(mercenaire au
  volant ce jour)" apparait en dessous du nom du titulaire.
- Nouveau bloc **"Totaux par titulaire"** en bas du filtre : agrege tous
  les versements par titulaire (peu importe qui conduisait)
- **Detail journee** : si le mercenaire conduit, un bandeau bleu rappelle
  "Ce versement sera comptabilise au compte du titulaire [Nom]"
- Pas de changement au stockage : la journee garde bien chauffeur_id =
  qui conduisait (pour les surplus, km, tours, etc.). L'attribution se fait
  au moment de l'affichage et de l'agregation.

## Installation
1. Ferme la fenetre du lanceur
2. Decompresse, copie en ecrasant (preserve node_modules/ et data/)
3. Double-clique "Mettre a jour apres nouvelle version.bat"
4. Relance "Demarrer Capitaine Express.bat"

Migration auto : colonne `users.modules_autorises` ajoutee.

## Pour vérifier
1. Menu Analyse > **Rapport annuel** : verifie les 12 mois affiches
2. Parametres > Comptes utilisateurs : cree un nouveau compte saisisseuse,
   coche seulement quelques modules -> connecte-toi avec ce compte, verifie
   que seuls ces modules apparaissent dans la sidebar
3. Sur un compte saisisseuse existant : bouton "Modules" pour ajuster
4. Versements par camion : pour un camion ou tu as un mercenaire, regarde
   les jours mercenaire -> colonne Titulaire montre bien le nom du
   titulaire
