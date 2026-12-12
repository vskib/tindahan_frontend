import { useState } from 'react';
import { CalendarClock, TriangleAlert } from 'lucide-react';
import { api } from '../lib/api.js';
import { useDebounced, useFetch } from '../lib/hooks.js';
import { REASONS, formatDateTime, formatDay } from '../lib/format.js';
import { pesos } from '../lib/money.js';
import ScannerStatus from '../components/ScannerStatus.jsx';
import Modal from '../components/Modal.jsx';
import Pagination from '../components/Pagination.jsx';
import { Empty, ErrorAlert, Spin } from '../components/Ui.jsx';
import { ButtonsSkeleton, LineSkeleton, SkeletonRows } from '../components/Skeletons.jsx';
import { useHidBarcodeScanner } from '../components/BarcodeScanner.jsx';

const STOCK_CELLS = [
  { kind: 'title' }, { label: 'Barcode', w: '4.6rem' }, { label: 'Category', w: '4.25rem' }, { label: 'In stock', money: true, w: '1.25rem', badge: '4rem' },
  { label: 'Alert at', money: true, w: '1rem' }, { label: 'Cost', money: true, w: '3rem' }, { label: 'Sale price', money: true, w: '3rem' },
  { kind: 'actions', buttons: ['6.25rem', '4.5rem', '8.4rem'] },
];
const MOVEMENT_CELLS = [
  { label: 'Date', w: '10rem' }, { label: 'Product', w: '8rem' }, { label: 'Change', money: true, w: '1.5rem' }, { label: 'Stock after', money: true, w: '1.5rem' },
  { label: 'Reason', w: '5.5rem' }, { label: 'Note', w: '4rem' }, { label: 'By', w: '5rem' },
];
const ADJUST_REASONS = ['new_delivery', 'damaged', 'expired', 'stock_count_correction', 'other'];
const LABEL = {
  new_delivery: 'Quantity received', damaged: 'Quantity damaged (removed)', expired: 'Quantity expired (removed)',
  stock_count_correction: 'Actual count', other: 'Quantity',
};

function AdjustModal({ product, onClose, onSaved, initialReason = 'new_delivery' }) {
  // Load the CURRENT stock so a count correction is computed from fresh numbers.
  const fresh = useFetch(() => api(`/api/products/${product.id}`), [product.id]);
  const [refreshedProduct, setRefreshedProduct] = useState(null);
  const currentProduct = refreshedProduct ?? fresh.data?.data ?? null;
  const current = currentProduct?.stock_qty ?? null;
  const [reason, setReason] = useState(initialReason);
  const [qty, setQty] = useState('');
  const [dir, setDir] = useState('add');
  const [note, setNote] = useState('');
  const [expiryText, setExpiryText] = useState(null);   // null until changed
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const n = /^\d{1,7}$/.test(qty.trim()) ? Number(qty.trim()) : null;
  let delta = null;
  if (n !== null && current !== null) {
    if (reason === 'new_delivery') delta = n;
    else if (reason === 'damaged' || reason === 'expired') delta = -n;
    else if (reason === 'stock_count_correction') delta = n - current;
    else delta = dir === 'add' ? n : -n;
  }
  const after = delta !== null ? current + delta : null;
  // Only these two reasons usually change which items are on the shelf.
  const asksExpiry = reason === 'new_delivery' || reason === 'expired';
  const expiry = expiryText ?? (after === 0 ? '' : currentProduct?.expiry_date ?? '');
  let problem = null;
  if (qty !== '' && n === null) problem = 'Enter a whole number.';
  else if (delta === 0) problem = reason === 'stock_count_correction' ? 'Your count is the same as the recorded stock. Nothing to change.' : 'Enter 1 or more.';
  else if (after !== null && after < 0) problem = `You only have ${current} in stock.`;
  else if (reason === 'other' && !note.trim()) problem = null;
  const needsNote = reason === 'other' && !note.trim();
  const canSave = delta !== null && delta !== 0 && !problem && !needsNote && !busy;

  const save = async () => {
    setBusy(true); setError(null);
    try {
      if (reason === 'stock_count_correction') {
        const { data: latest } = await api(`/api/products/${product.id}`);
        if (latest.stock_qty !== current || latest.updated_at !== currentProduct?.updated_at) {
          setRefreshedProduct(latest);
          setQty('');
          setError('Someone sold or added stock while you were counting, so nothing was saved. Please count again and enter the new number.');
          setBusy(false);
          return;
        }
      }
      await api(`/api/products/${product.id}/stock-adjustments`, { method: 'POST', body: { delta, reason, ...(note.trim() ? { note: note.trim() } : {}), ...(asksExpiry ? { expiry_date: expiry || null } : {}) } });
      onSaved();
    } catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <Modal title={`${reason === 'stock_count_correction' ? 'Count stock' : 'Adjust stock'}: ${product.name}`} onClose={onClose}
      footer={<><button className="btn btn-outline btn-secondary" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="btn btn-primary" onClick={save} disabled={!canSave}>{busy && <Spin />}Save</button></>}>
      {fresh.loading && !fresh.data ? <LineSkeleton w="11rem" /> : <ErrorAlert error={fresh.error} onRetry={fresh.reload} />}
      {current !== null && <p>Current system stock: <strong>{current}</strong>{reason === 'stock_count_correction' && ' · Enter the actual count.'}</p>}
      {error && <div className="alert alert-error">{error}</div>}
      <div className="mb-3"><label className="label-text block font-medium" htmlFor="reason">Reason</label>
        <select id="reason" className="select select-bordered" value={reason} disabled={busy} onChange={(e) => setReason(e.target.value)}>
          {ADJUST_REASONS.map((r) => <option key={r} value={r}>{REASONS[r]}</option>)}</select></div>
      {reason === 'other' && <div className="mb-3"><label className="label-text block font-medium" htmlFor="dir">Action</label>
        <select id="dir" className="select select-bordered" value={dir} disabled={busy} onChange={(e) => setDir(e.target.value)}><option value="add">Add to stock</option><option value="remove">Remove from stock</option></select></div>}
      <div className="mb-3"><label className="label-text block font-medium" htmlFor="qty">{LABEL[reason]}</label>
        <input id="qty" className={`input input-bordered w-full ${problem ? 'input-error' : ''}`} inputMode="numeric" disabled={busy} value={qty} onChange={(e) => { setQty(e.target.value); setError(null); }} />
        {problem && <div className="text-sm text-error">{problem}</div>}</div>
      {asksExpiry && <div className="mb-3"><label className="label-text block font-medium" htmlFor="adjust-expiry">Earliest expiry date on the shelf (optional)</label>
        <input id="adjust-expiry" type="date" className="input input-bordered w-full" disabled={busy} value={expiry} onChange={(e) => setExpiryText(e.target.value)} />
        <div className="text-sm text-base-content/60">Leave it empty for products that do not expire.</div></div>}
      <div className="mb-3"><label className="label-text block font-medium" htmlFor="note">Note {reason === 'other' ? '(required)' : '(optional)'}</label>
        <input id="note" className="input input-bordered w-full" maxLength={500} disabled={busy} value={note} onChange={(e) => setNote(e.target.value)} /></div>
      {after !== null && !problem && delta !== 0 && <div className="alert alert-info mb-0">Stock will change from <strong>{current}</strong> to <strong>{after}</strong> ({delta > 0 ? '+' : ''}{delta}).</div>}
    </Modal>
  );
}

