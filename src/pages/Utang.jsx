import { useRef, useState } from 'react';
import { Plus, WalletCards } from 'lucide-react';
import { api } from '../lib/api.js';
import { isAmbiguous } from '../lib/checkout.js';
import { useFetch } from '../lib/hooks.js';
import { formatDateTime } from '../lib/format.js';
import { centavosToInput, parsePesos, pesos } from '../lib/money.js';
import Modal from '../components/Modal.jsx';
import { Empty, ErrorAlert, Loading, Spin } from '../components/Ui.jsx';

function NewCustomerModal({ onClose, onSaved }) {
  const [name, setName] = useState('');
  const [nickname, setNickname] = useState('');
  const [limit, setLimit] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const save = async (event) => {
    event.preventDefault();
    const credit_limit_centavos = limit.trim() ? parsePesos(limit) : null;
    if (!name.trim() || (limit.trim() && credit_limit_centavos === null)) {
      setError('Ilagay ang pangalan ng suki at tamang opsyonal na limitasyon ng utang.');
      return;
    }
    setBusy(true); setError(null);
    try {
      const { data } = await api('/api/customers', {
        method: 'POST',
        body: { name: name.trim(), nickname_address: nickname.trim(), credit_limit_centavos },
      });
      onSaved(data);
    } catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <Modal title="Magdagdag ng suki sa Lista" onClose={onClose}
      footer={<><button className="btn btn-outline btn-secondary" onClick={onClose} disabled={busy}>Kanselahin</button>
        <button className="btn btn-primary" form="new-customer-form" disabled={busy}>{busy && <Spin />}I-save ang suki</button></>}>
      <form id="new-customer-form" onSubmit={save}>
        {error && <div role="alert" className="alert alert-error mb-3">{error}</div>}
        <label className="label-text mb-1 block font-medium" htmlFor="utang-customer-name">Pangalan</label>
        <input id="utang-customer-name" className="input input-bordered mb-3 w-full" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} />
        <label className="label-text mb-1 block font-medium" htmlFor="utang-customer-nickname">Palayaw / tirahan</label>
        <input id="utang-customer-nickname" className="input input-bordered mb-3 w-full" value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={160} />
        <label className="label-text mb-1 block font-medium" htmlFor="utang-credit-limit">Opsyonal na limitasyon ng utang (₱)</label>
        <input id="utang-credit-limit" className="input input-bordered w-full" inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="Walang limitasyon" />
      </form>
    </Modal>
  );
}

