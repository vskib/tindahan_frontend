// Our own email template opens /#/reset-password?token_hash=…, which the reset page reads by itself (supabase/email/reset-password.html).
// Supabase's standard "reset password" email opens the app at /#access_token=…&type=recovery, or /#error=… when the link is too old.
// The app also uses the part after # for its own pages, so the link is read and removed before the app starts.
let link = null;

export function readAuthLink() {
  const params = new URLSearchParams(window.location.hash.replace(/^#\/?/, ''));
  const recovery = params.get('type') === 'recovery' && params.get('access_token') && params.get('refresh_token');
  if (!recovery && !params.get('error_code') && !params.get('error_description')) return;
  link = recovery ? { access_token: params.get('access_token'), refresh_token: params.get('refresh_token') } : { expired: true };
  window.history.replaceState(null, '', `${window.location.pathname}#/reset-password`);
}

export const authLink = () => link;
