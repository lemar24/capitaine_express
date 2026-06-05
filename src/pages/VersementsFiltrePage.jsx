import { useEffect, useState, useCallback } from 'react';
import { versementsApi, camionsApi } from '../api';
import { Field, Select } from '../components/Form';
import Toast from '../components/Toast';
import Icon from '../components/Icon';

const fmt = (n) => (n == null ? '0' : Math.round(n).toLocaleString('fr-FR'));
const formatDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
};
function ilYaNJours(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}
const aujourdhui = () => new Date().toISOString().slice(0, 10);

export default function VersementsFiltrePage() {
  const [camions, setCamions] = useState([]);
  const [camionId, setCamionId] = useState('');
  const [debut, setDebut] = useState(ilYaNJours(3));
  const [fin, setFin] = useState(aujourdhui());
  const [resultat, setResultat] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [toast, setToast] = useState({ open: false, type: 'success', message: '' });

  useEffect(() => {
    camionsApi.list().then((c) => setCamions(c.filter((x) => x.statut !== 'retire'))).catch(() => {});
  }, []);

  const rechercher = useCallback(async () => {
    if (!debut || !fin) { setToast({ open: true, type: 'error', message: 'Choisis les dates' }); return; }
    setChargement(true);
    try {
      const r = await versementsApi.filtre(camionId || null, debut, fin);
      setResultat(r);
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    } finally {
      setChargement(false);
    }
  }, [camionId, debut, fin]);

  useEffect(() => { rechercher(); }, []); // recherche initiale

  function raccourci(jours) {
    setDebut(ilYaNJours(jours));
    setFin(aujourdhui());
  }

  return (
    <div className="page page-large">
      <header className="page-header">
        <div>
          <h1 className="page-title">Versements par camion</h1>
          <p className="page-subtitle">Filtre l'argent versé par camion sur une période.</p>
        </div>
      </header>

      <div className="card">
        <div className="form-row">
          <Field label="Camion">
            <Select
              value={camionId}
              onChange={setCamionId}
              options={camions.map((c) => ({ value: c.id, label: c.numero }))}
              placeholder="Tous les camions"
            />
          </Field>
          <Field label="Du">
            <input type="date" className="select-natif" value={debut} onChange={(e) => setDebut(e.target.value)} />
          </Field>
          <Field label="Au">
            <input type="date" className="select-natif" value={fin} onChange={(e) => setFin(e.target.value)} />
          </Field>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button className="btn btn-sm" onClick={() => raccourci(1)}>2 derniers jours</button>
          <button className="btn btn-sm" onClick={() => raccourci(2)}>3 derniers jours</button>
          <button className="btn btn-sm" onClick={() => raccourci(6)}>7 derniers jours</button>
          <button className="btn btn-sm" onClick={() => raccourci(29)}>30 derniers jours</button>
          <button className="btn btn-primary" onClick={rechercher} style={{ marginLeft: 'auto' }}>
            <Icon name="search" size={14} /> Rechercher
          </button>
        </div>
      </div>

      {chargement ? (
        <div className="loader">Recherche…</div>
      ) : resultat && (
        <>
          <div className="kpi-row">
            <div className="kpi-card">
              <div className="kpi-label">Total versé (reçu)</div>
              <div className="kpi-value">{fmt(resultat.totaux.versement_recu)} FCFA</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Total attendu</div>
              <div className="kpi-value">{fmt(resultat.totaux.versement_attendu)} FCFA</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Écart cumulé</div>
              <div className={`kpi-value ${resultat.totaux.ecart < 0 ? 'rapport-benefice negatif' : ''}`}>
                {resultat.totaux.ecart >= 0 ? '+' : ''}{fmt(resultat.totaux.ecart)} FCFA
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Journées</div>
              <div className="kpi-value">{resultat.totaux.nb}</div>
            </div>
          </div>

          <div className="card">
            {resultat.lignes.length === 0 ? (
              <div className="detail-section-empty">Aucun versement sur cette période.</div>
            ) : (
              <table className="rapport-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Camion</th>
                    <th>Conducteur du jour</th>
                    <th>Titulaire (compte du versement)</th>
                    <th className="num">Reçu</th>
                    <th className="num">Attendu</th>
                    <th className="num">Écart</th>
                  </tr>
                </thead>
                <tbody>
                  {resultat.lignes.map((l) => {
                    const memePerso = l.chauffeur_nom && l.titulaire_nom && l.chauffeur_nom === l.titulaire_nom;
                    return (
                      <tr key={l.journee_id}>
                        <td>{formatDate(l.date)}</td>
                        <td><strong>{l.camion_numero}</strong></td>
                        <td className="muted">{l.chauffeur_nom || '—'}</td>
                        <td>
                          <strong>{l.titulaire_nom || <span className="muted">(aucun)</span>}</strong>
                          {!memePerso && l.titulaire_nom && (
                            <span className="muted" style={{ fontSize: 11, display: 'block' }}>
                              (mercenaire au volant ce jour)
                            </span>
                          )}
                        </td>
                        <td className="num">{l.versement_recu != null ? fmt(l.versement_recu) + ' FCFA' : '—'}</td>
                        <td className="num">{l.versement_attendu != null ? fmt(l.versement_attendu) + ' FCFA' : '—'}</td>
                        <td className={`num ${l.ecart < 0 ? 'rapport-benefice negatif' : ''}`}>
                          {l.ecart >= 0 ? '+' : ''}{fmt(l.ecart)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Agrégation par titulaire (v0.24) */}
          {resultat.par_titulaire && resultat.par_titulaire.length > 0 && (
            <div className="card" style={{ marginTop: 20 }}>
              <h2 style={{ fontSize: 16, margin: '0 0 12px' }}>
                <Icon name="user" size={16} />
                {' '}Totaux par titulaire
              </h2>
              <p className="muted" style={{ fontSize: 12, marginBottom: 12 }}>
                Les versements sont attribués au chauffeur titulaire du camion, même quand le mercenaire conduisait ce jour-là.
              </p>
              <table className="rapport-table">
                <thead>
                  <tr>
                    <th>Titulaire</th>
                    <th className="num">Journées</th>
                    <th className="num">Reçu</th>
                    <th className="num">Attendu</th>
                    <th className="num">Écart</th>
                  </tr>
                </thead>
                <tbody>
                  {resultat.par_titulaire.map((t, i) => (
                    <tr key={t.titulaire_id || i}>
                      <td><strong>{t.titulaire_nom}</strong></td>
                      <td className="num">{t.nb_journees}</td>
                      <td className="num">{fmt(t.versement_recu)} FCFA</td>
                      <td className="num">{fmt(t.versement_attendu)} FCFA</td>
                      <td className={`num ${t.ecart < 0 ? 'rapport-benefice negatif' : ''}`}>
                        {t.ecart >= 0 ? '+' : ''}{fmt(t.ecart)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <Toast open={toast.open} type={toast.type} message={toast.message} onClose={() => setToast({ ...toast, open: false })} />
    </div>
  );
}