function UnpackModal({ product, onClose, onSaved }) {
  const [packLabel, setPackLabel] = useState('box');
  const [packCount, setPackCount] = useState('1');
  const [unitsPerPack, setUnitsPerPack] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const count = /^\d{1,5}$/.test(packCount) ? Number(packCount) : 0;
  const units = /^\d{1,5}$/.test(unitsPerPack) ? Number(unitsPerPack) : 0;
  const totalUnits = count * units;
  const valid = count > 0 && units > 0 && totalUnits <= 1_000_000 && packLabel.trim().length > 0;
  const save = async () => {
    if (!valid || busy) return;
    setBusy(true); setError(null);
    try {
      await api(`/api/products/${product.id}/stock-adjustments`, {
        method: 'POST',
        body: { delta: totalUnits, reason: 'new_delivery', note: `Opened ${count} ${packLabel.trim()} × ${units} units = ${totalUnits} units` },
      });
      onSaved();
    } catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <Modal title={`Unpack / convert · ${product.name}`} onClose={() => !busy && onClose()}
      footer={<><button className="btn btn-outline btn-secondary" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="btn btn-primary" onClick={save} disabled={!valid || busy}>{busy && <Spin />}Add converted stock</button></>}>
      <p className="text-sm text-base-content/60">Enter the received wholesale packs and units per pack. Stock will be recorded as individual units, and the conversion will appear in movement history.</p>
      {error && <div role="alert" className="alert alert-error mb-3">{error}</div>}
      <div className="grid grid-cols-12 gap-3">
        <div className="col-span-6"><label className="label-text mb-1 block font-medium" htmlFor="unpack-count">Number of packs / boxes</label>
          <input id="unpack-count" className="input input-bordered w-full" inputMode="numeric" value={packCount} onChange={(e) => setPackCount(e.target.value)} /></div>
        <div className="col-span-6"><label className="label-text mb-1 block font-medium" htmlFor="unpack-label">Pack type</label>
          <input id="unpack-label" className="input input-bordered w-full" value={packLabel} onChange={(e) => setPackLabel(e.target.value)} maxLength={40} /></div>
        <div className="col-span-12"><label className="label-text mb-1 block font-medium" htmlFor="unpack-units">Retail units per pack</label>
          <input id="unpack-units" className="input input-bordered w-full" inputMode="numeric" value={unitsPerPack} onChange={(e) => setUnitsPerPack(e.target.value)} /></div>
      </div>
      <div className="mt-3 rounded-lg bg-primary/5 p-3 text-sm">Stock to add: <strong className="tabular-nums">{valid ? totalUnits : 0} units</strong></div>
    </Modal>
  );
}

