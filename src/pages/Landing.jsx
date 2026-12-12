import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronRight, Eye, FileDown } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import Modal from '../components/Modal.jsx';
import { demoLink } from '../demo/mode.js';
import { categoryColor } from '../lib/categoryColor.js';
import { sway } from '../lib/sway.js';
import { generateUserGuidePdf } from '../utils/generateUserGuidePdf.js';

const products = [
  { id: 'alaska', name: 'Alaska Evap', price: 40, category: 'Dairy' },
  { id: 'tuna', name: 'Century Tuna', price: 46, category: 'Canned Goods' },
  { id: 'birch-tree', name: 'Birch Tree', price: 13, category: 'Beverages' },
];
const quickCash = [50, 100, 500];

const features = [
  {
    title: 'Mabilis na benta',
    text: 'Tap a product or scan its barcode. The total and the exact sukli are on screen before you finish the sale.',
    image: 'app-sell',
    alt: 'The selling screen: products with price tags on the left, the current order, total and sukli on the right.',
  },
  {
    title: 'Malinaw na listahan ng utang',
    text: 'See how much each suki owes and what they bought. Record a hulog, partial or full, and the balance updates.',
    image: 'app-utang',
    phoneOnly: true,
    alt: 'The utang screen on a phone: a customer’s balance, unpaid sales and a button to record a payment.',
  },
  {
    title: 'Alam mo ang tubo at ang paubos na',
    text: 'Open the dashboard to see today’s sales, estimated profit, and the products you need to restock. Profit is estimated from the product costs you record.',
    image: 'app-dashboard',
    alt: 'The dashboard: sales today, estimated profit, payment totals and products that need restocking.',
  },
];

const more = [
  ['Tingi at bundle', 'Sell a product by the piece or as a pack with its own price.'],
  ['GCash at Maya', 'Record e-wallet payments and see them apart from cash and utang.'],
  ['Account para sa tindera', 'Give each cashier their own sign-in, so you know who made each sale.'],
  ['Sales reports', 'Review a day, a week or a month, then download or print it.'],
];

const steps = [
  ['I-lista ang paninda', 'Add your products with their price and stock. Add the cost too, so the app can estimate your profit.'],
  ['Magbenta sa counter', 'Tap or scan each item, then choose cash, GCash / Maya, or charge it to utang.'],
  ['Tingnan ang tubo', 'At the end of the day, check your sales, your estimated profit and what to restock.'],
];

const guideTopics = [
  'Paano magbenta sa counter',
  'Pag-track ng lista, utang at hulog',
  'Paano mag-restock at mag-monitor ng stock',
  'Quick tips para sa araw-araw na gamit',
];

const formatPeso = (value) => `₱${value.toFixed(2)}`;

// The app uses the address after # for its pages, so section links scroll without changing it.
function scrollToSection(event, id) {
  event.preventDefault();
  const section = document.getElementById(id);
  if (!section || typeof section.scrollIntoView !== 'function') return;
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  section.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}

const SectionLink = ({ to, children, ...props }) => <a href={`#${to}`} onClick={(event) => scrollToSection(event, to)} {...props}>{children}</a>;

