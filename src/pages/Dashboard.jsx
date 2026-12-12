import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, RefreshCw, ShoppingCart } from 'lucide-react';
import { api } from '../lib/api.js';
import { useFetch } from '../lib/hooks.js';
import { addDays, formatDateTime, todayYmd } from '../lib/format.js';
import { pesos } from '../lib/money.js';
import { uncostedNote } from '../lib/profit.js';
import { buildSalesTrend, buildSalesTrendPeriods } from '../lib/salesTrend.js';
import { isVoided, VoidedBadge } from '../components/VoidSale.jsx';
import { Empty, ErrorAlert } from '../components/Ui.jsx';
import { BarListSkeleton, DayBarsSkeleton, RecentSalesSkeleton, RestockSkeleton, TodaySkeleton, TrendSkeleton } from '../components/Skeletons.jsx';

const dateLabel = (day, options) => new Intl.DateTimeFormat('en-PH', { timeZone: 'UTC', ...options })
  .format(new Date(`${day}T12:00:00Z`));
const PERIODS = {
  daily: { label: 'Daily', detail: 'previous 30 days' },
  weekly: { label: 'Weekly', detail: 'previous 12 weeks' },
  monthly: { label: 'Monthly', detail: 'previous 12 months' },
};
const compactNumber = new Intl.NumberFormat('en-PH', { notation: 'compact', maximumFractionDigits: 1 });
const compactPesos = (centavos) => `₱${compactNumber.format(centavos / 100)}`;

function Panel({ title, detail, action, children }) {
  return (
    <section className="card h-full min-w-0 border border-base-300 bg-base-100">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-300 px-4 py-3">
        <div><h2 className="font-semibold">{title}</h2>{detail && <p className="text-sm text-base-content/70">{detail}</p>}</div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Loading, error and empty states shared by every chart. */
function ChartState({ source, skeleton, empty, children }) {
  if (source.loading && !source.data) return skeleton;
  if (source.error) return <div className="p-4"><ErrorAlert error={source.error} onRetry={source.reload} /></div>;
  return empty || children;
}

const NoSales = ({ children }) => (
  <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
    <span className="text-base-content/70">{children}</span>
    <Link className="btn btn-primary" to="/pos">Start selling</Link>
  </div>
);

function Today({ data }) {
  const payments = data.today_payment_totals ?? {};
  const profit = data.today_estimated_gross_profit_centavos;
  const note = uncostedNote(data.today_uncosted_sales_centavos);
  return (
    <section className="today-panel" aria-labelledby="today-heading">
      <h2 id="today-heading">Sales today</h2>
      <p className="today-total">{pesos(data.today_total_centavos)}</p>
      <p>{data.today_transactions ?? 0} {data.today_transactions === 1 ? 'sale' : 'sales'}</p>
      <dl>
        <div><dt>Estimated profit</dt><dd>{profit == null ? 'Add product costs to see this' : pesos(profit)}</dd></div>
        <div><dt>Cash, with Utang payments</dt><dd>{pesos(payments.cash ?? 0)}</dd></div>
        <div><dt>GCash / Maya</dt><dd>{pesos(payments.ewallet ?? 0)}</dd></div>
        <div><dt>Charged to Utang</dt><dd>{pesos(payments.utang ?? 0)}</dd></div>
      </dl>
      {profit != null && note && <p className="today-note">Profit: {note}</p>}
    </section>
  );
}

const InventoryLink = <Link className="link link-primary text-sm" to="/inventory">Open inventory</Link>;

function Restock({ data }) {
  if (!data) return <Panel title="Needs restocking" action={InventoryLink}><RestockSkeleton /></Panel>;
  const status = data.inventory_status;
  const segments = [
    { key: 'ok', label: 'In stock', value: status.available_count },
    { key: 'low', label: 'Low stock', value: status.low_stock_count },
    { key: 'out', label: 'Out of stock', value: status.out_of_stock_count },
  ];
  return (
    <Panel title="Needs restocking" action={InventoryLink}>
      <div className="px-4 pt-4">
        <div className="stock-strip" aria-hidden="true">
          {segments.filter((segment) => segment.value > 0).map((segment) => <span key={segment.key} className={`is-${segment.key}`} style={{ flexGrow: segment.value }} />)}
        </div>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {segments.map((segment) => <li key={segment.key} className="flex items-center gap-1.5">
            <span className={`stock-key is-${segment.key}`} aria-hidden="true" /><span>{segment.label}</span> <strong className="tabular-nums">{segment.value}</strong>
          </li>)}
        </ul>
      </div>
      {data.low_stock.length === 0 ? <Empty>All products are sufficiently stocked.</Empty> : (
        <ul className="mt-2 divide-y divide-base-300 px-4">{data.low_stock.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0 truncate">{p.name}</span>
            <span className={`badge shrink-0 ${p.stock_qty === 0 ? 'inventory-status-out' : 'inventory-status-low'}`}>{p.stock_qty === 0 ? 'Out of stock' : `${p.stock_qty} left`}</span>
          </li>))}</ul>)}
      {data.low_stock_count > data.low_stock.length && <p className="px-4 py-3 text-sm text-base-content/70">Showing {data.low_stock.length} of {data.low_stock_count}.</p>}
    </Panel>
  );
}

