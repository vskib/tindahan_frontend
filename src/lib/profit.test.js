import { describe, expect, it } from 'vitest';
import { categoryColor } from './categoryColor.js';
import { summarizeProfit } from './profit.js';

describe('summarizeProfit', () => {
  it('keeps known profit and reports the sales left out', () => {
    expect(summarizeProfit([
      { total_centavos: 2500, estimated_gross_profit_centavos: 800, uncosted_sales_centavos: 500 },
      { total_centavos: 700, estimated_gross_profit_centavos: null, uncosted_sales_centavos: 700 },
    ])).toEqual({ revenue: 3200, uncosted: 1200, grossProfit: 800, costOfGoods: 1200 });
  });
  it('has no profit figure when no cost is known, and zero for an empty period', () => {
    expect(summarizeProfit([{ total_centavos: 700, estimated_gross_profit_centavos: null }]))
      .toEqual({ revenue: 700, uncosted: 700, grossProfit: null, costOfGoods: null });
    expect(summarizeProfit([])).toEqual({ revenue: 0, uncosted: 0, grossProfit: 0, costOfGoods: 0 });
  });
});

describe('categoryColor', () => {
  it('is stable, ignores case, and covers new and missing categories', () => {
    expect(categoryColor(' snacks ')).toBe(categoryColor('Snacks'));
    expect(categoryColor('Load')).toMatch(/^#[0-9a-f]{6}$/);
    expect(categoryColor(null)).toBe('#475569');
  });
});