function DemoCheckout({ onTryDemo }) {
  const [cart, setCart] = useState({});
  const [cashReceived, setCashReceived] = useState('');
  const [saleComplete, setSaleComplete] = useState(false);

  useEffect(() => {
    if (!saleComplete) return undefined;
    const timeout = window.setTimeout(() => setSaleComplete(false), 4000);
    return () => window.clearTimeout(timeout);
  }, [saleComplete]);

  const lines = products.filter((product) => cart[product.id]);
  const total = lines.reduce((sum, product) => sum + product.price * cart[product.id], 0);
  const received = Number.parseFloat(cashReceived) || 0;
  const canComplete = total > 0 && received >= total;

  const add = (product, tile) => {
    setSaleComplete(false);
    setCart((current) => ({ ...current, [product.id]: (current[product.id] ?? 0) + 1 }));
    sway(tile);
  };
  const complete = () => {
    setCart({});
    setCashReceived('');
    setSaleComplete(true);
  };

  return (
    <div className="lp-demo" role="group" aria-label="Try a sample checkout">
      <div className="lp-hang">
        {products.map((product) => (
          <div className="pos-tile" key={product.id} style={{ '--pack': categoryColor(product.category) }}>
            <button type="button" className="pos-product-card" aria-label={`Add ${product.name}, ${formatPeso(product.price)}`} onClick={(event) => add(product, event.currentTarget.parentElement)}>
              <span className="pos-product-details">
                <span className="pos-product-name">{product.name}</span>
                <span className="pos-product-footer"><span className="price-tag">{formatPeso(product.price)}</span></span>
              </span>
              <span className="pos-product-band">{product.category}</span>
            </button>
            {cart[product.id] > 0 && <span className="pos-tile-count" aria-hidden="true">{cart[product.id]}</span>}
          </div>
        ))}
      </div>

      <div className="lp-order">
        <div className="lp-order-lines">
          {lines.map((product) => (
            <div key={product.id}><span>{cart[product.id]} × {product.name}</span><span>{formatPeso(product.price * cart[product.id])}</span></div>
          ))}
          {!lines.length && (saleComplete
            ? <p className="lp-order-done" role="status"><Check className="size-5" aria-hidden="true" />Tapos na ang benta. Salamat!</p>
            : <p>Subukan: tap a product above to start a sale.</p>)}
        </div>
        <div className="lp-order-total"><span>Total</span><strong>{formatPeso(total)}</strong></div>
        <label htmlFor="lp-cash">Cash received</label>
        <div className="lp-cash">
          <input id="lp-cash" type="number" min="0" step="0.01" inputMode="decimal" placeholder="0.00" value={cashReceived} onChange={(event) => setCashReceived(event.target.value)} />
          {quickCash.map((amount) => <button key={amount} type="button" onClick={() => setCashReceived(String(amount))}>₱{amount}</button>)}
        </div>
        <div className="lp-order-change" aria-live="polite"><span>Sukli</span><strong>{formatPeso(Math.max(0, received - total))}</strong></div>
        <button className="lp-btn lp-btn-leaf" type="button" disabled={!canComplete} onClick={complete}>Complete sale</button>
      </div>
      <p className="lp-demo-note">Sample only, nothing is saved. To see the whole app, <button type="button" onClick={onTryDemo}>try the demo</button>.</p>
    </div>
  );
}

function DemoChooser({ onClose }) {
  return (
    <Modal title="Try the demo" onClose={onClose}>
      <p className="mb-4">Look around a made-up store. You do not need an account, and nothing you tap is saved.</p>
      <div className="grid gap-3">
        <a className="demo-choice" href={demoLink('owner')}><span><strong>View as owner</strong>See sales, profit, stock, Utang and reports.</span><ChevronRight className="size-5 shrink-0" aria-hidden="true" /></a>
        <a className="demo-choice" href={demoLink('cashier')}><span><strong>View as cashier</strong>See what a tindera uses to sell and record Utang.</span><ChevronRight className="size-5 shrink-0" aria-hidden="true" /></a>
      </div>
    </Modal>
  );
}

function Screenshot({ image, alt, phoneOnly }) {
  if (phoneOnly) return <img className="lp-shot lp-shot-phone" src={`/${image}.webp`} alt={alt} width="585" height="1140" loading="lazy" />;
  return (
    <picture>
      <source media="(max-width: 700px)" srcSet={`/${image}-phone.webp`} width="585" height="1140" />
      <img className="lp-shot" src={`/${image}.webp`} alt={alt} width="1280" height="800" loading="lazy" />
    </picture>
  );
}

