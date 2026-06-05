# Phase 1 - Pack des écrans de gestion (v0.2)

## Ce qui est nouveau

Trois écrans entièrement fonctionnels avec navigation complète :

### Camions
- Liste de tous les camions actifs avec colonnes Numéro, Immatriculation, Marque/modèle, Capacité, Capital journalier, Statut
- Création d'un nouveau camion via modal (numéro obligatoire, le reste optionnel)
- Modification de toutes les caractéristiques
- Retrait soft (le camion passe en statut "retiré" mais reste dans l'historique)
- Notifications de succès/erreur après chaque action

### Chauffeurs
- Liste avec colonnes Nom, Type (titulaire/mercenaire), Téléphone cliquable, Salaire, Date d'embauche, Statut
- Filtres rapides : Tous / Titulaires / Mercenaires
- Création, modification, désactivation
- Badge visuel distinguant titulaires et mercenaires

### Motoboys
- Liste avec rattachement au chauffeur (le badge du type de chauffeur s'affiche à côté)
- Si aucun chauffeur n'existe encore, message d'alerte demandant d'en créer d'abord
- Possibilité de créer un motoboy sans rattachement (à attribuer plus tard)
- Modification du rattachement à tout moment

### Navigation
- Barre latérale gauche avec 6 sections (Tableau de bord, Saisie quotidienne, Équipages et flotte, Référentiels, Analyse, Système)
- Les sections "à venir" sont marquées d'une étiquette "bientôt" et désactivées
- L'accueil affiche les statistiques globales avec liens directs vers les écrans

## Comment installer cette mise à jour

Tu as deux options.

### Option A — Remplacement complet (simple)

1. Arrête le serveur (Ctrl+C dans le terminal VS Code)
2. Décompresse `capitaine-express-v0.2.zip` quelque part
3. Dans le dossier décompressé, copie tous les fichiers et remplace ceux de ton projet existant
4. **Ne touche pas au dossier `node_modules/`** ni au fichier `data/capitaine-express.db` — tes données sont préservées
5. Relance `npm run dev`

### Option B — Mise à jour fichier par fichier

Si tu préfères, voici les fichiers concernés :

**Fichiers modifiés (à remplacer) :**
- `src/App.jsx` (refait pour la navigation)
- `src/styles.css` (refait pour les nouveaux composants)
- `server/index.js` (refait avec routes CRUD complètes)

**Nouveaux fichiers (à ajouter) :**
- `src/api.js`
- `src/components/Icon.jsx`
- `src/components/Sidebar.jsx`
- `src/components/Modal.jsx`
- `src/components/Form.jsx`
- `src/components/EmptyState.jsx`
- `src/components/Toast.jsx`
- `src/pages/AccueilPage.jsx`
- `src/pages/CamionsPage.jsx`
- `src/pages/ChauffeursPage.jsx`
- `src/pages/MotoboysPage.jsx`

Aucun nouveau paquet npm requis. Pas besoin de relancer `npm install`.

## Vérifications après mise à jour

Tu rafraîchis la page de ton navigateur et tu dois voir :
- À gauche, la barre de navigation avec sections et icônes
- Au centre, le nouveau tableau de bord avec 7 cartes statistiques
- Clic sur "Camions" → écran avec bouton "Nouveau camion"
- Clic sur "Nouveau camion" → modal s'ouvre avec le formulaire

## Suite

Une fois que tu as saisi tes 6 camions, tes chauffeurs et tes motoboys, on passe à la phase suivante : **gestion des affectations** (qui conduit quoi quel jour) et **catalogue des pièces et pannes** modifiable par la direction.
