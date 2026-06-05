# Phase 17 - Compteur kilometrique obligatoire (v0.20)

Pour eviter les oublis, le releve du compteur est maintenant obligatoire.

## Ce qui change
- Le champ "Compteur actuel (releve du jour)" est marque obligatoire (*).
- Un rappel jaune s'affiche dans la section Kilometrage tant que le compteur n'a
  pas ete saisi.
- Le bouton Enregistrer de la section Kilometrage est desactive tant que le
  compteur est vide.
- IMPOSSIBLE d'enregistrer le versement de fin de journee sans avoir saisi le
  compteur : un message le rappelle a la saisisseuse.

Ainsi la saisisseuse ne peut pas clore une journee en oubliant le kilometrage.

## Installation
1. Ferme la fenetre du lanceur
2. Decompresse, copie en ecrasant (preserve node_modules/ et data/)
3. Double-clique "Mettre a jour apres nouvelle version.bat"
4. Relance "Demarrer Capitaine Express.bat"

## Pour verifier
1. Ouvre une journee sans saisir le compteur -> rappel jaune visible
2. Essaie d'enregistrer le versement -> bloque avec un message
3. Saisis le compteur -> le versement peut etre enregistre
