const WORDS = ['araw', 'bayabas', 'bituin', 'buko', 'dagat', 'dilaw', 'gulay', 'halaman', 'ilog', 'itlog', 'kahoy', 'kalabaw', 'kalamansi', 'kape', 'lansones', 'langka', 'mangga', 'manok', 'niyog', 'pandesal', 'papaya', 'pinya', 'puto', 'sampalok', 'santol', 'saging', 'suman', 'talong', 'tinapay', 'tubig', 'ulan', 'ulap'];
const pick = (count) => crypto.getRandomValues(new Uint32Array(1))[0] % count;

/** Easy to read out and type on a phone, such as "mangga-ulan-4821". Meant to be changed by the cashier. */
export const easyPassword = () => `${WORDS[pick(WORDS.length)]}-${WORDS[pick(WORDS.length)]}-${String(pick(10_000)).padStart(4, '0')}`;

/** Gmail delivers name+ana@gmail.com to name@gmail.com, so reset links for a cashier reach the owner. Null for other email services. */
export function ownerInboxEmail(ownerEmail, cashierName) {
  const gmail = /^([^@+]+)(?:\+[^@]*)?@(gmail\.com)$/i.exec(ownerEmail ?? '');
  const tag = cashierName.trim().split(/\s+/)[0].normalize('NFD').replace(/[^a-z0-9]/gi, '').toLowerCase();
  return gmail && tag ? `${gmail[1]}+${tag}@${gmail[2].toLowerCase()}` : null;
}

export const newPasswordText = ({ name, email, password }) =>
  `Hi ${name}! Ito ang pang-sign in mo sa TindaFlow.\nEmail: ${email}\nPassword: ${password}\nPagka-sign in, palitan mo ang password sa My account. Huwag itong ibigay sa iba.`;

export const askOwnerText = (email) =>
  `Hi po! Nakalimutan ko po ang password ko sa TindaFlow. Puwede po bang gawan ninyo ako ng bago?${email.trim() ? ` Ang email ko po: ${email.trim()}` : ''}`;
