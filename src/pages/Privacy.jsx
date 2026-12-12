import InfoPage from '../components/InfoPage.jsx';

// For the store's customers. What is saved about the people who use the app is in Rules.jsx.
// When the app starts saving something new about customers, change both languages and the date.
// The 2 months are done by the database: supabase/migrations/015_erase_paid_customer_details.sql.
const text = {
  tl: {
    title: 'Paano iniingatan ng tindahan ang impormasyon mo',
    updated: 'Disyembre 12, 2026',
    intro: 'Para ito sa mga customer ng tindahan. Nakasulat dito kung ano ang sine-save ng tindahan tungkol sa iyo kapag may utang ka, at kung bakit.',
    sections: [
      ['Ano ang sine-save ng tindahan', [
        'Kung may utang ka: ang pangalan mo, palayaw o address kung ibinigay mo, ang mga binili mo sa utang, ang limit mo, at ang mga bayad mo.',
        'Kung cash o e-wallet ang bayad mo, hindi sine-save ang pangalan mo.',
      ]],
      ['Bakit ito kailangan ng tindahan', [
        'Para tama ang listahan ng utang at bayad, at para mapaalalahanan ka sa utang mo.',
      ]],
      ['Sino ang nakakakita', [
        'Ang may-ari at ang mga cashier ng tindahan lang, gamit ang sarili nilang account at password. Hindi ito ibinebenta ng tindahan.',
        'Naka-save ito sa Supabase, ang online na serbisyong pinagtataguan ng records ng tindahan. Maaaring nasa labas ng Pilipinas ang mga computer nila.',
        'May kopya rin sa phone o computer ng tindahan para makabenta kahit walang internet, at sa backup file ng may-ari.',
      ]],
      ['Gaano katagal', [
        'Habang may utang ka, at 2 buwan pa matapos mong mabayaran ang lahat. Pagkatapos noon, kusang buburahin ng database ang pangalan, palayaw o address, at limit mo.',
        'Kung umutang ka ulit bago matapos ang 2 buwan, magsisimula ulit ang bilang kapag nabayaran mo na ang lahat.',
        'Maiiwan ang halaga ng mga benta at bayad para sa kuwenta ng tindahan, pero wala na roon ang pangalan mo. Maaaring nasa lumang backup file pa ito ng may-ari.',
      ]],
      ['Ano ang puwede mong hilingin sa tindahan', [
        'Puwede mong hilingin na makita ang record mo, itama ang mali, o alisin agad ang pangalan mo kapag bayad na ang utang mo, kahit wala pang 2 buwan.',
      ]],
      ['Mga batas na nagpoprotekta sa iyo', [
        'Data Privacy Act of 2012 (Republic Act No. 10173): karapatan mong malaman kung ano ang sine-save tungkol sa iyo, makita ito, ipatama, at ipabura. Tungkulin naman ng tindahan na ingatan ito at huwag itago nang mas matagal kaysa kailangan.',
        'Cybercrime Prevention Act of 2012 (Republic Act No. 10175): bawal buksan, kunin o baguhin ang records na nasa computer o online nang walang pahintulot.',
        'Kung hindi ka kuntento sa sagot ng tindahan, puwede kang magreklamo sa National Privacy Commission (privacy.gov.ph).',
      ]],
    ],
    other: { to: '/rules', label: 'Cashier ka ba? Basahin ang kasunduan sa paggamit ng app' },
  },
  en: {
    title: 'How the store takes care of your information',
    updated: 'December 12, 2026',
    intro: 'This is for the customers of the store. It says what the store saves about you when you have Utang, and why.',
    sections: [
      ['What the store saves', [
        'If you have Utang: your name, your nickname or address if you gave one, what you bought on Utang, your limit, and your payments.',
        'If you pay by cash or e-wallet, your name is not saved.',
      ]],
      ['Why the store needs it', [
        'To keep the list of Utang and payments right, and to remind you about your Utang.',
      ]],
      ['Who can see it', [
        'Only the owner and the cashiers of the store, each with their own account and password. The store does not sell it.',
        'It is saved with Supabase, the online service that keeps the store’s records. Their computers may be outside the Philippines.',
        'There is also a copy on the store’s own phone or computer, so it can sell without internet, and in the owner’s backup file.',
      ]],
      ['How long the store keeps it', [
        'While you have Utang, and for 2 months after everything is paid. After that, the database erases your name, your nickname or address, and your limit by itself.',
        'If you take new Utang before the 2 months end, the count starts again once you have paid everything.',
        'The amounts of the sales and payments stay for the store’s accounting, but without your name. An old backup file of the owner may still have it.',
      ]],
      ['What you can ask the store', [
        'You can ask to see your record, to correct a mistake, or to remove your name right away once your Utang is paid, even before the 2 months end.',
      ]],
      ['Laws that protect you', [
        'Data Privacy Act of 2012 (Republic Act No. 10173): you have the right to know what is saved about you, to see it, to have it corrected, and to have it erased. The store must keep it safe, and must not keep it longer than needed.',
        'Cybercrime Prevention Act of 2012 (Republic Act No. 10175): nobody may open, take or change records on a computer or online without permission.',
        'If you are not happy with the store’s answer, you can complain to the National Privacy Commission (privacy.gov.ph).',
      ]],
    ],
    other: { to: '/rules', label: 'Are you a cashier? Read the user agreement' },
  },
};

export default function Privacy() { return <InfoPage text={text} />; }
