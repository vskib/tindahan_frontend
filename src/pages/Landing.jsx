import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { Loading } from '../components/Ui.jsx';
import { AgreementCopy, UserAgreementDialog } from '../components/UserAgreement.jsx';

const features = [
  {
    number: '01',
    title: 'Checkout without the clutter',
    description: 'Find products, build a cart, take cash, and keep the line moving from one clear screen.',
    icon: <><path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h8.5a2 2 0 0 0 1.9-1.4L21 8H6" /><circle cx="10" cy="20" r="1" /><circle cx="18" cy="20" r="1" /></>,
  },
  {
    number: '02',
    title: 'Know what’s on your shelves',
    description: 'Keep product details and stock in one place, with clear tools to receive and adjust inventory.',
    icon: <><path d="M4 7h16v13H4zM3 4h18v3H3z" /><path d="M9 11h6" /></>,
  },
  {
    number: '03',
    title: 'See how the store is doing',
    description: 'Review sales history and daily summaries, and keep receipts ready when you need them.',
    icon: <><path d="M4 19V5M4 19h17" /><path d="m7 15 4-4 3 2 6-7" /></>,
  },
];

function FeatureIcon({ children }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
}

export default function Landing() {
  const { status, message, retry } = useAuth();
  const [agreementOpen, setAgreementOpen] = useState(false);

  if (status === 'loading') return <div className="mx-auto w-full px-4 py-5"><Loading text="Starting…" variant="detail" /></div>;
  if (status === 'error') {
    return (
      <main className="landing-page grid min-h-screen place-items-center px-5">
        <div className="alert alert-error max-w-lg" role="alert">
          <div><strong>We couldn’t connect to your workspace.</strong><p>{message}</p></div>
          <button className="btn btn-primary btn-sm" onClick={retry}>Try again</button>
        </div>
      </main>
    );
  }

  return (
    <main className="landing-page">
      <header className="landing-nav">
        <a className="landing-brand" href="#home" aria-label="Che's Tindahan home">
          <img src="/grocery-store.png" alt="" />
          <span>Che’s Tindahan</span>
        </a>
        <nav aria-label="Main navigation">
          <a className="landing-nav-link" href="#features">Features</a>
          <Link className="landing-signin" to="/login">Sign in <span aria-hidden="true">↗</span></Link>
        </nav>
      </header>

      <section className="landing-hero" id="home">
        <div className="landing-hero-copy">
          <div className="landing-eyebrow"><span /> MADE FOR YOUR EVERYDAY</div>
          <h1>Your tindahan,<br /><span>running smoothly.</span></h1>
          <p className="landing-lede">A simpler way to handle sales, stock, and the little details that keep your store moving.</p>
          <div className="landing-actions">
            <Link className="landing-primary-button" to="/login">Open your workspace <span aria-hidden="true">→</span></Link>
            <a className="landing-secondary-link" href="#features">Take a look <span aria-hidden="true">↓</span></a>
          </div>
          <div className="landing-note"><span className="landing-check" aria-hidden="true">✓</span> One helpful place for the whole store</div>
        </div>

        <div className="landing-visual" role="img" aria-label="Preview of the point-of-sale workspace">
          <div className="landing-orbit landing-orbit-one" />
          <div className="landing-orbit landing-orbit-two" />
          <div className="landing-pos-card">
            <div className="landing-pos-top">
              <span className="landing-pos-brand"><img src="/grocery-store.png" alt="" /> Tindahan POS</span>
              <span className="landing-open"><i /> OPEN</span>
            </div>
            <div className="landing-pos-title">Quick checkout</div>
            <div className="landing-search"><span aria-hidden="true">⌕</span> Find a product <kbd>/</kbd></div>
            <div className="landing-product">
              <span className="landing-product-icon landing-product-bread" aria-hidden="true">🥖</span>
              <span><strong>Pandesal</strong><small>Bakery · In stock</small></span>
              <b>₱3.00</b>
            </div>
            <div className="landing-product">
              <span className="landing-product-icon landing-product-drink" aria-hidden="true">🥛</span>
              <span><strong>Fresh milk</strong><small>Dairy · In stock</small></span>
              <b>₱32.50</b>
            </div>
            <div className="landing-cart">
              <span><small>2 items</small><strong>Cart total</strong></span>
              <b>₱35.50</b>
            </div>
            <div className="landing-demo-button">Continue to payment <span aria-hidden="true">→</span></div>
          </div>
          <div className="landing-float-card landing-float-stock">
            <span className="landing-float-icon">✓</span><span><strong>Stock updated</strong><small>Everything in its place</small></span>
          </div>
          <div className="landing-float-card landing-float-sale">
            <span className="landing-sale-bars"><i /><i /><i /><i /><i /></span>
            <span><strong>Sales, at a glance</strong><small>Know how your day is going</small></span>
          </div>
          <span className="landing-spark landing-spark-one" aria-hidden="true">✳</span>
          <span className="landing-spark landing-spark-two" aria-hidden="true">✦</span>
        </div>
      </section>

      <section className="landing-features" id="features">
        <div className="landing-section-heading">
          <div><div className="landing-eyebrow"><span /> THE EVERYDAY, MADE EASIER</div><h2>All the essentials.<br /><span>Nothing in the way.</span></h2></div>
          <p>From the first scan to the end-of-day check, your store’s everyday tasks belong together.</p>
        </div>
        <div className="landing-feature-grid">
          {features.map((feature) => (
            <article className="landing-feature" key={feature.number}>
              <div className="landing-feature-top"><span className="landing-feature-icon"><FeatureIcon>{feature.icon}</FeatureIcon></span><span className="landing-feature-number">{feature.number}</span></div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-agreement">
        <div className="landing-agreement-heading">
          <div>
            <div className="landing-eyebrow"><span /> CLEAR EXPECTATIONS</div>
            <h2>User Agreement <span>(Draft)</span></h2>
            <p>A few straightforward guidelines for using your store workspace.</p>
          </div>
          <button type="button" className="landing-agreement-button" onClick={() => setAgreementOpen(true)}>Read the full draft <span aria-hidden="true">↗</span></button>
        </div>
        <AgreementCopy />
      </section>

      <section className="landing-bottom-cta">
        <div><span className="landing-cta-mark" aria-hidden="true">✳</span><h2>Ready when you are.</h2><p>Sign in and get back to running your store.</p></div>
        <Link className="landing-primary-button landing-cta-button" to="/login">Go to your workspace <span aria-hidden="true">→</span></Link>
      </section>

      <footer className="landing-footer">
        <a className="landing-brand" href="#home"><img src="/grocery-store.png" alt="" /><span>Che’s Tindahan</span></a>
        <span>A little more ease in every day.</span>
      </footer>
      {agreementOpen && <UserAgreementDialog onClose={() => setAgreementOpen(false)} />}
    </main>
  );
}
