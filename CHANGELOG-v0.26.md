# Phase 23 - Coûts par km et kilométrage moyen (v0.26)

## 1. KPI Kilométrage moyen
Nouveau bloc KPI dans les rapports **mensuel** et **annuel** :
- **Kilométrage moyen** par camion sur la periode
- Sous-titre avec le total km parcourus tous camions confondus

## 2. Section "Kilométrage et coûts par km" par camion
Pour chaque camion dans le rapport mensuel ET annuel :
- Km parcourus, km attendus (mensuel uniquement), écart
- **Km par tour** : distance moyenne d'un tour pour ce camion
- **Dépenses variables par km** : combien chaque km coûte en frais variables
- **Dépenses fixes (pannes) par km** : usure pannes au km
- **Bénéfice par km** : rentabilité réelle au km (rouge si négatif)

Ces ratios permettent de comparer objectivement les camions, indépendamment
du nombre de jours ou de tours qu'ils ont fait.

## 3. Doublon supprimé
La section "Kilométrage par camion" était présente deux fois dans le rapport
mensuel (une version simple + une version compacte). Le doublon est retiré,
remplacé par la nouvelle version unique avec ratios.

## Installation
1. Ferme la fenetre du lanceur
2. Decompresse, copie en ecrasant (preserve node_modules/ et data/)
3. Double-clique "Mettre a jour apres nouvelle version.bat"
4. Relance "Demarrer Capitaine Express.bat"

## Pour vérifier
- Rapport mensuel : en haut, le bloc KPI a maintenant **5 cartes** (CA, Dép.
  var., Dép. fixes, Bénéfice, Tours) + une 6ème **Kilométrage moyen**
- Plus bas, la section "Kilométrage par camion" montre les ratios par km
- Rapport annuel : KPI Kilométrage moyen ajouté + section "Kilométrage et
  coûts par km" par camion
