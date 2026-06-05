-- ============================================================
-- CAPITAINE EXPRESS - Données initiales (modifiables ensuite)
-- ============================================================

-- Catalogue pannes (les 9 pannes connues + d'autres fréquentes vues dans les rapports)
INSERT OR IGNORE INTO catalogue_pannes (nom, cout_standard, description) VALUES
  ('Bougeons', 0, 'Bougies d''allumage / gougeons'),
  ('Ajente', 0, 'Jante de roue'),
  ('Tambour', 0, 'Tambour de frein'),
  ('Filtre à huile', 0, 'Filtre à huile moteur'),
  ('Filtre à gazoil', 0, 'Filtre à gazoil / décanteur'),
  ('Détenteur', 0, 'Détenteur'),
  ('Filtre à air', 0, 'Filtre à air moteur'),
  ('Tendeur', 0, 'Tendeur de courroie'),
  ('Arrêt d''huile', 0, 'Arrêt d''huile / joint');

-- Catalogue pièces (les plus fréquentes vues dans les rapports 2025-2026)
-- Prix à mettre à jour par la direction
INSERT OR IGNORE INTO catalogue_pieces (nom, categorie, unite, prix_actuel) VALUES
  ('Gougeon', 'mecanique', 'piece', 2000),
  ('Jante / Gente', 'mecanique', 'piece', 80000),
  ('Pneu', 'mecanique', 'piece', 410000),
  ('Garniture', 'mecanique', 'piece', 40000),
  ('Tambour', 'mecanique', 'piece', 75000),
  ('Filtre à huile', 'fluide', 'piece', 0),
  ('Filtre à gazoil', 'fluide', 'piece', 0),
  ('Filtre à air', 'fluide', 'piece', 0),
  ('Décanteur', 'fluide', 'piece', 10000),
  ('Huile vidange', 'fluide', 'litre', 0),
  ('Huile de pont', 'fluide', 'litre', 0),
  ('Liquide de refroidissement', 'fluide', 'litre', 10000),
  ('Tampon de lame', 'mecanique', 'piece', 35000),
  ('Courroie', 'mecanique', 'piece', 10000),
  ('Batterie', 'electrique', 'piece', 150000),
  ('Alternateur', 'electrique', 'piece', 0),
  ('Câble alternateur', 'electrique', 'piece', 20000),
  ('Câble accélérateur', 'mecanique', 'piece', 10000),
  ('Relais veilleuse', 'electrique', 'piece', 5000),
  ('Ampoule / feu de gabari', 'electrique', 'piece', 5000),
  ('Acide batterie', 'electrique', 'litre', 20000),
  ('Boulon', 'consommable', 'piece', 2000),
  ('Clé à roue', 'outil', 'piece', 10000),
  ('Rétroviseur', 'carrosserie', 'piece', 90000),
  ('Joue', 'carrosserie', 'piece', 85000),
  ('Pompe à cabine', 'mecanique', 'piece', 40000),
  ('Poignée portière', 'carrosserie', 'piece', 15000),
  ('Colle', 'consommable', 'piece', 5000),
  ('Tuyau de collage', 'consommable', 'piece', 15000),
  ('Boîte à pharmacie', 'consommable', 'piece', 10000),
  ('Tige', 'mecanique', 'piece', 10000),
  ('Rivet', 'consommable', 'piece', 0),
  ('Chapeau de lame', 'mecanique', 'piece', 20000),
  ('Roulement', 'mecanique', 'piece', 20000),
  ('Turbulex', 'mecanique', 'piece', 5000),
  ('Poumon', 'mecanique', 'piece', 25000),
  ('Tendeur', 'mecanique', 'piece', 10000);

-- Types de tours (basés sur les rapports existants)
INSERT OR IGNORE INTO types_tours (nom, description, prix_vente_defaut, est_pour_structure) VALUES
  ('Tour normal sable', 'Tour standard de vente de sable en ville', 330000, 0),
  ('Tour BEAC sable', 'Tour pour BEAC - sable', 0, 1),
  ('Tour BEAC sable carrière', 'Tour pour BEAC - sable carrière', 0, 1),
  ('Tour BEAC gravier', 'Tour pour BEAC - gravier', 320000, 1),
  ('Tour H A O', 'Tour pour H A O', 340000, 1),
  ('Tour partenaire ACC sable', 'Tour pour partenaire ACC - sable', 480000, 1),
  ('Tour partenaire ACC gravier', 'Tour pour partenaire ACC - gravier', 585000, 1),
  ('Tour RAZEL', 'Tour pour RAZEL', 0, 1);

-- Partenaires connus
INSERT OR IGNORE INTO partenaires (nom, type_relation) VALUES
  ('BEAC', 'institution'),
  ('RAZEL', 'entreprise'),
  ('ACC', 'partenaire'),
  ('H A O', 'partenaire'),
  ('CICAM', 'fournisseur');
