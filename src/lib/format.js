const TZ = 'Asia/Manila';   // receipts and reports use Philippine time regardless of the device's clock
const dt = new Intl.DateTimeFormat('fil-PH', { timeZone: TZ, dateStyle: 'medium', timeStyle: 'short' });
const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: TZ });
export const formatDateTime = (iso) => dt.format(new Date(iso));
export const todayYmd = () => ymd.format(new Date());
export const REASONS = {
  sale: 'Benta', initial_stock: 'Panimulang stock', new_delivery: 'Bagong dating', damaged: 'Nasirang produkto',
  expired: 'Nag-expire na produkto', stock_count_correction: 'Pagwawasto ng bilang ng stock', other: 'Iba pa',
};
export const addDays = (ymdStr, n) => new Date(Date.parse(`${ymdStr}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
