# Phase 22 - Correction rapport annuel (v0.25)

## Bug corrigé : rapport annuel en erreur
L'ecran du rapport annuel affichait "Aucune donnee pour cette annee" avec un
toast "Erreur inconnue" meme quand il y avait des donnees.

### Cause
L'endpoint serveur etait sensible aux configurations ou il manquait certaines
colonnes recemment ajoutees par migration (cout_unitaire, surplus_unitaire) :
si la colonne n'existait pas, la requete plantait silencieusement et
remontait une reponse mal formee qui devenait "Erreur inconnue" cote front.

### Corrige
- L'endpoint detecte automatiquement quelles colonnes sont presentes et
  s'adapte (pas de plantage sur DB ancienne)
- Chaque requete est encapsulee dans son propre try/catch : si une partie
  echoue, on remonte 0 a la place mais on ne casse pas tout le rapport
- Les messages d'erreur explicites remontent maintenant cote toast (au lieu
  du generique "Erreur inconnue")
- Logs serveur enrichis pour faciliter le diagnostic en cas de probleme

## Installation
1. Ferme la fenetre du lanceur
2. Decompresse, copie en ecrasant (preserve node_modules/ et data/)
3. Double-clique "Mettre a jour apres nouvelle version.bat"
4. Relance "Demarrer Capitaine Express.bat"

## Pour vérifier
Ouvre Analyse > Rapport annuel : tu dois voir les 12 mois avec les chiffres
de l'annee. Si une erreur persiste, le toast remontera maintenant le vrai
message (a me partager pour diagnostic).
