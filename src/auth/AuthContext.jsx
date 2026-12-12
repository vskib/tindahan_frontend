import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { DEMO, DEMO_PEOPLE } from '../demo/mode.js';
import { clearStoredSession, setRememberSession, storedSession, supabase } from '../lib/supabase.js';
import { api, setUnauthorizedHandler } from '../lib/api.js';
import { checkConnection, isOffline, subscribeConnection } from '../lib/connection.js';
import { noConnection, SIGN_IN_NEEDS_INTERNET } from '../lib/messages.js';
import { clearOfflineCatalog } from '../lib/offlineCatalog.js';
import { saveCashier, saveStaff } from '../lib/knownCashiers.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

const PROFILE_KEY = 'tindahan.profile';   // name and role only, so the app can open without internet
const savedProfile = (userId) => {
  try {
    const profile = JSON.parse(window.localStorage.getItem(PROFILE_KEY));
    return profile?.id === userId ? profile : null;
  } catch { return null; }
};
const saveProfile = (profile) => { try { window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch { /* only needed offline */ } };
const forgetStore = () => { window.localStorage.removeItem(PROFILE_KEY); clearOfflineCatalog(); };

/** Lets Forgot password on this device fill in the cashier's own email. Never holds up or breaks signing in. */
const rememberCashiers = (profile, email) => {
  if (profile.role === 'cashier') saveCashier(profile, email);
  else if (profile.role === 'owner') api('/api/users').then(({ data }) => saveStaff(data)).catch(() => { /* tried again next time */ });
};

// The demo has no account and no session. Signing out leaves it.
const demoAuth = DEMO && {
  status: 'ready', profile: DEMO_PEOPLE[DEMO], email: DEMO_PEOPLE[DEMO].email, message: null, isOwner: DEMO === 'owner',
  login: async () => {}, retry: () => {}, logout: () => { window.location.href = '/'; },
};
export const AuthProvider = ({ children }) => (DEMO ? <Ctx.Provider value={demoAuth}>{children}</Ctx.Provider> : <StoreAuthProvider>{children}</StoreAuthProvider>);

function StoreAuthProvider({ children }) {
  // status: loading | anon | ready | error
  const [state, setState] = useState({ status: 'loading', profile: null, email: null, message: null });
  const userIdRef = useRef(null);
  const authRevisionRef = useRef(0);
  const statusRef = useRef(state.status);
  statusRef.current = state.status;
  const unconfirmedRef = useRef(false);   // opened with saved details; ask the server as soon as it can be reached

  /** No internet: open with the sign-in and name saved on this device. The server still checks every request later. */
  const openSaved = useCallback(() => {
    const session = storedSession();
    const profile = session && savedProfile(session.user.id);
    if (!profile) return false;
    userIdRef.current = session.user.id;
    unconfirmedRef.current = true;
    setState({ status: 'ready', profile, email: session.user.email, message: null });
    return true;
  }, []);

  const loadProfile = useCallback(async (session, revision) => {
    try {
      const { data } = await api('/api/me');
      if (revision !== authRevisionRef.current) return;
      unconfirmedRef.current = false;
      saveProfile(data);
      setState({ status: 'ready', profile: data, email: session.user.email, message: null });
      rememberCashiers(data, session.user.email);
    } catch (e) {
      if (revision !== authRevisionRef.current) return;
      if (e.status === 401 || e.status === 403) {          // no profile / disabled / expired
        userIdRef.current = null;
        await supabase.auth.signOut({ scope: 'local' });
        if (revision !== authRevisionRef.current) return;
        forgetStore();
        setState({ status: 'anon', profile: null, email: null, message: e.message });
      } else if (!openSaved()) {
        setState({ status: 'error', profile: null, email: null, message: e.message });
      }
    }
  }, [openSaved]);

  useEffect(() => {
    const handle = (session) => {
      if (!session) {
        // Still saved on this device means it could not be renewed without internet, not that the person signed out.
        if (storedSession()) {
          if (userIdRef.current || openSaved()) return;
          setState({ status: 'error', profile: null, email: null, message: 'You need internet to open your store the first time. Turn on your Wi-Fi or mobile data, then try again.' });
          return;
        }
        authRevisionRef.current += 1;
        if (userIdRef.current) forgetStore();
        userIdRef.current = null;
        setState((s) => ({ status: 'anon', profile: null, email: null, message: s.message }));
        return;
      }
      if (userIdRef.current === session.user.id) return;    // token refresh: nothing to reload
      const revision = ++authRevisionRef.current;
      userIdRef.current = session.user.id;
      setState((s) => ({ ...s, status: 'loading', message: null }));
      loadProfile(session, revision);
    };
    // Renewing a sign-in over a bad connection can take half a minute, so open with the saved details before that.
    const waiting = setTimeout(() => {
      if (statusRef.current !== 'loading') return;
      checkConnection();   // Wi-Fi can be on with no internet behind it
      openSaved();
    }, isOffline() ? 0 : 4000);
    supabase.auth.getSession().then(({ data }) => handle(data.session));
    // Deferred: calling supabase methods synchronously inside this callback can deadlock the client.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => { setTimeout(() => handle(session), 0); });
    setUnauthorizedHandler(() => { supabase.auth.signOut({ scope: 'local' }); });
    const unsubscribe = subscribeConnection(() => {
      const session = storedSession();
      if (!isOffline() && unconfirmedRef.current && session) loadProfile(session, ++authRevisionRef.current);
    });
    return () => { clearTimeout(waiting); unsubscribe(); sub.subscription.unsubscribe(); };
  }, [loadProfile, openSaved]);

  const login = useCallback(async (email, password, rememberMe) => {
    setRememberSession(rememberMe);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (!error) return;
    if (error.name === 'AuthRetryableFetchError') throw new Error(navigator.onLine === false ? SIGN_IN_NEEDS_INTERNET : noConnection());
    // Deliberately vague: do not reveal whether the email exists.
    throw new Error(error.status === 429 ? 'You tried too many times. Wait a few minutes, then try again.' : 'Wrong email or password. Check them and try again.');
  }, []);
  // Other devices stay signed in unless asked otherwise; Supabase's own default signs out every device.
  const logout = useCallback(async ({ everywhere = false } = {}) => {
    // Without internet Supabase keeps retrying and can leave the sign-in behind, so do not wait for it and clear it here.
    if (!isOffline()) await Promise.race([supabase.auth.signOut({ scope: everywhere ? 'global' : 'local' }), new Promise((done) => setTimeout(done, 6000))]);
    await clearStoredSession();
    forgetStore();
    authRevisionRef.current += 1;
    userIdRef.current = null;
    setState({ status: 'anon', profile: null, email: null, message: null });
  }, []);
  const retry = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const revision = ++authRevisionRef.current;
    userIdRef.current = null;
    const session = data.session ?? storedSession();
    if (session) {
      setState((s) => ({ ...s, status: 'loading' }));
      userIdRef.current = session.user.id;
      loadProfile(session, revision);
    } else {
      setState((s) => ({ ...s, status: 'anon', profile: null, email: null }));
    }
  }, [loadProfile]);

  return <Ctx.Provider value={{ ...state, login, logout, retry, isOwner: state.profile?.role === 'owner' }}>{children}</Ctx.Provider>;
}
