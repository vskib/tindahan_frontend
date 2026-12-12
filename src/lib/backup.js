import { api } from './api.js';
import { todayYmd } from './format.js';
import { createExcel, excelTable, saveFile } from './reportFiles.js';
import { money } from './salesReport.js';

// What the owner can keep outside the app: every record, in one Excel file with a sheet for each kind.
// The ids are kept so the records can be put back; the names next to them are for people.
const SHEETS = {
  products: 'Products', product_costs: 'Product costs', product_categories: 'Categories',
  sales: 'Sales', sale_items: 'Sold items', sale_item_costs: 'Sold item costs', sale_voids: 'Voided sales',
  customers: 'Utang customers', credit_ledger: 'Utang and payments', inventory_movements: 'Stock changes',
  business_expenses: 'Expenses', cash_drawers: 'Cash counts', cash_movements: 'Cash in and out', profiles: 'Staff',
};
const LAST_KEY = 'tindahan.last-backup';
const MAX_CELL = 32_000;   // Excel refuses longer text

async function loadTable(table) {
  const rows = [];
  let after = null;
  do {
    const part = await api(`/api/backup/${table}${after ? `?after=${encodeURIComponent(after)}` : ''}`);
    rows.push(...part.data);
    after = part.next;
  } while (after);
  return rows;
}

const local = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Manila', dateStyle: 'short', timeStyle: 'medium' });   // 2026-12-31 23:59:59
function backupCell(column, value) {
  if (value == null) return null;
  if (column.endsWith('_centavos')) return money(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return value;
  if (typeof value === 'object') return JSON.stringify(value).slice(0, MAX_CELL);
  return /^\d{4}-\d\d-\d\dT/.test(value) ? local.format(new Date(value)) : String(value).slice(0, MAX_CELL);
}
const heading = (column) => {
  const text = column.replace(/_centavos$/, ' (pesos)').replace(/_/g, ' ');
  return text[0].toUpperCase() + text.slice(1);
};

export function backupSheets(tables) {
  const nameOf = (table, key) => new Map((tables[table] ?? []).map((row) => [row.id, row[key]]));
  const [products, customers, people, sales] = [nameOf('products', 'name'), nameOf('customers', 'name'), nameOf('profiles', 'full_name'), nameOf('sales', 'txn_no')];
  const names = { product_id: products, customer_id: customers, sale_id: sales, cashier_id: people, created_by: people, voided_by: people, updated_by: people, approved_by: people };
  return Object.entries(SHEETS).map(([table, sheet]) => {
    const rows = tables[table] ?? [];
    const fields = Object.keys(rows[0] ?? {}).flatMap((column) => (names[column]
      ? [{ label: heading(column.replace(/_id$/, '')), read: (row) => names[column].get(row[column]) ?? null }, { label: heading(column), read: (row) => row[column] ?? null }]
      : [{ label: heading(column), right: column.endsWith('_centavos'), read: (row) => backupCell(column, row[column]) }]));
    return {
      sheet, stickyRowsCount: rows.length ? 1 : undefined, columns: fields.map(({ label }) => ({ width: Math.max(14, label.length + 3) })),
      data: rows.length ? excelTable(fields, rows.map((row) => fields.map(({ read }) => read(row)))) : [[{ value: 'No records yet.', type: String }]],
    };
  });
}

/** Reads everything first, so a lost connection never leaves a file with missing records. */
export async function downloadBackup(onProgress = () => {}) {
  const tables = {};
  const names = Object.keys(SHEETS);
  for (const [i, table] of names.entries()) {
    onProgress(Math.round((i / names.length) * 100));
    tables[table] = await loadTable(table);
  }
  saveFile(await createExcel(backupSheets(tables)), `TindaFlow-backup-${todayYmd()}.xlsx`);
  try { window.localStorage.setItem(LAST_KEY, new Date().toISOString()); } catch { /* the date is only a reminder */ }
}
export const lastBackup = () => { try { return window.localStorage.getItem(LAST_KEY); } catch { return null; } };
