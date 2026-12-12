// Plain words for connection problems. Each message says what is wrong and what to do next.
const phoneIsOffline = () => navigator.onLine === false;

export const noConnection = () => (phoneIsOffline()
  ? 'No internet. Check your Wi-Fi or mobile data, then try again.'
  : 'TindaFlow cannot connect right now. Check your Wi-Fi or mobile data, then try again in a minute.');

export const SIGN_IN_NEEDS_INTERNET = 'You need internet to sign in. Turn on your Wi-Fi or mobile data, then try again. Once you are signed in, you can sell even without internet.';

/** Why a new password was not accepted. */
export function passwordProblem(error) {
  if (error.name === 'AuthRetryableFetchError') return noConnection();
  if (error.code === 'same_password') return 'That is already your password. Choose a different one.';
  if (error.code === 'weak_password') return 'That password is too easy to guess. Make it longer, or mix letters and numbers.';
  return 'The new password was not saved. Sign in again, then try once more.';
}
