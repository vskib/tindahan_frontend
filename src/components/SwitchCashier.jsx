import { useEffect, useState } from 'react';
import { UsersRound } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import { api } from '../lib/api.js';
import { useFetch, useOffline } from '../lib/hooks.js';
import { pendingSales, uploadOfflineSales } from '../lib/offlineSales.js';
import { supabase } from '../lib/supabase.js';
import Modal from './Modal.jsx';
import PinInput, { pinOk } from './PinInput.jsx';
import { Spin } from './Ui.jsx';

function SwitchModal({ cashiers, onClose }) {
  const { profile } = useAuth();
  const [chosen, setChosen] = useState(cashiers.length === 1 ? cashiers[0] : null);
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const submit = async (event) => {
    event.preventDefault();
    if (busy || !pinOk(pin)) return;
    setBusy(true); setError(null);
    try {
      await uploadOfflineSales(profile.id);   // waiting sales belong to the person signed in now
      if (pendingSales().some((sale) => sale.cashier_id === profile.id)) throw new Error('Some sales are still waiting to upload. Switch after they are uploaded.');
      const { data } = await api('/api/staff/switch', { method: 'POST', body: { profile_id: chosen.id, pin } });
      const { error: failure } = await supabase.auth.verifyOtp({ token_hash: data.token_hash, type: 'magiclink' });
      if (failure) throw new Error('The cashier was not switched. Check your internet, then try again.');
      onClose();
    } catch (e) { setError(e.message); setPin(''); setBusy(false); }
  };
  return (
    <Modal title="Switch cashier" onClose={() => !busy && onClose()}
      footer={<><button type="button" className="btn btn-outline" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="btn btn-primary" form="switch-form" disabled={busy || !chosen || !pinOk(pin)}>{busy && <Spin />}{chosen ? `Switch to ${chosen.full_name.split(/\s+/)[0]}` : 'Switch'}</button></>}>
      <form id="switch-form" onSubmit={submit}>
        {error && <div role="alert" className="alert alert-error mb-3">{error}</div>}
        <fieldset className="mb-4">
          <legend className="mb-2 font-medium">Who is selling now?</legend>
          <div className="grid gap-2">{cashiers.map((cashier) => (
            <label key={cashier.id} className="choice"><input type="radio" name="cashier" className="radio" checked={chosen?.id === cashier.id}
              onChange={() => { setChosen(cashier); setPin(''); setError(null); }} /><span>{cashier.full_name}</span></label>
          ))}</div>
        </fieldset>
        {chosen && <><label className="mb-1 block font-medium" htmlFor="switch-pin">{chosen.full_name}’s PIN</label>
          <PinInput id="switch-pin" value={pin} onChange={setPin} disabled={busy} autoFocus /></>}
        <p className="mt-3 text-sm text-base-content/70">Owners sign in with their password.</p>
      </form>
    </Modal>
  );
}

/** Shown only when someone else can be switched to. */
export default function SwitchCashier() {
  const { profile } = useAuth();
  const offline = useOffline();
  const staff = useFetch(() => api('/api/staff/pins'), [profile.id]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    window.addEventListener('staff-pins-update', staff.reload);
    return () => window.removeEventListener('staff-pins-update', staff.reload);
  }, [staff.reload]);
  const cashiers = (staff.data?.data?.cashiers ?? []).filter((cashier) => cashier.id !== profile.id);
  if (cashiers.length === 0) return null;
  return (
    <>
      <button type="button" className="app-switch" onClick={() => setOpen(true)} disabled={offline} title={offline ? 'Needs internet' : undefined}>
        <UsersRound className="size-4" aria-hidden="true" /><span>Switch<span className="sr-only"> cashier</span></span>
      </button>
      {open && <SwitchModal cashiers={cashiers} onClose={() => setOpen(false)} />}
    </>
  );
}
