import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DEMO, DEMO_MESSAGE } from '../demo/mode.js';
import { api } from '../lib/api.js';
import { supabase } from '../lib/supabase.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useFetch, useOffline } from '../lib/hooks.js';
import { passwordProblem } from '../lib/messages.js';
import { pendingSales } from '../lib/offlineSales.js';
import PinInput, { pinOk } from '../components/PinInput.jsx';
import BackupCard from '../components/BackupCard.jsx';
import ManageCashiers from '../components/ManageCashiers.jsx';
import { Spin } from '../components/Ui.jsx';

function ChangePassword() {
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    if (pw.length < 10) return setMsg({ kind: 'danger', text: 'Use at least 10 characters.' });
    if (pw !== pw2) return setMsg({ kind: 'danger', text: 'Passwords do not match.' });
    if (DEMO) return setMsg({ kind: 'danger', text: DEMO_MESSAGE });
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
      {isOwner && <ManageCashiers />}
      {isOwner && <BackupCard />}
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
          <p className="mb-0 text-sm text-base-content/60 sm:col-span-2">{isOwner ? 'Only you can change passwords, including your cashiers’.' : 'Need a new password? Ask the store owner.'}</p>
        </div>
      </section>
      <PinCard isOwner={isOwner} />
      {isOwner && <ChangePassword />}
      <p className="flex flex-wrap gap-x-6 text-sm">
        <Link className="link inline-flex min-h-11 items-center" to="/rules" state={{ from: '/account' }}>User agreement</Link>
        <Link className="link inline-flex min-h-11 items-center" to="/privacy" state={{ from: '/account' }}>Privacy for customers</Link>
      </p>
    </div>
  );
}
