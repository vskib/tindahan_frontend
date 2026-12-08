import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Boxes, Package, RefreshCw, ShoppingCart, TriangleAlert, WalletCards } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import { api } from '../lib/api.js';
import { useFetch } from '../lib/hooks.js';
import { addDays, formatDateTime, todayYmd } from '../lib/format.js';
import { pesos } from '../lib/money.js';
import { buildSalesTrend, buildSalesTrendPeriods } from '../lib/salesTrend.js';
import CashDrawer from '../components/CashDrawer.jsx';
import SalesReportModal from '../components/SalesReportModal.jsx';
import { Empty, ErrorAlert, Loading } from '../components/Ui.jsx';

const Card = ({ label, value, icon, tone = 'primary', detail }) => {
  const toneClass = tone === 'success' ? 'text-success' : tone === 'warning' ? 'text-warning' : tone === 'out' ? 'text-error' : 'text-base-content';
  const iconColor = tone === 'success' ? '#15803D' : tone === 'warning' ? '#D97706' : tone === 'out' ? '#E11D48' : '#166534';
  return (
    <div className="col-span-6 lg:col-span-3"><div className="card h-full border border-base-300 bg-base-100 shadow-sm"><div className="card-body gap-2 p-4">
      <div className="flex items-center justify-between"><div className="text-sm text-base-content/60">{label}</div><span className="badge border-transparent text-white" style={{ backgroundColor: iconColor }}>{icon}</span></div>
      <div className={`mt-2 text-2xl font-bold tabular-nums ${toneClass}`}>{value}</div>{detail && <div className="text-xs leading-relaxed text-base-content/60">{detail}</div>}</div></div></div>
  );
};

const QuickLink = ({ to, icon, title, detail, primary = false }) => (
  <Link to={to} className={`card min-w-48 flex-row items-center gap-3 p-3 no-underline shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${primary ? 'bg-neutral text-neutral-content' : 'border border-base-300 bg-base-100 text-base-content'}`}>
    <span className={`grid size-8 shrink-0 place-items-center rounded-lg text-lg ${primary ? 'bg-neutral-content/15' : 'bg-primary/10 text-primary'}`}>{icon}</span>
    <span><strong className="block text-sm">{title}</strong><small className={`text-xs ${primary ? 'opacity-70' : 'text-base-content/60'}`}>{detail}</small></span>
    <ArrowRight className="ms-auto size-4 opacity-70" aria-hidden="true" />
  </Link>
);

const dateLabel = (day, options) => new Intl.DateTimeFormat('en-PH', { timeZone: 'UTC', ...options })
  .format(new Date(`${day}T12:00:00Z`));
const PERIOD_LABELS = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' };
const weekStart = (ymd) => {
  const weekday = new Date(`${ymd}T00:00:00Z`).getUTCDay();
  return addDays(ymd, -((weekday + 6) % 7));
};

function ChartEmpty({ detail }) {
  return <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
    <span className="grid size-11 place-items-center rounded-full bg-primary/10 text-primary"><ShoppingCart className="size-5" aria-hidden="true" /></span>
    <strong className="text-sm">Your next sale starts here</strong>
    <span className="text-sm text-base-content/60">{detail}</span>
    <Link className="btn btn-sm btn-primary mt-1" to="/pos">Start selling <ArrowRight className="size-4" aria-hidden="true" /></Link>
  </div>;
}

