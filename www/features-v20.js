/* ============================================================================
 * Chrono v2.0 beta.3 — Authentic Chrono Lab v0.5.1 Engine + Chrono v1.8 Core
 * - True Edge-to-Edge insets (window.labInsets) + native icons/haptics
 * - 13 Lab Palettes x Light/Dark/System via window.Themes
 * - 9 Illustrated SVG Scenes + Rain + Live Clock Hands via window.campus
 * - 6 Lab Studios (Theme, Scene, Type, Surface, Motion, Home Arrange)
 * - 6 Settings Sub-Sheets mounting intact v1.8 engines (Widgets, Notif, Buffer,
 *   Google Drive Sync & JSON, Data/Reset, About/Update/PWA)
 * - Silky GPU View Transitions Circular Pixel Reveal (Option A)
 * - Lab Hero Card + Lab Today Class Cards + Gap Planner + Weekly Grid v2 + Focus 60 ticks
 * ============================================================================ */

(() => {
  'use strict';

  const PREFS_KEY = 'chrono_v20_prefs';

  const FONTS = {
    plex: 'IBM Plex Sans Thai',
    noto: 'Noto Sans Thai',
    prompt: 'Prompt',
  };

  const FONT_SIZES = {
    85: 'เล็ก',
    95: 'กะทัดรัด',
    100: 'ปกติ',
    115: 'ใหญ่',
    130: 'ใหญ่มาก',
    system: 'ตามระบบ',
  };

  const SURFACES = {
    standard: 'Standard',
    frosted: 'Frosted Glass',
    liquid: 'Liquid Glass',
  };

  const SPEEDS = {
    slow: 'ช้า',
    normal: 'ปกติ',
    fast: 'เร็ว',
    off: 'ปิด',
  };

  const SCENES = {
    rainroom: 'ห้องอ่านหนังสือวันฝนตก',
    campus: 'มหาวิทยาลัย',
    library: 'ห้องสมุด',
    desk: 'โต๊ะอ่านหนังสือ',
    city: 'เมืองยามค่ำคืน',
    blossom: 'มหาวิทยาลัยฤดูซากุระ',
    observatory: 'หอดูดาว',
    cafe: 'คาเฟ่อ่านหนังสือ',
    coast: 'มหาวิทยาลัยริมทะเล',
  };

  const HOME_PARTS = {
    hero: 'การ์ดคาบปัจจุบัน',
    summary: 'สรุปสถิติวันนี้',
    exams: 'นับถอยหลังวันสอบ',
    gap: 'ช่วงว่างและรอบโฟกัส',
    classes: 'คาบเรียนวันนี้',
    tasks: 'งานใกล้ส่งและกิจกรรม',
  };

  const LEGACY_PALETTE_MAP = {
    amoled: 'black',
    campus: 'light',
    midnight: 'dark',
  };

  const ACCENTS = {
    cyan: { name: 'Cyber Cyan', swatch: '#22d3ee', dark: ['#4adcf0', '#007487'], light: ['#006580', '#007487'] },
    blue: { name: 'Ocean Blue', swatch: '#38bdf8', dark: ['#66c7ff', '#1a62c9'], light: ['#1757b8', '#2164c7'] },
    indigo: { name: 'Royal Indigo', swatch: '#6366f1', dark: ['#9bb2ff', '#4353d6'], light: ['#3b4cc0', '#4353d6'] },
    violet: { name: 'Synthwave Violet', swatch: '#a855f7', dark: ['#d19aff', '#8340cf'], light: ['#6f34b5', '#7b3cc2'] },
    teal: { name: 'Teal Breeze', swatch: '#14b8a6', dark: ['#4be3d2', '#0a766d'], light: ['#086960', '#0a766d'] },
    emerald: { name: 'Matrix Emerald', swatch: '#34d399', dark: ['#52e8ac', '#047852'], light: ['#056b49', '#047852'] },
    mint: { name: 'Matcha Mint', swatch: '#84cc16', dark: ['#a8e06c', '#447426'], light: ['#39661e', '#447426'] },
    amber: { name: 'Amber Gold', swatch: '#f59e0b', dark: ['#ffc857', '#a66308'], light: ['#965304', '#a86008'] },
    sunset: { name: 'Sunset Orange', swatch: '#fb923c', dark: ['#ffaa6b', '#c24914'], light: ['#b34010', '#c24914'] },
    rose: { name: 'Crimson Rose', swatch: '#fb7185', dark: ['#ff8fa3', '#be294b'], light: ['#b52245', '#c4284d'] },
    sakura: { name: 'Sakura Pink', swatch: '#f472b6', dark: ['#ff9bc9', '#b83270'], light: ['#a82b66', '#ba3472'] },
    mono: { name: 'Monochrome', swatch: '#64748b', dark: ['#e4e4e7', '#3f3f46'], light: ['#27272a', '#18181b'] },
  };

  const DEFAULT_PREFS = {
    palette: 'cyan',
    accentColor: 'auto', // 'auto' = follow base theme, or any key in ACCENTS (independent of wallpaper scenes!)
    mode: 'dark',
    scene: 'rainroom',
    rain: false,
    font: 'plex',
    fontSize: '100',
    surface: 'standard', // Default OFF (Standard solid) as requested
    transparency: 26,
    glow: 60,
    speed: 'normal',
    homeOrder: ['hero', 'classes', 'summary', 'exams', 'gap', 'tasks'],
    hidden: [],
    fold: true,
    bufferMin: 10,
    weekZoom: 1,
  };

  let prefs = { ...DEFAULT_PREFS };
  let isPatchingHero = false;
  let isPatchingMini = false;
  let activeTransition = null;
  let mountedDock = null;
  let studioDraft = null;
  let activeStudio = null;

  function C() {
    return window.__ChronoCore;
  }

  function hexToRgba(hex, alpha) {
    const h = String(hex || '#4adcf0').replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const n = parseInt(full, 16);
    if (Number.isNaN(n)) return `rgba(74,220,240,${alpha})`;
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
  }

  function mixHex(a, b, p) {
    const parse = (hex) => {
      const h = String(hex || '#000000').replace('#', '');
      const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
      const n = parseInt(full, 16);
      if (Number.isNaN(n)) return [0, 0, 0];
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };
    const ca = parse(a);
    const cb = parse(b);
    return (
      '#' +
      [0, 1, 2]
        .map((i) => Math.round(ca[i] * (1 - p) + cb[i] * p).toString(16).padStart(2, '0'))
        .join('')
    );
  }

  function haptic() {
    try {
      if (window.ChronoDevice?.feedback) {
        window.ChronoDevice.feedback();
        return;
      }
      navigator.vibrate?.(10);
    } catch {}
  }

  function validKey(obj, val, fallback) {
    return Object.prototype.hasOwnProperty.call(obj, val) ? val : fallback;
  }

  function clamp(val, lo, hi, fallback) {
    const n = Number(val);
    return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback;
  }

  function getPresets() {
    return window.Themes?.presets || {};
  }

  function normalizePalette(id) {
    const presets = getPresets();
    const mapped = LEGACY_PALETTE_MAP[id] || id;
    return Object.prototype.hasOwnProperty.call(presets, mapped) ? mapped : 'cyan';
  }

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          prefs = { ...DEFAULT_PREFS, ...parsed };
          // Migrate beta.2 numeric glassLevel -> Lab surface if surface wasn't saved yet
          if (!parsed.surface && typeof parsed.glassLevel === 'number') {
            prefs.surface = parsed.glassLevel === 0 ? 'standard' : parsed.glassLevel === 1 ? 'frosted' : 'liquid';
          }
        }
      } else {
        const savedTheme = C()?.appState?.data?.theme;
        if (savedTheme) prefs.palette = normalizePalette(savedTheme);
      }
    } catch {}

    prefs.palette = normalizePalette(prefs.palette);
    prefs.accentColor = prefs.accentColor === 'auto' ? 'auto' : validKey(ACCENTS, prefs.accentColor, 'auto');
    if (!['light', 'dark', 'system'].includes(prefs.mode)) prefs.mode = 'dark';
    prefs.scene = validKey(SCENES, prefs.scene, 'rainroom');
    prefs.rain = Boolean(prefs.rain);
    prefs.font = validKey(FONTS, prefs.font, 'plex');
    prefs.fontSize = String(validKey(FONT_SIZES, String(prefs.fontSize), '100'));
    prefs.surface = validKey(SURFACES, prefs.surface, 'standard');
    prefs.transparency = clamp(prefs.transparency, 10, 50, 26);
    prefs.glow = clamp(prefs.glow, 0, 100, 60);
    prefs.speed = validKey(SPEEDS, prefs.speed, 'normal');
    prefs.fold = prefs.fold !== false;
    prefs.bufferMin = clamp(prefs.bufferMin, 0, 30, 10);
    prefs.weekZoom = [1, 1.25, 1.5].includes(Number(prefs.weekZoom)) ? Number(prefs.weekZoom) : 1;

    const partKeys = Object.keys(HOME_PARTS);
    const savedOrder = Array.isArray(prefs.homeOrder) ? prefs.homeOrder : DEFAULT_PREFS.homeOrder;
    prefs.homeOrder = [...new Set([...savedOrder, ...partKeys])].filter((k) => partKeys.includes(k));
    prefs.hidden = Array.isArray(prefs.hidden) ? prefs.hidden.filter((k) => partKeys.includes(k)) : [];
    if (partKeys.every((k) => prefs.hidden.includes(k))) prefs.hidden = [];
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {}
  }

  function isSystemDark() {
    try {
      if (typeof window.ChronoDevice?.nightMode === 'function') {
        return Boolean(window.ChronoDevice.nightMode());
      }
    } catch {}
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches !== false;
  }

  function fontScaleFor(sizeKey) {
    if (sizeKey === 'system') {
      try {
        const s = window.ChronoDevice?.fontScale?.();
        if (Number.isFinite(s) && s > 0.5) return s;
      } catch {}
      return 1;
    }
    return Number(sizeKey) / 100 || 1;
  }

  /* --------------------------------------------------------------------------
   * TRUE EDGE-TO-EDGE WINDOW INSETS BRIDGE (MainActivity.java -> window.labInsets)
   * Android reports physical pixels [left, top, right, bottom]; divide by DPR!
   * -------------------------------------------------------------------------- */
  window.labInsets = function (values) {
    const arr = Array.isArray(values) ? values : Array.from(arguments);
    if (arr.length !== 4) return;
    const nums = arr.map((n) => Number(n));
    if (!nums.every((n) => Number.isFinite(n))) return;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const root = document.documentElement;
    ['left', 'top', 'right', 'bottom'].forEach((edge, i) => {
      root.style.setProperty(`--safe-${edge}`, `${(Math.max(0, nums[i]) / dpr).toFixed(2)}px`);
    });
  };

  window.labSchemeChanged = function () {
    if (prefs.mode === 'system') applyDomTokens(false);
  };

  function syncInitialNativeInsets() {
    try {
      const raw = window.ChronoDevice?.insets?.();
      if (!raw) return;
      if (typeof raw === 'string') {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length === 4) {
          window.labInsets(parsed);
        }
      } else if (Array.isArray(raw) && raw.length === 4) {
        window.labInsets(raw);
      }
    } catch {}
  }

  // Apply native insets & load saved preferences synchronously on frame 0
  syncInitialNativeInsets();
  loadPrefs();

  /* --------------------------------------------------------------------------
   * SVG SCENE RENDERER (Uses Lab v0.5.1 window.campus with ID namespacing)
   * -------------------------------------------------------------------------- */
  function buildSceneSvg(sceneId, rain, prefix = '') {
    if (typeof window.campus !== 'function') return '';
    let svg = window.campus(sceneId || 'rainroom', Boolean(rain));
    if (prefix) {
      svg = svg
        .replace(/\bid="([^"]+)"/g, `id="${prefix}-$1"`)
        .replace(/url\(#([^)]+)\)/g, `url(#${prefix}-$1)`)
        .replace(/href="#([^"]+)"/g, `href="#${prefix}-$1"`);
    }
    return svg;
  }

  /* --------------------------------------------------------------------------
   * APPEARANCE ENGINE (13 Themes x Light/Dark/System + Surface + Typography + Motion)
   * -------------------------------------------------------------------------- */
  function syncSystemIcons(dark) {
    try {
      if (window.ChronoDevice?.icons) {
        window.ChronoDevice.icons(Boolean(dark));
        return;
      }
    } catch {}
    const statusBar = window.Capacitor?.Plugins?.StatusBar;
    if (statusBar && typeof statusBar.setStyle === 'function') {
      try {
        statusBar.setStyle({ style: dark ? 'DARK' : 'LIGHT' });
      } catch {}
    }
  }

  function applyHomeArrange() {
    const feed = document.getElementById('v20-home-feed');
    if (!feed) return;
    prefs.homeOrder.forEach((key, idx) => {
      const el = feed.querySelector(`[data-home-part="${key}"]`);
      if (!el) return;
      el.style.order = String(idx + 1);
      el.classList.toggle('v20-part-hidden', prefs.hidden.includes(key));
    });
  }

  function applyDomTokens(persist = false) {
    const root = document.documentElement;
    const now = new Date();
    const sysDark = isSystemDark();

    root.dataset.v20 = '1';

    let p = null;
    if (window.Themes?.paint) {
      p = window.Themes.paint(root, prefs.palette, now, prefs.mode, sysDark, prefs.rain);
    }

    const dark = p ? p.dark : prefs.mode !== 'light';
    const v = p ? { ...p.v } : {
      bg: '#071116',
      paper: '#0e202a',
      ink: '#edfaff',
      muted: '#aec9d5',
      accent: '#4adcf0',
      button: '#007487',
    };

    // Independent Accent Color override (separate from wallpaper scenes!)
    const customAccent = prefs.accentColor !== 'auto' ? ACCENTS[prefs.accentColor] : null;
    if (customAccent) {
      const [acc, btn] = dark ? customAccent.dark : customAccent.light;
      v.accent = acc;
      v.button = btn;
      root.style.setProperty('--accent', acc);
      root.style.setProperty('--button', btn);
      root.style.setProperty('--soft', mixHex(v.paper, acc, 0.08));
      root.style.setProperty('--tint', mixHex(v.paper, acc, dark ? 0.19 : 0.11));
      root.style.setProperty('--tray', mixHex(v.paper, acc, 0.09));
      root.style.setProperty('--track', mixHex(v.paper, acc, 0.26));
      root.style.setProperty('--flag', dark ? acc : btn);
      if (!dark && p?.stage !== 'night') {
        root.style.setProperty('--skyaccent', acc);
      }
    }
    root.dataset.accent = prefs.accentColor;

    root.dataset.mode = dark ? 'dark' : 'light';
    root.classList.toggle('dark', dark);

    // Sync legacy Chrono v1.8 variables so all v1.8 views & modals harmonize automatically
    root.style.setProperty('--bg-obsidian', v.bg);
    root.style.setProperty('--bg-surface', v.paper);
    root.style.setProperty('--accent-main', v.button);
    root.style.setProperty('--accent-bright', v.accent);
    root.style.setProperty('--accent-soft', hexToRgba(v.accent, dark ? 0.16 : 0.12));
    root.style.setProperty('--accent-border', hexToRgba(v.accent, dark ? 0.34 : 0.28));
    root.style.setProperty('--accent-glow', hexToRgba(v.accent, 0.5));
    root.style.setProperty('--shade', dark ? '0 4px 16px rgba(0,0,0,0.22)' : '0 3px 12px rgba(24,48,90,0.08)');

    // Typography
    const sc = fontScaleFor(prefs.fontSize);
    root.style.setProperty('--typeface', `"${FONTS[prefs.font]}"`);
    root.style.setProperty('--font-size', `${Math.round(sc * 100)}%`);
    root.dataset.large = sc >= 1.15 ? 'yes' : 'no';

    // Surface Material (Standard / Frosted Glass / Liquid Glass + 2 Sliders)
    const isGlass = prefs.surface !== 'standard';
    root.dataset.surface = prefs.surface;
    root.dataset.glass = isGlass ? 'on' : 'off';
    root.style.setProperty('--surface-alpha', `${100 - prefs.transparency}%`);
    root.style.setProperty('--glow-level', String(prefs.glow / 100));

    // Ambient Luminous Backdrop
    const ambientLayers = document.querySelectorAll('#ambient i');
    ambientLayers.forEach((layer) => layer.classList.toggle('luminous', isGlass));

    // Motion Speed
    root.dataset.speed = prefs.speed;
    root.dataset.motion = prefs.speed === 'off' ? 'off' : 'on';

    // Meta theme color + Native Edge-to-Edge icons (0ms lag!)
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', v.bg);
    syncSystemIcons(dark);

    if (persist) {
      savePrefs();
      const core = C();
      if (core?.appState?.data) {
        core.appState.data.theme = prefs.palette;
        core.saveState(false);
      }
    }

    applyHomeArrange();
    renderSettingsSummary(p?.name);
    renderLabHero(now);
  }

  /**
   * Silky GPU Circular Pixel Reveal via View Transitions API
   * Speed follows Motion Studio (`slow` 780ms, `normal` 560ms, `fast` 320ms, `off` instant)
   */
  function applyAppearance(opts = {}) {
    const { persist = false, event = null, origin = null, hapticFeedback = false } = opts;
    if (hapticFeedback) haptic();

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const durationMap = { slow: 780, normal: 560, fast: 320, off: 0 };
    const dur = durationMap[prefs.speed] ?? 560;
    const canVT = typeof document.startViewTransition === 'function' && dur > 0 && !reduced && (event || origin);

    if (!canVT) {
      applyDomTokens(persist);
      return;
    }

    const x = origin?.x ?? (typeof event?.clientX === 'number' && event.clientX > 0 ? event.clientX : window.innerWidth / 2);
    const y = origin?.y ?? (typeof event?.clientY === 'number' && event.clientY > 0 ? event.clientY : window.innerHeight * 0.25);
    const maxR = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) + 10;

    try {
      activeTransition?.skipTransition?.();
    } catch {}
    const root = document.documentElement;
    root.classList.add('v20-switching');

    const vt = document.startViewTransition(() => {
      applyDomTokens(persist);
    });
    activeTransition = vt;

    vt.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${Math.ceil(maxR)}px at ${x}px ${y}px)`],
          },
          {
            duration: dur,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
            pseudoElement: '::view-transition-new(root)',
          },
        );
      })
      .catch(() => {});

    vt.finished.finally(() => {
      root.classList.remove('v20-switching');
      if (activeTransition === vt) activeTransition = null;
    });
  }

  /* --------------------------------------------------------------------------
   * CHRONO LAB v0.5.1 HERO CARD (All States — Zero Squished Text!)
   * -------------------------------------------------------------------------- */
  function formatHMS(totalSec) {
    const s = Math.max(0, Math.floor(Number(totalSec) || 0));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    const p2 = (n) => String(n).padStart(2, '0');
    return `${p2(hrs)}:${p2(mins)}:${p2(secs)}`;
  }

  function formatWithDays(totalSec) {
    const s = Math.max(0, Math.floor(Number(totalSec) || 0));
    const days = Math.floor(s / 86400);
    const rem = s % 86400;
    if (days >= 1) {
      const hrs = Math.floor(rem / 3600);
      const mins = Math.floor((rem % 3600) / 60);
      return `${days} วัน ${hrs} ชม. ${mins} น.`;
    }
    return formatHMS(rem);
  }

  function renderLabHero(now = new Date()) {
    const core = C();
    const container = document.getElementById('hero-card-container');
    if (!core || !container || isPatchingHero) return;

    const status = core.computeLiveClassStatus(now);
    const esc = core.escapeHtml;
    const svg = buildSceneSvg(prefs.scene, prefs.rain, '');

    let situation = 'free';
    let badgeText = 'ไม่มีคาบเรียนวันนี้';
    let title = 'พักผ่อนได้เต็มที่';
    let detailsHtml = '';
    let countdownHtml = '';
    let meterHtml = '';
    let actionAttr = 'data-v20-hero-action="schedule"';

    if (status.mode === 'live') {
      const { cls, percent, remainingSec } = status;
      situation = 'live';
      badgeText = 'กำลังเรียนอยู่ตอนนี้';
      title = cls.name || cls.code;
      detailsHtml = `
        <span class="v20-hero-detail font-mono-num">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
          <span>${esc(cls.startTime)} – ${esc(cls.endTime)} · ${esc(cls.code)}</span>
        </span>
        ${cls.room ? `<span class="v20-hero-detail"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/></svg><span class="truncate">${esc(cls.room)}</span></span>` : ''}
      `;
      countdownHtml = `
        <div class="v20-hero-countdown">
          <span>เหลือ</span>
          <span id="hero-countdown">${formatHMS(remainingSec)}</span>
          <span id="hero-progress-pct" style="opacity:0.8;">· ${Math.round(percent)}%</span>
        </div>
      `;
      meterHtml = `
        <div class="v20-hero-meter-wrap">
          <div class="v20-hero-meter"><span id="hero-progress-bar" style="width:${percent.toFixed(1)}%"></span></div>
        </div>
      `;
      actionAttr = `data-open-course-hub="${esc(cls.code)}"`;
    } else if (status.mode === 'next-today') {
      const { cls, remainingSec } = status;
      situation = 'next';
      badgeText = 'คาบถัดไปวันนี้';
      title = cls.name || cls.code;
      detailsHtml = `
        <span class="v20-hero-detail font-mono-num">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
          <span>${esc(cls.startTime)} – ${esc(cls.endTime)} · ${esc(cls.code)}</span>
        </span>
        ${cls.room ? `<span class="v20-hero-detail"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/></svg><span class="truncate">${esc(cls.room)}</span></span>` : ''}
      `;
      countdownHtml = `
        <div class="v20-hero-countdown">
          <span>เริ่มใน</span>
          <span id="hero-countdown">${formatHMS(remainingSec)}</span>
        </div>
      `;
      actionAttr = `data-open-course-hub="${esc(cls.code)}"`;
    } else if (status.mode === 'next-day') {
      const { cls, offsetDays, remainingSec } = status;
      const todayClasses = core.getClassesForDay(now.getDay());
      const dayInfo = status.dayInfo || core.getDayInfo(cls.day);
      const rawDay = dayInfo?.full || '';
      const dayLabel = offsetDays === 1 ? 'พรุ่งนี้' : rawDay.startsWith('วัน') ? rawDay : `วัน${rawDay}`;
      situation = todayClasses.length > 0 ? 'done' : 'free';
      badgeText = todayClasses.length > 0 ? 'จบทุกคาบวันนี้แล้ว' : 'ไม่มีคาบเรียนวันนี้';
      title = cls.name || cls.code;
      detailsHtml = `
        <span class="v20-hero-detail">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
          <span>${esc(dayLabel)} ${esc(cls.startTime)} – ${esc(cls.endTime)}</span>
        </span>
        ${cls.room ? `<span class="v20-hero-detail"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/></svg><span class="truncate">${esc(cls.room)}</span></span>` : ''}
      `;
      countdownHtml = `
        <div class="v20-hero-countdown">
          <span>คาบถัดไปใน</span>
          <span id="hero-countdown">${formatWithDays(remainingSec)}</span>
        </div>
      `;
      actionAttr = `data-open-course-hub="${esc(cls.code)}"`;
    } else {
      situation = 'empty';
      badgeText = 'ยังไม่มีรายวิชา';
      title = 'จัดตารางเรียนของคุณ';
      detailsHtml = `<span class="v20-hero-detail"><span>แตะเพื่อเพิ่มวิชาแรก หรือใช้ผู้ช่วย AI ช่วยจัด</span></span>`;
      countdownHtml = `<div class="v20-hero-countdown"><span>+ เพิ่มรายวิชา →</span></div>`;
      actionAttr = 'data-v20-hero-action="add-class"';
    }

    isPatchingHero = true;
    try {
      container.innerHTML = `
        <article class="v20-hero" data-situation="${situation}" ${actionAttr}>
          <div class="v20-hero-text">
            <span class="v20-hero-status"><span class="v20-dot"></span><span>${badgeText}</span></span>
            <strong class="v20-hero-title">${esc(title)}</strong>
            ${detailsHtml}
            ${countdownHtml}
            ${meterHtml}
          </div>
          ${svg}
        </article>
      `;
      const heroEl = container.querySelector('.v20-hero');
      if (heroEl && window.Themes?.hands) {
        window.Themes.hands(heroEl, now);
      }
      heroEl?.addEventListener('click', (e) => {
        const act = heroEl.dataset.v20HeroAction;
        if (act === 'add-class') {
          document.getElementById('btn-add-class-header')?.click();
        } else if (act === 'schedule') {
          core.switchTab('schedule');
        }
      });
      heroObs?.takeRecords();
    } finally {
      isPatchingHero = false;
    }
  }

  /* --------------------------------------------------------------------------
   * CHRONO LAB v0.5.1 TODAY CLASS CARDS + BREAK CHIPS + AUTO-FOLD
   * -------------------------------------------------------------------------- */
  function formatGapDur(min) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    if (h > 0 && m > 0) return `${h} ชม. ${m} น.`;
    if (h > 0) return `${h} ชม.`;
    return `${m} น.`;
  }

  function renderLabTodayMini(now = new Date()) {
    const core = C();
    const mini = document.getElementById('today-schedule-mini');
    if (!core || !mini || isPatchingMini) return;

    const todayClasses = core.getClassesForDay(now.getDay());
    const badge = document.getElementById('v20-classes-badge');
    if (badge) badge.textContent = String(todayClasses.length);

    const esc = core.escapeHtml;
    const nowMin = now.getHours() * 60 + now.getMinutes();

    isPatchingMini = true;
    try {
      if (todayClasses.length === 0) {
        mini.innerHTML = `
          <div data-v20-mini="1" class="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-zinc-400 shrink-0">
                <i data-lucide="coffee" class="w-4 h-4"></i>
              </div>
              <div class="min-w-0">
                <p class="text-xs font-semibold text-zinc-100">วันนี้ไม่มีคาบเรียน</p>
                <p class="text-[11px] text-zinc-400">พักผ่อน เคลียร์งานค้าง หรือเริ่มรอบโฟกัสได้เลย</p>
              </div>
            </div>
            <button type="button" data-quick-add-class="true" class="text-xs accent-text font-semibold px-2.5 py-1.5 rounded-lg shrink-0" style="background:var(--tint);">
              + เพิ่ม
            </button>
          </div>
        `;
        core.refreshIcons?.();
        miniObs?.takeRecords();
        return;
      }

      const nextUpcoming = todayClasses.find((c) => nowMin < core.timeToMinutes(c.startTime));
      const allFinished = todayClasses.every((c) => nowMin >= core.timeToMinutes(c.endTime));

      const cardsHtml = [];
      todayClasses.forEach((cls, idx) => {
        const startMin = core.timeToMinutes(cls.startTime);
        const endMin = core.timeToMinutes(cls.endTime);
        const isLive = nowMin >= startMin && nowMin < endMin;
        const isPast = nowMin >= endMin;
        const isNext = !isLive && nextUpcoming && nextUpcoming.id === cls.id;
        const tone = cls.color || '#22d3ee';

        let statusBadge = '';
        let extraHtml = '';
        if (isLive) {
          const total = Math.max(1, endMin - startMin);
          const pct = Math.min(100, Math.max(0, ((nowMin - startMin) / total) * 100));
          const rem = Math.max(1, endMin - nowMin);
          statusBadge = `<span class="v20-class-status">กำลังเรียน</span>`;
          extraHtml = `
            <div class="v20-meter"><span style="width:${pct.toFixed(1)}%"></span></div>
            <div class="v20-progress-note"><span>เหลือ ${formatGapDur(rem)}</span><b>${Math.round(pct)}%</b></div>
          `;
        } else if (isNext) {
          const wait = Math.max(1, startMin - nowMin);
          statusBadge = `<span class="v20-class-status">ถัดไป</span>`;
          extraHtml = `<div class="v20-class-next-note">เริ่มใน ${formatGapDur(wait)}</div>`;
        } else if (isPast) {
          statusBadge = `<span class="v20-class-status">✓ จบแล้ว</span>`;
        }

        const stateCls = isLive ? 'is-live' : isNext ? 'is-next' : isPast ? 'is-past' : '';
        cardsHtml.push(`
          <button type="button" data-v20-mini="1" class="v20-class-card ${stateCls}" data-open-course-hub="${esc(cls.code)}" style="--tone:${esc(tone)};">
            <span class="v20-class-time">
              <b>${esc(cls.startTime)}</b>
              <small>${esc(cls.endTime)}</small>
            </span>
            <span class="v20-class-main">
              <span class="v20-class-meta">
                <b>${esc(cls.code)}</b>
                ${statusBadge}
              </span>
              <strong class="v20-class-name">${esc(cls.name)}</strong>
              ${cls.room ? `<span class="v20-class-room">${esc(cls.room)}</span>` : ''}
              ${extraHtml}
            </span>
            <svg class="v20-class-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
          </button>
        `);

        // Insert slim break chip between classes when gap >= 20 min
        if (idx < todayClasses.length - 1) {
          const nextCls = todayClasses[idx + 1];
          const gap = core.timeToMinutes(nextCls.startTime) - endMin;
          if (gap >= 20) {
            const usable = Math.max(0, gap - prefs.bufferMin);
            const focusLink =
              usable >= 15
                ? `<button type="button" class="v20-break-focus-link" data-v20-focus-preset="${usable >= 50 ? '50/10' : usable >= 25 ? '25/5' : '15/3'}">โฟกัส ${usable >= 50 ? '50' : usable >= 25 ? '25' : '15'} น. →</button>`
                : '';
            cardsHtml.push(`
              <div data-v20-mini="1" class="v20-break-chip-row">
                <span class="v20-break-pill">☕ ว่าง ${formatGapDur(gap)} (${esc(cls.endTime)}–${esc(nextCls.startTime)})</span>
                ${focusLink}
              </div>
            `);
          }
        }
      });

      if (allFinished && prefs.fold) {
        mini.innerHTML = `
          <details data-v20-mini="1" class="v20-day-finished">
            <summary>
              <i data-lucide="check-circle-2" class="w-4 h-4 shrink-0"></i>
              <strong>เรียนครบทุกคาบแล้ววันนี้</strong>
              <span>${todayClasses.length} คาบ · แตะเพื่อดู</span>
            </summary>
            <div class="v20-class-stack">${cardsHtml.join('')}</div>
          </details>
        `;
      } else {
        mini.innerHTML = cardsHtml.join('');
      }

      mini.querySelectorAll('[data-v20-focus-preset]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const preset = btn.dataset.v20FocusPreset;
          core.switchTab('focus');
          setTimeout(() => document.querySelector(`[data-focus-preset="${preset}"]`)?.click(), 80);
        });
      });

      core.refreshIcons?.();
      miniObs?.takeRecords();
    } finally {
      isPatchingMini = false;
    }
  }

  /* --------------------------------------------------------------------------
   * GAP PLANNER SLIM STRIP
   * -------------------------------------------------------------------------- */
  function renderGapStrip(now = new Date()) {
    const core = C();
    const strip = document.getElementById('today-gap-strip');
    if (!core || !strip) return;

    const todayClasses = core.getClassesForDay(now.getDay());
    const nowMin = now.getHours() * 60 + now.getMinutes();

    let nextGap = null;
    for (let i = 0; i < todayClasses.length - 1; i++) {
      const endA = core.timeToMinutes(todayClasses[i].endTime);
      const startB = core.timeToMinutes(todayClasses[i + 1].startTime);
      if (startB > nowMin && startB - endA >= 25) {
        const effStart = Math.max(nowMin, endA);
        const usable = startB - effStart - prefs.bufferMin;
        if (usable >= 15) {
          nextGap = {
            startStr: todayClasses[i].endTime,
            endStr: todayClasses[i + 1].startTime,
            usable,
            inProgress: nowMin >= endA,
          };
          break;
        }
      }
    }

    if (!nextGap) {
      strip.classList.add('hidden');
      strip.innerHTML = '';
      return;
    }

    const preset = nextGap.usable >= 50 ? '50/10' : nextGap.usable >= 25 ? '25/5' : '15/3';
    const recMin = nextGap.usable >= 50 ? 50 : nextGap.usable >= 25 ? 25 : 15;
    strip.classList.remove('hidden');
    strip.innerHTML = `
      <div class="v20-gap-strip">
        <div class="v20-gap-strip-left">
          <span class="v20-gap-dot"></span>
          <span class="truncate">${nextGap.inProgress ? 'ว่างตอนนี้' : `ว่าง ${nextGap.startStr}–${nextGap.endStr}`} · <strong>โฟกัสได้ ${formatGapDur(nextGap.usable)}</strong></span>
        </div>
        <button type="button" class="v20-gap-btn" data-v20-gap-go="${preset}">เริ่ม ${recMin} น.</button>
      </div>
    `;
    strip.querySelector('[data-v20-gap-go]')?.addEventListener('click', () => {
      core.switchTab('focus');
      setTimeout(() => document.querySelector(`[data-focus-preset="${preset}"]`)?.click(), 80);
    });
  }

  /* --------------------------------------------------------------------------
   * WEEKLY GRID v2 ZOOM + LIVE NOW-LINE & FOCUS 60-TICK DIAL
   * -------------------------------------------------------------------------- */
  function enhanceWeeklyGrid() {
    const panel = document.getElementById('schedule-weekly-panel');
    const container = document.getElementById('weekly-grid-container');
    if (!panel || !container) return;

    if (!document.getElementById('v20-week-bar')) {
      const bar = document.createElement('div');
      bar.id = 'v20-week-bar';
      bar.className = 'v20-week-bar';
      bar.innerHTML = `
        <span class="text-[11px] font-medium" style="color:var(--muted);">ซูมตาราง</span>
        <div class="v20-zoom-group">
          <button type="button" id="v20-zoom-out" class="v20-zoom-btn" aria-label="ซูมออก">−</button>
          <span id="v20-zoom-lbl" class="v20-zoom-lbl font-mono-num">100%</span>
          <button type="button" id="v20-zoom-in" class="v20-zoom-btn" aria-label="ซูมเข้า">+</button>
        </div>
      `;
      container.parentNode.insertBefore(bar, container);
      const zooms = [1, 1.25, 1.5];
      bar.querySelector('#v20-zoom-out').addEventListener('click', () => {
        const i = zooms.indexOf(prefs.weekZoom);
        prefs.weekZoom = zooms[Math.max(0, i - 1)];
        savePrefs();
        applyWeeklyZoomAndNowLine();
      });
      bar.querySelector('#v20-zoom-in').addEventListener('click', () => {
        const i = zooms.indexOf(prefs.weekZoom);
        prefs.weekZoom = zooms[Math.min(zooms.length - 1, i + 1)];
        savePrefs();
        applyWeeklyZoomAndNowLine();
      });
    }
    applyWeeklyZoomAndNowLine();
  }

  function applyWeeklyZoomAndNowLine() {
    const core = C();
    const container = document.getElementById('weekly-grid-container');
    if (!core || !container) return;
    const inner = container.firstElementChild;
    const lbl = document.getElementById('v20-zoom-lbl');
    if (lbl) lbl.textContent = `${Math.round(prefs.weekZoom * 100)}%`;
    if (!inner || !inner.style?.minWidth) return;

    const baseMinW = inner.dataset.baseMinW ? Number(inner.dataset.baseMinW) : parseInt(inner.style.minWidth, 10) || 340;
    inner.dataset.baseMinW = String(baseMinW);
    inner.style.minWidth = `${Math.round(baseMinW * prefs.weekZoom)}px`;

    const rel = inner.children[1];
    if (!rel) return;
    rel.querySelector('.v20-now-line')?.remove();

    const allClasses = core.appState?.data?.classes || [];
    if (!allClasses.length) return;
    let minHour = 8;
    let maxHour = 18;
    allClasses.forEach((c) => {
      const sH = Math.floor(core.timeToMinutes(c.startTime) / 60);
      const eH = Math.ceil(core.timeToMinutes(c.endTime) / 60);
      if (sH < minHour) minHour = Math.max(6, sH);
      if (eH > maxHour) maxHour = Math.min(23, eH);
    });
    if (maxHour <= minHour) maxHour = minHour + 8;

    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    if (nowMin >= minHour * 60 && nowMin <= maxHour * 60) {
      const topPx = ((nowMin - minHour * 60) / 60) * 48;
      rel.querySelectorAll(':scope > div.pointer-events-none > span').forEach((sp) => {
        const rowTop = parseFloat(sp.parentElement?.style?.top) || 0;
        sp.style.opacity = Math.abs(rowTop - topPx) < 16 ? '0' : '1';
      });
      const line = document.createElement('div');
      line.className = 'v20-now-line';
      line.style.top = `${topPx}px`;
      line.innerHTML = `<span class="v20-now-badge">${core.pad2(now.getHours())}:${core.pad2(now.getMinutes())}</span><span class="v20-now-rule"></span>`;
      rel.appendChild(line);
    }
  }

  function injectFocusDialTicks() {
    const svg = document.querySelector('#view-focus .v17-timer-svg');
    if (!svg || svg.querySelector('.v20-dial-ticks')) return;
    const ticks = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    ticks.setAttribute('class', 'v20-dial-ticks');
    ticks.setAttribute('cx', '110');
    ticks.setAttribute('cy', '110');
    ticks.setAttribute('r', '80');
    svg.prepend(ticks);
  }

  /* --------------------------------------------------------------------------
   * SETTINGS SCREEN SUMMARY & SKIN BANNER SYNC
   * -------------------------------------------------------------------------- */
  function renderAccentSwatches() {
    const grid = document.getElementById('v20-accent-grid');
    if (grid && !grid.dataset.built) {
      grid.dataset.built = '1';
      grid.innerHTML = Object.entries(ACCENTS)
        .map(
          ([key, item]) => `
          <button
            type="button"
            class="v20-accent-dot"
            data-v20-accent="${key}"
            aria-label="${item.name}"
            title="${item.name}"
            aria-pressed="false"
            style="--dot:${item.swatch};"
          >
            <span class="v20-accent-orb">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>
            </span>
          </button>
        `,
        )
        .join('');
    }

    const active = prefs.accentColor || 'auto';
    document.querySelectorAll('[data-v20-accent]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.v20Accent === active));
    });

    const valEl = document.getElementById('v20-val-accent');
    if (valEl) {
      valEl.textContent = active === 'auto' ? 'ตามธีม' : ACCENTS[active]?.name || 'ตามธีม';
    }
    const autoBtn = document.getElementById('v20-accent-auto');
    if (autoBtn) {
      autoBtn.textContent = active === 'auto' ? 'ตามธีม ✓' : 'ใช้สีตามธีม';
    }
  }

  function renderSettingsSummary(themeDisplayName) {
    const presets = getPresets();
    const name = themeDisplayName || presets[prefs.palette]?.[0] || 'Cyber Cyan';
    const skinName = document.getElementById('v20-skin-theme-name');
    if (skinName) skinName.textContent = name;

    const skinArt = document.getElementById('v20-skin-art');
    if (skinArt) {
      skinArt.innerHTML = buildSceneSvg(prefs.scene, prefs.rain, 'skin');
      if (window.Themes?.hands) window.Themes.hands(skinArt, new Date());
    }

    document.querySelectorAll('[data-v20-mode]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.v20Mode === prefs.mode));
    });

    renderAccentSwatches();

    const setTxt = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    setTxt('v20-val-scene', SCENES[prefs.scene] + (prefs.rain ? ' · ฝนตก' : ''));
    setTxt('v20-val-type', prefs.fontSize === 'system' ? 'ตามระบบ' : `${FONT_SIZES[prefs.fontSize]} · ${prefs.fontSize}%`);
    setTxt('v20-val-surface', SURFACES[prefs.surface]);
    setTxt('v20-val-speed', SPEEDS[prefs.speed]);
    setTxt('v20-val-home', `${prefs.homeOrder.length - prefs.hidden.length} ส่วน`);
    setTxt('v20-val-buffer', `${prefs.bufferMin} น.`);

    const notifChk = document.getElementById('notif-enabled');
    setTxt('v20-val-notif', notifChk?.checked ? 'เปิดอยู่' : 'ปิดอยู่');

    const driveBadge = document.getElementById('drive-sync-badge');
    if (driveBadge) setTxt('v20-val-drive', driveBadge.textContent.trim());

    const sizeEl = document.getElementById('settings-storage-size');
    if (sizeEl) setTxt('v20-val-data', sizeEl.textContent.trim());

    const core = C();
    const clsLen = (core?.appState?.data?.classes || []).length;
    const tskLen = (core?.appState?.data?.tasks || []).length;
    setTxt('v20-settings-mini-stats', `${clsLen} คาบ · ${tskLen} งาน`);
  }

  /* --------------------------------------------------------------------------
   * STUDIO BOTTOM SHEETS (#modal-v20-studio)
   * -------------------------------------------------------------------------- */
  function unmountDockIfNeeded() {
    if (!mountedDock) return;
    const dockHome = document.getElementById('v20-settings-dock');
    if (dockHome && mountedDock.parentElement !== dockHome) {
      dockHome.appendChild(mountedDock);
    }
    mountedDock = null;
  }

  function openStudioModal(title, htmlOrDockId) {
    const core = C();
    const titleEl = document.getElementById('v20-studio-title');
    const bodyEl = document.getElementById('v20-studio-body');
    if (!titleEl || !bodyEl) return;

    unmountDockIfNeeded();
    titleEl.textContent = title;
    bodyEl.innerHTML = '';

    if (typeof htmlOrDockId === 'string' && htmlOrDockId.startsWith('#')) {
      const dockNode = document.querySelector(htmlOrDockId);
      if (dockNode) {
        mountedDock = dockNode;
        bodyEl.appendChild(dockNode);
      }
    } else {
      bodyEl.innerHTML = htmlOrDockId;
    }

    core?.refreshIcons?.();
    if (core?.openModal) {
      core.openModal('modal-v20-studio');
    } else {
      document.getElementById('modal-v20-studio')?.classList.add('open');
    }
    const sheet = document.querySelector('#modal-v20-studio .modal-sheet');
    if (sheet) sheet.scrollTop = 0;
  }

  function closeStudioModal() {
    const core = C();
    if (core?.closeModal) {
      core.closeModal('modal-v20-studio');
    } else {
      document.getElementById('modal-v20-studio')?.classList.remove('open');
    }
    setTimeout(unmountDockIfNeeded, 240);
  }

  // 1. Theme Studio (All 13 Themes + Live Sticky Preview Card)
  function openThemeStudio() {
    activeStudio = 'theme';
    studioDraft = { palette: prefs.palette };
    const presets = getPresets();
    const now = new Date();
    const sysDark = isSystemDark();

    const cards = Object.entries(presets)
      .map(([id, [label]]) => {
        const pal = window.Themes.palette(id, now, prefs.mode, sysDark, prefs.rain).v;
        return `
          <button type="button" data-pick-palette="${id}" aria-pressed="${id === studioDraft.palette}" style="--p:${pal.paper};--i:${pal.ink};--a:${pal.accent};--b:${pal.sky1};--c:${pal.sky2};">
            <span class="v20-sample-sky"><i></i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 13l4 4L19 7"/></svg></span>
            <span>${label}</span>
          </button>
        `;
      })
      .join('');

    openStudioModal(
      'ปรับแต่งธีม (13 ธีม)',
      `
        <div id="v20-theme-preview" class="v20-hero v20-theme-scene">
          <div class="v20-theme-scene-text">
            <small>ตัวอย่างธีม</small>
            <b id="v20-theme-preview-name">${presets[studioDraft.palette]?.[0] || ''}</b>
          </div>
          ${buildSceneSvg(prefs.scene, prefs.rain, 'tprev')}
        </div>
        <div class="v20-palettes">${cards}</div>
        <div class="v20-apply-bar">
          <button type="button" id="v20-apply-theme-btn" class="v20-primary-btn">ใช้ธีมนี้</button>
        </div>
      `,
    );

    const paintPreview = () => {
      const box = document.getElementById('v20-theme-preview');
      const nm = document.getElementById('v20-theme-preview-name');
      if (box && window.Themes?.paint) {
        const p = window.Themes.paint(box, studioDraft.palette, new Date(), prefs.mode, isSystemDark(), prefs.rain);
        if (nm) nm.textContent = p.name;
        window.Themes.hands(box, new Date());
      }
    };
    paintPreview();

    document.querySelectorAll('[data-pick-palette]').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic();
        studioDraft.palette = btn.dataset.pickPalette;
        document.querySelectorAll('[data-pick-palette]').forEach((b) =>
          b.setAttribute('aria-pressed', String(b.dataset.pickPalette === studioDraft.palette)),
        );
        paintPreview();
      });
    });

    document.getElementById('v20-apply-theme-btn')?.addEventListener('click', (e) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const origin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      prefs.palette = studioDraft.palette;
      prefs.accentColor = 'auto';
      closeStudioModal();
      setTimeout(() => applyAppearance({ persist: true, origin, hapticFeedback: true }), 40);
    });
  }

  // 2. Scene Studio (All 9 SVG Scenes + Rain Switch)
  function openSceneStudio() {
    activeStudio = 'scene';
    studioDraft = { scene: prefs.scene, rain: prefs.rain };

    const rows = Object.entries(SCENES)
      .map(
        ([id, label]) => `
        <button type="button" class="v20-scene-row" data-pick-scene="${id}" aria-pressed="${id === studioDraft.scene}">
          <span>${label}</span>
          <i data-lucide="check" class="w-4 h-4"></i>
        </button>
      `,
      )
      .join('');

    openStudioModal(
      'ฉากหน้าแรก (9 ฉาก)',
      `
        <div id="v20-scene-preview" class="v20-hero v20-theme-scene">
          <div class="v20-theme-scene-text">
            <small>ฉากที่เลือก</small>
            <b id="v20-scene-preview-name">${SCENES[studioDraft.scene]}</b>
          </div>
          <span id="v20-scene-preview-svg" class="v20-skin-art"></span>
        </div>
        <div class="v20-scene-list">${rows}</div>
        <button type="button" id="v20-draft-rain" class="v20-toggle-row" role="switch" aria-checked="${studioDraft.rain}">
          <span><i data-lucide="cloud-rain" class="w-5 h-5" style="color:var(--accent);"></i> ฝนตกปรอยๆ บนฉาก</span>
          <span class="v20-toggle-pill"></span>
        </button>
        <div class="v20-apply-bar">
          <button type="button" id="v20-apply-scene-btn" class="v20-primary-btn">ใช้ฉากนี้</button>
        </div>
      `,
    );

    const paintScene = () => {
      const box = document.getElementById('v20-scene-preview');
      const wrap = document.getElementById('v20-scene-preview-svg');
      const nm = document.getElementById('v20-scene-preview-name');
      if (nm) nm.textContent = SCENES[studioDraft.scene] + (studioDraft.rain ? ' · ฝนตก' : '');
      if (wrap) wrap.innerHTML = buildSceneSvg(studioDraft.scene, studioDraft.rain, 'sprev');
      if (box && window.Themes?.paint) {
        window.Themes.paint(box, prefs.palette, new Date(), prefs.mode, isSystemDark(), studioDraft.rain);
        window.Themes.hands(box, new Date());
      }
    };
    paintScene();

    document.querySelectorAll('[data-pick-scene]').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic();
        studioDraft.scene = btn.dataset.pickScene;
        document.querySelectorAll('[data-pick-scene]').forEach((b) =>
          b.setAttribute('aria-pressed', String(b.dataset.pickScene === studioDraft.scene)),
        );
        paintScene();
      });
    });

    document.getElementById('v20-draft-rain')?.addEventListener('click', (e) => {
      haptic();
      studioDraft.rain = !studioDraft.rain;
      e.currentTarget.setAttribute('aria-checked', String(studioDraft.rain));
      paintScene();
    });

    document.getElementById('v20-apply-scene-btn')?.addEventListener('click', () => {
      prefs.scene = studioDraft.scene;
      prefs.rain = studioDraft.rain;
      closeStudioModal();
      applyAppearance({ persist: true, hapticFeedback: true });
    });
  }

  // 3. Type Studio (3 Bundled Thai Fonts + 6 Font Sizes)
  function openTypeStudio() {
    activeStudio = 'type';
    studioDraft = { font: prefs.font, fontSize: prefs.fontSize };

    const sizeBtns = Object.keys(FONT_SIZES)
      .map(
        (k) => `<button type="button" data-pick-size="${k}" aria-pressed="${k === studioDraft.fontSize}">${k === 'system' ? 'ตามระบบ' : `${k}%`}</button>`,
      )
      .join('');

    const fontBtns = Object.entries(FONTS)
      .map(
        ([k, label]) => `
        <button type="button" data-pick-font="${k}" aria-pressed="${k === studioDraft.font}" style="font-family:'${label}',sans-serif;">
          <span>${label}<small>ห้องเรียนของฉัน · 09:00 – 12:00</small></span>
          <i data-lucide="check" class="w-4 h-4"></i>
        </button>
      `,
      )
      .join('');

    openStudioModal(
      'ขนาดและแบบอักษร',
      `
        <div class="v20-type-preview">
          <div id="v20-type-example" class="v20-type-example">
            <div>09:00<small>12:00</small></div>
            <div><small>CS301</small><b>การออกแบบอัลกอริทึม</b><small>อาคาร 3 ห้อง 304</small></div>
          </div>
        </div>
        <div class="v20-studio-subhead">ขนาดตัวอักษร <span id="v20-size-val"></span></div>
        <div class="v20-size-grid">${sizeBtns}</div>
        <div class="v20-studio-subhead">แบบอักษร</div>
        <div class="v20-font-choices">${fontBtns}</div>
        <div class="v20-apply-bar">
          <button type="button" id="v20-apply-type-btn" class="v20-primary-btn">ใช้แบบอักษรนี้</button>
        </div>
      `,
    );

    const updatePreview = () => {
      const ex = document.getElementById('v20-type-example');
      const val = document.getElementById('v20-size-val');
      if (ex) {
        ex.style.fontFamily = `"${FONTS[studioDraft.font]}", sans-serif`;
        ex.style.fontSize = `${(fontScaleFor(studioDraft.fontSize) / fontScaleFor(prefs.fontSize)).toFixed(3)}em`;
      }
      if (val) {
        val.textContent = studioDraft.fontSize === 'system' ? 'ตามระบบ' : `${FONT_SIZES[studioDraft.fontSize]} · ${studioDraft.fontSize}%`;
      }
    };
    updatePreview();

    document.querySelectorAll('[data-pick-size]').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic();
        studioDraft.fontSize = btn.dataset.pickSize;
        document.querySelectorAll('[data-pick-size]').forEach((b) =>
          b.setAttribute('aria-pressed', String(b.dataset.pickSize === studioDraft.fontSize)),
        );
        updatePreview();
      });
    });

    document.querySelectorAll('[data-pick-font]').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic();
        studioDraft.font = btn.dataset.pickFont;
        document.querySelectorAll('[data-pick-font]').forEach((b) =>
          b.setAttribute('aria-pressed', String(b.dataset.pickFont === studioDraft.font)),
        );
        updatePreview();
      });
    });

    document.getElementById('v20-apply-type-btn')?.addEventListener('click', () => {
      prefs.font = studioDraft.font;
      prefs.fontSize = studioDraft.fontSize;
      closeStudioModal();
      applyAppearance({ persist: true, hapticFeedback: true });
    });
  }

  // 4. Surface Studio (Standard [default] / Frosted Glass / Liquid Glass + 2 Sliders)
  function openSurfaceStudio() {
    activeStudio = 'surface';
    studioDraft = { surface: prefs.surface, transparency: prefs.transparency, glow: prefs.glow };

    const matBtns = Object.entries(SURFACES)
      .map(([k, label]) => `<button type="button" data-pick-surface="${k}" aria-pressed="${k === studioDraft.surface}">${label}</button>`)
      .join('');

    openStudioModal(
      'พื้นผิว & Liquid Glass',
      `
        <div id="v20-mat-preview" class="v20-material-preview" data-surface="${studioDraft.surface}">
          <div class="v20-material-card">
            <i data-lucide="book-open" class="w-5 h-5"></i>
            <div>
              <b class="text-sm">การออกแบบ UX/UI</b>
              <small>13:00 – 16:00 · อาคารนวัตกรรม 502</small>
            </div>
          </div>
        </div>
        <div class="v20-material-picker">${matBtns}</div>
        <label id="v20-sl-trans-wrap" class="v20-glass-slider" data-no-sheet-drag="1">
          <span>ความโปร่งใส <b id="v20-sl-trans-val">${studioDraft.transparency}%</b></span>
          <input id="v20-sl-trans" type="range" min="10" max="50" value="${studioDraft.transparency}" />
        </label>
        <label id="v20-sl-glow-wrap" class="v20-glass-slider" data-no-sheet-drag="1">
          <span>ความเข้มของแสงพื้นหลัง <b id="v20-sl-glow-val">${studioDraft.glow}%</b></span>
          <input id="v20-sl-glow" type="range" min="0" max="100" value="${studioDraft.glow}" />
        </label>
        <div class="v20-apply-bar">
          <button type="button" id="v20-apply-surface-btn" class="v20-primary-btn">ใช้พื้นผิวนี้</button>
        </div>
      `,
    );

    const updatePreview = () => {
      const box = document.getElementById('v20-mat-preview');
      const isGlass = studioDraft.surface !== 'standard';
      if (box) {
        box.dataset.surface = studioDraft.surface;
        box.style.setProperty('--surface-alpha', `${100 - studioDraft.transparency}%`);
        box.style.setProperty('--glow-level', String(studioDraft.glow / 100));
      }
      const transIn = document.getElementById('v20-sl-trans');
      const glowIn = document.getElementById('v20-sl-glow');
      if (transIn) transIn.disabled = !isGlass;
      if (glowIn) glowIn.disabled = !isGlass;
      document.getElementById('v20-sl-trans-wrap')?.classList.toggle('is-disabled', !isGlass);
      document.getElementById('v20-sl-glow-wrap')?.classList.toggle('is-disabled', !isGlass);
      const tv = document.getElementById('v20-sl-trans-val');
      const gv = document.getElementById('v20-sl-glow-val');
      if (tv) tv.textContent = `${studioDraft.transparency}%`;
      if (gv) gv.textContent = `${studioDraft.glow}%`;
    };
    updatePreview();

    document.querySelectorAll('[data-pick-surface]').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic();
        studioDraft.surface = btn.dataset.pickSurface;
        document.querySelectorAll('[data-pick-surface]').forEach((b) =>
          b.setAttribute('aria-pressed', String(b.dataset.pickSurface === studioDraft.surface)),
        );
        updatePreview();
      });
    });

    document.getElementById('v20-sl-trans')?.addEventListener('input', (e) => {
      studioDraft.transparency = Number(e.target.value);
      updatePreview();
    });
    document.getElementById('v20-sl-glow')?.addEventListener('input', (e) => {
      studioDraft.glow = Number(e.target.value);
      updatePreview();
    });

    document.getElementById('v20-apply-surface-btn')?.addEventListener('click', () => {
      prefs.surface = studioDraft.surface;
      prefs.transparency = studioDraft.transparency;
      prefs.glow = studioDraft.glow;
      closeStudioModal();
      applyAppearance({ persist: true, hapticFeedback: true });
    });
  }

  // 5. Motion Studio (4 Speeds + Animated Pill Demo)
  function openMotionStudio() {
    activeStudio = 'motion';
    studioDraft = { speed: prefs.speed };

    const btns = Object.entries(SPEEDS)
      .map(([k, label]) => `<button type="button" data-pick-speed="${k}" aria-pressed="${k === studioDraft.speed}">${label}</button>`)
      .join('');

    openStudioModal(
      'ภาพเคลื่อนไหว',
      `
        <div id="v20-speed-demo" class="v20-speed-sample" data-speed="${studioDraft.speed}"><i></i></div>
        <div class="v20-size-grid v20-speed-grid">${btns}</div>
        <p class="text-xs mt-3 leading-relaxed" style="color:var(--muted);">
          ความเร็วมีผลกับการเปลี่ยนธีม (Circular Reveal) การสลับหน้า และการตอบสนองของการ์ดคาบเรียน
        </p>
        <div class="v20-apply-bar">
          <button type="button" id="v20-apply-speed-btn" class="v20-primary-btn">บันทึกความเร็ว</button>
        </div>
      `,
    );

    document.querySelectorAll('[data-pick-speed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic();
        studioDraft.speed = btn.dataset.pickSpeed;
        document.querySelectorAll('[data-pick-speed]').forEach((b) =>
          b.setAttribute('aria-pressed', String(b.dataset.pickSpeed === studioDraft.speed)),
        );
        const demo = document.getElementById('v20-speed-demo');
        if (demo) {
          demo.dataset.speed = studioDraft.speed;
          demo.classList.toggle('right');
        }
      });
    });

    document.getElementById('v20-apply-speed-btn')?.addEventListener('click', () => {
      prefs.speed = studioDraft.speed;
      closeStudioModal();
      applyAppearance({ persist: true, hapticFeedback: true });
    });
  }

  // 6. Home Arrange Studio (Reorder + Show/Hide + Auto-Fold)
  function openHomeStudio() {
    activeStudio = 'home';
    studioDraft = {
      homeOrder: [...prefs.homeOrder],
      hidden: [...prefs.hidden],
      fold: prefs.fold,
    };

    openStudioModal(
      'จัดหน้าแรก',
      `
        <p id="v20-arr-hint" class="text-xs mb-2" style="color:var(--muted);">แตะชื่อเพื่อแสดง/ซ่อน หรือใช้ลูกศรเพื่อเรียงลำดับบนหน้าวันนี้</p>
        <div id="v20-arr-list" data-no-sheet-drag="1"></div>
        <button type="button" id="v20-arr-fold" class="v20-toggle-row mt-2" role="switch" aria-checked="${studioDraft.fold}">
          <span><i data-lucide="chevrons-down-up" class="w-4 h-4" style="color:var(--accent);"></i> ย่อรายการเมื่อจบทุกคาบวันนี้</span>
          <span class="v20-toggle-pill"></span>
        </button>
        <button type="button" id="v20-arr-reset" class="w-full py-2.5 text-xs font-semibold accent-text mt-1">คืนค่าเริ่มต้น</button>
        <div class="v20-apply-bar">
          <button type="button" id="v20-apply-home-btn" class="v20-primary-btn">บันทึกหน้าแรก</button>
        </div>
      `,
    );

    const renderRows = () => {
      const list = document.getElementById('v20-arr-list');
      if (!list) return;
      list.innerHTML = studioDraft.homeOrder
        .map((k, i) => {
          const visible = !studioDraft.hidden.includes(k);
          return `
            <div class="v20-arrange-row" data-key="${k}">
              <span class="v20-arr-grip flex items-center justify-center" style="color:var(--muted);touch-action:none;cursor:grab;"><i data-lucide="grip-vertical" class="w-4 h-4"></i></span>
              <button type="button" class="v20-arr-toggle" data-arr-toggle="${k}" role="switch" aria-checked="${visible}">
                <i data-lucide="${visible ? 'square-check' : 'square'}" class="w-4 h-4 shrink-0"></i>
                <span>${HOME_PARTS[k]}</span>
              </button>
              <button type="button" data-arr-up="${k}" aria-label="เลื่อนขึ้น" ${i === 0 ? 'disabled' : ''}>
                <i data-lucide="chevron-up" class="w-4 h-4"></i>
              </button>
              <button type="button" data-arr-down="${k}" aria-label="เลื่อนลง" ${i === studioDraft.homeOrder.length - 1 ? 'disabled' : ''}>
                <i data-lucide="chevron-down" class="w-4 h-4"></i>
              </button>
            </div>
          `;
        })
        .join('');
      C()?.refreshIcons?.();

      list.querySelectorAll('[data-arr-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.arrToggle;
          const isHidden = studioDraft.hidden.includes(id);
          if (!isHidden && studioDraft.hidden.length >= studioDraft.homeOrder.length - 1) {
            const h = document.getElementById('v20-arr-hint');
            if (h) h.textContent = 'ต้องเปิดแสดงอย่างน้อย 1 ส่วนบนหน้าแรกครับ';
            return;
          }
          studioDraft.hidden = isHidden ? studioDraft.hidden.filter((x) => x !== id) : [...studioDraft.hidden, id];
          renderRows();
        });
      });

      list.querySelectorAll('[data-arr-up]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = studioDraft.homeOrder.indexOf(btn.dataset.arrUp);
          if (idx > 0) {
            studioDraft.homeOrder.splice(idx, 1);
            studioDraft.homeOrder.splice(idx - 1, 0, btn.dataset.arrUp);
            renderRows();
          }
        });
      });

      list.querySelectorAll('[data-arr-down]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = studioDraft.homeOrder.indexOf(btn.dataset.arrDown);
          if (idx >= 0 && idx < studioDraft.homeOrder.length - 1) {
            studioDraft.homeOrder.splice(idx, 1);
            studioDraft.homeOrder.splice(idx + 1, 0, btn.dataset.arrDown);
            renderRows();
          }
        });
      });
    };
    renderRows();

    // 1:1 Pointer drag-to-reorder on grip handles (Chrono Lab v0.5.1 parity)
    const listEl = document.getElementById('v20-arr-list');
    let dragState = null;
    if (listEl) {
      listEl.onpointerdown = (e) => {
        const grip = e.target.closest('.v20-arr-grip');
        if (!grip || !e.isPrimary) return;
        const row = grip.closest('.v20-arrange-row');
        if (!row) return;
        dragState = { row, offset: e.clientY - row.getBoundingClientRect().top, id: e.pointerId };
        try { listEl.setPointerCapture(e.pointerId); } catch {}
        row.style.background = 'var(--tint)';
        row.style.position = 'relative';
        row.style.zIndex = '5';
        haptic();
      };
      listEl.onpointermove = (e) => {
        if (!dragState || e.pointerId !== dragState.id) return;
        const { row, offset } = dragState;
        const peers = [...listEl.children].filter((r) => r !== row);
        const before = peers.find((r) => {
          const box = r.getBoundingClientRect();
          return e.clientY < box.top + box.height / 2;
        });
        if (row.nextElementSibling !== (before || null)) listEl.insertBefore(row, before || null);
        row.style.transform = '';
        row.style.transform = `translateY(${e.clientY - offset - row.getBoundingClientRect().top}px)`;
      };
      const finishDrag = (e) => {
        if (!dragState || e.pointerId !== dragState.id) return;
        if (e.type === 'pointerup') {
          studioDraft.homeOrder = [...listEl.children].map((r) => r.dataset.key).filter(Boolean);
        }
        dragState = null;
        renderRows();
      };
      listEl.onpointerup = finishDrag;
      listEl.onpointercancel = finishDrag;
      listEl.onlostpointercapture = finishDrag;
    }

    document.getElementById('v20-arr-fold')?.addEventListener('click', (e) => {
      studioDraft.fold = !studioDraft.fold;
      e.currentTarget.setAttribute('aria-checked', String(studioDraft.fold));
    });

    document.getElementById('v20-arr-reset')?.addEventListener('click', () => {
      studioDraft.homeOrder = [...DEFAULT_PREFS.homeOrder];
      studioDraft.hidden = [];
      studioDraft.fold = true;
      document.getElementById('v20-arr-fold')?.setAttribute('aria-checked', 'true');
      renderRows();
    });

    document.getElementById('v20-apply-home-btn')?.addEventListener('click', () => {
      prefs.homeOrder = [...studioDraft.homeOrder];
      prefs.hidden = [...studioDraft.hidden];
      prefs.fold = studioDraft.fold;
      savePrefs();
      applyHomeArrange();
      renderLabTodayMini();
      renderSettingsSummary();
      closeStudioModal();
      haptic();
    });
  }

  // 7. Walk Buffer Sheet
  function openBufferSheet() {
    activeStudio = 'buffer';
    openStudioModal(
      'เวลาเดินก่อนเข้าเรียน',
      `
        <p class="text-xs mb-3 leading-relaxed" style="color:var(--muted);">
          หักเวลาเดินเปลี่ยนตึกออกจากช่วงว่างระหว่างคาบ ก่อนแนะนำรอบโฟกัสที่พอดีเวลา
        </p>
        <div class="v20-buffer-card">
          <div>
            <div class="text-sm font-bold" style="color:var(--ink);">เผื่อเวลาเดิน</div>
            <div class="text-xs" style="color:var(--muted);">ปรับทีละ 5 นาที (0–30 น.)</div>
          </div>
          <div class="v20-stepper">
            <button type="button" id="v20-buf-dec" class="v20-step-btn" aria-label="ลดเวลาเดิน">−</button>
            <span id="v20-buf-num" class="font-mono-num text-sm font-bold text-center" style="min-width:46px;color:var(--accent);">${prefs.bufferMin} น.</span>
            <button type="button" id="v20-buf-inc" class="v20-step-btn" aria-label="เพิ่มเวลาเดิน">+</button>
          </div>
        </div>
      `,
    );

    const step = (delta) => {
      haptic();
      prefs.bufferMin = clamp(prefs.bufferMin + delta, 0, 30, 10);
      savePrefs();
      const num = document.getElementById('v20-buf-num');
      if (num) num.textContent = `${prefs.bufferMin} น.`;
      renderSettingsSummary();
      renderGapStrip();
      renderLabTodayMini();
    };
    document.getElementById('v20-buf-dec')?.addEventListener('click', () => step(-5));
    document.getElementById('v20-buf-inc')?.addEventListener('click', () => step(5));
  }

  function handleStudioOpen(studioId) {
    haptic();
    switch (studioId) {
      case 'theme':
        openThemeStudio();
        break;
      case 'scene':
        openSceneStudio();
        break;
      case 'type':
        openTypeStudio();
        break;
      case 'surface':
        openSurfaceStudio();
        break;
      case 'motion':
        openMotionStudio();
        break;
      case 'home':
        openHomeStudio();
        break;
      case 'buffer':
        openBufferSheet();
        break;
      case 'widgets':
        openStudioModal('วิดเจ็ตหน้าโฮม', '#v20-dock-widgets');
        break;
      case 'notif':
        openStudioModal('การแจ้งเตือน', '#v20-dock-notif');
        break;
      case 'drive':
        openStudioModal('Google Drive Sync & สำรองข้อมูล', '#v20-dock-drive');
        break;
      case 'data':
        openStudioModal('จัดการข้อมูลและรีเซ็ต', '#v20-dock-data');
        break;
      case 'about':
        openStudioModal('อัปเดตและเกี่ยวกับแอป', '#v20-dock-about');
        break;
      default:
        break;
    }
  }

  /* --------------------------------------------------------------------------
   * EVENT BINDING & OBSERVERS
   * -------------------------------------------------------------------------- */
  function bindEvents() {
    // 3-Segment Light / Dark / System mode buttons with Circular Pixel Reveal!
    document.querySelectorAll('[data-v20-mode]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const nextMode = btn.dataset.v20Mode;
        if (nextMode === prefs.mode) return;
        prefs.mode = nextMode;
        applyAppearance({ persist: true, event: e, hapticFeedback: true });
      });
    });

    // Independent Color Theme Swatch Picker with Circular Pixel Reveal!
    document.getElementById('v20-accent-card')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-v20-accent]');
      if (!btn) return;
      const nextAccent = btn.dataset.v20Accent;
      if (nextAccent !== 'auto' && !ACCENTS[nextAccent]) return;
      if (nextAccent === prefs.accentColor) return;
      prefs.accentColor = nextAccent;
      const rect = btn.getBoundingClientRect();
      const origin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      applyAppearance({ persist: true, origin, hapticFeedback: true });
    });

    // All Studio & Feature Settings triggers
    document.querySelectorAll('[data-v20-studio]').forEach((btn) => {
      btn.addEventListener('click', () => handleStudioOpen(btn.dataset.v20Studio));
    });

    // Top-right Today header '+' & AI sparkle buttons
    document.getElementById('btn-v20-top-add')?.addEventListener('click', () => {
      document.getElementById('fab-add')?.click();
    });
    document.getElementById('btn-v20-top-ai')?.addEventListener('click', () => {
      document.getElementById('btn-ai-schedule')?.click();
    });

    // Return docked v1.8 panel cleanly whenever #modal-v20-studio closes (via X, backdrop, swipe, or Back)
    const studioModal = document.getElementById('modal-v20-studio');
    if (studioModal) {
      new MutationObserver(() => {
        if (!studioModal.classList.contains('open')) {
          setTimeout(() => {
            if (!studioModal.classList.contains('open')) {
              unmountDockIfNeeded();
              renderSettingsSummary();
            }
          }, 220);
        }
      }).observe(studioModal, { attributes: true, attributeFilter: ['class'] });
    }

    window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
      if (prefs.mode === 'system') applyDomTokens(false);
    });
  }

  let heroObs = null;
  let miniObs = null;

  const TAB_ORDER = ['today', 'schedule', 'tasks', 'focus', 'settings'];

  function syncNavIndicator(resetScroll = false) {
    const activePanel = document.querySelector('.view-panel.active');
    const tab = activePanel?.id ? activePanel.id.replace('view-', '') : 'today';
    const idx = Math.max(0, TAB_ORDER.indexOf(tab));
    const navGrid = document.querySelector('.glass-nav .v17-nav-grid');
    if (navGrid) navGrid.style.setProperty('--current-tab', String(idx));
    if (resetScroll) {
      const mainEl = document.querySelector('.app-shell > main');
      if (mainEl) {
        mainEl.scrollTop = 0;
        mainEl.classList.remove('is-scrolled');
      }
    }
  }

  function initObservers() {
    const heroContainer = document.getElementById('hero-card-container');
    if (heroContainer) {
      heroObs = new MutationObserver(() => {
        if (!heroContainer.querySelector('.v20-hero')) renderLabHero();
      });
      heroObs.observe(heroContainer, { childList: true });
    }

    const miniContainer = document.getElementById('today-schedule-mini');
    if (miniContainer) {
      miniObs = new MutationObserver(() => {
        if (!miniContainer.querySelector('[data-v20-mini="1"]')) {
          renderLabTodayMini();
          renderGapStrip();
        }
      });
      miniObs.observe(miniContainer, { childList: true });
    }

    const gridContainer = document.getElementById('weekly-grid-container');
    if (gridContainer) {
      new MutationObserver(() => enhanceWeeklyGrid()).observe(gridContainer, { childList: true });
    }

    const settingsView = document.getElementById('view-settings');
    if (settingsView) {
      new MutationObserver(() => {
        if (settingsView.classList.contains('active')) renderSettingsSummary();
      }).observe(settingsView, { attributes: true, attributeFilter: ['class'] });
    }

    // Track active tab for smooth sliding nav capsule + scroll reset
    document.querySelectorAll('.view-panel').forEach((panel) => {
      new MutationObserver(() => {
        if (panel.classList.contains('active')) syncNavIndicator(true);
      }).observe(panel, { attributes: true, attributeFilter: ['class'] });
    });

    // Track <main> scroll for whisper-soft top clip fade below status bar
    const mainEl = document.querySelector('.app-shell > main');
    if (mainEl) {
      mainEl.addEventListener(
        'scroll',
        () => {
          mainEl.classList.toggle('is-scrolled', mainEl.scrollTop > 4);
        },
        { passive: true },
      );
    }
  }

  function boot() {
    syncInitialNativeInsets();
    loadPrefs();
    bindEvents();
    injectFocusDialTicks();
    applyDomTokens(false);
    initObservers();
    syncNavIndicator(false);
    renderLabHero();
    renderLabTodayMini();
    renderGapStrip();
    enhanceWeeklyGrid();
    renderSettingsSummary();

    // Refresh clock hands, live progress bars, gap strip & now-line every 30s
    setInterval(() => {
      const now = new Date();
      const heroEl = document.querySelector('#hero-card-container .v20-hero');
      if (heroEl && window.Themes?.hands) window.Themes.hands(heroEl, now);
      renderLabTodayMini(now);
      renderGapStrip(now);
      applyWeeklyZoomAndNowLine();
    }, 30000);
  }

  window.ChronoV20 = {
    applyTheme(key, persist = false) {
      prefs.palette = normalizePalette(key);
      applyDomTokens(persist);
      return true;
    },
    applyAccent(key, persist = false) {
      prefs.accentColor = key === 'auto' ? 'auto' : validKey(ACCENTS, key, 'auto');
      applyDomTokens(persist);
      return true;
    },
    getPrefs: () => ({ ...prefs }),
    openStudio: handleStudioOpen,
    refresh: () => {
      const now = new Date();
      renderLabHero(now);
      renderLabTodayMini(now);
      renderGapStrip(now);
      enhanceWeeklyGrid();
      renderSettingsSummary();
    },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 50));
  } else {
    setTimeout(boot, 50);
  }
})();
