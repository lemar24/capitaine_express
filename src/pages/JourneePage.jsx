import { useEffect, useState, useCallback } from 'react';
import { journeesApi } from '../api';
import { useAuth } from '../contexts/AuthContext';
import EmptyState from '../components/EmptyState';
import Toast from '../components/Toast';
import Icon from '../components/Icon';

const aujourdhui = () => new Date().toISOString().slice(0, 10);

function formaterDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function jourSuivant(dateStr, delta) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + delta);
  return d.toISOString().slice(0, 10);
}

function formatN(n) {
  return (n || 0).toLocaleString('fr-FR');
}

export default function JourneePage({ onOuvrirDetail }) {
  const [date, setDate] = useState(aujourdhui());
  const { user } = useAuth();
  const estDirection = user?.role === 'direction';

  const [donnees, setDonnees] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [toast, setToast] = useState({ open: false, type: 'success', message: '' });

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const data = await journeesApi.byDate(date);
      setDonnees(data);
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    } finally {
      setChargement(false);
    }
  }, [date]);

  useEffect(() => { charger(); }, [charger]);

  // Totaux globaux du jour (CA selon role : direction voit tout, saisisseuse hors partenaires)
  const champCA = estDirection ? 'ca_total' : 'ca_normal';
  const totaux = donnees.reduce((acc, item) => ({
    nb_tours: acc.nb_tours + (item.totaux?.nb_tours || 0),
    ca: acc.ca + (item.totaux?.[champCA] || 0),
    total_depenses: acc.total_depenses + (item.totaux?.total_depenses || 0),
    cout_pannes: acc.cout_pannes + (item.totaux?.cout_pannes || 0),
    versement_recu: acc.versement_recu + (item.versement?.versement_recu || 0),
  }), { nb_tours: 0, ca: 0, total_depenses: 0, cout_pannes: 0, versement_recu: 0 });

  const nbAvecAffectation = donnees.filter(d => d.affectation || d.journee).length;
  const nbCloture = donnees.filter(d => d.journee?.statut === 'cloture').length;

  if (donnees.length === 0 && !chargement) {
    return (
      <div className="page">
        <header className="page-header">
          <div>
            <h1 className="page-title">Saisie journalière</h1>
            <p className="page-subtitle">Aucun camion actif</p>
          </div>
        </header>
        <EmptyState
          icon="truck"
          title="Aucun camion enregistré"
          message="Pour démarrer la saisie journalière, ajoute d'abord tes camions, tes chauffeurs et leurs affectations."
        />
      </div>
    );
  }

  // Determination de l'état temporel de la date
  const estAujourdhui = date === aujourdhui();
  const estPasse = date < aujourdhui();
  const estFutur = date > aujourdhui();

  return (
    <div className="page page-large">
      <header className="page-header">
        <div>
          <h1 className="page-title">Saisie journalière</h1>
          <p className="page-subtitle">
            {nbAvecAffectation === 0
              ? 'Aucun camion affecté pour cette date'
              : `${nbAvecAffectation} camion${nbAvecAffectation > 1 ? 's' : ''} affecté${nbAvecAffectation > 1 ? 's' : ''}${nbCloture > 0 ? `, ${nbCloture} clôturé${nbCloture > 1 ? 's' : ''}` : ''}`}
          </p>
        </div>
      </header>

      {/* Bandeau date proeminent */}
      <div className={`date-bandeau ${estAujourdhui ? 'is-today' : estPasse ? 'is-past' : 'is-future'}`}>
        <div className="date-bandeau-info">
          <Icon name="calendar" size={20} />
          <div>
            <div className="date-bandeau-label">
              {estAujourdhui ? 'AUJOURD\'HUI' : estPasse ? 'JOURNÉE PASSÉE' : 'JOURNÉE FUTURE'}
            </div>
            <div className="date-bandeau-date">{formaterDate(date)}</div>
          </div>
        </div>
        {!estAujourdhui && (
          <button className="btn btn-primary" onClick={() => setDate(aujourdhui())}>
            <Icon name="refresh" size={14} />
            Revenir à aujourd'hui
          </button>
        )}
      </div>

      <div className="date-nav">
        <button className="btn" onClick={() => setDate(jourSuivant(date, -1))}>
          <Icon name="chevronRight" size={16} className="flip-horizontal" />
          Veille
        </button>
        <div className="date-display">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="date-input"
          />
          <span className="date-label">{formaterDate(date)}</span>
        </div>
        <button className="btn" onClick={() => setDate(jourSuivant(date, 1))}>
          Lendemain
          <Icon name="chevronRight" size={16} />
        </button>
      </div>

      {nbAvecAffectation > 0 && (
        <div className="kpi-row">
          <KpiCard label="Tours du jour" value={totaux.nb_tours} />
          <KpiCard label="Chiffre d'affaires" value={formatN(totaux.ca) + ' FCFA'} />
          <KpiCard label="Dépenses variables" value={formatN(totaux.total_depenses) + ' FCFA'} />
          <KpiCard label="Dépenses fixes (pannes)" value={formatN(totaux.cout_pannes) + ' FCFA'} />
          <KpiCard label="Versement reçu" value={formatN(totaux.versement_recu) + ' FCFA'} accent="success" />
        </div>
      )}

      {chargement ? (
        <div className="loader">Chargement…</div>
      ) : (
        <div className="camion-grid">
          {donnees.map((item) => (
            <CamionCard
              key={item.camion.id}
              item={item}
              date={date}
              estDirection={estDirection}
              onOuvrir={() => onOuvrirDetail({ camion_id: item.camion.id, date })}
              onChange={charger}
              onError={(message) => setToast({ open: true, type: 'error', message })}
            />
          ))}
        </div>
      )}

      <Toast
        open={toast.open}
        type={toast.type}
        message={toast.message}
        onClose={() => setToast({ ...toast, open: false })}
      />
    </div>
  );
}

