import { useState } from 'react';
import { Printer } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useFetch } from '../lib/hooks.js';
import { addDays, formatDateTime, todayYmd } from '../lib/format.js';
import { pesos } from '../lib/money.js';
import { summarizeProfit, uncostedNote } from '../lib/profit.js';
import Modal from '../components/Modal.jsx';
import Pagination from '../components/Pagination.jsx';
import Receipt from '../components/Receipt.jsx';
import { Empty, ErrorAlert } from '../components/Ui.jsx';
import { ReportTotalsSkeleton, SaleDetailSkeleton, SkeletonRows } from '../components/Skeletons.jsx';
import VoidSale, { isVoided, VoidedBadge, VoidNote } from '../components/VoidSale.jsx';
import SalesReportModal from '../components/SalesReportModal.jsx';

const PAYMENTS = { cash: 'Cash', ewallet: 'GCash / Maya', utang: 'Utang' };
const noCost = <span className="font-normal text-base-content/70">No costs yet</span>;

const weekStart = (ymd) => {
  const weekday = new Date(`${ymd}T00:00:00Z`).getUTCDay();
  return addDays(ymd, -((weekday + 6) % 7));
};

function SaleDetail({ id, isOwner, onClose, onVoided }) {
  const [voiding, setVoiding] = useState(false);
  const d = useFetch(() => api(`/api/sales/${id}`), [id]);
  const sale = d.data?.data;
  const receipt = sale ? { ...sale, cashier_name: sale.cashier?.full_name, customer_name: sale.customer?.name } : null;
  if (sale && voiding) return <VoidSale sale={sale} isOwner={isOwner} onCancel={() => setVoiding(false)} onVoided={() => { setVoiding(false); d.reload(); onVoided(); }} />;
  return (
    <Modal title="Sale details" onClose={onClose}
      footer={<>{sale && !isVoided(sale) && <button className="btn btn-outline btn-error me-auto" onClick={() => setVoiding(true)}>Void sale</button>}<button className="btn btn-outline btn-secondary" onClick={() => window.print()} disabled={!receipt}><Printer className="size-4" aria-hidden="true" />Print copy</button>
        <button className="btn btn-primary" onClick={onClose}>Close</button></>}>
      {d.loading && !receipt && <SaleDetailSkeleton />}
      <ErrorAlert error={d.error} onRetry={d.reload} />
      {receipt && (
        <div className="space-y-4">
          {isVoided(sale) && <VoidNote sale={sale} />}
          <section aria-label="Transaction summary" className="grid gap-2 rounded-lg border border-base-300 p-3 text-sm sm:grid-cols-3">
            <div><span className="block text-base-content/70">Transaction</span><strong>{sale.txn_no}</strong></div>
            <div><span className="block text-base-content/70">Date and time</span><strong>{formatDateTime(sale.created_at)}</strong></div>
            <div><span className="block text-base-content/70">Cashier</span><strong>{sale.cashier?.full_name ?? '—'}</strong></div>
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
  const pageSize = 20;
  const rangeError = !from || !to ? 'Select a start and end date.' : to < from ? 'The end date must be on or after the start date.' : null;

  const list = useFetch(() => (rangeError ? Promise.resolve(null) : api(`/api/sales?from=${from}&to=${to}&page=${page}&pageSize=${pageSize}`)), [from, to, page, rangeError]);
  const days = useFetch(() => (!isOwner || rangeError ? Promise.resolve(null) : api(`/api/reports/daily-sales?from=${from}&to=${to}`)), [from, to, isOwner, rangeError]);
  const report = useFetch(() => (!reportRequested || rangeError ? Promise.resolve(null) : api(`/api/reports/period-sales?from=${from}&to=${to}&period=${period}`)), [from, to, period, rangeError, reportRequested]);
  const startingDrawer = useFetch(() => (!reportRequested || rangeError ? Promise.resolve(null) : api(`/api/cash-drawer?date=${from}`)), [from, rangeError, reportRequested]);
  const endingDrawer = useFetch(() => (!reportRequested || rangeError ? Promise.resolve(null) : api(`/api/cash-drawer?date=${to}`)), [to, rangeError, reportRequested]);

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
  const downloadReport = () => {
    const escape = (value) => {
      let text = String(value);
      // Quoting alone does not stop spreadsheet programs from evaluating formulas.
      if (typeof value === 'string' && /^[\u0000-\u0020]*[=+\-@]/.test(text)) text = `'${text}`;
      return `"${text.replaceAll('"', '""')}"`;
    };
    const csvRows = [
      ['Section', 'Period / Product', 'Transactions', 'Units sold', 'Total sales (PHP)', ...(isOwner ? ['Sales without a recorded cost (PHP)', 'Estimated gross profit (based on costs when sold; PHP)', 'Business expenses (PHP)', 'Net profit (PHP)'] : []), 'Average sale (PHP)', 'Starting inventory (units)', 'Ending inventory (units)', 'Inventory change (units)', 'Current inventory (units)', 'Product status'],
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
          (summarizeProfit([r]).uncosted / 100).toFixed(2),
          r.estimated_gross_profit_centavos != null ? (Number(r.estimated_gross_profit_centavos) / 100).toFixed(2) : 'MISSING COST DATA',
          (Number(r.expense_total_centavos || 0) / 100).toFixed(2),
          r.net_profit_centavos != null ? (Number(r.net_profit_centavos) / 100).toFixed(2) : 'MISSING COST DATA',
        );
        row.push(average.toFixed(2), '', '', '', '', '');
        return row;
      }),
    ];
    if (inventory) {
      // Inventory figures start after the sales columns, which differ by role.
      const line = (name, ...values) => ['Inventory', name, ...Array(csvRows[0].indexOf('Starting inventory (units)') - 2).fill(''), ...values];
      csvRows.push(
        [],
        line(`Total at start of ${inventory.starting_date}`, inventory.starting_units),
        line(`Total at end of ${inventory.ending_date}`, '', inventory.ending_units),
        line('Current total units', '', '', '', inventory.current_units),
        ...inventory.products.map((product) => line(
          product.name,
          product.starting_qty,
          product.ending_qty,
          product.ending_qty - product.starting_qty,
          product.current_qty,
          product.is_active ? 'Active' : 'Archived',
        )),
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
  const profit = summarizeProfit(reportRows);
  const netProfit = profit.grossProfit == null ? null : profit.grossProfit - reportTotals.expense_total_centavos;
  const reportHeading = period === 'day' ? 'Daily sales report' : period === 'week' ? 'Weekly sales report' : 'Monthly sales report';
  const yesterday = addDays(today, -1);
  const ranges = [
    ['Today', () => applyDateFilter('today'), from === today && to === today],
    ['Yesterday', () => setRange(yesterday, yesterday), from === yesterday && to === yesterday],
    ['This week', () => applyDateFilter('week'), dateFilter === 'week'],
    ['Last 7 days', () => setRange(addDays(today, -6), today), dateFilter === 'custom' && from === addDays(today, -6) && to === today],
    ['This month', () => applyDateFilter('month'), dateFilter === 'month'],
  ];
  return (
    <>
      <h1 className="page-title mb-4">Sales history</h1>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="filter-pills" role="group" aria-label="Dates to show">
          {ranges.map(([label, apply, active]) => <button key={label} type="button" aria-pressed={active} onClick={apply}>{label}</button>)}
        </div>
        <div className="flex gap-2">
          <label className="flex min-w-0 flex-col text-sm" htmlFor="from"><span className="mb-1 font-medium">From</span><input id="from" type="date" className="input input-bordered w-full" value={from} max={today} onChange={(e) => setRange(e.target.value, to)} /></label>
          <label className="flex min-w-0 flex-col text-sm" htmlFor="to"><span className="mb-1 font-medium">To</span><input id="to" type="date" className="input input-bordered w-full" value={to} max={today} onChange={(e) => setRange(from, e.target.value)} /></label>
        </div>
      </div>
      {rangeError && <div className="alert alert-warning mb-3">{rangeError}</div>}
      <ErrorAlert error={list.error ?? days.error ?? report.error} onRetry={() => { list.reload(); days.reload(); report.reload(); }} />

      <section className="card mb-4 border border-base-300 bg-base-100" aria-labelledby="transactions-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-base-300 px-4 py-3">
          <h2 id="transactions-heading" className="font-semibold">{isOwner ? 'Transactions' : 'Your transactions'}</h2>
          {isOwner && days.data && <span>{grandCount} {grandCount === 1 ? 'sale' : 'sales'}, <strong className="tabular-nums">{pesos(grand)}</strong></span>}
        </div>
        <div className="overflow-x-auto">
          <table className="table stack-table mb-0">
            <thead><tr><th>Date and time</th><th>Transaction no.</th><th>Cashier</th><th>Payment</th><th className="text-right">Total</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{list.loading && !list.data && <SkeletonRows cells={[
              { kind: 'title', w: '10.4rem' }, { label: 'Transaction', w: '10.6rem' }, { label: 'Cashier', w: '4.7rem' }, { label: 'Payment', w: '3rem', second: ['7.25rem', '5rem'] },
              { label: 'Total', money: true, w: '4rem' }, { kind: 'actions', buttons: ['6.5rem'] },
            ]} />}{rows.map((s) => (
              <tr key={s.id}><td className="stack-title whitespace-nowrap">{formatDateTime(s.created_at)}</td><td data-label="Transaction" className="whitespace-nowrap">{s.txn_no}{s.sold_offline && <span className="block text-sm text-base-content/70">Sold without internet</span>}</td><td data-label="Cashier">{s.cashier?.full_name}</td>
                <td data-label="Payment"><span><span className={s.payment_method === 'utang' ? 'font-semibold text-error' : 'font-semibold'}>{PAYMENTS[s.payment_method] ?? 'Cash'}</span>
                  {(s.payment_method ?? 'cash') === 'cash' && <span className="block text-sm text-base-content/70 tabular-nums">{pesos(s.cash_received_centavos)} given, {pesos(s.change_centavos)} change</span>}</span></td>
                <td data-label="Total" className="money font-semibold">{isVoided(s) ? <><s className="font-normal">{pesos(s.total_centavos)}</s> <VoidedBadge /></> : pesos(s.total_centavos)}</td>
                <td className="stack-actions text-right"><button className="btn btn-sm btn-outline btn-primary" onClick={() => setViewing(s.id)}>View receipt</button></td></tr>))}</tbody>
          </table>
        </div>
        {list.data && rows.length === 0 && <Empty>No sales for these dates.</Empty>}
        <div className="border-t border-base-300 px-4 py-3"><Pagination page={page} pageSize={pageSize} total={list.data?.total ?? 0} onPage={setPage} /></div>
      </section>

      <section className="card mb-4 border border-base-300 bg-base-100" aria-labelledby="report-heading">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-300 px-4 py-3">
          <div><h2 id="report-heading" className="font-semibold">{reportHeading}</h2><p className="text-sm text-base-content/70">{isOwner ? 'Profit, stock and cash for the dates above.' : 'Includes only your sales.'}</p></div>
          <div className="flex flex-wrap items-center gap-2">
            <button className="btn btn-primary" onClick={generateReport} disabled={Boolean(rangeError) || report.loading}>Generate report</button>
            <button className="btn btn-outline btn-primary" onClick={downloadReport} disabled={!reportRequested || report.loading || Boolean(report.error) || (!reportRows.length && !inventory)}>Download CSV</button>
          </div>
        </div>
        {report.loading && reportRequested ? <ReportTotalsSkeleton labels={isOwner ? ['Total sales', 'Estimated profit', 'Expenses', 'Net profit', 'Average sale'] : ['Total sales', 'Average sale']} /> : report.error ? null : !reportRequested ? <Empty>Generate a report to see totals for these dates.</Empty> : reportRows.length === 0 && !inventory ? <Empty>No sales for these dates.</Empty> : (
          <>
          <dl className="report-totals">
            <div><dt>Total sales</dt><dd>{pesos(reportTotals.total_centavos)}</dd></div>
            {isOwner && <>
              <div><dt>Estimated profit</dt><dd>{profit.grossProfit == null ? noCost : pesos(profit.grossProfit)}</dd></div>
              <div><dt>Expenses</dt><dd>{pesos(reportTotals.expense_total_centavos)}</dd></div>
              <div><dt>Net profit</dt><dd className={netProfit < 0 ? 'text-error' : ''}>{netProfit == null ? noCost : pesos(netProfit)}</dd></div>
            </>}
            <div><dt>Average sale</dt><dd>{pesos(averageSale)}</dd></div>
          </dl>
          {isOwner && <div className="space-y-2 px-4 pb-3 text-sm">
            {profit.uncosted > 0 && <p className="note-partial" role="note">{uncostedNote(profit.uncosted)}</p>}
            <p className="text-base-content/70">Estimated profit uses each product’s cost when it was sold. Net profit is estimated profit minus expenses.</p>
          </div>}
          <div className="overflow-x-auto"><table className="table stack-table mb-0">
            <thead><tr><th>{period === 'day' ? 'Date' : period === 'week' ? 'Week starting (Monday)' : 'Month'}</th><th className="text-right">Transactions</th><th className="text-right">Units sold</th><th className="text-right">Total sales</th>{isOwner && <><th className="text-right">Estimated profit</th><th className="text-right">Expenses</th><th className="text-right">Net profit</th></>}<th className="text-right">Average sale</th></tr></thead>
            <tbody>{reportRows.map((r) => {
              const total = Number(r.total_centavos);
              const average = Number(r.txn_count || 0) > 0 ? total / Number(r.txn_count) : 0;
              return (
                <tr key={r.period_start}>
                  <td className="stack-title">{period === 'month' ? r.period_start.slice(0, 7) : r.period_start}</td>
                  <td data-label="Transactions" className="money">{r.txn_count}</td>
                  <td data-label="Units sold" className="money">{r.qty_sold ?? 0}</td>
                  <td data-label="Total sales" className="money font-semibold">{pesos(total)}</td>
                  {isOwner && <td data-label="Estimated profit" className="money font-semibold">{r.estimated_gross_profit_centavos == null ? noCost : pesos(r.estimated_gross_profit_centavos)}</td>}
                  {isOwner && <td data-label="Expenses" className="money">{pesos(r.expense_total_centavos || 0)}</td>}
                  {isOwner && <td data-label="Net profit" className={`money font-semibold ${r.net_profit_centavos < 0 ? 'text-error' : ''}`}>{r.net_profit_centavos == null ? noCost : pesos(r.net_profit_centavos)}</td>}
                  <td data-label="Average sale" className="money">{pesos(average)}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
          </>
        )}
      </section>

      {isOwner && reportRequested && !report.loading && !report.error && inventory && (
        <div className="card mb-3 border border-base-300 bg-base-100 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-300 px-4 py-3">
            <strong>Inventory summary</strong>
            <span className="badge badge-primary">{inventory.current_units} units in current inventory</span>
          </div>
          <div className="card-body pb-0">
            <p className="text-sm text-base-content/70">Starting inventory is the stock at the beginning of {inventory.starting_date}. Ending inventory is the stock at the end of {inventory.ending_date}. Current inventory is the stock when this report was generated.</p>
            <div className="grid grid-cols-12 gap-2 mb-3">
              <div className="col-span-6 md:col-span-4"><div className="border border-base-300 rounded-md p-3 h-full"><div className="text-sm text-base-content/70">Starting inventory · {inventory.starting_date}</div><strong className="text-xl">{inventory.starting_units} units</strong></div></div>
              <div className="col-span-6 md:col-span-4"><div className="border border-base-300 rounded-md p-3 h-full"><div className="text-sm text-base-content/70">Ending inventory · {inventory.ending_date}</div><strong className="text-xl">{inventory.ending_units} units</strong></div></div>
              <div className="col-span-6 md:col-span-4"><div className="border border-base-300 rounded-md p-3 h-full"><div className="text-sm text-base-content/70">Current inventory total</div><strong className="text-xl">{inventory.current_units} units</strong></div></div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="table mb-0">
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
          <table className="table mb-0"><thead><tr><th>Date</th><th className="text-right">Transactions</th><th className="text-right">Total sales</th></tr></thead>
            <tbody>{dayRows.map((r) => <tr key={r.day}><td>{r.day}</td><td className="money">{r.txn_count}</td><td className="money">{pesos(Number(r.total_centavos))}</td></tr>)}</tbody></table>
        </div>
      )}

      {viewing && <SaleDetail id={viewing} isOwner={isOwner} onClose={() => setViewing(null)} onVoided={() => {
        list.reload(); days.reload();
        if (reportRequested) { report.reload(); startingDrawer.reload(); endingDrawer.reload(); }
        window.dispatchEvent(new Event('cash-drawer-update'));
      }} />}
      {reportOpen && <SalesReportModal onClose={() => setReportOpen(false)} from={from} to={to} profile={profile}
        report={report.data} startingDrawer={startingDrawer.data} endingDrawer={endingDrawer.data}
        loading={report.loading || startingDrawer.loading || endingDrawer.loading}
        error={report.error ?? startingDrawer.error ?? endingDrawer.error} isOwner={isOwner} />}
    </>
  );
}
