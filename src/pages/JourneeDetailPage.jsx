import { useEffect, useState, useCallback } from 'react';
import {
  journeesApi, toursApi, depensesApi, pannesJourApi, versementsApi,
  typesToursApi, piecesApi, pannesApi, partenairesApi, categoriesDepensesApi,
} from '../api';
import { useAuth } from '../contexts/AuthContext';
import Modal from '../components/Modal';
import { Field, Input, NumberInput, Select, Textarea } from '../components/Form';
import Toast from '../components/Toast';
import Icon from '../components/Icon';

const CATEGORIES_DEPENSES = [
  { value: 'achat_sable', label: 'Achat sable' },
  { value: 'carburant', label: 'Carburant' },
  { value: 'frais_route', label: 'Frais de route' },
  { value: 'piece', label: 'Pièce (catalogue)' },
  { value: 'entretien', label: 'Entretien' },
  { value: 'lavage', label: 'Lavage' },
  { value: 'vidange', label: 'Vidange' },
  { value: 'soudure', label: 'Soudure' },
  { value: 'remorquage', label: 'Remorquage' },
  { value: 'salaire', label: 'Salaire' },
  { value: 'main_oeuvre_mecanicien', label: 'M.O. mécanicien' },
  { value: 'main_oeuvre_electricien', label: 'M.O. électricien' },
  { value: 'autre', label: 'Autre' },
];

const MODES_PAIEMENT = [
  { value: 'cash', label: 'Espèces' },
  { value: 'orange_money', label: 'Orange Money' },
  { value: 'mtn_momo', label: 'MTN MoMo' },
  { value: 'virement', label: 'Virement bancaire' },
  { value: 'cheque', label: 'Chèque' },
  { value: 'mixte', label: 'Mixte' },
];

// 10 positions de pneus standard sur un camion 6x4 (truck à 10 roues)
const POSITIONS_PNEU = [
  { value: 'AVG', label: 'Avant gauche' },
  { value: 'AVD', label: 'Avant droit' },
  { value: 'MGE', label: 'Milieu gauche extérieur' },
  { value: 'MGI', label: 'Milieu gauche intérieur' },
  { value: 'MDI', label: 'Milieu droit intérieur' },
  { value: 'MDE', label: 'Milieu droit extérieur' },
  { value: 'ARGE', label: 'Arrière gauche extérieur' },
  { value: 'ARGI', label: 'Arrière gauche intérieur' },
  { value: 'ARDI', label: 'Arrière droit intérieur' },
  { value: 'ARDE', label: 'Arrière droit extérieur' },
];

const labelPosition = (val) => POSITIONS_PNEU.find((p) => p.value === val)?.label || val;

const fmt = (n) => (n || 0).toLocaleString('fr-FR');

