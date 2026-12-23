/**
 * HANDOFF NOTES — API.JS
 * Tujuan: Membungkus fetch GET (Viewer/Admin) dan POST (Admin) + kompresi foto ringan.
 */
window.Api = (() => {
  function buildUrl(params) {
    const url = new URL(window.APP_CONFIG.APPS_SCRIPT_URL);
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== '' && v !== undefined && v !== null) url.searchParams.set(k, v);
    });
    return url.toString();
  }

  async function fetchRows(moduleName, filters = {}, refresh = false) {
    const res = await fetch(buildUrl({ module: moduleName, ...filters, refresh: refresh ? '1' : '' }));
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Gagal memuat data');
    return json;
  }

  async function postAction(action, extra = {}) {
    const res = await fetch(window.APP_CONFIG.APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, adminPin: window.Auth.getPin(), ...extra }),
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Aksi ditolak');
    return json.result;
  }

  async function compressImageToBase64(file) {
    const img = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

    const maxW = window.APP_CONFIG.MAX_IMAGE_WIDTH;
    const scale = img.width > maxW ? maxW / img.width : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', window.APP_CONFIG.IMAGE_QUALITY);
    return {
      name: file.name.replace(/\.[^.]+$/, '.jpg'),
      mimeType: 'image/jpeg',
      base64Data: dataUrl.split(',')[1],
    };
  }

  return { fetchRows, postAction, compressImageToBase64 };
})();
