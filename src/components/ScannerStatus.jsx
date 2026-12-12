/** Tells the cashier what the barcode scanner is doing. */
export default function ScannerStatus({ status }) {
  const text = status.kind === 'ready' ? 'Scanner ready' : status.text;
  return <span className={`scanner-status is-${status.kind}`} role="status" aria-live="polite">{text}</span>;
}
