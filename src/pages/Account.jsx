import { useState } from 'react';
import { api } from '../lib/api.js';
import { supabase } from '../lib/supabase.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useFetch, useOffline } from '../lib/hooks.js';
import { passwordProblem } from '../lib/messages.js';
import { pendingSales } from '../lib/offlineSales.js';
import PinInput, { pinOk } from '../components/PinInput.jsx';
import Modal from '../components/Modal.jsx';
import { ErrorAlert, Spin } from '../components/Ui.jsx';
import { SkeletonRows } from '../components/Skeletons.jsx';

function ChangePassword() {
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    if (pw.length < 10) return setMsg({ kind: 'danger', text: 'Use at least 10 characters.' });
    if (pw !== pw2) return setMsg({ kind: 'danger', text: 'Passwords do not match.' });
    setBusy(true); setMsg(null);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) setMsg({ kind: 'danger', text: passwordProblem(error) });
    else { setMsg({ kind: 'success', text: 'Password updated.' }); setPw(''); setPw2(''); }
  };
  return (
    <div className="card mb-3 border border-base-300 bg-base-100 shadow-sm"><div className="border-b border-base-300 px-4 py-3"><strong>Change password</strong></div>
      <form className="card-body" onSubmit={submit}>
        {msg && <div className={`alert alert-${msg.kind === 'danger' ? 'error' : msg.kind}`}>{msg.text}</div>}
        <div className="mb-2"><label className="label-text block font-medium" htmlFor="pw">New password</label><input id="pw" type="password" autoComplete="new-password" className="input input-bordered w-full" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
        <div className="mb-3"><label className="label-text block font-medium" htmlFor="pw2">Confirm new password</label><input id="pw2" type="password" autoComplete="new-password" className="input input-bordered w-full" value={pw2} onChange={(e) => setPw2(e.target.value)} /></div>
        <button className="btn btn-primary" disabled={busy}>{busy && <Spin />}Change password</button>
      </form></div>
  );
}

function PinCard({ isOwner }) {
  const status = useFetch(() => api('/api/staff/pins'), []);
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const hasPin = status.data?.data?.has_pin;
  const submit = async (e) => {
    e.preventDefault();
    if (busy || !pinOk(pin)) return;
    setBusy(true); setMsg(null);
    try {
      await api('/api/me/pin', { method: 'PUT', body: { pin } });
      setPin(''); setMsg({ kind: 'success', text: 'PIN saved.' });
      status.reload();
      window.dispatchEvent(new Event('staff-pins-update'));
    } catch (err) { setMsg({ kind: 'error', text: err.message }); }
    setBusy(false);
  };
  return (
    <section className="card mb-3 border border-base-300 bg-base-100 shadow-sm" aria-labelledby="pin-title">
      <div className="border-b border-base-300 px-4 py-3"><strong id="pin-title">Your PIN</strong></div>
      <form className="card-body" onSubmit={submit}>
        <p className="text-sm text-base-content/70">{isOwner
          ? 'Type this on a cashier’s screen to allow them to void a sale. Do not share it.'
          : 'Use this to switch to your account on the store’s shared phone, without typing your password.'}</p>
        {msg && <div role="status" className={`alert alert-${msg.kind}`}>{msg.text}</div>}
        <div><label className="label-text block font-medium" htmlFor="my-pin">{hasPin ? 'New PIN' : 'PIN'} (4 to 6 numbers)</label>
          <PinInput id="my-pin" value={pin} onChange={setPin} /></div>
        <div><button className="btn btn-primary" disabled={busy || !pinOk(pin)}>{busy && <Spin />}{hasPin ? 'Change PIN' : 'Set PIN'}</button></div>
      </form>
    </section>
  );
}

