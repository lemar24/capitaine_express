# Phase 24 - Module Kilométrage dédié (v0.27)

Refonte demandée après test : le kilométrage quitte le versement et devient un
module à part entière.

## 1. Le kilométrage quitte le versement
- Plus de section Kilométrage dans le détail d'une journée
- Plus de blocage "compteur obligatoire avant le versement"
- On peut enregistrer un versement sans toucher au kilométrage

## 2. Nouveau module "Kilométrage" (sous "Journée en cours")
Pour chaque camion, on saisit un relevé de compteur **quand on veut** (une ou
deux fois par mois, pas tous les jours). Chaque relevé affiche exactement ce
qu'on avait au versement :
- Compteur précédent (dernier relevé, ou km initial du camion)
- Compteur actuel (saisi)
- Distance parcourue
- **Nombre de tours rempli automatiquement** depuis les tours saisis dans les
  versements entre le relevé précédent et le nouveau, **modifiable à la main**
- Distance attendue (précise : calculée par type de tour, comme demandé)
- Écart : surplus (rouge) / déficit / équilibre, avec aperçu en direct

Plus un **historique des relevés** par camion, et un garde-fou si le compteur
saisi est inférieur au précédent (impossible).

## 3. Récupération automatique des anciens km
Les kilométrages déjà saisis dans les anciennes journées sont **récupérés
automatiquement** comme relevés de départ dans le nouveau module (au premier
lancement de cette version). Le km initial de chaque camion est conservé comme
point de départ.

## 4. Rapports basés sur le module Kilométrage
Les rapports mensuel et annuel (km parcourus, attendus, écart, coûts par km,
kilométrage moyen) se basent désormais sur les relevés du module, et non plus
sur les journées.

## Installation
1. Ferme la fenetre du lanceur
2. Decompresse, copie en ecrasant (preserve node_modules/ et data/)
3. Double-clique "Mettre a jour apres nouvelle version.bat"
4. Relance "Demarrer Capitaine Express.bat"

Migration auto : table `releves_km`, colonne `camions.km_initial`, et
récupération des anciens km.

## Pour vérifier
1. Menu "Kilométrage" (sous Journée en cours) : choisis un camion -> tu dois
   voir tes anciens relevés récupérés
2. "Nouveau relevé" : la date du jour, le compteur précédent pré-rempli, le
   nombre de tours auto -> saisis le compteur actuel, vérifie l'écart calculé
3. Ouvre une journée : la section Kilométrage a disparu, le versement
   s'enregistre sans compteur
4. Rapport mensuel/annuel : la section Kilométrage reflète les relevés
