import { formatDay } from './format.js';
import { pesos } from './money.js';
import { summarizeProfit, uncostedNote } from './profit.js';

// One description of the sales report, used for the screen, the printout, the PDF and the Excel file, so they always agree.
// A cell is text, a plain number, null (nothing to show), or money({ centavos }).
export const money = (centavos) => ({ centavos: Number(centavos ?? 0) });
export const isMoney = (cell) => cell !== null && typeof cell === 'object';
export const cellText = (cell) => (cell == null ? '—' : isMoney(cell) ? pesos(cell.centavos) : String(cell));

const left = (label) => ({ label });
const right = (label) => ({ label, right: true });
const PERIOD_TITLES = { day: 'Sales by day', week: 'Sales by week', month: 'Sales by month' };
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const differenceText = (centavos) => (centavos === 0 ? 'Balanced' : `${centavos > 0 ? 'Over' : 'Short'} by ${pesos(Math.abs(centavos))}`);

/** Counted minus expected, or null when nobody counted the cash that day. */
export const cashDifference = (day) => (day.counted_cash_centavos == null ? null : day.counted_cash_centavos - day.expected_cash_centavos);

function cashSection(days, isOneDay) {
  if (isOneDay) {
    const day = days[0];
    if (!day) return { title: 'Cash drawer', columns: [left('Item'), right('Amount')], rows: [], empty: 'No cash was recorded on this day.' };
    const difference = cashDifference(day);
    return {
      title: 'Cash drawer', columns: [left('Item'), right('Amount')],
      note: difference == null ? 'The cash was not counted on this day.' : differenceText(difference),
      rows: [
        ['Opening cash', money(day.opening_cash_centavos)],
        ['Cash sales', money(day.cash_sales_centavos)],
        ['Utang payments in cash', money(day.hulog_cash_centavos)],
        ['Cash added', money(day.cash_added_centavos)],
        ['Refunds', money(-day.cash_refunds_centavos)],
        ['Business expenses', money(-day.cash_expenses_centavos)],
        ['Cash taken out', money(-day.cash_taken_centavos)],
        ['Cash there should be', money(day.expected_cash_centavos)],
        ['Cash counted', day.counted_cash_centavos == null ? null : money(day.counted_cash_centavos)],
        ['Difference', difference == null ? null : money(difference)],
      ],
    };
  }
  const counted = days.filter((day) => cashDifference(day) != null);
  return {
    title: 'Cash drawer by day',
    columns: [left('Date'), right('Opening'), right('Cash in'), right('Cash out'), right('Should be'), right('Counted'), right('Difference')],
    note: !days.length ? null : counted.length === 0 ? 'The cash was not counted on these days.'
      : `Counted on ${counted.length} of ${plural(days.length, 'day')}. All counted days together: ${differenceText(counted.reduce((sum, day) => sum + cashDifference(day), 0))}.`,
    empty: 'No cash was recorded on these days.',
    rows: days.map((day) => {
      const difference = cashDifference(day);
      return [
        formatDay(day.date), money(day.opening_cash_centavos),
        money(day.cash_sales_centavos + day.hulog_cash_centavos + day.cash_added_centavos),
        money(-(day.cash_refunds_centavos + day.cash_expenses_centavos + day.cash_taken_centavos)),
        money(day.expected_cash_centavos),
        difference == null ? 'Not counted' : money(day.counted_cash_centavos), difference == null ? null : money(difference),
      ];
    }),
  };
}

export function buildSalesReport({ report, from, to, period, profile, isOwner }) {
  const rows = report?.data ?? [];
  const totals = report?.reconciliation ?? {};
  const { revenue, uncosted, grossProfit, costOfGoods } = summarizeProfit(rows);
  const expenses = Number(totals.business_expenses_centavos ?? 0);
  const inventory = report?.inventory;
  const sections = [{
    title: isOwner ? 'Sales and profit' : 'Your sales',
    columns: [left('Item'), right('Amount')],
    note: !isOwner ? null : grossProfit == null ? 'Profit cannot be shown because no sold item has a recorded cost.' : uncostedNote(uncosted),
    rows: [
      ['Total sales', money(revenue)],
      ['Number of sales', rows.reduce((sum, row) => sum + Number(row.txn_count ?? 0), 0)],
      ...(isOwner ? [
        ['Cost of goods sold (Puhunan)', costOfGoods == null ? null : money(costOfGoods)],
        ['Business expenses', money(expenses)],
        ['Net profit (Tubo)', grossProfit == null ? null : money(grossProfit - expenses)],
      ] : []),
      ['Cash sales', money(totals.cash_sales_centavos)],
      ['GCash / Maya sales', money(totals.ewallet_sales_centavos)],
      ['Charged to Utang', money(totals.utang_charged_centavos)],
      ['Utang payments in cash', money(totals.hulog_cash_centavos)],
      ['Utang payments by GCash / Maya', money(totals.hulog_ewallet_centavos)],
    ],
  }];
  if (isOwner) sections.push(cashSection(report?.cash_days ?? [], from === to));
  if (from !== to) sections.push({
    title: PERIOD_TITLES[period],
    columns: [left(period === 'month' ? 'Month' : period === 'week' ? 'Week starting' : 'Date'), right('Sales made'), right('Items sold'), right('Total sales'),
      ...(isOwner ? [right('Profit'), right('Expenses'), right('Net profit')] : [])],
    empty: 'No sales on these dates.',
    rows: rows.map((row) => [
      period === 'month' ? row.period_start.slice(0, 7) : formatDay(row.period_start), Number(row.txn_count ?? 0), Number(row.qty_sold ?? 0), money(row.total_centavos),
      ...(isOwner ? [
        row.estimated_gross_profit_centavos == null ? null : money(row.estimated_gross_profit_centavos), money(row.expense_total_centavos),
        row.net_profit_centavos == null ? null : money(row.net_profit_centavos),
      ] : []),
    ]),
  });
  sections.push({
    title: 'Best sellers', columns: [left('Product'), right('Items sold'), right('Total sales')], empty: 'No products sold on these dates.',
    rows: (report?.top_products ?? []).map((product) => [product.product_name, Number(product.qty_sold), money(product.total_centavos)]),
  });
  if (isOwner) sections.push({
    title: 'Items to restock', columns: [left('Product'), right('Left'), right('Alert at')], empty: 'Nothing needs restocking now.',
    rows: (report?.low_stock ?? []).map((product) => [product.name, Number(product.stock_qty), Number(product.low_stock_threshold)]),
  });
  if (isOwner && inventory) sections.push({
    title: 'Stock', fileOnly: true, empty: 'No products yet.',
    columns: [left('Product'), right('At the start'), right('At the end'), right('Change'), right('Now'), left('Status')],
    rows: inventory.products.map((product) => [
      product.name, product.starting_qty, product.ending_qty, product.ending_qty - product.starting_qty, product.current_qty, product.is_active ? 'Active' : 'Archived',
    ]),
  });
  return {
    store: profile?.store_name || 'TindaFlow',
    title: 'Sales report',
    dates: from === to ? formatDay(from) : `${formatDay(from)} to ${formatDay(to)}`,
    preparedBy: `Prepared by ${profile?.full_name || '—'}${isOwner ? '' : ', own sales only'}`,
    fileName: `TindaFlow-sales-${from}${from === to ? '' : `-to-${to}`}`,
    sections,
  };
}
