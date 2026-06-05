# Phase 18 - Refonte financiere + lien stock/pannes (v0.21)

Refonte profonde apres test avec la comptable. **Migration auto** : ne rien faire,
les colonnes nouvelles sont creees automatiquement au demarrage.

## 1. Vrai chiffre d'affaires
"Recette brute" devient "Chiffre d'affaires" et calcule la vraie vente :
  CA = somme des montants reels de tours (prix de vente x nombre)
Avant : 3 tours sable affichaient 490k (capital 250k + surplus 240k) -> illusion.
Maintenant : 3 tours sable affichent 990k (3 x 330k) -> vrai CA. La comptable a
enfin ce dont elle a besoin pour son travail.

## 2. Bénéfice unifié
"Bénéfice direction" disparait, fondu dans "Bénéfice net" qui devient l'unique
indicateur. Calcul correct :
  Benefice net = CA - achat sable - depenses variables - depenses fixes (pannes)
              = surplus + benefice partenaire - depenses - pannes

## 3. Nouveaux libellés partout
- Recette brute -> Chiffre d'affaires
- Depenses -> Depenses variables
- Pannes -> Depenses fixes (pannes)
Appliques sur saisie journaliere, detail camion, rapport mensuel, dashboard,
export Excel.

## 4. Tableau de bord compréhensible
Le detail journee montre maintenant la **chaine de calcul** complete :
  Chiffre d'affaires
  - Achat sable (nb tours x fond de brousse)
  = Marge brute
  - Depenses variables
  - Depenses fixes (pannes)
  = Benefice net (ou montant a remettre pour la saisisseuse)
Plus de mystere sur l'origine des chiffres.

## 5. Lien catalogue pannes <-> stock
Chaque panne du catalogue peut etre liee a un article de stock (optionnel).
Quand cette panne est enregistree sur un camion :
- Une sortie de stock est creee automatiquement
- Si le stock est insuffisant : avertissement orange (le stock peut devenir
  negatif, pense a regulariser au prochain achat)
Si tu supprimes la panne, la sortie de stock est annulee aussi.

## 6. Stock : camion obligatoire + visible
- Le camion concerne est obligatoire au moment d'une sortie de stock
- La table "Mouvements recents" a une colonne Camion dediee

## 7. Rapports mensuels enrichis
Deux nouvelles sections :
- **Pannes par type et par camion** : tableau croise type x camion (nombre +
  cout) avec totaux par camion et par type
- **Sorties de stock par camion** : qui a fait sortir quel materiel sur la
  periode

## 8. Export Excel format comptable
Nouvelle feuille "Format comptable" dans l'export Excel mensuel, inspiree du
modele utilise par la comptable :
- Colonnes : chaque camion (avec chauffeur) + TOTAL
- Lignes : recette, depenses groupees par categorie, dep. fixes (pannes), CA,
  charges, benefice par camion, benefice general
Les groupes (achat sable, carburant, materiel, entretien, remuneration, autre)
sont definis sur les categories de depenses (modifiable depuis Parametres).

## 9. Confidentialité partenaires renforcée
La saisisseuse ne voit aucune information sur les partenaires : ni prix, ni
benefice, ni avertissement, ni montant. Ses chiffres (CA, marge brute, benefice)
excluent les partenaires de bout en bout.

## Installation
1. Ferme la fenetre du lanceur
2. Decompresse, copie en ecrasant (preserve node_modules/ et data/)
3. Double-clique "Mettre a jour apres nouvelle version.bat"
4. Relance "Demarrer Capitaine Express.bat"

## Pour vérifier
1. Cree un tour : le CA doit correspondre a prix de vente x nombre
2. Detail journee : la chaine de calcul (CA -> ... -> benefice) doit s'afficher
3. Lie une panne du catalogue a un article de stock, enregistre cette panne sur
   un camion -> verifie qu'une sortie de stock est creee dans le module Stock
4. Rapport mensuel : ouvre les 2 nouvelles sections en bas
5. Export Excel : ouvre la feuille "Format comptable"
6. Connecte-toi en saisisseuse : aucun chiffre lie aux partenaires ne doit
   apparaitre
