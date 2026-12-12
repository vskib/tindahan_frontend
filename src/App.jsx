import { HashRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext.jsx';
import { configError } from './lib/supabase.js';
import { DEMO } from './demo/mode.js';
import Layout from './components/Layout.jsx';
import { AppSkeleton } from './components/Skeletons.jsx';
import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Privacy from './pages/Privacy.jsx';
import Rules from './pages/Rules.jsx';
import Dashboard from './pages/Dashboard.jsx';
import POS from './pages/POS.jsx';
import Products from './pages/Products.jsx';
import Inventory from './pages/Inventory.jsx';
import Sales from './pages/Sales.jsx';
import Cash from './pages/Cash.jsx';
import Account from './pages/Account.jsx';
import Utang from './pages/Utang.jsx';
import { ForgotPassword, ResetPassword } from './pages/PasswordReset.jsx';

function RequireAuth() {
  const { status, message, retry } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <AppSkeleton path={location.pathname} />;
  if (status === 'anon') return location.pathname === '/' ? <Landing /> : <Navigate to="/login" replace />;
  if (status === 'error') return (
    <div className="mx-auto w-full px-4 py-5 text-center">
      <div className="alert alert-error inline-block">{message}</div>
      <div><button className="btn btn-primary" onClick={retry}>Try again</button></div>
    </div>
  );
  return <Layout />;
}
// The API enforces roles; this only keeps cashiers from landing on pages that would just show errors.
function RequireOwner() {
  const { isOwner } = useAuth();
  return isOwner ? <Outlet /> : <Navigate to="/pos" replace />;
}
const Home = () => (useAuth().isOwner ? <Dashboard /> : <Navigate to="/pos" replace />);

export default function App() {
  if (configError) return <div className="mx-auto w-full px-4 py-5"><div className="alert alert-error"><strong>Setup is incomplete.</strong> {configError}</div></div>;
  return (
    <HashRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/rules" element={<Rules />} />
          {!DEMO && <Route path="/forgot-password" element={<ForgotPassword />} />}
          {!DEMO && <Route path="/reset-password" element={<ResetPassword />} />}
          <Route element={<RequireAuth />}>
            <Route index element={<Home />} />
            <Route path="pos" element={<POS />} />
            <Route path="products" element={<Products />} />
            <Route path="sales" element={<Sales />} />
            <Route path="cash" element={<Cash />} />
            <Route path="account" element={<Account />} />
            <Route path="utang" element={<Utang />} />
            <Route element={<RequireOwner />}>
              <Route path="inventory" element={<Inventory />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </HashRouter>
  );
}
