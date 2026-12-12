import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { OWNER_NAME, OWNER_PHONE } from '../lib/storeOwner.js';

const words = {
  tl: { name: 'Tagalog', updated: 'Huling binago', contact: 'May tanong ka?', call: 'Tumawag o mag-text sa akin:', visit: 'Pumunta sa tindahan at hanapin ang may-ari.', owner: 'May-ari ng tindahan', back: 'Bumalik' },
  en: { name: 'English', updated: 'Last updated', contact: 'Do you have a question?', call: 'Call or text me:', visit: 'Please visit the store and ask for the owner.', owner: 'Store owner', back: 'Back' },
};

/** A page of plain text in Tagalog and English. text: { tl, en }, each { title, updated, intro, sections: [[heading, lines]], other: { to, label } }. */
export default function InfoPage({ text }) {
  const { state } = useLocation();   // { from, language } when opened from the sign-in page, My account, or the other text page
  const [language, setLanguage] = useState(state?.language ?? 'tl');
  const page = text[language];
  const word = words[language];
  const from = state?.from ?? '/';
  useEffect(() => { window.scrollTo(0, 0); }, [text]);   // the links to these pages are at the bottom of other pages

  return (
    <div className="lp">
      <header className="lp-nav">
        <div className="lp-wrap">
          <Link to="/" className="lp-brand" aria-label="TindaFlow home"><img src="/logo.svg" alt="" /></Link>
          <Link className="lp-btn lp-btn-leaf ml-auto" to={from}>{word.back}</Link>
        </div>
      </header>
      <main className="lp-wrap lp-privacy" lang={language}>
        <div className="lp-language" role="group" aria-label="Language">
          {Object.entries(words).map(([code, { name }]) => <button key={code} type="button" lang={code} aria-pressed={code === language} onClick={() => setLanguage(code)}>{name}</button>)}
        </div>
        <h1>{page.title}</h1>
        <p>{page.intro}</p>
        {page.sections.map(([heading, lines]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            {lines.map((line) => <p key={line}>{line}</p>)}
          </section>
        ))}
        <section className="lp-privacy-contact">
          <h2>{word.contact}</h2>
          {OWNER_PHONE
            ? <p>{word.call} <a href={`tel:${OWNER_PHONE.replace(/[^\d+]/g, '')}`}>{OWNER_PHONE}</a></p>
            : <p>{word.visit}</p>}
          {OWNER_NAME && <p><strong>{OWNER_NAME}</strong>, {word.owner}</p>}
        </section>
        <p><Link className="lp-privacy-other" to={page.other.to} state={{ from, language }}>{page.other.label}</Link></p>
        <p className="lp-privacy-date">{word.updated}: {page.updated}</p>
      </main>
    </div>
  );
}