function KpiCard({ label, value, accent }) {
  return (
    <div className={`kpi-card ${accent ? `kpi-${accent}` : ''}`}>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}</div>
    </div>
  );
}

function CamionCard({ item, date, estDirection = true, onOuvrir, onChange, onError }) {
  const { camion, affectation, affectations_actives, chauffeur, motoboy, journee, totaux, versement } = item;
  const estCloture = journee?.statut === 'cloture';
  const estDemarre = !!journee;
  const affectationsActives = affectations_actives || [];
  // Multi-chauffeur : si plus d'1 affectation (titulaire + mercenaire), il faut choisir
  const aPlusieurs = !estDemarre && affectationsActives.length > 1;
  const [roleChoisi, setRoleChoisi] = useState(affectationsActives[0]?.role || 'titulaire');
  const sansAffectation = !affectation && !journee && affectationsActives.length === 0;

  async function demarrer(e) {
    e.stopPropagation();
    // Selection du chauffeur du jour : selon roleChoisi si plusieurs, sinon le seul disponible
    const aff = affectationsActives.find((a) => a.role === roleChoisi) || affectationsActives[0] || affectation;
    if (!aff) {
      onError('Pas de chauffeur affecté. Crée d\'abord une affectation pour ce camion.');
      return;
    }
    try {
      await journeesApi.create({
        date,
        camion_id: camion.id,
        chauffeur_id: aff.chauffeur_id || aff.chauffeur?.id,
        motoboy_id: aff.motoboy_id || aff.motoboy?.id || null,
        capital_remis: camion.capital_journalier || 250000,
      });
      onChange();
    } catch (err) {
      onError(err.message);
    }
  }

  let statut, statutClass;
  if (estCloture) {
    statut = 'Clôturé';
    statutClass = 'badge-actif';
  } else if (estDemarre) {
    statut = 'En cours';
    statutClass = 'badge-encours';
  } else if (sansAffectation) {
    statut = 'Sans affectation';
    statutClass = 'badge-inactif';
  } else {
    statut = 'Pas démarré';
    statutClass = 'badge-pasdemarre';
  }

  return (
    <div className={`camion-card ${estDemarre ? 'is-active' : ''}`} onClick={estDemarre ? onOuvrir : undefined}>
      <div className="camion-card-header">
        <div>
          <div className="camion-card-numero">
            {camion.numero}
            {camion.immatriculation && (
              <span className="camion-card-immat">· {camion.immatriculation}</span>
            )}
          </div>
          {aPlusieurs ? (
            <div className="camion-card-equipage" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {affectationsActives.map((a) => (
                <span key={a.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span className={`badge ${a.role === 'titulaire' ? 'badge-actif' : 'badge-encours'}`} style={{ fontSize: 11 }}>
                    {a.role === 'titulaire' ? 'Titulaire' : 'Mercenaire'}
                  </span>
                  {a.chauffeur?.nom_complet}
                  {a.motoboy && <span className="muted" style={{ fontSize: 11 }}> · motoboy {a.motoboy.nom_complet}</span>}
                </span>
              ))}
            </div>
          ) : chauffeur ? (
            <div className="camion-card-equipage">
              {chauffeur.nom_complet}
              <span className={`badge badge-type-${chauffeur.type}`} style={{ marginLeft: 6 }}>
                {chauffeur.type}
              </span>
              {motoboy && <span className="muted"> · motoboy {motoboy.nom_complet}</span>}
            </div>
          ) : (
            <div className="camion-card-equipage muted">Aucun chauffeur affecté</div>
          )}
        </div>
        <span className={`badge ${statutClass}`}>{statut}</span>
      </div>

      {estDemarre && (
        <>
          <div className="camion-card-stats">
            <div>
              <div className="muted">Tours</div>
              <div className="camion-card-stat">{totaux.nb_tours}</div>
            </div>
            <div>
              <div className="muted">CA</div>
              <div className="camion-card-stat">{formatN((estDirection ? totaux.ca_total : totaux.ca_normal) / 1000 || 0)}k</div>
            </div>
            <div>
              <div className="muted">Dép. var.</div>
              <div className="camion-card-stat">{formatN(totaux.total_depenses / 1000)}k</div>
            </div>
            <div>
              <div className="muted">Dép. fixes</div>
              <div className="camion-card-stat">{formatN((totaux.cout_pannes || 0) / 1000)}k</div>
            </div>
            <div>
              <div className="muted">Versement</div>
              <div className="camion-card-stat">
                {versement ? formatN(versement.versement_recu / 1000) + 'k' : '—'}
              </div>
            </div>
          </div>

          <div className="camion-card-footer">
            <button className="btn btn-link" onClick={(e) => { e.stopPropagation(); onOuvrir(); }}>
              {estCloture ? 'Voir le détail' : 'Saisir la journée'}
              <Icon name="chevronRight" size={14} />
            </button>
          </div>
        </>
      )}

      {!estDemarre && (
        <div className="camion-card-footer" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
          {aPlusieurs && (
            <div style={{ background: 'var(--bg-elevated)', padding: 8, borderRadius: 6 }}>
              <div className="muted" style={{ fontSize: 12, marginBottom: 4 }}>Qui conduit aujourd'hui ?</div>
              <div style={{ display: 'flex', gap: 12 }}>
                {affectationsActives.map((a) => (
                  <label key={a.id} className="checkbox-row" style={{ fontSize: 13 }}>
                    <input
                      type="radio"
                      name={`role-${camion.id}`}
                      checked={roleChoisi === a.role}
                      onChange={() => setRoleChoisi(a.role)}
                    />
                    <span>{a.role === 'titulaire' ? 'Titulaire' : 'Mercenaire'} ({a.chauffeur?.nom_complet})</span>
                  </label>
                ))}
              </div>
            </div>
          )}
          <button
            className="btn btn-primary"
            onClick={demarrer}
            disabled={affectationsActives.length === 0 && !chauffeur}
            title={affectationsActives.length === 0 && !chauffeur ? 'Aucun chauffeur affecté' : ''}
          >
            <Icon name="plus" size={16} />
            Démarrer la journée
          </button>
        </div>
      )}
    </div>
  );
}
