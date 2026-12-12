import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

const words = {
  tl: { name: 'Tagalog', updated: 'Huling binago', back: 'Bumalik' },
  en: { name: 'English', updated: 'Last updated', back: 'Back' },
};

export const LAWS = {
  privacy: { name: 'Data Privacy Act of 2012 (Republic Act No. 10173)', href: 'https://lawphil.net/statutes/repacts/ra2012/ra_10173_2012.html' },
  cybercrime: { name: 'Cybercrime Prevention Act of 2012 (Republic Act No. 10175)', href: 'https://lawphil.net/statutes/repacts/ra2012/ra_10175_2012.html' },
  commission: { name: 'National Privacy Commission', href: 'https://privacy.gov.ph/' },
};

/** A line is plain text, or [text before, one of LAWS, text after] when it has a link in it. */
const Line = ({ line }) => {
  if (typeof line === 'string') return <p>{line}</p>;
  const [before, law, after] = line;
  return <p>{before}<a href={law.href} target="_blank" rel="noreferrer">{law.name}</a>{after}</p>;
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
            {lines.map((line) => <Line key={line} line={line} />)}
          </section>
        ))}
        <p><Link className="lp-privacy-other" to={page.other.to} state={{ from, language }}>{page.other.label}</Link></p>
        <p className="lp-privacy-date">{word.updated}: {page.updated}</p>
      </main>
    </div>
  );
}
