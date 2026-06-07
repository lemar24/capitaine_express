# Guide — Installer et utiliser Capitaine Express

Deux façons d'utiliser l'application :

- **A. Sur une machine (recommandé, semi-offline)** — l'appli s'ouvre en double-clic
  et marche SANS internet. C'est ta version de travail au quotidien.
- **B. En ligne** — accessible à distance via internet (pour consulter de loin).

---

## A. Version machine (semi-offline) — la méthode SIMPLE

> IMPORTANT : n'installe PAS « windows-build-tools ». Ce paquet est abandonné et ne
> fonctionne plus (c'est ce qui a causé l'erreur). Tu n'en as PAS besoin.

Cette méthode n'a besoin d'AUCUN outil de compilation. Comme l'appli fonctionne déjà
chez toi en développement, tout le nécessaire est là.

### Étapes (une seule fois)

1. Décompresse le dossier du projet à l'endroit voulu, par exemple :
   `C:\Users\AREA ROP\Desktop\capitaine\capitaine-express\`
2. Double-clique sur **`Demarrer Capitaine Express.bat`**.
   - À la toute première utilisation, il installe les composants et prépare
     l'interface automatiquement (quelques minutes, c'est normal).
3. L'application s'ouvre dans ton navigateur à l'adresse `http://localhost:3001`.

### Au quotidien

- Double-clique sur **`Demarrer Capitaine Express.bat`**.
- Une fenêtre noire s'ouvre (c'est le « moteur » de l'appli) puis le navigateur
  s'ouvre sur l'application.
- **Garde la fenêtre noire ouverte** pendant que tu travailles.
- Pour quitter : ferme la fenêtre noire.

Astuce : pour un accès rapide, clic droit sur `Demarrer Capitaine Express.bat`
→ « Envoyer vers » → « Bureau (créer un raccourci) ». Tu peux renommer le raccourci
« Capitaine Express » et lui mettre une icône.

### Mises à jour

Quand je te livre une nouvelle version :
1. Décompresse et copie en écrasant (garde `node_modules` et `data`).
2. Double-clique sur **`Mettre a jour apres nouvelle version.bat`** (il recompile
   l'interface).
3. Relance avec `Demarrer Capitaine Express.bat`.

### Où sont les données ?

Dans le dossier `data` du projet, comme avant. Les sauvegardes automatiques
fonctionnent. Configure le dossier de sauvegarde vers ton Google Drive
(Paramètres > Sauvegardes) pour ne rien perdre.

### Accès depuis un téléphone (même WiFi)

Pendant que l'appli tourne sur l'ordinateur, un téléphone sur le **même WiFi** peut
y accéder :
1. Sur l'ordinateur, ouvre une invite de commande et tape `ipconfig`. Note
   l'« Adresse IPv4 » (ex. `192.168.1.15`).
2. Sur le téléphone, ouvre le navigateur et tape : `http://192.168.1.15:3001`

La saisisseuse peut alors saisir depuis son téléphone tant qu'elle est sur le WiFi.

---

## B. Version en ligne (accès à distance)

Nécessite internet. Le projet contient un `Dockerfile` prêt à l'emploi.

### Sur un serveur avec Docker Compose

Depuis le dossier du projet :

```bash
docker compose up -d --build
```

L'application sera disponible sur :

```text
http://localhost:3001
```

Si le serveur est distant, remplace `localhost` par l'adresse IP ou le nom de domaine
du serveur :

```text
http://IP_DU_SERVEUR:3001
```

Commandes utiles :

```bash
docker compose logs -f
docker compose restart
docker compose down
```

Les donnees SQLite sont conservees dans le volume Docker `capitaine_data`.
Ne supprime pas ce volume sauf si tu veux effacer les donnees.

Pour sauvegarder la base depuis le conteneur :

```bash
docker compose exec capitaine-express cp /data/capitaine-express.db /data/capitaine-express.backup.db
```

### Sur un hebergeur Docker

Sur un hébergeur comme **Render.com**, **Railway.app** ou un petit serveur (VPS) :
1. Crée un compte.
2. Connecte le projet (dépôt Git) ou téléverse-le.
3. L'hébergeur détecte le `Dockerfile` et construit l'application.
4. **Ajoute un disque persistant monté sur `/data`** (sinon les données seraient
   perdues au redémarrage).
5. Tu obtiens une adresse du type `https://capitaine-express.onrender.com`.

Comptes par défaut au premier démarrage : `direction`/`direction123`,
`saisisseuse`/`saisie123`. **Change les mots de passe tout de suite** (surtout en
ligne).

---

## (Avancé, optionnel) Vraie application .exe installable

Si tu veux plus tard un vrai installateur `.exe` (au lieu du lanceur), c'est possible
avec Electron, MAIS ça demande un compilateur C++ (Visual Studio Build Tools, gros
téléchargement). La méthode A (lanceur) donne le même résultat pratique sans cette
complexité. On pourra s'en occuper ensemble si le besoin se confirme.

---

## Quelle version choisir ?

| Besoin | Version |
|---|---|
| Saisie quotidienne fiable, sans internet | A. Machine (lanceur) |
| Saisie depuis téléphone au dépôt | A. + accès WiFi |
| Consultation à distance | B. En ligne |
| Plusieurs sites distants | B. En ligne |

**Recommandation : commence par la méthode A** sur l'ordinateur principal. C'est
simple, fiable, et ça répond à l'essentiel.