export default function Landing() {
  const { status, message, retry } = useAuth();
  const [isGeneratingGuide, setIsGeneratingGuide] = useState(false);
  const [guideError, setGuideError] = useState('');
  const [choosingDemo, setChoosingDemo] = useState(false);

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

  if (status === 'loading') return null;
  if (status === 'error') {
    return (
      <main className="grid min-h-screen place-items-center px-5">
        <div className="alert alert-error max-w-lg" role="alert">
          <div><strong>Your store did not open.</strong><p>{message}</p></div>
          <button className="btn btn-primary btn-sm" onClick={retry}>Try again</button>
        </div>
      </main>
    );
  }

  const guideLabel = isGeneratingGuide ? 'Inihahanda ang PDF…' : 'I-download ang gabay (PDF)';

  return (
    <div className="lp" id="home">
      <header className="lp-nav">
        <div className="lp-wrap">
          <SectionLink to="home" className="lp-brand" aria-label="TindaFlow home"><img src="/logo.svg" alt="" /></SectionLink>
          <nav aria-label="Main navigation">
            <SectionLink to="features">Features</SectionLink>
            <SectionLink to="how-it-works">How it works</SectionLink>
            <button type="button" onClick={downloadUserGuide} disabled={isGeneratingGuide}>{isGeneratingGuide ? 'Preparing…' : 'Gabay sa Tindahan (PDF)'}</button>
          </nav>
          <Link className="lp-btn lp-btn-leaf" to="/login">Mag-sign in</Link>
        </div>
      </header>

      <main>
        <section className="lp-hero">
          <div className="lp-wrap">
            <div className="lp-hero-copy">
              <h1><span>Palaguin ang benta.</span> <span>Pasimplehin ang tindahan.</span></h1>
              <p>TindaFlow is a POS and inventory app for sari-sari stores. Ring up sales, keep your utang list, count stock and see your daily tubo, on a phone or a laptop.</p>
              <div className="lp-actions">
                <Link className="lp-btn lp-btn-karton" to="/login">Buksan ang Benta (POS)</Link>
                <button className="lp-btn lp-btn-clear" type="button" onClick={() => setChoosingDemo(true)}><Eye className="size-5" aria-hidden="true" />Try the demo</button>
              </div>
            </div>
            <DemoCheckout onTryDemo={() => setChoosingDemo(true)} />
          </div>
        </section>

        <section className="lp-section" id="features">
          <div className="lp-wrap">
            <h2>Para sa araw-araw na takbo ng tindahan</h2>
            {features.map((feature) => (
              <article className={`lp-feature ${feature.phoneOnly ? 'is-phone' : ''}`} key={feature.title}>
                <div><h3>{feature.title}</h3><p>{feature.text}</p></div>
                <Screenshot {...feature} />
              </article>
            ))}
            <dl className="lp-more">
              {more.map(([title, text]) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}
            </dl>
          </div>
        </section>

        <section className="lp-section lp-steps" id="how-it-works">
          <div className="lp-wrap">
            <h2>Tatlong hakbang para makapagsimula</h2>
            <ol>
              {steps.map(([title, text], index) => (
                <li key={title}><span className="price-tag" aria-hidden="true">{index + 1}</span><h3>{title}</h3><p>{text}</p></li>
              ))}
            </ol>
          </div>
        </section>

        <section className="lp-section" id="guide">
          <div className="lp-wrap lp-guide">
            <div className="lp-booklet" aria-hidden="true"><img src="/icon.svg" alt="" /><strong>Gabay sa paggamit</strong><span>TindaFlow</span></div>
            <div>
              <h2>May gabay para sa may-ari at tindera</h2>
              <p>A short PDF manual you can print or keep on your phone.</p>
              <ul>{guideTopics.map((topic) => <li key={topic}><Check className="size-5" aria-hidden="true" />{topic}</li>)}</ul>
              <button className="lp-btn lp-btn-leaf" type="button" onClick={downloadUserGuide} disabled={isGeneratingGuide}><FileDown className="size-5" aria-hidden="true" />{guideLabel}</button>
            </div>
          </div>
        </section>

        <section className="lp-final">
          <div className="lp-wrap">
            <h2>Handa na ang TindaFlow para sa iyong tindahan</h2>
            <Link className="lp-btn lp-btn-karton" to="/login">Magsimula na</Link>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap">
          <img src="/logo-full-white.svg" alt="TindaFlow: POS at inventory para sa sari-sari store" width="320" height="80" loading="lazy" />
          <p>© {new Date().getFullYear()} TindaFlow. Gawa para sa mga suki at tindera.</p>
          <nav aria-label="Footer">
            <SectionLink to="features">Features</SectionLink>
            <SectionLink to="how-it-works">How it works</SectionLink>
            <SectionLink to="guide">Gabay</SectionLink>
            <Link to="/privacy">Privacy</Link>
            <Link to="/login">Mag-sign in</Link>
          </nav>
        </div>
      </footer>

      {choosingDemo && <DemoChooser onClose={() => setChoosingDemo(false)} />}
      {guideError && <p className="lp-error" role="alert">{guideError}</p>}
    </div>
  );
}
