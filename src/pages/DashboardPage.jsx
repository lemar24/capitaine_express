import { useEffect, useState, useCallback } from 'react';
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from 'recharts';
import { dashboardApi } from '../api';
import Icon from '../components/Icon';
import Toast from '../components/Toast';
import EmptyState from '../components/EmptyState';

const fmt = (n) => (n || 0).toLocaleString('fr-FR');
const fmtK = (n) => {
  if (!n) return '0';
  if (Math.abs(n) >= 1000000) return (n / 1000000).toFixed(1) + 'M';
  if (Math.abs(n) >= 1000) return Math.round(n / 1000) + 'k';
  return String(Math.round(n));
};

const LIBELLES_CATEGORIES = {
  achat_sable: 'Achat sable',
  carburant: 'Carburant',
  frais_route: 'Frais de route',
  piece: 'Pièces',
  entretien: 'Entretien',
  lavage: 'Lavage',
  vidange: 'Vidange',
  soudure: 'Soudure',
  remorquage: 'Remorquage',
  salaire: 'Salaire',
  main_oeuvre_mecanicien: 'M.O. mécanicien',
  main_oeuvre_electricien: 'M.O. électricien',
  autre: 'Autre',
};

const COULEURS_GRAPHIQUE = ['#1862aa', '#6db5e8', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16', '#a3a3a3', '#06b6d4'];

const PERIODES = [
  { value: 3, label: '3 mois' },
  { value: 6, label: '6 mois' },
  { value: 12, label: '12 mois' },
  { value: 24, label: '24 mois' },
];

export default function DashboardPage() {
  const [nbMois, setNbMois] = useState(12);
  const [data, setData] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [toast, setToast] = useState({ open: false, type: 'success', message: '' });

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const result = await dashboardApi.kpi(nbMois);
      setData(result);
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    } finally {
      setChargement(false);
    }
  }, [nbMois]);

  useEffect(() => { charger(); }, [charger]);

  if (chargement) {
    return (
      <div className="page page-large">
        <header className="page-header">
          <div><h1 className="page-title">Dashboard KPI</h1></div>
        </header>
        <div className="loader">Chargement…</div>
      </div>
    );
  }

  if (!data || (data.totaux.ca === 0 && data.totaux.nb_tours === 0)) {
    return (
      <div className="page page-large">
        <header className="page-header">
          <div>
            <h1 className="page-title">Dashboard KPI</h1>
            <p className="page-subtitle">Analyse transverse de l'activité</p>
          </div>
          <PeriodSelector value={nbMois} onChange={setNbMois} />
        </header>
        <EmptyState
          icon="chart"
          title="Pas encore de données à analyser"
          message="Saisis quelques journées dans la section Journée en cours pour que le dashboard se remplisse de courbes et de comparaisons."
        />
      </div>
    );
  }

  const { totaux, serie_mensuelle, par_camion, par_categorie_depense, par_panne } = data;

  // Préparation des données pour les graphiques
  const dataParCategorie = par_categorie_depense.map((d) => ({
    name: LIBELLES_CATEGORIES[d.categorie] || d.categorie,
    value: d.montant,
  }));

  const dataParCamion = par_camion.filter((c) => c.ca > 0).map((c) => ({
    name: c.numero,
    ca: c.ca,
    benefice: c.benefice,
    depenses: c.depenses + c.pannes,
  }));

  // Calculs additionnels
  const totalCharges = totaux.charges || 1;
  const tauxPannes = data.serie_mensuelle.reduce((s, m) => s + m.pannes, 0);
  const moyenneCAMensuel = Math.round(totaux.ca / nbMois);

  return (
    <div className="page page-large">
      <header className="page-header">
        <div>
          <h1 className="page-title">Dashboard KPI</h1>
          <p className="page-subtitle">
            Analyse transverse sur les {nbMois} derniers mois · {totaux.nb_journees} journée{totaux.nb_journees > 1 ? 's' : ''} saisie{totaux.nb_journees > 1 ? 's' : ''}
          </p>
        </div>
        <PeriodSelector value={nbMois} onChange={setNbMois} />
      </header>

      {/* Ligne KPI principaux */}
      <div className="dashboard-kpi-row">
        <DashboardKpi
          label="Chiffre d'affaires"
          value={fmt(totaux.ca) + ' FCFA'}
          sublabel={`~${fmt(moyenneCAMensuel)} FCFA / mois`}
        />
        <DashboardKpi
          label="Dépenses variables"
          value={fmt(totaux.depenses) + ' FCFA'}
          sublabel={`${Math.round((totaux.depenses / (totaux.ca || 1)) * 100)}% du CA`}
        />
        <DashboardKpi
          label="Dépenses fixes (pannes)"
          value={fmt(totaux.pannes) + ' FCFA'}
          sublabel={`${Math.round((totaux.pannes / (totaux.ca || 1)) * 100)}% du CA`}
        />
        <DashboardKpi
          label="Bénéfice net"
          value={fmt(totaux.benefice) + ' FCFA'}
          sublabel={`Marge ${totaux.marge_pct}%`}
          positive={totaux.benefice >= 0}
        />
        <DashboardKpi
          label="Tours réalisés"
          value={fmt(totaux.nb_tours)}
          sublabel={totaux.nb_journees ? `~${(totaux.nb_tours / totaux.nb_journees).toFixed(1)} / journée` : ''}
        />
      </div>

      {/* Graphique CA et Bénéfice */}
      <div className="dashboard-card">
        <h2 className="dashboard-card-title">Évolution mensuelle CA et bénéfice</h2>
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={serie_mensuelle} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e8e6df" />
            <XAxis dataKey="label" fontSize={12} stroke="#666" />
            <YAxis tickFormatter={fmtK} fontSize={12} stroke="#666" />
            <Tooltip formatter={(value) => fmt(value) + ' FCFA'} labelStyle={{ color: '#222' }} />
            <Legend />
            <Line type="monotone" dataKey="ca" stroke="#1862aa" name="Chiffre d'affaires" strokeWidth={2.5} dot={{ r: 3 }} />
            <Line type="monotone" dataKey="benefice" stroke="#10b981" name="Bénéfice net" strokeWidth={2.5} dot={{ r: 3 }} />
            <Line type="monotone" dataKey="charges" stroke="#ef4444" name="Charges" strokeWidth={2} dot={{ r: 3 }} strokeDasharray="4 4" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Tours par mois */}
      <div className="dashboard-card">
        <h2 className="dashboard-card-title">Nombre de tours par mois</h2>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={serie_mensuelle} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e8e6df" />
            <XAxis dataKey="label" fontSize={12} stroke="#666" />
            <YAxis fontSize={12} stroke="#666" />
            <Tooltip />
            <Bar dataKey="nb_tours" name="Tours" fill="#1862aa" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="dashboard-two-col">
        {/* Répartition dépenses */}
        <div className="dashboard-card">
          <h2 className="dashboard-card-title">Répartition des dépenses</h2>
          {dataParCategorie.length === 0 ? (
            <p className="muted" style={{ textAlign: 'center', padding: 40 }}>Aucune dépense sur la période</p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={dataParCategorie}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  innerRadius={45}
                  paddingAngle={2}
                  label={({ name, percent }) => percent > 0.05 ? `${name} ${(percent * 100).toFixed(0)}%` : ''}
                  labelLine={false}
                >
                  {dataParCategorie.map((_, idx) => (
                    <Cell key={idx} fill={COULEURS_GRAPHIQUE[idx % COULEURS_GRAPHIQUE.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => fmt(value) + ' FCFA'} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Top camions */}
        <div className="dashboard-card">
          <h2 className="dashboard-card-title">Performance par camion</h2>
          {dataParCamion.length === 0 ? (
            <p className="muted" style={{ textAlign: 'center', padding: 40 }}>Aucun camion actif</p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={dataParCamion} margin={{ top: 10, right: 20, left: 0, bottom: 0 }} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e8e6df" />
                <XAxis type="number" tickFormatter={fmtK} fontSize={12} stroke="#666" />
                <YAxis dataKey="name" type="category" fontSize={12} stroke="#666" width={60} />
                <Tooltip formatter={(value) => fmt(value) + ' FCFA'} />
                <Legend />
                <Bar dataKey="ca" fill="#1862aa" name="CA" radius={[0, 4, 4, 0]} />
                <Bar dataKey="benefice" fill="#10b981" name="Bénéfice" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Tableau du top pannes (uniquement si des pannes) */}
      {par_panne.length > 0 && (
        <div className="dashboard-card">
          <h2 className="dashboard-card-title">Top pannes par coût total</h2>
          <table className="rapport-table rapport-table-compact">
            <thead>
              <tr>
                <th>Type de panne</th>
                <th className="num">Occurrences</th>
                <th className="num">Coût total (FCFA)</th>
                <th className="num">Coût moyen</th>
              </tr>
            </thead>
            <tbody>
              {par_panne.map((p, idx) => (
                <tr key={idx}>
                  <td>{p.nom || '—'}</td>
                  <td className="num">{p.nb}</td>
                  <td className="num">{fmt(p.cout)}</td>
                  <td className="num">{fmt(Math.round(p.cout / p.nb))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Synthèse compacte */}
      <div className="dashboard-card dashboard-synthese">
        <h2 className="dashboard-card-title">À retenir</h2>
        <div className="dashboard-synthese-grid">
          {par_camion.length > 0 && par_camion[0].ca > 0 && (
            <div className="dashboard-fait">
              <Icon name="truck" size={16} />
              <div>
                <strong>Meilleur camion</strong>
                <div>{par_camion[0].numero} avec {fmt(par_camion[0].ca)} FCFA de CA</div>
              </div>
            </div>
          )}
          {par_categorie_depense.length > 0 && (
            <div className="dashboard-fait">
              <Icon name="money" size={16} />
              <div>
                <strong>Plus grosse dépense</strong>
                <div>
                  {LIBELLES_CATEGORIES[par_categorie_depense[0].categorie] || par_categorie_depense[0].categorie} :{' '}
                  {fmt(par_categorie_depense[0].montant)} FCFA ({Math.round((par_categorie_depense[0].montant / totalCharges) * 100)}% des charges)
                </div>
              </div>
            </div>
          )}
          {tauxPannes > 0 && (
            <div className="dashboard-fait">
              <Icon name="alert" size={16} />
              <div>
                <strong>Coût total pannes</strong>
                <div>{fmt(tauxPannes)} FCFA ({Math.round((tauxPannes / totalCharges) * 100)}% des charges)</div>
              </div>
            </div>
          )}
          <div className="dashboard-fait">
            <Icon name="chart" size={16} />
            <div>
              <strong>Marge moyenne</strong>
              <div>{totaux.marge_pct}% sur la période</div>
            </div>
          </div>
        </div>
      </div>

      <Toast open={toast.open} type={toast.type} message={toast.message} onClose={() => setToast({ ...toast, open: false })} />
    </div>
  );
}

function PeriodSelector({ value, onChange }) {
  return (
    <div className="period-selector">
      {PERIODES.map((p) => (
        <button
          key={p.value}
          className={`period-btn ${value === p.value ? 'is-active' : ''}`}
          onClick={() => onChange(p.value)}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

function DashboardKpi({ label, value, sublabel, positive }) {
  return (
    <div className="dashboard-kpi">
      <div className="dashboard-kpi-label">{label}</div>
      <div className={`dashboard-kpi-value ${positive === true ? 'positif' : positive === false ? 'negatif' : ''}`}>
        {value}
      </div>
      {sublabel && <div className="dashboard-kpi-sublabel">{sublabel}</div>}
    </div>
  );
}
