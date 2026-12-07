export function createAuthStorage(localStore, sessionStore) {
  let rememberSession = true;
  let rememberChoiceExplicit = false;

  return {
    setRememberSession(value) {
      rememberSession = Boolean(value);
      rememberChoiceExplicit = true;
    },
    async getItem(key) {
      const persistentSession = localStore.getItem(key);
      if (persistentSession !== null) {
        if (!rememberChoiceExplicit) rememberSession = true;
        return persistentSession;
      }

      const temporarySession = sessionStore.getItem(key);
      if (temporarySession !== null && !rememberChoiceExplicit) rememberSession = false;
      return temporarySession;
    },
    async setItem(key, value) {
      const target = rememberSession ? localStore : sessionStore;
      const other = rememberSession ? sessionStore : localStore;
      target.setItem(key, value);
      other.removeItem(key);
    },
    async removeItem(key) {
      localStore.removeItem(key);
      sessionStore.removeItem(key);
    },
  };
}