export default function JourneeDetailPage({ camion_id, date, onRetour }) {
  const { user } = useAuth();
  const estDirection = user?.role === 'direction';
  const [detail, setDetail] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [typesTours, setTypesTours] = useState([]);
  const [pieces, setPieces] = useState([]);
  const [pannesCat, setPannesCat] = useState([]);
  const [partenaires, setPartenaires] = useState([]);
  const [categoriesDepenses, setCategoriesDepenses] = useState([]);
  const [toast, setToast] = useState({ open: false, type: 'success', message: '' });

  const [tourModal, setTourModal] = useState({ open: false, edition: null });
  const [depenseModal, setDepenseModal] = useState({ open: false, edition: null });
  const [panneModal, setPanneModal] = useState({ open: false, edition: null });

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const data = await journeesApi.byDate(date);
      const item = data.find((d) => d.camion.id === Number(camion_id));
      if (!item || !item.journee) {
        setToast({ open: true, type: 'error', message: 'Journée introuvable' });
        setChargement(false);
        return;
      }
      const detailComplet = await journeesApi.detail(item.journee.id);
      setDetail(detailComplet);
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    } finally {
      setChargement(false);
    }
  }, [camion_id, date]);

  useEffect(() => { charger(); }, [charger]);

  useEffect(() => {
    Promise.all([typesToursApi.list(), piecesApi.list(), pannesApi.list(), partenairesApi.list(), categoriesDepensesApi.list()])
      .then(([tt, p, pa, pt, cd]) => { setTypesTours(tt); setPieces(p); setPannesCat(pa); setPartenaires(pt); setCategoriesDepenses(cd); })
      .catch((e) => setToast({ open: true, type: 'error', message: e.message }));
  }, []);

  if (chargement || !detail) {
    return (
      <div className="page">
        <div className="loader">Chargement…</div>
      </div>
    );
  }

  const { journee, camion, chauffeur, motoboy, tours, depenses, pannes, versement, synthese } = detail;
  const estCloture = journee.statut === 'cloture';

  // Modele financier v0.21 (depuis la synthese serveur)
  // CA selon role : direction voit tout, saisisseuse hors partenaires
  const ca = estDirection ? (synthese?.ca_total ?? 0) : (synthese?.ca_normal ?? 0);
  const coutSable = estDirection ? (synthese?.cout_sable_total ?? 0) : (synthese?.cout_sable_normal ?? 0);
  const margeBrute = estDirection ? (synthese?.marge_brute_total ?? 0) : (synthese?.marge_brute_normal ?? 0);
  const totalDepenses = synthese?.depenses_total ?? depenses.reduce((s, d) => s + (d.montant || 0), 0);
  const coutPannes = synthese?.pannes_total ?? pannes.reduce((s, p) => s + (p.nombre || 1) * (p.cout || 0), 0);
  const versementAttendu = synthese?.versement_attendu ?? 0;
  // Benefice net unifie : direction avec partenaire, saisisseuse sans
  const beneficeNet = estDirection
    ? (synthese?.benefice_net ?? 0)
    : (synthese?.benefice_net_normal ?? 0);
  const beneficePartenaire = synthese?.benefice_partenaire ?? 0;
  const surplus = synthese?.surplus ?? 0;

  async function supprimerEntree(api, id, libelle) {
    if (!confirm(`Supprimer "${libelle}" ?`)) return;
    try {
      await api.supprimer(id);
      setToast({ open: true, type: 'success', message: 'Supprimé' });
      charger();
    } catch (err) {
      setToast({ open: true, type: 'error', message: err.message });
    }
  }

  async function cloturer() {
    if (!versement) {
      setToast({ open: true, type: 'error', message: 'Saisir le versement avant de clôturer' });
      return;
    }
    if (!confirm('Clôturer la journée ? La saisie sera verrouillée (réversible).')) return;
    try {
      await journeesApi.cloturer(journee.id);
      setToast({ open: true, type: 'success', message: 'Journée clôturée' });
      charger();
    } catch (err) {
      setToast({ open: true, type: 'error', message: err.message });
    }
  }

  async function rouvrir() {
    if (!confirm('Rouvrir la journée pour modifier la saisie ?')) return;
    try {
      await journeesApi.rouvrir(journee.id);
      setToast({ open: true, type: 'success', message: 'Journée rouverte' });
      charger();
    } catch (err) {
      setToast({ open: true, type: 'error', message: err.message });
    }
  }

  // enregistrerKm retire (v0.27) : le kilometrage se gere desormais dans le module dedie

  return (
    <div className="page page-large">
      <header className="page-header detail-header">
        <div>
          <button className="btn-link" onClick={onRetour}>
            <Icon name="chevronRight" size={14} className="flip-horizontal" />
            Retour aux camions
          </button>
          <h1 className="page-title">
            {camion.numero}
            {camion.immatriculation && <span className="muted"> · {camion.immatriculation}</span>}
          </h1>
          <p className="page-subtitle">
            {chauffeur ? (
              <>
                {chauffeur.nom_complet}
                <span className={`badge badge-type-${chauffeur.type}`} style={{ marginLeft: 6 }}>
                  {chauffeur.type}
                </span>
              </>
            ) : 'Sans chauffeur'}
            {motoboy && <> · motoboy {motoboy.nom_complet}</>}
          </p>
        </div>
        <div className="detail-header-actions">
          <span className={`badge ${estCloture ? 'badge-actif' : 'badge-encours'}`}>
            {estCloture ? 'Clôturée' : 'En cours'}
          </span>
          {estCloture ? (
            <button className="btn" onClick={rouvrir}>
              <Icon name="refresh" size={14} />
              Rouvrir
            </button>
          ) : (
            <button className="btn btn-primary" onClick={cloturer}>
              <Icon name="check" size={14} />
              Clôturer la journée
            </button>
          )}
        </div>
      </header>

      {/* Bandeau date proéminent : la saisisseuse sait toujours quel jour elle remplit */}
      <div className={`date-banner ${estCloture ? 'date-banner-cloture' : ''}`}>
        <Icon name="calendar" size={20} />
        <div>
          <div className="date-banner-label">Saisie de la journée du</div>
          <div className="date-banner-date">
            {new Date(date + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </div>
        </div>
        {estCloture && <span className="date-banner-tag">Journée clôturée — saisie verrouillée</span>}
      </div>

      {/* KPIs en haut */}
      <div className="kpi-row">
        <KpiCard label="Tours" value={synthese?.total_tours ?? tours.reduce((s, t) => s + (t.nombre || 0), 0)} />
        <KpiCard label="Chiffre d'affaires" value={fmt(ca) + ' FCFA'} hint="Vraie vente" />
        <KpiCard label="Dépenses variables" value={fmt(totalDepenses) + ' FCFA'} hint="Carburant, frais, etc." />
        <KpiCard label="Dépenses fixes (pannes)" value={fmt(coutPannes) + ' FCFA'} hint={`${pannes.reduce((s, p) => s + (p.nombre || 1), 0)} panne(s)`} />
        <KpiCard label="Bénéfice net" value={fmt(beneficeNet) + ' FCFA'} hint={estDirection ? 'Marge − dép. var. − dép. fixes' : 'À remettre à la direction'} accent />
      </div>

      {/* Comment on arrive au bénéfice : la chaîne de calcul (transparence) */}
      <section className="card calc-chain">
        <h3 className="calc-chain-titre">
          <Icon name="chart" size={16} />
          Comment on arrive au {estDirection ? 'bénéfice' : 'montant à remettre'}
        </h3>
        <div className="calc-chain-grid">
          <div className="calc-chain-ligne">
            <span>Chiffre d'affaires</span>
            <strong>{fmt(ca)} FCFA</strong>
          </div>
          <div className="calc-chain-ligne calc-chain-deduction">
            <span>− Achat sable ({synthese?.[estDirection ? 'total_tours' : 'total_tours_normaux'] ?? 0} × {fmt(synthese?.fond_de_brousse || 250000)})</span>
            <strong>{fmt(coutSable)} FCFA</strong>
          </div>
          <div className="calc-chain-ligne calc-chain-soustotal">
            <span>= Marge brute (surplus{estDirection && beneficePartenaire > 0 ? ' + partenaire' : ''})</span>
            <strong>{fmt(margeBrute)} FCFA</strong>
          </div>
          <div className="calc-chain-ligne calc-chain-deduction">
            <span>− Dépenses variables</span>
            <strong>{fmt(totalDepenses)} FCFA</strong>
          </div>
          <div className="calc-chain-ligne calc-chain-deduction">
            <span>− Dépenses fixes (pannes)</span>
            <strong>{fmt(coutPannes)} FCFA</strong>
          </div>
          <div className="calc-chain-ligne calc-chain-total">
            <span>= {estDirection ? 'Bénéfice net' : 'Montant à remettre par le chauffeur'}</span>
            <strong>{fmt(beneficeNet)} FCFA</strong>
          </div>
        </div>
      </section>

      {!estDirection && (
        <div className="detail-section-note" style={{ marginBottom: 16 }}>
          Récapitulatif fin de journée : {synthese?.total_tours ?? 0} tour(s), {fmt(totalDepenses)} FCFA de dépenses variables,
          {' '}{fmt(coutPannes)} FCFA de dépenses fixes (pannes). Montant à remettre à la direction : <strong>{fmt(beneficeNet)} FCFA</strong>.
        </div>
      )}

      {/* Section Kilometrage retiree (v0.27) : desormais module dedie "Kilometrage" */}

      {/* Sections détail */}
      <div className="detail-grid">
        <Section
          titre="Tours du jour"
          icon="tag"
          onAdd={!estCloture ? () => setTourModal({ open: true, edition: null }) : null}
          vide={tours.length === 0}
          messageVide="Aucun tour saisi"
        >
          {tours.map((t) => (
            <Ligne
              key={t.id}
              titre={
                <>
                  {t.type_tour_nom}
                  {t.traversee_ville ? (
                    <span className="badge-traversee" title="Traversée de ville">🌆 Traversée</span>
                  ) : null}
                </>
              }
              sousTitre={
                t.partenaire_id && !estDirection
                  ? `${t.nombre} tour(s)${t.partenaire_nom ? ` · ${t.partenaire_nom}` : ''}${t.commentaire ? ` · ${t.commentaire}` : ''}`
                  : `${t.nombre} × ${fmt(t.prix_unitaire)} FCFA${t.partenaire_nom ? ` · ${t.partenaire_nom}` : ''}${t.commentaire ? ` · ${t.commentaire}` : ''}`
              }
              montant={t.partenaire_id && !estDirection ? '' : `${fmt(t.montant_total)} FCFA`}
              onEdit={!estCloture ? () => setTourModal({ open: true, edition: t }) : null}
              onDelete={!estCloture ? () => supprimerEntree(toursApi, t.id, t.type_tour_nom) : null}
            />
          ))}
        </Section>

        <Section
          titre="Dépenses variables du jour"
          icon="money"
          onAdd={!estCloture ? () => setDepenseModal({ open: true, edition: null }) : null}
          vide={depenses.length === 0}
          messageVide="Aucune dépense saisie"
        >
          {depenses.map((d) => (
            <Ligne
              key={d.id}
              titre={d.libelle}
              sousTitre={`${categoriesDepenses.find((c) => c.code === d.categorie)?.libelle || d.categorie}${d.commentaire ? ` · ${d.commentaire}` : ''}`}
              montant={`${fmt(d.montant)} FCFA`}
              onEdit={!estCloture ? () => setDepenseModal({ open: true, edition: d }) : null}
              onDelete={!estCloture ? () => supprimerEntree(depensesApi, d.id, d.libelle) : null}
            />
          ))}
        </Section>

        <Section
          titre="Dépenses fixes (pannes) du jour"
          icon="alert"
          onAdd={!estCloture ? () => setPanneModal({ open: true, edition: null }) : null}
          vide={pannes.length === 0}
          messageVide="Aucune panne"
          note="Les pannes sont automatiquement comptées dans les charges (bilans et rapports). Pas besoin de les ressaisir en dépense."
        >
          {pannes.map((p) => (
            <Ligne
              key={p.id}
              titre={
                <>
                  {p.panne_nom}
                  {p.nombre > 1 && <span className="badge-nombre">× {p.nombre}</span>}
                  {p.position_pneu && (
                    <span className="badge-position-pneu" title="Position du pneu">
                      {labelPosition(p.position_pneu)}
                    </span>
                  )}
                </>
              }
              sousTitre={p.commentaire || ''}
              montant={`${fmt((p.nombre || 1) * (p.cout || 0))} FCFA`}
              onEdit={!estCloture ? () => setPanneModal({ open: true, edition: p }) : null}
              onDelete={!estCloture ? () => supprimerEntree(pannesJourApi, p.id, p.panne_nom) : null}
            />
          ))}
        </Section>
      </div>

      <VersementSection
        journee={journee}
        versement={versement}
        synthese={synthese}
        ca={ca}
        versementAttendu={versementAttendu}
        verrouille={estCloture}
        estDirection={estDirection}
        onChange={charger}
        onError={(msg) => setToast({ open: true, type: 'error', message: msg })}
        onSuccess={(msg) => setToast({ open: true, type: 'success', message: msg })}
      />

      <TourModal
        open={tourModal.open}
        edition={tourModal.edition}
        journeeId={journee.id}
        typesTours={typesTours}
        partenaires={partenaires}
        synthese={synthese}
        estDirection={estDirection}
        onClose={() => setTourModal({ open: false, edition: null })}
        onSaved={() => { setTourModal({ open: false, edition: null }); charger(); }}
        onError={(msg) => setToast({ open: true, type: 'error', message: msg })}
      />

      <DepenseModal
        open={depenseModal.open}
        edition={depenseModal.edition}
        journeeId={journee.id}
        pieces={pieces}
        categories={categoriesDepenses}
        onClose={() => setDepenseModal({ open: false, edition: null })}
        onSaved={() => { setDepenseModal({ open: false, edition: null }); charger(); }}
        onError={(msg) => setToast({ open: true, type: 'error', message: msg })}
      />

      <PanneModal
        open={panneModal.open}
        edition={panneModal.edition}
        journeeId={journee.id}
        pannesCat={pannesCat}
        onClose={() => setPanneModal({ open: false, edition: null })}
        onSaved={(avertissement) => {
          setPanneModal({ open: false, edition: null });
          if (avertissement) {
            setToast({ open: true, type: 'warning', message: avertissement });
          }
          charger();
        }}
        onError={(msg) => setToast({ open: true, type: 'error', message: msg })}
      />

      <Toast
        open={toast.open}
        type={toast.type}
        message={toast.message}
        onClose={() => setToast({ ...toast, open: false })}
      />
    </div>
  );
}

// ============================================================
// Sous-composants
// ============================================================

function KpiCard({ label, value, hint, accent }) {
  return (
    <div className={`kpi-card${accent ? ' kpi-card-accent' : ''}`}>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}</div>
      {hint && <div className="kpi-hint">{hint}</div>}
    </div>
  );
}

