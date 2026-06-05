import { useAuth, canAccess } from '../contexts/AuthContext';
import Icon from './Icon';

const NAV_GROUPS = [
  {
    label: 'Tableau de bord',
    items: [{ id: 'accueil', label: 'Accueil', icon: 'home' }],
  },
  {
    label: 'Saisie quotidienne',
    items: [
      { id: 'journee', label: 'Journée en cours', icon: 'calendar' },
      { id: 'kilometrage', label: 'Kilométrage', icon: 'truck' },
      { id: 'mois', label: 'Vue mensuelle', icon: 'list' },
    ],
  },
  {
    label: 'Équipages et flotte',
    items: [
      { id: 'camions', label: 'Camions', icon: 'truck' },
      { id: 'chauffeurs', label: 'Chauffeurs', icon: 'user' },
      { id: 'motoboys', label: 'Motoboys', icon: 'motoboy' },
      { id: 'affectations', label: 'Affectations', icon: 'users' },
      { id: 'pneus', label: 'Suivi des pneus', icon: 'settings' },
    ],
  },
  {
    label: 'Référentiels',
    items: [
      { id: 'stock', label: 'Stock & pièces', icon: 'box' },
      { id: 'categories-depenses', label: 'Catégories de dépenses', icon: 'tag' },
      { id: 'pannes', label: 'Catalogue pannes', icon: 'alert' },
      { id: 'partenaires', label: 'Partenaires', icon: 'building' },
      { id: 'types-tours', label: 'Types de tours', icon: 'tag' },
    ],
  },
  {
    label: 'Analyse',
    items: [
      { id: 'rapport-mensuel', label: 'Rapport mensuel', icon: 'list' },
      { id: 'rapport-annuel', label: 'Rapport annuel', icon: 'list' },
      { id: 'versements-camion', label: 'Versements par camion', icon: 'money' },
      { id: 'dashboard', label: 'Dashboard KPI', icon: 'chart' },
    ],
  },
  {
    label: 'Système',
    items: [
      { id: 'import', label: 'Import historique', icon: 'list' },
      { id: 'parametres', label: 'Paramètres', icon: 'settings' },
    ],
  },
];

export default function Sidebar({ current, onChange }) {
  const { user, logout } = useAuth();

  // Filtre les items selon le rôle (les items inaccessibles n'apparaissent pas)
  const groupesFiltres = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((item) => canAccess(user, item.id)),
  })).filter((g) => g.items.length > 0);

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="sidebar-logo">CE</div>
        <div>
          <div className="sidebar-name">Capitaine Express</div>
          <div className="sidebar-version">v0.27.1.1</div>
        </div>
      </div>

      <nav className="sidebar-nav">
        {groupesFiltres.map((group) => (
          <div key={group.label} className="sidebar-group">
            <div className="sidebar-group-label">{group.label}</div>
            {group.items.map((item) => (
              <button
                key={item.id}
                className={`sidebar-item ${current === item.id ? 'is-active' : ''}`}
                onClick={() => onChange(item.id)}
              >
                <Icon name={item.icon} size={17} />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-user">
          <div className="sidebar-avatar">{user?.nom_complet?.[0] || '?'}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="sidebar-user-name">{user?.nom_complet}</div>
            <div className="sidebar-user-role">{user?.role === 'direction' ? 'accès complet' : 'saisie quotidienne'}</div>
          </div>
          <button className="btn-icon" onClick={logout} title="Se déconnecter">
            <Icon name="alert" size={14} />
          </button>
        </div>
      </div>
    </aside>
  );
}
