import { useEffect, useState } from 'react';
import { statsApi, healthApi } from '../api';
import Icon from '../components/Icon';

export default function AccueilPage({ onNavigate }) {
  const [stats, setStats] = useState(null);
  const [health, setHealth] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    healthApi.check().then(setHealth).catch((e) => setError(e.message));
    statsApi.summary().then(setStats).catch((e) => setError(e.message));
  }, []);

  const stat = (key) => stats?.[key] ?? '—';
  const isEmpty = stats && stats.camions_actifs === 0 && stats.chauffeurs_actifs === 0;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="page-title">Tableau de bord</h1>
          <p className="page-subtitle">Vue d'ensemble de la plateforme</p>
        </div>
        {health && (
          <div className="status-pill status-ok">
            <span className="dot" />
            API connectée
          </div>
        )}
        {error && (
          <div className="status-pill status-error">
            <span className="dot" />
            {error}
          </div>
        )}
      </header>

      {isEmpty && (
        <div className="callout callout-info">
          <Icon name="alert" size={20} />
          <div>
            <strong>Démarrage</strong>
            <p>
              La base est prête mais vide. Commence par ajouter tes camions et tes chauffeurs
              pour pouvoir saisir la première journée.
            </p>
          </div>
        </div>
      )}

      <section className="stats-grid">
        <StatCard
          icon="truck"
          label="Camions actifs"
          value={stat('camions_actifs')}
          accent="blue"
          onClick={() => onNavigate('camions')}
        />
        <StatCard
          icon="user"
          label="Chauffeurs"
          value={stat('chauffeurs_actifs')}
          accent="teal"
          onClick={() => onNavigate('chauffeurs')}
        />
        <StatCard
          icon="motoboy"
          label="Motoboys"
          value={stat('motoboys_actifs')}
          accent="amber"
          onClick={() => onNavigate('motoboys')}
        />
        <StatCard
          icon="users"
          label="Affectations actives"
          value={stat('affectations_actives')}
          onClick={() => onNavigate('affectations')}
        />
        <StatCard
          icon="wrench"
          label="Pièces au catalogue"
          value={stat('pieces_catalogue')}
          onClick={() => onNavigate('pieces')}
        />
        <StatCard
          icon="alert"
          label="Types de pannes"
          value={stat('pannes_catalogue')}
          onClick={() => onNavigate('pannes')}
        />
        <StatCard
          icon="tag"
          label="Types de tours"
          value={stat('types_tours')}
          onClick={() => onNavigate('types-tours')}
        />
        <StatCard
          icon="building"
          label="Partenaires"
          value={stat('partenaires')}
          onClick={() => onNavigate('partenaires')}
        />
      </section>

      <section className="card">
        <h2>Prochaines étapes</h2>
        <ol className="steps">
          <li>
            <strong>Ajouter tes 6 camions</strong> avec leurs immatriculations et capacités —
            section <em>Camions</em>
          </li>
          <li>
            <strong>Ajouter tes chauffeurs</strong> (titulaires et mercenaires) avec téléphones
            et salaires — section <em>Chauffeurs</em>
          </li>
          <li>
            <strong>Ajouter les motoboys</strong> et les rattacher à leurs chauffeurs — section <em>Motoboys</em>
          </li>
          <li>
            <strong>Créer les affectations</strong> chauffeur–camion–motoboy avec leurs périodes — section <em>Affectations</em>
          </li>
          <li>
            <strong>Vérifier les catalogues</strong> de pièces, pannes, partenaires et types de tours — sections <em>Référentiels</em>
          </li>
          <li>
            <strong>Commencer la saisie journalière</strong> (section à venir)
          </li>
        </ol>
      </section>
    </div>
  );
}

function StatCard({ icon, label, value, hint, accent, onClick }) {
  const Component = onClick ? 'button' : 'div';
  return (
    <Component
      className={`stat-card ${accent ? `accent-${accent}` : ''} ${onClick ? 'is-clickable' : ''}`}
      onClick={onClick}
    >
      <div className="stat-icon">
        <Icon name={icon} size={20} />
      </div>
      <div className="stat-content">
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
        {hint && <div className="stat-hint">{hint}</div>}
      </div>
    </Component>
  );
}