function DailySales({ rows, source }) {
  const max = Math.max(...rows.map((row) => row.total_centavos), 0);
  return (
    <Panel title="Daily sales summary" detail="Last 7 days, including today">
      <ChartState source={source} skeleton={<DayBarsSkeleton />} empty={max === 0 && <NoSales>No sales in the last 7 days.</NoSales>}>
        <div className="day-bars" role="img" aria-label={`Daily total sales for the last seven days. ${rows.map((row) => `${dateLabel(row.day, { weekday: 'long' })} ${pesos(row.total_centavos)}`).join(', ')}`}>
          {rows.map((row) => (
            <div key={row.day} className="day-bar" title={`${dateLabel(row.day, { weekday: 'short', month: 'short', day: 'numeric' })}: ${pesos(row.total_centavos)}`}>
              <span className="day-bar-track">
                <span>{compactPesos(row.total_centavos)}</span>
                <span className="day-bar-fill" style={{ height: `${max ? (row.total_centavos / max) * 85 : 0}%` }} />
              </span>
              <span>{dateLabel(row.day, { weekday: 'short' })}</span>
            </div>
          ))}
        </div>
      </ChartState>
    </Panel>
  );
}

function SalesTrend({ rows, today, source }) {
  const [period, setPeriod] = useState('daily');
  const series = buildSalesTrendPeriods(rows, period, today);
  const max = Math.max(...series.map((row) => row.total_centavos), 0);
  const { label, detail } = PERIODS[period];
  const top = (row) => 100 - (row.total_centavos / (max || 1)) * 100;
  // The drawing stretches to the panel; text stays in HTML so it never shrinks on a phone.
  const line = series.map((row, index) => `${index ? 'L' : 'M'} ${((index + .5) / series.length) * 100} ${top(row)}`).join(' ');
  const pointLabel = (day) => dateLabel(day, period === 'monthly' ? { month: 'short', year: 'numeric' } : { month: 'short', day: 'numeric' });
  return (
    <Panel title="Sales trend" detail={`Total sales, ${detail}`} action={
      <div className="join" role="group" aria-label="Sales trend period">
        {Object.entries(PERIODS).map(([value, item]) => (
          <button type="button" key={value} className={`btn btn-sm join-item ${period === value ? 'btn-primary' : 'btn-outline'}`}
            aria-pressed={period === value} onClick={() => setPeriod(value)}>{item.label}</button>
        ))}
      </div>}>
      <ChartState source={source} skeleton={<TrendSkeleton />} empty={max === 0 && <NoSales>No sales in this period.</NoSales>}>
        <div className="trend" role="img" aria-label={`${label} sales trend, ${detail}. Highest ${pesos(max)}.`}>
          <div className="trend-axis"><span>{compactPesos(max)}</span><span>{compactPesos(max / 2)}</span><span>₱0</span></div>
          <div className="trend-plot">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={line} vectorEffect="non-scaling-stroke" /></svg>
            {series.map((row, index) => (
              <span key={row.period_start} className={`trend-hit${index > series.length / 2 ? ' is-late' : ''}`}>
                <i style={{ top: `${top(row)}%` }} />
                <span className="trend-tip">{pointLabel(row.period_start)}<strong>{pesos(row.total_centavos)}</strong></span>
              </span>
            ))}
          </div>
          <div className="trend-days">{[0, Math.floor((series.length - 1) / 2), series.length - 1].map((index) => <span key={index}>{pointLabel(series[index].period_start)}</span>)}</div>
        </div>
      </ChartState>
    </Panel>
  );
}

