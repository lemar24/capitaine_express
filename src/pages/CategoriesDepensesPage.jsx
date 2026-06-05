import { useEffect, useState, useCallback } from 'react';
import { categoriesDepensesApi } from '../api';
import Modal from '../components/Modal';
import { Field, Input, Select } from '../components/Form';
import EmptyState from '../components/EmptyState';
import Toast from '../components/Toast';
import Icon from '../components/Icon';

const GROUPES = [
  { value: 'achat_sable', label: 'Sur achat sable (carburant, frais de route, sable carrière)' },
  { value: 'materiel', label: 'Achat matériel / pièces' },
  { value: 'entretien', label: 'Entretien / visite technique' },
  { value: 'remuneration', label: 'Rémunération / main d\'œuvre' },
  { value: 'pneus_jantes', label: 'Pneus et jantes' },
  { value: 'autre', label: 'Autre' },
];

const LIBELLE_GROUPE = Object.fromEntries(GROUPES.map((g) => [g.value, g.label.split(' (')[0]]));

export default function CategoriesDepensesPage() {
  const [categories, setCategories] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [toast, setToast] = useState({ open: false, type: 'success', message: '' });
  const [modal, setModal] = useState({ open: false, edition: null });
  const [libelle, setLibelle] = useState('');
  const [groupe, setGroupe] = useState('autre');
  const [enCours, setEnCours] = useState(false);

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      setCategories(await categoriesDepensesApi.list());
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  function ouvrir(edition = null) {
    setLibelle(edition?.libelle || '');
    setGroupe(edition?.groupe || 'autre');
    setModal({ open: true, edition });
  }

  async function soumettre(e) {
    e?.preventDefault();
    if (!libelle.trim()) { setToast({ open: true, type: 'error', message: 'Saisir un libellé' }); return; }
    setEnCours(true);
    try {
      if (modal.edition) await categoriesDepensesApi.modifier(modal.edition.id, { libelle, groupe });
      else await categoriesDepensesApi.creer({ libelle, groupe });
      setModal({ open: false, edition: null });
      setToast({ open: true, type: 'success', message: 'Catégorie enregistrée' });
      charger();
    } catch (err) {
      setToast({ open: true, type: 'error', message: err.message });
    } finally {
      setEnCours(false);
    }
  }

  async function supprimer(c) {
    if (!confirm(`Supprimer la catégorie "${c.libelle}" ? Les dépenses déjà enregistrées avec cette catégorie ne sont pas affectées.`)) return;
    try {
      await categoriesDepensesApi.supprimer(c.id);
      setToast({ open: true, type: 'success', message: 'Catégorie supprimée' });
      charger();
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="page-title">Catégories de dépenses</h1>
          <p className="page-subtitle">Gère les catégories proposées lors de la saisie d'une dépense.</p>
        </div>
        <button className="btn btn-primary" onClick={() => ouvrir(null)}>
          <Icon name="plus" size={14} />
          Nouvelle catégorie
        </button>
      </header>

      {chargement ? (
        <div className="loader">Chargement…</div>
      ) : categories.length === 0 ? (
        <EmptyState icon="tag" title="Aucune catégorie" message="Crée une première catégorie de dépense." />
      ) : (
        <div className="card">
          <table className="rapport-table">
            <thead>
              <tr>
                <th>Catégorie</th>
                <th>Groupe (rapport mensuel)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.libelle}</strong></td>
                  <td className="muted">{LIBELLE_GROUPE[c.groupe || 'autre'] || 'Autre'}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                      <button className="btn btn-sm" onClick={() => ouvrir(c)}>
                        <Icon name="edit" size={12} /> Modifier
                      </button>
                      <button className="btn btn-sm btn-danger" onClick={() => supprimer(c)}>
                        <Icon name="trash" size={12} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modal.open}
        onClose={() => setModal({ open: false, edition: null })}
        title={modal.edition ? 'Modifier la catégorie' : 'Nouvelle catégorie'}
        footer={
          <>
            <button className="btn" onClick={() => setModal({ open: false, edition: null })} disabled={enCours}>Annuler</button>
            <button className="btn btn-primary" onClick={soumettre} disabled={enCours}>
              {enCours ? 'Enregistrement…' : modal.edition ? 'Enregistrer' : 'Créer'}
            </button>
          </>
        }
      >
        <form onSubmit={soumettre} className="form">
          <Field label="Nom de la catégorie" required>
            <Input value={libelle} onChange={setLibelle} placeholder="ex: Gardiennage, Péage, Téléphone…" autoFocus />
          </Field>
          <Field label="Groupe (pour le rapport mensuel format comptable)" hint="Détermine dans quelle section apparaît la catégorie dans l'export Excel">
            <Select value={groupe} onChange={setGroupe} options={GROUPES} placeholder="Choisir un groupe" />
          </Field>
        </form>
      </Modal>

      <Toast open={toast.open} type={toast.type} message={toast.message} onClose={() => setToast({ ...toast, open: false })} />
    </div>
  );
}
