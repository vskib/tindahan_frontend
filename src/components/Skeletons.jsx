/**
 * Loading placeholders. Each one is built from the same layout classes as the content it stands in for, so it has
 * the same size on every screen and nothing jumps when the data arrives. Change them together with that content.
 */
const times = (count, render) => Array.from({ length: count }, (_, index) => render(index));
// Uneven widths look like real names; fixed ones per row keep the placeholder from changing on every render.
const NAMES = ['5rem', '7rem', '4.5rem', '6rem', '5.5rem'];
const nameWidth = (index) => NAMES[index % NAMES.length];

/** One line of text: as tall as a real line in the same place. */
const Line = ({ w = '100%' }) => <span className="sk sk-line" style={{ width: w }} aria-hidden="true" />;
/** A name as two words, so it wraps in a narrow column the way a real one does. */
const Name = ({ index, className }) => <span className={className}><Line w={nameWidth(index)} /> <Line w={index % 2 ? '3.5rem' : '5rem'} /></span>;
/** A shape with its own height, such as a button or a picture. */
const Box = ({ w = '100%', h, className = '' }) => <span className={`sk ${className}`} style={{ width: w, height: h }} aria-hidden="true" />;

const Status = () => <span className="sr-only" role="status">Loading…</span>;

/**
 * Placeholder rows for inside a real <tbody>, so columns and phone cards match the table itself.
 * cells: { label, w, kind: 'title' | 'badge' | 'actions', money, thumb, second, badge, buttons }
 */
export const SkeletonRows = ({ rows = 8, cells }) => times(rows, (row) => (
  <tr key={row}>{cells.filter(Boolean).map((cell, index) => (
    <td key={index} data-label={cell.label} className={[cell.money && 'money', cell.kind === 'title' && 'stack-title', cell.kind === 'actions' && 'stack-actions text-right whitespace-nowrap'].filter(Boolean).join(' ') || undefined}>
      {row === 0 && index === 0 && <Status />}
      {cell.kind === 'actions' ? cell.buttons.map((w, i) => <Box key={i} w={w} h="2.25rem" className={i < cell.buttons.length - 1 ? 'me-1' : ''} />)
        : cell.kind === 'badge' ? <Box w={cell.w} h="1.5rem" />
          : cell.thumb ? <div className="flex items-center gap-2"><Box w="2.5rem" h="2.5rem" className="shrink-0" /><Name index={row} /></div>
            : <>{cell.kind === 'title' && !cell.w ? <Name index={row} /> : <Line w={cell.w} />}{cell.badge && <Box w={cell.badge} h="1.5rem" className="ms-1" />}
              {cell.second && <div className="text-sm">{cell.second.map((w) => <Line key={w} w={w} />)}</div>}</>}
    </td>))}</tr>
));

/* ---- sell ---- */
export const ProductTilesSkeleton = () => (
  <div className="pos-tiles">
    <Status />
    {times(12, (index) => (
      <div className="pos-tile sk-tile" key={index} aria-hidden="true">
        <div className="pos-product-card">
          <div className="pos-product-details">
            <span className="pos-product-name"><Line w="90%" /><br /><Line w={index % 3 ? '55%' : '75%'} /></span>
            <span className="pos-product-footer"><span><span className="price-tag"><Line w="3.1rem" /></span></span><span className="pos-product-stock"><Line w="4.2rem" /></span></span>
          </div>
          <span className="pos-product-band" />
        </div>
      </div>
    ))}
  </div>
);
export const CategoryPillsSkeleton = () => ['6.5rem', '8rem', '5rem', '7rem', '8rem'].map((w, index) => <Box key={index} w={w} h="2.5rem" className="shrink-0 rounded-full" />);

