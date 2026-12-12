import { useEffect, useState, useSyncExternalStore } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CloudUpload, TriangleAlert, WifiOff } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import { subscribeConnection } from '../lib/connection.js';
import { formatDateTime } from '../lib/format.js';
import { useOffline } from '../lib/hooks.js';
import { pesos } from '../lib/money.js';
import { pendingSales, removeOfflineSale, subscribeSales, uploadOfflineSales } from '../lib/offlineSales.js';
import Modal from './Modal.jsx';
import { Spin } from './Ui.jsx';

const countSales = (n) => `${n} ${n === 1 ? 'sale' : 'sales'}`;

function RefusedSales({ sales, onClose, cashierId }) {
  const [busy, setBusy] = useState(false);
  const retry = async () => { setBusy(true); await uploadOfflineSales(cashierId, { retryRefused: true }); setBusy(false); };
  const remove = (sale) => {
    if (window.confirm(`Delete this ${pesos(sale.receipt.total_centavos)} sale from this device? It will never be in your records.`)) removeOfflineSale(sale.key);
  };
  return (
    <Modal title="Sales that need your help" onClose={onClose}
      footer={<><button className="btn btn-outline" onClick={onClose}>Close</button>
        <button className="btn btn-primary" onClick={retry} disabled={busy || sales.length === 0}>{busy && <Spin />}Try uploading again</button></>}>
      {sales.length === 0 ? <p>All done. Nothing is waiting here.</p> : <>
        <p className="mb-3">These sales were made without internet and could not be added to your records. They are still safe on this device. The reason is shown under each one.</p>
        <ul className="divide-y divide-base-300">{sales.map((sale) => (
          <li key={sale.key} className="py-3">
            <div className="flex items-baseline justify-between gap-3"><span>{formatDateTime(sale.sold_at)}</span><strong className="money">{pesos(sale.receipt.total_centavos)}</strong></div>
            <p className="text-sm text-base-content/70">{sale.items.map((item) => `${item.qty} × ${item.name}`).join(', ')}</p>
            <p className="my-1 text-sm text-error">{sale.error}</p>
            <button className="btn btn-sm btn-outline btn-error" onClick={() => remove(sale)}>Delete this sale</button>
          </li>))}</ul></>}
    </Modal>
  );
}

/** Says when there is no internet, and uploads waiting sales when it is back. */
export default function OfflineBar() {
  const { profile } = useAuth();
  const { pathname } = useLocation();
  const offline = useOffline();
  const sales = useSyncExternalStore(subscribeSales, pendingSales);
  const [reviewing, setReviewing] = useState(false);
  const mine = sales.filter((sale) => sale.cashier_id === profile.id);
  const refused = mine.filter((sale) => sale.error);
  const waiting = mine.length - refused.length;
  const others = sales.filter((sale) => sale.cashier_id !== profile.id);

  useEffect(() => {
    const upload = () => { uploadOfflineSales(profile.id); };
    upload();
    const unsubscribe = subscribeConnection(upload);
    const timer = window.setInterval(upload, 30_000);
    return () => { unsubscribe(); window.clearInterval(timer); };
  }, [profile.id]);

  return (
    <div className="offline-bars" aria-live="polite">
      {offline && <p className="offline-bar is-offline"><WifiOff className="size-5" aria-hidden="true" />
        <span><strong>No internet.</strong> You can keep selling. {waiting > 0 ? `${countSales(waiting)} on this device will upload later.` : 'Sales will be kept on this device.'}</span>
        {pathname !== '/pos' && <Link to="/pos">Go to Sell</Link>}</p>}
      {!offline && waiting > 0 && <p className="offline-bar"><CloudUpload className="size-5" aria-hidden="true" /><span>Uploading {countSales(waiting)} made without internet…</span></p>}
      {refused.length > 0 && <p className="offline-bar is-refused"><TriangleAlert className="size-5" aria-hidden="true" />
        <span>{countSales(refused.length)} could not be uploaded.</span><button type="button" onClick={() => setReviewing(true)}>Review</button></p>}
      {others.length > 0 && <p className="offline-bar"><CloudUpload className="size-5" aria-hidden="true" />
        <span>{countSales(others.length)} by {[...new Set(others.map((sale) => sale.cashier_name))].join(' and ')} will upload when they sign in on this device.</span></p>}
      {reviewing && <RefusedSales sales={refused} cashierId={profile.id} onClose={() => setReviewing(false)} />}
    </div>
  );
}
