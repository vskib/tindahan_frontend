import { useRef, useState } from 'react';
import { ChevronLeft, HandCoins, MessageSquareText, Pencil, Plus, Search, Trash2, WalletCards } from 'lucide-react';
import { api } from '../lib/api.js';
import { isAmbiguous } from '../lib/checkout.js';
import { useFetch } from '../lib/hooks.js';
import { formatDateTime } from '../lib/format.js';
import { centavosToInput, parsePesos, pesos } from '../lib/money.js';
import { useAuth } from '../auth/AuthContext.jsx';
import PrivacyReminder from '../components/PrivacyReminder.jsx';
import UtangReminder from '../components/UtangReminder.jsx';
import Modal from '../components/Modal.jsx';
import { Empty, ErrorAlert, Spin } from '../components/Ui.jsx';
import { UtangDetailSkeleton, UtangSkeleton, UtangTotalSkeleton } from '../components/Skeletons.jsx';

/** Adds a customer, or changes the one given. */
function CustomerModal({ customer, onClose, onSaved }) {
  const [name, setName] = useState(customer?.name ?? '');
  const [nickname, setNickname] = useState(customer?.nickname_address ?? '');
  const [limit, setLimit] = useState(customer?.credit_limit_centavos == null ? '' : centavosToInput(customer.credit_limit_centavos));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const save = async (event) => {
    event.preventDefault();
    const credit_limit_centavos = limit.trim() ? parsePesos(limit) : null;
    if (!name.trim() || (limit.trim() && credit_limit_centavos === null)) {
      setError('Enter the customer’s name. For the Utang limit, enter an amount such as 500, or leave it empty.');
      return;
    }
    setBusy(true); setError(null);
    try {
      const { data } = await api(customer ? `/api/customers/${customer.id}` : '/api/customers', {
        method: customer ? 'PATCH' : 'POST',
        body: { name: name.trim(), nickname_address: nickname.trim(), credit_limit_centavos },
      });
      onSaved(data);
    } catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <Modal title={customer ? `Edit ${customer.name}` : 'Add customer to Utang list'} onClose={onClose}
      footer={<><button className="btn btn-outline btn-secondary" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="btn btn-primary" form="new-customer-form" disabled={busy}>{busy && <Spin />}Save customer</button></>}>
      <form id="new-customer-form" onSubmit={save}>
        {error && <div role="alert" className="alert alert-error mb-3">{error}</div>}
        <label className="label-text mb-1 block font-medium" htmlFor="utang-customer-name">Name</label>
        <input id="utang-customer-name" className="input input-bordered mb-3 w-full" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} />
        <label className="label-text mb-1 block font-medium" htmlFor="utang-customer-nickname">Nickname / address</label>
        <input id="utang-customer-nickname" className="input input-bordered mb-3 w-full" value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={160} />
        <label className="label-text mb-1 block font-medium" htmlFor="utang-credit-limit">Optional Utang limit (₱)</label>
        <input id="utang-credit-limit" className="input input-bordered w-full" inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="No limit" />
        {!customer && <PrivacyReminder />}
      </form>
    </Modal>
  );
}

