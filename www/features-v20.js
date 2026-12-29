/* ============================================================================
 * Chrono v2.0 Test Edition — Features Module
 * - Ultra-clean Appearance engine (9 themes × Light/Dark/System + Ripple + Haptic)
 * - Optional Living Hero SVG backdrop (campus / library / desk / city / classic)
 * - Preserves Chrono v1.8 exact "ลำดับคาบเรียนวันนี้" cards + optional slim gap chips
 * - Gap Planner slim card on Today linking straight into Focus Pomodoro
 * - Weekly Grid v2 zoom (100/125/150%) + live current-time rule
 * - Focus dial subtle tick marks
 * - Native Android StatusBar LIGHT/DARK sync
 * ============================================================================ */

(() => {
  'use strict';

  const PREFS_KEY = 'chrono_v20_prefs';

  // Keys: [label, nativeDark, bg, paper, ink, muted, accent, button, sky1, sky2, veil]
  const PRESETS = {
    cyan: ['Cyber Cyan', true, '#071116', '#0e202a', '#edfaff', '#aec9d5', '#22d3ee', '#06b6d4', '#155a82', '#4ee7f1', '#0d222e'],
    emerald: ['Emerald', true, '#071611', '#10271f', '#edfff5', '#afd1c3', '#34d399', '#10b981', '#177675', '#73edba', '#0e2920'],
    violet: ['Violet', true, '#0c0914', '#181228', '#fcf5ff', '#c7b9d8', '#c084fc', '#9333ea', '#6a3cb0', '#ef9ad2', '#201438'],
    amoled: ['AMOLED', true, '#000000', '#0a0b0e', '#ffffff', '#b7bdcb', '#7dd3fc', '#0ea5e9', '#163041', '#49788f', '#05080c'],
    campus: ['Campus', false, '#f5f8fd', '#ffffff', '#17274a', '#526482', '#2c57c5', '#335be3', '#86caff', '#dcf5ff', '#e0f1ff'],
    midnight: ['Midnight', true, '#101726', '#1c263b', '#f3f6ff', '#b5c2d9', '#93c5fd', '#3b82f6', '#334d88', '#869fea', '#18243e'],
    sakura: ['Sakura', false, '#fff6f9', '#ffffff', '#491d36', '#815970', '#be185d', '#db2777', '#f9b0c9', '#ffe6dd', '#ffecf2'],
    sunset: ['Sunset', false, '#fff7ef', '#fffcfa', '#492139', '#7f534d', '#c2410c', '#ea580c', '#ff9569', '#ffdf97', '#ffe9cd'],
    ocean: ['Ocean', false, '#edf9fb', '#ffffff', '#0b384d', '#456776', '#0369a1', '#0284c7', '#5ac6db', '#bff8ed', '#d8f6f5'],
  };

  // Complementary polarity so every single theme works cleanly in BOTH Light & Dark modes
  const COMPLEMENTS = {
    cyan: ['#edfbff', '#ffffff', '#062f43', '#456577', '#0e7490', '#0891b2', '#58daf5', '#b7ffff', '#d3f7ff'],
    emerald: ['#ecfaf2', '#fcfffd', '#12382d', '#426658', '#047857', '#059669', '#61d9ac', '#ceffe7', '#d7f9e5'],
    violet: ['#f6f2ff', '#fffaff', '#322050', '#66567f', '#7e22ce', '#9333ea', '#b78af5', '#ffd4f4', '#f0e3ff'],
    amoled: ['#f4f4f5', '#ffffff', '#121212', '#52525b', '#0369a1', '#0284c7', '#acb5bc', '#fafafa', '#ebedef'],
    campus: ['#0c1c2f', '#142b45', '#f4faff', '#b0c8e1', '#7cc4ff', '#2563eb', '#18477d', '#56a2ed', '#163968'],
    midnight: ['#eef1f9', '#fafaff', '#1d294b', '#536181', '#2563eb', '#3b82f6', '#9bace6', '#e2eaff', '#e1e6fa'],
    sakura: ['#1e101d', '#321c2b', '#fff2f8', '#e0bacd', '#f9a8d4', '#be185d', '#813661', '#fe93aa', '#4c1c3a'],
    sunset: ['#21120e', '#342019', '#fff6ee', '#e5bdab', '#fdba74', '#c2410c', '#93412f', '#f5a34a', '#512635'],
    ocean: ['#041b29', '#0a2a3b', '#eaffff', '#aeced9', '#67e8f9', '#0284c7', '#065586', '#49c2cc', '#103954'],
  };

  const SCENES = [
    { id: 'classic', label: 'คลาสสิก' },
    { id: 'campus', label: 'มหาลัย' },
    { id: 'library', label: 'ห้องสมุด' },
    { id: 'desk', label: 'โต๊ะอ่าน' },
    { id: 'city', label: 'เมือง' },
  ];

  const SWATCH_ORDER = ['cyan', 'emerald', 'violet', 'amoled', 'campus', 'midnight', 'sakura', 'sunset', 'ocean'];

  const DEFAULT_PREFS = {
    palette: 'cyan',
    mode: 'dark', // 'system' | 'light' | 'dark'
    scene: 'campus', // 'classic' | 'campus' | 'library' | 'desk' | 'city'
    glass: false,
    rain: false,
    bufferMin: 10,
    moreOpen: false,
    weekZoom: 1, // 1 | 1.25 | 1.5
  };

  let prefs = { ...DEFAULT_PREFS };
  let isPatchingMini = false;
  let isPatchingHero = false;
  let lastHeroSceneKey = '';

  function C() {
    return window.__ChronoCore;
  }

  function hexToRgba(hex, alpha) {
    const h = String(hex || '#22d3ee').replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const n = parseInt(full, 16);
    if (Number.isNaN(n)) return `rgba(34,211,238,${alpha})`;
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
  }

  function mix(a, b, p) {
    const pa = a.replace('#', '');
    const pb = b.replace('#', '');
    return (
      '#' +
      [0, 2, 4]
        .map((i) =>
          Math.round(parseInt(pa.slice(i, i + 2), 16) * (1 - p) + parseInt(pb.slice(i, i + 2), 16) * p)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')
    );
  }

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          prefs = { ...DEFAULT_PREFS, ...parsed };
        }
      } else {
        const savedTheme = C()?.appState?.data?.theme;
        if (savedTheme && PRESETS[savedTheme]) prefs.palette = savedTheme;
      }
    } catch {}
    if (!PRESETS[prefs.palette]) prefs.palette = 'cyan';
    if (!['system', 'light', 'dark'].includes(prefs.mode)) prefs.mode = 'dark';
    if (!SCENES.some((s) => s.id === prefs.scene)) prefs.scene = 'campus';
    prefs.bufferMin = Math.min(30, Math.max(0, Number(prefs.bufferMin) || 0));
    prefs.weekZoom = [1, 1.25, 1.5].includes(Number(prefs.weekZoom)) ? Number(prefs.weekZoom) : 1;
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {}
  }

  function isEffectiveDark() {
    if (prefs.mode === 'system') {
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches !== false;
    }
    return prefs.mode === 'dark';
  }

  function getSkyStage(date = new Date()) {
    const h = date.getHours() + date.getMinutes() / 60;
    if (h < 6 || h >= 19) return 'night';
    if (h < 10) return 'dawn';
    if (h < 16) return 'day';
    return 'dusk';
  }

  function spawnRipple(event, color) {
    if (!event || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const x = typeof event.clientX === 'number' ? event.clientX : window.innerWidth / 2;
    const y = typeof event.clientY === 'number' ? event.clientY : window.innerHeight / 2;
    const size = Math.max(window.innerWidth, window.innerHeight) * 2.4;
    const el = document.createElement('div');
    el.className = 'v20-ripple';
    el.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;background:${color};`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 540);
  }

  async function applyAppearance(opts = {}) {
    const { persist = false, event = null, haptic = false } = opts;
    if (!PRESETS[prefs.palette]) prefs.palette = 'cyan';
    const [label, nativeDark, ...base] = PRESETS[prefs.palette];
    const dark = isEffectiveDark();
    const cols = dark === nativeDark ? base : COMPLEMENTS[prefs.palette];
    const [bg, paper, ink, muted, accent, button, rawSky1, rawSky2, rawVeil] = cols;

    const stage = getSkyStage();
    const night = stage === 'night';
    let sky1 = rawSky1;
    let sky2 = rawSky2;
    let veil = rawVeil;
    if (stage === 'dawn') {
      sky2 = mix(sky2, '#ffdfad', 0.28);
      sky1 = mix(sky1, '#a6dafa', 0.14);
    } else if (stage === 'dusk') {
      sky1 = mix(sky1, '#fa795d', 0.44);
      sky2 = mix(sky2, '#ffe194', 0.56);
      veil = mix(veil, dark ? '#532844' : '#ffdfcc', 0.42);
    } else if (night) {
      sky1 = mix(sky1, '#090d2a', 0.8);
      sky2 = mix(sky2, '#283267', 0.65);
      veil = mix(veil, '#101b40', dark ? 0.45 : 0.8);
    }
    if (prefs.rain) {
      sky1 = mix(sky1, night ? '#122038' : '#566d8d', 0.65);
      sky2 = mix(sky2, night ? '#475d80' : '#bed0da', 0.65);
    }
    const sky3 = mix(sky1, sky2, 0.65);

    if (event) spawnRipple(event, bg);
    if (haptic) {
      try { navigator.vibrate?.(10); } catch {}
    }

    const root = document.documentElement;
    root.dataset.v20 = '1';
    root.dataset.theme = prefs.palette;
    root.dataset.palette = prefs.palette;
    root.dataset.mode = dark ? 'dark' : 'light';
    root.dataset.sky = stage;
    root.dataset.glass = prefs.glass ? 'on' : 'off';
    root.classList.toggle('dark', dark);

    const soft = dark ? 'rgba(255, 255, 255, 0.055)' : mix(paper, accent, 0.075);
    const border = dark ? 'rgba(255, 255, 255, 0.09)' : mix(paper, muted, 0.22);

    const vars = {
      '--bg-obsidian': bg,
      '--bg-surface': paper,
      '--accent-main': button,
      '--accent-bright': accent,
      '--accent-soft': hexToRgba(accent, dark ? 0.15 : 0.11),
      '--accent-border': hexToRgba(accent, dark ? 0.34 : 0.28),
      '--accent-glow': hexToRgba(accent, 0.52),
      '--ambient-1': hexToRgba(accent, prefs.palette === 'amoled' ? 0.04 : dark ? 0.12 : 0.14),
      '--ambient-2': hexToRgba(button, prefs.palette === 'amoled' ? 0.03 : dark ? 0.08 : 0.09),
      '--v20-bg': bg,
      '--v20-paper': paper,
      '--v20-ink': ink,
      '--v20-muted': muted,
      '--v20-soft': soft,
      '--v20-border': border,
      '--v20-sky1': sky1,
      '--v20-sky2': sky2,
      '--v20-sky3': sky3,
      '--v20-veil': veil,
      '--v20-window': night || stage === 'dusk' ? '#ffe59c' : '#386598',
      '--v20-birds': dark || night ? '#b6caf4' : '#47608c',
      '--v20-cloud': dark || night ? 'rgba(255,255,255,0.28)' : '#fffdf1',
      '--v20-city-glow': accent,
      '--v20-exam': dark ? '#fbbf24' : '#b45309',
    };
    Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', bg);

    if (persist) {
      savePrefs();
      const core = C();
      if (core?.appState?.data) {
        core.appState.data.theme = prefs.palette;
        core.saveState(false);
      }
    }

    renderAppearanceControls(label);
    injectHeroScene(true);

    // Native Android StatusBar sync (light vs dark icons!)
    const core = C();
    if (core?.isNativeAndroid?.()) {
      const statusBar = window.Capacitor?.Plugins?.StatusBar;
      if (statusBar && typeof statusBar.setBackgroundColor === 'function') {
        try {
          await statusBar.setBackgroundColor({ color: bg });
          await statusBar.setStyle({ style: dark ? 'DARK' : 'LIGHT' });
        } catch {}
      }
    }
  }

  /* --------------------------------------------------------------------------
   * SVG LIVING SCENE BACKDROP (Chrono Lab v0.4 — fixed desk overlap)
   * -------------------------------------------------------------------------- */
  const seq = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');

  function buildSceneSvg(now = new Date()) {
    const kind = prefs.scene;
    if (kind === 'classic') return '';
    const hr = now.getHours();
    const min = now.getMinutes();

    const rainSvg = prefs.rain
      ? `<g class="showers" stroke-linecap="round" stroke="#f0ffff" stroke-width="1.3">${seq(
          2,
          (j) =>
            `<g style="animation-delay:-${j * 0.45}s">${seq(
              22,
              (i) =>
                `<path d="M${180 + ((i * 149 + j * 53) % 260)} ${-60 + ((i * 37 + j * 89) % 260)}l-3 10" opacity="${(
                  0.25 +
                  (i % 3) * 0.16
                ).toFixed(2)}"/>`,
            )}</g>`,
        )}</g>`
      : '';

    const city = `<g>
      <path d="M120 132h300v80H120" fill="#183460"/>
      ${seq(14, (i) => {
        const x = 158 + i * 19;
        const h = 26 + ((i * 53) % 72);
        return `<g transform="translate(${x} ${148 - h})"><rect width="17" height="${h}" fill="${
          ['#334f8c', '#284771', '#533e78', '#182e61'][i % 4]
        }"/>${seq(
          Math.floor(h / 10),
          (k) =>
            `<path d="M3 ${5 + k * 10}h3m3 0h3" stroke="${(k + i) % 3 ? '#ffcd8c' : '#899ffd'}" stroke-width="2.5" opacity="${
              (i + k * 5) % 4 ? 0.9 : 0.25
            }"/>`,
        )}</g>`;
      })}
      <path d="M145 148h280v64H145" fill="#0d214d"/>
      ${seq(
        32,
        (i) =>
          `<path d="M${215 + ((i * 67) % 200)} ${154 + ((i * 17) % 52)}h${4 + ((i * 7) % 18)}" stroke="#5f96e8" stroke-width="1.2" opacity="0.4"/>`,
      )}
    </g>`;

    const tower = `<g>
      <path fill="#659dd5" d="M0 190Q120 96 218 148Q270 120 315 135Q390 92 425 124v90H0"/>
      <path fill="#2e649e" d="M120 210Q240 155 420 185v28H120"/>
      <g transform="translate(324 0)">
        <path d="M0 14v31" stroke="#294079" stroke-width="2"/>
        <path d="M1 15c10-6 16 5 25 0l-4 6 4 5c-10 5-16-5-25 0" fill="#ff7956"/>
        <path d="M-20 65 0 30 20 65" fill="#324f91"/>
        <path fill="#f6d7aa" d="M-17 62h34v33h-34z"/>
        <path fill="#395884" d="M-11 84V73a3 3 0 0 1 6 0v11zm9 0V73a3 3 0 0 1 6 0v11zm9 0V73a3 3 0 0 1 6 0v11z"/>
        <path d="M-24 96l6-8h36l6 8" fill="#263f80"/>
        <path fill="#f6d7aa" d="M-21 95h42v102h-42z"/>
        <g transform="translate(-4 114)">
          <circle r="14.2" fill="#264073"/><circle r="12.4" fill="#fff8d4"/>
          ${seq(12, (i) => `<path transform="rotate(${i * 30})" stroke="#815337" stroke-width="1" d="M0-11v2"/>`)}
          <g fill="none" stroke="#1b3466" stroke-linecap="round">
            <path transform="rotate(${(hr % 12) * 30 + min / 2})" d="M0 1v-7" stroke-width="2"/>
            <path transform="rotate(${min * 6})" d="M0 1v-10" stroke-width="1.3"/>
          </g>
          <circle r="1.3" fill="#e15f46"/>
        </g>
        ${seq(3, (i) => `<path d="M${-15 + i * 9} 175V148a2.8 3 0 0 1 5.6 0v27z" fill="var(--v20-window)"/>`)}
      </g>
      <path d="M180 212Q354 185 420 194v20H180" fill="#276987"/>
    </g>`;

    const softHills = `<g>
      <path fill="#659dd5" opacity="0.55" d="M0 190Q120 116 218 156Q310 120 425 148v66H0"/>
      <path fill="#2e649e" opacity="0.65" d="M120 210Q240 164 420 185v28H120"/>
    </g>`;

    const study = (sub) => `<g>
      ${
        sub === 'library'
          ? `<path fill="#483149" fill-rule="evenodd" d="M125 -10H424V210H125z M280 155V72a46 46 0 0 1 92 0v83z"/>
             <path fill="none" stroke="#ce8765" stroke-width="5" d="M278 155V72a48 48 0 0 1 96 0v83"/>
             <path stroke="#703e4c" stroke-width="3" d="M326 24v131M280 74h92m-92 38h92"/>
             ${seq(4, (i) => `<rect x="200" y="${26 + i * 30}" width="66" height="5" fill="#ad6851"/><rect x="382" y="${26 + i * 30}" width="36" height="5" fill="#ad6851"/>`)}
             <circle cx="326" cy="46" r="28" fill="#ffd976" opacity=".2"/><circle cx="326" cy="48" r="8" fill="#fff0ab"/>`
          : `<path fill="#ffd68b" opacity=".2" d="M304 88l-52 106h151L337 82"/>
             <path d="M391 158l12-57-51-52-28 17" stroke="#34405b" stroke-width="6" stroke-linejoin="round" fill="none"/>
             <g transform="translate(322 68) rotate(-23)"><circle cy="18" r="12" fill="#ffefa6"/><path d="M-25 18Q-17-6-8-5h16Q17-6 25 18" fill="#f38452"/></g>`
      }
      <path d="M120 148h300v62H120" fill="#b87658"/>
      <path d="M262 188l14-34q28-4 46 6v30q-18-8-60-2" fill="#fff4d6"/>
      <path d="M322 160q20-11 42-6l15 34q-32-5-57 2Z" fill="#ffdfa7"/>
      <path d="M379 130h26l-4 28h-18Z" fill="#477ca0"/>
      <path class="steam" d="M391 122q6-5 0-11t1-11" fill="none" stroke="#fff6df" stroke-width="2" stroke-linecap="round"/>
    </g>`;

    const blossoms = `<g class="blossoms">
      <path d="M412 210Q403 163 380 147M244 211Q253 186 247 158" stroke="#733452" stroke-width="4.5" fill="none"/>
      ${seq(30, (i) => `<circle cx="${(i < 16 ? 402 : 246) + Math.cos(i * 7) * ((i % 4) * 6 + 8)}" cy="${(i < 16 ? 138 : 170) + Math.sin(i * 5) * ((i % 3) * 6 + 8)}" r="${6 + (i % 7)}" fill="${['#de7094', '#fa91b5', '#ffb6cb', '#ffd3df'][i % 4]}"/>`)}
    </g>
    <g class="petals">${seq(10, (i) => `<ellipse cx="${260 + ((i * 47) % 170)}" cy="0" rx="3" ry="1.8" fill="${i % 2 ? '#fa9cb4' : '#fff0fa'}" style="animation-delay:-${i * 1.2}s"/>`)}</g>`;

    return `<svg viewBox="0 0 420 210" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="v20sky" x2="0" y2="1">
          <stop stop-color="var(--v20-sky1)"/>
          <stop offset=".68" stop-color="var(--v20-sky2)"/>
          <stop offset="1" stop-color="var(--v20-sky3)"/>
        </linearGradient>
      </defs>
      <rect width="420" height="210" fill="url(#v20sky)"/>
      <g class="sun"><circle cx="372" cy="54" r="34" fill="#fff4aa" opacity=".2"/><circle cx="372" cy="54" r="24" fill="#fff4b3"/></g>
      <g class="moon" fill="#fff4c2"><path d="M382 32a20 20 0 1 0 20 26 22 22 0 0 1-20-26"/>${seq(18, (i) => `<circle cx="${175 + ((i * 67) % 230)}" cy="${10 + ((i * 23) % 82)}" r="${i % 4 === 0 ? 1.3 : 0.8}"/>`)}</g>
      <g class="birds" fill="none" stroke="var(--v20-birds)" stroke-width="1.4" stroke-linecap="round"><path d="M266 56q5-1 8 3 1-5 8-6m-42 15q3-2 5 1 1-3 5-4"/></g>
      ${kind === 'city' ? city : kind === 'desk' ? softHills : tower}
      ${blossoms}
      ${rainSvg}
      ${kind === 'library' || kind === 'desk' ? study(kind) : ''}
    </svg>`;
  }

  function injectHeroScene(force = false) {
    if (isPatchingHero) return;
    const hero = document.querySelector('#hero-card-container .glass-hero');
    if (!hero) return;
    const now = new Date();
    const key = `${prefs.scene}|${prefs.palette}|${prefs.mode}|${prefs.rain}|${now.getHours()}:${now.getMinutes()}`;
    const existing = hero.querySelector('.v20-hero-scene');
    if (!force && existing && lastHeroSceneKey === key) return;

    isPatchingHero = true;
    try {
      lastHeroSceneKey = key;
      if (prefs.scene === 'classic') {
        existing?.remove();
        hero.classList.remove('has-v20-scene');
        return;
      }
      hero.classList.add('has-v20-scene');
      const wrap = existing || document.createElement('div');
      wrap.className = 'v20-hero-scene';
      wrap.innerHTML = `${buildSceneSvg(now)}<div class="v20-scene-veil"></div>`;
      if (!existing) hero.prepend(wrap);
    } finally {
      isPatchingHero = false;
    }
  }

  /* --------------------------------------------------------------------------
   * GAP PLANNER (Today Slim Strip + Non-intrusive Break Chips between v1.8 cards)
   * -------------------------------------------------------------------------- */
  function formatGapDuration(mins) {
    const m = Math.max(0, Math.round(mins));
    if (m >= 60) {
      const h = Math.floor(m / 60);
      const r = m % 60;
      return r ? `${h} ชม. ${r} น.` : `${h} ชม.`;
    }
    return `${m} น.`;
  }

  function jumpToFocusWith(minutes, courseCode = '', title = '') {
    const core = C();
    if (!core) return;
    core.switchTab('focus');
    const targetPreset = minutes >= 40 ? '50/10' : minutes <= 20 ? '15/3' : '25/5';
    document.querySelector(`[data-focus-preset="${targetPreset}"]`)?.click();
    const sel = document.getElementById('focus-course-select');
    if (sel && courseCode) {
      sel.value = courseCode;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const label = title ? `พร้อมโฟกัส "${title}" (${targetPreset.split('/')[0]} น.)` : `ตั้งรอบโฟกัส ${targetPreset.split('/')[0]} นาทีแล้ว`;
    core.showToast(label, 'cyan');
  }

  function computeTodayGap(now = new Date()) {
    const core = C();
    if (!core) return null;
    const classes = core.getClassesForDay(now.getDay()) || [];
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const buf = prefs.bufferMin;

    // Next class starting later today
    const nextCls = classes
      .map((c) => ({ cls: c, s: core.timeToMinutes(c.startTime), e: core.timeToMinutes(c.endTime) }))
      .filter((x) => x.e > nowMin)
      .sort((a, b) => a.s - b.s)[0];

    if (!nextCls || nextCls.s <= nowMin) return null; // Currently in class or done for today
    const rawGap = nextCls.s - nowMin;
    const usable = rawGap - buf;
    if (usable < 15) return null;

    const pending = (core.appState?.data?.tasks || [])
      .filter((t) => !t.completed && t.category !== 'exam')
      .sort((a, b) => String(a.dueDate || '').localeCompare(String(b.dueDate || '')));
    const task = pending[0] || null;
    return { rawGap, usable, buf, nextCls: nextCls.cls, task };
  }

  function renderGapStrip() {
    const strip = document.getElementById('today-gap-strip');
    if (!strip) return;
    const gap = computeTodayGap();
    if (!gap) {
      strip.classList.add('hidden');
      strip.innerHTML = '';
      return;
    }
    const core = C();
    const taskTitle = gap.task ? gap.task.title : `ทบทวนก่อนเข้า ${gap.nextCls.code}`;
    const focusMin = Math.min(50, Math.max(15, Math.floor(gap.usable / 5) * 5));
    const subText = `ว่าง ${formatGapDuration(gap.rawGap)} · เผื่อเดิน ${gap.buf} น. → โฟกัสได้ ${focusMin} น.`;
    strip.classList.remove('hidden');
    strip.innerHTML = `
      <div class="glass-card v20-gap-card">
        <div class="min-w-0 flex-1">
          <div class="text-[11px] truncate" style="color:var(--v20-muted);">${core.escapeHtml(subText)}</div>
          <div class="text-xs font-semibold truncate mt-0.5" style="color:var(--v20-ink);">${core.escapeHtml(taskTitle)}</div>
        </div>
        <button type="button" id="v20-gap-play-btn" class="v20-gap-play" aria-label="เริ่มโฟกัส">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style="margin-left:2px;"><path d="M7 5v14l11-7z"/></svg>
        </button>
      </div>
    `;
    strip.querySelector('#v20-gap-play-btn')?.addEventListener('click', () => {
      jumpToFocusWith(focusMin, gap.task?.courseCode || gap.nextCls.code || '', taskTitle);
    });
  }

  function enhanceTodayMini() {
    if (isPatchingMini) return;
    const core = C();
    const mini = document.getElementById('today-schedule-mini');
    if (!core || !mini) return;
    const cards = Array.from(mini.querySelectorAll('[data-open-course-hub]'));
    if (cards.length < 2) return;
    if (mini.querySelector('.v20-break-chip-row')) return; // Already enhanced for this render

    const todayClasses = core.getClassesForDay(new Date().getDay()) || [];
    if (todayClasses.length !== cards.length) return;

    isPatchingMini = true;
    try {
      for (let i = 0; i < todayClasses.length - 1; i++) {
        const endA = core.timeToMinutes(todayClasses[i].endTime);
        const startB = core.timeToMinutes(todayClasses[i + 1].startTime);
        const diff = startB - endA;
        if (diff >= 20) {
          const usable = Math.max(5, diff - prefs.bufferMin);
          const row = document.createElement('div');
          row.className = 'v20-break-chip-row';
          row.innerHTML = `
            <span class="v20-break-line"></span>
            <button type="button" class="v20-break-chip" data-gap-min="${usable}" data-gap-code="${core.escapeHtml(todayClasses[i + 1].code)}">
              พัก ${formatGapDuration(diff)} · โฟกัส ›
            </button>
            <span class="v20-break-line"></span>
          `;
          row.querySelector('.v20-break-chip')?.addEventListener('click', (e) => {
            e.stopPropagation();
            const mins = Number(e.currentTarget.dataset.gapMin) || 25;
            const code = e.currentTarget.dataset.gapCode || '';
            jumpToFocusWith(mins, code, '');
          });
          cards[i].after(row);
        }
      }
    } finally {
      isPatchingMini = false;
    }
  }

  /* --------------------------------------------------------------------------
   * WEEKLY GRID v2 (Zoom Controls + Live Current-Time Line)
   * -------------------------------------------------------------------------- */
  function enhanceWeeklyGrid() {
    const panel = document.getElementById('schedule-weekly-panel');
    const container = document.getElementById('weekly-grid-container');
    if (!panel || !container) return;

    // 1. Add zoom bar beside existing จ–ศ / จ–อา toggle once
    const weekendBtn = document.getElementById('btn-weekly-toggle-weekend');
    if (weekendBtn && !document.getElementById('v20-zoom-bar')) {
      const wrap = weekendBtn.parentElement;
      const bar = document.createElement('div');
      bar.id = 'v20-zoom-bar';
      bar.className = 'v20-zoom-bar';
      bar.innerHTML = `
        <button type="button" id="v20-zoom-out" class="v20-zoom-btn" aria-label="ย่อตาราง">−</button>
        <span id="v20-zoom-lbl" class="v20-zoom-lbl">${Math.round(prefs.weekZoom * 100)}%</span>
        <button type="button" id="v20-zoom-in" class="v20-zoom-btn" aria-label="ขยายตาราง">+</button>
      `;
      const rightGroup = document.createElement('div');
      rightGroup.className = 'flex items-center gap-1.5 shrink-0';
      weekendBtn.before(rightGroup);
      rightGroup.appendChild(bar);
      rightGroup.appendChild(weekendBtn);

      bar.querySelector('#v20-zoom-out')?.addEventListener('click', () => {
        prefs.weekZoom = Math.max(1, +(prefs.weekZoom - 0.25).toFixed(2));
        savePrefs();
        applyWeeklyZoomAndNowLine();
      });
      bar.querySelector('#v20-zoom-in')?.addEventListener('click', () => {
        prefs.weekZoom = Math.min(1.5, +(prefs.weekZoom + 0.25).toFixed(2));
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

    // Inject live current-time horizontal rule inside the relative hour grid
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
      // Hide any hour label within 16px of the live time badge so text never overlaps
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

  /* --------------------------------------------------------------------------
   * FOCUS DIAL TICK MARKS
   * -------------------------------------------------------------------------- */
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
   * ULTRA-CLEAN SETTINGS > APPEARANCE CONTROLS
   * -------------------------------------------------------------------------- */
  function renderAppearanceControls(activeLabel) {
    const labelEl = document.getElementById('v20-theme-name');
    if (labelEl) labelEl.textContent = activeLabel || PRESETS[prefs.palette]?.[0] || 'Cyber Cyan';

    document.querySelectorAll('[data-v20-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.v20Mode === prefs.mode);
    });

    const swatchRow = document.getElementById('v20-swatch-row');
    if (swatchRow) {
      if (!swatchRow.children.length) {
        swatchRow.innerHTML = SWATCH_ORDER.map((id) => {
          const [name, , , , , , accent] = PRESETS[id];
          return `<button type="button" class="v20-swatch" data-v20-swatch="${id}" aria-label="${name}" title="${name}" style="background:${accent};">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg>
          </button>`;
        }).join('');
        swatchRow.querySelectorAll('[data-v20-swatch]').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            prefs.palette = btn.dataset.v20Swatch;
            applyAppearance({ persist: true, event: e, haptic: true });
            C()?.showToast?.(`เปลี่ยนสีธีมเป็น ${PRESETS[prefs.palette]?.[0]}`, 'cyan');
          });
        });
      }
      swatchRow.querySelectorAll('[data-v20-swatch]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.v20Swatch === prefs.palette);
      });
    }

    const moreToggle = document.getElementById('v20-more-toggle');
    const moreBody = document.getElementById('v20-more-body');
    if (moreToggle && moreBody) {
      moreToggle.setAttribute('aria-expanded', String(prefs.moreOpen));
      moreBody.classList.toggle('open', Boolean(prefs.moreOpen));
    }

    document.querySelectorAll('[data-v20-scene]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.v20Scene === prefs.scene);
    });

    const glassBtn = document.getElementById('v20-switch-glass');
    if (glassBtn) glassBtn.setAttribute('aria-checked', String(Boolean(prefs.glass)));

    const rainBtn = document.getElementById('v20-switch-rain');
    const rainRow = document.getElementById('v20-rain-row');
    if (rainBtn) rainBtn.setAttribute('aria-checked', String(Boolean(prefs.rain)));
    if (rainRow) rainRow.style.opacity = prefs.scene === 'classic' ? '0.45' : '1';

    const bufVal = document.getElementById('v20-buffer-val');
    if (bufVal) bufVal.textContent = `${prefs.bufferMin} น.`;
  }

  function bindAppearanceEvents() {
    document.querySelectorAll('[data-v20-mode]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        prefs.mode = btn.dataset.v20Mode;
        applyAppearance({ persist: true, event: e, haptic: true });
      });
    });

    document.getElementById('v20-more-toggle')?.addEventListener('click', () => {
      prefs.moreOpen = !prefs.moreOpen;
      savePrefs();
      renderAppearanceControls();
    });

    document.querySelectorAll('[data-v20-scene]').forEach((btn) => {
      btn.addEventListener('click', () => {
        prefs.scene = btn.dataset.v20Scene;
        applyAppearance({ persist: true, haptic: true });
      });
    });

    document.getElementById('v20-switch-glass')?.addEventListener('click', () => {
      prefs.glass = !prefs.glass;
      applyAppearance({ persist: true, haptic: true });
    });

    document.getElementById('v20-switch-rain')?.addEventListener('click', () => {
      if (prefs.scene === 'classic') {
        C()?.showToast?.('เลือกฉากหลังมหาลัย/ห้องสมุดก่อนเปิดฝนโปรยครับ', 'cyan');
        return;
      }
      prefs.rain = !prefs.rain;
      applyAppearance({ persist: true, haptic: true });
    });

    document.getElementById('v20-buffer-minus')?.addEventListener('click', () => {
      prefs.bufferMin = Math.max(0, prefs.bufferMin - 5);
      savePrefs();
      renderAppearanceControls();
      renderGapStrip();
      const mini = document.getElementById('today-schedule-mini');
      mini?.querySelectorAll('.v20-break-chip-row').forEach((n) => n.remove());
      enhanceTodayMini();
    });
    document.getElementById('v20-buffer-plus')?.addEventListener('click', () => {
      prefs.bufferMin = Math.min(30, prefs.bufferMin + 5);
      savePrefs();
      renderAppearanceControls();
      renderGapStrip();
      const mini = document.getElementById('today-schedule-mini');
      mini?.querySelectorAll('.v20-break-chip-row').forEach((n) => n.remove());
      enhanceTodayMini();
    });

    // Follow OS theme changes when mode === 'system'
    window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
      if (prefs.mode === 'system') applyAppearance({ persist: false });
    });
  }

  function initObservers() {
    const heroContainer = document.getElementById('hero-card-container');
    if (heroContainer) {
      new MutationObserver(() => injectHeroScene(false)).observe(heroContainer, { childList: true });
    }
    const miniContainer = document.getElementById('today-schedule-mini');
    if (miniContainer) {
      new MutationObserver(() => {
        enhanceTodayMini();
        renderGapStrip();
      }).observe(miniContainer, { childList: true });
    }
    const gridContainer = document.getElementById('weekly-grid-container');
    if (gridContainer) {
      new MutationObserver(() => enhanceWeeklyGrid()).observe(gridContainer, { childList: true });
    }
  }

  function boot() {
    loadPrefs();
    bindAppearanceEvents();
    injectFocusDialTicks();
    applyAppearance({ persist: false });
    initObservers();
    enhanceTodayMini();
    renderGapStrip();
    enhanceWeeklyGrid();

    // Gentle minute tick to keep clock tower hands, gap strip, and weekly now-line fresh
    setInterval(() => {
      injectHeroScene(false);
      renderGapStrip();
      applyWeeklyZoomAndNowLine();
    }, 30000);
  }

  window.ChronoV20 = {
    applyTheme(key, persist = false) {
      if (PRESETS[key]) {
        prefs.palette = key;
        applyAppearance({ persist });
        return true;
      }
      return false;
    },
    getPrefs: () => ({ ...prefs }),
    refresh: () => {
      injectHeroScene(true);
      enhanceTodayMini();
      renderGapStrip();
      enhanceWeeklyGrid();
    },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 60));
  } else {
    setTimeout(boot, 60);
  }
})();
