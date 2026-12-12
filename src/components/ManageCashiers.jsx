import { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import { api } from '../lib/api.js';
import { easyPassword, newPasswordText, ownerInboxEmail } from '../lib/cashierAccount.js';
import { useFetch } from '../lib/hooks.js';
import { saveStaff } from '../lib/knownCashiers.js';
import Modal from './Modal.jsx';
import SendButtons from './SendButtons.jsx';
import { SkeletonRows } from './Skeletons.jsx';
import { Empty, ErrorAlert, Spin } from './Ui.jsx';

const FIELDS = { full_name: 'Name', email: 'Email', password: 'Password' };
const problem = (err) => (err.fields?.length ? err.fields.map((x) => `${FIELDS[x.path] ?? 'Details'}: ${x.message}`).join(' ') : err.message);
const firstName = (name) => name.trim().split(/\s+/)[0];

function EmailField({ id, name, value, onChange }) {
  const { email: ownerEmail } = useAuth();
  const suggestion = ownerInboxEmail(ownerEmail, name);
  return (
    <div>
      <label className="mb-1 block font-medium" htmlFor={id}>Email for signing in</label>
      <input id={id} type="email" autoComplete="off" className="input input-bordered w-full" required value={value} onChange={(e) => onChange(e.target.value)} />
      <p className="mt-1 text-sm text-base-content/70">Do not make up an address: it may belong to a stranger, who could then open this account.</p>
      {suggestion && suggestion !== value.trim().toLowerCase() && <button type="button" className="btn btn-sm btn-outline mt-2 h-auto max-w-full py-1.5 text-left" onClick={() => onChange(suggestion)}>
        <span className="min-w-0 break-all">Use {suggestion}</span></button>}
      {suggestion && <p className="mt-1 text-sm text-base-content/70">Emails to that address arrive in your own Gmail. You do not need to create it.</p>}
    </div>
  );
}

function PasswordField({ id, label, value, onChange }) {
  return (
    <div>
      <label className="mb-1 block font-medium" htmlFor={id}>{label}</label>
      <div className="flex gap-2">
        <input id={id} autoComplete="off" autoCapitalize="none" spellCheck={false} className="input input-bordered min-w-0 flex-1" value={value} onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="btn btn-outline shrink-0" onClick={() => onChange(easyPassword())}>Make one</button>
      </div>
      <p className="mt-1 text-sm text-base-content/70">At least 10 characters.</p>
    </div>
  );
}

/** Shown once, right after saving: the password cannot be seen again later. */
function SendPassword({ title, name, email, password, onClose }) {
  const text = newPasswordText({ name: firstName(name), email, password });
  return (
    <Modal title={title} onClose={onClose} footer={<button className="btn btn-outline" onClick={onClose}>Done</button>}>
      <p className="mb-3">Send this to {firstName(name)}, or read it to them. You will not see this password again, but you can always make a new one.</p>
      <p className="message-preview mb-3">{text}</p>
      <SendButtons text={text} hint="Send it only to them, in a private chat." />
    </Modal>
  );
}

function AddCashier({ onClose, onSaved }) {
  const [f, setF] = useState({ full_name: '', email: '', password: easyPassword() });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (key) => (value) => setF((s) => ({ ...s, [key]: value }));
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const body = { ...f, full_name: f.full_name.trim(), email: f.email.trim() };
    if (body.password.length < 10) { setError('Use at least 10 characters for the password.'); return; }
    setBusy(true); setError(null);
    try { await api('/api/users', { method: 'POST', body }); onSaved(body); }
    catch (err) { setError(problem(err)); setBusy(false); }
  };
  return (
    <Modal title="Add cashier" onClose={onClose}
      footer={<><button type="button" className="btn btn-outline" onClick={onClose} disabled={busy}>Cancel</button><button className="btn btn-primary" form="cashier-form" disabled={busy}>{busy && <Spin />}Add cashier</button></>}>
      <form id="cashier-form" className="space-y-4" onSubmit={submit}>
        {error && <div role="alert" className="alert alert-error">{error}</div>}
        <div><label className="mb-1 block font-medium" htmlFor="cashier-name">Full name</label>
          <input id="cashier-name" className="input input-bordered w-full" required maxLength={100} autoComplete="off" value={f.full_name} onChange={(e) => set('full_name')(e.target.value)} /></div>
        <EmailField id="cashier-email" name={f.full_name} value={f.email} onChange={set('email')} />
        <PasswordField id="cashier-password" label="First password" value={f.password} onChange={set('password')} />
      </form>
    </Modal>
  );
}

