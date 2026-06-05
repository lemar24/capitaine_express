# Phase 12bis - Version installable SIMPLE (v0.15)

Correction importante : la méthode précédente (windows-build-tools + Electron)
demandait un compilateur C++ qui plantait à l'installation. Cette version propose
une méthode BEAUCOUP plus simple, sans aucun outil de compilation.

## N'installe PAS windows-build-tools
Ce paquet est abandonné et cassé (c'est ce qui a causé l'erreur EPERM / TypeError).
Tu n'en as pas besoin du tout.

## La méthode simple : un lanceur en double-clic
Deux fichiers sont ajoutés au projet :

- **Demarrer Capitaine Express.bat**
  Double-clic -> l'appli se prépare toute seule la première fois (installation +
  compilation), puis démarre et s'ouvre dans le navigateur. Aucune commande à taper.

- **Mettre a jour apres nouvelle version.bat**
  À lancer après avoir copié une nouvelle version, pour recompiler l'interface.

Ça marche sans internet (base locale), c'est ta version semi-offline fiable.

## Comment faire
1. Décompresse le projet
2. Double-clique sur "Demarrer Capitaine Express.bat"
3. Patiente à la première utilisation (installation auto), puis l'appli s'ouvre
4. Garde la fenêtre noire ouverte pendant le travail ; ferme-la pour quitter

Astuce : clic droit sur le .bat -> Envoyer vers -> Bureau (créer un raccourci),
pour avoir une icône de lancement sur le bureau.

## Accès téléphone (même WiFi)
Pendant que l'appli tourne, un téléphone sur le même WiFi y accède via
http://<adresse-IP-du-PC>:3001 (voir le guide pour trouver l'adresse IP).

## En ligne
Le Dockerfile est toujours fourni pour héberger l'appli sur internet (section B du
guide).

## (Avancé) Vrai .exe installable
Toujours possible via Electron (fichiers fournis), mais ça demande Visual Studio
Build Tools. La méthode du lanceur donne le même résultat pratique sans cette
complexité, donc commence par elle.

## Détails techniques
- Le démarrage production passe par server/start-production.js (sans dépendance
  cross-env)
- package.json allégé : Electron retiré des dépendances installées par défaut
- Tout est expliqué dans GUIDE-DEPLOIEMENT.md