function StockTab() {
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [page, setPage] = useState(1);
  const pageSize = 15;
  const low = useFetch(() => api('/api/inventory/low-stock'), []);
  const expiring = useFetch(() => api('/api/inventory/expiring'), []);
  const list = useFetch(() => api(`/api/products?page=${page}&pageSize=${pageSize}&search=${encodeURIComponent(q)}`), [page, q]);
  const [adjusting, setAdjusting] = useState(null);
  const [unpacking, setUnpacking] = useState(null);
  const [scannerStatus, setScannerStatus] = useState({ kind: 'ready', text: 'Ready' });
  const done = () => { setAdjusting(null); setUnpacking(null); low.reload(); expiring.reload(); list.reload(); };
  const rows = list.data?.data ?? [];
  const onBarcodeScan = async (barcode) => {
    setScannerStatus({ kind: 'processing', text: 'Processing' });
    setSearch(barcode);
    setPage(1);
    try {
      const { data: product } = await api(`/api/products/by-barcode?barcode=${encodeURIComponent(barcode)}`);
      setAdjusting(product);
      setScannerStatus({ kind: 'success', text: `Success: ${product.name}` });
    } catch (err) {
      setScannerStatus({ kind: 'not-found', text: err.status === 404 ? 'Not Found' : 'Processing' });
    }
  };
  useHidBarcodeScanner({ onScan: onBarcodeScan });
  return (
    <>
      <div className="card mb-3 border border-base-300 bg-base-100 shadow-sm">
        <div className="flex items-center gap-2 border-b border-base-300 bg-base-100 px-4 py-3"><TriangleAlert className="size-4 text-warning" aria-hidden="true" /><strong>Low or out of stock</strong> {low.data && <span className="badge badge-warning ms-1">{low.data.total}</span>}</div>
        <div className="card-body">
          <ErrorAlert error={low.error} onRetry={low.reload} />
          {low.data && low.data.data.length === 0 && <span className="text-success">All products are sufficiently stocked.</span>}
          <div className="flex flex-wrap gap-2">
            {low.loading && !low.data && <ButtonsSkeleton />}
            {low.data?.data.map((p) => <button key={p.id} className="btn btn-sm btn-outline btn-warning h-auto max-w-full py-1.5 text-left text-base-content" onClick={() => setAdjusting(p)}><span>{p.name}: <strong>{p.stock_qty === 0 ? 'out' : `${p.stock_qty} left`}</strong></span></button>)}
          </div>
        </div>
      </div>
      {expiring.data?.data.length > 0 && <div className="card mb-3 border border-base-300 bg-base-100 shadow-sm">
        <div className="flex items-center gap-2 border-b border-base-300 bg-base-100 px-4 py-3"><CalendarClock className="size-4 text-warning" aria-hidden="true" /><strong>Expired or expiring within 30 days</strong> <span className="badge badge-warning ms-1">{expiring.data.data.length}</span></div>
        <ul className="divide-y divide-base-300 px-4">{expiring.data.data.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
            <span className="min-w-0"><strong className="font-semibold">{p.name}</strong><span className={`block text-sm ${p.expired ? 'text-error' : 'text-base-content/70'}`}>{p.expired ? 'Expired' : 'Expires'} {formatDay(p.expiry_date)}, {p.stock_qty} in stock</span></span>
            <button className="btn btn-sm btn-outline btn-primary" onClick={() => setAdjusting({ ...p, expiredStock: p.expired })}>{p.expired ? 'Remove expired' : 'Adjust stock'}<span className="sr-only"> {p.name}</span></button>
          </li>))}</ul>
      </div>}
      <ErrorAlert error={expiring.error} onRetry={expiring.reload} />
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-sm text-base-content/70">Search, or scan a barcode to open a product.</span>
        {scannerStatus.kind !== 'ready' && <ScannerStatus status={scannerStatus} />}
      </div>
      <input className="input input-bordered w-full mb-3" placeholder="Search products to adjust…" aria-label="Search products" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      <ErrorAlert error={list.error} onRetry={list.reload} />
      <div className="card border border-base-300 bg-base-100 shadow-sm"><div className="inventory-table-scroll overflow-x-auto">
        <table className="table stack-table mb-0"><thead><tr><th>Product</th><th>Barcode</th><th>Category</th><th className="text-right">In stock</th><th className="text-right">Alert at</th><th className="text-right">Cost</th><th className="text-right">Sale price</th><th className="text-right">Actions</th></tr></thead>
          <tbody>{list.loading && !list.data && <SkeletonRows cells={STOCK_CELLS} />}{rows.map((p) => (
            <tr key={p.id}><td className="stack-title font-semibold">{p.name}</td><td data-label="Barcode" className="tabular-nums">{p.barcode ?? '—'}</td><td data-label="Category">{p.category || '—'}</td>
              <td data-label="In stock" className="money">{p.stock_qty} {p.stock_qty === 0
                ? <span className="badge inventory-status-out ms-1">Out</span>
                : p.stock_qty <= p.low_stock_threshold
                  ? <span className="badge inventory-status-low ms-1">Low</span>
                  : <span className="badge inventory-status-in ms-1">In stock</span>}</td>
              <td data-label="Alert at" className="money">{p.low_stock_threshold}</td>
              <td data-label="Cost" className="money">{p.cost_centavos == null ? '—' : pesos(p.cost_centavos)}</td>
              <td data-label="Sale price" className="money">{pesos(p.price_centavos)}</td>
              <td className="stack-actions text-right whitespace-nowrap">
                <button className="btn btn-sm btn-outline btn-primary me-1" onClick={() => setAdjusting({ ...p, count: true })}>Count stock</button>
                <button className="btn btn-sm btn-outline btn-secondary me-1" onClick={() => setUnpacking(p)}>Unpack</button>
                <button className="btn btn-sm btn-primary" onClick={() => setAdjusting(p)}>Add / adjust stock</button>
              </td></tr>))}</tbody></table></div>
        {list.data && rows.length === 0 && <Empty>No products found.</Empty>}
        <div className="border-t border-base-300 px-4 py-3"><Pagination page={page} pageSize={pageSize} total={list.data?.total ?? 0} onPage={setPage} /></div></div>
      {adjusting && <AdjustModal product={adjusting} initialReason={adjusting.count ? 'stock_count_correction' : adjusting.expiredStock ? 'expired' : 'new_delivery'} onClose={() => setAdjusting(null)} onSaved={done} />}
      {unpacking && <UnpackModal product={unpacking} onClose={() => setUnpacking(null)} onSaved={done} />}
    </>
  );
}

