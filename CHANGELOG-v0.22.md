# Phase 19 - Bugs post-test comptable (v0.22)

Quatre points corriges apres test avec la comptable.

## 1. Saisisseuse ne voit plus la "Recette totale du tour" pour un partenaire
Dans la modale "Ajouter un tour", la ligne "Recette totale du tour : XXX FCFA"
n'apparait plus pour la saisisseuse quand le tour est partenaire. Elle voit
juste un message neutre : "Tour partenaire - montants geres par la direction".

## 2. Chiffre d'affaires calculé en dur depuis fond + surplus
La comptable confirme : CA par tour = fond de brousse + surplus.
- Tour sable avant ville : 250k + 80k = 330k
- Tour sable apres ville : 250k + 90k (ou 95k/100k) selon le surplus configure
- Tour partenaire : prix negocie (qui contient deja le fond)

Le calcul ne se fie plus au champ "Prix de vente par defaut" des types de
tours (qui pouvait etre mal saisi a 80k au lieu de 330k). Il est force cote
serveur a partir du fond de brousse et du surplus configures.

Applique dans : detail journee, saisie journaliere, rapport mensuel, dashboard,
export Excel.

## 3. Deux chauffeurs par camion (titulaire + mercenaire)
Chaque camion peut maintenant avoir deux affectations actives en meme temps :
un Titulaire (chauffeur principal) et un Mercenaire (chauffeur de relais).

- Formulaire d'affectation : choix du role obligatoire (radio "Titulaire" /
  "Mercenaire")
- Tableau des affectations : nouvelle colonne "Role"
- Saisie journaliere : si le camion a 2 chauffeurs affectes, un selecteur
  "Qui conduit aujourd'hui ?" apparait avant le bouton "Demarrer la journee"
- Chacun garde son motoboy. Le versement reste par journee (l'enregistrement
  se fait quand le chauffeur passe rendre l'argent, en general une fois par
  semaine par le titulaire).
- Plus de disparition de l'ancien chauffeur quand on en ajoute un autre.

## 4. Auto-sortie stock fiabilisée
Quand on cree une nouvelle panne dans le catalogue, on peut maintenant choisir :
- **Aucun lien** avec le stock
- **Creer un nouvel article de stock** du meme nom (ajoute automatiquement avec
  0 en stock)
- **Lier a un article existant** (selecteur)

Avertissements ameliores : si la panne est liee a un article supprime ou
inactif, un message clair indique d'aller mettre a jour le lien dans le
catalogue. Si le stock est insuffisant, alerte non bloquante (le stock peut
descendre en negatif, a regulariser au prochain achat).

## Installation
1. Ferme la fenetre du lanceur
2. Decompresse, copie en ecrasant (preserve node_modules/ et data/)
3. Double-clique "Mettre a jour apres nouvelle version.bat"
4. Relance "Demarrer Capitaine Express.bat"

Migrations automatiques :
- `affectations.role` ajoute (les affectations existantes deviennent toutes
  "titulaire" par defaut)

## Pour verifier
1. Ouvre la modale "Ajouter un tour", choisis un type partenaire en etant
   saisisseuse -> la ligne "Recette totale" est masquee
2. Verifie le CA dans le detail journee : 3 tours sable = 990 000 FCFA
   (3 x 330k) meme si le type de tour a un mauvais "prix de vente par defaut"
3. Affectations : cree une seconde affectation pour un camion existant en
   choisissant "Mercenaire" -> l'ancienne titulaire reste active
4. Catalogue pannes : cree une nouvelle panne avec l'option "Creer un nouvel
   article de stock" -> un article du meme nom apparait dans Stock
5. Enregistre cette panne sur un camion -> verifie que la sortie de stock
   est creee automatiquement (visible dans Stock > Mouvements recents)
