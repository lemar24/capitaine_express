// ============================================================
// CAPITAINE EXPRESS - Remise a zero des donnees
//
// Usage (depuis le dossier du projet) :
//
//   node server/reset-donnees.js test
//      -> Efface UNIQUEMENT les donnees de saisie quotidienne
//         (journees, tours, depenses, pannes, versements, changements pneus)
//         GARDE : camions, chauffeurs, motoboys, catalogues, partenaires,
//                 types de tours, comptes utilisateurs, parametres
//      -> C'est ce qu'il te faut apres la phase de test : tu repars propre
//         mais tu gardes tout ton parametrage.
//
//   node server/reset-donnees.js tout
//      -> Efface TOUTES les donnees metier y compris les referentiels
//         (camions, chauffeurs, catalogues...) SAUF les comptes utilisateurs
//         et les parametres systeme.
//
// Une sauvegarde automatique est creee avant tout effacement.
// ============================================================

const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const mode = (process.argv[2] || '').toLowerCase();
if (mode !== 'test' && mode !== 'tout') {
  console.log('');
  console.log('Precise le mode :');
  console.log('  node server/reset-donnees.js test   (efface la saisie, garde le parametrage)');
  console.log('  node server/reset-donnees.js tout    (efface tout sauf comptes et parametres)');
  console.log('');
  process.exit(1);
}

const DB_PATH = path.join(__dirname, '..', 'data', 'capitaine-express.db');
if (!fs.existsSync(DB_PATH)) {
  console.error('Base introuvable : ' + DB_PATH);
  console.error('Lance d abord npm run dev une fois.');
  process.exit(1);
}

// Sauvegarde de securite avant effacement
const dossierBackup = path.join(__dirname, '..', 'data', 'backups');
if (!fs.existsSync(dossierBackup)) fs.mkdirSync(dossierBackup, { recursive: true });
const horodatage = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
const cheminBackup = path.join(dossierBackup, `avant-reset-${horodatage}.db`);
fs.copyFileSync(DB_PATH, cheminBackup);
console.log('Sauvegarde de securite creee : ' + path.basename(cheminBackup));

const db = new Database(DB_PATH);

// Tables de saisie quotidienne (toujours effacees)
const tablesSaisie = [
  'versements',
  'tours',
  'depenses',
  'pannes_journalieres',
  'changements_pneus',
  'journees',
];

// Referentiels (effaces seulement en mode "tout")
const tablesReferentiels = [
  'affectations',
  'tours_import',
  'camions',
  'chauffeurs',
  'motoboys',
  'catalogue_pieces',
  'catalogue_pannes',
  'partenaires',
  'types_tours',
];

function viderSiExiste(table) {
  try {
    const existe = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table);
    if (!existe) return;
    const n = db.prepare(`SELECT COUNT(*) as n FROM ${table}`).get().n;
    db.prepare(`DELETE FROM ${table}`).run();
    // Reinitialise les compteurs d auto-increment
    try { db.prepare("DELETE FROM sqlite_sequence WHERE name = ?").run(table); } catch {}
    console.log(`  vide : ${table} (${n} ligne(s))`);
  } catch (err) {
    console.error(`  erreur sur ${table} : ${err.message}`);
  }
}

console.log('');
console.log(`Mode : ${mode.toUpperCase()}`);
console.log('Effacement en cours...');

const tx = db.transaction(() => {
  for (const t of tablesSaisie) viderSiExiste(t);
  if (mode === 'tout') {
    for (const t of tablesReferentiels) viderSiExiste(t);
  }
});
tx();

db.close();

console.log('');
console.log('============================================================');
if (mode === 'test') {
  console.log('  DONNEES DE SAISIE EFFACEES.');
  console.log('  Ton parametrage (camions, chauffeurs, catalogues...) est conserve.');
} else {
  console.log('  TOUTES LES DONNEES METIER EFFACEES.');
  console.log('  Tes comptes utilisateurs et parametres sont conserves.');
}
console.log('  Une sauvegarde a ete faite avant effacement (data/backups).');
console.log('============================================================');
