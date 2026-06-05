import { useEffect, useState } from 'react';
import { camionsApi } from '../api';
import Modal from '../components/Modal';
import { Field, Input, NumberInput, Select, Textarea } from '../components/Form';
import EmptyState from '../components/EmptyState';
import Toast from '../components/Toast';
import Icon from '../components/Icon';

const FORM_VIDE = {
  numero: '',
  immatriculation: '',
  marque: '',
  modele: '',
  capacite_m3: null,
  capital_journalier: 250000,
  km_compteur: 0,
  date_acquisition: '',
  statut: 'actif',
  commentaire: '',
};

export default function CamionsPage() {
  const [camions, setCamions] = useState([]);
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
      const data = await camionsApi.list();
      setCamions(data);
    } catch (e) {
      afficherToast('error', e.message);
    } finally {
      setChargement(false);
    }
  }

  useEffect(() => {
    charger();
  }, []);

  function afficherToast(type, message) {
    setToast({ open: true, type, message });
  }

  function ouvrirCreation() {
    setEditId(null);
    setForm(FORM_VIDE);
    setErreurs({});
    setModalOuvert(true);
  }

  function ouvrirEdition(camion) {
    setEditId(camion.id);
    setForm({
      numero: camion.numero || '',
      immatriculation: camion.immatriculation || '',
      marque: camion.marque || '',
      modele: camion.modele || '',
      capacite_m3: camion.capacite_m3,
      capital_journalier: camion.capital_journalier || 250000,
      km_compteur: camion.km_initial != null ? camion.km_initial : (camion.km_compteur || 0),
      date_acquisition: camion.date_acquisition || '',
      statut: camion.statut || 'actif',
      commentaire: camion.commentaire || '',
    });
    setErreurs({});
    setModalOuvert(true);
  }

  function validerForm() {
    const errs = {};
    if (!form.numero.trim()) errs.numero = 'Le numéro est obligatoire';
    if (form.capital_journalier != null && form.capital_journalier < 0)
      errs.capital_journalier = 'Doit être positif';
    setErreurs(errs);
    return Object.keys(errs).length === 0;
  }

  function changer(champ, valeur) {
    setForm((f) => ({ ...f, [champ]: valeur }));
    if (erreurs[champ]) setErreurs((e) => ({ ...e, [champ]: undefined }));
  }

  async function soumettre(e) {
    e?.preventDefault();
    if (!validerForm()) return;
    setEnCours(true);
    try {
      const payload = { ...form };
      if (editId) {
        await camionsApi.update(editId, payload);
        afficherToast('success', `Camion ${form.numero} mis à jour`);
      } else {
        await camionsApi.create(payload);
        afficherToast('success', `Camion ${form.numero} créé`);
      }
      setModalOuvert(false);
      charger();
    } catch (err) {
      afficherToast('error', err.message);
    } finally {
      setEnCours(false);
    }
  }

  async function retirer(camion) {
    if (!confirm(`Retirer le camion ${camion.numero} ? Il n'apparaîtra plus dans les listes actives mais son historique reste conservé.`))
      return;
    try {
      await camionsApi.retire(camion.id);
      afficherToast('success', `Camion ${camion.numero} retiré`);
      charger();
    } catch (err) {
      afficherToast('error', err.message);
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="page-title">Camions</h1>
          <p className="page-subtitle">
            {camions.length === 0
              ? 'Aucun camion enregistré'
              : `${camions.length} camion${camions.length > 1 ? 's' : ''} dans la flotte`}
          </p>
        </div>
        <button className="btn btn-primary" onClick={ouvrirCreation}>
          <Icon name="plus" size={16} />
          Nouveau camion
        </button>
      </header>

      {chargement ? (
        <div className="loader">Chargement…</div>
      ) : camions.length === 0 ? (
        <EmptyState
          icon="truck"
          title="Pas encore de camion enregistré"
          message="Commence par ajouter ton premier camion. Tu as parlé de 6 camions, tu pourras tous les ajouter ici."
          action={
            <button className="btn btn-primary" onClick={ouvrirCreation}>
              <Icon name="plus" size={16} />
              Ajouter le premier camion
            </button>
          }
        />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>N°</th>
                <th>Immatriculation</th>
                <th>Marque / modèle</th>
                <th>Capacité</th>
                <th className="num">Capital / jour</th>
                <th>Statut</th>
                <th className="actions"></th>
              </tr>
            </thead>
            <tbody>
              {camions.map((c) => (
                <tr key={c.id}>
                  <td className="numero">{c.numero}</td>
                  <td>{c.immatriculation || '—'}</td>
                  <td>
                    {c.marque || c.modele ? (
                      <span>
                        {c.marque} {c.modele && <span className="muted">· {c.modele}</span>}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>{c.capacite_m3 ? `${c.capacite_m3} m³` : '—'}</td>
                  <td className="num">{(c.capital_journalier || 0).toLocaleString('fr-FR')}</td>
                  <td>
                    <StatutBadge statut={c.statut} />
                  </td>
                  <td className="actions">
                    <button className="btn-icon" onClick={() => ouvrirEdition(c)} title="Modifier">
                      <Icon name="edit" size={16} />
                    </button>
                    <button
                      className="btn-icon danger"
                      onClick={() => retirer(c)}
                      title="Retirer"
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOuvert}
        onClose={() => setModalOuvert(false)}
        title={editId ? 'Modifier le camion' : 'Nouveau camion'}
        footer={
          <>
            <button className="btn" onClick={() => setModalOuvert(false)} disabled={enCours}>
              Annuler
            </button>
            <button className="btn btn-primary" onClick={soumettre} disabled={enCours}>
              {enCours ? 'Enregistrement…' : editId ? 'Enregistrer' : 'Créer le camion'}
            </button>
          </>
        }
      >
        <form onSubmit={soumettre} className="form">
          <div className="form-row">
            <Field label="Numéro du camion" required error={erreurs.numero} hint="Ex: C1, C2, ou nom court">
              <Input value={form.numero} onChange={(v) => changer('numero', v)} autoFocus />
            </Field>
            <Field label="Immatriculation" hint="Numéro de plaque officielle">
              <Input
                value={form.immatriculation}
                onChange={(v) => changer('immatriculation', v)}
                placeholder="CE 327 H"
              />
            </Field>
          </div>

          <div className="form-row">
            <Field label="Marque">
              <Input value={form.marque} onChange={(v) => changer('marque', v)} placeholder="Mercedes, MAN..." />
            </Field>
            <Field label="Modèle">
              <Input value={form.modele} onChange={(v) => changer('modele', v)} />
            </Field>
          </div>

          <div className="form-row">
            <Field label="Capacité" hint="En mètres cubes">
              <NumberInput
                value={form.capacite_m3}
                onChange={(v) => changer('capacite_m3', v)}
                suffix="m³"
                step="0.5"
              />
            </Field>
            <Field
              label="Capital journalier"
              required
              error={erreurs.capital_journalier}
              hint="Avance donnée au chauffeur par jour"
            >
              <NumberInput
                value={form.capital_journalier}
                onChange={(v) => changer('capital_journalier', v)}
                suffix="FCFA"
                step="1000"
              />
            </Field>
          </div>

          <div className="form-row">
            <Field
              label="Kilométrage initial du compteur"
              hint="Point de départ de l'odomètre. Le suivi se fait ensuite dans le module Kilométrage."
            >
              <NumberInput
                value={form.km_compteur}
                onChange={(v) => changer('km_compteur', v)}
                suffix="km"
                step="100"
              />
            </Field>
          </div>

          <div className="form-row">
            <Field label="Date d'acquisition">
              <Input
                type="date"
                value={form.date_acquisition}
                onChange={(v) => changer('date_acquisition', v)}
              />
            </Field>
            <Field label="Statut">
              <Select
                value={form.statut}
                onChange={(v) => changer('statut', v)}
                options={[
                  { value: 'actif', label: 'Actif' },
                  { value: 'panne', label: 'En panne' },
                  { value: 'retire', label: 'Retiré' },
                ]}
                placeholder="Choisir un statut"
              />
            </Field>
          </div>

          <Field label="Commentaire">
            <Textarea
              value={form.commentaire}
              onChange={(v) => changer('commentaire', v)}
              placeholder="Notes, particularités, historique..."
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

function StatutBadge({ statut }) {
  const labels = {
    actif: 'Actif',
    panne: 'En panne',
    retire: 'Retiré',
  };
  return <span className={`badge badge-${statut}`}>{labels[statut] || statut}</span>;
}
