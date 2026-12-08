import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, ArrowUpRight, Check, Croissant, FileDown, Milk, Search, Sparkles } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import { Loading } from '../components/Ui.jsx';
import { generateUserGuidePdf } from '../utils/generateUserGuidePdf.js';

const features = [
  {
    number: '01',
    title: 'Fast, organized checkout',
    description: 'Find products, build orders, take payments, and keep the line moving from one clear screen.',
    icon: <><path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h8.5a2 2 0 0 0 1.9-1.4L21 8H6" /><circle cx="10" cy="20" r="1" /><circle cx="18" cy="20" r="1" /></>,
  },
  {
    number: '02',
    title: 'Know what is on your shelves',
    description: 'Keep product details and stock in one place, and adjust inventory with ease.',
    icon: <><path d="M4 7h16v13H4zM3 4h18v3H3z" /><path d="M9 11h6" /></>,
  },
  {
    number: '03',
    title: 'Keep track of your store',
    description: 'Review sales history and summaries, and prepare receipts when you need them.',
    icon: <><path d="M4 19V5M4 19h17" /><path d="m7 15 4-4 3 2 6-7" /></>,
  },
];

function FeatureIcon({ children }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
}

export default function Landing() {
  const { status, message, retry } = useAuth();
  const [isGeneratingGuide, setIsGeneratingGuide] = useState(false);
  const [guideError, setGuideError] = useState('');

  const downloadUserGuide = async () => {
    setGuideError('');
    setIsGeneratingGuide(true);
    try {
      await generateUserGuidePdf();
    } catch (error) {
      console.error('Unable to generate the user guide PDF.', error);
      setGuideError('The user guide could not be downloaded. Please try again.');
    } finally {
      setIsGeneratingGuide(false);
    }
  };

  if (status === 'loading') return <div className="mx-auto w-full px-4 py-5"><Loading text="Loading…" variant="detail" /></div>;
  if (status === 'error') {
    return (
      <main className="landing-page grid min-h-screen place-items-center px-5">
        <div className="alert alert-error max-w-lg" role="alert">
          <div><strong>Unable to connect to your store.</strong><p>{message}</p></div>
          <button className="btn btn-primary btn-sm" onClick={retry}>Try again</button>
        </div>
      </main>
    );
  }

  return (
    <main className="landing-page">
      <header className="landing-nav">
        <a className="landing-brand" href="#home" aria-label="Che's Tindahan home page">
          <img src="/grocery-store.png" alt="" />
          <span>Che’s Tindahan</span>
        </a>
        <nav aria-label="Main navigation">
          <a className="landing-nav-link" href="#features">Features</a>
          <Link className="landing-signin" to="/login">Sign in <ArrowUpRight className="size-4" aria-hidden="true" /></Link>
        </nav>
      </header>

      <section className="landing-hero" id="home">
        <div className="landing-hero-copy">
          <div className="landing-eyebrow"><span /> MADE FOR EVERY DAY</div>
          <h1>Run your store<br /><span>with less hassle.</span></h1>
          <p className="landing-lede">Manage sales, inventory, and everyday store operations in one simple place.</p>
          <div className="landing-actions">
            <Link className="landing-primary-button" to="/login">Open your store <ArrowRight className="size-4" aria-hidden="true" /></Link>
            <button className="landing-guide-button" type="button" onClick={downloadUserGuide} disabled={isGeneratingGuide}>
              <FileDown className="size-4" aria-hidden="true" />
              {isGeneratingGuide ? 'Preparing PDF…' : 'Download User Guide (PDF)'}
            </button>
            <a className="landing-secondary-link" href="#features">Explore <ArrowDown className="size-4" aria-hidden="true" /></a>
          </div>
          {guideError && <p className="landing-guide-error" role="alert">{guideError}</p>}
          <div className="landing-note"><span className="landing-check"><Check className="size-3" aria-hidden="true" /></span> One helpful place for your whole store</div>
        </div>

        <div className="landing-visual" role="img" aria-label="Preview of the sales screen">
          <div className="landing-orbit landing-orbit-one" />
          <div className="landing-orbit landing-orbit-two" />
          <div className="landing-pos-card">
            <div className="landing-pos-top">
              <span className="landing-pos-brand"><img src="/grocery-store.png" alt="" /> Store POS</span>
              <span className="landing-open"><i /> OPEN</span>
            </div>
            <div className="landing-pos-title">Quick checkout</div>
            <div className="landing-search"><Search className="size-3.5" aria-hidden="true" /> Search products <kbd>/</kbd></div>
            <div className="landing-product">
              <span className="landing-product-icon landing-product-bread"><Croissant className="size-4" aria-hidden="true" /></span>
              <span><strong>Pandesal</strong><small>Bakery · In stock</small></span>
              <b>₱3.00</b>
            </div>
            <div className="landing-product">
              <span className="landing-product-icon landing-product-drink"><Milk className="size-4" aria-hidden="true" /></span>
              <span><strong>Fresh milk</strong><small>Dairy · In stock</small></span>
              <b>₱32.50</b>
            </div>
            <div className="landing-cart">
              <span><small>2 items</small><strong>Order total</strong></span>
              <b>₱35.50</b>
            </div>
            <div className="landing-demo-button">Continue to payment <ArrowRight className="size-3.5" aria-hidden="true" /></div>
          </div>
          <div className="landing-float-card landing-float-stock">
            <span className="landing-float-icon"><Check className="size-4" aria-hidden="true" /></span><span><strong>Stock updated</strong><small>All set</small></span>
          </div>
          <div className="landing-float-card landing-float-sale">
            <span className="landing-sale-bars"><i /><i /><i /><i /><i /></span>
            <span><strong>Sales at a glance</strong><small>See how your day is going</small></span>
          </div>
          <Sparkles className="landing-spark landing-spark-one size-6" aria-hidden="true" />
          <Sparkles className="landing-spark landing-spark-two size-4" aria-hidden="true" />
        </div>
      </section>

      <section className="landing-features" id="features">
        <div className="landing-section-heading">
          <div><div className="landing-eyebrow"><span /> SIMPLER EVERY DAY</div><h2>Everything you need.<br /><span>Nothing in the way.</span></h2></div>
          <p>From the first scan to closing time, the tools your store needs are all together.</p>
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

      <section className="landing-bottom-cta">
        <div><Sparkles className="landing-cta-mark size-5" aria-hidden="true" /><h2>Ready when you are.</h2><p>Sign in and keep your store running smoothly.</p></div>
        <Link className="landing-primary-button landing-cta-button" to="/login">Go to your store <ArrowRight className="size-4" aria-hidden="true" /></Link>
      </section>

      <footer className="landing-footer">
        <a className="landing-brand" href="#home"><img src="/grocery-store.png" alt="" /><span>Che’s Tindahan</span></a>
        <span>Make every day a little easier.</span>
      </footer>
    </main>
  );
}
