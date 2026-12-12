import { useState } from 'react';
import { formatDay, todayYmd } from '../lib/format.js';
import { pesos } from '../lib/money.js';
import Modal from './Modal.jsx';
import SendButtons from './SendButtons.jsx';

export const reminderText = ({ name, balance, store, day }) =>
  `Hi ${name}, magandang araw po! Paalala lang po mula sa ${store}: may balance po kayong ${pesos(balance)} as of ${formatDay(day)}. Puwede po kayong magbayad nang buo o paunti-unti. Maraming salamat po!`;

/** Writes the message; the person sends it with their own phone, so no numbers are stored. */
export default function UtangReminder({ customer, balance, store, onClose }) {
  const [text, setText] = useState(() => reminderText({ name: customer.name, balance, store, day: todayYmd() }));
  return (
    <Modal title="Send a reminder" onClose={onClose}>
      <label className="mb-1 block font-medium" htmlFor="reminder-text">Message to {customer.name}</label>
      <textarea id="reminder-text" className="textarea textarea-bordered mb-2 w-full text-base" rows={7} value={text} onChange={(e) => setText(e.target.value)} />
      <SendButtons text={text} hint="You can change the words before sending." />
    </Modal>
  );
}
