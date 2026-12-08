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
        <Link className="login-brand" to="/" aria-label="Pangunahing pahina ng Che's Tindahan">
          <img src="/grocery-store.png" alt="" />
          <span>Che’s Tindahan</span>
        </Link>
        <div className="login-story-copy">
          <span className="login-kicker"><i /> TINDAHAN MO</span>
          <h1>Magandang<br />bumalik ka.</h1>
          <p>Magpatuloy kung saan ka huling tumigil. Handa na ang mga benta, stock, at iba pang detalye ng tindahan mo.</p>
          <div className="login-story-note"><Sparkles className="size-4 text-secondary" aria-hidden="true" /> Mas magaan ang araw-araw.</div>
        </div>
        <div className="login-story-bottom">
          <span className="login-story-dot" />
          Ligtas na pag-sign in para sa team ng tindahan mo
        </div>
        <span className="login-decoration login-decoration-one" aria-hidden="true" />
        <span className="login-decoration login-decoration-two" aria-hidden="true" />
      </section>

      <section className="login-main">
        <div className="login-main-top"><Link to="/">Bumalik sa pangunahing pahina <ArrowUpRight className="size-4" aria-hidden="true" /></Link></div>
        <div className="login-form-wrap">
          <div className="login-mobile-brand"><img src="/grocery-store.png" alt="" /><span>Che’s Tindahan</span></div>
          <div className="login-form-heading">
            <span className="login-form-eyebrow">MALIGAYANG PAGBABALIK</span>
            <h2>Mag-sign in sa tindahan mo</h2>
            <p>Gamitin ang account ng tindahan mo para magpatuloy.</p>
          </div>
          {(error || message) && <div className="alert alert-error login-alert" role="alert">{error || message}</div>}
          <form className="login-form" onSubmit={submit}>
            <div className="login-field">
              <label htmlFor="email">Email</label>
              <input id="email" type="email" className="input input-bordered w-full" placeholder="manager@store.com" autoComplete="username" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="login-field">
              <label htmlFor="password">Password</label>
              <input id="password" type="password" className="input input-bordered w-full" placeholder="Ilagay ang password mo" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <label className="login-remember">
              <input type="checkbox" className="checkbox checkbox-sm" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
              <span>Alalahanin ako</span>
              <span className="login-remember-hint">sa device na ito</span>
            </label>
            <button className="btn btn-primary login-submit" disabled={busy}>{busy && <Spin />}Mag-sign in <ArrowRight className="size-4" aria-hidden="true" /></button>
          </form>
          <div className="login-form-footer"><ShieldCheck className="size-4" aria-hidden="true" /> Ang administrator mo ang namamahala sa access ng tindahan mo.</div>
        </div>
        <div className="login-main-footer">© Che’s Tindahan <span>·</span> Mas pinadaling pagpapatakbo ng tindahan</div>
      </section>
    </main>
  );
}
