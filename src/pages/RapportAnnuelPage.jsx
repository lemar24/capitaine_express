import { useEffect, useState, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { rapportsApi } from '../api';
import Icon from '../components/Icon';
import Toast from '../components/Toast';
import EmptyState from '../components/EmptyState';

const MOIS_NOMS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const MOIS_COURT = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];

const fmt = (n) => (Math.round(n || 0)).toLocaleString('fr-FR');

export default function RapportAnnuelPage() {
  const aujourdhui = new Date();
  const [annee, setAnnee] = useState(aujourdhui.getFullYear());
  const [rapport, setRapport] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [toast, setToast] = useState({ open: false, type: 'success', message: '' });

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const r = await rapportsApi.annuel(annee);
      setRapport(r);
    } catch (e) {
      setRapport(null);
      const msg = e?.message || 'Erreur inconnue';
      setToast({ open: true, type: 'error', message: `Erreur chargement rapport annuel : ${msg}` });
    } finally {
      setChargement(false);
    }
  }, [annee]);

  useEffect(() => { charger(); }, [charger]);

  function exporterExcel() {
    if (!rapport) return;
    try {
      const wb = XLSX.utils.book_new();

      // Feuille 1 : Mois par mois
      const moisRows = [
        ['Mois', "Chiffre d'affaires", 'Dépenses variables', 'Dépenses fixes (pannes)', 'Bénéfice net', 'Tours', 'Journées'],
      ];
      rapport.mois.forEach((m) => {
        moisRows.push([
          MOIS_NOMS[m.mois - 1],
          m.ca,
          m.depenses_variables,
          m.depenses_fixes,
          m.benefice,
          m.nb_tours,
          m.nb_journees,
        ]);
      });
      const t = rapport.totaux;
      moisRows.push(['TOTAL', t.ca, t.depenses_variables, t.depenses_fixes, t.benefice, t.nb_tours, t.nb_journees]);
      const ws1 = XLSX.utils.aoa_to_sheet(moisRows);
      ws1['!cols'] = [{ wch: 14 }, { wch: 18 }, { wch: 18 }, { wch: 22 }, { wch: 16 }, { wch: 10 }, { wch: 10 }];
      XLSX.utils.book_append_sheet(wb, ws1, `Année ${rapport.annee}`);

      // Feuille 2 : Par camion
      const camRows = [
        ['Camion', 'Tours', "Chiffre d'affaires", 'Dépenses variables', 'Dépenses fixes (pannes)', 'Bénéfice net', 'Journées'],
      ];
      rapport.par_camion.forEach((c) => {
        camRows.push([
          c.camion.numero,
          c.totaux.nb_tours,
          c.totaux.ca,
          c.totaux.depenses_variables,
          c.totaux.depenses_fixes,
          c.totaux.benefice,
          c.totaux.nb_journees,
        ]);
      });
      const ws2 = XLSX.utils.aoa_to_sheet(camRows);
      ws2['!cols'] = [{ wch: 10 }, { wch: 10 }, { wch: 18 }, { wch: 18 }, { wch: 22 }, { wch: 16 }, { wch: 10 }];
      XLSX.utils.book_append_sheet(wb, ws2, 'Par camion');

      XLSX.writeFile(wb, `rapport-annuel-${rapport.annee}.xlsx`);
      setToast({ open: true, type: 'success', message: 'Export Excel généré' });
    } catch (err) {
      setToast({ open: true, type: 'error', message: err.message });
    }
  }

  const evolutionMois = rapport ? rapport.mois : [];
  const maxCa = evolutionMois.length ? Math.max(...evolutionMois.map((m) => m.ca || 0), 1) : 1;
  const maxBenefice = evolutionMois.length ? Math.max(...evolutionMois.map((m) => Math.abs(m.benefice || 0)), 1) : 1;
  const variationCA = rapport && rapport.annee_precedente && rapport.annee_precedente.ca > 0
    ? Math.round(((rapport.totaux.ca - rapport.annee_precedente.ca) / rapport.annee_precedente.ca) * 100)
    : null;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="page-title">Rapport annuel</h1>
          <p className="page-subtitle">Synthèse des 12 mois pour la direction</p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button className="btn" onClick={() => setAnnee(annee - 1)}>
            <Icon name="chevronLeft" size={14} />
            {annee - 1}
          </button>
          <strong style={{ fontSize: 18 }}>{annee}</strong>
          <button className="btn" onClick={() => setAnnee(annee + 1)} disabled={annee >= aujourdhui.getFullYear()}>
            {annee + 1}
            <Icon name="chevronRight" size={14} />
          </button>
          <button className="btn btn-primary" onClick={exporterExcel} disabled={!rapport}>
            <Icon name="download" size={14} />
            Exporter Excel
          </button>
        </div>
      </header>

      {chargement && <div className="loader">Chargement…</div>}

      {!chargement && rapport && (
        <>
          {rapport.totaux.nb_journees === 0 && (
            <div className="detail-section-note" style={{ marginBottom: 16 }}>
              <Icon name="alert" size={14} />
              {' '}Aucune journée enregistrée pour {rapport.annee}. Les chiffres ci-dessous sont à zéro.
            </div>
          )}
          {/* KPIs annuels */}
          <div className="kpi-row">
            <div className="kpi-card">
              <div className="kpi-label">Chiffre d'affaires</div>
              <div className="kpi-value">{fmt(rapport.totaux.ca)} FCFA</div>
              {variationCA != null && (
                <div className={`kpi-hint ${variationCA >= 0 ? 'positif' : 'negatif'}`}>
                  {variationCA >= 0 ? '+' : ''}{variationCA}% vs {annee - 1}
                </div>
              )}
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Dépenses variables</div>
              <div className="kpi-value">{fmt(rapport.totaux.depenses_variables)} FCFA</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Dépenses fixes (pannes)</div>
              <div className="kpi-value">{fmt(rapport.totaux.depenses_fixes)} FCFA</div>
            </div>
            <div className="kpi-card kpi-success">
              <div className="kpi-label">Bénéfice net</div>
              <div className="kpi-value">{fmt(rapport.totaux.benefice)} FCFA</div>
              <div className="kpi-hint">{rapport.totaux.nb_tours} tours · {rapport.totaux.nb_journees} journées</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Kilométrage moyen</div>
              <div className="kpi-value">{fmt(rapport.totaux.km_moyen || 0)} km</div>
              <div className="kpi-hint">{rapport.totaux.km_total ? `Total ${fmt(rapport.totaux.km_total)} km` : ''}</div>
            </div>
          </div>

          {/* Évolution mois par mois */}
          <section className="card" style={{ marginTop: 20 }}>
            <h2 className="rapport-section-titre">
              <Icon name="chart" size={18} />
              Évolution mensuelle
            </h2>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mois</th>
                    <th className="num">CA</th>
                    <th className="num">Dép. var.</th>
                    <th className="num">Dép. fixes</th>
                    <th className="num">Bénéfice</th>
                    <th className="num">Tours</th>
                  </tr>
                </thead>
                <tbody>
                  {rapport.mois.map((m) => (
                    <tr key={m.mois} className={m.nb_journees === 0 ? 'muted' : ''}>
                      <td>{MOIS_NOMS[m.mois - 1]}</td>
                      <td className="num">{fmt(m.ca)}</td>
                      <td className="num">{fmt(m.depenses_variables)}</td>
                      <td className="num">{fmt(m.depenses_fixes)}</td>
                      <td className={`num ${m.benefice >= 0 ? 'rapport-benefice positif' : 'rapport-benefice negatif'}`}>
                        {fmt(m.benefice)}
                      </td>
                      <td className="num">{m.nb_tours}</td>
                    </tr>
                  ))}
                  <tr className="rapport-total">
                    <td>TOTAL {rapport.annee}</td>
                    <td className="num">{fmt(rapport.totaux.ca)}</td>
                    <td className="num">{fmt(rapport.totaux.depenses_variables)}</td>
                    <td className="num">{fmt(rapport.totaux.depenses_fixes)}</td>
                    <td className={`num rapport-benefice ${rapport.totaux.benefice >= 0 ? 'positif' : 'negatif'}`}>
                      {fmt(rapport.totaux.benefice)}
                    </td>
                    <td className="num">{rapport.totaux.nb_tours}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Graphique barres simple */}
            <div style={{ marginTop: 20 }}>
              <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>Chiffre d'affaires mensuel</div>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 120, padding: '0 4px' }}>
                {rapport.mois.map((m) => {
                  const h = (m.ca / maxCa) * 100;
                  return (
                    <div key={m.mois} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <div
                        style={{
                          width: '100%',
                          height: `${h}%`,
                          background: 'var(--primary)',
                          borderRadius: '3px 3px 0 0',
                          minHeight: m.ca > 0 ? 2 : 0,
                          transition: 'height 0.3s',
                        }}
                        title={`${MOIS_NOMS[m.mois - 1]} : ${fmt(m.ca)} FCFA`}
                      />
                      <div style={{ fontSize: 10, marginTop: 4, color: 'var(--muted)' }}>{MOIS_COURT[m.mois - 1]}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{ marginTop: 20 }}>
              <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>Bénéfice net mensuel</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, height: 120, padding: '0 4px', position: 'relative' }}>
                <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', borderTop: '1px dashed var(--border)' }} />
                {rapport.mois.map((m) => {
                  const h = (Math.abs(m.benefice) / maxBenefice) * 50;
                  const positif = m.benefice >= 0;
                  return (
                    <div key={m.mois} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'center' }}>
                      <div style={{ width: '100%', height: '50%', display: 'flex', alignItems: 'flex-end' }}>
                        {positif && (
                          <div
                            style={{
                              width: '100%',
                              height: `${h * 2}%`,
                              background: 'var(--success)',
                              borderRadius: '3px 3px 0 0',
                              minHeight: m.benefice > 0 ? 2 : 0,
                            }}
                            title={`${MOIS_NOMS[m.mois - 1]} : ${fmt(m.benefice)} FCFA`}
                          />
                        )}
                      </div>
                      <div style={{ width: '100%', height: '50%', display: 'flex', alignItems: 'flex-start' }}>
                        {!positif && (
                          <div
                            style={{
                              width: '100%',
                              height: `${h * 2}%`,
                              background: 'var(--danger)',
                              borderRadius: '0 0 3px 3px',
                              minHeight: m.benefice < 0 ? 2 : 0,
                            }}
                            title={`${MOIS_NOMS[m.mois - 1]} : ${fmt(m.benefice)} FCFA`}
                          />
                        )}
                      </div>
                      <div style={{ fontSize: 10, marginTop: 4, color: 'var(--muted)', position: 'absolute', bottom: -16 }}>
                        {MOIS_COURT[m.mois - 1]}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Par camion */}
          <section className="card" style={{ marginTop: 20 }}>
            <h2 className="rapport-section-titre">
              <Icon name="truck" size={18} />
              Par camion sur l'année
            </h2>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Camion</th>
                    <th className="num">Journées</th>
                    <th className="num">Tours</th>
                    <th className="num">CA</th>
                    <th className="num">Dép. var.</th>
                    <th className="num">Dép. fixes</th>
                    <th className="num">Bénéfice</th>
                  </tr>
                </thead>
                <tbody>
                  {rapport.par_camion.map((c) => (
                    <tr key={c.camion.id}>
                      <td><strong>{c.camion.numero}</strong>{c.camion.immatriculation && <span className="muted"> · {c.camion.immatriculation}</span>}</td>
                      <td className="num">{c.totaux.nb_journees}</td>
                      <td className="num">{c.totaux.nb_tours}</td>
                      <td className="num">{fmt(c.totaux.ca)}</td>
                      <td className="num">{fmt(c.totaux.depenses_variables)}</td>
                      <td className="num">{fmt(c.totaux.depenses_fixes)}</td>
                      <td className={`num rapport-benefice ${c.totaux.benefice >= 0 ? 'positif' : 'negatif'}`}>
                        {fmt(c.totaux.benefice)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Kilométrage par camion sur l'année (v0.25) */}
          {rapport.par_camion.some((c) => (c.totaux.km_parcourus || 0) > 0) && (
            <section className="card" style={{ marginTop: 20 }}>
              <h2 className="rapport-section-titre">
                <Icon name="chart" size={18} />
                Kilométrage et coûts par km
              </h2>
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Camion</th>
                      <th className="num">Km parcourus</th>
                      <th className="num">Km / tour</th>
                      <th className="num">Dép. var. / km</th>
                      <th className="num">Dép. fixes / km</th>
                      <th className="num">Bénéfice / km</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rapport.par_camion.filter((c) => (c.totaux.km_parcourus || 0) > 0).map((c) => (
                      <tr key={c.camion.id}>
                        <td><strong>{c.camion.numero}</strong></td>
                        <td className="num">{fmt(c.totaux.km_parcourus)} km</td>
                        <td className="num">{c.totaux.km_par_tour ? fmt(c.totaux.km_par_tour) + ' km' : '—'}</td>
                        <td className="num">{fmt(c.totaux.depenses_var_par_km)} FCFA</td>
                        <td className="num">{fmt(c.totaux.depenses_fix_par_km)} FCFA</td>
                        <td className={`num rapport-benefice ${c.totaux.benefice_par_km < 0 ? 'negatif' : 'positif'}`}>
                          {fmt(c.totaux.benefice_par_km)} FCFA
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="muted" style={{ fontSize: 13, marginTop: 10 }}>
                Les ratios « par km » permettent de comparer la rentabilité réelle de chaque camion, indépendamment du nombre de jours ou de tours.
              </p>
            </section>
          )}
        </>
      )}

      {!chargement && !rapport && (
        <div className="card" style={{ padding: 32, textAlign: 'center' }}>
          <Icon name="alert" size={20} />
          <p style={{ marginTop: 8 }}>Impossible de charger le rapport. Réessaie ou contacte le support.</p>
        </div>
      )}

      <Toast open={toast.open} type={toast.type} message={toast.message} onClose={() => setToast({ ...toast, open: false })} />
    </div>
  );
}
