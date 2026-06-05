# Phase 6 - Authentification et sauvegardes (v0.8)

L'appli sort de son état « tout est ouvert » et devient une vraie plateforme professionnelle, avec deux comptes distincts et des sauvegardes quotidiennes automatiques de la base de données.

## Ce qui arrive de nouveau

### Authentification 2 comptes

L'écran d'accueil n'est plus le tableau de bord directement, mais une page de **connexion**. Deux comptes sont créés automatiquement à la première installation :

- **direction** / mot de passe `direction123` → accès complet à tous les modules
- **saisisseuse** / mot de passe `saisie123` → saisie quotidienne uniquement

**Important** : change ces mots de passe dès la première connexion via *Paramètres > Mot de passe*.

**Ce que peut faire la saisisseuse** :
- Voir et utiliser **Journée en cours** et **Vue mensuelle** (saisir/modifier/supprimer tours, dépenses, pannes, versements)
- Consulter les référentiels (camions, chauffeurs, motoboys, catalogues) en lecture seule
- Voir l'accueil
- Changer son propre mot de passe

**Ce qu'elle ne peut PAS faire** :
- Modifier les référentiels (ajouter/supprimer camions, chauffeurs, pièces…)
- Accéder aux rapports mensuels, dashboard KPI, import historique
- Voir les sauvegardes ni les paramètres système
- Ces items n'apparaissent même pas dans sa sidebar — elle ne sait pas qu'ils existent

Les permissions sont vérifiées **côté serveur** (pas seulement par masquage UI), donc même un utilisateur technique ne peut pas contourner.

### Session persistante

