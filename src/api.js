// ============================================================
// CAPITAINE EXPRESS - Client API
// ============================================================

const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  if (!res.ok) {
    let error;
    try {
      error = await res.json();
    } catch {
      // Reponse non-JSON : typiquement un 404 HTML (route absente) ou une erreur serveur
      if (res.status === 404) {
        error = { error: "Cette fonction n'existe pas sur le serveur. Le serveur n'a probablement pas été mis à jour ou redémarré. Fermez complètement l'application (la fenêtre noire), recopiez TOUS les fichiers de la nouvelle version (surtout le dossier server), relancez « Mettre a jour... » puis « Demarrer... »." };
      } else {
        error = { error: `Réponse inattendue du serveur (code ${res.status}). Essayez de relancer l'application.` };
      }
    }
    const err = new Error(error.error || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }

  return res.status === 204 ? null : res.json();
}

function makeCrudApi(base) {
  return {
    list: (params = '') => request(`${base}${params}`),
    get: (id) => request(`${base}/${id}`),
    create: (data) => request(base, { method: 'POST', body: data }),
    update: (id, data) => request(`${base}/${id}`, { method: 'PUT', body: data }),
    retire: (id) => request(`${base}/${id}`, { method: 'DELETE' }),
  };
}

// ---------- Référentiels ----------
export const camionsApi = makeCrudApi('/camions');
export const chauffeursApi = makeCrudApi('/chauffeurs');
export const motoboysApi = makeCrudApi('/motoboys');

export const affectationsApi = {
  ...makeCrudApi('/affectations'),
  cloturer: (id) => request(`/affectations/${id}/cloturer`, { method: 'POST' }),
};

export const piecesApi = makeCrudApi('/catalogue/pieces');
export const pannesApi = makeCrudApi('/catalogue/pannes');
export const partenairesApi = makeCrudApi('/partenaires');
export const typesToursApi = makeCrudApi('/types-tours');

// ---------- Saisie journalière ----------
export const journeesApi = {
  byDate: (date) => request(`/journees/by-date?date=${date}`),
  byMonth: (year, month) => request(`/journees/by-month?year=${year}&month=${month}`),
  detail: (id) => request(`/journees/${id}/detail`),
  create: (data) => request('/journees', { method: 'POST', body: data }),
  update: (id, data) => request(`/journees/${id}`, { method: 'PUT', body: data }),
  cloturer: (id, par = 'direction') =>
    request(`/journees/${id}/cloturer`, { method: 'POST', body: { par } }),
  rouvrir: (id) => request(`/journees/${id}/rouvrir`, { method: 'POST' }),
  supprimer: (id) => request(`/journees/${id}`, { method: 'DELETE' }),
};

export const rapportsApi = {
  mensuel: (year, month) => request(`/rapports/mensuel?year=${year}&month=${month}`),
  annuel: (year) => request(`/rapports/annuel?year=${year}`),
};

export const dashboardApi = {
  kpi: (nbMois = 12) => request(`/dashboard/kpi?mois=${nbMois}`),
};

export const kilometrageApi = {
  liste: (camionId) => request(`/releves-km?camion_id=${camionId}`),
  preparer: (camionId, date) => request(`/releves-km/preparer?camion_id=${camionId}&date=${date}`),
  creer: (data) => request('/releves-km', { method: 'POST', body: data }),
  modifier: (id, data) => request(`/releves-km/${id}`, { method: 'PUT', body: data }),
  supprimer: (id) => request(`/releves-km/${id}`, { method: 'DELETE' }),
};

export const settingsApi = {
  metier: () => request('/settings/metier'),
  updateMetier: (data) => request('/settings/metier', { method: 'PUT', body: data }),
};

export const importApi = {
  importerMensuel: (lignes) => request('/import/historique-mensuel', { method: 'POST', body: { lignes } }),
  effacerImports: () => request('/import/historique-mensuel', { method: 'DELETE' }),
};

export const pneusApi = {
  historique: (camionId) => request(`/pneus/historique?camion_id=${camionId}`),
  enregistrerChangement: (data) => request('/pneus/changements', { method: 'POST', body: data }),
  supprimerChangement: (id) => request(`/pneus/changements/${id}`, { method: 'DELETE' }),
};

