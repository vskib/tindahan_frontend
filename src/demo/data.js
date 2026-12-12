import { addDays, todayYmd } from '../lib/format.js';
import { DEMO_PEOPLE } from './mode.js';

// A made-up store. Dates count back from today, so the demo never looks old. Answers have the same shape as the real API's.
const DAYS = 35;
const DAY_MS = 86_400_000;
const OPENING_CASH = 50_000;
const OWNER = DEMO_PEOPLE.owner;
const peso = (amount) => Math.round(amount * 100);
const ymdFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' });
const dateOf = (iso) => ymdFormat.format(new Date(iso));
const isoOf = (ms) => new Date(ms).toISOString();
const sum = (rows, read) => rows.reduce((total, row) => total + Number(read(row) ?? 0), 0);
const byNewest = (a, b) => b.created_at.localeCompare(a.created_at);
const byName = (a, b) => a.name.localeCompare(b.name);

const STAFF = [OWNER, DEMO_PEOPLE.cashier, { id: 'demo-mark', full_name: 'Mark Reyes', role: 'cashier', email: 'mark@sample-store.example' }];

// [name, category, price, cost of one piece, stock now, alert at, pieces in a bundle, days until it expires]
const PRODUCTS = [
  ['3-in-1 Coffee Sachet', 'Beverages', 10, 7.5, 86, 20], ['Cola 290ml', 'Beverages', 20, 15, 42, 12],
  ['Orange Juice Pouch', 'Beverages', 12, 8.5, 9, 12], ['Bottled Water 500ml', 'Beverages', 15, 9, 38, 12],
  ['Sardines 155g', 'Canned Goods', 28, 22.5, 31, 10], ['Corned Beef 150g', 'Canned Goods', 42, 34, 4, 8],
  ['Tuna Flakes 155g', 'Canned Goods', 36, 29, 22, 8], ['Evaporated Milk 370ml', 'Dairy', 45, 37, 14, 6],
  ['Powdered Milk 33g', 'Dairy', 13, 10, 48, 15, null, 12], ['Instant Noodles', 'Rice & Noodles', 15, 11.25, 64, 20],
  ['Rice 1kg', 'Rice & Noodles', 54, 46, 45, 10], ['Pancit Canton', 'Rice & Noodles', 17, 12.5, 52, 15],
  ['Cheese Curls', 'Snacks', 10, 7, 33, 10], ['Assorted Candy', 'Snacks', 5, 1.1, 120, 30, 3],
  ['Sliced Bread', 'Snacks', 48, 39, 5, 4, null, 2], ['Salted Peanuts', 'Snacks', 5, 3, 0, 10],
  ['Laundry Powder 65g', 'Household', 12, 9, 40, 12], ['Dishwashing Liquid Sachet', 'Household', 9, 6.5, 27, 10],
  ['Match Box', 'Household', 3, 1.8, 60, 15], ['Shampoo Sachet', 'Personal Care', 8, 5.75, 71, 20],
  ['Bath Soap 60g', 'Personal Care', 26, 20, 18, 8], ['Toothpaste Sachet', 'Personal Care', 11, 8, 7, 10],
];
const CUSTOMERS = [
  ['Aling Nena', 'Beside the chapel', 1000], ['Mang Tonyo', 'Tricycle driver', 800], ['Cora Villanueva', 'Blue gate', 800],
  ['Jun-jun Ramos', 'Basketball court', 600], ['Ate Liza', '', null],
];
const EXPENSES = [[1, 'Plastic bags', 85], [4, 'Electric bill', 780], [9, 'Delivery tricycle', 120], [13, 'Prepaid internet', 299], [20, 'Water bill', 240], [27, 'Permit photocopy', 35]];

/** The same numbers every time, so the owner view and the cashier view show the same store. */
function randomFrom(seed) {
  let state = seed;
  return () => { state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296; return state / 4_294_967_296; };
}

function makeProducts(today, now) {
  return PRODUCTS.map(([name, category, price, cost, stock_qty, low_stock_threshold, pack, expires], i) => ({
    id: `demo-product-${i + 1}`, name, barcode: `2000000000${String(i + 1).padStart(3, '0')}`, category, image_path: null,
    price_centavos: peso(price), cost_centavos: peso(cost), sale_mode: pack ? 'bundle' : 'individual',
    pack_size: pack ?? null, pack_price_centavos: pack ? peso(price) : null,
    stock_qty, low_stock_threshold, expiry_date: expires == null ? null : addDays(today, expires), is_active: true,
    created_at: isoOf(now - 60 * DAY_MS), updated_at: isoOf(now),
  }));
}