function DailySalesOverview({ rows, summary, loading, error, onRetry }) {
  const max = Math.max(...rows.map((row) => row.total_centavos), 0);
  const left = 76; const right = 704; const top = 18; const bottom = 184;
  const step = (right - left) / Math.max(rows.length, 1);
  const barWidth = Math.min(48, step * .56);

  return (
    <div className="card h-full border border-base-300 bg-base-100 shadow-sm">
      <div className="flex items-center justify-between border-b border-base-300 px-4 py-3">
        <div><strong>Daily sales summary</strong><div className="text-xs text-base-content/60">Total sales · previous 7 days</div></div>
        <span className="badge badge-primary">₱</span>
      </div>
      {loading ? <Loading variant="detail" /> : error ? <div className="p-4"><ErrorAlert error={error} onRetry={onRetry} /></div>
        : rows.every((row) => row.total_centavos === 0) ? <ChartEmpty detail="No sales in the previous 7 days." />
          : <div className="p-3 sm:p-4">
            <div className="flex justify-between text-xs text-base-content/60 tabular-nums"><span>{pesos(max)}</span><span>{pesos(0)}</span></div>
            <svg className="h-52 w-full" viewBox="0 0 720 220" role="img" aria-label="Daily total sales for the previous seven days">
              <title>Daily total sales for the previous seven days</title>
              {[top, (top + bottom) / 2, bottom].map((y) => <line key={y} x1={left} x2={right} y1={y} y2={y} stroke="currentColor" opacity=".12" />)}
              {rows.map((row, index) => {
                const height = max ? (row.total_centavos / max) * (bottom - top) : 0;
                const x = left + index * step + (step - barWidth) / 2;
                const y = bottom - height;
                return (
                  <g key={row.day}>
                    <title>{row.day}: {pesos(row.total_centavos)}</title>
                    <rect x={x} y={height ? y : bottom - 2} width={barWidth} height={height || 2} rx="5" fill="currentColor" className="text-primary" opacity={height ? 1 : .24} />
                    <text x={x + barWidth / 2} y="207" textAnchor="middle" fill="currentColor" fontSize="12" opacity=".7">{dateLabel(row.day, { weekday: 'short' })}</text>
                  </g>
                );
              })}
            </svg>
            <div className="sr-only">{rows.map((row) => <span key={row.day}>{row.day}: {pesos(row.total_centavos)}. </span>)}</div>
          </div>}
      {!loading && !error && summary && <div className="grid grid-cols-2 gap-3 border-t border-base-300 px-4 py-3 text-sm sm:grid-cols-5">
        <div><span className="block text-xs text-base-content/60">Total sales today</span><strong className="tabular-nums">{pesos(summary.today_total_centavos)}</strong></div>
        <div><span className="block text-xs text-base-content/60">Estimated profit</span><strong className="tabular-nums">{summary.today_estimated_gross_profit_centavos == null ? '—' : pesos(summary.today_estimated_gross_profit_centavos)}</strong></div>
        <div><span className="block text-xs text-base-content/60">Cash, including payments</span><strong className="tabular-nums">{pesos(summary.today_payment_totals?.cash ?? 0)}</strong></div>
        <div><span className="block text-xs text-base-content/60">GCash / e-wallet</span><strong className="tabular-nums">{pesos(summary.today_payment_totals?.ewallet ?? 0)}</strong></div>
        <div><span className="block text-xs text-base-content/60">Utang</span><strong className="tabular-nums">{pesos(summary.today_payment_totals?.utang ?? 0)}</strong></div>
      </div>}
    </div>
  );
}