/* ---- dashboard ---- */
export const TodaySkeleton = () => (
  <section className="today-panel">
    <Status />
    <h2>Sales today</h2>
    <p className="today-total"><Line w="14rem" /></p>
    <p><Line w="4rem" /></p>
    <dl>{['Estimated profit', 'Cash, with Utang payments', 'GCash / Maya', 'Charged to Utang'].map((label) => <div key={label}><dt>{label}</dt><dd><Line w="5rem" /></dd></div>)}</dl>
  </section>
);
export const RestockSkeleton = () => (
  <>
    <Status />
    <div className="px-4 pt-4">
      <Box h=".75rem" className="block" />
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">{['5.5rem', '5.5rem', '6.5rem'].map((w, index) => <Line key={index} w={w} />)}</div>
    </div>
    <ul className="mt-2 divide-y divide-base-300 px-4">{times(3, (index) => <li key={index} className="flex items-center justify-between gap-3 py-2"><Name index={index} className="whitespace-nowrap" /><Box w="4.5rem" h="1.5rem" className="shrink-0" /></li>)}</ul>
  </>
);
export const DayBarsSkeleton = () => (
  <div className="day-bars">
    <Status />
    {[55, 80, 40, 65, 85, 50, 70].map((height, index) => (
      <div className="day-bar" key={index}>
        <span className="day-bar-track"><Line w="2.25rem" /><Box w="min(100%, 2.25rem)" h={`${height}%`} /></span>
        <span><Line w="1.75rem" /></span>
      </div>
    ))}
  </div>
);
export const TrendSkeleton = () => (
  <div className="trend">
    <Status />
    <div className="trend-axis">{times(3, (index) => <Line key={index} w="2.5rem" />)}</div>
    <div className="trend-plot"><svg className="sk-trend" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M 2 55 L 18 30 L 34 48 L 50 20 L 66 42 L 82 18 L 98 35" vectorEffect="non-scaling-stroke" /></svg></div>
    <div className="trend-days">{times(3, (index) => <Line key={index} w="2.75rem" />)}</div>
  </div>
);
export const BarListSkeleton = ({ rows }) => (
  <div className="grid gap-3 p-4">
    <Status />
    {times(rows, (index) => (
      <div key={index}>
        <span className="flex justify-between gap-3"><Name index={index} className="whitespace-nowrap" /><Line w="4rem" /></span>
        <span className="bar-track"><Box w={`${100 - index * 8}%`} h="100%" className="block" /></span>
      </div>
    ))}
  </div>
);
export const RecentSalesSkeleton = () => (
  <ul className="divide-y divide-base-300 px-4">
    {times(6, (index) => (
      <li key={index} className="flex items-center justify-between gap-3 py-2">
        <span>{index === 0 && <Status />}<span className="block"><Line w="11rem" /></span><span className="block text-sm"><Line w="14rem" /></span></span><Line w="4.5rem" />
      </li>
    ))}
  </ul>
);

/* ---- Utang ---- */
export const UtangDetailSkeleton = () => (
  <>
    <Status />
    <div className="card mb-3 border border-base-300 bg-base-100"><div className="flex flex-wrap items-start justify-between gap-3 p-4">
      <div><div className="mb-1 text-lg"><Line w="8rem" /></div><div className="text-sm"><Line w="10rem" /></div><div className="mt-1 text-sm"><Line w="9rem" /></div></div>
      <div className="text-right"><div className="text-sm"><Line w="4rem" /></div><div className="text-3xl"><Line w="8rem" /></div></div>
    </div></div>
    <div className="card border border-base-300 bg-base-100">
      <div className="border-b border-base-300 px-4 py-3"><Line w="14rem" /></div>
      <div className="divide-y divide-base-300">{times(3, (index) => (
        <div key={index} className="p-4">
          <div className="flex justify-between"><div><Line w="11rem" /><div className="text-sm"><Line w="12rem" /></div></div><div className="text-right"><div className="text-sm"><Line w="4rem" /></div><Line w="4.5rem" /></div></div>
          <div className="my-3 flex justify-between text-sm"><Line w="9rem" /><Line w="3.5rem" /></div>
          <div className="flex items-center justify-between border-t border-base-200 pt-2 text-sm"><Line w="10rem" /><Box w="8.5rem" h="2.5rem" /></div>
        </div>
      ))}</div>
    </div>
  </>
);
export const UtangTotalSkeleton = () => <p className="mt-1"><strong className="text-xl"><Line w="13rem" /></strong></p>;
export const UtangSkeleton = () => (
  <div className="utang-layout">
    <aside className="utang-list">
      <div className="card border border-base-300 bg-base-100">
        <div className="m-3 flex"><Box h="2.75rem" /></div>
        <div className="divide-y divide-base-300 border-t border-base-300">{times(6, (index) => (
          <div key={index} className="utang-person sk-static"><span className="flex items-center justify-between gap-2"><Line w={nameWidth(index)} /><Line w="4rem" /></span><span className="block text-sm"><Line w="7rem" /></span></div>
        ))}</div>
      </div>
    </aside>
    <section className="utang-detail"><UtangDetailSkeleton /></section>
  </div>
);

