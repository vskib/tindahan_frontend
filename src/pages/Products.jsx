import { useEffect, useState } from 'react';
import { Camera, Package, Plus, Search, Tags } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useDebounced, useFetch } from '../lib/hooks.js';
import { categoryColor } from '../lib/categoryColor.js';
import { pesos, parsePesos, centavosToInput } from '../lib/money.js';
import { MAX_PRODUCT_IMAGE_SIZE, PRODUCT_IMAGE_TYPES, productImageUrl, removeProductImage, uploadProductImage } from '../lib/productImages.js';
import ScannerStatus from '../components/ScannerStatus.jsx';
import Modal from '../components/Modal.jsx';
import Pagination from '../components/Pagination.jsx';
import { Empty, ErrorAlert, FieldError, Spin } from '../components/Ui.jsx';
import { SkeletonRows } from '../components/Skeletons.jsx';
import BarcodeScanner, { useHidBarcodeScanner } from '../components/BarcodeScanner.jsx';

// Defined at module level on purpose: a component defined INSIDE another component gets a new identity on every
// render, which makes React remount its inputs and drop keyboard focus after each keystroke.
const Field = ({ id, label, hint, error, children }) => (
  <div className="mb-3"><label className="label-text block font-medium" htmlFor={id}>{label}</label>{children}
    {hint && !error && <div className="text-sm text-base-content/60">{hint}</div>}<FieldError msg={error} /></div>
);

const FIELD_MAP = {
  price_centavos: 'price', sale_mode: 'saleMode', pack_size: 'packSize',
  pack_price_centavos: 'price',
  expiry_date: 'expiry', cost_centavos: 'cost', initial_stock: 'stock', category: 'category', image_path: 'image',
};