function BarList({ rows }) {
  const max = Math.max(...rows.map((row) => row.value), 1);
  return (
    <ol className="grid gap-3 p-4">{rows.map((row) => (
      <li key={row.key} className="min-w-0">
        <span className="flex items-baseline justify-between gap-3"><span className="min-w-0 truncate" title={row.label}>{row.label}</span><strong className="shrink-0 tabular-nums">{row.text}</strong></span>
        <span className="bar-track"><span style={{ width: `${(row.value / max) * 100}%` }} /></span>
      </li>))}</ol>
  );
}

export default function Dashboard() {
  const d = useFetch(() => api('/api/dashboard'), []);
  const today = todayYmd();
  const trendFrom = addDays(today, -364);
  const trend = useFetch(() => api(`/api/reports/daily-sales?from=${trendFrom}&to=${today}`), [trendFrom, today]);
  const productSales = useFetch(() => api('/api/reports/product-sales'), []);
  const expiring = useFetch(() => api('/api/inventory/expiring'), []);
  const expiringRows = expiring.data?.data ?? [];
  const expiredCount = expiringRows.filter((row) => row.expired).length;
  const x = d.data?.data;
  const trendRows = buildSalesTrend(trend.data?.data ?? [], trendFrom, 365);
  const bestSellers = (productSales.data?.data?.products ?? []).map((row) => ({
    key: row.product_id ?? row.product_name, label: row.product_name, value: row.qty_sold, text: `${row.qty_sold} sold`,
  }));
  const categories = (productSales.data?.data?.categories ?? []).map((row) => ({
    key: row.category, label: row.category, value: Number(row.total_centavos), text: pesos(row.total_centavos),
  }));
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="page-title">Your store today</h1><p className="text-base-content/70">{dateLabel(today, { weekday: 'long', month: 'long', day: 'numeric' })}</p></div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-outline" onClick={() => { d.reload(); trend.reload(); productSales.reload(); expiring.reload(); }}
            disabled={d.loading || trend.loading || productSales.loading}><RefreshCw className="size-4" aria-hidden="true" />Refresh</button>
          <Link className="btn btn-primary" to="/pos"><ShoppingCart className="size-4" aria-hidden="true" />New sale</Link>
        </div>
      </div>
      <ErrorAlert error={d.error} onRetry={d.reload} />
      {expiringRows.length > 0 && <Link className="expiry-note" to="/inventory"><CalendarClock className="size-5" aria-hidden="true" />
        <span>{[expiredCount > 0 && `${expiredCount} ${expiredCount === 1 ? 'product has' : 'products have'} expired stock`,
          expiringRows.length > expiredCount && `${expiringRows.length - expiredCount} will expire within 30 days`].filter(Boolean).join(', ')}.</span><strong>Check them</strong></Link>}
      {(x || d.loading) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {x ? <Today data={x} /> : <TodaySkeleton />}
          <Restock data={x} />
          <DailySales rows={trendRows.slice(-7)} source={trend} />
          <SalesTrend rows={trendRows} today={today} source={trend} />
          <Panel title="Best-selling products" detail="By quantity, previous 30 days">
            <ChartState source={productSales} skeleton={<BarListSkeleton rows={10} />} empty={bestSellers.length === 0 && <Empty>No products sold in the previous 30 days.</Empty>}><BarList rows={bestSellers} /></ChartState>
          </Panel>
          <Panel title="Sales by category" detail="By amount, previous 30 days">
            <ChartState source={productSales} skeleton={<BarListSkeleton rows={7} />} empty={categories.length === 0 && <Empty>No sales by category in the previous 30 days.</Empty>}><BarList rows={categories} /></ChartState>
          </Panel>
          <div className="lg:col-span-2">
            <Panel title="Recent sales" action={<Link className="link link-primary text-sm" to="/sales">All sales</Link>}>
              {!x ? <RecentSalesSkeleton /> : x.recent_sales.length === 0 ? <Empty>No sales yet.</Empty> : (
                <ul className="divide-y divide-base-300 px-4">{x.recent_sales.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0"><span className="block">{formatDateTime(s.created_at)}</span><span className="block text-sm text-base-content/70"><span>{s.txn_no}</span>{s.cashier?.full_name && `, ${s.cashier.full_name}`}</span></span>
                    {isVoided(s) ? <span className="money"><s>{pesos(s.total_centavos)}</s> <VoidedBadge /></span> : <strong className="money">{pesos(s.total_centavos)}</strong>}
                  </li>))}</ul>)}
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}