function Section({ titre, icon, onAdd, children, vide, messageVide, note }) {
  return (
    <section className="detail-section">
      <div className="detail-section-header">
        <div className="detail-section-title">
          <Icon name={icon} size={18} />
          <span>{titre}</span>
        </div>
        {onAdd && (
          <button className="btn btn-primary btn-sm" onClick={onAdd}>
            <Icon name="plus" size={14} />
            Ajouter
          </button>
        )}
      </div>
      {note && <div className="detail-section-note">{note}</div>}
      <div className="detail-section-body">
        {vide ? (
          <div className="detail-section-empty">{messageVide}</div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}

function Ligne({ titre, sousTitre, montant, onEdit, onDelete }) {
  return (
    <div className="ligne">
      <div className="ligne-content">
        <div className="ligne-titre">{titre}</div>
        {sousTitre && <div className="ligne-sous">{sousTitre}</div>}
      </div>
      <div className="ligne-montant">{montant}</div>
      {(onEdit || onDelete) && (
        <div className="ligne-actions">
          {onEdit && (
            <button className="btn-icon" onClick={onEdit} title="Modifier">
              <Icon name="edit" size={14} />
            </button>
          )}
          {onDelete && (
            <button className="btn-icon danger" onClick={onDelete} title="Supprimer">
              <Icon name="trash" size={14} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================
// Versement (avec calcul détaillé v0.9)
// ============================================================

function VersementSection({ journee, versement, synthese, ca, versementAttendu, verrouille, estDirection = true, onChange, onError, onSuccess }) {
  const [versementRecu, setVersementRecu] = useState(versement?.versement_recu ?? null);
  const [modePaiement, setModePaiement] = useState(versement?.mode_paiement || 'cash');
  const [commentaire, setCommentaire] = useState(versement?.commentaire || '');
  const [enregistrement, setEnregistrement] = useState(false);

  useEffect(() => {
    setVersementRecu(versement?.versement_recu ?? null);
    setModePaiement(versement?.mode_paiement || 'cash');
    setCommentaire(versement?.commentaire || '');
  }, [versement]);

  const ecart = versementRecu != null ? versementRecu - versementAttendu : null;
  const surplusNormal = synthese?.surplus_normal || 80000;
  const surplusTraversee = synthese?.surplus_traversee || 90000;
  const toursNormaux = synthese?.tours_normaux || 0;
  const toursTraversee = synthese?.tours_traversee || 0;
  const toursPartenaire = synthese?.tours_partenaire || 0;
  const benefPartenaire = synthese?.benefice_partenaire || 0;
  const surplusTotal = synthese?.surplus || 0;
  const depensesTotal = synthese?.depenses_total || 0;
  const pannesTotal = synthese?.pannes_total || 0;

  async function enregistrer() {
    if (versementRecu == null) {
      onError('Saisir le montant du versement reçu');
      return;
    }
    setEnregistrement(true);
    try {
      await versementsApi.upsert({
        journee_id: journee.id,
        versement_recu: versementRecu,
        mode_paiement: modePaiement,
        commentaire,
      });
      onSuccess('Versement enregistré');
      onChange();
    } catch (err) {
      onError(err.message);
    } finally {
      setEnregistrement(false);
    }
  }

  return (
    <section className="card versement-card">
      <h2>
        <Icon name="money" size={18} />
        Versement de fin de journée
      </h2>

      {/* v0.24 : si le mercenaire conduit, on rappelle que le versement est crédité au titulaire */}
      {synthese?.titulaire && synthese?.conducteur_est_titulaire === false && (
        <div className="callout callout-info" style={{ marginBottom: 12 }}>
          <Icon name="alert" size={16} />
          <div>
            Ce versement sera comptabilisé au compte du <strong>titulaire {synthese.titulaire.nom_complet}</strong>,
            même si c'est le mercenaire qui a conduit aujourd'hui. C'est le titulaire qui ramène les recettes
            à la direction.
          </div>
        </div>
      )}

      <div className="versement-calcul">
        {toursNormaux > 0 && (
          <div className="versement-ligne">
            <span>{toursNormaux} tour{toursNormaux > 1 ? 's' : ''} dans la ville × {fmt(surplusNormal)} FCFA</span>
            <strong>{fmt(toursNormaux * surplusNormal)} FCFA</strong>
          </div>
        )}
        {toursTraversee > 0 && (
          <div className="versement-ligne">
            <span>{toursTraversee} tour{toursTraversee > 1 ? 's' : ''} avec traversée ville × {fmt(surplusTraversee)} FCFA</span>
            <strong>{fmt(toursTraversee * surplusTraversee)} FCFA</strong>
          </div>
        )}
        {toursPartenaire > 0 && (
          <div className="versement-ligne muted">
            <span>{toursPartenaire} tour{toursPartenaire > 1 ? 's' : ''} partenaire (le chauffeur ne reverse rien)</span>
            <strong>0 FCFA</strong>
          </div>
        )}
        <div className="versement-ligne versement-sous-total">
          <span>Total surplus reversé</span>
          <strong>{fmt(surplusTotal)} FCFA</strong>
        </div>
        {depensesTotal > 0 && (
          <div className="versement-ligne" style={{ color: 'var(--danger)' }}>
            <span>− Dépenses du jour</span>
            <strong>− {fmt(depensesTotal)} FCFA</strong>
          </div>
        )}
        {pannesTotal > 0 && (
          <div className="versement-ligne" style={{ color: 'var(--danger)' }}>
            <span>− Pannes du jour</span>
            <strong>− {fmt(pannesTotal)} FCFA</strong>
          </div>
        )}
        <div className="versement-ligne versement-total">
          <span>= Montant à remettre par le chauffeur</span>
          <strong>{fmt(versementAttendu)} FCFA</strong>
        </div>
        {benefPartenaire > 0 && estDirection && (
          <div className="versement-ligne" style={{ color: 'var(--success)', marginTop: 6 }}>
            <span>+ Bénéfice tours partenaires (encaissé par la direction)</span>
            <strong>+{fmt(benefPartenaire)} FCFA</strong>
          </div>
        )}
      </div>

      <div className="form-row">
        <Field label="Montant reçu" required>
          <NumberInput
            value={versementRecu}
            onChange={setVersementRecu}
            suffix="FCFA"
            step="1000"
            disabled={verrouille}
          />
        </Field>
        <Field label="Mode de paiement">
          <Select
            value={modePaiement}
            onChange={setModePaiement}
            options={MODES_PAIEMENT}
            placeholder="Choisir un mode"
            disabled={verrouille}
          />
        </Field>
      </div>

      {ecart != null && ecart !== 0 && (
        <div className={`callout ${ecart < 0 ? 'callout-warning' : 'callout-info'}`}>
          <Icon name="alert" size={18} />
          <div>
            <strong>Écart : {ecart > 0 ? '+' : ''}{fmt(ecart)} FCFA</strong>
            <p>
              {ecart < 0
                ? 'Le versement reçu est inférieur au versement attendu. Le chauffeur doit compléter.'
                : 'Le versement reçu est supérieur au versement attendu — surplus à investiguer.'}
            </p>
          </div>
        </div>
      )}

      <Field label="Commentaire">
        <Textarea
          value={commentaire}
          onChange={setCommentaire}
          placeholder="Raison de l'écart, précisions..."
          disabled={verrouille}
        />
      </Field>

      {!verrouille && (
        <div className="versement-actions">
          <button className="btn btn-primary" onClick={enregistrer} disabled={enregistrement}>
            {enregistrement ? 'Enregistrement…' : versement ? 'Mettre à jour le versement' : 'Enregistrer le versement'}
          </button>
        </div>
      )}
    </section>
  );
}

// ============================================================
// Modal: ajouter/éditer un tour (avec traversée ville v0.9)
// ============================================================

function TourModal({ open, edition, journeeId, typesTours, partenaires, synthese, estDirection = true, onClose, onSaved, onError }) {
  const surplusNormal = synthese?.surplus_normal || 80000;
  const surplusTraversee = synthese?.surplus_traversee || 90000;
  const fondDeBrousse = synthese?.fond_de_brousse || 250000;
  const [form, setForm] = useState({ type_tour_id: '', nombre: 1, prix_unitaire: null, partenaire_id: '', traversee_ville: false, surplus_unitaire: surplusNormal, commentaire: '' });
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    if (open) {
      if (edition) {
        setForm({
          type_tour_id: edition.type_tour_id,
          nombre: edition.nombre || 1,
          prix_unitaire: edition.prix_unitaire,
          partenaire_id: edition.partenaire_id || '',
          traversee_ville: !!edition.traversee_ville,
          surplus_unitaire: edition.surplus_unitaire != null ? edition.surplus_unitaire : (edition.traversee_ville ? surplusTraversee : surplusNormal),
          commentaire: edition.commentaire || '',
        });
      } else {
        setForm({ type_tour_id: '', nombre: 1, prix_unitaire: null, partenaire_id: '', traversee_ville: false, surplus_unitaire: surplusNormal, commentaire: '' });
      }
    }
  }, [open, edition]);

  function changerType(typeId) {
    const type = typesTours.find((t) => t.id === Number(typeId));
    setForm((f) => ({
      ...f,
      type_tour_id: typeId,
      prix_unitaire: type?.prix_vente_defaut ?? f.prix_unitaire,
      partenaire_id: type?.partenaire_id || f.partenaire_id,
    }));
  }

  async function soumettre(e) {
    e?.preventDefault();
    if (!form.type_tour_id) { onError('Choisir un type de tour'); return; }
    setEnCours(true);
    try {
      const payload = {
        journee_id: journeeId,
        type_tour_id: Number(form.type_tour_id),
        partenaire_id: form.partenaire_id ? Number(form.partenaire_id) : null,
        nombre: form.nombre,
        prix_unitaire: form.prix_unitaire || 0,
        traversee_ville: form.traversee_ville,
        surplus_unitaire: form.surplus_unitaire,
        commentaire: form.commentaire,
      };
      if (edition) await toursApi.update(edition.id, payload);
      else await toursApi.create(payload);
      onSaved();
    } catch (err) {
      onError(err.message);
    } finally {
      setEnCours(false);
    }
  }

  const estPartenaire = !!form.partenaire_id;
  // Fond de brousse SPECIFIQUE au type de tour selectionne (sinon fond global).
  // C'est ce cout qui sert de base au benefice partenaire (aligne sur le backend).
  const typeSelectionne = typesTours.find((t) => t.id === Number(form.type_tour_id));
  const coutDuType = (typeSelectionne?.cout_par_defaut != null)
    ? typeSelectionne.cout_par_defaut
    : fondDeBrousse;
  const total = (form.nombre || 0) * (form.prix_unitaire || 0);
  const surplusUnitaire = estPartenaire ? 0 : (form.surplus_unitaire ?? (form.traversee_ville ? surplusTraversee : surplusNormal));
  const surplusTotal = (form.nombre || 0) * surplusUnitaire;

  // Quand on coche/decoche traversee, on remet le surplus a la valeur par defaut de la zone
  function changerTraversee(checked) {
    setForm((f) => ({
      ...f,
      traversee_ville: checked,
      surplus_unitaire: checked ? surplusTraversee : surplusNormal,
    }));
  }

  function changerPartenaire(v) {
    setForm((f) => ({
      ...f,
      partenaire_id: v,
      // Tour partenaire => pas de surplus. Sinon on revient au defaut selon la zone.
      surplus_unitaire: v ? 0 : (f.traversee_ville ? surplusTraversee : surplusNormal),
    }));
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={edition ? 'Modifier le tour' : 'Ajouter un tour'}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={enCours}>Annuler</button>
          <button className="btn btn-primary" onClick={soumettre} disabled={enCours}>
            {enCours ? 'Enregistrement…' : edition ? 'Enregistrer' : 'Ajouter'}
          </button>
        </>
      }
    >
      <form onSubmit={soumettre} className="form">
        <Field label="Type de tour" required>
          <Select
            value={form.type_tour_id}
            onChange={changerType}
            options={typesTours.map((t) => ({ value: t.id, label: t.nom }))}
            placeholder="Choisir un type de tour"
            autoFocus
          />
        </Field>

        <div className="form-row">
          <Field label="Nombre" required>
            <NumberInput value={form.nombre} onChange={(v) => setForm((f) => ({ ...f, nombre: v }))} step="1" min="1" />
          </Field>
          {(estDirection || !estPartenaire) && (
            <Field label="Prix unitaire" required={!estPartenaire} hint={estPartenaire ? 'Prix négocié (confidentiel)' : 'Auto-rempli depuis le type'}>
              <NumberInput value={form.prix_unitaire} onChange={(v) => setForm((f) => ({ ...f, prix_unitaire: v }))} suffix="FCFA" step="10000" />
            </Field>
          )}
        </div>

        <Field label="Partenaire" hint="Si le tour est livré à un partenaire">
          <Select
            value={form.partenaire_id}
            onChange={changerPartenaire}
            options={partenaires.map((p) => ({ value: p.id, label: p.nom }))}
            placeholder="Aucun partenaire (vente normale)"
          />
        </Field>

        {estPartenaire ? (
          <div className="callout callout-info">
            <Icon name="info" size={16} />
            <div>
              <strong>Tour partenaire — pas de surplus chauffeur</strong>
              {estDirection ? (
                <>
                  <p>Le prix est négocié par la direction. On considère {fmt(coutDuType)} FCFA de fond de brousse (capital), le reste est du bénéfice.</p>
                  {form.prix_unitaire > 0 && (
                    <p style={{ marginTop: 6 }}>
                      Bénéfice estimé : <strong>{fmt(Math.max(0, (form.prix_unitaire || 0) - coutDuType) * (form.nombre || 0))} FCFA</strong>
                      <span className="muted"> ({form.nombre || 0} × ({fmt(form.prix_unitaire || 0)} − {fmt(coutDuType)}))</span>
                    </p>
                  )}
                </>
              ) : (
                <p>Choisis le partenaire et note le tour. Le prix est géré par la direction.</p>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Traversee ville */}
            <Field label="">
              <label className="checkbox-row checkbox-row-prominent">
                <input
                  type="checkbox"
                  checked={!!form.traversee_ville}
                  onChange={(e) => changerTraversee(e.target.checked)}
                />
                <div>
                  <strong>Le camion a dépassé la ville</strong>
                  <div className="muted" style={{ fontSize: 12 }}>
                    Vérifiable via le GPS. Surplus de {fmt(surplusTraversee)} FCFA au lieu de {fmt(surplusNormal)} FCFA.
                  </div>
                </div>
              </label>
            </Field>

            <Field label="Surplus par tour" hint="Modifiable : hors-ville peut être 90 000 ou plus selon le trajet">
              <NumberInput
                value={form.surplus_unitaire}
                onChange={(v) => setForm((f) => ({ ...f, surplus_unitaire: v }))}
                suffix="FCFA"
                step="5000"
              />
            </Field>
          </>
        )}

        <Field label="Commentaire">
          <Textarea value={form.commentaire} onChange={(v) => setForm((f) => ({ ...f, commentaire: v }))} />
        </Field>

        <div className="modal-resume">
          {/* Recette totale : visible uniquement pour la direction si c'est un partenaire (info confidentielle) */}
          {(!estPartenaire || estDirection) && (
            <div>Recette totale du tour : <strong>{fmt(total)} FCFA</strong></div>
          )}
          {!estPartenaire && (
            <div style={{ marginTop: 6 }}>
              Surplus pour la direction : <strong>{fmt(surplusTotal)} FCFA</strong>
              <span className="muted" style={{ fontSize: 12 }}> ({form.nombre || 0} × {fmt(surplusUnitaire)} FCFA)</span>
            </div>
          )}
          {estPartenaire && !estDirection && (
            <div className="muted">Tour partenaire — montants gérés par la direction.</div>
          )}
        </div>
      </form>
    </Modal>
  );
}

// ============================================================
// Modal: ajouter/éditer une dépense (inchangé)
// ============================================================

function DepenseModal({ open, edition, journeeId, pieces, categories = [], onClose, onSaved, onError }) {
  const cats = categories.length ? categories : [{ code: 'autre', libelle: 'Autre' }];
  const catDefaut = cats[0]?.code || 'autre';
  const [form, setForm] = useState({
    categorie: catDefaut, piece_id: '', libelle: '', quantite: 1,
    prix_unitaire: null, montant: null, preleve_sur_recette: 1, commentaire: '',
  });
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    if (open) {
      if (edition) {
        setForm({
          categorie: edition.categorie || catDefaut,
          piece_id: edition.piece_id || '',
          libelle: edition.libelle || '',
          quantite: edition.quantite || 1,
          prix_unitaire: edition.prix_unitaire,
          montant: edition.montant,
          preleve_sur_recette: edition.preleve_sur_recette ?? 1,
          commentaire: edition.commentaire || '',
        });
      } else {
        setForm({
          categorie: catDefaut, piece_id: '', libelle: '', quantite: 1,
          prix_unitaire: null, montant: null, preleve_sur_recette: 1, commentaire: '',
        });
      }
    }
  }, [open, edition]);

  function changerPiece(pieceId) {
    const piece = pieces.find((p) => p.id === Number(pieceId));
    setForm((f) => ({
      ...f,
      piece_id: pieceId,
      libelle: piece?.nom || f.libelle,
      prix_unitaire: piece?.prix_actuel ?? f.prix_unitaire,
      montant: piece?.prix_actuel ? (f.quantite || 1) * piece.prix_actuel : f.montant,
    }));
  }

  function changerQuantite(v) {
    setForm((f) => ({
      ...f,
      quantite: v,
      montant: f.prix_unitaire ? v * f.prix_unitaire : f.montant,
    }));
  }

  async function soumettre(e) {
    e?.preventDefault();
    if (form.montant == null) { onError('Saisir un montant'); return; }
    setEnCours(true);
    try {
      const payload = {
        journee_id: journeeId,
        categorie: form.categorie,
        piece_id: form.piece_id ? Number(form.piece_id) : null,
        libelle: form.libelle || (cats.find((c) => c.code === form.categorie)?.libelle || 'Dépense'),
        quantite: form.quantite || 1,
        prix_unitaire: form.prix_unitaire,
        montant: form.montant,
        preleve_sur_recette: form.preleve_sur_recette ? 1 : 0,
        commentaire: form.commentaire,
      };
      if (edition) await depensesApi.update(edition.id, payload);
      else await depensesApi.create(payload);
      onSaved();
    } catch (err) {
      onError(err.message);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={edition ? 'Modifier la dépense' : 'Ajouter une dépense'}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={enCours}>Annuler</button>
          <button className="btn btn-primary" onClick={soumettre} disabled={enCours}>
            {enCours ? 'Enregistrement…' : edition ? 'Enregistrer' : 'Ajouter'}
          </button>
        </>
      }
    >
      <form onSubmit={soumettre} className="form">
        <Field label="Catégorie" required>
          <Select
            value={form.categorie}
            onChange={(v) => setForm((f) => ({ ...f, categorie: v }))}
            options={cats.map((c) => ({ value: c.code, label: c.libelle }))}
            placeholder="Choisir une catégorie"
            autoFocus
          />
        </Field>

        {form.categorie === 'piece' && (
          <Field label="Pièce du catalogue" hint="Le prix sera auto-rempli">
            <Select
              value={form.piece_id}
              onChange={changerPiece}
              options={pieces.map((p) => ({ value: p.id, label: `${p.nom} (${fmt(p.prix_actuel)} FCFA)` }))}
              placeholder="Choisir une pièce"
            />
          </Field>
        )}

        <Field label="Libellé (facultatif)">
          <Input
            value={form.libelle}
            onChange={(v) => setForm((f) => ({ ...f, libelle: v }))}
            placeholder="Description (optionnel)"
          />
        </Field>

        <div className="form-row">
          <Field label="Quantité">
            <NumberInput value={form.quantite} onChange={changerQuantite} step="1" min="1" />
          </Field>
          <Field label="Prix unitaire">
            <NumberInput
              value={form.prix_unitaire}
              onChange={(v) => setForm((f) => ({ ...f, prix_unitaire: v, montant: v ? (f.quantite || 1) * v : f.montant }))}
              suffix="FCFA"
            />
          </Field>
          <Field label="Montant total" required>
            <NumberInput value={form.montant} onChange={(v) => setForm((f) => ({ ...f, montant: v }))} suffix="FCFA" />
          </Field>
        </div>

        <Field label="Commentaire">
          <Textarea value={form.commentaire} onChange={(v) => setForm((f) => ({ ...f, commentaire: v }))} />
        </Field>
      </form>
    </Modal>
  );
}

// ============================================================
// Modal: ajouter/éditer une panne (avec position pneu v0.9)
// ============================================================

function PanneModal({ open, edition, journeeId, pannesCat, onClose, onSaved, onError }) {
  const [form, setForm] = useState({ panne_id: '', nombre: 1, cout: null, position_pneu: '', commentaire: '' });
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    if (open) {
      if (edition) {
        setForm({
          panne_id: edition.panne_id,
          nombre: edition.nombre || 1,
          cout: edition.cout,
          position_pneu: edition.position_pneu || '',
          commentaire: edition.commentaire || '',
        });
      } else {
        setForm({ panne_id: '', nombre: 1, cout: null, position_pneu: '', commentaire: '' });
      }
    }
  }, [open, edition]);

  function changerPanne(panneId) {
    const panne = pannesCat.find((p) => p.id === Number(panneId));
    setForm((f) => ({ ...f, panne_id: panneId, cout: panne?.cout_standard ?? f.cout }));
  }

  // Detection : type de panne lie a un pneu (par le nom)
  const panneChoisie = pannesCat.find((p) => p.id === Number(form.panne_id));
  const concernePneu = panneChoisie && /pneu/i.test(panneChoisie.nom);

  async function soumettre(e) {
    e?.preventDefault();
    if (!form.panne_id) { onError('Choisir un type de panne'); return; }
    if (form.cout == null) { onError('Saisir un coût'); return; }
    if (concernePneu && !form.position_pneu) {
      onError('Préciser la position du pneu concerné');
      return;
    }
    setEnCours(true);
    try {
      const payload = {
        journee_id: journeeId,
        panne_id: Number(form.panne_id),
        nombre: form.nombre || 1,
        cout: form.cout,
        position_pneu: concernePneu ? form.position_pneu : null,
        commentaire: form.commentaire,
      };
      let avertissement = null;
      if (edition) {
        await pannesJourApi.update(edition.id, payload);
      } else {
        const res = await pannesJourApi.create(payload);
        avertissement = res?.avertissement || null;
      }
      onSaved(avertissement);
    } catch (err) {
      onError(err.message);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={edition ? 'Modifier la panne' : 'Ajouter une panne'}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={enCours}>Annuler</button>
          <button className="btn btn-primary" onClick={soumettre} disabled={enCours}>
            {enCours ? 'Enregistrement…' : edition ? 'Enregistrer' : 'Ajouter'}
          </button>
        </>
      }
    >
      <form onSubmit={soumettre} className="form">
        <Field label="Type de panne" required>
          <Select
            value={form.panne_id}
            onChange={changerPanne}
            options={pannesCat.map((p) => ({ value: p.id, label: `${p.nom}${p.cout_standard ? ` (${fmt(p.cout_standard)} FCFA)` : ''}` }))}
            placeholder="Choisir un type"
            autoFocus
          />
        </Field>

        {concernePneu && (
          <Field label="Position du pneu" required hint="Quel pneu a été changé / réparé ?">
            <Select
              value={form.position_pneu}
              onChange={(v) => setForm((f) => ({ ...f, position_pneu: v }))}
              options={POSITIONS_PNEU}
              placeholder="Choisir une position"
            />
          </Field>
        )}

        <div className="form-row">
          <Field label="Nombre" hint="Plusieurs fois la même panne ?">
            <NumberInput value={form.nombre} onChange={(v) => setForm((f) => ({ ...f, nombre: v }))} step="1" min="1" />
          </Field>
          <Field label="Coût unitaire" required hint="Coût pour une panne (auto-rempli, modifiable)">
            <NumberInput value={form.cout} onChange={(v) => setForm((f) => ({ ...f, cout: v }))} suffix="FCFA" step="1000" />
          </Field>
        </div>

        {form.cout > 0 && (form.nombre || 1) > 1 && (
          <div className="modal-resume">
            Total panne : <strong>{fmt((form.nombre || 1) * (form.cout || 0))} FCFA</strong>
            <span className="muted"> ({form.nombre} × {fmt(form.cout)})</span>
          </div>
        )}

        <Field label="Commentaire">
          <Textarea
            value={form.commentaire}
            onChange={(v) => setForm((f) => ({ ...f, commentaire: v }))}
            placeholder="Précisions sur la panne, contexte..."
          />
        </Field>
      </form>
    </Modal>
  );
}
