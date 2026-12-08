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
    doc.text(String(text), LEFT, y);
    y += options.gap ?? LINE_HEIGHT;
  };
  const period = report.from === report.to ? report.from : `${report.from} to ${report.to}`;

  addLine(report.storeName || 'TindaFlow', { bold: true, size: 18, gap: 9 });
  addLine('Daily / End-of-Day Sales Report', { bold: true, size: 14, gap: 8 });
  addLine(`Period: ${period}`);
  addLine(`Cashier / Owner: ${report.cashierName || '—'}`, { gap: 10 });

  addLine('CASH DRAWER RECONCILIATION', { bold: true, size: 12, gap: 8 });
  [
    ['Starting counter cash', report.openingCash],
    ['Cash sales', report.reconciliation.cash_sales_centavos],
    ['GCash / Maya sales', report.reconciliation.ewallet_sales_centavos],
    ['Utang charged', report.reconciliation.utang_charged_centavos],
    ['Utang payments collected (Hulog)', Number(report.reconciliation.hulog_cash_centavos ?? 0) + Number(report.reconciliation.hulog_ewallet_centavos ?? 0)],
    ['Hulog paid in cash', report.reconciliation.hulog_cash_centavos],
    ['Hulog paid via GCash / Maya', report.reconciliation.hulog_ewallet_centavos],
    ['Recorded cash expenses', report.reconciliation.business_expenses_centavos],
    ['Expected ending cash', report.expectedCash],
  ].forEach(([label, amount]) => addLine(`${label}: ${pesos(amount ?? 0)}`));
  if (report.countedCash != null) {
    addLine(`Actual cash counted: ${pesos(report.countedCash)}`);
    addLine(`Difference: ${pesos(report.countedCash - report.expectedCash)}`, { gap: 10 });
  } else {
    y += 3;
  }

  addLine('PROFIT SUMMARY', { bold: true, size: 12, gap: 8 });
  addLine(`Gross revenue: ${pesos(report.grossRevenue)}`);
  addLine(`Cost of goods: ${report.profitComplete ? pesos(report.costOfGoods) : 'Cost data incomplete'}`);
  addLine(`Net profit: ${report.profitComplete ? pesos(report.netProfit) : 'Cost data incomplete'}`, { gap: 10 });

  addLine('TOP-SELLING PRODUCTS', { bold: true, size: 12, gap: 8 });
  if (report.topProducts.length) {
    report.topProducts.forEach((product, index) => addLine(`${index + 1}. ${product.product_name} — ${product.qty_sold} sold (${pesos(product.total_centavos)})`));
  } else addLine('No products sold in this period.');

  y += 3;
  addLine('LOW-STOCK ITEMS TO RESTOCK', { bold: true, size: 12, gap: 8 });
  if (report.lowStock.length) {
    report.lowStock.forEach((product) => addLine(`${product.name} — ${product.stock_qty} left (restock at ${product.low_stock_threshold})`));
  } else addLine('No low-stock items.');

  doc.setProperties({ title: `${report.storeName || 'TindaFlow'} Sales Report`, subject: period, creator: 'TindaFlow' });
  doc.save(FILE_NAME);
}
