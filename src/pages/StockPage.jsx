import { useEffect, useState, useCallback } from 'react';
import { stockApi, camionsApi } from '../api';
import Modal from '../components/Modal';
import { Field, Input, NumberInput, Select, Textarea } from '../components/Form';
import EmptyState from '../components/EmptyState';
import Toast from '../components/Toast';
import Icon from '../components/Icon';

const fmt = (n) => (n == null ? '0' : Math.round(n).toLocaleString('fr-FR'));
const aujourdhui = () => new Date().toISOString().slice(0, 10);
const formatDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
};

export default function StockPage() {
  const [articles, setArticles] = useState([]);
  const [mouvements, setMouvements] = useState([]);
  const [camions, setCamions] = useState([]);
  const [resume, setResume] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [toast, setToast] = useState({ open: false, type: 'success', message: '' });

  // Modals
  const [articleModal, setArticleModal] = useState({ open: false, edition: null });
  const [achatModal, setAchatModal] = useState({ open: false, article: null });
  const [sortieModal, setSortieModal] = useState({ open: false, article: null });
  const [historiqueArticle, setHistoriqueArticle] = useState(null);

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const [a, m, c, r] = await Promise.all([
        stockApi.articles(),
        stockApi.mouvements(),
        camionsApi.list().catch(() => []),
        stockApi.resume().catch(() => null),
      ]);
      setArticles(a);
      setMouvements(m);
      setCamions(c.filter((x) => x.statut !== 'retire'));
      setResume(r);
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  function notifier(type, message) {
    setToast({ open: true, type, message });
  }

  const articlesFiltres = historiqueArticle
    ? mouvements.filter((m) => m.article_id === historiqueArticle.id)
    : mouvements;

  return (
    <div className="page page-large">
      <header className="page-header">
        <div>
          <h1 className="page-title">Stock & pièces</h1>
          <p className="page-subtitle">
            Achats, entrées et sorties des pièces et consommables.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" onClick={() => setArticleModal({ open: true, edition: null })}>
            <Icon name="plus" size={14} />
            Nouvel article
          </button>
          <button className="btn btn-primary" onClick={() => setAchatModal({ open: true, article: null })}>
            <Icon name="plus" size={14} />
            Enregistrer un achat
          </button>
        </div>
      </header>

      {/* KPIs */}
      {resume && (
        <div className="kpi-row">
          <div className="kpi-card">
            <div className="kpi-label">Articles suivis</div>
            <div className="kpi-value">{resume.nb_articles}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Valeur du stock</div>
            <div className="kpi-value">{fmt(resume.valeur_stock)} FCFA</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Achats ce mois</div>
            <div className="kpi-value">{fmt(resume.achats_mois)} FCFA</div>
          </div>
          <div className={`kpi-card ${resume.nb_en_alerte > 0 ? 'kpi-card-alerte' : ''}`}>
            <div className="kpi-label">Articles en alerte</div>
            <div className="kpi-value">{resume.nb_en_alerte}</div>
          </div>
        </div>
      )}

      {chargement ? (
        <div className="loader">Chargement…</div>
      ) : (
        <>
          {/* Articles en stock */}
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Articles en stock</h2>
            {articles.length === 0 ? (
              <EmptyState
                icon="box"
                title="Aucun article"
                message="Crée un article puis enregistre un achat pour le mettre en stock."
              />
            ) : (
              <table className="rapport-table">
                <thead>
                  <tr>
                    <th>Article</th>
                    <th>Catégorie</th>
                    <th className="num">En stock</th>
                    <th className="num">Prix moyen</th>
                    <th className="num">Valeur</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {articles.map((a) => {
                    const enAlerte = (a.seuil_alerte || 0) > 0 && (a.stock_actuel || 0) <= a.seuil_alerte;
                    return (
                      <tr key={a.id}>
                        <td>
                          <strong>{a.nom}</strong>
                          {enAlerte && <span className="badge badge-pasdemarre" style={{ marginLeft: 6 }}>stock bas</span>}
                          {a.commentaire && <div className="muted" style={{ fontSize: 12 }}>{a.commentaire}</div>}
                        </td>
                        <td className="muted">{a.categorie || '—'}</td>
                        <td className="num">
                          <strong className={enAlerte ? 'rapport-benefice negatif' : ''}>{fmt(a.stock_actuel)}</strong>
                          <span className="muted"> {a.unite}</span>
                        </td>
                        <td className="num">{fmt(a.prix_moyen)} FCFA</td>
                        <td className="num">{fmt((a.stock_actuel || 0) * (a.prix_moyen || 0))} FCFA</td>
                        <td>
                          <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                            <button className="btn btn-sm" onClick={() => setAchatModal({ open: true, article: a })} title="Acheter (entrée)">
                              + Achat
                            </button>
                            <button className="btn btn-sm" onClick={() => setSortieModal({ open: true, article: a })} title="Sortir du stock" disabled={(a.stock_actuel || 0) <= 0}>
                              − Sortie
                            </button>
                            <button className="btn btn-sm" onClick={() => setHistoriqueArticle(historiqueArticle?.id === a.id ? null : a)} title="Historique">
                              <Icon name="list" size={12} />
                            </button>
                            <button className="btn btn-sm" onClick={() => setArticleModal({ open: true, edition: a })} title="Modifier">
                              <Icon name="edit" size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Mouvements */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ marginTop: 0 }}>
                {historiqueArticle ? `Mouvements — ${historiqueArticle.nom}` : 'Mouvements récents'}
              </h2>
              {historiqueArticle && (
                <button className="btn btn-sm" onClick={() => setHistoriqueArticle(null)}>
                  Voir tous les mouvements
                </button>
              )}
            </div>
            {articlesFiltres.length === 0 ? (
              <div className="detail-section-empty">Aucun mouvement enregistré.</div>
            ) : (
              <table className="rapport-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Article</th>
                    <th>Type</th>
                    <th className="num">Quantité</th>
                    <th className="num">Coût</th>
                    <th>Camion</th>
                    <th>Motif / Fournisseur</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {articlesFiltres.map((m) => (
                    <tr key={m.id}>
                      <td>{formatDate(m.date_mouvement)}</td>
                      <td>{m.article_nom}</td>
                      <td>
                        <span className={`badge ${m.type === 'entree' ? 'badge-actif' : 'badge-encours'}`}>
                          {m.type === 'entree' ? 'Achat' : 'Sortie'}
                        </span>
                      </td>
                      <td className="num">
                        {m.type === 'entree' ? '+' : '−'}{fmt(m.quantite)} {m.unite}
                      </td>
                      <td className="num">{m.cout_total ? fmt(m.cout_total) + ' FCFA' : '—'}</td>
                      <td>{m.camion_numero ? <strong>{m.camion_numero}</strong> : <span className="muted">—</span>}</td>
                      <td className="muted">
                        {m.type === 'entree'
                          ? (m.fournisseur || '—')
                          : (m.motif || '—')}
                      </td>
                      <td>
                        <button className="btn btn-sm btn-danger" onClick={async () => {
                          if (!confirm('Supprimer ce mouvement ? Le stock sera réajusté.')) return;
                          try { await stockApi.supprimerMouvement(m.id); notifier('success', 'Mouvement supprimé'); charger(); }
                          catch (e) { notifier('error', e.message); }
                        }} title="Supprimer">
                          <Icon name="trash" size={12} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {/* Modals */}
      <ArticleModal
        state={articleModal}
        onClose={() => setArticleModal({ open: false, edition: null })}
        onSaved={() => { setArticleModal({ open: false, edition: null }); charger(); notifier('success', 'Article enregistré'); }}
        onError={(m) => notifier('error', m)}
      />
      <AchatModal
        state={achatModal}
        articles={articles}
        onClose={() => setAchatModal({ open: false, article: null })}
        onSaved={() => { setAchatModal({ open: false, article: null }); charger(); notifier('success', 'Achat enregistré, stock mis à jour'); }}
        onError={(m) => notifier('error', m)}
      />
      <SortieModal
        state={sortieModal}
        articles={articles}
        camions={camions}
        onClose={() => setSortieModal({ open: false, article: null })}
        onSaved={() => { setSortieModal({ open: false, article: null }); charger(); notifier('success', 'Sortie enregistrée'); }}
        onError={(m) => notifier('error', m)}
      />

      <Toast open={toast.open} type={toast.type} message={toast.message} onClose={() => setToast({ ...toast, open: false })} />
    </div>
  );
}

// ============================================================
// Modal article (création / édition)
// ============================================================

function ArticleModal({ state, onClose, onSaved, onError }) {
  const { open, edition } = state;
  const [form, setForm] = useState({ nom: '', categorie: '', unite: 'pièce', seuil_alerte: 0, stock_initial: 0, prix_moyen: 0, commentaire: '' });
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    if (open) {
      if (edition) {
        setForm({
          nom: edition.nom || '',
          categorie: edition.categorie || '',
          unite: edition.unite || 'pièce',
          seuil_alerte: edition.seuil_alerte || 0,
          stock_initial: edition.stock_actuel || 0,
          prix_moyen: edition.prix_moyen || 0,
          commentaire: edition.commentaire || '',
        });
      } else {
        setForm({ nom: '', categorie: '', unite: 'pièce', seuil_alerte: 0, stock_initial: 0, prix_moyen: 0, commentaire: '' });
      }
    }
  }, [open, edition]);

  async function soumettre(e) {
    e?.preventDefault();
    if (!form.nom) { onError('Le nom est obligatoire'); return; }
    setEnCours(true);
    try {
      if (edition) await stockApi.modifierArticle(edition.id, form);
      else await stockApi.creerArticle(form);
      onSaved();
    } catch (err) { onError(err.message); } finally { setEnCours(false); }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={edition ? "Modifier l'article" : 'Nouvel article'}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={enCours}>Annuler</button>
          <button className="btn btn-primary" onClick={soumettre} disabled={enCours}>
            {enCours ? 'Enregistrement…' : edition ? 'Enregistrer' : 'Créer'}
          </button>
        </>
      }
    >
      <form onSubmit={soumettre} className="form">
        <Field label="Nom de l'article" required>
          <Input value={form.nom} onChange={(v) => setForm((f) => ({ ...f, nom: v }))} placeholder="ex: Filtre à huile" autoFocus />
        </Field>
        <div className="form-row">
          <Field label="Catégorie">
            <Input value={form.categorie} onChange={(v) => setForm((f) => ({ ...f, categorie: v }))} placeholder="ex: Moteur, Pneumatique" />
          </Field>
          <Field label="Unité">
            <Input value={form.unite} onChange={(v) => setForm((f) => ({ ...f, unite: v }))} placeholder="pièce, litre, kg…" />
          </Field>
        </div>
        <Field label="Seuil d'alerte" hint="Reçois une alerte quand le stock passe sous ce niveau (0 = pas d'alerte)">
          <NumberInput value={form.seuil_alerte} onChange={(v) => setForm((f) => ({ ...f, seuil_alerte: v }))} />
        </Field>
        {!edition && (
          <div className="form-row">
            <Field label="Stock initial" hint="Quantité déjà en stock aujourd'hui">
              <NumberInput value={form.stock_initial} onChange={(v) => setForm((f) => ({ ...f, stock_initial: v }))} />
            </Field>
            <Field label="Prix moyen unitaire" hint="Valeur estimée par unité">
              <NumberInput value={form.prix_moyen} onChange={(v) => setForm((f) => ({ ...f, prix_moyen: v }))} suffix="FCFA" />
            </Field>
          </div>
        )}
        <Field label="Commentaire">
          <Textarea value={form.commentaire} onChange={(v) => setForm((f) => ({ ...f, commentaire: v }))} />
        </Field>
      </form>
    </Modal>
  );
}

// ============================================================
// Modal achat (entrée de stock)
// ============================================================

function AchatModal({ state, articles, onClose, onSaved, onError }) {
  const { open, article } = state;
  const [form, setForm] = useState({ article_id: '', quantite: 1, prix_unitaire: null, fournisseur: '', date_mouvement: aujourdhui(), commentaire: '' });
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({
        article_id: article?.id || '',
        quantite: 1,
        prix_unitaire: article?.prix_moyen || null,
        fournisseur: '',
        date_mouvement: aujourdhui(),
        commentaire: '',
      });
    }
  }, [open, article]);

  const coutTotal = (form.quantite || 0) * (form.prix_unitaire || 0);

  async function soumettre(e) {
    e?.preventDefault();
    if (!form.article_id) { onError('Choisir un article'); return; }
    if (!form.quantite || form.quantite <= 0) { onError('Quantité invalide'); return; }
    setEnCours(true);
    try {
      await stockApi.achat(form);
      onSaved();
    } catch (err) { onError(err.message); } finally { setEnCours(false); }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Enregistrer un achat (entrée en stock)"
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={enCours}>Annuler</button>
          <button className="btn btn-primary" onClick={soumettre} disabled={enCours}>
            {enCours ? 'Enregistrement…' : 'Enregistrer l\'achat'}
          </button>
        </>
      }
    >
      <form onSubmit={soumettre} className="form">
        <Field label="Article" required>
          <Select
            value={form.article_id}
            onChange={(v) => setForm((f) => ({ ...f, article_id: v }))}
            options={articles.map((a) => ({ value: a.id, label: `${a.nom} (${fmt(a.stock_actuel)} ${a.unite} en stock)` }))}
            placeholder="Choisir un article"
            autoFocus
          />
        </Field>
        <div className="form-row">
          <Field label="Quantité achetée" required>
            <NumberInput value={form.quantite} onChange={(v) => setForm((f) => ({ ...f, quantite: v }))} min="0" />
          </Field>
          <Field label="Prix unitaire" required>
            <NumberInput value={form.prix_unitaire} onChange={(v) => setForm((f) => ({ ...f, prix_unitaire: v }))} suffix="FCFA" step="1000" />
          </Field>
        </div>
        <div className="form-row">
          <Field label="Fournisseur">
            <Input value={form.fournisseur} onChange={(v) => setForm((f) => ({ ...f, fournisseur: v }))} placeholder="ex: Quincaillerie centrale" />
          </Field>
          <Field label="Date d'achat" required>
            <input type="date" className="select-natif" value={form.date_mouvement} onChange={(e) => setForm((f) => ({ ...f, date_mouvement: e.target.value }))} />
          </Field>
        </div>
        <Field label="Commentaire">
          <Textarea value={form.commentaire} onChange={(v) => setForm((f) => ({ ...f, commentaire: v }))} />
        </Field>
        <div className="modal-resume">
          <div>Coût total de l'achat : <strong>{fmt(coutTotal)} FCFA</strong></div>
          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>Ce montant est compté comme une dépense d'approvisionnement.</div>
        </div>
      </form>
    </Modal>
  );
}

// ============================================================
// Modal sortie de stock
// ============================================================

function SortieModal({ state, articles, camions, onClose, onSaved, onError }) {
  const { open, article } = state;
  const [form, setForm] = useState({ article_id: '', quantite: 1, motif: '', camion_id: '', date_mouvement: aujourdhui(), commentaire: '' });
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({ article_id: article?.id || '', quantite: 1, motif: '', camion_id: '', date_mouvement: aujourdhui(), commentaire: '' });
    }
  }, [open, article]);

  const articleChoisi = articles.find((a) => a.id === Number(form.article_id));
  const stockDispo = articleChoisi?.stock_actuel || 0;

  async function soumettre(e) {
    e?.preventDefault();
    if (!form.article_id) { onError('Choisir un article'); return; }
    if (!form.camion_id) { onError('Sélectionner le camion concerné par la sortie'); return; }
    if (!form.quantite || form.quantite <= 0) { onError('Quantité invalide'); return; }
    if (form.quantite > stockDispo) { onError(`Stock insuffisant : ${fmt(stockDispo)} ${articleChoisi?.unite} disponible`); return; }
    setEnCours(true);
    try {
      await stockApi.sortie(form);
      onSaved();
    } catch (err) { onError(err.message); } finally { setEnCours(false); }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Sortie de stock (utilisation)"
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={enCours}>Annuler</button>
          <button className="btn btn-primary" onClick={soumettre} disabled={enCours}>
            {enCours ? 'Enregistrement…' : 'Enregistrer la sortie'}
          </button>
        </>
      }
    >
      <form onSubmit={soumettre} className="form">
        <Field label="Article" required>
          <Select
            value={form.article_id}
            onChange={(v) => setForm((f) => ({ ...f, article_id: v }))}
            options={articles.filter((a) => (a.stock_actuel || 0) > 0).map((a) => ({ value: a.id, label: `${a.nom} (${fmt(a.stock_actuel)} ${a.unite})` }))}
            placeholder="Choisir un article"
            autoFocus
          />
        </Field>
        <Field label="Quantité utilisée" required hint={articleChoisi ? `${fmt(stockDispo)} ${articleChoisi.unite} en stock` : ''}>
          <NumberInput value={form.quantite} onChange={(v) => setForm((f) => ({ ...f, quantite: v }))} min="0" />
        </Field>
        <div className="form-row">
          <Field label="Camion concerné" required hint="Indique pour quel camion la pièce sort du stock">
            <Select
              value={form.camion_id}
              onChange={(v) => setForm((f) => ({ ...f, camion_id: v }))}
              options={camions.map((c) => ({ value: c.id, label: c.numero }))}
              placeholder="Sélectionner un camion"
            />
          </Field>
          <Field label="Date" required>
            <input type="date" className="select-natif" value={form.date_mouvement} onChange={(e) => setForm((f) => ({ ...f, date_mouvement: e.target.value }))} />
          </Field>
        </div>
        <Field label="Motif">
          <Input value={form.motif} onChange={(v) => setForm((f) => ({ ...f, motif: v }))} placeholder="ex: Réparation moteur, entretien" />
        </Field>
        <Field label="Commentaire">
          <Textarea value={form.commentaire} onChange={(v) => setForm((f) => ({ ...f, commentaire: v }))} />
        </Field>
      </form>
    </Modal>
  );
}
