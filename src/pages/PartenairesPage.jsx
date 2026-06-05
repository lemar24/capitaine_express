import { useEffect, useState } from 'react';
import { partenairesApi } from '../api';
import Modal from '../components/Modal';
import { Field, Input, Select, Textarea } from '../components/Form';
import EmptyState from '../components/EmptyState';
import Toast from '../components/Toast';
import Icon from '../components/Icon';

const FORM_VIDE = {
  nom: '',
  type_relation: '',
  contact: '',
  telephone: '',
  email: '',
  statut: 'actif',
  commentaire: '',
};

const TYPES_RELATION = [
  { value: 'entreprise', label: 'Entreprise cliente' },
  { value: 'institution', label: 'Institution' },
  { value: 'fournisseur', label: 'Fournisseur' },
  { value: 'partenaire', label: 'Partenaire' },
  { value: 'autre', label: 'Autre' },
];

export default function PartenairesPage() {
  const [partenaires, setPartenaires] = useState([]);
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
      const data = await partenairesApi.list();
      setPartenaires(data);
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

  function ouvrirEdition(p) {
    setEditId(p.id);
    setForm({
      nom: p.nom || '',
      type_relation: p.type_relation || '',
      contact: p.contact || '',
      telephone: p.telephone || '',
      email: p.email || '',
      statut: p.statut || 'actif',
      commentaire: p.commentaire || '',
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
    if (!form.nom.trim()) errs.nom = 'Le nom est obligatoire';
    setErreurs(errs);
    return Object.keys(errs).length === 0;
  }

  async function soumettre(e) {
    e?.preventDefault();
    if (!valider()) return;
    setEnCours(true);
    try {
      if (editId) {
        await partenairesApi.update(editId, form);
        setToast({ open: true, type: 'success', message: `${form.nom} mis à jour` });
      } else {
        await partenairesApi.create(form);
        setToast({ open: true, type: 'success', message: `${form.nom} ajouté` });
      }
      setModalOuvert(false);
      charger();
    } catch (err) {
      setToast({ open: true, type: 'error', message: err.message });
    } finally {
      setEnCours(false);
    }
  }

  async function retirer(p) {
    if (!confirm(`Désactiver le partenaire ${p.nom} ? L'historique reste conservé.`))
      return;
    try {
      await partenairesApi.retire(p.id);
      setToast({ open: true, type: 'success', message: `${p.nom} désactivé` });
      charger();
    } catch (err) {
      setToast({ open: true, type: 'error', message: err.message });
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="page-title">Partenaires</h1>
          <p className="page-subtitle">
            {partenaires.length === 0
              ? 'Aucun partenaire enregistré'
              : `${partenaires.length} partenaire${partenaires.length > 1 ? 's' : ''} actif${partenaires.length > 1 ? 's' : ''}`}
          </p>
        </div>
        <button className="btn btn-primary" onClick={ouvrirCreation}>
          <Icon name="plus" size={16} />
          Nouveau partenaire
        </button>
      </header>

      {chargement ? (
        <div className="loader">Chargement…</div>
      ) : partenaires.length === 0 ? (
        <EmptyState
          icon="building"
          title="Aucun partenaire"
          message="Ajoute les entreprises pour qui Capitaine Express effectue des livraisons (BEAC, RAZEL, ACC...)."
          action={
            <button className="btn btn-primary" onClick={ouvrirCreation}>
              <Icon name="plus" size={16} />
              Premier partenaire
            </button>
          }
        />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Nom</th>
                <th>Type</th>
                <th>Contact</th>
                <th>Téléphone</th>
                <th className="actions"></th>
              </tr>
            </thead>
            <tbody>
              {partenaires.map((p) => (
                <tr key={p.id}>
                  <td className="numero">{p.nom}</td>
                  <td>
                    <span className="muted">
                      {TYPES_RELATION.find((t) => t.value === p.type_relation)?.label || p.type_relation || '—'}
                    </span>
                  </td>
                  <td>{p.contact || <span className="muted">—</span>}</td>
                  <td>
                    {p.telephone ? (
                      <a href={`tel:${p.telephone}`} className="link">
                        {p.telephone}
                      </a>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td className="actions">
                    <button className="btn-icon" onClick={() => ouvrirEdition(p)} title="Modifier">
                      <Icon name="edit" size={16} />
                    </button>
                    <button className="btn-icon danger" onClick={() => retirer(p)} title="Désactiver">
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
        title={editId ? 'Modifier le partenaire' : 'Nouveau partenaire'}
        footer={
          <>
            <button className="btn" onClick={() => setModalOuvert(false)} disabled={enCours}>
              Annuler
            </button>
            <button className="btn btn-primary" onClick={soumettre} disabled={enCours}>
              {enCours ? 'Enregistrement…' : editId ? 'Enregistrer' : 'Créer le partenaire'}
            </button>
          </>
        }
      >
        <form onSubmit={soumettre} className="form">
          <Field label="Nom du partenaire" required error={erreurs.nom}>
            <Input
              value={form.nom}
              onChange={(v) => changer('nom', v)}
              autoFocus
              placeholder="BEAC, RAZEL, ACC..."
            />
          </Field>

          <Field label="Type de relation">
            <Select
              value={form.type_relation}
              onChange={(v) => changer('type_relation', v)}
              options={TYPES_RELATION}
              placeholder="Choisir un type"
            />
          </Field>

          <div className="form-row">
            <Field label="Personne contact">
              <Input
                value={form.contact}
                onChange={(v) => changer('contact', v)}
                placeholder="Nom du contact"
              />
            </Field>
            <Field label="Téléphone">
              <Input
                value={form.telephone}
                onChange={(v) => changer('telephone', v)}
                placeholder="+237 6 99 12 34 56"
                type="tel"
              />
            </Field>
          </div>

          <Field label="Email">
            <Input
              value={form.email}
              onChange={(v) => changer('email', v)}
              placeholder="contact@partenaire.com"
              type="email"
            />
          </Field>

          <Field label="Commentaire">
            <Textarea
              value={form.commentaire}
              onChange={(v) => changer('commentaire', v)}
              placeholder="Conditions particulières, accord négocié, historique..."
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
