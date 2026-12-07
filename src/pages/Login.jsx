import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { Spin } from '../components/Ui.jsx';
import { UserAgreementDialog } from '../components/UserAgreement.jsx';

export default function Login() {
  const { status, message, login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [acceptedAgreement, setAcceptedAgreement] = useState(false);
  const [agreementOpen, setAgreementOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  if (status === 'ready') return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError(null);
    try { await login(email, password, rememberMe); } catch (err) { setError(err.message); setBusy(false); }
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
          <div className="login-story-note"><span aria-hidden="true">✳</span> A little more ease in every day.</div>
        </div>
        <div className="login-story-bottom">
          <span className="login-story-dot" />
          Secure sign-in for your store team
        </div>
        <span className="login-decoration login-decoration-one" aria-hidden="true" />
        <span className="login-decoration login-decoration-two" aria-hidden="true" />
      </section>

      <section className="login-main">
        <div className="login-main-top"><Link to="/">Back to landing page <span aria-hidden="true">↗</span></Link></div>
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
              <input id="email" type="email" className="input input-bordered w-full" placeholder="you@yourstore.com" autoComplete="username" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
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
            <div className="login-agreement">
              <input id="acceptAgreement" type="checkbox" className="checkbox checkbox-sm" required checked={acceptedAgreement} onChange={(e) => setAcceptedAgreement(e.target.checked)} />
              <label htmlFor="acceptAgreement">I have read and agree to the</label>
              <button type="button" className="login-agreement-link" onClick={() => setAgreementOpen(true)}>User Agreement</button>
              <span className="login-draft-tag">Draft</span>
            </div>
            <button className="btn btn-primary login-submit" disabled={busy || !acceptedAgreement}>{busy && <Spin />}Sign in <span aria-hidden="true">→</span></button>
          </form>
          <div className="login-form-footer"><span aria-hidden="true">◈</span> Your store access is managed by your administrator.</div>
        </div>
        <div className="login-main-footer">© Che’s Tindahan <span>·</span> Store operations, made simpler</div>
      </section>
      {agreementOpen && <UserAgreementDialog onClose={() => setAgreementOpen(false)} />}
    </main>
  );
}
