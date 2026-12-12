import { pesos } from '../lib/money.js';

const FILE_NAME = 'TindaFlow-Sales-Report.pdf';
const LEFT = 18;
const LINE_HEIGHT = 7;

export async function generateSalesReportPdf(report) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ format: 'a4', unit: 'mm' });
  let y = 20;
  const addLine = (text, options = {}) => {
    if (y > 275) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', options.bold ? 'bold' : 'normal');
    doc.setFontSize(options.size ?? 10);
    // The PDF's built-in font has no peso sign and would print a wrong character instead.
    doc.text(String(text).replaceAll('₱', 'PHP '), LEFT, y);
    y += options.gap ?? LINE_HEIGHT;
  };
  const period = report.from === report.to ? report.from : `${report.from} to ${report.to}`;

  addLine(report.storeName || 'TindaFlow', { bold: true, size: 18, gap: 9 });
  addLine('Daily / End-of-Day Sales Report', { bold: true, size: 14, gap: 8 });
  addLine(`Period: ${period}`);
  addLine(`Cashier / Owner: ${report.cashierName || '—'}`, { gap: 10 });

  addLine('Cash drawer', { bold: true, size: 12, gap: 8 });
  [
    ['Starting counter cash', report.openingCash],
    ['Cash sales', report.reconciliation.cash_sales_centavos],
    ['GCash / Maya sales', report.reconciliation.ewallet_sales_centavos],
    ['Utang charged', report.reconciliation.utang_charged_centavos],
    ['Utang payments collected', Number(report.reconciliation.hulog_cash_centavos ?? 0) + Number(report.reconciliation.hulog_ewallet_centavos ?? 0)],
    ['Utang payments in cash', report.reconciliation.hulog_cash_centavos],
    ['Utang payments by GCash / Maya', report.reconciliation.hulog_ewallet_centavos],
    ['Recorded cash expenses', report.reconciliation.business_expenses_centavos],
    ['Expected ending cash', report.expectedCash],
  ].forEach(([label, amount]) => addLine(`${label}: ${pesos(amount ?? 0)}`));
  if (report.countedCash != null) {
    addLine(`Actual cash counted: ${pesos(report.countedCash)}`);
    addLine(`Difference: ${pesos(report.countedCash - report.expectedCash)}`, { gap: 10 });
  } else {
    y += 3;
  }

  addLine(report.isOwner ? 'Profit summary' : 'Sales summary', { bold: true, size: 12, gap: 8 });
  addLine(`Total sales: ${pesos(report.grossRevenue)}`);
  if (report.isOwner) {
    addLine(`Cost of goods: ${report.costOfGoods == null ? 'Unavailable' : pesos(report.costOfGoods)}`);
    addLine(`Net profit: ${report.netProfit == null ? 'Unavailable' : pesos(report.netProfit)}`);
    if (report.profitNote) addLine(report.profitNote, { size: 9 });
  }
  y += 3;

  addLine('Top-selling products', { bold: true, size: 12, gap: 8 });
  if (report.topProducts.length) {
    report.topProducts.forEach((product, index) => addLine(`${index + 1}. ${product.product_name} — ${product.qty_sold} sold (${pesos(product.total_centavos)})`));
  } else addLine('No products sold in this period.');

  y += 3;
  addLine('Items to restock', { bold: true, size: 12, gap: 8 });
  if (report.lowStock.length) {
    report.lowStock.forEach((product) => addLine(`${product.name} — ${product.stock_qty} left (restock at ${product.low_stock_threshold})`));
  } else addLine('No low-stock items.');

  doc.setProperties({ title: `${report.storeName || 'TindaFlow'} Sales Report`, subject: period, creator: 'TindaFlow' });
  doc.save(FILE_NAME);
}