function SalesTrend({ rows, today, loading, error, onRetry }) {
  const [period, setPeriod] = useState('daily');
  const series = buildSalesTrendPeriods(rows, period, today);
  const max = Math.max(...series.map((row) => row.total_centavos), 0);
  const chartMax = max || 1;
  const left = 54; const right = 704; const top = 18; const bottom = 166;
  const points = series.map((row, index) => ({
    ...row,
    x: left + (series.length > 1 ? index * (right - left) / (series.length - 1) : 0),
    y: bottom - (row.total_centavos / chartMax) * (bottom - top),
  }));
  const line = points.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
  const area = `${line} L ${right} ${bottom} L ${left} ${bottom} Z`;
  const periodDetail = period === 'daily' ? 'previous 30 days' : period === 'weekly' ? 'previous 12 weeks' : 'previous 12 months';
  const formatLabel = (day, index) => {
    if (period === 'daily' && index % 5 !== 0 && index !== series.length - 1) return '';
    return dateLabel(day, period === 'monthly' ? { month: 'short' } : { month: 'short', day: 'numeric' });
  };

  return (
    <div className="card border border-base-300 bg-base-100 shadow-sm">
      <div className="flex flex-col gap-3 border-b border-base-300 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div><strong>Sales trend</strong><div className="text-xs text-base-content/60">Sales revenue · {periodDetail}</div></div>
        <div className="join" role="group" aria-label="Sales trend period">
          {['daily', 'weekly', 'monthly'].map((value) => (
            <button type="button" key={value} className={`btn btn-xs join-item ${period === value ? 'btn-primary' : 'btn-ghost'}`}
              aria-pressed={period === value} onClick={() => setPeriod(value)}>{PERIOD_LABELS[value]}</button>
          ))}
        </div>
      </div>
      {loading ? <Loading variant="detail" /> : error ? <div className="p-4"><ErrorAlert error={error} onRetry={onRetry} /></div>
        : series.every((row) => row.total_centavos === 0) ? <ChartEmpty detail="No sales in this period." />
          : <div className="p-3 sm:p-4">
            <div className="flex justify-between text-xs text-base-content/60 tabular-nums"><span>{pesos(max)}</span><span>{pesos(0)}</span></div>
            <svg className="h-52 w-full" viewBox="0 0 720 205" role="img" aria-label={`${PERIOD_LABELS[period]} sales trend, ${periodDetail}`}>
              <title>Total sales {PERIOD_LABELS[period].toLowerCase()} · {periodDetail}</title>
              {[top, (top + bottom) / 2, bottom].map((y) => <line key={y} x1={left} x2={right} y1={y} y2={y} stroke="currentColor" opacity=".12" />)}
              <path d={area} fill="currentColor" className="text-primary" opacity=".1" />
              <path d={line} fill="none" stroke="currentColor" className="text-primary" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
              {points.map((point, index) => (
                <g key={point.period_start}>
                  <title>{point.period_start}: {pesos(point.total_centavos)}</title>
                  <circle cx={point.x} cy={point.y} r="4.5" fill="currentColor" className="text-primary" />
                  {formatLabel(point.period_start, index) && <text x={point.x} y="190" textAnchor="middle" fill="currentColor" fontSize="11" opacity=".7">{formatLabel(point.period_start, index)}</text>}
                </g>
              ))}
            </svg>
            <div className="sr-only">{series.map((row) => <span key={row.period_start}>{row.period_start}: {pesos(row.total_centavos)}. </span>)}</div>
          </div>}
    </div>
  );
}

function DoughnutChart({ segments, centerValue, centerLabel, valueLabel, description }) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-4 p-4 sm:flex-row sm:justify-center">
      <svg className="size-36 shrink-0" viewBox="0 0 120 120" role="img"
        aria-label={`${description}: ${segments.map((segment) => `${segment.label} ${valueLabel(segment.value)}`).join(', ')}`}>
        <circle cx="60" cy="60" r={radius} fill="none" stroke="currentColor" className="text-base-200" strokeWidth="17" />
        {total > 0 && segments.filter((segment) => segment.value > 0).map((segment) => {
          const length = (segment.value / total) * circumference;
          const dash = `${length} ${circumference - length}`;
          const dashOffset = -offset;
          offset += length;
          return <circle key={segment.label} cx="60" cy="60" r={radius} fill="none" stroke={segment.color} strokeWidth="17"
            strokeDasharray={dash} strokeDashoffset={dashOffset} transform="rotate(-90 60 60)" />;
        })}
        <text x="60" y="57" textAnchor="middle" fill="currentColor" className="text-base-content" fontSize="16" fontWeight="700">{centerValue}</text>
        <text x="60" y="73" textAnchor="middle" fill="currentColor" className="text-base-content/60" fontSize="9">{centerLabel}</text>
      </svg>
      <ul className="grid w-full max-w-xs gap-2 text-sm">
        {segments.map((segment) => (
          <li key={segment.label} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: segment.color }} />
            <span className="min-w-0 flex-1 truncate">{segment.label}</span>
            <strong className="text-right tabular-nums">{valueLabel(segment.value)}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

function InventoryStatus({ data }) {
  const segments = [
    { label: 'In stock', value: data.available_count, color: '#142b4a' },
    { label: 'Low stock', value: data.low_stock_count, color: '#f28c28' },
    { label: 'Out of stock', value: data.out_of_stock_count, color: '#c54247' },
  ];
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);

  return (
    <div className="card h-full border border-base-300 bg-base-100 shadow-sm">
      <div className="border-b border-base-300 px-4 py-3"><strong>Inventory status</strong><div className="text-xs text-base-content/60">Active products</div></div>
      <DoughnutChart segments={segments} centerValue={total} centerLabel="products" valueLabel={(value) => value}
        description="Inventory status" />
    </div>
  );
}

