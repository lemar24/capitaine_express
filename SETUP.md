# Guide d'installation - Capitaine Express

Ce guide te permet d'installer tous les outils nécessaires sur ta machine et de lancer le projet pour la première fois. Compte environ **45 minutes à 1 heure** pour tout installer si ta connexion est correcte.

Le guide est écrit pour **Windows 10/11**. Les utilisateurs Mac trouveront les équivalents en bas du document.

---

## Sommaire

1. [Vérifier ta machine](#1-vérifier-ta-machine)
2. [Installer Node.js](#2-installer-nodejs)
3. [Installer Git](#3-installer-git)
4. [Installer VS Code](#4-installer-vs-code)
5. [Installer Claude Code](#5-installer-claude-code)
6. [Installer DB Browser for SQLite](#6-installer-db-browser-for-sqlite)
7. [Démarrer le projet](#7-démarrer-le-projet)
8. [Vérifier que tout fonctionne](#8-vérifier-que-tout-fonctionne)
9. [Continuer avec Claude Code](#9-continuer-le-développement-avec-claude-code)
10. [Dépannage](#10-dépannage)
11. [Spécificités Mac](#11-spécificités-mac)

---

## 1. Vérifier ta machine

Ta machine doit avoir :

- Windows 10 ou Windows 11 (ou macOS 12+)
- Au moins **8 Go de RAM**
- Au moins **5 Go d'espace disque libre**
- Une connexion internet pour les installations initiales

Vérifie l'espace disque libre dans l'Explorateur de fichiers, clic droit sur `Ce PC` > `Propriétés`.

---

## 2. Installer Node.js

Node.js est l'environnement qui fait tourner notre serveur backend.

**Étapes :**

1. Va sur <https://nodejs.org/fr>
2. Télécharge la version **LTS** (Long Term Support, recommandée). Au moment où ce guide est écrit, c'est la **20.x** ou **22.x**.
3. Lance l'installateur (.msi pour Windows).
4. Coche toutes les cases par défaut, **y compris** "Automatically install the necessary tools..." — cette option installe les outils de build C++ dont `better-sqlite3` a besoin.
5. Clique sur Suivant jusqu'à la fin de l'installation.
6. Si une fenêtre PowerShell s'ouvre pour installer les outils additionnels (Chocolatey, Python, Visual Studio Build Tools), **laisse-la s'exécuter jusqu'au bout** (cela peut prendre 10-20 minutes).

**Vérification :**

Ouvre une **nouvelle** fenêtre PowerShell (Windows + R, tape `powershell`, Entrée) et tape :

```
node --version
npm --version
```

Tu devrais voir quelque chose comme :

```
v20.18.0
10.8.2
```

Si tu vois "n'est pas reconnu", redémarre ton ordinateur et réessaie.

---

## 3. Installer Git

Git est l'outil de gestion de versions du code. Indispensable pour les sauvegardes et la collaboration.

**Étapes :**

1. Va sur <https://git-scm.com/download/win>
2. Le téléchargement démarre automatiquement.
3. Lance l'installateur.
4. **Garde toutes les options par défaut**, sauf si tu veux personnaliser l'éditeur (recommandé : "Use Visual Studio Code as Git's default editor").
5. Termine l'installation.

**Vérification :**

Dans PowerShell :

```
git --version
```

Devrait afficher : `git version 2.45.0` (ou plus récent).

---

## 4. Installer VS Code

VS Code (Visual Studio Code) est l'éditeur de code gratuit de Microsoft. Très répandu, très bon pour ce type de projet.

**Étapes :**

1. Va sur <https://code.visualstudio.com>
2. Clique sur "Download for Windows".
3. Lance l'installateur.
4. Pendant l'installation, coche toutes les cases dans la section "Autres tâches" — ça t'ajoutera "Ouvrir avec Code" dans le clic droit, et VS Code dans le PATH.
5. Termine et lance VS Code.

**Extensions utiles à installer une fois ouvert** (extensions, icône à gauche en forme de 4 carrés) :

- **ESLint** (Microsoft) — détection automatique des erreurs JavaScript
- **Prettier - Code formatter** — formatage automatique
- **SQLite Viewer** (Florian Klampfer) — pour voir le contenu de la base directement dans VS Code

---

## 5. Installer Claude Code

Claude Code est l'outil terminal d'Anthropic qui te permet de continuer le développement en discutant avec Claude depuis ton terminal. C'est ce qui va te faire gagner énormément de temps.

**Étapes :**

Ouvre PowerShell et tape :

```
npm install -g @anthropic-ai/claude-code
```

Une fois installé, vérifie :

```
claude --version
```

Pour te connecter à ton compte Anthropic :

```
claude
```

La première fois, Claude Code t'ouvrira une page web pour te connecter avec ton compte Pro (ou Max). Suis les instructions à l'écran.

Documentation complète : <https://docs.claude.com/en/docs/claude-code/overview>

---

## 6. Installer DB Browser for SQLite

DB Browser est l'outil qui te permet de voir et modifier directement le contenu de la base de données SQLite, comme un Excel pour la base. Très utile pour vérifier ce que la plateforme a enregistré, ou faire des corrections manuelles en cas de problème.

**Étapes :**

1. Va sur <https://sqlitebrowser.org/dl/>
2. Télécharge la version Windows 64-bit.
3. Installe avec les options par défaut.

---

## 7. Démarrer le projet

Tu as reçu le projet sous forme de fichier `.zip`. Suivons les étapes pour le lancer.

**7.1 — Décompresser le projet**

1. Crée un dossier `Projets` dans tes Documents (ou ailleurs, peu importe).
2. Décompresse `capitaine-express.zip` dedans. Tu devrais avoir : `Documents\Projets\capitaine-express\`.

**7.2 — Ouvrir le projet dans VS Code**

1. Ouvre VS Code.
2. Menu Fichier > Ouvrir le dossier > sélectionne `capitaine-express`.
3. Si VS Code te demande "Voulez-vous faire confiance aux auteurs des fichiers de ce dossier", clique **Oui**.

**7.3 — Ouvrir un terminal dans VS Code**

Menu Terminal > Nouveau Terminal (ou raccourci `Ctrl + ù` / `Ctrl + ~`).

Un terminal s'ouvre en bas, positionné automatiquement dans le dossier du projet.

**7.4 — Installer les dépendances**

Dans ce terminal, tape :

```
npm install
```

Cette commande télécharge toutes les bibliothèques nécessaires (React, Express, SQLite, etc.). **Compte 5 à 15 minutes** selon ta connexion. Tu verras défiler beaucoup de lignes, c'est normal.

À la fin tu devrais voir un message comme `added 234 packages` sans erreur rouge.

**Si tu vois une erreur sur `better-sqlite3`** : c'est probablement parce que les outils de build C++ ne sont pas complets. Voir la section [Dépannage](#10-dépannage).

**7.5 — Lancer le projet**

Toujours dans le terminal :

```
npm run dev
```

Tu devrais voir :

```
[SERVER] [DB] Base neuve detectee, creation du schema...
[SERVER] [DB] Schema cree avec succes
[SERVER] [DB] Chargement des donnees initiales...
[SERVER] [DB] Donnees initiales chargees
[SERVER] ============================================================
[SERVER]   CAPITAINE EXPRESS - Serveur demarre
[SERVER]   API disponible sur http://localhost:3001
[SERVER] ============================================================
[FRONT]
[FRONT]   VITE v5.4.8  ready in 423 ms
[FRONT]
[FRONT]   ➜  Local:   http://localhost:5173/
```

---

## 8. Vérifier que tout fonctionne

1. Ouvre ton navigateur (Chrome, Edge, Firefox).
2. Va sur <http://localhost:5173>
3. Tu devrais voir la page d'accueil avec :
   - Le titre "Capitaine Express"
   - Un bandeau vert "API connectée"
   - 6 cartes de statistiques (camions, chauffeurs, pièces, pannes, types de tours, partenaires)

Les cartes "Pièces", "Pannes", "Types de tours" et "Partenaires" devraient avoir des valeurs non nulles (les catalogues initiaux ont été chargés). Les cartes "Camions" et "Chauffeurs" sont à 0 (normal, c'est à toi de les ajouter).

**Pour arrêter le projet** : reviens dans le terminal VS Code et tape `Ctrl + C`.

---

## 9. Continuer le développement avec Claude Code

Maintenant que le projet tourne, tu peux continuer à le faire évoluer en discutant avec Claude dans le terminal.

**Étapes :**

1. Dans VS Code, ouvre un terminal (ou utilise celui déjà ouvert après avoir arrêté avec Ctrl+C).
2. Tape :

```
claude
```

3. Une session interactive démarre. Claude lit automatiquement le code du projet.
4. Demande-lui par exemple :
   - "Crée l'écran de gestion des camions avec les opérations ajouter, modifier, supprimer"
   - "Ajoute la possibilité de créer un chauffeur depuis l'interface"
   - "Construis l'écran de saisie journalière comme dans la maquette qu'on avait validée"

Claude Code va modifier les fichiers du projet en temps réel. Tu n'as qu'à recharger la page du navigateur (F5) pour voir les changements.

**Important** : Claude Code te demandera confirmation avant d'écraser des fichiers ou de lancer des commandes. Lis et confirme avec attention.

---

## 10. Dépannage

### "npm install" échoue sur better-sqlite3

C'est l'erreur la plus fréquente sous Windows. Solution :

1. Ouvre PowerShell **en mode administrateur** (clic droit sur PowerShell > Exécuter en tant qu'administrateur).
2. Tape :

```
npm install -g windows-build-tools
```

Cette commande installe les outils de compilation C++ pour Windows. Compte 10-20 minutes.

3. Une fois fini, retourne dans VS Code et relance `npm install`.

**Alternative** : installe manuellement Visual Studio Build Tools depuis <https://visualstudio.microsoft.com/visual-cpp-build-tools/> en cochant la charge de travail "Développement C++".

### "Le port 3001 (ou 5173) est déjà utilisé"

Une autre application utilise déjà ce port. Solutions :

- Ferme les autres projets Node qui tournent.
- Ou modifie le port dans `server/index.js` (ligne `const PORT = ...`) et dans `vite.config.js`.

### Le navigateur affiche "Cette page ne peut pas être atteinte"

Vérifie dans le terminal que le serveur a bien démarré (message "Serveur démarré"). Si non, regarde les lignes en rouge avant et corrige selon le message d'erreur.

### La base SQLite est corrompue

Très rare, mais ça peut arriver après un crash brutal. Solution :

1. Arrête le serveur (`Ctrl + C`).
2. Supprime `data/capitaine-express.db`.
3. Relance `npm run dev`. La base sera recréée avec les données initiales.

**Note importante** : tu perds toutes tes données saisies. Restaure plutôt depuis une sauvegarde si tu en as.

### Comment sauvegarder ma base

C'est aussi simple que copier le fichier `data/capitaine-express.db`. Tu peux automatiser ça avec un script Windows Tâches Planifiées qui copie le fichier chaque nuit vers ton OneDrive/Google Drive.

---

## 11. Spécificités Mac

Sur macOS, les étapes 2 à 6 sont quasi identiques, avec ces différences :

- **Node.js** : utilise <https://nodejs.org> ou installe via Homebrew : `brew install node`
- **Git** : déjà inclus avec les Command Line Tools (`xcode-select --install`)
- **VS Code** : <https://code.visualstudio.com>
- **Claude Code** : identique, `npm install -g @anthropic-ai/claude-code`
- **DB Browser for SQLite** : disponible sur <https://sqlitebrowser.org/dl/> pour macOS
- **Pas besoin de Visual Studio Build Tools** : `better-sqlite3` se compile nativement avec les Command Line Tools de Xcode

Le terminal de VS Code utilise zsh ou bash sur Mac, les commandes restent les mêmes.

---

## Besoin d'aide ?

Si quelque chose ne marche pas après avoir suivi ce guide et le dépannage, prends une capture d'écran du message d'erreur dans le terminal et envoie-la pour qu'on puisse débloquer ensemble.

Pour toute question sur Claude Code, voir <https://docs.claude.com/en/docs/claude-code/overview>.
