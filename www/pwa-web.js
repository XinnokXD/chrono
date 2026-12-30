/* ============================================================================
 * Chrono Web / iOS PWA Adapter + Google Drive Web Sync (Serverless)
 * - Runs gently on browsers & iOS Home Screen PWA; does nothing inside Android APK
 * - Uses the SAME Chrono-Backup.json in Google Drive appDataFolder as Android
 * - Desktop / regular mobile tab: Google Identity Services (GIS) popup token flow
 * - iOS Standalone Home Screen PWA: OAuth 2.0 implicit redirect flow (no popup loss)
 * - Zero Client Secret stored on client; access token kept in memory + sessionStorage
 * ============================================================================ */
(() => {
  'use strict';

  const IOS_TIP_KEY = 'chrono_ios_a2hs_dismissed_v1';
  const WEB_OAUTH_CLIENT_ID = '13570323210-sgrg141hqq7ns4r1u1in9u4amcnfhcc3.apps.googleusercontent.com';
  const OAUTH_REDIRECT_URI = 'https://xinnokxd.github.io/chrono/app/';
  const OAUTH_SCOPES = [
    'https://www.googleapis.com/auth/drive.appdata',
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/userinfo.profile',
    'openid',
  ].join(' ');
  const BACKUP_FILE_NAME = 'Chrono-Backup.json';
  const SESSION_TOKEN_KEY = 'chrono_web_drive_tok_v1';
  const OAUTH_STATE_KEY = 'chrono_web_drive_state_v1';

  function isNativeAndroid() {
    try {
      return Boolean(window.Capacitor?.isNativePlatform?.() && window.Capacitor?.getPlatform?.() === 'android');
    } catch {
      return false;
    }
  }

  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari = isIos && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  const isStandalone = Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches || window.navigator.standalone);
  const isWeb = !isNativeAndroid();

  if (isWeb) {
    document.documentElement.dataset.platform = isIos ? 'ios' : 'web';
    if (isStandalone) document.documentElement.dataset.standalone = '1';
  }

  /* --------------------------------------------------------------------------
   * 1. iOS PNG SAVE / SHARE HELPER
   * -------------------------------------------------------------------------- */
  async function shareOrDownloadPng(dataUrl, filename, title = 'Chrono') {
    if (isIos && navigator.share && typeof File === 'function') {
      try {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        const file = new File([blob], filename, { type: 'image/png' });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title });
          return 'shared';
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return 'cancelled';
      }
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return 'downloaded';
  }

  /* --------------------------------------------------------------------------
   * 2. iOS ADD-TO-HOME-SCREEN TIP
   * -------------------------------------------------------------------------- */
  function maybeShowIosInstallTip() {
    if (!isWeb || !isIos || isStandalone) return;
    try {
      if (localStorage.getItem(IOS_TIP_KEY) === '1') return;
    } catch {}
    if (document.getElementById('ios-a2hs-tip')) return;
    if (document.querySelector('.modal-overlay.open')) {
      window.setTimeout(maybeShowIosInstallTip, 3000);
      return;
    }

    const tip = document.createElement('div');
    tip.id = 'ios-a2hs-tip';
    tip.className = 'ios-a2hs-tip';
    tip.setAttribute('role', 'status');
    tip.innerHTML = `
      <img src="./apple-touch-icon.png" alt="Chrono" width="32" height="32" class="ios-a2hs-icon" />
      <div class="ios-a2hs-text">
        <strong>เพิ่ม Chrono ลงหน้าจอโฮม</strong>
        <span>${isSafari ? 'แตะปุ่มแชร์ (⬆) แล้วเลือก “เพิ่มไปยังหน้าจอโฮม”' : 'เปิดใน Safari → แชร์ (⬆) → “เพิ่มไปยังหน้าจอโฮม”'}</span>
      </div>
      <button type="button" id="ios-a2hs-close" aria-label="ปิดคำแนะนำ">×</button>
    `;
    document.body.appendChild(tip);

    tip.querySelector('#ios-a2hs-close')?.addEventListener('click', () => {
      try { localStorage.setItem(IOS_TIP_KEY, '1'); } catch {}
      tip.classList.add('is-hidden');
      window.setTimeout(() => tip.remove(), 220);
    });
  }

  /* --------------------------------------------------------------------------
   * 3. GOOGLE DRIVE WEB SYNC (same Chrono-Backup.json in appDataFolder)
   * -------------------------------------------------------------------------- */
  let memToken = '';
  let memTokenExp = 0;
  let cachedProfile = null;
  let gisLoadPromise = null;
  let tokenClient = null;
  let pendingTokenResolve = null;
  let pendingTokenReject = null;

  function loadSessionToken() {
    if (memToken && Date.now() < memTokenExp - 30000) return memToken;
    try {
      const raw = sessionStorage.getItem(SESSION_TOKEN_KEY);
      if (raw) {
        const obj = JSON.parse(raw);
        if (obj?.token && Date.now() < Number(obj.exp || 0) - 30000) {
          memToken = obj.token;
          memTokenExp = Number(obj.exp);
          if (obj.profile) cachedProfile = obj.profile;
          return memToken;
        }
      }
    } catch {}
    return '';
  }

  function saveSessionToken(token, expiresInSec, profile) {
    memToken = token || '';
    memTokenExp = token ? Date.now() + Math.max(60, Number(expiresInSec || 3500)) * 1000 : 0;
    if (profile) cachedProfile = profile;
    try {
      if (token) {
        sessionStorage.setItem(SESSION_TOKEN_KEY, JSON.stringify({
          token: memToken,
          exp: memTokenExp,
          profile: cachedProfile,
        }));
      } else {
        sessionStorage.removeItem(SESSION_TOKEN_KEY);
      }
    } catch {}
  }

  function clearSessionToken() {
    memToken = '';
    memTokenExp = 0;
    cachedProfile = null;
    try { sessionStorage.removeItem(SESSION_TOKEN_KEY); } catch {}
  }

  function genState() {
    const arr = new Uint8Array(16);
    (window.crypto || window.msCrypto).getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  function startRedirectOAuth() {
    const state = genState();
    const record = JSON.stringify({ state, ts: Date.now() });
    try { sessionStorage.setItem(OAUTH_STATE_KEY, record); } catch {}
    try { localStorage.setItem(OAUTH_STATE_KEY, record); } catch {}

    const params = new URLSearchParams({
      client_id: WEB_OAUTH_CLIENT_ID,
      redirect_uri: OAUTH_REDIRECT_URI,
      response_type: 'token',
      scope: OAUTH_SCOPES,
      include_granted_scopes: 'true',
      prompt: 'select_account',
      state,
    });
    window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  }

  function loadGisScript() {
    if (window.google?.accounts?.oauth2?.initTokenClient) return Promise.resolve();
    if (gisLoadPromise) return gisLoadPromise;
    gisLoadPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error('gis_load_failed')), { once: true });
        return;
      }
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.defer = true;
      s.onload = () => resolve();
      s.onerror = () => {
        gisLoadPromise = null;
        reject(new Error('gis_load_failed'));
      };
      document.head.appendChild(s);
    });
    return gisLoadPromise;
  }

  async function requestPopupToken(promptMode = 'select_account') {
    await loadGisScript();
    if (!tokenClient) {
      tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: WEB_OAUTH_CLIENT_ID,
        scope: OAUTH_SCOPES,
        callback: (resp) => {
          const resolve = pendingTokenResolve;
          const reject = pendingTokenReject;
          pendingTokenResolve = null;
          pendingTokenReject = null;
          if (!resolve || !reject) return;
          if (resp?.error) {
            reject(new Error(resp.error_description || resp.error));
            return;
          }
          if (!resp?.access_token) {
            reject(new Error('no_access_token'));
            return;
          }
          saveSessionToken(resp.access_token, resp.expires_in || 3500, null);
          resolve({ token: resp.access_token, expiresIn: Number(resp.expires_in || 3500) });
        },
        error_callback: (err) => {
          const reject = pendingTokenReject;
          pendingTokenResolve = null;
          pendingTokenReject = null;
          if (reject) reject(new Error(err?.type || 'popup_error'));
        },
      });
    }
    return new Promise((resolve, reject) => {
      pendingTokenResolve = resolve;
      pendingTokenReject = reject;
      tokenClient.requestAccessToken({ prompt: promptMode });
    });
  }

  async function driveFetch(url, token, opts = {}) {
    const headers = Object.assign({ Authorization: `Bearer ${token}` }, opts.headers || {});
    const res = await fetch(url, Object.assign({}, opts, { headers }));
    if (res.status === 401) {
      const err = new Error('unauthorized');
      err.code = 401;
      throw err;
    }
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      const err = new Error(`HTTP ${res.status}${txt ? `: ${txt.slice(0, 140)}` : ''}`);
      err.code = res.status;
      throw err;
    }
    return res;
  }

  async function fetchUserInfo(token) {
    const res = await driveFetch('https://www.googleapis.com/oauth2/v3/userinfo', token);
    return res.json();
  }

  async function findLatestBackupFile(token) {
    const q = encodeURIComponent(`name='${BACKUP_FILE_NAME}' and trashed=false`);
    const fields = encodeURIComponent('files(id,name,modifiedTime,size)');
    const orderBy = encodeURIComponent('modifiedTime desc');
    const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=${fields}&orderBy=${orderBy}&pageSize=5`;
    const res = await driveFetch(url, token);
    const json = await res.json();
    const f = Array.isArray(json.files) && json.files[0];
    if (!f || !f.id) return null;
    return { id: f.id, modifiedTime: f.modifiedTime || '', size: Number(f.size || 0) };
  }

  async function createBackupFile(token, content) {
    const boundary = `----ChronoWebBoundary${Date.now()}`;
    const meta = JSON.stringify({
      name: BACKUP_FILE_NAME,
      mimeType: 'application/json',
      parents: ['appDataFolder'],
    });
    const body =
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n` +
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${content}\r\n` +
      `--${boundary}--`;
    const res = await driveFetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime',
      token,
      {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
        body,
      }
    );
    return res.json();
  }

  async function updateBackupFile(token, fileId, content) {
    const res = await driveFetch(
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media&fields=id,name,modifiedTime`,
      token,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body: content,
      }
    );
    return res.json();
  }

  async function downloadFileContent(token, fileId) {
    const res = await driveFetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
      token
    );
    return res.text();
  }

  async function ensureValidToken(interactive) {
    const existing = loadSessionToken();
    if (existing) return existing;
    if (!interactive) return '';
    if (isIos && isStandalone) {
      return '';
    }
    const got = await requestPopupToken('');
    return got.token || '';
  }

  async function completeSignInWithToken(token, expiresIn) {
    const profile = await fetchUserInfo(token);
    saveSessionToken(token, expiresIn || 3500, profile);
    const meta = await findLatestBackupFile(token);
    return {
      ok: true,
      email: profile.email || '',
      name: profile.name || '',
      picture: profile.picture || '',
      remoteFile: meta ? { exists: true, updatedAt: meta.modifiedTime, size: meta.size } : { exists: false, updatedAt: '' },
    };
  }

  const ChronoWebDrive = {
    async getStatus() {
      const tok = loadSessionToken();
      if (!tok || !cachedProfile?.email) {
        return { connected: false, email: '', name: '', picture: '' };
      }
      return {
        connected: true,
        email: cachedProfile.email || '',
        name: cachedProfile.name || '',
        picture: cachedProfile.picture || '',
      };
    },

    async signIn() {
      if (!WEB_OAUTH_CLIENT_ID) {
        return { ok: false, error: 'ยังไม่ได้ตั้งค่า Web OAuth Client ID' };
      }
      // iOS Home Screen PWA uses Redirect OAuth flow to avoid popup breakage
      if (isIos && isStandalone) {
        startRedirectOAuth();
        return { ok: false, redirected: true };
      }
      try {
        const { token, expiresIn } = await requestPopupToken('select_account');
        return await completeSignInWithToken(token, expiresIn);
      } catch (err) {
        const msg = String(err?.message || err || '');
        if (msg.includes('popup_closed') || msg.includes('popup_failed_to_open')) {
          if (isIos) {
            startRedirectOAuth();
            return { ok: false, redirected: true };
          }
          return { ok: false, cancelled: true, error: 'ยกเลิกการเชื่อมต่อ Google' };
        }
        return { ok: false, error: `เชื่อมต่อ Google ไม่สำเร็จ (${msg.slice(0, 60)})` };
      }
    },

    async uploadBackup(opts = {}) {
      const interactive = Boolean(opts.interactive);
      const payload = String(opts.payload || '');
      if (!payload) return { ok: false, error: 'ไม่มีข้อมูลสำหรับสำรอง' };

      try {
        let token = await ensureValidToken(interactive);
        if (!token) return { ok: false, needsReauth: true };

        try {
          const existing = await findLatestBackupFile(token);
          const saved = existing
            ? await updateBackupFile(token, existing.id, payload)
            : await createBackupFile(token, payload);
          return { ok: true, fileId: saved.id || '', savedAt: saved.modifiedTime || new Date().toISOString() };
        } catch (err) {
          if (err?.code === 401) {
            clearSessionToken();
            if (!interactive || (isIos && isStandalone)) return { ok: false, needsReauth: true };
            token = (await requestPopupToken('')).token;
            const existing = await findLatestBackupFile(token);
            const saved = existing
              ? await updateBackupFile(token, existing.id, payload)
              : await createBackupFile(token, payload);
            return { ok: true, fileId: saved.id || '', savedAt: saved.modifiedTime || new Date().toISOString() };
          }
          throw err;
        }
      } catch (err) {
        return { ok: false, error: err?.message || 'อัปโหลดไม่สำเร็จ' };
      }
    },

    async downloadBackup(opts = {}) {
      const interactive = opts.interactive !== false;
      try {
        let token = await ensureValidToken(interactive);
        if (!token) return { ok: false, needsReauth: true };

        try {
          const existing = await findLatestBackupFile(token);
          if (!existing) return { ok: true, found: false, data: '', updatedAt: '' };
          const data = await downloadFileContent(token, existing.id);
          return { ok: true, found: true, data, updatedAt: existing.modifiedTime || '' };
        } catch (err) {
          if (err?.code === 401) {
            clearSessionToken();
            if (!interactive || (isIos && isStandalone)) return { ok: false, needsReauth: true };
            token = (await requestPopupToken('')).token;
            const existing = await findLatestBackupFile(token);
            if (!existing) return { ok: true, found: false, data: '', updatedAt: '' };
            const data = await downloadFileContent(token, existing.id);
            return { ok: true, found: true, data, updatedAt: existing.modifiedTime || '' };
          }
          throw err;
        }
      } catch (err) {
        return { ok: false, error: err?.message || 'ดึงข้อมูลไม่สำเร็จ' };
      }
    },

    async signOut() {
      const tok = loadSessionToken();
      clearSessionToken();
      if (tok) {
        try {
          await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(tok)}`, { method: 'POST' });
        } catch {}
      }
      return { ok: true };
    },
  };

  /* --------------------------------------------------------------------------
   * 4. CONSUME OAUTH REDIRECT FRAGMENT (#access_token=...) ON PAGE LOAD
   * -------------------------------------------------------------------------- */
  function readSavedOAuthState() {
    let raw = '';
    try { raw = sessionStorage.getItem(OAUTH_STATE_KEY) || ''; } catch {}
    if (!raw) {
      try { raw = localStorage.getItem(OAUTH_STATE_KEY) || ''; } catch {}
    }
    try { sessionStorage.removeItem(OAUTH_STATE_KEY); } catch {}
    try { localStorage.removeItem(OAUTH_STATE_KEY); } catch {}
    if (!raw) return null;
    try {
      const obj = JSON.parse(raw);
      if (!obj?.state || Date.now() - Number(obj.ts || 0) > 10 * 60 * 1000) return null;
      return obj.state;
    } catch {
      return null;
    }
  }

  async function consumeOAuthRedirect() {
    if (!isWeb) return;
    const hash = window.location.hash || '';
    if (!hash.includes('access_token=') && !hash.includes('error=')) return;

    const params = new URLSearchParams(hash.replace(/^#/, ''));
    // Strip token fragment from URL immediately so it never stays in browser history
    try {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch {}

    const errParam = params.get('error');
    const accessToken = params.get('access_token');
    const returnedState = params.get('state');
    const expectedState = readSavedOAuthState();

    const deliver = (res, attempt = 0) => {
      if (window.ChronoV14?.handleWebDriveRedirectResult) {
        window.ChronoV14.handleWebDriveRedirectResult(res);
      } else if (attempt < 25) {
        window.setTimeout(() => deliver(res, attempt + 1), 150);
      }
    };

    if (errParam) {
      deliver({ ok: false, error: errParam === 'access_denied' ? 'ยกเลิกการเชื่อมต่อ Google' : `เชื่อมต่อไม่สำเร็จ (${errParam})` });
      return;
    }
    if (!accessToken) return;
    if (!expectedState || returnedState !== expectedState) {
      deliver({ ok: false, error: 'ตรวจสอบสิทธิ์ OAuth ไม่ผ่าน กรุณากดเชื่อมต่อใหม่อีกครั้ง' });
      return;
    }

    try {
      const res = await completeSignInWithToken(accessToken, Number(params.get('expires_in') || 3500));
      deliver(res);
    } catch (err) {
      clearSessionToken();
      deliver({ ok: false, error: err?.message || 'เชื่อมต่อ Google ไม่สำเร็จ' });
    }
  }

  if (isWeb) {
    window.ChronoWebDrive = ChronoWebDrive;
  }

  window.ChronoPWA = {
    isWeb,
    isIos,
    isStandalone,
    getWebOAuthClientId: () => WEB_OAUTH_CLIENT_ID,
    shareOrDownloadPng,
    maybeShowIosInstallTip,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      consumeOAuthRedirect();
      window.setTimeout(maybeShowIosInstallTip, 2400);
    });
  } else {
    consumeOAuthRedirect();
    window.setTimeout(maybeShowIosInstallTip, 2400);
  }
})();
