import { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import { importApi, camionsApi } from '../api';
import Icon from '../components/Icon';
import Toast from '../components/Toast';

const fmt = (n) => (n || 0).toLocaleString('fr-FR');
const MOIS_NOMS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

export default function ImportPage() {
  const [lignes, setLignes] = useState([]);
  const [nomFichier, setNomFichier] = useState('');
  const [erreurs, setErreurs] = useState([]);
  const [importation, setImportation] = useState(false);
  const [resultat, setResultat] = useState(null);
  const [toast, setToast] = useState({ open: false, type: 'success', message: '' });
  const fileInputRef = useRef(null);

  function telechargerModele() {
    try {
      const wb = XLSX.utils.book_new();

      // Feuille principale avec exemples
      const donnees = [
        ['mois', 'camion_numero', 'chauffeur_nom', 'nb_tours', 'recette', 'depenses', 'pannes_cout', 'versement'],
        // Lignes d'exemple
        ['2025-01', 'C1', 'Joseph', 65, 19500000, 13200000, 50000, 6250000],
        ['2025-01', 'C2', 'Ibrahim', 58, 17400000, 12100000, 30000, 5300000],
        ['2025-02', 'C1', 'Joseph', 60, 18000000, 12600000, 0, 5400000],
      ];

      const ws = XLSX.utils.aoa_to_sheet(donnees);
      ws['!cols'] = [
        { wch: 12 }, // mois
        { wch: 16 }, // camion
        { wch: 22 }, // chauffeur
        { wch: 10 }, // nb_tours
        { wch: 18 }, // recette
        { wch: 18 }, // depenses
        { wch: 16 }, // pannes
        { wch: 18 }, // versement
      ];
      XLSX.utils.book_append_sheet(wb, ws, 'Import');

      // Feuille d'instructions
      const instructions = [
        ['Comment remplir ce modele'],
        [],
        ['1. Une ligne = un camion sur un mois donne'],
        ['2. mois : format YYYY-MM (exemple : 2025-01 pour janvier 2025)'],
        ['3. camion_numero : le numero du camion tel qu\'il existe dans l\'appli (ex: C1, C2...)'],
        ['4. chauffeur_nom : optionnel, le nom du chauffeur principal du mois. Laisser vide si inconnu.'],
        ['5. nb_tours : nombre total de tours effectues sur le mois (entier)'],
        ['6. recette : chiffre d\'affaires total du mois en FCFA (somme des recettes des tours)'],
        ['7. depenses : depenses totales du mois en FCFA (achat sable + carburant + pieces + ...)'],
        ['8. pannes_cout : cout total des pannes du mois en FCFA (0 si pas de panne)'],
        ['9. versement : montant total verse a la direction sur le mois en FCFA'],
        [],
        ['Notes :'],
        ['- Le camion doit deja exister dans la section Camions de l\'appli'],
        ['- Si le chauffeur est inconnu, l\'import utilisera un chauffeur generique nomme "Chauffeur historique"'],
        ['- Les lignes d\'exemple sont a remplacer ou supprimer'],
        ['- Une journee de synthese sera creee au dernier jour de chaque mois'],
        ['- Si une journee existe deja pour ce mois et ce camion, la ligne est ignoree'],
        [],
        ['Pour reset un import :'],
        ['- Bouton "Effacer les imports precedents" dans la page Import historique'],
        ['- Cela supprime uniquement les journees marquees comme import (pas tes saisies normales)'],
      ];
      const ws2 = XLSX.utils.aoa_to_sheet(instructions);
      ws2['!cols'] = [{ wch: 100 }];
      XLSX.utils.book_append_sheet(wb, ws2, 'Instructions');

      XLSX.writeFile(wb, 'modele-import-historique-capitaine-express.xlsx');
      setToast({ open: true, type: 'success', message: 'Modèle téléchargé' });
    } catch (e) {
      setToast({ open: true, type: 'error', message: 'Erreur génération modèle : ' + e.message });
    }
  }

  async function chargerFichier(file) {
    if (!file) return;
    setNomFichier(file.name);
    setErreurs([]);
    setResultat(null);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf);
      const ws = wb.Sheets[wb.SheetNames[0]];
      if (!ws) throw new Error('Fichier vide ou première feuille introuvable');

      const json = XLSX.utils.sheet_to_json(ws, { defval: null, raw: false });

      // Normalisation : on accepte les en-têtes en français ou en anglais
      const lignesNorm = json.map((row) => ({
        mois: String(row.mois || row.Mois || '').trim(),
        camion_numero: String(row.camion_numero || row['camion_numero'] || row.Camion || row.camion || '').trim(),
        chauffeur_nom: String(row.chauffeur_nom || row.Chauffeur || row.chauffeur || '').trim(),
        nb_tours: parseInt(row.nb_tours || row['nb_tours'] || row.Tours || row.tours || 0, 10) || 0,
        recette: parseFloat(String(row.recette || row.Recette || 0).replace(/\s/g, '').replace(',', '.')) || 0,
        depenses: parseFloat(String(row.depenses || row.Depenses || row['dépenses'] || 0).replace(/\s/g, '').replace(',', '.')) || 0,
        pannes_cout: parseFloat(String(row.pannes_cout || row.Pannes || row.pannes || 0).replace(/\s/g, '').replace(',', '.')) || 0,
        versement: parseFloat(String(row.versement || row.Versement || 0).replace(/\s/g, '').replace(',', '.')) || 0,
      }));

      // Validation préalable côté client
      const erreursLocales = [];
      lignesNorm.forEach((l, i) => {
        if (!l.mois) erreursLocales.push(`Ligne ${i + 2} : mois manquant`);
        else if (!/^\d{4}-\d{2}$/.test(l.mois)) erreursLocales.push(`Ligne ${i + 2} : format mois "${l.mois}" invalide (attendu YYYY-MM)`);
        if (!l.camion_numero) erreursLocales.push(`Ligne ${i + 2} : numéro camion manquant`);
      });

      const lignesValides = lignesNorm.filter((l, i) => {
        return l.mois && /^\d{4}-\d{2}$/.test(l.mois) && l.camion_numero;
      });

      if (lignesValides.length === 0) {
        setErreurs([...erreursLocales, 'Aucune ligne valide trouvée dans le fichier']);
        setLignes([]);
        return;
      }

      // Vérifier que les camions existent
      const camions = await camionsApi.list();
      const numerosExistants = new Set(camions.map((c) => c.numero));
      const camionsInconnus = [...new Set(lignesValides.map((l) => l.camion_numero))].filter((n) => !numerosExistants.has(n));
      if (camionsInconnus.length > 0) {
        erreursLocales.push(`Camions inconnus : ${camionsInconnus.join(', ')}. Crée-les d'abord dans la section Camions.`);
      }

      setLignes(lignesValides);
      setErreurs(erreursLocales);
    } catch (e) {
      setErreurs([`Erreur de lecture du fichier : ${e.message}`]);
      setLignes([]);
    }
  }

  async function lancerImport() {
    if (lignes.length === 0) return;
    if (!confirm(`Importer ${lignes.length} ligne${lignes.length > 1 ? 's' : ''} ? Les journées existantes pour ces mois ne seront pas écrasées.`)) return;
    setImportation(true);
    setResultat(null);
    try {
      const r = await importApi.importerMensuel(lignes);
      setResultat(r);
      setToast({ open: true, type: 'success', message: `${r.crees} journée${r.crees > 1 ? 's' : ''} créée${r.crees > 1 ? 's' : ''}` });
    } catch (e) {
      setToast({ open: true, type: 'error', message: 'Erreur import : ' + e.message });
    } finally {
      setImportation(false);
    }
  }

  async function effacerImports() {
    if (!confirm('Effacer toutes les journées créées par import historique ? Tes saisies normales ne seront pas touchées.')) return;
    try {
      const r = await importApi.effacerImports();
      setToast({ open: true, type: 'success', message: `${r.supprimes} journée${r.supprimes > 1 ? 's' : ''} d'import supprimée${r.supprimes > 1 ? 's' : ''}` });
      setLignes([]);
      setNomFichier('');
      setResultat(null);
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    }
  }

  function reset() {
    setLignes([]);
    setNomFichier('');
    setErreurs([]);
    setResultat(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function formatMoisLisible(mois) {
    if (!/^\d{4}-\d{2}$/.test(mois)) return mois;
    const [a, m] = mois.split('-').map(Number);
    return `${MOIS_NOMS[m - 1]} ${a}`;
  }

  return (
    <div className="page page-large">
      <header className="page-header">
        <div>
          <h1 className="page-title">Import des historiques</h1>
          <p className="page-subtitle">
            Remontez les données mensuelles 2025-2026 pour alimenter le dashboard et les rapports.
          </p>
        </div>
      </header>

      {/* Étape 1 : Modèle */}
      <section className="card import-step">
        <div className="import-step-num">1</div>
        <div className="import-step-content">
          <h2>Télécharger le modèle Excel</h2>
          <p>
            Le modèle contient les colonnes attendues, trois lignes d'exemple à remplacer, et une feuille
            d'instructions détaillées. Tu peux le préparer dans Excel ou Google Sheets en reportant tes
            chiffres mensuels.
          </p>
          <button className="btn btn-primary" onClick={telechargerModele}>
            <Icon name="list" size={16} />
            Télécharger le modèle
          </button>
        </div>
      </section>

      {/* Étape 2 : Upload */}
      <section className="card import-step">
        <div className="import-step-num">2</div>
        <div className="import-step-content">
          <h2>Uploader ton fichier rempli</h2>
          <p>
            Sélectionne le fichier <code>.xlsx</code> que tu as préparé. L'appli va le lire et te montrer un aperçu
            avant import effectif.
          </p>
          <div className="import-upload">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={(e) => chargerFichier(e.target.files?.[0])}
              className="import-file-input"
            />
            {nomFichier && (
              <>
                <span className="import-file-name">
                  <Icon name="list" size={14} />
                  {nomFichier}
                </span>
                <button className="btn-link" onClick={reset}>Changer</button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Étape 3 : Preview */}
      {(lignes.length > 0 || erreurs.length > 0) && (
        <section className="card import-step">
          <div className="import-step-num">3</div>
          <div className="import-step-content">
            <h2>Aperçu des données détectées</h2>
            {erreurs.length > 0 && (
              <div className="callout callout-warning">
                <Icon name="alert" size={18} />
                <div>
                  <strong>{erreurs.length} problème{erreurs.length > 1 ? 's' : ''} détecté{erreurs.length > 1 ? 's' : ''}</strong>
                  <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 13 }}>
                    {erreurs.slice(0, 10).map((e, i) => (<li key={i}>{e}</li>))}
                    {erreurs.length > 10 && <li>... et {erreurs.length - 10} autre{erreurs.length - 10 > 1 ? 's' : ''}</li>}
                  </ul>
                </div>
              </div>
            )}

            {lignes.length > 0 && (
              <>
                <p className="muted" style={{ fontSize: 13 }}>
                  {lignes.length} ligne{lignes.length > 1 ? 's' : ''} valide{lignes.length > 1 ? 's' : ''} prête{lignes.length > 1 ? 's' : ''} à importer.
                  Aperçu des 5 premières lignes :
                </p>
                <div style={{ overflow: 'auto', marginTop: 10 }}>
                  <table className="rapport-table rapport-table-compact">
                    <thead>
                      <tr>
                        <th>Mois</th>
                        <th>Camion</th>
                        <th>Chauffeur</th>
                        <th className="num">Tours</th>
                        <th className="num">Recette</th>
                        <th className="num">Dépenses</th>
                        <th className="num">Pannes</th>
                        <th className="num">Versement</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lignes.slice(0, 5).map((l, i) => (
                        <tr key={i}>
                          <td>{formatMoisLisible(l.mois)}</td>
                          <td>{l.camion_numero}</td>
                          <td>{l.chauffeur_nom || <span className="muted">—</span>}</td>
                          <td className="num">{l.nb_tours}</td>
                          <td className="num">{fmt(l.recette)}</td>
                          <td className="num">{fmt(l.depenses)}</td>
                          <td className="num">{fmt(l.pannes_cout)}</td>
                          <td className="num">{fmt(l.versement)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {lignes.length > 5 && (
                  <p className="muted" style={{ fontSize: 12, marginTop: 6 }}>
                    + {lignes.length - 5} autre{lignes.length - 5 > 1 ? 's' : ''} ligne{lignes.length - 5 > 1 ? 's' : ''}.
                  </p>
                )}

                <div style={{ marginTop: 16, display: 'flex', gap: 10 }}>
                  <button className="btn btn-primary" onClick={lancerImport} disabled={importation}>
                    {importation ? 'Import en cours…' : `Importer ${lignes.length} ligne${lignes.length > 1 ? 's' : ''}`}
                  </button>
                  <button className="btn" onClick={reset}>Annuler</button>
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* Résultat */}
      {resultat && (
        <section className="card import-step">
          <div className="import-step-num">✓</div>
          <div className="import-step-content">
            <h2>Import terminé</h2>
            <div className="import-resultat">
              <div className="import-resultat-stat">
                <div className="import-resultat-num">{resultat.crees}</div>
                <div className="import-resultat-label">Journée{resultat.crees > 1 ? 's' : ''} créée{resultat.crees > 1 ? 's' : ''}</div>
              </div>
              {resultat.ignores > 0 && (
                <div className="import-resultat-stat">
                  <div className="import-resultat-num muted">{resultat.ignores}</div>
                  <div className="import-resultat-label">Ignorée{resultat.ignores > 1 ? 's' : ''} (déjà existante{resultat.ignores > 1 ? 's' : ''})</div>
                </div>
              )}
              {resultat.erreurs?.length > 0 && (
                <div className="import-resultat-stat">
                  <div className="import-resultat-num negatif">{resultat.erreurs.length}</div>
                  <div className="import-resultat-label">Erreur{resultat.erreurs.length > 1 ? 's' : ''}</div>
                </div>
              )}
            </div>
            {resultat.erreurs?.length > 0 && (
              <div className="callout callout-warning" style={{ marginTop: 14 }}>
                <Icon name="alert" size={18} />
                <div>
                  <strong>Détail des erreurs serveur</strong>
                  <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 13 }}>
                    {resultat.erreurs.map((e, i) => (<li key={i}>{e}</li>))}
                  </ul>
                </div>
              </div>
            )}
            <p className="muted" style={{ marginTop: 14, fontSize: 13 }}>
              Va dans <strong>Dashboard KPI</strong> ou <strong>Rapport mensuel</strong> pour voir les données importées
              apparaître dans tes graphiques et tes synthèses.
            </p>
          </div>
        </section>
      )}

      {/* Zone admin : reset */}
      <section className="card import-danger">
        <h3>
          <Icon name="alert" size={16} />
          Zone sensible
        </h3>
        <p>
          Si tu veux recommencer l'import depuis zéro (par exemple si les chiffres importés étaient faux),
          tu peux supprimer toutes les journées créées par import. Cela ne touche pas tes saisies quotidiennes
          normales.
        </p>
        <button className="btn btn-danger" onClick={effacerImports}>
          Effacer toutes les journées d'import
        </button>
      </section>

      <Toast open={toast.open} type={toast.type} message={toast.message} onClose={() => setToast({ ...toast, open: false })} />
    </div>
  );
}