function NewCashierPassword({ user, onClose, onSaved }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (password.length < 10) { setError('Use at least 10 characters.'); return; }
    setBusy(true); setError(null);
    try { await api(`/api/users/${user.id}`, { method: 'PATCH', body: { password } }); onSaved(); }
    catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <Modal title={`New password for ${user.full_name}`} onClose={onClose}
      footer={<><button className="btn btn-outline" onClick={onClose} disabled={busy}>Cancel</button><button className="btn btn-primary" form="new-cashier-password" disabled={busy}>{busy && <Spin />}Save password</button></>}>
      <form id="new-cashier-password" onSubmit={submit}>
        {error && <div role="alert" className="alert alert-error mb-3">{error}</div>}
        <label className="label-text block font-medium" htmlFor="ncp">New password</label>
        <input id="ncp" type="text" autoComplete="off" spellCheck={false} className="input input-bordered w-full" value={password} onChange={(e) => setPassword(e.target.value)} />
        <p className="mt-1 text-sm text-base-content/70">Use at least 10 characters. Tell it to {user.full_name} privately; they can change it in My account.</p>
      </form>
    </Modal>
  );
}

function AddCashier({ onClose, onSaved }) {
  const [f, setF] = useState({ full_name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(null);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError(null);
    try { await api('/api/users', { method: 'POST', body: { ...f, full_name: f.full_name.trim(), email: f.email.trim() } }); onSaved(); }
    catch (err) { setError(err.fields?.length ? err.fields.map((x) => `${{ full_name: 'Full name', email: 'Email', password: 'Password' }[x.path] ?? 'Details'}: ${x.message}`).join(' ') : err.message); setBusy(false); }
  };
  return (
    <Modal title="Add cashier account" onClose={onClose}
      footer={<><button className="btn btn-outline btn-secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="btn btn-primary" form="cashier-form" disabled={busy}>{busy && <Spin />}Create account</button></>}>
      <form id="cashier-form" onSubmit={submit}>
        {error && <div className="alert alert-error">{error}</div>}
        <div className="mb-3"><label className="label-text block font-medium" htmlFor="cn">Full name</label><input id="cn" className="input input-bordered w-full" required value={f.full_name} onChange={set('full_name')} /></div>
        <div className="mb-3"><label className="label-text block font-medium" htmlFor="ce">Email (used to sign in)</label><input id="ce" type="email" className="input input-bordered w-full" required value={f.email} onChange={set('email')} /></div>
        <div className="mb-1"><label className="label-text block font-medium" htmlFor="cp">Temporary password</label><div className="join w-full"><input id="cp" type={showPassword ? 'text' : 'password'} autoComplete="new-password" className="input input-bordered join-item w-full" required minLength={10} value={f.password} onChange={set('password')} /><button type="button" className="btn btn-outline join-item" aria-pressed={showPassword} onClick={() => setShowPassword((shown) => !shown)}>{showPassword ? 'Hide' : 'Show'}</button></div>
          <div className="text-sm text-base-content/60">Use at least 10 characters. Share it privately with the cashier; they can change it in My account.</div></div>
      </form>
    </Modal>
  );
}

function Staff({ myId }) {
  const users = useFetch(() => api('/api/users'), []);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [resetting, setResetting] = useState(null);
  const [saved, setSaved] = useState('');
  const toggle = async (u) => {
    if (u.is_active && !window.confirm(`Disable ${u.full_name}? They will be signed out and unable to sign in.`)) return;
    setBusyId(u.id); setError(null);
    try { await api(`/api/users/${u.id}`, { method: 'PATCH', body: { is_active: !u.is_active } }); users.reload(); }
    catch (e) { setError(e.message); } finally { setBusyId(null); }
  };
  return (
    <div className="card mb-3 border border-base-300 bg-base-100 shadow-sm">
      <div className="flex items-center justify-between border-b border-base-300 px-4 py-3"><strong>Staff accounts</strong><button className="btn btn-sm btn-primary" onClick={() => setAdding(true)}>+ Add cashier</button></div>
      <div className="card-body p-0">
        {error && <div className="alert alert-error m-3">{error}</div>}
        {saved && <div role="status" className="alert alert-success m-3">{saved}</div>}
        <ErrorAlert error={users.error} onRetry={users.reload} />
        <div className="overflow-x-auto"><table className="table stack-table mb-0"><tbody>
          {users.loading && !users.data && <SkeletonRows rows={3} cells={[{ kind: 'title', w: '8rem', second: ['11rem'] }, { label: 'Role', w: '4rem' }, { label: 'Status', kind: 'badge', w: '4rem' }, { kind: 'actions', buttons: ['8rem', '5rem'] }]} />}
          {users.data?.data.map((u) => (
            <tr key={u.id}><td className="stack-title">{u.full_name}<div className="text-sm font-normal text-base-content/60">{u.email}</div></td><td data-label="Role">{u.role === 'owner' ? 'Owner' : 'Cashier'}</td>
              <td data-label="Status">{u.is_active ? <span className="badge badge-success">Active</span> : <span className="badge badge-neutral">Disabled</span>}</td>
              <td className="stack-actions text-right"><div className="flex flex-wrap gap-2 md:justify-end">{u.role === 'cashier' && <button className="btn btn-sm btn-outline" onClick={() => { setSaved(''); setResetting(u); }}>New password</button>}{u.id !== myId && <button className="btn btn-sm btn-outline btn-secondary" disabled={busyId === u.id} onClick={() => toggle(u)}>{u.is_active ? 'Disable' : 'Enable'}</button>}</div></td></tr>))}
        </tbody></table></div>
      </div>
      {resetting && <NewCashierPassword user={resetting} onClose={() => setResetting(null)} onSaved={() => { setSaved(`Password changed for ${resetting.full_name}.`); setResetting(null); }} />}
      {adding && <AddCashier onClose={() => setAdding(false)} onSaved={() => { setAdding(false); users.reload(); }} />}
    </div>
  );
}

export default function Account() {
  const { profile, email, logout, isOwner } = useAuth();
  const offline = useOffline();
  const signOut = (options) => {
    const waiting = pendingSales().filter((sale) => sale.cashier_id === profile.id).length;
    if (waiting && !window.confirm(`${waiting} ${waiting === 1 ? 'sale is' : 'sales are'} not uploaded yet. They stay on this device and upload the next time you sign in here. Sign out anyway?`)) return;
    logout(options);
  };
  return (
    <div className="max-w-3xl">
      <h1 className="mb-4 text-2xl font-bold">My account</h1>
      <div className="card mb-3 border border-base-300 bg-base-100 shadow-sm"><div className="card-body">
        <div className="text-xl font-semibold">{profile.full_name}</div>
        <div className="text-base-content/60">{email}</div>
        <div className="mb-3">{isOwner ? 'Owner' : 'Cashier'} · {profile.store_name}</div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-outline btn-error" onClick={() => signOut()}>Sign out</button>
          <button className="btn btn-ghost" disabled={offline} onClick={() => signOut({ everywhere: true })}>Sign out on all devices</button>
        </div>
      </div></div>
      <section className="card mb-3 border border-base-300 bg-base-100 shadow-sm" aria-labelledby="access-title">
        <div className="border-b border-base-300 px-4 py-3"><strong id="access-title">Store permissions</strong></div>
        <div className="card-body grid gap-4 sm:grid-cols-2">
          <div className={`rounded-lg border p-3 ${isOwner ? 'border-primary bg-primary/5' : 'border-base-300'}`}>
            <h2 className="mb-2 font-semibold">Owner{isOwner && <span className="badge badge-primary ms-2">Your role</span>}</h2>
            <ul className="list-disc space-y-1 ps-5 text-sm text-base-content/70">
              <li>Manage products and inventory</li>
              <li>View all sales and store reports</li>
              <li>Create and manage cashier accounts</li>
              <li>Void any sale</li>
            </ul>
          </div>
          <div className={`rounded-lg border p-3 ${!isOwner ? 'border-primary bg-primary/5' : 'border-base-300'}`}>
            <h2 className="mb-2 font-semibold">Cashier{!isOwner && <span className="badge badge-primary ms-2">Your role</span>}</h2>
            <ul className="list-disc space-y-1 ps-5 text-sm text-base-content/70">
              <li>Process sales and print receipts</li>
              <li>View active products without changing them</li>
              <li>View your own sales history, and void a sale with the owner’s PIN</li>
              <li>Manage customer Utang balances and record payments</li>
            </ul>
          </div>
          <p className="mb-0 text-sm text-base-content/60 sm:col-span-2">Owners and cashiers can change their own passwords and sign out.</p>
        </div>
      </section>
      <PinCard isOwner={isOwner} />
      <ChangePassword />
      {isOwner && <Staff myId={profile.id} />}
    </div>
  );
}
