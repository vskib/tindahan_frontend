import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell from '../components/AuthShell.jsx';
import { Spin } from '../components/Ui.jsx';
import SendButtons from '../components/SendButtons.jsx';
import { askOwnerText } from '../lib/cashierAccount.js';
import { authLink } from '../lib/authLink.js';
import { noConnection, passwordProblem } from '../lib/messages.js';
import { rememberedEmail } from '../lib/rememberLogin.js';
import { setRememberSession, supabase } from '../lib/supabase.js';

const SIGN_IN = { to: '/login', label: 'Back to sign in' };

export function ForgotPassword() {
  const [email, setEmail] = useState(rememberedEmail);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [isCashier, setIsCashier] = useState(false);
  const [error, setError] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError(null);
    const { error: failure } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/` });
    setBusy(false);
    if (!failure) setSentTo(email.trim());
    else if (failure.name === 'AuthRetryableFetchError') setError(noConnection());
    else setError(failure.status === 429 ? 'Please wait a few minutes before asking for another link.' : 'The email could not be sent. Check the address and try again.');
  };
  return (
    <AuthShell title="Forgot your password?" intro={isCashier ? 'The store owner can give you a new one.' : 'We will email you a link to make a new one.'} back={SIGN_IN}>
      <div className="filter-pills mt-5" role="group" aria-label="Who are you?">{[[false, 'I am the owner'], [true, 'I am a cashier']].map(([value, label]) => (
        <button key={label} type="button" aria-pressed={isCashier === value} onClick={() => { setIsCashier(value); setError(null); }}>{label}</button>))}</div>
      {error && <div className="alert alert-error login-alert" role="alert">{error}</div>}
      {isCashier ? (
        <div className="login-form">
          <p>Talk to the owner, or send them this message. They will make a new password for you in a minute.</p>
          <p className="message-preview">{askOwnerText(email)}</p>
          <SendButtons text={askOwnerText(email)} hint="Send it in Messenger, Viber or a text." />
        </div>
      ) : sentTo ? (
        <div className="login-form" role="status">
          <p>If <strong>{sentTo}</strong> has an account, a link is on its way. Open it on this device. It can take a few minutes; check the spam folder too.</p>
          <button type="button" className="btn btn-outline" onClick={() => setSentTo('')}>Use a different email</button>
        </div>
      ) : (
        <form className="login-form" onSubmit={submit}>
          <div className="login-field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" className="input input-bordered w-full" autoComplete="username" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <button className="btn btn-primary login-submit" disabled={busy}>{busy && <Spin />}Email me the link</button>
        </form>
      )}
    </AuthShell>
  );
}

let opening = null;   // a link is used once, even if this page is drawn twice
const openLink = () => {
  const link = authLink();
  if (!link || link.expired) return Promise.resolve(false);
  if (!opening) {
    setRememberSession(Boolean(rememberedEmail()));
    opening = supabase.auth.setSession(link).then(({ error }) => !error, () => false);
  }
  return opening;
};

export function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(null);   // null while the link is being checked
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => { openLink().then(setReady); }, []);
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (password.length < 10) { setError('Use at least 10 characters.'); return; }
    setBusy(true); setError(null);
    const { error: failure } = await supabase.auth.updateUser({ password });
    if (!failure) { navigate('/', { replace: true }); return; }
    setError(passwordProblem(failure));
    setBusy(false);
  };
  if (ready === false) return (
    <AuthShell title="This link no longer works" intro="Links work once and only for a short time." back={SIGN_IN}>
      <div className="login-form"><Link className="btn btn-primary login-submit" to="/forgot-password">Get a new link</Link></div>
    </AuthShell>
  );
  return (
    <AuthShell title="Make a new password" intro="You will be signed in after saving it." back={SIGN_IN}>
      {error && <div className="alert alert-error login-alert" role="alert">{error}</div>}
      <form className="login-form" onSubmit={submit}>
        <div className="login-field">
          <label htmlFor="new-password">New password</label>
          <div className="login-password">
            <input id="new-password" type={show ? 'text' : 'password'} className="input input-bordered w-full" autoComplete="new-password" aria-describedby="new-password-hint" required autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow((shown) => !shown)}>{show ? 'Hide' : 'Show'}</button>
          </div>
          <p id="new-password-hint" className="text-sm text-base-content/70">Use at least 10 characters.</p>
        </div>
        <button className="btn btn-primary login-submit" disabled={busy || !ready}>{(busy || !ready) && <Spin />}Save password</button>
      </form>
    </AuthShell>
  );
}
