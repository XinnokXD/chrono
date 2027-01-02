/* ============================================================================
 * Chrono v1.6 — First-Run Onboarding & In-App Update Checker
 * - Welcomes brand-new users with 3 choices (Google Drive restore / Empty / Demo)
 * - Never interrupts existing users who already have real data or Drive connected
 * - Checks GitHub Releases (XinnokXD/chrono) for newer APK versions (6h cache)
 * ============================================================================ */

(() => {
  'use strict';

  const APP_VERSION = '2.0.0-beta.16';
  const RELEASES_API = 'https://api.github.com/repos/XinnokXD/chrono/releases/latest';
  const RELEASES_PAGE = 'https://github.com/XinnokXD/chrono/releases/latest';
  const ONBOARDING_KEY = 'chrono_onboarding_done_v1';
  const UPDATE_CACHE_KEY = 'chrono_update_check_v1';
  const UPDATE_TTL_MS = 6 * 60 * 60 * 1000;

  let latestUpdateInfo = null;
  let updateChecking = false;

  function C() {
    return window.__ChronoCore;
  }

  function normalizeVersion(raw) {
    return String(raw || '').trim().replace(/^v/i, '');
  }

  function parseVersion(raw) {
    const clean = normalizeVersion(raw);
    const dashIdx = clean.indexOf('-');
    const corePart = dashIdx >= 0 ? clean.slice(0, dashIdx) : clean;
    const prePart = dashIdx >= 0 ? clean.slice(dashIdx + 1) : '';
    const nums = corePart.split('.').map((n) => parseInt(n, 10) || 0);
    while (nums.length < 3) nums.push(0);

    if (!prePart) {
      return { nums, preRank: 99, preNum: Number.MAX_SAFE_INTEGER, preStr: '' };
    }
    const m = prePart.toLowerCase().match(/^([a-z]+)[._-]?(\d+)?$/);
    const stage = m ? m[1] : prePart.toLowerCase();
    const rankMap = { alpha: 1, beta: 2, rc: 3 };
    const preRank = rankMap[stage] ?? 0;
    const preNum = m && m[2] !== undefined ? parseInt(m[2], 10) : 0;
    return { nums, preRank, preNum, preStr: prePart.toLowerCase() };
  }

  function compareVersions(a, b) {
    const pa = parseVersion(a);
    const pb = parseVersion(b);
    const len = Math.max(pa.nums.length, pb.nums.length, 3);
    for (let i = 0; i < len; i++) {
      const da = pa.nums[i] || 0;
      const db = pb.nums[i] || 0;
      if (da > db) return 1;
      if (da < db) return -1;
    }
    if (pa.preRank !== pb.preRank) return pa.preRank > pb.preRank ? 1 : -1;
    if (pa.preNum !== pb.preNum) return pa.preNum > pb.preNum ? 1 : -1;
    if (pa.preStr === pb.preStr) return 0;
    return pa.preStr > pb.preStr ? 1 : -1;
  }

  /* --------------------------------------------------------------------------
   * 1. FIRST-RUN ONBOARDING
   * -------------------------------------------------------------------------- */
  function hasRealUserData(data) {
    if (!data) return false;
    const realClasses = Array.isArray(data.classes) && data.classes.some((c) => !c.isMock);
    const realTasks = Array.isArray(data.tasks) && data.tasks.some((t) => !t.isMock);
    const hasScores = data.scoreLogs && Object.values(data.scoreLogs).some((arr) => Array.isArray(arr) && arr.some((it) => it && !it.isMock));
    const hasExams = Array.isArray(data.exams) && data.exams.length > 0;
    const hasMultiSem = Array.isArray(data.semesters?.list) && data.semesters.list.length > 1;
    const hasGoogle = Boolean(data.driveSync?.email);
    return realClasses || realTasks || hasScores || hasExams || hasMultiSem || hasGoogle;
  }

  function markOnboardingDone() {
    try {
      localStorage.setItem(ONBOARDING_KEY, '1');
    } catch {}
  }

  function openOnboardingModal() {
    const core = C();
    if (!core) return;
    core.openModal('modal-onboarding');
    core.refreshIcons();
  }

  function maybeShowOnboarding() {
    const core = C();
    if (!core) return;
    try {
      if (localStorage.getItem(ONBOARDING_KEY) === '1') return;
    } catch {}

    if (hasRealUserData(core.appState?.data)) {
      markOnboardingDone();
      return;
    }
    setTimeout(openOnboardingModal, 380);
  }

  function handleOnboardingEmpty() {
    const core = C();
    if (!core) return;
    markOnboardingDone();
    core.appState.data.classes = [];
    core.appState.data.tasks = [];
    core.appState.data.scoreLogs = {};
    core.appState.data.courseHubs = {};
    core.appState.data.grades = {};
    core.appState.data.exams = [];
    core.saveState(true);
    core.renderAll(true);
    core.closeModal('modal-onboarding');
    core.switchTab('schedule');
    core.showToast('เริ่มต้นตารางเปล่าแล้ว — แตะปุ่ม + เพื่อเพิ่มวิชาแรกได้เลย!', 'cyan');
  }

  function handleOnboardingDemo() {
    const core = C();
    if (!core) return;
    markOnboardingDone();
    core.closeModal('modal-onboarding');
    core.showToast('โหลดข้อมูลตัวอย่างให้ลองเล่นแล้ว — ลบหรือแทนที่ได้ทุกเมื่อครับ', 'cyan');
  }

  async function handleOnboardingGoogle() {
    const core = C();
    if (!core) return;
    markOnboardingDone();
    core.closeModal('modal-onboarding');
    core.switchTab('settings');
    if (window.ChronoV14?.handleGoogleSignIn) {
      await window.ChronoV14.handleGoogleSignIn();
    }
  }

  /* --------------------------------------------------------------------------
   * 2. IN-APP UPDATE CHECKER (GITHUB RELEASES)
   * -------------------------------------------------------------------------- */
  function loadUpdateCache() {
    try {
      const raw = localStorage.getItem(UPDATE_CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveUpdateCache(obj) {
    try {
      localStorage.setItem(UPDATE_CACHE_KEY, JSON.stringify(obj));
    } catch {}
  }

  function renderUpdateUI(info, errorMsg = '') {
    const core = C();
    if (!core) return;
    const banner = core.$('#update-available-banner');
    const bannerText = core.$('#update-banner-text');
    const bannerLink = core.$('#update-banner-link');
    const statusEl = core.$('#update-check-status');
    const badgeEl = core.$('#update-available-badge');

    const hasNew = Boolean(info && info.latestVersion && compareVersions(info.latestVersion, APP_VERSION) > 0);
    if (banner) banner.classList.toggle('hidden', !hasNew);
    if (badgeEl) badgeEl.classList.toggle('hidden', !hasNew);

    if (hasNew) {
      const url = info.apkUrl || info.releaseUrl || RELEASES_PAGE;
      if (bannerText) bannerText.textContent = `มี Chrono v${info.latestVersion} ให้ดาวน์โหลดแล้ว`;
      if (bannerLink) bannerLink.setAttribute('href', url);
      if (statusEl) statusEl.textContent = `พบเวอร์ชันใหม่: v${info.latestVersion} (ปัจจุบัน v${APP_VERSION})`;
    } else if (errorMsg) {
      if (statusEl) statusEl.textContent = errorMsg;
    } else if (info?.checkedAt) {
      const dt = new Date(info.checkedAt);
      const t = !Number.isNaN(dt.getTime())
        ? `${dt.getDate()}/${dt.getMonth() + 1} ${core.pad2(dt.getHours())}:${core.pad2(dt.getMinutes())}`
        : '';
      if (statusEl) statusEl.textContent = `ใช้เวอร์ชันล่าสุดแล้ว (v${APP_VERSION})${t ? ` • เช็กล่าสุด ${t}` : ''}`;
    }
  }

  async function checkForAppUpdate(manual = false) {
    const core = C();
    if (!core || updateChecking) return;

    // On Web / iOS PWA, updates arrive automatically via Service Worker (never show APK banner)
    if (!core.isNativeAndroid?.()) {
      const statusEl = core.$('#update-check-status');
      const banner = core.$('#update-available-banner');
      const badgeEl = core.$('#update-available-badge');
      banner?.classList.add('hidden');
      badgeEl?.classList.add('hidden');
      if (statusEl) statusEl.textContent = `เว็บแอป v${APP_VERSION} • อัปเดตอัตโนมัติผ่าน PWA`;
      if (manual) {
        try {
          const reg = await navigator.serviceWorker?.getRegistration?.();
          await reg?.update?.();
        } catch {}
        core.showToast(`เว็บแอปเป็นเวอร์ชันล่าสุดแล้ว (v${APP_VERSION}) ✓`, 'emerald');
      }
      return;
    }

    if (!manual) {
      const cached = loadUpdateCache();
      if (cached && cached.checkedAt && Date.now() - cached.checkedAt < UPDATE_TTL_MS) {
        latestUpdateInfo = cached;
        renderUpdateUI(cached);
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    }

    updateChecking = true;
    const btn = core.$('#btn-check-update');
    const btnLabel = core.$('#btn-check-update-label');
    if (btn && manual) btn.classList.add('opacity-60', 'pointer-events-none');
    if (btnLabel && manual) btnLabel.textContent = 'กำลังตรวจสอบ...';

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 8000) : null;

    try {
      const res = await fetch(RELEASES_API, {
        headers: { Accept: 'application/vnd.github+json' },
        signal: controller?.signal,
      });
      if (res.status === 404) {
        const info = { latestVersion: APP_VERSION, checkedAt: Date.now(), apkUrl: '', releaseUrl: RELEASES_PAGE };
        latestUpdateInfo = info;
        saveUpdateCache(info);
        renderUpdateUI(info);
        if (manual) core.showToast(`ใช้เวอร์ชันล่าสุดแล้ว (v${APP_VERSION})`, 'emerald');
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const latestVersion = normalizeVersion(json.tag_name || json.name || APP_VERSION);
      const apkAsset = Array.isArray(json.assets)
        ? json.assets.find((a) => /\.apk$/i.test(a.name || '') && a.browser_download_url)
        : null;
      const info = {
        latestVersion,
        apkUrl: apkAsset?.browser_download_url || '',
        releaseUrl: json.html_url || RELEASES_PAGE,
        notes: String(json.body || '').slice(0, 240),
        checkedAt: Date.now(),
      };
      latestUpdateInfo = info;
      saveUpdateCache(info);
      renderUpdateUI(info);

      if (compareVersions(latestVersion, APP_VERSION) > 0) {
        if (manual) {
          core.showConfirm({
            title: `มี Chrono v${latestVersion} แล้ว!`,
            message: `คุณกำลังใช้ v${APP_VERSION} • ต้องการเปิดหน้าดาวน์โหลดเวอร์ชันใหม่ไหม? (ติดตั้งทับได้ทันที ข้อมูลไม่หาย)`,
            confirmText: 'ดาวน์โหลด APK',
            confirmTone: 'cyan',
            onConfirm: () => {
              window.open(info.apkUrl || info.releaseUrl || RELEASES_PAGE, '_blank', 'noopener,noreferrer');
            },
          });
        }
      } else if (manual) {
        core.showToast(`ใช้เวอร์ชันล่าสุดแล้ว (v${APP_VERSION}) ✓`, 'emerald');
      }
    } catch (err) {
      console.warn('[Chrono v1.6] Update check skipped:', err);
      if (manual) {
        renderUpdateUI(null, 'เชื่อมต่อ GitHub ไม่สำเร็จ (ลองใหม่ภายหลัง)');
        core.showToast('ตรวจสอบอัปเดตไม่สำเร็จ กรุณาเช็กอินเทอร์เน็ต', 'amber');
      }
    } finally {
      if (timer) clearTimeout(timer);
      updateChecking = false;
      if (btn) btn.classList.remove('opacity-60', 'pointer-events-none');
      if (btnLabel) btnLabel.textContent = 'ตรวจสอบอัปเดต';
    }
  }

  function bindV16Events() {
    const core = C();
    if (!core) return;

    core.$('#btn-onboard-google')?.addEventListener('click', handleOnboardingGoogle);
    core.$('#btn-onboard-empty')?.addEventListener('click', handleOnboardingEmpty);
    core.$('#btn-onboard-demo')?.addEventListener('click', handleOnboardingDemo);
    core.$('#btn-open-onboarding')?.addEventListener('click', openOnboardingModal);

    core.$('#btn-check-update')?.addEventListener('click', () => checkForAppUpdate(true));
    core.$('#btn-dismiss-update-banner')?.addEventListener('click', () => {
      core.$('#update-available-banner')?.classList.add('hidden');
    });
  }

  function syncVersionBadges() {
    const shortLabel = `v${APP_VERSION.replace(/^(\d+\.\d+)\.0-/, '$1 ')}`;
    document.querySelectorAll('[data-chrono-version]').forEach((el) => {
      el.textContent = el.dataset.chronoVersion === 'upper' ? `CHRONO ${shortLabel}` : shortLabel;
    });
  }

  function init() {
    if (!C()) return;
    syncVersionBadges();
    bindV16Events();
    const cached = loadUpdateCache();
    if (cached) renderUpdateUI(cached);
    maybeShowOnboarding();
    setTimeout(() => checkForAppUpdate(false), 1800);
  }

  window.ChronoV16 = {
    APP_VERSION,
    init,
    openOnboardingModal,
    checkForAppUpdate,
    getLatestUpdate: () => latestUpdateInfo,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(init, 60));
  } else {
    setTimeout(init, 60);
  }
})();
