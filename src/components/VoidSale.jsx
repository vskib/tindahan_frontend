import { useState } from 'react';
import { api } from '../lib/api.js';
import { formatDateTime } from '../lib/format.js';
import { pesos } from '../lib/money.js';
import Modal from './Modal.jsx';
import PinInput, { pinOk } from './PinInput.jsx';
import { Spin } from './Ui.jsx';

const REASONS = ['Wrong item', 'Wrong quantity', 'Customer returned it', 'Wrong payment'];

export const isVoided = (sale) => Boolean(sale.void);
export const VoidedBadge = () => <span className="badge badge-voided">Voided</span>;

export function VoidNote({ sale }) {
  const { reason, refund_centavos, refund_method, restocked, voided_at } = sale.void;
  return (
    <div className="void-note" role="note">
      <strong>Voided {formatDateTime(voided_at)}</strong>
      <span>Reason: {reason}. {refund_centavos > 0 ? `${pesos(refund_centavos)} returned ${refund_method === 'ewallet' ? 'through GCash / Maya' : 'in cash'}. ` : ''}
        {restocked ? 'Items went back to stock.' : 'Items did not go back to stock.'}</span>
    </div>
  );
}

/** Owners void directly. Cashiers need the owner to type their PIN. */
export default function VoidSale({ sale, isOwner, onCancel, onVoided }) {
  const [reason, setReason] = useState('');
  const [method, setMethod] = useState(sale.payment_method === 'ewallet' ? 'ewallet' : 'cash');
  const [restock, setRestock] = useState(true);
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const utang = sale.payment_method === 'utang';
  const ready = reason.trim() && (isOwner || pinOk(pin));
  const submit = async (event) => {
    event.preventDefault();
    if (busy || !ready) return;
    setBusy(true); setError(null);
    try {
      await api(`/api/sales/${sale.id}/void`, { method: 'POST', body: { reason: reason.trim(), refund_method: method, restock, ...(isOwner ? {} : { owner_pin: pin }) } });
      onVoided();
    } catch (e) { setError(e.message); setPin(''); setBusy(false); }
  };
  return (
    <Modal title="Void this sale?" onClose={() => !busy && onCancel()}
      footer={<><button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>Keep the sale</button>
        <button className="btn btn-error" form="void-form" disabled={busy || !ready}>{busy && <Spin />}Void sale</button></>}>
    <form id="void-form" className="space-y-4" onSubmit={submit}>
      <p>{utang
        ? <>This cancels the {pesos(sale.total_centavos)} Utang for {sale.customer?.name ?? 'this customer'}. If they already paid part of it, give that part back.</>
        : <>Give <strong className="tabular-nums">{pesos(sale.total_centavos)}</strong> back to the customer. The sale stays in your history, marked as voided.</>} This cannot be undone.</p>
      {error && <div role="alert" className="alert alert-error">{error}</div>}
      <div>
        <label className="mb-1 block font-medium" htmlFor="void-reason">Reason</label>
        <div className="filter-pills mb-2" role="group" aria-label="Common reasons">{REASONS.map((text) => (
          <button key={text} type="button" aria-pressed={reason === text} onClick={() => setReason(text)}>{text}</button>))}</div>
        <input id="void-reason" className="input input-bordered w-full" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Choose above or type here" />
      </div>
      <fieldset><legend className="mb-1 font-medium">{utang ? 'Return payments through' : 'Return the money through'}</legend>
        <div className="filter-pills">{[['cash', 'Cash drawer'], ['ewallet', 'GCash / Maya']].map(([value, label]) => (
          <button key={value} type="button" aria-pressed={method === value} onClick={() => setMethod(value)}>{label}</button>))}</div></fieldset>
      <label className="choice"><input type="checkbox" className="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />
        <span>Put the items back in stock<small>Untick this if they are opened or spoiled.</small></span></label>
      {!isOwner && <div><label className="mb-1 block font-medium" htmlFor="void-pin">Owner’s PIN</label>
        <PinInput id="void-pin" value={pin} onChange={setPin} disabled={busy} />
        <p className="mt-1 text-sm text-base-content/70">Ask the owner to type it here.</p></div>}
    </form>
    </Modal>
  );
}
