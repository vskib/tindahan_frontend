import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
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
        <Link className="login-brand" to="/" aria-label="Che's Tindahan home">
          <img src="/grocery-store.png" alt="" />
          <span>Che’s Tindahan</span>
        </Link>
        <div className="login-story-copy">
          <span className="login-kicker"><i /> YOUR STORE WORKSPACE</span>
          <h1>Good to see<br />you again.</h1>
          <p>Pick up right where your store day left off. Sales, stock, and the details in between are ready when you are.</p>
          <div className="login-story-note"><Sparkles className="size-4 text-secondary" aria-hidden="true" /> A little more ease in every day.</div>
        </div>
        <div className="login-story-bottom">
          <span className="login-story-dot" />
          Secure sign-in for your store team
        </div>
        <span className="login-decoration login-decoration-one" aria-hidden="true" />
        <span className="login-decoration login-decoration-two" aria-hidden="true" />
      </section>

      <section className="login-main">
        <div className="login-main-top"><Link to="/">Back to landing page <ArrowUpRight className="size-4" aria-hidden="true" /></Link></div>
        <div className="login-form-wrap">
          <div className="login-mobile-brand"><img src="/grocery-store.png" alt="" /><span>Che’s Tindahan</span></div>
          <div className="login-form-heading">
            <span className="login-form-eyebrow">WELCOME BACK</span>
            <h2>Sign in to your store</h2>
            <p>Use your store account to continue.</p>
          </div>
          {(error || message) && <div className="alert alert-error login-alert" role="alert">{error || message}</div>}
          <form className="login-form" onSubmit={submit}>
            <div className="login-field">
              <label htmlFor="email">Email address</label>
              <input id="email" type="email" className="input input-bordered w-full" placeholder="manager@store.com" autoComplete="username" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="login-field">
              <label htmlFor="password">Password</label>
              <input id="password" type="password" className="input input-bordered w-full" placeholder="Enter your password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <label className="login-remember">
              <input type="checkbox" className="checkbox checkbox-sm" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
              <span>Remember me</span>
              <span className="login-remember-hint">on this device</span>
            </label>
            <button className="btn btn-primary login-submit" disabled={busy}>{busy && <Spin />}Sign in <ArrowRight className="size-4" aria-hidden="true" /></button>
          </form>
          <div className="login-form-footer"><ShieldCheck className="size-4" aria-hidden="true" /> Your store access is managed by your administrator.</div>
        </div>
        <div className="login-main-footer">© Che’s Tindahan <span>·</span> Store operations, made simpler</div>
      </section>
    </main>
  );
}
