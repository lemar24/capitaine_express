# Capitaine Express

Plateforme semi-offline de gestion pour les 6 camions de Capitaine Express : chauffeurs et motoboys, tours et recettes, dépenses et pannes, rapports mensuels au format clarifié, dashboard d'analyse KPI.

## Architecture

- **Backend** : Node.js + Express + better-sqlite3 (SQLite local, 100% offline)
- **Frontend** : React 18 + Vite
- **Base de données** : SQLite, fichier unique dans `data/capitaine-express.db`
- **Mode offline** : tout fonctionne sans internet une fois installé. Connexion utile uniquement pour les sauvegardes cloud automatiques.

## Démarrage rapide

Si tu n'as pas encore installé les outils nécessaires sur ta machine, lis d'abord **SETUP.md**. Une fois Node.js installé :

```bash
npm install
npm run dev
```

Puis ouvre <http://localhost:5173> dans ton navigateur.

## Structure du projet

```
capitaine-express/
├── server/             # Backend Express + SQLite
│   ├── index.js        # Serveur principal et routes API
│   ├── db.js           # Connexion et initialisation de la base
│   ├── schema.sql      # Schéma des 14 tables
│   └── seed.sql        # Données initiales (catalogues pièces, pannes)
├── src/                # Frontend React
│   ├── App.jsx         # Composant principal
│   ├── main.jsx        # Point d'entrée
│   ├── styles.css      # Styles globaux
│   ├── pages/          # Pages de l'application (à venir)
│   └── components/     # Composants réutilisables (à venir)
├── data/               # Base de données SQLite (créée au premier lancement)
├── index.html          # Page HTML d'entrée
├── package.json        # Dépendances
├── vite.config.js      # Configuration Vite
├── SETUP.md            # Guide d'installation pas à pas
└── README.md           # Ce fichier
```

## Scripts npm

| Commande | Action |
|---|---|
| `npm install` | Installer toutes les dépendances |
| `npm run dev` | Lancer le serveur de développement (backend + frontend en parallèle) |
| `npm run build` | Compiler le frontend pour la production |
| `npm start` | Lancer en mode production (après `npm run build`) |
| `npm run init-db` | Forcer l'initialisation de la base de données |

## Sauvegardes

La base de données est un fichier unique : `data/capitaine-express.db`. Pour sauvegarder, il suffit de copier ce fichier.

Restauration : remplacer le fichier `data/capitaine-express.db` par une sauvegarde et relancer.

## Comptes utilisateurs

À configurer dans la prochaine itération. Pour l'instant, accès libre en développement.

## Prochaines étapes (à construire avec Claude Code)

1. Écran de gestion des camions et chauffeurs (interface direction)
2. Écran de saisie journalière (interface saisisseuse)
3. Module de gestion des pannes et dépenses
4. Génération de rapport mensuel au format clarifié (PDF + Excel)
5. Dashboard KPI réservé à la direction
6. Authentification et gestion des droits
7. Module d'import des rapports Excel 2025 et début 2026
8. Sauvegardes automatiques vers le cloud

## Stack et choix techniques

| Choix | Raison |
|---|---|
| SQLite | Base locale, fichier unique, parfaite pour ce volume, fonctionne 100% offline |
| Express | Léger, mature, simple à étendre |
| React + Vite | Frontend moderne, rapide à recharger pendant le développement |
| Pas de TypeScript | Simplicité de démarrage. Possible à ajouter plus tard |
| Pas de framework UI | Styles CSS sur-mesure pour rester léger et personnalisable |
