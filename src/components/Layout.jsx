import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { ArrowUpRight, Boxes, ChartNoAxesCombined, CircleUserRound, LayoutDashboard, Package, ShoppingCart, Store, WalletCards } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';

export const navItemsFor = (role) => {
  const owner = role === 'owner';
  return [
    ...(owner ? [{ to: '/', label: 'Dashboard', shortLabel: 'Dashboard', icon: 'dashboard', end: true }] : []),
    { to: '/pos', label: 'Sell (POS)', shortLabel: 'Sell', icon: 'pos' },
    { to: '/utang', label: 'Credit (Utang)', shortLabel: 'Utang', icon: 'utang' },
    { to: '/products', label: 'Products', shortLabel: 'Products', icon: 'products' },
    ...(owner ? [{ to: '/inventory', label: 'Inventory', shortLabel: 'Inventory', icon: 'inventory' }] : []),
    { to: '/sales', label: 'Sales history', shortLabel: 'Sales', icon: 'sales' },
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
  account: CircleUserRound,
};

function NavIcon({ name }) {
  const Icon = navIcons[name] ?? Package;
  return <Icon className="size-5 shrink-0" strokeWidth={1.8} aria-hidden="true" />;
}

export default function Layout() {
  const { profile, logout } = useAuth();
  const location = useLocation();
  const navItems = navItemsFor(profile.role);
  const activeItem = navItems.find((item) => item.end ? location.pathname === item.to : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`));
  const firstName = profile.full_name?.trim().split(/\s+/)[0] || 'there';

  return (
    <div className="app-shell min-h-screen xl:grid xl:grid-cols-[248px_minmax(0,1fr)] xl:grid-rows-[58px_minmax(0,1fr)]">
      <header className="app-topbar sticky top-0 z-30 border-b border-base-300 bg-base-100/95 px-4 sm:px-6 xl:col-span-2 xl:row-start-1 xl:px-7">
        <div className="flex min-h-[58px] items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <img className="size-8 shrink-0 rounded-lg bg-white object-contain p-1" src="/logo.webp" alt="" />
            <span className="hidden font-bold tracking-tight sm:inline">TindaFlow</span>
            <span className="hidden text-white/35 sm:inline">/</span>
            <span className="truncate text-sm font-medium">{activeItem?.label ?? 'Store'}</span>
          </div>
          <div className="flex min-w-0 items-center gap-3">
            <span className="hidden max-w-56 items-center gap-2 truncate rounded-md border border-white/15 px-2.5 py-1.5 text-xs sm:flex">
              <Store className="size-3.5 shrink-0" aria-hidden="true" />{profile.store_name}
            </span>
            <span className="hidden max-w-36 truncate text-xs text-white/70 md:inline">{profile.full_name}</span>
            <button className="app-signout btn btn-ghost btn-sm" onClick={logout}>Sign out <ArrowUpRight className="size-4" aria-hidden="true" /></button>
          </div>
        </div>
      </header>
      <aside className="app-sidebar hidden flex-col border-r border-base-300 bg-base-100 p-3 xl:sticky xl:top-0 xl:row-start-2 xl:flex xl:h-screen">
        <div className="mb-2 px-3 pt-2 text-[11px] font-bold tracking-widest text-base-content/50">WORKSPACE</div>
        <nav className="grid gap-1" aria-label="Main navigation">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `app-nav-link flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition hover:bg-base-200${isActive ? ' bg-primary/10 font-semibold text-primary' : ' text-base-content/70'}`}>
              <NavIcon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto border-t border-base-300 pt-3">
          <div className="mb-3 flex min-w-0 items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 font-bold text-primary">{firstName.slice(0, 1).toUpperCase()}</span>
            <span className="grid min-w-0 leading-tight"><strong className="truncate text-sm">{profile.full_name}</strong><small className="text-xs text-base-content/60">{profile.role === 'owner' ? 'Owner' : 'Cashier'}</small></span>
          </div>
        </div>
      </aside>
      <div className="app-content min-w-0 xl:col-start-2 xl:row-start-2">
        <main className="app-main mx-auto w-full max-w-screen-2xl px-4 pb-24 pt-5 sm:px-6 sm:pt-6 xl:px-8 xl:pb-8"><Outlet /></main>
      </div>
      <nav className="app-mobile-nav fixed inset-x-0 bottom-0 z-40 border-t border-base-300 bg-base-100/95 px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgb(0_0_0/0.06)] backdrop-blur xl:hidden" aria-label="Main navigation">
        <div className="mx-auto flex max-w-3xl items-stretch justify-around">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} aria-label={item.label} className={({ isActive }) => `app-mobile-link flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 py-2 text-[10px] font-medium leading-tight transition${isActive ? ' text-primary' : ' text-base-content/65 hover:text-base-content'}`}>
              {({ isActive }) => (
                <>
                  <NavIcon name={item.icon} />
                  <span className={`max-w-full truncate${isActive ? ' font-bold' : ''}`}>{item.shortLabel}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
