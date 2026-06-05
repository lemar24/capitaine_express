import { useEffect, useState, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { rapportsApi, categoriesDepensesApi } from '../api';
import Icon from '../components/Icon';
import Toast from '../components/Toast';
import EmptyState from '../components/EmptyState';

const fmt = (n) => (n || 0).toLocaleString('fr-FR');
const MOIS_NOMS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

const LIBELLES_CATEGORIES = {
  achat_sable: 'Achat sable',
  carburant: 'Carburant',
  frais_route: 'Frais de route',
  piece: 'Pièces',
  entretien: 'Entretien',
  lavage: 'Lavage',
  vidange: 'Vidange',
  soudure: 'Soudure',
  remorquage: 'Remorquage',
  salaire: 'Salaire',
  main_oeuvre_mecanicien: 'M.O. mécanicien',
  main_oeuvre_electricien: 'M.O. électricien',
  autre: 'Autre',
};

const get = (obj, path, fallback) => {
  try {
    return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj) ?? fallback;
  } catch {
    return fallback;
  }
};
const arr = (x) => (Array.isArray(x) ? x : []);

export default function RapportMensuelPage() {
  const now = new Date();
  const [annee, setAnnee] = useState(now.getFullYear());
  const [mois, setMois] = useState(now.getMonth() + 1);
  const [rapport, setRapport] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);
  const [toast, setToast] = useState({ open: false, type: 'success', message: '' });

  const charger = useCallback(async () => {
    setChargement(true);
    setErreur(null);
    try {
      const data = await rapportsApi.mensuel(annee, mois);
      setRapport(data);
    } catch (e) {
      setErreur(e.message);
      setRapport(null);
      setToast({ open: true, type: 'error', message: e.message });
    } finally {
      setChargement(false);
    }
  }, [annee, mois]);

  useEffect(() => { charger(); }, [charger]);

  function moisPrec() {
    if (mois === 1) { setMois(12); setAnnee(annee - 1); }
    else setMois(mois - 1);
  }

  function moisSuiv() {
    if (mois === 12) { setMois(1); setAnnee(annee + 1); }
    else setMois(mois + 1);
  }

  function imprimer() { window.print(); }

  // Extraction défensive des données
  const parCamion = arr(get(rapport, 'par_camion', []));
  const kpi = get(rapport, 'kpi', { ca_total: 0, charges_total: 0, benefice: 0, nb_tours: 0 });
  const stats = get(rapport, 'stats', { journees_total: 0, jours_travailles: 0, camions_actifs: 0 });
  const comparaison = get(rapport, 'comparaison', {});
  const synthese = get(rapport, 'synthese', {});

  const aucuneDonnee = !chargement && (
    !rapport ||
    parCamion.length === 0 ||
    parCamion.every((c) => get(c, 'totaux.nb_tours', 0) === 0)
  );

  function exporterExcel() {
    try {
      const wb = XLSX.utils.book_new();
      const moisLabel = `${MOIS_NOMS[mois - 1]} ${annee}`;

      // ============ FEUILLE 1 : SYNTHÈSE ============
      const synth = [
        ['Rapport mensuel Capitaine Express'],
        [moisLabel],
        [`Généré le ${new Date().toLocaleDateString('fr-FR')} à ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`],
        [],
        ['Indicateurs clés'],
        ['Camions actifs', stats.camions_actifs || 0],
        ['Jours travaillés', stats.jours_travailles || 0],
        ['Journées saisies', stats.journees_total || 0],
        [],
        ['Performance', 'Montant (FCFA)', 'Évolution vs mois précédent'],
        ['Chiffre d\'affaires', kpi.ca_total || 0, formatEvolution(get(comparaison, 'ca_total.evolution', null))],
        ['Charges totales', kpi.charges_total || 0, kpi.ca_total ? `${Math.round((kpi.charges_total / kpi.ca_total) * 100)}% du CA` : ''],
        ['Bénéfice net', kpi.benefice || 0, formatEvolution(get(comparaison, 'benefice.evolution', null))],
        ['Tours réalisés', kpi.nb_tours || 0, formatEvolution(get(comparaison, 'nb_tours.evolution', null))],
        [],
        ['Moyennes par tour'],
        ['Recette moyenne / tour', kpi.nb_tours ? Math.round(kpi.ca_total / kpi.nb_tours) : 0],
        ['Coût moyen / tour', kpi.nb_tours ? Math.round(kpi.charges_total / kpi.nb_tours) : 0],
      ];

      if (synthese.meilleur_camion) {
        synth.push([], ['Faits marquants']);
        synth.push(['Meilleur bénéfice', `Camion ${synthese.meilleur_camion.numero}`, synthese.meilleur_camion.benefice]);
      }
      if (synthese.plus_grosse_depense) {
        synth.push(['Plus grosses dépenses', `Camion ${synthese.plus_grosse_depense.numero}`, synthese.plus_grosse_depense.montant]);
      }

      const ws1 = XLSX.utils.aoa_to_sheet(synth);
      ws1['!cols'] = [{ wch: 28 }, { wch: 20 }, { wch: 32 }];
      XLSX.utils.book_append_sheet(wb, ws1, 'Synthèse');

      // ============ FEUILLE 2 : DÉTAIL PAR CAMION ============
      const detail = [
        ['Camion', 'Immatriculation', 'Chauffeur(s)', 'Jours actifs', 'Tours', 'Chiffre d\'affaires (FCFA)', 'Dépenses variables (FCFA)', 'Dépenses fixes / pannes (FCFA)', 'Bénéfice (FCFA)', 'Dont bénéfice partenaires (FCFA)'],
      ];
      parCamion.forEach((c) => {
        const t = get(c, 'totaux', {});
        const cam = get(c, 'camion', {});
        detail.push([
          cam.numero || '',
          cam.immatriculation || '',
          arr(c.chauffeurs_distincts).join(', '),
          c.jours_actifs || 0,
          t.nb_tours || 0,
          t.recette || 0,
          t.depenses_total || 0,
          t.cout_pannes || 0,
          t.benefice || 0,
          t.benefice_partenaire || 0,
        ]);
      });
      detail.push([
        'TOTAL', '', '',
        stats.journees_total || 0,
        kpi.nb_tours || 0,
        kpi.ca_total || 0,
        kpi.charges_total || 0,
        parCamion.reduce((s, c) => s + (get(c, 'totaux.cout_pannes', 0)), 0),
        kpi.benefice || 0,
        parCamion.reduce((s, c) => s + (get(c, 'totaux.benefice_partenaire', 0)), 0),
      ]);

      const ws2 = XLSX.utils.aoa_to_sheet(detail);
      ws2['!cols'] = [{ wch: 10 }, { wch: 14 }, { wch: 26 }, { wch: 12 }, { wch: 8 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 }];
      XLSX.utils.book_append_sheet(wb, ws2, 'Détail par camion');

      // ============ FEUILLE 3 : TOURS PAR TYPE ============
      const tours = [['Camion', 'Type de tour', 'Nombre', 'Montant total (FCFA)']];
      parCamion.forEach((c) => {
        const cam = get(c, 'camion', {});
        arr(c.tours_par_type).forEach((t) => {
          tours.push([cam.numero || '', t.type_nom || '—', t.nb || 0, t.montant_total || 0]);
        });
      });
      const ws3 = XLSX.utils.aoa_to_sheet(tours);
      ws3['!cols'] = [{ wch: 10 }, { wch: 28 }, { wch: 10 }, { wch: 20 }];
      XLSX.utils.book_append_sheet(wb, ws3, 'Tours');

      // ============ FEUILLE 4 : DÉPENSES PAR CATÉGORIE ============
      const dep = [['Camion', 'Catégorie', 'Nombre', 'Montant total (FCFA)']];
      parCamion.forEach((c) => {
        const cam = get(c, 'camion', {});
        arr(c.depenses_par_categorie).forEach((d) => {
          dep.push([cam.numero || '', LIBELLES_CATEGORIES[d.categorie] || d.categorie, d.nb || 0, d.montant_total || 0]);
        });
      });
      const ws4 = XLSX.utils.aoa_to_sheet(dep);
      ws4['!cols'] = [{ wch: 10 }, { wch: 22 }, { wch: 10 }, { wch: 20 }];
      XLSX.utils.book_append_sheet(wb, ws4, 'Dépenses');

      // ============ FEUILLE 5 : PANNES (uniquement si présentes) ============
      const aPannes = parCamion.some((c) => arr(c.pannes_par_type).length > 0);
      if (aPannes) {
        const pannes = [['Camion', 'Type de panne', 'Nombre', 'Coût total (FCFA)']];
        parCamion.forEach((c) => {
          const cam = get(c, 'camion', {});
          arr(c.pannes_par_type).forEach((p) => {
            pannes.push([cam.numero || '', p.panne_nom || '—', p.nb || 0, p.cout_total || 0]);
          });
        });
        const ws5 = XLSX.utils.aoa_to_sheet(pannes);
        ws5['!cols'] = [{ wch: 10 }, { wch: 28 }, { wch: 10 }, { wch: 20 }];
        XLSX.utils.book_append_sheet(wb, ws5, 'Pannes');
      }

      // ============ FEUILLE 6 : FORMAT COMPTABLE (style modele Excel comptable) ============
      // Colonnes : chaque camion + TOTAL. Lignes : grouped par categorie de depenses
      const camionsActifs = parCamion.filter((c) => get(c, 'totaux.nb_tours', 0) > 0 || arr(c.depenses_par_categorie).length > 0);
      const enTetes = ['', ...camionsActifs.map((c) => `${get(c, 'camion.numero', '?')}${arr(c.chauffeurs_distincts).length ? ' / ' + arr(c.chauffeurs_distincts).join(' & ') : ''}`), 'TOTAL'];

      const ligneSomme = (cellsParCamion) => {
        const cells = camionsActifs.map((_, i) => cellsParCamion[i] || 0);
        const total = cells.reduce((s, v) => s + (v || 0), 0);
        return [...cells, total];
      };

      const sommeCategorieGroupe = (camion, grp) => {
        return arr(camion.depenses_par_categorie)
          .filter((d) => (d.groupe || 'autre') === grp)
          .reduce((s, d) => s + (d.montant_total || 0), 0);
      };

      const rows = [];
      rows.push([`RAPPORT CAPITAINE EXPRESS ${MOIS_NOMS[mois - 1].toUpperCase()} ${annee}`]);
      rows.push([]);
      rows.push(enTetes);

      // ---- RECETTE ----
      rows.push(['RECETTE', ...ligneSomme(camionsActifs.map((c) => get(c, 'totaux.nb_tours', 0) ? null : null))]);
      rows.push(['Nombre de tours', ...ligneSomme(camionsActifs.map((c) => get(c, 'totaux.nb_tours', 0)))]);
      rows.push(["Chiffre d'affaires", ...ligneSomme(camionsActifs.map((c) => get(c, 'totaux.ca_total', get(c, 'totaux.recette', 0))))]);
      rows.push([]);

      // ---- DEPENSES VARIABLES (groupees par groupe de categorie) ----
      const groupes = [
        { code: 'achat_sable', titre: 'ACHAT SABLE / FOURNITURES TOUR' },
        { code: 'carburant', titre: 'CARBURANT' },
        { code: 'materiel', titre: 'ACHAT MATERIEL / PIECES' },
        { code: 'entretien', titre: 'ENTRETIEN' },
        { code: 'remuneration', titre: 'REMUNERATION' },
        { code: 'autre', titre: 'AUTRES DEPENSES' },
      ];

      let totalParCamionDepVar = camionsActifs.map(() => 0);
      groupes.forEach((g) => {
        const valeurs = camionsActifs.map((c) => sommeCategorieGroupe(c, g.code));
        const total = valeurs.reduce((s, v) => s + v, 0);
        if (total > 0) {
          rows.push([g.titre, ...valeurs, total]);
          // detail des categories de ce groupe
          const categoriesDuGroupe = new Set();
          camionsActifs.forEach((c) => {
            arr(c.depenses_par_categorie).forEach((d) => {
              if ((d.groupe || 'autre') === g.code) categoriesDuGroupe.add(d.libelle || d.categorie);
            });
          });
          [...categoriesDuGroupe].forEach((lib) => {
            const vals = camionsActifs.map((c) => {
              const d = arr(c.depenses_par_categorie).find((x) => (x.libelle || x.categorie) === lib && (x.groupe || 'autre') === g.code);
              return d?.montant_total || 0;
            });
            rows.push([`   ${lib}`, ...vals, vals.reduce((s, v) => s + v, 0)]);
          });
          valeurs.forEach((v, i) => { totalParCamionDepVar[i] += v; });
        }
      });
      rows.push([]);

      // ---- DEPENSES FIXES (PANNES) ----
      const pannesParCamion = camionsActifs.map((c) => get(c, 'totaux.cout_pannes', 0));
      rows.push(['DEPENSES FIXES (PANNES)', ...pannesParCamion, pannesParCamion.reduce((s, v) => s + v, 0)]);
      rows.push([]);

      // ---- RESULTAT ----
      rows.push(['TOTAL CHIFFRE D\'AFFAIRES', ...ligneSomme(camionsActifs.map((c) => get(c, 'totaux.ca_total', get(c, 'totaux.recette', 0))))]);
      rows.push(['TOTAL CHARGES (dep. var. + pannes)', ...ligneSomme(camionsActifs.map((c, i) => totalParCamionDepVar[i] + pannesParCamion[i]))]);
      rows.push(['BENEFICE PAR CAMION', ...ligneSomme(camionsActifs.map((c) => get(c, 'totaux.benefice', 0)))]);
      rows.push([]);
      rows.push(['BENEFICE GENERAL', '', ...camionsActifs.slice(0, -1).map(() => ''), kpi.benefice || 0]);

      const ws6 = XLSX.utils.aoa_to_sheet(rows);
      ws6['!cols'] = [{ wch: 36 }, ...camionsActifs.map(() => ({ wch: 16 })), { wch: 18 }];
      XLSX.utils.book_append_sheet(wb, ws6, 'Format comptable');

      const nomFichier = `rapport-capitaine-express-${annee}-${String(mois).padStart(2, '0')}.xlsx`;
      XLSX.writeFile(wb, nomFichier);

      setToast({ open: true, type: 'success', message: `Fichier "${nomFichier}" généré` });
    } catch (e) {
      setToast({ open: true, type: 'error', message: `Erreur export Excel : ${e.message}` });
    }
  }

  function formatEvolution(v) {
    if (v == null) return '—';
    return `${v > 0 ? '+' : ''}${v}%`;
  }

  return (
    <div className="page page-large rapport-page">
      <header className="page-header rapport-controls">
        <div>
          <h1 className="page-title">Rapport mensuel</h1>
          <p className="page-subtitle">
            Synthèse financière et opérationnelle. Exportable en PDF ou Excel.
          </p>
        </div>
        <div className="rapport-actions">
          <button className="btn" onClick={moisPrec}>
            <Icon name="chevronRight" size={16} className="flip-horizontal" />
          </button>
          <span className="rapport-periode-label">{MOIS_NOMS[mois - 1]} {annee}</span>
          <button className="btn" onClick={moisSuiv}>
            <Icon name="chevronRight" size={16} />
          </button>
          <button className="btn" onClick={exporterExcel} disabled={aucuneDonnee} title="Télécharger un fichier .xlsx">
            <Icon name="list" size={16} />
            Exporter Excel
          </button>
          <button className="btn btn-primary" onClick={imprimer} disabled={aucuneDonnee}>
            <Icon name="list" size={16} />
            Imprimer / PDF
          </button>
        </div>
      </header>

      {chargement ? (
        <div className="loader">Chargement…</div>
      ) : erreur ? (
        <EmptyState
          icon="alert"
          title="Impossible de générer le rapport"
          message={erreur}
        />
      ) : aucuneDonnee ? (
        <EmptyState
          icon="list"
          title={`Pas de données pour ${MOIS_NOMS[mois - 1]} ${annee}`}
          message="Aucune journée n'a été saisie sur cette période. Saisis au moins quelques journées (avec tours, dépenses ou pannes) pour pouvoir générer un rapport."
        />
      ) : (
        <div className="rapport-document">
          <header className="rapport-header">
            <div>
              <div className="rapport-titre">Rapport mensuel Capitaine Express</div>
              <div className="rapport-meta">
                {MOIS_NOMS[mois - 1]} {annee} ·{' '}
                {stats.camions_actifs} camion{stats.camions_actifs > 1 ? 's' : ''} actif{stats.camions_actifs > 1 ? 's' : ''} ·{' '}
                {stats.jours_travailles} jour{stats.jours_travailles > 1 ? 's' : ''} travaillé{stats.jours_travailles > 1 ? 's' : ''}
              </div>
            </div>
            <div className="rapport-genere">
              Généré le {new Date().toLocaleDateString('fr-FR')}<br />
              à {new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
            </div>
          </header>

          <section className="rapport-kpis">
            <KpiBox
              label="Chiffre d'affaires"
              value={fmt(kpi.ca_total) + ' FCFA'}
              evolution={get(comparaison, 'ca_total.evolution', null)}
            />
            <KpiBox
              label="Dépenses variables"
              value={fmt(kpi.depenses_variables || 0) + ' FCFA'}
              note={`${kpi.ca_total ? Math.round(((kpi.depenses_variables || 0) / kpi.ca_total) * 100) : 0}% du CA`}
            />
            <KpiBox
              label="Dépenses fixes (pannes)"
              value={fmt(kpi.depenses_fixes || 0) + ' FCFA'}
              note={`${kpi.ca_total ? Math.round(((kpi.depenses_fixes || 0) / kpi.ca_total) * 100) : 0}% du CA`}
            />
            <KpiBox
              label="Bénéfice net"
              value={fmt(kpi.benefice) + ' FCFA'}
              evolution={get(comparaison, 'benefice.evolution', null)}
              positive={kpi.benefice >= 0}
            />
            <KpiBox
              label="Tours réalisés"
              value={String(kpi.nb_tours || 0)}
              note={stats.camions_actifs ? `~${Math.round(kpi.nb_tours / stats.camions_actifs)} / camion` : ''}
            />
            <KpiBox
              label="Kilométrage moyen"
              value={fmt(kpi.km_moyen || 0) + ' km'}
              note={kpi.km_total ? `Total ${fmt(kpi.km_total)} km` : ''}
            />
          </section>

          <h2 className="rapport-section-titre">Détail par camion</h2>
          <table className="rapport-table">
            <thead>
              <tr>
                <th>Camion · chauffeur(s)</th>
                <th className="num">Jours</th>
                <th className="num">Tours</th>
                <th className="num">Chiffre d’affaires</th>
                <th className="num">Dépenses variables</th>
                <th className="num">Dép. fixes (pannes)</th>
                <th className="num">Bénéfice</th>
                <th className="num">Dont partenaires</th>
              </tr>
            </thead>
            <tbody>
              {parCamion.map((c) => {
                const t = get(c, 'totaux', {});
                const camion = get(c, 'camion', {});
                const chauffeurs = arr(c.chauffeurs_distincts);
                return (
                  <tr key={camion.id}>
                    <td>
                      <strong>{camion.numero}</strong>
                      {chauffeurs.length > 0 && (
                        <span className="muted"> · {chauffeurs.join(', ')}</span>
                      )}
                    </td>
                    <td className="num">{c.jours_actifs || 0}</td>
                    <td className="num">{t.nb_tours || 0}</td>
                    <td className="num">{fmt(t.recette)}</td>
                    <td className="num">{fmt(t.depenses_total)}</td>
                    <td className="num">{arr(c.pannes_par_type).length ? fmt(t.cout_pannes) : '—'}</td>
                    <td className={`num rapport-benefice ${(t.benefice || 0) >= 0 ? 'positif' : 'negatif'}`}>
                      {fmt(t.benefice)}
                    </td>
                    <td className="num">{t.benefice_partenaire ? fmt(t.benefice_partenaire) : '—'}</td>
                  </tr>
                );
              })}
              <tr className="rapport-total">
                <td>Total</td>
                <td className="num">{stats.journees_total || 0}</td>
                <td className="num">{kpi.nb_tours || 0}</td>
                <td className="num">{fmt(kpi.ca_total)}</td>
                <td className="num">{fmt(kpi.charges_total)}</td>
                <td className="num">{fmt(parCamion.reduce((s, c) => s + (get(c, 'totaux.cout_pannes', 0)), 0))}</td>
                <td className={`num rapport-benefice ${(kpi.benefice || 0) >= 0 ? 'positif' : 'negatif'}`}>
                  {fmt(kpi.benefice)}
                </td>
                <td className="num">{fmt(parCamion.reduce((s, c) => s + (get(c, 'totaux.benefice_partenaire', 0)), 0))}</td>
              </tr>
            </tbody>
          </table>

          <h2 className="rapport-section-titre">Détail des tours et dépenses</h2>
          {parCamion.filter((c) => get(c, 'totaux.nb_tours', 0) > 0).map((c) => (
            <DetailCamion key={get(c, 'camion.id')} item={c} />
          ))}

          {parCamion.some((c) => arr(c.pannes_par_type).length > 0) && (
            <>
              <h2 className="rapport-section-titre">Dépenses fixes (pannes) du mois</h2>
              <table className="rapport-table rapport-table-compact">
                <thead>
                  <tr>
                    <th>Camion</th>
                    <th>Type de panne</th>
                    <th className="num">Nombre</th>
                    <th className="num">Coût total</th>
                  </tr>
                </thead>
                <tbody>
                  {parCamion.flatMap((c) =>
                    arr(c.pannes_par_type).map((p, idx) => (
                      <tr key={`${get(c, 'camion.id')}-${idx}`}>
                        <td>{get(c, 'camion.numero', '—')}</td>
                        <td>{p.panne_nom || '—'}</td>
                        <td className="num">{p.nb || 0}</td>
                        <td className="num">{fmt(p.cout_total)}</td>
                      </tr>
                    ))
                  )}
                  <tr className="rapport-total">
                    <td colSpan={2}>Total pannes</td>
                    <td className="num">{parCamion.reduce((s, c) => s + arr(c.pannes_par_type).reduce((ss, p) => ss + (p.nb || 0), 0), 0)}</td>
                    <td className="num">{fmt(parCamion.reduce((s, c) => s + (get(c, 'totaux.cout_pannes', 0)), 0))}</td>
                  </tr>
                </tbody>
              </table>
            </>
          )}

          {/* Kilométrage par camion avec ratios coûts/km (v0.23 + v0.25) */}
          {arr(get(rapport, 'kilometrage_par_camion')).filter((k) => k.km_parcourus || k.km_attendus).length > 0 && (
            <>
              <h2 className="rapport-section-titre">Kilométrage par camion</h2>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Camion</th>
                      <th className="num">Km parcourus</th>
                      <th className="num">Km attendus</th>
                      <th className="num">Écart</th>
                      <th className="num">Km / tour</th>
                      <th className="num">Dép. var. / km</th>
                      <th className="num">Dép. fixes / km</th>
                      <th className="num">Bénéfice / km</th>
                    </tr>
                  </thead>
                  <tbody>
                    {arr(rapport.kilometrage_par_camion).filter((k) => k.km_parcourus || k.km_attendus).map((k) => (
                      <tr key={k.camion_id}>
                        <td className="numero">{k.camion_numero || '—'}</td>
                        <td className="num">{fmt(k.km_parcourus)} km</td>
                        <td className="num">{fmt(k.km_attendus)} km</td>
                        <td className={`num ${(k.ecart || 0) > 0 ? 'rapport-benefice negatif' : ((k.ecart || 0) < 0 ? 'muted' : '')}`}>
                          {(k.ecart || 0) > 0 ? '+' : ''}{fmt(k.ecart)} km
                          {k.etat === 'surplus' && <span className="badge" style={{ background: '#fdecea', color: '#c62828', marginLeft: 6, fontSize: 10 }}>Surplus</span>}
                        </td>
                        <td className="num">{k.km_par_tour ? fmt(k.km_par_tour) + ' km' : '—'}</td>
                        <td className="num">{k.km_parcourus > 0 ? fmt(k.depenses_var_par_km) + ' FCFA' : '—'}</td>
                        <td className="num">{k.km_parcourus > 0 ? fmt(k.depenses_fix_par_km) + ' FCFA' : '—'}</td>
                        <td className={`num ${k.benefice_par_km < 0 ? 'rapport-benefice negatif' : 'rapport-benefice positif'}`}>
                          {k.km_parcourus > 0 ? fmt(k.benefice_par_km) + ' FCFA' : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                Surplus en rouge = le camion a roulé plus que prévu (détours, trajets non déclarés). Les ratios « par km » permettent de comparer la rentabilité réelle de chaque camion.
              </p>
            </>
          )}

          {/* Pannes par type x camion (v0.21) */}
          {arr(get(rapport, 'pannes_type_par_camion')).length > 0 && (
            <>
              <h2 className="rapport-section-titre">Pannes par type et par camion</h2>
              <PannesParCamionTable lignes={arr(rapport.pannes_type_par_camion)} fmt={fmt} />
            </>
          )}

          {/* Sorties de stock par camion (v0.21) */}
          {arr(get(rapport, 'sorties_stock_par_camion')).length > 0 && (
            <>
              <h2 className="rapport-section-titre">Sorties de stock par camion</h2>
              <table className="rapport-table rapport-table-compact">
                <thead>
                  <tr>
                    <th>Camion</th>
                    <th>Article</th>
                    <th className="num">Quantité</th>
                    <th className="num">Nb sorties</th>
                  </tr>
                </thead>
                <tbody>
                  {arr(rapport.sorties_stock_par_camion).map((s, i) => (
                    <tr key={i}>
                      <td><strong>{s.camion_numero}</strong></td>
                      <td>{s.article_nom}</td>
                      <td className="num">{fmt(s.quantite_totale)} {s.unite}</td>
                      <td className="num">{s.nb_sorties}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}


          <section className="rapport-synthese">
            <h2 className="rapport-section-titre">Synthèse</h2>
            <ul>
              {synthese.meilleur_camion && (
                <li>
                  <strong>Meilleur bénéfice</strong> : Camion{' '}
                  <strong>{synthese.meilleur_camion.numero}</strong> avec{' '}
                  <strong>{fmt(synthese.meilleur_camion.benefice)} FCFA</strong> de bénéfice.
                </li>
              )}
              {synthese.plus_grosse_depense && (
                <li>
                  <strong>Plus grosse dépense</strong> : Camion{' '}
                  <strong>{synthese.plus_grosse_depense.numero}</strong> avec{' '}
                  <strong>{fmt(synthese.plus_grosse_depense.montant)} FCFA</strong> de
                  dépenses totales.
                </li>
              )}
              {get(comparaison, 'ca_total.evolution') != null && (
                <li>
                  <strong>Évolution CA</strong> :{' '}
                  <span className={comparaison.ca_total.evolution >= 0 ? 'positif' : 'negatif'}>
                    {comparaison.ca_total.evolution > 0 ? '+' : ''}
                    {comparaison.ca_total.evolution}%
                  </span>{' '}
                  vs mois précédent ({fmt(comparaison.ca_total.precedent)} FCFA).
                </li>
              )}
              {get(comparaison, 'benefice.evolution') != null && (
                <li>
                  <strong>Évolution bénéfice</strong> :{' '}
                  <span className={comparaison.benefice.evolution >= 0 ? 'positif' : 'negatif'}>
                    {comparaison.benefice.evolution > 0 ? '+' : ''}
                    {comparaison.benefice.evolution}%
                  </span>{' '}
                  vs mois précédent.
                </li>
              )}
              <li>
                <strong>Coût moyen par tour</strong> :{' '}
                {kpi.nb_tours ? fmt(Math.round(kpi.charges_total / kpi.nb_tours)) : '—'} FCFA.
                <strong> Recette moyenne par tour</strong> :{' '}
                {kpi.nb_tours ? fmt(Math.round(kpi.ca_total / kpi.nb_tours)) : '—'} FCFA.
              </li>
            </ul>
          </section>

          <footer className="rapport-footer">
            Capitaine Express · rapport généré automatiquement
          </footer>
        </div>
      )}

      <Toast open={toast.open} type={toast.type} message={toast.message} onClose={() => setToast({ ...toast, open: false })} />
    </div>
  );
}

function KpiBox({ label, value, evolution, note, positive }) {
  return (
    <div className="rapport-kpi">
      <div className="rapport-kpi-label">{label}</div>
      <div className={`rapport-kpi-value ${positive === true ? 'positif' : positive === false ? 'negatif' : ''}`}>{value}</div>
      {evolution != null && (
        <div className={`rapport-kpi-evolution ${evolution >= 0 ? 'positif' : 'negatif'}`}>
          {evolution > 0 ? '↑ +' : evolution < 0 ? '↓ ' : ''}{evolution}% vs mois précédent
        </div>
      )}
      {note && evolution == null && <div className="rapport-kpi-note">{note}</div>}
    </div>
  );
}

function DetailCamion({ item }) {
  const camion = item.camion || {};
  const toursParType = Array.isArray(item.tours_par_type) ? item.tours_par_type : [];
  const depensesParCat = Array.isArray(item.depenses_par_categorie) ? item.depenses_par_categorie : [];

  return (
    <div className="rapport-camion-detail">
      <h3>
        {camion.numero || '—'}
        {camion.immatriculation && <span className="muted"> · {camion.immatriculation}</span>}
      </h3>
      <div className="rapport-camion-detail-grid">
        <div>
          <strong>Tours par type</strong>
          {toursParType.length === 0 ? <p className="muted">Aucun</p> : (
            <table className="rapport-table rapport-table-compact">
              <thead><tr><th>Type</th><th className="num">Nombre</th><th className="num">Montant</th></tr></thead>
              <tbody>
                {toursParType.map((t, idx) => (
                  <tr key={idx}>
                    <td>{t.type_nom || '—'}</td>
                    <td className="num">{t.nb || 0}</td>
                    <td className="num">{fmt(t.montant_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div>
          <strong>Dépenses par catégorie</strong>
          {depensesParCat.length === 0 ? <p className="muted">Aucune</p> : (
            <table className="rapport-table rapport-table-compact">
              <thead><tr><th>Catégorie</th><th className="num">Nombre</th><th className="num">Montant</th></tr></thead>
              <tbody>
                {depensesParCat.map((d, idx) => (
                  <tr key={idx}>
                    <td>{LIBELLES_CATEGORIES[d.categorie] || d.categorie || '—'}</td>
                    <td className="num">{d.nb || 0}</td>
                    <td className="num">{fmt(d.montant_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Tableau croise pannes par type x camion (v0.21)
// ============================================================
function PannesParCamionTable({ lignes, fmt }) {
  // Construire la liste des camions et des types de panne uniques
  const camions = [...new Map(lignes.map((l) => [l.camion_numero, { numero: l.camion_numero, id: l.camion_id }])).values()];
  const types = [...new Set(lignes.map((l) => l.panne_nom || '—'))];
  // Map d'acces : [camion_numero][panne_nom] = { nombre, cout_total }
  const cellule = (numero, panne) =>
    lignes.find((l) => l.camion_numero === numero && (l.panne_nom || '—') === panne) || { nombre: 0, cout_total: 0 };
  // Totaux par camion et par type
  const totalCamion = (numero) => lignes.filter((l) => l.camion_numero === numero).reduce((s, l) => s + (l.cout_total || 0), 0);
  const totalType = (panne) => lignes.filter((l) => (l.panne_nom || '—') === panne).reduce((s, l) => s + (l.cout_total || 0), 0);
  const grandTotal = lignes.reduce((s, l) => s + (l.cout_total || 0), 0);

  return (
    <table className="rapport-table rapport-table-compact">
      <thead>
        <tr>
          <th>Type de panne</th>
          {camions.map((c) => <th key={c.numero} className="num">{c.numero}</th>)}
          <th className="num">Total</th>
        </tr>
      </thead>
      <tbody>
        {types.map((t) => (
          <tr key={t}>
            <td><strong>{t}</strong></td>
            {camions.map((c) => {
              const v = cellule(c.numero, t);
              return (
                <td key={c.numero} className="num">
                  {v.cout_total ? <>{fmt(v.cout_total)}<span className="muted" style={{ fontSize: 11 }}> ({v.nombre})</span></> : '—'}
                </td>
              );
            })}
            <td className="num"><strong>{fmt(totalType(t))}</strong></td>
          </tr>
        ))}
        <tr className="rapport-total">
          <td>Total par camion</td>
          {camions.map((c) => <td key={c.numero} className="num"><strong>{fmt(totalCamion(c.numero))}</strong></td>)}
          <td className="num"><strong>{fmt(grandTotal)}</strong></td>
        </tr>
      </tbody>
    </table>
  );
}
