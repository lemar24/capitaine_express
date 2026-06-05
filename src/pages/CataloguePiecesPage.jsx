import { useEffect, useMemo, useState } from 'react';
import { piecesApi } from '../api';
import Modal from '../components/Modal';
import { Field, Input, NumberInput, Select, Textarea } from '../components/Form';
import EmptyState from '../components/EmptyState';
import Toast from '../components/Toast';
import Icon from '../components/Icon';

const FORM_VIDE = {
  nom: '',
  categorie: 'mecanique',
  unite: 'piece',
  prix_actuel: null,
  description: '',
  statut: 'actif',
};

const CATEGORIES = [
  { value: 'mecanique', label: 'Mécanique' },
  { value: 'electrique', label: 'Électrique' },
  { value: 'fluide', label: 'Fluide / huile' },
  { value: 'carrosserie', label: 'Carrosserie' },
  { value: 'consommable', label: 'Consommable' },
  { value: 'outil', label: 'Outil' },
  { value: 'autre', label: 'Autre' },
];

const UNITES = [
  { value: 'piece', label: 'Pièce' },
  { value: 'litre', label: 'Litre' },
  { value: 'kg', label: 'Kilogramme' },
  { value: 'metre', label: 'Mètre' },
  { value: 'lot', label: 'Lot' },
];

