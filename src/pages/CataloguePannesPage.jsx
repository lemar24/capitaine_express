import { useEffect, useState } from 'react';
import { pannesApi, stockApi } from '../api';
import Modal from '../components/Modal';
import { Field, Input, NumberInput, Textarea, Select } from '../components/Form';
import EmptyState from '../components/EmptyState';
import Toast from '../components/Toast';
import Icon from '../components/Icon';

const FORM_VIDE = {
  nom: '',
  cout_standard: null,
  description: '',
  statut: 'actif',
  stock_article_id: null,
  creer_article_stock: false,
};

export default function CataloguePannesPage() {
  const [pannes, setPannes] = useState([]);
  const [articles, setArticles] = useState([]);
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
      const [data, arts] = await Promise.all([
        pannesApi.list(),
        stockApi.articles().catch(() => []),
      ]);
      setPannes(data);
      setArticles(arts || []);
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
      cout_standard: p.cout_standard,
      description: p.description || '',
      statut: p.statut || 'actif',
      stock_article_id: p.stock_article_id || null,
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
    if (form.cout_standard == null || form.cout_standard < 0)
      errs.cout_standard = 'Le coût est obligatoire et doit être positif (peut être 0)';
    setErreurs(errs);
    return Object.keys(errs).length === 0;
  }

  async function soumettre(e) {
    e?.preventDefault();
    if (!valider()) return;
    setEnCours(true);
    try {
      if (editId) {
        await pannesApi.update(editId, form);
        setToast({ open: true, type: 'success', message: `${form.nom} mis à jour` });
      } else {
        await pannesApi.create(form);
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
    if (!confirm(`Désactiver "${p.nom}" du catalogue des pannes ? L'historique reste conservé.`))
      return;
    try {
      await pannesApi.retire(p.id);
      setToast({ open: true, type: 'success', message: `${p.nom} désactivé` });
      charger();
    } catch (err) {
      setToast({ open: true, type: 'error', message: err.message });
    }
  }

  const sansPrix = pannes.filter((p) => !p.cout_standard).length;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="page-title">Catalogue des pannes</h1>
          <p className="page-subtitle">
            {pannes.length} type{pannes.length > 1 ? 's' : ''} de panne avec coût standard. Le coût se reporte automatiquement lors de la saisie d'une panne du jour.
          </p>
        </div>
        <button className="btn btn-primary" onClick={ouvrirCreation}>
          <Icon name="plus" size={16} />
          Nouveau type de panne
        </button>
      </header>

      {sansPrix > 0 && (
        <div className="callout callout-warning">
          <Icon name="alert" size={20} />
          <div>
            <strong>{sansPrix} panne{sansPrix > 1 ? 's sont sans coût standard' : ' est sans coût standard'}</strong>
            <p>
              Renseigne les coûts standards de tes pannes habituelles. Tu pourras toujours surcharger
              le coût ponctuellement au moment de la saisie.
            </p>
          </div>
        </div>
      )}

      {chargement ? (
        <div className="loader">Chargement…</div>
      ) : pannes.length === 0 ? (
        <EmptyState
          icon="alert"
          title="Aucun type de panne"
          message="Ajoute les types de pannes courants avec leur coût standard pour faciliter la saisie quotidienne."
          action={
            <button className="btn btn-primary" onClick={ouvrirCreation}>
              <Icon name="plus" size={16} />
              Premier type de panne
            </button>
          }
        />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Type de panne</th>
                <th>Description</th>
                <th className="num">Coût standard</th>
                <th className="actions"></th>
              </tr>
            </thead>
            <tbody>
              {pannes.map((p) => (
                <tr key={p.id}>
                  <td className="numero">{p.nom}</td>
                  <td>
                    {p.description ? (
                      <span className="muted">{p.description}</span>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td className="num">
                    {p.cout_standard ? (
                      `${p.cout_standard.toLocaleString('fr-FR')} FCFA`
                    ) : (
                      <span className="muted">à définir</span>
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
        title={editId ? 'Modifier le type de panne' : 'Nouveau type de panne'}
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
          <Field label="Nom de la panne" required error={erreurs.nom}>
            <Input
              value={form.nom}
              onChange={(v) => changer('nom', v)}
              autoFocus
              placeholder="Bougeons, ajente, tambour, filtre à huile..."
            />
          </Field>

          <Field
            label="Coût standard"
            required
            error={erreurs.cout_standard}
            hint="Coût habituel de réparation. Surchargeable lors de la saisie d'une panne."
          >
            <NumberInput
              value={form.cout_standard}
              onChange={(v) => changer('cout_standard', v)}
              suffix="FCFA"
              step="1000"
            />
          </Field>

          {/* Liaison stock - v0.22 : 2 options claires */}
          {!editId ? (
            <Field
              label="Lien avec le stock"
              hint="Quand cette panne sera enregistrée sur un camion, une sortie sera créée automatiquement dans le stock"
            >
              <div className="radio-row" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <label className="checkbox-row">
                  <input
                    type="radio"
                    name="liaison"
                    checked={!form.creer_article_stock && !form.stock_article_id}
                    onChange={() => setForm((f) => ({ ...f, creer_article_stock: false, stock_article_id: null }))}
                  />
                  <span>Aucun lien — la panne ne touche pas le stock</span>
                </label>
                <label className="checkbox-row">
                  <input
                    type="radio"
                    name="liaison"
                    checked={form.creer_article_stock}
                    onChange={() => setForm((f) => ({ ...f, creer_article_stock: true, stock_article_id: null }))}
                  />
                  <span>Créer un nouvel article de stock du même nom (sera ajouté avec 0 en stock)</span>
                </label>
                <label className="checkbox-row">
                  <input
                    type="radio"
                    name="liaison"
                    checked={!!form.stock_article_id}
                    onChange={() => setForm((f) => ({ ...f, creer_article_stock: false, stock_article_id: articles[0]?.id || null }))}
                  />
                  <span>Lier à un article existant :</span>
                </label>
                {form.stock_article_id && (
                  <Select
                    value={form.stock_article_id}
                    onChange={(v) => changer('stock_article_id', v ? Number(v) : null)}
                    options={articles.filter((a) => a.actif !== 0).map((a) => ({
                      value: a.id,
                      label: `${a.nom} (${a.stock_actuel ?? 0} ${a.unite || 'unité'} en stock)`,
                    }))}
                  />
                )}
              </div>
            </Field>
          ) : (
            <Field
              label="Article de stock associé"
              hint={form.stock_article_id
                ? "Quand cette panne sera enregistrée sur un camion, une sortie sera créée automatiquement."
                : "Aucun lien actuellement. Choisis un article ci-dessous pour activer la sortie automatique."}
            >
              <Select
                value={form.stock_article_id}
                onChange={(v) => changer('stock_article_id', v ? Number(v) : null)}
                options={articles.filter((a) => a.actif !== 0).map((a) => ({
                  value: a.id,
                  label: `${a.nom} (${a.stock_actuel ?? 0} ${a.unite || 'unité'} en stock)`,
                }))}
                placeholder="Aucun (panne sans lien stock)"
              />
              {form.stock_article_id && (
                <div className="callout callout-info" style={{ marginTop: 8 }}>
                  <Icon name="check" size={14} />
                  <span>Liaison active : la prochaine fois que tu enregistreras cette panne sur un camion, une sortie de stock sera créée automatiquement.</span>
                </div>
              )}
            </Field>
          )}

          <Field label="Description">
            <Textarea
              value={form.description}
              onChange={(v) => changer('description', v)}
              placeholder="Précisions sur la panne, pièces concernées, fournisseur habituel..."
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
