import { useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { api } from '../lib/api.js';
import { useDebounced, useFetch } from '../lib/hooks.js';
import { REASONS, formatDateTime } from '../lib/format.js';
import { pesos } from '../lib/money.js';
import Modal from '../components/Modal.jsx';
import Pagination from '../components/Pagination.jsx';
import { Empty, ErrorAlert, Loading, Spin } from '../components/Ui.jsx';

const ADJUST_REASONS = ['new_delivery', 'damaged', 'expired', 'stock_count_correction', 'other'];
const LABEL = {
  new_delivery: 'Dami ng natanggap', damaged: 'Dami ng nasira (inalis)', expired: 'Dami ng nag-expire (inalis)',
  stock_count_correction: 'Aktuwal na bilang', other: 'Dami',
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
  let problem = null;
  if (qty !== '' && n === null) problem = 'Maglagay ng buong numero.';
  else if (delta === 0) problem = 'Kapareho ito ng kasalukuyang stock.';
  else if (after !== null && after < 0) problem = `Magiging negatibo ang stock (${current} na lang ang kasalukuyang stock).`;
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
          setError('Nagbago ang stock habang bukas ang bilang na ito. Tingnan muli ang estante at ilagay ang aktuwal na dami batay sa bagong bilang ng system. Walang na-save.');
          setBusy(false);
          return;
        }
      }
      await api(`/api/products/${product.id}/stock-adjustments`, { method: 'POST', body: { delta, reason, ...(note.trim() ? { note: note.trim() } : {}) } });
      onSaved();
    } catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <Modal title={`${reason === 'stock_count_correction' ? 'Bilangin ang stock' : 'Ayusin ang stock'}: ${product.name}`} onClose={onClose}
      footer={<><button className="btn btn-outline btn-secondary" onClick={onClose} disabled={busy}>Kanselahin</button>
        <button className="btn btn-primary" onClick={save} disabled={!canSave}>{busy && <Spin />}I-save</button></>}>
      {fresh.loading && !fresh.data ? <Loading variant="detail" /> : <ErrorAlert error={fresh.error} onRetry={fresh.reload} />}
      {current !== null && <p>Kasalukuyang stock sa system: <strong>{current}</strong>{reason === 'stock_count_correction' && ' · Ilagay ang aktuwal na bilang.'}</p>}
      {error && <div className="alert alert-error">{error}</div>}
      <div className="mb-3"><label className="label-text block font-medium" htmlFor="reason">Dahilan</label>
        <select id="reason" className="select select-bordered" value={reason} disabled={busy} onChange={(e) => setReason(e.target.value)}>
          {ADJUST_REASONS.map((r) => <option key={r} value={r}>{REASONS[r]}</option>)}</select></div>
      {reason === 'other' && <div className="mb-3"><label className="label-text block font-medium" htmlFor="dir">Gagawin</label>
        <select id="dir" className="select select-bordered" value={dir} disabled={busy} onChange={(e) => setDir(e.target.value)}><option value="add">Idagdag sa stock</option><option value="remove">Alisin sa stock</option></select></div>}
      <div className="mb-3"><label className="label-text block font-medium" htmlFor="qty">{LABEL[reason]}</label>
        <input id="qty" className={`input input-bordered w-full ${problem ? 'input-error' : ''}`} inputMode="numeric" disabled={busy} value={qty} onChange={(e) => { setQty(e.target.value); setError(null); }} />
        {problem && <div className="text-sm text-error">{problem}</div>}</div>
      <div className="mb-3"><label className="label-text block font-medium" htmlFor="note">Paalala {reason === 'other' ? '(kailangan)' : '(opsyonal)'}</label>
        <input id="note" className="input input-bordered w-full" maxLength={500} disabled={busy} value={note} onChange={(e) => setNote(e.target.value)} /></div>
      {after !== null && !problem && delta !== 0 && <div className="alert alert-info mb-0">Magbabago ang stock mula <strong>{current}</strong> tungo sa <strong>{after}</strong> ({delta > 0 ? '+' : ''}{delta}).</div>}
    </Modal>
  );
}

