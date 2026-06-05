import { useEffect, useState } from 'react';
import { chauffeursApi } from '../api';
import Modal from '../components/Modal';
import { Field, Input, NumberInput, Select, Textarea } from '../components/Form';
import EmptyState from '../components/EmptyState';
import Toast from '../components/Toast';
import Icon from '../components/Icon';

const FORM_VIDE = {
  nom_complet: '',
  type: 'titulaire',
  telephone: '',
  salaire_mensuel: null,
  date_embauche: '',
  statut: 'actif',
  commentaire: '',
};

export default function ChauffeursPage() {
  const [chauffeurs, setChauffeurs] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [modalOuvert, setModalOuvert] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(FORM_VIDE);
  const [erreurs, setErreurs] = useState({});
  const [enCours, setEnCours] = useState(false);
  const [toast, setToast] = useState({ open: false, type: 'success', message: '' });
  const [filtre, setFiltre] = useState('tous');

  async function charger() {
    setChargement(true);
    try {
      const data = await chauffeursApi.list();
      setChauffeurs(data);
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

  function ouvrirEdition(ch) {
    setEditId(ch.id);
    setForm({
      nom_complet: ch.nom_complet || '',
      type: ch.type || 'titulaire',
      telephone: ch.telephone || '',
      salaire_mensuel: ch.salaire_mensuel,
      date_embauche: ch.date_embauche || '',
      statut: ch.statut || 'actif',
      commentaire: ch.commentaire || '',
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
    if (!form.type) errs.type = 'Le type est obligatoire';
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
      if (editId) {
        await chauffeursApi.update(editId, form);
        setToast({ open: true, type: 'success', message: `${form.nom_complet} mis à jour` });
      } else {
        await chauffeursApi.create(form);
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

  async function retirer(ch) {
    if (!confirm(`Désactiver ${ch.nom_complet} ? Son historique reste conservé mais il n'apparaîtra plus dans les listes actives.`))
      return;
    try {
      await chauffeursApi.retire(ch.id);
      setToast({ open: true, type: 'success', message: `${ch.nom_complet} désactivé` });
      charger();
    } catch (err) {
      setToast({ open: true, type: 'error', message: err.message });
    }
  }

  const chauffeursFiltres = chauffeurs.filter((ch) => {
    if (filtre === 'tous') return true;
    return ch.type === filtre;
  });

  const nbTitulaires = chauffeurs.filter((c) => c.type === 'titulaire').length;
  const nbMercenaires = chauffeurs.filter((c) => c.type === 'mercenaire').length;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="page-title">Chauffeurs</h1>
          <p className="page-subtitle">
            {chauffeurs.length === 0
              ? 'Aucun chauffeur enregistré'
              : `${chauffeurs.length} chauffeur${chauffeurs.length > 1 ? 's' : ''} · ${nbTitulaires} titulaire${nbTitulaires > 1 ? 's' : ''}, ${nbMercenaires} mercenaire${nbMercenaires > 1 ? 's' : ''}`}
          </p>
        </div>
        <button className="btn btn-primary" onClick={ouvrirCreation}>
          <Icon name="plus" size={16} />
          Nouveau chauffeur
        </button>
      </header>

      {chauffeurs.length > 0 && (
        <div className="filter-bar">
          <button
            className={`filter-chip ${filtre === 'tous' ? 'is-active' : ''}`}
            onClick={() => setFiltre('tous')}
          >
            Tous ({chauffeurs.length})
          </button>
          <button
            className={`filter-chip ${filtre === 'titulaire' ? 'is-active' : ''}`}
            onClick={() => setFiltre('titulaire')}
          >
            Titulaires ({nbTitulaires})
          </button>
          <button
            className={`filter-chip ${filtre === 'mercenaire' ? 'is-active' : ''}`}
            onClick={() => setFiltre('mercenaire')}
          >
            Mercenaires ({nbMercenaires})
          </button>
        </div>
      )}

      {chargement ? (
        <div className="loader">Chargement…</div>
      ) : chauffeurs.length === 0 ? (
        <EmptyState
          icon="user"
          title="Pas encore de chauffeur enregistré"
          message="Ajoute tes chauffeurs titulaires et mercenaires. Tu peux changer leur type et leur affectation à tout moment."
          action={
            <button className="btn btn-primary" onClick={ouvrirCreation}>
              <Icon name="plus" size={16} />
              Ajouter le premier chauffeur
            </button>
          }
        />
      ) : chauffeursFiltres.length === 0 ? (
        <EmptyState
          icon="search"
          title="Aucun résultat"
          message="Aucun chauffeur ne correspond au filtre sélectionné."
        />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Nom</th>
                <th>Type</th>
                <th>Téléphone</th>
                <th className="num">Salaire mensuel</th>
                <th>Embauche</th>
                <th>Statut</th>
                <th className="actions"></th>
              </tr>
            </thead>
            <tbody>
              {chauffeursFiltres.map((ch) => (
                <tr key={ch.id}>
                  <td className="numero">{ch.nom_complet}</td>
                  <td>
                    <span className={`badge badge-type-${ch.type}`}>
                      {ch.type === 'titulaire' ? 'Titulaire' : 'Mercenaire'}
                    </span>
                  </td>
                  <td>
                    {ch.telephone ? (
                      <a href={`tel:${ch.telephone}`} className="link">
                        {ch.telephone}
                      </a>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="num">
                    {ch.salaire_mensuel ? `${ch.salaire_mensuel.toLocaleString('fr-FR')} FCFA` : '—'}
                  </td>
                  <td>{ch.date_embauche || '—'}</td>
                  <td>
                    <span className={`badge badge-${ch.statut}`}>
                      {ch.statut === 'actif' ? 'Actif' : 'Inactif'}
                    </span>
                  </td>
                  <td className="actions">
                    <button className="btn-icon" onClick={() => ouvrirEdition(ch)} title="Modifier">
                      <Icon name="edit" size={16} />
                    </button>
                    <button
                      className="btn-icon danger"
                      onClick={() => retirer(ch)}
                      title="Désactiver"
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
        title={editId ? 'Modifier le chauffeur' : 'Nouveau chauffeur'}
        footer={
          <>
            <button className="btn" onClick={() => setModalOuvert(false)} disabled={enCours}>
              Annuler
            </button>
            <button className="btn btn-primary" onClick={soumettre} disabled={enCours}>
              {enCours ? 'Enregistrement…' : editId ? 'Enregistrer' : 'Créer le chauffeur'}
            </button>
          </>
        }
      >
        <form onSubmit={soumettre} className="form">
          <Field label="Nom complet" required error={erreurs.nom_complet}>
            <Input value={form.nom_complet} onChange={(v) => changer('nom_complet', v)} autoFocus />
          </Field>

          <div className="form-row">
            <Field label="Type" required error={erreurs.type}>
              <Select
                value={form.type}
                onChange={(v) => changer('type', v)}
                options={[
                  { value: 'titulaire', label: 'Titulaire' },
                  { value: 'mercenaire', label: 'Mercenaire' },
                ]}
                placeholder="Choisir un type"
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

          <div className="form-row">
            <Field label="Salaire mensuel" error={erreurs.salaire_mensuel}>
              <NumberInput
                value={form.salaire_mensuel}
                onChange={(v) => changer('salaire_mensuel', v)}
                suffix="FCFA"
                step="5000"
              />
            </Field>
            <Field label="Date d'embauche">
              <Input
                type="date"
                value={form.date_embauche}
                onChange={(v) => changer('date_embauche', v)}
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
              placeholder="Choisir un statut"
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
