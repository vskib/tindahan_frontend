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
import CashDrawer from '../components/CashDrawer.jsx';
import { Empty, ErrorAlert, Loading } from '../components/Ui.jsx';
import SalesReportModal from '../components/SalesReportModal.jsx';

const weekStart = (ymd) => {
  const weekday = new Date(`${ymd}T00:00:00Z`).getUTCDay();
  return addDays(ymd, -((weekday + 6) % 7));
};

function SaleDetail({ id, onClose }) {
  const d = useFetch(() => api(`/api/sales/${id}`), [id]);
  const sale = d.data?.data;
  const receipt = sale ? { ...sale, cashier_name: sale.cashier?.full_name, customer_name: sale.customer?.name } : null;
  return (
    <Modal title="Sale details" onClose={onClose}
      footer={<><button className="btn btn-outline btn-secondary" onClick={() => window.print()} disabled={!receipt}><Printer className="size-4" aria-hidden="true" />Print copy</button>
        <button className="btn btn-primary" onClick={onClose}>Close</button></>}>
      {d.loading && !receipt && <Loading variant="detail" />}
      <ErrorAlert error={d.error} onRetry={d.reload} />
      {receipt && (
        <div className="space-y-4">
          <section aria-label="Transaction summary" className="grid gap-2 rounded-lg border border-base-300 p-3 text-sm sm:grid-cols-3">
            <div><span className="block text-base-content/60">Transaction</span><strong>{sale.txn_no}</strong></div>
            <div><span className="block text-base-content/60">Date and time</span><strong>{formatDateTime(sale.created_at)}</strong></div>
            <div><span className="block text-base-content/60">Cashier</span><strong>{sale.cashier?.full_name ?? '—'}</strong></div>
          </section>
          <section aria-label="Items sold">
            <h3 className="mb-2 font-semibold">Items sold</h3>
            <div className="overflow-x-auto rounded-lg border border-base-300">
              <table className="table table-sm">
                <thead><tr><th>Product</th><th className="text-right">Quantity</th><th className="text-right">Unit price</th><th className="text-right">Amount</th></tr></thead>
                <tbody>{sale.items.map((item) => (
                  <tr key={item.product_id}>
                    <td>{item.product_name}</td>
                    <td className="money">{item.qty}{item.sale_unit === 'pack'
                      ? ` bundles (${item.units_per_sale} units each)`
                      : ' each'}</td>
                    <td className="money">{pesos(item.unit_price_centavos)}</td>
                    <td className="money font-semibold">{pesos(item.line_total_centavos)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </section>
          <section aria-label="Receipt preview" className="rounded-lg border border-base-300 bg-base-200/50 p-4">
            <Receipt receipt={receipt} copy />
          </section>
        </div>
      )}
    </Modal>
  );
}

export default function Sales() {
  const { isOwner, profile } = useAuth();
  const today = todayYmd();
  const [from, setFrom] = useState(() => weekStart(today));
  const [to, setTo] = useState(today);
  const [period, setPeriod] = useState('week');
  const [dateFilter, setDateFilter] = useState('week');
  const [reportRequested, setReportRequested] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState(null);
  const [expenseDate, setExpenseDate] = useState(today);
  const [expenseDescription, setExpenseDescription] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseSaving, setExpenseSaving] = useState(false);
  const [expenseError, setExpenseError] = useState(null);
  const pageSize = 20;
  const rangeError = !from || !to ? 'Select a start and end date.' : to < from ? 'The end date must be on or after the start date.' : null;

  const list = useFetch(() => (rangeError ? Promise.resolve(null) : api(`/api/sales?from=${from}&to=${to}&page=${page}&pageSize=${pageSize}`)), [from, to, page, rangeError]);
  const days = useFetch(() => (!isOwner || rangeError ? Promise.resolve(null) : api(`/api/reports/daily-sales?from=${from}&to=${to}`)), [from, to, isOwner, rangeError]);
  const report = useFetch(() => (!reportRequested || rangeError ? Promise.resolve(null) : api(`/api/reports/period-sales?from=${from}&to=${to}&period=${period}`)), [from, to, period, rangeError, reportRequested]);
  const startingDrawer = useFetch(() => (!reportRequested || rangeError ? Promise.resolve(null) : api(`/api/cash-drawer?date=${from}`)), [from, rangeError, reportRequested]);
  const endingDrawer = useFetch(() => (!reportRequested || rangeError ? Promise.resolve(null) : api(`/api/cash-drawer?date=${to}`)), [to, rangeError, reportRequested]);
  const expenses = useFetch(() => (!isOwner || rangeError ? Promise.resolve(null) : api(`/api/expenses?from=${from}&to=${to}`)), [from, to, isOwner, rangeError]);

  const setRange = (a, b, filter = 'custom', group = 'day') => {
    setFrom(a); setTo(b); setPage(1); setDateFilter(filter); setPeriod(group);
  };
  const applyDateFilter = (filter) => {
    setDateFilter(filter);
    if (filter === 'today') setRange(today, today, 'today', 'day');
    else if (filter === 'week') setRange(weekStart(today), today, 'week', 'week');
    else if (filter === 'month') setRange(`${today.slice(0, 7)}-01`, today, 'month', 'month');
    else setPeriod('day');
  };
  const addExpense = async (event) => {
    event.preventDefault();
    setExpenseError(null);
    const amount_centavos = parsePesos(expenseAmount);
    if (!expenseDate || !expenseDescription.trim() || amount_centavos == null) {
      setExpenseError('Enter the expense date, description, and a valid amount.');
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
    setReportOpen(true);
    if (reportRequested) {
      report.reload();
      startingDrawer.reload();
      endingDrawer.reload();
    } else {
      setReportRequested(true);
    }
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
      ['Section', 'Period / Product', 'Transactions', 'Units sold', 'Total sales (PHP)', ...(isOwner ? ['Estimated gross profit (based on current costs; PHP)', 'Business expenses (PHP)', 'Net profit (PHP)'] : []), 'Average sale (PHP)', 'Starting inventory (units)', 'Ending inventory (units)', 'Inventory change (units)', 'Current inventory (units)', 'Product status'],
      ...reportRows.map((r) => {
        const total = Number(r.total_centavos) / 100;
        const average = Number(r.txn_count || 0) > 0 ? total / Number(r.txn_count) : 0;
        const row = [
          'Sales',
          period === 'week' ? `Week of ${r.period_start}` : period === 'month' ? r.period_start.slice(0, 7) : r.period_start,
          r.txn_count,
          r.qty_sold ?? 0,
          total.toFixed(2),
        ];
        if (isOwner) row.push(
          r.profit_complete ? (Number(r.estimated_gross_profit_centavos) / 100).toFixed(2) : 'MISSING COST DATA',
          (Number(r.expense_total_centavos || 0) / 100).toFixed(2),
          r.profit_complete ? (Number(r.net_profit_centavos) / 100).toFixed(2) : 'MISSING COST DATA',
        );
        row.push(average.toFixed(2), '', '', '', '', '');
        return row;
      }),
    ];
    if (inventory) {
      csvRows.push(
        [],
        ['Inventory', `Total at start of ${inventory.starting_date}`, '', '', '', '', '', inventory.starting_units],
        ['Inventory', `Total at end of ${inventory.ending_date}`, '', '', '', '', '', '', inventory.ending_units],
        ['Inventory', 'Current total units', '', '', '', '', '', '', '', '', inventory.current_units],
        ...inventory.products.map((product) => [
          'Inventory',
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
          product.is_active ? 'Active' : 'Archived',
        ]),
      );
    }
    const csv = csvRows.map((row) => row.map(escape).join(',')).join('\r\n');
    const url = window.URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    const reportKind = period === 'week' ? 'weekly' : period === 'month' ? 'monthly' : 'daily';
    link.download = `${reportKind}-sales-${from}-to-${to}.csv`;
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
  const reportHeading = period === 'day' ? 'Daily sales report' : period === 'week' ? 'Weekly sales report' : 'Monthly sales report';
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Sales history</h1>
      <CashDrawer />
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <div className="flex flex-col"><label className="mb-1 text-sm font-medium" htmlFor="from">From</label><input id="from" type="date" className="input input-bordered" value={from} max={today} onChange={(e) => setRange(e.target.value, to)} /></div>
        <div className="flex flex-col"><label className="mb-1 text-sm font-medium" htmlFor="to">To</label><input id="to" type="date" className="input input-bordered" value={to} max={today} onChange={(e) => setRange(from, e.target.value)} /></div>
        <div className="flex flex-wrap gap-1">
          <button className="btn btn-outline btn-secondary" onClick={() => applyDateFilter('today')}>Today</button>
          <button className="btn btn-outline btn-secondary" onClick={() => setRange(addDays(today, -1), addDays(today, -1))}>Yesterday</button>
          <button className="btn btn-outline btn-secondary" onClick={() => setRange(addDays(today, -6), today)}>Last 7 days</button>
          <button className="btn btn-outline btn-secondary" onClick={() => applyDateFilter('week')}>This week</button>
          <button className="btn btn-outline btn-secondary" onClick={() => applyDateFilter('month')}>This month</button>
        </div>
      </div>
      {rangeError && <div className="alert alert-warning">{rangeError}</div>}
      <ErrorAlert error={list.error ?? days.error ?? report.error ?? expenses.error ?? expenseError} onRetry={() => { list.reload(); days.reload(); report.reload(); expenses.reload(); }} />

      {isOwner && (
        <div className="card mb-3 border border-base-300 bg-base-100 shadow-sm">
          <div className="border-b border-base-300 px-4 py-3">
            <strong>Business expenses</strong>
            <div className="mt-1 text-sm text-base-content/60">Record purchases, utility bills, rent, and other expenses. These will be deducted from profit.</div>
          </div>
          <form className="grid gap-3 p-4 md:grid-cols-[150px_minmax(0,1fr)_180px_auto]" onSubmit={addExpense}>
            <label className="flex flex-col text-sm"><span className="mb-1 font-medium">Date</span><input type="date" className="input input-bordered" value={expenseDate} max={today} onChange={(e) => setExpenseDate(e.target.value)} /></label>
            <label className="flex flex-col text-sm"><span className="mb-1 font-medium">Description</span><input className="input input-bordered" placeholder="e.g. Calculator" value={expenseDescription} maxLength={120} onChange={(e) => setExpenseDescription(e.target.value)} /></label>
            <label className="flex flex-col text-sm"><span className="mb-1 font-medium">Amount (₱)</span><input inputMode="decimal" className="input input-bordered" placeholder="0.00" value={expenseAmount} onChange={(e) => setExpenseAmount(e.target.value)} /></label>
            <button className="btn btn-primary md:self-end" type="submit" disabled={expenseSaving}>{expenseSaving ? 'Saving…' : 'Add expense'}</button>
          </form>
          {expenses.loading && !expenses.data ? <Loading variant="table" /> : expenseRows.length === 0 ? <Empty>No business expenses recorded for this period.</Empty> : (
            <div className="overflow-x-auto"><table className="table table-xs mb-0">
              <thead><tr><th>Date</th><th>Description</th><th className="text-right">Amount</th><th /></tr></thead>
              <tbody>{expenseRows.map((expense) => (
                <tr key={expense.id}><td>{expense.expense_date}</td><td>{expense.description}</td><td className="money font-semibold">{pesos(expense.amount_centavos)}</td><td className="text-right"><button type="button" className="btn btn-ghost btn-xs text-error" onClick={() => deleteExpense(expense.id)}>Delete</button></td></tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      )}

      <div className="card mb-3 border border-base-300 bg-base-100 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-300 px-4 py-3">
          <strong>{reportHeading}</strong>
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="report-period">Report period</label>
            <select id="report-period" className="select select-bordered select-sm w-auto" value={dateFilter} onChange={(e) => applyDateFilter(e.target.value)}>
              <option value="today">Today</option>
              <option value="week">This week</option>
              <option value="month">This month</option>
              <option value="custom">Custom dates</option>
            </select>
            <button className="btn btn-sm btn-primary" onClick={generateReport} disabled={Boolean(rangeError) || report.loading}>Generate Report · Gumawa ng Ulat</button>
            <button className="btn btn-sm btn-outline btn-primary" onClick={downloadReport} disabled={!reportRequested || report.loading || Boolean(report.error) || (!reportRows.length && !inventory)}>Download CSV</button>
          </div>
        </div>
        {report.loading && reportRequested ? <Loading variant="table" /> : report.error ? null : !reportRequested ? <Empty>Select a date range, then generate a sales report.</Empty> : reportRows.length === 0 && !inventory ? <Empty>No sales for this period.</Empty> : (
          <div className="overflow-x-auto"><table className="table table-xs mb-0">
            <thead><tr><th>{period === 'day' ? 'Date' : period === 'week' ? 'Week starting (Monday)' : 'Month'}</th><th className="text-right">Transactions</th><th className="text-right">Units sold</th><th className="text-right">Total sales</th>{isOwner && <><th className="text-right">Estimated profit</th><th className="text-right">Expenses</th><th className="text-right">Net profit</th></>}<th className="text-right">Average sale</th></tr></thead>
            <tbody>{reportRows.map((r) => {
              const total = Number(r.total_centavos);
              const average = Number(r.txn_count || 0) > 0 ? total / Number(r.txn_count) : 0;
              return (
                <tr key={r.period_start}>
                  <td>{period === 'month' ? r.period_start.slice(0, 7) : r.period_start}</td>
                  <td className="money">{r.txn_count}</td>
                  <td className="money">{r.qty_sold ?? 0}</td>
                  <td className="money font-semibold">{pesos(total)}</td>
                  {isOwner && <td className="money font-semibold">{r.profit_complete ? pesos(r.estimated_gross_profit_centavos) : 'Missing cost data'}</td>}
                  {isOwner && <td className="money">{pesos(r.expense_total_centavos || 0)}</td>}
                  {isOwner && <td className={`money font-semibold ${r.profit_complete && r.net_profit_centavos < 0 ? 'text-error' : r.profit_complete ? 'text-success' : ''}`}>{r.profit_complete ? pesos(r.net_profit_centavos) : 'Missing cost data'}</td>}
                  <td className="money">{pesos(average)}</td>
                </tr>
              );
            })}</tbody>
          </table>
          <div className="px-4 py-3 text-sm text-base-content/60 tabular-nums">
            {reportTotals.txn_count} transactions · {reportTotals.qty_sold} units sold · Total {pesos(reportTotals.total_centavos)}{isOwner && <> · Estimated profit {estimatedProfitComplete ? pesos(estimatedProfitTotal) : 'missing cost data'} · Expenses {pesos(reportTotals.expense_total_centavos)} · Net profit {estimatedProfitComplete ? pesos(estimatedProfitTotal - reportTotals.expense_total_centavos) : 'missing cost data'}</>} · Average {pesos(averageSale)}
          </div>
          {isOwner && <p className="px-4 pb-3 text-sm text-base-content/60">Estimated gross profit uses current product costs. Net profit is estimated gross profit minus recorded business expenses. Data may be incomplete if a cost is unknown or has changed.</p>}
          </div>
        )}
        {!isOwner && <div className="border-t border-base-300 px-4 py-3 text-sm text-base-content/60">This report includes only your sales.</div>}
      </div>

      {isOwner && reportRequested && !report.loading && !report.error && inventory && (
        <div className="card mb-3 border border-base-300 bg-base-100 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-300 px-4 py-3">
            <strong>Inventory summary</strong>
            <span className="badge badge-primary">{inventory.current_units} units in current inventory</span>
          </div>
          <div className="card-body pb-0">
            <p className="text-sm text-base-content/60">Starting inventory is the stock at the beginning of {inventory.starting_date}. Ending inventory is the stock at the end of {inventory.ending_date}. Current inventory is the stock when this report was generated.</p>
            <div className="grid grid-cols-12 gap-2 mb-3">
              <div className="col-span-6 md:col-span-4"><div className="border border-base-300 rounded-md p-3 h-full"><div className="text-sm text-base-content/60">Starting inventory · {inventory.starting_date}</div><strong className="text-xl">{inventory.starting_units} units</strong></div></div>
              <div className="col-span-6 md:col-span-4"><div className="border border-base-300 rounded-md p-3 h-full"><div className="text-sm text-base-content/60">Ending inventory · {inventory.ending_date}</div><strong className="text-xl">{inventory.ending_units} units</strong></div></div>
              <div className="col-span-6 md:col-span-4"><div className="border border-base-300 rounded-md p-3 h-full"><div className="text-sm text-base-content/60">Current inventory total</div><strong className="text-xl">{inventory.current_units} units</strong></div></div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="table table-xs mb-0">
              <thead><tr><th>Product</th><th>Status</th><th className="text-right">Starting stock</th><th className="text-right">Ending stock</th><th className="text-right">Change</th><th className="text-right">Current stock</th></tr></thead>
              <tbody>{inventory.products.map((product) => {
                const change = product.ending_qty - product.starting_qty;
                return (
                  <tr key={product.id}>
                    <td>{product.name}</td>
                    <td>{product.is_active ? 'Active' : 'Archived'}</td>
                    <td className="money">{product.starting_qty}</td>
                    <td className="money">{product.ending_qty}</td>
                    <td className={`money ${change < 0 ? 'text-error' : change > 0 ? 'text-success' : ''}`}>{change > 0 ? '+' : ''}{change}</td>
                    <td className="money font-semibold">{product.current_qty}</td>
                  </tr>
                );
              })}</tbody>
            </table>
            {inventory.products.length === 0 && <div className="p-3"><Empty>No products in inventory.</Empty></div>}
          </div>
        </div>
      )}

      {isOwner && dayRows.length > 0 && (
        <div className="card mb-3 border border-base-300 bg-base-100 shadow-sm">
          <div className="flex items-center justify-between border-b border-base-300 px-4 py-3"><strong>Sales by day</strong><span>{grandCount} sales · <strong>{pesos(grand)}</strong></span></div>
          <table className="table table-xs mb-0"><thead><tr><th>Date</th><th className="text-right">Transactions</th><th className="text-right">Total sales</th></tr></thead>
            <tbody>{dayRows.map((r) => <tr key={r.day}><td>{r.day}</td><td className="money">{r.txn_count}</td><td className="money">{pesos(Number(r.total_centavos))}</td></tr>)}</tbody></table>
        </div>
      )}

      <div className="card border border-base-300 bg-base-100 shadow-sm">
        <div className="overflow-x-auto">
          <table className="table mb-0">
            <thead><tr><th>Transaction no.</th><th>Date and time</th><th>Cashier</th><th className="text-right">Total</th><th className="text-right">Cash</th><th className="text-right">Change (Sukli)</th><th /></tr></thead>
            <tbody>{rows.map((s) => (
              <tr key={s.id}><td className="whitespace-nowrap">{s.txn_no}</td><td className="whitespace-nowrap">{formatDateTime(s.created_at)}</td><td>{s.cashier?.full_name}</td>
                <td className="money font-semibold">{pesos(s.total_centavos)}</td><td className="money">{pesos(s.cash_received_centavos)}</td><td className="money">{pesos(s.change_centavos)}</td>
                <td className="text-right"><button className="btn btn-sm btn-outline btn-primary" onClick={() => setViewing(s.id)}>View</button></td></tr>))}</tbody>
          </table>
        </div>
        {list.loading && !list.data && <Loading variant="table" />}
        {list.data && rows.length === 0 && <Empty>No sales for this period.</Empty>}
        <div className="flex items-center gap-2 border-t border-base-300 bg-base-100 px-4 py-3"><Pagination page={page} pageSize={pageSize} total={list.data?.total ?? 0} onPage={setPage} /></div>
      </div>
      {!isOwner && <p className="text-base-content/60 text-sm mt-2">You can see sales that you processed.</p>}
      {viewing && <SaleDetail id={viewing} onClose={() => setViewing(null)} />}
      {reportOpen && <SalesReportModal onClose={() => setReportOpen(false)} from={from} to={to} profile={profile}
        report={report.data} startingDrawer={startingDrawer.data} endingDrawer={endingDrawer.data}
        loading={report.loading || startingDrawer.loading || endingDrawer.loading}
        error={report.error ?? startingDrawer.error ?? endingDrawer.error} isOwner={isOwner} />}
    </>
  );
}