function makeSales(today, now, products, customers) {
  const random = randomFrom(2026);
  const pick = (rows) => rows[Math.floor(random() * rows.length)];
  const sales = [];
  for (let back = DAYS - 1; back >= 0; back -= 1) {
    const date = addDays(today, -back);
    const sixAm = Date.parse(`${date}T06:00:00+08:00`);
    // Today's sales always end before now, so someone looking very early in the morning still sees some.
    const opens = back || now > sixAm + 2 * 3_600_000 ? sixAm : sixAm - 6 * 3_600_000;
    const closes = back ? sixAm + 15 * 3_600_000 : Math.min(now - 1000, sixAm + 16 * 3_600_000);
    const weekend = [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay());
    const count = (weekend ? 17 : 12) + Math.floor(random() * 6);
    const times = Array.from({ length: count }, () => opens + random() * Math.max(0, closes - opens)).sort((a, b) => a - b);
    for (const at of times) {
      const chosen = new Set(Array.from({ length: 1 + Math.floor(random() * 4) }, () => pick(products)));
      const items = [...chosen].map((product) => {
        const qty = 1 + Math.floor(random() ** 2 * 3);
        return {
          product_id: product.id, product_name: product.name, qty,
          unit_price_centavos: product.price_centavos, line_total_centavos: qty * product.price_centavos,
          sale_unit: product.pack_size ? 'pack' : 'piece', units_per_sale: product.pack_size ?? 1, cost_centavos: product.cost_centavos,
        };
      }).sort((a, b) => a.product_name.localeCompare(b.product_name));
      const total = sum(items, (item) => item.line_total_centavos);
      const roll = random();
      const asked = roll > 0.9 ? pick(customers) : null;
      // Like the real store, Utang that would go over the limit is refused, so that sale is paid another way.
      const unpaid = asked && sum(sales.filter((sale) => sale.customer_id === asked.id && Date.parse(sale.created_at) > at - 16 * DAY_MS), (sale) => sale.total_centavos);
      const customer = asked && unpaid + total <= (asked.credit_limit_centavos ?? Infinity) ? asked : null;
      const payment_method = customer ? 'utang' : roll > 0.72 ? 'ewallet' : 'cash';
      const received = payment_method === 'cash' ? [2000, 5000, 10_000, 20_000, 50_000, 100_000].find((bill) => bill >= total) ?? total : total;
      const cashier = random() > 0.2 ? STAFF[random() > 0.4 ? 1 : 2] : OWNER;
      const number = String(sales.length + 1);
      sales.push({
        id: `demo-sale-${number}`, txn_no: `TXN-${date.replaceAll('-', '')}-${number.padStart(6, '0')}`, created_at: isoOf(at),
        total_centavos: total, cash_received_centavos: received, change_centavos: received - total, payment_method,
        customer_id: customer?.id ?? null, customer: customer && { name: customer.name }, customer_name: customer?.name ?? null,
        sold_offline: false, cashier_id: cashier.id, cashier: { full_name: cashier.full_name }, void: null, items, store_name: OWNER.store_name,
      });
    }
  }
  // One cancelled sale from yesterday, to show what it looks like.
  const cashSales = sales.filter((sale) => sale.payment_method === 'cash' && dateOf(sale.created_at) < today);
  const cancelled = cashSales.filter((sale) => sale.cashier_id === DEMO_PEOPLE.cashier.id).at(-1) ?? cashSales.at(-1);
  cancelled.void = {
    reason: 'Wrong item', refund_method: 'cash', refund_centavos: cancelled.total_centavos, restocked: true,
    voided_at: isoOf(Date.parse(cancelled.created_at) + 1),
  };
  return sales;
}