function ProductForm({ product, categoryOptions, onSaved, onClose, initialBarcode = '' }) {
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
    stock: '0', threshold: String(product?.low_stock_threshold ?? 5), expiry: product?.expiry_date ?? '',
  });
  const [imageFile, setImageFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState(null);
  const [scanning, setScanning] = useState(false);
  const setBarcode = (barcode) => {
    setF((current) => ({ ...current, barcode }));
    setErrors((current) => ({ ...current, barcode: undefined }));
  };
  const onCameraScan = async (code) => {
    const barcode = code.trim();
    setScanning(false);
    setBarcode(barcode);
    // Say so now, before the rest of the form is filled in. Saving checks again, so a failed lookup is fine.
    try {
      const { data: owner } = await api(`/api/products/by-barcode?barcode=${encodeURIComponent(barcode)}`);
      if (owner && owner.id !== product?.id) setErrors((current) => ({ ...current, barcode: `${owner.name} already uses this barcode.` }));
    } catch { /* not used by another product, or no internet */ }
  };
  useEffect(() => {
    if (initialBarcode) setF((current) => ({ ...current, barcode: initialBarcode }));
  }, [initialBarcode]);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const intOk = (s) => /^\d{1,7}$/.test(s.trim());

  const validate = () => {
    const e = {};
    if (!f.name.trim()) e.name = 'Enter a product name.';
    else if (f.name.trim().length > 120) e.name = 'Name is too long (maximum 120 characters).';
    if (f.barcode.trim().length > 64) e.barcode = 'Barcode is too long (maximum 64 characters).';
    if (f.category.trim().length > 50) e.category = 'Category is too long (maximum 50 characters).';
    const price = parsePesos(f.price);
    if (price === null || price < 1) e.price = 'Enter a valid sale price, such as 12 or 12.50.';
    if (f.saleMode === 'bundle') {
      if (!/^\d{1,4}$/.test(f.packSize.trim()) || Number(f.packSize) < 2 || Number(f.packSize) > 9999) {
        e.packSize = 'Enter 2 to 9,999 units per bundle.';
      }
    }
    const cost = parsePesos(f.cost);
    if (cost === null) e.cost = 'Enter the cost (use 0 if unknown).';
    if (isNew && !intOk(f.stock)) e.stock = 'Enter a whole number greater than or equal to 0.';
    if (!intOk(f.threshold)) e.threshold = 'Enter a whole number greater than or equal to 0.';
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
        cost_centavos: cost, low_stock_threshold: Number(f.threshold), expiry_date: f.expiry || null,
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
        setFormError(uploadedPath && message !== err.message ? message : 'Fix the highlighted fields.');
      }
      else setFormError(message);
      setBusy(false);
    }
  };
  const cls = (k) => `input input-bordered w-full ${errors[k] ? 'input-error' : ''}`;
  return (
    <>
    <Modal title={isNew ? 'Add product' : 'Edit product'} onClose={onClose} dismissible={!scanning}
      footer={<><button className="btn btn-outline btn-secondary" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="btn btn-primary" form="product-form" disabled={busy}>{busy && <Spin />}Save</button></>}>
      <form id="product-form" onSubmit={submit} noValidate>
        {formError && <div className="alert alert-error">{formError}</div>}
        <Field id="name" error={errors.name} label="Product name"><input id="name" className={cls('name')} value={f.name} onChange={set('name')} /></Field>
        <Field id="barcode" error={errors.barcode} label="Barcode / SKU (optional)"><div className="flex gap-2">
          <input id="barcode" className={cls('barcode')} value={f.barcode} onChange={(e) => setBarcode(e.target.value)} />
          <button type="button" className="btn btn-outline btn-primary btn-square shrink-0" aria-label="Scan barcode with the camera" title="Scan barcode with the camera" onClick={() => setScanning(true)}><Camera className="size-5" aria-hidden="true" /></button>
        </div></Field>
        <Field id="category" error={errors.category} label="Category"><input id="category" list="product-categories" className={cls('category')} value={f.category} onChange={set('category')} />
          <datalist id="product-categories">{categoryOptions.map((category) => <option key={category.id} value={category.name} />)}</datalist></Field>
        <Field id="image" error={errors.image} label="Product image" hint="Optional. JPG, PNG, or WebP; up to 5 MB.">
          <input id="image" type="file" accept={PRODUCT_IMAGE_TYPES.join(',')} className="file-input file-input-bordered w-full"
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              if (file && (!PRODUCT_IMAGE_TYPES.includes(file.type) || file.size > MAX_PRODUCT_IMAGE_SIZE)) {
                setErrors((previous) => ({ ...previous, image: 'Choose a JPG, PNG, or WebP image up to 5 MB.' }));
                e.target.value = '';
                setImageFile(null);
                return;
              }
              setErrors((previous) => ({ ...previous, image: undefined }));
              setImageFile(file);
            }} />
          {!imageFile && product?.image_path && <div className="mt-2 flex items-center gap-3">
            <img src={productImageUrl(product.image_path)} alt="" className="h-16 w-16 rounded bg-slate-50 p-1 object-contain" />
            <span className="text-sm text-base-content/60">Current product image</span>
          </div>}
          {imageFile && <div className="mt-1 text-sm text-base-content/60">{imageFile.name}</div>}
        </Field>
        <Field id="saleMode" error={errors.saleMode} label="Sale type">
          <select id="saleMode" className="select select-bordered w-full" value={f.saleMode}
            onChange={(e) => setF((s) => ({
              ...s, saleMode: e.target.value, price: '', packSize: e.target.value === 'bundle' ? s.packSize : '',
            }))}>
            <option value="individual">Individual</option>
            <option value="bundle">Bundle</option>
          </select>
        </Field>
        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-12 sm:col-span-6"><Field id="price" error={errors.price} label={`${f.saleMode === 'bundle' ? 'Bundle' : 'Individual'} price (₱)`}><input id="price" inputMode="decimal" className={cls('price')} value={f.price} onChange={set('price')} /></Field></div>
          <div className="col-span-12 sm:col-span-6"><Field id="cost" error={errors.cost} label="Cost (₱)"><input id="cost" inputMode="decimal" className={cls('cost')} value={f.cost} onChange={set('cost')} /></Field></div>
        </div>
        {f.saleMode === 'bundle' && (
          <div className="mb-3 rounded-lg border border-base-300 p-3">
            <div className="mb-2 font-medium">Bundle details</div>
            <div className="text-sm text-base-content/60">For example, enter 3 units and a price of ₱5 per bundle. Inventory is still counted by individual units.</div>
            <div className="mt-3">
              <Field id="packSize" error={errors.packSize} label="Units per bundle">
                <input id="packSize" inputMode="numeric" className={cls('packSize')} value={f.packSize} onChange={set('packSize')} />
              </Field>
            </div>
          </div>
        )}
        <div className="grid grid-cols-12 gap-3">
          {isNew && <div className="col-span-12 sm:col-span-6"><Field id="stock" error={errors.stock} label="Initial stock"><input id="stock" inputMode="numeric" className={cls('stock')} value={f.stock} onChange={set('stock')} /></Field></div>}
          <div className="col-span-12 sm:col-span-6"><Field id="threshold" error={errors.threshold} label="Low stock alert" hint="Show a warning when stock reaches or falls below this amount."><input id="threshold" inputMode="numeric" className={cls('threshold')} value={f.threshold} onChange={set('threshold')} /></Field></div>
          <div className="col-span-12 sm:col-span-6"><Field id="expiry" error={errors.expiry} label="Expiry date (optional)" hint="The earliest date printed on the items you have."><input id="expiry" type="date" className={cls('expiry')} value={f.expiry} onChange={set('expiry')} /></Field></div>
        </div>
        {!isNew && <div className="text-sm text-base-content/60">To change stock quantity, use the Inventory page to record the adjustment.</div>}
      </form>
    </Modal>
    {scanning && <BarcodeScanner onClose={() => setScanning(false)} onScan={onCameraScan} />}
    </>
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
  const [scannerBarcode, setScannerBarcode] = useState('');
  const [scannerStatus, setScannerStatus] = useState({ kind: 'ready', text: 'Ready' });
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

  useHidBarcodeScanner({
    enabled: !archiving,
    onScan: async (barcode) => {
      setScannerStatus({ kind: 'processing', text: 'Processing' });
      if (editing === 'new') {
        setScannerBarcode(barcode);
        setScannerStatus({ kind: 'success', text: 'Barcode captured' });
        return;
      }
      setSearch(barcode);
      setPage(1);
      try {
        const { data: product } = await api(`/api/products/by-barcode?barcode=${encodeURIComponent(barcode)}`);
        setActionError(`Barcode found: ${product.name}`);
        setScannerStatus({ kind: 'success', text: `Success: ${product.name}` });
      } catch (err) {
        setActionError(err.status === 404 ? `No active product found for barcode ${barcode}.` : err.message);
        setScannerStatus({ kind: 'not-found', text: err.status === 404 ? 'Not Found' : 'Processing' });
      }
    },
  });

  const addCategory = async (event) => {
    event.preventDefault();
    if (categoryBusy) return;
    setCategoryError(null);
    const name = categoryName.trim();
    if (!name) { setCategoryError('Enter a category name.'); return; }
    if (name.length > 50) { setCategoryError('Category name is too long (maximum 50 characters).'); return; }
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
      <div className="products-heading">
        <h1 className="page-title">Products</h1>
        {isOwner && <div className="flex gap-2">
          <button className="btn btn-outline" onClick={() => { setCategoryError(null); setCategoryModal(true); }}><Tags className="size-4" aria-hidden="true" />Manage categories</button>
          <button className="btn btn-primary" onClick={() => { setScannerBarcode(''); setScannerStatus({ kind: 'ready', text: 'Ready' }); setEditing('new'); }}><Plus className="size-4" aria-hidden="true" />Add product</button>
        </div>}
      </div>
      <div className="products-toolbar">
        {isOwner && <div className="products-status-tabs" role="group" aria-label="Filter product status">
          {[['all', 'All products'], ['active', 'Active'], ['archived', 'Archived']].map(([value, label]) => (
            <button type="button" key={value} className={status === value ? 'is-active' : ''} aria-pressed={status === value}
              onClick={() => { setStatus(value); setPage(1); }}>{label}</button>
          ))}
        </div>}
        <div className="products-filter-row">
          <label className="search-field">
            <Search className="size-4" aria-hidden="true" />
            <input placeholder="Search products" aria-label="Search products by name, barcode, or category" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </label>
          <select className="select select-bordered" aria-label="Filter by category" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
          <option value="">All categories</option>{categoryOptions.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</select>
          <ScannerStatus status={scannerStatus} />
        </div>
      </div>
      <ErrorAlert error={list.error} onRetry={list.reload} />
      <div className="products-table-panel">
        <div className="products-table-meta"><span>{q ? `Search results for “${q}”` : status === 'archived' ? 'Archived products' : status === 'all' ? 'All products' : 'Active products'}</span><span>{list.data ? `${rows.length ? (page - 1) * pageSize + 1 : 0}–${Math.min(page * pageSize, list.data.total)} of ${list.data.total}` : 'Loading products'}</span></div>
        <div className="overflow-x-auto">
          <table className="table stack-table products-table mb-0">
            <thead><tr><th>Product</th><th>Category</th><th>Barcode / SKU</th><th>Sale type</th><th className="text-right">Sale price</th>{isOwner && <th className="text-right">Cost</th>}<th className="text-right">In stock</th>{isOwner && <th>Status</th>}{isOwner && <th />}</tr></thead>
            <tbody>
              {list.loading && !list.data && <SkeletonRows cells={[
                { kind: 'title', thumb: true }, { label: 'Category', w: '4.25rem' }, { label: 'Barcode', w: '5.4rem' }, { label: 'Sold as', w: '4rem' }, { label: 'Sale price', money: true, w: '3rem' },
                isOwner && { label: 'Cost', money: true, w: '3rem' }, { label: 'In stock', money: true, w: '1.5rem' },
                isOwner && { label: 'Status', kind: 'badge', w: '3.75rem' }, isOwner && { kind: 'actions', buttons: ['3.25rem', '4.75rem'] },
              ]} />}
              {rows.map((p) => (
                <tr key={p.id} className={p.is_active ? '' : 'text-base-content/50'}>
                  <td className="stack-title"><div className="flex items-center gap-2">
                    <span className="products-thumb" style={{ '--pack': categoryColor(p.category) }}>{p.image_path ? <img src={productImageUrl(p.image_path)} alt="" /> : <Package className="size-4" aria-hidden="true" />}</span>
                    <span className="products-name">{p.name}</span>
                  </div></td><td data-label="Category">{p.category || '—'}</td><td data-label="Barcode">{p.barcode ?? '—'}</td>
                  <td data-label="Sold as">{p.sale_mode === 'bundle' ? 'Bundle' : 'Individual'}</td>
                  <td className="money" data-label="Sale price">{p.sale_mode === 'bundle'
                    ? `${p.pack_size} units at ${pesos(p.price_centavos)}`
                    : pesos(p.price_centavos)}</td>
                  {isOwner && <td className="money" data-label="Cost">{p.cost_centavos != null ? pesos(p.cost_centavos) : '—'}</td>}
                  <td className="money" data-label="In stock">{p.stock_qty} {p.is_active && p.stock_qty <= p.low_stock_threshold && <span className={`badge ms-1 ${p.stock_qty === 0 ? 'inventory-status-out' : 'inventory-status-low'}`}>{p.stock_qty === 0 ? 'Out' : 'Low'}</span>}</td>
                  {isOwner && <td data-label="Status">{p.is_active ? <span className="badge inventory-status-in">Active</span> : <span className="badge badge-neutral">Archived</span>}</td>}
                  {isOwner && <td className="stack-actions text-right whitespace-nowrap">
                    <button className="btn btn-sm btn-outline btn-primary me-1" onClick={() => setEditing(p)}>Edit</button>
                    <button className="btn btn-sm btn-outline btn-secondary" onClick={() => { setActionError(null); setArchiving(p); }}>{p.is_active ? 'Archive' : 'Restore'}</button>
                  </td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {list.data && rows.length === 0 && <Empty>{q ? 'No products match your search.' : 'No products yet.'}</Empty>}
        <div className="border-t border-base-300 px-4 py-3"><Pagination page={page} pageSize={pageSize} total={list.data?.total ?? 0} onPage={setPage} /></div>
      </div>
      {editing && <ProductForm product={editing === 'new' ? null : editing} categoryOptions={categoryOptions}
        initialBarcode={editing === 'new' ? scannerBarcode : ''}
        onClose={() => { setEditing(null); setScannerBarcode(''); }} onSaved={() => { setEditing(null); setScannerBarcode(''); list.reload(); categories.reload(); }} />}
      {categoryModal && (
        <Modal title="Manage categories" onClose={() => setCategoryModal(false)}
          footer={<button className="btn btn-outline btn-secondary" onClick={() => setCategoryModal(false)}>Close</button>}>
          {categoryError && <div className="alert alert-error">{categoryError}</div>}
          <form className="mb-4 flex gap-2" onSubmit={addCategory}>
            <input className="input input-bordered w-full" aria-label="New category name" placeholder="New category name" value={categoryName} onChange={(e) => setCategoryName(e.target.value)} />
            <button className="btn btn-primary" disabled={categoryBusy}>{categoryBusy ? <Spin /> : null}Add</button>
          </form>
          <div className="space-y-2">
            {categoryRows.map((item) => (
              <div className="flex items-center justify-between rounded-lg border border-base-300 px-3 py-2" key={item.id}>
                <span>{item.name}</span>
                <button className="btn btn-sm btn-outline btn-error" disabled={categoryBusy} onClick={() => removeCategory(item)}>Remove</button>
              </div>
            ))}
            {categoryRows.length === 0 && <Empty>No categories yet.</Empty>}
          </div>
        </Modal>
      )}
      {archiving && (
        <Modal title={archiving.is_active ? 'Archive product?' : 'Restore product?'} onClose={() => setArchiving(null)}
          footer={<><button className="btn btn-outline btn-secondary" onClick={() => setArchiving(null)} disabled={archiveBusy}>Cancel</button>
            <button className={`btn ${archiving.is_active ? 'btn-warning' : 'btn-primary'}`} onClick={toggleArchive} disabled={archiveBusy}>{archiveBusy && <Spin />}{archiving.is_active ? 'Archive' : 'Restore'}</button></>}>
          {actionError && <div className="alert alert-error">{actionError}</div>}
          <p className="mb-0">{archiving.is_active
            ? <>{archiving.name} will no longer appear at checkout. Previous sales and receipts will not change; you can restore it at any time.</>
            : <>{archiving.name} will appear at checkout again.</>}</p>
        </Modal>
      )}
    </>
  );
}
