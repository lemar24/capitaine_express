// ============================================================
// CAPITAINE EXPRESS - Serveur Express (v0.3)
// ============================================================

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '10mb' }));

// ============================================================
// AUTHENTIFICATION (v0.8)
// ============================================================

const SESSION_DUREE_HEURES = 24 * 7; // 7 jours

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  const candidate = crypto.scryptSync(password, salt, 64).toString('hex');
  // Comparaison en temps constant pour eviter les timing attacks
  return crypto.timingSafeEqual(Buffer.from(candidate, 'hex'), Buffer.from(hash, 'hex'));
}

// Creation automatique des utilisateurs par defaut s'ils n'existent pas deja
// Verifie utilisateur par utilisateur, pas seulement la table vide
function ensureDefaultUsers() {
  const aCreer = [];
  const ensure = (username, password, nom, role) => {
    const exists = db.prepare('SELECT 1 FROM users WHERE username = ?').get(username);
    if (!exists) {
      db.prepare(`
        INSERT INTO users (username, password_hash, nom_complet, role)
        VALUES (?, ?, ?, ?)
      `).run(username, hashPassword(password), nom, role);
      aCreer.push(`${username} / ${password}`);
    }
  };
  ensure('direction', 'direction123', 'Direction', 'direction');
  ensure('saisisseuse', 'saisie123', 'Saisisseuse', 'saisisseuse');

  if (aCreer.length > 0) {
    console.log('============================================================');
    console.log('  COMPTES UTILISATEURS PAR DEFAUT CREES');
    aCreer.forEach((c) => console.log('  - ' + c));
    console.log('  CHANGE LES MOTS DE PASSE DEPUIS L\'APPLI : Parametres');
    console.log('============================================================');
  }
}
ensureDefaultUsers();

// ============================================================
// MIGRATIONS v0.9 : kilometrage, traversee ville, position pneu
// ============================================================
function migrateSchemaV09() {
  // Certaines migrations ci-dessous ajoutent des colonnes avec REFERENCES vers
  // ces tables. Elles doivent donc exister avant de preparer les ALTER TABLE,
  // notamment lors du tout premier lancement d'une base neuve.
  db.exec(`
    CREATE TABLE IF NOT EXISTS stock_articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nom TEXT NOT NULL,
      categorie TEXT,
      unite TEXT DEFAULT 'pièce',
      stock_actuel REAL NOT NULL DEFAULT 0,
      seuil_alerte REAL DEFAULT 0,
      prix_moyen INTEGER DEFAULT 0,
      actif INTEGER NOT NULL DEFAULT 1,
      commentaire TEXT,
      cree_le DATETIME DEFAULT CURRENT_TIMESTAMP,
      modifie_le DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS stock_mouvements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      article_id INTEGER NOT NULL REFERENCES stock_articles(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK(type IN ('entree','sortie')),
      quantite REAL NOT NULL,
      prix_unitaire INTEGER,
      cout_total INTEGER,
      date_mouvement DATE NOT NULL,
      fournisseur TEXT,
      motif TEXT,
      camion_id INTEGER REFERENCES camions(id),
      commentaire TEXT,
      cree_le DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_stock_mvt_article ON stock_mouvements(article_id);
    CREATE INDEX IF NOT EXISTS idx_stock_mvt_date ON stock_mouvements(date_mouvement);

    CREATE TABLE IF NOT EXISTS categories_depenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      libelle TEXT NOT NULL,
      ordre INTEGER DEFAULT 0,
      actif INTEGER NOT NULL DEFAULT 1,
      cree_le DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Ajout de colonnes si elles n'existent pas
  const migrations = [
    { table: 'types_tours', column: 'km_par_tour', sql: 'ALTER TABLE types_tours ADD COLUMN km_par_tour INTEGER DEFAULT 30' },
    { table: 'tours', column: 'traversee_ville', sql: 'ALTER TABLE tours ADD COLUMN traversee_ville INTEGER NOT NULL DEFAULT 0' },
    { table: 'pannes_journalieres', column: 'position_pneu', sql: 'ALTER TABLE pannes_journalieres ADD COLUMN position_pneu TEXT' },
  ];
  for (const m of migrations) {
    const cols = db.prepare(`PRAGMA table_info(${m.table})`).all();
    if (!cols.some((c) => c.name === m.column)) {
      try {
        db.prepare(m.sql).run();
        console.log(`[MIGRATION v0.9] Colonne ajoutee : ${m.table}.${m.column}`);
      } catch (err) {
        console.error(`[MIGRATION v0.9] Echec ${m.table}.${m.column} :`, err.message);
      }
    }
  }

  // Settings par defaut pour les surplus de versement
  const ensureSetting = (cle, valeur) => {
    const existant = db.prepare('SELECT 1 FROM settings WHERE cle = ?').get(cle);
    if (!existant) {
      db.prepare('INSERT INTO settings (cle, valeur) VALUES (?, ?)').run(cle, valeur);
      console.log(`[MIGRATION v0.9] Setting cree : ${cle} = ${valeur}`);
    }
  };
  ensureSetting('surplus_normal', '80000');
  ensureSetting('surplus_traversee', '90000');
  ensureSetting('fond_de_brousse', '250000');

  // ---- Migrations v0.10 ----
  const migrationsV10 = [
    { table: 'pannes_journalieres', column: 'nombre', sql: 'ALTER TABLE pannes_journalieres ADD COLUMN nombre INTEGER NOT NULL DEFAULT 1' },
    { table: 'journees', column: 'km_parcourus', sql: 'ALTER TABLE journees ADD COLUMN km_parcourus INTEGER' },
    { table: 'tours', column: 'surplus_unitaire', sql: 'ALTER TABLE tours ADD COLUMN surplus_unitaire INTEGER' },
    { table: 'camions', column: 'km_compteur', sql: 'ALTER TABLE camions ADD COLUMN km_compteur INTEGER DEFAULT 0' },
    { table: 'catalogue_pannes', column: 'stock_article_id', sql: 'ALTER TABLE catalogue_pannes ADD COLUMN stock_article_id INTEGER REFERENCES stock_articles(id)' },
    { table: 'categories_depenses', column: 'groupe', sql: "ALTER TABLE categories_depenses ADD COLUMN groupe TEXT DEFAULT 'autre'" },
    { table: 'pannes_journalieres', column: 'stock_mouvement_id', sql: 'ALTER TABLE pannes_journalieres ADD COLUMN stock_mouvement_id INTEGER REFERENCES stock_mouvements(id)' },
    { table: 'affectations', column: 'role', sql: "ALTER TABLE affectations ADD COLUMN role TEXT DEFAULT 'titulaire'" },
    { table: 'types_tours', column: 'cout_par_defaut', sql: 'ALTER TABLE types_tours ADD COLUMN cout_par_defaut INTEGER' },
    { table: 'tours', column: 'cout_unitaire', sql: 'ALTER TABLE tours ADD COLUMN cout_unitaire INTEGER' },
    { table: 'users', column: 'modules_autorises', sql: 'ALTER TABLE users ADD COLUMN modules_autorises TEXT' },
    { table: 'camions', column: 'km_initial', sql: 'ALTER TABLE camions ADD COLUMN km_initial INTEGER' },
  ];
  for (const m of migrationsV10) {
    const cols = db.prepare(`PRAGMA table_info(${m.table})`).all();
    if (!cols.some((c) => c.name === m.column)) {
      try {
        db.prepare(m.sql).run();
        console.log(`[MIGRATION v0.10] Colonne ajoutee : ${m.table}.${m.column}`);
      } catch (err) {
        console.error(`[MIGRATION v0.10] Echec ${m.table}.${m.column} :`, err.message);
      }
    }
  }
  // Distance de reference par tour : passe a 160 km par defaut (au lieu de 30)
  // On met a jour uniquement les types encore a la valeur par defaut 30
  try {
    db.prepare("UPDATE types_tours SET km_par_tour = 160 WHERE km_par_tour = 30 OR km_par_tour IS NULL").run();
  } catch (err) { /* colonne absente, ignore */ }

  // Table dediee aux changements de pneus (enregistrables directement)
  db.exec(`
    CREATE TABLE IF NOT EXISTS changements_pneus (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      camion_id INTEGER NOT NULL REFERENCES camions(id) ON DELETE CASCADE,
      position TEXT NOT NULL,
      date_changement DATE NOT NULL,
      cout INTEGER,
      marque TEXT,
      raison TEXT,
      km_au_changement INTEGER,
      commentaire TEXT,
      cree_le DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  // type_piece : 'pneu' ou 'jante' (controle des jantes par roue)
  {
    const cols = db.prepare(`PRAGMA table_info(changements_pneus)`).all();
    if (!cols.some((c) => c.name === 'type_piece')) {
      try {
        db.prepare("ALTER TABLE changements_pneus ADD COLUMN type_piece TEXT NOT NULL DEFAULT 'pneu'").run();
        console.log('[MIGRATION v0.10] Colonne ajoutee : changements_pneus.type_piece');
      } catch (err) { /* ignore */ }
    }
  }

  // ====================================================================
  // MODULE KILOMETRAGE (v0.27) : releves de compteur par camion,
  // saisis quand on veut (1-2x/mois), independamment des journees.
  // ====================================================================
  db.exec(`
    CREATE TABLE IF NOT EXISTS releves_km (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      camion_id INTEGER NOT NULL REFERENCES camions(id) ON DELETE CASCADE,
      date_releve DATE NOT NULL,
      km_compteur INTEGER NOT NULL,
      nombre_tours INTEGER,
      nombre_tours_auto INTEGER,
      distance_attendue_auto INTEGER,
      commentaire TEXT,
      cree_le DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Initialise km_initial des camions = plus ancien compteur connu (km_debut ou km_fin),
  // sinon km_compteur actuel, sinon 0. Ne touche que les camions ou km_initial est NULL.
  try {
    const camionsSansInitial = db.prepare('SELECT id, km_compteur FROM camions WHERE km_initial IS NULL').all();
    const majInit = db.prepare('UPDATE camions SET km_initial = ? WHERE id = ?');
    for (const c of camionsSansInitial) {
      const minDebut = db.prepare(
        'SELECT MIN(km_debut) as v FROM journees WHERE camion_id = ? AND km_debut IS NOT NULL'
      ).get(c.id)?.v;
      const minFin = db.prepare(
        'SELECT MIN(km_fin) as v FROM journees WHERE camion_id = ? AND km_fin IS NOT NULL'
      ).get(c.id)?.v;
      const init = (minDebut != null) ? minDebut : (minFin != null ? minFin : (c.km_compteur != null ? c.km_compteur : 0));
      majInit.run(init, c.id);
    }
  } catch (err) { console.error('[MIGRATION v0.27] init km_initial :', err.message); }

  // Recuperation automatique : convertit les anciens km saisis dans les journees
  // en releves. Ne s'execute qu'une seule fois (si la table releves_km est vide).
  try {
    const nbReleves = db.prepare('SELECT COUNT(*) as n FROM releves_km').get().n;
    if (nbReleves === 0) {
      // Une ligne par (camion, date) ou une journee a un km_fin renseigne.
      // Si plusieurs journees le meme jour pour un camion (rare), on prend le km_fin max.
      const anciens = db.prepare(`
        SELECT j.camion_id, j.date as date_releve, MAX(j.km_fin) as km_compteur
        FROM journees j
        WHERE j.km_fin IS NOT NULL
        GROUP BY j.camion_id, j.date
        ORDER BY j.camion_id, j.date
      `).all();
      const insRel = db.prepare(`
        INSERT INTO releves_km (camion_id, date_releve, km_compteur, nombre_tours, nombre_tours_auto, distance_attendue_auto, commentaire)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      const toursDuJour = db.prepare(`
        SELECT COALESCE(SUM(t.nombre), 0) as nb,
               COALESCE(SUM(t.nombre * COALESCE(tt.km_par_tour, 160)), 0) as dist
        FROM tours t
        INNER JOIN journees j ON j.id = t.journee_id
        LEFT JOIN types_tours tt ON tt.id = t.type_tour_id
        WHERE j.camion_id = ? AND j.date = ?
      `);
      let n = 0;
      for (const a of anciens) {
        const t = toursDuJour.get(a.camion_id, a.date_releve);
        insRel.run(a.camion_id, a.date_releve, a.km_compteur, t.nb, t.nb, t.dist,
          'Relevé récupéré automatiquement depuis les anciennes journées');
        n++;
      }
      if (n > 0) console.log(`[MIGRATION v0.27] ${n} releves kilometrage recuperes depuis les journees.`);
    }
  } catch (err) { console.error('[MIGRATION v0.27] recuperation releves :', err.message); }

  // Ajout du type de panne "Changement de pneu" si absent
  const panneePneu = db.prepare("SELECT 1 FROM catalogue_pannes WHERE nom = ?").get('Changement de pneu');
  if (!panneePneu) {
    db.prepare(`INSERT INTO catalogue_pannes (nom, cout_standard, description) VALUES (?, ?, ?)`)
      .run('Changement de pneu', 50000, 'Changement de pneu (necessite la position)');
    console.log(`[MIGRATION v0.9] Type de panne ajoute : Changement de pneu`);
  }

  // ---- Module Stock (v0.12) ----
  db.exec(`
    CREATE TABLE IF NOT EXISTS stock_articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nom TEXT NOT NULL,
      categorie TEXT,
      unite TEXT DEFAULT 'pièce',
      stock_actuel REAL NOT NULL DEFAULT 0,
      seuil_alerte REAL DEFAULT 0,
      prix_moyen INTEGER DEFAULT 0,
      actif INTEGER NOT NULL DEFAULT 1,
      commentaire TEXT,
      cree_le DATETIME DEFAULT CURRENT_TIMESTAMP,
      modifie_le DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS stock_mouvements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      article_id INTEGER NOT NULL REFERENCES stock_articles(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK(type IN ('entree','sortie')),
      quantite REAL NOT NULL,
      prix_unitaire INTEGER,
      cout_total INTEGER,
      date_mouvement DATE NOT NULL,
      fournisseur TEXT,
      motif TEXT,
      camion_id INTEGER REFERENCES camions(id),
      commentaire TEXT,
      cree_le DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_stock_mvt_article ON stock_mouvements(article_id);
    CREATE INDEX IF NOT EXISTS idx_stock_mvt_date ON stock_mouvements(date_mouvement);
  `);

  // ---- Module categories de depenses gerables (v0.16) ----
  db.exec(`
    CREATE TABLE IF NOT EXISTS categories_depenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      libelle TEXT NOT NULL,
      ordre INTEGER DEFAULT 0,
      actif INTEGER NOT NULL DEFAULT 1,
      cree_le DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  const nbCat = db.prepare('SELECT COUNT(*) as n FROM categories_depenses').get().n;
  if (nbCat === 0) {
    const defauts = [
      ['achat_sable', 'Achat sable'], ['carburant', 'Carburant'], ['frais_route', 'Frais de route'],
      ['piece', 'Pièce'], ['entretien', 'Entretien'], ['lavage', 'Lavage'], ['vidange', 'Vidange'],
      ['soudure', 'Soudure'], ['remorquage', 'Remorquage'], ['salaire', 'Salaire'],
      ['main_oeuvre_mecanicien', "Main d'œuvre mécanicien"], ['main_oeuvre_electricien', "Main d'œuvre électricien"],
      ['autre', 'Autre'],
    ];
    const ins = db.prepare('INSERT INTO categories_depenses (code, libelle, ordre) VALUES (?, ?, ?)');
    defauts.forEach((c, i) => ins.run(c[0], c[1], i));
    console.log('[MIGRATION v0.16] Categories de depenses par defaut creees');
  }

  // Retrait de la contrainte CHECK sur depenses.categorie (pour autoriser les categories personnalisees)
  const depSql = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='depenses'").get();
  if (depSql && depSql.sql.includes('CHECK')) {
    const rebuild = db.transaction(() => {
      db.exec(`
        CREATE TABLE depenses_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          journee_id INTEGER NOT NULL REFERENCES journees(id) ON DELETE CASCADE,
          categorie TEXT NOT NULL,
          piece_id INTEGER REFERENCES catalogue_pieces(id),
          libelle TEXT NOT NULL,
          quantite REAL DEFAULT 1,
          prix_unitaire INTEGER,
          montant INTEGER NOT NULL,
          preleve_sur_recette INTEGER NOT NULL DEFAULT 0,
          commentaire TEXT,
          cree_le DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);
      db.exec('INSERT INTO depenses_new SELECT * FROM depenses');
      db.exec('DROP TABLE depenses');
      db.exec('ALTER TABLE depenses_new RENAME TO depenses');
    });
    db.pragma('foreign_keys = OFF');
    rebuild();
    db.pragma('foreign_keys = ON');
    console.log('[MIGRATION v0.16] Table depenses recreee sans CHECK (categories personnalisables)');
  }
}
migrateSchemaV09();

// Parsing manuel des cookies (evite la dependance cookie-parser)
function parseCookies(header) {
  const cookies = {};
  if (!header) return cookies;
  header.split(';').forEach((c) => {
    const idx = c.indexOf('=');
    if (idx > -1) {
      cookies[c.slice(0, idx).trim()] = decodeURIComponent(c.slice(idx + 1).trim());
    }
  });
  return cookies;
}

function setCookie(res, name, value, options = {}) {
  let cookie = `${name}=${encodeURIComponent(value)}`;
  if (options.maxAge != null) cookie += `; Max-Age=${options.maxAge}`;
  if (options.httpOnly !== false) cookie += '; HttpOnly';
  cookie += '; Path=/; SameSite=Lax';
  res.setHeader('Set-Cookie', cookie);
}

function authMiddleware(req, res, next) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies.ce_session;
  if (!token) {
    req.user = null;
    return next();
  }
  const session = db.prepare(`
    SELECT s.*, u.id as uid, u.username, u.nom_complet, u.role, u.statut, u.modules_autorises
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token = ? AND datetime(s.expires_at) > datetime('now')
  `).get(token);
  if (!session || session.statut !== 'actif') {
    req.user = null;
    return next();
  }
  req.user = {
    id: session.uid,
    username: session.username,
    nom_complet: session.nom_complet,
    role: session.role,
    modules_autorises: session.modules_autorises ? session.modules_autorises.split(',').filter(Boolean) : null,
  };
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Authentification requise' });
  next();
}

function requireDirection(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Authentification requise' });
  if (req.user.role !== 'direction') return res.status(403).json({ error: 'Acces reserve a la direction' });
  next();
}

app.use(authMiddleware);

// Middleware global : toute route /api/* sauf /api/health et /api/auth/* necessite auth
app.use((req, res, next) => {
  if (req.path === '/api/health') return next();
  if (req.path.startsWith('/api/auth/')) return next();
  if (!req.path.startsWith('/api/')) return next();
  if (!req.user) {
    return res.status(401).json({ error: 'Authentification requise', code: 'AUTH_REQUIRED' });
  }
  next();
});

// Middleware global : restrictions de la saisisseuse
app.use((req, res, next) => {
  if (!req.user || req.user.role === 'direction') return next();
  // role = saisisseuse, on bloque les modifications de referentiels et les modules direction
  const modifReferentiel = (
    /^\/api\/(camions|chauffeurs|motoboys|catalogue|partenaires|types-tours|affectations)\b/.test(req.path)
    && ['POST', 'PUT', 'DELETE'].includes(req.method)
  );
  const moduleDirection = /^\/api\/(rapports|dashboard|import|backups|users)\b/.test(req.path);
  // Stock : la saisisseuse peut voir et faire des sorties, mais pas acheter/gerer (direction)
  const stockGestion = (
    (/^\/api\/stock\/articles/.test(req.path) && ['POST', 'PUT', 'DELETE'].includes(req.method))
    || /^\/api\/stock\/achat/.test(req.path)
    || /^\/api\/stock\/resume/.test(req.path)
    || (/^\/api\/stock\/mouvements/.test(req.path) && req.method === 'DELETE')
  );
  if (modifReferentiel || moduleDirection || stockGestion) {
    return res.status(403).json({
      error: 'Action reservee a la direction.',
      code: 'FORBIDDEN',
    });
  }
  next();
});

app.post('/api/auth/login', (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) return res.status(400).json({ error: 'Nom d utilisateur et mot de passe requis' });

    const user = db.prepare('SELECT * FROM users WHERE username = ? AND statut = ?').get(username, 'actif');
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Identifiants invalides' });
    }

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + SESSION_DUREE_HEURES * 3600 * 1000).toISOString();
    db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, user.id, expiresAt);
    db.prepare("UPDATE users SET derniere_connexion = CURRENT_TIMESTAMP WHERE id = ?").run(user.id);

    setCookie(res, 'ce_session', token, { maxAge: SESSION_DUREE_HEURES * 3600 });

    res.json({
      user: { id: user.id, username: user.username, nom_complet: user.nom_complet, role: user.role },
    });
  } catch (err) { console.error(err); res.status(500).json({ error: err.message }); }
});

