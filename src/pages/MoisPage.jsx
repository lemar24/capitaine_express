import { useEffect, useState, useCallback } from 'react';
import { journeesApi, camionsApi } from '../api';
import Icon from '../components/Icon';
import Toast from '../components/Toast';
import EmptyState from '../components/EmptyState';

const fmt = (n) => (n || 0).toLocaleString('fr-FR');
const fmtK = (n) => {
  if (!n) return '—';
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
  if (n >= 1000) return Math.round(n / 1000) + 'k';
  return fmt(n);
};

const MOIS_NOMS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

export default function MoisPage({ onOuvrirDetail }) {
  const now = new Date();
  const [annee, setAnnee] = useState(now.getFullYear());
  const [mois, setMois] = useState(now.getMonth() + 1);
  const [data, setData] = useState(null);
  const [camions, setCamions] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [toast, setToast] = useState({ open: false, type: 'success', message: '' });

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const [resultat, c] = await Promise.all([
        journeesApi.byMonth(annee, mois),
        camionsApi.list(),
      ]);
      setData(resultat);
      setCamions(c);
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    } finally {
      setChargement(false);
    }
  }, [annee, mois]);

  useEffect(() => { charger(); }, [charger]);

  function moisPrec() {
    if (mois === 1) {
      setMois(12);
      setAnnee(annee - 1);
    } else {
      setMois(mois - 1);
    }
  }

  function moisSuiv() {
    if (mois === 12) {
      setMois(1);
      setAnnee(annee + 1);
    } else {
      setMois(mois + 1);
    }
  }

  const nbJours = new Date(annee, mois, 0).getDate();
  const jours = Array.from({ length: nbJours }, (_, i) => i + 1);

  const matrice = {};
  if (data?.journees) {
    data.journees.forEach((j) => {
      const jour = parseInt(j.date.slice(8, 10), 10);
      if (!matrice[jour]) matrice[jour] = {};
      matrice[jour][j.camion_id] = j;
    });
  }

  const totauxParCamion = {};
  camions.forEach((c) => {
    totauxParCamion[c.id] = { nb_journees: 0, nb_tours: 0, recette: 0, versement: 0 };
  });
  data?.journees?.forEach((j) => {
    if (totauxParCamion[j.camion_id]) {
      totauxParCamion[j.camion_id].nb_journees += 1;
      totauxParCamion[j.camion_id].nb_tours += j.nb_tours || 0;
      totauxParCamion[j.camion_id].recette += j.recette || 0;
      totauxParCamion[j.camion_id].versement += j.versement_recu || 0;
    }
  });

  const totauxParJour = {};
  jours.forEach((j) => {
    totauxParJour[j] = { nb_tours: 0, recette: 0, versement: 0 };
  });
  data?.journees?.forEach((j) => {
    const jour = parseInt(j.date.slice(8, 10), 10);
    totauxParJour[jour].nb_tours += j.nb_tours || 0;
    totauxParJour[jour].recette += j.recette || 0;
    totauxParJour[jour].versement += j.versement_recu || 0;
  });

  const totalMois = data?.journees?.reduce((acc, j) => ({
    nb_tours: acc.nb_tours + (j.nb_tours || 0),
    recette: acc.recette + (j.recette || 0),
    versement: acc.versement + (j.versement_recu || 0),
  }), { nb_tours: 0, recette: 0, versement: 0 }) || { nb_tours: 0, recette: 0, versement: 0 };

  const camionsActifs = camions.filter((c) => c.statut !== 'retire');

  function formatJourSemaine(jour) {
    const d = new Date(annee, mois - 1, jour);
    const jours = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
    return jours[d.getDay()];
  }

  function isWeekend(jour) {
    const d = new Date(annee, mois - 1, jour);
    return d.getDay() === 0 || d.getDay() === 6;
  }

  return (
    <div className="page page-large">
      <header className="page-header">
        <div>
          <h1 className="page-title">Vue mensuelle</h1>
          <p className="page-subtitle">
            {chargement ? 'Chargement…' :
              data?.journees?.length === 0
                ? 'Aucune journée saisie ce mois'
                : `${data?.journees?.length || 0} journées · ${totalMois.nb_tours} tours · ${fmt(totalMois.recette)} FCFA de recette`}
          </p>
        </div>
      </header>

      <div className="date-nav">
        <button className="btn" onClick={moisPrec}>
          <Icon name="chevronRight" size={16} className="flip-horizontal" />
          Mois précédent
        </button>
        <div className="date-display">
          <span className="date-label">{MOIS_NOMS[mois - 1]} {annee}</span>
        </div>
        <button className="btn" onClick={moisSuiv}>
          Mois suivant
          <Icon name="chevronRight" size={16} />
        </button>
        <button className="btn btn-link" onClick={() => { setAnnee(now.getFullYear()); setMois(now.getMonth() + 1); }}>
          Ce mois
        </button>
      </div>

      {chargement ? (
        <div className="loader">Chargement…</div>
      ) : camionsActifs.length === 0 ? (
        <EmptyState
          icon="truck"
          title="Aucun camion à afficher"
          message="Ajoute des camions et commence à saisir des journées pour voir la vue mensuelle se remplir."
        />
      ) : (
        <div className="mois-tableau-wrap">
          <table className="mois-tableau">
            <thead>
              <tr>
                <th className="mois-jour-col">Jour</th>
                {camionsActifs.map((c) => (
                  <th key={c.id} className="mois-camion-col">{c.numero}</th>
                ))}
                <th className="mois-total-col">Total</th>
              </tr>
            </thead>
            <tbody>
              {jours.map((jour) => (
                <tr key={jour} className={isWeekend(jour) ? 'is-weekend' : ''}>
                  <td className="mois-jour">
                    <span className="mois-jour-num">{String(jour).padStart(2, '0')}</span>
                    <span className="mois-jour-sem">{formatJourSemaine(jour)}</span>
                  </td>
                  {camionsActifs.map((c) => {
                    const journee = matrice[jour]?.[c.id];
                    if (!journee) return <td key={c.id} className="mois-vide">—</td>;
                    const dateStr = `${annee}-${String(mois).padStart(2, '0')}-${String(jour).padStart(2, '0')}`;
                    return (
                      <td
                        key={c.id}
                        className={`mois-cellule row-clickable ${journee.statut === 'cloture' ? 'is-cloture' : 'is-encours'}`}
                        onClick={() => onOuvrirDetail({ camion_id: c.id, date: dateStr })}
                        title={`${journee.nb_tours} tours · ${fmt(journee.recette)} FCFA${journee.versement_recu ? ` · vers. ${fmt(journee.versement_recu)}` : ''}`}
                      >
                        <div className="mois-cellule-tours">{journee.nb_tours || 0} t.</div>
                        <div className="mois-cellule-recette">{fmtK(journee.recette)}</div>
                      </td>
                    );
                  })}
                  <td className="mois-total">
                    <div className="mois-cellule-tours">{totauxParJour[jour].nb_tours} t.</div>
                    <div className="mois-cellule-recette">{fmtK(totauxParJour[jour].recette)}</div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="mois-total-row">
                <td>Mois</td>
                {camionsActifs.map((c) => {
                  const t = totauxParCamion[c.id];
                  return (
                    <td key={c.id}>
                      <div className="mois-cellule-tours">{t.nb_tours} t.</div>
                      <div className="mois-cellule-recette">{fmtK(t.recette)}</div>
                    </td>
                  );
                })}
                <td>
                  <div className="mois-cellule-tours">{totalMois.nb_tours} t.</div>
                  <div className="mois-cellule-recette">{fmtK(totalMois.recette)}</div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      <Toast open={toast.open} type={toast.type} message={toast.message} onClose={() => setToast({ ...toast, open: false })} />
    </div>
  );
}