La session reste active 7 jours via un cookie sécurisé (httpOnly). Pas besoin de se reconnecter à chaque visite. Le bouton **Déconnexion** est en bas-droite de la sidebar (icône près de l'avatar).

### Sauvegardes automatiques

Nouveau module **Paramètres** dans la sidebar (visible uniquement par la direction) avec deux sections :

**Sauvegardes** :
- Liste des sauvegardes existantes (nom, taille, date)
- Bouton **Créer une sauvegarde maintenant** pour un snapshot manuel immédiat
- Téléchargement de n'importe quelle sauvegarde (bouton à droite de chaque ligne)
- Suppression manuelle si besoin

**Paramètres des sauvegardes** :
- Activation/désactivation des sauvegardes automatiques
- Intervalle entre sauvegardes auto (par défaut 24h)
- Nombre max de fichiers à garder (par défaut 30, les plus vieux sont supprimés automatiquement)
- **Dossier de destination personnalisé** : tu peux pointer vers un dossier de ton choix, par exemple ton dossier de synchro Google Drive ou OneDrive desktop. Tes sauvegardes seront alors uploadées automatiquement dans le cloud sans rien faire.

**Mot de passe** :
- Section pour changer son propre mot de passe (ancien + nouveau + confirmation)

### Stratégie cloud recommandée

L'appli ne se connecte pas directement à Google Drive ou OneDrive (ça nécessiterait une procédure OAuth complexe). À la place, **profite de la synchronisation desktop** que tu as probablement déjà :

1. Installe **Google Drive desktop** (ou **OneDrive desktop**, qui est déjà fourni avec Windows)
2. Dans ton Drive, crée un dossier `Capitaine Express - Sauvegardes`
3. Note le chemin local exact, par exemple : `C:\Users\AREA ROP\Google Drive\Capitaine Express - Sauvegardes`
4. Dans Paramètres > Sauvegardes de l'appli, colle ce chemin dans le champ « Dossier personnalisé »
5. À partir de là, chaque sauvegarde quotidienne sera créée dans ce dossier, et Drive/OneDrive l'uploadera automatiquement dans le cloud

Si ton PC plante ou est volé, tu retrouves toutes tes données depuis n'importe quel autre PC avec ton compte Drive/OneDrive.

## Installation chez toi

**Pas de nouvelle dépendance npm** cette fois — tout utilise les modules natifs de Node (crypto, fs, path).

1. `Ctrl + C` dans le terminal
2. Décompresse `capitaine-express-v0.8.zip`
3. Copie en écrasant — **important** : préserve `node_modules/` et `data/capitaine-express.db`
4. `npm run dev`
5. F5 dans le navigateur

À la première lecture, le serveur va afficher dans le terminal :

```
============================================================
  COMPTES UTILISATEURS PAR DEFAUT CREES
  - direction     / direction123  (acces complet)
  - saisisseuse   / saisie123     (saisie uniquement)
  CHANGE LES MOTS DE PASSE DEPUIS L'APPLI : Parametres
============================================================
```

Tu dois ensuite voir une **page de connexion** au lieu du dashboard. Connecte-toi avec `direction` / `direction123`.

## Pour tester

### Test 1 : Connexion direction
1. Connecte-toi avec `direction` / `direction123`
2. Tu dois voir tous les modules dans la sidebar (Accueil, Journée, Vue mensuelle, Camions, etc., Rapport mensuel, Dashboard KPI, Import historique, Paramètres)
3. Va dans **Paramètres** → tu vois les sauvegardes et tu peux changer ton mot de passe

### Test 2 : Création d'une sauvegarde
1. Dans **Paramètres**, clique **Créer une sauvegarde maintenant**
2. Tu vois une nouvelle ligne apparaître avec la date et la taille
3. Clique le bouton de téléchargement à droite → tu obtiens un fichier `.db` que tu peux stocker où tu veux

### Test 3 : Changement de mot de passe
1. Dans **Paramètres**, section *Mot de passe*
2. Saisis `direction123` comme ancien, choisis un nouveau (au moins 4 caractères), confirme
3. Clique **Changer le mot de passe**
4. Déconnecte-toi (bouton en bas-droite de la sidebar)
5. Reconnecte-toi avec le nouveau mot de passe

### Test 4 : Compte saisisseuse
1. Déconnecte-toi
2. Connecte-toi avec `saisisseuse` / `saisie123`
3. La sidebar doit être plus courte : Accueil, Journée en cours, Vue mensuelle, Camions/Chauffeurs/Motoboys/Affectations (en lecture seule), Catalogue pièces/pannes, Partenaires, Types de tours. **Pas** de Rapport mensuel, Dashboard, Import, Paramètres
4. Essaie d'aller dans Camions → tu vois la liste mais tu ne peux **pas** ajouter / modifier / supprimer
5. Va dans Journée en cours → tu peux faire toutes les opérations de saisie quotidienne normalement

### Test 5 : Sauvegarde cloud
1. Connecte-toi en direction
2. Crée ou repère un dossier dans ta synchro Google Drive ou OneDrive (par exemple `C:\Users\AREA ROP\Google Drive\Capitaine Sauvegardes`)
3. Dans Paramètres, colle ce chemin dans **Dossier personnalisé**
4. Clique **Enregistrer les paramètres**
5. Clique **Créer une sauvegarde maintenant** → vérifie que le fichier `.db` apparaît bien dans le dossier Drive (peut prendre quelques secondes pour s'uploader dans le cloud)

## Maintenant on teste tout

Comme tu l'as proposé, je m'arrête ici pour que tu puisses tester **tous les modules** un par un. Voici la check-list que je te suggère :

- [ ] Connexion direction et saisisseuse
- [ ] Création / modification / suppression de camions, chauffeurs, motoboys
- [ ] Création d'affectations
- [ ] Catalogues pièces, pannes, partenaires, types de tours
- [ ] Saisie d'une journée complète (tours, dépenses, pannes, versement, clôture)
- [ ] Vue mensuelle avec navigation entre mois
- [ ] Rapport mensuel + export PDF + export Excel
- [ ] Dashboard KPI sur différentes périodes (3/6/12/24 mois)
- [ ] Import d'un fichier historique (test sur 1-2 mois d'abord)
- [ ] Création de sauvegarde manuelle + téléchargement
- [ ] Permissions saisisseuse (rien ne doit casser)
- [ ] Changement de mot de passe

Note tout ce qui te paraît bizarre, manquant, mal présenté, ou perturbant. Sois précis : « sur l'écran X, quand je fais Y, je m'attends à Z mais j'ai W ». On corrigera et on consolidera tout dans une **v0.9 de finition** avant de considérer Capitaine Express comme livré.

Après ça, on pourra démarrer la plateforme Restaurant en partant des bonnes bases.
