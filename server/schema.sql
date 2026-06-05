-- ============================================================
-- CAPITAINE EXPRESS - Schéma de base de données
-- SQLite 3
-- ============================================================

-- Activation des contraintes de clés étrangères
PRAGMA foreign_keys = ON;

-- ============================================================
-- 1. RÉFÉRENTIELS (paramétrables par la direction)
-- ============================================================

CREATE TABLE IF NOT EXISTS camions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  numero TEXT NOT NULL UNIQUE,
  immatriculation TEXT,
  marque TEXT,
  modele TEXT,
  capacite_m3 REAL,
  capital_journalier INTEGER DEFAULT 250000,
  date_acquisition DATE,
  statut TEXT NOT NULL DEFAULT 'actif' CHECK(statut IN ('actif', 'panne', 'retire')),
  commentaire TEXT,
  cree_le DATETIME DEFAULT CURRENT_TIMESTAMP,
  modifie_le DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS chauffeurs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom_complet TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('titulaire', 'mercenaire')),
  telephone TEXT,
  salaire_mensuel INTEGER,
  date_embauche DATE,
  statut TEXT NOT NULL DEFAULT 'actif' CHECK(statut IN ('actif', 'inactif')),
  commentaire TEXT,
  cree_le DATETIME DEFAULT CURRENT_TIMESTAMP,
  modifie_le DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS motoboys (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom_complet TEXT NOT NULL,
  telephone TEXT,
  salaire_mensuel INTEGER,
  chauffeur_id INTEGER REFERENCES chauffeurs(id) ON DELETE SET NULL,
  statut TEXT NOT NULL DEFAULT 'actif' CHECK(statut IN ('actif', 'inactif')),
  commentaire TEXT,
  cree_le DATETIME DEFAULT CURRENT_TIMESTAMP,
  modifie_le DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS partenaires (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL UNIQUE,
  type_relation TEXT,
  contact TEXT,
  telephone TEXT,
  email TEXT,
  statut TEXT NOT NULL DEFAULT 'actif' CHECK(statut IN ('actif', 'inactif')),
  commentaire TEXT,
  cree_le DATETIME DEFAULT CURRENT_TIMESTAMP,
  modifie_le DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS types_tours (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL UNIQUE,
  description TEXT,
  prix_vente_defaut INTEGER,
  partenaire_id INTEGER REFERENCES partenaires(id) ON DELETE SET NULL,
  est_pour_structure INTEGER NOT NULL DEFAULT 0,
  statut TEXT NOT NULL DEFAULT 'actif' CHECK(statut IN ('actif', 'inactif')),
  cree_le DATETIME DEFAULT CURRENT_TIMESTAMP,
  modifie_le DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS catalogue_pieces (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL UNIQUE,
  categorie TEXT,
  unite TEXT NOT NULL DEFAULT 'piece',
  prix_actuel INTEGER NOT NULL,
  description TEXT,
  statut TEXT NOT NULL DEFAULT 'actif' CHECK(statut IN ('actif', 'inactif')),
  cree_le DATETIME DEFAULT CURRENT_TIMESTAMP,
  modifie_le DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS historique_prix_pieces (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  piece_id INTEGER NOT NULL REFERENCES catalogue_pieces(id) ON DELETE CASCADE,
  prix INTEGER NOT NULL,
  date_effet DATE NOT NULL,
  modifie_par TEXT,
  commentaire TEXT,
  cree_le DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS catalogue_pannes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL UNIQUE,
  cout_standard INTEGER NOT NULL,
  description TEXT,
  statut TEXT NOT NULL DEFAULT 'actif' CHECK(statut IN ('actif', 'inactif')),
  cree_le DATETIME DEFAULT CURRENT_TIMESTAMP,
  modifie_le DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 2. AFFECTATIONS (qui conduit quoi, quand)
-- ============================================================

CREATE TABLE IF NOT EXISTS affectations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  camion_id INTEGER NOT NULL REFERENCES camions(id) ON DELETE CASCADE,
  chauffeur_id INTEGER NOT NULL REFERENCES chauffeurs(id) ON DELETE CASCADE,
  motoboy_id INTEGER REFERENCES motoboys(id) ON DELETE SET NULL,
  date_debut DATE NOT NULL,
  date_fin DATE,
  commentaire TEXT,
  cree_le DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 3. EXPLOITATION (saisies journalières)
-- ============================================================

CREATE TABLE IF NOT EXISTS journees (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date DATE NOT NULL,
  camion_id INTEGER NOT NULL REFERENCES camions(id),
  chauffeur_id INTEGER NOT NULL REFERENCES chauffeurs(id),
  motoboy_id INTEGER REFERENCES motoboys(id),
  capital_remis INTEGER,
  km_debut INTEGER,
  km_fin INTEGER,
  statut TEXT NOT NULL DEFAULT 'en_cours' CHECK(statut IN ('en_cours', 'cloture')),
  cloture_le DATETIME,
  cloture_par TEXT,
  commentaire TEXT,
  cree_le DATETIME DEFAULT CURRENT_TIMESTAMP,
  modifie_le DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(date, camion_id)
);

CREATE TABLE IF NOT EXISTS tours (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  journee_id INTEGER NOT NULL REFERENCES journees(id) ON DELETE CASCADE,
  type_tour_id INTEGER NOT NULL REFERENCES types_tours(id),
  partenaire_id INTEGER REFERENCES partenaires(id),
  nombre INTEGER NOT NULL DEFAULT 1,
  prix_unitaire INTEGER NOT NULL,
  montant_total INTEGER NOT NULL,
  commentaire TEXT,
  cree_le DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS depenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  journee_id INTEGER NOT NULL REFERENCES journees(id) ON DELETE CASCADE,
  categorie TEXT NOT NULL CHECK(categorie IN (
    'achat_sable', 'carburant', 'frais_route',
    'piece', 'entretien', 'lavage', 'vidange',
    'soudure', 'remorquage', 'salaire',
    'main_oeuvre_mecanicien', 'main_oeuvre_electricien', 'autre'
  )),
  piece_id INTEGER REFERENCES catalogue_pieces(id),
  libelle TEXT NOT NULL,
  quantite REAL DEFAULT 1,
  prix_unitaire INTEGER,
  montant INTEGER NOT NULL,
  preleve_sur_recette INTEGER NOT NULL DEFAULT 0,
  commentaire TEXT,
  cree_le DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pannes_journalieres (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  journee_id INTEGER NOT NULL REFERENCES journees(id) ON DELETE CASCADE,
  panne_id INTEGER NOT NULL REFERENCES catalogue_pannes(id),
  cout INTEGER NOT NULL,
  commentaire TEXT,
  cree_le DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS versements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  journee_id INTEGER NOT NULL REFERENCES journees(id) ON DELETE CASCADE,
  recette_brute INTEGER NOT NULL,
  depenses_prelevees INTEGER NOT NULL DEFAULT 0,
  versement_attendu INTEGER NOT NULL,
  versement_recu INTEGER NOT NULL,
  mode_paiement TEXT NOT NULL DEFAULT 'cash' CHECK(mode_paiement IN (
    'cash', 'orange_money', 'mtn_momo', 'virement', 'cheque', 'mixte'
  )),
  commentaire TEXT,
  cree_le DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(journee_id)
);

CREATE TABLE IF NOT EXISTS paiements_partenaires (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  partenaire_id INTEGER NOT NULL REFERENCES partenaires(id),
  date DATE NOT NULL,
  montant INTEGER NOT NULL,
  mode_paiement TEXT NOT NULL DEFAULT 'cash' CHECK(mode_paiement IN (
    'cash', 'orange_money', 'mtn_momo', 'virement', 'cheque', 'mixte'
  )),
  reference TEXT,
  commentaire TEXT,
  cree_le DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 4. SYSTÈME (utilisateurs et audit)
-- ============================================================

CREATE TABLE IF NOT EXISTS utilisateurs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom_utilisateur TEXT NOT NULL UNIQUE,
  mot_de_passe_hash TEXT NOT NULL,
  nom_complet TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('direction', 'saisisseuse')),
  statut TEXT NOT NULL DEFAULT 'actif' CHECK(statut IN ('actif', 'inactif')),
  derniere_connexion DATETIME,
  cree_le DATETIME DEFAULT CURRENT_TIMESTAMP,
  modifie_le DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS journal_actions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  utilisateur TEXT NOT NULL,
  action TEXT NOT NULL,
  table_concernee TEXT,
  enregistrement_id INTEGER,
  details TEXT,
  date_action DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 5. INDEXES (performance)
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_journees_date ON journees(date);
CREATE INDEX IF NOT EXISTS idx_journees_camion ON journees(camion_id);
CREATE INDEX IF NOT EXISTS idx_journees_chauffeur ON journees(chauffeur_id);
CREATE INDEX IF NOT EXISTS idx_tours_journee ON tours(journee_id);
CREATE INDEX IF NOT EXISTS idx_depenses_journee ON depenses(journee_id);
CREATE INDEX IF NOT EXISTS idx_depenses_categorie ON depenses(categorie);
CREATE INDEX IF NOT EXISTS idx_pannes_journee ON pannes_journalieres(journee_id);
CREATE INDEX IF NOT EXISTS idx_affectations_camion ON affectations(camion_id);
CREATE INDEX IF NOT EXISTS idx_affectations_chauffeur ON affectations(chauffeur_id);
CREATE INDEX IF NOT EXISTS idx_affectations_dates ON affectations(date_debut, date_fin);
CREATE INDEX IF NOT EXISTS idx_paiements_partenaire_date ON paiements_partenaires(partenaire_id, date);

-- ============================================================
-- 5. AUTHENTIFICATION ET SESSIONS (v0.8)
-- ============================================================

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  nom_complet TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('direction', 'saisisseuse')),
  statut TEXT NOT NULL DEFAULT 'actif' CHECK(statut IN ('actif', 'inactif')),
  derniere_connexion DATETIME,
  cree_le DATETIME DEFAULT CURRENT_TIMESTAMP,
  modifie_le DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at DATETIME NOT NULL,
  cree_le DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS settings (
  cle TEXT PRIMARY KEY,
  valeur TEXT,
  modifie_le DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS backups_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom_fichier TEXT NOT NULL,
  taille INTEGER NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('auto', 'manuel')),
  cree_le DATETIME DEFAULT CURRENT_TIMESTAMP
);