function UnpackModal({ product, onClose, onSaved }) {
  const [packLabel, setPackLabel] = useState('kahon');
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
        body: { delta: totalUnits, reason: 'new_delivery', note: `Binuksan ang ${count} ${packLabel.trim()} × ${units} piraso = ${totalUnits} piraso` },
      });
      onSaved();
    } catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <Modal title={`Buksan / i-convert · ${product.name}`} onClose={() => !busy && onClose()}
      footer={<><button className="btn btn-outline btn-secondary" onClick={onClose} disabled={busy}>Kanselahin</button>
        <button className="btn btn-primary" onClick={save} disabled={!valid || busy}>{busy && <Spin />}Idagdag ang na-convert na stock</button></>}>
      <p className="text-sm text-base-content/60">Ilagay ang natanggap na panindang pakyawan at dami ng piraso sa bawat pakete. Itatala ang stock bilang tinging piraso at ang conversion sa kasaysayan ng galaw.</p>
      {error && <div role="alert" className="alert alert-error mb-3">{error}</div>}
      <div className="grid grid-cols-12 gap-3">
        <div className="col-span-6"><label className="label-text mb-1 block font-medium" htmlFor="unpack-count">Bilang ng pakete / kahon</label>
          <input id="unpack-count" className="input input-bordered w-full" inputMode="numeric" value={packCount} onChange={(e) => setPackCount(e.target.value)} /></div>
        <div className="col-span-6"><label className="label-text mb-1 block font-medium" htmlFor="unpack-label">Uri ng pakete</label>
          <input id="unpack-label" className="input input-bordered w-full" value={packLabel} onChange={(e) => setPackLabel(e.target.value)} maxLength={40} /></div>
        <div className="col-span-12"><label className="label-text mb-1 block font-medium" htmlFor="unpack-units">Tingiting piraso kada pakete</label>
          <input id="unpack-units" className="input input-bordered w-full" inputMode="numeric" value={unitsPerPack} onChange={(e) => setUnitsPerPack(e.target.value)} /></div>
      </div>
      <div className="mt-3 rounded-lg bg-primary/5 p-3 text-sm">Idinagdag sa stock: <strong className="tabular-nums">{valid ? totalUnits : 0} piraso</strong></div>
    </Modal>
  );
}