function HistoryTab() {
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const list = useFetch(() => api(`/api/inventory/movements?page=${page}&pageSize=${pageSize}`), [page]);
  const rows = list.data?.data ?? [];
  return (
    <>
      <ErrorAlert error={list.error} onRetry={list.reload} />
      <div className="card border border-base-300 bg-base-100 shadow-sm"><div className="inventory-table-scroll overflow-x-auto">
        <table className="table stack-table mb-0"><thead><tr><th>Date</th><th>Product</th><th className="text-right">Change</th><th className="text-right">Stock after</th><th>Reason</th><th>Note</th><th>By</th></tr></thead>
          <tbody>{list.loading && !list.data && <SkeletonRows cells={MOVEMENT_CELLS} />}{rows.map((m) => (
            <tr key={m.id}><td data-label="Date" className="whitespace-nowrap">{formatDateTime(m.created_at)}</td><td data-label="Product">{m.product?.name}</td>
              <td data-label="Change" className={`money font-semibold ${m.delta > 0 ? 'text-success' : 'text-error'}`}>{m.delta > 0 ? '+' : ''}{m.delta}</td>
              <td data-label="Stock after" className="money">{m.qty_after}</td><td data-label="Reason">{REASONS[m.reason] ?? m.reason}</td><td data-label="Note">{m.note || '—'}</td><td data-label="By">{m.user?.full_name}</td></tr>))}</tbody></table></div>
        {list.data && rows.length === 0 && <Empty>No stock movements yet.</Empty>}
        <div className="border-t border-base-300 px-4 py-3"><Pagination page={page} pageSize={pageSize} total={list.data?.total ?? 0} onPage={setPage} /></div></div>
    </>
  );
}

export default function Inventory() {
  const [tab, setTab] = useState('stock');
  return (
    <>
      <h1 className="page-title mb-3">Inventory</h1>
      <div className="tabs tabs-border mb-3" role="tablist">
        <button className={`tab ${tab === 'stock' ? 'tab-active' : ''}`} role="tab" aria-selected={tab === 'stock'} onClick={() => setTab('stock')}>Stock levels</button>
        <button className={`tab ${tab === 'history' ? 'tab-active' : ''}`} role="tab" aria-selected={tab === 'history'} onClick={() => setTab('history')}>Movement history</button>
      </div>
      {tab === 'stock' ? <StockTab /> : <HistoryTab />}
    </>
  );
}
