import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Banknote, Boxes, ChartNoAxesCombined, CircleUserRound, Ellipsis, LayoutDashboard, Package, ShoppingCart, Store, WalletCards } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import DemoBar from '../demo/DemoBar.jsx';
import { DEMO } from '../demo/mode.js';
import OfflineBar from './OfflineBar.jsx';
import SwitchCashier from './SwitchCashier.jsx';

export const navItemsFor = (role) => {
  const owner = role === 'owner';
  return [
    ...(owner ? [{ to: '/', label: 'Dashboard', shortLabel: 'Dashboard', icon: 'dashboard', end: true }] : []),
    { to: '/pos', label: 'Sell (POS)', shortLabel: 'Sell', icon: 'pos' },
    { to: '/utang', label: 'Credit (Utang)', shortLabel: 'Utang', icon: 'utang' },
    { to: '/products', label: 'Products', shortLabel: 'Products', icon: 'products' },
    ...(owner ? [{ to: '/inventory', label: 'Inventory', shortLabel: 'Inventory', icon: 'inventory' }] : []),
    { to: '/sales', label: 'Sales history', shortLabel: 'Sales', icon: 'sales' },
    { to: '/cash', label: owner ? 'Cash and expenses' : 'Cash drawer', shortLabel: 'Cash', icon: 'cash' },
    { to: '/account', label: 'My account', shortLabel: 'Account', icon: 'account' },
  ];
};

const navIcons = {
  dashboard: LayoutDashboard,
  pos: ShoppingCart,
  utang: WalletCards,
  products: Package,
  inventory: Boxes,
  sales: ChartNoAxesCombined,
  cash: Banknote,
  account: CircleUserRound,
};

function NavIcon({ name }) {
  const Icon = navIcons[name] ?? Package;
  return <Icon className="size-5 shrink-0" strokeWidth={1.8} aria-hidden="true" />;
}

