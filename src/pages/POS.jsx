import { lazy, Suspense, useRef, useState } from 'react';
import { CreditCard, Minus, Package, Plus, Printer, ScanBarcode, Search, Star, WalletCards, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { isAmbiguous } from '../lib/checkout.js';
import { useDebounced, useFetch } from '../lib/hooks.js';
import { addCustomItem, addProduct, setQty, removeLine, cartTotal, cartCount, toCheckoutItems } from '../lib/cart.js';
import { pesos, parsePesos, centavosToInput } from '../lib/money.js';
import { productImageUrl } from '../lib/productImages.js';
import Receipt from '../components/Receipt.jsx';
import Modal from '../components/Modal.jsx';
import { ErrorAlert, Loading, Empty, Spin } from '../components/Ui.jsx';

const BarcodeScanner = lazy(() => import('../components/BarcodeScanner.jsx'));
const QUICK_CASH = [2000, 5000, 10000, 50000, 100000];   // centavos: ₱20 ₱50 ₱100 ₱500 ₱1,000
const CHECKOUT_KEY_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const readLocalJson = (key, fallback) => {
  try { return JSON.parse(window.localStorage.getItem(key) ?? 'null') ?? fallback; } catch { return fallback; }
};

function readPendingAttempt(storageKey) {
  if (!storageKey || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const value = JSON.parse(raw);
    const valid = CHECKOUT_KEY_RE.test(value?.key ?? '')
      && Number.isSafeInteger(value?.cash) && value.cash > 0
      && typeof value?.cashText === 'string'
      && Array.isArray(value?.items) && value.items.length > 0 && value.items.length <= 100
      && value.items.every((item) => (typeof item.product_id === 'string' && Number.isInteger(item.qty) && item.qty > 0)
        || (typeof item.custom_name === 'string' && Number.isInteger(item.custom_amount_centavos) && item.custom_amount_centavos > 0))
      && Array.isArray(value?.cart) && value.cart.length === value.items.length
      && value.cart.every((item) => typeof item.product_id === 'string' && Number.isInteger(item.qty) && item.qty > 0
        && typeof item.name === 'string' && Number.isInteger(item.price_centavos)
        && (item.custom !== true || item.qty === 1))
      && (value.paymentMethod === undefined || ['cash', 'ewallet', 'utang'].includes(value.paymentMethod))
      && (value.customerId == null || typeof value.customerId === 'string');
    if (valid) return { ...value, paymentMethod: value.paymentMethod ?? 'cash', customerId: value.customerId ?? null };
    window.localStorage.removeItem(storageKey);
  } catch { /* Storage can be unavailable or contain malformed data. */ }
  return null;
}

export default function POS() {
  const { profile } = useAuth();
  const storageKey = profile?.id ? `che-tindahan:pending-checkout:${profile.id}` : null;
  const [restoredAttempt] = useState(() => readPendingAttempt(storageKey));
  const [search, setSearch] = useState('');
  const q = useDebounced(search, 250);
  const [category, setCategory] = useState('');
  const [catalogFilter, setCatalogFilter] = useState('all');
  const favoritesKey = `che-tindahan:favorites:${profile?.id ?? 'guest'}`;
  const fastKey = `che-tindahan:fast-items:${profile?.id ?? 'guest'}`;
  const [favorites, setFavorites] = useState(() => {
    const saved = readLocalJson(favoritesKey, []);
    return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : [];
  });
  const [fastItems, setFastItems] = useState(() => {
    const saved = readLocalJson(fastKey, {});
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  });
  const products = useFetch(() => api(`/api/products?pageSize=100&category=${encodeURIComponent(category)}&search=${encodeURIComponent(q)}`), [q, category]);
  const categories = useFetch(() => api('/api/product-categories'), []);
  const customers = useFetch(() => api('/api/customers'), []);

  const [cart, setCart] = useState(restoredAttempt?.cart ?? []);
  const [cashText, setCashText] = useState(restoredAttempt?.cashText ?? '');
  const [paymentMethod, setPaymentMethod] = useState(restoredAttempt?.paymentMethod ?? 'cash');
  const [customerId, setCustomerId] = useState(restoredAttempt?.customerId ?? '');
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customAmount, setCustomAmount] = useState('');
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerAddress, setNewCustomerAddress] = useState('');
  const [newCustomerLimit, setNewCustomerLimit] = useState('');
  const [newCustomerError, setNewCustomerError] = useState(null);
  const [newCustomerBusy, setNewCustomerBusy] = useState(false);
  // idle -> submitting -> done | idle (refused) | unknown (outcome not confirmed)
  const [phase, setPhase] = useState(restoredAttempt ? 'unknown' : 'idle');
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState(restoredAttempt
    ? { kind: 'warning', text: 'Naibalik ang hindi pa tapos na checkout. Tingnan muna kung na-save ito bago magsimula ng bagong benta.' }
    : null);
  const [receipt, setReceipt] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const attempt = useRef(restoredAttempt); // Persist the exact payload while the outcome is unknown.
  const inFlight = useRef(false);    // blocks double-clicks even before React re-renders
  const searchRef = useRef(null);

  const locked = phase !== 'idle';
  const total = cartTotal(cart);
  const cash = parsePesos(cashText);
  const enough = paymentMethod !== 'cash' || (cash !== null && cash >= total);
  const selectedCustomerId = customerId || customers.data?.data?.[0]?.id || '';
  const canPay = cart.length > 0 && enough && (paymentMethod !== 'utang' || Boolean(selectedCustomerId)) && phase === 'idle';

  const saveAttempt = (value) => {
    attempt.current = value;
    if (!storageKey) return;
    try { window.localStorage.setItem(storageKey, JSON.stringify(value)); } catch { /* Keep in-memory recovery if storage is unavailable. */ }
  };
  const clearAttempt = () => {
    attempt.current = null;
    if (!storageKey) return;
    try { window.localStorage.removeItem(storageKey); } catch { /* The in-memory attempt is still cleared. */ }
  };

  const add = (p) => {
    if (locked) return;
    const unitsPerSale = p.sale_mode === 'bundle' ? p.pack_size : 1;
    const available = Math.floor(p.stock_qty / unitsPerSale);
    if (available < 1) {
      setMessage({ kind: 'warning', text: p.sale_mode === 'bundle'
        ? `Kulang ang stock ng ${p.name} para sa isang bundle na may ${unitsPerSale} piraso.`
        : `Ubos na ang stock ng ${p.name}.` });
      return;
    }
    const line = cart.find((l) => l.product_id === p.id);
    if (line && line.qty >= available) {
      setMessage({ kind: 'warning', text: p.sale_mode === 'bundle'
        ? `${available} bundle na lang ang natitirang stock ng ${p.name}.`
        : `${available} na lang ang natitirang stock ng ${p.name}.` });
      return;
    }
    setMessage(null);
    setCart((c) => addProduct(c, p));
  };
  const changeQty = (l, qty) => {
    if (locked || !Number.isInteger(qty)) return;
    if (qty > l.stock) setMessage({ kind: 'warning', text: l.sale_mode === 'bundle'
      ? `${l.stock} bundle na lang ang natitirang stock ng ${l.name}.`
      : `${l.stock} na lang ang natitirang stock ng ${l.name}.` });
    setCart((c) => setQty(c, l.product_id, qty));
  };
  const toggleFavorite = (productId) => {
    setFavorites((current) => {
      const next = current.includes(productId) ? current.filter((id) => id !== productId) : [...current, productId];
      try { window.localStorage.setItem(favoritesKey, JSON.stringify(next)); } catch { /* Favorites remain available for this session. */ }
      return next;
    });
  };
  const saveFastItems = (soldCart) => {
    const next = { ...fastItems };
    for (const line of soldCart) if (!line.custom) next[line.product_id] = (next[line.product_id] ?? 0) + line.qty;
    setFastItems(next);
    try { window.localStorage.setItem(fastKey, JSON.stringify(next)); } catch { /* Ranking remains available for this session. */ }
  };
  const addCustom = (event) => {
    event.preventDefault();
    const amount = parsePesos(customAmount);
    if (!customName.trim() || amount === null || amount < 1) {
      setMessage({ kind: 'warning', text: 'Ilagay ang pangalan ng item at tamang halaga.' });
      return;
    }
    setCart((current) => addCustomItem(current, customName.trim(), amount));
    setCustomName(''); setCustomAmount(''); setCustomOpen(false); setMessage(null);
  };
  const createCustomer = async (event) => {
    event.preventDefault();
    const creditLimit = newCustomerLimit.trim() ? parsePesos(newCustomerLimit) : null;
    if (!newCustomerName.trim() || (newCustomerLimit.trim() && (creditLimit === null || creditLimit < 0))) {
      setNewCustomerError('Ilagay ang pangalan ng suki at tamang opsyonal na limitasyon ng utang.');
      return;
    }
    setNewCustomerBusy(true); setNewCustomerError(null);
    try {
      const { data } = await api('/api/customers', {
        method: 'POST',
        body: {
          name: newCustomerName.trim(),
          nickname_address: newCustomerAddress.trim(),
          credit_limit_centavos: creditLimit,
        },
      });
      setCustomerId(data.id);
      setPaymentMethod('utang');
      setNewCustomerOpen(false);
      setNewCustomerName(''); setNewCustomerAddress(''); setNewCustomerLimit('');
      customers.reload();
    } catch (e) { setNewCustomerError(e.message); }
    finally { setNewCustomerBusy(false); }
  };

  // Barcode scanners type the code and press Enter: look it up fresh instead of trusting the debounced list.
  const onSearchKey = async (e) => {
    if (e.key !== 'Enter' || !search.trim() || locked) return;
    e.preventDefault();
    const term = search.trim();
    try {
      let barcodeProduct = null;
      try {
        const result = await api(`/api/products/by-barcode?barcode=${encodeURIComponent(term)}`);
        barcodeProduct = result.data;
      } catch (err) {
        if (err.status !== 404) throw err;
      }
      if (barcodeProduct) {
        if (barcodeProduct.stock_qty < 1) setMessage({ kind: 'warning', text: `Ubos na ang stock ng ${barcodeProduct.name}.` });
        else { add(barcodeProduct); setSearch(''); }
        return;
      }

      const { data } = await api(`/api/products?pageSize=5&search=${encodeURIComponent(term)}`);
      const exact = data.find((p) => p.barcode && p.barcode.toLowerCase() === term.toLowerCase());
      const pick = exact ?? (data.length === 1 ? data[0] : null);
      if (pick?.stock_qty < 1) setMessage({ kind: 'warning', text: `Ubos na ang stock ng ${pick.name}.` });
      else if (pick) { add(pick); setSearch(''); }
      else setMessage({ kind: 'warning', text: data.length ? 'Maraming produktong tumutugma. Piliin ang gusto mo.' : 'Walang nakitang produkto.' });
    } catch (err) { setMessage({ kind: 'danger', text: err.message }); }
  };
  const onBarcodeScan = async (barcode) => {
    setScannerOpen(false);
    try {
      const { data: product } = await api(`/api/products/by-barcode?barcode=${encodeURIComponent(barcode.trim())}`);
      if (product?.stock_qty < 1) setMessage({ kind: 'warning', text: `Ubos na ang stock ng ${product.name}.` });
      else if (product) { add(product); setSearch(''); }
    } catch (err) {
      setMessage(err.status === 404
        ? { kind: 'warning', text: `Walang aktibong produktong nakita para sa barcode na ${barcode}.` }
        : { kind: 'danger', text: err.message });
    }
    searchRef.current?.focus();
  };

  async function submit() {
    if (inFlight.current) return;
    // The key and the payload are fixed when an attempt starts. If the outcome is unknown, retrying sends
    // exactly the same key and payload, so the server can never record it twice.
    if (!attempt.current) saveAttempt({
      key: crypto.randomUUID(), items: toCheckoutItems(cart),
      cash: paymentMethod === 'cash' ? cash : total, cashText, cart,
      paymentMethod, customerId: paymentMethod === 'utang' ? selectedCustomerId : null,
    });
    const { key, items, cash: cashSent, paymentMethod: methodSent, customerId: customerSent } = attempt.current;
    inFlight.current = true;
    setPhase('submitting'); setMessage(null);
    try {
      const res = await api('/api/checkout', { method: 'POST', body: {
        idempotency_key: key, items, cash_received_centavos: cashSent,
        payment_method: methodSent ?? 'cash', customer_id: customerSent ?? null,
      } });
      clearAttempt();
      setReceipt(res.data);              // shown only because the server confirmed the commit
      setPhase('done');
      saveFastItems(attempt.current?.cart ?? cart);
      products.reload();
    } catch (e) {
      if (isAmbiguous(e)) {
        setPhase('unknown');             // keep the key; do NOT let the cashier start over blindly
      } else {
        clearAttempt();                  // refused: nothing was saved, so the next attempt gets a fresh key
        setMessage({ kind: 'danger', text: e.message });
        setPhase('idle');
        if (e.code === 'INSUFFICIENT_STOCK' || e.code === 'INVALID_PRODUCT') products.reload();
      }
    } finally {
      inFlight.current = false;
    }
  }

  async function checkStatus() {
    if (!attempt.current) return;
    setChecking(true); setMessage(null);
    try {
      const r = await api(`/api/checkout/${attempt.current.key}`);
      if (r.committed) { saveFastItems(attempt.current.cart); clearAttempt(); setReceipt(r.receipt); setPhase('done'); products.reload(); }
      else setMessage({ kind: 'warning', text: 'HINDI na-save ang bentang ito. Ligtas na subukan muli ang parehong benta.' });
    } catch (e) {
      setMessage({ kind: 'danger', text: `Hindi pa rin makumpirma: ${e.message}` });
    } finally { setChecking(false); }
  }

  const nextCustomer = () => {
    clearAttempt();
    setCart([]); setCashText(''); setReceipt(null); setMessage(null); setPhase('idle');
    searchRef.current?.focus();
  };

  const list = products.data?.data ?? [];
  const filteredList = catalogFilter === 'favorites'
    ? list.filter((product) => favorites.includes(product.id))
    : catalogFilter === 'fast'
      ? [...list].filter((product) => (fastItems[product.id] ?? 0) > 0)
        .sort((a, b) => (fastItems[b.id] ?? 0) - (fastItems[a.id] ?? 0))
      : list;
  const categoryOptions = [...new Set([
    ...(categories.data?.data ?? []).map((item) => item.name),
    ...list.map((p) => p.category).filter(Boolean),
  ])];
  return (
    <>
    <div className="pos-heading">
      <div><h1>Bentahan</h1><p>Maghanap ng produkto, bumuo ng order, at kumpletuhin ang benta.</p></div>
      <span className="pos-live">Handa nang magbenta</span>
    </div>
    <div className="pos-workspace grid grid-cols-12">
      <section className="pos-product-panel col-span-12 lg:col-span-8" aria-label="Talaan ng mga produkto">
        <div className="mb-3 flex w-full flex-col gap-2 sm:flex-row sm:items-stretch">
          <div className="pos-search-wrap min-w-0 flex-1">
            <Search className="pos-search-icon" aria-hidden="true" />
            <input ref={searchRef} className="input input-bordered input-lg h-12 min-h-12 w-full" placeholder="Maghanap ayon sa pangalan, SKU, o barcode…"
              aria-label="Maghanap ng produkto ayon sa pangalan o barcode" autoFocus value={search} disabled={locked}
              onChange={(e) => setSearch(e.target.value)} onKeyDown={onSearchKey} />
          </div>
          <div className="flex shrink-0 gap-2">
            <button className="btn btn-outline btn-primary h-12 min-h-12 flex-1 sm:flex-none" type="button" disabled={locked} onClick={() => { setCustomOpen(true); setMessage(null); }}>
              Mabilis na dagdag / sariling halaga ₱
            </button>
            <button className="btn btn-outline btn-primary h-12 min-h-12 flex-1 sm:flex-none" type="button" disabled={locked} onClick={() => setScannerOpen(true)}>
              <ScanBarcode className="size-4" aria-hidden="true" />I-scan ang barcode
            </button>
          </div>
        </div>
        <div className="pos-category-list" role="group" aria-label="Mabilis na pagsala ng produkto">
          {[['all', 'Lahat'], ['favorites', 'Mga paborito'], ['fast', 'Mabenta']].map(([value, label]) => (
            <button type="button" key={value} className="pos-category-pill" aria-pressed={catalogFilter === value} disabled={locked}
              onClick={() => { setCatalogFilter(value); setCategory(''); setSearch(''); }}>{label}</button>
          ))}
        </div>
        <div className="pos-category-list" role="group" aria-label="Salain ayon sa kategorya">
          <button type="button" className="pos-category-pill" aria-pressed={!category} disabled={locked} onClick={() => setCategory('')}>Lahat ng produkto</button>
          {categoryOptions.map((item) => (
            <button type="button" key={item} className="pos-category-pill" aria-pressed={category === item} disabled={locked} onClick={() => setCategory(item)}>{item}</button>
          ))}
        </div>
        <ErrorAlert error={products.error} onRetry={products.reload} />
        {products.loading && !products.data && <Loading variant="grid" />}
        {products.data && filteredList.length === 0 && <Empty>{catalogFilter === 'favorites' ? 'Wala pang paborito. Pindutin ang bituin sa produkto para idagdag ito rito.' : catalogFilter === 'fast' ? 'Lalabas dito ang mga mabentang produkto pagkatapos mong makabenta.' : 'Walang nakitang produkto.'}</Empty>}
        <div className="grid grid-cols-12 gap-3">
          {filteredList.map((p) => {
            const outOfStock = p.stock_qty < (p.sale_mode === 'bundle' ? p.pack_size : 1);
            const lowStock = p.sale_mode !== 'bundle' && p.stock_qty <= p.low_stock_threshold;
            const available = p.sale_mode === 'bundle' ? Math.floor(p.stock_qty / p.pack_size) : p.stock_qty;
            return (
              <div className="relative col-span-6 md:col-span-6 2xl:col-span-4" key={p.id}>
                <button className="pos-product-card w-full text-left focus-visible:outline" disabled={locked || outOfStock} onClick={() => add(p)}>
                  <span className="pos-product-media">
                    {p.image_path ? <img className="pos-product-image max-h-full max-w-full h-auto w-auto object-contain" src={productImageUrl(p.image_path)} alt="" /> : <Package className="pos-product-placeholder" aria-hidden="true" />}
                  </span>
                  <span className="pos-product-details">
                    <span className="pos-product-name" title={p.name}>{p.name}</span>
                    <span className="pos-product-sku">{p.category || (p.barcode ? `SKU ${p.barcode}` : 'Walang kategorya o SKU')}</span>
                    <span className="pos-product-footer">
                      <span className="pos-product-price">{pesos(p.price_centavos)}{p.sale_mode === 'bundle' ? ` / bundle na ${p.pack_size} piraso` : ''}</span>
                      <span className={`pos-product-stock badge ${outOfStock ? 'inventory-status-out' : lowStock ? 'inventory-status-low' : 'inventory-status-in'}`}>
                        {outOfStock ? 'Ubos na' : p.sale_mode === 'bundle' ? `${available} bundle ang stock` : lowStock ? `${available} na lang` : `${available} ang stock`}
                      </span>
                    </span>
                  </span>
                </button>
                <button type="button" className="absolute right-3.5 top-3.5 z-10 grid size-9 place-items-center rounded-full border border-base-300 bg-white/95 text-amber-600 shadow-sm"
                  aria-label={favorites.includes(p.id) ? `Remove ${p.name} from favorites` : `Add ${p.name} to favorites`}
                  aria-pressed={favorites.includes(p.id)} disabled={locked} onClick={() => toggleFavorite(p.id)}>
                  <Star className={`size-4 ${favorites.includes(p.id) ? 'fill-amber-400' : ''}`} aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <aside className="col-span-12 lg:col-span-4" aria-label="Kasalukuyang order">
        <div className="pos-cart-panel card border border-base-300 bg-base-100 shadow-sm">
          <div className="pos-cart-header flex items-center justify-between border-b border-base-300 px-4 py-2">
            <strong className="text-base">Kasalukuyang order</strong>
            <span className="badge badge-neutral">{cartCount(cart)} {cartCount(cart) === 1 ? 'item' : 'mga item'}</span>
          </div>
          <div className="pos-cart-items">
            {cart.length === 0 ? <Empty>Walang laman ang cart. Pumili ng produkto para idagdag.</Empty> : (
              <table className="table table-xs mb-0">
                <tbody>
                  {cart.map((l) => (
                    <tr key={l.product_id}>
                      <td className="ps-3"><div>{l.name}</div><div className="text-base-content/60 text-sm">
                        {l.custom ? 'Sariling halaga'
                          : l.sale_mode === 'bundle'
                          ? `${l.units_per_sale} piraso bawat bundle · ${pesos(l.price_centavos)} bawat bundle`
                          : `${pesos(l.price_centavos)} bawat isa`}
                      </div></td>
                      <td style={{ width: 150 }}>
                        {l.custom ? <span className="block text-center tabular-nums">1</span> : <div className="join">
                          <button type="button" className="pos-quantity-step btn btn-outline join-item" aria-label={`Bawasan ang ${l.name}`} disabled={locked} onClick={() => changeQty(l, l.qty - 1)}><Minus className="size-4" aria-hidden="true" /></button>
                          <input className="pos-quantity-input input input-bordered join-item text-center" inputMode="numeric" aria-label={`Dami ng ${l.name}`} value={l.qty} disabled={locked}
                            onChange={(e) => changeQty(l, parseInt(e.target.value, 10))} />
                          <button type="button" className="pos-quantity-step btn btn-outline join-item" aria-label={`Dagdagan ang ${l.name}`} disabled={locked} onClick={() => changeQty(l, l.qty + 1)}><Plus className="size-4" aria-hidden="true" /></button>
                        </div>}
                      </td>
                      <td className="money">{pesos(l.price_centavos * l.qty)}</td>
                      <td className="pe-2"><button className="btn btn-sm btn-ghost text-error" aria-label={`Alisin ang ${l.name}`} disabled={locked}
                        onClick={() => setCart((c) => removeLine(c, l.product_id))}><X className="size-4" aria-hidden="true" /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="pos-cart-footer">
            <div className="pos-payment-details">
              <div className="flex items-center justify-between border-b border-base-300 pb-2 text-sm">
                <span className="text-base-content/60">Bahagyang kabuuan</span><span className="money font-medium">{pesos(total)}</span>
              </div>
              <div className="flex justify-between items-end py-2">
                <span className="text-base-content/60">Kabuuang babayaran</span>
                <span className="cart-total" data-testid="total">{pesos(total)}</span>
              </div>
              <div className="mb-2">
                <div className="label-text mb-1 block font-medium">Paraan ng bayad</div>
                <div className="grid grid-cols-3 gap-1" role="group" aria-label="Paraan ng bayad">
                  {[['cash', 'Cash'], ['ewallet', 'GCash / Maya'], ['utang', 'Utang']].map(([value, label]) => (
                    <button key={value} type="button" className={`btn btn-sm px-1 ${paymentMethod === value ? 'btn-primary' : 'btn-outline'}`}
                      aria-pressed={paymentMethod === value} disabled={locked}
                      onClick={() => { setPaymentMethod(value); setMessage(null); }}>{label}</button>
                  ))}
                </div>
              </div>
              {paymentMethod === 'cash' && <>
                <label className="label-text mb-1 block font-medium" htmlFor="cash">Natanggap na bayad (₱)</label>
                <input id="cash" className={`input input-bordered input-lg w-full ${cashText && cash === null ? 'input-error' : ''}`} inputMode="decimal" placeholder="0.00"
                  value={cashText} disabled={locked} onChange={(e) => setCashText(e.target.value)} />
                {cashText && cash === null && <div className="text-sm text-error">Maglagay ng tamang halaga, gaya ng 100 o 100.50.</div>}
                <div className="my-2 flex flex-wrap gap-1">
                  <button className="btn btn-sm btn-outline btn-secondary" disabled={locked || total === 0} onClick={() => setCashText(centavosToInput(total))}>Eksakto</button>
                  {QUICK_CASH.map((c) => <button key={c} className="btn btn-sm btn-outline btn-secondary" disabled={locked} onClick={() => setCashText(centavosToInput(c))}>{pesos(c).replace('.00', '')}</button>)}
                </div>
                {cash !== null && cart.length > 0 && (enough
                  ? <div className="change-box text-success" data-testid="change">Sukli: {pesos(cash - total)}</div>
                  : <div className="text-error font-semibold" data-testid="short">Kulang ng {pesos(total - cash)}</div>)}
              </>}
              {paymentMethod === 'ewallet' && <div className="rounded-lg bg-info/10 p-3 text-sm">
                Tanggapin ang <strong className="tabular-nums">{pesos(total)}</strong> sa GCash / Maya, saka kumpletuhin ang benta.
              </div>}
              {paymentMethod === 'utang' && <div className="space-y-2 rounded-lg bg-warning/10 p-3">
                <label className="label-text block font-medium" htmlFor="utang-customer">Suking uutangan</label>
                {customers.error && <ErrorAlert error={customers.error} onRetry={customers.reload} />}
                <select id="utang-customer" className="select select-bordered w-full" value={selectedCustomerId}
                  disabled={locked || customers.loading} onChange={(e) => setCustomerId(e.target.value)}>
                  <option value="">Pumili ng suki…</option>
                  {(customers.data?.data ?? []).map((customer) => <option key={customer.id} value={customer.id}>
                    {customer.name} · utang {pesos(customer.outstanding_centavos)}
                  </option>)}
                </select>
                {(customers.data?.data ?? []).length === 0 && <div className="text-sm">Wala pang suki sa Lista.
                  <button type="button" className="btn btn-sm btn-outline btn-primary ms-2" onClick={() => setNewCustomerOpen(true)}>Magdagdag ng suki</button>
                </div>}
                <div className="text-sm">Idagdag ang <strong className="tabular-nums">{pesos(total)}</strong> sa utang ng suking ito.</div>
              </div>}

              {message && <div className={`pos-message alert alert-${message.kind === 'danger' ? 'error' : message.kind} mt-2 mb-0`} role="alert" aria-live="polite">{message.text}</div>}

              {phase === 'unknown' && (
                <div className="alert alert-warning mt-2 mb-0" role="alert">
                  <strong>Hindi makumpirma kung na-save ang bentang ito.</strong>
                  <div className="text-sm my-1">Huwag munang magsimula ng bagong benta. Tingnan muna kung na-save ito.</div>
                  <div className="flex gap-2 flex-wrap">
                    <button className="btn btn-sm btn-neutral" onClick={checkStatus} disabled={checking}>{checking && <Spin />}Tingnan kung na-save</button>
                    <button className="btn btn-sm btn-outline btn-neutral" onClick={submit} disabled={checking}>Subukan muli ang parehong benta</button>
                  </div>
                </div>
              )}
              {phase === 'idle' && cart.length > 0 && (
                <button className="btn btn-ghost btn-sm text-base-content/60 w-full mt-1" onClick={() => { setCart([]); setCashText(''); setMessage(null); }}>Alisin ang lahat ng item</button>
              )}
            </div>
            {phase !== 'unknown' && (
              <button className="pos-checkout-button btn btn-primary btn-lg w-full" disabled={!canPay} onClick={submit}>
                {phase === 'submitting' ? <><Spin />Sine-save…</> : <><CreditCard className="size-5" aria-hidden="true" />Kumpletuhin ang benta</>}
              </button>
            )}
          </div>
        </div>
      </aside>

      {phase === 'done' && receipt && (
        <Modal title="Kumpleto na ang benta ✔" dismissible={false} onClose={nextCustomer}
          footer={<>
            <button className="btn btn-outline btn-secondary" onClick={() => window.print()} aria-label="I-print ang resibo"><Printer className="size-4" aria-hidden="true" />I-print ang resibo</button>
            <button className="btn btn-primary" onClick={nextCustomer}>Susunod na suki</button>
          </>}>
          <div className="text-center mb-3">
            <div className="text-base-content/60">{receipt.payment_method === 'utang' ? 'Inutang' : receipt.payment_method === 'ewallet' ? 'Bayad sa GCash / Maya' : 'Sukli'}</div>
            {receipt.payment_method === 'utang'
              ? <div className="text-xl font-bold">{receipt.customer_name}</div>
              : <div className="text-4xl text-success font-bold tabular-nums" data-testid="final-change">{pesos(receipt.change_centavos)}</div>}
          </div>
          <div className="rounded-lg border border-base-300 bg-base-200/50 p-4">
            <Receipt receipt={receipt} />
          </div>
        </Modal>
      )}
      {customOpen && <Modal title="Mabilis na idagdag · sariling halaga" onClose={() => setCustomOpen(false)}
        footer={<><button className="btn btn-outline btn-secondary" type="button" onClick={() => setCustomOpen(false)}>Kanselahin</button>
          <button className="btn btn-primary" type="submit" form="custom-item-form">Idagdag sa order</button></>}>
        <form id="custom-item-form" onSubmit={addCustom}>
          <p className="mb-3 text-sm text-base-content/60">Para sa mga tinitimbang, bawang, yelo, o ni-repack na walang barcode. Hindi mababago ng minsanang item na ito ang naitatala mong stock.</p>
          <label className="label-text mb-1 block font-medium" htmlFor="custom-item-name">Pangalan ng item</label>
          <input id="custom-item-name" className="input input-bordered mb-3 w-full" value={customName} onChange={(e) => setCustomName(e.target.value)} maxLength={120} required autoFocus />
          <label className="label-text mb-1 block font-medium" htmlFor="custom-item-amount">Sariling kabuuang halaga (₱)</label>
          <input id="custom-item-amount" className="input input-bordered w-full" inputMode="decimal" placeholder="0.00" value={customAmount} onChange={(e) => setCustomAmount(e.target.value)} required />
        </form>
      </Modal>}
      {newCustomerOpen && <Modal title="Magdagdag ng suki sa Lista" onClose={() => !newCustomerBusy && setNewCustomerOpen(false)}
        footer={<><button className="btn btn-outline btn-secondary" type="button" onClick={() => setNewCustomerOpen(false)} disabled={newCustomerBusy}>Kanselahin</button>
          <button className="btn btn-primary" type="submit" form="pos-new-customer-form" disabled={newCustomerBusy}>{newCustomerBusy && <Spin />}I-save ang suki</button></>}>
        <form id="pos-new-customer-form" onSubmit={createCustomer}>
          {newCustomerError && <div role="alert" className="alert alert-error mb-3">{newCustomerError}</div>}
          <label className="label-text mb-1 block font-medium" htmlFor="pos-customer-name">Pangalan</label>
          <input id="pos-customer-name" className="input input-bordered mb-3 w-full" value={newCustomerName}
            onChange={(e) => setNewCustomerName(e.target.value)} maxLength={120} required autoFocus />
          <label className="label-text mb-1 block font-medium" htmlFor="pos-customer-address">Palayaw / tirahan (opsyonal)</label>
          <input id="pos-customer-address" className="input input-bordered mb-3 w-full" value={newCustomerAddress}
            onChange={(e) => setNewCustomerAddress(e.target.value)} maxLength={160} />
          <label className="label-text mb-1 block font-medium" htmlFor="pos-customer-limit">Limitasyon ng utang (₱, opsyonal)</label>
          <input id="pos-customer-limit" className="input input-bordered w-full" inputMode="decimal" value={newCustomerLimit}
            onChange={(e) => setNewCustomerLimit(e.target.value)} placeholder="Walang limitasyon" />
        </form>
      </Modal>}
      {scannerOpen && (
        <Suspense fallback={<Loading text="Binubuksan ang scanner…" />}>
          <BarcodeScanner onClose={() => setScannerOpen(false)} onScan={onBarcodeScan} />
        </Suspense>
      )}
    </div>
    </>
  );
}
