import { beforeEach, describe, expect, it, vi } from 'vitest';

const pdfState = vi.hoisted(() => ({ textCalls: [] }));

vi.mock('jspdf', () => ({
  jsPDF: vi.fn(function () {
    pdfState.textCalls = [];
    return {
      addPage: vi.fn(),
      save: vi.fn(),
      setFont: vi.fn(),
      setFontSize: vi.fn(),
      setProperties: vi.fn(),
      text: vi.fn((text) => { pdfState.textCalls.push(text); }),
    };
  }),
}));

import { generateSalesReportPdf } from './generateSalesReportPdf.js';

describe('generateSalesReportPdf', () => {
  beforeEach(() => {
    pdfState.textCalls = [];
  });

  it('downloads a PDF with cash, profit, best-seller, and restock summaries', async () => {
    const { jsPDF } = await import('jspdf');
    await generateSalesReportPdf({
      storeName: 'TindaFlow Test Store',
      cashierName: 'Aling Nena',
      from: '2026-12-09',
      to: '2026-12-09',
      reconciliation: {
        cash_sales_centavos: 10000,
        ewallet_sales_centavos: 4000,
        utang_charged_centavos: 2500,
        hulog_cash_centavos: 500,
        hulog_ewallet_centavos: 200,
        business_expenses_centavos: 300,
      },
      openingCash: 50000,
      expectedCash: 60200,
      countedCash: 60000,
      grossRevenue: 16500,
      costOfGoods: 11000,
      netProfit: 5200,
      isOwner: true,
      profitNote: '₱50.00 in sales is not included because those items have no recorded cost.',
      topProducts: [{ product_id: 'p1', product_name: 'Pandesal', qty_sold: 5, total_centavos: 2500 }],
      lowStock: [{ name: 'Gatas', stock_qty: 2, low_stock_threshold: 5 }],
    });

    const doc = jsPDF.mock.results[0].value;
    const text = pdfState.textCalls.join('\n');
    expect(doc.save).toHaveBeenCalledWith('TindaFlow-Sales-Report.pdf');
    expect(text).toContain('TindaFlow Test Store');
    expect(text).toContain('Utang payments collected');
    expect(text).toContain('Expected ending cash');
    expect(text).toContain('Net profit');
    expect(text).toContain('PHP 50.00 in sales is not included');
    expect(text).not.toContain('₱');
    expect(text).toContain('Pandesal');
    expect(text).toContain('Gatas');
  });
});
