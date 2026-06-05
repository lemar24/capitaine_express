import { useEffect, useState, useCallback } from 'react';
import { pneusApi, camionsApi } from '../api';
import Icon from '../components/Icon';
import Toast from '../components/Toast';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import { Field, Select, NumberInput, Textarea } from '../components/Form';

const aujourdhui = () => new Date().toISOString().slice(0, 10);

const fmt = (n) => (n || 0).toLocaleString('fr-FR');

// Les 10 positions d'un camion, avec libellés lisibles
const POSITIONS = {
  AVG: 'Avant gauche',
  AVD: 'Avant droit',
  MGE: 'Milieu gauche extérieur',
  MGI: 'Milieu gauche intérieur',
  MDE: 'Milieu droit extérieur',
  MDI: 'Milieu droit intérieur',
  ARGE: 'Arrière gauche extérieur',
  ARGI: 'Arrière gauche intérieur',
  ARDE: 'Arrière droit extérieur',
  ARDI: 'Arrière droit intérieur',
};

function formatDate(iso) {
  if (!iso) return null;
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

function joursDepuis(iso) {
  if (!iso) return null;
  const d = new Date(iso + 'T00:00:00');
  const diff = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
  return diff;
}

export default function PneusPage() {
  const [camions, setCamions] = useState([]);
  const [camionId, setCamionId] = useState(null);
  const [historique, setHistorique] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [toast, setToast] = useState({ open: false, type: 'success', message: '' });
  const [modal, setModal] = useState({ open: false });
  const [form, setForm] = useState({ type_piece: 'pneu', position: '', date_changement: aujourdhui(), cout: null, marque: '', raison: '', km_au_changement: null, commentaire: '' });
  const [enCours, setEnCours] = useState(false);
  const [vue, setVue] = useState('pneu'); // 'pneu' ou 'jante' pour le schema

  useEffect(() => {
    camionsApi.list()
      .then((c) => {
        const actifs = c.filter((x) => x.statut !== 'retire');
        setCamions(actifs);
        if (actifs.length > 0) setCamionId(actifs[0].id);
      })
      .catch((e) => setToast({ open: true, type: 'error', message: e.message }))
      .finally(() => setChargement(false));
  }, []);

  const chargerHistorique = useCallback(async () => {
    if (!camionId) return;
    try {
      const h = await pneusApi.historique(camionId);
      setHistorique(h);
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    }
  }, [camionId]);

  useEffect(() => { chargerHistorique(); }, [chargerHistorique]);

  function ouvrirModal(typePiece = 'pneu') {
    setForm({ type_piece: typePiece, position: '', date_changement: aujourdhui(), cout: null, marque: '', raison: '', km_au_changement: null, commentaire: '' });
    setModal({ open: true });
  }

  async function enregistrerChangement(e) {
    e?.preventDefault();
    if (!form.position) { setToast({ open: true, type: 'error', message: 'Choisir une position' }); return; }
    if (!form.date_changement) { setToast({ open: true, type: 'error', message: 'Choisir une date' }); return; }
    setEnCours(true);
    try {
      await pneusApi.enregistrerChangement({ camion_id: Number(camionId), ...form });
      setToast({ open: true, type: 'success', message: 'Changement enregistré' });
      setModal({ open: false });
      chargerHistorique();
    } catch (err) {
      setToast({ open: true, type: 'error', message: err.message });
    } finally {
      setEnCours(false);
    }
  }

  async function supprimerChangement(c) {
    if (c.source !== 'direct') {
      setToast({ open: true, type: 'error', message: 'Ce changement vient d\'une panne journalière. Supprime-le depuis la journée concernée.' });
      return;
    }
    if (!confirm('Supprimer ce changement de pneu ?')) return;
    try {
      await pneusApi.supprimerChangement(c.id);
      setToast({ open: true, type: 'success', message: 'Supprimé' });
      chargerHistorique();
    } catch (err) {
      setToast({ open: true, type: 'error', message: err.message });
    }
  }

  const camion = camions.find((c) => c.id === Number(camionId));
  const dernierParPosition = historique?.dernier_par_position || {};
  const dernierJanteParPosition = historique?.dernier_jante_par_position || {};
  const changements = historique?.changements || [];

  // Selon la vue, on prend le dernier pneu ou la derniere jante
  const sourceVue = vue === 'jante' ? dernierJanteParPosition : dernierParPosition;

  function couleurPosition(pos) {
    const dernier = sourceVue[pos];
    if (!dernier) return 'pneu-inconnu';
    const jours = joursDepuis(dernier.date_changement);
    if (jours == null) return 'pneu-inconnu';
    if (jours < 90) return 'pneu-recent';
    if (jours < 270) return 'pneu-moyen';
    return 'pneu-ancien';
  }

  function Roue({ pos }) {
    const dernier = sourceVue[pos];
    const jours = dernier ? joursDepuis(dernier.date_changement) : null;
    return (
      <div className={`pneu-roue ${couleurPosition(pos)}`} title={POSITIONS[pos]}>
        <div className="pneu-roue-code">{pos}</div>
        {dernier ? (
          <div className="pneu-roue-info">
            <div className="pneu-roue-date">{formatDate(dernier.date_changement)}</div>
            <div className="pneu-roue-jours">il y a {jours} j</div>
          </div>
        ) : (
          <div className="pneu-roue-info pneu-roue-vide">jamais changé{vue === 'jante' ? 'e' : ''}</div>
        )}
      </div>
    );
  }

  return (
    <div className="page page-large">
      <header className="page-header">
        <div>
          <h1 className="page-title">Suivi des pneus</h1>
          <p className="page-subtitle">
            Position et date de dernier changement de chaque pneu, par camion.
          </p>
        </div>
      </header>

      {chargement ? (
        <div className="loader">Chargement…</div>
      ) : camions.length === 0 ? (
        <EmptyState
          icon="truck"
          title="Aucun camion"
          message="Ajoute des camions pour suivre leurs pneus."
        />
      ) : (
        <>
          {/* Sélecteur de camion */}
          <div className="pneu-camion-selector">
            {camions.map((c) => (
              <button
                key={c.id}
                className={`pneu-camion-btn ${Number(camionId) === c.id ? 'is-active' : ''}`}
                onClick={() => setCamionId(c.id)}
              >
                <Icon name="truck" size={16} />
                {c.numero}
              </button>
            ))}
          </div>

          {/* Bascule Pneus / Jantes */}
          <div className="pneu-vue-toggle">
            <button className={`pneu-vue-btn ${vue === 'pneu' ? 'is-active' : ''}`} onClick={() => setVue('pneu')}>
              Pneus
            </button>
            <button className={`pneu-vue-btn ${vue === 'jante' ? 'is-active' : ''}`} onClick={() => setVue('jante')}>
              Jantes
            </button>
          </div>

          {/* Légende */}
          <div className="pneu-legende">
            <span><i className="pneu-dot pneu-recent" /> Moins de 3 mois</span>
            <span><i className="pneu-dot pneu-moyen" /> 3 à 9 mois</span>
            <span><i className="pneu-dot pneu-ancien" /> Plus de 9 mois</span>
            <span><i className="pneu-dot pneu-inconnu" /> Jamais enregistré</span>
          </div>

          {/* Schéma du camion */}
          <div className="card pneu-schema-card">
            <div className="pneu-schema-titre">
              {camion?.numero} {camion?.immatriculation && <span className="muted">· {camion.immatriculation}</span>}
              <span className="badge badge-encours" style={{ marginLeft: 10 }}>
                Vue : {vue === 'jante' ? 'Jantes' : 'Pneus'}
              </span>
            </div>

            <div className="pneu-camion">
              <div className="pneu-essieu-label">AVANT (cabine)</div>
              <div className="pneu-essieu pneu-essieu-avant">
                <Roue pos="AVG" />
                <div className="pneu-chassis-avant" />
                <Roue pos="AVD" />
              </div>

              <div className="pneu-chassis" />

              <div className="pneu-essieu-label">MILIEU</div>
              <div className="pneu-essieu pneu-essieu-double">
                <div className="pneu-paire"><Roue pos="MGE" /><Roue pos="MGI" /></div>
                <div className="pneu-chassis-milieu" />
                <div className="pneu-paire"><Roue pos="MDI" /><Roue pos="MDE" /></div>
              </div>

              <div className="pneu-chassis" />

              <div className="pneu-essieu-label">ARRIÈRE</div>
              <div className="pneu-essieu pneu-essieu-double">
                <div className="pneu-paire"><Roue pos="ARGE" /><Roue pos="ARGI" /></div>
                <div className="pneu-chassis-milieu" />
                <div className="pneu-paire"><Roue pos="ARDI" /><Roue pos="ARDE" /></div>
              </div>
            </div>

            <div className="pneu-action-bar">
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="btn btn-primary" onClick={() => ouvrirModal('pneu')}>
                  <Icon name="plus" size={14} />
                  Changement de pneu
                </button>
                <button className="btn" onClick={() => ouvrirModal('jante')}>
                  <Icon name="plus" size={14} />
                  Changement de jante
                </button>
              </div>
              <p className="pneu-aide muted">
                Tu peux aussi enregistrer un changement de pneu depuis <strong>Journée en cours</strong> en ajoutant
                une panne « Changement de pneu » avec la position : il apparaîtra aussi ici.
              </p>
            </div>
          </div>

          {/* Historique chronologique */}
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Historique des changements</h2>
            {changements.length === 0 ? (
              <div className="detail-section-empty">
                Aucun changement de pneu enregistré pour ce camion.
              </div>
            ) : (
              <table className="rapport-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Pièce</th>
                    <th>Position</th>
                    <th>Motif</th>
                    <th className="num">Coût</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {changements.map((c) => (
                    <tr key={`${c.source}-${c.id}`}>
                      <td>{formatDate(c.date_changement)}</td>
                      <td>
                        <span className={`badge ${c.type_piece === 'jante' ? 'badge-pasdemarre' : 'badge-encours'}`}>
                          {c.type_piece === 'jante' ? 'Jante' : 'Pneu'}
                        </span>
                      </td>
                      <td>
                        <strong>{c.position_pneu}</strong>
                        <span className="muted"> · {POSITIONS[c.position_pneu] || ''}</span>
                      </td>
                      <td>
                        {c.raison || '—'}
                        {c.marque ? ` (${c.marque})` : ''}
                        {c.source === 'panne' && <span className="badge-traversee" style={{ marginLeft: 6 }}>via journée</span>}
                      </td>
                      <td className="num">{c.cout ? fmt(c.cout) + ' FCFA' : '—'}</td>
                      <td>
                        {c.source === 'direct' && (
                          <button className="btn btn-sm btn-danger" onClick={() => supprimerChangement(c)} title="Supprimer">
                            <Icon name="trash" size={12} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {/* Modal enregistrement d'un changement de pneu */}
      <Modal
        open={modal.open}
        onClose={() => setModal({ open: false })}
        title={form.type_piece === 'jante' ? 'Enregistrer un changement de jante' : 'Enregistrer un changement de pneu'}
        footer={
          <>
            <button className="btn" onClick={() => setModal({ open: false })} disabled={enCours}>Annuler</button>
            <button className="btn btn-primary" onClick={enregistrerChangement} disabled={enCours}>
              {enCours ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </>
        }
      >
        <form onSubmit={enregistrerChangement} className="form">
          <Field label="Type de pièce" required>
            <div className="segmented">
              <button type="button" className={`segmented-btn ${form.type_piece === 'pneu' ? 'is-active' : ''}`} onClick={() => setForm((f) => ({ ...f, type_piece: 'pneu' }))}>Pneu</button>
              <button type="button" className={`segmented-btn ${form.type_piece === 'jante' ? 'is-active' : ''}`} onClick={() => setForm((f) => ({ ...f, type_piece: 'jante' }))}>Jante</button>
            </div>
          </Field>
          <div className="form-row">
            <Field label="Position" required>
              <Select
                value={form.position}
                onChange={(v) => setForm((f) => ({ ...f, position: v }))}
                options={Object.entries(POSITIONS).map(([code, label]) => ({ value: code, label: `${code} · ${label}` }))}
                placeholder="Choisir une position"
                autoFocus
              />
            </Field>
            <Field label="Date du changement" required>
              <input
                type="date"
                className="select-natif"
                value={form.date_changement}
                onChange={(e) => setForm((f) => ({ ...f, date_changement: e.target.value }))}
              />
            </Field>
          </div>
          <div className="form-row">
            <Field label="Coût" hint="Prix du pneu / réparation">
              <NumberInput value={form.cout} onChange={(v) => setForm((f) => ({ ...f, cout: v }))} suffix="FCFA" step="5000" />
            </Field>
            <Field label="Kilométrage du camion" hint="Au moment du changement">
              <NumberInput value={form.km_au_changement} onChange={(v) => setForm((f) => ({ ...f, km_au_changement: v }))} suffix="km" />
            </Field>
          </div>
          <div className="form-row">
            <Field label="Marque du pneu">
              <input
                type="text"
                className="select-natif"
                value={form.marque}
                onChange={(e) => setForm((f) => ({ ...f, marque: e.target.value }))}
                placeholder="ex: Michelin"
              />
            </Field>
            <Field label="Motif">
              <input
                type="text"
                className="select-natif"
                value={form.raison}
                onChange={(e) => setForm((f) => ({ ...f, raison: e.target.value }))}
                placeholder="ex: Crevaison, usure"
              />
            </Field>
          </div>
          <Field label="Commentaire">
            <Textarea value={form.commentaire} onChange={(v) => setForm((f) => ({ ...f, commentaire: v }))} />
          </Field>
        </form>
      </Modal>

      <Toast open={toast.open} type={toast.type} message={toast.message} onClose={() => setToast({ ...toast, open: false })} />
    </div>
  );
}
