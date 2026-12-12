const TZ = 'Asia/Manila';   // receipts and reports use Philippine time regardless of the device's clock
const dt = new Intl.DateTimeFormat('en-PH', { timeZone: TZ, dateStyle: 'medium', timeStyle: 'short' });
const day = new Intl.DateTimeFormat('en-PH', { timeZone: 'UTC', dateStyle: 'medium' });
const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: TZ });
const time = new Intl.DateTimeFormat('en-PH', { timeZone: TZ, timeStyle: 'short' });
export const formatTime = (iso) => time.format(new Date(iso));
export const formatDateTime = (iso) => dt.format(new Date(iso));
/** A calendar date such as 2026-12-31, with no time of day. */
export const formatDay = (ymdStr) => day.format(new Date(`${ymdStr}T00:00:00Z`));
export const todayYmd = () => ymd.format(new Date());
export const REASONS = {
  sale: 'Sale', initial_stock: 'Initial stock', new_delivery: 'New delivery', damaged: 'Damaged',
  expired: 'Expired', stock_count_correction: 'Stock count correction', other: 'Other',
  void: 'Voided sale',
};
export const addDays = (ymdStr, n) => new Date(Date.parse(`${ymdStr}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
