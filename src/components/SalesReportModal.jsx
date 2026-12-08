import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import Modal from './Modal.jsx';
import { ErrorAlert, Loading } from './Ui.jsx';
import { pesos } from '../lib/money.js';
import { generateSalesReportPdf } from '../utils/generateSalesReportPdf.js';

export default function SalesReportModal({ onClose, from, to, profile, report, startingDrawer, endingDrawer, loading, error, isOwner }) {
  const [generating, setGenerating] = useState(false);
  const [pdfError, setPdfError] = useState(null);
  const reportData = report?.data ?? [];
  const reconciliation = report?.reconciliation ?? {};
  const grossRevenue = reportData.reduce((sum, row) => sum + Number(row.total_centavos ?? 0), 0);
  const profitComplete = isOwner && reportData.every((row) => row.profit_complete === true);
  const grossProfit = reportData.reduce((sum, row) => sum + Number(row.estimated_gross_profit_centavos ?? 0), 0);
  const expenses = Number(reconciliation.business_expenses_centavos ?? 0);
  const costOfGoods = grossRevenue - grossProfit;
  const netProfit = grossProfit - expenses;
  const openingCash = Number(startingDrawer?.data?.opening_cash_centavos ?? 0);
  const expectedCash = openingCash
    + Number(reconciliation.cash_sales_centavos ?? 0)
    + Number(reconciliation.hulog_cash_centavos ?? 0)
    - expenses;
  const countedCash = endingDrawer?.data?.counted_cash_centavos ?? null;
  const rangeLabel = from === to ? from : `${from} to ${to}`;
  const topProducts = report?.top_products ?? [];
  const lowStock = report?.low_stock ?? [];
  const pdfReport = {
    storeName: profile?.store_name || 'TindaFlow',
    cashierName: profile?.full_name || '—',
    from,
    to,
    reconciliation,
    openingCash,
    expectedCash,
    countedCash,
    grossRevenue,
    costOfGoods,
    netProfit,
    profitComplete,
    topProducts,
    lowStock,
  };
  const downloadPdf = async () => {
    setGenerating(true);
    setPdfError(null);
    try {
      await generateSalesReportPdf(pdfReport);
    } catch (generationError) {
      setPdfError(generationError.message);
    } finally {
      setGenerating(false);
    }
  };
  const printReport = () => window.print();

  return (
    <Modal title="Sales report · Ulat ng Benta" onClose={onClose} size="max-w-3xl"
      footer={<>
        <button type="button" className="btn btn-outline btn-secondary report-hide-print" onClick={printReport} disabled={loading || Boolean(error)}>
          <Printer className="size-4" aria-hidden="true" />Print report
        </button>
        <button type="button" className="btn btn-primary report-hide-print" onClick={downloadPdf} disabled={loading || Boolean(error) || generating}>
          <Download className="size-4" aria-hidden="true" />{generating ? 'Preparing PDF…' : 'Download PDF'}
        </button>
        <button type="button" className="btn btn-ghost report-hide-print" onClick={onClose}>Close</button>
      </>}>
      {loading && <Loading variant="detail" />}
      <ErrorAlert error={error} />
      {!loading && !error && (
        <div className="sales-report-print space-y-5">
          {pdfError && <div role="alert" className="alert alert-error report-hide-print">{pdfError}</div>}
          <header className="border-b border-base-300 pb-3">
            <div className="text-xl font-bold text-slate-900">{profile?.store_name || 'TindaFlow'}</div>
            <div className="text-sm text-base-content/60">{rangeLabel} · Prepared by {profile?.full_name || '—'}</div>
          </header>
          <section>
            <h3 className="mb-2 font-semibold">Cash drawer reconciliation</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                ['Starting counter cash', openingCash],
                ['Total cash sales', reconciliation.cash_sales_centavos],
                ['Total GCash / Maya sales', reconciliation.ewallet_sales_centavos],
                ['Total Utang charged', reconciliation.utang_charged_centavos],
                ['Utang payments collected · Hulog', Number(reconciliation.hulog_cash_centavos ?? 0) + Number(reconciliation.hulog_ewallet_centavos ?? 0)],
                ['Hulog paid in cash', reconciliation.hulog_cash_centavos],
                ['Hulog paid via GCash / Maya', reconciliation.hulog_ewallet_centavos],
                ['Recorded cash expenses', reconciliation.business_expenses_centavos],
                ['Expected ending cash', expectedCash],
                ['Actual cash counted', countedCash],
              ].map(([label, value]) => <div key={label} className="flex justify-between gap-2 rounded-md bg-slate-50 px-3 py-2 text-sm">
                <span>{label}</span><strong className="tabular-nums">{value == null ? '—' : pesos(value)}</strong>
              </div>)}
            </div>
            {countedCash != null && <p className={`mt-2 text-sm font-semibold tabular-nums ${countedCash === expectedCash ? 'text-success' : countedCash > expectedCash ? 'text-primary' : 'text-error'}`}>
              {countedCash === expectedCash ? 'Balanced' : countedCash > expectedCash ? 'Over' : 'Short'} · {pesos(Math.abs(countedCash - expectedCash))}
            </p>}
          </section>
          <section>
            <h3 className="mb-2 font-semibold">Profit summary</h3>
            <div className="grid gap-2 sm:grid-cols-3">
              <ReportAmount label="Gross revenue" value={grossRevenue} />
              <ReportAmount label="Cost of goods · Puhunan" value={profitComplete ? costOfGoods : null} />
              <ReportAmount label="Net profit · Tubo" value={profitComplete ? netProfit : null} />
            </div>
            {isOwner && !profitComplete && <p className="mt-2 text-xs text-base-content/60">Profit is unavailable because one or more products have no recorded cost.</p>}
          </section>
          <section>
            <h3 className="mb-2 font-semibold">Top-selling products</h3>
            {topProducts.length ? <ol className="grid gap-1 sm:grid-cols-2">{topProducts.map((product, index) => (
              <li key={product.product_id ?? product.product_name} className="flex justify-between gap-2 rounded-md border border-base-300 px-3 py-2 text-sm">
                <span>{index + 1}. {product.product_name} · {product.qty_sold} sold</span><strong className="tabular-nums">{pesos(product.total_centavos)}</strong>
              </li>
            ))}</ol> : <p className="text-sm text-base-content/60">No products sold in this period.</p>}
          </section>
          <section>
            <h3 className="mb-2 font-semibold">Low-stock items · Bibilhin</h3>
            {lowStock.length ? <ul className="grid gap-1 sm:grid-cols-2">{lowStock.map((product) => (
              <li key={product.name} className="flex justify-between gap-2 rounded-md border border-base-300 px-3 py-2 text-sm">
                <span>{product.name}</span><strong>{product.stock_qty} left · restock at {product.low_stock_threshold}</strong>
              </li>
            ))}</ul> : <p className="text-sm text-base-content/60">No low-stock items.</p>}
          </section>
        </div>
      )}
    </Modal>
  );
}

function ReportAmount({ label, value }) {
  return <div className="rounded-md border border-base-300 p-3">
    <span className="block text-xs text-base-content/60">{label}</span>
    <strong className="mt-1 block text-lg tabular-nums">{value == null ? 'Unavailable' : pesos(value)}</strong>
  </div>;
}
