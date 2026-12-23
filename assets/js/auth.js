/**
 * HANDOFF NOTES — AUTH.JS
 * Tujuan: Mengelola PIN Admin sementara di sessionStorage (bukan di-hardcode).
 */
window.Auth = (() => {
  const KEY = 'ADMIN_PIN_SESSION';

  function getPin() {
    return sessionStorage.getItem(KEY) || '';
  }
  function setPin(pin) {
    sessionStorage.setItem(KEY, String(pin || '').trim());
  }
  function clearPin() {
    sessionStorage.removeItem(KEY);
  }
  function isAdmin() {
    return Boolean(getPin());
  }

  return { getPin, setPin, clearPin, isAdmin };
})();
