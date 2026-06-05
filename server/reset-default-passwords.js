// ============================================================
// CAPITAINE EXPRESS - Reinitialisation des comptes par defaut
//
// Usage : depuis le dossier du projet, taper :
//   node server/reset-default-passwords.js
//
// Effet :
//   - direction     : mot de passe = direction123
//   - saisisseuse   : mot de passe = saisie123
//   - Cree les comptes s ils n existent pas
//   - Met a jour le mot de passe s ils existent deja
//   - Supprime toutes les sessions actives (forcera une reconnexion)
// ============================================================

const crypto = require('crypto');
const path = require('path');
const Database = require('better-sqlite3');

const DB_PATH = path.join(__dirname, '..', 'data', 'capitaine-express.db');

console.log('Ouverture de la base : ' + DB_PATH);
let db;
try {
  db = new Database(DB_PATH);
} catch (err) {
  console.error('ERREUR : impossible d ouvrir la base de donnees');
  console.error('  ' + err.message);
  console.error('Lance d abord npm run dev une premiere fois pour creer la base.');
  process.exit(1);
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return salt + ':' + hash;
}

function resetOuCreer(username, password, nomComplet, role) {
  const existant = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existant) {
    db.prepare(`
      UPDATE users
      SET password_hash = ?, statut = 'actif', modifie_le = CURRENT_TIMESTAMP
      WHERE username = ?
    `).run(hashPassword(password), username);
    console.log('  OK : ' + username + ' : mot de passe reinitialise a "' + password + '"');
  } else {
    db.prepare(`
      INSERT INTO users (username, password_hash, nom_complet, role, statut)
      VALUES (?, ?, ?, ?, 'actif')
    `).run(username, hashPassword(password), nomComplet, role);
    console.log('  OK : ' + username + ' : cree avec mot de passe "' + password + '"');
  }
}

console.log('');
console.log('Reinitialisation des comptes par defaut...');
console.log('');

try {
  resetOuCreer('direction', 'direction123', 'Direction', 'direction');
  resetOuCreer('saisisseuse', 'saisie123', 'Saisisseuse', 'saisisseuse');

  // Nettoyage des sessions actives pour forcer une reconnexion
  const cleanup = db.prepare('DELETE FROM sessions').run();
  if (cleanup.changes > 0) {
    console.log('  OK : ' + cleanup.changes + ' session(s) active(s) supprimee(s)');
  }

  console.log('');
  console.log('============================================================');
  console.log('  COMPTES OPERATIONNELS');
  console.log('  - direction     / direction123  (acces complet)');
  console.log('  - saisisseuse   / saisie123     (saisie uniquement)');
  console.log('');
  console.log('  CHANGE LES MOTS DE PASSE DEPUIS L APPLI : Parametres');
  console.log('============================================================');
} catch (err) {
  console.error('ERREUR pendant la reinitialisation :');
  console.error('  ' + err.message);
  process.exit(1);
} finally {
  db.close();
}
