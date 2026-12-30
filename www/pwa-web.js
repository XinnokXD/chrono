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
   * 2. SMART INSTALL SHORTCUT BAR & VISUAL 3-STEP GUIDE SHEET
   * -------------------------------------------------------------------------- */
  const isInAppBrowser = /FBAN|FBAV|Instagram|Line\/|Twitter|KAKAOTALK|TikTok/i.test(ua);
  const isAndroidBrowser = isWeb && /Android/i.test(ua);
  const isIosChrome = isIos && /CriOS/i.test(ua);
  let deferredPrompt = null;

  function detectGuideTab() {
    if (isIosChrome) return 'ios-chrome';
    if (isIos) return 'ios-safari';
    if (isAndroidBrowser) return 'android';
    return 'desktop';
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    const barBtn = document.getElementById('pwa-bar-action');
    if (barBtn) barBtn.textContent = 'ติดตั้ง';
    const guideInstall = document.getElementById('pwa-guide-native-btn');
    if (guideInstall) guideInstall.hidden = false;
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    document.getElementById('ios-a2hs-tip')?.remove();
    document.getElementById('pwa-guide-overlay')?.remove();
  });

  async function triggerInstall() {
    if (deferredPrompt) {
      const p = deferredPrompt;
      deferredPrompt = null;
      try {
        p.prompt();
        const choice = await p.userChoice;
        if (choice?.outcome === 'accepted') {
          document.getElementById('ios-a2hs-tip')?.remove();
          document.getElementById('pwa-guide-overlay')?.remove();
          return 'accepted';
        }
      } catch {}
    }
    openInstallGuide();
    return 'guide';
  }

  const GUIDE_ICONS = {
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
    plusBox: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.4 2.4 4.6-5.2"/></svg>',
    dots: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/></svg>',
  };

  const GUIDE_STEPS = {
    'ios-safari': [
      { icon: GUIDE_ICONS.share, title: 'แตะปุ่ม “แชร์” ด้านล่างจอ', desc: 'ไอคอนสี่เหลี่ยมมีลูกศรชี้ขึ้นบนแถบเมนูของ Safari' },
      { icon: GUIDE_ICONS.plusBox, title: 'เลือก “เพิ่มไปยังหน้าจอโฮม”', desc: 'เลื่อนรายการลงมาเล็กน้อย แล้วแตะตัวเลือกที่มีเครื่องหมาย +' },
      { icon: GUIDE_ICONS.check, title: 'แตะ “เพิ่ม” มุมขวาบน', desc: 'Chrono จะขึ้นเป็นไอคอนแอปบนหน้าโฮม เปิดเต็มจอและใช้ออฟไลน์ได้ทันที' },
    ],
    'ios-chrome': [
      { icon: GUIDE_ICONS.share, title: 'แตะปุ่ม “แชร์” มุมขวาบน', desc: 'ไอคอนสี่เหลี่ยมมีลูกศรชี้ขึ้นข้างช่องพิมพ์ลิงก์ใน Chrome' },
      { icon: GUIDE_ICONS.plusBox, title: 'เลือก “เพิ่มลงในหน้าจอโฮม”', desc: 'หากไม่พบตัวเลือกนี้ ให้คัดลอกลิงก์ด้านล่างไปเปิดใน Safari แทนครับ' },
      { icon: GUIDE_ICONS.check, title: 'แตะ “เพิ่ม” เพื่อยืนยัน', desc: 'เปิด Chrono จากหน้าโฮมได้เลย ใช้งานได้เต็มจอเหมือนแอปจริง' },
    ],
    android: [
      { icon: GUIDE_ICONS.dots, title: 'แตะเมนู ⋮ มุมขวาบน', desc: 'เปิดเมนูตัวเลือกในเบราว์เซอร์ Chrome หรือ Samsung Internet' },
      { icon: GUIDE_ICONS.download, title: 'เลือก “ติดตั้งแอป” หรือ “เพิ่มลงหน้าจอหลัก”', desc: 'หรือกดปุ่ม “ติดตั้งทันที” ด้านบนถ้าเบราว์เซอร์รองรับครับ' },
      { icon: GUIDE_ICONS.check, title: 'กด “ติดตั้ง” เพื่อเสร็จสิ้น', desc: 'ไอคอน Chrono จะถูกเพิ่มลงหน้าจอหลัก (สำหรับวิดเจ็ต/Dynamic Island แนะนำไฟล์ APK)' },
    ],
    desktop: [
      { icon: GUIDE_ICONS.download, title: 'กดไอคอน “ติดตั้ง” ข้างช่อง URL', desc: 'ใน Chrome หรือ Edge จะอยู่ด้านขวาสุดของแถบที่อยู่ (หรือกดปุ่มติดตั้งด้านบน)' },
      { icon: GUIDE_ICONS.check, title: 'ยืนยัน “ติดตั้ง (Install)”', desc: 'Chrono จะเปิดในหน้าต่างแอปแยกเฉพาะ พร้อมซิงก์ Google Drive ข้ามกับมือถือได้' },
      { icon: GUIDE_ICONS.plusBox, title: 'เปิดใช้งานได้จาก Dock / Desktop', desc: 'เข้าถึงตารางเรียนและโหมดโฟกัสได้ทันทีแม้ไม่มีอินเทอร์เน็ต' },
    ],
  };

  function renderGuideSteps(tabKey) {
    const list = document.getElementById('pwa-guide-steps');
    if (!list) return;
    const steps = GUIDE_STEPS[tabKey] || GUIDE_STEPS['ios-safari'];
    list.innerHTML = steps
      .map(
        (s, idx) => `
          <div class="pwa-step-row">
            <div class="pwa-step-icon">${s.icon}</div>
            <div class="pwa-step-body">
              <strong>${idx + 1}. ${s.title}</strong>
              <span>${s.desc}</span>
            </div>
          </div>
        `
      )
      .join('');
    document.querySelectorAll('.pwa-guide-tab').forEach((btn) => {
      btn.setAttribute('aria-selected', String(btn.dataset.guideTab === tabKey));
    });
  }

  function closeInstallGuide() {
    const overlay = document.getElementById('pwa-guide-overlay');
    if (!overlay) return;
    overlay.classList.remove('open');
    window.setTimeout(() => overlay.remove(), 220);
  }

  function openInstallGuide(initialTab) {
    if (!isWeb) return;
    const existing = document.getElementById('pwa-guide-overlay');
    if (existing) {
      renderGuideSteps(initialTab || detectGuideTab());
      existing.classList.add('open');
      return;
    }

    const activeTab = initialTab || detectGuideTab();
    const overlay = document.createElement('div');
    overlay.id = 'pwa-guide-overlay';
    overlay.className = 'pwa-guide-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'pwa-guide-title');

    overlay.innerHTML = `
      <div class="pwa-guide-sheet">
        <div class="pwa-guide-handle"></div>
        <div class="pwa-guide-head">
          <div class="pwa-guide-brand">
            <img src="./apple-touch-icon.png" alt="Chrono" width="36" height="36" />
            <div>
              <h3 id="pwa-guide-title">เพิ่ม Chrono ลงหน้าจอโฮม</h3>
              <p>เปิดเต็มจอแบบแอป • ใช้งานออฟไลน์ได้</p>
            </div>
          </div>
          <button type="button" id="pwa-guide-close" aria-label="ปิดหน้าต่าง">×</button>
        </div>

        ${isInAppBrowser ? `
          <div class="pwa-inapp-warn">
            <strong>กำลังเปิดผ่านแอปโซเชียล (LINE / IG / Facebook)</strong>
            <span>กรุณากด “คัดลอกลิงก์” ด้านล่าง แล้วนำไปเปิดใน <b>Safari</b> หรือ <b>Chrome</b> เพื่อเพิ่มลงหน้าจอโฮมครับ</span>
          </div>
        ` : ''}

        <button type="button" id="pwa-guide-native-btn" class="pwa-guide-native-btn" ${deferredPrompt ? '' : 'hidden'}>
          ติดตั้ง Chrono ลงเครื่องทันที
        </button>

        <div class="pwa-guide-tabs" role="tablist" aria-label="เลือกอุปกรณ์">
          <button type="button" role="tab" class="pwa-guide-tab" data-guide-tab="ios-safari" aria-selected="false">iOS Safari</button>
          <button type="button" role="tab" class="pwa-guide-tab" data-guide-tab="ios-chrome" aria-selected="false">Chrome iOS</button>
          <button type="button" role="tab" class="pwa-guide-tab" data-guide-tab="android" aria-selected="false">Android</button>
          <button type="button" role="tab" class="pwa-guide-tab" data-guide-tab="desktop" aria-selected="false">คอมฯ</button>
        </div>

        <div id="pwa-guide-steps" class="pwa-guide-steps"></div>

        <div class="pwa-guide-footer">
          <button type="button" id="pwa-guide-copy" class="pwa-guide-copy-btn">คัดลอกลิงก์เว็บแอป</button>
          <button type="button" id="pwa-guide-done" class="pwa-guide-done-btn">เข้าใจแล้ว</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    renderGuideSteps(activeTab);
    requestAnimationFrame(() => overlay.classList.add('open'));

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeInstallGuide();
    });
    overlay.querySelector('#pwa-guide-close')?.addEventListener('click', closeInstallGuide);
    overlay.querySelector('#pwa-guide-done')?.addEventListener('click', closeInstallGuide);
    overlay.querySelector('#pwa-guide-native-btn')?.addEventListener('click', () => triggerInstall());
    overlay.querySelectorAll('.pwa-guide-tab').forEach((btn) => {
      btn.addEventListener('click', () => renderGuideSteps(btn.dataset.guideTab));
    });
    overlay.querySelector('#pwa-guide-copy')?.addEventListener('click', async () => {
      const targetUrl = 'https://xinnokxd.github.io/chrono/app/';
      try {
        await navigator.clipboard.writeText(targetUrl);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = targetUrl;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      if (window.__ChronoCore?.showToast) {
        window.__ChronoCore.showToast('คัดลอกลิงก์แล้ว! นำไปเปิดใน Safari / Chrome ได้เลย', 'emerald');
      } else {
        const b = overlay.querySelector('#pwa-guide-copy');
        if (b) b.textContent = 'คัดลอกแล้ว ✓';
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.getElementById('pwa-guide-overlay')) closeInstallGuide();
  });

  function maybeShowIosInstallTip() {
    if (!isWeb || isStandalone) return;
    try {
      if (localStorage.getItem(IOS_TIP_KEY) === '1') return;
    } catch {}
    if (document.getElementById('ios-a2hs-tip')) return;
    if (document.querySelector('.modal-overlay.open')) {
      window.setTimeout(maybeShowIosInstallTip, 3000);
      return;
    }

    const canOneTap = Boolean(deferredPrompt);
    const tip = document.createElement('div');
    tip.id = 'ios-a2hs-tip';
    tip.className = 'ios-a2hs-tip';
    tip.setAttribute('role', 'region');
    tip.setAttribute('aria-label', 'เพิ่ม Chrono ลงหน้าจอโฮม');
    tip.innerHTML = `
      <img src="./apple-touch-icon.png" alt="Chrono" width="34" height="34" class="ios-a2hs-icon" />
      <div class="ios-a2hs-text">
        <strong>เพิ่มลงหน้าจอโฮม</strong>
        <span>${isInAppBrowser ? 'เปิดใน Safari/Chrome เพื่อติดตั้ง' : 'ใช้เต็มจอแบบแอป • ออฟไลน์ได้'}</span>
      </div>
      <button type="button" id="pwa-bar-action" class="pwa-bar-action">${canOneTap ? 'ติดตั้ง' : 'ดูวิธีเพิ่ม'}</button>
      <button type="button" id="ios-a2hs-close" aria-label="ปิดคำแนะนำ">×</button>
    `;
    document.body.appendChild(tip);

    tip.querySelector('#pwa-bar-action')?.addEventListener('click', () => triggerInstall());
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
    isInAppBrowser,
    getWebOAuthClientId: () => WEB_OAUTH_CLIENT_ID,
    shareOrDownloadPng,
    maybeShowIosInstallTip,
    openInstallGuide,
    closeInstallGuide,
    triggerInstall,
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
