import { useState } from 'react';
import { Printer } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useFetch } from '../lib/hooks.js';
import { addDays, formatDateTime, todayYmd } from '../lib/format.js';
import { parsePesos, pesos } from '../lib/money.js';
import Modal from '../components/Modal.jsx';
import Pagination from '../components/Pagination.jsx';
import Receipt from '../components/Receipt.jsx';
import { Empty, ErrorAlert, Loading } from '../components/Ui.jsx';

const weekStart = (ymd) => {
  const weekday = new Date(`${ymd}T00:00:00Z`).getUTCDay();
  return addDays(ymd, -((weekday + 6) % 7));
};

function SaleDetail({ id, onClose }) {
  const d = useFetch(() => api(`/api/sales/${id}`), [id]);
  const sale = d.data?.data;
  const receipt = sale ? { ...sale, cashier_name: sale.cashier?.full_name, customer_name: sale.customer?.name } : null;
  return (
    <Modal title="Detalye ng benta" onClose={onClose}
      footer={<><button className="btn btn-outline btn-secondary" onClick={() => window.print()} disabled={!receipt}><Printer className="size-4" aria-hidden="true" />I-print ang kopya</button>
        <button className="btn btn-primary" onClick={onClose}>Isara</button></>}>
      {d.loading && !receipt && <Loading variant="detail" />}
      <ErrorAlert error={d.error} onRetry={d.reload} />
      {receipt && (
        <div className="space-y-4">
          <section aria-label="Buod ng transaksyon" className="grid gap-2 rounded-lg border border-base-300 p-3 text-sm sm:grid-cols-3">
            <div><span className="block text-base-content/60">Transaksyon</span><strong>{sale.txn_no}</strong></div>
            <div><span className="block text-base-content/60">Petsa at oras</span><strong>{formatDateTime(sale.created_at)}</strong></div>
            <div><span className="block text-base-content/60">Taga-benta</span><strong>{sale.cashier?.full_name ?? '—'}</strong></div>
          </section>
          <section aria-label="Mga naibentang item">
            <h3 className="mb-2 font-semibold">Mga naibentang item</h3>
            <div className="overflow-x-auto rounded-lg border border-base-300">
              <table className="table table-sm">
                <thead><tr><th>Produkto</th><th className="text-right">Dami</th><th className="text-right">Presyo kada isa</th><th className="text-right">Halaga</th></tr></thead>
                <tbody>{sale.items.map((item) => (
                  <tr key={item.product_id}>
                    <td>{item.product_name}</td>
                    <td className="money">{item.qty}{item.sale_unit === 'pack'
                      ? ` pakete (${item.units_per_sale} piraso bawat isa)`
                      : ' bawat isa'}</td>
                    <td className="money">{pesos(item.unit_price_centavos)}</td>
                    <td className="money font-semibold">{pesos(item.line_total_centavos)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </section>
          <section aria-label="Preview ng resibo" className="rounded-lg border border-base-300 bg-base-200/50 p-4">
            <Receipt receipt={receipt} copy />
          </section>
        </div>
      )}
    </Modal>
  );
}

export default function Sales() {
  const { isOwner } = useAuth();
  const today = todayYmd();
  const [from, setFrom] = useState(() => weekStart(today));
  const [to, setTo] = useState(today);
  const [period, setPeriod] = useState('week');
  const [reportRequested, setReportRequested] = useState(false);
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState(null);
  const [expenseDate, setExpenseDate] = useState(today);
  const [expenseDescription, setExpenseDescription] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseSaving, setExpenseSaving] = useState(false);
  const [expenseError, setExpenseError] = useState(null);
  const pageSize = 20;
  const rangeError = !from || !to ? 'Pumili ng petsa ng simula at wakas.' : to < from ? 'Mas maaga ang petsa ng wakas kaysa sa petsa ng simula.' : null;

  const list = useFetch(() => (rangeError ? Promise.resolve(null) : api(`/api/sales?from=${from}&to=${to}&page=${page}&pageSize=${pageSize}`)), [from, to, page, rangeError]);
  const days = useFetch(() => (!isOwner || rangeError ? Promise.resolve(null) : api(`/api/reports/daily-sales?from=${from}&to=${to}`)), [from, to, isOwner, rangeError]);
  const report = useFetch(() => (!reportRequested || rangeError ? Promise.resolve(null) : api(`/api/reports/period-sales?from=${from}&to=${to}&period=${period}`)), [from, to, period, rangeError, reportRequested]);
  const expenses = useFetch(() => (!isOwner || rangeError ? Promise.resolve(null) : api(`/api/expenses?from=${from}&to=${to}`)), [from, to, isOwner, rangeError]);

  const setRange = (a, b) => { setFrom(a); setTo(b); setPage(1); };
  const setCurrentWeek = () => setRange(weekStart(today), today);
  const setCurrentMonth = () => setRange(`${today.slice(0, 7)}-01`, today);
  const addExpense = async (event) => {
    event.preventDefault();
    setExpenseError(null);
    const amount_centavos = parsePesos(expenseAmount);
    if (!expenseDate || !expenseDescription.trim() || amount_centavos == null) {
      setExpenseError('Ilagay ang petsa, paglalarawan, at tamang halaga ng gastos.');
      return;
    }
    setExpenseSaving(true);
    try {
      await api('/api/expenses', {
        method: 'POST',
        body: { expense_date: expenseDate, description: expenseDescription.trim(), amount_centavos },
      });
      setExpenseDescription('');
      setExpenseAmount('');
      expenses.reload();
      report.reload();
    } catch (error) {
      setExpenseError(error.message);
    } finally {
      setExpenseSaving(false);
    }
  };
  const deleteExpense = async (id) => {
    setExpenseError(null);
    try {
      await api(`/api/expenses/${id}`, { method: 'DELETE' });
      expenses.reload();
      report.reload();
    } catch (error) {
      setExpenseError(error.message);
    }
  };
  const generateReport = () => {
    if (reportRequested) report.reload();
    else setReportRequested(true);
  };
  const rows = list.data?.data ?? [];
  const dayRows = days.data?.data ?? [];
  const reportRows = report.data?.data ?? [];
  const inventory = report.data?.inventory ?? null;
  const expenseRows = expenses.data?.data ?? [];
  const estimatedProfitComplete = isOwner && reportRows.length > 0 && reportRows.every((row) =>
    row.profit_complete === true && row.estimated_gross_profit_centavos != null);
  const estimatedProfitTotal = estimatedProfitComplete
    ? reportRows.reduce((sum, row) => sum + Number(row.estimated_gross_profit_centavos), 0)
    : null;
  const downloadReport = () => {
    const escape = (value) => {
      let text = String(value);
      // Quoting alone does not stop spreadsheet programs from evaluating formulas.
      if (typeof value === 'string' && /^[\u0000-\u0020]*[=+\-@]/.test(text)) text = `'${text}`;
      return `"${text.replaceAll('"', '""')}"`;
    };
    const csvRows = [
      ['Bahagi', 'Panahon / Produkto', 'Mga transaksyon', 'Mga naibenta', 'Kabuuang benta (PHP)', ...(isOwner ? ['Tinatayang kabuuang tubo (batay sa kasalukuyang puhunan; PHP)', 'Mga gastos sa negosyo (PHP)', 'Netong tubo (PHP)'] : []), 'Karaniwang benta (PHP)', 'Panimulang imbentaryo (piraso)', 'Panghuling imbentaryo (piraso)', 'Pagbabago sa imbentaryo (piraso)', 'Kasalukuyang imbentaryo (piraso)', 'Katayuan ng produkto'],
      ...reportRows.map((r) => {
        const total = Number(r.total_centavos) / 100;
        const average = Number(r.txn_count || 0) > 0 ? total / Number(r.txn_count) : 0;
        const row = [
          'Benta',
          period === 'week' ? `Linggo ng ${r.period_start}` : r.period_start.slice(0, 7),
          r.txn_count,
          r.qty_sold ?? 0,
          total.toFixed(2),
        ];
        if (isOwner) row.push(
          r.profit_complete ? (Number(r.estimated_gross_profit_centavos) / 100).toFixed(2) : 'KULANG ANG DATOS NG PUHUNAN',
          (Number(r.expense_total_centavos || 0) / 100).toFixed(2),
          r.profit_complete ? (Number(r.net_profit_centavos) / 100).toFixed(2) : 'KULANG ANG DATOS NG PUHUNAN',
        );
        row.push(average.toFixed(2), '', '', '', '', '');
        return row;
      }),
    ];
    if (inventory) {
      csvRows.push(
        [],
        ['Imbentaryo', `Kabuuan sa simula ng ${inventory.starting_date}`, '', '', '', '', '', inventory.starting_units],
        ['Imbentaryo', `Kabuuan sa katapusan ng ${inventory.ending_date}`, '', '', '', '', '', '', inventory.ending_units],
        ['Imbentaryo', 'Kasalukuyang kabuuang piraso', '', '', '', '', '', '', '', '', inventory.current_units],
        ...inventory.products.map((product) => [
          'Imbentaryo',
          product.name,
          '',
          '',
          '',
          '',
          '',
          product.starting_qty,
          product.ending_qty,
          product.ending_qty - product.starting_qty,
          product.current_qty,
          product.is_active ? 'Aktibo' : 'Naka-archive',
        ]),
      );
    }
    const csv = csvRows.map((row) => row.map(escape).join(',')).join('\r\n');
    const url = window.URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${period === 'week' ? 'lingguhang' : 'buwanang'}-benta-${from}-hanggang-${to}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => window.URL.revokeObjectURL(url), 0);
  };
  const grand = dayRows.reduce((s, r) => s + Number(r.total_centavos), 0);
  const grandCount = dayRows.reduce((s, r) => s + Number(r.txn_count), 0);
  const reportTotals = reportRows.reduce((s, r) => ({
    txn_count: s.txn_count + Number(r.txn_count || 0),
    total_centavos: s.total_centavos + Number(r.total_centavos || 0),
    qty_sold: s.qty_sold + Number(r.qty_sold || 0),
    expense_total_centavos: s.expense_total_centavos + Number(r.expense_total_centavos || 0),
  }), { txn_count: 0, total_centavos: 0, qty_sold: 0, expense_total_centavos: 0 });
  const averageSale = reportTotals.txn_count > 0 ? reportTotals.total_centavos / reportTotals.txn_count : 0;
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Kasaysayan ng benta</h1>
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <div className="flex flex-col"><label className="mb-1 text-sm font-medium" htmlFor="from">Mula</label><input id="from" type="date" className="input input-bordered" value={from} max={today} onChange={(e) => setRange(e.target.value, to)} /></div>
        <div className="flex flex-col"><label className="mb-1 text-sm font-medium" htmlFor="to">Hanggang</label><input id="to" type="date" className="input input-bordered" value={to} max={today} onChange={(e) => setRange(from, e.target.value)} /></div>
        <div className="flex flex-wrap gap-1">
          <button className="btn btn-outline btn-secondary" onClick={() => setRange(today, today)}>Ngayong araw</button>
          <button className="btn btn-outline btn-secondary" onClick={() => setRange(addDays(today, -1), addDays(today, -1))}>Kahapon</button>
          <button className="btn btn-outline btn-secondary" onClick={() => setRange(addDays(today, -6), today)}>Nakaraang 7 araw</button>
          <button className="btn btn-outline btn-secondary" onClick={setCurrentWeek}>Ngayong linggo</button>
          <button className="btn btn-outline btn-secondary" onClick={setCurrentMonth}>Ngayong buwan</button>
        </div>
      </div>
      {rangeError && <div className="alert alert-warning">{rangeError}</div>}
      <ErrorAlert error={list.error ?? days.error ?? report.error ?? expenses.error ?? expenseError} onRetry={() => { list.reload(); days.reload(); report.reload(); expenses.reload(); }} />

      {isOwner && (
        <div className="card mb-3 border border-base-300 bg-base-100 shadow-sm">
          <div className="border-b border-base-300 px-4 py-3">
            <strong>Mga gastos sa negosyo</strong>
            <div className="mt-1 text-sm text-base-content/60">Itala ang mga biniling gamit, bayarin sa kuryente o tubig, upa, at iba pang gastos. Ibabawas ang mga ito sa tubo.</div>
          </div>
          <form className="grid gap-3 p-4 md:grid-cols-[150px_minmax(0,1fr)_180px_auto]" onSubmit={addExpense}>
            <label className="flex flex-col text-sm"><span className="mb-1 font-medium">Petsa</span><input type="date" className="input input-bordered" value={expenseDate} max={today} onChange={(e) => setExpenseDate(e.target.value)} /></label>
            <label className="flex flex-col text-sm"><span className="mb-1 font-medium">Paglalarawan</span><input className="input input-bordered" placeholder="hal. Calculator" value={expenseDescription} maxLength={120} onChange={(e) => setExpenseDescription(e.target.value)} /></label>
            <label className="flex flex-col text-sm"><span className="mb-1 font-medium">Halaga (₱)</span><input inputMode="decimal" className="input input-bordered" placeholder="0.00" value={expenseAmount} onChange={(e) => setExpenseAmount(e.target.value)} /></label>
            <button className="btn btn-primary md:self-end" type="submit" disabled={expenseSaving}>{expenseSaving ? 'Sine-save…' : 'Idagdag ang gastos'}</button>
          </form>
          {expenses.loading && !expenses.data ? <Loading variant="table" /> : expenseRows.length === 0 ? <Empty>Walang gastos sa negosyong naitala sa panahong ito.</Empty> : (
            <div className="overflow-x-auto"><table className="table table-xs mb-0">
              <thead><tr><th>Petsa</th><th>Paglalarawan</th><th className="text-right">Halaga</th><th /></tr></thead>
              <tbody>{expenseRows.map((expense) => (
                <tr key={expense.id}><td>{expense.expense_date}</td><td>{expense.description}</td><td className="money font-semibold">{pesos(expense.amount_centavos)}</td><td className="text-right"><button type="button" className="btn btn-ghost btn-xs text-error" onClick={() => deleteExpense(expense.id)}>Burahin</button></td></tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      )}

      <div className="card mb-3 border border-base-300 bg-base-100 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-300 px-4 py-3">
          <strong>{period === 'week' ? 'Ulat ng lingguhang benta' : 'Ulat ng buwanang benta'}</strong>
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="report-period">Panahon ng ulat</label>
            <select id="report-period" className="select select-bordered select-sm w-auto" value={period} onChange={(e) => setPeriod(e.target.value)}>
              <option value="week">Lingguhan</option>
              <option value="month">Buwanan</option>
            </select>
            <button className="btn btn-sm btn-primary" onClick={generateReport} disabled={Boolean(rangeError) || report.loading}>Gumawa ng buod ng benta</button>
            <button className="btn btn-sm btn-outline btn-primary" onClick={downloadReport} disabled={!reportRequested || report.loading || Boolean(report.error) || (!reportRows.length && !inventory)}>I-download ang CSV</button>
          </div>
        </div>
        {report.loading && reportRequested ? <Loading variant="table" /> : report.error ? null : !reportRequested ? <Empty>Pumili ng lingguhan o buwanan, saka gumawa ng buod ng benta.</Empty> : reportRows.length === 0 ? <Empty>Walang benta sa panahong ito.</Empty> : (
          <div className="overflow-x-auto"><table className="table table-xs mb-0">
            <thead><tr><th>{period === 'week' ? 'Linggong nagsisimula (Lunes)' : 'Buwan'}</th><th className="text-right">Transaksyon</th><th className="text-right">Naibentang piraso</th><th className="text-right">Kabuuang benta</th>{isOwner && <><th className="text-right">Tinatayang tubo</th><th className="text-right">Gastos</th><th className="text-right">Netong tubo</th></>}<th className="text-right">Karaniwang benta</th></tr></thead>
            <tbody>{reportRows.map((r) => {
              const total = Number(r.total_centavos);
              const average = Number(r.txn_count || 0) > 0 ? total / Number(r.txn_count) : 0;
              return (
                <tr key={r.period_start}>
                  <td>{period === 'week' ? r.period_start : r.period_start.slice(0, 7)}</td>
                  <td className="money">{r.txn_count}</td>
                  <td className="money">{r.qty_sold ?? 0}</td>
                  <td className="money font-semibold">{pesos(total)}</td>
                  {isOwner && <td className="money font-semibold">{r.profit_complete ? pesos(r.estimated_gross_profit_centavos) : 'Kulang ang datos ng puhunan'}</td>}
                  {isOwner && <td className="money">{pesos(r.expense_total_centavos || 0)}</td>}
                  {isOwner && <td className={`money font-semibold ${r.profit_complete && r.net_profit_centavos < 0 ? 'text-error' : r.profit_complete ? 'text-success' : ''}`}>{r.profit_complete ? pesos(r.net_profit_centavos) : 'Kulang ang datos ng puhunan'}</td>}
                  <td className="money">{pesos(average)}</td>
                </tr>
              );
            })}</tbody>
          </table>
          <div className="px-4 py-3 text-sm text-base-content/60">
            {reportTotals.txn_count} transaksyon · {reportTotals.qty_sold} pirasong naibenta · Kabuuan {pesos(reportTotals.total_centavos)}{isOwner && <> · Tinatayang tubo {estimatedProfitComplete ? pesos(estimatedProfitTotal) : 'kulang ang datos ng puhunan'} · Gastos {pesos(reportTotals.expense_total_centavos)} · Netong tubo {estimatedProfitComplete ? pesos(estimatedProfitTotal - reportTotals.expense_total_centavos) : 'kulang ang datos ng puhunan'}</>} · Karaniwan {pesos(averageSale)}
          </div>
          {isOwner && <p className="px-4 pb-3 text-sm text-base-content/60">Tantiya ang kabuuang tubo batay sa kasalukuyang puhunan ng mga produkto. Ang netong tubo ay tinatayang tubo bawas ang mga naitalang gastos sa negosyo. Maaaring kulang ang datos kapag nagbago ang puhunan o hindi ito alam.</p>}
          </div>
        )}
        {!isOwner && <div className="border-t border-base-300 px-4 py-3 text-sm text-base-content/60">Mga benta mo lang ang kasama sa ulat na ito.</div>}
      </div>

      {isOwner && reportRequested && !report.loading && !report.error && inventory && (
        <div className="card mb-3 border border-base-300 bg-base-100 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-300 px-4 py-3">
            <strong>Buod ng imbentaryo</strong>
            <span className="badge badge-primary">{inventory.current_units} piraso sa kasalukuyang imbentaryo</span>
          </div>
          <div className="card-body pb-0">
            <p className="text-sm text-base-content/60">Ang panimulang imbentaryo ay stock sa simula ng {inventory.starting_date}. Ang panghuling imbentaryo ay stock sa katapusan ng {inventory.ending_date}. Ang kasalukuyang imbentaryo ay stock noong ginawa ang ulat.</p>
            <div className="grid grid-cols-12 gap-2 mb-3">
              <div className="col-span-6 md:col-span-4"><div className="border border-base-300 rounded-md p-3 h-full"><div className="text-sm text-base-content/60">Panimulang imbentaryo · {inventory.starting_date}</div><strong className="text-xl">{inventory.starting_units} piraso</strong></div></div>
              <div className="col-span-6 md:col-span-4"><div className="border border-base-300 rounded-md p-3 h-full"><div className="text-sm text-base-content/60">Panghuling imbentaryo · {inventory.ending_date}</div><strong className="text-xl">{inventory.ending_units} piraso</strong></div></div>
              <div className="col-span-6 md:col-span-4"><div className="border border-base-300 rounded-md p-3 h-full"><div className="text-sm text-base-content/60">Kabuuang piraso sa kasalukuyang imbentaryo</div><strong className="text-xl">{inventory.current_units} piraso</strong></div></div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="table table-xs mb-0">
              <thead><tr><th>Produkto</th><th>Katayuan</th><th className="text-right">Panimulang stock</th><th className="text-right">Panghuling stock</th><th className="text-right">Pagbabago</th><th className="text-right">Kasalukuyang stock</th></tr></thead>
              <tbody>{inventory.products.map((product) => {
                const change = product.ending_qty - product.starting_qty;
                return (
                  <tr key={product.id}>
                    <td>{product.name}</td>
                    <td>{product.is_active ? 'Aktibo' : 'Naka-archive'}</td>
                    <td className="money">{product.starting_qty}</td>
                    <td className="money">{product.ending_qty}</td>
                    <td className={`money ${change < 0 ? 'text-error' : change > 0 ? 'text-success' : ''}`}>{change > 0 ? '+' : ''}{change}</td>
                    <td className="money font-semibold">{product.current_qty}</td>
                  </tr>
                );
              })}</tbody>
            </table>
            {inventory.products.length === 0 && <div className="p-3"><Empty>Walang produkto sa imbentaryo.</Empty></div>}
          </div>
        </div>
      )}

      {isOwner && dayRows.length > 0 && (
        <div className="card mb-3 border border-base-300 bg-base-100 shadow-sm">
          <div className="flex items-center justify-between border-b border-base-300 px-4 py-3"><strong>Benta bawat araw</strong><span>{grandCount} benta · <strong>{pesos(grand)}</strong></span></div>
          <table className="table table-xs mb-0"><thead><tr><th>Araw</th><th className="text-right">Transaksyon</th><th className="text-right">Kabuuang benta</th></tr></thead>
            <tbody>{dayRows.map((r) => <tr key={r.day}><td>{r.day}</td><td className="money">{r.txn_count}</td><td className="money">{pesos(Number(r.total_centavos))}</td></tr>)}</tbody></table>
        </div>
      )}

      <div className="card border border-base-300 bg-base-100 shadow-sm">
        <div className="overflow-x-auto">
          <table className="table mb-0">
            <thead><tr><th>Blg. ng transaksyon</th><th>Petsa at oras</th><th>Taga-benta</th><th className="text-right">Kabuuan</th><th className="text-right">Cash</th><th className="text-right">Sukli</th><th /></tr></thead>
            <tbody>{rows.map((s) => (
              <tr key={s.id}><td className="whitespace-nowrap">{s.txn_no}</td><td className="whitespace-nowrap">{formatDateTime(s.created_at)}</td><td>{s.cashier?.full_name}</td>
                <td className="money font-semibold">{pesos(s.total_centavos)}</td><td className="money">{pesos(s.cash_received_centavos)}</td><td className="money">{pesos(s.change_centavos)}</td>
                <td className="text-right"><button className="btn btn-sm btn-outline btn-primary" onClick={() => setViewing(s.id)}>Tingnan</button></td></tr>))}</tbody>
          </table>
        </div>
        {list.loading && !list.data && <Loading variant="table" />}
        {list.data && rows.length === 0 && <Empty>Walang benta sa panahong ito.</Empty>}
        <div className="flex items-center gap-2 border-t border-base-300 bg-base-100 px-4 py-3"><Pagination page={page} pageSize={pageSize} total={list.data?.total ?? 0} onPage={setPage} /></div>
      </div>
      {!isOwner && <p className="text-base-content/60 text-sm mt-2">Makikita mo ang mga bentang ikaw ang nagproseso.</p>}
      {viewing && <SaleDetail id={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
