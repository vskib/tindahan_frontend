const EMAIL_KEY = 'tindahan.lastAccount';

export const rememberedEmail = () => window.localStorage.getItem(EMAIL_KEY) ?? '';

/**
 * Keeps the email here and hands the password to the browser's own password manager, which encrypts it and fills it
 * in next time. Never write the password to localStorage: anyone using the device could read it.
 */
export async function rememberLogin(email, password) {
  window.localStorage.setItem(EMAIL_KEY, email);
  if (!window.PasswordCredential) return;   // Safari and Firefox offer to save it by themselves when the form is sent
  try {
    await navigator.credentials.store(new window.PasswordCredential({ id: email, name: email, password }));
  } catch { /* the browser or the user declined; signing in still worked */ }
}

export const forgetLogin = () => window.localStorage.removeItem(EMAIL_KEY);
