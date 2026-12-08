import { useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useDebounced, useFetch } from '../lib/hooks.js';
import { pesos, parsePesos, centavosToInput } from '../lib/money.js';
import { MAX_PRODUCT_IMAGE_SIZE, PRODUCT_IMAGE_TYPES, productImageUrl, removeProductImage, uploadProductImage } from '../lib/productImages.js';
import Modal from '../components/Modal.jsx';
import Pagination from '../components/Pagination.jsx';
import { Empty, ErrorAlert, FieldError, Loading, Spin } from '../components/Ui.jsx';

// Defined at module level on purpose: a component defined INSIDE another component gets a new identity on every
// render, which makes React remount its inputs and drop keyboard focus after each keystroke.
const Field = ({ id, label, hint, error, children }) => (
  <div className="mb-3"><label className="label-text block font-medium" htmlFor={id}>{label}</label>{children}
    {hint && !error && <div className="text-sm text-base-content/60">{hint}</div>}<FieldError msg={error} /></div>
);

const FIELD_MAP = {
  price_centavos: 'price', sale_mode: 'saleMode', pack_size: 'packSize',
  pack_price_centavos: 'price',
  cost_centavos: 'cost', initial_stock: 'stock', category: 'category', image_path: 'image',
};

function ProductForm({ product, categoryOptions, onSaved, onClose }) {
  const isNew = !product;
  const initialSaleMode = product?.sale_mode ?? (product?.pack_size != null ? 'bundle' : 'individual');
  const [f, setF] = useState({
    name: product?.name ?? '', barcode: product?.barcode ?? '',
    category: product?.category ?? '',
    saleMode: initialSaleMode,
    price: product
      ? centavosToInput(initialSaleMode === 'bundle' ? (product.pack_price_centavos ?? product.price_centavos) : product.price_centavos)
      : '',
    packSize: product?.pack_size != null ? String(product.pack_size) : '',
    cost: product?.cost_centavos != null ? centavosToInput(product.cost_centavos) : '',
    stock: '0', threshold: String(product?.low_stock_threshold ?? 5),
  });
  const [imageFile, setImageFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState(null);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const intOk = (s) => /^\d{1,7}$/.test(s.trim());

  const validate = () => {
    const e = {};
    if (!f.name.trim()) e.name = 'Ilagay ang pangalan ng produkto.';
    else if (f.name.trim().length > 120) e.name = 'Masyadong mahaba ang pangalan (hanggang 120 character).';
    if (f.barcode.trim().length > 64) e.barcode = 'Masyadong mahaba (hanggang 64 character).';
    if (f.category.trim().length > 50) e.category = 'Masyadong mahaba ang kategorya (hanggang 50 character).';
    const price = parsePesos(f.price);
    if (price === null || price < 1) e.price = 'Maglagay ng tamang presyo ng benta, gaya ng 12 o 12.50.';
    if (f.saleMode === 'bundle') {
      if (!/^\d{1,4}$/.test(f.packSize.trim()) || Number(f.packSize) < 2 || Number(f.packSize) > 9999) {
        e.packSize = 'Maglagay ng 2 hanggang 9,999 na piraso bawat bundle.';
      }
    }
    const cost = parsePesos(f.cost);
    if (cost === null) e.cost = 'Ilagay ang puhunan (0 kung hindi alam).';
    if (isNew && !intOk(f.stock)) e.stock = 'Maglagay ng buong numero na 0 o higit pa.';
    if (!intOk(f.threshold)) e.threshold = 'Maglagay ng buong numero na 0 o higit pa.';
    return { e, price, cost };
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (busy) return;
    const { e, price, cost } = validate();
    setErrors(e); setFormError(null);
    if (Object.keys(e).length) return;
    setBusy(true);
    let uploadedPath = null;
    try {
      if (imageFile) uploadedPath = await uploadProductImage(imageFile);
      const common = {
        name: f.name.trim(), barcode: f.barcode.trim() || null, price_centavos: price,
        sale_mode: f.saleMode,
        pack_size: f.saleMode === 'bundle' ? Number(f.packSize) : null,
        pack_price_centavos: f.saleMode === 'bundle' ? price : null,
        category: f.category.trim() || null,
        cost_centavos: cost, low_stock_threshold: Number(f.threshold),
        image_path: uploadedPath ?? product?.image_path ?? null,
      };
      if (isNew) await api('/api/products', { method: 'POST', body: { ...common, initial_stock: Number(f.stock) } });
      else await api(`/api/products/${product.id}`, { method: 'PUT', body: common });
      onSaved();
    } catch (err) {
      let message = err.message;
      if (uploadedPath) {
        try { await removeProductImage(uploadedPath); }
        catch (cleanupError) { message = `${message} ${cleanupError.message}`; }
      }
      if (err.code === 'DUPLICATE_BARCODE') {
        setErrors({ barcode: err.message });
        if (message !== err.message) setFormError(message);
      }
      else if (err.fields?.length) {
        setErrors(Object.fromEntries(err.fields.map((x) => [FIELD_MAP[x.path] ?? x.path, x.message])));
        setFormError(uploadedPath && message !== err.message ? message : 'Ayusin ang mga field na naka-highlight.');
      }
      else setFormError(message);
      setBusy(false);
    }
  };
  const cls = (k) => `input input-bordered w-full ${errors[k] ? 'input-error' : ''}`;
  return (
    <Modal title={isNew ? 'Magdagdag ng produkto' : 'I-edit ang produkto'} onClose={onClose}
      footer={<><button className="btn btn-outline btn-secondary" onClick={onClose} disabled={busy}>Kanselahin</button>
        <button className="btn btn-primary" form="product-form" disabled={busy}>{busy && <Spin />}I-save</button></>}>
      <form id="product-form" onSubmit={submit} noValidate>
        {formError && <div className="alert alert-error">{formError}</div>}
        <Field id="name" error={errors.name} label="Pangalan ng produkto"><input id="name" className={cls('name')} value={f.name} onChange={set('name')} /></Field>
        <Field id="barcode" error={errors.barcode} label="Barcode / SKU (opsyonal)"><input id="barcode" className={cls('barcode')} value={f.barcode} onChange={set('barcode')} /></Field>
        <Field id="category" error={errors.category} label="Kategorya"><input id="category" list="product-categories" className={cls('category')} value={f.category} onChange={set('category')} />
          <datalist id="product-categories">{categoryOptions.map((category) => <option key={category.id} value={category.name} />)}</datalist></Field>
        <Field id="image" error={errors.image} label="Larawan ng produkto" hint="Opsyonal. JPG, PNG, o WebP; hanggang 5 MB.">
          <input id="image" type="file" accept={PRODUCT_IMAGE_TYPES.join(',')} className="file-input file-input-bordered w-full"
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              if (file && (!PRODUCT_IMAGE_TYPES.includes(file.type) || file.size > MAX_PRODUCT_IMAGE_SIZE)) {
                setErrors((previous) => ({ ...previous, image: 'Pumili ng JPG, PNG, o WebP na larawang hanggang 5 MB.' }));
                e.target.value = '';
                setImageFile(null);
                return;
              }
              setErrors((previous) => ({ ...previous, image: undefined }));
              setImageFile(file);
            }} />
          {!imageFile && product?.image_path && <div className="mt-2 flex items-center gap-3">
            <img src={productImageUrl(product.image_path)} alt="" className="h-16 w-16 rounded bg-slate-50 p-1 object-contain" />
            <span className="text-sm text-base-content/60">Kasalukuyang larawan ng produkto</span>
          </div>}
          {imageFile && <div className="mt-1 text-sm text-base-content/60">{imageFile.name}</div>}
        </Field>
        <Field id="saleMode" error={errors.saleMode} label="Uri ng bentahan">
          <select id="saleMode" className="select select-bordered w-full" value={f.saleMode}
            onChange={(e) => setF((s) => ({
              ...s, saleMode: e.target.value, price: '', packSize: e.target.value === 'bundle' ? s.packSize : '',
            }))}>
            <option value="individual">Tingian</option>
            <option value="bundle">Bundle</option>
          </select>
        </Field>
        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-12 sm:col-span-6"><Field id="price" error={errors.price} label={`${f.saleMode === 'bundle' ? 'Bundle' : 'Tingian'} na presyo (₱)`}><input id="price" inputMode="decimal" className={cls('price')} value={f.price} onChange={set('price')} /></Field></div>
          <div className="col-span-12 sm:col-span-6"><Field id="cost" error={errors.cost} label="Puhunan (₱)"><input id="cost" inputMode="decimal" className={cls('cost')} value={f.cost} onChange={set('cost')} /></Field></div>
        </div>
        {f.saleMode === 'bundle' && (
          <div className="mb-3 rounded-lg border border-base-300 p-3">
            <div className="mb-2 font-medium">Detalye ng bundle</div>
            <div className="text-sm text-base-content/60">Halimbawa, ilagay ang 3 piraso at presyong ₱5 bawat bundle. Bibilangin pa rin ang imbentaryo kada piraso.</div>
            <div className="mt-3">
              <Field id="packSize" error={errors.packSize} label="Bilang ng piraso sa bawat bundle">
                <input id="packSize" inputMode="numeric" className={cls('packSize')} value={f.packSize} onChange={set('packSize')} />
              </Field>
            </div>
          </div>
        )}
        <div className="grid grid-cols-12 gap-3">
          {isNew && <div className="col-span-12 sm:col-span-6"><Field id="stock" error={errors.stock} label="Panimulang stock"><input id="stock" inputMode="numeric" className={cls('stock')} value={f.stock} onChange={set('stock')} /></Field></div>}
          <div className="col-span-12 sm:col-span-6"><Field id="threshold" error={errors.threshold} label="Babala kapag kaunti na ang stock" hint="Magbabala kapag umabot o bumaba sa bilang na ito ang stock."><input id="threshold" inputMode="numeric" className={cls('threshold')} value={f.threshold} onChange={set('threshold')} /></Field></div>
        </div>
        {!isNew && <div className="text-sm text-base-content/60">Para baguhin ang dami ng stock, gamitin ang pahina ng Imbentaryo upang maitala ang pagbabago.</div>}
      </form>
    </Modal>
  );
}

