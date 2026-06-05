# Phase 20 - Km robuste + prix de revient partenaire + rapport km (v0.23)

Trois corrections suite au test.

## 1. Compteur kilométrique du camion toujours à jour
Le compteur du camion (km_compteur) reflete maintenant **toujours** le maximum
des km_fin enregistres sur ses journees, peu importe l'ordre de saisie ou les
modifications. Avant, il ne se mettait a jour que si la journee saisie etait
la plus recente.

Concretement : tu saisis km 16600 aujourd'hui, demain le "Compteur precedent"
sera bien 16600. Si tu reviens en arriere pour corriger un ancien km, le
compteur du camion se reajuste automatiquement.

## 2. Prix de revient par type de tour (uniquement partenaires)
Tu peux maintenant definir un **prix de revient (fond de brousse specifique)**
sur chaque type de tour. C'est utile pour les **partenaires** qui livrent des
produits avec des couts differents (ex. gravier 200k, sable special 280k...).

- Champ "Cout par defaut" ajoute dans le formulaire des types de tours
- Si vide, on retombe sur le fond de brousse global (250k)
- Benefice direction par tour partenaire = prix de vente - cout par defaut
- Snapshot au moment du tour (un changement de cout dans le catalogue
  n'affecte pas les tours deja saisis)

S'applique uniquement aux tours partenaires (les tours sable classiques
continuent d'utiliser la regle fond + surplus).

## 3. Rapport kilométrage par camion dans le rapport mensuel
Nouvelle section dans le rapport mensuel :
- Km parcourus (somme sur le mois)
- Km attendus (basé sur les types de tours × nombre)
- Ecart (surplus / deficit / equilibre) avec badge coloré
- Nombre de journees avec releve

Permet d'identifier rapidement les camions qui ont trop roule par rapport
aux tours declares (et de croiser avec le carburant).

## Installation
1. Ferme la fenetre du lanceur
2. Decompresse, copie en ecrasant (preserve node_modules/ et data/)
3. Double-clique "Mettre a jour apres nouvelle version.bat"
4. Relance "Demarrer Capitaine Express.bat"

## Pour vérifier
1. Saisis km_actuel = 16600 sur une journee, ouvre la journee du lendemain
   -> "Compteur precedent" doit afficher 16600
2. Ouvre un type de tour partenaire dans Parametres > Types de tours, mets un
   cout par defaut different de 250000, enregistre un tour avec ce type
   -> verifie dans le detail journee que le benefice partenaire est calcule
      avec ce nouveau cout (et pas 250k)
3. Ouvre le rapport mensuel -> section "Kilometrage par camion" avec ecarts
