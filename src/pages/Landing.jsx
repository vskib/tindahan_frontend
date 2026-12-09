import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, Banknote, Boxes, ChartNoAxesCombined, Check,
  ClipboardList, CreditCard, FileDown, PackageCheck, Plus, ScanBarcode, ShoppingCart,
  Smartphone, Sparkles, Store, TrendingUp, Users, WalletCards,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import { Loading } from '../components/Ui.jsx';
import { generateUserGuidePdf } from '../utils/generateUserGuidePdf.js';

const products = [
  { id: 'alaska', name: 'Alaska Evap', price: 40, category: 'Gatas' },
  { id: 'birch-tree', name: 'Birch Tree', price: 13, category: 'Inumin' },
  { id: 'tuna', name: 'Century Tuna', price: 46, category: 'De-lata' },
];

const features = [
  {
    title: 'Mabilis na Benta',
    subtitle: 'Touch-first POS',
    description: 'Find items fast, add one-time custom prices, and see the exact Sukli before you finish a cash sale.',
    icon: ShoppingCart,
    tone: 'mint',
  },
  {
    title: 'Utang / Lista',
    subtitle: 'Customer credit, clearly tracked',
    description: 'Keep customer balances together and record partial or full Hulog payments against their sales.',
    icon: WalletCards,
    tone: 'amber',
  },
  {
    title: 'Tubo tracker',
    subtitle: 'Know more than the sales total',
    description: 'See estimated gross profit in reports when product cost details are available.',
    icon: ChartNoAxesCombined,
    tone: 'blue',
  },
  {
    title: 'Tingi at bundle sales',
    subtitle: 'Flexible product setup',
    description: 'Set products to sell individually or as a bundle, with pack size and bundle pricing.',
    icon: Boxes,
    tone: 'violet',
  },
  {
    title: 'GCash / e-wallet',
    subtitle: 'Payment totals in view',
    description: 'Record e-wallet payments at checkout and review them separately from cash and Utang.',
    icon: CreditCard,
    tone: 'mint',
  },
  {
    title: 'Stock at a glance',
    subtitle: 'Restock with confidence',
    description: 'Maintain stock counts and low-stock thresholds, then quickly spot products that need attention.',
    icon: PackageCheck,
    tone: 'amber',
  },
];

const steps = [
  {
    number: '01',
    title: 'I-lista ang Paninda',
    description: 'Add products, set selling prices, and record available stock. Add cost details to make profit estimates more useful.',
    icon: ClipboardList,
  },
  {
    number: '02',
    title: 'Benta sa Counter',
    description: 'Tap a product, scan a barcode, or use a custom price. Choose Cash, GCash / Maya, or charge the sale to Utang.',
    icon: ScanBarcode,
  },
  {
    number: '03',
    title: 'Tingnan ang Tubo',
    description: 'Review sales, estimated profit, payment totals, customer balances, and low-stock items from your store pages.',
    icon: TrendingUp,
  },
];

const everydayWins = [
  { icon: Store, title: 'Made for a tindahan', text: 'Everyday products, tingi, bundles, Sukli, and customer tabs belong in the same workflow.' },
  { icon: Smartphone, title: 'Fits your setup', text: 'Use a phone, tablet, or laptop browser with a layout made to adapt to your screen.' },
  { icon: Banknote, title: 'Numbers with context', text: 'Review sales and payment types together; estimated profit depends on recorded product costs.' },
];

function formatPeso(value) {
  return `₱${value.toFixed(2)}`;
}

function scrollToSection(event, id) {
  event.preventDefault();
  const section = document.getElementById(id);
  if (!section || typeof section.scrollIntoView !== 'function') return;
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  section.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}

function FeatureIcon({ icon: Icon, tone }) {
  return <span className={`tf-feature-icon tf-tone-${tone}`}><Icon size={22} strokeWidth={1.8} aria-hidden="true" /></span>;
}