export default function Utang() {
  const auth = useAuth();
  const store = auth?.profile?.store_name ?? 'tindahan';
  const [editing, setEditing] = useState(false);
  const [showPaid, setShowPaid] = useState(false);
  const [reminding, setReminding] = useState(false);
  const customers = useFetch(() => api('/api/customers'), []);
  const [selectedId, setSelectedId] = useState('');
  const [search, setSearch] = useState('');
  const [detailOpen, setDetailOpen] = useState(false);   // phones show the list or one customer, not both
  const [showNew, setShowNew] = useState(false);
  const [showRemove, setShowRemove] = useState(false);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [removeError, setRemoveError] = useState(null);
  const [paying, setPaying] = useState(null);   // { balance_centavos, sale: one sale, or null for everything they owe }
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentError, setPaymentError] = useState(null);
  const [paymentUnknown, setPaymentUnknown] = useState(false);
  const paymentKey = useRef(null);
  const selected = customers.data?.data.find((row) => row.id === selectedId) ?? customers.data?.data[0] ?? null;
  const detail = useFetch(
    () => selected ? api(`/api/customers/${selected.id}/credit`) : Promise.resolve(null),
    [selected?.id],
  );
  const createCustomer = (customer) => {
    setShowNew(false);
    setSelectedId(customer.id);
    setDetailOpen(true);
    customers.reload();
  };
  const openPayment = (sale, balance_centavos) => {
    setPaying({ sale, balance_centavos });
    setAmount(centavosToInput(balance_centavos));
    setPaymentMethod('cash');
    setPaymentError(null);
    setPaymentUnknown(false);
    paymentKey.current = crypto.randomUUID();
  };
  const recordPayment = async (event) => {
    event.preventDefault();
    const amount_centavos = parsePesos(amount);
    if (!selected || !paying || amount_centavos === null || amount_centavos < 1) {
      setPaymentError('Enter how much was paid, such as 100 or 100.50.');
      return;
    }
    setPaymentBusy(true); setPaymentError(null);
    try {
      await api(`/api/customers/${selected.id}/payments`, {
        method: 'POST',
        body: { ...(paying.sale ? { sale_id: paying.sale.id } : {}), amount_centavos, payment_method: paymentMethod, idempotency_key: paymentKey.current },
      });
      setPaying(null);
      detail.reload();
      customers.reload();
    } catch (e) { setPaymentError(e.message); setPaymentUnknown(isAmbiguous(e)); }
    finally { setPaymentBusy(false); }
  };
  const removePaidCustomer = async () => {
    if (!selected) return;
    setRemoveBusy(true); setRemoveError(null);
    try {
      await api(`/api/customers/${selected.id}`, { method: 'DELETE' });
      setShowRemove(false);
      setSelectedId('');
      setDetailOpen(false);
      customers.reload();
    } catch (e) { setRemoveError(e.message); }
    finally { setRemoveBusy(false); }
  };
  const sales = detail.data?.data.sales ?? [];
  const unpaid = sales.filter((sale) => sale.balance_centavos > 0);
  const paid = sales.filter((sale) => sale.balance_centavos <= 0);
  const people = customers.data?.data ?? [];
  const query = search.trim().toLowerCase();
  const matches = query ? people.filter((row) => `${row.name} ${row.nickname_address ?? ''}`.toLowerCase().includes(query)) : people;
  const totalOwed = people.reduce((sum, row) => sum + Number(row.outstanding_centavos), 0);
  const owing = people.filter((row) => Number(row.outstanding_centavos) > 0).length;
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="page-title">Customer credit (Utang)</h1>
          {customers.loading && !customers.data && <UtangTotalSkeleton />}
          {people.length > 0 && <p className="mt-1">{totalOwed > 0
            ? <><strong className="text-xl text-error tabular-nums">{pesos(totalOwed)}</strong> owed by {owing} {owing === 1 ? 'customer' : 'customers'}</>
            : 'Nobody owes the store right now.'}</p>}</div>
        <button className="btn btn-primary" onClick={() => setShowNew(true)}><Plus className="size-4" aria-hidden="true" />Add customer</button>
      </div>
      <ErrorAlert error={customers.error} onRetry={customers.reload} />
      {customers.loading && !customers.data && <UtangSkeleton />}
      {customers.data && customers.data.data.length === 0 && (
        <div className="card border border-base-300 bg-base-100 p-6 text-center">
          <WalletCards className="mx-auto mb-2 size-8 text-primary" aria-hidden="true" />
          <strong>No customers on the Utang list yet</strong>
          <p className="mt-1 text-sm text-base-content/60">Add a customer before making a sale on Utang.</p>
          <button className="btn btn-primary mx-auto mt-2" onClick={() => setShowNew(true)}>Add your first customer</button>
        </div>
      )}
      {customers.data?.data.length > 0 && (
        <div className={`utang-layout${detailOpen ? ' is-detail' : ''}`}>
          <aside className="utang-list" aria-label="Customers">
            <div className="card border border-base-300 bg-base-100">
              <label className="search-field m-3"><Search className="size-4" aria-hidden="true" />
                <input type="search" placeholder="Search customers" aria-label="Search customers" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
              {matches.length === 0 && <Empty>No customer matches your search.</Empty>}
              <div className="divide-y divide-base-300 border-t border-base-300">
                {matches.map((customer) => (
                  <button key={customer.id} type="button" className={`utang-person${selected?.id === customer.id ? ' is-selected' : ''}`} aria-pressed={selected?.id === customer.id}
                    onClick={() => { setSelectedId(customer.id); setDetailOpen(true); setShowPaid(false); }}>
                    <span className="flex items-center justify-between gap-2"><strong className="truncate">{customer.name}</strong>
                      <span className={`font-semibold tabular-nums${customer.outstanding_centavos > 0 ? ' text-error' : ''}`}>{customer.outstanding_centavos > 0 ? pesos(customer.outstanding_centavos) : 'Paid'}</span></span>
                    {customer.nickname_address && <span className="block truncate text-sm text-base-content/70">{customer.nickname_address}</span>}
                  </button>
                ))}
              </div>
            </div>
          </aside>
          <section className="utang-detail" aria-label="Customer Utang history">
            <button type="button" className="btn btn-ghost mb-2 lg:hidden" onClick={() => setDetailOpen(false)}><ChevronLeft className="size-4" aria-hidden="true" />All customers</button>
            {detail.error && <ErrorAlert error={detail.error} onRetry={detail.reload} />}
            {detail.loading && !detail.data && <UtangDetailSkeleton />}
            {detail.data && selected && (
              <>
                <div className="card mb-3 border border-base-300 bg-base-100">
                  <div className="flex flex-wrap items-start justify-between gap-3 p-4">
                    <div><h2 className="mb-1 text-lg font-bold">{selected.name}</h2>
                      {selected.nickname_address && <p className="text-sm text-base-content/70">{selected.nickname_address}</p>}
                      <p className="mt-1 text-sm text-base-content/70">Utang limit: {selected.credit_limit_centavos == null ? 'No limit' : pesos(selected.credit_limit_centavos)}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="sm:text-right"><div className="text-sm text-base-content/70">Still owes</div>
                        <strong className={`text-3xl tabular-nums${detail.data.data.customer.outstanding_centavos > 0 ? ' text-error' : ''}`}>{pesos(detail.data.data.customer.outstanding_centavos)}</strong></div>
                      {detail.data.data.customer.outstanding_centavos > 0 && (
                        <button className="btn btn-primary" onClick={() => openPayment(null, detail.data.data.customer.outstanding_centavos)}><HandCoins className="size-4" aria-hidden="true" />Record payment</button>
                      )}
                      {detail.data.data.customer.outstanding_centavos > 0 && (
                        <button className="btn btn-outline btn-primary" onClick={() => setReminding(true)}><MessageSquareText className="size-4" aria-hidden="true" />Send reminder</button>
                      )}
                      {auth?.isOwner && <button className="btn btn-outline" onClick={() => setEditing(true)} aria-label={`Edit ${selected.name}`}><Pencil className="size-4" aria-hidden="true" />Edit</button>}
                      {detail.data.data.customer.outstanding_centavos === 0 && (
                        <button className="btn btn-outline btn-error" onClick={() => { setRemoveError(null); setShowRemove(true); }}
                          aria-label={`Remove ${selected.name} from Utang list`}>
                          <Trash2 className="size-4" aria-hidden="true" />Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="card border border-base-300 bg-base-100">
                  <div className="border-b border-base-300 px-4 py-3"><strong>Unpaid sales</strong></div>
                  {unpaid.length === 0 && <Empty>This customer has no unpaid Utang.</Empty>}
                  {(unpaid.length > 0 || showPaid) && (
                    <div className="divide-y divide-base-300">
                      {[...unpaid, ...(showPaid ? paid : [])].map((sale) => (
                        <article key={sale.id} className="p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div><strong>{sale.txn_no}</strong><div className="text-sm text-base-content/70">{formatDateTime(sale.created_at)} · {sale.cashier?.full_name ?? 'Cashier'}</div></div>
                            <div className="text-right"><div className="text-sm text-base-content/70">Remaining</div>
                              <strong className={`tabular-nums ${sale.balance_centavos ? 'text-error' : 'text-success'}`}>{pesos(sale.balance_centavos)}</strong></div>
                          </div>
                          <ul className="my-3 grid gap-1 text-sm">
                            {sale.items.map((item, index) => <li key={`${item.product_id ?? item.product_name}-${index}`} className="flex justify-between gap-3">
                              <span>{item.qty} × {item.product_name}</span><span className="money">{pesos(item.line_total_centavos)}</span>
                            </li>)}
                          </ul>
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-base-200 pt-2 text-sm">
                            <span>Total {pesos(sale.total_centavos)} · Paid {pesos(sale.paid_centavos)}</span>
                            {sale.balance_centavos > 0 ? unpaid.length > 1 && <button className="btn btn-sm btn-outline btn-primary" onClick={() => openPayment(sale, sale.balance_centavos)}>Pay only this sale</button> : <span className="badge inventory-status-in">Paid</span>}
                          </div>
                          {sale.payments.length > 0 && <div className="mt-2 space-y-1">
                            {sale.payments.map((payment) => <div key={payment.id} className="flex justify-between text-sm text-base-content/70">
                              <span>Payment · {payment.payment_method === 'ewallet' ? 'GCash / Maya' : 'Cash'} · {formatDateTime(payment.created_at)}{payment.cashier?.full_name ? ` · ${payment.cashier.full_name}` : ''}</span>
                              <strong className="money">{pesos(payment.amount_centavos)}</strong>
                            </div>)}
                          </div>}
                        </article>
                      ))}
                    </div>
                  )}
                  {paid.length > 0 && <div className="border-t border-base-300 p-3 text-center">
                    <button type="button" className="btn btn-ghost" aria-expanded={showPaid} onClick={() => setShowPaid((shown) => !shown)}>{showPaid ? 'Hide paid sales' : `Show ${paid.length} paid ${paid.length === 1 ? 'sale' : 'sales'}`}</button></div>}
                </div>
              </>
            )}
          </section>
        </div>
      )}
      {reminding && selected && detail.data && <UtangReminder customer={selected} store={store} balance={detail.data.data.customer.outstanding_centavos} onClose={() => setReminding(false)} />}
      {showNew && <CustomerModal onClose={() => setShowNew(false)} onSaved={createCustomer} />}
      {editing && selected && <CustomerModal customer={selected} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); customers.reload(); }} />}
      {showRemove && selected && (
        <Modal title="Remove customer from Utang list" onClose={() => !removeBusy && setShowRemove(false)}
          footer={<><button className="btn btn-outline btn-secondary" onClick={() => setShowRemove(false)} disabled={removeBusy}>Cancel</button>
            <button className="btn btn-error" onClick={removePaidCustomer} disabled={removeBusy}>{removeBusy && <Spin />}Remove customer</button></>}>
          <p>Remove <strong>{selected.name}</strong> from the active Utang list? Their sales and payment history will be kept. You can add them again if they owe you in the future.</p>
          {removeError && <div role="alert" className="alert alert-error">{removeError}</div>}
        </Modal>
      )}
      {paying && (
        <Modal title={`Record payment · ${selected?.name ?? ''}`} onClose={() => !paymentBusy && !paymentUnknown && setPaying(null)}
          dismissible={!paymentUnknown}
          footer={<><button className="btn btn-outline btn-secondary" onClick={() => setPaying(null)} disabled={paymentBusy || paymentUnknown}>Cancel</button>
            <button className="btn btn-primary" form="credit-payment-form" disabled={paymentBusy}>{paymentBusy && <Spin />}{paymentUnknown ? 'Retry same payment' : 'Save payment'}</button></>}>
          <form id="credit-payment-form" onSubmit={recordPayment}>
            <p className="mb-3">{paying.sale ? <>Sale {paying.sale.txn_no} still has <strong>{pesos(paying.balance_centavos)}</strong> to pay.</>
              : <>They owe <strong>{pesos(paying.balance_centavos)}</strong> in all.{unpaid.length > 1 && ' The payment goes to the oldest sale first.'}</>}</p>
            {paymentError && <div role="alert" className="alert alert-error mb-3">{paymentError}</div>}
            {paymentUnknown && <div role="status" className="alert alert-warning mb-3">We are not sure if this payment was saved. Press “Retry same payment”. It will never be saved twice.</div>}
            <label className="label-text mb-1 block font-medium" htmlFor="hulog-amount">Payment amount (₱)</label>
            <input id="hulog-amount" className="input input-bordered w-full" inputMode="decimal" value={amount}
              disabled={paymentUnknown} onChange={(e) => { setAmount(e.target.value); paymentKey.current = crypto.randomUUID(); }} autoFocus />
            <label className="label-text mb-1 mt-3 block font-medium" htmlFor="hulog-method">Received via</label>
            <select id="hulog-method" className="select select-bordered w-full" value={paymentMethod}
              disabled={paymentUnknown} onChange={(e) => { setPaymentMethod(e.target.value); paymentKey.current = crypto.randomUUID(); }}>
              <option value="cash">Cash</option><option value="ewallet">GCash / Maya</option>
            </select>
            <button type="button" className="btn btn-sm btn-ghost mt-2" onClick={() => { setAmount(centavosToInput(paying.balance_centavos)); paymentKey.current = crypto.randomUUID(); }}>Pay full remaining balance</button>
          </form>
        </Modal>
      )}
    </>
  );
}
