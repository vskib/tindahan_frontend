import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { categoryColor } from '../lib/categoryColor.js';
import { Spin } from '../components/Ui.jsx';

const LAST_ACCOUNT_KEY = 'tindahan.lastAccount';

export default function Login() {
  const { status, message, login } = useAuth();
  const [email, setEmail] = useState(() => window.localStorage.getItem(LAST_ACCOUNT_KEY) || '');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  if (status === 'ready') return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError(null);
    try {
      await login(email, password, rememberMe);
      window.localStorage.setItem(LAST_ACCOUNT_KEY, email.trim());
    } catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <main className="login-page">
      <section className="login-story">
        <Link className="login-brand" to="/" aria-label="TindaFlow home page">
          <img src="/logo.webp" alt="" />
          <span>TindaFlow</span>
        </Link>
        <div className="login-story-copy">
          <h1>Ready to open the store?</h1>
          <p>Sign in to sell, check stock and keep track of Utang.</p>
        </div>
        <div className="login-sachets" aria-hidden="true">
          {['Beverages', 'Snacks', 'Dairy', 'Household', 'Canned Goods'].map((name) => <span key={name} style={{ '--pack': categoryColor(name) }}><b /><i /></span>)}
        </div>
      </section>

      <section className="login-main">
        <div className="login-main-top"><Link to="/">Back to home</Link></div>
        <div className="login-form-wrap">
          <div className="login-form-heading">
            <h2>Sign in to your store</h2>
            <p>Use your store account to continue.</p>
          </div>
          {(error || message) && <div className="alert alert-error login-alert" role="alert">{error || message}</div>}
          <form className="login-form" onSubmit={submit}>
            <div className="login-field">
              <label htmlFor="email">Email</label>
              <input id="email" type="email" className="input input-bordered w-full" placeholder="manager@store.com" autoComplete="username" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="login-field">
              <label htmlFor="password">Password</label>
              <input id="password" type="password" className="input input-bordered w-full" placeholder="Enter your password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <label className="login-remember">
              <input type="checkbox" className="checkbox checkbox-sm" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
              <span>Remember me on this device</span>
            </label>
            <button className="btn btn-primary login-submit" disabled={busy}>{busy && <Spin />}Sign in</button>
          </form>
          <div className="login-form-footer">No account yet? Ask the store owner to add you.</div>
        </div>
      </section>
    </main>
  );
}