export default function Utang() {
  const customers = useFetch(() => api('/api/customers'), []);
  const [selectedId, setSelectedId] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [paying, setPaying] = useState(null);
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
    customers.reload();
  };
  const openPayment = (sale) => {
    setPaying(sale);
    setAmount(centavosToInput(sale.balance_centavos));
    setPaymentMethod('cash');
    setPaymentError(null);
    setPaymentUnknown(false);
    paymentKey.current = crypto.randomUUID();
  };
  const recordPayment = async (event) => {
    event.preventDefault();
    const amount_centavos = parsePesos(amount);
    if (!selected || !paying || amount_centavos === null || amount_centavos < 1) {
      setPaymentError('Ilagay ang tamang halaga ng hulog.');
      return;
    }
    setPaymentBusy(true); setPaymentError(null);
    try {
      await api(`/api/customers/${selected.id}/payments`, {
        method: 'POST',
        body: { sale_id: paying.id, amount_centavos, payment_method: paymentMethod, idempotency_key: paymentKey.current },
      });
      setPaying(null);
      detail.reload();
      customers.reload();
    } catch (e) { setPaymentError(e.message); setPaymentUnknown(isAmbiguous(e)); }
    finally { setPaymentBusy(false); }
  };
  const sales = detail.data?.data.sales ?? [];
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div><div className="mb-1 text-xs font-bold tracking-widest text-base-content/50">UTANG NG SUKI</div>
          <h1 className="mb-1 text-2xl font-bold">Utang / Lista</h1>
          <p className="mb-0 text-sm text-base-content/60">Subaybayan ang utang ng mga suki at itala ang bawat hulog.</p></div>
        <button className="btn btn-primary" onClick={() => setShowNew(true)}><Plus className="size-4" aria-hidden="true" />Magdagdag ng suki</button>
      </div>
      <ErrorAlert error={customers.error} onRetry={customers.reload} />
      {customers.loading && !customers.data && <Loading variant="table" />}
      {customers.data && customers.data.data.length === 0 && (
        <div className="card border border-base-300 bg-base-100 p-6 text-center">
          <WalletCards className="mx-auto mb-2 size-8 text-primary" aria-hidden="true" />
          <strong>Wala ka pang suki sa Lista</strong>
          <p className="mt-1 text-sm text-base-content/60">Magdagdag muna ng suki bago magbenta nang pautang.</p>
          <button className="btn btn-primary mx-auto mt-2" onClick={() => setShowNew(true)}>Magdagdag ng unang suki</button>
        </div>
      )}
      {customers.data?.data.length > 0 && (
        <div className="grid grid-cols-12 gap-4">
          <aside className="col-span-12 lg:col-span-4">
            <div className="card border border-base-300 bg-base-100">
              <div className="border-b border-base-300 px-4 py-3"><strong>Mga suki</strong></div>
              <div className="divide-y divide-base-300">
                {customers.data.data.map((customer) => (
                  <button key={customer.id} className={`w-full px-4 py-3 text-left transition hover:bg-base-200 ${selected?.id === customer.id ? 'bg-primary/5' : ''}`}
                    onClick={() => setSelectedId(customer.id)}>
                    <span className="flex items-center justify-between gap-2"><strong className="truncate">{customer.name}</strong>
                      <span className="font-semibold tabular-nums">{pesos(customer.outstanding_centavos)}</span></span>
                    <span className="block truncate text-xs text-base-content/60">{customer.nickname_address || 'Walang palayaw o tirahan'}</span>
                  </button>
                ))}
              </div>
            </div>
          </aside>
          <section className="col-span-12 min-w-0 lg:col-span-8" aria-label="Kasaysayan ng utang ng suki">
            {detail.error && <ErrorAlert error={detail.error} onRetry={detail.reload} />}
            {detail.loading && !detail.data && <Loading variant="detail" />}
            {detail.data && selected && (
              <>
                <div className="card mb-3 border border-base-300 bg-base-100">
                  <div className="flex flex-wrap items-start justify-between gap-3 p-4">
                    <div><h2 className="mb-1 text-lg font-bold">{selected.name}</h2>
                      <p className="mb-0 text-sm text-base-content/60">{selected.nickname_address || 'Walang palayaw o tirahan'}</p>
                      <p className="mb-0 mt-1 text-xs text-base-content/60">Limitasyon ng utang: {selected.credit_limit_centavos == null ? 'Walang limitasyon' : pesos(selected.credit_limit_centavos)}</p>
                    </div>
                    <div className="text-right"><div className="text-xs text-base-content/60">Natitirang utang</div>
                      <strong className="text-2xl tabular-nums">{pesos(detail.data.data.customer.outstanding_centavos)}</strong></div>
                  </div>
                </div>
                <div className="card border border-base-300 bg-base-100">
                  <div className="border-b border-base-300 px-4 py-3"><strong>Mga hindi pa bayad na benta at kasaysayan ng hulog</strong></div>
                  {sales.length === 0 ? <Empty>Wala pang pautang ang suking ito.</Empty> : (
                    <div className="divide-y divide-base-300">
                      {sales.map((sale) => (
                        <article key={sale.id} className="p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div><strong>{sale.txn_no}</strong><div className="text-xs text-base-content/60">{formatDateTime(sale.created_at)} · {sale.cashier?.full_name ?? 'Taga-benta'}</div></div>
                            <div className="text-right"><div className="text-xs text-base-content/60">Natitira</div>
                              <strong className={`tabular-nums ${sale.balance_centavos ? 'text-warning' : 'text-success'}`}>{pesos(sale.balance_centavos)}</strong></div>
                          </div>
                          <ul className="my-3 grid gap-1 text-sm">
                            {sale.items.map((item, index) => <li key={`${item.product_id ?? item.product_name}-${index}`} className="flex justify-between gap-3">
                              <span>{item.qty} × {item.product_name}</span><span className="money">{pesos(item.line_total_centavos)}</span>
                            </li>)}
                          </ul>
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-base-200 pt-2 text-sm">
                            <span>Kabuuan {pesos(sale.total_centavos)} · Bayad na {pesos(sale.paid_centavos)}</span>
                            {sale.balance_centavos > 0 && <button className="btn btn-sm btn-outline btn-primary" onClick={() => openPayment(sale)}>Magtala ng hulog</button>}
                          </div>
                          {sale.payments.length > 0 && <div className="mt-2 space-y-1">
                            {sale.payments.map((payment) => <div key={payment.id} className="flex justify-between text-xs text-base-content/60">
                              <span>Hulog · {payment.payment_method === 'ewallet' ? 'GCash / Maya' : 'Cash'} · {formatDateTime(payment.created_at)}{payment.cashier?.full_name ? ` · ${payment.cashier.full_name}` : ''}</span>
                              <strong className="money">{pesos(payment.amount_centavos)}</strong>
                            </div>)}
                          </div>}
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}
      {showNew && <NewCustomerModal onClose={() => setShowNew(false)} onSaved={createCustomer} />}
      {paying && (
        <Modal title={`Magtala ng hulog · ${selected?.name ?? ''}`} onClose={() => !paymentBusy && !paymentUnknown && setPaying(null)}
          dismissible={!paymentUnknown}
          footer={<><button className="btn btn-outline btn-secondary" onClick={() => setPaying(null)} disabled={paymentBusy || paymentUnknown}>Kanselahin</button>
            <button className="btn btn-primary" form="credit-payment-form" disabled={paymentBusy}>{paymentBusy && <Spin />}{paymentUnknown ? 'Ulitin ang parehong bayad' : 'I-save ang bayad'}</button></>}>
          <form id="credit-payment-form" onSubmit={recordPayment}>
            <p className="text-sm text-base-content/60">Benta {paying.txn_no} · Natitirang utang {pesos(paying.balance_centavos)}</p>
            {paymentError && <div role="alert" className="alert alert-error mb-3">{paymentError}</div>}
            {paymentUnknown && <div role="status" className="alert alert-warning mb-3">Hindi makumpirma ang hulog na ito. Ulitin ang parehong bayad; maiiwasan ng request key ang dobleng pagtatala.</div>}
            <label className="label-text mb-1 block font-medium" htmlFor="hulog-amount">Halaga ng hulog (₱)</label>
            <input id="hulog-amount" className="input input-bordered w-full" inputMode="decimal" value={amount}
              disabled={paymentUnknown} onChange={(e) => { setAmount(e.target.value); paymentKey.current = crypto.randomUUID(); }} autoFocus />
            <label className="label-text mb-1 mt-3 block font-medium" htmlFor="hulog-method">Natanggap sa pamamagitan ng</label>
            <select id="hulog-method" className="select select-bordered w-full" value={paymentMethod}
              disabled={paymentUnknown} onChange={(e) => { setPaymentMethod(e.target.value); paymentKey.current = crypto.randomUUID(); }}>
              <option value="cash">Cash</option><option value="ewallet">GCash / Maya</option>
            </select>
            <button type="button" className="btn btn-sm btn-ghost mt-2" onClick={() => { setAmount(centavosToInput(paying.balance_centavos)); paymentKey.current = crypto.randomUUID(); }}>Bayaran ang buong natitirang utang</button>
          </form>
        </Modal>
      )}
    </>
  );
}
