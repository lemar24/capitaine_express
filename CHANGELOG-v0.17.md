# Phase 14 - Modele financier corrige (v0.17)

Correction du coeur financier suite a tes tests. L'erreur d'avant comptait tout le
capital comme gain, ce qui donnait l'illusion de gros benefices.

## Le bon modele
Le capital (fond de brousse, 250 000) est donne UNE FOIS au chauffeur. C'est son
fonds de roulement, la direction n'y touche jamais. A chaque tour il reverse le
surplus (80k ville / 90k hors-ville).

- CA (recette brute) = capital + surplus reverses
- Benefice net = CA - depenses - pannes
- Benefice direction = surplus + benefice partenaire - depenses - pannes
  (ce que la direction gagne vraiment ; le capital n'est pas a elle)
- Montant a remettre par le chauffeur = surplus - depenses - pannes

Exemple (250k capital, 3 tours ville, 1 tour partenaire a 400k, 50k depenses,
1 panne x2 de 30k) :
- CA = 490 000
- Benefice net = 380 000
- Benefice direction = 280 000
- Montant a remettre = 130 000

## Ce qui change concretement
1. RECETTE BRUTE = capital + surplus (avant : seulement le capital)
2. TABLEAU DE BORD journee : la direction voit Recette brute, Benefice net ET
   Benefice direction. La saisisseuse voit seulement le Benefice direction
   (= montant a remettre) + un resume (tours, depenses, pannes).
3. PARTENAIRES : le benefice partenaire (prix - fond de brousse) est ajoute au
   benefice direction (vue direction qui voit tout). Le chauffeur ne reverse rien
   sur les tours partenaires (la direction encaisse directement).
4. RAPPORT MENSUEL + DASHBOARD : affichent le benefice direction.
5. SAISISSEUSE : ne voit jamais le prix negocie ni le benefice des partenaires.

## Corrections de bugs
- PANNES x NOMBRE : le total d'une panne = nombre x cout unitaire (avant le nombre
  ne multipliait pas). Corrige partout (journee, versement, rapport, dashboard).
- AJOUT DEPENSE : le libelle est devenu facultatif (categorie + montant suffisent).
- La case "preleve sur la recette" a ete retiree : toutes nos depenses sont des
  depenses direction et se deduisent toujours du versement.

## Installation
1. Ferme la fenetre du lanceur
2. Decompresse, copie en ecrasant (preserve node_modules/ et data/)
3. Double-clique "Mettre a jour apres nouvelle version.bat"
4. Relance "Demarrer Capitaine Express.bat"

## Pour verifier
Saisis une journee comme l'exemple ci-dessus et compare les 4 montants.
Connecte-toi en saisisseuse : tu ne dois voir ni le prix ni le benefice partenaire.
