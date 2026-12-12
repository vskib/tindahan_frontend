import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthShell from '../components/AuthShell.jsx';
import { Spin } from '../components/Ui.jsx';
import SendButtons from '../components/SendButtons.jsx';
import { askOwnerText } from '../lib/cashierAccount.js';
import { findCashier, knownCashiers } from '../lib/knownCashiers.js';
import { authLink } from '../lib/authLink.js';
import { noConnection, passwordProblem } from '../lib/messages.js';
import { rememberedEmail } from '../lib/rememberLogin.js';
import { setRememberSession, supabase } from '../lib/supabase.js';

const SIGN_IN = { to: '/login', label: 'Back to sign in' };

/** Uses the cashier's own email: the one saved on this device is often the owner's. */
function AskOwner({ found }) {
  const [cashiers] = useState(knownCashiers);
  const [chosen, setChosen] = useState(found ?? (cashiers.length === 1 ? cashiers[0] : null));
  const [other, setOther] = useState(cashiers.length === 0);
  const [typed, setTyped] = useState('');
  const text = chosen ? askOwnerText(chosen.email, chosen.full_name.trim().split(/\s+/)[0]) : askOwnerText(typed);
  return (
    <div className="login-form">
      {cashiers.length > 0 && <div>
        <p className="mb-2 font-medium" id="which-cashier">Your name</p>
        <div className="filter-pills" role="group" aria-labelledby="which-cashier">
          {cashiers.map((cashier) => <button key={cashier.id} type="button" aria-pressed={chosen?.id === cashier.id} onClick={() => { setChosen(cashier); setOther(false); }}>{cashier.full_name}</button>)}
          <button type="button" aria-pressed={other} onClick={() => { setChosen(null); setOther(true); }}>Not listed</button>
        </div>
      </div>}
      {other && <div className="login-field">
        <label htmlFor="cashier-email">Your cashier email</label>
        <input id="cashier-email" type="email" className="input input-bordered w-full" autoComplete="off" aria-describedby="cashier-email-hint" value={typed} onChange={(e) => setTyped(e.target.value)} />
        <p id="cashier-email-hint" className="text-sm text-base-content/70">The one you sign in with. Leave it empty if you forgot it.</p>
      </div>}
      {(chosen || other) && <>
        <p>Talk to the owner, or send them this message. They will make a new password for you in a minute.</p>
        <p className="message-preview">{text}</p>
        <SendButtons text={text} hint="Send it in Messenger, Viber or a text." />
      </>}
    </div>
  );
}

export function ForgotPassword() {
  const { state } = useLocation();
  const [lastEmail] = useState(() => state?.email?.trim() || rememberedEmail());   // typed on the sign-in page, or saved here
  const [found] = useState(() => findCashier(lastEmail));
  const [email, setEmail] = useState(found ? '' : lastEmail);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [isCashier, setIsCashier] = useState(Boolean(found));
  const [error, setError] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError(null);
    const { error: failure } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/` });
    setBusy(false);
    if (!failure) setSentTo(email.trim());
    else if (failure.name === 'AuthRetryableFetchError') setError(noConnection());
    else if (failure.code === 'email_address_not_authorized' || failure.status >= 500) setError('TindaFlow cannot send emails yet. The email sender still needs to be set up in Supabase.');
    else setError(failure.status === 429 ? 'Please wait a few minutes before asking for another link.' : 'The email could not be sent. Check the address and try again.');
  };
  return (
    <AuthShell title="Forgot your password?" intro={isCashier ? 'The store owner can give you a new one.' : 'We will email you a link to make a new one.'} back={SIGN_IN}>
      <div className="filter-pills mt-5" role="group" aria-label="Who are you?">{[[false, 'I am the owner'], [true, 'I am a cashier']].map(([value, label]) => (
        <button key={label} type="button" aria-pressed={isCashier === value} onClick={() => { setIsCashier(value); setError(null); }}>{label}</button>))}</div>
      {error && <div className="alert alert-error login-alert" role="alert">{error}</div>}
      {isCashier ? (
        <AskOwner found={found} />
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
  const { search } = useLocation();
  // Used only when the new password is saved: email apps open links by themselves to check them, which would use it up.
  const [tokenHash] = useState(() => new URLSearchParams(search).get('token_hash'));
  const opened = useRef(false);
  const [ready, setReady] = useState(tokenHash ? true : null);   // null while the link is being checked
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => { if (!tokenHash) openLink().then(setReady); }, [tokenHash]);
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (password.length < 10) { setError('Use at least 10 characters.'); return; }
    setBusy(true); setError(null);
    if (tokenHash && !opened.current) {
      setRememberSession(Boolean(rememberedEmail()));
      const { error: refused } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' });
      if (refused) {
        if (refused.name === 'AuthRetryableFetchError') setError(noConnection());
        else if (refused.status === 429) setError('Please wait a few minutes, then try again.');
        else setReady(false);
        setBusy(false);
        return;
      }
      opened.current = true;
    }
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
