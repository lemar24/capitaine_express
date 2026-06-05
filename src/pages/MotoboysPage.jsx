import { useEffect, useState } from 'react';
import { motoboysApi, chauffeursApi } from '../api';
import Modal from '../components/Modal';
import { Field, Input, NumberInput, Select, Textarea } from '../components/Form';
import EmptyState from '../components/EmptyState';
import Toast from '../components/Toast';
import Icon from '../components/Icon';

const FORM_VIDE = {
  nom_complet: '',
  telephone: '',
  salaire_mensuel: null,
  chauffeur_id: null,
  statut: 'actif',
  commentaire: '',
};

export default function MotoboysPage() {
  const [motoboys, setMotoboys] = useState([]);
  const [chauffeurs, setChauffeurs] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [modalOuvert, setModalOuvert] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(FORM_VIDE);
  const [erreurs, setErreurs] = useState({});
  const [enCours, setEnCours] = useState(false);
  const [toast, setToast] = useState({ open: false, type: 'success', message: '' });

  async function charger() {
    setChargement(true);
    try {
      const [m, c] = await Promise.all([motoboysApi.list(), chauffeursApi.list()]);
      setMotoboys(m);
      setChauffeurs(c);
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    } finally {
      setChargement(false);
    }
  }

  useEffect(() => {
    charger();
  }, []);

  function ouvrirCreation() {
    setEditId(null);
    setForm(FORM_VIDE);
    setErreurs({});
    setModalOuvert(true);
  }

  function ouvrirEdition(m) {
    setEditId(m.id);
    setForm({
      nom_complet: m.nom_complet || '',
      telephone: m.telephone || '',
      salaire_mensuel: m.salaire_mensuel,
      chauffeur_id: m.chauffeur_id,
      statut: m.statut || 'actif',
      commentaire: m.commentaire || '',
    });
    setErreurs({});
    setModalOuvert(true);
  }

  function changer(champ, valeur) {
    setForm((f) => ({ ...f, [champ]: valeur }));
    if (erreurs[champ]) setErreurs((e) => ({ ...e, [champ]: undefined }));
  }

  function valider() {
    const errs = {};
    if (!form.nom_complet.trim()) errs.nom_complet = 'Le nom est obligatoire';
    if (form.salaire_mensuel != null && form.salaire_mensuel < 0)
      errs.salaire_mensuel = 'Doit être positif';
    setErreurs(errs);
    return Object.keys(errs).length === 0;
  }

  async function soumettre(e) {
    e?.preventDefault();
    if (!valider()) return;
    setEnCours(true);
    try {
      const payload = {
        ...form,
        chauffeur_id: form.chauffeur_id ? Number(form.chauffeur_id) : null,
      };
      if (editId) {
        await motoboysApi.update(editId, payload);
        setToast({ open: true, type: 'success', message: `${form.nom_complet} mis à jour` });
      } else {
        await motoboysApi.create(payload);
        setToast({ open: true, type: 'success', message: `${form.nom_complet} ajouté` });
      }
      setModalOuvert(false);
      charger();
    } catch (err) {
      setToast({ open: true, type: 'error', message: err.message });
    } finally {
      setEnCours(false);
    }
  }

  async function retirer(m) {
    if (!confirm(`Désactiver ${m.nom_complet} ?`)) return;
    try {
      await motoboysApi.retire(m.id);
      setToast({ open: true, type: 'success', message: `${m.nom_complet} désactivé` });
      charger();
    } catch (err) {
      setToast({ open: true, type: 'error', message: err.message });
    }
  }

  const chauffeurById = Object.fromEntries(chauffeurs.map((c) => [c.id, c]));
  const optionsChauffeurs = chauffeurs
    .filter((c) => c.statut === 'actif')
    .map((c) => ({
      value: c.id,
      label: `${c.nom_complet} (${c.type})`,
    }));

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="page-title">Motoboys</h1>
          <p className="page-subtitle">
            {motoboys.length === 0
              ? 'Aucun motoboy enregistré'
              : `${motoboys.length} motoboy${motoboys.length > 1 ? 's' : ''} dans l'équipe`}
          </p>
        </div>
        <button className="btn btn-primary" onClick={ouvrirCreation} disabled={chauffeurs.length === 0}>
          <Icon name="plus" size={16} />
          Nouveau motoboy
        </button>
      </header>

      {chauffeurs.length === 0 && motoboys.length === 0 && (
        <div className="callout callout-warning">
          <Icon name="alert" size={20} />
          <div>
            <strong>Ajoute d'abord des chauffeurs</strong>
            <p>
              Chaque motoboy doit être rattaché à un chauffeur. Crée d'abord tes chauffeurs
              dans la section dédiée.
            </p>
          </div>
        </div>
      )}

      {chargement ? (
        <div className="loader">Chargement…</div>
      ) : motoboys.length === 0 && chauffeurs.length > 0 ? (
        <EmptyState
          icon="motoboy"
          title="Pas encore de motoboy enregistré"
          message="Ajoute les motoboys et rattache chacun à son chauffeur. Le motoboy suit le chauffeur quand il change de camion."
          action={
            <button className="btn btn-primary" onClick={ouvrirCreation}>
              <Icon name="plus" size={16} />
              Ajouter le premier motoboy
            </button>
          }
        />
      ) : motoboys.length > 0 ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Nom</th>
                <th>Chauffeur rattaché</th>
                <th>Téléphone</th>
                <th className="num">Salaire mensuel</th>
                <th>Statut</th>
                <th className="actions"></th>
              </tr>
            </thead>
            <tbody>
              {motoboys.map((m) => {
                const ch = m.chauffeur_id ? chauffeurById[m.chauffeur_id] : null;
                return (
                  <tr key={m.id}>
                    <td className="numero">{m.nom_complet}</td>
                    <td>
                      {ch ? (
                        <span>
                          {ch.nom_complet}
                          <span className={`badge badge-type-${ch.type}`} style={{ marginLeft: 6 }}>
                            {ch.type}
                          </span>
                        </span>
                      ) : (
                        <span className="muted">non rattaché</span>
                      )}
                    </td>
                    <td>
                      {m.telephone ? (
                        <a href={`tel:${m.telephone}`} className="link">
                          {m.telephone}
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="num">
                      {m.salaire_mensuel ? `${m.salaire_mensuel.toLocaleString('fr-FR')} FCFA` : '—'}
                    </td>
                    <td>
                      <span className={`badge badge-${m.statut}`}>
                        {m.statut === 'actif' ? 'Actif' : 'Inactif'}
                      </span>
                    </td>
                    <td className="actions">
                      <button className="btn-icon" onClick={() => ouvrirEdition(m)} title="Modifier">
                        <Icon name="edit" size={16} />
                      </button>
                      <button
                        className="btn-icon danger"
                        onClick={() => retirer(m)}
                        title="Désactiver"
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      <Modal
        open={modalOuvert}
        onClose={() => setModalOuvert(false)}
        title={editId ? 'Modifier le motoboy' : 'Nouveau motoboy'}
        footer={
          <>
            <button className="btn" onClick={() => setModalOuvert(false)} disabled={enCours}>
              Annuler
            </button>
            <button className="btn btn-primary" onClick={soumettre} disabled={enCours}>
              {enCours ? 'Enregistrement…' : editId ? 'Enregistrer' : 'Créer le motoboy'}
            </button>
          </>
        }
      >
        <form onSubmit={soumettre} className="form">
          <Field label="Nom complet" required error={erreurs.nom_complet}>
            <Input value={form.nom_complet} onChange={(v) => changer('nom_complet', v)} autoFocus />
          </Field>

          <Field
            label="Chauffeur rattaché"
            hint="Le motoboy suit ce chauffeur quand il change de camion. Peut être modifié ensuite."
          >
            <Select
              value={form.chauffeur_id || ''}
              onChange={(v) => changer('chauffeur_id', v || null)}
              options={optionsChauffeurs}
              placeholder="Aucun chauffeur (à rattacher plus tard)"
            />
          </Field>

          <div className="form-row">
            <Field label="Téléphone">
              <Input
                value={form.telephone}
                onChange={(v) => changer('telephone', v)}
                placeholder="+237 6 99 12 34 56"
                type="tel"
              />
            </Field>
            <Field label="Salaire mensuel" error={erreurs.salaire_mensuel}>
              <NumberInput
                value={form.salaire_mensuel}
                onChange={(v) => changer('salaire_mensuel', v)}
                suffix="FCFA"
                step="5000"
              />
            </Field>
          </div>

          <Field label="Statut">
            <Select
              value={form.statut}
              onChange={(v) => changer('statut', v)}
              options={[
                { value: 'actif', label: 'Actif' },
                { value: 'inactif', label: 'Inactif' },
              ]}
            />
          </Field>

          <Field label="Commentaire">
            <Textarea
              value={form.commentaire}
              onChange={(v) => changer('commentaire', v)}
              placeholder="Notes, particularités..."
            />
          </Field>
        </form>
      </Modal>

      <Toast
        open={toast.open}
        type={toast.type}
        message={toast.message}
        onClose={() => setToast({ ...toast, open: false })}
      />
    </div>
  );
}
