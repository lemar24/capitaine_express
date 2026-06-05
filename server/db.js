// ============================================================
// CAPITAINE EXPRESS - Connexion à la base de données SQLite
// ============================================================

const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Dossier de donnees : configurable via CAPITAINE_DATA_DIR.
// - En dev / serveur classique : dossier "data" du projet
// - En version installee (Electron) : dossier utilisateur modifiable
const dataDir = process.env.CAPITAINE_DATA_DIR || path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const DB_PATH = path.join(dataDir, 'capitaine-express.db');
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');
const SEED_PATH = path.join(__dirname, 'seed.sql');

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

// Initialisation du schéma + migrations
function initSchema() {
  const tablesExist = db.prepare(
    "SELECT name FROM sqlite_master WHERE type='table' AND name='camions'"
  ).get();

  if (!tablesExist) {
    console.log('[DB] Base neuve detectee, creation du schema...');
    const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
    db.exec(schema);
    console.log('[DB] Schema cree avec succes');

    if (fs.existsSync(SEED_PATH)) {
      console.log('[DB] Chargement des donnees initiales...');
      const seed = fs.readFileSync(SEED_PATH, 'utf8');
      db.exec(seed);
      console.log('[DB] Donnees initiales chargees');
    }
  } else {
    console.log('[DB] Base existante detectee');

    // Migration v0.8 : appliquer la partie nouvelle du schema si absente
    const usersExists = db.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='users'"
    ).get();
    if (!usersExists) {
      console.log('[DB] Migration v0.8 : creation des tables d authentification...');
      const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
      // On execute tout le schema avec IF NOT EXISTS, sans risque sur les tables existantes
      db.exec(schema);
      console.log('[DB] Migration v0.8 terminee');
    }
  }

  // Création des utilisateurs par défaut si la table est vide
  const nbUsers = db.prepare('SELECT COUNT(*) as n FROM users').get().n;
  if (nbUsers === 0) {
    console.log('[DB] Creation des comptes utilisateurs par defaut...');
    const insert = db.prepare(`
      INSERT INTO users (username, password_hash, nom_complet, role)
      VALUES (?, ?, ?, ?)
    `);
    insert.run('direction', hashPassword('direction123'), 'Direction', 'direction');
    insert.run('saisisseuse', hashPassword('saisie123'), 'Saisisseuse', 'saisisseuse');
    console.log('[DB] Comptes par defaut crees :');
    console.log('[DB]   direction / direction123');
    console.log('[DB]   saisisseuse / saisie123');
    console.log('[DB] >>> A modifier des la premiere connexion !');
  }

  // Settings par défaut
  const setDefault = (cle, valeur) => {
    const exists = db.prepare('SELECT 1 FROM settings WHERE cle = ?').get(cle);
    if (!exists) {
      db.prepare('INSERT INTO settings (cle, valeur) VALUES (?, ?)').run(cle, valeur);
    }
  };
  setDefault('backup_auto_actif', '1');
  setDefault('backup_intervalle_heures', '24');
  setDefault('backup_max_fichiers', '30');
  setDefault('backup_dossier', '');
  // Les migrations v0.9 (kilometrage, traversee ville, pneus) sont gerees
  // dans server/index.js via migrateSchemaV09()
}

initSchema();

module.exports = db;
