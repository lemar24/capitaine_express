import { useEffect, useState, useCallback } from 'react';
import { backupsApi, authApi, usersApi, settingsMetierApi, adminApi } from '../api';
import { useAuth, TOUS_MODULES } from '../contexts/AuthContext';
import Icon from '../components/Icon';
import Toast from '../components/Toast';
import Modal from '../components/Modal';

const fmtTaille = (octets) => {
  if (!octets) return '0';
  if (octets < 1024) return `${octets} o`;
  if (octets < 1024 * 1024) return `${(octets / 1024).toFixed(1)} Ko`;
  return `${(octets / (1024 * 1024)).toFixed(2)} Mo`;
};

const fmtDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
};

export default function ParametresPage() {
  const { user, logout } = useAuth();
  const [donnees, setDonnees] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [toast, setToast] = useState({ open: false, type: 'success', message: '' });

  // Formulaires settings
  const [settingsForm, setSettingsForm] = useState({
    auto_actif: true,
    intervalle_heures: 24,
    max_fichiers: 30,
    dossier: '',
  });

  // Changement de mot de passe
  const [pwd, setPwd] = useState({ ancien: '', nouveau: '', confirme: '' });
  const [pwdEnCours, setPwdEnCours] = useState(false);

  // Gestion des comptes (v0.10)
  const [users, setUsers] = useState([]);
  const [nouvelUser, setNouvelUser] = useState({ username: '', password: '', nom_complet: '', role: 'saisisseuse', modules_autorises: [] });
  const [userModuleEdit, setUserModuleEdit] = useState(null);
  const [moduleEditList, setModuleEditList] = useState([]);

  useEffect(() => {
    if (userModuleEdit) {
      const mods = userModuleEdit.modules_autorises ? userModuleEdit.modules_autorises.split(',').filter(Boolean) : [];
      setModuleEditList(mods);
    }
  }, [userModuleEdit]);

  async function enregistrerModules() {
    try {
      await usersApi.update(userModuleEdit.id, {
        role: userModuleEdit.role,
        nom_complet: userModuleEdit.nom_complet,
        statut: userModuleEdit.statut,
        modules_autorises: moduleEditList,
      });
      setToast({ open: true, type: 'success', message: 'Modules mis à jour' });
      setUserModuleEdit(null);
      chargerUsersEtSurplus();
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    }
  }
  // Montants de surplus (v0.10)
  const [surplus, setSurplus] = useState({ surplus_normal: 80000, surplus_traversee: 90000, fond_de_brousse: 250000 });

  const chargerUsersEtSurplus = useCallback(async () => {
    if (user?.role !== 'direction') return;
    try {
      const [u, s] = await Promise.all([usersApi.list(), settingsMetierApi.get()]);
      setUsers(u);
      setSurplus({ surplus_normal: s.surplus_normal, surplus_traversee: s.surplus_traversee, fond_de_brousse: s.fond_de_brousse });
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    }
  }, [user]);

  useEffect(() => { chargerUsersEtSurplus(); }, [chargerUsersEtSurplus]);

  async function creerUser(e) {
    e?.preventDefault();
    if (!nouvelUser.username || !nouvelUser.password) {
      setToast({ open: true, type: 'error', message: 'Nom et mot de passe requis' });
      return;
    }
    try {
      await usersApi.create(nouvelUser);
      setToast({ open: true, type: 'success', message: 'Compte créé' });
      setNouvelUser({ username: '', password: '', nom_complet: '', role: 'saisisseuse', modules_autorises: [] });
      chargerUsersEtSurplus();
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    }
  }

  async function supprimerUser(id, username) {
    if (!confirm(`Supprimer le compte "${username}" ? Cette action est irréversible.`)) return;
    try {
      await usersApi.supprimer(id);
      setToast({ open: true, type: 'success', message: 'Compte supprimé' });
      chargerUsersEtSurplus();
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    }
  }

  async function basculerStatutUser(u) {
    try {
      await usersApi.update(u.id, { statut: u.statut === 'actif' ? 'inactif' : 'actif', role: u.role, nom_complet: u.nom_complet });
      chargerUsersEtSurplus();
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    }
  }

  async function enregistrerSurplus(e) {
    e?.preventDefault();
    try {
      await settingsMetierApi.update(surplus);
      setToast({ open: true, type: 'success', message: 'Montants de surplus enregistrés' });
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    }
  }

  // Reinitialisation (zone de danger)
  const [resetMode, setResetMode] = useState('test');
  const [resetConfirm, setResetConfirm] = useState('');
  const [resetEnCours, setResetEnCours] = useState(false);

  async function lancerReset(e) {
    e?.preventDefault();
    if (resetConfirm !== 'REINITIALISER') {
      setToast({ open: true, type: 'error', message: 'Tape exactement REINITIALISER pour confirmer' });
      return;
    }
    const libelle = resetMode === 'test' ? 'les données de saisie (le paramétrage est conservé)' : 'TOUTES les données métier (sauf comptes et paramètres)';
    if (!confirm(`Confirmer la remise à zéro de ${libelle} ? Une sauvegarde sera faite avant.`)) return;
    setResetEnCours(true);
    try {
      const r = await adminApi.reset(resetMode, resetConfirm);
      setToast({ open: true, type: 'success', message: `Réinitialisation effectuée. Sauvegarde : ${r.sauvegarde}` });
      setResetConfirm('');
    } catch (err) {
      setToast({ open: true, type: 'error', message: err.message });
    } finally {
      setResetEnCours(false);
    }
  }

  const charger = useCallback(async () => {
    if (user?.role !== 'direction') {
      setChargement(false);
      return;
    }
    setChargement(true);
    try {
      const r = await backupsApi.list();
      setDonnees(r);
      setSettingsForm({
        auto_actif: r.settings.auto_actif,
        intervalle_heures: r.settings.intervalle_heures,
        max_fichiers: r.settings.max_fichiers,
        dossier: r.settings.dossier || '',
      });
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    } finally {
      setChargement(false);
    }
  }, [user]);

  useEffect(() => { charger(); }, [charger]);

  async function declencherBackup() {
    try {
      setEnregistrement(true);
      const r = await backupsApi.creer();
      setToast({ open: true, type: 'success', message: `Sauvegarde "${r.filename}" creee (${fmtTaille(r.taille)})` });
      charger();
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    } finally {
      setEnregistrement(false);
    }
  }

  async function sauvegarderSettings(e) {
    e?.preventDefault();
    setEnregistrement(true);
    try {
      await backupsApi.updateSettings(settingsForm);
      setToast({ open: true, type: 'success', message: 'Paramètres enregistrés' });
      charger();
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    } finally {
      setEnregistrement(false);
    }
  }

  async function supprimerBackup(nom) {
    if (!confirm(`Supprimer la sauvegarde "${nom}" ?`)) return;
    try {
      await backupsApi.supprimer(nom);
      setToast({ open: true, type: 'success', message: 'Supprimée' });
      charger();
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    }
  }

  async function changerMotDePasse(e) {
    e.preventDefault();
    if (pwd.nouveau !== pwd.confirme) {
      setToast({ open: true, type: 'error', message: 'Les deux nouveaux mots de passe ne correspondent pas' });
      return;
    }
    if (pwd.nouveau.length < 4) {
      setToast({ open: true, type: 'error', message: 'Le nouveau mot de passe doit faire au moins 4 caractères' });
      return;
    }
    setPwdEnCours(true);
    try {
      await authApi.changePassword(pwd.ancien, pwd.nouveau);
      setToast({ open: true, type: 'success', message: 'Mot de passe modifié' });
      setPwd({ ancien: '', nouveau: '', confirme: '' });
    } catch (e) {
      setToast({ open: true, type: 'error', message: e.message });
    } finally {
      setPwdEnCours(false);
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="page-title">Paramètres</h1>
          <p className="page-subtitle">
            Mot de passe et sauvegardes de la base de données.
          </p>
        </div>
      </header>

      {/* Profil */}
      <section className="card">
        <h2>Mon compte</h2>
        <div className="profil-info">
          <div>
            <div className="muted" style={{ fontSize: 12 }}>Utilisateur</div>
            <div style={{ fontWeight: 600 }}>{user?.nom_complet}</div>
            <div className="muted" style={{ fontSize: 12.5 }}>{user?.username}</div>
          </div>
          <div>
            <div className="muted" style={{ fontSize: 12 }}>Rôle</div>
            <span className={`badge ${user?.role === 'direction' ? 'badge-actif' : 'badge-encours'}`}>
              {user?.role === 'direction' ? 'Direction' : 'Saisisseuse'}
            </span>
          </div>
          <button className="btn" onClick={logout}>
            <Icon name="alert" size={14} />
            Se déconnecter
          </button>
        </div>

        <h3 style={{ marginTop: 22, fontSize: 14, fontWeight: 600 }}>Changer mon mot de passe</h3>
        <form onSubmit={changerMotDePasse} className="form" style={{ maxWidth: 420, marginTop: 8 }}>
          <div className="form-row" style={{ flexDirection: 'column', gap: 10 }}>
            <label className="login-field">
              <span>Ancien mot de passe</span>
              <input type="password" value={pwd.ancien} onChange={(e) => setPwd({ ...pwd, ancien: e.target.value })} autoComplete="current-password" />
            </label>
            <label className="login-field">
              <span>Nouveau mot de passe</span>
              <input type="password" value={pwd.nouveau} onChange={(e) => setPwd({ ...pwd, nouveau: e.target.value })} autoComplete="new-password" />
            </label>
            <label className="login-field">
              <span>Confirmer le nouveau mot de passe</span>
              <input type="password" value={pwd.confirme} onChange={(e) => setPwd({ ...pwd, confirme: e.target.value })} autoComplete="new-password" />
            </label>
          </div>
          <button type="submit" className="btn btn-primary" disabled={pwdEnCours} style={{ marginTop: 10 }}>
            {pwdEnCours ? 'Enregistrement…' : 'Mettre à jour le mot de passe'}
          </button>
        </form>
      </section>

      {/* Gestion des comptes : direction seulement */}
      {user?.role === 'direction' && (
        <section className="card">
          <h2>Comptes utilisateurs</h2>
          <p className="muted" style={{ fontSize: 13, marginBottom: 14 }}>
            Crée des comptes pour tes saisisseuses (saisie quotidienne uniquement) ou d'autres comptes direction.
          </p>

          <div className="users-list">
            {users.map((u) => (
              <div key={u.id} className="user-row">
                <div className="user-info">
                  <strong>{u.nom_complet || u.username}</strong>
                  <span className="muted"> @{u.username}</span>
                  <span className={`badge ${u.role === 'direction' ? 'badge-actif' : 'badge-encours'}`} style={{ marginLeft: 8 }}>
                    {u.role}
                  </span>
                  {u.statut === 'inactif' && <span className="badge badge-pasdemarre" style={{ marginLeft: 6 }}>désactivé</span>}
                  {u.role === 'saisisseuse' && u.modules_autorises && (
                    <span className="muted" style={{ marginLeft: 8, fontSize: 12 }}>
                      · {u.modules_autorises.split(',').filter(Boolean).length} modules autorisés
                    </span>
                  )}
                </div>
                <div className="user-actions">
                  {u.id !== user.id && (
                    <>
                      {u.role === 'saisisseuse' && (
                        <button className="btn btn-sm" onClick={() => setUserModuleEdit(u)}>
                          Modules
                        </button>
                      )}
                      <button className="btn btn-sm" onClick={() => basculerStatutUser(u)}>
                        {u.statut === 'actif' ? 'Désactiver' : 'Réactiver'}
                      </button>
                      <button className="btn btn-sm btn-danger" onClick={() => supprimerUser(u.id, u.username)}>
                        Supprimer
                      </button>
                    </>
                  )}
                  {u.id === user.id && <span className="muted" style={{ fontSize: 12 }}>vous</span>}
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={creerUser} className="form" style={{ marginTop: 16, borderTop: '1px solid var(--border)', paddingTop: 16 }}>
            <h3 style={{ fontSize: 14, margin: '0 0 10px' }}>Créer un nouveau compte</h3>
            <div className="form-row">
              <label className="login-field">
                <span>Nom d'utilisateur</span>
                <input type="text" value={nouvelUser.username} onChange={(e) => setNouvelUser({ ...nouvelUser, username: e.target.value })} placeholder="ex: marie" />
              </label>
              <label className="login-field">
                <span>Nom complet</span>
                <input type="text" value={nouvelUser.nom_complet} onChange={(e) => setNouvelUser({ ...nouvelUser, nom_complet: e.target.value })} placeholder="ex: Marie Dupont" />
              </label>
            </div>
            <div className="form-row">
              <label className="login-field">
                <span>Mot de passe</span>
                <input type="text" value={nouvelUser.password} onChange={(e) => setNouvelUser({ ...nouvelUser, password: e.target.value })} placeholder="min. 4 caractères" />
              </label>
              <label className="login-field">
                <span>Rôle</span>
                <select value={nouvelUser.role} onChange={(e) => setNouvelUser({ ...nouvelUser, role: e.target.value })} className="select-natif">
                  <option value="saisisseuse">Saisisseuse (saisie uniquement)</option>
                  <option value="direction">Direction (accès complet)</option>
                </select>
              </label>
            </div>

            {nouvelUser.role === 'saisisseuse' && (
              <div style={{ marginTop: 12, padding: 12, background: 'var(--bg-elevated)', borderRadius: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong style={{ fontSize: 13 }}>Modules accessibles à cet utilisateur</strong>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn btn-sm" onClick={() => setNouvelUser({ ...nouvelUser, modules_autorises: TOUS_MODULES.map((m) => m.id) })}>
                      Tout cocher
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => setNouvelUser({ ...nouvelUser, modules_autorises: [] })}>
                      Tout décocher
                    </button>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6 }}>
                  {TOUS_MODULES.map((m) => (
                    <label key={m.id} className="checkbox-row" style={{ fontSize: 13 }}>
                      <input
                        type="checkbox"
                        checked={(nouvelUser.modules_autorises || []).includes(m.id)}
                        onChange={(e) => {
                          const cur = nouvelUser.modules_autorises || [];
                          const next = e.target.checked ? [...cur, m.id] : cur.filter((x) => x !== m.id);
                          setNouvelUser({ ...nouvelUser, modules_autorises: next });
                        }}
                      />
                      <span>{m.label}</span>
                    </label>
                  ))}
                </div>
                <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>
                  Si rien n'est coché, la saisisseuse aura accès à un ensemble de modules par défaut (saisie journalière, camions, chauffeurs, etc.).
                  Paramètres et Import restent réservés à la direction.
                </div>
              </div>
            )}

            <button type="submit" className="btn btn-primary" style={{ marginTop: 10 }}>Créer le compte</button>
          </form>
        </section>
      )}

      {/* Montants de surplus : direction seulement */}
      {user?.role === 'direction' && (
        <section className="card">
          <h2>Montants de versement par tour</h2>
          <p className="muted" style={{ fontSize: 13, marginBottom: 14 }}>
            Surplus que chaque camion doit verser à la direction par tour, selon que le camion reste en ville
            ou dépasse la ville. Modifiable si tes tarifs évoluent.
          </p>
          <form onSubmit={enregistrerSurplus} className="form">
            <div className="form-row">
              <label className="login-field">
                <span>Surplus en ville (FCFA)</span>
                <input type="number" step="5000" value={surplus.surplus_normal} onChange={(e) => setSurplus({ ...surplus, surplus_normal: parseInt(e.target.value, 10) || 0 })} />
              </label>
              <label className="login-field">
                <span>Surplus hors-ville (FCFA)</span>
                <input type="number" step="5000" value={surplus.surplus_traversee} onChange={(e) => setSurplus({ ...surplus, surplus_traversee: parseInt(e.target.value, 10) || 0 })} />
              </label>
            </div>
            <label className="login-field">
              <span>Fond de brousse — capital par tour partenaire (FCFA)</span>
              <input type="number" step="10000" value={surplus.fond_de_brousse} onChange={(e) => setSurplus({ ...surplus, fond_de_brousse: parseInt(e.target.value, 10) || 0 })} />
              <small className="muted" style={{ fontSize: 11, marginTop: 4 }}>
                Pour un tour partenaire, ce montant est considéré comme capital ; le reste du prix négocié est compté comme bénéfice.
              </small>
            </label>
            <button type="submit" className="btn btn-primary" style={{ marginTop: 10 }}>Enregistrer les montants</button>
          </form>
        </section>
      )}

      {/* Sauvegardes : direction seulement */}
      {user?.role === 'direction' && (
        <>
          <section className="card">
            <h2>Sauvegardes automatiques</h2>
            <p className="muted" style={{ fontSize: 13, marginBottom: 14 }}>
              Une sauvegarde de la base de données est effectuée automatiquement à intervalles réguliers.
              Tu peux configurer où elles sont enregistrées (par exemple, dans ton dossier Google Drive synchronisé)
              pour les avoir aussi dans le cloud.
            </p>

            {chargement ? (
              <div className="loader">Chargement…</div>
            ) : (
              <form onSubmit={sauvegarderSettings} className="form">
                <div className="form-row">
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={settingsForm.auto_actif}
                      onChange={(e) => setSettingsForm({ ...settingsForm, auto_actif: e.target.checked })}
                    />
                    <span>Activer les sauvegardes automatiques</span>
                  </label>
                </div>

                <div className="form-row">
                  <label className="login-field" style={{ maxWidth: 220 }}>
                    <span>Intervalle (heures)</span>
                    <input
                      type="number"
                      value={settingsForm.intervalle_heures}
                      onChange={(e) => setSettingsForm({ ...settingsForm, intervalle_heures: parseInt(e.target.value, 10) || 24 })}
                      min="1"
                      max="168"
                    />
                  </label>
                  <label className="login-field" style={{ maxWidth: 220 }}>
                    <span>Conserver les N dernières</span>
                    <input
                      type="number"
                      value={settingsForm.max_fichiers}
                      onChange={(e) => setSettingsForm({ ...settingsForm, max_fichiers: parseInt(e.target.value, 10) || 30 })}
                      min="1"
                      max="200"
                    />
                  </label>
                </div>

                <label className="login-field">
                  <span>Dossier de sauvegarde supplémentaire (optionnel)</span>
                  <input
                    type="text"
                    value={settingsForm.dossier}
                    onChange={(e) => setSettingsForm({ ...settingsForm, dossier: e.target.value })}
                    placeholder={`Ex: C:\\Users\\AREA ROP\\Google Drive\\Capitaine-backups`}
                  />
                </label>
                <p className="muted" style={{ fontSize: 11.5, marginTop: -8, marginBottom: 10 }}>
                  Mets ici le chemin d'un dossier <strong>déjà synchronisé</strong> par Google Drive ou OneDrive sur ton PC.
                  Les sauvegardes y seront copiées automatiquement, et le sync les uploadera dans le cloud.
                  Laisse vide pour ne sauvegarder qu'en local.
                </p>

                {donnees?.settings.dossier_local && (
                  <p className="muted" style={{ fontSize: 11.5 }}>
                    <strong>Dossier local toujours utilisé</strong> : <code>{donnees.settings.dossier_local}</code>
                  </p>
                )}

                <button type="submit" className="btn btn-primary" disabled={enregistrement} style={{ marginTop: 10 }}>
                  {enregistrement ? 'Enregistrement…' : 'Enregistrer les paramètres'}
                </button>
              </form>
            )}
          </section>

          <section className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>Sauvegardes disponibles</h2>
              <button className="btn btn-primary" onClick={declencherBackup} disabled={enregistrement}>
                <Icon name="plus" size={14} />
                Sauvegarder maintenant
              </button>
            </div>

            {chargement ? (
              <div className="loader">Chargement…</div>
            ) : !donnees?.fichiers?.length ? (
              <p className="muted" style={{ fontSize: 13 }}>Aucune sauvegarde pour le moment. Clique "Sauvegarder maintenant" pour en créer une.</p>
            ) : (
              <div style={{ overflow: 'auto' }}>
                <table className="rapport-table rapport-table-compact">
                  <thead>
                    <tr>
                      <th>Fichier</th>
                      <th>Date</th>
                      <th className="num">Taille</th>
                      <th>Dossier</th>
                      <th style={{ width: 160 }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {donnees.fichiers.map((f) => (
                      <tr key={f.chemin}>
                        <td><code style={{ fontSize: 11.5 }}>{f.nom}</code></td>
                        <td>{fmtDate(f.cree_le)}</td>
                        <td className="num">{fmtTaille(f.taille)}</td>
                        <td className="muted" style={{ fontSize: 11.5 }}>{f.dossier}</td>
                        <td>
                          <a className="btn btn-sm" href={backupsApi.download(f.nom)}>
                            <Icon name="list" size={12} />
                            Télécharger
                          </a>
                          <button className="btn-icon danger" onClick={() => supprimerBackup(f.nom)} title="Supprimer" style={{ marginLeft: 6 }}>
                            <Icon name="trash" size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Zone de danger : remise a zero */}
          <section className="card card-danger">
            <h2 style={{ color: 'var(--danger)' }}>Zone de danger — Remise à zéro</h2>
            <p className="muted" style={{ fontSize: 13, marginBottom: 14 }}>
              Efface les données pour repartir proprement (par exemple après la phase de test, avant
              de saisir les vraies données). Une sauvegarde automatique est faite avant tout effacement.
            </p>
            <form onSubmit={lancerReset} className="form">
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Que veux-tu effacer ?</div>
                <label className="radio-row">
                  <input type="radio" name="resetmode" checked={resetMode === 'test'} onChange={() => setResetMode('test')} />
                  <span><strong>Seulement la saisie</strong> (journées, tours, dépenses, pannes, versements, stock) — garde camions, chauffeurs, catalogues, comptes.</span>
                </label>
                <label className="radio-row">
                  <input type="radio" name="resetmode" checked={resetMode === 'tout'} onChange={() => setResetMode('tout')} />
                  <span><strong>Tout</strong> (y compris camions, chauffeurs, catalogues) — garde seulement les comptes et paramètres.</span>
                </label>
              </div>
              <label className="login-field">
                <span>Pour confirmer, tape REINITIALISER</span>
                <input
                  type="text"
                  value={resetConfirm}
                  onChange={(e) => setResetConfirm(e.target.value)}
                  placeholder="REINITIALISER"
                />
              </label>
              <button type="submit" className="btn btn-danger" style={{ marginTop: 10 }} disabled={resetEnCours || resetConfirm !== 'REINITIALISER'}>
                {resetEnCours ? 'Effacement…' : 'Réinitialiser les données'}
              </button>
            </form>
          </section>
        </>
      )}

      {/* Modale d'édition des modules d'un utilisateur */}
      {userModuleEdit && (
        <Modal
          open={!!userModuleEdit}
          onClose={() => setUserModuleEdit(null)}
          title={`Modules accessibles à ${userModuleEdit.nom_complet || userModuleEdit.username}`}
          footer={
            <>
              <button className="btn" onClick={() => setUserModuleEdit(null)}>Annuler</button>
              <button className="btn btn-primary" onClick={enregistrerModules}>Enregistrer</button>
            </>
          }
        >
          <div style={{ marginBottom: 10, display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-sm" onClick={() => setModuleEditList(TOUS_MODULES.map((m) => m.id))}>
              Tout cocher
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setModuleEditList([])}>
              Tout décocher
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6 }}>
            {TOUS_MODULES.map((m) => (
              <label key={m.id} className="checkbox-row">
                <input
                  type="checkbox"
                  checked={moduleEditList.includes(m.id)}
                  onChange={(e) => {
                    setModuleEditList(e.target.checked
                      ? [...moduleEditList, m.id]
                      : moduleEditList.filter((x) => x !== m.id));
                  }}
                />
                <span>{m.label}</span>
              </label>
            ))}
          </div>
          <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>
            Paramètres et Import restent réservés à la direction quoi qu'il arrive.
          </div>
        </Modal>
      )}
    </div>
  );
}