export default function Landing() {
  const { status, message, retry } = useAuth();
  const [isGeneratingGuide, setIsGeneratingGuide] = useState(false);
  const [guideError, setGuideError] = useState('');
  const [cart, setCart] = useState({});
  const [cashReceived, setCashReceived] = useState('');
  const [saleComplete, setSaleComplete] = useState(false);
  const [timelineProgress, setTimelineProgress] = useState(0);

  useEffect(() => {
    if (status === 'loading' || status === 'error') return undefined;

    const revealItems = document.querySelectorAll('.tf-reveal');
    const timelineItems = document.querySelectorAll('[data-timeline-step]');
    if (typeof IntersectionObserver !== 'function') {
      revealItems.forEach((item) => item.classList.add('is-visible'));
      setTimelineProgress(100);
      return undefined;
    }

    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });
    revealItems.forEach((item) => revealObserver.observe(item));

    const timelineObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const step = Number(entry.target.getAttribute('data-timeline-step'));
        setTimelineProgress((progress) => Math.max(progress, (step / steps.length) * 100));
      });
    }, { threshold: 0.45 });
    timelineItems.forEach((item) => timelineObserver.observe(item));

    return () => {
      revealObserver.disconnect();
      timelineObserver.disconnect();
    };
  }, [status]);

  useEffect(() => {
    if (!saleComplete) return undefined;
    const timeout = window.setTimeout(() => setSaleComplete(false), 2600);
    return () => window.clearTimeout(timeout);
  }, [saleComplete]);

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

  const addToDemoCart = (productId) => {
    setSaleComplete(false);
    setCart((current) => ({ ...current, [productId]: (current[productId] ?? 0) + 1 }));
  };
  const itemCount = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
  const total = products.reduce((sum, product) => sum + product.price * (cart[product.id] ?? 0), 0);
  const received = Number.parseFloat(cashReceived) || 0;
  const change = Math.max(0, received - total);
  const canCompleteSale = itemCount > 0 && received >= total;

  const completeDemoSale = () => {
    if (!canCompleteSale) return;
    setCart({});
    setCashReceived('');
    setSaleComplete(true);
  };

  if (status === 'loading') return <div className="mx-auto w-full px-4 py-5"><Loading text="Loading…" variant="detail" /></div>;
  if (status === 'error') {
    return (
      <main className="tf-page grid min-h-screen place-items-center px-5">
        <div className="alert alert-error max-w-lg" role="alert">
          <div><strong>Unable to connect to your store.</strong><p>{message}</p></div>
          <button className="btn btn-primary btn-sm" onClick={retry}>Try again</button>
        </div>
      </main>
    );
  }

  return (
    <main className="tf-page" id="home">
      <header className="tf-nav">
        <div className="tf-nav-inner">
          <a className="tf-brand" href="#home" aria-label="TindaFlow home" onClick={(event) => scrollToSection(event, 'home')}>
            <img src="/logo.webp" alt="" />
            <span>TindaFlow</span>
          </a>
          <nav className="tf-nav-links" aria-label="Main navigation">
            <a href="#features" onClick={(event) => scrollToSection(event, 'features')}>Features</a>
            <a href="#how-it-works" onClick={(event) => scrollToSection(event, 'how-it-works')}>How It Works</a>
            <a href="#why-tindaflow" onClick={(event) => scrollToSection(event, 'why-tindaflow')}>Why TindaFlow</a>
            <a href="#reviews" onClick={(event) => scrollToSection(event, 'reviews')}>Store workflow</a>
          </nav>
          <div className="tf-nav-actions">
            <button className="tf-nav-guide" type="button" onClick={downloadUserGuide} disabled={isGeneratingGuide}>
              <FileDown size={16} aria-hidden="true" /> {isGeneratingGuide ? 'Preparing…' : 'Gabay sa Tindahan (PDF)'}
            </button>
            <Link className="tf-nav-cta" to="/login">Magsimula na <ArrowUpRight size={16} aria-hidden="true" /></Link>
          </div>
        </div>
      </header>

      <section className="tf-hero tf-container">
        <div className="tf-hero-copy">
          <div className="tf-hero-badge"><Sparkles size={15} aria-hidden="true" /> Ang modernong POS para sa iyong sari-sari store</div>
          <h1>Palaguin ang Benta.<br /><span>Pasimplehin ang Tindahan.</span></h1>
          <p className="tf-hero-lede">The smart, fast, and easy POS &amp; inventory app made for Filipino tindahans. Manage sales, track utang, count stock, and see your daily tubo in real time.</p>
          <div className="tf-hero-actions">
            <Link className="tf-button tf-button-primary tf-button-pulse" to="/login">Buksan ang Benta (POS) <ArrowRight size={18} aria-hidden="true" /></Link>
            <button className="tf-button tf-button-outline" type="button" onClick={downloadUserGuide} disabled={isGeneratingGuide}>
              <FileDown className={isGeneratingGuide ? 'tf-download-spin' : ''} size={18} aria-hidden="true" />
              {isGeneratingGuide ? 'Inihahanda ang PDF…' : 'I-download ang Gabay (PDF)'}
            </button>
          </div>
          {guideError && <p className="tf-guide-error" role="alert">{guideError}</p>}
          <div className="tf-trust-list" aria-label="TindaFlow benefits">
            <span><Check size={15} aria-hidden="true" /> Benta, stock at Utang in one place</span>
            <span><Check size={15} aria-hidden="true" /> Cash at e-wallet tracking</span>
            <span><Check size={15} aria-hidden="true" /> Mobile &amp; laptop friendly</span>
          </div>
        </div>

        <div className="tf-hero-art" aria-label="TindaFlow dashboard preview">
          <div className="tf-art-glow" />
          <div className="tf-dashboard-card tf-float">
            <div className="tf-dashboard-top">
              <div className="tf-mini-brand"><img src="/logo.webp" alt="" /><span>TindaFlow <small>STORE OVERVIEW</small></span></div>
              <span className="tf-preview-dot">PREVIEW</span>
            </div>
            <div className="tf-dashboard-heading"><span>Interface preview</span><strong>Today's overview</strong></div>
            <div className="tf-dashboard-sales">
              <span className="tf-sales-icon"><Banknote size={19} aria-hidden="true" /></span>
              <span><small>Benta at sukli</small><strong>Checkout workspace</strong></span>
              <span className="tf-growth"><TrendingUp size={14} aria-hidden="true" /> Quick flow</span>
            </div>
            <div className="tf-dashboard-stats">
              <div><span className="tf-stat-icon tf-stat-green"><ChartNoAxesCombined size={16} aria-hidden="true" /></span><small>Sales summary</small><strong>Actual store data</strong></div>
              <div><span className="tf-stat-icon tf-stat-gold"><WalletCards size={16} aria-hidden="true" /></span><small>Utang</small><strong>Customer balances</strong></div>
            </div>
            <div className="tf-chart">
              <span><small>Inventory and sales</small><strong>Operational overview</strong></span>
              <div className="tf-chart-bars" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></div>
            </div>
          </div>
          <div className="tf-float-note tf-cart-note"><span className="tf-note-icon"><Plus size={15} aria-hidden="true" /></span><span><strong>Product added</strong><small>Cart updated</small></span></div>
          <div className="tf-float-note tf-utang-note"><span className="tf-note-icon tf-note-amber"><Users size={15} aria-hidden="true" /></span><span><strong>Customer credit</strong><small>Balance in view</small></span></div>
          <span className="tf-art-spark tf-art-spark-one" aria-hidden="true"><Sparkles size={16} /></span>
          <span className="tf-art-spark tf-art-spark-two" aria-hidden="true"><Store size={16} /></span>
        </div>
      </section>

      <section className="tf-feature-section tf-section" id="features">
        <div className="tf-container">
          <div className="tf-section-heading tf-reveal">
            <div><span className="tf-kicker">SMALL STORE. SMARTER FLOW.</span><h2>Everyday tindahan work,<br /><span>all in one flow.</span></h2></div>
            <p>From the first tap to end-of-day checks, keep the tools for your counter and stockroom close at hand.</p>
          </div>
          <div className="tf-feature-grid">
            {features.map((feature, index) => (
              <article className="tf-feature-card tf-reveal" key={feature.title} style={{ '--reveal-delay': `${index * 65}ms` }}>
                <div className="tf-feature-card-top"><FeatureIcon icon={feature.icon} tone={feature.tone} /><span>0{index + 1}</span></div>
                <p className="tf-feature-subtitle">{feature.subtitle}</p>
                <h3>{feature.title}</h3>
                <p className="tf-feature-description">{feature.description}</p>
                <ArrowRight className="tf-feature-arrow" size={18} aria-hidden="true" />
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="tf-how-section tf-section" id="how-it-works">
        <div className="tf-container">
          <div className="tf-section-heading tf-reveal">
            <div><span className="tf-kicker">SIMPLE FROM DAY ONE</span><h2>Three steps to a<br /><span>smoother tindahan.</span></h2></div>
            <p>Set up your products once, serve customers quickly, and check how your store is doing.</p>
          </div>
          <div className="tf-timeline">
            <div className="tf-timeline-rail" aria-hidden="true"><span style={{ height: `${timelineProgress}%` }} /></div>
            {steps.map((step, index) => {
              const Icon = step.icon;
              return (
                <article className="tf-step tf-reveal" data-timeline-step={index + 1} key={step.number} style={{ '--reveal-delay': `${index * 100}ms` }}>
                  <span className="tf-step-number">{step.number}</span>
                  <span className="tf-step-icon"><Icon size={22} aria-hidden="true" /></span>
                  <div><h3>{step.title}</h3><p>{step.description}</p></div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="tf-demo-section tf-section" id="demo">
        <div className="tf-container tf-demo-layout">
          <div className="tf-demo-copy tf-reveal">
            <span className="tf-kicker">TRY A QUICK CHECKOUT</span>
            <h2>Tap a product.<br /><span>See the Sukli.</span></h2>
            <p>Try this sample checkout. Add an item, enter the cash received, and watch the change update. This demo does not submit a real sale.</p>
            <div className="tf-demo-caption"><Check size={16} aria-hidden="true" /> A preview of the counter flow</div>
          </div>
          <div className="tf-demo-card tf-reveal">
            <div className="tf-demo-top"><span><span className="tf-live-dot" /> LIVE POS DEMO</span><span>Sample products</span></div>
            <div className="tf-demo-products">
              {products.map((product) => (
                <button className="tf-demo-product" type="button" key={product.id} onClick={() => addToDemoCart(product.id)} aria-label={`Add ${product.name}, ${formatPeso(product.price)}`}>
                  <span className="tf-demo-product-icon">{product.id === 'alaska' ? <Store size={19} aria-hidden="true" /> : product.id === 'birch-tree' ? <Sparkles size={19} aria-hidden="true" /> : <Boxes size={19} aria-hidden="true" />}</span>
                  <span><strong>{product.name}</strong><small>{product.category}</small></span>
                  <b>{formatPeso(product.price)}</b>
                  <span className="tf-demo-add"><Plus size={15} aria-hidden="true" /></span>
                </button>
              ))}
            </div>
            <div className="tf-demo-cart">
              <div className="tf-demo-cart-heading"><strong>Your cart</strong><span>{itemCount} {itemCount === 1 ? 'item' : 'items'}</span></div>
              {itemCount ? products.filter((product) => cart[product.id]).map((product) => (
                <div className="tf-demo-line" key={product.id}><span>{product.name} <small>× {cart[product.id]}</small></span><b>{formatPeso(product.price * cart[product.id])}</b></div>
              )) : <p className="tf-demo-empty">Choose a product to get started.</p>}
              <div className="tf-demo-total"><span>Total</span><strong>{formatPeso(total)}</strong></div>
              <label className="tf-cash-label" htmlFor="tf-cash-received">Cash received</label>
              <div className="tf-cash-field"><span>₱</span><input id="tf-cash-received" type="number" min="0" step="0.01" inputMode="decimal" placeholder="0.00" value={cashReceived} onChange={(event) => setCashReceived(event.target.value)} /></div>
              <div className="tf-demo-change" aria-live="polite"><span>Sukli</span><strong>{formatPeso(change)}</strong></div>
              <button className="tf-demo-complete" type="button" disabled={!canCompleteSale} onClick={completeDemoSale}>Complete Sale <ArrowRight size={16} aria-hidden="true" /></button>
              {saleComplete && <div className="tf-demo-success" role="status">
                {Array.from({ length: 8 }, (_, index) => <i key={index} />)}
                <Check size={17} aria-hidden="true" /> Demo sale complete. Salamat!
              </div>}
            </div>
          </div>
        </div>
      </section>

      <section className="tf-why-section tf-section" id="why-tindaflow">
        <div className="tf-container">
          <div className="tf-why-heading tf-reveal"><span className="tf-kicker">MADE FOR THE DAILY ROUTINE</span><h2>Less switching.<br /><span>More sari-sari flow.</span></h2></div>
          <div className="tf-why-grid">
            {everydayWins.map((item, index) => {
              const Icon = item.icon;
              return <article className="tf-why-card tf-reveal" key={item.title} style={{ '--reveal-delay': `${index * 80}ms` }}>
                <span><Icon size={21} aria-hidden="true" /></span><h3>{item.title}</h3><p>{item.text}</p>
              </article>;
            })}
          </div>
        </div>
      </section>

      <section className="tf-reviews-section tf-section" id="reviews">
        <div className="tf-container tf-reviews-layout">
          <div className="tf-reviews-copy tf-reveal">
            <span className="tf-kicker">WHAT MATTERS AT THE COUNTER</span>
            <h2>Built around the<br /><span>work at your counter.</span></h2>
            <p>From product search and barcode scans to customer balances and stock checks, TindaFlow brings everyday store tasks into one straightforward workspace.</p>
          </div>
          <div className="tf-review-points">
            <article className="tf-review-point tf-reveal"><span>01</span><div><h3>Serve without the scramble</h3><p>Search, favorites, barcode scanning, and quick custom items help keep checkout moving.</p></div><ShoppingCart size={21} aria-hidden="true" /></article>
            <article className="tf-review-point tf-reveal"><span>02</span><div><h3>Keep the listahan clear</h3><p>See customer balances and record Hulog payments in the Utang area.</p></div><Users size={21} aria-hidden="true" /></article>
            <article className="tf-review-point tf-reveal"><span>03</span><div><h3>Know what needs attention</h3><p>Check stock levels, sales history, and payment summaries without juggling separate notes.</p></div><ClipboardList size={21} aria-hidden="true" /></article>
          </div>
        </div>
      </section>

      <section className="tf-guide-section tf-section" id="guide">
        <div className="tf-container tf-guide-layout">
          <div className="tf-guide-cover-wrap tf-reveal" aria-hidden="true">
            <div className="tf-guide-cover">
              <span className="tf-guide-cover-top">TINDAFLOW · QUICK START</span>
              <img src="/logo.webp" alt="" />
              <strong>Gabay sa<br />Paggamit</strong>
              <span className="tf-guide-cover-bottom">POS &amp; INVENTORY</span>
            </div>
            <div className="tf-guide-cover-shadow" />
          </div>
          <div className="tf-guide-copy tf-reveal">
            <span className="tf-kicker">A HANDY GUIDE FOR YOUR STORE</span>
            <h2>Gabay sa Paggamit<br /><span>ng TindaFlow.</span></h2>
            <p>Keep a clear, practical quick-start manual close by for owners and cashiers. Download it once and refer to it whenever you need a refresher.</p>
            <ul>
              <li><Check size={17} aria-hidden="true" /> Paano mag-benta sa counter</li>
              <li><Check size={17} aria-hidden="true" /> Pag-track ng Lista / Utang at Hulog</li>
              <li><Check size={17} aria-hidden="true" /> Paano mag-restock at mag-monitor ng stock</li>
              <li><Check size={17} aria-hidden="true" /> Quick tips para sa araw-araw na gamit</li>
            </ul>
            <button className="tf-button tf-button-primary tf-guide-download" type="button" onClick={downloadUserGuide} disabled={isGeneratingGuide}>
              <FileDown size={19} aria-hidden="true" /> {isGeneratingGuide ? 'Inihahanda ang PDF…' : 'I-download ang Gabay (PDF)'} <ArrowRight size={18} aria-hidden="true" />
            </button>
            <small className="tf-guide-note">PDF · Handa sa loob ng ilang segundo · Libre</small>
          </div>
        </div>
      </section>

      <section className="tf-final-cta">
        <div className="tf-final-glow" aria-hidden="true" />
        <div className="tf-final-content tf-reveal">
          <span className="tf-final-mark"><Sparkles size={18} aria-hidden="true" /> SIMPLENG SIMULA, MAS MAAYOS NA ARAW</span>
          <h2>Ready na ang TindaFlow<br />para sa iyong tindahan?</h2>
          <p>Bring your sales, stock, and suki list into one smoother flow.</p>
          <Link className="tf-button tf-button-light" to="/login">Magsimula na <ArrowRight size={18} aria-hidden="true" /></Link>
        </div>
      </section>

      <footer className="tf-footer">
        <div className="tf-container tf-footer-main">
          <div className="tf-footer-brand">
            <a className="tf-brand" href="#home"><img src="/logo.webp" alt="" /><span>TindaFlow</span></a>
            <p>Gawa para sa mga Suki at Tindera.</p>
          </div>
          <div className="tf-footer-links">
            <div><strong>Explore</strong><a href="#features" onClick={(event) => scrollToSection(event, 'features')}>Features</a><a href="#how-it-works" onClick={(event) => scrollToSection(event, 'how-it-works')}>How it works</a><a href="#why-tindaflow" onClick={(event) => scrollToSection(event, 'why-tindaflow')}>Why TindaFlow</a></div>
              <div><strong>Get started</strong><a href="#guide" onClick={(event) => scrollToSection(event, 'guide')}>User guide</a><Link to="/login">Sign in</Link><a href="#home" onClick={(event) => scrollToSection(event, 'home')}>Back to top <ArrowUpRight size={13} aria-hidden="true" /></a></div>
          </div>
        </div>
        <div className="tf-container tf-footer-bottom"><span>© {new Date().getFullYear()} TindaFlow</span><span>One smoother day at a time.</span></div>
      </footer>
    </main>
  );
}
