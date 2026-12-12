import InfoPage, { LAWS } from '../components/InfoPage.jsx';

// What the app saves about the store's customers. What is saved about the people who use the app is in Rules.jsx.
// When the app starts saving something new about customers, change both languages and the date.
// The 2 months are done by the database: supabase/migrations/015_erase_paid_customer_details.sql.
const text = {
  tl: {
    title: 'Privacy policy ng TindaFlow app',
    updated: 'Disyembre 12, 2026',
    intro: 'Ito ang app na ginagamit ng tindahan. Nakasulat dito kung ano ang sine-save ng app tungkol sa mga customer na may utang, at kung bakit.',
    sections: [
      ['Ano ang sine-save ng app', [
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
        'Puwede mong hilingin na makita ang record mo, itama ang mali, o alisin agad ang pangalan mo kapag bayad na ang utang mo, kahit wala pang 2 buwan. Kausapin lang ang may-ari sa tindahan.',
      ]],
      ['Mga batas na nagpoprotekta sa iyo', [
        ['', LAWS.privacy, ': karapatan mong malaman kung ano ang sine-save tungkol sa iyo, makita ito, ipatama, at ipabura. Tungkulin naman ng tindahan na ingatan ito at huwag itago nang mas matagal kaysa kailangan.'],
        ['', LAWS.cybercrime, ': bawal buksan, kunin o baguhin ang records na nasa computer o online nang walang pahintulot.'],
        ['Kung hindi ka kuntento sa sagot ng tindahan, puwede kang magreklamo sa ', LAWS.commission, '.'],
      ]],
    ],
    other: { to: '/rules', label: 'Cashier ka ba? Basahin ang kasunduan sa paggamit ng app' },
  },
  en: {
    title: 'Privacy policy of the TindaFlow app',
    updated: 'December 12, 2026',
    intro: 'This is the app that the store uses. This page says what the app saves about customers who have Utang, and why.',
    sections: [
      ['What the app saves', [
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
        'You can ask to see your record, to correct a mistake, or to remove your name right away once your Utang is paid, even before the 2 months end. Just talk to the owner at the store.',
      ]],
      ['Laws that protect you', [
        ['', LAWS.privacy, ': you have the right to know what is saved about you, to see it, to have it corrected, and to have it erased. The store must keep it safe, and must not keep it longer than needed.'],
        ['', LAWS.cybercrime, ': nobody may open, take or change records on a computer or online without permission.'],
        ['If you are not happy with the store’s answer, you can complain to the ', LAWS.commission, '.'],
      ]],
    ],
    other: { to: '/rules', label: 'Are you a cashier? Read the user agreement' },
  },
};

export default function Privacy() { return <InfoPage text={text} />; }
