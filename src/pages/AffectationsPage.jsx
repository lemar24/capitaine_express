import { useEffect, useState } from 'react';
import { affectationsApi, camionsApi, chauffeursApi, motoboysApi } from '../api';
import Modal from '../components/Modal';
import { Field, Input, Select, Textarea } from '../components/Form';
import EmptyState from '../components/EmptyState';
import Toast from '../components/Toast';
import Icon from '../components/Icon';

const aujourdhui = () => new Date().toISOString().slice(0, 10);

const FORM_VIDE = {
  camion_id: '',
  chauffeur_id: '',
  motoboy_id: '',
  role: 'titulaire',
  date_debut: aujourdhui(),
  date_fin: '',
  commentaire: '',
};

export default function AffectationsPage() {
  const [affectations, setAffectations] = useState([]);
  const [camions, setCamions] = useState([]);
  const [chauffeurs, setChauffeurs] = useState([]);
  const [motoboys, setMotoboys] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [modalOuvert, setModalOuvert] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(FORM_VIDE);
  const [erreurs, setErreurs] = useState({});
  const [enCours, setEnCours] = useState(false);
  const [toast, setToast] = useState({ open: false, type: 'success', message: '' });
  const [filtre, setFiltre] = useState('actives');

  async function charger() {
    setChargement(true);
    try {
      const [a, c, ch, m] = await Promise.all([
        affectationsApi.list(),
        camionsApi.list(),
        chauffeursApi.list(),
        motoboysApi.list(),
      ]);
      setAffectations(a);
      setCamions(c);
      setChauffeurs(ch);
      setMotoboys(m);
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

  function ouvrirEdition(a) {
    setEditId(a.id);
    setForm({
      camion_id: a.camion_id || '',
      chauffeur_id: a.chauffeur_id || '',
      motoboy_id: a.motoboy_id || '',
      role: a.role || 'titulaire',
      date_debut: a.date_debut || '',
      date_fin: a.date_fin || '',
      commentaire: a.commentaire || '',
    });
    setErreurs({});
    setModalOuvert(true);
  }

  function changer(champ, valeur) {
    setForm((f) => {
      const nouveau = { ...f, [champ]: valeur };
      // Si on change de chauffeur, proposer son motoboy associé par défaut
      if (champ === 'chauffeur_id' && valeur && !editId) {
        const motoboyAssocie = motoboys.find(
          (m) => m.chauffeur_id === Number(valeur) && m.statut === 'actif'
        );
        if (motoboyAssocie) nouveau.motoboy_id = motoboyAssocie.id;
      }
      return nouveau;
    });
    if (erreurs[champ]) setErreurs((e) => ({ ...e, [champ]: undefined }));
  }

  function valider() {
    const errs = {};
    if (!form.camion_id) errs.camion_id = 'Le camion est obligatoire';
    if (!form.chauffeur_id) errs.chauffeur_id = 'Le chauffeur est obligatoire';
    if (!form.date_debut) errs.date_debut = 'La date de début est obligatoire';
    if (form.date_fin && form.date_fin < form.date_debut) {
      errs.date_fin = 'La date de fin doit être après la date de début';
    }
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
        camion_id: Number(form.camion_id),
        chauffeur_id: Number(form.chauffeur_id),
        motoboy_id: form.motoboy_id ? Number(form.motoboy_id) : null,
      };
      if (editId) {
        await affectationsApi.update(editId, payload);
        setToast({ open: true, type: 'success', message: 'Affectation mise à jour' });
      } else {
        await affectationsApi.create(payload);
        setToast({ open: true, type: 'success', message: 'Affectation créée' });
      }
      setModalOuvert(false);
      charger();
    } catch (err) {
      setToast({ open: true, type: 'error', message: err.message });
    } finally {
      setEnCours(false);
    }
  }

  async function cloturer(a) {
    if (!confirm(`Clôturer cette affectation à aujourd'hui (${aujourdhui()}) ?`)) return;
    try {
      await affectationsApi.cloturer(a.id);
      setToast({ open: true, type: 'success', message: 'Affectation clôturée' });
      charger();
    } catch (err) {
      setToast({ open: true, type: 'error', message: err.message });
    }
  }

  async function supprimer(a) {
    if (!confirm('Supprimer définitivement cette affectation ? Action irréversible.')) return;
    try {
      await affectationsApi.retire(a.id);
      setToast({ open: true, type: 'success', message: 'Affectation supprimée' });
      charger();
    } catch (err) {
      setToast({ open: true, type: 'error', message: err.message });
    }
  }

  // Maps pour résolution rapide des noms
  const camionById = Object.fromEntries(camions.map((c) => [c.id, c]));
  const chauffeurById = Object.fromEntries(chauffeurs.map((c) => [c.id, c]));
  const motoboyById = Object.fromEntries(motoboys.map((m) => [m.id, m]));

  // Filtrage : actives = date_fin null ou >= aujourd'hui, archivees = date_fin < aujourd'hui
  const today = aujourdhui();
  const affectationsAffichees = affectations.filter((a) => {
    if (filtre === 'toutes') return true;
    const estActive = !a.date_fin || a.date_fin >= today;
    return filtre === 'actives' ? estActive : !estActive;
  });

  const nbActives = affectations.filter((a) => !a.date_fin || a.date_fin >= today).length;
  const nbArchivees = affectations.length - nbActives;

  const optionsCamions = camions
    .filter((c) => c.statut === 'actif')
    .map((c) => ({ value: c.id, label: `${c.numero}${c.immatriculation ? ' · ' + c.immatriculation : ''}` }));
  const optionsChauffeurs = chauffeurs
    .filter((c) => c.statut === 'actif')
    .map((c) => ({ value: c.id, label: `${c.nom_complet} (${c.type})` }));
  const optionsMotoboys = motoboys
    .filter((m) => m.statut === 'actif')
    .map((m) => ({ value: m.id, label: m.nom_complet }));

  const peutCreer = camions.length > 0 && chauffeurs.length > 0;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="page-title">Affectations</h1>
          <p className="page-subtitle">
            {affectations.length === 0
              ? 'Aucune affectation enregistrée'
              : `${nbActives} affectation${nbActives > 1 ? 's' : ''} active${nbActives > 1 ? 's' : ''}${nbArchivees > 0 ? `, ${nbArchivees} archivée${nbArchivees > 1 ? 's' : ''}` : ''}`}
          </p>
        </div>
        <button className="btn btn-primary" onClick={ouvrirCreation} disabled={!peutCreer}>
          <Icon name="plus" size={16} />
          Nouvelle affectation
        </button>
      </header>

      {!peutCreer && affectations.length === 0 && (
        <div className="callout callout-warning">
          <Icon name="alert" size={20} />
          <div>
            <strong>Prérequis manquants</strong>
            <p>
              Pour créer une affectation, tu dois d'abord avoir enregistré au moins un camion et
              un chauffeur. Va dans les sections correspondantes.
            </p>
          </div>
        </div>
      )}

      {affectations.length > 0 && (
        <div className="filter-bar">
          <button
            className={`filter-chip ${filtre === 'actives' ? 'is-active' : ''}`}
            onClick={() => setFiltre('actives')}
          >
            Actives ({nbActives})
          </button>
          <button
            className={`filter-chip ${filtre === 'archivees' ? 'is-active' : ''}`}
            onClick={() => setFiltre('archivees')}
          >
            Archivées ({nbArchivees})
          </button>
          <button
            className={`filter-chip ${filtre === 'toutes' ? 'is-active' : ''}`}
            onClick={() => setFiltre('toutes')}
          >
            Toutes ({affectations.length})
          </button>
        </div>
      )}

      {chargement ? (
        <div className="loader">Chargement…</div>
      ) : affectations.length === 0 ? (
        peutCreer ? (
          <EmptyState
            icon="users"
            title="Pas encore d'affectation"
            message="Crée une affectation pour chaque camion en activité, en précisant le chauffeur titulaire, son motoboy et la date de début."
            action={
              <button className="btn btn-primary" onClick={ouvrirCreation}>
                <Icon name="plus" size={16} />
                Première affectation
              </button>
            }
          />
        ) : null
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Camion</th>
                <th>Rôle</th>
                <th>Chauffeur</th>
                <th>Motoboy</th>
                <th>Début</th>
                <th>Fin</th>
                <th>État</th>
                <th className="actions"></th>
              </tr>
            </thead>
            <tbody>
              {affectationsAffichees.map((a) => {
                const camion = camionById[a.camion_id];
                const chauffeur = chauffeurById[a.chauffeur_id];
                const motoboy = a.motoboy_id ? motoboyById[a.motoboy_id] : null;
                const estActive = !a.date_fin || a.date_fin >= today;
                return (
                  <tr key={a.id}>
                    <td className="numero">{camion ? camion.numero : '—'}</td>
                    <td>
                      <span className={`badge ${(a.role || 'titulaire') === 'titulaire' ? 'badge-actif' : 'badge-encours'}`}>
                        {(a.role || 'titulaire') === 'titulaire' ? 'Titulaire' : 'Mercenaire'}
                      </span>
                    </td>
                    <td>
                      {chauffeur ? (
                        <span>
                          {chauffeur.nom_complet}
                          <span className={`badge badge-type-${chauffeur.type}`} style={{ marginLeft: 6 }}>
                            {chauffeur.type}
                          </span>
                        </span>
                      ) : '—'}
                    </td>
                    <td>{motoboy ? motoboy.nom_complet : <span className="muted">—</span>}</td>
                    <td>{a.date_debut}</td>
                    <td>{a.date_fin || <span className="muted">en cours</span>}</td>
                    <td>
                      <span className={`badge ${estActive ? 'badge-actif' : 'badge-inactif'}`}>
                        {estActive ? 'Active' : 'Archivée'}
                      </span>
                    </td>
                    <td className="actions">
                      <button className="btn-icon" onClick={() => ouvrirEdition(a)} title="Modifier">
                        <Icon name="edit" size={16} />
                      </button>
                      {estActive && (
                        <button
                          className="btn-icon"
                          onClick={() => cloturer(a)}
                          title="Clôturer aujourd'hui"
                        >
                          <Icon name="check" size={16} />
                        </button>
                      )}
                      <button
                        className="btn-icon danger"
                        onClick={() => supprimer(a)}
                        title="Supprimer"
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
      )}

      <Modal
        open={modalOuvert}
        onClose={() => setModalOuvert(false)}
        title={editId ? 'Modifier l\'affectation' : 'Nouvelle affectation'}
        footer={
          <>
            <button className="btn" onClick={() => setModalOuvert(false)} disabled={enCours}>
              Annuler
            </button>
            <button className="btn btn-primary" onClick={soumettre} disabled={enCours}>
              {enCours ? 'Enregistrement…' : editId ? 'Enregistrer' : 'Créer l\'affectation'}
            </button>
          </>
        }
      >
        <form onSubmit={soumettre} className="form">
          <Field label="Camion" required error={erreurs.camion_id}>
            <Select
              value={form.camion_id}
              onChange={(v) => changer('camion_id', v)}
              options={optionsCamions}
              placeholder="Choisir un camion"
            />
          </Field>

          <Field
            label="Rôle"
            required
            hint="Chaque camion peut avoir un titulaire ET un mercenaire actifs en même temps (ils alternent les jours)"
          >
            <div className="radio-row" style={{ display: 'flex', gap: 16 }}>
              <label className="checkbox-row">
                <input
                  type="radio"
                  name="role"
                  checked={form.role === 'titulaire'}
                  onChange={() => changer('role', 'titulaire')}
                />
                <span>Titulaire (chauffeur principal)</span>
              </label>
              <label className="checkbox-row">
                <input
                  type="radio"
                  name="role"
                  checked={form.role === 'mercenaire'}
                  onChange={() => changer('role', 'mercenaire')}
                />
                <span>Mercenaire (chauffeur de relais)</span>
              </label>
            </div>
          </Field>

          <div className="form-row">
            <Field label="Chauffeur" required error={erreurs.chauffeur_id}>
              <Select
                value={form.chauffeur_id}
                onChange={(v) => changer('chauffeur_id', v)}
                options={optionsChauffeurs}
                placeholder="Choisir un chauffeur"
              />
            </Field>
            <Field
              label="Motoboy"
              hint="Auto-rempli depuis le chauffeur choisi si rattaché"
            >
              <Select
                value={form.motoboy_id}
                onChange={(v) => changer('motoboy_id', v)}
                options={optionsMotoboys}
                placeholder="Aucun motoboy"
              />
            </Field>
          </div>

          <div className="form-row">
            <Field label="Date de début" required error={erreurs.date_debut}>
              <Input
                type="date"
                value={form.date_debut}
                onChange={(v) => changer('date_debut', v)}
              />
            </Field>
            <Field
              label="Date de fin"
              hint="Laisser vide si l'affectation est toujours en cours"
              error={erreurs.date_fin}
            >
              <Input
                type="date"
                value={form.date_fin}
                onChange={(v) => changer('date_fin', v)}
              />
            </Field>
          </div>

          <Field label="Commentaire">
            <Textarea
              value={form.commentaire}
              onChange={(v) => changer('commentaire', v)}
              placeholder="Raison du changement, remarque..."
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
