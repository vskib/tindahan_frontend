import { useEffect, useRef, useState } from 'react';
import { Banknote, RefreshCw } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useFetch } from '../lib/hooks.js';
import { todayYmd } from '../lib/format.js';
import { centavosToInput, parsePesos, pesos } from '../lib/money.js';
import { ErrorAlert } from './Ui.jsx';
import { CashDrawerSkeleton } from './Skeletons.jsx';

export default function CashDrawer() {
  const auth = useAuth();
  const profile = auth?.profile;
  const today = todayYmd();
  const drawer = useFetch(() => api(`/api/cash-drawer?date=${today}`), [today, profile?.id]);
  const [openingText, setOpeningText] = useState('');
  const [countedText, setCountedText] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  // Unsaved keystrokes per field (0 = none), so background refreshes never overwrite what someone is typing.
  const edits = useRef({ opening_cash_centavos: 0, counted_cash_centavos: 0 });
  const data = drawer.data?.data;

  // Unsaved amounts belong to one day and one user; do not carry them over.
  useEffect(() => {
    edits.current = { opening_cash_centavos: 0, counted_cash_centavos: 0 };
  }, [today, profile?.id]);

  useEffect(() => {
    if (!data) return;
    if (!edits.current.opening_cash_centavos) setOpeningText(centavosToInput(data.opening_cash_centavos ?? 0));
    if (!edits.current.counted_cash_centavos) {
      setCountedText(data.counted_cash_centavos == null ? '' : centavosToInput(data.counted_cash_centavos));
    }
  }, [data]);

  useEffect(() => {
    const timer = window.setInterval(drawer.reload, 30_000);
    const refresh = () => drawer.reload();
    window.addEventListener('cash-drawer-update', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('cash-drawer-update', refresh);
    };
  }, [drawer.reload]);

  const save = async (event, field, value) => {
    event.preventDefault();
    const savedEdit = edits.current[field];
    setSaving(true);
    setSaveError(null);
    try {
      await api(`/api/cash-drawer?date=${today}`, {
        method: 'PUT',
        body: { [field]: value },
      });
      if (edits.current[field] === savedEdit) edits.current[field] = 0;   // unless typed in again while saving
      drawer.reload();
    } catch (error) {
      setSaveError(error.message);
    } finally {
      setSaving(false);
    }
  };

  const openingAmount = parsePesos(openingText);
  const countedAmount = countedText === '' ? null : parsePesos(countedText);
  const variance = countedAmount == null || !data ? null : countedAmount - Number(data.expected_cash_centavos ?? 0);
  const balanceLabel = variance == null ? null : variance === 0 ? 'Balanced' : variance > 0 ? 'Over' : 'Short';

  return (
    <section className="card mb-4 border border-base-300 bg-base-100 shadow-sm" aria-label="Cash drawer">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-300 px-4 py-3">
        <div className="flex items-center gap-2"><Banknote className="size-5 text-success" aria-hidden="true" /><div>
          <strong>Cash drawer today</strong>
          <div className="text-xs text-base-content/60">Shared by everyone in the store</div>
        </div></div>
        <button type="button" className="btn btn-ghost btn-sm" aria-label="Refresh cash drawer" onClick={drawer.reload} disabled={drawer.loading}>
          <RefreshCw className="size-4" aria-hidden="true" />
        </button>
      </div>
      {drawer.loading && !data ? <CashDrawerSkeleton /> : drawer.error ? <div className="p-4"><ErrorAlert error={drawer.error} onRetry={drawer.reload} /></div> : (
        <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <form className="flex flex-col gap-2" onSubmit={(event) => save(event, 'opening_cash_centavos', openingAmount)}>
            <label htmlFor="opening-cash" className="text-sm font-medium">Opening cash / panukli float (₱)</label>
            <div className="flex gap-2">
              <input id="opening-cash" className="input input-bordered min-w-0 flex-1 tabular-nums" inputMode="decimal" placeholder="500.00"
                value={openingText} onChange={(event) => { edits.current.opening_cash_centavos += 1; setOpeningText(event.target.value); }} />
              <button className="btn btn-primary" type="submit" disabled={saving || openingAmount == null}>Save</button>
            </div>
          </form>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg bg-slate-50 p-3">
              <span className="text-sm text-base-content/60">Expected cash in counter</span>
              <strong className="mt-1 block text-2xl tabular-nums text-slate-900">{pesos(data.expected_cash_centavos ?? 0)}</strong>
              <div className="mt-2 space-y-1 text-xs text-base-content/60">
                <div className="flex justify-between gap-2"><span>Opening cash</span><span className="tabular-nums">{pesos(data.opening_cash_centavos ?? 0)}</span></div>
                <div className="flex justify-between gap-2"><span>Cash sales</span><span className="tabular-nums">{pesos(data.cash_sales_centavos ?? 0)}</span></div>
                <div className="flex justify-between gap-2"><span>Utang payments in cash</span><span className="tabular-nums">{pesos(data.hulog_cash_centavos ?? 0)}</span></div>
                {data.cash_refunds_centavos > 0 && <div className="flex justify-between gap-2"><span>Refunds for voided sales</span><span className="tabular-nums">−{pesos(data.cash_refunds_centavos)}</span></div>}
                <div className="flex justify-between gap-2"><span>Recorded expenses</span><span className="tabular-nums">−{pesos(data.cash_expenses_centavos ?? 0)}</span></div>
              </div>
            </div>
            <form className="flex flex-col gap-2 rounded-lg border border-base-300 p-3" onSubmit={(event) => save(event, 'counted_cash_centavos', countedAmount)}>
              <label htmlFor="counted-cash" className="text-sm font-medium">End-of-day cash count · Sarado ng Kaha</label>
              <div className="flex gap-2">
                <input id="counted-cash" className="input input-bordered min-w-0 flex-1 tabular-nums" inputMode="decimal" placeholder="Actual cash counted"
                  value={countedText} onChange={(event) => { edits.current.counted_cash_centavos += 1; setCountedText(event.target.value); }} />
                <button className="btn btn-outline btn-primary" type="submit" disabled={saving || countedAmount == null}>Save</button>
              </div>
              {balanceLabel && <strong className={`text-sm tabular-nums ${variance === 0 ? 'text-success' : variance > 0 ? 'text-primary' : 'text-error'}`}>
                {balanceLabel}{variance !== 0 && <> · <span className="tabular-nums">{pesos(Math.abs(variance))}</span></>}
              </strong>}
            </form>
          </div>
          <div className="text-xs text-base-content/60 lg:col-span-2">
            GCash / Maya sales <span className="tabular-nums">{pesos(data.ewallet_sales_centavos ?? 0)}</span> and unpaid Utang <span className="tabular-nums">{pesos(data.utang_charged_centavos ?? 0)}</span> are tracked separately. Recorded business expenses are deducted as cash payouts.
          </div>
        </div>
      )}
      {saveError && <div role="alert" className="alert alert-error mx-4 mb-4">{saveError}</div>}
    </section>
  );
}
