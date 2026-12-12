import { useEffect, useRef, useState } from 'react';
import { CreditCard, Minus, PencilLine, Plus, Printer, ScanBarcode, Search, Star, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { isAmbiguous } from '../lib/checkout.js';
import { useDebounced, useFetch } from '../lib/hooks.js';
import { addCustomItem, addProduct, refreshCart, setQty, removeLine, cartTotal, cartCount, toCheckoutItems } from '../lib/cart.js';
import { pesos, parsePesos, centavosToInput } from '../lib/money.js';
import { categoryColor } from '../lib/categoryColor.js';
import { sway } from '../lib/sway.js';
import { productImageUrl } from '../lib/productImages.js';
import { findByBarcode, loadCustomers, loadProducts, searchProducts } from '../lib/offlineCatalog.js';
import { clearDraft, readDraft, saveDraft } from '../lib/orderDraft.js';
import { saveOfflineSale } from '../lib/offlineSales.js';
import { isOffline } from '../lib/connection.js';
import { formatDay, todayYmd } from '../lib/format.js';
import Receipt from '../components/Receipt.jsx';
import Modal from '../components/Modal.jsx';
import PrivacyReminder from '../components/PrivacyReminder.jsx';
import BarcodeScanner, { useHidBarcodeScanner } from '../components/BarcodeScanner.jsx';
import ScannerStatus from '../components/ScannerStatus.jsx';
import { ErrorAlert, Empty, Spin } from '../components/Ui.jsx';
import { CategoryPillsSkeleton, ProductTilesSkeleton } from '../components/Skeletons.jsx';
const CATALOG_STEP = 60;   // product cards drawn at a time, so large catalogs stay fast on phones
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

const isExpired = (product) => Boolean(product.expiry_date) && product.expiry_date < todayYmd();

export default function POS() {
  const { profile } = useAuth();
  const storageKey = profile?.id ? `che-tindahan:pending-checkout:${profile.id}` : null;
  const [restoredAttempt] = useState(() => readPendingAttempt(storageKey));
  // An order that was started and not finished, for example to look something up on another page.
  const [draft] = useState(() => (restoredAttempt ? null : readDraft(profile?.id)));
  const [search, setSearch] = useState('');
  const q = useDebounced(search, 250);
  const [category, setCategory] = useState('');
  const [catalogFilter, setCatalogFilter] = useState('all');
  const favoritesKey = `che-tindahan:favorites:${profile?.id ?? 'guest'}`;
  const fastKey = `che-tindahan:fast-items:${profile?.id ?? 'guest'}`;
  const [shownCount, setShownCount] = useState(CATALOG_STEP);
  useEffect(() => { setShownCount(CATALOG_STEP); }, [q, category, catalogFilter]);
  const [favorites, setFavorites] = useState(() => {
    const saved = readLocalJson(favoritesKey, []);
    return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : [];
  });
  const [fastItems, setFastItems] = useState(() => {
    const saved = readLocalJson(fastKey, {});
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  });
  const products = useFetch(() => loadProducts({ category, search: q }), [q, category]);
  const categories = useFetch(() => api('/api/product-categories'), []);
  const customers = useFetch(loadCustomers, []);

  const [cart, setCart] = useState(restoredAttempt?.cart ?? draft?.cart ?? []);
  const [cashText, setCashText] = useState(restoredAttempt?.cashText ?? draft?.cashText ?? '');
  const [paymentMethod, setPaymentMethod] = useState(restoredAttempt?.paymentMethod ?? draft?.paymentMethod ?? 'cash');
  const [customerId, setCustomerId] = useState(restoredAttempt?.customerId ?? draft?.customerId ?? '');
  const [qtyDraft, setQtyDraft] = useState(null);   // { id, text } while a quantity box is blank or 0
  const [orderVisible, setOrderVisible] = useState(false);
  const orderRef = useRef(null);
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
    ? { kind: 'warning', text: 'Your last sale was not finished. Press “Check sale status” to see if it was saved.' }
    : null);
  const [receipt, setReceipt] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerStatus, setScannerStatus] = useState({ kind: 'ready', text: 'Ready' });
  const scannerStatusTimer = useRef(null);
  const attempt = useRef(restoredAttempt); // Persist the exact payload while the outcome is unknown.
  const inFlight = useRef(false);    // blocks double-clicks even before React re-renders
  const searchRef = useRef(null);

  // Keep the order while it is being made. An unfinished checkout is kept separately, with its own key.
  useEffect(() => {
    if (phase === 'idle' && cart.length) saveDraft(profile?.id, { cart, cashText, paymentMethod, customerId });
    else if (phase === 'done' || (phase === 'idle' && !cart.length)) clearDraft(profile?.id);
  }, [phase, cart, cashText, paymentMethod, customerId, profile?.id]);
  const toRefresh = useRef(Boolean(draft));
  useEffect(() => {
    if (!toRefresh.current || !products.data || q || category) return;
    toRefresh.current = false;
    const fresh = refreshCart(cart, products.data.data);
    setCart(fresh.cart);
    if (fresh.gone.length) setMessage({ kind: 'warning', text: `Removed from the order because it is out of stock: ${fresh.gone.join(', ')}.` });
    else if (fresh.changed) setMessage({ kind: 'warning', text: 'A price or the stock changed since you started this order. Check the items and the total.' });
  }, [products.data, q, category, cart]);

  // Sales made without internet were just uploaded: show the real stock and Utang again.
  const reloadProducts = products.reload;
  const reloadCustomers = customers.reload;
  useEffect(() => {
    const refresh = () => { reloadProducts(); reloadCustomers(); };
    window.addEventListener('offline-sales-uploaded', refresh);
    return () => window.removeEventListener('offline-sales-uploaded', refresh);
  }, [reloadProducts, reloadCustomers]);

  const locked = phase !== 'idle';
  const total = cartTotal(cart);
  const cash = parsePesos(cashText);
  const enough = paymentMethod !== 'cash' || (cash !== null && cash >= total);
  // Never fall back to another customer: the cashier must choose who is charged.
  const selectedCustomer = (customers.data?.data ?? []).find((customer) => customer.id === customerId) ?? null;
  const selectedCustomerId = selectedCustomer?.id ?? '';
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
        ? `Not enough ${p.name} in stock for one bundle of ${unitsPerSale} units.`
        : `${p.name} is out of stock.` });
      return;
    }
    const line = cart.find((l) => l.product_id === p.id);
    if (line && line.qty >= available) {
      setMessage({ kind: 'warning', text: p.sale_mode === 'bundle'
        ? `Only ${available} bundles of ${p.name} remain in stock.`
        : `Only ${available} ${p.name} remain in stock.` });
      return;
    }
    setMessage(isExpired(p) ? { kind: 'warning', text: `Check ${p.name} before selling it. Some may have expired on ${formatDay(p.expiry_date)}.` } : null);
    setCart((c) => addProduct(c, p));
  };
  const changeQty = (l, qty) => {
    if (locked || !Number.isInteger(qty)) return;
    if (qty > l.stock) setMessage({ kind: 'warning', text: l.sale_mode === 'bundle'
      ? `Only ${l.stock} bundles of ${l.name} remain in stock.`
      : `Only ${l.stock} ${l.name} remain in stock.` });
    setCart((c) => setQty(c, l.product_id, qty));
  };
  const typeQty = (l, text) => {
    if (!/^\d*$/.test(text)) return;
    const qty = Number(text);
    if (qty < 1) { setQtyDraft({ id: l.product_id, text }); return; }   // keep the last quantity until a new one is typed
    setQtyDraft(null);
    changeQty(l, qty);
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
      setMessage({ kind: 'warning', text: 'Enter the item name and its price, such as 12 or 12.50.' });
      return;
    }
    setCart((current) => addCustomItem(current, customName.trim(), amount));
    setCustomName(''); setCustomAmount(''); setCustomOpen(false); setMessage(null);
  };
  const createCustomer = async (event) => {
    event.preventDefault();
    const creditLimit = newCustomerLimit.trim() ? parsePesos(newCustomerLimit) : null;
    if (!newCustomerName.trim() || (newCustomerLimit.trim() && (creditLimit === null || creditLimit < 0))) {
      setNewCustomerError('Enter the customer’s name. For the Utang limit, enter an amount such as 500, or leave it empty.');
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
  const setScannerFeedback = (kind, text, resetToReady = false) => {
    if (scannerStatusTimer.current) window.clearTimeout(scannerStatusTimer.current);
    setScannerStatus({ kind, text });
    if (resetToReady) {
      scannerStatusTimer.current = window.setTimeout(() => setScannerStatus({ kind: 'ready', text: 'Ready' }), 2500);
    }
  };
  useEffect(() => () => {
    if (scannerStatusTimer.current) window.clearTimeout(scannerStatusTimer.current);
  }, []);

  // On phones the order sits below the catalog, so a bottom bar stands in for it until it scrolls into view.
  useEffect(() => {
    if (!orderRef.current || typeof IntersectionObserver === 'undefined') return undefined;
    // A slow phone can report several changes at once; the last one is current.
    const observer = new IntersectionObserver((entries) => setOrderVisible(entries.at(-1).isIntersecting), { rootMargin: '0px 0px -140px 0px' });
    observer.observe(orderRef.current);
    return () => observer.disconnect();
  }, []);
  const viewOrder = () => {
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    orderRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    orderRef.current?.focus({ preventScroll: true });
  };

  const onSearchKey = async (e) => {
    if (e.key !== 'Enter' || !search.trim() || locked) return;
    e.preventDefault();
    const term = search.trim();
    try {
      const barcodeProduct = await findByBarcode(term);
      if (barcodeProduct) {
        if (barcodeProduct.stock_qty < 1) setMessage({ kind: 'warning', text: `${barcodeProduct.name} is out of stock.` });
        else { add(barcodeProduct); setSearch(''); }
        return;
      }

      const data = await searchProducts(term);
      const exact = data.find((p) => p.barcode && p.barcode.toLowerCase() === term.toLowerCase());
      const pick = exact ?? (data.length === 1 ? data[0] : null);
      if (pick?.stock_qty < 1) setMessage({ kind: 'warning', text: `${pick.name} is out of stock.` });
      else if (pick) { add(pick); setSearch(''); }
      else setMessage({ kind: 'warning', text: data.length ? 'Multiple products match. Choose one from the list.' : 'No products found.' });
    } catch (err) { setMessage({ kind: 'danger', text: err.message }); }
  };
  const onBarcodeScan = async (barcode) => {
    const code = barcode.trim();
    if (!code || locked) return;
    setScannerOpen(false);
    setScannerFeedback('processing', 'Processing');
    try {
      const product = await findByBarcode(code);
      const unitsPerSale = product?.sale_mode === 'bundle' ? product.pack_size : 1;
      const available = product ? Math.floor(product.stock_qty / unitsPerSale) : 0;
      if (product && available < 1) {
        setMessage({ kind: 'warning', text: product.sale_mode === 'bundle'
          ? `Not enough ${product.name} in stock for one bundle of ${unitsPerSale} units.`
          : `${product.name} is out of stock.` });
        setScannerFeedback('not-found', 'Unavailable', true);
      } else if (product) {
        add(product);
        setSearch('');
        setScannerFeedback('success', `Success: ${product.name}`, true);
      } else {
        setMessage({ kind: 'warning', text: `No active product found for barcode ${code}.` });
        setScannerFeedback('not-found', 'Not Found', true);
      }
    } catch (err) {
      setMessage({ kind: 'danger', text: err.message });
      setScannerFeedback('not-found', 'Try again', true);
    }
    searchRef.current?.focus();
  };
  useHidBarcodeScanner({ onScan: onBarcodeScan, enabled: !locked });

  /** Keeps the finished sale on this device. False means nothing was kept, so the sale must not look complete. */
  function keepOffline(sale) {
    try {
      const kept = saveOfflineSale(sale, { profile, customer: (customers.data?.data ?? []).find((row) => row.id === sale.customerId) });
      clearAttempt();
      setReceipt(kept);
      setPhase('done');
      saveFastItems(sale.cart);
      products.reload();
      return true;
    } catch { return false; }
  }

  async function submit() {
    if (inFlight.current) return;
    // With no internet the server cannot check the limit the owner set, so check the last known balance here.
    const limit = selectedCustomer?.credit_limit_centavos;
    if (!attempt.current && isOffline() && paymentMethod === 'utang' && limit != null && Number(selectedCustomer.outstanding_centavos) + total > limit) {
      setMessage({ kind: 'danger', text: `This goes over ${selectedCustomer.name}’s Utang limit of ${pesos(limit)}.` });
      return;
    }
    // The key and the payload are fixed when an attempt starts. If the outcome is unknown, retrying sends
    // exactly the same key and payload, so the server can never record it twice.
    if (!attempt.current) saveAttempt({
      key: crypto.randomUUID(), items: toCheckoutItems(cart),
      cash: paymentMethod === 'cash' ? cash : total, cashText, cart,
      paymentMethod, customerId: paymentMethod === 'utang' ? selectedCustomerId : null, soldAt: new Date().toISOString(),
    });
    const { key, items, cash: cashSent, paymentMethod: methodSent, customerId: customerSent } = attempt.current;
    inFlight.current = true;
    setPhase('submitting'); setMessage(null);
    try {
      const res = await api('/api/checkout', { method: 'POST', timeout: 12_000, body: {
        idempotency_key: key, items, cash_received_centavos: cashSent,
        payment_method: methodSent ?? 'cash', customer_id: customerSent ?? null,
      } });
      clearAttempt();
      setReceipt(res.data);              // shown only because the server confirmed the commit
      setPhase('done');
      saveFastItems(attempt.current?.cart ?? cart);
      products.reload();
      window.dispatchEvent(new Event('cash-drawer-update'));
    } catch (e) {
      // No answer: keep it here and upload it later under the same key, so it is saved once even if it did get through.
      if (e.status === 0 && keepOffline(attempt.current)) return;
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
      if (r.committed) { saveFastItems(attempt.current.cart); clearAttempt(); setReceipt(r.receipt); setPhase('done'); products.reload(); window.dispatchEvent(new Event('cash-drawer-update')); }
      else setMessage({ kind: 'warning', text: 'This sale was not saved. Press “Retry the same sale” to save it.' });
    } catch (e) {
      setMessage({ kind: 'danger', text: `We still do not know if the sale was saved. ${e.message}` });
    } finally { setChecking(false); }
  }

  // Every order starts on Cash with no customer, so one sale's Utang details never reach the next.
  const resetOrder = () => {
    setCart([]); setCashText(''); setMessage(null); setQtyDraft(null);
    setPaymentMethod('cash'); setCustomerId('');
  };
  const nextCustomer = () => {
    clearAttempt();
    resetOrder(); setReceipt(null); setPhase('idle');
    customers.reload();   // Utang balances may have changed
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
    <h1 className="sr-only">Sell</h1>
    <div className="pos-workspace grid grid-cols-12">
      <section className="pos-product-panel col-span-12 lg:col-span-8" aria-label="Product catalog">
        <div className="mb-3 flex flex-col gap-2 md:flex-row">
          <div className="pos-search-wrap min-w-0 flex-1">
            <Search className="pos-search-icon" aria-hidden="true" />
            <input ref={searchRef} className="input input-bordered h-12 w-full" placeholder="Search name or barcode"
              aria-label="Search products by name or barcode" autoFocus value={search} disabled={locked}
              onChange={(e) => setSearch(e.target.value)} onKeyDown={onSearchKey} />
            <ScannerStatus status={scannerStatus} />
          </div>
          <div className="grid shrink-0 grid-cols-2 gap-2">
            <button className="btn btn-outline h-12" type="button" disabled={locked} onClick={() => setScannerOpen(true)}>
              <ScanBarcode className="size-5" aria-hidden="true" />Scan barcode
            </button>
            <button className="btn btn-outline h-12" type="button" disabled={locked} onClick={() => { setCustomOpen(true); setMessage(null); }}>
              <PencilLine className="size-5" aria-hidden="true" />Custom item
            </button>
          </div>
        </div>
        <div className="pos-category-list" role="group" aria-label="Filter products">
          {[['all', 'All'], ['favorites', 'Favorites'], ['fast', 'Fast sellers']].map(([value, label]) => (
            <button type="button" key={value} className="pos-category-pill" aria-pressed={catalogFilter === value && !category} disabled={locked}
              onClick={() => { setCatalogFilter(value); setCategory(''); setSearch(''); }}>{label}</button>
          ))}
          {categories.loading && categoryOptions.length === 0 && <CategoryPillsSkeleton />}
          {categoryOptions.map((item) => (
            <button type="button" key={item} className="pos-category-pill" style={{ '--pack': categoryColor(item) }} aria-pressed={category === item} disabled={locked}
              onClick={() => { setCatalogFilter('all'); setCategory(item); }}><span className="pos-category-dot" aria-hidden="true" />{item}</button>
          ))}
        </div>
        <ErrorAlert error={products.error} onRetry={products.reload} />
        {products.loading && !products.data && <ProductTilesSkeleton />}
        {products.data && filteredList.length === 0 && <Empty>{catalogFilter === 'favorites' ? 'No favorites yet. Select a product star to add it here.' : catalogFilter === 'fast' ? 'Best-selling products will appear here after you make sales.' : 'No products found.'}</Empty>}
        <div className="pos-tiles">
          {filteredList.slice(0, shownCount).map((p) => {
            const outOfStock = p.stock_qty < (p.sale_mode === 'bundle' ? p.pack_size : 1);
            const lowStock = p.sale_mode !== 'bundle' && p.stock_qty <= p.low_stock_threshold;
            const available = p.sale_mode === 'bundle' ? Math.floor(p.stock_qty / p.pack_size) : p.stock_qty;
            const inOrder = cart.find((l) => l.product_id === p.id)?.qty ?? 0;
            const favorite = favorites.includes(p.id);
            return (
              <div className={`pos-tile${inOrder ? ' is-in-order' : ''}`} style={{ '--pack': categoryColor(p.category) }} key={p.id}>
                <button type="button" className="pos-product-card" disabled={locked || outOfStock} onClick={(e) => { add(p); sway(e.currentTarget.parentElement); }}>
                  <span className="pos-product-details">
                    {p.image_path && <span className="pos-product-media">
                      <img className="pos-product-image" src={productImageUrl(p.image_path)} alt="" loading="lazy" />
                    </span>}
                    <span className="pos-product-name" title={p.name}>{p.name}</span>
                    <span className="pos-product-footer">
                      <span><span className="price-tag">{pesos(p.price_centavos)}</span>{p.sale_mode === 'bundle' && <span className="pos-product-bundle">{` / bundle of ${p.pack_size}`}</span>}</span>
                      <span className={`pos-product-stock ${outOfStock || isExpired(p) ? 'is-out' : lowStock ? 'is-low' : ''}`}>
                        {outOfStock ? 'Out of stock' : isExpired(p) ? 'Check expiry' : p.sale_mode === 'bundle' ? `${available} bundles in stock` : lowStock ? `${available} left` : `${available} in stock`}
                      </span>
                    </span>
                  </span>
                  <span className="pos-product-band">{p.category || 'No category'}</span>
                  {inOrder > 0 && <span className="pos-tile-count">{inOrder}<span className="sr-only"> in this order</span></span>}
                </button>
                <button type="button" className="pos-favorite"
                  aria-label={favorite ? `Remove ${p.name} from favorites` : `Add ${p.name} to favorites`}
                  aria-pressed={favorite} disabled={locked} onClick={() => toggleFavorite(p.id)}>
                  <Star className="size-4" fill={favorite ? 'currentColor' : 'none'} aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
        {filteredList.length > shownCount && (
          <div className="mt-4 text-center">
            <p className="mb-2 text-sm text-base-content/60">Showing {shownCount} of {filteredList.length} products</p>
            <button type="button" className="btn btn-outline btn-primary" onClick={() => setShownCount((count) => count + CATALOG_STEP)}>Show more products</button>
          </div>
        )}
      </section>

      <aside ref={orderRef} tabIndex={-1} className="pos-order col-span-12 lg:col-span-4" aria-label="Current order">
        <div className="pos-cart-panel card border border-base-300 bg-base-100 shadow-sm">
          <div className="pos-cart-header flex items-center justify-between border-b border-base-300 px-4 py-2">
            <strong className="text-base">Current order</strong>
            <div className="flex items-center gap-2">
              {phase === 'idle' && cart.length > 0 && (
                <button type="button" className="btn btn-ghost btn-sm text-base-content/70" onClick={resetOrder}>Clear all items</button>
              )}
              <span className="badge badge-neutral">{cartCount(cart)} {cartCount(cart) === 1 ? 'item' : 'items'}</span>
            </div>
          </div>
          <div className="pos-cart-items">
            {cart.length === 0 ? <Empty>Your cart is empty. Select a product to add it.</Empty> : (
              <ul className="divide-y divide-base-300">
                {cart.map((l) => (
                  <li className="pos-cart-line" key={l.product_id}>
                    <div className="flex items-baseline justify-between gap-3">
                      <strong className="min-w-0 text-sm font-semibold">{l.name}</strong>
                      <span className="shrink-0 text-xs text-base-content/60 tabular-nums">
                        {l.custom ? 'Custom price' : l.sale_mode === 'bundle' ? `${pesos(l.price_centavos)} / bundle of ${l.units_per_sale}` : `${pesos(l.price_centavos)} each`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {l.custom ? <span className="text-sm text-base-content/60 tabular-nums">Qty 1</span> : <div className="join">
                        <button type="button" className="pos-quantity-step btn btn-outline join-item" aria-label={`Decrease ${l.name}`} disabled={locked} onClick={() => changeQty(l, l.qty - 1)}><Minus className="size-4" aria-hidden="true" /></button>
                        <input className="pos-quantity-input input input-bordered join-item text-center" inputMode="numeric" aria-label={`Quantity of ${l.name}`} value={qtyDraft?.id === l.product_id ? qtyDraft.text : l.qty} disabled={locked}
                          onChange={(e) => typeQty(l, e.target.value)} onBlur={() => setQtyDraft(null)} />
                        <button type="button" className="pos-quantity-step btn btn-outline join-item" aria-label={`Increase ${l.name}`} disabled={locked} onClick={() => changeQty(l, l.qty + 1)}><Plus className="size-4" aria-hidden="true" /></button>
                      </div>}
                      <strong className="money ms-auto text-sm">{pesos(l.price_centavos * l.qty)}</strong>
                      <button type="button" className="btn btn-sm btn-ghost px-2 text-error" aria-label={`Remove ${l.name}`} disabled={locked}
                        onClick={() => setCart((c) => removeLine(c, l.product_id))}><X className="size-4" aria-hidden="true" /></button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="pos-cart-footer">
            <div className="pos-payment-details">
              <div className="flex justify-between items-end pb-2">
                <span className="text-base-content/60">Total due</span>
                <span className="cart-total" data-testid="total">{pesos(total)}</span>
              </div>
              <div className="mb-2">
                <div className="label-text mb-1 block font-medium">Payment method</div>
                <div className="grid grid-cols-[2fr_3fr_3.4fr] gap-1" role="group" aria-label="Payment method">
                  { [['cash', 'Cash'], ['ewallet', 'GCash / Maya'], ['utang', 'Charge to Utang']].map(([value, label]) => (
                    <button key={value} type="button" className={`btn btn-sm whitespace-nowrap px-0 ${paymentMethod === value ? 'btn-primary' : 'btn-outline'}`}
                      aria-pressed={paymentMethod === value} disabled={locked}
                      onClick={() => { setPaymentMethod(value); setMessage(null); }}>{label}</button>
                  ))}
                </div>
              </div>
              {paymentMethod === 'cash' && <>
                <label className="label-text mb-1 block font-medium" htmlFor="cash">Cash received (₱)</label>
                <input id="cash" className={`input input-bordered input-lg w-full ${cashText && cash === null ? 'input-error' : ''}`} inputMode="decimal" placeholder="0.00"
                  value={cashText} disabled={locked} onChange={(e) => setCashText(e.target.value)} />
                {cashText && cash === null && <div className="text-sm text-error">Enter an amount, such as 100 or 100.50.</div>}
                <div className="my-2 grid grid-cols-6 gap-1">
                  <button className="btn btn-sm btn-outline btn-secondary px-0" disabled={locked || total === 0} onClick={() => setCashText(centavosToInput(total))}>Exact</button>
                  {QUICK_CASH.map((c) => <button key={c} className="btn btn-sm btn-outline btn-secondary px-0" disabled={locked} onClick={() => setCashText(centavosToInput(c))}>{pesos(c).replace('.00', '')}</button>)}
                </div>
                {cash !== null && cart.length > 0 && (enough
                  ? <div className="change-box text-success" data-testid="change">Change (Sukli): {pesos(cash - total)}</div>
                  : <div className="text-error font-semibold" data-testid="short">Short by {pesos(total - cash)}</div>)}
              </>}
              {paymentMethod === 'ewallet' && <div className="rounded-lg bg-info/10 p-3 text-sm">
                Accept <strong className="tabular-nums">{pesos(total)}</strong> through GCash / Maya, then complete the sale.
              </div>}
              {paymentMethod === 'utang' && <div className="space-y-2 rounded-lg bg-warning/10 p-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="label-text block font-medium" htmlFor="utang-customer">Utang customer</label>
                  <button type="button" className="btn btn-sm btn-outline btn-primary shrink-0" disabled={locked} onClick={() => setNewCustomerOpen(true)}>Add customer</button>
                </div>
                {customers.error && <ErrorAlert error={customers.error} onRetry={customers.reload} />}
                <select id="utang-customer" className="select select-bordered w-full" value={selectedCustomerId}
                  disabled={locked || customers.loading} onChange={(e) => setCustomerId(e.target.value)}>
                  <option value="">Select a customer…</option>
                  {(customers.data?.data ?? []).map((customer) => <option key={customer.id} value={customer.id}>
                    {customer.name} · Utang {pesos(customer.outstanding_centavos)}
                  </option>)}
                </select>
                <div className="text-sm">{selectedCustomer
                  ? <>Add <strong className="tabular-nums">{pesos(total)}</strong> to <strong>{selectedCustomer.name}</strong>’s Utang balance.</>
                  : customers.data && customers.data.data.length === 0 ? 'No customers on the Utang list yet.'
                    : 'Choose a customer to complete this sale.'}</div>
              </div>}

              {message && <div className={`pos-message alert alert-${message.kind === 'danger' ? 'error' : message.kind} mt-2 mb-0`} role="alert" aria-live="polite">{message.text}</div>}

              {phase === 'unknown' && (
                <div className="alert alert-warning mt-2 mb-0" role="alert">
                  <strong>We are not sure if this sale was saved.</strong>
                  <div className="text-sm my-1">Please check it first before you start a new sale. It will never be saved twice.</div>
                  <div className="flex gap-2 flex-wrap">
                    <button className="btn btn-sm btn-neutral" onClick={checkStatus} disabled={checking}>{checking && <Spin />}Check sale status</button>
                    <button className="btn btn-sm btn-outline btn-neutral" onClick={submit} disabled={checking}>Retry the same sale</button>
                  </div>
                </div>
              )}
            </div>
            {phase !== 'unknown' && (
              <button className="pos-checkout-button btn btn-primary btn-lg w-full" disabled={!canPay} onClick={submit}>
                {phase === 'submitting' ? <><Spin />Saving…</> : <><CreditCard className="size-5" aria-hidden="true" />Complete sale</>}
              </button>
            )}
          </div>
        </div>
      </aside>

      {!orderVisible && (cart.length > 0 || message) && (
        <div className="pos-order-bar lg:hidden">
          {message && <div className={`alert alert-${message.kind === 'danger' ? 'error' : message.kind}`} aria-hidden="true">{message.text}</div>}
          {cart.length > 0 && (
            <button type="button" className="btn btn-primary w-full justify-between" onClick={viewOrder}>
              <span className="tabular-nums">{cartCount(cart)} {cartCount(cart) === 1 ? 'item' : 'items'} · {pesos(total)}</span>
              <span>View order</span>
            </button>
          )}
        </div>
      )}

      {phase === 'done' && receipt && (
        <Modal title="Sale complete" dismissible={false} onClose={nextCustomer}
          footer={<>
            <button className="btn btn-outline btn-secondary" onClick={() => window.print()} aria-label="Print receipt"><Printer className="size-4" aria-hidden="true" />Print receipt</button>
            <button className="btn btn-primary" onClick={nextCustomer}>Next customer</button>
          </>}>
          {receipt.offline && <p className="note-partial mb-3" role="status">Saved on this device. It will upload by itself when the internet is back.</p>}
          <div className="text-center mb-3">
            <div className="text-base-content/60">{receipt.payment_method === 'utang' ? 'Charged to Utang' : receipt.payment_method === 'ewallet' ? 'Paid with GCash / Maya' : 'Change (Sukli)'}</div>
            {receipt.payment_method === 'utang'
              ? <div className="text-xl font-bold">{receipt.customer_name}</div>
              : <div className="text-4xl text-success font-bold tabular-nums" data-testid="final-change">{pesos(receipt.change_centavos)}</div>}
          </div>
          <div className="rounded-lg border border-base-300 bg-base-200/50 p-4">
            <Receipt receipt={receipt} />
          </div>
        </Modal>
      )}
      {customOpen && <Modal title="Custom item" onClose={() => setCustomOpen(false)}
        footer={<><button className="btn btn-outline btn-secondary" type="button" onClick={() => setCustomOpen(false)}>Cancel</button>
          <button className="btn btn-primary" type="submit" form="custom-item-form">Add to order</button></>}>
        <form id="custom-item-form" onSubmit={addCustom}>
          <p className="mb-3 text-sm text-base-content/60">For weighed goods, garlic, ice, or repacked products without barcodes. This one-time item will not change your recorded stock.</p>
          <label className="label-text mb-1 block font-medium" htmlFor="custom-item-name">Item name</label>
          <input id="custom-item-name" className="input input-bordered mb-3 w-full" value={customName} onChange={(e) => setCustomName(e.target.value)} maxLength={120} required autoFocus />
          <label className="label-text mb-1 block font-medium" htmlFor="custom-item-amount">Custom total price (₱)</label>
          <input id="custom-item-amount" className="input input-bordered w-full" inputMode="decimal" placeholder="0.00" value={customAmount} onChange={(e) => setCustomAmount(e.target.value)} required />
        </form>
      </Modal>}
      {newCustomerOpen && <Modal title="Add customer to Utang list" onClose={() => !newCustomerBusy && setNewCustomerOpen(false)}
        footer={<><button className="btn btn-outline btn-secondary" type="button" onClick={() => setNewCustomerOpen(false)} disabled={newCustomerBusy}>Cancel</button>
          <button className="btn btn-primary" type="submit" form="pos-new-customer-form" disabled={newCustomerBusy}>{newCustomerBusy && <Spin />}Save customer</button></>}>
        <form id="pos-new-customer-form" onSubmit={createCustomer}>
          {newCustomerError && <div role="alert" className="alert alert-error mb-3">{newCustomerError}</div>}
          <label className="label-text mb-1 block font-medium" htmlFor="pos-customer-name">Name</label>
          <input id="pos-customer-name" className="input input-bordered mb-3 w-full" value={newCustomerName}
            onChange={(e) => setNewCustomerName(e.target.value)} maxLength={120} required autoFocus />
          <label className="label-text mb-1 block font-medium" htmlFor="pos-customer-address">Nickname / address (optional)</label>
          <input id="pos-customer-address" className="input input-bordered mb-3 w-full" value={newCustomerAddress}
            onChange={(e) => setNewCustomerAddress(e.target.value)} maxLength={160} />
          <label className="label-text mb-1 block font-medium" htmlFor="pos-customer-limit">Utang limit (₱, optional)</label>
          <input id="pos-customer-limit" className="input input-bordered w-full" inputMode="decimal" value={newCustomerLimit}
            onChange={(e) => setNewCustomerLimit(e.target.value)} placeholder="No limit" />
          <PrivacyReminder />
        </form>
      </Modal>}
      {scannerOpen && (
        <BarcodeScanner onClose={() => setScannerOpen(false)} onScan={onBarcodeScan} />
      )}
    </div>
    </>
  );
}
