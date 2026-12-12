// @vitest-environment node
import { expect, it, vi } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import writeNode from 'write-excel-file/node';

vi.mock('./api.js', () => ({ api: vi.fn() }));

import { buildSalesReport, cellText } from './salesReport.js';
import { FIT_TO_PAGE, createReportPdf, reportSheets } from './reportFiles.js';
import { backupSheets } from './backup.js';

const day = (date, extra) => ({
  date, opening_cash_centavos: 10000, cash_sales_centavos: 50000, hulog_cash_centavos: 0, cash_added_centavos: 0,
  cash_refunds_centavos: 0, cash_expenses_centavos: 0, cash_taken_centavos: 40000, expected_cash_centavos: 20000, counted_cash_centavos: 20000, ...extra,
});
const report = {
  data: [{ period_start: '2026-12-07', txn_count: 9, qty_sold: 30, total_centavos: 100000, estimated_gross_profit_centavos: 20000, expense_total_centavos: 0, net_profit_centavos: 20000 }],
  reconciliation: { cash_sales_centavos: 100000 },
  cash_days: [day('2026-12-07'), day('2026-12-08', { counted_cash_centavos: 19000 }), day('2026-12-09', { counted_cash_centavos: null })],
  top_products: Array.from({ length: 60 }, (_, i) => ({ product_name: `Kape ${i} ₱`, qty_sold: 3, total_centavos: 3000 })),
  low_stock: [], inventory: { products: [{ name: 'Kape', starting_qty: 10, ending_qty: 7, current_qty: 7, is_active: true }] },
};
const build = (extra) => buildSalesReport({ report, from: '2026-12-07', to: '2026-12-09', period: 'week', profile: { store_name: 'Che', full_name: 'Ana' }, isOwner: true, ...extra });

it('compares each day’s count with that day’s cash, so a week is not called over or short by mistake', () => {
  const cash = build().sections.find((section) => section.title === 'Cash drawer by day');
  expect(cash.note).toBe('Counted on 2 of 3 days. All counted days together: Short by ₱10.00.');
  expect(cash.rows.map((row) => cellText(row.at(-1)))).toEqual(['₱0.00', '-₱10.00', '—']);
});

it('does not show the shared drawer, profit or stock to a cashier', () => {
  expect(build({ isOwner: false }).sections.map((section) => section.title)).toEqual(['Your sales', 'Sales by week', 'Best sellers']);
});

it('makes a PDF in the chosen paper direction', async () => {
  for (const [orientation, size] of [['portrait', /MediaBox \[0 0 595\.\d+ 841\.\d+\]/], ['landscape', /MediaBox \[0 0 841\.\d+ 595\.\d+\]/]]) {
    const text = Buffer.from(await (await createReportPdf(build(), orientation)).arrayBuffer()).toString('latin1');
    expect(text.startsWith('%PDF')).toBe(true);
    expect(text).toMatch(size);
    expect((text.match(/\/Type \/Page\b/g) ?? []).length).toBeGreaterThan(1);
  }
});

it('makes an Excel file with real numbers, the chosen paper direction and a sheet for each part', async () => {
  const files = unzipSync(new Uint8Array(await writeNode(reportSheets(build(), 'landscape'), { features: [FIT_TO_PAGE] }).toBuffer()));
  const read = (name) => strFromU8(files[name]);
  expect(read('xl/workbook.xml')).toContain('name="Stock"');
  expect(read('xl/worksheets/sheet1.xml')).toMatch(/<pageSetUpPr fitToPage="1"\/>.*fitToHeight="0"[^>]*orientation="landscape"/);
  expect(read('xl/worksheets/sheet1.xml')).toContain('<v>1000</v>');
});

it('writes a backup people can read, with names next to the ids and Philippine time', () => {
  const sheets = backupSheets({
    products: [{ id: 'p1', name: 'Kape', price_centavos: 1250, created_at: '2026-12-11T17:00:00+00:00', is_active: true }],
    product_costs: [{ product_id: 'p1', cost_centavos: 1000 }],
  });
  expect(sheets[0].data[1].map((cell) => cell.value)).toEqual(['p1', 'Kape', 12.5, '2026-12-12 01:00:00', 'Yes']);
  expect(sheets[1].data.map((row) => row.map((cell) => cell.value))).toEqual([['Product', 'Product id', 'Cost (pesos)'], ['Kape', 'p1', 10]]);
});
