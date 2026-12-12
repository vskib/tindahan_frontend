/** Digits only, shown as dots. A plain text box, so browsers do not offer to save the PIN as a password. */
export default function PinInput({ id, value, onChange, ...rest }) {
  return <input id={id} className="pin-input input input-bordered w-full" inputMode="numeric" autoComplete="off" maxLength={6}
    value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} {...rest} />;
}
export const pinOk = (pin) => /^\d{4,6}$/.test(pin);
