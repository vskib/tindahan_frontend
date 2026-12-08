import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, ArrowUpRight, Check, Croissant, Milk, Search, Sparkles } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import { Loading } from '../components/Ui.jsx';

const features = [
  {
    number: '01',
    title: 'Mabilis at maayos na bentahan',
    description: 'Maghanap ng produkto, bumuo ng order, tumanggap ng bayad, at panatilihing mabilis ang pila sa iisang malinaw na screen.',
    icon: <><path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h8.5a2 2 0 0 0 1.9-1.4L21 8H6" /><circle cx="10" cy="20" r="1" /><circle cx="18" cy="20" r="1" /></>,
  },
  {
    number: '02',
    title: 'Alamin ang laman ng mga estante',
    description: 'Ilagay sa iisang lugar ang detalye at stock ng produkto, at madaling magdagdag o magbawas ng imbentaryo.',
    icon: <><path d="M4 7h16v13H4zM3 4h18v3H3z" /><path d="M9 11h6" /></>,
  },
  {
    number: '03',
    title: 'Subaybayan ang takbo ng tindahan',
    description: 'Tingnan ang kasaysayan at buod ng benta, at ihanda ang mga resibo kapag kailangan.',
    icon: <><path d="M4 19V5M4 19h17" /><path d="m7 15 4-4 3 2 6-7" /></>,
  },
];

function FeatureIcon({ children }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
}

export default function Landing() {
  const { status, message, retry } = useAuth();

  if (status === 'loading') return <div className="mx-auto w-full px-4 py-5"><Loading text="Nagsisimula…" variant="detail" /></div>;
  if (status === 'error') {
    return (
      <main className="landing-page grid min-h-screen place-items-center px-5">
        <div className="alert alert-error max-w-lg" role="alert">
          <div><strong>Hindi makakonekta sa tindahan mo.</strong><p>{message}</p></div>
          <button className="btn btn-primary btn-sm" onClick={retry}>Subukang muli</button>
        </div>
      </main>
    );
  }

  return (
    <main className="landing-page">
      <header className="landing-nav">
        <a className="landing-brand" href="#home" aria-label="Pangunahing pahina ng Che's Tindahan">
          <img src="/grocery-store.png" alt="" />
          <span>Che’s Tindahan</span>
        </a>
        <nav aria-label="Pangunahing nabigasyon">
          <a className="landing-nav-link" href="#features">Mga tampok</a>
          <Link className="landing-signin" to="/login">Mag-sign in <ArrowUpRight className="size-4" aria-hidden="true" /></Link>
        </nav>
      </header>

      <section className="landing-hero" id="home">
        <div className="landing-hero-copy">
          <div className="landing-eyebrow"><span /> PARA SA ARAW-ARAW</div>
          <h1>Mas maayos ang<br /><span>takbo ng tindahan.</span></h1>
          <p className="landing-lede">Mas madaling pamahalaan ang benta, stock, at iba pang kailangan para tuloy-tuloy ang takbo ng tindahan mo.</p>
          <div className="landing-actions">
            <Link className="landing-primary-button" to="/login">Buksan ang tindahan <ArrowRight className="size-4" aria-hidden="true" /></Link>
            <a className="landing-secondary-link" href="#features">Tingnan <ArrowDown className="size-4" aria-hidden="true" /></a>
          </div>
          <div className="landing-note"><span className="landing-check"><Check className="size-3" aria-hidden="true" /></span> Isang kapaki-pakinabang na lugar para sa buong tindahan</div>
        </div>

        <div className="landing-visual" role="img" aria-label="Silipin ang screen ng bentahan">
          <div className="landing-orbit landing-orbit-one" />
          <div className="landing-orbit landing-orbit-two" />
          <div className="landing-pos-card">
            <div className="landing-pos-top">
              <span className="landing-pos-brand"><img src="/grocery-store.png" alt="" /> Tindahan POS</span>
              <span className="landing-open"><i /> BUKAS</span>
            </div>
            <div className="landing-pos-title">Mabilis na bentahan</div>
            <div className="landing-search"><Search className="size-3.5" aria-hidden="true" /> Maghanap ng produkto <kbd>/</kbd></div>
            <div className="landing-product">
              <span className="landing-product-icon landing-product-bread"><Croissant className="size-4" aria-hidden="true" /></span>
              <span><strong>Pandesal</strong><small>Panaderya · May stock</small></span>
              <b>₱3.00</b>
            </div>
            <div className="landing-product">
              <span className="landing-product-icon landing-product-drink"><Milk className="size-4" aria-hidden="true" /></span>
              <span><strong>Sariwang gatas</strong><small>Gatas · May stock</small></span>
              <b>₱32.50</b>
            </div>
            <div className="landing-cart">
              <span><small>2 produkto</small><strong>Kabuuan ng order</strong></span>
              <b>₱35.50</b>
            </div>
            <div className="landing-demo-button">Magpatuloy sa bayad <ArrowRight className="size-3.5" aria-hidden="true" /></div>
          </div>
          <div className="landing-float-card landing-float-stock">
            <span className="landing-float-icon"><Check className="size-4" aria-hidden="true" /></span><span><strong>Na-update ang stock</strong><small>Maayos ang lahat</small></span>
          </div>
          <div className="landing-float-card landing-float-sale">
            <span className="landing-sale-bars"><i /><i /><i /><i /><i /></span>
            <span><strong>Isang tingin sa benta</strong><small>Alamin ang takbo ng araw mo</small></span>
          </div>
          <Sparkles className="landing-spark landing-spark-one size-6" aria-hidden="true" />
          <Sparkles className="landing-spark landing-spark-two size-4" aria-hidden="true" />
        </div>
      </section>

      <section className="landing-features" id="features">
        <div className="landing-section-heading">
          <div>          <div className="landing-eyebrow"><span /> MAS MADALI ARAW-ARAW</div><h2>Lahat ng kailangan.<br /><span>Walang sagabal.</span></h2></div>
          <p>Mula sa unang scan hanggang sa pagtatapos ng araw, magkakasama ang mga gawaing kailangan sa tindahan mo.</p>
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
        <div><Sparkles className="landing-cta-mark size-5" aria-hidden="true" /><h2>Handa na kami kapag handa ka na.</h2><p>Mag-sign in at ipagpatuloy ang pagpapatakbo ng tindahan mo.</p></div>
        <Link className="landing-primary-button landing-cta-button" to="/login">Pumunta sa tindahan <ArrowRight className="size-4" aria-hidden="true" /></Link>
      </section>

      <footer className="landing-footer">
        <a className="landing-brand" href="#home"><img src="/grocery-store.png" alt="" /><span>Che’s Tindahan</span></a>
        <span>Mas magaan ang araw-araw.</span>
      </footer>
    </main>
  );
}
