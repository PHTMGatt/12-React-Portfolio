// A tab left open while a new version goes live asks for page files that no longer exist.
// Chrome, Firefox, Safari and Vite each word that failure differently.
const LOAD_FAILURE = /dynamically imported module|importing a module script|preload css/i;
const KEY = 'reloadedForNewVersion';
const WAIT_MS = 60_000;

export const isLoadFailure = (error) => LOAD_FAILURE.test(String(error?.message));

/** Reloads to fetch the new version, at most once a minute. Returns whether it did. */
export const reloadForNewVersion = (win = window, now = Date.now()) => {
  if (win.navigator.onLine === false) return false;
  try {
    if (now - Number(win.sessionStorage.getItem(KEY)) < WAIT_MS) return false;
    win.sessionStorage.setItem(KEY, String(now));
  } catch {
    return false; // Without storage, nothing would stop an endless reload.
  }
  win.location.reload();
  return true;
};
