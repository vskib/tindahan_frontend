import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import Modal from './Modal.jsx';
import { ErrorAlert, Spin } from './Ui.jsx';
import { ReportSkeleton } from './Skeletons.jsx';
import { downloadReport } from '../lib/reportFiles.js';
import { buildSalesReport, cellText, isMoney } from '../lib/salesReport.js';

const OPTIONS_KEY = 'tindahan.report-options';
const TYPES = { pdf: 'PDF', excel: 'Excel' };
const ORIENTATIONS = { portrait: 'Portrait (tall)', landscape: 'Landscape (wide)' };

function savedOptions() {
  let saved = null;
  try { saved = JSON.parse(window.localStorage.getItem(OPTIONS_KEY)); } catch { /* start with the usual choice */ }
  return { type: saved?.type in TYPES ? saved.type : 'pdf', orientation: saved?.orientation in ORIENTATIONS ? saved.orientation : 'portrait' };
}

const Choice = ({ label, options, value, onChange }) => (
  <div>
    <p className="mb-1 font-medium">{label}</p>
    <div className="filter-pills" role="group" aria-label={label}>{Object.entries(options).map(([key, text]) => (
      <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>{text}</button>))}</div>
  </div>
);

function Section({ section }) {
  return (
    <section>
      <h3 className="font-semibold">{section.title}</h3>
      {section.note && <p className="mt-1 text-sm">{section.note}</p>}
      {section.rows.length === 0 ? <p className="mt-1 text-sm text-base-content/70">{section.empty}</p> : (
        <div className="report-scroll mt-2"><table className="report-table">
          <thead><tr>{section.columns.map((column) => <th key={column.label} className={column.right ? 'text-right' : ''}>{column.label}</th>)}</tr></thead>
          <tbody>{section.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => (
            <td key={j} className={`${section.columns[j].right ? 'money' : ''}${isMoney(cell) && cell.centavos < 0 ? ' text-error' : ''}`}>{cellText(cell)}</td>))}</tr>)}</tbody>
        </table></div>
      )}
    </section>
  );
}

export default function SalesReportModal({ onClose, from, to, period, profile, report, loading, error, isOwner }) {
  const [options, setOptions] = useState(savedOptions);
  const [saving, setSaving] = useState(false);
  const [fileError, setFileError] = useState(null);
  const content = useMemo(() => buildSalesReport({ report, from, to, period, profile, isOwner }), [report, from, to, period, profile, isOwner]);
  const ready = !loading && !error && Boolean(report);
  const choose = (key) => (value) => {
    const next = { ...options, [key]: value };
    setOptions(next);
    try { window.localStorage.setItem(OPTIONS_KEY, JSON.stringify(next)); } catch { /* only for convenience */ }
  };
  const download = async () => {
    setSaving(true); setFileError(null);
    try { await downloadReport(content, options); }
    catch (cause) { console.error(cause); setFileError('The file was not made. Check your internet, then try again.'); }
    setSaving(false);
  };
  return (
    <Modal title="Sales report" onClose={onClose} size="max-w-3xl"
      footer={<>
        <button type="button" className="btn btn-outline btn-secondary" onClick={() => window.print()} disabled={!ready}><Printer className="size-4" aria-hidden="true" />Print</button>
        <button type="button" className="btn btn-primary" onClick={download} disabled={!ready || saving}>
          {saving ? <Spin /> : <Download className="size-4" aria-hidden="true" />}Download {TYPES[options.type]}</button>
      </>}>
      <style>{`@media print { @page { size: A4 ${options.orientation}; margin: 12mm; } }`}</style>
      <div className="mb-5 flex flex-wrap gap-x-8 gap-y-3 border-b border-base-300 pb-5">
        <Choice label="File type" options={TYPES} value={options.type} onChange={choose('type')} />
        <Choice label="Paper direction" options={ORIENTATIONS} value={options.orientation} onChange={choose('orientation')} />
      </div>
      {fileError && <div role="alert" className="alert alert-error mb-4">{fileError}</div>}
      {loading && <ReportSkeleton tables={isOwner ? 3 : 2} />}
      <ErrorAlert error={error} />
      {ready && (
        <div className="sales-report-print space-y-5">
          <header>
            <div className="text-xl font-bold">{content.store}</div>
            <div className="text-sm text-base-content/70">{content.dates}. {content.preparedBy}.</div>
          </header>
          {content.sections.filter((section) => !section.fileOnly).map((section) => <Section key={section.title} section={section} />)}
          {content.sections.some((section) => section.fileOnly) && <p className="report-hide-print text-sm text-base-content/70">The downloaded file also has the stock of every product.</p>}
        </div>
      )}
    </Modal>
  );
}
