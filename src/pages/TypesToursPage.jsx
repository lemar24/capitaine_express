import { useEffect, useState } from 'react';
import { typesToursApi, partenairesApi } from '../api';
import Modal from '../components/Modal';
import { Field, Input, NumberInput, Select, Textarea } from '../components/Form';
import EmptyState from '../components/EmptyState';
import Toast from '../components/Toast';
import Icon from '../components/Icon';

const FORM_VIDE = {
  nom: '',
  description: '',
  prix_vente_defaut: null,
  cout_par_defaut: null,
  km_par_tour: 30,
  partenaire_id: '',
  est_pour_structure: 0,
  statut: 'actif',
};

export default function TypesToursPage() {
  const [types, setTypes] = useState([]);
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
      const [t, p] = await Promise.all([typesToursApi.list(), partenairesApi.list()]);
      setTypes(t);
      setPartenaires(p);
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

  function ouvrirEdition(t) {
    setEditId(t.id);
    setForm({
      nom: t.nom || '',
      description: t.description || '',
      prix_vente_defaut: t.prix_vente_defaut,
      cout_par_defaut: t.cout_par_defaut,
      km_par_tour: t.km_par_tour ?? 30,
      partenaire_id: t.partenaire_id || '',
      est_pour_structure: t.est_pour_structure || 0,
      statut: t.statut || 'actif',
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
    if (form.prix_vente_defaut != null && form.prix_vente_defaut < 0)
      errs.prix_vente_defaut = 'Doit être positif';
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
        partenaire_id: form.partenaire_id ? Number(form.partenaire_id) : null,
        est_pour_structure: form.est_pour_structure ? 1 : 0,
      };
      if (editId) {
        await typesToursApi.update(editId, payload);
        setToast({ open: true, type: 'success', message: `${form.nom} mis à jour` });
      } else {
        await typesToursApi.create(payload);
        setToast({ open: true, type: 'success', message: `${form.nom} créé` });
      }
      setModalOuvert(false);
      charger();
    } catch (err) {
      setToast({ open: true, type: 'error', message: err.message });
    } finally {
      setEnCours(false);
    }
  }

  async function retirer(t) {
    if (!confirm(`Désactiver le type "${t.nom}" ? L'historique reste conservé.`))
      return;
    try {
      await typesToursApi.retire(t.id);
      setToast({ open: true, type: 'success', message: `${t.nom} désactivé` });
      charger();
    } catch (err) {
      setToast({ open: true, type: 'error', message: err.message });
    }
  }

  const partenaireById = Object.fromEntries(partenaires.map((p) => [p.id, p]));
  const optionsPartenaires = partenaires
    .filter((p) => p.statut === 'actif')
    .map((p) => ({ value: p.id, label: p.nom }));

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="page-title">Types de tours</h1>
          <p className="page-subtitle">
            {types.length === 0
              ? 'Aucun type de tour configuré'
              : `${types.length} type${types.length > 1 ? 's' : ''} de tour disponible${types.length > 1 ? 's' : ''} pour la saisie quotidienne`}
          </p>
        </div>
        <button className="btn btn-primary" onClick={ouvrirCreation}>
          <Icon name="plus" size={16} />
          Nouveau type de tour
        </button>
      </header>

      {chargement ? (
        <div className="loader">Chargement…</div>
      ) : types.length === 0 ? (
        <EmptyState
          icon="tag"
          title="Aucun type de tour"
          message="Ajoute les différents types de tours réalisés : sable normal, BEAC, partenaire ACC, etc."
          action={
            <button className="btn btn-primary" onClick={ouvrirCreation}>
              <Icon name="plus" size={16} />
              Premier type de tour
            </button>
          }
        />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Nom</th>
                <th>Description</th>
                <th>Partenaire</th>
                <th className="num">Prix par défaut</th>
                <th>Pour structure</th>
                <th className="actions"></th>
              </tr>
            </thead>
            <tbody>
              {types.map((t) => {
                const partenaire = t.partenaire_id ? partenaireById[t.partenaire_id] : null;
                return (
                  <tr key={t.id}>
                    <td className="numero">{t.nom}</td>
                    <td>
                      {t.description ? (
                        <span className="muted">{t.description}</span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td>
                      {partenaire ? (
                        partenaire.nom
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td className="num">
                      {t.prix_vente_defaut ? (
                        `${t.prix_vente_defaut.toLocaleString('fr-FR')} FCFA`
                      ) : (
                        <span className="muted">à définir</span>
                      )}
                    </td>
                    <td>
                      {t.est_pour_structure ? (
                        <span className="badge badge-type-titulaire">Oui</span>
                      ) : (
                        <span className="muted">non</span>
                      )}
                    </td>
                    <td className="actions">
                      <button className="btn-icon" onClick={() => ouvrirEdition(t)} title="Modifier">
                        <Icon name="edit" size={16} />
                      </button>
                      <button className="btn-icon danger" onClick={() => retirer(t)} title="Désactiver">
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
        title={editId ? 'Modifier le type de tour' : 'Nouveau type de tour'}
        footer={
          <>
            <button className="btn" onClick={() => setModalOuvert(false)} disabled={enCours}>
              Annuler
            </button>
            <button className="btn btn-primary" onClick={soumettre} disabled={enCours}>
              {enCours ? 'Enregistrement…' : editId ? 'Enregistrer' : 'Créer le type de tour'}
            </button>
          </>
        }
      >
        <form onSubmit={soumettre} className="form">
          <Field label="Nom du type de tour" required error={erreurs.nom}>
            <Input
              value={form.nom}
              onChange={(v) => changer('nom', v)}
              autoFocus
              placeholder="Tour normal sable, Tour BEAC gravier..."
            />
          </Field>

          <Field label="Description">
            <Textarea
              value={form.description}
              onChange={(v) => changer('description', v)}
              placeholder="Précisions sur ce type de tour..."
            />
          </Field>

          <div className="form-row">
            <Field
              label="Partenaire associé"
              hint="Si le tour est effectué pour un partenaire spécifique"
            >
              <Select
                value={form.partenaire_id}
                onChange={(v) => changer('partenaire_id', v)}
                options={optionsPartenaires}
                placeholder="Aucun partenaire"
              />
            </Field>
            <Field
              label={form.partenaire_id ? "Prix de vente" : "Prix de vente par défaut"}
              error={erreurs.prix_vente_defaut}
              hint={form.partenaire_id ? "Prix négocié de vente au partenaire (CA par tour)" : "Prix de vente unitaire habituel"}
            >
              <NumberInput
                value={form.prix_vente_defaut}
                onChange={(v) => changer('prix_vente_defaut', v)}
                suffix="FCFA"
                step="10000"
              />
            </Field>
          </div>

          {form.partenaire_id && (
            <Field
              label="Prix par défaut (fond de brousse pour ce produit)"
              hint="Coût d'achat de la marchandise pour ce produit (sable, gravier, etc.). Si vide, on utilise le fond de brousse global (250 000 FCFA). À renseigner si ce produit a un coût différent."
            >
              <NumberInput
                value={form.cout_par_defaut}
                onChange={(v) => changer('cout_par_defaut', v)}
                suffix="FCFA"
                step="10000"
              />
              {form.prix_vente_defaut > 0 && (
                <div className="callout callout-info" style={{ marginTop: 8 }}>
                  <Icon name="info" size={14} />
                  <span>
                    Bénéfice direction par tour : <strong>{((form.prix_vente_defaut || 0) - (form.cout_par_defaut || 250000)).toLocaleString('fr-FR')} FCFA</strong>
                    {' '}(= {(form.prix_vente_defaut || 0).toLocaleString('fr-FR')} − {(form.cout_par_defaut || 250000).toLocaleString('fr-FR')})
                  </span>
                </div>
              )}
            </Field>
          )}

          <Field
            label="Kilométrage moyen par tour"
            hint="Distance habituelle pour un tour de ce type (aller-retour). Sert à vérifier que le compteur du camion est cohérent."
          >
            <NumberInput
              value={form.km_par_tour}
              onChange={(v) => changer('km_par_tour', v)}
              suffix="km"
              step="1"
              min="0"
            />
          </Field>

          <Field
            label="Pour le compte de la structure"
            hint="Coché si le versement va à la structure (pas au chauffeur)"
          >
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={!!form.est_pour_structure}
                onChange={(e) => changer('est_pour_structure', e.target.checked ? 1 : 0)}
              />
              <span>Ce tour est livré pour la structure ou un partenaire</span>
            </label>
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
