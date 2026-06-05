# Phase 15 - Kilometrage odometre + pannes au dashboard (v0.18)

## 1. Total des pannes sur le dashboard
Le dashboard separe maintenant clairement les charges :
- Charges totales avec le detail "Depenses X · Pannes Y" en sous-titre
Les chiffres sont coherents (charges = depenses + pannes, visibles separement).

## 2. Kilometrage en mode compteur (odometre)
Nouveau fonctionnement, plus fiable et plus simple a verifier.

### A la creation d'un camion
On renseigne le "Kilometrage initial du compteur" (releve actuel de l'odometre).

### A la saisie d'une journee
On saisit le "Compteur actuel" (le releve du jour, tours Beac et partenaires
inclus). La plateforme calcule automatiquement :
- Distance parcourue = compteur actuel - compteur precedent
- Distance attendue = km de reference x nombre de tours (tous les tours)
- Resultat : Surplus de X km (rouge) / Deficit de Y km / A l'equilibre

Le "surplus" (a roule plus que prevu) est affiche en rouge : c'est le signal a
surveiller (detours, trajets non declares, carburant).

### Mise a jour automatique
A chaque versement (cloture), le compteur du camion est mis a jour avec le releve
du jour. Il devient le point de depart du lendemain. Plus besoin de ressaisir le
"precedent" : la plateforme le gere.

Exemple : camion a 10 000 km, 4 tours (reference 160). Compteur du soir 10 800.
-> Distance parcourue 800, attendue 640 -> Surplus de 160 km (rouge).

## Installation
Migration automatique (ajout du compteur km au camion).
1. Ferme la fenetre du lanceur
2. Decompresse, copie en ecrasant (preserve node_modules/ et data/)
3. Double-clique "Mettre a jour apres nouvelle version.bat"
4. Relance "Demarrer Capitaine Express.bat"

IMPORTANT : pense a renseigner le kilometrage initial de chaque camion existant
(menu Camions > Modifier > Kilometrage initial du compteur), sinon le precedent
demarre a 0.

## Pour verifier
1. Camions > Modifier un camion > mets un kilometrage initial (ex. 10000)
2. Saisir la journee de ce camion > section Kilometrage > Saisir le compteur actuel
   (ex. 10800) avec 4 tours -> doit afficher Surplus de 160 km
3. Enregistre le versement -> le compteur du camion passe a 10800
4. Dashboard > Charges totales affiche le detail depenses/pannes
