/* ============================================================================
 * Chrono 3D Focus Room Controller (v2.0.0-beta.16)
 * - Lazy-loads ./vendor/focus3d-engine.js ONLY when 3D view is entered on Focus tab
 * - Strict GPU hygiene: pauses automatically when leaving Focus tab or opening modals
 * - Graceful auto-fallback to 2D Classic ring on WebGL error or webglcontextlost
 * - Extensible persisted schema ready for future Coins / Characters / Outfits / Cats / Furniture / Trophies
 * ============================================================================ */
(function () {
  'use strict';

  const STORAGE_KEY = 'chrono_focus_3d_prefs';
  const VALID_ROOMS = ['midnight', 'minimal', 'rainy', 'library'];
  const VALID_TOAST_MODES = ['off', 'tap', 'all'];
  const VALID_PACES = ['calm', 'balanced', 'lively'];

  function loadPrefs() {
    const defaults = {
      viewMode: '3d', // '3d' | '2d'
      room: 'midnight',
      autoAnimate: true,
      toastMode: 'tap', // 'off' | 'tap' | 'all'
      randomPace: 'calm', // 'calm' | 'balanced' | 'lively'
      // Extensible future profile slots (kept backwards-compatible for v2.1+ customization)
      profile: {
        character: 'boy',
        outfit: 'default',
        catVariant: 'orange_tabby',
        furniture: {},
        coins: 0,
        trophyTier: 0,
      },
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        viewMode: parsed.viewMode === '2d' ? '2d' : '3d',
        room: VALID_ROOMS.includes(parsed.room) ? parsed.room : 'midnight',
        autoAnimate: parsed.autoAnimate !== false,
        toastMode: VALID_TOAST_MODES.includes(parsed.toastMode) ? parsed.toastMode : 'tap',
        randomPace: VALID_PACES.includes(parsed.randomPace) ? parsed.randomPace : 'calm',
        profile: Object.assign({}, defaults.profile, parsed.profile || {}),
      };
    } catch (e) {
      return defaults;
    }
  }

  const prefs = loadPrefs();
  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (e) {}
  }

  let engine = null;
  let enginePromise = null;
  let thumbnailsCaptured = false;
  let toastTimer = null;
  let isFocusTabActive = false;
  let webglFailed = false;

  const latestTimer = {
    timeStr: '25:00',
    running: false,
    mode: 'focus',
    musicOn: false,
    subText: 'โฟกัส • รอบ 0/4',
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function hideStageToast() {
    clearTimeout(toastTimer);
    $('#f3d-toast')?.classList.remove('show');
  }

  function showStageToast(ev) {
    const msg = typeof ev === 'string' ? ev : ev?.label;
    const isManual = typeof ev === 'object' && ev !== null ? Boolean(ev.manual) : true;
    if (prefs.toastMode === 'off') return;
    if (prefs.toastMode === 'tap' && !isManual) return;
    const el = $('#f3d-toast');
    if (!el || !msg) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2300);
  }

  function loadEngineScript() {
    if (typeof window.createChronoFocus3D === 'function') {
      return Promise.resolve(window.createChronoFocus3D);
    }
    if (enginePromise) return enginePromise;
    enginePromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = './vendor/focus3d-engine.js';
      s.async = true;
      s.onload = () => {
        if (typeof window.createChronoFocus3D === 'function') {
          resolve(window.createChronoFocus3D);
        } else {
          reject(new Error('focus3d-engine loaded without createChronoFocus3D'));
        }
      };
      s.onerror = () => reject(new Error('Failed to load focus3d-engine.js'));
      document.head.appendChild(s);
    });
    return enginePromise;
  }

  function isAnyOverlayOpen() {
    return Boolean(document.querySelector('.modal-overlay.open'));
  }

  function captureThumbnailsOnce() {
    if (!engine || thumbnailsCaptured) return;
    try {
      const thumbs = engine.captureRoomThumbnails();
      $$('#modal-focus-3d-rooms img[data-f3d-thumb]').forEach((img) => {
        const src = thumbs[img.dataset.f3dThumb];
        if (src) img.src = src;
      });
      thumbnailsCaptured = true;
    } catch (e) {}
  }

  function openChronoModal(id) {
    const core = window.__ChronoCore;
    if (engine) engine.pause();
    if (id === 'modal-focus-3d-rooms') {
      captureThumbnailsOnce();
      syncRoomModalUI();
    } else if (id === 'modal-focus-3d-clock') {
      syncClockModalUI();
    }
    if (core && typeof core.openModal === 'function') {
      core.openModal(id);
    } else {
      const el = document.getElementById(id);
      if (el) el.classList.add('open');
    }
  }

  function closeChronoModal(id) {
    const core = window.__ChronoCore;
    if (core && typeof core.closeModal === 'function') {
      core.closeModal(id);
    } else {
      const el = document.getElementById(id);
      if (el) el.classList.remove('open');
    }
    if (isFocusTabActive && prefs.viewMode === '3d' && engine && !isAnyOverlayOpen()) {
      engine.resume();
      engine.renderOnce();
    }
  }

  function syncClockModalUI() {
    const valEl = $('#f3d-zoom-clock-val');
    const subEl = $('#f3d-zoom-clock-sub');
    const btnEl = $('#btn-f3d-zoom-toggle');
    if (valEl) valEl.textContent = latestTimer.timeStr;
    if (subEl) subEl.textContent = latestTimer.subText;
    if (btnEl) {
      btnEl.textContent = latestTimer.running ? 'หยุดชั่วคราว' : 'เริ่ม / ทำต่อ';
    }
  }

  function syncRoomModalUI() {
    $$('[data-f3d-room]').forEach((card) => {
      card.classList.toggle('is-selected', card.dataset.f3dRoom === prefs.room);
    });
    const chk = $('#f3d-auto-anim-chk');
    if (chk) chk.checked = Boolean(prefs.autoAnimate);
    $$('[data-f3d-toast-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.f3dToastMode === prefs.toastMode);
    });
    $$('[data-f3d-pace]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.f3dPace === prefs.randomPace);
    });
    const paceWrap = $('#f3d-pace-wrap');
    if (paceWrap) paceWrap.classList.toggle('is-disabled', !prefs.autoAnimate);
  }

  function fallbackTo2D(toastMessage) {
    webglFailed = true;
    prefs.viewMode = '2d';
    applyViewModeUI();
    if (toastMessage) {
      window.__ChronoCore?.showToast?.(toastMessage, 'amber');
    }
  }

  function ensureMounted() {
    if (webglFailed || prefs.viewMode !== '3d' || !isFocusTabActive) return;
    const stageEl = $('#focus-3d-stage');
    if (!stageEl) return;

    if (engine) {
      if (!isAnyOverlayOpen()) {
        engine.resume();
        engine.renderOnce();
      }
      return;
    }

    const loadingEl = $('#f3d-loading');
    if (loadingEl) loadingEl.classList.remove('hidden');

    loadEngineScript()
      .then((createFn) => {
        if (engine || webglFailed || prefs.viewMode !== '3d') return;
        try {
          engine = createFn(stageEl, {
            onEvent: (ev) => showStageToast(ev),
            onClockTap: () => openChronoModal('modal-focus-3d-clock'),
            onContextLost: () => {
              fallbackTo2D('WebGL ถูกพักโดยระบบ — สลับเป็นโหมด 2D ชั่วคราวแล้ว');
            },
          });
          engine.setRoom(prefs.room);
          engine.setAutoAnimate(prefs.autoAnimate);
          if (typeof engine.setRandomPace === 'function') engine.setRandomPace(prefs.randomPace);
          engine.setTimerState({
            timeStr: latestTimer.timeStr,
            running: latestTimer.running,
            mode: latestTimer.mode,
            musicOn: latestTimer.musicOn,
          });
          if (loadingEl) loadingEl.classList.add('hidden');
          // Capture thumbnails lazily once GPU finishes first frame
          setTimeout(() => {
            if (engine && !thumbnailsCaptured) captureThumbnailsOnce();
          }, 320);
          if (!isFocusTabActive || isAnyOverlayOpen()) {
            engine.pause();
          }
        } catch (err) {
          console.error('[ChronoFocus3D] mount failed:', err);
          if (loadingEl) loadingEl.classList.add('hidden');
          fallbackTo2D('อุปกรณ์นี้ไม่รองรับ WebGL 3D — แสดงวงแหวน 2D แทนครับ');
        }
      })
      .catch((err) => {
        console.error('[ChronoFocus3D] load failed:', err);
        if (loadingEl) loadingEl.classList.add('hidden');
        fallbackTo2D('โหลดฉาก 3D ไม่สำเร็จ — สลับเป็นโหมด 2D ชั่วคราว');
      });
  }

  function applyViewModeUI() {
    const is3d = prefs.viewMode === '3d' && !webglFailed;
    const card = $('#focus-timer-card');
    const wrap2d = $('#focus-timer-wrap');
    const stage3d = $('#focus-3d-stage');
    const hint = $('#f3d-hint');

    if (card) card.classList.toggle('is-3d-active', is3d);
    if (wrap2d) wrap2d.classList.toggle('hidden', is3d);
    if (stage3d) stage3d.classList.toggle('hidden', !is3d);
    if (hint) hint.classList.toggle('hidden', !is3d);

    $$('[data-focus-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.focusView === (is3d ? '3d' : '2d'));
    });

    if (is3d) {
      if (isFocusTabActive) {
        ensureMounted();
      }
    } else if (engine) {
      engine.pause();
    }
  }

  function setViewMode(mode) {
    const next = mode === '2d' ? '2d' : '3d';
    if (next === '3d' && webglFailed) {
      window.__ChronoCore?.showToast?.('WebGL ไม่พร้อมใช้งานบนอุปกรณ์นี้', 'amber');
      return;
    }
    prefs.viewMode = next;
    savePrefs();
    applyViewModeUI();
  }

  function setRoom(roomKey) {
    if (!VALID_ROOMS.includes(roomKey)) return;
    prefs.room = roomKey;
    savePrefs();
    if (engine) engine.setRoom(roomKey);
    syncRoomModalUI();
  }

  function syncTimer(payload) {
    if (!payload) return;
    if (typeof payload.timeStr === 'string') latestTimer.timeStr = payload.timeStr;
    if (typeof payload.running === 'boolean') latestTimer.running = payload.running;
    if (typeof payload.mode === 'string') latestTimer.mode = payload.mode;
    if (typeof payload.musicOn === 'boolean') latestTimer.musicOn = payload.musicOn;
    if (typeof payload.subText === 'string') latestTimer.subText = payload.subText;

    if (engine) {
      engine.setTimerState({
        timeStr: latestTimer.timeStr,
        running: latestTimer.running,
        mode: latestTimer.mode,
        musicOn: latestTimer.musicOn,
      });
    }
    const clockModal = document.getElementById('modal-focus-3d-clock');
    if (clockModal && clockModal.classList.contains('open')) {
      syncClockModalUI();
    }
  }

  function onSwitchTab(tabName) {
    isFocusTabActive = tabName === 'focus';
    if (isFocusTabActive) {
      applyViewModeUI();
      if (prefs.viewMode === '3d' && !webglFailed) {
        // Defer one frame so #view-focus has computed layout dimensions
        requestAnimationFrame(() => ensureMounted());
      }
    } else if (engine) {
      engine.pause();
    }
  }

  function bindEvents() {
    $$('[data-focus-view]').forEach((btn) => {
      btn.addEventListener('click', () => setViewMode(btn.dataset.focusView));
    });

    $('#btn-f3d-open-rooms')?.addEventListener('click', () => {
      openChronoModal('modal-focus-3d-rooms');
    });

    $$('[data-f3d-room]').forEach((card) => {
      card.addEventListener('click', () => {
        setRoom(card.dataset.f3dRoom);
        closeChronoModal('modal-focus-3d-rooms');
      });
    });

    $('#f3d-auto-anim-chk')?.addEventListener('change', (e) => {
      prefs.autoAnimate = Boolean(e.target.checked);
      savePrefs();
      if (engine) engine.setAutoAnimate(prefs.autoAnimate);
      syncRoomModalUI();
    });

    $$('[data-f3d-toast-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.f3dToastMode;
        if (!VALID_TOAST_MODES.includes(mode)) return;
        prefs.toastMode = mode;
        savePrefs();
        if (mode === 'off') hideStageToast();
        syncRoomModalUI();
      });
    });

    $$('[data-f3d-pace]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pace = btn.dataset.f3dPace;
        if (!VALID_PACES.includes(pace)) return;
        prefs.randomPace = pace;
        savePrefs();
        if (engine && typeof engine.setRandomPace === 'function') engine.setRandomPace(pace);
        syncRoomModalUI();
      });
    });

    $$('[data-f3d-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeChronoModal('modal-focus-3d-rooms');
        if (engine) engine.triggerCat(btn.dataset.f3dCat);
      });
    });

    $$('[data-f3d-student]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeChronoModal('modal-focus-3d-rooms');
        if (engine) engine.triggerStudent(btn.dataset.f3dStudent);
      });
    });

    $('#btn-f3d-zoom-toggle')?.addEventListener('click', () => {
      document.getElementById('btn-focus-toggle')?.click();
      setTimeout(syncClockModalUI, 60);
    });

    // Resume 3D engine whenever Chrono's modal backdrop/close buttons dismiss a modal
    ['modal-focus-3d-rooms', 'modal-focus-3d-clock'].forEach((id) => {
      const modal = document.getElementById(id);
      if (!modal) return;
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeChronoModal(id);
      });
      modal.querySelectorAll(`[data-close-modal="${id}"]`).forEach((btn) => {
        btn.addEventListener('click', () => closeChronoModal(id));
      });
    });

    // Pause GPU when app goes to background on mobile/Android WebView
    document.addEventListener('visibilitychange', () => {
      if (!engine) return;
      if (document.hidden) {
        engine.pause();
      } else if (isFocusTabActive && prefs.viewMode === '3d' && !isAnyOverlayOpen()) {
        engine.resume();
        engine.renderOnce();
      }
    });
  }

  function onModalChange() {
    if (!engine) return;
    if (isAnyOverlayOpen()) {
      engine.pause();
    } else if (isFocusTabActive && prefs.viewMode === '3d' && !document.hidden) {
      engine.resume();
      engine.renderOnce();
    }
  }

  function init() {
    if (!document.getElementById('focus-3d-stage')) return;
    // Sync initial timer/audio DOM state if features-v17 already rendered
    const dispEl = $('#focus-timer-display');
    const subEl = $('#focus-timer-sub');
    const activeModeBtn = document.querySelector('[data-focus-mode].active');
    const cardEl = $('#focus-timer-card');
    const audioEl = $('#focus-audio-panel');
    if (dispEl && dispEl.textContent) latestTimer.timeStr = dispEl.textContent.trim();
    if (subEl && subEl.textContent) latestTimer.subText = subEl.textContent.trim();
    if (activeModeBtn && activeModeBtn.dataset.focusMode) latestTimer.mode = activeModeBtn.dataset.focusMode;
    if (cardEl) latestTimer.running = cardEl.classList.contains('is-running');
    if (audioEl) latestTimer.musicOn = audioEl.classList.contains('is-playing');

    bindEvents();
    isFocusTabActive = Boolean(document.getElementById('view-focus')?.classList.contains('active'));
    applyViewModeUI();
    syncRoomModalUI();
  }

  window.ChronoFocus3D = {
    init,
    syncTimer,
    onSwitchTab,
    onModalChange,
    setViewMode,
    setRoom,
    getEngine: () => engine,
    getPrefs: () => prefs,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
