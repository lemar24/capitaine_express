# Correctif v0.27.1 - Module Kilométrage

## Problème corrigé : "Erreur inconnue" en sélectionnant un camion
Le message "Erreur inconnue" apparaissait dans le module Kilométrage.

### Cause
Ce message apparaît quand le serveur renvoie une page d'erreur 404 (au lieu de
JSON), ce qui arrive quand **le serveur n'a pas la route Kilométrage** : le
fichier `server/index.js` n'avait pas été remplacé par la nouvelle version.

C'est le piège classique sous Windows : si on copie les nouveaux fichiers
pendant que l'application tourne encore, le fichier du serveur est verrouillé
par Node et n'est pas remplacé. L'interface se met à jour (le dossier src se
recompile), mais le serveur reste l'ancien -> la route Kilométrage n'existe pas.

### Corrigé dans cette version
- **Message d'erreur clair** : au lieu de "Erreur inconnue", l'appli indique
  maintenant exactement quoi faire (fermer l'appli, recopier le dossier server,
  relancer la mise à jour).
- **Correction d'un bug d'encodage** dans l'enregistrement des relevés
  (le contenu était sérialisé deux fois).

## IMPORTANT : comment installer correctement
Pour éviter le problème, l'ordre est crucial :

1. **FERME complètement l'application** : la fenêtre noire "Capitaine Express"
   doit être FERMÉE (c'est elle qui fait tourner le serveur). Tant qu'elle est
   ouverte, le fichier du serveur ne peut pas être remplacé.
2. Décompresse la nouvelle version.
3. Copie TOUS les fichiers en écrasant les anciens — **vérifie surtout que le
   dossier `server` est bien remplacé**. (Garde `node_modules` et `data`.)
4. Double-clique "Mettre a jour apres nouvelle version.bat"
5. Relance "Demarrer Capitaine Express.bat"

## Pour vérifier
Menu Kilométrage -> sélectionne un camion -> tu dois voir tes relevés (ou une
liste vide avec le bouton "Nouveau relevé"), sans message d'erreur.

Si "Erreur inconnue" persiste, le nouveau message t'expliquera quoi faire : ça
voudra dire que le dossier server n'a pas été remplacé (appli encore ouverte
pendant la copie).
