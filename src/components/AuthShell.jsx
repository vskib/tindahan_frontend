import { Link } from 'react-router-dom';
import { categoryColor } from '../lib/categoryColor.js';

/** The store-front beside every signed-out form: sign in, forgot password and new password. */
export default function AuthShell({ title, intro, back = { to: '/', label: 'Back to home' }, children }) {
  return (
    <main className="login-page">
      <section className="login-story">
        <Link className="login-brand" to="/" aria-label="TindaFlow home page">
          <img src="/logo-white.svg" alt="" />
        </Link>
        <div className="login-story-copy">
          <h1>Ready to open the store?</h1>
          <p>Sign in to sell, check stock and keep track of Utang.</p>
        </div>
        <div className="login-sachets" aria-hidden="true">
          {['Beverages', 'Snacks', 'Dairy', 'Household', 'Canned Goods'].map((name) => <span key={name} style={{ '--pack': categoryColor(name) }}><b /><i /></span>)}
        </div>
      </section>
      <section className="login-main">
        <div className="login-main-top"><Link to={back.to}>{back.label}</Link></div>
        <div className="login-form-wrap">
          <div className="login-form-heading">
            <h2>{title}</h2>
            <p>{intro}</p>
          </div>
          {children}
        </div>
      </section>
    </main>
  );
}