/* ---- cash ---- */
export const CashDrawerSkeleton = () => (
  <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
    <Status />
    <div className="flex flex-col gap-2"><div className="text-sm"><Line w="12rem" /></div><div className="flex gap-2"><Box h="2.5rem" /><Box w="4rem" h="2.5rem" className="shrink-0" /></div></div>
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-lg bg-slate-50 p-3"><span className="text-sm"><Line w="10rem" /></span><div className="mt-1 text-2xl"><Line w="8rem" /></div>
        <div className="mt-2 space-y-1 text-xs">{times(4, (index) => <div key={index} className="flex justify-between gap-2"><Line w="6rem" /><Line w="3.5rem" /></div>)}</div></div>
      <div className="flex flex-col gap-2 rounded-lg border border-base-300 p-3"><div className="text-sm"><Line w="11rem" /></div><div className="flex gap-2"><Box h="2.5rem" /><Box w="4rem" h="2.5rem" className="shrink-0" /></div></div>
    </div>
    <div className="text-xs lg:col-span-2">{times(5, (index) => <Line key={index} w="9rem" />)}</div>
  </div>
);
export const ExpensesSkeleton = () => (
  <ul className="divide-y divide-base-300 border-t border-base-300">{times(4, (index) => (
    <li key={index} className="flex items-center gap-3 px-4 py-2">
      <span className="min-w-0 flex-1">{index === 0 && <Status />}<span className="block"><Line w={nameWidth(index)} /></span><span className="block text-sm"><Line w="5rem" /></span></span>
      <Line w="4rem" /><Box w="3.5rem" h="2.25rem" />
    </li>
  ))}</ul>
);

/* ---- sales ---- */
export const ReportTotalsSkeleton = ({ labels }) => (
  <>
    <Status />
    <dl className="report-totals">{labels.map((label) => <div key={label}><dt>{label}</dt><dd><Line w="6rem" /></dd></div>)}</dl>
  </>
);
const ReceiptSkeleton = () => (
  <div className="receipt">
    <div className="text-center"><Line w="7rem" /></div><div className="text-center"><Line w="9rem" /></div><div className="sep" />
    {times(3, (index) => <div key={index}><Line w="12rem" /></div>)}<div className="sep" />
    {times(2, (index) => <div key={index} className="row-split"><Line w="9rem" /><Line w="3.5rem" /></div>)}<div className="sep" />
    {times(4, (index) => <div key={index} className="row-split"><Line w="5rem" /><Line w="4rem" /></div>)}
  </div>
);
export const SaleDetailSkeleton = () => (
  <div className="space-y-4">
    <Status />
    <div className="grid gap-2 rounded-lg border border-base-300 p-3 text-sm sm:grid-cols-3">{['Transaction', 'Date and time', 'Cashier'].map((label) => <div key={label}><span className="block text-base-content/60">{label}</span><Line w="8rem" /></div>)}</div>
    <div>
      <h3 className="mb-2 font-semibold">Items sold</h3>
      <div className="overflow-hidden rounded-lg border border-base-300"><table className="table table-sm">
        <thead><tr><th>Product</th><th className="text-right">Quantity</th><th className="text-right">Unit price</th><th className="text-right">Amount</th></tr></thead>
        <tbody>{times(2, (index) => <tr key={index}><td><Line w={nameWidth(index)} /></td>{times(3, (cell) => <td key={cell} className="money"><Line w="3.5rem" /></td>)}</tr>)}</tbody>
      </table></div>
    </div>
    <div className="rounded-lg border border-base-300 bg-base-200/50 p-4"><ReceiptSkeleton /></div>
  </div>
);
export const ReportSkeleton = ({ amounts }) => (
  <div className="space-y-5">
    <Status />
    <div className="border-b border-base-300 pb-3"><div className="text-xl"><Line w="10rem" /></div><div className="text-sm"><Line w="16rem" /></div></div>
    <div><h3 className="mb-2 font-semibold">Cash drawer reconciliation</h3>
      <div className="grid gap-2 sm:grid-cols-2">{times(10, (index) => <div key={index} className="flex justify-between gap-2 rounded-md bg-slate-50 px-3 py-2 text-sm"><Line w={nameWidth(index)} /><Line w="4rem" /></div>)}</div></div>
    <div><div className="mb-2"><Line w="7rem" /></div>
      <div className="grid gap-2 sm:grid-cols-3">{times(amounts, (index) => <div key={index} className="rounded-md border border-base-300 p-3"><span className="block text-xs"><Line w="5rem" /></span><span className="mt-1 block text-lg"><Line w="6rem" /></span></div>)}</div></div>
  </div>
);