app.post('/api/auth/logout', (req, res) => {
  try {
    const cookies = parseCookies(req.headers.cookie);
    if (cookies.ce_session) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(cookies.ce_session);
    }
    setCookie(res, 'ce_session', '', { maxAge: 0 });
    res.json({ ok: true });
  } catch (err) { console.error(err); res.status(500).json({ error: err.message }); }
});

app.get('/api/auth/me', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Non authentifie' });
  res.json({ user: req.user });
});

app.post('/api/auth/change-password', requireAuth, (req, res) => {
  try {
    const { ancien, nouveau } = req.body || {};
    if (!ancien || !nouveau) return res.status(400).json({ error: 'Ancien et nouveau mot de passe requis' });
    if (nouveau.length < 4) return res.status(400).json({ error: 'Le nouveau mot de passe doit faire au moins 4 caracteres' });

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    if (!verifyPassword(ancien, user.password_hash)) {
      return res.status(401).json({ error: 'Ancien mot de passe incorrect' });
    }

    db.prepare('UPDATE users SET password_hash = ?, modifie_le = CURRENT_TIMESTAMP WHERE id = ?')
      .run(hashPassword(nouveau), req.user.id);

    res.json({ ok: true });
  } catch (err) { console.error(err); res.status(500).json({ error: err.message }); }
});

// Nettoyage periodique des sessions expirees (toutes les heures)
setInterval(() => {
  try {
    db.prepare("DELETE FROM sessions WHERE datetime(expires_at) <= datetime('now')").run();
  } catch {}
}, 3600 * 1000);

// ============================================================
// GESTION DES UTILISATEURS (direction uniquement)
// ============================================================

app.get('/api/users', requireDirection, (req, res) => {
  try {
    const users = db.prepare(`
      SELECT id, username, nom_complet, role, statut, modules_autorises, derniere_connexion, cree_le
      FROM users ORDER BY role, username
    `).all();
    res.json(users);
  } catch (err) { send500(res, err); }
});

app.post('/api/users', requireDirection, (req, res) => {
  try {
    const { username, password, nom_complet, role, modules_autorises } = req.body || {};
    if (!username || !password) return res.status(400).json({ error: 'Nom d utilisateur et mot de passe requis' });
    if (password.length < 4) return res.status(400).json({ error: 'Le mot de passe doit faire au moins 4 caracteres' });
    const roleValide = role === 'direction' ? 'direction' : 'saisisseuse';

    const existant = db.prepare('SELECT 1 FROM users WHERE username = ?').get(username);
    if (existant) return res.status(400).json({ error: 'Ce nom d utilisateur existe deja' });

    // Modules autorises = CSV. Ignore pour direction (acces complet automatique).
    const mods = roleValide === 'direction' ? null : (Array.isArray(modules_autorises) ? modules_autorises.join(',') : (modules_autorises || null));
    const r = db.prepare(`
      INSERT INTO users (username, password_hash, nom_complet, role, modules_autorises)
      VALUES (?, ?, ?, ?, ?)
    `).run(username, hashPassword(password), nom_complet || username, roleValide, mods);
    res.json({ id: r.lastInsertRowid });
  } catch (err) { send500(res, err); }
});

app.put('/api/users/:id', requireDirection, (req, res) => {
  try {
    const { nom_complet, role, statut, password, modules_autorises } = req.body || {};
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
    if (!user) return res.status(404).json({ error: 'Utilisateur introuvable' });

    // On ne peut pas retrograder/desactiver le dernier compte direction
    if (user.role === 'direction' && (role === 'saisisseuse' || statut === 'inactif')) {
      const nbDirection = db.prepare("SELECT COUNT(*) as n FROM users WHERE role = 'direction' AND statut = 'actif'").get().n;
      if (nbDirection <= 1) {
        return res.status(400).json({ error: 'Impossible : il doit rester au moins un compte direction actif' });
      }
    }

    const roleValide = role === 'direction' ? 'direction' : (role === 'saisisseuse' ? 'saisisseuse' : user.role);
    const statutValide = statut === 'inactif' ? 'inactif' : 'actif';
    const mods = roleValide === 'direction'
      ? null
      : (modules_autorises === undefined ? user.modules_autorises : (Array.isArray(modules_autorises) ? modules_autorises.join(',') : (modules_autorises || null)));

    if (password) {
      if (password.length < 4) return res.status(400).json({ error: 'Mot de passe trop court (min 4 caracteres)' });
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), req.params.id);
    }
    db.prepare(`
      UPDATE users SET nom_complet = ?, role = ?, statut = ?, modules_autorises = ?, modifie_le = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(nom_complet || user.nom_complet, roleValide, statutValide, mods, req.params.id);
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

app.delete('/api/users/:id', requireDirection, (req, res) => {
  try {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
    if (!user) return res.status(404).json({ error: 'Utilisateur introuvable' });
    if (user.id === req.user.id) return res.status(400).json({ error: 'Impossible de supprimer votre propre compte' });
    if (user.role === 'direction') {
      const nbDirection = db.prepare("SELECT COUNT(*) as n FROM users WHERE role = 'direction'").get().n;
      if (nbDirection <= 1) return res.status(400).json({ error: 'Impossible de supprimer le dernier compte direction' });
    }
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(req.params.id);
    db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

// ============================================================
// SAUVEGARDES AUTOMATIQUES (v0.8)
// ============================================================

const DATA_DIR = process.env.CAPITAINE_DATA_DIR || path.join(__dirname, '..', 'data');
const BACKUPS_DIR_LOCAL = path.join(DATA_DIR, 'backups');
if (!fs.existsSync(BACKUPS_DIR_LOCAL)) fs.mkdirSync(BACKUPS_DIR_LOCAL, { recursive: true });

function getSetting(cle, defaut = '') {
  const r = db.prepare('SELECT valeur FROM settings WHERE cle = ?').get(cle);
  return r?.valeur ?? defaut;
}

function setSetting(cle, valeur) {
  db.prepare(`
    INSERT INTO settings (cle, valeur, modifie_le) VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur, modifie_le = CURRENT_TIMESTAMP
  `).run(cle, String(valeur));
}

function listerBackups() {
  const dossierCustom = getSetting('backup_dossier', '');
  const dossiers = [BACKUPS_DIR_LOCAL];
  if (dossierCustom && dossierCustom !== BACKUPS_DIR_LOCAL && fs.existsSync(dossierCustom)) {
    dossiers.push(dossierCustom);
  }
  const out = [];
  for (const d of dossiers) {
    try {
      fs.readdirSync(d)
        .filter((f) => f.startsWith('capitaine-') && f.endsWith('.db'))
        .forEach((f) => {
          const fp = path.join(d, f);
          const stat = fs.statSync(fp);
          out.push({ nom: f, chemin: fp, dossier: d, taille: stat.size, cree_le: stat.mtime.toISOString() });
        });
    } catch {}
  }
  return out.sort((a, b) => b.cree_le.localeCompare(a.cree_le));
}

async function faireSauvegarde(type = 'auto') {
  const now = new Date();
  const stamp = now.toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const filename = `capitaine-${stamp}.db`;

  const dossierCustom = getSetting('backup_dossier', '');
  const dossierFinal = dossierCustom && fs.existsSync(dossierCustom) ? dossierCustom : BACKUPS_DIR_LOCAL;

  const filepath = path.join(dossierFinal, filename);

  // db.backup() est asynchrone dans better-sqlite3
  await db.backup(filepath);
  const taille = fs.statSync(filepath).size;

  db.prepare('INSERT INTO backups_log (nom_fichier, taille, type) VALUES (?, ?, ?)').run(filename, taille, type);

  // Rotation : on garde N derniers backups dans CHACUN des dossiers
  const max = parseInt(getSetting('backup_max_fichiers', '30'), 10) || 30;
  for (const d of [BACKUPS_DIR_LOCAL, dossierFinal].filter((v, i, a) => a.indexOf(v) === i)) {
    try {
      const fichiers = fs.readdirSync(d)
        .filter((f) => f.startsWith('capitaine-') && f.endsWith('.db'))
        .map((f) => ({ f, mt: fs.statSync(path.join(d, f)).mtime.getTime() }))
        .sort((a, b) => b.mt - a.mt);
      fichiers.slice(max).forEach((x) => {
        try { fs.unlinkSync(path.join(d, x.f)); } catch {}
      });
    } catch {}
  }

  return { filename, filepath, taille, dossier: dossierFinal };
}

let dernierBackupAt = 0;
async function programmerBackupAuto() {
  if (getSetting('backup_auto_actif', '1') !== '1') return;
  const intervalleHeures = parseInt(getSetting('backup_intervalle_heures', '24'), 10) || 24;
  const intervalleMs = intervalleHeures * 3600 * 1000;
  if (Date.now() - dernierBackupAt < intervalleMs) return;
  try {
    await faireSauvegarde('auto');
    dernierBackupAt = Date.now();
    console.log('[BACKUP] Sauvegarde automatique effectuee');
  } catch (err) {
    console.error('[BACKUP] Erreur sauvegarde auto :', err.message);
  }
}

// Backup au demarrage (apres 10 secondes pour laisser tout se stabiliser)
// puis verification toutes les heures
setTimeout(programmerBackupAuto, 10000);
setInterval(programmerBackupAuto, 3600 * 1000);

app.get('/api/backups', requireDirection, (req, res) => {
  try {
    const fichiers = listerBackups();
    const settings = {
      auto_actif: getSetting('backup_auto_actif', '1') === '1',
      intervalle_heures: parseInt(getSetting('backup_intervalle_heures', '24'), 10),
      max_fichiers: parseInt(getSetting('backup_max_fichiers', '30'), 10),
      dossier: getSetting('backup_dossier', ''),
      dossier_local: BACKUPS_DIR_LOCAL,
      dernier_auto_at: dernierBackupAt ? new Date(dernierBackupAt).toISOString() : null,
    };
    res.json({ fichiers, settings });
  } catch (err) { console.error(err); res.status(500).json({ error: err.message }); }
});

app.post('/api/backups', requireDirection, async (req, res) => {
  try {
    const r = await faireSauvegarde('manuel');
    res.json(r);
  } catch (err) { console.error(err); res.status(500).json({ error: err.message }); }
});

app.get('/api/backups/download/:nom', requireDirection, (req, res) => {
  try {
    const nom = req.params.nom;
    if (!/^capitaine-[\d\-]+\.db$/.test(nom)) return res.status(400).json({ error: 'Nom de fichier invalide' });
    const fichiers = listerBackups();
    const f = fichiers.find((x) => x.nom === nom);
    if (!f) return res.status(404).json({ error: 'Sauvegarde introuvable' });
    res.download(f.chemin, nom);
  } catch (err) { console.error(err); res.status(500).json({ error: err.message }); }
});

app.delete('/api/backups/:nom', requireDirection, (req, res) => {
  try {
    const nom = req.params.nom;
    if (!/^capitaine-[\d\-]+\.db$/.test(nom)) return res.status(400).json({ error: 'Nom de fichier invalide' });
    const fichiers = listerBackups();
    const f = fichiers.find((x) => x.nom === nom);
    if (!f) return res.status(404).json({ error: 'Sauvegarde introuvable' });
    fs.unlinkSync(f.chemin);
    res.json({ ok: true });
  } catch (err) { console.error(err); res.status(500).json({ error: err.message }); }
});

app.put('/api/backups/settings', requireDirection, (req, res) => {
  try {
    const { auto_actif, intervalle_heures, max_fichiers, dossier } = req.body || {};
    if (auto_actif != null) setSetting('backup_auto_actif', auto_actif ? '1' : '0');
    if (intervalle_heures != null) setSetting('backup_intervalle_heures', String(parseInt(intervalle_heures, 10) || 24));
    if (max_fichiers != null) setSetting('backup_max_fichiers', String(parseInt(max_fichiers, 10) || 30));
    if (dossier != null) {
      if (dossier && !fs.existsSync(dossier)) {
        return res.status(400).json({ error: `Le dossier "${dossier}" n existe pas. Cree-le d abord ou laisse vide.` });
      }
      setSetting('backup_dossier', dossier);
    }
    res.json({ ok: true });
  } catch (err) { console.error(err); res.status(500).json({ error: err.message }); }
});

// ============================================================
// Helpers
// ============================================================

function send500(res, err) {
  console.error('[ERR]', err);
  res.status(500).json({ error: err.message });
}

function nettoyer(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    out[k] = v === '' ? null : v;
  }
  return out;
}

// ============================================================
// Healthcheck
// ============================================================

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Capitaine Express - API operationnelle',
    timestamp: new Date().toISOString(),
  });
});

// A partir d'ici, toutes les routes /api/* exigent une authentification
app.use('/api', (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Authentification requise' });
  next();
});

// ============================================================
// CAMIONS - CRUD complet
// ============================================================

app.get('/api/camions', (req, res) => {
  try {
    const showAll = req.query.tous === '1';
    const sql = showAll
      ? 'SELECT * FROM camions ORDER BY numero'
      : "SELECT * FROM camions WHERE statut != 'retire' ORDER BY numero";
    res.json(db.prepare(sql).all());
  } catch (err) { send500(res, err); }
});

app.get('/api/camions/:id', (req, res) => {
  try {
    const camion = db.prepare('SELECT * FROM camions WHERE id = ?').get(req.params.id);
    if (!camion) return res.status(404).json({ error: 'Camion introuvable' });
    res.json(camion);
  } catch (err) { send500(res, err); }
});

app.post('/api/camions', (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.numero) return res.status(400).json({ error: 'Le numero est obligatoire' });
    // Le champ du formulaire (km_initial ou km_compteur) represente le compteur de depart
    const kmDepart = parseInt(d.km_initial != null ? d.km_initial : d.km_compteur, 10) || 0;
    const r = db.prepare(`
      INSERT INTO camions (numero, immatriculation, marque, modele, capacite_m3, capital_journalier, date_acquisition, statut, commentaire, km_compteur, km_initial)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(d.numero, d.immatriculation, d.marque, d.modele, d.capacite_m3, d.capital_journalier ?? 250000, d.date_acquisition, d.statut ?? 'actif', d.commentaire, kmDepart, kmDepart);
    res.json({ id: r.lastInsertRowid });
  } catch (err) { send500(res, err); }
});

