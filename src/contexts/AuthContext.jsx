import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);

  const verifierSession = useCallback(async () => {
    setChargement(true);
    try {
      const r = await authApi.me();
      setUser(r.user);
    } catch (e) {
      setUser(null);
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => { verifierSession(); }, [verifierSession]);

  async function login(username, password) {
    setErreur(null);
    try {
      const r = await authApi.login(username, password);
      setUser(r.user);
      return r.user;
    } catch (e) {
      setErreur(e.message);
      throw e;
    }
  }

  async function logout() {
    try {
      await authApi.logout();
    } catch {}
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, chargement, erreur, login, logout, refresh: verifierSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit etre utilise dans un AuthProvider');
  return ctx;
}

// Pages TOUJOURS reservees direction (jamais accessibles via modules_autorises)
const PAGES_TOUJOURS_DIRECTION = new Set([
  'parametres', 'import', 'users',
]);

// Pages accessibles par defaut a la saisisseuse si modules_autorises n'est PAS defini
// (compatibilite avec les comptes existants avant v0.24)
const PAGES_SAISISSEUSE_DEFAUT = new Set([
  'accueil', 'camions', 'chauffeurs', 'motoboys', 'affectations',
  'partenaires', 'types-tours', 'pannes',
  'journee', 'kilometrage', 'mois', 'pneus',
]);

// Liste complete des modules controlables (utilise dans le formulaire user)
export const TOUS_MODULES = [
  { id: 'accueil', label: 'Accueil' },
  { id: 'journee', label: 'Saisie journalière' },
  { id: 'kilometrage', label: 'Kilométrage' },
  { id: 'mois', label: 'Vue par mois' },
  { id: 'rapport-mensuel', label: 'Rapport mensuel' },
  { id: 'rapport-annuel', label: 'Rapport annuel' },
  { id: 'dashboard', label: 'Tableau de bord' },
  { id: 'camions', label: 'Camions' },
  { id: 'chauffeurs', label: 'Chauffeurs' },
  { id: 'motoboys', label: 'Motoboys' },
  { id: 'affectations', label: 'Affectations' },
  { id: 'partenaires', label: 'Partenaires' },
  { id: 'types-tours', label: 'Types de tours' },
  { id: 'pannes', label: 'Catalogue des pannes' },
  { id: 'pneus', label: 'Pneus' },
  { id: 'stock', label: 'Stock' },
  { id: 'categories-depenses', label: 'Catégories de dépenses' },
  { id: 'versements-camion', label: 'Versements (filtres)' },
];

export function canAccess(user, pageId) {
  if (!user) return false;
  if (user.role === 'direction') return true;
  // Pages reservees direction quoi qu'il arrive
  if (PAGES_TOUJOURS_DIRECTION.has(pageId)) return false;
  // Si l'utilisateur a une liste explicite de modules, on s'y tient
  if (user.modules_autorises && Array.isArray(user.modules_autorises) && user.modules_autorises.length > 0) {
    return user.modules_autorises.includes(pageId);
  }
  // Sinon : ancien comportement (defaut saisisseuse)
  return PAGES_SAISISSEUSE_DEFAUT.has(pageId);
}
