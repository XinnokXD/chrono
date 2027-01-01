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

  const WIDGET_STYLES = {
    solid: 'ทึบ (Standard)',
    frosted: 'โปร่งแสง (Frosted)',
    glass: 'กระจกใส (Glass)',
  };

  const HERO_WIDGET_STYLES = {
    card: 'ทึบแบบในแอป',
    frosted: 'โปร่งแสง',
    full: 'โชว์ฉากเต็ม',
  };

  const RAIN_STYLES = {
    seamless: 'เนียนเบา (120Hz)',
    cinematic: 'สมจริง (ละอองน้ำ)',
  };

  const RAIN_INTENSITIES = {
    light: 'เบา',
    medium: 'กลาง',
    heavy: 'หนัก',
  };

  const DEFAULT_PREFS = {
    palette: 'cyan',
    accentColor: 'auto', // 'auto' = follow base theme, or any key in ACCENTS (independent of wallpaper scenes!)
    mode: 'dark',
    scene: 'rainroom',
    rain: false,
    rainStyle: 'cinematic', // 'seamless' (Option A GPU) | 'cinematic' (Option C+A Canvas+GPU)
    rainIntensity: 'medium', // 'light' | 'medium' | 'heavy'
    font: 'plex',
    fontSize: '100',
    surface: 'standard', // Default OFF (Standard solid) as requested
    transparency: 26,
    glow: 60,
    speed: 'normal',
    widgetStyle: 'solid', // 'solid' | 'frosted' | 'glass'
    heroWidgetStyle: 'card', // 'card' | 'frosted' | 'full'
    heroScene: 'app', // 'app' | key in SCENES
    heroRain: 'app', // 'app' | 'on' | 'off'
    heroScheduleScene: 'app', // 'app' | key in SCENES
    heroScheduleRain: 'app', // 'app' | 'on' | 'off'
    homeOrder: ['hero', 'classes', 'summary', 'exams', 'gap', 'tasks'],
    hidden: [],
    fold: true,
    bufferMin: 10,
    weekZoom: 1,
  };

  let prefs = { ...DEFAULT_PREFS };
  let lastWidgetTheme = null;
  let lastHeroSceneKey = '';
  let heroSceneSyncTimer = null;
  let heroSceneSyncInFlight = false;
  let activeWidgetSceneTarget = 'hero';
  let rainControllers = new Map();
  let isPatchingHero = false;
  let isPatchingMini = false;
  let activeTransition = null;
  let transitionSeq = 0;
  let finishedOpenKey = null;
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

  function sanitizePrefs(rawObj, fallbackTheme = null) {
    const src = rawObj && typeof rawObj === 'object' ? rawObj : {};
    const out = { ...DEFAULT_PREFS, ...src };
    if (!src.surface && typeof src.glassLevel === 'number') {
      out.surface = src.glassLevel === 0 ? 'standard' : src.glassLevel === 1 ? 'frosted' : 'liquid';
    }
    out.palette = normalizePalette(src.palette || fallbackTheme || out.palette);
    out.accentColor = out.accentColor === 'auto' ? 'auto' : validKey(ACCENTS, out.accentColor, 'auto');
    if (!['light', 'dark', 'system'].includes(out.mode)) out.mode = 'dark';
    out.scene = validKey(SCENES, out.scene, 'rainroom');
    out.rain = Boolean(out.rain);
    out.rainStyle = validKey(RAIN_STYLES, out.rainStyle, 'cinematic');
    out.rainIntensity = validKey(RAIN_INTENSITIES, out.rainIntensity, 'medium');
    out.font = validKey(FONTS, out.font, 'plex');
    out.fontSize = String(validKey(FONT_SIZES, String(out.fontSize), '100'));
    out.surface = validKey(SURFACES, out.surface, 'standard');
    out.transparency = clamp(out.transparency, 10, 50, 26);
    out.glow = clamp(out.glow, 0, 100, 60);
    out.speed = validKey(SPEEDS, out.speed, 'normal');
    out.widgetStyle = validKey(WIDGET_STYLES, out.widgetStyle, 'solid');
    out.heroWidgetStyle = validKey(HERO_WIDGET_STYLES, out.heroWidgetStyle, 'card');
    out.heroScene = out.heroScene === 'app' ? 'app' : validKey(SCENES, out.heroScene, 'app');
    out.heroRain = ['app', 'on', 'off'].includes(out.heroRain) ? out.heroRain : 'app';
    out.heroScheduleScene = out.heroScheduleScene === 'app' ? 'app' : validKey(SCENES, out.heroScheduleScene, 'app');
    out.heroScheduleRain = ['app', 'on', 'off'].includes(out.heroScheduleRain) ? out.heroScheduleRain : 'app';
    out.fold = out.fold !== false;
    out.bufferMin = clamp(out.bufferMin, 0, 30, 10);
    out.weekZoom = [1, 1.25, 1.5].includes(Number(out.weekZoom)) ? Number(out.weekZoom) : 1;

    const partKeys = Object.keys(HOME_PARTS);
    const savedOrder = Array.isArray(out.homeOrder) ? out.homeOrder : DEFAULT_PREFS.homeOrder;
    out.homeOrder = [...new Set([...savedOrder, ...partKeys])].filter((k) => partKeys.includes(k));
    out.hidden = Array.isArray(out.hidden) ? out.hidden.filter((k) => partKeys.includes(k)) : [];
    if (partKeys.every((k) => out.hidden.includes(k))) out.hidden = [];
    return out;
  }

  function loadPrefs() {
    let parsed = null;
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) parsed = JSON.parse(raw);
    } catch {}
    const coreData = C()?.appState?.data;
    const source = parsed || coreData?.appearance || {};
    prefs = sanitizePrefs(source, coreData?.theme || null);
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {}
    const core = C();
    if (core?.appState?.data) {
      core.appState.data.theme = prefs.palette;
      core.appState.data.appearance = { ...prefs };
    }
  }

  function restorePrefs(incomingAppearance, fallbackTheme = null) {
    if (incomingAppearance && typeof incomingAppearance === 'object') {
      prefs = sanitizePrefs(incomingAppearance, fallbackTheme);
    } else if (fallbackTheme) {
      prefs = sanitizePrefs({ ...DEFAULT_PREFS, palette: fallbackTheme }, fallbackTheme);
    }
    savePrefs();
    applyDomTokens(false);
    renderLabTodayMini();
    renderGapStrip();
    applyWeeklyZoomAndNowLine();
    return { ...prefs };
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
  function namespaceSvgIds(svg, prefix) {
    if (!prefix || !svg) return svg;
    return svg
      .replace(/\bid="([^"]+)"/g, `id="${prefix}-$1"`)
      .replace(/url\(#([^)]+)\)/g, `url(#${prefix}-$1)`)
      .replace(/href="#([^"]+)"/g, `href="#${prefix}-$1"`);
  }

  function buildSceneSvg(sceneId, rain, prefix = '') {
    if (typeof window.campus !== 'function') return '';
    return namespaceSvgIds(window.campus(sceneId || 'rainroom', Boolean(rain)), prefix);
  }

  function buildSceneStageHtml(sceneId, rain, prefix = '') {
    const id = sceneId || 'rainroom';
    if (typeof window.campusLayers === 'function') {
      const layers = window.campusLayers(id);
      const bg = namespaceSvgIds(layers.bg, prefix ? `${prefix}b` : 'hb');
      const fg = namespaceSvgIds(layers.fg, prefix ? `${prefix}f` : 'hf');
      return `<div class="v20-scene-stage" data-stage-scene="${id}">${bg}${fg}</div>`;
    }
    return `<div class="v20-scene-stage" data-stage-scene="${id}">${buildSceneSvg(id, rain, prefix)}</div>`;
  }

  /* --------------------------------------------------------------------------
   * HYBRID RAIN ENGINE (Option A: Seamless GPU Tile + Option C: Canvas 2D)
   * - Mounted INSIDE .v20-scene-stage between .campus.is-bg (0) and .campus.is-fg (2)
   *   so walls, window frames, awnings, lamps, desks, cat, books & left veil occlude rain 100%
   * - Uses exact preserveAspectRatio="xMaxYMax slice" SVG(420x210)->px mapping at any card height
   * - Option B physics: zero ripples indoors & on hills/bushes; ripples ONLY on real visible water (city/coast)
   * - Smart battery guard: pauses when hidden, off-tab, reduced-motion, or behind modals
   * -------------------------------------------------------------------------- */
  const SCENE_RAIN_BOUNDS = {
    rainroom: { x0: 178, y0: 0, x1: 420, y1: 149 },
    library: { x0: 278, y0: 20, x1: 378, y1: 158 },
    desk: { x0: 253, y0: 0, x1: 420, y1: 146 },
    cafe: { x0: 185, y0: 24, x1: 420, y1: 139 },
  };

  const INDOOR_GLASS_BOUNDS = {
    rainroom: { x0: 234, y0: 8, x1: 404, y1: 140 },
    library: { x0: 285, y0: 32, x1: 371, y1: 142 },
    desk: { x0: 259, y0: 8, x1: 414, y1: 130 },
    cafe: { x0: 248, y0: 34, x1: 412, y1: 120 },
  };

  // Option B: Ripples strictly on visibly exposed water surfaces (never indoors, never on hills/bushes/text)
  const WATER_RIPPLE_ZONES = {
    city: { x0: 236, y0: 174, x1: 414, y1: 206, maxRx: 4.1, flat: 0.23 },
    coast: { x0: 318, y0: 148, x1: 415, y1: 165, maxRx: 2.9, flat: 0.21 },
  };

  function getSvgMetrics(w, h) {
    const scale = Math.max(w / 420, h / 210);
    return {
      scale,
      ox: w - 420 * scale,
      oy: h - 210 * scale,
    };
  }

  function svgRectToPx(rect, w, h) {
    const { scale, ox, oy } = getSvgMetrics(w, h);
    const left = Math.max(0, Math.min(w, ox + rect.x0 * scale));
    const top = Math.max(0, Math.min(h, oy + rect.y0 * scale));
    const right = Math.max(left, Math.min(w, ox + rect.x1 * scale));
    const bottom = Math.max(top, Math.min(h, oy + rect.y1 * scale));
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  }

  function makeRainTileUri(seed, count, len, strokeW, alphaMin, alphaMax) {
    const W = 96;
    const H = 320;
    const dx = -0.3 * len;
    let lines = '';
    for (let i = 0; i < count; i++) {
      const rx = ((i * 53 + seed * 37) % W);
      const ry = ((i * 97 + seed * 71) % H);
      const op = (alphaMin + ((i * 29 + seed * 11) % 100) / 100 * (alphaMax - alphaMin)).toFixed(2);
      // Tile across all 9 neighbor offsets only when needed so wrap is 100% seamless
      for (const ox of [-W, 0, W]) {
        for (const oy of [-H, 0, H]) {
          const x1 = rx + ox;
          const y1 = ry + oy;
          const x2 = x1 + dx;
          const y2 = y1 + len;
          if (x2 >= -2 && x1 <= W + 2 && y2 >= -2 && y1 <= H + 2) {
            lines += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke-opacity="${op}"/>`;
          }
        }
      }
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><g stroke="#eaf8ff" stroke-width="${strokeW}" stroke-linecap="round">${lines}</g></svg>`;
    return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
  }

  let cachedRainTiles = null;
  function getRainTiles() {
    if (cachedRainTiles) return cachedRainTiles;
    cachedRainTiles = {
      far: makeRainTileUri(1, 14, 10, 0.9, 0.16, 0.32),
      mid: makeRainTileUri(2, 13, 15, 1.15, 0.26, 0.48),
      near: makeRainTileUri(3, 9, 21, 1.4, 0.34, 0.62),
    };
    return cachedRainTiles;
  }

  function unmountRainLayer(hostEl, slotKey = 'hero') {
    const prev = rainControllers.get(slotKey);
    if (prev) {
      prev.stop();
      rainControllers.delete(slotKey);
    }
    if (hostEl) {
      hostEl.querySelectorAll('.v20-rain-fx').forEach((n) => n.remove());
      hostEl.removeAttribute('data-rain-fx');
      hostEl.removeAttribute('data-rain-style');
    }
  }

  function mountRainLayer(hostEl, options = {}) {
    const slotKey = options.slotKey || 'hero';
    const sceneId = options.sceneId || prefs.scene;
    const enabled = Boolean(options.enabled);
    const rainStyle = validKey(RAIN_STYLES, options.rainStyle || prefs.rainStyle, 'cinematic');
    const intensity = validKey(RAIN_INTENSITIES, options.intensity || prefs.rainIntensity, 'medium');
    const isPreview = Boolean(options.isPreview);

    unmountRainLayer(hostEl, slotKey);
    if (!hostEl || !enabled) return;

    const stageEl = hostEl.querySelector('.v20-scene-stage') || hostEl;
    const fgSvg = stageEl.querySelector('.campus.is-fg');

    const tiles = getRainTiles();
    const fx = document.createElement('div');
    fx.className = 'v20-rain-fx';
    fx.dataset.rainStyle = rainStyle;
    fx.dataset.rainIntensity = intensity;
    fx.dataset.rainScene = sceneId;
    if (isPreview) fx.dataset.rainPreview = '1';

    // Seamless GPU parallax backdrop layers (Option A)
    const farEl = document.createElement('div');
    farEl.className = 'v20-rain-tile is-far';
    farEl.style.backgroundImage = tiles.far;
    fx.appendChild(farEl);

    if (rainStyle === 'seamless') {
      const midEl = document.createElement('div');
      midEl.className = 'v20-rain-tile is-mid';
      midEl.style.backgroundImage = tiles.mid;
      fx.appendChild(midEl);

      if (intensity !== 'light') {
        const nearEl = document.createElement('div');
        nearEl.className = 'v20-rain-tile is-near';
        nearEl.style.backgroundImage = tiles.near;
        fx.appendChild(nearEl);
      }
    }

    hostEl.dataset.rainFx = 'on';
    hostEl.dataset.rainStyle = rainStyle;
    if (fgSvg && fgSvg.parentElement === stageEl) {
      stageEl.insertBefore(fx, fgSvg);
    } else {
      stageEl.appendChild(fx);
    }

    const svgClipSpec = SCENE_RAIN_BOUNDS[sceneId] || null;
    const glassSpec = INDOOR_GLASS_BOUNDS[sceneId] || null;
    const waterSpec = WATER_RIPPLE_ZONES[sceneId] || null;

    let width = 360;
    let height = 192;
    let rainBoundsPx = { left: 0, top: 0, right: width, bottom: height, width, height };
    let glassBoundsPx = null;
    let waterBoundsPx = null;

    const applyStageClip = () => {
      const rect = stageEl.getBoundingClientRect();
      width = Math.max(120, Math.round(rect.width || 360));
      height = Math.max(80, Math.round(rect.height || 192));
      if (svgClipSpec) {
        rainBoundsPx = svgRectToPx(svgClipSpec, width, height);
        const clipVal = `inset(${rainBoundsPx.top.toFixed(1)}px ${(width - rainBoundsPx.right).toFixed(1)}px ${(height - rainBoundsPx.bottom).toFixed(1)}px ${rainBoundsPx.left.toFixed(1)}px)`;
        fx.style.clipPath = clipVal;
        fx.style.webkitClipPath = clipVal;
      } else {
        rainBoundsPx = { left: 0, top: 0, right: width, bottom: height, width, height };
        fx.style.clipPath = '';
        fx.style.webkitClipPath = '';
      }
      glassBoundsPx = glassSpec ? svgRectToPx(glassSpec, width, height) : null;
      waterBoundsPx = waterSpec ? svgRectToPx(waterSpec, width, height) : null;
    };

    applyStageClip();

    let ro = null;
    if (rainStyle !== 'cinematic') {
      if (svgClipSpec && typeof ResizeObserver === 'function') {
        ro = new ResizeObserver(() => applyStageClip());
        ro.observe(stageEl);
        rainControllers.set(slotKey, {
          stop: () => {
            ro?.disconnect();
            ro = null;
          },
        });
      }
      return;
    }

    // Cinematic Canvas 2D foreground layer (Option C built atop Option A's far seamless plane)
    const canvas = document.createElement('canvas');
    canvas.className = 'v20-rain-canvas';
    fx.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let stopped = false;
    let lastTs = 0;
    let dpr = Math.min(2, window.devicePixelRatio || 1);

    const densityMap = {
      light: { drops: 22, beads: 5 },
      medium: { drops: 36, beads: 8 },
      heavy: { drops: 58, beads: 11 },
    };
    const cfg = densityMap[intensity] || densityMap.medium;
    const slope = -0.28;

    const drops = [];
    const ripples = [];
    const beads = [];

    const resize = () => {
      applyStageClip();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = Math.round(width * dpr);
      const ch = Math.round(height * dpr);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const spawnDrop = (randomY = false) => {
      const z = Math.random(); // 0 = distant, 1 = near
      const speedMult = intensity === 'heavy' ? 1.25 : intensity === 'light' ? 0.85 : 1.0;
      const vy = (235 + z * 235) * speedMult;
      const len = 10 + z * 19;
      const minX = rainBoundsPx.left;
      const spanX = Math.max(40, rainBoundsPx.width) + 56;
      const startY = rainBoundsPx.top - len - Math.random() * 44;
      const endY = rainBoundsPx.bottom + len;
      const willRipple = Boolean(waterBoundsPx && z > 0.35 && Math.random() < 0.55);
      const targetWaterY =
        willRipple && waterBoundsPx
          ? waterBoundsPx.top + Math.random() * Math.max(2, waterBoundsPx.height)
          : endY;
      return {
        x: minX + Math.random() * spanX,
        y: randomY ? rainBoundsPx.top + Math.random() * Math.max(20, rainBoundsPx.height) : startY,
        vy,
        len,
        z,
        alpha: 0.2 + z * 0.42,
        w: 0.8 + z * 0.78,
        targetWaterY,
        rippled: false,
      };
    };

    const spawnBead = (randomY = true) => {
      const box = glassBoundsPx || rainBoundsPx;
      const padX = Math.min(8, box.width * 0.08);
      const x = box.left + padX + Math.random() * Math.max(10, box.width - padX * 2);
      const y = randomY
        ? box.top + Math.random() * Math.max(12, box.height - 8)
        : box.top + 3 + Math.random() * 10;
      return {
        x,
        y,
        r: 0.65 + Math.random() * 0.85,
        speed: 3.5 + Math.random() * 9.5,
        pause: 0.3 + Math.random() * 2.4,
        alpha: 0.12 + Math.random() * 0.14,
        trail: 0,
      };
    };

    resize();
    for (let i = 0; i < cfg.drops; i++) drops.push(spawnDrop(true));
    if (glassBoundsPx) {
      for (let i = 0; i < cfg.beads; i++) beads.push(spawnBead(true));
    }

    if (typeof ResizeObserver === 'function') {
      ro = new ResizeObserver(() => {
        if (!stopped) resize();
      });
      ro.observe(stageEl);
    }

    const shouldPause = () => {
      if (stopped || !canvas.isConnected) return true;
      if (document.hidden) return true;
      if (document.documentElement.dataset.motion === 'off') return true;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
      if (!isPreview) {
        if (document.documentElement.classList.contains('v20-modal-open')) return true;
        const activeTab = document.querySelector('.view-panel.active')?.id;
        if (slotKey === 'skin-preview') {
          if (activeTab && activeTab !== 'view-settings') return true;
        } else if (activeTab && activeTab !== 'view-today') {
          return true;
        }
      }
      return false;
    };

    const isDarkRainSurface = () => {
      if (hostEl.dataset.theme) {
        return hostEl.dataset.theme === 'dark' || hostEl.dataset.sky === 'night';
      }
      const root = document.documentElement;
      return root.dataset.mode !== 'light' || root.dataset.sky === 'night';
    };

    const drawStaticFrame = () => {
      ctx.clearRect(0, 0, width, height);
      const baseRgb = isDarkRainSurface() ? '234,248,255' : '96,134,172';
      ctx.lineCap = 'round';
      for (const d of drops) {
        const dx = d.len * slope;
        const grad = ctx.createLinearGradient(d.x - dx, d.y - d.len, d.x, d.y);
        grad.addColorStop(0, `rgba(${baseRgb},0)`);
        grad.addColorStop(1, `rgba(${baseRgb},${d.alpha.toFixed(2)})`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = d.w;
        ctx.beginPath();
        ctx.moveTo(d.x - dx, d.y - d.len);
        ctx.lineTo(d.x, d.y);
        ctx.stroke();
      }
    };

    const step = (ts) => {
      if (stopped) return;
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      if (shouldPause()) {
        lastTs = 0;
        rafId = requestAnimationFrame(step);
        return;
      }

      if (
        stageEl.clientWidth > 0 &&
        (Math.abs(stageEl.clientWidth - width) > 1 || Math.abs(stageEl.clientHeight - height) > 1)
      ) {
        resize();
      }

      const baseRgb = isDarkRainSurface() ? '234,248,255' : '96,134,172';
      ctx.clearRect(0, 0, width, height);

      // 1. Delicate sliding glass condensation teardrops (indoor window panes only, occluded by fg SVG)
      if (glassBoundsPx && beads.length) {
        for (const b of beads) {
          if (b.pause > 0) {
            b.pause -= dt;
            b.trail = Math.max(0, b.trail - dt * 10);
          } else {
            b.y += b.speed * dt;
            b.trail = Math.min(7, b.trail + dt * 14);
            if (Math.random() < dt * 0.45) b.pause = 0.5 + Math.random() * 1.6;
          }
          if (b.y > glassBoundsPx.bottom - 3 || b.x < glassBoundsPx.left || b.x > glassBoundsPx.right) {
            Object.assign(b, spawnBead(false));
          }
          // Hairline damp streak behind sliding droplet
          if (b.trail > 0.8) {
            const tg = ctx.createLinearGradient(b.x, b.y - b.trail, b.x, b.y);
            tg.addColorStop(0, `rgba(${baseRgb},0)`);
            tg.addColorStop(1, `rgba(${baseRgb},${(b.alpha * 0.42).toFixed(2)})`);
            ctx.strokeStyle = tg;
            ctx.lineWidth = Math.max(0.55, b.r * 0.72);
            ctx.beginPath();
            ctx.moveTo(b.x, b.y - b.trail);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
          // Translucent vertical teardrop bead
          ctx.fillStyle = `rgba(${baseRgb},${b.alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(b.x, b.y, b.r, b.r * 1.38, 0, 0, Math.PI * 2);
          ctx.fill();
          // Tiny glass specular glint
          ctx.fillStyle = `rgba(255,255,255,${Math.min(0.42, b.alpha * 1.35).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(b.x - b.r * 0.25, b.y - b.r * 0.35, Math.max(0.35, b.r * 0.32), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. Tapered parallax raindrops
      ctx.lineCap = 'round';
      const maxDropY = rainBoundsPx.bottom + 12;
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        d.y += d.vy * dt;
        d.x += d.vy * slope * dt;

        const dx = d.len * slope;
        const grad = ctx.createLinearGradient(d.x - dx, d.y - d.len, d.x, d.y);
        grad.addColorStop(0, `rgba(${baseRgb},0)`);
        grad.addColorStop(0.65, `rgba(${baseRgb},${(d.alpha * 0.55).toFixed(2)})`);
        grad.addColorStop(1, `rgba(${baseRgb},${d.alpha.toFixed(2)})`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = d.w;
        ctx.beginPath();
        ctx.moveTo(d.x - dx, d.y - d.len);
        ctx.lineTo(d.x, d.y);
        ctx.stroke();

        // Option B: Water-surface ripples strictly inside visible water band (city & coast only)
        if (
          waterBoundsPx &&
          waterSpec &&
          !d.rippled &&
          d.y >= d.targetWaterY &&
          d.x >= waterBoundsPx.left &&
          d.x <= waterBoundsPx.right &&
          d.y >= waterBoundsPx.top &&
          d.y <= waterBoundsPx.bottom
        ) {
          d.rippled = true;
          if (ripples.length < 14) {
            ripples.push({
              x: d.x,
              y: d.targetWaterY,
              life: 0,
              maxLife: 0.28 + Math.random() * 0.16,
              r: 1.2 + d.z * (waterSpec.maxRx - 1.2),
              flat: waterSpec.flat,
              alpha: 0.16 + d.z * 0.15,
            });
          }
          drops[i] = spawnDrop(false);
          continue;
        }

        if (d.y >= maxDropY) {
          drops[i] = spawnDrop(false);
        }
      }

      // 3. Soft perspective water-surface ripples (city bay / coast sea only)
      if (ripples.length) {
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.life += dt;
          if (rp.life >= rp.maxLife) {
            ripples.splice(i, 1);
            continue;
          }
          const p = rp.life / rp.maxLife;
          const a = (1 - p) * rp.alpha;
          ctx.strokeStyle = `rgba(${baseRgb},${a.toFixed(2)})`;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          const rx = rp.r * (0.4 + p * 1.35);
          const ry = Math.max(0.55, rx * rp.flat);
          ctx.ellipse(rp.x, rp.y, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(step);
    };

    const reduced =
      document.documentElement.dataset.motion === 'off' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      drawStaticFrame();
    } else {
      rafId = requestAnimationFrame(step);
    }

    rainControllers.set(slotKey, {
      stop: () => {
        stopped = true;
        if (rafId) cancelAnimationFrame(rafId);
        ro?.disconnect();
        ro = null;
      },
    });
  }

  function resolveWidgetScene(slot) {
    const isSched = slot === 'hero_schedule';
    const scPref = isSched ? prefs.heroScheduleScene : prefs.heroScene;
    const rnPref = isSched ? prefs.heroScheduleRain : prefs.heroRain;
    const sceneId = scPref && scPref !== 'app' && SCENES[scPref] ? scPref : prefs.scene;
    const rainOn = rnPref === 'on' ? true : rnPref === 'off' ? false : Boolean(prefs.rain);
    return { sceneId, rainOn };
  }

  function serializeCampusSvgForCanvas(liveSvg, hostEl, outW = 960, outH = 480) {
    if (!liveSvg) return '';
    const clone = liveSvg.cloneNode(true);
    const hostStyle = getComputedStyle(hostEl || document.documentElement);
    const svgStyle = getComputedStyle(liveSvg);
    const varNames = ['sky1', 'sky2', 'sky3', 'veil', 'window', 'birds', 'cloud', 'city-glow', 'night'];
    const vars = {};
    for (const name of varNames) {
      vars[name] = (svgStyle.getPropertyValue(`--${name}`) || hostStyle.getPropertyValue(`--${name}`) || '').trim();
    }
    if (!vars['city-glow']) vars['city-glow'] = '#ffbf85';

    // Copy computed CSS visual states (filters, display, opacity, clip-path, window overrides)
    const selectors = [
      '.moon', '.sun', '.grounds', '.city-view', '.room-view', '.coast-view',
      '.spring-view', '.rain-view', '.cafe-view', '.tower', '.birds', '.blossoms',
      '.petals', '.clouds', '.showers', '.long-shadow', '.tower > path[stroke]',
      "[fill='var(--window)']",
    ];
    for (const sel of selectors) {
      const origNodes = liveSvg.querySelectorAll(sel);
      const cloneNodes = clone.querySelectorAll(sel);
      origNodes.forEach((orig, idx) => {
        const target = cloneNodes[idx];
        if (!target) return;
        const cs = getComputedStyle(orig);
        const parts = [];
        if (cs.display === 'none') parts.push('display:none');
        if (cs.opacity && cs.opacity !== '1') parts.push(`opacity:${cs.opacity}`);
        if (cs.filter && cs.filter !== 'none') parts.push(`filter:${cs.filter}`);
        if (cs.clipPath && cs.clipPath !== 'none') parts.push(`clip-path:${cs.clipPath}`);
        if (sel.includes('tower') || sel.includes('--window')) {
          if (cs.fill && cs.fill !== 'none' && !cs.fill.includes('url(')) parts.push(`fill:${cs.fill}`);
          if (cs.stroke && cs.stroke !== 'none') parts.push(`stroke:${cs.stroke}`);
          if (cs.strokeWidth) parts.push(`stroke-width:${cs.strokeWidth}`);
        }
        if (parts.length) {
          const prev = target.getAttribute('style') || '';
          target.setAttribute('style', `${prev}${prev ? ';' : ''}${parts.join(';')}`);
        }
      });
    }

    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(outW));
    clone.setAttribute('height', String(outH));
    clone.setAttribute('viewBox', '0 0 420 210');
    clone.setAttribute('preserveAspectRatio', 'xMaxYMax slice');

    let xml = new XMLSerializer().serializeToString(clone);
    xml = xml.replace(/var\(--([a-zA-Z0-9-]+)(?:,\s*([^)]+))?\)/g, (_, key, fallback) => {
      const val = vars[key] || (fallback ? fallback.trim() : '');
      return val || '#000000';
    });
    return { xml, veil: vars.veil || lastWidgetTheme?.veil || '#101b40', sky1: vars.sky1, sky2: vars.sky2 };
  }

  async function renderHeroSceneCanvas(sceneId, width = 420, height = 210, options = {}) {
    if (typeof window.campus !== 'function') return null;
    const w = Math.max(120, Math.min(760, Math.round(width || 420)));
    const h = Math.max(80, Math.min(480, Math.round(height || 210)));
    const bgOnly = Boolean(options.bgOnly);
    const applyHeroMask = Boolean(options.applyHeroMask);
    const now = options.now || new Date();

    const host = document.createElement('div');
    host.style.cssText = `position:fixed;left:-9999px;top:-9999px;width:${w}px;height:${h}px;pointer-events:none;visibility:hidden;contain:strict;`;
    if (window.Themes?.palette) {
      const pal = window.Themes.palette(prefs.palette, now, prefs.mode, isSystemDark(), Boolean(prefs.rain));
      host.dataset.rain = prefs.rain ? 'on' : 'off';
      host.dataset.sky = pal.stage;
      host.dataset.palette = prefs.palette;
      host.dataset.theme = pal.dark ? 'dark' : 'light';
      for (const [k, val] of Object.entries(pal.v)) {
        host.style.setProperty(`--${k}`, val);
      }
    }
    if (bgOnly && typeof window.campusLayers === 'function') {
      const layers = window.campusLayers(sceneId || prefs.scene);
      host.innerHTML = namespaceSvgIds(layers.bg, `hcap_${sceneId || 's'}`);
    } else {
      host.innerHTML = buildSceneSvg(sceneId || prefs.scene, false, `hcap_${sceneId || 's'}`);
    }
    const svg = host.querySelector('svg.campus');
    if (!svg) return null;
    svg.dataset.campus = prefs.palette;
    svg.style.width = `${w}px`;
    svg.style.height = `${h}px`;
    document.body.appendChild(host);
    try {
      window.Themes?.hands?.(host, now);
      const serialized = serializeCampusSvgForCanvas(svg, host, w, h);
      if (!serialized || !serialized.xml) return null;
      return await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) return resolve(null);

            ctx.fillStyle = serialized.veil || '#101b40';
            ctx.fillRect(0, 0, w, h);

            if (applyHeroMask) {
              // Draw SVG to offscreen layer and apply exact Hero horizontal mask (40% -> 74%)
              const tmp = document.createElement('canvas');
              tmp.width = w;
              tmp.height = h;
              const tctx = tmp.getContext('2d');
              if (tctx) {
                tctx.drawImage(img, 0, 0, w, h);
                tctx.globalCompositeOperation = 'destination-in';
                const mask = tctx.createLinearGradient(0, 0, w, 0);
                mask.addColorStop(0, 'rgba(0,0,0,0.06)');
                mask.addColorStop(0.38, 'rgba(0,0,0,0.12)');
                mask.addColorStop(0.58, 'rgba(0,0,0,0.52)');
                mask.addColorStop(0.75, 'rgba(0,0,0,1)');
                mask.addColorStop(1, 'rgba(0,0,0,1)');
                tctx.fillStyle = mask;
                tctx.fillRect(0, 0, w, h);
                ctx.drawImage(tmp, 0, 0);
              } else {
                ctx.drawImage(img, 0, 0, w, h);
              }
            } else {
              ctx.drawImage(img, 0, 0, w, h);
            }
            resolve(canvas);
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized.xml)}`;
      });
    } finally {
      host.remove();
    }
  }

  async function renderSceneToPngDataUrl(sceneId, rainOn, now = new Date()) {
    if (typeof window.campus !== 'function') return '';
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:960px;height:480px;pointer-events:none;visibility:hidden;contain:strict;';
    let pal = null;
    if (window.Themes?.palette) {
      pal = window.Themes.palette(prefs.palette, now, prefs.mode, isSystemDark(), Boolean(rainOn));
      host.dataset.rain = rainOn ? 'on' : 'off';
      host.dataset.sky = pal.stage;
      host.dataset.palette = prefs.palette;
      host.dataset.theme = pal.dark ? 'dark' : 'light';
      for (const [k, val] of Object.entries(pal.v)) {
        host.style.setProperty(`--${k}`, val);
      }
    }
    host.innerHTML = buildSceneSvg(sceneId, rainOn, `wsnap_${sceneId}`);
    const svg = host.querySelector('svg.campus');
    if (!svg) return '';
    svg.dataset.campus = prefs.palette;
    svg.style.width = '960px';
    svg.style.height = '480px';
    document.body.appendChild(host);
    try {
      window.Themes?.hands?.(host, now);
      const serialized = serializeCampusSvgForCanvas(svg, host);
      if (!serialized || !serialized.xml) return '';
      return await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = 960;
            canvas.height = 480;
            const ctx = canvas.getContext('2d');
            if (!ctx) return resolve('');
            ctx.fillStyle = serialized.veil || '#101b40';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/png'));
          } catch {
            resolve('');
          }
        };
        img.onerror = () => resolve('');
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized.xml)}`;
      });
    } finally {
      host.remove();
    }
  }

  function scheduleHeroSceneSync(force = false) {
    if (heroSceneSyncTimer) clearTimeout(heroSceneSyncTimer);
    heroSceneSyncTimer = setTimeout(() => {
      heroSceneSyncTimer = null;
      captureAndSyncHeroScene(force);
    }, force ? 60 : 280);
  }

  async function captureAndSyncHeroScene(force = false) {
    const plugin = window.Capacitor?.Plugins?.ChronoWidget;
    if (!plugin || typeof plugin.saveHeroSceneImage !== 'function') return false;
    if (heroSceneSyncInFlight) return false;
    const now = new Date();
    const stage = document.documentElement.dataset.sky || 'night';
    const heroCfg = resolveWidgetScene('hero');
    const schedCfg = resolveWidgetScene('hero_schedule');
    const sameScene = heroCfg.sceneId === schedCfg.sceneId && heroCfg.rainOn === schedCfg.rainOn;
    const key = [
      prefs.palette,
      prefs.mode,
      stage,
      lastWidgetTheme?.dark ? '1' : '0',
      `${heroCfg.sceneId}:${heroCfg.rainOn ? 1 : 0}`,
      `${schedCfg.sceneId}:${schedCfg.rainOn ? 1 : 0}`,
    ].join('|');
    if (!force && key === lastHeroSceneKey) return false;

    heroSceneSyncInFlight = true;
    try {
      if (sameScene) {
        const dataUrl = await renderSceneToPngDataUrl(heroCfg.sceneId, heroCfg.rainOn, now);
        if (!dataUrl || !dataUrl.startsWith('data:image/png;base64,')) return false;
        await plugin.saveHeroSceneImage({ dataUrl, slot: 'both', sceneKey: key });
      } else {
        const [heroUrl, schedUrl] = await Promise.all([
          renderSceneToPngDataUrl(heroCfg.sceneId, heroCfg.rainOn, now),
          renderSceneToPngDataUrl(schedCfg.sceneId, schedCfg.rainOn, now),
        ]);
        if (heroUrl && heroUrl.startsWith('data:image/png;base64,')) {
          await plugin.saveHeroSceneImage({ dataUrl: heroUrl, slot: 'hero', sceneKey: key });
        }
        if (schedUrl && schedUrl.startsWith('data:image/png;base64,')) {
          await plugin.saveHeroSceneImage({ dataUrl: schedUrl, slot: 'hero_schedule', sceneKey: key });
        }
      }
      lastHeroSceneKey = key;
      return true;
    } catch {
      return false;
    } finally {
      heroSceneSyncInFlight = false;
    }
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

    // Store resolved palette for native Android Home Screen Widgets (v2.0 Parity + Scene Hero)
    const rootCss = getComputedStyle(root);
    const resolvedVeil = v.veil || rootCss.getPropertyValue('--veil').trim() || (dark ? '#101b40' : '#ffebce');
    const resolvedSkyInk = v.skyink || rootCss.getPropertyValue('--skyink').trim() || (dark ? '#ffffff' : v.ink);
    const resolvedSkyAccent = (customAccent && !dark && p?.stage !== 'night')
      ? v.accent
      : (v.skyaccent || rootCss.getPropertyValue('--skyaccent').trim() || (dark ? '#f0f5ff' : v.accent));
    const resolvedStatusBg = v['status-bg'] || rootCss.getPropertyValue('--status-bg').trim() || (dark ? '#090d2966' : '#ffffffcf');
    const resolvedFlag = customAccent
      ? (dark ? v.accent : v.button)
      : (v.flag || rootCss.getPropertyValue('--flag').trim() || (dark ? '#8df7de' : v.button));

    lastWidgetTheme = {
      bg: v.bg,
      paper: v.paper,
      ink: v.ink,
      muted: v.muted,
      accent: v.accent,
      button: v.button,
      dark: Boolean(dark),
      palette: prefs.palette,
      accentColor: prefs.accentColor,
      widgetStyle: prefs.widgetStyle || 'solid',
      heroWidgetStyle: prefs.heroWidgetStyle || 'card',
      veil: resolvedVeil,
      skyink: resolvedSkyInk,
      skyaccent: resolvedSkyAccent,
      statusBg: resolvedStatusBg,
      flag: resolvedFlag,
      scene: prefs.scene || 'rainroom',
      rain: Boolean(prefs.rain),
    };

    // Meta theme color + Native Edge-to-Edge icons & launch background (0ms cold-start flash!)
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', v.bg);
    try {
      localStorage.setItem('chrono_launch_bg', JSON.stringify({ bg: v.bg, dark: Boolean(dark) }));
      const pp = document.getElementById('v20-prepaint-order');
      if (pp) pp.remove();
    } catch {}
    try {
      window.ChronoDevice?.saveLaunchTheme?.(v.bg, Boolean(dark));
    } catch {}
    syncSystemIcons(dark);

    if (persist) {
      savePrefs();
      const core = C();
      if (core?.appState?.data) {
        core.appState.data.theme = prefs.palette;
        core.saveState(false);
      }
      core?.syncAndroidWidget?.(false);
    }

    applyHomeArrange();
    renderSettingsSummary(p?.name);
    renderLabHero(now);
    renderWidgetPreview();
    scheduleHeroSceneSync(Boolean(persist));
    window.ChronoGlassExp?.refreshBackdrop?.();
  }

  /**
   * Silky GPU Circular Pixel Reveal via View Transitions API
   * Speed follows Motion Studio (`slow` 1080ms, `normal` 820ms, `fast` 420ms, `off` instant)
   */
  function applyAppearance(opts = {}) {
    const { persist = false, event = null, origin = null, hapticFeedback = false } = opts;
    if (hapticFeedback) haptic();

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const durationMap = { slow: 1080, normal: 820, fast: 420, off: 0 };
    const dur = durationMap[prefs.speed] ?? 820;
    const canVT = typeof document.startViewTransition === 'function' && dur > 0 && !reduced && (event || origin);

    if (!canVT) {
      applyDomTokens(persist);
      return;
    }

    const x = origin?.x ?? (typeof event?.clientX === 'number' && event.clientX > 0 ? event.clientX : window.innerWidth / 2);
    const y = origin?.y ?? (typeof event?.clientY === 'number' && event.clientY > 0 ? event.clientY : window.innerHeight * 0.25);
    const maxR = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) + 12;

    const seq = ++transitionSeq;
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
        if (seq !== transitionSeq) return;
        document.documentElement.animate(
          {
            clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${Math.ceil(maxR)}px at ${x}px ${y}px)`],
          },
          {
            duration: dur,
            easing: 'cubic-bezier(0.42, 0, 0.2, 1)',
            pseudoElement: '::view-transition-new(root)',
          },
        );
      })
      .catch(() => {});

    vt.finished.finally(() => {
      if (seq === transitionSeq) {
        root.classList.remove('v20-switching');
        if (activeTransition === vt) activeTransition = null;
      }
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

  const thSegmenter =
    typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter('th', { granularity: 'word' })
      : null;

  function formatThaiWrap(text) {
    const str = String(text ?? '');
    if (!thSegmenter || !/[\u0E00-\u0E7F]/.test(str)) return str;
    try {
      const segs = Array.from(thSegmenter.segment(str), (s) => s.segment);
      const out = [];
      for (let i = 0; i < segs.length; i++) {
        const cur = segs[i];
        const prev = out.length ? out[out.length - 1] : '';
        const prevIsThai = /[\u0E00-\u0E7F]/.test(prev);
        const curIsThai = /[\u0E00-\u0E7F]/.test(cur);
        const glueToPrev =
          prevIsThai &&
          curIsThai &&
          (prev === 'การ' || prev === 'ความ' || prev.length <= 2);
        if (glueToPrev) {
          out[out.length - 1] = prev + cur;
        } else {
          out.push(cur);
        }
      }
      return out.join('\u200B');
    } catch {
      return str;
    }
  }

  function renderLabHero(now = new Date()) {
    const core = C();
    const container = document.getElementById('hero-card-container');
    if (!core || !container || isPatchingHero) return;

    const status = core.computeLiveClassStatus(now);
    const esc = core.escapeHtml;

    let situation = 'free';
    let badgeText = 'ไม่มีคาบเรียนวันนี้';
    let title = 'พักผ่อนได้เต็มที่';
    let detailsHtml = '';
    let countdownHtml = '';
    let countdownText = '';
    let livePercent = null;
    let meterHtml = '';
    let actionAttr = 'data-v20-hero-action="schedule"';

    if (status.mode === 'live') {
      const { cls, percent, remainingSec } = status;
      situation = 'live';
      badgeText = 'กำลังเรียนอยู่ตอนนี้';
      title = cls.name || cls.code;
      countdownText = formatHMS(remainingSec);
      livePercent = percent;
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
          <span id="hero-countdown">${countdownText}</span>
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
      countdownText = formatHMS(remainingSec);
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
          <span id="hero-countdown">${countdownText}</span>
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
      countdownText = formatWithDays(remainingSec);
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
          <span id="hero-countdown">${countdownText}</span>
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

    const heroSig = [
      situation,
      badgeText,
      title,
      detailsHtml,
      actionAttr,
      prefs.scene,
      prefs.rain ? 1 : 0,
      prefs.rainStyle || 'cinematic',
      prefs.rainIntensity || 'medium',
      prefs.palette,
      prefs.mode,
      document.documentElement.dataset.sky || '',
      isSystemDark() ? 1 : 0,
    ].join('|');

    const existingHero = container.querySelector('.v20-hero');
    if (existingHero && existingHero.dataset.v20Sig === heroSig) {
      if (countdownText) {
        const cdEl = existingHero.querySelector('#hero-countdown');
        if (cdEl && cdEl.textContent !== countdownText) cdEl.textContent = countdownText;
      }
      if (livePercent !== null) {
        const pctEl = existingHero.querySelector('#hero-progress-pct');
        const nextPct = `· ${Math.round(livePercent)}%`;
        if (pctEl && pctEl.textContent !== nextPct) pctEl.textContent = nextPct;
        const barEl = existingHero.querySelector('#hero-progress-bar');
        const nextW = `${livePercent.toFixed(1)}%`;
        if (barEl && barEl.style.width !== nextW) barEl.style.width = nextW;
      }
      if (window.Themes?.hands) window.Themes.hands(existingHero, now);
      return;
    }

    const stageHtml = buildSceneStageHtml(prefs.scene, prefs.rain, 'hero');
    isPatchingHero = true;
    try {
      container.innerHTML = `
        <article class="v20-hero" data-situation="${situation}" ${actionAttr}>
          <div class="v20-hero-text">
            <span class="v20-hero-status"><span class="v20-dot"></span><span>${badgeText}</span></span>
            <strong class="v20-hero-title">${esc(formatThaiWrap(title))}</strong>
            ${detailsHtml}
            ${countdownHtml}
            ${meterHtml}
          </div>
          ${stageHtml}
        </article>
      `;
      const heroEl = container.querySelector('.v20-hero');
      if (heroEl) heroEl.dataset.v20Sig = heroSig;
      if (heroEl && window.Themes?.hands) {
        window.Themes.hands(heroEl, now);
      }
      mountRainLayer(heroEl, {
        slotKey: 'hero',
        sceneId: prefs.scene,
        enabled: Boolean(prefs.rain),
        rainStyle: prefs.rainStyle,
        intensity: prefs.rainIntensity,
        isPreview: false,
      });
      window.ChronoGlassExp?.syncHeroCard?.();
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
              <strong class="v20-class-name">${esc(formatThaiWrap(cls.name))}</strong>
              ${cls.room ? `<span class="v20-class-room">${esc(cls.room)}</span>` : ''}
              ${extraHtml}
            </span>
            <svg class="v20-class-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
          </button>
        `);

        // Insert clean break divider between classes when gap >= 20 min (single focus CTA lives in Gap Strip to avoid conflicting suggestions)
        if (idx < todayClasses.length - 1) {
          const nextCls = todayClasses[idx + 1];
          const gap = core.timeToMinutes(nextCls.startTime) - endMin;
          if (gap >= 20) {
            cardsHtml.push(`
              <div data-v20-mini="1" class="v20-break-chip-row">
                <span class="v20-break-pill">☕ พัก ${formatGapDur(gap)} (${esc(cls.endTime)}–${esc(nextCls.startTime)})</span>
              </div>
            `);
          }
        }
      });

      const activeSemId = core.appState?.data?.semesters?.activeId || 'default';
      const todaySemKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}|${activeSemId}`;

      if (allFinished && prefs.fold) {
        const shouldBeOpen = finishedOpenKey === todaySemKey;
        mini.innerHTML = `
          <details data-v20-mini="1" class="v20-day-finished" ${shouldBeOpen ? 'open' : ''}>
            <summary>
              <i data-lucide="check-circle-2" class="w-4 h-4 shrink-0"></i>
              <strong>เรียนครบทุกคาบแล้ววันนี้</strong>
              <span>${todayClasses.length} คาบ · แตะเพื่อดู</span>
            </summary>
            <div class="v20-class-stack">${cardsHtml.join('')}</div>
          </details>
        `;
        const det = mini.querySelector('.v20-day-finished');
        det?.addEventListener('toggle', () => {
          finishedOpenKey = det.open ? todaySemKey : null;
        });
      } else {
        mini.innerHTML = cardsHtml.join('');
      }

      core.refreshIcons?.();
      miniObs?.takeRecords();
    } finally {
      isPatchingMini = false;
    }
  }

  /* --------------------------------------------------------------------------
   * SINGLE-SOURCE GAP PLANNER SLIM STRIP (Consistent across Today & Focus)
   * -------------------------------------------------------------------------- */
  function findNextUsableGap(now = new Date()) {
    const core = C();
    if (!core) return null;
    const todayClasses = core.getClassesForDay(now.getDay());
    const nowMin = now.getHours() * 60 + now.getMinutes();

    for (let i = 0; i < todayClasses.length - 1; i++) {
      const endA = core.timeToMinutes(todayClasses[i].endTime);
      const startB = core.timeToMinutes(todayClasses[i + 1].startTime);
      if (startB > nowMin && startB - endA >= 20) {
        const inProgress = nowMin >= endA && nowMin < startB;
        const effStart = Math.max(nowMin, endA);
        const usable = startB - effStart - prefs.bufferMin;
        if (usable >= 15) {
          const preset = usable >= 50 ? '50/10' : usable >= 25 ? '25/5' : '15/3';
          const recMin = usable >= 50 ? 50 : usable >= 25 ? 25 : 15;
          return {
            startStr: todayClasses[i].endTime,
            endStr: todayClasses[i + 1].startTime,
            usable,
            inProgress,
            preset,
            recMin,
          };
        }
      }
    }
    return null;
  }

  function renderGapStrip(now = new Date()) {
    const core = C();
    const strip = document.getElementById('today-gap-strip');
    if (!core || !strip) return;

    if (prefs.hidden.includes('gap')) {
      strip.classList.add('hidden');
      strip.innerHTML = '';
      return;
    }

    const nextGap = findNextUsableGap(now);
    if (!nextGap) {
      strip.classList.add('hidden');
      strip.innerHTML = '';
      return;
    }

    strip.classList.remove('hidden');
    const actionHtml = nextGap.inProgress
      ? `<button type="button" class="v20-gap-btn" data-v20-gap-go="live">เริ่ม ${nextGap.recMin} น.</button>`
      : `<button type="button" class="v20-gap-btn is-upcoming" data-v20-gap-go="upcoming">เริ่มได้ ${nextGap.startStr}</button>`;

    strip.innerHTML = `
      <div class="v20-gap-strip">
        <div class="v20-gap-strip-left">
          <span class="v20-gap-dot"></span>
          <span class="truncate">${nextGap.inProgress ? 'ว่างตอนนี้' : `ว่าง ${nextGap.startStr}–${nextGap.endStr}`} · <strong>โฟกัสได้ ${formatGapDur(nextGap.usable)}</strong></span>
        </div>
        ${actionHtml}
      </div>
    `;

    strip.querySelector('[data-v20-gap-go]')?.addEventListener('click', () => {
      haptic();
      // Always recompute live remaining gap at exact tap time!
      const fresh = findNextUsableGap(new Date());
      const preset = fresh ? fresh.preset : nextGap.preset;
      const startNow = Boolean(fresh && fresh.inProgress);
      if (window.ChronoV17?.startOrResumeFocusFromGap) {
        window.ChronoV17.startOrResumeFocusFromGap({ preset, startNow });
      } else {
        core.switchTab('focus');
      }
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
    const inner = container.querySelector('.v20-week-inner') || container.firstElementChild;
    const lbl = document.getElementById('v20-zoom-lbl');
    if (lbl) lbl.textContent = `${Math.round(prefs.weekZoom * 100)}%`;
    if (!inner || !inner.style) return;

    const pct = `${Math.round(prefs.weekZoom * 100)}%`;
    inner.style.width = pct;
    inner.style.minWidth = pct;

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
    const pxPerHour = Number(inner.dataset.pxPerHour) || 52;
    if (nowMin >= minHour * 60 && nowMin <= maxHour * 60) {
      const topPx = ((nowMin - minHour * 60) / 60) * pxPerHour;
      rel.querySelectorAll(':scope > .v20-week-hline > span, :scope > div.pointer-events-none > span').forEach((sp) => {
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
  function renderWidgetSceneControls() {
    const chipsEl = document.getElementById('v20-widget-scene-chips');
    const summaryEl = document.getElementById('v20-wscene-summary');
    const isSched = activeWidgetSceneTarget === 'hero_schedule';
    const curScene = isSched ? prefs.heroScheduleScene : prefs.heroScene;
    const curRain = isSched ? prefs.heroScheduleRain : prefs.heroRain;

    document.querySelectorAll('[data-v20-wscene-target]').forEach((btn) => {
      btn.setAttribute('aria-selected', String(btn.dataset.v20WsceneTarget === activeWidgetSceneTarget));
    });
    document.querySelectorAll('[data-v20-wrain]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.v20Wrain === curRain));
    });
    if (summaryEl) {
      const scLabel = curScene === 'app' ? `ตามในแอป (${SCENES[prefs.scene] || ''})` : (SCENES[curScene] || curScene);
      const rnLabel = curRain === 'on' ? ' · เปิดฝน' : curRain === 'off' ? ' · ปิดฝน' : '';
      summaryEl.textContent = `${scLabel}${rnLabel}`;
    }
    if (!chipsEl) return;
    const entries = [['app', 'ตามในแอป'], ...Object.entries(SCENES)];
    chipsEl.innerHTML = entries
      .map(
        ([id, label]) =>
          `<button type="button" class="v20-wscene-chip" data-v20-wscene="${id}" aria-pressed="${String(id === curScene)}">${label}</button>`
      )
      .join('');
  }

  function renderWidgetPreview() {
    const el = document.getElementById('widget-live-mini-preview');
    const styleVal = document.getElementById('v20-widget-style-val');
    if (styleVal) styleVal.textContent = WIDGET_STYLES[prefs.widgetStyle] || WIDGET_STYLES.solid;
    document.querySelectorAll('[data-v20-wstyle]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.v20Wstyle === prefs.widgetStyle));
    });
    const heroStyleVal = document.getElementById('v20-hero-widget-style-val');
    if (heroStyleVal) heroStyleVal.textContent = HERO_WIDGET_STYLES[prefs.heroWidgetStyle] || HERO_WIDGET_STYLES.card;
    document.querySelectorAll('[data-v20-hstyle]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.v20Hstyle === prefs.heroWidgetStyle));
    });
    renderWidgetSceneControls();
    if (!el) return;

    const core = C();
    const esc = core?.escapeHtml || ((s) => String(s ?? ''));
    const now = new Date();
    const status = core?.computeLiveClassStatus ? core.computeLiveClassStatus(now) : { mode: 'empty' };
    const todayClasses = core?.getClassesForDay ? core.getClassesForDay(now.getDay()) : [];
    const exams = (core?.appState?.data?.exams || [])
      .map((ex) => {
        const dt = new Date(ex.dateTime);
        return { ex, diffMs: dt.getTime() - now.getTime() };
      })
      .filter((x) => Number.isFinite(x.diffMs) && x.diffMs > 0)
      .sort((a, b) => a.diffMs - b.diffMs);

    const miniCode = status.cls?.code || 'CHRONO';
    const miniName = status.cls?.name || 'ไม่มีคาบเรียนวันนี้';
    const miniPill =
      status.mode === 'live'
        ? '● กำลังเรียน'
        : status.mode === 'next-today'
        ? '◷ คาบถัดไป'
        : status.mode === 'next-day'
        ? '✓ คาบถัดไป'
        : '✓ วันว่าง';
    const miniColor = status.cls?.color || lastWidgetTheme?.accent || '#4adcf0';
    const heroTime = status.cls ? `${status.cls.startTime} – ${status.cls.endTime} · ${status.cls.code}` : 'เปิดเพื่อจัดการตารางเรียน';
    const heroRoom = status.cls?.room || '';
    const heroCd =
      status.mode === 'live'
        ? `เหลือ ${formatHMS(status.remainingSec || 0)}`
        : status.mode === 'next-today'
        ? `เริ่มใน ${formatHMS(status.remainingSec || 0)}`
        : status.mode === 'next-day'
        ? `ถัดไป ${status.offsetDays === 1 ? 'พรุ่งนี้' : status.dayInfo?.short || ''} ${status.cls?.startTime || ''}`
        : 'พักผ่อนได้เต็มที่';

    const heroCfg = resolveWidgetScene('hero');
    const schedCfg = resolveWidgetScene('hero_schedule');
    const heroSvg = buildSceneSvg(heroCfg.sceneId, heroCfg.rainOn, 'wprev_h');
    const schedSvg = buildSceneSvg(schedCfg.sceneId, schedCfg.rainOn, 'wprev_hs');

    const schedRowsSource = todayClasses.length > 0 ? todayClasses.slice(0, 2) : status.cls ? [status.cls] : [];
    const schedRowsHtml = schedRowsSource.length > 0
      ? schedRowsSource
          .map(
            (c) => `
              <div class="v20-whs-row">
                <span class="v20-whs-bar" style="background:${esc(c.color || miniColor)};"></span>
                <span class="v20-whs-time font-mono-num">${esc(c.startTime)}</span>
                <span class="v20-whs-name truncate">${esc(c.name || c.code)}</span>
                <span class="v20-whs-code font-mono-num">${esc(c.code || '')}</span>
              </div>
            `,
          )
          .join('')
      : `<div class="v20-wmock-sub" style="padding:2px 4px;">ไม่มีคาบเรียนวันนี้ • แตะเพื่อดูวันอื่น</div>`;

    let examBadge = 'วันสอบ';
    let examNum = '—';
    let examUnit = 'ยังไม่ระบุ';
    let examTitle = 'เพิ่มวันสอบในแท็บโฟกัส';
    if (exams.length > 0) {
      const next = exams[0];
      const days = Math.floor(next.diffMs / 86400000);
      const hrs = Math.max(1, Math.floor((next.diffMs % 86400000) / 3600000));
      examBadge = next.ex.examType === 'midterm' ? 'กลางภาค' : next.ex.examType === 'quiz' ? 'ควิซ' : 'ปลายภาค';
      examNum = days >= 1 ? String(days) : String(hrs);
      examUnit = days >= 1 ? 'วัน' : 'ชม.';
      examTitle = next.ex.title || next.ex.courseCode || 'สอบวิชา';
    }

    el.dataset.wstyle = prefs.widgetStyle || 'solid';
    el.dataset.hstyle = prefs.heroWidgetStyle || 'card';
    el.innerHTML = `
      <div class="v20-whero-mock ${activeWidgetSceneTarget === 'hero' ? 'is-target' : ''}" data-hstyle="${esc(prefs.heroWidgetStyle || 'card')}" data-preview-slot="hero">
        <span class="v20-whero-art" data-rain="${heroCfg.rainOn ? 'on' : 'off'}">${heroSvg}</span>
        <span class="v20-whero-scrim"></span>
        <div class="v20-whero-body">
          <span class="v20-whero-pill"><i></i>${miniPill.replace(/^[●◷✓]\s*/, '')}</span>
          <div class="v20-whero-title">${esc(miniName)}</div>
          <div class="v20-whero-meta">${esc(heroTime)}</div>
          ${heroRoom ? `<div class="v20-whero-meta">${esc(heroRoom)}</div>` : ''}
          <div class="v20-whero-cd">${esc(heroCd)}</div>
        </div>
        <span class="v20-whero-tag">การ์ดฉาก 4×2</span>
      </div>

      <div class="v20-whs-mock ${activeWidgetSceneTarget === 'hero_schedule' ? 'is-target' : ''}" data-preview-slot="hero_schedule">
        <div class="v20-whero-mock v20-whero-compact" data-hstyle="${esc(prefs.heroWidgetStyle || 'card')}">
          <span class="v20-whero-art" data-rain="${schedCfg.rainOn ? 'on' : 'off'}">${schedSvg}</span>
          <span class="v20-whero-scrim"></span>
          <div class="v20-whero-body">
            <span class="v20-whero-pill"><i></i>${miniPill.replace(/^[●◷✓]\s*/, '')}</span>
            <div class="v20-whero-title">${esc(miniName)}</div>
            <div class="v20-whero-meta">${esc(heroCd)}</div>
          </div>
          <span class="v20-whero-tag">ตารางฉาก 4×3</span>
        </div>
        <div class="v20-whs-rows">${schedRowsHtml}</div>
      </div>

      <div class="v20-wstage-grid">
        <div class="v20-wmock">
          <div class="v20-wmock-top">
            <span class="v20-wmock-pill">${miniPill}</span>
            <span class="v20-wmock-tag">2×2</span>
          </div>
          <div class="v20-wmock-body">
            <span class="v20-wmock-bar" style="background:${esc(miniColor)};"></span>
            <div class="min-w-0 flex-1">
              <div class="v20-wmock-code" style="color:${esc(miniColor)};">${esc(miniCode)}</div>
              <div class="v20-wmock-title">${esc(miniName)}</div>
            </div>
          </div>
        </div>

        <div class="v20-wmock">
          <div class="v20-wmock-top">
            <span class="v20-wmock-pill">📝 ${esc(examBadge)}</span>
            <span class="v20-wmock-tag">2×2</span>
          </div>
          <div class="v20-wmock-exam-num">
            <b>${esc(examNum)}</b>
            <span>${esc(examUnit)}</span>
          </div>
          <div class="v20-wmock-sub">${esc(examTitle)}</div>
        </div>
      </div>
    `;
    el.querySelectorAll('svg.campus').forEach((svg) => {
      svg.dataset.campus = prefs.palette;
    });
  }

  function renderSettingsSummary(themeDisplayName) {
    const presets = getPresets();
    const name = themeDisplayName || presets[prefs.palette]?.[0] || 'Cyber Cyan';
    const skinName = document.getElementById('v20-skin-theme-name');
    if (skinName) skinName.textContent = name;

    const ctaLbl = document.getElementById('v20-skin-cta-label');
    if (ctaLbl) {
      ctaLbl.textContent =
        prefs.accentColor && prefs.accentColor !== 'auto' && ACCENTS[prefs.accentColor]
          ? `สี ${ACCENTS[prefs.accentColor].name} · ปรับแต่ง`
          : 'ปรับแต่งธีม · 12 สี';
    }

    const skinArt = document.getElementById('v20-skin-art');
    if (skinArt) {
      const skinCard = skinArt.closest('.v20-hero') || skinArt;
      const skinSig = [
        prefs.scene,
        prefs.rain ? 1 : 0,
        prefs.rainStyle || 'cinematic',
        prefs.rainIntensity || 'medium',
        prefs.palette,
        prefs.mode,
        document.documentElement.dataset.sky || '',
        isSystemDark() ? 1 : 0,
      ].join('|');
      if (skinArt.dataset.v20Sig !== skinSig) {
        skinArt.dataset.v20Sig = skinSig;
        skinArt.innerHTML = buildSceneStageHtml(prefs.scene, prefs.rain, 'skin');
        mountRainLayer(skinCard, {
          slotKey: 'skin-preview',
          sceneId: prefs.scene,
          enabled: Boolean(prefs.rain),
          rainStyle: prefs.rainStyle,
          intensity: prefs.rainIntensity,
          isPreview: false,
        });
      }
      if (window.Themes?.hands) window.Themes.hands(skinArt, new Date());
    }

    document.querySelectorAll('[data-v20-mode]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.v20Mode === prefs.mode));
    });

    const setTxt = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    const shortWStyle = prefs.widgetStyle === 'glass' ? 'กระจกใส' : prefs.widgetStyle === 'frosted' ? 'โปร่งแสง' : 'ทึบ';
    setTxt('v20-val-widgets', `6 แบบ · ${shortWStyle}`);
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

    unmountRainLayer(document.getElementById('v20-scene-preview'), 'scene-preview');
    unmountRainLayer(document.getElementById('v20-theme-preview'), 'theme-preview');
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

  // 1. Theme & Color Studio (13 Base Themes + 12 Independent Accent Colors + Live Sticky Preview)
  function openThemeStudio() {
    activeStudio = 'theme';
    studioDraft = { palette: prefs.palette, accentColor: prefs.accentColor || 'auto' };
    const presets = getPresets();
    const now = new Date();
    const sysDark = isSystemDark();

    const accentDots = Object.entries(ACCENTS)
      .map(
        ([key, item]) => `
        <button
          type="button"
          class="v20-accent-dot"
          data-draft-accent="${key}"
          aria-label="${item.name}"
          title="${item.name}"
          aria-pressed="${key === studioDraft.accentColor}"
          style="--dot:${item.swatch};"
        >
          <span class="v20-accent-orb">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>
          </span>
        </button>
      `,
      )
      .join('');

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
      'ปรับแต่งธีมและสี',
      `
        <div id="v20-theme-preview" class="v20-hero v20-theme-scene">
          <div class="v20-theme-scene-text">
            <span class="v20-hero-status" style="margin-bottom:6px;padding:3px 9px;font-size:0.7rem;">
              <span class="v20-dot"></span>
              <span id="v20-theme-preview-accent">สีตามธีม</span>
            </span>
            <b id="v20-theme-preview-name">${presets[studioDraft.palette]?.[0] || ''}</b>
          </div>
          ${buildSceneStageHtml(prefs.scene, prefs.rain, 'tprev')}
        </div>

        <div class="v20-studio-accent-box">
          <div class="v20-accent-head">
            <div class="v20-accent-title-wrap">
              <span class="v20-accent-title">สีธีม (แยกจากวอลเปเปอร์)</span>
            </div>
            <button type="button" id="v20-draft-accent-auto" class="v20-accent-auto-btn" data-draft-accent="auto" aria-pressed="${studioDraft.accentColor === 'auto'}">
              ${studioDraft.accentColor === 'auto' ? 'ตามธีม ✓' : 'ใช้สีตามธีม'}
            </button>
          </div>
          <div class="v20-accent-grid" role="radiogroup" aria-label="เลือกสีธีม">${accentDots}</div>
        </div>

        <div class="v20-studio-subhead">ธีมพื้นหลัง &amp; บรรยากาศ <span>13 ธีม</span></div>
        <div class="v20-palettes">${cards}</div>
        <div class="v20-apply-bar">
          <button type="button" id="v20-apply-theme-btn" class="v20-primary-btn">ใช้ธีมและสีนี้</button>
        </div>
      `,
    );

    const paintPreview = () => {
      const box = document.getElementById('v20-theme-preview');
      const nm = document.getElementById('v20-theme-preview-name');
      const accLbl = document.getElementById('v20-theme-preview-accent');
      const autoBtn = document.getElementById('v20-draft-accent-auto');
      const applyBtn = document.getElementById('v20-apply-theme-btn');

      if (box && window.Themes?.paint) {
        const p = window.Themes.paint(box, studioDraft.palette, new Date(), prefs.mode, isSystemDark(), prefs.rain);
        const dark = p.dark;
        let activeAcc = p.v.accent;
        let activeBtn = p.v.button;
        const custom = studioDraft.accentColor !== 'auto' ? ACCENTS[studioDraft.accentColor] : null;
        if (custom) {
          const [acc, btn] = dark ? custom.dark : custom.light;
          activeAcc = acc;
          activeBtn = btn;
          box.style.setProperty('--accent', acc);
          box.style.setProperty('--button', btn);
          box.style.setProperty('--flag', dark ? acc : btn);
          if (!dark && p.stage !== 'night') box.style.setProperty('--skyaccent', acc);
        }
        if (nm) nm.textContent = p.name;
        if (accLbl) accLbl.textContent = custom ? `สี ${custom.name}` : 'สีตามธีม';
        if (applyBtn) applyBtn.style.background = activeBtn;
        window.Themes.hands(box, new Date());
        if (!box.querySelector('.v20-rain-fx') && prefs.rain) {
          mountRainLayer(box, {
            slotKey: 'theme-preview',
            sceneId: prefs.scene,
            enabled: Boolean(prefs.rain),
            rainStyle: prefs.rainStyle,
            intensity: prefs.rainIntensity,
            isPreview: true,
          });
        }
      }

      document.querySelectorAll('[data-draft-accent]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.draftAccent === studioDraft.accentColor));
      });
      if (autoBtn) {
        autoBtn.textContent = studioDraft.accentColor === 'auto' ? 'ตามธีม ✓' : 'ใช้สีตามธีม';
      }
    };
    paintPreview();

    document.querySelectorAll('[data-draft-accent]').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic();
        studioDraft.accentColor = btn.dataset.draftAccent;
        paintPreview();
      });
    });

    document.querySelectorAll('[data-pick-palette]').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic();
        studioDraft.palette = btn.dataset.pickPalette;
        studioDraft.accentColor = 'auto';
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
      prefs.accentColor = studioDraft.accentColor;
      unmountRainLayer(document.getElementById('v20-theme-preview'), 'theme-preview');
      closeStudioModal();
      setTimeout(() => applyAppearance({ persist: true, origin, hapticFeedback: true }), 40);
    });
  }

  // 2. Scene Studio (All 9 SVG Scenes + Rain Switch + Style & Intensity)
  function openSceneStudio() {
    activeStudio = 'scene';
    studioDraft = {
      scene: prefs.scene,
      rain: prefs.rain,
      rainStyle: prefs.rainStyle || 'cinematic',
      rainIntensity: prefs.rainIntensity || 'medium',
    };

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
        <button type="button" id="v20-draft-rain" class="v20-toggle-row" role="switch" aria-checked="${studioDraft.rain}">
          <span><i data-lucide="cloud-rain" class="w-5 h-5" style="color:var(--accent);"></i> ฝนตกในฉาก</span>
          <span class="v20-toggle-pill"></span>
        </button>
        <div id="v20-rain-options" class="v20-rain-opts ${studioDraft.rain ? '' : 'hidden'}">
          <div class="v20-rain-opt-row">
            <span class="v20-rain-opt-label">รูปแบบฝน</span>
            <div class="v20-rain-seg" role="group" aria-label="รูปแบบฝน">
              <button type="button" data-pick-rain-style="cinematic" aria-pressed="${studioDraft.rainStyle === 'cinematic'}">สมจริง (ละอองน้ำ)</button>
              <button type="button" data-pick-rain-style="seamless" aria-pressed="${studioDraft.rainStyle === 'seamless'}">เนียนเบา (120Hz)</button>
            </div>
          </div>
          <div class="v20-rain-opt-row">
            <span class="v20-rain-opt-label">ความแรงฝน</span>
            <div class="v20-rain-seg cols-3" role="group" aria-label="ความแรงฝน">
              <button type="button" data-pick-rain-int="light" aria-pressed="${studioDraft.rainIntensity === 'light'}">เบา</button>
              <button type="button" data-pick-rain-int="medium" aria-pressed="${studioDraft.rainIntensity === 'medium'}">กลาง</button>
              <button type="button" data-pick-rain-int="heavy" aria-pressed="${studioDraft.rainIntensity === 'heavy'}">หนัก</button>
            </div>
          </div>
        </div>
        <div class="v20-scene-list">${rows}</div>
        <div class="v20-apply-bar">
          <button type="button" id="v20-apply-scene-btn" class="v20-primary-btn">ใช้ฉากนี้</button>
        </div>
      `,
    );

    const paintScene = () => {
      const box = document.getElementById('v20-scene-preview');
      const wrap = document.getElementById('v20-scene-preview-svg');
      const nm = document.getElementById('v20-scene-preview-name');
      const optsBox = document.getElementById('v20-rain-options');
      if (optsBox) optsBox.classList.toggle('hidden', !studioDraft.rain);
      if (nm) {
        const styleTag = studioDraft.rain
          ? ` · ${studioDraft.rainStyle === 'cinematic' ? 'ฝนสมจริง' : 'ฝนเนียนเบา'}`
          : '';
        nm.textContent = SCENES[studioDraft.scene] + styleTag;
      }
      if (wrap) wrap.innerHTML = buildSceneStageHtml(studioDraft.scene, studioDraft.rain, 'sprev');
      if (box && window.Themes?.paint) {
        window.Themes.paint(box, prefs.palette, new Date(), prefs.mode, isSystemDark(), studioDraft.rain);
        window.Themes.hands(box, new Date());
      }
      mountRainLayer(box, {
        slotKey: 'scene-preview',
        sceneId: studioDraft.scene,
        enabled: studioDraft.rain,
        rainStyle: studioDraft.rainStyle,
        intensity: studioDraft.rainIntensity,
        isPreview: true,
      });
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

    document.querySelectorAll('[data-pick-rain-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic();
        studioDraft.rainStyle = btn.dataset.pickRainStyle;
        document.querySelectorAll('[data-pick-rain-style]').forEach((b) =>
          b.setAttribute('aria-pressed', String(b.dataset.pickRainStyle === studioDraft.rainStyle)),
        );
        paintScene();
      });
    });

    document.querySelectorAll('[data-pick-rain-int]').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic();
        studioDraft.rainIntensity = btn.dataset.pickRainInt;
        document.querySelectorAll('[data-pick-rain-int]').forEach((b) =>
          b.setAttribute('aria-pressed', String(b.dataset.pickRainInt === studioDraft.rainIntensity)),
        );
        paintScene();
      });
    });

    document.getElementById('v20-apply-scene-btn')?.addEventListener('click', () => {
      prefs.scene = studioDraft.scene;
      prefs.rain = studioDraft.rain;
      prefs.rainStyle = studioDraft.rainStyle;
      prefs.rainIntensity = studioDraft.rainIntensity;
      unmountRainLayer(document.getElementById('v20-scene-preview'), 'scene-preview');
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
        openStudioModal('วิดเจ็ตหน้าโฮม (6 แบบ)', '#v20-dock-widgets');
        renderWidgetPreview();
        C()?.renderWidgetSettingsUI?.();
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

    // Widget Surface Transparency Style Picker (Solid / Frosted / Glass)
    document.getElementById('v20-widget-style-picker')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-v20-wstyle]');
      if (!btn) return;
      const nextStyle = btn.dataset.v20Wstyle;
      if (!WIDGET_STYLES[nextStyle] || nextStyle === prefs.widgetStyle) return;
      haptic();
      prefs.widgetStyle = nextStyle;
      savePrefs();
      if (lastWidgetTheme) lastWidgetTheme.widgetStyle = nextStyle;
      renderWidgetPreview();
      renderSettingsSummary();
      C()?.syncAndroidWidget?.(false);
    });

    // Hero Scene Widget Style Picker (Card / Frosted / Full)
    document.getElementById('v20-hero-widget-style-picker')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-v20-hstyle]');
      if (!btn) return;
      const nextStyle = btn.dataset.v20Hstyle;
      if (!HERO_WIDGET_STYLES[nextStyle] || nextStyle === prefs.heroWidgetStyle) return;
      haptic();
      prefs.heroWidgetStyle = nextStyle;
      savePrefs();
      if (lastWidgetTheme) lastWidgetTheme.heroWidgetStyle = nextStyle;
      renderWidgetPreview();
      renderSettingsSummary();
      C()?.syncAndroidWidget?.(false);
    });

    // Per-Widget Scene & Rain Pickers (Hero 4x2 & Hero Schedule 4x3)
    document.getElementById('v20-wscene-target-tabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-v20-wscene-target]');
      if (!btn) return;
      const next = btn.dataset.v20WsceneTarget;
      if (!['hero', 'hero_schedule'].includes(next) || next === activeWidgetSceneTarget) return;
      haptic();
      activeWidgetSceneTarget = next;
      renderWidgetPreview();
    });

    document.getElementById('widget-live-mini-preview')?.addEventListener('click', (e) => {
      const card = e.target.closest('[data-preview-slot]');
      if (!card) return;
      const slot = card.dataset.previewSlot;
      if (slot && ['hero', 'hero_schedule'].includes(slot) && slot !== activeWidgetSceneTarget) {
        haptic();
        activeWidgetSceneTarget = slot;
        renderWidgetPreview();
      }
    });

    document.getElementById('v20-widget-scene-chips')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-v20-wscene]');
      if (!btn) return;
      const val = btn.dataset.v20Wscene;
      if (val !== 'app' && !SCENES[val]) return;
      const key = activeWidgetSceneTarget === 'hero_schedule' ? 'heroScheduleScene' : 'heroScene';
      if (prefs[key] === val) return;
      haptic();
      prefs[key] = val;
      savePrefs();
      renderWidgetPreview();
      scheduleHeroSceneSync(true);
    });

    document.getElementById('v20-widget-rain-picker')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-v20-wrain]');
      if (!btn) return;
      const val = btn.dataset.v20Wrain;
      if (!['app', 'on', 'off'].includes(val)) return;
      const key = activeWidgetSceneTarget === 'hero_schedule' ? 'heroScheduleRain' : 'heroRain';
      if (prefs[key] === val) return;
      haptic();
      prefs[key] = val;
      savePrefs();
      renderWidgetPreview();
      scheduleHeroSceneSync(true);
    });

    // Global Modal-Open GPU Optimizer: pause background SVG scene animations while any modal/sheet is open
    const syncModalOpenFlag = () => {
      const anyOpen = Boolean(document.querySelector('.modal-overlay.open, .pwa-guide-overlay.open'));
      document.documentElement.classList.toggle('v20-modal-open', anyOpen);
    };
    const modalClassObs = new MutationObserver(syncModalOpenFlag);
    document.querySelectorAll('.modal-overlay').forEach((m) => {
      modalClassObs.observe(m, { attributes: true, attributeFilter: ['class'] });
    });
    syncModalOpenFlag();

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

    // Today "ตารางเต็ม >" button always opens Weekly Grid view directly
    document.querySelectorAll('[data-jump-schedule-weekly]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const core = C();
        core?.switchTab?.('schedule');
        window.ChronoV14?.setScheduleViewMode?.('weekly');
      });
    });

    // Return docked v1.8 panel cleanly whenever #modal-v20-studio closes (via X, backdrop, swipe, or Back)
    const studioModal = document.getElementById('modal-v20-studio');
    if (studioModal) {
      new MutationObserver(() => {
        if (!studioModal.classList.contains('open')) {
          setTimeout(() => {
            if (!studioModal.classList.contains('open')) {
              unmountRainLayer(document.getElementById('v20-scene-preview'), 'scene-preview');
              unmountRainLayer(document.getElementById('v20-theme-preview'), 'theme-preview');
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
    savePrefs();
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
    renderWidgetPreview();
    // Push initial v2.0 theme palette to Android widgets once app is ready
    setTimeout(() => C()?.syncAndroidWidget?.(false), 600);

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
    restorePrefs,
    getWidgetThemePayload: () => (lastWidgetTheme ? { ...lastWidgetTheme, widgetStyle: prefs.widgetStyle || 'solid', heroWidgetStyle: prefs.heroWidgetStyle || 'card' } : null),
    captureAndSyncHeroScene,
    renderHeroSceneCanvas,
    svgRectToPx,
    getSceneBounds: () => ({ rain: SCENE_RAIN_BOUNDS, glass: INDOOR_GLASS_BOUNDS }),
    renderWidgetPreview,
    renderHero: renderLabHero,
    renderTodayMini: renderLabTodayMini,
    getPrefs: () => ({ ...prefs }),
    openStudio: handleStudioOpen,
    refresh: () => {
      const now = new Date();
      renderLabHero(now);
      renderLabTodayMini(now);
      renderGapStrip(now);
      enhanceWeeklyGrid();
      renderSettingsSummary();
      renderWidgetPreview();
    },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
