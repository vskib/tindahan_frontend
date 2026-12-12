import { useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useFetch } from '../lib/hooks.js';
import { todayYmd } from '../lib/format.js';
import { parsePesos, pesos } from '../lib/money.js';
import CashDrawer from '../components/CashDrawer.jsx';
import Modal from '../components/Modal.jsx';
import { Empty, ErrorAlert, Spin } from '../components/Ui.jsx';
import { ExpensesSkeleton } from '../components/Skeletons.jsx';

function Expenses() {
  const today = todayYmd();
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const rangeError = !from || !to ? 'Select a start and end date.' : to < from ? 'The end date must be on or after the start date.' : null;
  const expenses = useFetch(() => (rangeError ? Promise.resolve(null) : api(`/api/expenses?from=${from}&to=${to}`)), [from, to, rangeError]);
  const [date, setDate] = useState(today);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  const rows = expenses.data?.data ?? [];
  const total = rows.reduce((sum, row) => sum + Number(row.amount_centavos), 0);
  // The drawer above subtracts today's expenses, so ask it to refresh.
  const changed = () => { expenses.reload(); window.dispatchEvent(new Event('cash-drawer-update')); };

  const add = async (event) => {
    event.preventDefault();
    const amount_centavos = parsePesos(amount);
    if (!date || !description.trim() || !amount_centavos) {
      setError('Enter the date, what it was for, and an amount such as 150 or 150.50.');
      return;
    }
    setSaving(true); setError(null);
    try {
      await api('/api/expenses', { method: 'POST', body: { expense_date: date, description: description.trim(), amount_centavos } });
      setDescription(''); setAmount('');
      changed();
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  };
  const remove = async () => {
    setDeleteBusy(true); setDeleteError(null);
    try {
      await api(`/api/expenses/${deleting.id}`, { method: 'DELETE' });
      setDeleting(null);
      changed();
    } catch (e) { setDeleteError(e.message); }
    finally { setDeleteBusy(false); }
  };

  return (
    <section className="card border border-base-300 bg-base-100" aria-labelledby="expenses-heading">
      <div className="border-b border-base-300 px-4 py-3">
        <h2 id="expenses-heading" className="font-semibold">Business expenses</h2>
        <p className="text-sm text-base-content/70">Rent, electricity, transport, and other costs. They are subtracted from profit and from the cash drawer. For stock you bought to sell, use “Cash in or out” above, or it will be counted as a cost twice.</p>
      </div>
      <form className="grid gap-3 p-4 md:grid-cols-[160px_minmax(0,1fr)_160px_auto]" onSubmit={add}>
        <label className="flex flex-col text-sm"><span className="mb-1 font-medium">Date</span><input type="date" className="input input-bordered w-full" value={date} max={today} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="flex flex-col text-sm"><span className="mb-1 font-medium">What was it for?</span><input className="input input-bordered w-full" placeholder="Electric bill" value={description} maxLength={120} onChange={(e) => setDescription(e.target.value)} /></label>
        <label className="flex flex-col text-sm"><span className="mb-1 font-medium">Amount (₱)</span><input inputMode="decimal" className="input input-bordered w-full" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        <button className="btn btn-primary md:self-end" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Add expense'}</button>
      </form>
      {error && <div role="alert" className="alert alert-error mx-4 mb-4">{error}</div>}
      <div className="flex flex-wrap items-end gap-3 border-t border-base-300 px-4 py-3">
        <label className="flex flex-col text-sm"><span className="mb-1 font-medium">Show from</span><input type="date" className="input input-bordered" value={from} max={today} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="flex flex-col text-sm"><span className="mb-1 font-medium">To</span><input type="date" className="input input-bordered" value={to} max={today} onChange={(e) => setTo(e.target.value)} /></label>
        <p className="ms-auto text-sm">Total <strong className="text-lg tabular-nums">{pesos(total)}</strong></p>
      </div>
      {rangeError && <div className="alert alert-warning mx-4 mb-4">{rangeError}</div>}
      <ErrorAlert error={expenses.error} onRetry={expenses.reload} />
      {expenses.loading && !expenses.data ? <ExpensesSkeleton /> : rows.length === 0 ? <Empty>No expenses recorded for these dates.</Empty> : (
        <ul className="divide-y divide-base-300 border-t border-base-300">{rows.map((row) => (
          <li key={row.id} className="flex items-center gap-3 px-4 py-2">
            <span className="min-w-0 flex-1"><span className="block">{row.description}</span><span className="block text-sm text-base-content/70">{row.expense_date}</span></span>
            <strong className="money">{pesos(row.amount_centavos)}</strong>
            <button type="button" className="btn btn-ghost btn-sm text-error" aria-label={`Delete ${row.description}`} onClick={() => { setDeleteError(null); setDeleting(row); }}>Delete</button>
          </li>
        ))}</ul>
      )}
      {deleting && (
        <Modal title="Delete expense?" onClose={() => !deleteBusy && setDeleting(null)}
          footer={<><button className="btn btn-outline btn-secondary" onClick={() => setDeleting(null)} disabled={deleteBusy}>Cancel</button>
            <button className="btn btn-error" onClick={remove} disabled={deleteBusy}>{deleteBusy && <Spin />}Delete expense</button></>}>
          <p>{deleting.description}, <strong className="tabular-nums">{pesos(deleting.amount_centavos)}</strong> on {deleting.expense_date}. Your profit and expected cash will be recalculated.</p>
          {deleteError && <div role="alert" className="alert alert-error mt-3">{deleteError}</div>}
        </Modal>
      )}
    </section>
  );
}

export default function Cash() {
  const { isOwner } = useAuth();
  return (
    <>
      <h1 className="page-title mb-4">{isOwner ? 'Cash and expenses' : 'Cash drawer'}</h1>
      <CashDrawer />
      {isOwner && <Expenses />}
    </>
  );
}