export default function CataloguePiecesPage() {
  const [pieces, setPieces] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [modalOuvert, setModalOuvert] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(FORM_VIDE);
  const [erreurs, setErreurs] = useState({});
  const [enCours, setEnCours] = useState(false);
  const [toast, setToast] = useState({ open: false, type: 'success', message: '' });
  const [filtreCategorie, setFiltreCategorie] = useState('toutes');
  const [recherche, setRecherche] = useState('');

  async function charger() {
    setChargement(true);
    try {
      const data = await piecesApi.list();
      setPieces(data);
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
      categorie: p.categorie || 'autre',
      unite: p.unite || 'piece',
      prix_actuel: p.prix_actuel,
      description: p.description || '',
      statut: p.statut || 'actif',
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
    if (form.prix_actuel == null || form.prix_actuel < 0)
      errs.prix_actuel = 'Le prix est obligatoire et doit être positif';
    setErreurs(errs);
    return Object.keys(errs).length === 0;
  }

  async function soumettre(e) {
    e?.preventDefault();
    if (!valider()) return;
    setEnCours(true);
    try {
      if (editId) {
        await piecesApi.update(editId, form);
        setToast({ open: true, type: 'success', message: `${form.nom} mis à jour` });
      } else {
        await piecesApi.create(form);
        setToast({ open: true, type: 'success', message: `${form.nom} ajouté au catalogue` });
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
    if (!confirm(`Désactiver "${p.nom}" du catalogue ? L'historique des achats reste conservé.`))
      return;
    try {
      await piecesApi.retire(p.id);
      setToast({ open: true, type: 'success', message: `${p.nom} désactivé` });
      charger();
    } catch (err) {
      setToast({ open: true, type: 'error', message: err.message });
    }
  }

  const piecesFiltrees = useMemo(() => {
    let result = pieces;
    if (filtreCategorie !== 'toutes') {
      result = result.filter((p) => p.categorie === filtreCategorie);
    }
    if (recherche.trim()) {
      const q = recherche.toLowerCase();
      result = result.filter((p) => p.nom.toLowerCase().includes(q));
    }
    return result;
  }, [pieces, filtreCategorie, recherche]);

  const categoriesAvecCompte = useMemo(() => {
    const compte = {};
    pieces.forEach((p) => {
      compte[p.categorie] = (compte[p.categorie] || 0) + 1;
    });
    return CATEGORIES.filter((c) => compte[c.value] > 0).map((c) => ({
      ...c,
      count: compte[c.value],
    }));
  }, [pieces]);

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="page-title">Catalogue des pièces</h1>
          <p className="page-subtitle">
            {pieces.length} pièce{pieces.length > 1 ? 's' : ''} avec leurs prix par défaut. Modifiables par la direction uniquement.
          </p>
        </div>
        <button className="btn btn-primary" onClick={ouvrirCreation}>
          <Icon name="plus" size={16} />
          Nouvelle pièce
        </button>
      </header>

      <div className="search-bar">
        <Icon name="search" size={16} />
        <input
          type="text"
          placeholder="Rechercher une pièce par nom…"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          className="search-input"
        />
      </div>

      {pieces.length > 0 && (
        <div className="filter-bar">
          <button
            className={`filter-chip ${filtreCategorie === 'toutes' ? 'is-active' : ''}`}
            onClick={() => setFiltreCategorie('toutes')}
          >
            Toutes ({pieces.length})
          </button>
          {categoriesAvecCompte.map((c) => (
            <button
              key={c.value}
              className={`filter-chip ${filtreCategorie === c.value ? 'is-active' : ''}`}
              onClick={() => setFiltreCategorie(c.value)}
            >
              {c.label} ({c.count})
            </button>
          ))}
        </div>
      )}

      {chargement ? (
        <div className="loader">Chargement…</div>
      ) : piecesFiltrees.length === 0 ? (
        <EmptyState
          icon="wrench"
          title={recherche ? 'Aucun résultat' : 'Aucune pièce'}
          message={
            recherche
              ? 'Aucune pièce ne correspond à ta recherche.'
              : 'Ajoute des pièces au catalogue pour pouvoir les utiliser dans les dépenses journalières.'
          }
          action={
            !recherche && (
              <button className="btn btn-primary" onClick={ouvrirCreation}>
                <Icon name="plus" size={16} />
                Première pièce
              </button>
            )
          }
        />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Nom</th>
                <th>Catégorie</th>
                <th>Unité</th>
                <th className="num">Prix actuel</th>
                <th className="actions"></th>
              </tr>
            </thead>
            <tbody>
              {piecesFiltrees.map((p) => (
                <tr key={p.id}>
                  <td className="numero">{p.nom}</td>
                  <td>
                    <span className="muted">
                      {CATEGORIES.find((c) => c.value === p.categorie)?.label || p.categorie}
                    </span>
                  </td>
                  <td>{UNITES.find((u) => u.value === p.unite)?.label || p.unite}</td>
                  <td className="num">
                    {p.prix_actuel ? `${p.prix_actuel.toLocaleString('fr-FR')} FCFA` : <span className="muted">à définir</span>}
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
        title={editId ? 'Modifier la pièce' : 'Nouvelle pièce'}
        footer={
          <>
            <button className="btn" onClick={() => setModalOuvert(false)} disabled={enCours}>
              Annuler
            </button>
            <button className="btn btn-primary" onClick={soumettre} disabled={enCours}>
              {enCours ? 'Enregistrement…' : editId ? 'Enregistrer' : 'Ajouter au catalogue'}
            </button>
          </>
        }
      >
        <form onSubmit={soumettre} className="form">
          <Field label="Nom de la pièce" required error={erreurs.nom}>
            <Input value={form.nom} onChange={(v) => changer('nom', v)} autoFocus placeholder="Filtre à huile, gougeon, batterie..." />
          </Field>

          <div className="form-row">
            <Field label="Catégorie">
              <Select
                value={form.categorie}
                onChange={(v) => changer('categorie', v)}
                options={CATEGORIES}
                placeholder="Choisir une catégorie"
              />
            </Field>
            <Field label="Unité">
              <Select
                value={form.unite}
                onChange={(v) => changer('unite', v)}
                options={UNITES}
                placeholder="Choisir une unité"
              />
            </Field>
          </div>

          <Field
            label="Prix actuel"
            required
            error={erreurs.prix_actuel}
            hint="Prix par défaut. Modifiable à chaque achat si différent."
          >
            <NumberInput
              value={form.prix_actuel}
              onChange={(v) => changer('prix_actuel', v)}
              suffix="FCFA"
              step="500"
            />
          </Field>

          <Field label="Description">
            <Textarea
              value={form.description}
              onChange={(v) => changer('description', v)}
              placeholder="Précisions, fournisseur habituel, référence..."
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