/** Older Utang is paid, one newer sale of each customer is partly paid, and the rest is still owed. */
function makePayments(today, now, customers, sales) {
  const payments = [];
  const paidBefore = addDays(today, -13);
  for (const customer of customers) {
    const owed = sales.filter((sale) => sale.customer_id === customer.id);
    const partly = owed.find((sale) => dateOf(sale.created_at) >= paidBefore && sale.total_centavos >= 4000 && Date.parse(sale.created_at) < now - 3 * DAY_MS);
    for (const sale of owed) {
      const inFull = dateOf(sale.created_at) < paidBefore;
      if (!inFull && sale !== partly) continue;
      payments.push({
        id: `demo-payment-${payments.length + 1}`, sale_id: sale.id, customer_id: customer.id, entry_type: 'payment',
        payment_method: payments.length % 4 === 3 ? 'ewallet' : 'cash',
        amount_centavos: inFull ? sale.total_centavos : Math.floor(sale.total_centavos / 200) * 100,
        created_at: isoOf(Date.parse(sale.created_at) + 2 * DAY_MS), created_by: STAFF[1].id, cashier: { full_name: STAFF[1].full_name },
      });
    }
  }
  return payments;
}

/** Worked out backwards from today's stock, with a delivery wherever the shelf would have been too full before it. */
function makeMovements(products, sales) {
  const movements = [];
  const newestFirst = [...sales].sort(byNewest);
  for (const product of products) {
    const add = (at, delta, qty_after, reason, person, sale_id = null, note = null) => movements.push({
      id: `demo-move-${movements.length + 1}`, delta, qty_after, reason, note, sale_id, created_at: isoOf(at),
      product: { id: product.id, name: product.name }, user: { full_name: person },
    });
    const lot = product.pack_size ? 120 : 48;
    let stock = product.stock_qty;
    for (const sale of newestFirst) {
      const item = sale.items.find((line) => line.product_id === product.id);
      if (!item) continue;
      const units = item.qty * item.units_per_sale;
      const at = Date.parse(sale.created_at);
      if (sale.void) add(at + 1, units, stock, 'void', sale.cashier.full_name, sale.id, sale.void.reason);
      else stock += units;
      add(at, -units, stock - units, 'sale', sale.cashier.full_name, sale.id);
      if (stock > product.low_stock_threshold + lot) {
        add(at - 1, lot, stock, 'new_delivery', OWNER.full_name, null, 'Weekly delivery');
        stock -= lot;
      }
    }
  }
  return movements;
}

function buildStore() {
  const today = todayYmd();
  const now = Date.now();
  const products = makeProducts(today, now);
  const customers = CUSTOMERS.map(([name, nickname_address, limit], i) => ({
    id: `demo-customer-${i + 1}`, name, nickname_address, credit_limit_centavos: limit == null ? null : peso(limit), created_at: isoOf(now - 50 * DAY_MS),
  }));
  const sales = makeSales(today, now, products, customers);
  const store = {
    today, products, customers, sales: sales.sort(byNewest),
    payments: makePayments(today, now, customers, [...sales].reverse()).sort(byNewest),
    movements: makeMovements(products, sales).sort(byNewest),
    expenses: EXPENSES.map(([back, description, amount], i) => ({
      id: `demo-expense-${i + 1}`, expense_date: addDays(today, -back), description, amount_centavos: peso(amount), created_at: isoOf(now - back * DAY_MS),
    })),
  };
  store.cashDays = Array.from({ length: DAYS }, (_, i) => cashDay(store, addDays(today, i - DAYS + 1)));
  return store;
}

const moneyBy = (rows, method, read) => sum(rows.filter((row) => row.payment_method === method), read);
const salesBy = (sales, method) => moneyBy(sales.filter((sale) => !(sale.void && method === 'utang')), method, (sale) => sale.total_centavos);
const paidBy = (payments, method) => moneyBy(payments, method, (payment) => payment.amount_centavos);

function cashDay(store, date) {
  const isToday = date === store.today;
  const known = date <= store.today && date > addDays(store.today, -DAYS);
  const sales = store.sales.filter((sale) => dateOf(sale.created_at) === date);
  const hulog = store.payments.filter((payment) => dateOf(payment.created_at) === date);
  const day = {
    date, opening_cash_centavos: known ? OPENING_CASH : 0, counted_cash_centavos: null,
    cash_sales_centavos: salesBy(sales, 'cash'), ewallet_sales_centavos: salesBy(sales, 'ewallet'), utang_charged_centavos: salesBy(sales, 'utang'),
    hulog_cash_centavos: paidBy(hulog, 'cash'), hulog_ewallet_centavos: paidBy(hulog, 'ewallet'),
    cash_refunds_centavos: sum(store.sales.filter((sale) => sale.void && dateOf(sale.void.voided_at) === date), (sale) => sale.void.refund_centavos),
    cash_expenses_centavos: sum(store.expenses.filter((expense) => expense.expense_date === date), (expense) => expense.amount_centavos),
    cash_added_centavos: 0, cash_taken_centavos: 0, movements: [],
  };
  const inDrawer = day.opening_cash_centavos + day.cash_sales_centavos + day.hulog_cash_centavos - day.cash_refunds_centavos - day.cash_expenses_centavos;
  if (known && !isToday) day.cash_taken_centavos = Math.max(0, Math.floor((inDrawer - OPENING_CASH) / 10_000) * 10_000);
  day.expected_cash_centavos = inDrawer - day.cash_taken_centavos;
  if (known && !isToday) day.counted_cash_centavos = day.expected_cash_centavos - (date === addDays(store.today, -3) ? 2000 : 0);   // one short day
  if (day.cash_taken_centavos) {
    day.movements.push({
      id: `demo-cash-${date}`, kind: 'owner_take', amount_centavos: day.cash_taken_centavos, note: 'Brought home',
      created_at: `${date}T13:00:00.000Z`, by: { full_name: OWNER.full_name },
    });
  }
  return day;
}