function ManageCashier({ user, onClose, onChanged, onPassword }) {
  const [name, setName] = useState(user.full_name);
  const [email, setEmail] = useState(user.email ?? '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);
  const [confirmOff, setConfirmOff] = useState(false);
  const first = firstName(user.full_name);
  const patch = async (what, body, done) => {
    if (busy) return;
    setBusy(what); setMsg(null);
    try { await api(`/api/users/${user.id}`, { method: 'PATCH', body }); done(); }
    catch (err) { setMsg({ where: what, text: problem(err) }); }
    setBusy('');
  };
  const note = (where) => msg?.where === where && <div role={msg.ok ? 'status' : 'alert'} className={`alert alert-${msg.ok ? 'success' : 'error'}`}>{msg.text}</div>;
  const details = {
    ...(name.trim() !== user.full_name ? { full_name: name.trim() } : {}),
    ...(email.trim().toLowerCase() !== (user.email ?? '') ? { email: email.trim() } : {}),
  };
  const saveDetails = (e) => {
    e.preventDefault();
    patch('details', details, () => { setMsg({ where: 'details', ok: true, text: details.email ? `Saved. ${first} now signs in with the new email.` : 'Saved.' }); onChanged(); });
  };
  const savePassword = (e) => {
    e.preventDefault();
    if (password.length < 10) { setMsg({ where: 'password', text: 'Use at least 10 characters.' }); return; }
    patch('password', { password }, () => onPassword({ full_name: user.full_name, email: user.email, password }));
  };
  const turn = (is_active) => patch('status', { is_active }, () => { onChanged(); onClose(); });
  return (
    <Modal title={user.full_name} onClose={() => !busy && onClose()}>
      <div className="manage-cashier">
        <form className="space-y-3" onSubmit={savePassword} aria-label="New password">
          <h3>Forgot their password?</h3>
          {note('password')}
          <PasswordField id="manage-password" label="New password" value={password} onChange={setPassword} />
          <button className="btn btn-primary" disabled={Boolean(busy) || !password}>{busy === 'password' && <Spin />}Save new password</button>
        </form>
        <form className="space-y-3" onSubmit={saveDetails} aria-label="Name and email">
          <h3>Name and email</h3>
          {note('details')}
          <div><label className="mb-1 block font-medium" htmlFor="manage-name">Full name</label>
            <input id="manage-name" className="input input-bordered w-full" required maxLength={100} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <EmailField id="manage-email" name={name} value={email} onChange={setEmail} />
          <button className="btn btn-outline btn-primary" disabled={Boolean(busy) || Object.keys(details).length === 0}>{busy === 'details' && <Spin />}Save changes</button>
        </form>
        <section className="space-y-3">
          <h3>{user.is_active ? 'No longer working here?' : 'This account is turned off'}</h3>
          {note('status')}
          <p className="text-sm text-base-content/70">{user.is_active
            ? `${first} will not be able to use the store anymore. Their old sales stay in your records, and you can turn the account on again.`
            : `${first} cannot sign in. Turn the account on to let them sell again.`}</p>
          {!user.is_active ? <button type="button" className="btn btn-primary" disabled={Boolean(busy)} onClick={() => turn(true)}>{busy === 'status' && <Spin />}Turn on account</button>
            : confirmOff ? <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-error" disabled={Boolean(busy)} onClick={() => turn(false)}>{busy === 'status' && <Spin />}Yes, turn it off</button>
              <button type="button" className="btn btn-outline" disabled={Boolean(busy)} onClick={() => setConfirmOff(false)}>Keep it on</button></div>
              : <button type="button" className="btn btn-outline btn-error" disabled={Boolean(busy)} onClick={() => setConfirmOff(true)}>Turn off account</button>}
        </section>
      </div>
    </Modal>
  );
}

export default function ManageCashiers() {
  const users = useFetch(() => api('/api/users'), []);
  useEffect(() => { if (users.data) saveStaff(users.data.data); }, [users.data]);
  const [adding, setAdding] = useState(false);
  const [managingId, setManagingId] = useState(null);
  const [toSend, setToSend] = useState(null);   // { title, full_name, email, password }
  const cashiers = (users.data?.data ?? []).filter((user) => user.role === 'cashier');
  const managing = cashiers.find((user) => user.id === managingId);
  const changed = () => { users.reload(); window.dispatchEvent(new Event('staff-pins-update')); };
  return (
    <section className="card mb-3 border border-base-300 bg-base-100 shadow-sm" aria-labelledby="cashiers-title">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-300 px-4 py-3">
        <h2 id="cashiers-title" className="font-semibold">Manage cashiers</h2>
        <button className="btn btn-primary" onClick={() => setAdding(true)}><UserPlus className="size-4" aria-hidden="true" />Add cashier</button>
      </div>
      <ErrorAlert error={users.error} onRetry={users.reload} />
      {users.loading && !users.data && <table className="table stack-table mb-0"><tbody><SkeletonRows rows={2} cells={[{ kind: 'title', w: '8rem', second: ['11rem'] }, { kind: 'actions', buttons: ['5.5rem'] }]} /></tbody></table>}
      {users.data && cashiers.length === 0 && <Empty>No cashiers yet. Add one so they can sell with their own account.</Empty>}
      <ul className="divide-y divide-base-300">{cashiers.map((user) => (
        <li key={user.id} className="flex items-center justify-between gap-3 px-4 py-3">
          <span className="min-w-0"><span className="flex flex-wrap items-center gap-x-2"><strong className="font-semibold">{user.full_name}</strong>{!user.is_active && <span className="badge badge-neutral">Turned off</span>}</span>
            <span className="block break-all text-sm text-base-content/70">{user.email}</span></span>
          <button className="btn btn-outline btn-primary shrink-0" aria-label={`Manage ${user.full_name}`} onClick={() => setManagingId(user.id)}>Manage</button>
        </li>))}</ul>
      {managing && <ManageCashier user={managing} onClose={() => setManagingId(null)} onChanged={changed}
        onPassword={(saved) => { setManagingId(null); setToSend({ title: 'New password saved', ...saved }); }} />}
      {adding && <AddCashier onClose={() => setAdding(false)} onSaved={(saved) => { setAdding(false); changed(); setToSend({ title: `${firstName(saved.full_name)} was added`, ...saved }); }} />}
      {toSend && <SendPassword title={toSend.title} name={toSend.full_name} email={toSend.email} password={toSend.password} onClose={() => setToSend(null)} />}
    </section>
  );
}