export const settingsMetierApi = {
  get: () => request('/settings/metier'),
  update: (data) => request('/settings/metier', { method: 'PUT', body: data }),
};

export const usersApi = {
  list: () => request('/users'),
  create: (data) => request('/users', { method: 'POST', body: data }),
  update: (id, data) => request(`/users/${id}`, { method: 'PUT', body: data }),
  supprimer: (id) => request(`/users/${id}`, { method: 'DELETE' }),
};

export const stockApi = {
  articles: () => request('/stock/articles'),
  creerArticle: (data) => request('/stock/articles', { method: 'POST', body: data }),
  modifierArticle: (id, data) => request(`/stock/articles/${id}`, { method: 'PUT', body: data }),
  supprimerArticle: (id) => request(`/stock/articles/${id}`, { method: 'DELETE' }),
  achat: (data) => request('/stock/achat', { method: 'POST', body: data }),
  sortie: (data) => request('/stock/sortie', { method: 'POST', body: data }),
  mouvements: (articleId) => request(`/stock/mouvements${articleId ? `?article_id=${articleId}` : ''}`),
  supprimerMouvement: (id) => request(`/stock/mouvements/${id}`, { method: 'DELETE' }),
  resume: () => request('/stock/resume'),
};

export const categoriesDepensesApi = {
  list: () => request('/categories-depenses'),
  creer: (data) => request('/categories-depenses', { method: 'POST', body: data }),
  modifier: (id, data) => request(`/categories-depenses/${id}`, { method: 'PUT', body: data }),
  supprimer: (id) => request(`/categories-depenses/${id}`, { method: 'DELETE' }),
};

export const adminApi = {
  reset: (mode, confirmation) => request('/admin/reset', { method: 'POST', body: { mode, confirmation } }),
};

// ---------- Authentification (v0.8) ----------
export const authApi = {
  me: () => request('/auth/me'),
  login: (username, password) => request('/auth/login', { method: 'POST', body: { username, password } }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  changePassword: (ancien, nouveau) => request('/auth/change-password', { method: 'POST', body: { ancien, nouveau } }),
};

// ---------- Sauvegardes (v0.8) ----------
export const backupsApi = {
  list: () => request('/backups'),
  creer: () => request('/backups', { method: 'POST' }),
  download: (nom) => `/api/backups/download/${encodeURIComponent(nom)}`,
  supprimer: (nom) => request(`/backups/${encodeURIComponent(nom)}`, { method: 'DELETE' }),
  updateSettings: (data) => request('/backups/settings', { method: 'PUT', body: data }),
};

export const toursApi = {
  create: (data) => request('/tours', { method: 'POST', body: data }),
  update: (id, data) => request(`/tours/${id}`, { method: 'PUT', body: data }),
  supprimer: (id) => request(`/tours/${id}`, { method: 'DELETE' }),
};

export const depensesApi = {
  create: (data) => request('/depenses', { method: 'POST', body: data }),
  update: (id, data) => request(`/depenses/${id}`, { method: 'PUT', body: data }),
  supprimer: (id) => request(`/depenses/${id}`, { method: 'DELETE' }),
};

export const pannesJourApi = {
  create: (data) => request('/pannes-journalieres', { method: 'POST', body: data }),
  update: (id, data) => request(`/pannes-journalieres/${id}`, { method: 'PUT', body: data }),
  supprimer: (id) => request(`/pannes-journalieres/${id}`, { method: 'DELETE' }),
};

export const versementsApi = {
  upsert: (data) => request('/versements', { method: 'POST', body: data }),
  supprimer: (journeeId) => request(`/versements/${journeeId}`, { method: 'DELETE' }),
  filtre: (camionId, debut, fin) => request(`/versements/filtre?${camionId ? `camion_id=${camionId}&` : ''}debut=${debut}&fin=${fin}`),
};

// ---------- Stats et health ----------
export const statsApi = {
  summary: () => request('/stats/summary'),
};

export const healthApi = {
  check: () => request('/health'),
};