function BestSellingProducts({ data, loading, error, onRetry }) {
  const products = data?.products ?? [];
  const max = Math.max(...products.map((product) => product.qty_sold), 0);
  return (
    <div className="card h-full border border-base-300 bg-base-100 shadow-sm">
      <div className="border-b border-base-300 px-4 py-3"><strong>Best-selling products</strong><div className="text-xs text-base-content/60">Top 10 by quantity sold · previous 30 days</div></div>
      {loading ? <Loading variant="detail" /> : error ? <div className="p-4"><ErrorAlert error={error} onRetry={onRetry} /></div>
        : products.length === 0 ? <Empty>No products sold in the previous 30 days.</Empty>
          : <ol className="grid gap-3 p-4">
            {products.map((product, index) => (
              <li key={product.product_id ?? product.product_name} className="flex items-center gap-3">
                <span className="w-5 shrink-0 text-xs font-semibold text-base-content/50">{index + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium" title={product.product_name}>{product.product_name}</span>
                  <span className="mt-1 flex items-center gap-2">
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-base-200">
                      <span className="block h-full rounded-full bg-secondary" style={{ width: `${(product.qty_sold / max) * 100}%` }} />
                    </span>
                    <strong className="w-16 shrink-0 text-right text-xs">{product.qty_sold} sold</strong>
                  </span>
                </span>
              </li>
            ))}
          </ol>}
    </div>
  );
}

function SalesByCategory({ data, loading, error, onRetry }) {
  const categories = data?.categories ?? [];
  const segments = categories.map((row, index) => ({
    label: row.category,
    value: Number(row.total_centavos),
    color: ['#142b4a', '#f28c28', '#3978b9', '#4b8f5a', '#9568bd', '#c54247', '#5b9c9b', '#c7a746', '#d8743b', '#758294'][index % 10],
  }));
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);

  return (
    <div className="card h-full border border-base-300 bg-base-100 shadow-sm">
      <div className="border-b border-base-300 px-4 py-3"><strong>Sales by category</strong><div className="text-xs text-base-content/60">Revenue · previous 30 days · current categories</div></div>
      {loading ? <Loading variant="detail" /> : error ? <div className="p-4"><ErrorAlert error={error} onRetry={onRetry} /></div>
        : segments.length === 0 ? <Empty>No sales by category in the previous 30 days.</Empty>
          : <DoughnutChart segments={segments} centerValue={segments.length} centerLabel="categories"
            valueLabel={(value) => pesos(value)} description={`Sales by category totaling ${pesos(total)}`} />}
    </div>
  );
}

