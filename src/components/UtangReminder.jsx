import { useState } from 'react';
import { Copy, MessageSquareText, Share2 } from 'lucide-react';
import { formatDay, todayYmd } from '../lib/format.js';
import { pesos } from '../lib/money.js';
import Modal from './Modal.jsx';

export const reminderText = ({ name, balance, store, day }) =>
  `Hi ${name}, magandang araw po! Paalala lang po mula sa ${store}: may balance po kayong ${pesos(balance)} as of ${formatDay(day)}. Puwede po kayong magbayad nang buo o paunti-unti. Maraming salamat po!`;

/** Writes the message; the person sends it with their own phone, so no numbers are stored. */
export default function UtangReminder({ customer, balance, store, onClose }) {
  const [text, setText] = useState(() => reminderText({ name: customer.name, balance, store, day: todayYmd() }));
  const [note, setNote] = useState('');
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setNote('Copied. Paste it in Messenger, Viber or a text.'); }
    catch { setNote('Could not copy. Press and hold the message to copy it.'); }
  };
  const share = async () => { try { await navigator.share({ text }); } catch { /* closed without sharing */ } };
  return (
    <Modal title="Send a reminder" onClose={onClose}
      footer={<div className="flex w-full flex-wrap justify-end gap-2">
        <a className="btn btn-outline" href={`sms:?&body=${encodeURIComponent(text)}`}><MessageSquareText className="size-4" aria-hidden="true" />Text</a>
        <button type="button" className={`btn ${navigator.share ? 'btn-outline' : 'btn-primary'}`} onClick={copy}><Copy className="size-4" aria-hidden="true" />Copy</button>
        {navigator.share && <button type="button" className="btn btn-primary" onClick={share}><Share2 className="size-4" aria-hidden="true" />Share</button>}
      </div>}>
      <label className="mb-1 block font-medium" htmlFor="reminder-text">Message to {customer.name}</label>
      <textarea id="reminder-text" className="textarea textarea-bordered w-full text-base" rows={7} value={text} onChange={(e) => { setText(e.target.value); setNote(''); }} />
      <p className="mt-2 text-sm text-base-content/70" role="status">{note || 'You can change the words before sending.'}</p>
    </Modal>
  );
}
