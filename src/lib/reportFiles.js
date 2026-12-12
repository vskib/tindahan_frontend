import { cellText, isMoney } from './salesReport.js';

// The libraries that write the files are large, so they are downloaded only when someone asks for a file.

/** The PDF's built-in letters have no peso sign or long minus and would print a wrong character instead. */
const pdfText = (text) => String(text).replaceAll('₱', 'PHP ').replaceAll('−', '-');

export async function createReportPdf(report, orientation) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ format: 'a4', unit: 'mm', orientation });
  const margin = 14;
  const height = doc.internal.pageSize.getHeight();
  const width = doc.internal.pageSize.getWidth();
  const write = (text, y, size, style = 'normal') => {
    doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(17, 24, 39);
    const lines = doc.splitTextToSize(pdfText(text), width - 2 * margin);
    doc.text(lines, margin, y);
    return y + lines.length * size * 0.42;
  };
  let y = write(report.store, 18, 18, 'bold') + 1;
  y = write(`${report.title}, ${report.dates}`, y, 12) + 0.5;
  y = write(report.preparedBy, y, 10) + 5;
  for (const section of report.sections) {
    if (y > height - 42) { doc.addPage(); y = 18; }   // never leave a heading alone at the bottom
    y = write(section.title, y, 12, 'bold');
    if (section.note) y = write(section.note, y + 0.5, 10);
    if (!section.rows.length) { y = write(section.empty, y + 1, 10) + 6; continue; }
    autoTable(doc, {
      startY: y, margin: { left: margin, right: margin, bottom: 16 }, theme: 'striped', rowPageBreak: 'avoid',
      head: [section.columns.map((column) => ({ content: column.label, styles: { halign: column.right ? 'right' : 'left' } }))],
      body: section.rows.map((row) => row.map((cell) => pdfText(cellText(cell)))),
      styles: { font: 'helvetica', fontSize: 9, cellPadding: 1.8, textColor: [17, 24, 39], overflow: 'linebreak' },
      headStyles: { fillColor: [17, 60, 43], textColor: 255 },
      columnStyles: Object.fromEntries(section.columns.map((column, i) => [i, { halign: column.right ? 'right' : 'left' }])),
    });
    y = doc.lastAutoTable.finalY + 9;
  }
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(75, 85, 99);
    doc.text(`Page ${page} of ${pages}`, width - margin, height - 8, { align: 'right' });
  }
  doc.setProperties({ title: `${report.store} ${report.title}`, subject: report.dates, creator: 'TindaFlow' });
  return doc.output('blob');
}

const BOLD = { fontWeight: 'bold' };
/** Money is written as a real number, so Excel can add it up. */
export const excelCell = (cell) => (cell == null ? null
  : isMoney(cell) ? { value: cell.centavos / 100, type: Number, format: '#,##0.00' }
    : typeof cell === 'number' ? { value: cell, type: Number }
      : { value: String(cell), type: String });
const excelWidth = (columns, rows) => columns.map((column, i) => ({
  width: Math.min(48, Math.max(column.label.length, ...rows.slice(0, 500).map((row) => cellText(row[i]).length)) + 3),
}));
export const excelTable = (columns, rows) => [
  columns.map((column) => ({ value: column.label, type: String, align: column.right ? 'right' : 'left', textColor: '#FFFFFF', backgroundColor: '#113C2B', ...BOLD })),
  ...rows.map((row) => row.map((cell, i) => (typeof cell === 'string' && columns[i].right ? { ...excelCell(cell), align: 'right' } : excelCell(cell)))),
];

/** Makes every column fit on one page when the file is printed from Excel. The library has no setting for it. */
export const FIT_TO_PAGE = {
  files: { transform: { 'xl/worksheets/sheet{id}.xml': { transform: (xml) => xml
    .replace(/<worksheet[^>]*>/, '$&<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>')
    .replace('<pageSetup ', '<pageSetup fitToWidth="1" fitToHeight="0" ') } } },
};

/** One sheet for each part of the report. */
export function reportSheets(report, orientation) {
  return report.sections.map((section) => {
    const top = [
      [{ value: report.store, type: String, fontSize: 14, ...BOLD }],
      [{ value: `${section.title}, ${report.dates}`, type: String, ...BOLD }],
      [{ value: report.preparedBy, type: String }],
      ...(section.note ? [[{ value: section.note, type: String }]] : []),
      [null],
    ];
    const hasMoney = section.rows.some((row) => row.some(isMoney));
    if (hasMoney) top[2] = [{ value: `${report.preparedBy}. Amounts are in pesos.`, type: String }];
    return {
      sheet: section.title.slice(0, 31), orientation, columns: excelWidth(section.columns, section.rows),
      data: [...top, ...(section.rows.length ? excelTable(section.columns, section.rows) : [[{ value: section.empty, type: String }]])],
    };
  });
}

export async function createExcel(sheets) {
  const { default: writeExcelFile } = await import('write-excel-file/browser');
  return writeExcelFile(sheets, { features: [FIT_TO_PAGE] }).toBlob();
}

export function saveFile(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);   // phones can start the download late
}

export async function downloadReport(report, { type, orientation }) {
  if (type === 'excel') saveFile(await createExcel(reportSheets(report, orientation)), `${report.fileName}.xlsx`);
  else saveFile(await createReportPdf(report, orientation), `${report.fileName}.pdf`);
}
