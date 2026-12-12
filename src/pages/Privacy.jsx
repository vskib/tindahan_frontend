import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { OWNER_NAME, OWNER_PHONE } from '../lib/storeOwner.js';

// When the app starts saving something new about people, change both languages and the date.
// The 2 months are done by the database: supabase/migrations/015_erase_paid_customer_details.sql.
const pages = {
  tl: {
    name: 'Tagalog',
    title: 'Paano namin iniingatan ang impormasyon mo',
    updated: 'Huling binago: Disyembre 12, 2026',
    intro: 'Ako ang may-ari ng tindahang gumagamit ng TindaFlow. Nakasulat dito kung ano ang sine-save namin tungkol sa iyo, at kung bakit.',
    sections: [
      ['Ano ang sine-save namin', [
        'Kung may utang ka sa tindahan: ang pangalan mo, palayaw o address kung ibinigay mo, ang mga binili mo sa utang, ang limit mo, at ang mga bayad mo.',
        'Kung tindera o cashier ka: ang pangalan mo, ang email mo sa pag-sign in, at ang mga benta at iba pang ginawa mo sa app.',
        'Kung cash o e-wallet ang bayad mo, hindi namin sine-save ang pangalan mo.',
      ]],
      ['Bakit namin ito kailangan', [
        'Para tama ang listahan ng utang at bayad, mapaalalahanan ka sa utang mo, at malaman kung sino ang gumawa ng bawat benta.',
      ]],
      ['Sino ang nakakakita', [
        'Ang may-ari at ang mga cashier ng tindahan lang, gamit ang sarili nilang account at password. Hindi namin ito ibinebenta.',
        'Naka-save ito sa Supabase, ang online na serbisyong pinagtataguan ng records ng app. Maaaring nasa labas ng Pilipinas ang mga computer nila.',
        'May kopya rin sa phone o computer ng tindahan para makabenta kahit walang internet, at sa backup file ng may-ari.',
      ]],
      ['Gaano katagal', [
        'Habang may utang ka, at 2 buwan pa matapos mong mabayaran ang lahat. Pagkatapos noon, kusang buburahin ng database ang pangalan, palayaw o address, at limit mo.',
        'Kung umutang ka ulit bago matapos ang 2 buwan, magsisimula ulit ang bilang kapag nabayaran mo na ang lahat.',
        'Maiiwan ang halaga ng mga benta at bayad para sa kuwenta ng tindahan, pero wala na roon ang pangalan mo. Maaaring nasa lumang backup file pa ito ng may-ari.',
      ]],
      ['Ano ang puwede mong hilingin', [
        'Puwede mong hilingin na makita ang record mo, itama ang mali, o alisin agad ang pangalan mo kapag bayad na ang utang mo, kahit wala pang 2 buwan.',
      ]],
      ['Mga batas na nagpoprotekta sa iyo', [
        'Data Privacy Act of 2012 (Republic Act No. 10173): karapatan mong malaman kung ano ang sine-save tungkol sa iyo, makita ito, ipatama, at ipabura. Tungkulin naman ng tindahan na ingatan ito at huwag itago nang mas matagal kaysa kailangan.',
        'Cybercrime Prevention Act of 2012 (Republic Act No. 10175): bawal buksan, kunin o baguhin ang records na nasa computer o online nang walang pahintulot.',
        'Kung hindi ka kuntento sa sagot namin, puwede kang magreklamo sa National Privacy Commission (privacy.gov.ph).',
      ]],
      ['Kung bumibisita ka lang sa website', [
        'Walang ads at walang tracking dito. Gawa-gawa lang ang tindahan sa demo, at walang nase-save sa ginagawa mo roon.',
      ]],
    ],
    contact: 'May tanong ka?',
    call: 'Tumawag o mag-text sa akin:',
    visit: 'Pumunta sa tindahan at hanapin ang may-ari.',
    owner: 'May-ari ng tindahan',
    back: 'Bumalik',
  },
  en: {
    name: 'English',
    title: 'How we take care of your information',
    updated: 'Last updated: December 12, 2026',
    intro: 'I am the owner of the store that uses TindaFlow. This page says what we save about you, and why.',
    sections: [
      ['What we save', [
        'If you have Utang at the store: your name, your nickname or address if you gave one, what you bought on Utang, your limit, and your payments.',
        'If you are a cashier: your name, your sign-in email, and the sales and other things you do in the app.',
        'If you pay by cash or e-wallet, we do not save your name.',
      ]],
      ['Why we need it', [
        'To keep the list of Utang and payments right, to remind you about your Utang, and to know who made each sale.',
      ]],
      ['Who can see it', [
        'Only the owner and the cashiers of the store, each with their own account and password. We do not sell it.',
        'It is saved with Supabase, the online service that stores the app’s records. Their computers may be outside the Philippines.',
        'There is also a copy on the store’s own phone or computer, so it can sell without internet, and in the owner’s backup file.',
      ]],
      ['How long we keep it', [
        'While you have Utang, and for 2 months after everything is paid. After that, the database erases your name, your nickname or address, and your limit by itself.',
        'If you take new Utang before the 2 months end, the count starts again once you have paid everything.',
        'The amounts of the sales and payments stay for the store’s accounting, but without your name. An old backup file of the owner may still have it.',
      ]],
      ['What you can ask for', [
        'You can ask to see your record, to correct a mistake, or to remove your name right away once your Utang is paid, even before the 2 months end.',
      ]],
      ['Laws that protect you', [
        'Data Privacy Act of 2012 (Republic Act No. 10173): you have the right to know what is saved about you, to see it, to have it corrected, and to have it erased. The store must keep it safe, and must not keep it longer than needed.',
        'Cybercrime Prevention Act of 2012 (Republic Act No. 10175): nobody may open, take or change records on a computer or online without permission.',
        'If you are not happy with our answer, you can complain to the National Privacy Commission (privacy.gov.ph).',
      ]],
      ['If you are only visiting the website', [
        'There are no ads and no tracking here. The store in the demo is made up, and nothing you do there is saved.',
      ]],
    ],
    contact: 'Do you have a question?',
    call: 'Call or text me:',
    visit: 'Please visit the store and ask for the owner.',
    owner: 'Store owner',
    back: 'Back',
  },
};

export default function Privacy() {
  const [language, setLanguage] = useState('tl');
  const page = pages[language];
  useEffect(() => { window.scrollTo(0, 0); }, []);   // the link to this page is at the bottom of the front page

  return (
    <div className="lp">
      <header className="lp-nav">
        <div className="lp-wrap">
          <Link to="/" className="lp-brand" aria-label="TindaFlow home"><img src="/logo.svg" alt="" /></Link>
          <Link className="lp-btn lp-btn-leaf ml-auto" to="/">{page.back}</Link>
        </div>
      </header>
      <main className="lp-wrap lp-privacy" lang={language}>
        <div className="lp-language" role="group" aria-label="Language">
          {Object.entries(pages).map(([code, { name }]) => <button key={code} type="button" lang={code} aria-pressed={code === language} onClick={() => setLanguage(code)}>{name}</button>)}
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
          <h2>{page.contact}</h2>
          {OWNER_PHONE
            ? <p>{page.call} <a href={`tel:${OWNER_PHONE.replace(/[^\d+]/g, '')}`}>{OWNER_PHONE}</a></p>
            : <p>{page.visit}</p>}
          {OWNER_NAME && <p><strong>{OWNER_NAME}</strong>, {page.owner}</p>}
        </section>
        <p className="lp-privacy-date">{page.updated}</p>
      </main>
    </div>
  );
}
