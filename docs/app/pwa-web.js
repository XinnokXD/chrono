/* ============================================================================
 * Chrono Web / iOS PWA Adapter
 * - Runs gently on browsers & iOS Home Screen PWA; does nothing inside Android APK
 * - Hides Android-only UI (Widgets studio, floating Island overlay, APK banner)
 * - Shows a dismissible "Add to Home Screen" tip for iPhone/iPad Safari visitors
 * - Handles iOS Share-sheet PNG saving so images save cleanly to Photos
 * - Reserves WEB_OAUTH_CLIENT_ID slot for upcoming Google Drive Web Sync
 * ============================================================================ */
(() => {
  'use strict';

  const IOS_TIP_KEY = 'chrono_ios_a2hs_dismissed_v1';
  const WEB_OAUTH_CLIENT_ID = ''; // Plug in Google Cloud Web OAuth Client ID when ready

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
        // Fall through to anchor download if Web Share rejects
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

  window.ChronoPWA = {
    isWeb,
    isIos,
    isStandalone,
    getWebOAuthClientId: () => WEB_OAUTH_CLIENT_ID,
    shareOrDownloadPng,
    maybeShowIosInstallTip,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => window.setTimeout(maybeShowIosInstallTip, 2400));
  } else {
    window.setTimeout(maybeShowIosInstallTip, 2400);
  }
})();