let built = null;
const getStore = () => { if (built?.today !== todayYmd()) built = buildStore(); return built; };

const isRealSale = (sale) => !sale.void;
const salesTotal = (sales) => sum(sales, (sale) => sale.total_centavos);
const itemsOf = (sales) => sales.flatMap((sale) => sale.items);
const unitsSold = (sales) => sum(itemsOf(sales), (item) => item.qty * item.units_per_sale);
const profitOf = (sales) => salesTotal(sales) - sum(itemsOf(sales), (item) => item.qty * item.units_per_sale * item.cost_centavos);
const within = (rows, from, to, read = (row) => row.created_at) => rows.filter((row) => {
  const date = dateOf(read(row));
  return (!from || date >= from) && (!to || date <= to);
});
const expensesWithin = (store, from, to) => store.expenses.filter((expense) => expense.expense_date >= from && expense.expense_date <= to);
const lowStock = (store) => store.products.filter((product) => product.stock_qty <= product.low_stock_threshold).sort((a, b) => a.stock_qty - b.stock_qty || byName(a, b));
const categories = (store) => [...new Set(store.products.map((product) => product.category))].sort().map((name, i) => ({ id: `demo-category-${i + 1}`, name }));

const without = (...keys) => (row) => Object.fromEntries(Object.entries(row).filter(([key]) => !keys.includes(key)));
const withoutCost = without('cost_centavos');
const inList = without('cashier_id', 'items');
const inDetail = (sale) => ({ ...inList(sale), items: sale.items.map(withoutCost) });

function soldBy(sales, keyOf) {
  const totals = new Map();
  for (const item of itemsOf(sales)) {
    const key = keyOf(item);
    const row = totals.get(key) ?? { key, product_id: item.product_id, qty_sold: 0, total_centavos: 0 };
    row.qty_sold += item.qty * item.units_per_sale;
    row.total_centavos += item.line_total_centavos;
    totals.set(key, row);
  }
  return [...totals.values()];
}
const topProducts = (sales) => soldBy(sales, (item) => item.product_name).sort((a, b) => b.qty_sold - a.qty_sold).slice(0, 10)
  .map(({ key, ...row }) => ({ ...row, product_name: key }));

function creditOf(store, customer) {
  const sales = store.sales.filter((sale) => sale.customer_id === customer.id && isRealSale(sale)).map((sale) => {
    const payments = store.payments.filter((payment) => payment.sale_id === sale.id);
    const paid_centavos = sum(payments, (payment) => payment.amount_centavos);
    return { ...inDetail(sale), payments, paid_centavos, balance_centavos: sale.total_centavos - paid_centavos };
  });
  return { customer: { ...customer, outstanding_centavos: sum(sales, (sale) => sale.balance_centavos) }, sales };
}

function periodStart(date, period) {
  if (period === 'day') return date;
  if (period === 'month') return `${date.slice(0, 7)}-01`;
  return addDays(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));
}

function inventoryBetween(store, from, to) {
  const products = [...store.products].sort(byName).map((product) => {
    const changes = store.movements.filter((row) => row.product.id === product.id);
    const since = (date) => sum(changes.filter((row) => dateOf(row.created_at) >= date), (row) => row.delta);
    return {
      id: product.id, name: product.name, is_active: true, current_qty: product.stock_qty,
      starting_qty: product.stock_qty - since(from), ending_qty: product.stock_qty - since(addDays(to, 1)),
    };
  });
  return {
    starting_date: from, ending_date: to, products, starting_units: sum(products, (row) => row.starting_qty),
    ending_units: sum(products, (row) => row.ending_qty), current_units: sum(products, (row) => row.current_qty),
  };
}