export default function Dashboard() {
  const auth = useAuth();
  const profile = auth?.profile;
  const d = useFetch(() => api('/api/dashboard'), []);
  const today = todayYmd();
  const trendFrom = addDays(today, -364);
  const trend = useFetch(() => api(`/api/reports/daily-sales?from=${trendFrom}&to=${today}`), [trendFrom, today]);
  const productSales = useFetch(() => api('/api/reports/product-sales'), []);
  const [reportRequested, setReportRequested] = useState(false);
  const [reportFilter, setReportFilter] = useState('today');
  const [customFrom, setCustomFrom] = useState(today);
  const [customTo, setCustomTo] = useState(today);
  const reportFrom = reportFilter === 'today' ? today
    : reportFilter === 'week' ? weekStart(today)
      : reportFilter === 'month' ? `${today.slice(0, 7)}-01` : customFrom;
  const reportTo = reportFilter === 'custom' ? customTo : today;
  const reportPeriod = reportFilter === 'week' ? 'week' : reportFilter === 'month' ? 'month' : 'day';
  const reportRangeError = !reportFrom || !reportTo ? 'Select a start and end date.' : reportTo < reportFrom ? 'The end date must be on or after the start date.' : null;
  const report = useFetch(() => reportRequested
    ? api(`/api/reports/period-sales?from=${reportFrom}&to=${reportTo}&period=${reportPeriod}`)
    : Promise.resolve(null), [reportFrom, reportTo, reportPeriod, reportRequested]);
  const startingDrawer = useFetch(() => reportRequested
    ? api(`/api/cash-drawer?date=${reportFrom}`)
    : Promise.resolve(null), [reportFrom, reportRequested]);
  const endingDrawer = useFetch(() => reportRequested
    ? api(`/api/cash-drawer?date=${reportTo}`)
    : Promise.resolve(null), [reportTo, reportRequested]);
  const x = d.data?.data;
  const trendRows = buildSalesTrend(trend.data?.data ?? [], trendFrom, 365);
  const productData = productSales.data?.data;
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div><div className="mb-1 text-xs font-bold tracking-widest text-base-content/50">OVERVIEW</div><h1 className="mb-0 text-2xl font-bold">Your store at a glance</h1></div>
        <div className="flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="dashboard-report-period">Report period</label>
          <select id="dashboard-report-period" className="select select-bordered select-sm w-auto" value={reportFilter}
            onChange={(event) => setReportFilter(event.target.value)}>
            <option value="today">Today</option><option value="week">This week</option><option value="month">This month</option><option value="custom">Custom date</option>
          </select>
          {reportFilter === 'custom' && <>
            <label className="sr-only" htmlFor="dashboard-report-from">Report start date</label>
            <input id="dashboard-report-from" type="date" className="input input-bordered input-sm" value={customFrom} max={today}
              onChange={(event) => setCustomFrom(event.target.value)} />
            <label className="sr-only" htmlFor="dashboard-report-to">Report end date</label>
            <input id="dashboard-report-to" type="date" className="input input-bordered input-sm" value={customTo} max={today}
              onChange={(event) => setCustomTo(event.target.value)} />
          </>}
          <button className="btn btn-primary btn-sm" onClick={() => setReportRequested(true)} disabled={Boolean(reportRangeError)}>
            Generate Report · Gumawa ng Ulat
          </button>
          <button className="btn btn-outline btn-sm" onClick={() => { d.reload(); trend.reload(); productSales.reload(); }}
            disabled={d.loading || trend.loading || productSales.loading}><RefreshCw className="size-4" aria-hidden="true" />Refresh</button>
        </div>
      </div>
      <ErrorAlert error={d.error} onRetry={d.reload} />
      {!x && d.loading && <Loading variant="dashboard" />}
      {x && (
        <>
          <CashDrawer />
          <div className="mb-4 grid grid-cols-12 gap-3">
            <Card label="Total products" value={x.active_products} icon={<Package className="size-4" aria-hidden="true" />} tone="success" />
            <Card label="Low stock warning" value={x.low_stock_count} icon={<TriangleAlert className="size-4" aria-hidden="true" />} tone="warning" />
            <Card label="Out-of-stock products" value={x.inventory_status.out_of_stock_count} icon={<Boxes className="size-4" aria-hidden="true" />} tone="out" />
            <Card label="Sales today" value={pesos(x.today_total_centavos)} icon={<WalletCards className="size-4" aria-hidden="true" />} tone="success"
              detail={<><span className="block tabular-nums">Profit: {x.today_estimated_gross_profit_centavos == null ? 'Add costs to estimate' : pesos(x.today_estimated_gross_profit_centavos)}</span>
                <span className="block tabular-nums">Cash {pesos(x.today_payment_totals?.cash ?? 0)} · E-wallet {pesos(x.today_payment_totals?.ewallet ?? 0)} · Utang {pesos(x.today_payment_totals?.utang ?? 0)}</span></>} />
          </div>
          <div className="mb-4 flex flex-wrap gap-3">
            <QuickLink to="/pos" icon={<ShoppingCart className="size-5" aria-hidden="true" />} title="New sale" detail="Open checkout" primary />
            <QuickLink to="/utang" icon={<WalletCards className="size-5" aria-hidden="true" />} title="Credit (Utang)" detail="Customer balances" />
            <QuickLink to="/products" icon={<Package className="size-5" aria-hidden="true" />} title="Products" detail="View product list" />
            <QuickLink to="/inventory" icon={<Boxes className="size-5" aria-hidden="true" />} title="Inventory" detail="Manage stock" />
          </div>
          <div className="mb-3 grid grid-cols-12 gap-3">
            <div className="col-span-12 xl:col-span-7">
              <DailySalesOverview rows={trendRows.slice(-7)} summary={x} loading={trend.loading && !trend.data} error={trend.error} onRetry={trend.reload} />
            </div>
            <div className="col-span-12 xl:col-span-5">
              <InventoryStatus data={x.inventory_status} />
            </div>
          </div>
          <div className="mb-3"><SalesTrend rows={trendRows} today={today} loading={trend.loading && !trend.data} error={trend.error} onRetry={trend.reload} /></div>
          <div className="mb-3 grid grid-cols-12 gap-3">
            <div className="col-span-12 lg:col-span-6">
              <BestSellingProducts data={productData} loading={productSales.loading && !productSales.data} error={productSales.error} onRetry={productSales.reload} />
            </div>
            <div className="col-span-12 lg:col-span-6">
              <SalesByCategory data={productData} loading={productSales.loading && !productSales.data} error={productSales.error} onRetry={productSales.reload} />
            </div>
          </div>
          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-12 lg:col-span-5">
              <div className="card h-full border border-base-300 bg-base-100 shadow-sm">
                <div className="flex items-center justify-between border-b border-base-300 px-4 py-3"><strong>Stock to watch</strong><Link className="link link-primary flex items-center gap-1 text-sm" to="/inventory">View inventory <ArrowRight className="size-4" aria-hidden="true" /></Link></div>
                {x.low_stock.length === 0 ? <Empty>All products are sufficiently stocked. ✔</Empty> : (
                  <table className="table table-xs"><tbody>{x.low_stock.map((p) => (
                    <tr key={p.id}><td>{p.name}</td><td className="money"><span className={`badge ${p.stock_qty === 0 ? 'badge-error' : 'badge-warning'}`}>{p.stock_qty === 0 ? 'Out of stock' : `${p.stock_qty} left`}</span></td></tr>))}</tbody></table>)}
                {x.low_stock_count > x.low_stock.length && <div className="border-t border-base-300 px-4 py-3 text-sm text-base-content/60">Showing {x.low_stock.length} of {x.low_stock_count}.</div>}
              </div>
            </div>
            <div className="col-span-12 lg:col-span-7">
              <div className="card h-full border border-base-300 bg-base-100 shadow-sm">
                <div className="flex items-center justify-between border-b border-base-300 px-4 py-3"><strong>Recent sales</strong><Link className="link link-primary flex items-center gap-1 text-sm" to="/sales">All sales <ArrowRight className="size-4" aria-hidden="true" /></Link></div>
                {x.recent_sales.length === 0 ? <Empty>No sales yet.</Empty> : (
                  <div className="overflow-x-auto"><table className="table table-xs"><tbody>{x.recent_sales.map((s) => (
                    <tr key={s.id}><td className="whitespace-nowrap">{s.txn_no}</td><td className="whitespace-nowrap">{formatDateTime(s.created_at)}</td><td>{s.cashier?.full_name}</td><td className="money font-semibold">{pesos(s.total_centavos)}</td></tr>))}</tbody></table></div>)}
              </div>
            </div>
          </div>
        </>
      )}
      {reportRequested && <SalesReportModal onClose={() => setReportRequested(false)} from={reportFrom} to={reportTo}
        profile={profile} report={report.data} startingDrawer={startingDrawer.data} endingDrawer={endingDrawer.data}
        loading={report.loading || startingDrawer.loading || endingDrawer.loading}
        error={report.error ?? startingDrawer.error ?? endingDrawer.error} isOwner />}
    </>
  );
}
