import { pesos } from './money.js';

/**
 * Adds up profit across report rows. Profit covers only items whose cost is known; `uncosted` is the sales
 * amount left out. Amounts are null when no sale in the period has a known cost.
 */
export function summarizeProfit(rows) {
  const sum = (read) => rows.reduce((total, row) => total + Number(read(row) ?? 0), 0);
  const hasProfit = (row) => row.estimated_gross_profit_centavos != null;
  const known = rows.length === 0 || rows.some(hasProfit);
  const revenue = sum((row) => row.total_centavos);
  const uncosted = sum((row) => row.uncosted_sales_centavos ?? (hasProfit(row) ? 0 : row.total_centavos));
  const grossProfit = known ? sum((row) => row.estimated_gross_profit_centavos) : null;
  return { revenue, uncosted, grossProfit, costOfGoods: known ? revenue - uncosted - grossProfit : null };
}

/** Explains a profit figure that leaves some sales out, or null when nothing is left out. */
export const uncostedNote = (centavos) => (centavos > 0
  ? `${pesos(centavos)} in sales is not included because those items have no recorded cost.`
  : null);