function periodSales(store, sales, me, { from, to, period }) {
  const isOwner = me.role === 'owner';
  const all = within(sales, from, to);
  const real = all.filter(isRealSale);
  const hulog = within(store.payments, from, to).filter((payment) => isOwner || payment.created_by === me.id);
  const expenses = isOwner ? expensesWithin(store, from, to) : [];
  const startOf = (sale) => periodStart(dateOf(sale.created_at), period);
  const starts = new Set([...real.map(startOf), ...expenses.map((expense) => periodStart(expense.expense_date, period))]);
  const data = [...starts].sort().map((period_start) => {
    const rows = real.filter((sale) => startOf(sale) === period_start);
    const row = { period_start, txn_count: rows.length, total_centavos: salesTotal(rows), qty_sold: unitsSold(rows) };
    if (!isOwner) return row;
    const gross = profitOf(rows);
    const spent = sum(expenses.filter((expense) => periodStart(expense.expense_date, period) === period_start), (expense) => expense.amount_centavos);
    return { ...row, estimated_gross_profit_centavos: gross, profit_complete: true, uncosted_sales_centavos: 0, expense_total_centavos: spent, net_profit_centavos: gross - spent };
  });
  const refunded = within(sales.filter((sale) => sale.void), from, to, (sale) => sale.void.voided_at);
  const answer = {
    data, inventory: null, top_products: topProducts(real), low_stock: [],
    reconciliation: {
      cash_sales_centavos: salesBy(all, 'cash') - sum(refunded, (sale) => sale.void.refund_centavos),
      ewallet_sales_centavos: salesBy(all, 'ewallet'), utang_charged_centavos: salesBy(all, 'utang'),
      hulog_cash_centavos: paidBy(hulog, 'cash'), hulog_ewallet_centavos: paidBy(hulog, 'ewallet'),
      business_expenses_centavos: sum(expenses, (expense) => expense.amount_centavos),
    },
  };
  return isOwner ? {
    ...answer, inventory: inventoryBetween(store, from, to), low_stock: lowStock(store),
    cash_days: store.cashDays.filter((day) => day.date >= from && day.date <= to),
  } : answer;
}

function dashboard(store) {
  const real = within(store.sales, store.today, store.today).filter(isRealSale);
  const day = store.cashDays.at(-1);
  const low = lowStock(store);
  const out = low.filter((product) => product.stock_qty === 0).length;
  return {
    date: store.today, today_total_centavos: salesTotal(real), today_transactions: real.length,
    today_estimated_gross_profit_centavos: profitOf(real), today_uncosted_sales_centavos: 0, today_profit_complete: true,
    today_payment_totals: {
      cash: day.cash_sales_centavos + day.hulog_cash_centavos - day.cash_refunds_centavos,
      ewallet: day.ewallet_sales_centavos + day.hulog_ewallet_centavos, utang: day.utang_charged_centavos,
    },
    active_products: store.products.length, low_stock: low.slice(0, 10), low_stock_count: low.length,
    inventory_status: { available_count: store.products.length - low.length, low_stock_count: low.length - out, out_of_stock_count: out },
    recent_sales: store.sales.slice(0, 10).map(inList),
  };
}

const BACKUP = {
  products: (store) => store.products.map(withoutCost),
  product_costs: (store) => store.products.map(({ id, cost_centavos }) => ({ product_id: id, cost_centavos })),
  product_categories: categories,
  sales: (store) => store.sales.map(without('items', 'cashier', 'customer', 'customer_name', 'store_name', 'void')),
  sale_items: (store) => store.sales.flatMap((sale) => sale.items.map((item, i) => ({ id: `${sale.id}-${i + 1}`, sale_id: sale.id, ...withoutCost(item) }))),
  sale_voids: (store) => store.sales.filter((sale) => sale.void).map((sale) => ({ sale_id: sale.id, ...sale.void })),
  customers: (store) => store.customers,
  credit_ledger: (store) => store.payments.map(without('cashier')),
  inventory_movements: (store) => store.movements.map((row) => ({ ...without('product', 'user')(row), product_id: row.product.id })),
  business_expenses: (store) => store.expenses,
  cash_drawers: (store) => store.cashDays.map((day) => ({ business_date: day.date, opening_cash_centavos: day.opening_cash_centavos, counted_cash_centavos: day.counted_cash_centavos })),
  cash_movements: (store) => store.cashDays.flatMap((day) => day.movements.map((row) => ({ ...without('by')(row), business_date: day.date }))),
  profiles: () => STAFF.map(({ id, full_name, role }) => ({ id, full_name, role, is_active: true })),
};

