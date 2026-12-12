import { useState } from 'react';
import { api } from '../lib/api.js';
import { supabase } from '../lib/supabase.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useFetch } from '../lib/hooks.js';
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
    if (error) setMsg({ kind: 'danger', text: error.message });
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
    catch (err) { setError(err.fields?.length ? err.fields.map((x) => `${x.path}: ${x.message}`).join('; ') : err.message); setBusy(false); }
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
        <ErrorAlert error={users.error} onRetry={users.reload} />
        <div className="overflow-x-auto"><table className="table mb-0"><tbody>
          {users.loading && !users.data && <SkeletonRows rows={3} cells={[{ w: '8rem', second: ['11rem'] }, { w: '4rem' }, { kind: 'badge', w: '4rem' }, { kind: 'actions', buttons: ['5rem'] }]} />}
          {users.data?.data.map((u) => (
            <tr key={u.id}><td>{u.full_name}<div className="text-base-content/60 text-sm">{u.email}</div></td><td>{u.role === 'owner' ? 'Owner' : 'Cashier'}</td>
              <td>{u.is_active ? <span className="badge badge-success">Active</span> : <span className="badge badge-neutral">Disabled</span>}</td>
              <td className="text-right">{u.id !== myId && <button className="btn btn-sm btn-outline btn-secondary" disabled={busyId === u.id} onClick={() => toggle(u)}>{u.is_active ? 'Disable' : 'Enable'}</button>}</td></tr>))}
        </tbody></table></div>
      </div>
      {adding && <AddCashier onClose={() => setAdding(false)} onSaved={() => { setAdding(false); users.reload(); }} />}
    </div>
  );
}

export default function Account() {
  const { profile, email, logout, isOwner } = useAuth();
  return (
    <div className="max-w-3xl">
      <h1 className="mb-4 text-2xl font-bold">My account</h1>
      <div className="card mb-3 border border-base-300 bg-base-100 shadow-sm"><div className="card-body">
        <div className="text-xl font-semibold">{profile.full_name}</div>
        <div className="text-base-content/60">{email}</div>
        <div className="mb-3">{isOwner ? 'Owner' : 'Cashier'} · {profile.store_name}</div>
        <button className="btn btn-outline btn-error" onClick={logout}>Sign out</button>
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
            </ul>
          </div>
          <div className={`rounded-lg border p-3 ${!isOwner ? 'border-primary bg-primary/5' : 'border-base-300'}`}>
            <h2 className="mb-2 font-semibold">Cashier{!isOwner && <span className="badge badge-primary ms-2">Your role</span>}</h2>
            <ul className="list-disc space-y-1 ps-5 text-sm text-base-content/70">
              <li>Process sales and print receipts</li>
              <li>View active products without changing them</li>
              <li>View your own sales history</li>
              <li>Manage customer Utang balances and record payments</li>
            </ul>
          </div>
          <p className="mb-0 text-sm text-base-content/60 sm:col-span-2">Owners and cashiers can change their own passwords and sign out.</p>
        </div>
      </section>
      <ChangePassword />
      {isOwner && <Staff myId={profile.id} />}
    </div>
  );
}