export const ButtonsSkeleton = () => <><Status /><Box w="16rem" h="2.25rem" /><Box w="13rem" h="2.25rem" /></>;
/** A single waiting line inside a dialog. */
export const LineSkeleton = ({ w }) => <p><Status /><Line w={w} /></p>;

/* ---- whole app, while the sign-in is being checked ---- */
const PanelSkeleton = ({ children }) => (
  <div className="card border border-base-300 bg-base-100"><div className="border-b border-base-300 px-4 py-3"><Line w="10rem" /><div className="text-sm"><Line w="12rem" /></div></div>{children}</div>
);
const pageSkeletons = {
  '/': () => (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><div className="page-title"><Line w="12rem" /></div><Line w="11rem" /></div><div className="flex gap-2"><Box w="6.5rem" h="2.5rem" /><Box w="7rem" h="2.5rem" /></div></div>
      <div className="grid gap-4 lg:grid-cols-2"><TodaySkeleton /><PanelSkeleton><RestockSkeleton /></PanelSkeleton><PanelSkeleton><DayBarsSkeleton /></PanelSkeleton><PanelSkeleton><TrendSkeleton /></PanelSkeleton></div>
    </>
  ),
  '/pos': () => (
    <div className="pos-workspace grid grid-cols-12">
      <div className="pos-product-panel col-span-12 lg:col-span-8">
        <div className="mb-3 flex flex-col gap-2 md:flex-row"><Box h="3rem" /><div className="grid shrink-0 grid-cols-2 gap-2 md:w-[18.5rem]"><Box h="3rem" /><Box h="3rem" /></div></div>
        <div className="pos-category-list"><CategoryPillsSkeleton /></div>
        <ProductTilesSkeleton />
      </div>
      <div className="pos-order col-span-12 hidden lg:col-span-4 lg:block"><div className="pos-cart-panel card border border-base-300 bg-base-100"><div className="border-b border-base-300 px-4 py-3"><Line w="7rem" /></div></div></div>
    </div>
  ),
  '/utang': () => (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><div className="page-title"><Line w="16rem" /></div><UtangTotalSkeleton /></div><Box w="9rem" h="2.5rem" /></div>
      <UtangSkeleton />
    </>
  ),
};
const OtherPageSkeleton = () => <><div className="page-title mb-4"><Line w="12rem" /></div><PanelSkeleton><ExpensesSkeleton /></PanelSkeleton></>;

export function AppSkeleton({ path }) {
  const Page = pageSkeletons[path] ?? OtherPageSkeleton;
  return (
    <div className="app-shell app-skeleton min-h-screen xl:grid xl:grid-cols-[248px_minmax(0,1fr)] xl:grid-rows-[58px_minmax(0,1fr)]">
      <div className="app-topbar sticky top-0 z-30 px-4 sm:px-6 xl:col-span-2 xl:px-7"><div className="flex min-h-[58px] items-center gap-3"><img className="size-10 shrink-0 sm:hidden" src="/icon.svg" alt="TindaFlow" /><img className="app-wordmark hidden sm:block" src="/logo-white.svg" alt="TindaFlow" /></div></div>
      <div className="app-sidebar hidden border-r border-base-300 bg-base-100 p-3 xl:sticky xl:row-start-2 xl:flex"><div className="grid w-full content-start gap-1">{times(6, (index) => <div key={index} className="app-nav-link sk-static"><Box w="1.25rem" h="1.25rem" /><Line w={nameWidth(index)} /></div>)}</div></div>
      <div className="app-content min-w-0 xl:col-start-2 xl:row-start-2"><div className="app-main mx-auto w-full max-w-screen-2xl px-4 pb-24 pt-5 sm:px-6 sm:pt-6 xl:px-8 xl:pb-8"><Page /></div></div>
      <div className="app-mobile-nav fixed inset-x-0 bottom-0 border-t border-base-300 bg-base-100 pb-[env(safe-area-inset-bottom)] xl:hidden"><div className="mx-auto flex max-w-3xl justify-around">{times(4, (index) => <div key={index} className="app-mobile-link flex flex-col items-center justify-center gap-1"><Box w="1.25rem" h="1.25rem" /><span className="text-xs leading-tight"><Line w="2.5rem" /></span></div>)}</div></div>
    </div>
  );
}