function dailySales(store, { from, to }) {
  const real = within(store.sales, from, to).filter(isRealSale);
  return [...new Set(real.map((sale) => dateOf(sale.created_at)))].sort().map((day) => {
    const rows = real.filter((sale) => dateOf(sale.created_at) === day);
    return { day, txn_count: rows.length, total_centavos: salesTotal(rows) };
  });
}

function productSales(store) {
  const from = addDays(store.today, -29);
  const real = within(store.sales, from, store.today).filter(isRealSale);
  const categoryOf = new Map(store.products.map((product) => [product.id, product.category]));
  return {
    from, to: store.today, products: topProducts(real),
    categories: soldBy(real, (item) => categoryOf.get(item.product_id)).sort((a, b) => b.total_centavos - a.total_centavos)
      .map(({ key, qty_sold, total_centavos }) => ({ category: key, qty_sold, total_centavos })),
  };
}

/** Answers a GET request the way the API does, or undefined when there is nothing to show. */
export function demoGet(path, role) {
  const store = getStore();
  const { pathname, searchParams } = new URL(path, 'http://demo.invalid');
  const query = Object.fromEntries(searchParams);
  const [, , area, id, part] = pathname.split('/');
  const me = DEMO_PEOPLE[role];
  const isOwner = role === 'owner';
  const sales = isOwner ? store.sales : store.sales.filter((sale) => sale.cashier_id === me.id);
  const shown = (product) => (isOwner ? product : withoutCost(product));
  const wrap = (data) => (data ? { data } : undefined);
  const paged = (rows) => {
    const page = Number(query.page ?? 1);
    const pageSize = Number(query.pageSize ?? 25);
    return { data: rows.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total: rows.length };
  };

  const everyone = {
    me: () => wrap(me),
    'product-categories': () => wrap(categories(store)),
    products: () => {
      if (id) {
        const product = store.products.find((row) => (id === 'by-barcode' ? row.barcode === query.barcode : row.id === id));
        return wrap(product && shown(product));
      }
      const term = (query.search ?? '').trim().toLowerCase();
      return paged(store.products.filter((row) => query.status !== 'archived' && (!query.category || row.category === query.category)
        && [row.name, row.barcode, row.category].some((text) => text.toLowerCase().includes(term))).sort(byName).map(shown));
    },
    customers: () => {
      if (!id) return wrap([...store.customers].sort(byName).map((customer) => creditOf(store, customer).customer));
      const customer = part === 'credit' && store.customers.find((row) => row.id === id);
      return wrap(customer && creditOf(store, customer));
    },
    sales: () => {
      if (!id) return paged(within(sales, query.from, query.to).map(inList));
      const sale = sales.find((row) => row.id === id);
      return wrap(sale && inDetail(sale));
    },
    'cash-drawer': () => wrap(store.cashDays.find((day) => day.date === query.date) ?? cashDay(store, query.date)),
    staff: () => wrap({ has_pin: true, owner_has_pin: true, cashiers: [] }),
    reports: () => (id === 'period-sales' ? periodSales(store, sales, me, query) : undefined),
  };
  const ownerOnly = {
    dashboard: () => wrap(dashboard(store)),
    expenses: () => wrap(expensesWithin(store, query.from, query.to)),
    users: () => wrap(STAFF.map((person) => ({ ...without('store_name')(person), is_active: true }))),
    backup: () => ({ data: BACKUP[id]?.(store) ?? [], next: null }),
    inventory: () => {
      if (id === 'movements') return paged(store.movements);
      if (id === 'low-stock') return { data: lowStock(store), total: lowStock(store).length };
      return wrap(id === 'expiring' && store.products.filter((row) => row.expiry_date && row.stock_qty > 0)
        .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date)).map((row) => ({ ...row, expired: row.expiry_date < store.today })));
    },
    reports: () => wrap(id === 'daily-sales' ? dailySales(store, query) : id === 'product-sales' ? productSales(store) : null),
  };
  return (isOwner ? ownerOnly[area]?.() : undefined) ?? everyone[area]?.();
}