function StockTab() {
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [page, setPage] = useState(1);
  const pageSize = 15;
  const low = useFetch(() => api('/api/inventory/low-stock'), []);
  const list = useFetch(() => api(`/api/products?page=${page}&pageSize=${pageSize}&search=${encodeURIComponent(q)}`), [page, q]);
  const [adjusting, setAdjusting] = useState(null);
  const [unpacking, setUnpacking] = useState(null);
  const done = () => { setAdjusting(null); setUnpacking(null); low.reload(); list.reload(); };
  const rows = list.data?.data ?? [];
  return (
    <>
      <div className="inventory-kpis" aria-label="Buod ng imbentaryo">
        <div className="inventory-kpi"><div className="inventory-kpi-label">Kabuuang produkto</div><div className="inventory-kpi-value">{list.data?.total ?? '—'}</div></div>
        <div className="inventory-kpi"><div className="inventory-kpi-label">Babala: kaunti na ang stock</div><div className="inventory-kpi-value">{low.data?.total ?? '—'}</div></div>
      </div>
      <div className="card mb-3 border border-base-300 bg-base-100 shadow-sm">
        <div className="flex items-center gap-2 border-b border-base-300 bg-base-100 px-4 py-3"><TriangleAlert className="size-4 text-warning" aria-hidden="true" /><strong>Kaunti na ang stock</strong> {low.data && <span className="badge badge-warning ms-1">{low.data.total}</span>}</div>
        <div className="card-body">
          <ErrorAlert error={low.error} onRetry={low.reload} />
          {low.data && low.data.data.length === 0 && <span className="text-success">Sapat pa ang stock ng lahat ng produkto. ✔</span>}
          <div className="flex flex-wrap gap-2">
            {low.data?.data.map((p) => <button key={p.id} className="btn btn-sm btn-outline btn-warning text-base-content" onClick={() => setAdjusting(p)}>{p.name}: <strong>{p.stock_qty}</strong> na lang</button>)}
          </div>
        </div>
      </div>
      <input className="input input-bordered w-full mb-3" placeholder="Maghanap ng produktong aayusin…" aria-label="Maghanap ng produkto" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      <ErrorAlert error={list.error} onRetry={list.reload} />
      <div className="card border border-base-300 bg-base-100 shadow-sm"><div className="inventory-table-scroll overflow-x-auto">
        <table className="table mb-0"><thead><tr><th>Produkto</th><th>SKU / Barcode</th><th>Kategorya</th><th className="text-right">Nasa stock</th><th className="text-right">Babalaan kapag</th><th className="text-right">Puhunan</th><th className="text-right">Presyo ng benta</th><th className="text-right">Mga aksyon</th></tr></thead>
          <tbody>{rows.map((p) => (
            <tr key={p.id}><td className="font-semibold">{p.name}</td><td className="tabular-nums text-sm text-base-content/65">{p.barcode ?? '—'}</td><td>{p.category || '—'}</td>
              <td className="money">{p.stock_qty} {p.stock_qty === 0
                ? <span className="badge inventory-status-out ms-1">Ubos</span>
                : p.stock_qty <= p.low_stock_threshold
                  ? <span className="badge inventory-status-low ms-1">Kaunti</span>
                  : <span className="badge inventory-status-in ms-1">May stock</span>}</td>
              <td className="money">{p.low_stock_threshold}</td>
              <td className="money">{p.cost_centavos == null ? '—' : pesos(p.cost_centavos)}</td>
              <td className="money">{pesos(p.price_centavos)}</td>
              <td className="text-right whitespace-nowrap">
                <button className="btn btn-sm btn-outline btn-primary me-1" onClick={() => setAdjusting({ ...p, count: true })}>Bilangin ang stock</button>
                <button className="btn btn-sm btn-outline btn-secondary me-1" onClick={() => setUnpacking(p)}>Buksan bilang piraso</button>
                <button className="btn btn-sm btn-primary" onClick={() => setAdjusting(p)}>Magdagdag / mag-ayos ng stock</button>
              </td></tr>))}</tbody></table></div>
        {list.loading && !list.data && <Loading variant="table" />}
        {list.data && rows.length === 0 && <Empty>Walang nakitang produkto.</Empty>}
        <div className="border-t border-base-300 px-4 py-3"><Pagination page={page} pageSize={pageSize} total={list.data?.total ?? 0} onPage={setPage} /></div></div>
      {adjusting && <AdjustModal product={adjusting} initialReason={adjusting.count ? 'stock_count_correction' : 'new_delivery'} onClose={() => setAdjusting(null)} onSaved={done} />}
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
        <table className="table table-xs mb-0"><thead><tr><th>Kailan</th><th>Produkto</th><th className="text-right">Pagbabago</th><th className="text-right">Stock pagkatapos</th><th>Dahilan</th><th>Paalala</th><th>Gumawa</th></tr></thead>
          <tbody>{rows.map((m) => (
            <tr key={m.id}><td className="whitespace-nowrap">{formatDateTime(m.created_at)}</td><td>{m.product?.name}</td>
              <td className={`money font-semibold ${m.delta > 0 ? 'text-success' : 'text-error'}`}>{m.delta > 0 ? '+' : ''}{m.delta}</td>
              <td className="money">{m.qty_after}</td><td>{REASONS[m.reason] ?? m.reason}</td><td>{m.note ?? ''}</td><td>{m.user?.full_name}</td></tr>))}</tbody></table></div>
        {list.loading && !list.data && <Loading variant="table" />}
        {list.data && rows.length === 0 && <Empty>Wala pang galaw sa stock.</Empty>}
        <div className="border-t border-base-300 px-4 py-3"><Pagination page={page} pageSize={pageSize} total={list.data?.total ?? 0} onPage={setPage} /></div></div>
    </>
  );
}

export default function Inventory() {
  const [tab, setTab] = useState('stock');
  return (
    <>
      <div className="inventory-heading"><h1>Imbentaryo</h1><p>Panatilihing tama ang bilang ng stock at suriin ang bawat galaw nito.</p></div>
      <div className="tabs tabs-border mb-3" role="tablist">
        <button className={`tab ${tab === 'stock' ? 'tab-active' : ''}`} role="tab" aria-selected={tab === 'stock'} onClick={() => setTab('stock')}>Antas ng stock</button>
        <button className={`tab ${tab === 'history' ? 'tab-active' : ''}`} role="tab" aria-selected={tab === 'history'} onClick={() => setTab('history')}>Kasaysayan ng galaw</button>
      </div>
      {tab === 'stock' ? <StockTab /> : <HistoryTab />}
    </>
  );
}
