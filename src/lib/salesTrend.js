import { addDays } from './format.js';

export function buildSalesTrend(rows, from, days = 7) {
  const salesByDay = new Map(rows.map((row) => [row.day, Number(row.total_centavos)]));
  return Array.from({ length: days }, (_, index) => {
    const day = addDays(from, index);
    return { day, total_centavos: salesByDay.get(day) ?? 0 };
  });
}

const weekStart = (day) => {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
};

const monthStart = (day, offset = 0) => {
  const date = new Date(`${day.slice(0, 7)}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 10);
};

export function buildSalesTrendPeriods(rows, period, today) {
  if (period === 'daily') {
    return buildSalesTrend(rows, addDays(today, -29), 30)
      .map((row) => ({ period_start: row.day, total_centavos: row.total_centavos }));
  }

  const count = 12;
  const starts = period === 'weekly'
    ? Array.from({ length: count }, (_, index) => addDays(weekStart(today), (index - count + 1) * 7))
    : Array.from({ length: count }, (_, index) => monthStart(today, index - count + 1));
  const totals = new Map(starts.map((start) => [start, 0]));

  for (const row of rows) {
    const bucket = period === 'weekly' ? weekStart(row.day) : monthStart(row.day);
    if (totals.has(bucket)) totals.set(bucket, totals.get(bucket) + Number(row.total_centavos));
  }

  return starts.map((period_start) => ({ period_start, total_centavos: totals.get(period_start) }));
}