export default function Products() {
  const { isOwner } = useAuth();
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [status, setStatus] = useState('active');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 15;
  const list = useFetch(() => api(`/api/products?page=${page}&pageSize=${pageSize}&status=${status}&category=${encodeURIComponent(category)}&search=${encodeURIComponent(q)}`), [page, status, category, q]);
  const categories = useFetch(() => api('/api/product-categories'), [isOwner]);
  const [editing, setEditing] = useState(null);   // null | 'new' | product
  const [archiving, setArchiving] = useState(null);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [categoryModal, setCategoryModal] = useState(false);
  const [categoryName, setCategoryName] = useState('');
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [categoryError, setCategoryError] = useState(null);

  const toggleArchive = async () => {
    setArchiveBusy(true); setActionError(null);
    try { await api(`/api/products/${archiving.id}/${archiving.is_active ? 'archive' : 'restore'}`, { method: 'POST' }); setArchiving(null); list.reload(); }
    catch (e) { setActionError(e.message); }
    finally { setArchiveBusy(false); }
  };
  const rows = list.data?.data ?? [];
  const categoryRows = categories.data?.data ?? [];
  const categoryOptions = [...new Map([
    ...categoryRows.map((item) => [item.name, item]),
    ...rows.map((p) => p.category ? [p.category, { id: `product:${p.category}`, name: p.category }] : null).filter(Boolean),
  ])].map(([, item]) => item);

  const addCategory = async (event) => {
    event.preventDefault();
    if (categoryBusy) return;
    setCategoryError(null);
    const name = categoryName.trim();
    if (!name) { setCategoryError('Ilagay ang pangalan ng kategorya.'); return; }
    if (name.length > 50) { setCategoryError('Masyadong mahaba ang kategorya (hanggang 50 character).'); return; }
    setCategoryBusy(true);
    try {
      await api('/api/product-categories', { method: 'POST', body: { name } });
      setCategoryName('');
      categories.reload();
    } catch (e) {
      setCategoryError(e.message);
    } finally {
      setCategoryBusy(false);
    }
  };

  const removeCategory = async (item) => {
    if (categoryBusy) return;
    setCategoryError(null);
    setCategoryBusy(true);
    try {
      await api(`/api/product-categories/${item.id}`, { method: 'DELETE' });
      if (category === item.name) setCategory('');
      categories.reload();
      list.reload();
    } catch (e) {
      setCategoryError(e.message);
    } finally {
      setCategoryBusy(false);
    }
  };
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className="mb-0 text-2xl font-bold">Mga produkto</h1>
        {isOwner && <div className="flex gap-2">
          <button className="btn btn-outline btn-primary" onClick={() => { setCategoryError(null); setCategoryModal(true); }}>Pamahalaan ang mga kategorya</button>
          <button className="btn btn-primary" onClick={() => setEditing('new')}>+ Magdagdag ng produkto</button>
        </div>}
      </div>
      <div className="grid grid-cols-12 gap-2 mb-3">
        <div className="col-span-12 md:col-span-6"><input className="input input-bordered w-full" placeholder="Maghanap ayon sa pangalan, barcode, o kategorya…" aria-label="Maghanap ng produkto" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} /></div>
        <div className="col-span-12 md:col-span-3"><select className="select select-bordered w-full" aria-label="Salain ayon sa kategorya" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
          <option value="">Lahat ng kategorya</option>{categoryOptions.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</select></div>
        {isOwner && <div className="col-span-12 md:col-span-3"><select className="select select-bordered w-full" aria-label="Ipakita" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="active">Mga aktibong produkto</option><option value="archived">Mga naka-archive</option><option value="all">Lahat ng produkto</option></select></div>}
      </div>
      <ErrorAlert error={list.error} onRetry={list.reload} />
      <div className="card border border-base-300 bg-base-100 shadow-sm">
        <div className="overflow-x-auto">
          <table className="table mb-0">
            <thead><tr><th>Produkto</th><th>Kategorya</th><th>Barcode / SKU</th><th>Uri ng bentahan</th><th className="text-right">Presyo ng benta</th>{isOwner && <th className="text-right">Puhunan</th>}<th className="text-right">Nasa stock</th>{isOwner && <th>Katayuan</th>}{isOwner && <th />}</tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className={p.is_active ? '' : 'text-base-content/50'}>
                  <td><div className="flex items-center gap-2">
                    {p.image_path && <img src={productImageUrl(p.image_path)} alt="" className="h-10 w-10 rounded bg-slate-50 p-1 object-contain" />}
                    <span>{p.name}</span>
                  </div></td><td>{p.category || '—'}</td><td>{p.barcode ?? '—'}</td>
                  <td>{p.sale_mode === 'bundle' ? 'Bundle' : 'Tingian'}</td>
                  <td className="money">{p.sale_mode === 'bundle'
                    ? `${p.pack_size} piraso sa ${pesos(p.price_centavos)}`
                    : pesos(p.price_centavos)}</td>
                  {isOwner && <td className="money">{p.cost_centavos != null ? pesos(p.cost_centavos) : '—'}</td>}
                  <td className="money">{p.stock_qty} {p.is_active && p.stock_qty <= p.low_stock_threshold && <span className="badge badge-warning ms-1">{p.stock_qty === 0 ? 'Ubos' : 'Kaunti'}</span>}</td>
                  {isOwner && <td>{p.is_active ? <span className="badge badge-success">Aktibo</span> : <span className="badge badge-neutral">Naka-archive</span>}</td>}
                  {isOwner && <td className="text-right whitespace-nowrap">
                    <button className="btn btn-sm btn-outline btn-primary me-1" onClick={() => setEditing(p)}>I-edit</button>
                    <button className="btn btn-sm btn-outline btn-secondary" onClick={() => { setActionError(null); setArchiving(p); }}>{p.is_active ? 'I-archive' : 'Ibalik'}</button>
                  </td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {list.loading && !list.data && <Loading variant="table" />}
        {list.data && rows.length === 0 && <Empty>{q ? 'Walang produktong tumutugma sa paghahanap mo.' : 'Wala pang produkto.'}</Empty>}
        <div className="border-t border-base-300 px-4 py-3"><Pagination page={page} pageSize={pageSize} total={list.data?.total ?? 0} onPage={setPage} /></div>
      </div>
      {editing && <ProductForm product={editing === 'new' ? null : editing} categoryOptions={categoryOptions} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); categories.reload(); }} />}
      {categoryModal && (
        <Modal title="Pamahalaan ang mga kategorya" onClose={() => setCategoryModal(false)}
          footer={<button className="btn btn-outline btn-secondary" onClick={() => setCategoryModal(false)}>Isara</button>}>
          {categoryError && <div className="alert alert-error">{categoryError}</div>}
          <form className="mb-4 flex gap-2" onSubmit={addCategory}>
            <input className="input input-bordered w-full" aria-label="Pangalan ng bagong kategorya" placeholder="Pangalan ng bagong kategorya" value={categoryName} onChange={(e) => setCategoryName(e.target.value)} />
            <button className="btn btn-primary" disabled={categoryBusy}>{categoryBusy ? <Spin /> : null}Idagdag</button>
          </form>
          <div className="space-y-2">
            {categoryRows.map((item) => (
              <div className="flex items-center justify-between rounded-lg border border-base-300 px-3 py-2" key={item.id}>
                <span>{item.name}</span>
                <button className="btn btn-sm btn-outline btn-error" disabled={categoryBusy} onClick={() => removeCategory(item)}>Alisin</button>
              </div>
            ))}
            {categoryRows.length === 0 && <Empty>Wala pang kategorya.</Empty>}
          </div>
        </Modal>
      )}
      {archiving && (
        <Modal title={archiving.is_active ? 'I-archive ang produkto?' : 'Ibalik ang produkto?'} onClose={() => setArchiving(null)}
          footer={<><button className="btn btn-outline btn-secondary" onClick={() => setArchiving(null)} disabled={archiveBusy}>Kanselahin</button>
            <button className={`btn ${archiving.is_active ? 'btn-warning' : 'btn-primary'}`} onClick={toggleArchive} disabled={archiveBusy}>{archiveBusy && <Spin />}{archiving.is_active ? 'I-archive' : 'Ibalik'}</button></>}>
          {actionError && <div className="alert alert-error">{actionError}</div>}
          <p className="mb-0">{archiving.is_active
            ? <>Hindi na lalabas ang “{archiving.name}” sa bentahan. Hindi mababago ang mga nakaraang benta at resibo; maaari mo itong ibalik anumang oras.</>
            : <>Lalabas muli sa bentahan ang “{archiving.name}”.</>}</p>
        </Modal>
      )}
    </>
  );
}