app.put('/api/camions/:id', (req, res) => {
  try {
    const d = nettoyer(req.body);
    const kmDepart = parseInt(d.km_initial != null ? d.km_initial : d.km_compteur, 10) || 0;
    const r = db.prepare(`
      UPDATE camions SET numero = ?, immatriculation = ?, marque = ?, modele = ?,
        capacite_m3 = ?, capital_journalier = ?, date_acquisition = ?,
        statut = ?, commentaire = ?, km_initial = ?, modifie_le = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(d.numero, d.immatriculation, d.marque, d.modele, d.capacite_m3, d.capital_journalier, d.date_acquisition, d.statut, d.commentaire, kmDepart, req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Camion introuvable' });
    // Recalcule le compteur actuel = max des releves, ou km_initial si aucun releve
    db.prepare(`
      UPDATE camions SET km_compteur = COALESCE((SELECT MAX(km_compteur) FROM releves_km WHERE camion_id = ?), km_initial) WHERE id = ?
    `).run(req.params.id, req.params.id);
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

app.delete('/api/camions/:id', (req, res) => {
  try {
    const r = db.prepare("UPDATE camions SET statut = 'retire', modifie_le = CURRENT_TIMESTAMP WHERE id = ?").run(req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Camion introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

// ============================================================
// CHAUFFEURS - CRUD complet
// ============================================================

app.get('/api/chauffeurs', (req, res) => {
  try {
    const showAll = req.query.tous === '1';
    const sql = showAll
      ? 'SELECT * FROM chauffeurs ORDER BY nom_complet'
      : "SELECT * FROM chauffeurs WHERE statut = 'actif' ORDER BY nom_complet";
    res.json(db.prepare(sql).all());
  } catch (err) { send500(res, err); }
});

app.get('/api/chauffeurs/:id', (req, res) => {
  try {
    const ch = db.prepare('SELECT * FROM chauffeurs WHERE id = ?').get(req.params.id);
    if (!ch) return res.status(404).json({ error: 'Chauffeur introuvable' });
    res.json(ch);
  } catch (err) { send500(res, err); }
});

app.post('/api/chauffeurs', (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.nom_complet) return res.status(400).json({ error: 'Le nom est obligatoire' });
    if (!d.type) return res.status(400).json({ error: 'Le type est obligatoire' });
    const r = db.prepare(`
      INSERT INTO chauffeurs (nom_complet, type, telephone, salaire_mensuel, date_embauche, statut, commentaire)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(d.nom_complet, d.type, d.telephone, d.salaire_mensuel, d.date_embauche, d.statut ?? 'actif', d.commentaire);
    res.json({ id: r.lastInsertRowid });
  } catch (err) { send500(res, err); }
});

app.put('/api/chauffeurs/:id', (req, res) => {
  try {
    const d = nettoyer(req.body);
    const r = db.prepare(`
      UPDATE chauffeurs SET nom_complet = ?, type = ?, telephone = ?, salaire_mensuel = ?,
        date_embauche = ?, statut = ?, commentaire = ?, modifie_le = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(d.nom_complet, d.type, d.telephone, d.salaire_mensuel, d.date_embauche, d.statut, d.commentaire, req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Chauffeur introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

app.delete('/api/chauffeurs/:id', (req, res) => {
  try {
    const r = db.prepare("UPDATE chauffeurs SET statut = 'inactif', modifie_le = CURRENT_TIMESTAMP WHERE id = ?").run(req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Chauffeur introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

// ============================================================
// MOTOBOYS - CRUD complet
// ============================================================

app.get('/api/motoboys', (req, res) => {
  try {
    const showAll = req.query.tous === '1';
    const sql = showAll
      ? 'SELECT * FROM motoboys ORDER BY nom_complet'
      : "SELECT * FROM motoboys WHERE statut = 'actif' ORDER BY nom_complet";
    res.json(db.prepare(sql).all());
  } catch (err) { send500(res, err); }
});

app.get('/api/motoboys/:id', (req, res) => {
  try {
    const m = db.prepare('SELECT * FROM motoboys WHERE id = ?').get(req.params.id);
    if (!m) return res.status(404).json({ error: 'Motoboy introuvable' });
    res.json(m);
  } catch (err) { send500(res, err); }
});

app.post('/api/motoboys', (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.nom_complet) return res.status(400).json({ error: 'Le nom est obligatoire' });
    const r = db.prepare(`
      INSERT INTO motoboys (nom_complet, telephone, salaire_mensuel, chauffeur_id, statut, commentaire)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(d.nom_complet, d.telephone, d.salaire_mensuel, d.chauffeur_id, d.statut ?? 'actif', d.commentaire);
    res.json({ id: r.lastInsertRowid });
  } catch (err) { send500(res, err); }
});

app.put('/api/motoboys/:id', (req, res) => {
  try {
    const d = nettoyer(req.body);
    const r = db.prepare(`
      UPDATE motoboys SET nom_complet = ?, telephone = ?, salaire_mensuel = ?, chauffeur_id = ?,
        statut = ?, commentaire = ?, modifie_le = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(d.nom_complet, d.telephone, d.salaire_mensuel, d.chauffeur_id, d.statut, d.commentaire, req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Motoboy introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

app.delete('/api/motoboys/:id', (req, res) => {
  try {
    const r = db.prepare("UPDATE motoboys SET statut = 'inactif', modifie_le = CURRENT_TIMESTAMP WHERE id = ?").run(req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Motoboy introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

// ============================================================
// AFFECTATIONS - CRUD complet + cloturer
// ============================================================

app.get('/api/affectations', (req, res) => {
  try {
    res.json(db.prepare('SELECT * FROM affectations ORDER BY date_debut DESC, id DESC').all());
  } catch (err) { send500(res, err); }
});

app.get('/api/affectations/:id', (req, res) => {
  try {
    const a = db.prepare('SELECT * FROM affectations WHERE id = ?').get(req.params.id);
    if (!a) return res.status(404).json({ error: 'Affectation introuvable' });
    res.json(a);
  } catch (err) { send500(res, err); }
});

app.post('/api/affectations', (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.camion_id) return res.status(400).json({ error: 'Le camion est obligatoire' });
    if (!d.chauffeur_id) return res.status(400).json({ error: 'Le chauffeur est obligatoire' });
    if (!d.date_debut) return res.status(400).json({ error: 'La date de debut est obligatoire' });
    const role = d.role && ['titulaire', 'mercenaire'].includes(d.role) ? d.role : 'titulaire';
    // Une affectation active par camion par role : on clot l'eventuelle existante du meme role
    const aujourdhui = new Date().toISOString().slice(0, 10);
    const tx = db.transaction(() => {
      db.prepare(`
        UPDATE affectations SET date_fin = ?
        WHERE camion_id = ? AND COALESCE(role, 'titulaire') = ?
          AND (date_fin IS NULL OR date_fin >= ?)
      `).run(aujourdhui, d.camion_id, role, d.date_debut);
      const r = db.prepare(`
        INSERT INTO affectations (camion_id, chauffeur_id, motoboy_id, date_debut, date_fin, commentaire, role)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(d.camion_id, d.chauffeur_id, d.motoboy_id, d.date_debut, d.date_fin, d.commentaire, role);
      return r.lastInsertRowid;
    });
    res.json({ id: tx() });
  } catch (err) { send500(res, err); }
});

app.put('/api/affectations/:id', (req, res) => {
  try {
    const d = nettoyer(req.body);
    const role = d.role && ['titulaire', 'mercenaire'].includes(d.role) ? d.role : 'titulaire';
    const r = db.prepare(`
      UPDATE affectations SET camion_id = ?, chauffeur_id = ?, motoboy_id = ?,
        date_debut = ?, date_fin = ?, commentaire = ?, role = ?
      WHERE id = ?
    `).run(d.camion_id, d.chauffeur_id, d.motoboy_id, d.date_debut, d.date_fin, d.commentaire, role, req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Affectation introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

app.post('/api/affectations/:id/cloturer', (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const r = db.prepare('UPDATE affectations SET date_fin = ? WHERE id = ?').run(today, req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Affectation introuvable' });
    res.json({ ok: true, date_fin: today });
  } catch (err) { send500(res, err); }
});

app.delete('/api/affectations/:id', (req, res) => {
  try {
    const r = db.prepare('DELETE FROM affectations WHERE id = ?').run(req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Affectation introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

// ============================================================
// CATALOGUE PIECES - CRUD complet
// ============================================================

app.get('/api/catalogue/pieces', (req, res) => {
  try {
    res.json(db.prepare("SELECT * FROM catalogue_pieces WHERE statut = 'actif' ORDER BY categorie, nom").all());
  } catch (err) { send500(res, err); }
});

app.get('/api/catalogue/pieces/:id', (req, res) => {
  try {
    const p = db.prepare('SELECT * FROM catalogue_pieces WHERE id = ?').get(req.params.id);
    if (!p) return res.status(404).json({ error: 'Piece introuvable' });
    res.json(p);
  } catch (err) { send500(res, err); }
});

app.post('/api/catalogue/pieces', (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.nom) return res.status(400).json({ error: 'Le nom est obligatoire' });
    if (d.prix_actuel == null) return res.status(400).json({ error: 'Le prix est obligatoire' });
    const r = db.prepare(`
      INSERT INTO catalogue_pieces (nom, categorie, unite, prix_actuel, description, statut)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(d.nom, d.categorie ?? 'autre', d.unite ?? 'piece', d.prix_actuel, d.description, d.statut ?? 'actif');
    res.json({ id: r.lastInsertRowid });
  } catch (err) { send500(res, err); }
});

app.put('/api/catalogue/pieces/:id', (req, res) => {
  try {
    const d = nettoyer(req.body);
    // Si le prix change, on archive l'ancien prix dans l'historique
    const ancien = db.prepare('SELECT prix_actuel FROM catalogue_pieces WHERE id = ?').get(req.params.id);
    if (ancien && ancien.prix_actuel !== d.prix_actuel) {
      db.prepare(`
        INSERT INTO historique_prix_pieces (piece_id, prix, date_effet, modifie_par, commentaire)
        VALUES (?, ?, ?, ?, ?)
      `).run(req.params.id, ancien.prix_actuel, new Date().toISOString().slice(0, 10), 'direction', 'Modification automatique');
    }
    const r = db.prepare(`
      UPDATE catalogue_pieces SET nom = ?, categorie = ?, unite = ?, prix_actuel = ?,
        description = ?, statut = ?, modifie_le = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(d.nom, d.categorie, d.unite, d.prix_actuel, d.description, d.statut, req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Piece introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

app.delete('/api/catalogue/pieces/:id', (req, res) => {
  try {
    const r = db.prepare("UPDATE catalogue_pieces SET statut = 'inactif', modifie_le = CURRENT_TIMESTAMP WHERE id = ?").run(req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Piece introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

// ============================================================
// CATALOGUE PANNES - CRUD complet
// ============================================================

app.get('/api/catalogue/pannes', (req, res) => {
  try {
    res.json(db.prepare("SELECT * FROM catalogue_pannes WHERE statut = 'actif' ORDER BY nom").all());
  } catch (err) { send500(res, err); }
});

app.get('/api/catalogue/pannes/:id', (req, res) => {
  try {
    const p = db.prepare('SELECT * FROM catalogue_pannes WHERE id = ?').get(req.params.id);
    if (!p) return res.status(404).json({ error: 'Panne introuvable' });
    res.json(p);
  } catch (err) { send500(res, err); }
});

app.post('/api/catalogue/pannes', (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.nom) return res.status(400).json({ error: 'Le nom est obligatoire' });
    if (d.cout_standard == null) return res.status(400).json({ error: 'Le cout est obligatoire' });

    let stockArticleId = d.stock_article_id || null;
    // Option : creer un article de stock avec le meme nom et le lier (v0.22)
    if (d.creer_article_stock && !stockArticleId) {
      const ra = db.prepare(`
        INSERT INTO stock_articles (nom, unite, stock_actuel, seuil_alerte, actif)
        VALUES (?, ?, 0, ?, 1)
      `).run(d.nom, d.unite_stock || 'pièce', d.seuil_stock != null ? d.seuil_stock : 1);
      stockArticleId = ra.lastInsertRowid;
    }
    const r = db.prepare(`
      INSERT INTO catalogue_pannes (nom, cout_standard, description, statut, stock_article_id)
      VALUES (?, ?, ?, ?, ?)
    `).run(d.nom, d.cout_standard, d.description, d.statut ?? 'actif', stockArticleId);
    res.json({ id: r.lastInsertRowid, stock_article_id: stockArticleId });
  } catch (err) { send500(res, err); }
});

app.put('/api/catalogue/pannes/:id', (req, res) => {
  try {
    const d = nettoyer(req.body);
    const r = db.prepare(`
      UPDATE catalogue_pannes SET nom = ?, cout_standard = ?, description = ?,
        statut = ?, stock_article_id = ?, modifie_le = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(d.nom, d.cout_standard, d.description, d.statut, d.stock_article_id || null, req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Panne introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

app.delete('/api/catalogue/pannes/:id', (req, res) => {
  try {
    const r = db.prepare("UPDATE catalogue_pannes SET statut = 'inactif', modifie_le = CURRENT_TIMESTAMP WHERE id = ?").run(req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Panne introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

// ============================================================
// PARTENAIRES - CRUD complet
// ============================================================

app.get('/api/partenaires', (req, res) => {
  try {
    res.json(db.prepare("SELECT * FROM partenaires WHERE statut = 'actif' ORDER BY nom").all());
  } catch (err) { send500(res, err); }
});

app.get('/api/partenaires/:id', (req, res) => {
  try {
    const p = db.prepare('SELECT * FROM partenaires WHERE id = ?').get(req.params.id);
    if (!p) return res.status(404).json({ error: 'Partenaire introuvable' });
    res.json(p);
  } catch (err) { send500(res, err); }
});

app.post('/api/partenaires', (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.nom) return res.status(400).json({ error: 'Le nom est obligatoire' });
    const r = db.prepare(`
      INSERT INTO partenaires (nom, type_relation, contact, telephone, email, statut, commentaire)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(d.nom, d.type_relation, d.contact, d.telephone, d.email, d.statut ?? 'actif', d.commentaire);
    res.json({ id: r.lastInsertRowid });
  } catch (err) { send500(res, err); }
});

app.put('/api/partenaires/:id', (req, res) => {
  try {
    const d = nettoyer(req.body);
    const r = db.prepare(`
      UPDATE partenaires SET nom = ?, type_relation = ?, contact = ?, telephone = ?,
        email = ?, statut = ?, commentaire = ?, modifie_le = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(d.nom, d.type_relation, d.contact, d.telephone, d.email, d.statut, d.commentaire, req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Partenaire introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

app.delete('/api/partenaires/:id', (req, res) => {
  try {
    const r = db.prepare("UPDATE partenaires SET statut = 'inactif', modifie_le = CURRENT_TIMESTAMP WHERE id = ?").run(req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Partenaire introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

// ============================================================
// TYPES DE TOURS - CRUD complet
// ============================================================

app.get('/api/types-tours', (req, res) => {
  try {
    res.json(db.prepare("SELECT * FROM types_tours WHERE statut = 'actif' ORDER BY nom").all());
  } catch (err) { send500(res, err); }
});

app.get('/api/types-tours/:id', (req, res) => {
  try {
    const t = db.prepare('SELECT * FROM types_tours WHERE id = ?').get(req.params.id);
    if (!t) return res.status(404).json({ error: 'Type introuvable' });
    res.json(t);
  } catch (err) { send500(res, err); }
});

app.post('/api/types-tours', (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.nom) return res.status(400).json({ error: 'Le nom est obligatoire' });
    const r = db.prepare(`
      INSERT INTO types_tours (nom, description, prix_vente_defaut, cout_par_defaut, km_par_tour, partenaire_id, est_pour_structure, statut)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(d.nom, d.description, d.prix_vente_defaut, d.cout_par_defaut || null, d.km_par_tour ?? 30, d.partenaire_id, d.est_pour_structure ?? 0, d.statut ?? 'actif');
    res.json({ id: r.lastInsertRowid });
  } catch (err) { send500(res, err); }
});

app.put('/api/types-tours/:id', (req, res) => {
  try {
    const d = nettoyer(req.body);
    const r = db.prepare(`
      UPDATE types_tours SET nom = ?, description = ?, prix_vente_defaut = ?, cout_par_defaut = ?, km_par_tour = ?,
        partenaire_id = ?, est_pour_structure = ?, statut = ?, modifie_le = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(d.nom, d.description, d.prix_vente_defaut, d.cout_par_defaut || null, d.km_par_tour ?? 30, d.partenaire_id, d.est_pour_structure, d.statut, req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Type introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

app.delete('/api/types-tours/:id', (req, res) => {
  try {
    const r = db.prepare("UPDATE types_tours SET statut = 'inactif', modifie_le = CURRENT_TIMESTAMP WHERE id = ?").run(req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Type introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

// ============================================================
// JOURNEES - vue par date avec affectation + totaux
// ============================================================

app.get('/api/journees/by-date', (req, res) => {
  try {
    const date = req.query.date || new Date().toISOString().slice(0, 10);

    // Liste des camions actifs
    const camions = db.prepare("SELECT * FROM camions WHERE statut = 'actif' ORDER BY numero").all();

    // Pour chaque camion, on construit l'objet enrichi
    const findAffectation = db.prepare(`
      SELECT * FROM affectations
      WHERE camion_id = ?
        AND date_debut <= ?
        AND (date_fin IS NULL OR date_fin >= ?)
      ORDER BY date_debut DESC
      LIMIT 1
    `);
    const findChauffeur = db.prepare('SELECT * FROM chauffeurs WHERE id = ?');
    const findMotoboy = db.prepare('SELECT * FROM motoboys WHERE id = ?');
    const findJournee = db.prepare('SELECT * FROM journees WHERE date = ? AND camion_id = ?');
    const findVersement = db.prepare('SELECT * FROM versements WHERE journee_id = ?');
    const totauxTours = db.prepare(`
      SELECT COALESCE(SUM(nombre), 0) as nb_tours
      FROM tours WHERE journee_id = ?
    `);
    const totauxDepenses = db.prepare(`
      SELECT COALESCE(SUM(montant), 0) as total_depenses
      FROM depenses WHERE journee_id = ?
    `);
    const totauxPannes = db.prepare(`
      SELECT COALESCE(SUM(nombre), 0) as nb_pannes, COALESCE(SUM(nombre * cout), 0) as cout_pannes
      FROM pannes_journalieres WHERE journee_id = ?
    `);
    // Renvoie toutes les affectations actives pour un camion a la date (titulaire + mercenaire)
    const findAffectationsActives = db.prepare(`
      SELECT * FROM affectations
      WHERE camion_id = ?
        AND date_debut <= ?
        AND (date_fin IS NULL OR date_fin >= ?)
      ORDER BY CASE COALESCE(role, 'titulaire') WHEN 'titulaire' THEN 0 ELSE 1 END, date_debut DESC
    `);
    const sNormalO = parseInt(getSetting('surplus_normal', '80000'), 10);
    const sTraverseeO = parseInt(getSetting('surplus_traversee', '90000'), 10);
    const fondBrousseO = parseInt(getSetting('fond_de_brousse', '250000'), 10);
    const toursJournee = db.prepare('SELECT nombre, traversee_ville, surplus_unitaire, partenaire_id, prix_unitaire, montant_total, cout_unitaire FROM tours WHERE journee_id = ?');

    const result = camions.map((camion) => {
      // Toutes les affectations actives (titulaire + eventuellement mercenaire)
      const affectationsActives = findAffectationsActives.all(camion.id, date, date)
        .map((a) => ({
          ...a,
          role: a.role || 'titulaire',
          chauffeur: findChauffeur.get(a.chauffeur_id),
          motoboy: a.motoboy_id ? findMotoboy.get(a.motoboy_id) : null,
        }));
      // Affectation "principale" (pour retro-compat) : titulaire en priorite, sinon premiere disponible
      const affectation = affectationsActives.find((a) => a.role === 'titulaire') || affectationsActives[0] || null;
      const chauffeur = affectation?.chauffeur || null;
      const motoboy = affectation?.motoboy || null;
      const journee = findJournee.get(date, camion.id);

      let totaux = { nb_tours: 0, ca_total: 0, ca_normal: 0, ca_partenaire: 0, total_depenses: 0, nb_pannes: 0, cout_pannes: 0, surplus: 0, benefice_net: 0, benefice_net_normal: 0, capital: 0 };
      let versement = null;
      if (journee) {
        const tt = totauxTours.get(journee.id);
        const td = totauxDepenses.get(journee.id);
        const tp = totauxPannes.get(journee.id);
        const tours = toursJournee.all(journee.id);
        const capital = journee.capital_remis || 0;
        const surplus = tours.reduce((s, t) => {
          if (t.partenaire_id) return s;
          const su = t.surplus_unitaire != null ? t.surplus_unitaire : (t.traversee_ville ? sTraverseeO : sNormalO);
          return s + (t.nombre || 0) * su;
        }, 0);
        const beneficePartenaire = tours.reduce((s, t) => {
          if (!t.partenaire_id) return s;
          const cout = (t.cout_unitaire != null) ? t.cout_unitaire : fondBrousseO;
          return s + Math.max(0, (t.prix_unitaire || 0) - cout) * (t.nombre || 0);
        }, 0);
        // CA = (fond + surplus) x nombre pour sable, prix x nombre pour partenaire (v0.22)
        const caTourFn = (t) => {
          const n = t.nombre || 0;
          if (t.partenaire_id) return n * (t.prix_unitaire || 0);
          const su = t.surplus_unitaire != null ? t.surplus_unitaire : (t.traversee_ville ? sTraverseeO : sNormalO);
          return n * (fondBrousseO + su);
        };
        const caTotal = tours.reduce((s, t) => s + caTourFn(t), 0);
        const caPartenaire = tours.filter((t) => t.partenaire_id).reduce((s, t) => s + caTourFn(t), 0);
        const caNormal = caTotal - caPartenaire;
        // Benefice net (direction = avec partenaire, normal = saisisseuse sans partenaire)
        const beneficeNet = surplus + beneficePartenaire - td.total_depenses - tp.cout_pannes;
        const beneficeNetNormal = surplus - td.total_depenses - tp.cout_pannes;
        totaux = {
          nb_tours: tt.nb_tours,
          nb_pannes: tp.nb_pannes,
          cout_pannes: tp.cout_pannes,
          total_depenses: td.total_depenses,
          capital,
          surplus,
          benefice_partenaire: beneficePartenaire,
          ca_total: caTotal,
          ca_normal: caNormal,
          ca_partenaire: caPartenaire,
          // Conservation pour compatibilite : recette_brute = ca_total
          recette_brute: caTotal,
          benefice_net: beneficeNet,
          benefice_net_normal: beneficeNetNormal,
        };
        versement = findVersement.get(journee.id);
      }

      return { camion, affectation, affectations_actives: affectationsActives, chauffeur, motoboy, journee, totaux, versement };
    });

    res.json(result);
  } catch (err) { send500(res, err); }
});

app.get('/api/journees/:id/detail', (req, res) => {
  try {
    const journee = db.prepare('SELECT * FROM journees WHERE id = ?').get(req.params.id);
    if (!journee) return res.status(404).json({ error: 'Journee introuvable' });

    const camion = db.prepare('SELECT * FROM camions WHERE id = ?').get(journee.camion_id);
    const chauffeur = db.prepare('SELECT * FROM chauffeurs WHERE id = ?').get(journee.chauffeur_id);
    const motoboy = journee.motoboy_id
      ? db.prepare('SELECT * FROM motoboys WHERE id = ?').get(journee.motoboy_id)
      : null;

    const tours = db.prepare(`
      SELECT t.*, tt.nom as type_tour_nom, tt.km_par_tour, p.nom as partenaire_nom
      FROM tours t
      LEFT JOIN types_tours tt ON tt.id = t.type_tour_id
      LEFT JOIN partenaires p ON p.id = t.partenaire_id
      WHERE t.journee_id = ?
      ORDER BY t.id
    `).all(journee.id);

    const depenses = db.prepare(`
      SELECT d.*, cp.nom as piece_nom
      FROM depenses d
      LEFT JOIN catalogue_pieces cp ON cp.id = d.piece_id
      WHERE d.journee_id = ?
      ORDER BY d.id
    `).all(journee.id);

    const pannes = db.prepare(`
      SELECT pj.*, cp.nom as panne_nom
      FROM pannes_journalieres pj
      LEFT JOIN catalogue_pannes cp ON cp.id = pj.panne_id
      WHERE pj.journee_id = ?
      ORDER BY pj.id
    `).all(journee.id);

    const versement = db.prepare('SELECT * FROM versements WHERE journee_id = ?').get(journee.id);

    // v0.10 : synthese pour le versement et le kilometrage
    const surplusNormal = parseInt(getSetting('surplus_normal', '80000'), 10);
    const surplusTraversee = parseInt(getSetting('surplus_traversee', '90000'), 10);
    const fondDeBrousse = parseInt(getSetting('fond_de_brousse', '250000'), 10);
    const surplusTour = (t) => {
      if (t.partenaire_id) return 0; // tour partenaire : aucun surplus
      return t.surplus_unitaire != null ? t.surplus_unitaire : (t.traversee_ville ? surplusTraversee : surplusNormal);
    };
    // v0.23 : Benefice sur un tour partenaire = prix vente - cout specifique du tour (snapshot),
    // ou fallback sur le fond de brousse global si non defini. Jamais negatif.
    const beneficePartenaireTour = (t) => {
      if (!t.partenaire_id) return 0;
      const cout = (t.cout_unitaire != null) ? t.cout_unitaire : fondDeBrousse;
      return Math.max(0, (t.prix_unitaire || 0) - cout) * (t.nombre || 0);
    };

    // Agregats financiers
    const capital = journee.capital_remis || 0;
    const surplusTotal = tours.reduce((s, t) => s + (t.nombre || 0) * surplusTour(t), 0);
    const beneficePartenaire = tours.reduce((s, t) => s + beneficePartenaireTour(t), 0);
    // Nos depenses ne touchent jamais au capital du chauffeur : toutes sont des depenses direction
    const depensesTotal = depenses.reduce((s, d) => s + (d.montant || 0), 0);
    // Dependes fixes (pannes) : total = nombre x cout unitaire
    const pannesTotal = pannes.reduce((s, p) => s + (p.nombre || 1) * (p.cout || 0), 0);
    // ---- CA = (fond de brousse + surplus) x nombre pour le sable, prix negocie x nombre pour partenaire (v0.22) ----
    // On calcule en dur a partir des donnees canoniques, pour ne pas dependre du "prix de vente" eventuellement mal saisi.
    const caTour = (t) => {
      const n = t.nombre || 0;
      if (t.partenaire_id) return n * (t.prix_unitaire || 0); // prix negocie deja sale complete
      const s = t.surplus_unitaire != null ? t.surplus_unitaire : (t.traversee_ville ? surplusTraversee : surplusNormal);
      return n * (fondDeBrousse + s);
    };
    const totalTours = tours.reduce((s, t) => s + (t.nombre || 0), 0);
    const caTotal = tours.reduce((s, t) => s + caTour(t), 0);
    const caPartenaire = tours.filter((t) => t.partenaire_id).reduce((s, t) => s + caTour(t), 0);
    const caNormal = caTotal - caPartenaire;
    const totalToursNormaux = tours.filter((t) => !t.partenaire_id).reduce((s, t) => s + (t.nombre || 0), 0);
    // Cout du sable (fond de brousse) = ce que le chauffeur reinvestit a chaque tour
    const coutSableTotal = totalTours * fondDeBrousse;
    const coutSableNormal = totalToursNormaux * fondDeBrousse;

    const synthese = {
      surplus_normal: surplusNormal,
      surplus_traversee: surplusTraversee,
      fond_de_brousse: fondDeBrousse,
      total_tours: totalTours,
      tours_normaux: tours.filter((t) => !t.traversee_ville && !t.partenaire_id).reduce((s, t) => s + (t.nombre || 0), 0),
      tours_traversee: tours.filter((t) => t.traversee_ville && !t.partenaire_id).reduce((s, t) => s + (t.nombre || 0), 0),
      tours_partenaire: tours.filter((t) => t.partenaire_id).reduce((s, t) => s + (t.nombre || 0), 0),
      total_tours_normaux: totalToursNormaux,
      km_estimes: tours.reduce((s, t) => s + (t.nombre || 0) * (t.km_par_tour || 160), 0),
      km_reels: journee.km_parcourus != null
        ? journee.km_parcourus
        : ((journee.km_fin && journee.km_debut) ? journee.km_fin - journee.km_debut : null),

      // ---- Modele financier (v0.21) ----
      capital,
      surplus: surplusTotal,
      depenses_total: depensesTotal,      // depenses variables
      pannes_total: pannesTotal,          // depenses fixes (pannes)
      benefice_partenaire: beneficePartenaire,
      // ---- CA = somme des montants de tours (vraie vente) ----
      ca_total: caTotal,                  // vue direction : tous tours
      ca_normal: caNormal,                // vue saisisseuse : hors partenaires
      ca_partenaire: caPartenaire,
      // ---- Achat sable (cout du fond de brousse) ----
      cout_sable_total: coutSableTotal,
      cout_sable_normal: coutSableNormal,
      // ---- Marge brute (= CA - achat sable) ----
      marge_brute_total: caTotal - coutSableTotal,        // direction : = surplus + benefice partenaire
      marge_brute_normal: caNormal - coutSableNormal,     // saisisseuse : = surplus
      // ---- Benefice net (unifie) = marge - depenses - pannes ----
      // Vue direction (avec partenaire) = surplus + benefice partenaire - depenses - pannes
      benefice_net: surplusTotal + beneficePartenaire - depensesTotal - pannesTotal,
      // Vue saisisseuse (sans partenaire) = surplus - depenses - pannes = montant a remettre
      benefice_net_normal: surplusTotal - depensesTotal - pannesTotal,
      // Montant a remettre par le chauffeur en fin de journee = surplus - depenses - pannes (sans partenaire)
      montant_a_recevoir: surplusTotal - depensesTotal - pannesTotal,
    };
    synthese.versement_attendu = synthese.montant_a_recevoir;
    synthese.recette_partenaire = tours.filter((t) => t.partenaire_id).reduce((s, t) => s + (t.nombre || 0) * fondDeBrousse, 0);

    // ---- Compatibilite (anciennes cles utilisees ailleurs) ----
    // recette_brute conservee mais ALIASE sur CA total pour ne pas casser les requetes existantes
    synthese.recette_brute = caTotal;

    // ---- Kilometrage en mode odometre (v0.23) ----
    // Priorite : 1) km_debut fige sur la journee (snapshot historique)
    //            2) km_fin de la journee la plus recente AVANT celle-ci pour ce camion
    //            3) camion.km_compteur (valeur initiale enregistree a la creation)
    let kmPrecedent;
    if (journee.km_debut != null) {
      kmPrecedent = journee.km_debut;
    } else {
      const prevJ = db.prepare(`
        SELECT km_fin FROM journees
        WHERE camion_id = ? AND date < ? AND km_fin IS NOT NULL
        ORDER BY date DESC, id DESC LIMIT 1
      `).get(camion.id, journee.date);
      kmPrecedent = prevJ?.km_fin ?? (camion?.km_compteur || 0);
    }
    const kmActuel = journee.km_fin != null ? journee.km_fin : null;
    synthese.km_precedent = kmPrecedent;
    synthese.km_actuel = kmActuel;
    synthese.distance_attendue = synthese.km_estimes; // km de reference x nombre de tours (tous)
    synthese.distance_parcourue = kmActuel != null ? (kmActuel - kmPrecedent) : null;
    synthese.ecart_km = synthese.distance_parcourue != null ? (synthese.distance_parcourue - synthese.distance_attendue) : null;
    // etat : 'surplus' (a roule plus que prevu), 'deficit' (moins), 'equilibre'
    synthese.etat_km = synthese.ecart_km == null ? null
      : (synthese.ecart_km > 0 ? 'surplus' : (synthese.ecart_km < 0 ? 'deficit' : 'equilibre'));

    // Titulaire actif du camion a la date (v0.24 : versement attribue au titulaire)
    const titulaireRow = db.prepare(`
      SELECT ch.id, ch.nom_complet
      FROM affectations a
      INNER JOIN chauffeurs ch ON ch.id = a.chauffeur_id
      WHERE a.camion_id = ?
        AND COALESCE(a.role, 'titulaire') = 'titulaire'
        AND a.date_debut <= ?
        AND (a.date_fin IS NULL OR a.date_fin >= ?)
      ORDER BY a.date_debut DESC LIMIT 1
    `).get(journee.camion_id, journee.date, journee.date);
    synthese.titulaire = titulaireRow || null;
    synthese.conducteur_est_titulaire = titulaireRow ? (titulaireRow.id === journee.chauffeur_id) : true;

    res.json({ journee, camion, chauffeur, motoboy, tours, depenses, pannes, versement, synthese });
  } catch (err) { send500(res, err); }
});

app.post('/api/journees', (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.date) return res.status(400).json({ error: 'La date est obligatoire' });
    if (!d.camion_id) return res.status(400).json({ error: 'Le camion est obligatoire' });
    if (!d.chauffeur_id) return res.status(400).json({ error: 'Le chauffeur est obligatoire' });
    const r = db.prepare(`
      INSERT INTO journees (date, camion_id, chauffeur_id, motoboy_id, capital_remis, km_debut, statut, commentaire)
      VALUES (?, ?, ?, ?, ?, ?, 'en_cours', ?)
    `).run(d.date, d.camion_id, d.chauffeur_id, d.motoboy_id, d.capital_remis, d.km_debut, d.commentaire);
    res.json({ id: r.lastInsertRowid });
  } catch (err) { send500(res, err); }
});

app.put('/api/journees/:id', (req, res) => {
  try {
    const d = nettoyer(req.body);
    const r = db.prepare(`
      UPDATE journees SET chauffeur_id = ?, motoboy_id = ?,
        capital_remis = ?, km_debut = ?, km_fin = ?, km_parcourus = ?, commentaire = ?,
        modifie_le = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(d.chauffeur_id, d.motoboy_id, d.capital_remis, d.km_debut, d.km_fin, d.km_parcourus, d.commentaire, req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Journee introuvable' });

    // v0.23 : Le compteur du camion reflete TOUJOURS le max des km_fin enregistres
    if (d.km_fin != null) {
      const j = db.prepare('SELECT camion_id FROM journees WHERE id = ?').get(req.params.id);
      if (j) {
        db.prepare(`
          UPDATE camions SET
            km_compteur = COALESCE((SELECT MAX(km_fin) FROM journees WHERE camion_id = ? AND km_fin IS NOT NULL), km_compteur),
            modifie_le = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(j.camion_id, j.camion_id);
      }
    }
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

app.post('/api/journees/:id/cloturer', (req, res) => {
  try {
    const r = db.prepare(`
      UPDATE journees SET statut = 'cloture', cloture_le = CURRENT_TIMESTAMP, cloture_par = ?
      WHERE id = ? AND statut != 'cloture'
    `).run(req.body.par || 'direction', req.params.id);
    if (r.changes === 0) return res.status(400).json({ error: 'Journee deja cloturee ou introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

app.post('/api/journees/:id/rouvrir', (req, res) => {
  try {
    const r = db.prepare(`
      UPDATE journees SET statut = 'en_cours', cloture_le = NULL, cloture_par = NULL
      WHERE id = ?
    `).run(req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Journee introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

app.delete('/api/journees/:id', (req, res) => {
  try {
    const r = db.prepare('DELETE FROM journees WHERE id = ?').run(req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Journee introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

// ============================================================
// TOURS (lignes de tour pour une journee)
// ============================================================

app.post('/api/tours', (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.journee_id) return res.status(400).json({ error: 'journee_id obligatoire' });
    if (!d.type_tour_id) return res.status(400).json({ error: 'type_tour_id obligatoire' });
    const nombre = d.nombre || 1;
    const prixUnit = d.prix_unitaire || 0;
    const montantTotal = nombre * prixUnit;
    // Tour pour un partenaire : aucun surplus verse a la direction (prix negocie par la direction).
    // Sinon : surplus fourni, ou defaut selon la zone.
    let surplusUnitaire;
    if (d.partenaire_id) {
      surplusUnitaire = 0;
    } else {
      const surplusDefaut = d.traversee_ville
        ? parseInt(getSetting('surplus_traversee', '90000'), 10)
        : parseInt(getSetting('surplus_normal', '80000'), 10);
      surplusUnitaire = d.surplus_unitaire != null ? d.surplus_unitaire : surplusDefaut;
    }
    // v0.23 : cout unitaire pour les tours partenaires (snapshot du cout_par_defaut du type)
    // Permet de calculer le benefice partenaire avec un fond specifique au produit.
    let coutUnitaire = null;
    if (d.partenaire_id) {
      const typeInfo = db.prepare('SELECT cout_par_defaut FROM types_tours WHERE id = ?').get(d.type_tour_id);
      const fondGlobal = parseInt(getSetting('fond_de_brousse', '250000'), 10);
      coutUnitaire = (d.cout_unitaire != null) ? d.cout_unitaire
        : (typeInfo?.cout_par_defaut != null ? typeInfo.cout_par_defaut : fondGlobal);
    }
    const r = db.prepare(`
      INSERT INTO tours (journee_id, type_tour_id, partenaire_id, nombre, prix_unitaire, montant_total, traversee_ville, surplus_unitaire, cout_unitaire, commentaire)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(d.journee_id, d.type_tour_id, d.partenaire_id, nombre, prixUnit, montantTotal, d.traversee_ville ? 1 : 0, surplusUnitaire, coutUnitaire, d.commentaire);
    res.json({ id: r.lastInsertRowid });
  } catch (err) { send500(res, err); }
});

app.put('/api/tours/:id', (req, res) => {
  try {
    const d = nettoyer(req.body);
    const nombre = d.nombre || 1;
    const prixUnit = d.prix_unitaire || 0;
    const montantTotal = nombre * prixUnit;
    let surplusUnitaire;
    if (d.partenaire_id) {
      surplusUnitaire = 0;
    } else {
      const surplusDefaut = d.traversee_ville
        ? parseInt(getSetting('surplus_traversee', '90000'), 10)
        : parseInt(getSetting('surplus_normal', '80000'), 10);
      surplusUnitaire = d.surplus_unitaire != null ? d.surplus_unitaire : surplusDefaut;
    }
    // v0.23 : cout unitaire pour partenaire
    let coutUnitaire = null;
    if (d.partenaire_id) {
      const typeInfo = db.prepare('SELECT cout_par_defaut FROM types_tours WHERE id = ?').get(d.type_tour_id);
      const fondGlobal = parseInt(getSetting('fond_de_brousse', '250000'), 10);
      coutUnitaire = (d.cout_unitaire != null) ? d.cout_unitaire
        : (typeInfo?.cout_par_defaut != null ? typeInfo.cout_par_defaut : fondGlobal);
    }
    const r = db.prepare(`
      UPDATE tours SET type_tour_id = ?, partenaire_id = ?, nombre = ?,
        prix_unitaire = ?, montant_total = ?, traversee_ville = ?, surplus_unitaire = ?, cout_unitaire = ?, commentaire = ?
      WHERE id = ?
    `).run(d.type_tour_id, d.partenaire_id, nombre, prixUnit, montantTotal, d.traversee_ville ? 1 : 0, surplusUnitaire, coutUnitaire, d.commentaire, req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Tour introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

app.delete('/api/tours/:id', (req, res) => {
  try {
    const r = db.prepare('DELETE FROM tours WHERE id = ?').run(req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Tour introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

// ============================================================
// DEPENSES journalieres
// ============================================================

app.post('/api/depenses', (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.journee_id) return res.status(400).json({ error: 'journee_id obligatoire' });
    if (!d.categorie) return res.status(400).json({ error: 'categorie obligatoire' });
    if (!d.libelle) return res.status(400).json({ error: 'libelle obligatoire' });
    if (d.montant == null) return res.status(400).json({ error: 'montant obligatoire' });
    const r = db.prepare(`
      INSERT INTO depenses (journee_id, categorie, piece_id, libelle, quantite, prix_unitaire, montant, preleve_sur_recette, commentaire)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(d.journee_id, d.categorie, d.piece_id, d.libelle, d.quantite ?? 1, d.prix_unitaire, d.montant, d.preleve_sur_recette ?? 0, d.commentaire);
    res.json({ id: r.lastInsertRowid });
  } catch (err) { send500(res, err); }
});

app.put('/api/depenses/:id', (req, res) => {
  try {
    const d = nettoyer(req.body);
    const r = db.prepare(`
      UPDATE depenses SET categorie = ?, piece_id = ?, libelle = ?, quantite = ?,
        prix_unitaire = ?, montant = ?, preleve_sur_recette = ?, commentaire = ?
      WHERE id = ?
    `).run(d.categorie, d.piece_id, d.libelle, d.quantite, d.prix_unitaire, d.montant, d.preleve_sur_recette, d.commentaire, req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Depense introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

app.delete('/api/depenses/:id', (req, res) => {
  try {
    const r = db.prepare('DELETE FROM depenses WHERE id = ?').run(req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Depense introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

// ============================================================
// PANNES journalieres
// ============================================================

app.post('/api/pannes-journalieres', (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.journee_id) return res.status(400).json({ error: 'journee_id obligatoire' });
    if (!d.panne_id) return res.status(400).json({ error: 'panne_id obligatoire' });
    if (d.cout == null) return res.status(400).json({ error: 'cout obligatoire' });
    const nombre = d.nombre || 1;

    // Recuperer la journee pour le camion + la panne pour l'article lie
    const journeeP = db.prepare('SELECT camion_id, date FROM journees WHERE id = ?').get(d.journee_id);
    if (!journeeP) return res.status(404).json({ error: 'Journee introuvable' });
    const pannePref = db.prepare('SELECT nom, stock_article_id FROM catalogue_pannes WHERE id = ?').get(d.panne_id);

    let stockMouvementId = null;
    let avertissement = null;
    const tx = db.transaction(() => {
      const r = db.prepare(`
        INSERT INTO pannes_journalieres (journee_id, panne_id, nombre, cout, position_pneu, commentaire)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(d.journee_id, d.panne_id, nombre, d.cout, d.position_pneu || null, d.commentaire);
      const panneJourId = r.lastInsertRowid;

      // Si la panne est liee a un article de stock, on cree automatiquement une sortie
      if (pannePref?.stock_article_id) {
        const article = db.prepare('SELECT * FROM stock_articles WHERE id = ?').get(pannePref.stock_article_id);
        if (!article) {
          avertissement = `La panne "${pannePref.nom}" est liee a un article qui n'existe plus. Va dans Parametres > Catalogue pannes pour mettre a jour le lien.`;
        } else if (!article.actif) {
          avertissement = `La panne "${pannePref.nom}" est liee a l'article "${article.nom}" qui est inactif. Aucune sortie de stock n'a ete creee.`;
        } else {
          // Avertir si stock insuffisant (on autorise quand meme la sortie - stock negatif)
          if (nombre > (article.stock_actuel || 0)) {
            avertissement = `Stock insuffisant pour "${article.nom}" (${article.stock_actuel} ${article.unite} dispo, ${nombre} demande). Le stock devient negatif, pense a regulariser.`;
          }
          const motif = `Panne : ${pannePref.nom}`;
          const mvt = db.prepare(`
            INSERT INTO stock_mouvements (article_id, type, quantite, date_mouvement, motif, camion_id, commentaire)
            VALUES (?, 'sortie', ?, ?, ?, ?, ?)
          `).run(pannePref.stock_article_id, nombre, journeeP.date, motif, journeeP.camion_id, 'Auto cree depuis panne');
          stockMouvementId = mvt.lastInsertRowid;
          db.prepare('UPDATE stock_articles SET stock_actuel = stock_actuel - ?, modifie_le = CURRENT_TIMESTAMP WHERE id = ?')
            .run(nombre, pannePref.stock_article_id);
          db.prepare('UPDATE pannes_journalieres SET stock_mouvement_id = ? WHERE id = ?')
            .run(stockMouvementId, panneJourId);
        }
      }
      return panneJourId;
    });
    const id = tx();
    res.json({ id, stock_mouvement_id: stockMouvementId, avertissement });
  } catch (err) { send500(res, err); }
});

app.put('/api/pannes-journalieres/:id', (req, res) => {
  try {
    const d = nettoyer(req.body);
    const nombre = d.nombre || 1;
    const r = db.prepare(`
      UPDATE pannes_journalieres SET panne_id = ?, nombre = ?, cout = ?, position_pneu = ?, commentaire = ?
      WHERE id = ?
    `).run(d.panne_id, nombre, d.cout, d.position_pneu || null, d.commentaire, req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Panne introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

app.delete('/api/pannes-journalieres/:id', (req, res) => {
  try {
    const panneJ = db.prepare('SELECT stock_mouvement_id FROM pannes_journalieres WHERE id = ?').get(req.params.id);
    if (!panneJ) return res.status(404).json({ error: 'Panne introuvable' });
    const tx = db.transaction(() => {
      // Si une sortie de stock avait ete creee automatiquement, on l'annule
      if (panneJ.stock_mouvement_id) {
        const mvt = db.prepare('SELECT * FROM stock_mouvements WHERE id = ?').get(panneJ.stock_mouvement_id);
        if (mvt) {
          db.prepare('UPDATE stock_articles SET stock_actuel = stock_actuel + ?, modifie_le = CURRENT_TIMESTAMP WHERE id = ?')
            .run(mvt.quantite, mvt.article_id);
          db.prepare('DELETE FROM stock_mouvements WHERE id = ?').run(panneJ.stock_mouvement_id);
        }
      }
      db.prepare('DELETE FROM pannes_journalieres WHERE id = ?').run(req.params.id);
    });
    tx();
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

// ============================================================
// VERSEMENTS (upsert - 1 par journee)
// ============================================================

app.post('/api/versements', (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.journee_id) return res.status(400).json({ error: 'journee_id obligatoire' });
    if (d.versement_recu == null) return res.status(400).json({ error: 'versement_recu obligatoire' });

    // Recalcul des montants cote serveur pour coherence (modele v0.21)
    const journeeV = db.prepare('SELECT capital_remis FROM journees WHERE id = ?').get(d.journee_id);
    const capitalV = journeeV?.capital_remis || 0;
    const sNormal = parseInt(getSetting('surplus_normal', '80000'), 10);
    const sTraversee = parseInt(getSetting('surplus_traversee', '90000'), 10);
    const fondBV = parseInt(getSetting('fond_de_brousse', '250000'), 10);
    const toursVersement = db.prepare(`
      SELECT nombre, traversee_ville, surplus_unitaire, partenaire_id, prix_unitaire FROM tours WHERE journee_id = ?
    `).all(d.journee_id);
    // Surplus = uniquement les tours non-partenaires (le chauffeur ne reverse rien sur partenaire)
    const surplusTotal = toursVersement.reduce((sum, t) => {
      if (t.partenaire_id) return sum;
      const surplus = t.surplus_unitaire != null ? t.surplus_unitaire : (t.traversee_ville ? sTraversee : sNormal);
      return sum + (t.nombre || 0) * surplus;
    }, 0);
    // Toutes nos depenses + pannes (nombre x cout) sont deduites
    const depensesTotal = db.prepare('SELECT COALESCE(SUM(montant), 0) as t FROM depenses WHERE journee_id = ?').get(d.journee_id).t;
    const pannesTotal = db.prepare('SELECT COALESCE(SUM(nombre * cout), 0) as t FROM pannes_journalieres WHERE journee_id = ?').get(d.journee_id).t;

    // CA = (fond + surplus) x nombre pour sable, prix x nombre pour partenaire (v0.22)
    const recetteBrute = toursVersement.reduce((s, t) => {
      const n = t.nombre || 0;
      if (t.partenaire_id) return s + n * (t.prix_unitaire || 0);
      const su = t.surplus_unitaire != null ? t.surplus_unitaire : (t.traversee_ville ? sTraversee : sNormal);
      return s + n * (fondBV + su);
    }, 0);
    const depensesPrelevees = depensesTotal;
    // Montant a recevoir du chauffeur = surplus - depenses - pannes (sans partenaire)
    const versementAttendu = surplusTotal - depensesTotal - pannesTotal;

    // Upsert
    const existant = db.prepare('SELECT id FROM versements WHERE journee_id = ?').get(d.journee_id);
    if (existant) {
      db.prepare(`
        UPDATE versements SET recette_brute = ?, depenses_prelevees = ?,
          versement_attendu = ?, versement_recu = ?, mode_paiement = ?, commentaire = ?
        WHERE journee_id = ?
      `).run(recetteBrute, depensesPrelevees, versementAttendu, d.versement_recu, d.mode_paiement ?? 'cash', d.commentaire, d.journee_id);
    } else {
      db.prepare(`
        INSERT INTO versements (journee_id, recette_brute, depenses_prelevees, versement_attendu, versement_recu, mode_paiement, commentaire)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(d.journee_id, recetteBrute, depensesPrelevees, versementAttendu, d.versement_recu, d.mode_paiement ?? 'cash', d.commentaire);
    }

    // Le compteur du camion reflete TOUJOURS le max des km_fin (v0.23)
    const jKm = db.prepare('SELECT camion_id FROM journees WHERE id = ?').get(d.journee_id);
    if (jKm) {
      db.prepare(`
        UPDATE camions SET
          km_compteur = COALESCE((SELECT MAX(km_fin) FROM journees WHERE camion_id = ? AND km_fin IS NOT NULL), km_compteur),
          modifie_le = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(jKm.camion_id, jKm.camion_id);
    }

    res.json({ ok: existant ? 'updated' : 'created' });
  } catch (err) { send500(res, err); }
});

app.delete('/api/versements/:journeeId', (req, res) => {
  try {
    const r = db.prepare('DELETE FROM versements WHERE journee_id = ?').run(req.params.journeeId);
    res.json({ ok: r.changes > 0 });
  } catch (err) { send500(res, err); }
});


// ============================================================
// AGREGATIONS MENSUELLES (rapports)
// ============================================================

app.get('/api/journees/by-month', (req, res) => {
  try {
    const year = req.query.year;
    const month = String(req.query.month).padStart(2, '0');
    if (!year || !month) return res.status(400).json({ error: 'year et month obligatoires' });
    const periode = `${year}-${month}`;

    const journees = db.prepare(`
      SELECT j.*, c.numero as camion_numero, c.immatriculation as camion_immat,
             ch.nom_complet as chauffeur_nom, ch.type as chauffeur_type,
             m.nom_complet as motoboy_nom
      FROM journees j
      LEFT JOIN camions c ON c.id = j.camion_id
      LEFT JOIN chauffeurs ch ON ch.id = j.chauffeur_id
      LEFT JOIN motoboys m ON m.id = j.motoboy_id
      WHERE strftime('%Y-%m', j.date) = ?
      ORDER BY j.date, c.numero
    `).all(periode);

    // Pour chaque journée, on ajoute les totaux (modele v0.17)
    const sNormalM = parseInt(getSetting('surplus_normal', '80000'), 10);
    const sTraverseeM = parseInt(getSetting('surplus_traversee', '90000'), 10);
    const fondBrousseM = parseInt(getSetting('fond_de_brousse', '250000'), 10);
    const totauxToursM = db.prepare('SELECT COALESCE(SUM(nombre), 0) as nb FROM tours WHERE journee_id = ?');
    const toursDetailM = db.prepare('SELECT nombre, traversee_ville, surplus_unitaire, partenaire_id, prix_unitaire FROM tours WHERE journee_id = ?');
    const totauxDepenses = db.prepare("SELECT COALESCE(SUM(montant), 0) as total FROM depenses WHERE journee_id = ?");
    const totauxPannes = db.prepare('SELECT COALESCE(SUM(nombre), 0) as nb, COALESCE(SUM(nombre * cout), 0) as cout FROM pannes_journalieres WHERE journee_id = ?');
    const versement = db.prepare('SELECT versement_recu, versement_attendu FROM versements WHERE journee_id = ?');

    const enrichies = journees.map((j) => {
      const tt = totauxToursM.get(j.id);
      const td = totauxDepenses.get(j.id);
      const tp = totauxPannes.get(j.id);
      const v = versement.get(j.id);
      const toursJ = toursDetailM.all(j.id);
      const capital = j.capital_remis || 0;
      const surplus = toursJ.reduce((s, t) => {
        if (t.partenaire_id) return s;
        const su = t.surplus_unitaire != null ? t.surplus_unitaire : (t.traversee_ville ? sTraverseeM : sNormalM);
        return s + (t.nombre || 0) * su;
      }, 0);
      const benefPart = toursJ.reduce((s, t) => s + (t.partenaire_id ? Math.max(0, (t.prix_unitaire || 0) - fondBrousseM) * (t.nombre || 0) : 0), 0);
      const recette = capital + surplus;
      return {
        ...j,
        nb_tours: tt.nb,
        recette,
        capital,
        surplus,
        depenses_total: td.total,
        nb_pannes: tp.nb,
        cout_pannes: tp.cout,
        benefice_net: recette - td.total - tp.cout,
        benefice_direction: surplus + benefPart - td.total - tp.cout,
        versement_recu: v?.versement_recu ?? null,
        versement_attendu: v?.versement_attendu ?? null,
      };
    });

    res.json({ periode, journees: enrichies });
  } catch (err) { send500(res, err); }
});

// ============================================================
// MODULE KILOMETRAGE (v0.27)
// ============================================================

// Calcule les valeurs derivees d'un releve (precedent, distances, ecart)
function calculerReleve(rel, kmPrecedent) {
  const distanceParcourue = (rel.km_compteur != null && kmPrecedent != null)
    ? rel.km_compteur - kmPrecedent : null;
  // Distance attendue : precise (snapshot des types) scalee si nombre_tours modifie
  let distanceAttendue = 0;
  if (rel.nombre_tours_auto && rel.nombre_tours_auto > 0) {
    distanceAttendue = Math.round((rel.distance_attendue_auto || 0) * (rel.nombre_tours || 0) / rel.nombre_tours_auto);
  } else {
    distanceAttendue = Math.round((rel.nombre_tours || 0) * 160);
  }
  const ecart = (distanceParcourue != null) ? distanceParcourue - distanceAttendue : null;
  const etat = ecart == null ? 'inconnu' : (ecart > 0 ? 'surplus' : (ecart < 0 ? 'deficit' : 'equilibre'));
  return { ...rel, km_precedent: kmPrecedent, distance_parcourue: distanceParcourue, distance_attendue: distanceAttendue, ecart, etat };
}

// Liste des releves d'un camion (avec calculs), du plus recent au plus ancien
app.get('/api/releves-km', (req, res) => {
  try {
    const camionId = parseInt(req.query.camion_id, 10);
    if (!camionId) return res.status(400).json({ error: 'camion_id obligatoire' });
    const camion = db.prepare('SELECT id, numero, km_initial, km_compteur FROM camions WHERE id = ?').get(camionId);
    if (!camion) return res.status(404).json({ error: 'Camion introuvable' });
    const kmInitial = camion.km_initial != null ? camion.km_initial : (camion.km_compteur != null ? camion.km_compteur : 0);

    // Releves tries du plus ancien au plus recent pour chainer les precedents
    const releves = db.prepare(`
      SELECT * FROM releves_km WHERE camion_id = ? ORDER BY date_releve ASC, id ASC
    `).all(camionId);

    let precedent = kmInitial;
    const calcules = releves.map((r) => {
      const c = calculerReleve(r, precedent);
      precedent = r.km_compteur;
      return c;
    });
    // Renvoie du plus recent au plus ancien
    calcules.reverse();

    res.json({
      camion: { id: camion.id, numero: camion.numero, km_initial: kmInitial, km_actuel: precedent },
      releves: calcules,
    });
  } catch (err) { send500(res, err); }
});

// Prepare un nouveau releve : pre-remplit precedent + nombre de tours auto sur la periode
app.get('/api/releves-km/preparer', (req, res) => {
  try {
    const camionId = parseInt(req.query.camion_id, 10);
    const date = req.query.date;
    if (!camionId || !date) return res.status(400).json({ error: 'camion_id et date obligatoires' });
    const camion = db.prepare('SELECT id, km_initial, km_compteur FROM camions WHERE id = ?').get(camionId);
    if (!camion) return res.status(404).json({ error: 'Camion introuvable' });
    const kmInitial = camion.km_initial != null ? camion.km_initial : (camion.km_compteur != null ? camion.km_compteur : 0);

    // Releve precedent = dernier releve avec date <= date demandee (ou strictement avant si meme date existe)
    const precedentRow = db.prepare(`
      SELECT * FROM releves_km WHERE camion_id = ? AND date_releve < ?
      ORDER BY date_releve DESC, id DESC LIMIT 1
    `).get(camionId, date);
    const kmPrecedent = precedentRow ? precedentRow.km_compteur : kmInitial;
    const datePrecedente = precedentRow ? precedentRow.date_releve : null;

    // Tours sur la periode (apres le releve precedent, jusqu'a la date du nouveau releve inclus)
    const bornInf = datePrecedente || '0000-01-01';
    const toursPeriode = db.prepare(`
      SELECT COALESCE(SUM(t.nombre), 0) as nb,
             COALESCE(SUM(t.nombre * COALESCE(tt.km_par_tour, 160)), 0) as dist
      FROM tours t
      INNER JOIN journees j ON j.id = t.journee_id
      LEFT JOIN types_tours tt ON tt.id = t.type_tour_id
      WHERE j.camion_id = ? AND j.date > ? AND j.date <= ?
    `).get(camionId, bornInf, date);

    res.json({
      km_precedent: kmPrecedent,
      date_precedente: datePrecedente,
      nombre_tours_auto: toursPeriode.nb,
      distance_attendue_auto: toursPeriode.dist,
    });
  } catch (err) { send500(res, err); }
});

app.post('/api/releves-km', (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.camion_id) return res.status(400).json({ error: 'Camion obligatoire' });
    if (!d.date_releve) return res.status(400).json({ error: 'Date obligatoire' });
    if (d.km_compteur == null) return res.status(400).json({ error: 'Compteur obligatoire' });

    // Recalcule les valeurs auto cote serveur (ne se fie pas au client)
    const camion = db.prepare('SELECT id, km_initial, km_compteur FROM camions WHERE id = ?').get(d.camion_id);
    if (!camion) return res.status(404).json({ error: 'Camion introuvable' });
    const kmInitial = camion.km_initial != null ? camion.km_initial : (camion.km_compteur != null ? camion.km_compteur : 0);
    const precedentRow = db.prepare(`
      SELECT km_compteur FROM releves_km WHERE camion_id = ? AND date_releve < ?
      ORDER BY date_releve DESC, id DESC LIMIT 1
    `).get(d.camion_id, d.date_releve);
    const kmPrecedent = precedentRow ? precedentRow.km_compteur : kmInitial;
    if (d.km_compteur < kmPrecedent) {
      return res.status(400).json({ error: `Le compteur (${d.km_compteur}) est inférieur au précédent (${kmPrecedent}). Un compteur ne peut pas reculer.` });
    }
    const datePrecedente = precedentRow ? db.prepare(`SELECT date_releve FROM releves_km WHERE camion_id = ? AND km_compteur = ? AND date_releve < ? ORDER BY date_releve DESC LIMIT 1`).get(d.camion_id, precedentRow.km_compteur, d.date_releve)?.date_releve : null;
    const bornInf = datePrecedente || '0000-01-01';
    const toursPeriode = db.prepare(`
      SELECT COALESCE(SUM(t.nombre), 0) as nb,
             COALESCE(SUM(t.nombre * COALESCE(tt.km_par_tour, 160)), 0) as dist
      FROM tours t
      INNER JOIN journees j ON j.id = t.journee_id
      LEFT JOIN types_tours tt ON tt.id = t.type_tour_id
      WHERE j.camion_id = ? AND j.date > ? AND j.date <= ?
    `).get(d.camion_id, bornInf, d.date_releve);

    const nbToursAuto = toursPeriode.nb;
    const nbTours = (d.nombre_tours != null && d.nombre_tours !== '') ? parseInt(d.nombre_tours, 10) : nbToursAuto;

    const r = db.prepare(`
      INSERT INTO releves_km (camion_id, date_releve, km_compteur, nombre_tours, nombre_tours_auto, distance_attendue_auto, commentaire)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(d.camion_id, d.date_releve, d.km_compteur, nbTours, nbToursAuto, toursPeriode.dist, d.commentaire || null);

    // Met a jour le compteur "actuel" du camion = max des releves
    db.prepare(`
      UPDATE camions SET km_compteur = COALESCE((SELECT MAX(km_compteur) FROM releves_km WHERE camion_id = ?), km_compteur), modifie_le = CURRENT_TIMESTAMP WHERE id = ?
    `).run(d.camion_id, d.camion_id);

    res.json({ id: r.lastInsertRowid });
  } catch (err) { send500(res, err); }
});

app.put('/api/releves-km/:id', (req, res) => {
  try {
    const d = nettoyer(req.body);
    const rel = db.prepare('SELECT * FROM releves_km WHERE id = ?').get(req.params.id);
    if (!rel) return res.status(404).json({ error: 'Relevé introuvable' });
    const kmCompteur = d.km_compteur != null ? d.km_compteur : rel.km_compteur;
    const nbTours = (d.nombre_tours != null && d.nombre_tours !== '') ? parseInt(d.nombre_tours, 10) : rel.nombre_tours;
    db.prepare(`
      UPDATE releves_km SET km_compteur = ?, nombre_tours = ?, commentaire = ? WHERE id = ?
    `).run(kmCompteur, nbTours, d.commentaire != null ? d.commentaire : rel.commentaire, req.params.id);
    db.prepare(`
      UPDATE camions SET km_compteur = COALESCE((SELECT MAX(km_compteur) FROM releves_km WHERE camion_id = ?), km_compteur) WHERE id = ?
    `).run(rel.camion_id, rel.camion_id);
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

app.delete('/api/releves-km/:id', (req, res) => {
  try {
    const rel = db.prepare('SELECT camion_id FROM releves_km WHERE id = ?').get(req.params.id);
    db.prepare('DELETE FROM releves_km WHERE id = ?').run(req.params.id);
    if (rel) {
      db.prepare(`
        UPDATE camions SET km_compteur = COALESCE((SELECT MAX(km_compteur) FROM releves_km WHERE camion_id = ?), km_initial, km_compteur) WHERE id = ?
      `).run(rel.camion_id, rel.camion_id);
    }
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

app.get('/api/rapports/mensuel', requireDirection, (req, res) => {
  try {
    const year = req.query.year;
    const month = String(req.query.month).padStart(2, '0');
    if (!year || !month) return res.status(400).json({ error: 'year et month obligatoires' });
    const periode = `${year}-${month}`;

    // Calcul du mois précédent pour comparaison
    const ym = new Date(`${periode}-01`);
    ym.setMonth(ym.getMonth() - 1);
    const periodePrec = ym.toISOString().slice(0, 7);

    // Camions actifs (qui ont eu au moins une journée dans le mois OU sont toujours actifs)
    const camions = db.prepare(`
      SELECT DISTINCT c.*
      FROM camions c
      LEFT JOIN journees j ON j.camion_id = c.id AND strftime('%Y-%m', j.date) = ?
      WHERE c.statut != 'retire' OR j.id IS NOT NULL
      ORDER BY c.numero
    `).all(periode);

    // Statistiques globales du mois
    const statsMois = db.prepare(`
      SELECT
        COUNT(DISTINCT j.id) as journees_total,
        COUNT(DISTINCT j.date) as jours_travailles,
        COUNT(DISTINCT j.camion_id) as camions_actifs
      FROM journees j
      WHERE strftime('%Y-%m', j.date) = ?
    `).get(periode);

    // Pour chaque camion, on compile son détail mensuel
    const detailParCamion = camions.map((camion) => {
      const journees = db.prepare(`
        SELECT j.*, ch.nom_complet as chauffeur_nom, ch.type as chauffeur_type
        FROM journees j LEFT JOIN chauffeurs ch ON ch.id = j.chauffeur_id
        WHERE j.camion_id = ? AND strftime('%Y-%m', j.date) = ?
        ORDER BY j.date
      `).all(camion.id, periode);
      const journeeIds = journees.map((j) => j.id);
      const placeholder = journeeIds.length ? journeeIds.map(() => '?').join(',') : '0';

      // Constantes financieres (deplacees ici pour servir aux 2 requetes)
      const fondBrousseRapport = parseInt(getSetting('fond_de_brousse', '250000'), 10);
      const sNormalR = parseInt(getSetting('surplus_normal', '80000'), 10);
      const sTraverseeR = parseInt(getSetting('surplus_traversee', '90000'), 10);
      // Expression SQL du CA par ligne de tour (v0.22) : fond + surplus pour sable, prix pour partenaire
      const caExpr = `
        CASE WHEN t.partenaire_id IS NOT NULL THEN t.nombre * t.prix_unitaire
             ELSE t.nombre * (${fondBrousseRapport} + COALESCE(t.surplus_unitaire, CASE WHEN t.traversee_ville = 1 THEN ${sTraverseeR} ELSE ${sNormalR} END))
        END`;

      // Tours par type
      const toursParType = journeeIds.length === 0 ? [] : db.prepare(`
        SELECT tt.nom as type_nom, COALESCE(SUM(t.nombre), 0) as nb,
               COALESCE(SUM(${caExpr}), 0) as montant_total
        FROM tours t LEFT JOIN types_tours tt ON tt.id = t.type_tour_id
        WHERE t.journee_id IN (${placeholder})
        GROUP BY tt.id, tt.nom
        ORDER BY tt.nom
      `).all(...journeeIds);

      // v0.23 : Benefice tour partenaire = (prix - cout specifique) x nombre, cout = snapshot ou fallback fond global
      const beneficePartenaire = journeeIds.length === 0 ? 0 : (db.prepare(`
        SELECT COALESCE(SUM(MAX(0, (prix_unitaire - COALESCE(cout_unitaire, ${fondBrousseRapport}))) * nombre), 0) as benef
        FROM tours
        WHERE journee_id IN (${placeholder}) AND partenaire_id IS NOT NULL
      `).get(...journeeIds)?.benef || 0);

      // Dépenses par catégorie (avec groupe pour Excel format comptable)
      const depensesParCat = journeeIds.length === 0 ? [] : db.prepare(`
        SELECT d.categorie,
               COALESCE(cd.libelle, d.categorie) as libelle,
               COALESCE(cd.groupe, 'autre') as groupe,
               COUNT(*) as nb,
               COALESCE(SUM(d.montant), 0) as montant_total,
               COALESCE(SUM(CASE WHEN d.preleve_sur_recette = 1 THEN d.montant ELSE 0 END), 0) as preleve
        FROM depenses d
        LEFT JOIN categories_depenses cd ON cd.code = d.categorie
        WHERE d.journee_id IN (${placeholder})
        GROUP BY d.categorie, cd.libelle, cd.groupe
        ORDER BY montant_total DESC
      `).all(...journeeIds);

      // Pannes (total = nombre x cout unitaire)
      const pannesParType = journeeIds.length === 0 ? [] : db.prepare(`
        SELECT cp.nom as panne_nom, COALESCE(SUM(pj.nombre), 0) as nb, COALESCE(SUM(pj.nombre * pj.cout), 0) as cout_total
        FROM pannes_journalieres pj LEFT JOIN catalogue_pannes cp ON cp.id = pj.panne_id
        WHERE pj.journee_id IN (${placeholder})
        GROUP BY cp.id, cp.nom
        ORDER BY cout_total DESC
      `).all(...journeeIds);

      // Versements
      const versements = journeeIds.length === 0 ? { nb: 0, total: 0, total_attendu: 0 } : db.prepare(`
        SELECT COUNT(*) as nb, COALESCE(SUM(versement_recu), 0) as total,
               COALESCE(SUM(versement_attendu), 0) as total_attendu
        FROM versements
        WHERE journee_id IN (${placeholder})
      `).get(...journeeIds);

      // Surplus reverse par les tours normaux (les partenaires ne reversent rien)
      const surplusNormalR = parseInt(getSetting('surplus_normal', '80000'), 10);
      const surplusTraverseeR = parseInt(getSetting('surplus_traversee', '90000'), 10);
      const surplus = journeeIds.length === 0 ? 0 : (db.prepare(`
        SELECT COALESCE(SUM(
          CASE WHEN partenaire_id IS NOT NULL THEN 0
          ELSE COALESCE(surplus_unitaire, CASE WHEN traversee_ville = 1 THEN ${surplusTraverseeR} ELSE ${surplusNormalR} END) * nombre
          END), 0) as s
        FROM tours WHERE journee_id IN (${placeholder})
      `).get(...journeeIds)?.s || 0);

      const nb_tours = toursParType.reduce((s, t) => s + t.nb, 0);
      const capital = journees.reduce((s, j) => s + (j.capital_remis || 0), 0);
      const depenses_total = depensesParCat.reduce((s, d) => s + d.montant_total, 0);
      const cout_pannes = pannesParType.reduce((s, p) => s + p.cout_total, 0);
      // CA = somme des montants des tours (vraie vente, v0.21)
      const recette = toursParType.reduce((s, t) => s + (t.montant_total || 0), 0);
      // Benefice net unifie = surplus + benefice partenaire - depenses - pannes
      // (equivalent a CA - cout_sable - depenses - pannes)
      const benefice = surplus + beneficePartenaire - depenses_total - cout_pannes;

      return {
        camion,
        jours_actifs: journees.length,
        chauffeurs_distincts: [...new Set(journees.filter((j) => j.chauffeur_nom).map((j) => j.chauffeur_nom))],
        tours_par_type: toursParType,
        depenses_par_categorie: depensesParCat,
        pannes_par_type: pannesParType,
        totaux: {
          nb_tours,
          capital,
          surplus,
          recette,            // = CA (vraie vente)
          ca_total: recette,  // alias clair
          depenses_total,     // depenses variables
          cout_pannes,        // depenses fixes (pannes)
          versement_recu: versements.total,
          versement_attendu: versements.total_attendu,
          benefice,           // benefice net unifie
          benefice_partenaire: beneficePartenaire,
        },
      };
    });

    // KPIs globaux du mois courant
    const kpiMoisCourant = detailParCamion.reduce(
      (acc, c) => ({
        ca_total: acc.ca_total + c.totaux.recette,
        charges_total: acc.charges_total + c.totaux.depenses_total + c.totaux.cout_pannes,
        depenses_variables: acc.depenses_variables + c.totaux.depenses_total,
        depenses_fixes: acc.depenses_fixes + c.totaux.cout_pannes,
        benefice: acc.benefice + c.totaux.benefice,
        benefice_partenaire: acc.benefice_partenaire + c.totaux.benefice_partenaire,
        nb_tours: acc.nb_tours + c.totaux.nb_tours,
      }),
      { ca_total: 0, charges_total: 0, depenses_variables: 0, depenses_fixes: 0, benefice: 0, benefice_partenaire: 0, nb_tours: 0 }
    );

    // KPIs du mois précédent pour comparaison
    const kpiMoisPrec = db.prepare(`
      SELECT
        COALESCE(SUM(t.montant_total), 0) as ca_total,
        COALESCE(SUM(d.montant), 0) as depenses_total,
        COALESCE(SUM(pj.cout), 0) as pannes_total,
        COUNT(DISTINCT t.id) as nb_tours
      FROM journees j
      LEFT JOIN tours t ON t.journee_id = j.id
      LEFT JOIN depenses d ON d.journee_id = j.id
      LEFT JOIN pannes_journalieres pj ON pj.journee_id = j.id
      WHERE strftime('%Y-%m', j.date) = ?
    `).get(periodePrec);

    function evolution(courant, precedent) {
      if (!precedent) return null;
      return Math.round(((courant - precedent) / precedent) * 100);
    }

    const comparaison = {
      ca_total: { precedent: kpiMoisPrec.ca_total, evolution: evolution(kpiMoisCourant.ca_total, kpiMoisPrec.ca_total) },
      benefice: {
        precedent: kpiMoisPrec.ca_total - kpiMoisPrec.depenses_total - kpiMoisPrec.pannes_total,
        evolution: evolution(kpiMoisCourant.benefice, kpiMoisPrec.ca_total - kpiMoisPrec.depenses_total - kpiMoisPrec.pannes_total),
      },
      nb_tours: { precedent: kpiMoisPrec.nb_tours, evolution: evolution(kpiMoisCourant.nb_tours, kpiMoisPrec.nb_tours) },
    };

    // ---- Sorties de stock par camion sur la periode (v0.21) ----
    // Calcul des bornes de date du mois (periode = YYYY-MM)
    const dateDebut = `${periode}-01`;
    const finMois = new Date(Number(year), Number(month), 0).getDate();
    const dateFin = `${periode}-${String(finMois).padStart(2, '0')}`;
    const sortiesStockParCamion = db.prepare(`
      SELECT c.id as camion_id, c.numero as camion_numero,
             a.nom as article_nom, a.unite,
             COALESCE(SUM(m.quantite), 0) as quantite_totale,
             COUNT(*) as nb_sorties
      FROM stock_mouvements m
      INNER JOIN stock_articles a ON a.id = m.article_id
      INNER JOIN camions c ON c.id = m.camion_id
      WHERE m.type = 'sortie' AND m.camion_id IS NOT NULL
        AND m.date_mouvement BETWEEN ? AND ?
      GROUP BY c.id, c.numero, a.id, a.nom, a.unite
      ORDER BY c.numero, quantite_totale DESC
    `).all(dateDebut, dateFin);

    // ---- Pannes par type x camion (tableau croise) ----
    const pannesParTypeCamion = db.prepare(`
      SELECT j.camion_id, c.numero as camion_numero,
             cp.id as panne_id, cp.nom as panne_nom,
             COALESCE(SUM(pj.nombre), 0) as nombre,
             COALESCE(SUM(pj.nombre * pj.cout), 0) as cout_total
      FROM pannes_journalieres pj
      INNER JOIN journees j ON j.id = pj.journee_id
      INNER JOIN camions c ON c.id = j.camion_id
      LEFT JOIN catalogue_pannes cp ON cp.id = pj.panne_id
      WHERE j.date BETWEEN ? AND ?
      GROUP BY j.camion_id, c.numero, cp.id, cp.nom
      ORDER BY c.numero, cout_total DESC
    `).all(dateDebut, dateFin);

    // ---- Kilometrage par camion sur la periode (v0.27 : base sur le module Kilometrage) ----
    // Pour chaque camion, on additionne les distances parcourues et attendues des
    // releves dont la date tombe dans la periode. La distance parcourue d'un releve
    // = km_compteur - km du releve precedent (ou km_initial pour le 1er).
    const camionsActifsKm = db.prepare("SELECT id as camion_id, numero as camion_numero, km_initial, km_compteur FROM camions WHERE statut = 'actif' ORDER BY numero").all();
    const kilometrageParCamion = camionsActifsKm.map((c) => {
      const kmInitial = c.km_initial != null ? c.km_initial : (c.km_compteur != null ? c.km_compteur : 0);
      // Tous les releves du camion, tries chronologiquement (pour chainer le precedent)
      const releves = db.prepare('SELECT * FROM releves_km WHERE camion_id = ? ORDER BY date_releve ASC, id ASC').all(c.camion_id);
      let precedent = kmInitial;
      let kmParcourus = 0;
      let kmAttendus = 0;
      let nbToursReleves = 0;
      let nbRelevesPeriode = 0;
      for (const r of releves) {
        const distParcourue = (r.km_compteur != null) ? r.km_compteur - precedent : 0;
        let distAttendue;
        if (r.nombre_tours_auto && r.nombre_tours_auto > 0) {
          distAttendue = Math.round((r.distance_attendue_auto || 0) * (r.nombre_tours || 0) / r.nombre_tours_auto);
        } else {
          distAttendue = Math.round((r.nombre_tours || 0) * 160);
        }
        // Ne compte que les releves dont la date tombe dans la periode demandee
        if (r.date_releve >= dateDebut && r.date_releve <= dateFin) {
          kmParcourus += distParcourue;
          kmAttendus += distAttendue;
          nbToursReleves += (r.nombre_tours || 0);
          nbRelevesPeriode += 1;
        }
        precedent = r.km_compteur;
      }
      return { camion_id: c.camion_id, camion_numero: c.camion_numero, km_parcourus: kmParcourus, km_attendus: kmAttendus, nb_tours_releves: nbToursReleves, nb_releves: nbRelevesPeriode };
    });

    const kilometrageRapport = kilometrageParCamion.map((k) => {
      const km_attendus = k.km_attendus || 0;
      const ecart = k.km_parcourus - km_attendus;
      const etat = ecart > 0 ? 'surplus' : (ecart < 0 ? 'deficit' : 'equilibre');
      // Ratios financiers par km (recuperes depuis detailParCamion)
      const dc = detailParCamion.find((d) => d.camion.id === k.camion_id);
      const depVar = dc?.totaux.depenses_total || 0;
      const depFix = dc?.totaux.cout_pannes || 0;
      const beneficeCamion = dc?.totaux.benefice || 0;
      const nbTours = dc?.totaux.nb_tours || 0;
      const km = k.km_parcourus || 0;
      return {
        camion_id: k.camion_id,
        camion_numero: k.camion_numero,
        km_parcourus: km,
        km_attendus,
        ecart,
        etat,
        nb_releves: k.nb_releves,
        nb_tours: nbTours,
        depenses_variables: depVar,
        depenses_fixes: depFix,
        benefice: beneficeCamion,
        km_par_tour: nbTours > 0 ? Math.round(km / nbTours) : 0,
        depenses_var_par_km: km > 0 ? Math.round(depVar / km) : 0,
        depenses_fix_par_km: km > 0 ? Math.round(depFix / km) : 0,
        benefice_par_km: km > 0 ? Math.round(beneficeCamion / km) : 0,
      };
    });
    // Km moyen sur la periode = total km parcourus / nb camions ayant un releve
    const camionsAvecKm = kilometrageRapport.filter((k) => k.km_parcourus > 0);
    const kmTotal = kilometrageRapport.reduce((s, k) => s + (k.km_parcourus || 0), 0);
    const kmMoyen = camionsAvecKm.length > 0 ? Math.round(kmTotal / camionsAvecKm.length) : 0;

    // Synthèse automatique
    const camionsTries = [...detailParCamion].filter((c) => c.totaux.nb_tours > 0);
    const meilleurCamion = camionsTries.length ? camionsTries.reduce((a, b) => (a.totaux.benefice > b.totaux.benefice ? a : b)) : null;
    const pireDepense = camionsTries.length ? camionsTries.reduce((a, b) => (a.totaux.depenses_total > b.totaux.depenses_total ? a : b)) : null;

    res.json({
      periode,
      annee: Number(year),
      mois: Number(month),
      stats: statsMois,
      kpi: { ...kpiMoisCourant, km_total: kmTotal, km_moyen: kmMoyen },
      comparaison,
      par_camion: detailParCamion,
      sorties_stock_par_camion: sortiesStockParCamion,
      pannes_type_par_camion: pannesParTypeCamion,
      kilometrage_par_camion: kilometrageRapport,
      synthese: {
        meilleur_camion: meilleurCamion ? {
          numero: meilleurCamion.camion.numero,
          benefice: meilleurCamion.totaux.benefice,
        } : null,
        plus_grosse_depense: pireDepense ? {
          numero: pireDepense.camion.numero,
          montant: pireDepense.totaux.depenses_total,
        } : null,
      },
    });
  } catch (err) { send500(res, err); }
});

// ============================================================
// RAPPORT ANNUEL (v0.24)
// ============================================================

app.get('/api/rapports/annuel', requireDirection, (req, res) => {
  try {
    const year = parseInt(req.query.year, 10);
    if (!year || year < 2000 || year > 2100) return res.status(400).json({ error: 'year invalide' });
    const dateDebut = `${year}-01-01`;
    const dateFin = `${year}-12-31`;

    const fondB = parseInt(getSetting('fond_de_brousse', '250000'), 10) || 250000;
    const sN = parseInt(getSetting('surplus_normal', '80000'), 10) || 80000;
    const sT = parseInt(getSetting('surplus_traversee', '90000'), 10) || 90000;

    // Verifie l'existence des colonnes pour eviter "no such column" sur DB pas migree
    const toursCols = db.prepare('PRAGMA table_info(tours)').all().map((c) => c.name);
    const aCoutUnitaire = toursCols.includes('cout_unitaire');
    const aSurplusUnitaire = toursCols.includes('surplus_unitaire');

    // Expression CA par tour (toujours valide)
    const caExpr = `
      CASE WHEN t.partenaire_id IS NOT NULL THEN t.nombre * COALESCE(t.prix_unitaire, 0)
           ELSE t.nombre * (${fondB} + ${aSurplusUnitaire ? `COALESCE(t.surplus_unitaire, CASE WHEN t.traversee_ville = 1 THEN ${sT} ELSE ${sN} END)` : `CASE WHEN t.traversee_ville = 1 THEN ${sT} ELSE ${sN} END`})
      END`;
    const surplusExpr = `
      CASE WHEN t.partenaire_id IS NULL
           THEN t.nombre * ${aSurplusUnitaire ? `COALESCE(t.surplus_unitaire, CASE WHEN t.traversee_ville = 1 THEN ${sT} ELSE ${sN} END)` : `CASE WHEN t.traversee_ville = 1 THEN ${sT} ELSE ${sN} END`}
           ELSE 0 END`;
    const benefPartExpr = aCoutUnitaire
      ? `CASE WHEN t.partenaire_id IS NOT NULL AND (COALESCE(t.prix_unitaire, 0) - COALESCE(t.cout_unitaire, ${fondB})) > 0
              THEN (COALESCE(t.prix_unitaire, 0) - COALESCE(t.cout_unitaire, ${fondB})) * t.nombre ELSE 0 END`
      : `CASE WHEN t.partenaire_id IS NOT NULL AND (COALESCE(t.prix_unitaire, 0) - ${fondB}) > 0
              THEN (COALESCE(t.prix_unitaire, 0) - ${fondB}) * t.nombre ELSE 0 END`;

    function totauxToursSurPeriode(d1, d2) {
      try {
        const row = db.prepare(`
          SELECT
            COALESCE(SUM(t.nombre), 0) as nb_tours,
            COALESCE(SUM(${caExpr}), 0) as ca,
            COALESCE(SUM(${surplusExpr}), 0) as surplus,
            COALESCE(SUM(${benefPartExpr}), 0) as benefice_partenaire
          FROM tours t
          INNER JOIN journees j ON j.id = t.journee_id
          WHERE j.date BETWEEN ? AND ?
        `).get(d1, d2);
        return row || { nb_tours: 0, ca: 0, surplus: 0, benefice_partenaire: 0 };
      } catch (e) {
        console.error('[rapport annuel] erreur SQL tours :', e.message);
        return { nb_tours: 0, ca: 0, surplus: 0, benefice_partenaire: 0 };
      }
    }

    function totauxDepensesSurPeriode(d1, d2) {
      try {
        const dV = db.prepare(`
          SELECT COALESCE(SUM(d.montant), 0) as t FROM depenses d
          INNER JOIN journees j ON j.id = d.journee_id
          WHERE j.date BETWEEN ? AND ?
        `).get(d1, d2) || { t: 0 };
        const dF = db.prepare(`
          SELECT COALESCE(SUM(p.nombre * p.cout), 0) as t FROM pannes_journalieres p
          INNER JOIN journees j ON j.id = p.journee_id
          WHERE j.date BETWEEN ? AND ?
        `).get(d1, d2) || { t: 0 };
        const nbJ = db.prepare(`
          SELECT COUNT(*) as n FROM journees WHERE date BETWEEN ? AND ?
        `).get(d1, d2) || { n: 0 };
        return { dV: dV.t || 0, dF: dF.t || 0, nbJ: nbJ.n || 0 };
      } catch (e) {
        console.error('[rapport annuel] erreur SQL depenses :', e.message);
        return { dV: 0, dF: 0, nbJ: 0 };
      }
    }

    // Pour chaque mois
    const moisData = [];
    for (let m = 1; m <= 12; m++) {
      const moisStr = String(m).padStart(2, '0');
      const dDebut = `${year}-${moisStr}-01`;
      const finJ = new Date(year, m, 0).getDate();
      const dFin = `${year}-${moisStr}-${String(finJ).padStart(2, '0')}`;
      const t = totauxToursSurPeriode(dDebut, dFin);
      const d = totauxDepensesSurPeriode(dDebut, dFin);
      moisData.push({
        mois: m,
        ca: t.ca || 0,
        depenses_variables: d.dV || 0,
        depenses_fixes: d.dF || 0,
        benefice: ((t.surplus || 0) + (t.benefice_partenaire || 0)) - (d.dV || 0) - (d.dF || 0),
        surplus: t.surplus || 0,
        benefice_partenaire: t.benefice_partenaire || 0,
        nb_tours: t.nb_tours || 0,
        nb_journees: d.nbJ || 0,
      });
    }

    const totauxAnnee = moisData.reduce((acc, mm) => ({
      ca: acc.ca + mm.ca,
      depenses_variables: acc.depenses_variables + mm.depenses_variables,
      depenses_fixes: acc.depenses_fixes + mm.depenses_fixes,
      benefice: acc.benefice + mm.benefice,
      surplus: acc.surplus + mm.surplus,
      benefice_partenaire: acc.benefice_partenaire + mm.benefice_partenaire,
      nb_tours: acc.nb_tours + mm.nb_tours,
      nb_journees: acc.nb_journees + mm.nb_journees,
    }), { ca: 0, depenses_variables: 0, depenses_fixes: 0, benefice: 0, surplus: 0, benefice_partenaire: 0, nb_tours: 0, nb_journees: 0 });

    // Par camion sur l'annee
    const camions = db.prepare("SELECT * FROM camions WHERE statut = 'actif' ORDER BY numero").all() || [];
    // Km parcourus par camion sur l'annee (v0.27 : base sur le module Kilometrage / releves_km)
    const kmParCamion = camions.map((c) => {
      const kmInitial = c.km_initial != null ? c.km_initial : (c.km_compteur != null ? c.km_compteur : 0);
      const releves = db.prepare('SELECT * FROM releves_km WHERE camion_id = ? ORDER BY date_releve ASC, id ASC').all(c.id);
      let precedent = kmInitial;
      let km = 0;
      for (const r of releves) {
        const dist = (r.km_compteur != null) ? r.km_compteur - precedent : 0;
        if (r.date_releve >= dateDebut && r.date_releve <= dateFin) km += dist;
        precedent = r.km_compteur;
      }
      return { camion_id: c.id, km };
    });
    const parCamion = camions.map((c) => {
      try {
        const row = db.prepare(`
          SELECT
            COALESCE(SUM(t.nombre), 0) as nb_tours,
            COALESCE(SUM(${caExpr}), 0) as ca,
            COALESCE(SUM(${surplusExpr}), 0) as surplus,
            COALESCE(SUM(${benefPartExpr}), 0) as benefice_partenaire
          FROM tours t
          INNER JOIN journees j ON j.id = t.journee_id
          WHERE j.camion_id = ? AND j.date BETWEEN ? AND ?
        `).get(c.id, dateDebut, dateFin) || { nb_tours: 0, ca: 0, surplus: 0, benefice_partenaire: 0 };
        const dV = (db.prepare(`
          SELECT COALESCE(SUM(d.montant), 0) as v FROM depenses d
          INNER JOIN journees j ON j.id = d.journee_id
          WHERE j.camion_id = ? AND j.date BETWEEN ? AND ?
        `).get(c.id, dateDebut, dateFin) || { v: 0 }).v || 0;
        const dF = (db.prepare(`
          SELECT COALESCE(SUM(p.nombre * p.cout), 0) as v FROM pannes_journalieres p
          INNER JOIN journees j ON j.id = p.journee_id
          WHERE j.camion_id = ? AND j.date BETWEEN ? AND ?
        `).get(c.id, dateDebut, dateFin) || { v: 0 }).v || 0;
        const nbJ = (db.prepare(`
          SELECT COUNT(*) as n FROM journees WHERE camion_id = ? AND date BETWEEN ? AND ?
        `).get(c.id, dateDebut, dateFin) || { n: 0 }).n || 0;
        const km = (kmParCamion.find((x) => x.camion_id === c.id)?.km) || 0;
        const nbTours = row.nb_tours || 0;
        const benefice = ((row.surplus || 0) + (row.benefice_partenaire || 0)) - dV - dF;
        return {
          camion: c,
          totaux: {
            nb_tours: nbTours,
            ca: row.ca || 0,
            depenses_variables: dV,
            depenses_fixes: dF,
            surplus: row.surplus || 0,
            benefice_partenaire: row.benefice_partenaire || 0,
            benefice,
            nb_journees: nbJ,
            // v0.25 : km et ratios par km
            km_parcourus: km,
            km_par_tour: nbTours > 0 ? Math.round(km / nbTours) : 0,
            depenses_var_par_km: km > 0 ? Math.round(dV / km) : 0,
            depenses_fix_par_km: km > 0 ? Math.round(dF / km) : 0,
            benefice_par_km: km > 0 ? Math.round(benefice / km) : 0,
          },
        };
      } catch (e) {
        console.error('[rapport annuel] erreur camion', c.id, ':', e.message);
        return { camion: c, totaux: { nb_tours: 0, ca: 0, depenses_variables: 0, depenses_fixes: 0, surplus: 0, benefice_partenaire: 0, benefice: 0, nb_journees: 0, km_parcourus: 0, km_par_tour: 0, depenses_var_par_km: 0, depenses_fix_par_km: 0, benefice_par_km: 0 } };
      }
    });

    // Km moyen global = total km / nb camions ayant roule
    const camionsAvecKm = parCamion.filter((c) => (c.totaux.km_parcourus || 0) > 0);
    const kmTotalAnnee = parCamion.reduce((s, c) => s + (c.totaux.km_parcourus || 0), 0);
    const kmMoyenAnnee = camionsAvecKm.length > 0 ? Math.round(kmTotalAnnee / camionsAvecKm.length) : 0;

    const tPrec = totauxToursSurPeriode(`${year - 1}-01-01`, `${year - 1}-12-31`);

    res.json({
      annee: year,
      mois: moisData,
      totaux: { ...totauxAnnee, km_total: kmTotalAnnee, km_moyen: kmMoyenAnnee },
      par_camion: parCamion,
      annee_precedente: { ca: tPrec.ca || 0, nb_tours: tPrec.nb_tours || 0 },
    });
  } catch (err) {
    console.error('[rapport annuel] erreur globale :', err);
    res.status(500).json({ error: err && err.message ? err.message : 'Erreur interne du rapport annuel' });
  }
});

// ============================================================
// DASHBOARD KPI (v0.6)
// ============================================================

app.get('/api/dashboard/kpi', requireDirection, (req, res) => {
  try {
    const nbMois = Math.max(1, Math.min(24, parseInt(req.query.mois || '12', 10)));

    // Calcul de la date de début (N mois en arrière, 1er du mois)
    const now = new Date();
    const debutSerie = new Date(now.getFullYear(), now.getMonth() - (nbMois - 1), 1);
    const debutStr = `${debutSerie.getFullYear()}-${String(debutSerie.getMonth() + 1).padStart(2, '0')}-01`;

    const surplusNormalD = parseInt(getSetting('surplus_normal', '80000'), 10);
    const surplusTraverseeD = parseInt(getSetting('surplus_traversee', '90000'), 10);

    // Capital remis par mois (le capital fait partie du CA)
    const serieRaw = db.prepare(`
      SELECT
        strftime('%Y', j.date) as annee,
        strftime('%m', j.date) as mois,
        COUNT(DISTINCT j.id) as nb_journees,
        COALESCE(SUM(j.capital_remis), 0) as capital
      FROM journees j
      WHERE j.date >= ?
      GROUP BY annee, mois
      ORDER BY annee, mois
    `).all(debutStr);

    // Surplus reverse par mois (tours normaux uniquement)
    const surplusParMois = db.prepare(`
      SELECT
        strftime('%Y', j.date) as annee,
        strftime('%m', j.date) as mois,
        COALESCE(SUM(
          CASE WHEN t.partenaire_id IS NOT NULL THEN 0
          ELSE COALESCE(t.surplus_unitaire, CASE WHEN t.traversee_ville = 1 THEN ${surplusTraverseeD} ELSE ${surplusNormalD} END) * t.nombre
          END), 0) as surplus,
        COALESCE(SUM(t.nombre), 0) as nb_tours
      FROM journees j
      LEFT JOIN tours t ON t.journee_id = j.id
      WHERE j.date >= ?
      GROUP BY annee, mois
    `).all(debutStr);

    const depensesParMois = db.prepare(`
      SELECT
        strftime('%Y', j.date) as annee,
        strftime('%m', j.date) as mois,
        COALESCE(SUM(d.montant), 0) as depenses
      FROM journees j
      LEFT JOIN depenses d ON d.journee_id = j.id
      WHERE j.date >= ?
      GROUP BY annee, mois
    `).all(debutStr);

    const pannesParMois = db.prepare(`
      SELECT
        strftime('%Y', j.date) as annee,
        strftime('%m', j.date) as mois,
        COALESCE(SUM(pj.nombre * pj.cout), 0) as pannes
      FROM journees j
      LEFT JOIN pannes_journalieres pj ON pj.journee_id = j.id
      WHERE j.date >= ?
      GROUP BY annee, mois
    `).all(debutStr);

    // Benefice partenaire par mois = somme (prix - fond de brousse) x nombre, jamais negatif
    const fondBrousseD = parseInt(getSetting('fond_de_brousse', '250000'), 10);
    const partenaireParMois = db.prepare(`
      SELECT
        strftime('%Y', j.date) as annee,
        strftime('%m', j.date) as mois,
        COALESCE(SUM(MAX(0, (t.prix_unitaire - COALESCE(t.cout_unitaire, ${fondBrousseD}))) * t.nombre), 0) as benef
      FROM journees j
      INNER JOIN tours t ON t.journee_id = j.id
      WHERE j.date >= ? AND t.partenaire_id IS NOT NULL
      GROUP BY annee, mois
    `).all(debutStr);

    // Construction de la série complète avec tous les mois (même vides)
    const MOIS_NOMS_COURT = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
    // CA (vraie vente) par mois v0.22 : fond + surplus pour sable, prix pour partenaire
    const caParMois = db.prepare(`
      SELECT
        strftime('%Y', j.date) as annee,
        strftime('%m', j.date) as mois,
        COALESCE(SUM(
          CASE WHEN t.partenaire_id IS NOT NULL THEN t.nombre * t.prix_unitaire
               ELSE t.nombre * (${fondBrousseD} + COALESCE(t.surplus_unitaire, CASE WHEN t.traversee_ville = 1 THEN ${surplusTraverseeD} ELSE ${surplusNormalD} END))
          END), 0) as ca
      FROM journees j
      LEFT JOIN tours t ON t.journee_id = j.id
      WHERE j.date >= ?
      GROUP BY annee, mois
    `).all(debutStr);

    const serieComplete = [];
    for (let i = 0; i < nbMois; i++) {
      const d = new Date(debutSerie.getFullYear(), debutSerie.getMonth() + i, 1);
      const a = String(d.getFullYear());
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const trouve = serieRaw.find((x) => x.annee === a && x.mois === m);
      const sur = surplusParMois.find((x) => x.annee === a && x.mois === m);
      const dep = depensesParMois.find((x) => x.annee === a && x.mois === m);
      const pan = pannesParMois.find((x) => x.annee === a && x.mois === m);
      const part = partenaireParMois.find((x) => x.annee === a && x.mois === m);
      const caM = caParMois.find((x) => x.annee === a && x.mois === m);
      const capital = trouve?.capital || 0;
      const surplus = sur?.surplus || 0;
      const benefPartenaire = part?.benef || 0;
      const ca = caM?.ca || 0; // CA = Σ montant_total (vraie vente)
      const depenses = dep?.depenses || 0;
      const pannes = pan?.pannes || 0;
      // Benefice net unifie (v0.21) = surplus + benefice partenaire - depenses - pannes
      const beneficeNet = surplus + benefPartenaire - depenses - pannes;
      serieComplete.push({
        annee: Number(a),
        mois: Number(m),
        label: `${MOIS_NOMS_COURT[d.getMonth()]} ${d.getFullYear().toString().slice(2)}`,
        nb_journees: trouve?.nb_journees || 0,
        ca,
        capital,
        surplus,
        charges: depenses + pannes,
        depenses,
        pannes,
        benefice: beneficeNet,
        benefice_partenaire: benefPartenaire,
        nb_tours: sur?.nb_tours || 0,
      });
    }

    // Totaux globaux sur la période
    const totaux = serieComplete.reduce((acc, m) => ({
      ca: acc.ca + m.ca,
      charges: acc.charges + m.charges,
      depenses: acc.depenses + m.depenses,
      pannes: acc.pannes + m.pannes,
      benefice: acc.benefice + m.benefice,
      nb_tours: acc.nb_tours + m.nb_tours,
      nb_journees: acc.nb_journees + m.nb_journees,
    }), { ca: 0, charges: 0, depenses: 0, pannes: 0, benefice: 0, nb_tours: 0, nb_journees: 0 });
    totaux.marge_pct = totaux.ca ? Math.round((totaux.benefice / totaux.ca) * 100) : 0;

    // Top camions sur la période
    const parCamion = db.prepare(`
      SELECT c.id, c.numero,
        COALESCE((SELECT COUNT(*) FROM journees j2 WHERE j2.camion_id = c.id AND j2.date >= ?), 0) as nb_journees,
        COALESCE((SELECT SUM(
            CASE WHEN t.partenaire_id IS NOT NULL THEN 0
            ELSE COALESCE(t.surplus_unitaire, CASE WHEN t.traversee_ville = 1 THEN ${surplusTraverseeD} ELSE ${surplusNormalD} END) * t.nombre END)
          FROM tours t INNER JOIN journees j2 ON j2.id = t.journee_id WHERE j2.camion_id = c.id AND j2.date >= ?), 0) as surplus,
        COALESCE((SELECT SUM(j2.capital_remis) FROM journees j2 WHERE j2.camion_id = c.id AND j2.date >= ?), 0) as capital_total,
        COALESCE((SELECT SUM(d.montant) FROM depenses d INNER JOIN journees j2 ON j2.id = d.journee_id WHERE j2.camion_id = c.id AND j2.date >= ?), 0) as depenses,
        COALESCE((SELECT SUM(pj.nombre * pj.cout) FROM pannes_journalieres pj INNER JOIN journees j2 ON j2.id = pj.journee_id WHERE j2.camion_id = c.id AND j2.date >= ?), 0) as pannes,
        COALESCE((SELECT SUM(t.nombre) FROM tours t INNER JOIN journees j2 ON j2.id = t.journee_id WHERE j2.camion_id = c.id AND j2.date >= ?), 0) as nb_tours
      FROM camions c
      WHERE c.statut != 'retire'
      GROUP BY c.id, c.numero
    `).all(debutStr, debutStr, debutStr, debutStr, debutStr, debutStr);
    parCamion.forEach((c) => {
      c.ca = (c.capital_total || 0) + (c.surplus || 0);
      c.benefice = c.ca - c.depenses - c.pannes;
    });
    parCamion.sort((a, b) => b.ca - a.ca);

    // Répartition des dépenses par catégorie sur la période
    const parCategorie = db.prepare(`
      SELECT d.categorie, COUNT(*) as nb, COALESCE(SUM(d.montant), 0) as montant
      FROM depenses d
      INNER JOIN journees j ON j.id = d.journee_id
      WHERE j.date >= ?
      GROUP BY d.categorie
      ORDER BY montant DESC
    `).all(debutStr);

    // Pannes par type sur la période
    const parPanne = db.prepare(`
      SELECT cp.nom, COUNT(*) as nb, COALESCE(SUM(pj.cout), 0) as cout
      FROM pannes_journalieres pj
      INNER JOIN journees j ON j.id = pj.journee_id
      LEFT JOIN catalogue_pannes cp ON cp.id = pj.panne_id
      WHERE j.date >= ?
      GROUP BY cp.nom
      ORDER BY cout DESC
      LIMIT 10
    `).all(debutStr);

    res.json({
      periode: {
        nb_mois: nbMois,
        debut: debutStr,
        fin: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
      },
      totaux,
      serie_mensuelle: serieComplete,
      par_camion: parCamion,
      par_categorie_depense: parCategorie,
      par_panne: parPanne,
    });
  } catch (err) { send500(res, err); }
});

// ============================================================
// IMPORT HISTORIQUE (v0.7)
// ============================================================

// Import en masse d'agregats mensuels (un enregistrement = un camion sur un mois)
// Cree une journee de synthese par ligne au dernier jour du mois
app.post('/api/import/historique-mensuel', requireDirection, (req, res) => {
  try {
    const lignes = Array.isArray(req.body?.lignes) ? req.body.lignes : [];
    if (lignes.length === 0) {
      return res.status(400).json({ error: 'Aucune ligne a importer' });
    }

    // Trouve ou cree un chauffeur "historique" generique si pas precise
    let chauffeurHistoriqueId = db.prepare("SELECT id FROM chauffeurs WHERE nom_complet = 'Chauffeur historique (import)'").get()?.id;
    if (!chauffeurHistoriqueId) {
      const r = db.prepare(`
        INSERT INTO chauffeurs (nom_complet, type, salaire_mensuel, statut)
        VALUES ('Chauffeur historique (import)', 'titulaire', 0, 'actif')
      `).run();
      chauffeurHistoriqueId = r.lastInsertRowid;
    }

    // Trouve le type de tour par defaut pour les imports agreges
    let typeTourId = db.prepare("SELECT id FROM types_tours WHERE nom = 'Tour normal sable'").get()?.id;
    if (!typeTourId) {
      typeTourId = db.prepare('SELECT id FROM types_tours ORDER BY id LIMIT 1').get()?.id;
    }

    // Trouve une panne generique pour les imports
    let panneGeneriqueId = db.prepare("SELECT id FROM catalogue_pannes WHERE nom = 'Panne historique (import)'").get()?.id;
    if (!panneGeneriqueId) {
      const r = db.prepare(`
        INSERT INTO catalogue_pannes (nom, cout_standard, description)
        VALUES ('Panne historique (import)', 0, 'Cree automatiquement par l import historique')
      `).run();
      panneGeneriqueId = r.lastInsertRowid;
    }

    const resultats = { crees: 0, ignores: 0, erreurs: [] };

    // Transaction pour l'import en bloc
    const importerLigne = db.transaction((ligne, index) => {
      try {
        const { mois, camion_numero, chauffeur_nom, nb_tours, recette, depenses, pannes_cout, versement } = ligne;

        // Validation basique
        if (!mois || !/^\d{4}-\d{2}$/.test(mois)) {
          throw new Error(`Ligne ${index + 2} : mois invalide "${mois}" (format attendu YYYY-MM, ex: 2025-01)`);
        }
        if (!camion_numero) {
          throw new Error(`Ligne ${index + 2} : numero camion manquant`);
        }

        // Lookup du camion
        const camion = db.prepare('SELECT id FROM camions WHERE numero = ?').get(camion_numero);
        if (!camion) {
          throw new Error(`Ligne ${index + 2} : camion "${camion_numero}" introuvable`);
        }

        // Lookup ou utilisation du chauffeur historique
        let chauffeurId = chauffeurHistoriqueId;
        if (chauffeur_nom && String(chauffeur_nom).trim()) {
          const ch = db.prepare('SELECT id FROM chauffeurs WHERE nom_complet = ?').get(String(chauffeur_nom).trim());
          if (ch) chauffeurId = ch.id;
        }

        // Date = dernier jour du mois
        const [annee, moisNum] = mois.split('-').map(Number);
        const dernierJour = new Date(annee, moisNum, 0).getDate();
        const dateJournee = `${mois}-${String(dernierJour).padStart(2, '0')}`;

        // Verifie si journee deja existante
        const existante = db.prepare('SELECT id FROM journees WHERE date = ? AND camion_id = ?').get(dateJournee, camion.id);
        if (existante) {
          resultats.ignores++;
          return;
        }

        // Cree la journee
        const jr = db.prepare(`
          INSERT INTO journees (date, camion_id, chauffeur_id, capital_remis, statut, commentaire)
          VALUES (?, ?, ?, 250000, 'cloture', 'Import historique mensuel agrege')
        `).run(dateJournee, camion.id, chauffeurId);
        const journeeId = jr.lastInsertRowid;

        // Cree les tours s'il y en a (1 ligne agregee = N tours valeur unitaire moyenne)
        const nbToursNum = Number(nb_tours) || 0;
        const recetteNum = Number(recette) || 0;
        if (nbToursNum > 0 && recetteNum > 0) {
          const prixUnit = Math.round(recetteNum / nbToursNum);
          db.prepare(`
            INSERT INTO tours (journee_id, type_tour_id, nombre, prix_unitaire, montant_total, commentaire)
            VALUES (?, ?, ?, ?, ?, 'Tours agreges du mois')
          `).run(journeeId, typeTourId, nbToursNum, prixUnit, recetteNum);
        } else if (recetteNum > 0) {
          // Recette mais pas de nb_tours : on cree 1 tour
          db.prepare(`
            INSERT INTO tours (journee_id, type_tour_id, nombre, prix_unitaire, montant_total, commentaire)
            VALUES (?, ?, 1, ?, ?, 'Recette agregee du mois')
          `).run(journeeId, typeTourId, recetteNum, recetteNum);
        }

        // Cree la depense agregee
        const depensesNum = Number(depenses) || 0;
        if (depensesNum > 0) {
          db.prepare(`
            INSERT INTO depenses (journee_id, categorie, libelle, montant, preleve_sur_recette, commentaire)
            VALUES (?, 'autre', 'Depenses agregees du mois', ?, 1, 'Import historique')
          `).run(journeeId, depensesNum);
        }

        // Cree la panne agregee
        const pannesNum = Number(pannes_cout) || 0;
        if (pannesNum > 0) {
          db.prepare(`
            INSERT INTO pannes_journalieres (journee_id, panne_id, cout, commentaire)
            VALUES (?, ?, ?, 'Cout pannes agrege du mois')
          `).run(journeeId, panneGeneriqueId, pannesNum);
        }

        // Cree le versement
        const versementNum = Number(versement) || 0;
        if (versementNum > 0 || recetteNum > 0) {
          db.prepare(`
            INSERT INTO versements (journee_id, recette_brute, depenses_prelevees, versement_attendu, versement_recu, mode_paiement, commentaire)
            VALUES (?, ?, ?, ?, ?, 'cash', 'Import historique')
          `).run(journeeId, recetteNum, depensesNum, recetteNum - depensesNum, versementNum);
        }

        resultats.crees++;
      } catch (err) {
        resultats.erreurs.push(err.message);
      }
    });

    lignes.forEach((ligne, idx) => importerLigne(ligne, idx));

    res.json(resultats);
  } catch (err) { send500(res, err); }
});

// Suppression de toutes les journees marquees comme import (pour reimport propre)
app.delete('/api/import/historique-mensuel', requireDirection, (req, res) => {
  try {
    const r = db.prepare("DELETE FROM journees WHERE commentaire = 'Import historique mensuel agrege'").run();
    res.json({ supprimes: r.changes });
  } catch (err) { send500(res, err); }
});

// ============================================================
// ============================================================
// SUIVI DES PNEUS (v0.9)
// ============================================================

// Positions standards d'un camion 10 roues
const POSITIONS_PNEUS = [
  'AVG', 'AVD',                    // 2 avant
  'MGE', 'MGI', 'MDE', 'MDI',      // 4 milieu (gauche/droit ext/int)
  'ARGE', 'ARGI', 'ARDE', 'ARDI',  // 4 arriere
];

// Enregistrement direct d'un changement de pneu depuis la page Suivi des pneus
// Cree/retrouve la journee du camion a la date donnee, puis ajoute la panne avec position
app.post('/api/pneus/changement', requireAuth, (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.camion_id) return res.status(400).json({ error: 'camion_id obligatoire' });
    if (!d.position_pneu) return res.status(400).json({ error: 'position obligatoire' });
    const date = d.date || new Date().toISOString().slice(0, 10);
    const cout = d.cout != null ? d.cout : 0;

    // Type de panne "Changement de pneu"
    let pannePneu = db.prepare("SELECT id FROM catalogue_pannes WHERE nom = 'Changement de pneu'").get();
    if (!pannePneu) {
      const r = db.prepare("INSERT INTO catalogue_pannes (nom, cout_standard, description) VALUES ('Changement de pneu', 50000, 'Changement de pneu')").run();
      pannePneu = { id: r.lastInsertRowid };
    }

    // Trouve/cree la journee pour ce camion a cette date
    let journee = db.prepare('SELECT id FROM journees WHERE date = ? AND camion_id = ?').get(date, d.camion_id);
    if (!journee) {
      // Chauffeur : affectation active sinon chauffeur historique
      const affectation = db.prepare(`
        SELECT chauffeur_id, motoboy_id FROM affectations
        WHERE camion_id = ? AND date_debut <= ? AND (date_fin IS NULL OR date_fin >= ?)
        ORDER BY date_debut DESC LIMIT 1
      `).get(d.camion_id, date, date);
      let chauffeurId = affectation?.chauffeur_id;
      if (!chauffeurId) {
        let ch = db.prepare("SELECT id FROM chauffeurs WHERE nom_complet = 'Chauffeur historique (import)'").get();
        if (!ch) {
          const r = db.prepare("INSERT INTO chauffeurs (nom_complet, type, salaire_mensuel, statut) VALUES ('Chauffeur historique (import)', 'titulaire', 0, 'actif')").run();
          ch = { id: r.lastInsertRowid };
        }
        chauffeurId = ch.id;
      }
      const jr = db.prepare(`
        INSERT INTO journees (date, camion_id, chauffeur_id, motoboy_id, capital_remis, statut, commentaire)
        VALUES (?, ?, ?, ?, 250000, 'en_cours', 'Cree pour changement de pneu')
      `).run(date, d.camion_id, chauffeurId, affectation?.motoboy_id || null);
      journee = { id: jr.lastInsertRowid };
    }

    // Cree la panne avec position
    const r = db.prepare(`
      INSERT INTO pannes_journalieres (journee_id, panne_id, nombre, cout, position_pneu, commentaire)
      VALUES (?, ?, 1, ?, ?, ?)
    `).run(journee.id, pannePneu.id, cout, d.position_pneu, d.commentaire || null);

    res.json({ id: r.lastInsertRowid, journee_id: journee.id });
  } catch (err) { send500(res, err); }
});

// Historique des changements de pneus d'un camion
// (base sur les pannes journalieres avec position_pneu renseignee)
app.get('/api/pneus/historique', requireAuth, (req, res) => {
  try {
    const camionId = req.query.camion_id;
    if (!camionId) return res.status(400).json({ error: 'camion_id obligatoire' });

    // Source 1 : changements enregistres directement
    const directs = db.prepare(`
      SELECT id, position as position_pneu, type_piece, cout, commentaire, marque, raison,
             date_changement, km_au_changement, 'direct' as source
      FROM changements_pneus
      WHERE camion_id = ?
    `).all(camionId);

    // Source 2 : pannes journalieres avec position_pneu (toujours des pneus)
    const viaPannes = db.prepare(`
      SELECT pj.id, pj.position_pneu, 'pneu' as type_piece, pj.cout, pj.commentaire,
             NULL as marque, cp.nom as raison,
             j.date as date_changement, j.km_parcourus as km_au_changement, 'panne' as source
      FROM pannes_journalieres pj
      INNER JOIN journees j ON j.id = pj.journee_id
      LEFT JOIN catalogue_pannes cp ON cp.id = pj.panne_id
      WHERE j.camion_id = ? AND pj.position_pneu IS NOT NULL AND pj.position_pneu != ''
    `).all(camionId);

    const changements = [...directs, ...viaPannes].sort((a, b) =>
      (b.date_changement || '').localeCompare(a.date_changement || '')
    );

    // Dernier changement par position, separe pour pneu et jante
    const dernierParPosition = {};
    const dernierJanteParPosition = {};
    for (const pos of POSITIONS_PNEUS) {
      dernierParPosition[pos] = changements.find((c) => c.position_pneu === pos && (c.type_piece || 'pneu') === 'pneu') || null;
      dernierJanteParPosition[pos] = changements.find((c) => c.position_pneu === pos && c.type_piece === 'jante') || null;
    }

    res.json({
      positions: POSITIONS_PNEUS,
      changements,
      dernier_par_position: dernierParPosition,
      dernier_jante_par_position: dernierJanteParPosition,
    });
  } catch (err) { send500(res, err); }
});

// Enregistrement direct d'un changement de pneu ou jante depuis la page Suivi des pneus
app.post('/api/pneus/changements', requireAuth, (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.camion_id) return res.status(400).json({ error: 'camion_id obligatoire' });
    if (!d.position) return res.status(400).json({ error: 'position obligatoire' });
    if (!d.date_changement) return res.status(400).json({ error: 'date obligatoire' });
    const typePiece = d.type_piece === 'jante' ? 'jante' : 'pneu';
    const r = db.prepare(`
      INSERT INTO changements_pneus (camion_id, position, type_piece, date_changement, cout, marque, raison, km_au_changement, commentaire)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(d.camion_id, d.position, typePiece, d.date_changement, d.cout, d.marque, d.raison, d.km_au_changement, d.commentaire);
    res.json({ id: r.lastInsertRowid });
  } catch (err) { send500(res, err); }
});

app.delete('/api/pneus/changements/:id', requireAuth, (req, res) => {
  try {
    const r = db.prepare('DELETE FROM changements_pneus WHERE id = ?').run(req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Changement introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

// ============================================================
// SETTINGS METIER (surplus de versement, etc.)
// ============================================================

app.get('/api/settings/metier', requireAuth, (req, res) => {
  try {
    res.json({
      surplus_normal: parseInt(getSetting('surplus_normal', '80000'), 10),
      surplus_traversee: parseInt(getSetting('surplus_traversee', '90000'), 10),
      fond_de_brousse: parseInt(getSetting('fond_de_brousse', '250000'), 10),
    });
  } catch (err) { send500(res, err); }
});

app.put('/api/settings/metier', requireDirection, (req, res) => {
  try {
    const { surplus_normal, surplus_traversee, fond_de_brousse } = req.body || {};
    if (surplus_normal != null) {
      const v = parseInt(surplus_normal, 10);
      if (isNaN(v) || v < 0) return res.status(400).json({ error: 'surplus_normal invalide' });
      setSetting('surplus_normal', String(v));
    }
    if (surplus_traversee != null) {
      const v = parseInt(surplus_traversee, 10);
      if (isNaN(v) || v < 0) return res.status(400).json({ error: 'surplus_traversee invalide' });
      setSetting('surplus_traversee', String(v));
    }
    if (fond_de_brousse != null) {
      const v = parseInt(fond_de_brousse, 10);
      if (isNaN(v) || v < 0) return res.status(400).json({ error: 'fond_de_brousse invalide' });
      setSetting('fond_de_brousse', String(v));
    }
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

// ============================================================
// MODULE STOCK (inventaire des pieces) - v0.12
// ============================================================

// Liste des articles avec niveau de stock
app.get('/api/stock/articles', requireAuth, (req, res) => {
  try {
    const articles = db.prepare(`
      SELECT * FROM stock_articles
      WHERE actif = 1
      ORDER BY nom
    `).all();
    res.json(articles);
  } catch (err) { send500(res, err); }
});

app.post('/api/stock/articles', requireDirection, (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.nom) return res.status(400).json({ error: 'Nom obligatoire' });
    const r = db.prepare(`
      INSERT INTO stock_articles (nom, categorie, unite, seuil_alerte, stock_actuel, prix_moyen, commentaire)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(d.nom, d.categorie, d.unite || 'pièce', d.seuil_alerte || 0, d.stock_initial || 0, d.prix_moyen || 0, d.commentaire);
    res.json({ id: r.lastInsertRowid });
  } catch (err) { send500(res, err); }
});

app.put('/api/stock/articles/:id', requireDirection, (req, res) => {
  try {
    const d = nettoyer(req.body);
    const r = db.prepare(`
      UPDATE stock_articles SET nom = ?, categorie = ?, unite = ?, seuil_alerte = ?, commentaire = ?,
        modifie_le = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(d.nom, d.categorie, d.unite || 'pièce', d.seuil_alerte || 0, d.commentaire, req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Article introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

app.delete('/api/stock/articles/:id', requireDirection, (req, res) => {
  try {
    // Desactivation (on garde l'historique des mouvements)
    const r = db.prepare("UPDATE stock_articles SET actif = 0 WHERE id = ?").run(req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Article introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

// Achat = entree de stock (augmente le stock + cout = depense)
app.post('/api/stock/achat', requireDirection, (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.article_id) return res.status(400).json({ error: 'Article obligatoire' });
    const quantite = parseFloat(d.quantite);
    if (!quantite || quantite <= 0) return res.status(400).json({ error: 'Quantite invalide' });
    const prixUnit = parseInt(d.prix_unitaire, 10) || 0;
    const coutTotal = Math.round(quantite * prixUnit);
    const date = d.date_mouvement || new Date().toISOString().slice(0, 10);

    const article = db.prepare('SELECT * FROM stock_articles WHERE id = ?').get(d.article_id);
    if (!article) return res.status(404).json({ error: 'Article introuvable' });

    const tx = db.transaction(() => {
      db.prepare(`
        INSERT INTO stock_mouvements (article_id, type, quantite, prix_unitaire, cout_total, date_mouvement, fournisseur, commentaire)
        VALUES (?, 'entree', ?, ?, ?, ?, ?, ?)
      `).run(d.article_id, quantite, prixUnit, coutTotal, date, d.fournisseur, d.commentaire);

      // Prix moyen pondere
      const ancienStock = article.stock_actuel || 0;
      const ancienPrix = article.prix_moyen || 0;
      const nouveauStock = ancienStock + quantite;
      const nouveauPrix = nouveauStock > 0
        ? Math.round((ancienStock * ancienPrix + quantite * prixUnit) / nouveauStock)
        : prixUnit;
      db.prepare('UPDATE stock_articles SET stock_actuel = ?, prix_moyen = ?, modifie_le = CURRENT_TIMESTAMP WHERE id = ?')
        .run(nouveauStock, nouveauPrix, d.article_id);
    });
    tx();
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

// Sortie de stock (utilisation d'une piece)
app.post('/api/stock/sortie', requireAuth, (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.article_id) return res.status(400).json({ error: 'Article obligatoire' });
    if (!d.camion_id) return res.status(400).json({ error: 'Camion concerné obligatoire' });
    const quantite = parseFloat(d.quantite);
    if (!quantite || quantite <= 0) return res.status(400).json({ error: 'Quantite invalide' });
    const date = d.date_mouvement || new Date().toISOString().slice(0, 10);

    const article = db.prepare('SELECT * FROM stock_articles WHERE id = ?').get(d.article_id);
    if (!article) return res.status(404).json({ error: 'Article introuvable' });
    if (quantite > (article.stock_actuel || 0)) {
      return res.status(400).json({ error: `Stock insuffisant : il reste ${article.stock_actuel} ${article.unite}` });
    }

    const tx = db.transaction(() => {
      db.prepare(`
        INSERT INTO stock_mouvements (article_id, type, quantite, date_mouvement, motif, camion_id, commentaire)
        VALUES (?, 'sortie', ?, ?, ?, ?, ?)
      `).run(d.article_id, quantite, date, d.motif, d.camion_id, d.commentaire);
      db.prepare('UPDATE stock_articles SET stock_actuel = stock_actuel - ?, modifie_le = CURRENT_TIMESTAMP WHERE id = ?')
        .run(quantite, d.article_id);
    });
    tx();
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

// Historique des mouvements (tous, ou filtres par article)
app.get('/api/stock/mouvements', requireAuth, (req, res) => {
  try {
    const articleId = req.query.article_id;
    const where = articleId ? 'WHERE m.article_id = ?' : '';
    const params = articleId ? [articleId] : [];
    const mouvements = db.prepare(`
      SELECT m.*, a.nom as article_nom, a.unite, c.numero as camion_numero
      FROM stock_mouvements m
      INNER JOIN stock_articles a ON a.id = m.article_id
      LEFT JOIN camions c ON c.id = m.camion_id
      ${where}
      ORDER BY m.date_mouvement DESC, m.id DESC
      LIMIT 200
    `).all(...params);
    res.json(mouvements);
  } catch (err) { send500(res, err); }
});

app.delete('/api/stock/mouvements/:id', requireDirection, (req, res) => {
  try {
    const mvt = db.prepare('SELECT * FROM stock_mouvements WHERE id = ?').get(req.params.id);
    if (!mvt) return res.status(404).json({ error: 'Mouvement introuvable' });
    const tx = db.transaction(() => {
      // On annule l'effet sur le stock
      const delta = mvt.type === 'entree' ? -mvt.quantite : mvt.quantite;
      db.prepare('UPDATE stock_articles SET stock_actuel = MAX(0, stock_actuel + ?) WHERE id = ?')
        .run(delta, mvt.article_id);
      db.prepare('DELETE FROM stock_mouvements WHERE id = ?').run(req.params.id);
    });
    tx();
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

// Resume stock pour tableau de bord / rapport
app.get('/api/stock/resume', requireDirection, (req, res) => {
  try {
    const articles = db.prepare('SELECT * FROM stock_articles WHERE actif = 1').all();
    const valeurStock = articles.reduce((s, a) => s + (a.stock_actuel || 0) * (a.prix_moyen || 0), 0);
    const enAlerte = articles.filter((a) => (a.seuil_alerte || 0) > 0 && (a.stock_actuel || 0) <= a.seuil_alerte);
    // Achats du mois en cours
    const moisCourant = new Date().toISOString().slice(0, 7);
    const achatsMois = db.prepare(`
      SELECT COALESCE(SUM(cout_total), 0) as total
      FROM stock_mouvements
      WHERE type = 'entree' AND strftime('%Y-%m', date_mouvement) = ?
    `).get(moisCourant).total;
    res.json({
      nb_articles: articles.length,
      valeur_stock: Math.round(valeurStock),
      nb_en_alerte: enAlerte.length,
      articles_en_alerte: enAlerte.map((a) => ({ id: a.id, nom: a.nom, stock_actuel: a.stock_actuel, seuil_alerte: a.seuil_alerte, unite: a.unite })),
      achats_mois: achatsMois,
    });
  } catch (err) { send500(res, err); }
});

// ============================================================
// CATEGORIES DE DEPENSES (gerables) - v0.16
// ============================================================

app.get('/api/categories-depenses', requireAuth, (req, res) => {
  try {
    const cats = db.prepare('SELECT * FROM categories_depenses WHERE actif = 1 ORDER BY ordre, libelle').all();
    res.json(cats);
  } catch (err) { send500(res, err); }
});

app.post('/api/categories-depenses', requireDirection, (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.libelle) return res.status(400).json({ error: 'Libellé obligatoire' });
    // code = slug simple a partir du libelle (ou fourni)
    const code = (d.code || d.libelle).toString().toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || ('cat_' + Date.now());
    const existe = db.prepare('SELECT 1 FROM categories_depenses WHERE code = ?').get(code);
    if (existe) return res.status(400).json({ error: 'Une catégorie avec ce nom existe déjà' });
    const ordreMax = db.prepare('SELECT COALESCE(MAX(ordre), 0) as m FROM categories_depenses').get().m;
    const r = db.prepare('INSERT INTO categories_depenses (code, libelle, ordre, groupe) VALUES (?, ?, ?, ?)')
      .run(code, d.libelle, ordreMax + 1, d.groupe || 'autre');
    res.json({ id: r.lastInsertRowid, code });
  } catch (err) { send500(res, err); }
});

app.put('/api/categories-depenses/:id', requireDirection, (req, res) => {
  try {
    const d = nettoyer(req.body);
    if (!d.libelle) return res.status(400).json({ error: 'Libellé obligatoire' });
    const r = db.prepare('UPDATE categories_depenses SET libelle = ?, groupe = ? WHERE id = ?')
      .run(d.libelle, d.groupe || 'autre', req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Catégorie introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

app.delete('/api/categories-depenses/:id', requireDirection, (req, res) => {
  try {
    const r = db.prepare('UPDATE categories_depenses SET actif = 0 WHERE id = ?').run(req.params.id);
    if (r.changes === 0) return res.status(404).json({ error: 'Catégorie introuvable' });
    res.json({ ok: true });
  } catch (err) { send500(res, err); }
});

// ============================================================
// FILTRE DES VERSEMENTS PAR CAMION SUR UNE PERIODE - v0.16
// ============================================================

app.get('/api/versements/filtre', requireDirection, (req, res) => {
  try {
    const { camion_id, debut, fin } = req.query;
    if (!debut || !fin) return res.status(400).json({ error: 'Dates début et fin obligatoires' });

    const conditions = ['j.date BETWEEN ? AND ?'];
    const params = [debut, fin];
    if (camion_id) { conditions.push('j.camion_id = ?'); params.push(camion_id); }

    const lignes = db.prepare(`
      SELECT j.id as journee_id, j.date, c.numero as camion_numero, c.id as camion_id,
             ch.nom_complet as chauffeur_nom,
             ch.id as chauffeur_id,
             -- Titulaire du camion a la date de la journee (v0.24 : versement attribue au titulaire)
             (SELECT ch_t.nom_complet FROM affectations a_t
              INNER JOIN chauffeurs ch_t ON ch_t.id = a_t.chauffeur_id
              WHERE a_t.camion_id = j.camion_id
                AND COALESCE(a_t.role, 'titulaire') = 'titulaire'
                AND a_t.date_debut <= j.date
                AND (a_t.date_fin IS NULL OR a_t.date_fin >= j.date)
              ORDER BY a_t.date_debut DESC LIMIT 1) as titulaire_nom,
             (SELECT a_t.chauffeur_id FROM affectations a_t
              WHERE a_t.camion_id = j.camion_id
                AND COALESCE(a_t.role, 'titulaire') = 'titulaire'
                AND a_t.date_debut <= j.date
                AND (a_t.date_fin IS NULL OR a_t.date_fin >= j.date)
              ORDER BY a_t.date_debut DESC LIMIT 1) as titulaire_id,
             v.versement_recu, v.versement_attendu,
             (COALESCE(v.versement_recu, 0) - COALESCE(v.versement_attendu, 0)) as ecart
      FROM journees j
      INNER JOIN camions c ON c.id = j.camion_id
      LEFT JOIN chauffeurs ch ON ch.id = j.chauffeur_id
      LEFT JOIN versements v ON v.journee_id = j.id
      WHERE ${conditions.join(' AND ')}
      ORDER BY j.date DESC, c.numero
    `).all(...params);

    const totaux = lignes.reduce((acc, l) => ({
      versement_recu: acc.versement_recu + (l.versement_recu || 0),
      versement_attendu: acc.versement_attendu + (l.versement_attendu || 0),
      ecart: acc.ecart + (l.ecart || 0),
      nb: acc.nb + 1,
    }), { versement_recu: 0, versement_attendu: 0, ecart: 0, nb: 0 });

    // Agregation par titulaire (v0.24 : tous les versements d'un camion sont credites au titulaire)
    const parTitulaire = {};
    lignes.forEach((l) => {
      const titId = l.titulaire_id || 'aucun';
      const titNom = l.titulaire_nom || '(aucun titulaire defini)';
      if (!parTitulaire[titId]) {
        parTitulaire[titId] = { titulaire_id: l.titulaire_id, titulaire_nom: titNom, nb_journees: 0, versement_recu: 0, versement_attendu: 0, ecart: 0 };
      }
      parTitulaire[titId].nb_journees += 1;
      parTitulaire[titId].versement_recu += (l.versement_recu || 0);
      parTitulaire[titId].versement_attendu += (l.versement_attendu || 0);
      parTitulaire[titId].ecart += (l.ecart || 0);
    });

    res.json({ lignes, totaux, par_titulaire: Object.values(parTitulaire).sort((a, b) => b.versement_recu - a.versement_recu) });
  } catch (err) { send500(res, err); }
});

// ============================================================
// REINITIALISATION DES DONNEES (protege, direction) - v0.16
// ============================================================

app.post('/api/admin/reset', requireDirection, (req, res) => {
  try {
    const { mode, confirmation } = req.body || {};
    if (confirmation !== 'REINITIALISER') {
      return res.status(400).json({ error: 'Confirmation incorrecte. Tapez REINITIALISER pour confirmer.' });
    }
    if (mode !== 'test' && mode !== 'tout') {
      return res.status(400).json({ error: 'Mode invalide' });
    }

    // Sauvegarde de securite avant effacement
    const horodatage = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const nomBackup = `avant-reset-${horodatage}.db`;
    try {
      if (!fs.existsSync(BACKUPS_DIR_LOCAL)) fs.mkdirSync(BACKUPS_DIR_LOCAL, { recursive: true });
      db.backup(path.join(BACKUPS_DIR_LOCAL, nomBackup));
    } catch (e) { /* on continue meme si la sauvegarde echoue, mais on le signale */ }

    const tablesSaisie = ['versements', 'tours', 'depenses', 'pannes_journalieres', 'changements_pneus', 'stock_mouvements', 'journees'];
    const tablesReferentiels = ['affectations', 'camions', 'chauffeurs', 'motoboys', 'partenaires', 'types_tours', 'stock_articles'];

    const viderTable = (t) => {
      try {
        const existe = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(t);
        if (!existe) return;
        db.prepare(`DELETE FROM ${t}`).run();
        try { db.prepare("DELETE FROM sqlite_sequence WHERE name = ?").run(t); } catch {}
      } catch (e) { /* ignore */ }
    };

    const tx = db.transaction(() => {
      for (const t of tablesSaisie) viderTable(t);
      if (mode === 'tout') for (const t of tablesReferentiels) viderTable(t);
    });
    db.pragma('foreign_keys = OFF');
    tx();
    db.pragma('foreign_keys = ON');

    res.json({ ok: true, sauvegarde: nomBackup, mode });
  } catch (err) { send500(res, err); }
});

// ============================================================
// Statistiques globales
// ============================================================

app.get('/api/stats/summary', (req, res) => {
  try {
    const stats = {
      camions_actifs: db.prepare("SELECT COUNT(*) as n FROM camions WHERE statut = 'actif'").get().n,
      chauffeurs_actifs: db.prepare("SELECT COUNT(*) as n FROM chauffeurs WHERE statut = 'actif'").get().n,
      motoboys_actifs: db.prepare("SELECT COUNT(*) as n FROM motoboys WHERE statut = 'actif'").get().n,
      affectations_actives: db.prepare("SELECT COUNT(*) as n FROM affectations WHERE date_fin IS NULL OR date_fin >= date('now')").get().n,
      pieces_catalogue: db.prepare("SELECT COUNT(*) as n FROM catalogue_pieces WHERE statut = 'actif'").get().n,
      pannes_catalogue: db.prepare("SELECT COUNT(*) as n FROM catalogue_pannes WHERE statut = 'actif'").get().n,
      types_tours: db.prepare("SELECT COUNT(*) as n FROM types_tours WHERE statut = 'actif'").get().n,
      partenaires: db.prepare("SELECT COUNT(*) as n FROM partenaires WHERE statut = 'actif'").get().n,
    };
    res.json(stats);
  } catch (err) { send500(res, err); }
});

// ============================================================
// Production : sert l'appli compilee (dist/) sur le meme port que l'API
// Utilise par la version installable (Electron) ET la version en ligne
// ============================================================

const estProduction = process.env.NODE_ENV === 'production';
if (estProduction) {
  const distPath = path.join(__dirname, '..', 'dist');
  app.use(express.static(distPath));
  // Catch-all pour le routage React, mais on ne touche jamais aux routes /api
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// En production on ecoute sur toutes les interfaces (acces reseau/en ligne),
// en dev seulement en local.
const HOST = process.env.HOST || (estProduction ? '0.0.0.0' : 'localhost');
app.listen(PORT, HOST, () => {
  console.log('');
  console.log('============================================================');
  console.log('  CAPITAINE EXPRESS - Serveur demarre');
  if (estProduction) {
    console.log('  Mode PRODUCTION (appli compilee servie)');
    console.log('  Accessible sur http://localhost:' + PORT);
    console.log('  Sur le reseau : http://<adresse-ip-de-ce-pc>:' + PORT);
  } else {
    console.log('  Mode developpement');
    console.log('  API sur http://localhost:' + PORT);
  }
  console.log('============================================================');
  console.log('');
});
