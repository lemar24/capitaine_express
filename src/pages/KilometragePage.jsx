import { useEffect, useState, useCallback } from 'react';
import { camionsApi, kilometrageApi } from '../api';
import Icon from '../components/Icon';
import Toast from '../components/Toast';
import Modal from '../components/Modal';
import EmptyState from '../components/EmptyState';

const fmt = (n) => (n == null ? '—' : Math.round(n).toLocaleString('fr-FR'));
const aujourdhuiISO = () => new Date().toISOString().slice(0, 10);

function formatDate(d) {
  if (!d) return '—';
  const [y, m, j] = d.split('-');
  return `${j}/${m}/${y}`;
}

function BadgeEtat({ etat }) {
  if (etat === 'surplus') return <span className="badge" style={{ background: '#fdecea', color: '#c62828' }}>Surplus</span>;
  if (etat === 'deficit') return <span className="badge badge-encours">Déficit</span>;
  if (etat === 'equilibre') return <span className="badge badge-actif">Équilibre</span>;
  return <span className="badge">—</span>;
}

export default function KilometragePage() {
  const [camions, setCamions] = useState([]);
  const [camionId, setCamionId] = useState(null);
  const [data, setData] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [toast, setToast] = useState({ open: false, type: 'success', message: '' });

  // Formulaire nouveau relevé
  const [modalOuvert, setModalOuvert] = useState(false);
  const [prep, setPrep] = useState(null);
  const [form, setForm] = useState({ date_releve: aujourdhuiISO(), km_compteur: '', nombre_tours: '', commentaire: '' });
  const [editId, setEditId] = useState(null);

  useEffect(() => {
    camionsApi.list().then((c) => {
      setCamions(c);
      if (c.length && camionId == null) setCamionId(c[0].id);
    }).catch((e) => setToast({ open: true, type: 'error', message: e.message }));
  }, []); // eslint-disable-line

  const charger = useCallback(async () => {
    if (!camionId) return;
    setChargement(true);
    try {
      const d = await kilometrageApi.liste(camionId);
      setData(d);
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    } finally {
      setChargement(false);
    }
  }, [camionId]);

  useEffect(() => { charger(); }, [charger]);

  async function ouvrirNouveau() {
    setEditId(null);
    const date = aujourdhuiISO();
    try {
      const p = await kilometrageApi.preparer(camionId, date);
      setPrep(p);
      setForm({ date_releve: date, km_compteur: '', nombre_tours: String(p.nombre_tours_auto || 0), commentaire: '' });
      setModalOuvert(true);
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    }
  }

  async function rafraichirPrep(date) {
    try {
      const p = await kilometrageApi.preparer(camionId, date);
      setPrep(p);
      setForm((f) => ({ ...f, date_releve: date, nombre_tours: String(p.nombre_tours_auto || 0) }));
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    }
  }

  function ouvrirEdition(r) {
    setEditId(r.id);
    setPrep({ km_precedent: r.km_precedent, date_precedente: null, nombre_tours_auto: r.nombre_tours_auto, distance_attendue_auto: r.distance_attendue_auto });
    setForm({
      date_releve: r.date_releve,
      km_compteur: String(r.km_compteur),
      nombre_tours: String(r.nombre_tours ?? ''),
      commentaire: r.commentaire || '',
    });
    setModalOuvert(true);
  }

  async function enregistrer() {
    if (!form.km_compteur) {
      setToast({ open: true, type: 'error', message: 'Saisir le compteur actuel' });
      return;
    }
    try {
      if (editId) {
        await kilometrageApi.modifier(editId, {
          km_compteur: parseInt(form.km_compteur, 10),
          nombre_tours: form.nombre_tours === '' ? null : parseInt(form.nombre_tours, 10),
          commentaire: form.commentaire,
        });
        setToast({ open: true, type: 'success', message: 'Relevé modifié' });
      } else {
        await kilometrageApi.creer({
          camion_id: camionId,
          date_releve: form.date_releve,
          km_compteur: parseInt(form.km_compteur, 10),
          nombre_tours: form.nombre_tours === '' ? null : parseInt(form.nombre_tours, 10),
          commentaire: form.commentaire,
        });
        setToast({ open: true, type: 'success', message: 'Relevé enregistré' });
      }
      setModalOuvert(false);
      charger();
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    }
  }

  async function supprimer(id) {
    if (!window.confirm('Supprimer ce relevé ?')) return;
    try {
      await kilometrageApi.supprimer(id);
      setToast({ open: true, type: 'success', message: 'Relevé supprimé' });
      charger();
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    }
  }

  // Aperçu en direct dans le formulaire
  const kmCompteurNum = parseInt(form.km_compteur, 10);
  const kmPrec = prep?.km_precedent ?? 0;
  const distanceParcourue = !isNaN(kmCompteurNum) ? kmCompteurNum - kmPrec : null;
  const nbToursNum = form.nombre_tours === '' ? 0 : parseInt(form.nombre_tours, 10);
  const distanceAttendue = prep && prep.nombre_tours_auto > 0
    ? Math.round((prep.distance_attendue_auto || 0) * nbToursNum / prep.nombre_tours_auto)
    : Math.round(nbToursNum * 160);
  const ecart = distanceParcourue != null ? distanceParcourue - distanceAttendue : null;
  const compteurInvalide = !isNaN(kmCompteurNum) && kmCompteurNum < kmPrec;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="page-title">Kilométrage</h1>
          <p className="page-subtitle">Relevés de compteur par camion (à saisir quand vous voulez, une ou deux fois par mois)</p>
        </div>
        <button className="btn btn-primary" onClick={ouvrirNouveau} disabled={!camionId}>
          <Icon name="plus" size={16} />
          Nouveau relevé
        </button>
      </header>

      {/* Sélecteur de camion */}
      <div className="card" style={{ marginBottom: 16 }}>
        <label className="login-field" style={{ maxWidth: 360 }}>
          <span>Camion</span>
          <select className="select-natif" value={camionId || ''} onChange={(e) => setCamionId(parseInt(e.target.value, 10))}>
            {camions.map((c) => (
              <option key={c.id} value={c.id}>{c.numero}{c.immatriculation ? ` · ${c.immatriculation}` : ''}</option>
            ))}
          </select>
        </label>
        {data?.camion && (
          <div className="muted" style={{ marginTop: 10, fontSize: 14 }}>
            Compteur de départ : <strong>{fmt(data.camion.km_initial)} km</strong>
            {'  ·  '}Compteur actuel : <strong>{fmt(data.camion.km_actuel)} km</strong>
          </div>
        )}
      </div>

      {chargement && <div className="loader">Chargement…</div>}

      {!chargement && data && (
        data.releves.length === 0 ? (
          <EmptyState message="Aucun relevé pour ce camion. Cliquez sur « Nouveau relevé » pour démarrer." />
        ) : (
          <div className="card">
            <h2 style={{ fontSize: 16, margin: '0 0 12px' }}>Historique des relevés</h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th className="num">Compteur précédent</th>
                    <th className="num">Compteur actuel</th>
                    <th className="num">Distance parcourue</th>
                    <th className="num">Nombre de tours</th>
                    <th className="num">Distance attendue</th>
                    <th className="num">Écart</th>
                    <th>État</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {data.releves.map((r) => (
                    <tr key={r.id}>
                      <td>{formatDate(r.date_releve)}</td>
                      <td className="num">{fmt(r.km_precedent)} km</td>
                      <td className="num"><strong>{fmt(r.km_compteur)} km</strong></td>
                      <td className="num">{fmt(r.distance_parcourue)} km</td>
                      <td className="num">
                        {r.nombre_tours}
                        {r.nombre_tours !== r.nombre_tours_auto && (
                          <span className="muted" style={{ fontSize: 11 }}> (auto : {r.nombre_tours_auto})</span>
                        )}
                      </td>
                      <td className="num">{fmt(r.distance_attendue)} km</td>
                      <td className={`num ${(r.ecart || 0) > 0 ? 'rapport-benefice negatif' : ((r.ecart || 0) < 0 ? 'muted' : '')}`}>
                        {(r.ecart || 0) > 0 ? '+' : ''}{fmt(r.ecart)} km
                      </td>
                      <td><BadgeEtat etat={r.etat} /></td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button className="btn btn-sm" onClick={() => ouvrirEdition(r)}>Modifier</button>
                          <button className="btn btn-sm btn-danger" onClick={() => supprimer(r.id)}>Suppr.</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>
              Surplus (rouge) = le camion a roulé plus que prévu pour ses tours (détours, trajets non déclarés à surveiller). Déficit = a roulé moins que prévu.
            </p>
          </div>
        )
      )}

      {/* Modale nouveau / édition relevé */}
      <Modal
        open={modalOuvert}
        onClose={() => setModalOuvert(false)}
        title={editId ? 'Modifier le relevé' : 'Nouveau relevé de compteur'}
        footer={
          <>
            <button className="btn" onClick={() => setModalOuvert(false)}>Annuler</button>
            <button className="btn btn-primary" onClick={enregistrer} disabled={compteurInvalide}>
              {editId ? 'Enregistrer' : 'Ajouter le relevé'}
            </button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {!editId && (
            <label className="login-field">
              <span>Date du relevé</span>
              <input
                type="date"
                className="input-natif"
                value={form.date_releve}
                max={aujourdhuiISO()}
                onChange={(e) => rafraichirPrep(e.target.value)}
              />
            </label>
          )}

          <div className="callout callout-info" style={{ margin: 0 }}>
            <Icon name="info" size={16} />
            <div>
              Compteur précédent : <strong>{fmt(kmPrec)} km</strong>
              {prep?.date_precedente && <span className="muted"> (relevé du {formatDate(prep.date_precedente)})</span>}
            </div>
          </div>

          <label className="login-field">
            <span>Compteur actuel (km)</span>
            <input
              type="number"
              className="input-natif"
              value={form.km_compteur}
              onChange={(e) => setForm({ ...form, km_compteur: e.target.value })}
              placeholder="Ex : 16600"
            />
          </label>
          {compteurInvalide && (
            <div className="callout callout-danger" style={{ margin: 0 }}>
              <Icon name="alert" size={16} />
              <div>Le compteur ({fmt(kmCompteurNum)}) est inférieur au précédent ({fmt(kmPrec)}). Un compteur ne peut pas reculer.</div>
            </div>
          )}

          <label className="login-field">
            <span>Nombre de tours sur la période {!editId && <span className="muted">(rempli automatiquement, modifiable)</span>}</span>
            <input
              type="number"
              className="input-natif"
              value={form.nombre_tours}
              onChange={(e) => setForm({ ...form, nombre_tours: e.target.value })}
            />
          </label>

          {/* Aperçu calcul */}
          <div className="calc-chain" style={{ background: 'var(--bg-elevated)', padding: 12, borderRadius: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Distance parcourue</span>
              <strong>{distanceParcourue != null ? fmt(distanceParcourue) + ' km' : '—'}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Distance attendue (tours × référence par type)</span>
              <strong>{fmt(distanceAttendue)} km</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
              <span>Écart</span>
              <strong style={{ color: ecart == null ? 'inherit' : (ecart > 0 ? 'var(--danger)' : (ecart < 0 ? 'var(--warning)' : 'var(--success)')) }}>
                {ecart != null ? ((ecart > 0 ? '+' : '') + fmt(ecart) + ' km') : '—'}
                {ecart != null && ecart > 0 ? ' (surplus)' : (ecart != null && ecart < 0 ? ' (déficit)' : (ecart === 0 ? ' (équilibre)' : ''))}
              </strong>
            </div>
          </div>

          <label className="login-field">
            <span>Commentaire (facultatif)</span>
            <input
              type="text"
              className="input-natif"
              value={form.commentaire}
              onChange={(e) => setForm({ ...form, commentaire: e.target.value })}
            />
          </label>
        </div>
      </Modal>

      <Toast open={toast.open} type={toast.type} message={toast.message} onClose={() => setToast({ ...toast, open: false })} />
    </div>
  );
}