export default function Layout() {
  const { profile } = useAuth();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const navItems = navItemsFor(profile.role);
  const sidebarNavItems = navItems.filter((item) => item.to !== '/account');
  const accountActive = location.pathname === '/account';
  const activeItem = navItems.find((item) => item.end ? location.pathname === item.to : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`));
  const firstName = profile.full_name?.trim().split(/\s+/)[0] || 'there';
  const primaryPaths = profile.role === 'owner'
    ? ['/', '/pos', '/utang']
    : ['/pos', '/utang', '/products'];
  const primaryItems = primaryPaths.map((to) => navItems.find((item) => item.to === to)).filter(Boolean);
  const moreItems = navItems.filter((item) => item.to !== '/account' && !primaryPaths.includes(item.to));
  const moreActive = moreItems.some((item) => item.end ? location.pathname === item.to : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`));

  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

  // Keeps a copy of the app on this device, so it opens without internet. Visitors who never sign in skip the download.
  useEffect(() => {
    if (!DEMO && import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);

  return (
    <div className="app-shell min-h-screen xl:grid xl:grid-cols-[248px_minmax(0,1fr)] xl:grid-rows-[58px_minmax(0,1fr)]">
      <header className="app-topbar sticky top-0 z-30 border-b border-base-300 bg-base-100/95 px-4 sm:px-6 xl:col-span-2 xl:row-start-1 xl:px-7">
        <div className="flex min-h-[58px] items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <img className="size-10 shrink-0 sm:hidden" src="/icon.svg" alt="TindaFlow" />
            <img className="app-wordmark hidden sm:block" src="/logo-white.svg" alt="TindaFlow" />
            <span className="hidden text-white/35 sm:inline">/</span>
            <span className="truncate text-sm font-medium">{activeItem?.label ?? 'Store'}</span>
          </div>
          <div className="flex min-w-0 items-center gap-3">
            <span className="hidden max-w-56 items-center gap-2 truncate rounded-md border border-white/15 px-2.5 py-1.5 text-xs sm:flex">
              <Store className="size-3.5 shrink-0" aria-hidden="true" />{profile.store_name}
            </span>
            <SwitchCashier />
            <NavLink to="/account" className="app-account-link flex min-w-0 items-center gap-2 rounded-lg px-1.5 py-1 text-xs text-white/90 transition hover:bg-white/10 xl:hidden" aria-label={`Open account for ${profile.full_name}`}>
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-white">{firstName.slice(0, 1).toUpperCase()}</span>
              <span className="hidden max-w-36 truncate md:inline">{profile.full_name}</span>
            </NavLink>
          </div>
        </div>
      </header>
      <aside className="app-sidebar hidden flex-col border-r border-base-300 bg-base-100 p-3 xl:sticky xl:top-0 xl:row-start-2 xl:flex xl:h-screen">
        <nav className="grid gap-1" aria-label="Main navigation">
          {sidebarNavItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `app-nav-link${isActive ? ' font-semibold' : ''}`}>
              <NavIcon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto border-t border-base-300 pt-3">
          <NavLink to="/account" className={`app-sidebar-account mb-3 flex min-w-0 items-center gap-3 rounded-lg px-2 py-2 transition ${accountActive ? 'bg-primary/10 text-primary' : 'text-base-content/80 hover:bg-base-200'}`} aria-label="My account">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 font-bold text-primary">{firstName.slice(0, 1).toUpperCase()}</span>
            <span className="grid min-w-0 leading-tight"><strong className="truncate text-sm">{profile.full_name}</strong><small className="text-xs text-base-content/60">{profile.role === 'owner' ? 'Owner' : 'Cashier'}</small></span>
          </NavLink>
        </div>
      </aside>
      <div className="app-content min-w-0 xl:col-start-2 xl:row-start-2">
        <main className="app-main mx-auto w-full max-w-screen-2xl px-4 pb-24 pt-5 sm:px-6 sm:pt-6 xl:px-8 xl:pb-8">{DEMO ? <DemoBar /> : <OfflineBar />}<Outlet /></main>
      </div>
      {moreOpen && (
        <div className="app-more-backdrop fixed inset-0 z-30 xl:hidden" aria-hidden="true" onClick={() => setMoreOpen(false)} />
      )}
      {moreOpen && (
        <nav className="app-more-menu fixed bottom-[calc(64px+env(safe-area-inset-bottom))] left-3 right-3 z-50 rounded-xl border border-base-300 bg-base-100 p-2 shadow-xl xl:hidden" aria-label="More navigation">
          <div className="grid grid-cols-2 gap-1">
            {moreItems.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setMoreOpen(false)} className={({ isActive }) => `app-more-link flex items-center gap-3 rounded-lg px-3 py-3 text-sm ${isActive ? 'bg-primary/10 font-semibold text-primary' : 'text-base-content/75'}`}>
                <NavIcon name={item.icon} />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      )}
      <nav className="app-mobile-nav fixed inset-x-0 bottom-0 z-40 border-t border-base-300 bg-base-100/95 px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgb(0_0_0/0.06)] backdrop-blur xl:hidden" aria-label="Main navigation">
        <div className="mx-auto flex max-w-3xl items-stretch justify-around">
          {primaryItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} aria-label={item.label} className={({ isActive }) => `app-mobile-link flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-medium leading-tight transition${isActive ? ' text-primary' : ' text-base-content/65 hover:text-base-content'}`}>
              {({ isActive }) => (
                <>
                  <NavIcon name={item.icon} />
                  <span className={`max-w-full truncate${isActive ? ' font-bold' : ''}`}>{item.shortLabel}</span>
                </>
              )}
            </NavLink>
          ))}
          <button type="button" className={`app-mobile-link flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-medium leading-tight transition ${moreOpen || moreActive ? 'text-primary' : 'text-base-content/65'}`} aria-label="More navigation" aria-expanded={moreOpen} onClick={() => setMoreOpen((open) => !open)}>
            <Ellipsis className="size-5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
            <span className={moreOpen || moreActive ? 'font-bold' : ''}>More</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
