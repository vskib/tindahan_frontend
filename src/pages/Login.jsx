import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { forgetLogin, rememberedEmail, rememberLogin } from '../lib/rememberLogin.js';
import { useOffline } from '../lib/hooks.js';
import { SIGN_IN_NEEDS_INTERNET } from '../lib/messages.js';
import AuthShell from '../components/AuthShell.jsx';
import { Spin } from '../components/Ui.jsx';

export default function Login() {
  const { status, message, login } = useAuth();
  const [email, setEmail] = useState(rememberedEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [hasSavedEmail] = useState(() => Boolean(rememberedEmail()));
  const [rememberMe, setRememberMe] = useState(hasSavedEmail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const offline = useOffline();
  if (status === 'ready') return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    // Read the form itself: a password filled in by the browser may not have reached React yet.
    const form = new FormData(e.currentTarget);
    const account = form.get('email').trim();
    const secret = form.get('password');
    setBusy(true); setError(null);
    try {
      await login(account, secret, rememberMe);
      if (rememberMe) rememberLogin(account, secret);
      else forgetLogin();
    } catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <AuthShell title="Sign in to your store" intro="Use your store account to continue.">
      {/* Say it before they type, and take it away by itself when the internet is back. */}
      {offline && navigator.onLine === false
        ? <div className="alert alert-error login-alert" role="alert">{SIGN_IN_NEEDS_INTERNET}</div>
        : (error || message) && error !== SIGN_IN_NEEDS_INTERNET && <div className="alert alert-error login-alert" role="alert">{error || message}</div>}
      <form className="login-form" onSubmit={submit}>
        <div className="login-field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" className="input input-bordered w-full" placeholder="manager@store.com" autoComplete="username" required autoFocus={!hasSavedEmail} value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="login-field">
          <label htmlFor="password">Password</label>
          <div className="login-password">
            <input id="password" name="password" type={showPassword ? 'text' : 'password'} className="input input-bordered w-full" placeholder="Enter your password" autoComplete="current-password" required autoFocus={hasSavedEmail} value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((shown) => !shown)}>{showPassword ? 'Hide' : 'Show'}</button>
          </div>
        </div>
        <div className="login-options"><label className="login-remember">
          <input type="checkbox" className="checkbox checkbox-sm" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
          <span>Remember me on this device</span>
        </label>
        <Link to="/forgot-password" state={{ email }}>Forgot password?</Link></div>
        {rememberMe && <p className="login-remember-note">You will stay signed in here. If your browser asks to save the password, choose Save. Use this only on your own device.</p>}
        <button className="btn btn-primary login-submit" disabled={busy}>{busy && <Spin />}Sign in</button>
        <p className="login-agree">By signing in, you agree to the <Link to="/rules" state={{ from: '/login' }}>user agreement</Link>.</p>
      </form>
      <div className="login-form-footer">No account yet? Ask the store owner to add you.</div>
      <Link className="login-privacy" to="/privacy" state={{ from: '/login' }}>Privacy</Link>
    </AuthShell>
  );
}
