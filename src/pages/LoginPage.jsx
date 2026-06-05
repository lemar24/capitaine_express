import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import Icon from '../components/Icon';

export default function LoginPage() {
  const { login, erreur } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [erreurLocale, setErreurLocale] = useState(null);

  async function soumettre(e) {
    e.preventDefault();
    setErreurLocale(null);
    if (!username || !password) {
      setErreurLocale('Saisis ton nom d utilisateur et ton mot de passe');
      return;
    }
    setEnCours(true);
    try {
      await login(username, password);
    } catch (e) {
      setErreurLocale(e.message);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <div className="login-logo">CE</div>
          <div>
            <div className="login-name">Capitaine Express</div>
            <div className="login-subtitle">Gestion de la flotte</div>
          </div>
        </div>

        <form onSubmit={soumettre} className="login-form">
          <h1>Connexion</h1>

          {(erreurLocale || erreur) && (
            <div className="login-erreur">
              <Icon name="alert" size={16} />
              <span>{erreurLocale || erreur}</span>
            </div>
          )}

          <label className="login-field">
            <span>Nom d'utilisateur</span>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoFocus
              placeholder="direction ou saisisseuse"
            />
          </label>

          <label className="login-field">
            <span>Mot de passe</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="••••••••"
            />
          </label>

          <button type="submit" className="btn btn-primary login-btn" disabled={enCours}>
            {enCours ? 'Connexion…' : 'Se connecter'}
          </button>

          <div className="login-hint">
            <strong>Comptes par défaut (à la première installation)</strong>
            <p>
              <code>direction</code> / <code>direction123</code> — accès complet<br />
              <code>saisisseuse</code> / <code>saisie123</code> — saisie quotidienne uniquement
            </p>
            <p className="muted">Pense à changer les mots de passe dans les paramètres après la première connexion.</p>
          </div>
        </form>
      </div>
    </div>
  );
}
