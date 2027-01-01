/* ============================================================================
 * CHRONO BETA 15 EXPERIMENT (v3) — ULTRA LIQUID GLASS + 3-LAYER DROPLET ENGINE
 * Completely isolated opt-in engine (0% overhead when disabled):
 * 1. Ultra Liquid Glass UI: Procedural SDF Displacement Maps + SVG RGB dispersion
 * 2. Hero Card Droplets (Option 1A — 2 user-selectable placements):
 *    - 'front' (DEFAULT): Outermost Hero card glass (z:3/4 ABOVE .v20-hero-text z:2!)
 *      physically refracting REAL Hero text & scene, natural distribution, Static 120Hz
 *      or Live coalescing + Option B Bottom-Rim Hanging Coalescence -> Gravity Fall ->
 *      Micro-Splash on first class card top bezel!
 *    - 'scene': Scene-Aware WebGL2 (Indoor 4 scenes = realistic fine window beads 1.2-4.4px
 *      behind cat/desk/mullions; Outdoor 5 scenes = full Hero card behind text)
 * 3. Background Coalescing Raindrops (WebGL2 2-Pass FBO behind all cards)
 * 4. Outer-Screen Real DOM-Refracting Droplets (LAB — kept as independent toggle)
 * ============================================================================ */
(() => {
  'use strict';

  const STORAGE_KEY = 'chrono_beta15_glass_exp_v1';
  const DEFAULTS = {
    enabled: false,
    refraction: 'high',            // 'medium' | 'high'
    backdropGlow: 68,              // 20..100
    heroDroplets: true,            // Independent: Hero Card droplets
    heroDropletPlace: 'front',     // 'front' (ทับ+หักเหตัวหนังสือบนการ์ด Hero) | 'scene' (ในฉากหลังตัวหนังสือ)
    heroFrontMode: 'live',         // 'static' (120Hz) | 'live' (ไหลรวมหักเหสด)
    heroRimDrip: true,             // Option B: เกาะขอบล่าง Hero รวมตัว -> ร่วงกระทบขอบการ์ดแรกแตกเป็นละออง
    heroDropletLevel: 'medium',    // 'light' | 'medium' | 'heavy'
    heroDropletMode: 'always',     // 'always' | 'sync-rain'
    bgDroplets: true,              // Independent: Full-screen background droplets
    bgDropletLevel: 'medium',      // 'light' | 'medium'
    screenDroplets: false,         // Independent: Full-screen outer-glass real DOM refraction (LAB)
    screenDropletMode: 'static',   // 'static' (120Hz) | 'live' (coalescing GPU)
    screenDropletLevel: 'light',   // 'light' | 'medium'
  };

  const INDOOR_SCENES = new Set(['rainroom', 'cafe', 'library', 'desk']);
  const SCREEN_LIVE_POOL = 22;
  const HERO_FRONT_LIVE_POOL = 18;

  let state = { ...DEFAULTS };
  let isChromiumEngine = false;
  let glEngine = null;
  let heroEngine = null;
  let screenEngine = null;
  let rootAttrObserver = null;
  let bgRefreshTimer = null;

  function detectChromium() {
    try {
      const ua = navigator.userAgent || '';
      const isIpadDesktopUa = navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1;
      if (isIpadDesktopUa || /Firefox\/|FxiOS\/|CriOS\/|EdgiOS\/|OPiOS\/|iPhone|iPad|iPod/i.test(ua)) {
        return false;
      }
      if (navigator.userAgentData?.brands) {
        const hasBlink = navigator.userAgentData.brands.some((b) =>
          /Chrom|Edge|Opera|Android WebView/i.test(b.brand || ''),
        );
        if (hasBlink) return true;
      }
      return Boolean(window.chrome) || /Chrome\/|Chromium\/|Android.*AppleWebKit.*Version\//i.test(ua);
    } catch {
      return false;
    }
  }

  function sanitizeState(raw) {
    const p = raw && typeof raw === 'object' ? raw : {};
    const bgOn = p.bgDroplets !== undefined ? Boolean(p.bgDroplets) : (p.droplets !== undefined ? Boolean(p.droplets) : DEFAULTS.bgDroplets);
    const bgLvlRaw = p.bgDropletLevel ?? p.dropletLevel;
    return {
      enabled: Boolean(p.enabled),
      refraction: p.refraction === 'medium' ? 'medium' : 'high',
      backdropGlow: Math.min(100, Math.max(20, Number(p.backdropGlow) || DEFAULTS.backdropGlow)),
      heroDroplets: p.heroDroplets !== undefined ? Boolean(p.heroDroplets) : DEFAULTS.heroDroplets,
      heroDropletPlace: p.heroDropletPlace === 'scene' ? 'scene' : 'front',
      heroFrontMode: p.heroFrontMode === 'static' ? 'static' : 'live',
      heroRimDrip: p.heroRimDrip !== undefined ? Boolean(p.heroRimDrip) : DEFAULTS.heroRimDrip,
      heroDropletLevel: ['light', 'medium', 'heavy'].includes(p.heroDropletLevel) ? p.heroDropletLevel : DEFAULTS.heroDropletLevel,
      heroDropletMode: p.heroDropletMode === 'sync-rain' ? 'sync-rain' : 'always',
      bgDroplets: bgOn,
      bgDropletLevel: bgLvlRaw === 'light' ? 'light' : 'medium',
      screenDroplets: Boolean(p.screenDroplets),
      screenDropletMode: p.screenDropletMode === 'live' ? 'live' : 'static',
      screenDropletLevel: p.screenDropletLevel === 'medium' ? 'medium' : 'light',
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      state = raw ? sanitizeState(JSON.parse(raw)) : { ...DEFAULTS };
    } catch {
      state = { ...DEFAULTS };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }

  /* --------------------------------------------------------------------------
   * 1. PROCEDURAL SDF DISPLACEMENT MAPS & UI SVG OPTICAL FILTER BANK
   * -------------------------------------------------------------------------- */
  const sdfCache = new Map();

  function buildSdfMapDataUrl(w, h, radius, bezel) {
    const key = `${w}x${h}_${radius}_${bezel}`;
    if (sdfCache.has(key)) return sdfCache.get(key);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(w, h);
    const data = img.data;

    const hw = w * 0.5;
    const hh = h * 0.5;
    const r = Math.min(radius, hw, hh);
    const bx = hw - r;
    const by = hh - r;

    for (let y = 0; y < h; y++) {
      const py = y + 0.5 - hh;
      const ay = Math.abs(py);
      const qy = ay - by;
      for (let x = 0; x < w; x++) {
        const px = x + 0.5 - hw;
        const ax = Math.abs(px);
        const qx = ax - bx;

        const ox = Math.max(qx, 0);
        const oy = Math.max(qy, 0);
        const outLen = Math.hypot(ox, oy);
        const inDist = Math.min(Math.max(qx, qy), 0);
        const d = outLen + inDist - r;

        let rx = 128;
        let gy = 128;

        if (d < 0 && d > -bezel) {
          let nx = 0;
          let ny = 0;
          if (outLen > 1e-4) {
            nx = (ox / outLen) * (px < 0 ? -1 : 1);
            ny = (oy / outLen) * (py < 0 ? -1 : 1);
          } else if (qx > qy) {
            nx = px < 0 ? -1 : 1;
          } else {
            ny = py < 0 ? -1 : 1;
          }

          const t = 1 + d / bezel;
          const mag = Math.pow(Math.sin(t * Math.PI * 0.5), 1.55);
          rx = Math.max(0, Math.min(255, Math.round(128 - nx * mag * 124)));
          gy = Math.max(0, Math.min(255, Math.round(128 - ny * mag * 124)));
        }

        const idx = (y * w + x) * 4;
        data[idx] = rx;
        data[idx + 1] = gy;
        data[idx + 2] = 128;
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
    const url = canvas.toDataURL('image/png');
    sdfCache.set(key, url);
    return url;
  }

  function makeOpticalFilterSvg(id, mapUrl, scale, chromatic) {
    if (!chromatic) {
      return `
      <filter id="${id}" x="0%" y="0%" width="100%" height="100%" filterUnits="objectBoundingBox" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
        <feImage href="${mapUrl}" x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="dispMap"/>
        <feDisplacementMap in="SourceGraphic" in2="dispMap" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/>
      </filter>`;
    }
    const sR = (scale * 1.14).toFixed(1);
    const sG = scale.toFixed(1);
    const sB = (scale * 0.86).toFixed(1);
    return `
      <filter id="${id}" x="0%" y="0%" width="100%" height="100%" filterUnits="objectBoundingBox" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
        <feImage href="${mapUrl}" x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="dispMap"/>
        <feDisplacementMap in="SourceGraphic" in2="dispMap" scale="${sR}" xChannelSelector="R" yChannelSelector="G" result="dispR"/>
        <feColorMatrix in="dispR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chanR"/>
        <feDisplacementMap in="SourceGraphic" in2="dispMap" scale="${sG}" xChannelSelector="R" yChannelSelector="G" result="dispG"/>
        <feColorMatrix in="dispG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chanG"/>
        <feDisplacementMap in="SourceGraphic" in2="dispMap" scale="${sB}" xChannelSelector="R" yChannelSelector="G" result="dispB"/>
        <feColorMatrix in="dispB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="chanB"/>
        <feBlend in="chanR" in2="chanG" mode="screen" result="rg"/>
        <feBlend in="rg" in2="chanB" mode="screen"/>
      </filter>`;
  }

  function ensureSvgFilterBank(forceMount = false) {
    if (!isChromiumEngine) return;
    if (!state.enabled && !forceMount) {
      document.getElementById('chrono-lg-svg-defs')?.remove();
      return;
    }
    const chromatic = state.refraction === 'high';
    const mult = chromatic ? 1.0 : 0.65;
    const dockMap = buildSdfMapDataUrl(180, 36, 18, 10);
    const pillMap = buildSdfMapDataUrl(120, 48, 24, 14);
    const orbMap = buildSdfMapDataUrl(72, 72, 36, 22);
    const cardMap = buildSdfMapDataUrl(180, 100, 16, 10);

    let svgEl = document.getElementById('chrono-lg-svg-defs');
    if (!svgEl) {
      svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svgEl.id = 'chrono-lg-svg-defs';
      svgEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(svgEl);
    }
    svgEl.innerHTML = `<defs>
      ${makeOpticalFilterSvg('chrono-lg-dock', dockMap, 22 * mult, chromatic)}
      ${makeOpticalFilterSvg('chrono-lg-pill', pillMap, 26 * mult, chromatic)}
      ${makeOpticalFilterSvg('chrono-lg-orb', orbMap, 34 * mult, chromatic)}
      ${makeOpticalFilterSvg('chrono-lg-card', cardMap, 14 * mult, false)}
    </defs>`;
  }

  /* --------------------------------------------------------------------------
   * 2. SCENE-SYNCED AMBIENT REFRACTIVE BOKEH TEXTURE GENERATOR
   * -------------------------------------------------------------------------- */
  function readThemePaletteColors() {
    const cs = getComputedStyle(document.documentElement);
    const pick = (v, fb) => (cs.getPropertyValue(v) || '').trim() || fb;
    const isLight = document.documentElement.dataset.mode === 'light';
    const v20Prefs = window.ChronoV20?.getPrefs?.() || {};
    return {
      isLight,
      scene: v20Prefs.scene || 'rainroom',
      palette: v20Prefs.palette || 'cyan',
      bg: pick('--bg', isLight ? '#edf6fc' : '#060c18'),
      veil: pick('--veil', isLight ? '#e8f1fb' : '#101b40'),
      accent: pick('--accent', isLight ? '#0284c7' : '#38bdf8'),
      sky1: pick('--sky1', isLight ? '#7dd3fc' : '#132a4f'),
      sky2: pick('--sky2', isLight ? '#e0f2fe' : '#3b5b96'),
      sky3: pick('--sky3', isLight ? '#bae6fd' : '#1c3a66'),
    };
  }

  function hexOrCssToRgba(color, alpha) {
    if (!color) return `rgba(56,189,248,${alpha})`;
    const c = color.trim();
    if (c.startsWith('#')) {
      let h = c.slice(1);
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      if (h.length >= 6) {
        const r = parseInt(h.slice(0, 2), 16);
        const g = parseInt(h.slice(2, 4), 16);
        const b = parseInt(h.slice(4, 6), 16);
        return `rgba(${r},${g},${b},${alpha})`;
      }
    }
    return color;
  }

  function paintBokehBackdropTextures() {
    const W = 320;
    const H = 640;
    const info = readThemePaletteColors();
    const glowScale = Math.min(1, Math.max(0.2, state.backdropGlow / 100));

    const sceneOrbs = {
      city: ['#38bdf8', '#c084fc', '#fb923c', '#22d3ee', '#f472b6'],
      blossom: ['#f9a8d4', '#fda4af', '#fde68a', '#c4b5fd', '#fbcfe8'],
      coast: ['#22d3ee', '#38bdf8', '#fde68a', '#2dd4bf', '#60a5fa'],
      observatory: ['#818cf8', '#38bdf8', '#fde68a', '#a78bfa', '#67e8f9'],
      campus: ['#38bdf8', '#34d399', '#fbbf24', '#60a5fa', '#2dd4bf'],
      rainroom: ['#38bdf8', '#fbbf24', '#60a5fa', '#f97316', '#93c5fd'],
      cafe: ['#fbbf24', '#fb923c', '#38bdf8', '#f59e0b', '#fcd34d'],
      library: ['#c084fc', '#fbbf24', '#818cf8', '#f59e0b', '#60a5fa'],
      desk: ['#fb923c', '#38bdf8', '#fde047', '#60a5fa', '#f472b6'],
    };
    const orbs = sceneOrbs[info.scene] || sceneOrbs.rainroom;

    const makeCanvas = (blurPx) => {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const ctx = c.getContext('2d');

      const base = ctx.createLinearGradient(0, 0, W * 0.4, H);
      if (info.isLight) {
        base.addColorStop(0, '#e3f1fc');
        base.addColorStop(0.48, '#f4f9fe');
        base.addColorStop(1, '#dcebf9');
      } else {
        base.addColorStop(0, '#070f22');
        base.addColorStop(0.45, info.bg === '#000000' ? '#060c18' : info.bg);
        base.addColorStop(1, '#091428');
      }
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, W, H);

      const wash = [
        { x: W * 0.88, y: H * 0.16, r: W * 0.92, col: info.accent, a: (info.isLight ? 0.24 : 0.42) * glowScale },
        { x: W * 0.10, y: H * 0.46, r: W * 0.96, col: info.isLight ? orbs[0] : info.sky1, a: (info.isLight ? 0.26 : 0.48) * glowScale },
        { x: W * 0.85, y: H * 0.84, r: W * 0.88, col: info.isLight ? orbs[1] : info.sky2, a: (info.isLight ? 0.24 : 0.38) * glowScale },
      ];
      for (const w of wash) {
        const g = ctx.createRadialGradient(w.x, w.y, 0, w.x, w.y, w.r);
        g.addColorStop(0, hexOrCssToRgba(w.col, w.a));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }

      ctx.save();
      if (blurPx > 0 && 'filter' in ctx) ctx.filter = `blur(${blurPx}px)`;
      for (let i = 0; i < 20; i++) {
        const bx = ((i * 79 + 31) % 100) / 100 * W;
        const by = ((i * 53 + 17) % 100) / 100 * H;
        const br = (16 + ((i * 23) % 34)) * (blurPx > 0 ? 1.15 : 0.92);
        const col = orbs[i % orbs.length];
        const alpha = ((info.isLight ? 0.24 : 0.32) + (i % 4) * 0.06) * glowScale;
        const g = ctx.createRadialGradient(bx, by, br * 0.1, bx, by, br);
        g.addColorStop(0, hexOrCssToRgba(col, Math.min(0.85, alpha * 1.45)));
        g.addColorStop(0.65, hexOrCssToRgba(col, alpha * 0.55));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = info.isLight ? 'source-over' : 'screen';
      for (let j = 0; j < 3; j++) {
        const y0 = H * (0.14 + j * 0.34);
        const g = ctx.createLinearGradient(0, y0, W, y0 + 60);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(0.35, hexOrCssToRgba(orbs[j % orbs.length], (info.isLight ? 0.16 : 0.22) * glowScale));
        g.addColorStop(0.7, hexOrCssToRgba(orbs[(j + 2) % orbs.length], (info.isLight ? 0.14 : 0.18) * glowScale));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 22 + j * 6;
        ctx.beginPath();
        ctx.moveTo(-20, y0);
        ctx.quadraticCurveTo(W * 0.5, y0 + (j % 2 ? 48 : -44), W + 20, y0 + 30);
        ctx.stroke();
      }
      ctx.restore();
      return c;
    };

    return {
      blurCanvas: makeCanvas(12),
      sharpCanvas: makeCanvas(2),
      isLight: info.isLight,
    };
  }

  /* --------------------------------------------------------------------------
   * 3. ORGANIC COALESCING DROPLET PHYSICS SIMULATION (v3 — ZERO DOT CHAINS!)
   *    - Meandering sinuous slide tracks (never ruler-straight vertical!)
   *    - Sparse, randomized wake shedding with smooth evaporation (never • • • • columns!)
   *    - Optional onExitBottom(d) hook to feed Hero Bottom-Rim hanging coalescence
   * -------------------------------------------------------------------------- */
  function createDropletSimulation(getBounds, getConfig, hooks = {}) {
    const drops = [];
    let spawnAcc = 0;

    function randomNextTrail(cfg) {
      const base = cfg.minTrailStep ?? 26;
      return base + Math.random() * (base * 1.65);
    }

    function spawnBead(initial = false) {
      const b = getBounds();
      const cfg = getConfig();
      const bw = Math.max(24, b.right - b.left);
      const bh = Math.max(24, b.bottom - b.top);
      let x;
      if (cfg.edgeBias && Math.random() < cfg.edgeBias) {
        x = Math.random() < 0.5
          ? b.left + Math.random() * bw * 0.34
          : b.left + bw * 0.66 + Math.random() * bw * 0.34;
      } else if (cfg.rightBias && Math.random() < cfg.rightBias) {
        x = b.left + bw * 0.38 + Math.random() * bw * 0.62;
      } else {
        x = b.left + Math.random() * bw;
      }
      const isHero = initial && Math.random() < (cfg.heroChance ?? 0.14);
      const r = isHero
        ? cfg.heroMinR + Math.random() * (cfg.heroMaxR - cfg.heroMinR)
        : cfg.minR + Math.pow(Math.random(), 2.05) * (cfg.maxR - cfg.minR);
      return {
        x,
        y: initial ? b.top + Math.random() * bh : b.top + Math.random() * bh * 0.72,
        r,
        vx: 0,
        vy: isHero ? (cfg.initVyMin ?? 14) + Math.random() * (cfg.initVyRange ?? 22) : 0,
        growth: (cfg.growthScale ?? 1) * (0.08 + Math.random() * 0.24),
        pause: Math.random() * 2.4,
        trailDist: 0,
        nextTrailDist: randomNextTrail(cfg),
        wanderPhase: Math.random() * Math.PI * 2,
        wanderFreq: 0.032 + Math.random() * 0.036,
        wanderAmp: 9 + Math.random() * 14,
        age: initial ? 1 : 0,
        sliding: isHero,
        isWake: false,
        life: 999,
      };
    }

    function seed() {
      drops.length = 0;
      const cfg = getConfig();
      const n = Math.round(cfg.maxDrops * (cfg.seedRatio ?? 0.74));
      for (let i = 0; i < n; i++) drops.push(spawnBead(true));
    }

    function update(dt) {
      const b = getBounds();
      const cfg = getConfig();
      const cap = cfg.maxDrops;

      spawnAcc += dt * cfg.spawnRate;
      while (spawnAcc >= 1 && drops.length < cap) {
        spawnAcc -= 1;
        drops.push(spawnBead(false));
      }
      if (spawnAcc > 4) spawnAcc = 0;

      const slideThreshold = cfg.slideThreshold;
      const maxMergedR = cfg.maxMergedR;
      const wakeProb = cfg.wakeProb ?? 0.52;

      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];

        // Wake micro-beads evaporate gracefully so they NEVER form vertical dot chains
        if (d.isWake) {
          d.life -= dt;
          if (d.life <= 0) {
            drops.splice(i, 1);
            continue;
          }
          d.age = Math.min(0.72, d.life / 1.15);
          continue;
        }

        d.age = Math.min(1, d.age + dt * 2.2);

        if (!d.sliding && d.r < slideThreshold + 2.0) {
          d.r += d.growth * dt * (d.r < slideThreshold * 0.55 ? 0.55 : 0.92);
        }

        if (!d.sliding && d.r >= slideThreshold) {
          if (d.pause > 0) {
            d.pause -= dt;
          } else {
            d.sliding = true;
            d.vy = (cfg.initVyMin ?? 15) + (d.r - slideThreshold) * 4.8;
          }
        }

        if (d.sliding) {
          const grav = (cfg.gravBase ?? 28) + d.r * (cfg.gravScale ?? 5.0);
          d.vy = Math.min(cfg.maxVy ?? 230, d.vy + grav * dt);
          d.vy *= Math.pow(0.56, dt);

          // Organic sinuous wiggle along glass micro-texture (breaks ruler-straight columns!)
          const meander = Math.sin(d.y * d.wanderFreq + d.wanderPhase) * d.wanderAmp;
          d.vx = d.vx * Math.pow(0.22, dt) + (meander + (Math.random() - 0.5) * 34) * dt;

          const dy = d.vy * dt;
          const dx = d.vx * dt;
          d.x += dx;
          d.y += dy;
          d.trailDist += dy;

          if (d.vy < 13 && Math.random() < dt * 0.72) {
            d.sliding = false;
            d.pause = 0.6 + Math.random() * 2.2;
          }

          // Sparse, randomized, evaporating wake micro-bead (NEVER regular • • • • rows!)
          if (d.trailDist >= d.nextTrailDist && d.r > cfg.minTrailR) {
            d.trailDist = 0;
            d.nextTrailDist = randomNextTrail(cfg);
            if (Math.random() < wakeProb && drops.length < cap + 8) {
              const tr = cfg.trailMinR + Math.random() * (cfg.trailMaxR - cfg.trailMinR);
              const areaRemain = Math.max(cfg.minTrailR * cfg.minTrailR * 0.68, d.r * d.r - tr * tr * 0.42);
              d.r = Math.sqrt(areaRemain);
              const jitterX = (Math.random() - 0.5) * Math.max(3.6, d.r * 0.7);
              drops.push({
                x: d.x + jitterX,
                y: d.y - d.r * (1.2 + Math.random() * 0.45),
                r: tr,
                vx: 0,
                vy: 0,
                growth: 0,
                pause: 9,
                trailDist: 0,
                nextTrailDist: 999,
                wanderPhase: 0,
                wanderFreq: 0.04,
                wanderAmp: 0,
                age: 0.65,
                sliding: false,
                isWake: true,
                life: 1.8 + Math.random() * 2.2,
              });
            }
          }
        }

        // Bottom rim handover for Hero Rim-Drip physics!
        if (hooks.onExitBottom && d.sliding && d.y + d.r * 0.35 >= b.bottom - 1) {
          hooks.onExitBottom(d);
          drops.splice(i, 1);
          continue;
        }

        if (d.y - d.r * 1.5 > b.bottom + 10 || d.x < b.left - 24 || d.x > b.right + 24) {
          drops.splice(i, 1);
        }
      }

      // True coalescence (ไหลรวมตัว)
      for (let i = 0; i < drops.length; i++) {
        const a = drops[i];
        if (!a || a.isWake || (!a.sliding && a.r < slideThreshold * 0.68)) continue;
        for (let j = drops.length - 1; j >= 0; j--) {
          if (i === j) continue;
          const bDrop = drops[j];
          if (!bDrop) continue;
          const dx = a.x - bDrop.x;
          const dy = a.y - bDrop.y;
          const sumR = (a.r + bDrop.r) * 0.88;
          if (dx * dx + dy * dy < sumR * sumR) {
            const big = a.r >= bDrop.r ? a : bDrop;
            const small = a.r >= bDrop.r ? bDrop : a;
            const smallIdx = a.r >= bDrop.r ? j : i;
            const newArea = big.r * big.r + small.r * small.r * 0.82;
            big.r = Math.min(maxMergedR, Math.sqrt(newArea));
            big.x = big.x * 0.78 + small.x * 0.22;
            big.y = big.y * 0.72 + small.y * 0.28;
            big.sliding = true;
            big.isWake = false;
            big.life = 999;
            big.vy = Math.min(cfg.maxVy ?? 230, Math.max(big.vy, small.vy) + small.r * 4.0);
            big.age = 1;
            drops.splice(smallIdx, 1);
            if (smallIdx <= i) {
              i--;
              break;
            }
          }
        }
      }
    }

    return { drops, seed, update };
  }

  /* Shared WebGL2 shader helpers */
  function compileShader(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn('[ChronoGlassExp] Shader error:', gl.getShaderInfoLog(s));
      gl.deleteShader(s);
      return null;
    }
    return s;
  }

  function linkProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.warn('[ChronoGlassExp] Program link error:', gl.getProgramInfoLog(p));
      gl.deleteProgram(p);
      return null;
    }
    return p;
  }

  // Note: passes radius-attenuated height so tiny micro-beads don't glow like harsh white pinpoints!
  const DROP_DOME_VS = `#version 300 es
    layout(location=0) in vec2 aQuad;
    layout(location=1) in vec4 aDrop;
    uniform vec2 uRes;
    out vec2 vLocal;
    out float vStretch;
    out float vAlpha;
    out float vSizeFactor;
    void main() {
      float stretch = 1.0 + floor(aDrop.w) * 0.01;
      float alpha = fract(aDrop.w);
      if (alpha < 0.001) alpha = 1.0;
      vec2 rad = vec2(aDrop.z, aDrop.z * stretch);
      vec2 px = aDrop.xy + aQuad * rad;
      vec2 clip = (px / uRes) * 2.0 - 1.0;
      clip.y = -clip.y;
      gl_Position = vec4(clip, 0.0, 1.0);
      vLocal = aQuad;
      vStretch = stretch;
      vAlpha = alpha;
      vSizeFactor = clamp((aDrop.z - 1.2) / 5.5, 0.22, 1.0);
    }`;

  const DROP_DOME_FS = `#version 300 es
    precision highp float;
    in vec2 vLocal;
    in float vStretch;
    in float vAlpha;
    in float vSizeFactor;
    out vec4 fragColor;
    void main() {
      vec2 p = vLocal;
      if (p.y < 0.0 && vStretch > 1.02) {
        float taper = 1.0 + (-p.y) * (vStretch - 1.0) * 0.72;
        p.x *= taper;
      }
      float r2 = dot(p, p);
      if (r2 >= 1.0) discard;
      float r = sqrt(r2);
      float h = sqrt(max(0.0, 1.0 - r2)) * vSizeFactor;
      float edge = 1.0 - smoothstep(0.84, 1.0, r);
      vec2 n = p * (0.85 + 0.15 * r);
      fragColor = vec4(n * 0.5 + 0.5, h, edge * vAlpha);
    }`;

  const FULLSCREEN_VS = `#version 300 es
    layout(location=0) in vec2 aPos;
    out vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }`;

  function createLinearTex(gl) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  /* --------------------------------------------------------------------------
   * 4. FULL-SCREEN BACKGROUND WEBGL2 ENGINE (AURORA BACKDROP + BG DROPLETS)
   * -------------------------------------------------------------------------- */
  function createWebGL2BgEngine(hostEl) {
    const canvas = document.createElement('canvas');
    hostEl.appendChild(canvas);

    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'default',
      preserveDrawingBuffer: false,
    });

    let width = window.innerWidth || 390;
    let height = window.innerHeight || 844;
    const sim = createDropletSimulation(
      () => ({ left: 0, top: 0, right: width, bottom: height }),
      () => ({
        maxDrops: state.bgDropletLevel === 'light' ? 98 : 165,
        spawnRate: state.bgDropletLevel === 'light' ? 4.8 : 9.2,
        edgeBias: 0.62,
        heroChance: 0.12,
        heroMinR: 8.5,
        heroMaxR: 15.0,
        minR: 2.3,
        maxR: 9.5,
        slideThreshold: 9.4,
        maxMergedR: 18.0,
        minTrailR: 6.8,
        minTrailStep: 32,
        wakeProb: 0.48,
        trailMinR: 1.8,
        trailMaxR: 3.4,
      }),
    );
    sim.seed();

    if (!gl) {
      return createCanvas2DBgFallback(canvas, sim);
    }

    const compFS = `#version 300 es
      precision highp float;
      in vec2 vUv;
      uniform sampler2D uBlurTex;
      uniform sampler2D uSharpTex;
      uniform sampler2D uDropTex;
      uniform vec2 uTexel;
      uniform float uTime;
      uniform float uDropletsOn;
      uniform float uIsLight;
      out vec4 fragColor;

      void main() {
        vec2 drift = vec2(sin(uTime * 0.18) * 0.012, cos(uTime * 0.14) * 0.012);
        vec2 bgUv = clamp(vec2(vUv.x, 1.0 - vUv.y) + drift, 0.002, 0.998);
        vec3 baseCol = texture(uBlurTex, bgUv).rgb;

        if (uDropletsOn < 0.5) {
          fragColor = vec4(baseCol, 1.0);
          return;
        }

        vec2 dUv = vUv;
        vec4 drop = texture(uDropTex, dUv);
        float shadowSample = texture(uDropTex, dUv + vec2(-uTexel.x * 1.2, uTexel.y * 2.2)).a;
        float shadow = clamp(shadowSample - drop.a, 0.0, 1.0);
        baseCol *= (1.0 - shadow * (uIsLight > 0.5 ? 0.22 : 0.38));

        if (drop.a > 0.02) {
          vec2 n = drop.rg * 2.0 - 1.0;
          float nLen = clamp(length(n), 0.0, 1.0);
          float h = drop.b;
          float sizeAtten = clamp(h * 1.35, 0.28, 1.0);
          vec3 N = normalize(vec3(n.x, -n.y, max(0.18, h * 0.95)));

          vec2 refractOffset = vec2(-n.x, n.y) * (0.068 + h * 0.048);
          vec2 uvR = clamp(bgUv + refractOffset * 1.06, 0.002, 0.998);
          vec2 uvG = clamp(bgUv + refractOffset, 0.002, 0.998);
          vec2 uvB = clamp(bgUv + refractOffset * 0.94, 0.002, 0.998);
          vec3 refracted = vec3(
            texture(uSharpTex, uvR).r,
            texture(uSharpTex, uvG).g,
            texture(uSharpTex, uvB).b
          );

          refracted *= (uIsLight > 0.5 ? 1.06 : 1.16);

          float rimBand = smoothstep(0.54, 0.94, nLen);
          float bottomWeight = 0.68 + 0.32 * smoothstep(-0.2, 0.85, n.y);
          float darkRim = rimBand * bottomWeight * (uIsLight > 0.5 ? 0.82 : 0.78);
          refracted = mix(refracted, vec3(0.03, 0.05, 0.09), darkRim);

          vec3 L = normalize(vec3(-0.42, 0.58, 0.70));
          vec3 V = vec3(0.0, 0.0, 1.0);
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 46.0) * sizeAtten;
          float rimGlint = pow(max(dot(N, normalize(vec3(-0.5, 0.65, 0.35))), 0.0), 14.0) * smoothstep(0.35, 0.82, nLen) * sizeAtten;
          float caustic = pow(max(dot(N, normalize(vec3(0.38, -0.58, 0.45))), 0.0), 6.0) * smoothstep(0.25, 0.85, nLen) * sizeAtten;

          vec3 dropCol = refracted
            + vec3(0.95, 0.98, 1.0) * (spec * 0.88 + rimGlint * 0.25)
            + vec3(0.75, 0.90, 1.0) * (caustic * (uIsLight > 0.5 ? 0.20 : 0.26));

          baseCol = mix(baseCol, dropCol, smoothstep(0.04, 0.55, drop.a));
        }

        fragColor = vec4(baseCol, 1.0);
      }`;

    const dropProg = linkProgram(gl, DROP_DOME_VS, DROP_DOME_FS);
    const compProg = linkProgram(gl, FULLSCREEN_VS, compFS);
    if (!dropProg || !compProg) {
      return createCanvas2DBgFallback(canvas, sim);
    }

    const quadVerts = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
    const quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);

    const MAX_INST = 240;
    const instData = new Float32Array(MAX_INST * 4);
    const instBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
    gl.bufferData(gl.ARRAY_BUFFER, instData.byteLength, gl.DYNAMIC_DRAW);

    const dropVao = gl.createVertexArray();
    gl.bindVertexArray(dropVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);

    const compVao = gl.createVertexArray();
    gl.bindVertexArray(compVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    const blurTex = createLinearTex(gl);
    const sharpTex = createLinearTex(gl);
    const dropTex = createLinearTex(gl);
    const fbo = gl.createFramebuffer();

    let fboW = 200;
    let fboH = 420;
    let isLightBackdrop = false;

    const uploadBackdrop = () => {
      const { blurCanvas, sharpCanvas, isLight } = paintBokehBackdropTextures();
      isLightBackdrop = isLight;
      gl.bindTexture(gl.TEXTURE_2D, blurTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, blurCanvas);
      gl.bindTexture(gl.TEXTURE_2D, sharpTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sharpCanvas);
    };

    const resize = () => {
      width = Math.max(240, window.innerWidth || 390);
      height = Math.max(360, window.innerHeight || 844);
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      fboW = Math.max(160, Math.round(width * 0.55));
      fboH = Math.max(280, Math.round(height * 0.55));
      gl.bindTexture(gl.TEXTURE_2D, dropTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fboW, fboH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dropTex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };

    resize();
    uploadBackdrop();

    const uDropRes = gl.getUniformLocation(dropProg, 'uRes');
    const uBlur = gl.getUniformLocation(compProg, 'uBlurTex');
    const uSharp = gl.getUniformLocation(compProg, 'uSharpTex');
    const uDrop = gl.getUniformLocation(compProg, 'uDropTex');
    const uTexel = gl.getUniformLocation(compProg, 'uTexel');
    const uTime = gl.getUniformLocation(compProg, 'uTime');
    const uDropsOn = gl.getUniformLocation(compProg, 'uDropletsOn');
    const uIsLight = gl.getUniformLocation(compProg, 'uIsLight');

    let rafId = 0;
    let stopped = false;
    let lastTs = 0;
    let elapsed = 0;
    let hasRenderedOnce = false;

    const onResize = () => {
      if (!stopped) {
        resize();
        hasRenderedOnce = false;
      }
    };
    window.addEventListener('resize', onResize, { passive: true });

    const shouldPause = () => {
      if (stopped || !canvas.isConnected) return true;
      if (document.hidden) return true;
      if (
        hasRenderedOnce &&
        (document.documentElement.dataset.motion === 'off' ||
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
      ) {
        return true;
      }
      return false;
    };

    const drawFrame = (ts) => {
      if (stopped) return;
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      if (shouldPause()) {
        lastTs = 0;
        rafId = requestAnimationFrame(drawFrame);
        return;
      }

      hasRenderedOnce = true;
      elapsed += dt;

      if (state.bgDroplets) {
        sim.update(dt);
        const list = sim.drops;
        let count = 0;
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 0; i < list.length && count < MAX_INST; i++) {
            const d = list[i];
            const isLarge = d.sliding || d.r >= 8.5;
            if ((pass === 0 && isLarge) || (pass === 1 && !isLarge)) continue;
            const stretchSteps = d.sliding ? Math.min(55, Math.round(d.vy * 0.28)) : 0;
            const alpha = Math.max(0.02, Math.min(0.99, d.age));
            instData[count * 4] = d.x;
            instData[count * 4 + 1] = d.y;
            instData[count * 4 + 2] = d.r;
            instData[count * 4 + 3] = stretchSteps + alpha;
            count++;
          }
        }

        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.viewport(0, 0, fboW, fboH);
        gl.clearColor(0.5, 0.5, 0.0, 0.0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

        gl.useProgram(dropProg);
        gl.uniform2f(uDropRes, width, height);
        gl.bindVertexArray(dropVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, instData.subarray(0, count * 4));
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
        gl.disable(gl.BLEND);
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(compProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, blurTex);
      gl.uniform1i(uBlur, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, sharpTex);
      gl.uniform1i(uSharp, 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, dropTex);
      gl.uniform1i(uDrop, 2);
      gl.uniform2f(uTexel, 1 / fboW, 1 / fboH);
      gl.uniform1f(uTime, elapsed);
      gl.uniform1f(uDropsOn, state.bgDroplets ? 1.0 : 0.0);
      gl.uniform1f(uIsLight, isLightBackdrop ? 1.0 : 0.0);

      gl.bindVertexArray(compVao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);

    return {
      mode: 'webgl2',
      refreshBackdrop: uploadBackdrop,
      reseedDroplets: () => sim.seed(),
      stop: () => {
        stopped = true;
        if (rafId) cancelAnimationFrame(rafId);
        window.removeEventListener('resize', onResize);
        try {
          gl.deleteFramebuffer(fbo);
          gl.deleteTexture(blurTex);
          gl.deleteTexture(sharpTex);
          gl.deleteTexture(dropTex);
          gl.deleteBuffer(quadBuf);
          gl.deleteBuffer(instBuf);
          gl.deleteVertexArray(dropVao);
          gl.deleteVertexArray(compVao);
          gl.deleteProgram(dropProg);
          gl.deleteProgram(compProg);
          gl.getExtension('WEBGL_lose_context')?.loseContext();
        } catch {}
        canvas.remove();
      },
    };
  }

  function createCanvas2DBgFallback(canvas, sim) {
    const ctx = canvas.getContext('2d');
    let width = window.innerWidth || 390;
    let height = window.innerHeight || 844;
    let bg = paintBokehBackdropTextures();
    let rafId = 0;
    let stopped = false;
    let lastTs = 0;

    const resize = () => {
      width = Math.max(240, window.innerWidth || 390);
      height = Math.max(360, window.innerHeight || 844);
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const onResize = () => {
      if (!stopped) resize();
    };
    window.addEventListener('resize', onResize, { passive: true });

    const draw = (ts) => {
      if (stopped || !ctx) return;
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      if (document.hidden || document.documentElement.dataset.motion === 'off') {
        lastTs = 0;
        rafId = requestAnimationFrame(draw);
        return;
      }

      ctx.drawImage(bg.blurCanvas, 0, 0, width, height);
      if (state.bgDroplets) {
        sim.update(dt);
        for (const d of sim.drops) {
          const ry = d.r * (d.sliding ? 1.24 : 1.0);
          ctx.save();
          ctx.globalAlpha = d.age;
          ctx.fillStyle = 'rgba(0, 6, 18, 0.28)';
          ctx.beginPath();
          ctx.ellipse(d.x + 0.8, d.y + 1.8, d.r * 0.96, ry * 0.96, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = bg.isLight ? 'rgba(255,255,255,0.42)' : 'rgba(210,238,255,0.18)';
          ctx.strokeStyle = 'rgba(6, 12, 24, 0.72)';
          ctx.lineWidth = Math.max(0.9, d.r * 0.16);
          ctx.beginPath();
          ctx.ellipse(d.x, d.y, d.r, ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          ctx.beginPath();
          ctx.arc(d.x - d.r * 0.3, d.y - ry * 0.32, Math.max(0.7, d.r * 0.22), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);

    return {
      mode: 'canvas2d',
      refreshBackdrop: () => {
        bg = paintBokehBackdropTextures();
      },
      reseedDroplets: () => sim.seed(),
      stop: () => {
        stopped = true;
        if (rafId) cancelAnimationFrame(rafId);
        window.removeEventListener('resize', onResize);
        canvas.remove();
      },
    };
  }

  /* --------------------------------------------------------------------------
   * 5. SHARED REAL-DOM DROPLET NORMAL MAPS & MENISCUS SHADING (HERO FRONT + OUTER SCREEN)
   * -------------------------------------------------------------------------- */
  let cachedSingleDropNormalUri = null;

  function getSingleDropNormalUri() {
    if (cachedSingleDropNormalUri) return cachedSingleDropNormalUri;
    const S = 64;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    const data = img.data;
    const half = S * 0.5;

    for (let y = 0; y < S; y++) {
      const ny = (y + 0.5 - half) / half;
      for (let x = 0; x < S; x++) {
        const nx = (x + 0.5 - half) / half;
        const r = Math.hypot(nx, ny);
        const idx = (y * S + x) * 4;
        if (r < 1.0) {
          const bend = Math.pow(Math.sin(r * Math.PI * 0.5), 1.15);
          const edgeAlpha = r > 0.86 ? (1.0 - r) / 0.14 : 1.0;
          data[idx] = Math.max(0, Math.min(255, Math.round(128 + nx * bend * 124)));
          data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + ny * bend * 124)));
          data[idx + 2] = 128;
          data[idx + 3] = Math.max(0, Math.min(255, Math.round(edgeAlpha * 255)));
        } else {
          data[idx] = 128;
          data[idx + 1] = 128;
          data[idx + 2] = 128;
          data[idx + 3] = 0;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    cachedSingleDropNormalUri = c.toDataURL('image/png');
    return cachedSingleDropNormalUri;
  }

  function paintStaticNormalMapPng(drops, vw, vh, scale = 0.5) {
    const w = Math.max(120, Math.round(vw * scale));
    const h = Math.max(80, Math.round(vh * scale));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h);
    const data = img.data;

    for (let i = 0; i < data.length; i += 4) {
      data[i] = 128;
      data[i + 1] = 128;
      data[i + 2] = 128;
      data[i + 3] = 255;
    }

    for (const d of drops) {
      const cx = d.x * scale;
      const cy = d.y * scale;
      const rx = Math.max(1.5, d.r * scale);
      const ry = Math.max(1.5, (d.ry ?? d.r) * scale);
      const x0 = Math.max(0, Math.floor(cx - rx - 1));
      const x1 = Math.min(w - 1, Math.ceil(cx + rx + 1));
      const y0 = Math.max(0, Math.floor(cy - ry - 1));
      const y1 = Math.min(h - 1, Math.ceil(cy + ry + 1));

      for (let py = y0; py <= y1; py++) {
        const ny = (py + 0.5 - cy) / ry;
        for (let px = x0; px <= x1; px++) {
          const nx = (px + 0.5 - cx) / rx;
          const r = Math.hypot(nx, ny);
          if (r < 1.0) {
            const bend = Math.pow(Math.sin(r * Math.PI * 0.5), 1.15);
            const fade = r > 0.86 ? (1.0 - r) / 0.14 : 1.0;
            const idx = (py * w + px) * 4;
            data[idx] = Math.max(0, Math.min(255, Math.round(128 + nx * bend * 124 * fade)));
            data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + ny * bend * 124 * fade)));
            data[idx + 2] = 128;
            data[idx + 3] = 255;
          }
        }
      }
    }

    ctx.putImageData(img, 0, 0);
    return c.toDataURL('image/png');
  }

  function paintDropMeniscusShading(ctx, drops, vw, vh) {
    ctx.clearRect(0, 0, vw, vh);
    const isLight = document.documentElement.dataset.mode === 'light';

    // Pass 1: Soft directional contact shadows just below/right of each bead
    ctx.save();
    for (const d of drops) {
      const a = d.age ?? 1;
      if (a <= 0.04) continue;
      const ry = d.ry ?? d.r * (d.sliding ? 1.2 : 1.0);
      const sizeAtten = Math.min(1, Math.max(0.28, (d.r - 1.5) / 5.5));
      const offX = Math.max(0.6, d.r * 0.12);
      const offY = Math.max(1.1, ry * 0.22);
      ctx.fillStyle = isLight
        ? `rgba(12, 24, 48, ${(0.18 * a * sizeAtten).toFixed(3)})`
        : `rgba(0, 4, 14, ${(0.34 * a * sizeAtten).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(d.x + offX, d.y + offY, d.r * 0.98, ry * 0.96, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pass 2: Punch out 100% pure crystal interiors so shadow NEVER tints refracted real text!
    ctx.globalCompositeOperation = 'destination-out';
    for (const d of drops) {
      const a = d.age ?? 1;
      if (a <= 0.04) continue;
      const ry = d.ry ?? d.r * (d.sliding ? 1.2 : 1.0);
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, Math.max(0.5, d.r - 0.45), Math.max(0.5, ry - 0.45), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Pass 3: Dark TIR meniscus rim + subtle lower-right caustic glow + size-attenuated specular glint
    for (const d of drops) {
      const a = d.age ?? 1;
      if (a <= 0.04) continue;
      const ry = d.ry ?? d.r * (d.sliding ? 1.2 : 1.0);
      // Scale glint/rim smoothly by radius so tiny beads stay soft & natural on dark areas
      const sizeAtten = Math.min(1, Math.max(0.26, (d.r - 1.6) / 5.2));

      if (d.r >= 5.2) {
        const cg = ctx.createRadialGradient(
          d.x + d.r * 0.28,
          d.y + ry * 0.34,
          d.r * 0.05,
          d.x + d.r * 0.22,
          d.y + ry * 0.26,
          d.r * 0.72,
        );
        cg.addColorStop(0, `rgba(220, 245, 255, ${(0.22 * a * sizeAtten).toFixed(3)})`);
        cg.addColorStop(0.55, `rgba(200, 235, 255, ${(0.05 * a * sizeAtten).toFixed(3)})`);
        cg.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, d.r * 0.94, ry * 0.94, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const rimGrad = ctx.createLinearGradient(d.x - d.r, d.y - ry, d.x + d.r * 0.6, d.y + ry);
      rimGrad.addColorStop(0, `rgba(255, 255, 255, ${((isLight ? 0.60 : 0.42) * a * sizeAtten).toFixed(3)})`);
      rimGrad.addColorStop(0.45, `rgba(18, 28, 48, ${((isLight ? 0.36 : 0.46) * a * sizeAtten).toFixed(3)})`);
      rimGrad.addColorStop(1, `rgba(4, 10, 24, ${((isLight ? 0.68 : 0.78) * a * sizeAtten).toFixed(3)})`);
      ctx.strokeStyle = rimGrad;
      ctx.lineWidth = Math.max(0.75, Math.min(2.0, d.r * 0.14));
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, Math.max(0.5, d.r - 0.35), Math.max(0.5, ry - 0.35), 0, 0, Math.PI * 2);
      ctx.stroke();

      // WebKit / Safari outer-screen crystal dome Fresnel sheen (gives 3D water depth without SVG url())
      if (!isChromiumEngine && d.r >= 4.0) {
        const fg = ctx.createRadialGradient(
          d.x - d.r * 0.15,
          d.y - ry * 0.18,
          d.r * 0.15,
          d.x,
          d.y,
          d.r,
        );
        fg.addColorStop(0, `rgba(255, 255, 255, ${(0.04 * a * sizeAtten).toFixed(3)})`);
        fg.addColorStop(0.68, `rgba(195, 232, 255, ${(0.08 * a * sizeAtten).toFixed(3)})`);
        fg.addColorStop(0.92, `rgba(255, 255, 255, ${((isLight ? 0.32 : 0.22) * a * sizeAtten).toFixed(3)})`);
        fg.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, Math.max(0.5, d.r - 0.6), Math.max(0.5, ry - 0.6), 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft size-scaled top-left specular highlight (never glowing harsh pinpoints on tiny beads!)
      const sx = d.x - d.r * 0.32;
      const sy = d.y - ry * 0.34;
      const sr = Math.max(0.7, d.r * 0.19);
      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr * 1.45);
      sg.addColorStop(0, `rgba(255, 255, 255, ${(0.92 * a * sizeAtten).toFixed(3)})`);
      sg.addColorStop(0.55, `rgba(255, 255, 255, ${(0.38 * a * sizeAtten).toFixed(3)})`);
      sg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, sr * 1.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /* iOS / Safari / WebKit Hero Full-Card Composite Snapshot (Scene + Exact Live Hero Text) */
  function paintHeroTextOntoCanvas(heroEl, canvas, baseW, baseH) {
    if (!heroEl || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const heroRect = heroEl.getBoundingClientRect();
    if (!heroRect.width || !heroRect.height) return;
    const sx = canvas.width / Math.max(1, baseW);
    const sy = canvas.height / Math.max(1, baseH);

    ctx.save();
    ctx.scale(sx, sy);

    const drawRoundRect = (x, y, w, h, r) => {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
    };

    // 1. Status pill background & live dot
    const statusEl = heroEl.querySelector('.v20-hero-status');
    if (statusEl) {
      const r = statusEl.getBoundingClientRect();
      const cs = getComputedStyle(statusEl);
      drawRoundRect(r.left - heroRect.left, r.top - heroRect.top, r.width, r.height, r.height * 0.5);
      ctx.fillStyle = cs.backgroundColor || 'rgba(8,16,36,0.45)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      const dotEl = statusEl.querySelector('.v20-dot');
      if (dotEl) {
        const dr = dotEl.getBoundingClientRect();
        ctx.fillStyle = getComputedStyle(dotEl).backgroundColor || '#4adcf0';
        ctx.beginPath();
        ctx.arc(dr.left - heroRect.left + dr.width * 0.5, dr.top - heroRect.top + dr.height * 0.5, dr.width * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Progress bar track + fill (when class is live)
    const meterEl = heroEl.querySelector('.v20-hero-meter');
    if (meterEl) {
      const mr = meterEl.getBoundingClientRect();
      drawRoundRect(mr.left - heroRect.left, mr.top - heroRect.top, mr.width, mr.height, mr.height * 0.5);
      ctx.fillStyle = getComputedStyle(meterEl).backgroundColor || 'rgba(255,255,255,0.2)';
      ctx.fill();
      const fillEl = meterEl.querySelector('span');
      if (fillEl) {
        const fr = fillEl.getBoundingClientRect();
        if (fr.width > 0.5) {
          drawRoundRect(fr.left - heroRect.left, fr.top - heroRect.top, fr.width, fr.height, fr.height * 0.5);
          ctx.fillStyle = getComputedStyle(fillEl).backgroundColor || '#4adcf0';
          ctx.fill();
        }
      }
    }

    // 3. Paint all visible text nodes inside .v20-hero-text at exact Range client rects!
    const textRoot = heroEl.querySelector('.v20-hero-text');
    if (textRoot && typeof document.createTreeWalker === 'function') {
      const walker = document.createTreeWalker(textRoot, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const raw = node.nodeValue || '';
        const text = raw.replace(/\u200B/g, '').trim();
        if (!text) continue;
        const parent = node.parentElement;
        if (!parent) continue;
        const cs = getComputedStyle(parent);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;

        ctx.font = `${cs.fontWeight || '600'} ${cs.fontSize || '14px'} ${cs.fontFamily || 'sans-serif'}`;
        ctx.fillStyle = cs.color || '#ffffff';
        ctx.textBaseline = 'top';

        try {
          const range = document.createRange();
          range.selectNodeContents(node);
          const rects = range.getClientRects();
          if (rects.length <= 1) {
            const tr = rects[0] || parent.getBoundingClientRect();
            const x = tr.left - heroRect.left;
            const y = tr.top - heroRect.top + (tr.height - parseFloat(cs.fontSize || '14')) * 0.25;
            ctx.fillText(text, x, y, Math.max(20, tr.width + 8));
          } else {
            // Multi-line Thai/English title: wrap cleanly across parent width
            const pr = parent.getBoundingClientRect();
            const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize || '18') * 1.4;
            const words = raw.split(/(\s+|\u200B)/).filter(Boolean);
            let line = '';
            let ly = pr.top - heroRect.top + 1;
            const lx = pr.left - heroRect.left;
            const maxW = Math.max(40, pr.width);
            for (const w of words) {
              const cleanW = w.replace(/\u200B/g, '');
              const test = line + cleanW;
              if (line && ctx.measureText(test).width > maxW + 2) {
                ctx.fillText(line.trim(), lx, ly);
                line = cleanW.trimStart();
                ly += lh;
              } else {
                line = test;
              }
            }
            if (line.trim()) ctx.fillText(line.trim(), lx, ly);
          }
        } catch {
          const pr = parent.getBoundingClientRect();
          ctx.fillText(text, pr.left - heroRect.left, pr.top - heroRect.top);
        }
      }
    }

    ctx.restore();
  }

  function createWebGL2HeroFrontRenderer(canvas) {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'default',
      preserveDrawingBuffer: false,
    });
    if (!gl) return null;

    const compFS = `#version 300 es
      precision highp float;
      in vec2 vUv;
      uniform sampler2D uCardTex;
      uniform sampler2D uDropTex;
      uniform vec2 uTexel;
      uniform float uIsLight;
      out vec4 fragColor;

      void main() {
        vec2 dUv = vUv;
        vec2 cardUv = vec2(vUv.x, 1.0 - vUv.y);
        vec4 drop = texture(uDropTex, dUv);

        float shadowSample = texture(uDropTex, dUv + vec2(-uTexel.x * 1.1, uTexel.y * 2.0)).a;
        float shadowA = clamp(shadowSample - drop.a, 0.0, 1.0) * (uIsLight > 0.5 ? 0.22 : 0.42);
        vec4 outCol = vec4(0.0, 0.0, 0.0, shadowA);

        if (drop.a > 0.02) {
          vec2 n = drop.rg * 2.0 - 1.0;
          float nLen = clamp(length(n), 0.0, 1.0);
          float h = drop.b;
          float sizeAtten = clamp(h * 1.4, 0.26, 1.0);
          vec3 N = normalize(vec3(n.x, -n.y, max(0.18, h * 0.95)));

          // Convex water-bead lens bending REAL Hero text + scene with subtle RGB chromatic dispersion!
          vec2 refractOffset = vec2(n.x, -n.y) * (0.046 + h * 0.036);
          vec2 uvR = clamp(cardUv + refractOffset * 1.06, 0.002, 0.998);
          vec2 uvG = clamp(cardUv + refractOffset, 0.002, 0.998);
          vec2 uvB = clamp(cardUv + refractOffset * 0.94, 0.002, 0.998);
          vec3 refracted = vec3(
            texture(uCardTex, uvR).r,
            texture(uCardTex, uvG).g,
            texture(uCardTex, uvB).b
          );

          refracted *= (uIsLight > 0.5 ? 1.06 : 1.16);

          float rimBand = smoothstep(0.56, 0.95, nLen);
          float bottomWeight = 0.65 + 0.35 * smoothstep(-0.2, 0.85, n.y);
          float darkRim = rimBand * bottomWeight * (uIsLight > 0.5 ? 0.68 : 0.78);
          refracted = mix(refracted, vec3(0.02, 0.04, 0.09), darkRim);

          vec3 L = normalize(vec3(-0.42, 0.58, 0.70));
          vec3 V = vec3(0.0, 0.0, 1.0);
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 42.0) * sizeAtten;
          float rimGlint = pow(max(dot(N, normalize(vec3(-0.5, 0.65, 0.35))), 0.0), 14.0) * smoothstep(0.35, 0.82, nLen) * sizeAtten;
          float caustic = pow(max(dot(N, normalize(vec3(0.38, -0.58, 0.45))), 0.0), 5.5) * smoothstep(0.25, 0.86, nLen) * sizeAtten;

          vec3 dropCol = refracted
            + vec3(0.96, 0.99, 1.0) * (spec * 0.92 + rimGlint * 0.28)
            + vec3(0.76, 0.92, 1.0) * (caustic * (uIsLight > 0.5 ? 0.22 : 0.30));

          float da = smoothstep(0.04, 0.48, drop.a);
          outCol.rgb = dropCol * da + outCol.rgb * (1.0 - da);
          outCol.a = da + outCol.a * (1.0 - da);
        }

        fragColor = outCol;
      }`;

    const dropProg = linkProgram(gl, DROP_DOME_VS, DROP_DOME_FS);
    const compProg = linkProgram(gl, FULLSCREEN_VS, compFS);
    if (!dropProg || !compProg) return null;

    const quadVerts = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
    const quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);

    const MAX_INST = 96;
    const instData = new Float32Array(MAX_INST * 4);
    const instBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
    gl.bufferData(gl.ARRAY_BUFFER, instData.byteLength, gl.DYNAMIC_DRAW);

    const dropVao = gl.createVertexArray();
    gl.bindVertexArray(dropVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);

    const compVao = gl.createVertexArray();
    gl.bindVertexArray(compVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    const cardTex = createLinearTex(gl);
    const dropTex = createLinearTex(gl);
    const fbo = gl.createFramebuffer();

    const uDropRes = gl.getUniformLocation(dropProg, 'uRes');
    const uCard = gl.getUniformLocation(compProg, 'uCardTex');
    const uDrop = gl.getUniformLocation(compProg, 'uDropTex');
    const uTexel = gl.getUniformLocation(compProg, 'uTexel');
    const uIsLight = gl.getUniformLocation(compProg, 'uIsLight');

    let fboW = 240;
    let fboH = 140;
    let isLightMode = false;

    return {
      resize(w, h, dpr) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        fboW = Math.max(140, Math.round(w * 0.8));
        fboH = Math.max(90, Math.round(h * 0.8));
        gl.bindTexture(gl.TEXTURE_2D, dropTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fboW, fboH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dropTex, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      },
      uploadTexture(srcCanvas, isLight) {
        if (!srcCanvas) return;
        isLightMode = Boolean(isLight);
        gl.bindTexture(gl.TEXTURE_2D, cardTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);
      },
      render(drops, w, h) {
        let count = 0;
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 0; i < drops.length && count < MAX_INST; i++) {
            const d = drops[i];
            const isLarge = d.sliding || d.r >= 6.4;
            if ((pass === 0 && isLarge) || (pass === 1 && !isLarge)) continue;
            const stretchSteps = d.sliding ? Math.min(48, Math.round((d.vy || 0) * 0.28)) : 0;
            const alpha = Math.max(0.02, Math.min(0.99, d.age ?? 1));
            instData[count * 4] = d.x;
            instData[count * 4 + 1] = d.y;
            instData[count * 4 + 2] = d.r;
            instData[count * 4 + 3] = stretchSteps + alpha;
            count++;
          }
        }

        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.viewport(0, 0, fboW, fboH);
        gl.clearColor(0.5, 0.5, 0.0, 0.0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

        gl.useProgram(dropProg);
        gl.uniform2f(uDropRes, w, h);
        gl.bindVertexArray(dropVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, instData.subarray(0, count * 4));
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
        gl.disable(gl.BLEND);

        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(compProg);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, cardTex);
        gl.uniform1i(uCard, 0);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, dropTex);
        gl.uniform1i(uDrop, 1);
        gl.uniform2f(uTexel, 1 / fboW, 1 / fboH);
        gl.uniform1f(uIsLight, isLightMode ? 1.0 : 0.0);

        gl.bindVertexArray(compVao);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
      destroy() {
        try {
          gl.deleteFramebuffer(fbo);
          gl.deleteTexture(cardTex);
          gl.deleteTexture(dropTex);
          gl.deleteBuffer(quadBuf);
          gl.deleteBuffer(instBuf);
          gl.deleteVertexArray(dropVao);
          gl.deleteVertexArray(compVao);
          gl.deleteProgram(dropProg);
          gl.deleteProgram(compProg);
          gl.getExtension('WEBGL_lose_context')?.loseContext();
        } catch {}
      },
    };
  }

  /* --------------------------------------------------------------------------
   * 6A. HERO CARD FRONT-GLASS DROPLET ENGINE (BETA 15 v3 — OPTION 1A + OPTION B RIM DRIP!)
   *     - Clings to outermost front glass of .v20-hero (z:3/4 ABOVE .v20-hero-text z:2)
   *     - Android/Chromium: real SVG <feDisplacementMap> refraction + Canvas 2D rim
   *     - iOS/Safari/WebKit: WebGL2 transparent refraction of live Hero Scene+Text composite!
   *     - Option B Rim-Drip: Bottom-rim hanging coalescence -> gravity fall -> micro-splash!
   * -------------------------------------------------------------------------- */
  function generateNaturalHeroDrops(w, h, level) {
    const targetCount = level === 'light' ? 18 : level === 'heavy' ? 42 : 28;
    const out = [];
    const heroCount = level === 'light' ? 5 : level === 'heavy' ? 11 : 8;

    let attempts = 0;
    while (out.length < heroCount && attempts < 220) {
      attempts++;
      const r = 8.2 + Math.random() * 6.8;
      const ry = r * (1.0 + Math.random() * 0.16);
      const x = r + 10 + Math.random() * Math.max(40, w - (r + 10) * 2);
      const y = r + 8 + Math.random() * Math.max(30, h - (r + 8) * 2);
      let overlaps = false;
      for (const o of out) {
        if (Math.hypot(x - o.x, y - o.y) < r + o.r + 10) {
          overlaps = true;
          break;
        }
      }
      if (!overlaps) out.push({ x, y, r, ry, age: 1 });
    }

    attempts = 0;
    while (out.length < targetCount && attempts < 480) {
      attempts++;
      const r = 2.4 + Math.pow(Math.random(), 1.85) * 6.6;
      const ry = r * (1.0 + Math.random() * 0.12);
      const x = r + 6 + Math.random() * Math.max(20, w - (r + 6) * 2);
      const y = r + 6 + Math.random() * Math.max(20, h - (r + 6) * 2);
      let overlaps = false;
      for (const o of out) {
        if (Math.hypot(x - o.x, y - o.y) < r + o.r + 4.5) {
          overlaps = true;
          break;
        }
      }
      if (!overlaps) out.push({ x, y, r, ry, age: 1 });
    }
    return out;
  }

  function createHeroFrontDropletEngine(heroEl, sceneId) {
    const containerEl = heroEl.parentElement;
    let width = Math.max(160, Math.round(heroEl.offsetWidth || 356));
    let height = Math.max(100, Math.round(heroEl.offsetHeight || 196));
    let splashTargetY = height + 72;
    let hasSplashCard = false;
    let dripCanvasH = height + 110;

    let stopped = false;
    let rafId = 0;
    let lastTs = 0;
    let svgSyncAcc = 0;
    let ambientDripAcc = 0;
    let clockTime = 0;
    let slotEls = [];
    let staticDrops = [];

    // Option B: Hero Bottom-Rim Hanging Coalescence -> Gravity Fall -> First-Card Micro-Splash
    const rimBeads = [];
    const fallingDrops = [];
    const splashes = [];
    const ripples = [];

    let refractEl = null;
    if (isChromiumEngine) {
      refractEl = document.createElement('div');
      refractEl.className = 'chrono-hero-front-refract';
      refractEl.setAttribute('aria-hidden', 'true');
      heroEl.appendChild(refractEl);
    }

    const shadeCanvas = document.createElement('canvas');
    shadeCanvas.className = 'chrono-hero-front-shade';
    shadeCanvas.setAttribute('aria-hidden', 'true');
    heroEl.appendChild(shadeCanvas);

    // On iOS Safari / iPadOS / WebKit (which lacks backdrop-filter: url()), render REAL
    // optical refraction of Hero Scene + Live Hero Text via transparent WebGL2 on shadeCanvas!
    const glFront = !isChromiumEngine ? createWebGL2HeroFrontRenderer(shadeCanvas) : null;
    const shadeCtx = glFront ? null : shadeCanvas.getContext('2d');
    let cardTexSeq = 0;
    let cardTexRefreshAcc = 0;

    const dripCanvas = document.createElement('canvas');
    dripCanvas.className = 'chrono-hero-drip-canvas';
    dripCanvas.setAttribute('aria-hidden', 'true');
    if (containerEl) containerEl.appendChild(dripCanvas);
    const dripCtx = dripCanvas.getContext('2d');

    let svgEl = null;
    if (isChromiumEngine) {
      document.getElementById('chrono-hero-front-svg')?.remove();
      svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svgEl.id = 'chrono-hero-front-svg';
      svgEl.setAttribute('aria-hidden', 'true');
      svgEl.style.cssText = 'position:fixed;width:0;height:0;pointer-events:none;opacity:0;overflow:hidden;';
      document.body.appendChild(svgEl);
    }

    const measureSplashTarget = () => {
      const heroRect = heroEl.getBoundingClientRect();
      width = Math.max(160, Math.round(heroRect.width || heroEl.offsetWidth || 356));
      height = Math.max(100, Math.round(heroRect.height || heroEl.offsetHeight || 196));

      hasSplashCard = false;
      splashTargetY = height + 82;
      if (containerEl) {
        const contRect = containerEl.getBoundingClientRect();
        // Find the top glass bezel of the first visible card directly below Hero in Today view
        const candidate =
          document.querySelector('#today-schedule-mini .v20-class-card') ||
          document.querySelector('#today-schedule-mini .glass-card') ||
          document.querySelector('#v20-home-feed .glass-card');
        if (candidate && candidate.offsetParent) {
          const cRect = candidate.getBoundingClientRect();
          const relY = cRect.top - contRect.top;
          if (relY > height + 16 && relY < height + 210) {
            splashTargetY = relY + 1;
            hasSplashCard = true;
          }
        }
      }
      dripCanvasH = Math.ceil(splashTargetY + 42);
    };

    const refreshWebGLCardComposite = () => {
      if (!glFront || stopped) return;
      const isLight = document.documentElement.dataset.mode === 'light';
      // Instant gradient + live Hero text fallback so frame 0 refracts real text immediately!
      const fb = paintHeroFallbackCanvas(Math.round(width * 1.5), Math.round(height * 1.5));
      paintHeroTextOntoCanvas(heroEl, fb, width, height);
      glFront.uploadTexture(fb, isLight);

      const mySeq = ++cardTexSeq;
      if (typeof window.ChronoV20?.renderHeroSceneCanvas === 'function') {
        window.ChronoV20.renderHeroSceneCanvas(sceneId, Math.round(width * 1.5), Math.round(height * 1.5), {
          bgOnly: false,
          applyHeroMask: true,
        }).then((snap) => {
          if (stopped || mySeq !== cardTexSeq || !snap) return;
          paintHeroTextOntoCanvas(heroEl, snap, width, height);
          glFront.uploadTexture(snap, document.documentElement.dataset.mode === 'light');
          if (state.heroFrontMode === 'static') {
            glFront.render(staticDrops, width, height);
          }
        }).catch(() => {});
      }
    };

    const resizeCanvases = () => {
      measureSplashTarget();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (glFront) {
        glFront.resize(width, height, dpr);
      } else {
        shadeCanvas.width = Math.round(width * dpr);
        shadeCanvas.height = Math.round(height * dpr);
        shadeCtx?.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      dripCanvas.style.height = `${dripCanvasH}px`;
      dripCanvas.width = Math.round(width * dpr);
      dripCanvas.height = Math.round(dripCanvasH * dpr);
      dripCtx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const catchOnBottomRim = (x, r) => {
      if (!state.heroRimDrip || state.heroFrontMode !== 'live') return;
      // Keep strictly along the straight bottom edge inside the 24px rounded corners
      const safeX = Math.max(28, Math.min(width - 28, x));
      let merged = false;
      for (const rb of rimBeads) {
        if (Math.abs(rb.x - safeX) < 20) {
          const newArea = rb.r * rb.r + r * r * 0.68;
          rb.r = Math.min(7.2, Math.sqrt(newArea));
          rb.x = Math.max(28, Math.min(width - 28, rb.x * 0.72 + safeX * 0.28));
          rb.wobble = 1.0;
          merged = true;
          break;
        }
      }
      if (!merged && rimBeads.length < 7) {
        rimBeads.push({
          x: safeX,
          r: Math.max(2.3, Math.min(4.6, r * 0.62)),
          sag: 0,
          wobble: 0.75,
          dwell: 0,
          alpha: 0.35,
        });
      }
    };

    const seedInitialRimBeads = () => {
      rimBeads.length = 0;
      fallingDrops.length = 0;
      splashes.length = 0;
      ripples.length = 0;
      if (!state.heroRimDrip || state.heroFrontMode !== 'live') return;
      const slots = [0.22, 0.56, 0.78];
      slots.forEach((f, idx) => {
        rimBeads.push({
          x: Math.max(30, Math.min(width - 30, width * f + (Math.random() - 0.5) * 24)),
          r: idx === 1 ? 4.3 : 2.6 + Math.random() * 1.1,
          sag: idx === 1 ? 2.6 : 0.6,
          wobble: 0.3,
          dwell: 0,
          alpha: 1,
        });
      });
    };

    const sim = createDropletSimulation(
      () => ({ left: 8, top: 8, right: width - 8, bottom: height - 2 }),
      () => {
        const lvl = state.heroDropletLevel;
        return {
          maxDrops: lvl === 'light' ? 20 : lvl === 'heavy' ? 42 : 30,
          spawnRate: lvl === 'light' ? 2.2 : lvl === 'heavy' ? 5.6 : 3.6,
          edgeBias: 0,
          rightBias: 0, // Natural uniform distribution across Hero card
          heroChance: 0.28,
          heroMinR: 7.4,
          heroMaxR: 12.6,
          minR: 2.4,
          maxR: 7.6,
          slideThreshold: 7.8,
          maxMergedR: 14.2,
          minTrailR: 5.8,
          minTrailStep: 28,
          wakeProb: 0.44,
          trailMinR: 1.6,
          trailMaxR: 2.8,
          initVyMin: 12,
          initVyRange: 16,
          gravBase: 22,
          gravScale: 3.8,
          maxVy: 135,
          growthScale: 0.9,
        };
      },
      {
        onExitBottom: (d) => catchOnBottomRim(d.x, d.r),
      },
    );

    const dispScale = () => (state.refraction === 'high' ? 30 : 22);

    const buildStatic = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      resizeCanvases();
      heroEl.dataset.heroDrops = 'front-static';
      staticDrops = generateNaturalHeroDrops(width, height, state.heroDropletLevel);
      if (svgEl) {
        const pngUri = paintStaticNormalMapPng(staticDrops, width, height, 0.75);
        svgEl.innerHTML = `<defs>
          <filter id="chrono-hero-front-static" x="0" y="0" width="${width}" height="${height}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
            <feImage href="${pngUri}" x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="none" result="dispMap"/>
            <feDisplacementMap in="SourceGraphic" in2="dispMap" scale="${dispScale()}" xChannelSelector="R" yChannelSelector="G"/>
          </filter>
        </defs>`;
      }
      slotEls = [];
      if (glFront) {
        refreshWebGLCardComposite();
        glFront.render(staticDrops, width, height);
      } else if (shadeCtx) {
        paintDropMeniscusShading(shadeCtx, staticDrops, width, height);
      }
      dripCtx?.clearRect(0, 0, width, dripCanvasH);
    };

    const buildLiveFilter = () => {
      resizeCanvases();
      heroEl.dataset.heroDrops = 'front-live';
      slotEls = [];
      if (glFront) {
        refreshWebGLCardComposite();
      } else if (svgEl) {
        const singleUri = getSingleDropNormalUri();
        let imgs = '';
        let merges = '<feMergeNode in="neutral"/>';
        for (let i = 0; i < HERO_FRONT_LIVE_POOL; i++) {
          imgs += `<feImage id="chrono-hf-slot-${i}" href="${singleUri}" x="0" y="0" width="0" height="0" preserveAspectRatio="none" result="d${i}"/>`;
          merges += `<feMergeNode in="d${i}"/>`;
        }
        svgEl.innerHTML = `<defs>
          <filter id="chrono-hero-front-live" x="0" y="0" width="${width}" height="${height}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
            <feFlood flood-color="rgb(128,128,128)" result="neutral"/>
            ${imgs}
            <feMerge result="dispMap">${merges}</feMerge>
            <feDisplacementMap in="SourceGraphic" in2="dispMap" scale="${dispScale()}" xChannelSelector="R" yChannelSelector="G"/>
          </filter>
        </defs>`;
        for (let i = 0; i < HERO_FRONT_LIVE_POOL; i++) {
          const el = svgEl.querySelector(`#chrono-hf-slot-${i}`);
          if (el) slotEls.push(el);
        }
      }
    };

    const updateRimDripPhysics = (dt) => {
      if (!state.heroRimDrip || state.heroFrontMode !== 'live') {
        rimBeads.length = 0;
        fallingDrops.length = 0;
        splashes.length = 0;
        ripples.length = 0;
        return;
      }

      // Gentle ambient moisture feed along the bottom bezel so hanging beads gradually swell & drip
      ambientDripAcc += dt;
      const feedInterval = state.heroDropletLevel === 'heavy' ? 1.5 : state.heroDropletLevel === 'light' ? 3.2 : 2.2;
      if (ambientDripAcc >= feedInterval) {
        ambientDripAcc = 0;
        if (rimBeads.length > 0) {
          const pick = rimBeads[Math.floor(Math.random() * rimBeads.length)];
          pick.r = Math.min(7.2, Math.sqrt(pick.r * pick.r + 3.6));
          pick.wobble = Math.max(pick.wobble, 0.55);
        } else {
          catchOnBottomRim(36 + Math.random() * Math.max(40, width - 72), 4.2);
        }
      }

      // 1. Update hanging pendant beads on Hero's bottom bezel
      const dripThreshold = 4.85;
      for (let i = rimBeads.length - 1; i >= 0; i--) {
        const rb = rimBeads[i];
        rb.alpha = Math.min(1, rb.alpha + dt * 3.0);
        rb.wobble = Math.max(0, rb.wobble - dt * 2.2);

        const fullness = Math.max(0, (rb.r - 2.4) / (dripThreshold - 2.4));
        const targetSag = Math.pow(Math.min(1.25, fullness), 1.55) * 6.8;
        rb.sag += (targetSag - rb.sag) * Math.min(1, dt * 7);

        if (rb.r >= dripThreshold) {
          rb.dwell += dt;
          if (rb.dwell >= 0.34) {
            // Surface tension snaps -> release falling water drop!
            fallingDrops.push({
              x: rb.x,
              y: height + rb.sag + rb.r * 0.45,
              r: rb.r * 0.76,
              vy: 34 + Math.random() * 16,
              alpha: 1,
            });
            // Keep a small residual wetting bead on the glass rim
            rb.r = 1.9 + Math.random() * 0.5;
            rb.sag = 0.2;
            rb.dwell = 0;
            rb.wobble = 0.9;
          }
        }
      }

      // 2. Update gravity-falling drops -> Option B impact splash on first class card top bezel!
      for (let i = fallingDrops.length - 1; i >= 0; i--) {
        const fd = fallingDrops[i];
        fd.vy = Math.min(540, fd.vy + 680 * dt);
        fd.y += fd.vy * dt;

        if (fd.y + fd.r >= splashTargetY) {
          if (hasSplashCard) {
            // Delicate crystal crown micro-splash along top glass edge of first class card!
            const count = 5 + Math.floor(Math.random() * 4);
            for (let k = 0; k < count; k++) {
              const dir = k < count / 2 ? -1 : 1;
              const spread = 0.35 + Math.random() * 0.95;
              splashes.push({
                x: fd.x + (Math.random() - 0.5) * 4,
                y: splashTargetY - 1,
                vx: dir * (22 + spread * 54),
                vy: -(48 + Math.random() * 68),
                r: 0.95 + Math.random() * 1.25,
                life: 0,
                maxLife: 0.30 + Math.random() * 0.18,
              });
            }
            ripples.push({
              x: fd.x,
              y: splashTargetY,
              life: 0,
              maxLife: 0.34,
              maxRx: 13 + fd.r * 1.4,
            });
          }
          fallingDrops.splice(i, 1);
        } else if (!hasSplashCard && fd.y > height + 54) {
          fd.alpha = Math.max(0, 1 - (fd.y - (height + 54)) / 36);
          if (fd.alpha <= 0.02) fallingDrops.splice(i, 1);
        }
      }

      // 3. Update micro-splash crown droplets
      for (let i = splashes.length - 1; i >= 0; i--) {
        const sp = splashes[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          splashes.splice(i, 1);
          continue;
        }
        sp.vy += 420 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        if (sp.y > splashTargetY + 2) {
          sp.y = splashTargetY + 2;
          sp.vy *= -0.18;
          sp.vx *= 0.65;
        }
      }

      // 4. Update top-bezel sheen ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.life += dt;
        if (rp.life >= rp.maxLife) ripples.splice(i, 1);
      }
    };

    const drawRimDripOverlay = () => {
      if (!dripCtx) return;
      dripCtx.clearRect(0, 0, width, dripCanvasH);
      if (!state.heroRimDrip || state.heroFrontMode !== 'live') return;
      const isLight = document.documentElement.dataset.mode === 'light';

      // 1. Hanging pendant beads clinging to Hero card's bottom glass bezel
      for (const rb of rimBeads) {
        const jitter = rb.wobble > 0.05 ? Math.sin(clockTime * 28 + rb.x) * rb.wobble * 0.55 : 0;
        const cx = rb.x + jitter;
        const rimY = height - 0.5;
        const bulgeY = rimY + rb.sag + rb.r * 0.72;
        const neckW = rb.r * (1.28 - Math.min(0.45, rb.sag * 0.055));

        dripCtx.save();
        dripCtx.globalAlpha = rb.alpha;

        // Soft drop shadow beneath pendant bead
        dripCtx.fillStyle = isLight ? 'rgba(12,24,48,0.20)' : 'rgba(0,4,14,0.42)';
        dripCtx.beginPath();
        dripCtx.ellipse(cx + 0.6, bulgeY + 1.5, rb.r * 0.92, rb.r * 0.85, 0, 0, Math.PI * 2);
        dripCtx.fill();

        // Pendant teardrop meniscus silhouette anchored seamlessly to Hero's bottom bezel
        const g = dripCtx.createRadialGradient(
          cx - rb.r * 0.28,
          bulgeY - rb.r * 0.25,
          rb.r * 0.1,
          cx,
          bulgeY,
          rb.r * 1.15,
        );
        g.addColorStop(0, isLight ? 'rgba(255,255,255,0.88)' : 'rgba(225,244,255,0.52)');
        g.addColorStop(0.55, isLight ? 'rgba(180,215,242,0.42)' : 'rgba(120,186,232,0.24)');
        g.addColorStop(1, isLight ? 'rgba(30,52,86,0.58)' : 'rgba(6,14,32,0.72)');

        dripCtx.fillStyle = g;
        dripCtx.strokeStyle = isLight ? 'rgba(20,40,72,0.48)' : 'rgba(190,232,255,0.46)';
        dripCtx.lineWidth = 0.85;
        dripCtx.beginPath();
        dripCtx.moveTo(cx - neckW, rimY);
        dripCtx.bezierCurveTo(
          cx - neckW * 0.45,
          rimY + rb.sag * 0.55,
          cx - rb.r,
          bulgeY - rb.r * 0.35,
          cx - rb.r * 0.96,
          bulgeY,
        );
        dripCtx.arc(cx, bulgeY, rb.r * 0.96, Math.PI, 0, true);
        dripCtx.bezierCurveTo(
          cx + rb.r,
          bulgeY - rb.r * 0.35,
          cx + neckW * 0.45,
          rimY + rb.sag * 0.55,
          cx + neckW,
          rimY,
        );
        dripCtx.closePath();
        dripCtx.fill();
        dripCtx.stroke();

        // Crisp specular glint on pendant dome
        dripCtx.fillStyle = 'rgba(255,255,255,0.92)';
        dripCtx.beginPath();
        dripCtx.arc(cx - rb.r * 0.30, bulgeY - rb.r * 0.16, Math.max(0.8, rb.r * 0.22), 0, Math.PI * 2);
        dripCtx.fill();
        dripCtx.restore();
      }

      // 2. Gravity-falling teardrop beads
      for (const fd of fallingDrops) {
        const stretch = 1.15 + Math.min(1.25, fd.vy * 0.0028);
        const rx = fd.r * 0.86;
        const ry = fd.r * stretch;

        dripCtx.save();
        dripCtx.globalAlpha = fd.alpha;
        const fg = dripCtx.createRadialGradient(fd.x - rx * 0.25, fd.y + ry * 0.1, rx * 0.1, fd.x, fd.y, ry);
        fg.addColorStop(0, 'rgba(255,255,255,0.90)');
        fg.addColorStop(0.5, isLight ? 'rgba(150,205,245,0.52)' : 'rgba(148,216,255,0.42)');
        fg.addColorStop(1, isLight ? 'rgba(24,48,84,0.58)' : 'rgba(8,20,44,0.74)');

        dripCtx.fillStyle = fg;
        dripCtx.strokeStyle = 'rgba(210,242,255,0.55)';
        dripCtx.lineWidth = 0.75;
        dripCtx.beginPath();
        dripCtx.moveTo(fd.x, fd.y - ry);
        dripCtx.bezierCurveTo(fd.x + rx * 0.72, fd.y - ry * 0.18, fd.x + rx, fd.y + ry * 0.28, fd.x, fd.y + ry * 0.65);
        dripCtx.bezierCurveTo(fd.x - rx, fd.y + ry * 0.28, fd.x - rx * 0.72, fd.y - ry * 0.18, fd.x, fd.y - ry);
        dripCtx.closePath();
        dripCtx.fill();
        dripCtx.stroke();

        dripCtx.fillStyle = 'rgba(255,255,255,0.95)';
        dripCtx.beginPath();
        dripCtx.arc(fd.x - rx * 0.24, fd.y + ry * 0.12, Math.max(0.75, rx * 0.24), 0, Math.PI * 2);
        dripCtx.fill();
        dripCtx.restore();
      }

      // 3. Option B: First-card top bezel sheen ripples
      for (const rp of ripples) {
        const p = rp.life / rp.maxLife;
        const a = (1 - p) * (isLight ? 0.48 : 0.62);
        const rx = 2 + p * rp.maxRx;
        const ry = Math.max(0.9, rx * 0.22);
        dripCtx.save();
        dripCtx.strokeStyle = `rgba(215, 245, 255, ${a.toFixed(3)})`;
        dripCtx.lineWidth = 1.15 * (1 - p * 0.5);
        dripCtx.beginPath();
        dripCtx.ellipse(rp.x, rp.y, rx, ry, 0, 0, Math.PI * 2);
        dripCtx.stroke();
        dripCtx.restore();
      }

      // 4. Option B: Delicate crystal micro-splash droplets arcing off top bezel
      for (const sp of splashes) {
        const p = sp.life / sp.maxLife;
        const a = (1 - p * p) * 0.88;
        dripCtx.save();
        dripCtx.globalAlpha = a;
        dripCtx.fillStyle = isLight ? 'rgba(180,224,250,0.85)' : 'rgba(216,244,255,0.92)';
        dripCtx.beginPath();
        dripCtx.arc(sp.x, sp.y, sp.r * (1 - p * 0.25), 0, Math.PI * 2);
        dripCtx.fill();
        dripCtx.restore();
      }
    };

    const syncLiveHeroFrame = () => {
      const list = sim.drops;

      if (glFront) {
        glFront.render(list, width, height);
        return;
      }

      const activeSlots = state.heroDropletLevel === 'light' ? 12 : HERO_FRONT_LIVE_POOL;

      if (slotEls.length) {
        const ranked = list
          .filter((d) => !d.isWake && d.r >= 4.2 && d.age > 0.2)
          .sort((a, b) => b.r - a.r);

        for (let i = 0; i < slotEls.length; i++) {
          const el = slotEls[i];
          if (i < activeSlots && i < ranked.length) {
            const d = ranked[i];
            const ry = d.r * (d.sliding ? 1.18 : 1.0);
            el.setAttribute('x', (d.x - d.r).toFixed(1));
            el.setAttribute('y', (d.y - ry).toFixed(1));
            el.setAttribute('width', (d.r * 2).toFixed(1));
            el.setAttribute('height', (ry * 2).toFixed(1));
          } else if (el.getAttribute('width') !== '0') {
            el.setAttribute('width', '0');
            el.setAttribute('height', '0');
          }
        }
      }

      if (shadeCtx) {
        for (const d of list) {
          d.ry = d.r * (d.sliding ? 1.18 : 1.0);
        }
        paintDropMeniscusShading(shadeCtx, list, width, height);
      }
    };

    const shouldPause = () => {
      if (stopped || !heroEl.isConnected) return true;
      if (document.hidden) return true;
      const activeTab = document.querySelector('.view-panel.active')?.id;
      if (activeTab && activeTab !== 'view-today') return true;
      if (
        document.documentElement.dataset.motion === 'off' ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ) {
        return true;
      }
      return false;
    };

    const liveLoop = (ts) => {
      if (stopped || state.heroFrontMode !== 'live') return;
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      if (shouldPause()) {
        lastTs = 0;
        rafId = requestAnimationFrame(liveLoop);
        return;
      }

      clockTime += dt;
      sim.update(dt);
      updateRimDripPhysics(dt);
      drawRimDripOverlay();

      if (glFront) {
        // WebGL2 on iOS Safari runs at full native 60fps with near-zero CPU overhead!
        glFront.render(sim.drops, width, height);
        cardTexRefreshAcc += dt;
        if (cardTexRefreshAcc >= 5.0) {
          cardTexRefreshAcc = 0;
          refreshWebGLCardComposite();
        }
      } else {
        svgSyncAcc += dt;
        if (svgSyncAcc >= 0.032) {
          svgSyncAcc = 0;
          syncLiveHeroFrame();
        }
      }
      rafId = requestAnimationFrame(liveLoop);
    };

    const startLive = (reseed = true) => {
      if (rafId) cancelAnimationFrame(rafId);
      buildLiveFilter();
      if (reseed || !sim.drops.length) {
        sim.seed();
        seedInitialRimBeads();
      }
      syncLiveHeroFrame();
      drawRimDripOverlay();
      lastTs = 0;
      svgSyncAcc = 0;
      cardTexRefreshAcc = 0;
      rafId = requestAnimationFrame(liveLoop);
    };

    const configure = (reseed = false) => {
      if (state.heroFrontMode === 'live') {
        startLive(reseed);
      } else {
        buildStatic();
      }
    };

    let ro = null;
    if (typeof ResizeObserver === 'function') {
      ro = new ResizeObserver(() => {
        if (!stopped) configure(false);
      });
      ro.observe(heroEl);
    }

    configure(true);

    return {
      mode: glFront ? 'front-webgl2' : 'front',
      place: 'front',
      heroEl,
      sceneId,
      isIndoor: false,
      refreshSceneTexture: () => {
        measureSplashTarget();
        if (glFront) {
          refreshWebGLCardComposite();
        } else if (state.heroFrontMode === 'static') {
          if (shadeCtx) paintDropMeniscusShading(shadeCtx, staticDrops, width, height);
        } else {
          syncLiveHeroFrame();
        }
      },
      reseed: () => configure(true),
      triggerDemoDrip: () => {
        // Handy for QA verification: force an immediate rim bead release & splash
        if (state.heroRimDrip && state.heroFrontMode === 'live') {
          const x = width * 0.48;
          fallingDrops.push({ x, y: height + 4, r: 4.1, vy: 60, alpha: 1 });
        }
      },
      stop: () => {
        stopped = true;
        if (rafId) cancelAnimationFrame(rafId);
        ro?.disconnect();
        glFront?.destroy();
        refractEl?.remove();
        shadeCanvas.remove();
        dripCanvas.remove();
        svgEl?.remove();
        if (heroEl.isConnected) heroEl.removeAttribute('data-hero-drops');
      },
    };
  }

  /* --------------------------------------------------------------------------
   * 6B. HERO CARD SCENE-AWARE WEBGL2 DROPLET ENGINE ('scene' placement)
   *     - Outdoor 5 scenes: full Hero card at z-index: 1 (behind .v20-hero-text z:2)
   *     - Indoor 4 scenes: inside .v20-scene-stage behind .campus.is-fg with TRUE-TO-SCALE
   *       delicate windowpane beads (1.0..4.4px, never giant bubbles!)
   * -------------------------------------------------------------------------- */
  function paintHeroFallbackCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(120, Math.round(w));
    c.height = Math.max(80, Math.round(h));
    const ctx = c.getContext('2d');
    const info = readThemePaletteColors();
    const g = ctx.createLinearGradient(0, 0, c.width, c.height);
    g.addColorStop(0, info.veil);
    g.addColorStop(0.55, info.sky1);
    g.addColorStop(1, info.sky2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    return c;
  }

  function createHeroSceneDropletEngine(heroEl, sceneId) {
    const stageEl = heroEl.querySelector('.v20-scene-stage') || heroEl;
    const isIndoor = INDOOR_SCENES.has(sceneId);
    const boundsSpec = window.ChronoV20?.getSceneBounds?.() || { rain: {}, glass: {} };
    const svgClipSpec = isIndoor ? boundsSpec.rain?.[sceneId] || null : null;
    const svgGlassSpec = isIndoor ? boundsSpec.glass?.[sceneId] || svgClipSpec : null;

    const layerEl = document.createElement('div');
    layerEl.className = `chrono-hero-drop-layer ${isIndoor ? 'is-indoor' : 'is-outdoor'}`;
    layerEl.setAttribute('aria-hidden', 'true');
    const canvas = document.createElement('canvas');
    layerEl.appendChild(canvas);

    heroEl.dataset.heroDrops = isIndoor ? 'indoor' : 'outdoor';
    if (isIndoor) {
      const fgSvg = stageEl.querySelector('.campus.is-fg');
      if (fgSvg && fgSvg.parentElement === stageEl) {
        stageEl.insertBefore(layerEl, fgSvg);
      } else {
        stageEl.appendChild(layerEl);
      }
    } else {
      heroEl.appendChild(layerEl);
    }

    let width = 360;
    let height = 196;
    let dropBounds = { left: 0, top: 0, right: width, bottom: height };
    let texSeq = 0;

    const computeBounds = () => {
      const rect = (isIndoor ? stageEl : heroEl).getBoundingClientRect();
      width = Math.max(140, Math.round(rect.width || 360));
      height = Math.max(96, Math.round(rect.height || 196));
      if (isIndoor && svgClipSpec && typeof window.ChronoV20?.svgRectToPx === 'function') {
        const clipPx = window.ChronoV20.svgRectToPx(svgClipSpec, width, height);
        const clipVal = `inset(${clipPx.top.toFixed(1)}px ${(width - clipPx.right).toFixed(1)}px ${(height - clipPx.bottom).toFixed(1)}px ${clipPx.left.toFixed(1)}px)`;
        layerEl.style.clipPath = clipVal;
        layerEl.style.webkitClipPath = clipVal;
        const gPx = svgGlassSpec ? window.ChronoV20.svgRectToPx(svgGlassSpec, width, height) : clipPx;
        dropBounds = {
          left: gPx.left + 2,
          top: gPx.top + 2,
          right: Math.max(gPx.left + 20, gPx.right - 2),
          bottom: Math.max(gPx.top + 20, gPx.bottom - 2),
        };
      } else {
        layerEl.style.clipPath = '';
        layerEl.style.webkitClipPath = '';
        dropBounds = { left: 4, top: 4, right: width - 4, bottom: height - 4 };
      }
    };

    computeBounds();

    const getHeroSimConfig = () => {
      const lvl = state.heroDropletLevel;
      if (isIndoor) {
        // TRUE-TO-SCALE fine windowpane droplets (~2x smaller than v2 marbles, crisp & proportional to window/cat!)
        const baseMax = lvl === 'light' ? 32 : lvl === 'heavy' ? 84 : 54;
        const bw = Math.max(24, dropBounds.right - dropBounds.left);
        const bh = Math.max(24, dropBounds.bottom - dropBounds.top);
        const areaRatio = Math.min(1, (bw * bh) / Math.max(1, width * height));
        return {
          maxDrops: Math.max(22, Math.round(baseMax * Math.max(0.60, areaRatio * 2.2))),
          spawnRate: lvl === 'light' ? 2.6 : lvl === 'heavy' ? 7.0 : 4.6,
          rightBias: 0,
          heroChance: 0.18,
          heroMinR: 2.8,
          heroMaxR: 3.9,
          minR: 1.4,
          maxR: 3.1,
          slideThreshold: 3.6,
          maxMergedR: 4.8,
          minTrailR: 2.9,
          minTrailStep: 22,
          wakeProb: 0.35,
          trailMinR: 1.0,
          trailMaxR: 1.45,
          initVyMin: 7,
          initVyRange: 10,
          gravBase: 12,
          gravScale: 2.6,
          maxVy: 68,
          growthScale: 0.6,
        };
      }
      // Outdoor macro Hero droplets behind text
      const baseMax = lvl === 'light' ? 34 : lvl === 'heavy' ? 90 : 58;
      return {
        maxDrops: baseMax,
        spawnRate: lvl === 'light' ? 3.2 : lvl === 'heavy' ? 8.0 : 5.4,
        rightBias: 0.28,
        heroChance: 0.16,
        heroMinR: 5.5,
        heroMaxR: 9.6,
        minR: 1.9,
        maxR: 7.0,
        slideThreshold: 7.2,
        maxMergedR: 12.0,
        minTrailR: 5.0,
        minTrailStep: 28,
        wakeProb: 0.44,
        trailMinR: 1.3,
        trailMaxR: 2.4,
        initVyMin: 11,
        initVyRange: 15,
        gravBase: 20,
        gravScale: 3.8,
        maxVy: 140,
        growthScale: 0.82,
      };
    };

    const sim = createDropletSimulation(() => dropBounds, getHeroSimConfig);
    sim.seed();

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'default',
      preserveDrawingBuffer: false,
    });

    if (!gl) {
      return createCanvas2DHeroFallback(heroEl, stageEl, layerEl, canvas, sim, computeBounds, isIndoor, sceneId);
    }

    const heroCompFS = `#version 300 es
      precision highp float;
      in vec2 vUv;
      uniform sampler2D uSceneTex;
      uniform sampler2D uDropTex;
      uniform vec2 uTexel;
      uniform float uIsLight;
      uniform float uIsIndoor;
      out vec4 fragColor;

      void main() {
        vec2 dUv = vUv;
        vec2 sceneUv = vec2(vUv.x, 1.0 - vUv.y);
        vec4 drop = texture(uDropTex, dUv);

        float shadowStr = uIsIndoor > 0.5 ? 0.22 : (uIsLight > 0.5 ? 0.24 : 0.40);
        float shadowSample = texture(uDropTex, dUv + vec2(-uTexel.x * 1.1, uTexel.y * 1.9)).a;
        float shadowA = clamp(shadowSample - drop.a, 0.0, 1.0) * shadowStr;
        vec4 outCol = vec4(0.0, 0.0, 0.0, shadowA);

        if (drop.a > 0.02) {
          vec2 n = drop.rg * 2.0 - 1.0;
          float nLen = clamp(length(n), 0.0, 1.0);
          float h = drop.b;
          float sizeAtten = uIsIndoor > 0.5 ? clamp(h * 1.85, 0.42, 1.0) : clamp(h * 1.4, 0.25, 1.0);
          vec3 N = normalize(vec3(n.x, -n.y, max(0.18, h * 0.95)));

          // Gentler distant-window optics when indoor vs macro optics when outdoor
          float refractAmp = uIsIndoor > 0.5 ? (0.036 + h * 0.024) : (0.064 + h * 0.042);
          vec2 refractOffset = vec2(-n.x, n.y) * refractAmp;
          vec2 uvR = clamp(sceneUv + refractOffset * 1.06, 0.002, 0.998);
          vec2 uvG = clamp(sceneUv + refractOffset, 0.002, 0.998);
          vec2 uvB = clamp(sceneUv + refractOffset * 0.94, 0.002, 0.998);
          vec3 refracted = vec3(
            texture(uSceneTex, uvR).r,
            texture(uSceneTex, uvG).g,
            texture(uSceneTex, uvB).b
          );

          refracted *= (uIsIndoor > 0.5 ? 1.16 : (uIsLight > 0.5 ? 1.08 : 1.20));

          float rimBand = smoothstep(0.56, 0.95, nLen);
          float bottomWeight = 0.65 + 0.35 * smoothstep(-0.2, 0.85, n.y);
          float rimStrength = uIsIndoor > 0.5 ? 0.58 : (uIsLight > 0.5 ? 0.72 : 0.76);
          float darkRim = rimBand * bottomWeight * rimStrength;
          refracted = mix(refracted, vec3(0.03, 0.06, 0.12), darkRim);

          vec3 L = normalize(vec3(-0.42, 0.58, 0.70));
          vec3 V = vec3(0.0, 0.0, 1.0);
          vec3 H = normalize(L + V);
          float specScale = (uIsIndoor > 0.5 ? 0.78 : 0.90) * sizeAtten;
          float spec = pow(max(dot(N, H), 0.0), 36.0) * specScale;
          float rimGlint = pow(max(dot(N, normalize(vec3(-0.5, 0.65, 0.35))), 0.0), 14.0) * smoothstep(0.35, 0.82, nLen) * specScale * 0.36;
          float caustic = pow(max(dot(N, normalize(vec3(0.38, -0.58, 0.45))), 0.0), 5.5) * smoothstep(0.25, 0.86, nLen) * specScale * 0.32;

          vec3 dropCol = refracted
            + vec3(0.95, 0.99, 1.0) * (spec + rimGlint)
            + vec3(0.76, 0.92, 1.0) * caustic;

          float da = smoothstep(0.04, 0.46, drop.a) * (uIsIndoor > 0.5 ? 0.94 : 1.0);
          outCol.rgb = dropCol * da + outCol.rgb * (1.0 - da);
          outCol.a = da + outCol.a * (1.0 - da);
        }

        fragColor = outCol;
      }`;

    const dropProg = linkProgram(gl, DROP_DOME_VS, DROP_DOME_FS);
    const compProg = linkProgram(gl, FULLSCREEN_VS, heroCompFS);
    if (!dropProg || !compProg) {
      return createCanvas2DHeroFallback(heroEl, stageEl, layerEl, canvas, sim, computeBounds, isIndoor, sceneId);
    }

    const quadVerts = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
    const quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);

    const MAX_INST = 130;
    const instData = new Float32Array(MAX_INST * 4);
    const instBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
    gl.bufferData(gl.ARRAY_BUFFER, instData.byteLength, gl.DYNAMIC_DRAW);

    const dropVao = gl.createVertexArray();
    gl.bindVertexArray(dropVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);

    const compVao = gl.createVertexArray();
    gl.bindVertexArray(compVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    const sceneTex = createLinearTex(gl);
    const dropTex = createLinearTex(gl);
    const fbo = gl.createFramebuffer();

    let fboW = 240;
    let fboH = 140;
    let isLightMode = document.documentElement.dataset.mode === 'light';
    let stopped = false;

    const uploadSceneCanvas = (srcCanvas) => {
      if (stopped || !srcCanvas) return;
      gl.bindTexture(gl.TEXTURE_2D, sceneTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);
    };

    const refreshSceneTexture = () => {
      isLightMode = document.documentElement.dataset.mode === 'light';
      uploadSceneCanvas(paintHeroFallbackCanvas(width, height));
      const mySeq = ++texSeq;
      if (typeof window.ChronoV20?.renderHeroSceneCanvas === 'function') {
        window.ChronoV20.renderHeroSceneCanvas(sceneId, Math.round(width * 1.4), Math.round(height * 1.4), {
          bgOnly: isIndoor,
          applyHeroMask: !isIndoor,
        }).then((snap) => {
          if (!stopped && mySeq === texSeq && snap) {
            uploadSceneCanvas(snap);
            hasRenderedOnce = false;
          }
        }).catch(() => {});
      }
    };

    const resize = () => {
      computeBounds();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      // Higher FBO resolution for fine indoor window droplets so small beads stay crisp
      const fboScale = isIndoor ? 1.0 : 0.75;
      fboW = Math.max(140, Math.round(width * fboScale));
      fboH = Math.max(90, Math.round(height * fboScale));
      gl.bindTexture(gl.TEXTURE_2D, dropTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fboW, fboH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dropTex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };

    resize();
    refreshSceneTexture();

    let ro = null;
    if (typeof ResizeObserver === 'function') {
      ro = new ResizeObserver(() => {
        if (!stopped) {
          resize();
          refreshSceneTexture();
        }
      });
      ro.observe(isIndoor ? stageEl : heroEl);
    }

    const uDropRes = gl.getUniformLocation(dropProg, 'uRes');
    const uScene = gl.getUniformLocation(compProg, 'uSceneTex');
    const uDrop = gl.getUniformLocation(compProg, 'uDropTex');
    const uTexel = gl.getUniformLocation(compProg, 'uTexel');
    const uIsLight = gl.getUniformLocation(compProg, 'uIsLight');
    const uIsIndoor = gl.getUniformLocation(compProg, 'uIsIndoor');

    let rafId = 0;
    let lastTs = 0;
    let hasRenderedOnce = false;

    const shouldPause = () => {
      if (stopped || !canvas.isConnected) return true;
      if (document.hidden) return true;
      const activeTab = document.querySelector('.view-panel.active')?.id;
      if (activeTab && activeTab !== 'view-today') return true;
      if (hasRenderedOnce && document.documentElement.classList.contains('v20-modal-open')) return true;
      if (
        hasRenderedOnce &&
        (document.documentElement.dataset.motion === 'off' ||
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
      ) {
        return true;
      }
      return false;
    };

    const drawFrame = (ts) => {
      if (stopped) return;
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      if (shouldPause()) {
        lastTs = 0;
        rafId = requestAnimationFrame(drawFrame);
        return;
      }

      hasRenderedOnce = true;
      sim.update(dt);

      const list = sim.drops;
      let count = 0;
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < list.length && count < MAX_INST; i++) {
          const d = list[i];
          const isLarge = d.sliding || d.r >= (isIndoor ? 2.6 : 6.0);
          if ((pass === 0 && isLarge) || (pass === 1 && !isLarge)) continue;
          const stretchSteps = d.sliding ? Math.min(48, Math.round(d.vy * (isIndoor ? 0.45 : 0.28))) : 0;
          const alpha = Math.max(0.02, Math.min(0.99, d.age));
          instData[count * 4] = d.x;
          instData[count * 4 + 1] = d.y;
          instData[count * 4 + 2] = d.r;
          instData[count * 4 + 3] = stretchSteps + alpha;
          count++;
        }
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, fboW, fboH);
      gl.clearColor(0.5, 0.5, 0.0, 0.0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      gl.useProgram(dropProg);
      gl.uniform2f(uDropRes, width, height);
      gl.bindVertexArray(dropVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, instData.subarray(0, count * 4));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      gl.disable(gl.BLEND);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(compProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sceneTex);
      gl.uniform1i(uScene, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, dropTex);
      gl.uniform1i(uDrop, 1);
      gl.uniform2f(uTexel, 1 / fboW, 1 / fboH);
      gl.uniform1f(uIsLight, isLightMode ? 1.0 : 0.0);
      gl.uniform1f(uIsIndoor, isIndoor ? 1.0 : 0.0);

      gl.bindVertexArray(compVao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);

    return {
      mode: 'webgl2',
      place: 'scene',
      heroEl,
      sceneId,
      isIndoor,
      refreshSceneTexture,
      reseed: () => {
        sim.seed();
        hasRenderedOnce = false;
      },
      stop: () => {
        stopped = true;
        if (rafId) cancelAnimationFrame(rafId);
        ro?.disconnect();
        try {
          gl.deleteFramebuffer(fbo);
          gl.deleteTexture(sceneTex);
          gl.deleteTexture(dropTex);
          gl.deleteBuffer(quadBuf);
          gl.deleteBuffer(instBuf);
          gl.deleteVertexArray(dropVao);
          gl.deleteVertexArray(compVao);
          gl.deleteProgram(dropProg);
          gl.deleteProgram(compProg);
          gl.getExtension('WEBGL_lose_context')?.loseContext();
        } catch {}
        layerEl.remove();
        if (heroEl.isConnected) heroEl.removeAttribute('data-hero-drops');
      },
    };
  }

  function createCanvas2DHeroFallback(heroEl, stageEl, layerEl, canvas, sim, computeBounds, isIndoor, sceneId) {
    const ctx = canvas.getContext('2d');
    let rafId = 0;
    let stopped = false;
    let lastTs = 0;

    const resize = () => {
      computeBounds();
      const rect = (isIndoor ? stageEl : heroEl).getBoundingClientRect();
      const w = Math.max(140, Math.round(rect.width || 360));
      const h = Math.max(96, Math.round(rect.height || 196));
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const draw = (ts) => {
      if (stopped || !ctx) return;
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      if (document.hidden || document.documentElement.dataset.motion === 'off') {
        lastTs = 0;
        rafId = requestAnimationFrame(draw);
        return;
      }
      sim.update(dt);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const d of sim.drops) {
        const ry = d.r * (d.sliding ? 1.2 : 1.0);
        ctx.save();
        ctx.globalAlpha = d.age * (isIndoor ? 0.72 : 1);
        ctx.strokeStyle = 'rgba(6, 12, 24, 0.55)';
        ctx.lineWidth = Math.max(0.65, d.r * 0.16);
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, d.r, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.beginPath();
        ctx.arc(d.x - d.r * 0.28, d.y - ry * 0.3, Math.max(0.5, d.r * 0.2), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);

    return {
      mode: 'canvas2d',
      place: 'scene',
      heroEl,
      sceneId,
      isIndoor,
      refreshSceneTexture: () => {},
      reseed: () => sim.seed(),
      stop: () => {
        stopped = true;
        if (rafId) cancelAnimationFrame(rafId);
        layerEl.remove();
        if (heroEl.isConnected) heroEl.removeAttribute('data-hero-drops');
      },
    };
  }

  /* --------------------------------------------------------------------------
   * 7. OUTER-SCREEN REAL DOM-REFRACTING DROPLET ENGINE (KEPT AS LAB TOGGLE)
   * -------------------------------------------------------------------------- */
  function generateStaticScreenDrops(vw, vh, level) {
    const targetCount = level === 'medium' ? 58 : 32;
    const out = [];
    const heroCount = level === 'medium' ? 13 : 8;

    let attempts = 0;
    while (out.length < heroCount && attempts < 240) {
      attempts++;
      const r = 11.0 + Math.random() * 8.0;
      const ry = r * (1.0 + Math.random() * 0.18);
      const x = r + 10 + Math.random() * Math.max(40, vw - (r + 10) * 2);
      const y = 78 + Math.random() * Math.max(120, vh - 170);
      let overlaps = false;
      for (const o of out) {
        if (Math.hypot(x - o.x, y - o.y) < r + o.r + 14) {
          overlaps = true;
          break;
        }
      }
      if (!overlaps) out.push({ x, y, r, ry, age: 1 });
    }

    attempts = 0;
    while (out.length < targetCount && attempts < 600) {
      attempts++;
      const r = 2.8 + Math.pow(Math.random(), 1.8) * 8.2;
      const ry = r * (1.0 + Math.random() * 0.12);
      const x = 10 + Math.random() * (vw - 20);
      const y = 44 + Math.random() * (vh - 96);
      let overlaps = false;
      for (const o of out) {
        if (Math.hypot(x - o.x, y - o.y) < r + o.r + 6) {
          overlaps = true;
          break;
        }
      }
      if (!overlaps) out.push({ x, y, r, ry, age: 1 });
    }
    return out;
  }

  function createScreenSurfaceDropletEngine() {
    let vw = Math.max(240, window.innerWidth || 390);
    let vh = Math.max(360, window.innerHeight || 844);
    let stopped = false;
    let rafId = 0;
    let lastTs = 0;
    let svgSyncAcc = 0;
    let slotEls = [];
    let staticDrops = [];

    const refractEl = document.createElement('div');
    refractEl.id = 'chrono-screen-drop-refract';
    refractEl.setAttribute('aria-hidden', 'true');

    const shadeCanvas = document.createElement('canvas');
    shadeCanvas.id = 'chrono-screen-drop-shade';
    shadeCanvas.setAttribute('aria-hidden', 'true');

    document.body.appendChild(refractEl);
    document.body.appendChild(shadeCanvas);
    const ctx = shadeCanvas.getContext('2d');

    let svgEl = null;
    if (isChromiumEngine) {
      svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svgEl.id = 'chrono-screen-drop-svg';
      svgEl.setAttribute('aria-hidden', 'true');
      svgEl.style.cssText = 'position:fixed;width:0;height:0;pointer-events:none;opacity:0;overflow:hidden;';
      document.body.appendChild(svgEl);
    }

    const sim = createDropletSimulation(
      () => ({ left: 8, top: 36, right: vw - 8, bottom: vh - 20 }),
      () => ({
        maxDrops: state.screenDropletLevel === 'medium' ? 48 : 28,
        spawnRate: state.screenDropletLevel === 'medium' ? 3.8 : 2.2,
        edgeBias: 0.34,
        heroChance: 0.24,
        heroMinR: 9.5,
        heroMaxR: 15.0,
        minR: 2.8,
        maxR: 9.4,
        slideThreshold: 9.6,
        maxMergedR: 17.0,
        minTrailR: 7.2,
        minTrailStep: 36,
        wakeProb: 0.42,
        trailMinR: 2.0,
        trailMaxR: 3.4,
        initVyMin: 14,
        initVyRange: 18,
        gravBase: 24,
        gravScale: 4.2,
        maxVy: 185,
      }),
    );

    const resizeShadeCanvas = () => {
      vw = Math.max(240, window.innerWidth || 390);
      vh = Math.max(360, window.innerHeight || 844);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      shadeCanvas.width = Math.round(vw * dpr);
      shadeCanvas.height = Math.round(vh * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const dispScale = () => (state.refraction === 'high' ? 32 : 24);

    const buildStatic = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      resizeShadeCanvas();
      staticDrops = generateStaticScreenDrops(vw, vh, state.screenDropletLevel);
      document.documentElement.dataset.screenDrops = 'static';

      if (svgEl) {
        const pngUri = paintStaticNormalMapPng(staticDrops, vw, vh, 0.5);
        svgEl.innerHTML = `<defs>
          <filter id="chrono-screen-drops-static" x="0" y="0" width="${vw}" height="${vh}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
            <feImage href="${pngUri}" x="0" y="0" width="${vw}" height="${vh}" preserveAspectRatio="none" result="dispMap"/>
            <feDisplacementMap in="SourceGraphic" in2="dispMap" scale="${dispScale()}" xChannelSelector="R" yChannelSelector="G"/>
          </filter>
        </defs>`;
      }
      slotEls = [];
      if (ctx) paintDropMeniscusShading(ctx, staticDrops, vw, vh);
    };

    const buildLiveFilter = () => {
      resizeShadeCanvas();
      document.documentElement.dataset.screenDrops = 'live';
      slotEls = [];
      if (svgEl) {
        const singleUri = getSingleDropNormalUri();
        let imgs = '';
        let merges = '<feMergeNode in="neutral"/>';
        for (let i = 0; i < SCREEN_LIVE_POOL; i++) {
          imgs += `<feImage id="chrono-sd-slot-${i}" href="${singleUri}" x="0" y="0" width="0" height="0" preserveAspectRatio="none" result="d${i}"/>`;
          merges += `<feMergeNode in="d${i}"/>`;
        }
        svgEl.innerHTML = `<defs>
          <filter id="chrono-screen-drops-live" x="0" y="0" width="${vw}" height="${vh}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
            <feFlood flood-color="rgb(128,128,128)" result="neutral"/>
            ${imgs}
            <feMerge result="dispMap">${merges}</feMerge>
            <feDisplacementMap in="SourceGraphic" in2="dispMap" scale="${dispScale()}" xChannelSelector="R" yChannelSelector="G"/>
          </filter>
        </defs>`;
        for (let i = 0; i < SCREEN_LIVE_POOL; i++) {
          const el = svgEl.querySelector(`#chrono-sd-slot-${i}`);
          if (el) slotEls.push(el);
        }
      }
    };

    const syncLiveFrame = () => {
      const list = sim.drops;
      const activeSlots = state.screenDropletLevel === 'medium' ? SCREEN_LIVE_POOL : 16;

      if (slotEls.length) {
        const ranked = list
          .filter((d) => !d.isWake && d.r >= 5.2 && d.age > 0.2)
          .sort((a, b) => b.r - a.r);

        for (let i = 0; i < slotEls.length; i++) {
          const el = slotEls[i];
          if (i < activeSlots && i < ranked.length) {
            const d = ranked[i];
            const ry = d.r * (d.sliding ? 1.2 : 1.0);
            el.setAttribute('x', (d.x - d.r).toFixed(1));
            el.setAttribute('y', (d.y - ry).toFixed(1));
            el.setAttribute('width', (d.r * 2).toFixed(1));
            el.setAttribute('height', (ry * 2).toFixed(1));
          } else if (el.getAttribute('width') !== '0') {
            el.setAttribute('width', '0');
            el.setAttribute('height', '0');
          }
        }
      }

      if (ctx) {
        for (const d of list) {
          d.ry = d.r * (d.sliding ? 1.2 : 1.0);
        }
        paintDropMeniscusShading(ctx, list, vw, vh);
      }
    };

    const liveLoop = (ts) => {
      if (stopped || state.screenDropletMode !== 'live') return;
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      if (document.hidden || document.documentElement.dataset.motion === 'off') {
        lastTs = 0;
        rafId = requestAnimationFrame(liveLoop);
        return;
      }

      sim.update(dt);
      svgSyncAcc += dt;
      if (svgSyncAcc >= 0.032) {
        svgSyncAcc = 0;
        syncLiveFrame();
      }
      rafId = requestAnimationFrame(liveLoop);
    };

    const startLive = (reseed = true) => {
      if (rafId) cancelAnimationFrame(rafId);
      buildLiveFilter();
      if (reseed || !sim.drops.length) sim.seed();
      syncLiveFrame();
      lastTs = 0;
      svgSyncAcc = 0;
      rafId = requestAnimationFrame(liveLoop);
    };

    const configure = (reseed = false) => {
      if (state.screenDropletMode === 'live') {
        startLive(reseed);
      } else {
        buildStatic();
      }
    };

    let resizeTimer = null;
    const onResize = () => {
      if (stopped) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (!stopped) configure(false);
      }, 120);
    };
    window.addEventListener('resize', onResize, { passive: true });

    configure(true);

    return {
      mode: () => state.screenDropletMode,
      configure,
      reroll: () => {
        if (state.screenDropletMode === 'static') {
          buildStatic();
        } else {
          sim.seed();
          syncLiveFrame();
        }
      },
      refreshTheme: () => {
        if (state.screenDropletMode === 'static') {
          if (ctx) paintDropMeniscusShading(ctx, staticDrops, vw, vh);
        } else {
          syncLiveFrame();
        }
      },
      stop: () => {
        stopped = true;
        if (rafId) cancelAnimationFrame(rafId);
        clearTimeout(resizeTimer);
        window.removeEventListener('resize', onResize);
        document.documentElement.removeAttribute('data-screen-drops');
        refractEl.remove();
        shadeCanvas.remove();
        svgEl?.remove();
      },
    };
  }

  /* --------------------------------------------------------------------------
   * 8. LIFECYCLE CONTROLLER (MOUNT / SYNC / UNMOUNT CLEANLY)
   * -------------------------------------------------------------------------- */
  function shouldHeroDropletsRun() {
    if (!state.enabled || !state.heroDroplets) return false;
    if (state.heroDropletMode === 'sync-rain') {
      const v20Prefs = window.ChronoV20?.getPrefs?.() || {};
      if (!v20Prefs.rain) return false;
    }
    return true;
  }

  function syncHeroCard(forceRebuild = false) {
    const wantHero = shouldHeroDropletsRun();
    if (!wantHero) {
      if (heroEngine) {
        heroEngine.stop();
        heroEngine = null;
      }
      return;
    }

    const heroEl = document.querySelector('#hero-card-container .v20-hero');
    if (!heroEl) {
      if (heroEngine) {
        heroEngine.stop();
        heroEngine = null;
      }
      return;
    }

    const stageEl = heroEl.querySelector('.v20-scene-stage');
    const sceneId = stageEl?.dataset.stageScene || window.ChronoV20?.getPrefs?.().scene || 'rainroom';
    const wantPlace = state.heroDropletPlace;

    if (
      !forceRebuild &&
      heroEngine &&
      heroEngine.heroEl === heroEl &&
      heroEngine.sceneId === sceneId &&
      heroEngine.place === wantPlace
    ) {
      heroEngine.refreshSceneTexture();
      return;
    }

    if (heroEngine) {
      heroEngine.stop();
      heroEngine = null;
    }
    heroEngine =
      wantPlace === 'front'
        ? createHeroFrontDropletEngine(heroEl, sceneId)
        : createHeroSceneDropletEngine(heroEl, sceneId);
  }

  function syncScreenDroplets(reseed = false) {
    const wantScreen = state.enabled && state.screenDroplets;
    if (!wantScreen) {
      if (screenEngine) {
        screenEngine.stop();
        screenEngine = null;
      }
      return;
    }
    if (!screenEngine) {
      screenEngine = createScreenSurfaceDropletEngine();
    } else {
      screenEngine.configure(reseed);
    }
  }

  function syncSettingsSummary() {
    const valEl = document.getElementById('v20-val-glass-exp');
    if (!valEl) return;
    if (!state.enabled) {
      valEl.textContent = 'ปิดอยู่';
      return;
    }
    const active = [];
    if (state.heroDroplets) active.push(state.heroDropletPlace === 'front' ? 'หน้า Hero' : 'ฉาก Hero');
    if (state.bgDroplets) active.push('พื้นหลัง');
    if (state.screenDroplets) active.push(state.screenDropletMode === 'live' ? 'ทั้งจอสด' : 'ทั้งจอ');
    valEl.textContent = active.length ? `เปิด · หยดน้ำ (${active.join('+')})` : 'เปิดอยู่ · กระจกใส';
  }

  function scheduleBackdropRefresh() {
    if (!state.enabled) return;
    clearTimeout(bgRefreshTimer);
    bgRefreshTimer = setTimeout(() => {
      glEngine?.refreshBackdrop?.();
      syncHeroCard(false);
      screenEngine?.refreshTheme?.();
    }, 60);
  }

  function applyExperimentState() {
    const root = document.documentElement;
    if (state.enabled) {
      root.dataset.glassExp = 'on';
      root.dataset.glassDroplets = state.bgDroplets ? 'on' : 'off';
      if (isChromiumEngine) {
        root.dataset.glassRefract = 'chromium';
      } else {
        root.removeAttribute('data-glass-refract');
      }
      ensureSvgFilterBank(false);

      let host = document.getElementById('chrono-glass-exp-bg');
      if (!host) {
        host = document.createElement('div');
        host.id = 'chrono-glass-exp-bg';
        host.setAttribute('aria-hidden', 'true');
        document.body.insertBefore(host, document.body.firstChild);
      }
      if (!glEngine) {
        glEngine = createWebGL2BgEngine(host);
      } else {
        glEngine.refreshBackdrop();
      }

      syncHeroCard(false);
      syncScreenDroplets(false);

      if (!rootAttrObserver) {
        rootAttrObserver = new MutationObserver(() => scheduleBackdropRefresh());
        rootAttrObserver.observe(root, {
          attributes: true,
          attributeFilter: ['data-palette', 'data-mode', 'data-sky', 'style'],
        });
      }
    } else {
      root.removeAttribute('data-glass-exp');
      root.removeAttribute('data-glass-droplets');
      root.removeAttribute('data-glass-refract');
      root.removeAttribute('data-screen-drops');
      ensureSvgFilterBank(false);
      if (glEngine) {
        glEngine.stop();
        glEngine = null;
      }
      if (heroEngine) {
        heroEngine.stop();
        heroEngine = null;
      }
      if (screenEngine) {
        screenEngine.stop();
        screenEngine = null;
      }
      document.getElementById('chrono-glass-exp-bg')?.remove();
      if (rootAttrObserver) {
        rootAttrObserver.disconnect();
        rootAttrObserver = null;
      }
    }
    syncSettingsSummary();
  }

  /* --------------------------------------------------------------------------
   * 9. BETA 15 v3 LIQUID GLASS LAB STUDIO MODAL (Option 1A + Option B Rim Drip)
   * -------------------------------------------------------------------------- */
  function openGlassLabStudio() {
    const core = window.__ChronoCore;
    const titleEl = document.getElementById('v20-studio-title');
    const bodyEl = document.getElementById('v20-studio-body');
    if (!titleEl || !bodyEl) return;

    if (isChromiumEngine) {
      document.documentElement.dataset.glassRefract = 'chromium';
      ensureSvgFilterBank(true);
    }

    titleEl.textContent = 'Ultra Liquid Glass · Beta 15 Lab';
    const engineBadge = isChromiumEngine
      ? 'Android/Chromium: รองรับหักเหแสงจริง + ขอบรุ้ง + หยดน้ำหักเหตัวหนังสือจริง'
      : 'iOS/Safari (WebKit): กระจกใสขอบสะท้อน + หยดน้ำ WebGL2 หักเหตัวหนังสือบนการ์ด Hero และพื้นหลัง 60fps';

    const isHeroFront = state.heroDropletPlace === 'front';
    const isHeroLive = isHeroFront && state.heroFrontMode === 'live';

    bodyEl.innerHTML = `
      <div class="lg-lab-hero" aria-hidden="true">
        <span class="lg-lab-stripe is-a"></span>
        <span class="lg-lab-stripe is-b"></span>
        <span class="lg-lab-demo-pill">Liquid Glass</span>
        <span class="lg-lab-demo-orb">+</span>
      </div>

      <button type="button" id="lg-exp-master" class="v20-toggle-row" role="switch" aria-checked="${state.enabled}">
        <span><i data-lucide="sparkles" class="w-5 h-5" style="color:var(--accent);"></i> เปิดโหมด Ultra Liquid Glass</span>
        <span class="v20-toggle-pill"></span>
      </button>

      <div id="lg-exp-controls" class="${state.enabled ? '' : 'hidden'}">
        <!-- Optical Material Controls -->
        <div class="lg-lab-group">
          <div class="v20-rain-opt-row">
            <span class="v20-rain-opt-label">การหักเหแสงขอบกระจก UI</span>
            <div class="v20-rain-seg" role="group" aria-label="การหักเหแสงขอบกระจก">
              <button type="button" data-lg-refract="medium" aria-pressed="${state.refraction === 'medium'}">นุ่มนวล</button>
              <button type="button" data-lg-refract="high" aria-pressed="${state.refraction === 'high'}">สูงสุด (ขอบรุ้ง)</button>
            </div>
          </div>

          <label class="v20-glass-slider" style="margin-top:2px;" data-no-sheet-drag="1">
            <span>ความเด่นพื้นหลังแสงกระจก <b id="lg-exp-glow-val">${state.backdropGlow}%</b></span>
            <input id="lg-exp-glow" type="range" min="20" max="100" value="${state.backdropGlow}" />
          </label>
        </div>

        <!-- 1. Hero Card Droplets (Option 1A: Front-Glass w/ Text Refraction + Rim Drip vs Scene-Aware) -->
        <div class="lg-lab-group">
          <button type="button" id="lg-exp-hero-drops" class="v20-toggle-row" style="padding:2px 0;min-height:38px;" role="switch" aria-checked="${state.heroDroplets}">
            <span><i data-lucide="cloud-rain" class="w-5 h-5" style="color:var(--accent);"></i> หยดน้ำบนการ์ด Hero</span>
            <span class="v20-toggle-pill"></span>
          </button>
          <p class="lg-lab-subdesc">เกาะเฉพาะบนการ์ด Hero ด้านบน ไม่รบกวนรายการคาบเรียนหรือแถบเมนู</p>

          <div id="lg-exp-hero-opts" class="lg-lab-sub-opts ${state.heroDroplets ? '' : 'hidden'}">
            <div class="v20-rain-opt-row">
              <span class="v20-rain-opt-label">ตำแหน่งเลเยอร์บนการ์ด Hero</span>
              <div class="v20-rain-seg" role="group" aria-label="ตำแหน่งเลเยอร์บนการ์ด Hero">
                <button type="button" data-lg-hero-place="front" aria-pressed="${isHeroFront}">หน้ากระจกการ์ด</button>
                <button type="button" data-lg-hero-place="scene" aria-pressed="${!isHeroFront}">ในฉากหลังอักษร</button>
              </div>
            </div>

            <div id="lg-exp-hero-front-wrap" class="lg-lab-stack ${isHeroFront ? '' : 'hidden'}">
              <div class="v20-rain-opt-row">
                <span class="v20-rain-opt-label">ฟิสิกส์หน้ากระจกการ์ด Hero (หักเหตัวหนังสือจริง)</span>
                <div class="v20-rain-seg" role="group" aria-label="ฟิสิกส์หน้ากระจก Hero">
                  <button type="button" data-lg-hero-fmode="live" aria-pressed="${state.heroFrontMode === 'live'}">ไหลรวมหักเหสด</button>
                  <button type="button" data-lg-hero-fmode="static" aria-pressed="${state.heroFrontMode === 'static'}">เกาะนิ่ง 120Hz</button>
                </div>
              </div>

              <button type="button" id="lg-exp-hero-rimdrip" class="v20-toggle-row ${isHeroLive ? '' : 'hidden'}" style="padding:2px 0;min-height:36px;" role="switch" aria-checked="${state.heroRimDrip}">
                <span style="font-size:12.5px;"><i data-lucide="droplet" class="w-4 h-4" style="color:var(--accent);"></i> เกาะขอบล่างแล้วร่วง (แตกเป็นละออง)</span>
                <span class="v20-toggle-pill"></span>
              </button>

              <div id="lg-exp-hero-reroll-row" class="lg-lab-action-row ${isHeroFront && state.heroFrontMode === 'static' ? '' : 'hidden'}">
                <span class="v20-rain-opt-label" style="margin:0;">สุ่มตำแหน่งหยดน้ำใหม่บนการ์ด</span>
                <button type="button" id="lg-exp-hero-reroll" class="lg-lab-chip-btn">
                  <i data-lucide="shuffle" class="w-3.5 h-3.5"></i> สุ่มใหม่
                </button>
              </div>
            </div>

            <div class="v20-rain-opt-row">
              <span class="v20-rain-opt-label">ความหนาแน่นหยดน้ำ Hero</span>
              <div class="v20-rain-seg is-3" role="group" aria-label="ความหนาแน่นหยดน้ำ Hero">
                <button type="button" data-lg-hero-lvl="light" aria-pressed="${state.heroDropletLevel === 'light'}">เบา</button>
                <button type="button" data-lg-hero-lvl="medium" aria-pressed="${state.heroDropletLevel === 'medium'}">กลาง</button>
                <button type="button" data-lg-hero-lvl="heavy" aria-pressed="${state.heroDropletLevel === 'heavy'}">หนัก</button>
              </div>
            </div>

            <div class="v20-rain-opt-row">
              <span class="v20-rain-opt-label">เงื่อนไขการแสดงผล</span>
              <div class="v20-rain-seg" role="group" aria-label="เงื่อนไขหยดน้ำ Hero">
                <button type="button" data-lg-hero-mode="always" aria-pressed="${state.heroDropletMode === 'always'}">เปิดตลอด</button>
                <button type="button" data-lg-hero-mode="sync-rain" aria-pressed="${state.heroDropletMode === 'sync-rain'}">ตามฝนตกในฉาก</button>
              </div>
            </div>
          </div>
        </div>

        <!-- 2. Full-Screen Background Coalescing Droplets -->
        <div class="lg-lab-group">
          <button type="button" id="lg-exp-bg-drops" class="v20-toggle-row" style="padding:2px 0;min-height:38px;" role="switch" aria-checked="${state.bgDroplets}">
            <span><i data-lucide="droplets" class="w-5 h-5" style="color:var(--accent);"></i> หยดน้ำพื้นหลังเต็มจอ (หลังการ์ด)</span>
            <span class="v20-toggle-pill"></span>
          </button>
          <p class="lg-lab-subdesc">ไหลรวมตัวด้านหลังการ์ดและแถบนำทาง ไม่รบกวนสายตา</p>

          <div id="lg-exp-bg-opts" class="lg-lab-sub-opts ${state.bgDroplets ? '' : 'hidden'}">
            <div class="v20-rain-opt-row">
              <span class="v20-rain-opt-label">ปริมาณหยดน้ำพื้นหลัง</span>
              <div class="v20-rain-seg" role="group" aria-label="ปริมาณหยดน้ำพื้นหลัง">
                <button type="button" data-lg-bg-lvl="light" aria-pressed="${state.bgDropletLevel === 'light'}">เบา (สบายตา)</button>
                <button type="button" data-lg-bg-lvl="medium" aria-pressed="${state.bgDropletLevel === 'medium'}">กลาง (สมจริง)</button>
              </div>
            </div>
          </div>
        </div>

        <!-- 3. Full-Screen Outer-Glass Real DOM-Refracting Droplets (KEPT AS LAB TOGGLE) -->
        <div class="lg-lab-group">
          <button type="button" id="lg-exp-screen-drops" class="v20-toggle-row" style="padding:2px 0;min-height:38px;" role="switch" aria-checked="${state.screenDroplets}">
            <span><i data-lucide="scan-eye" class="w-5 h-5" style="color:var(--accent);"></i> หยดน้ำกระจกทั้งจอ <em class="v20-exp-badge">LAB</em></span>
            <span class="v20-toggle-pill"></span>
          </button>
          <p class="lg-lab-subdesc">หยดน้ำเกาะทับทั้งหน้าจอชั้นนอกสุด หักเหตัวหนังสือ การ์ด และปุ่มจริง (แตะทะลุได้ปกติ)</p>

          <div id="lg-exp-screen-opts" class="lg-lab-sub-opts ${state.screenDroplets ? '' : 'hidden'}">
            <div class="v20-rain-opt-row">
              <span class="v20-rain-opt-label">โหมดฟิสิกส์ทั้งหน้าจอ</span>
              <div class="v20-rain-seg" role="group" aria-label="โหมดฟิสิกส์ทั้งหน้าจอ">
                <button type="button" data-lg-screen-mode="static" aria-pressed="${state.screenDropletMode === 'static'}">เกาะกระจก 120Hz</button>
                <button type="button" data-lg-screen-mode="live" aria-pressed="${state.screenDropletMode === 'live'}">ไหลรวมหักเหสด</button>
              </div>
            </div>

            <div class="v20-rain-opt-row">
              <span class="v20-rain-opt-label">ปริมาณหยดน้ำทั้งจอ</span>
              <div class="v20-rain-seg" role="group" aria-label="ปริมาณหยดน้ำทั้งจอ">
                <button type="button" data-lg-screen-lvl="light" aria-pressed="${state.screenDropletLevel === 'light'}">น้อย (อ่านง่าย)</button>
                <button type="button" data-lg-screen-lvl="medium" aria-pressed="${state.screenDropletLevel === 'medium'}">กลาง (จัดเต็ม)</button>
              </div>
            </div>

            <div id="lg-exp-screen-reroll-row" class="lg-lab-action-row">
              <span class="v20-rain-opt-label" style="margin:0;">เปลี่ยนตำแหน่งหยดน้ำบนกระจก</span>
              <button type="button" id="lg-exp-screen-reroll" class="lg-lab-chip-btn">
                <i data-lucide="shuffle" class="w-3.5 h-3.5"></i> สุ่มหยดน้ำใหม่
              </button>
            </div>

            <div id="lg-exp-stack-tip" class="lg-lab-tip ${state.bgDroplets && state.screenDroplets ? '' : 'hidden'}">
              <span>ตอนนี้เปิดหยดน้ำ<b>ทั้งพื้นหลังและฉากหน้า</b>พร้อมกันอยู่ สามารถเปิดคู่กันได้เต็มที่ หรือกดปิดพื้นหลังเพื่อลดการกิน GPU</span>
              <button type="button" id="lg-exp-tip-off-bg" class="lg-lab-tip-btn">ปิดพื้นหลัง</button>
            </div>
          </div>
        </div>
      </div>

      <div class="lg-lab-note">
        <div><b>${engineBadge}</b></div>
        <div style="margin-top:4px;">โหมดนี้แยกขาดจาก UX/UI เดิม 100% — เมื่อปิดสวิตช์หลัก แอปจะกลับไปใช้ธีมและพื้นผิวปกติโดยไม่กินแบตเพิ่มแม้แต่นิดเดียว</div>
      </div>

      <div class="v20-apply-bar">
        <button type="button" id="lg-exp-done-btn" class="v20-primary-btn">เสร็จสิ้น</button>
      </div>
    `;

    core?.refreshIcons?.();
    if (core?.openModal) {
      core.openModal('modal-v20-studio');
    } else {
      document.getElementById('modal-v20-studio')?.classList.add('open');
    }
    const sheet = document.querySelector('#modal-v20-studio .modal-sheet');
    if (sheet) sheet.scrollTop = 0;

    const haptic = () => {
      try {
        navigator.vibrate?.(10);
      } catch {}
    };

    const syncControlsUi = () => {
      const heroFront = state.heroDropletPlace === 'front';
      const heroLive = heroFront && state.heroFrontMode === 'live';

      document.getElementById('lg-exp-controls')?.classList.toggle('hidden', !state.enabled);
      document.getElementById('lg-exp-hero-opts')?.classList.toggle('hidden', !state.heroDroplets);
      document.getElementById('lg-exp-hero-front-wrap')?.classList.toggle('hidden', !heroFront);
      document.getElementById('lg-exp-hero-rimdrip')?.classList.toggle('hidden', !heroLive);
      document.getElementById('lg-exp-hero-reroll-row')?.classList.toggle('hidden', !(heroFront && state.heroFrontMode === 'static'));
      document.getElementById('lg-exp-bg-opts')?.classList.toggle('hidden', !state.bgDroplets);
      document.getElementById('lg-exp-screen-opts')?.classList.toggle('hidden', !state.screenDroplets);
      document.getElementById('lg-exp-stack-tip')?.classList.toggle('hidden', !(state.bgDroplets && state.screenDroplets));

      document.getElementById('lg-exp-master')?.setAttribute('aria-checked', String(state.enabled));
      document.getElementById('lg-exp-hero-drops')?.setAttribute('aria-checked', String(state.heroDroplets));
      document.getElementById('lg-exp-hero-rimdrip')?.setAttribute('aria-checked', String(state.heroRimDrip));
      document.getElementById('lg-exp-bg-drops')?.setAttribute('aria-checked', String(state.bgDroplets));
      document.getElementById('lg-exp-screen-drops')?.setAttribute('aria-checked', String(state.screenDroplets));

      document.querySelectorAll('[data-lg-refract]').forEach((b) =>
        b.setAttribute('aria-pressed', String(b.dataset.lgRefract === state.refraction)),
      );
      document.querySelectorAll('[data-lg-hero-place]').forEach((b) =>
        b.setAttribute('aria-pressed', String(b.dataset.lgHeroPlace === state.heroDropletPlace)),
      );
      document.querySelectorAll('[data-lg-hero-fmode]').forEach((b) =>
        b.setAttribute('aria-pressed', String(b.dataset.lgHeroFmode === state.heroFrontMode)),
      );
      document.querySelectorAll('[data-lg-hero-lvl]').forEach((b) =>
        b.setAttribute('aria-pressed', String(b.dataset.lgHeroLvl === state.heroDropletLevel)),
      );
      document.querySelectorAll('[data-lg-hero-mode]').forEach((b) =>
        b.setAttribute('aria-pressed', String(b.dataset.lgHeroMode === state.heroDropletMode)),
      );
      document.querySelectorAll('[data-lg-bg-lvl]').forEach((b) =>
        b.setAttribute('aria-pressed', String(b.dataset.lgBgLvl === state.bgDropletLevel)),
      );
      document.querySelectorAll('[data-lg-screen-mode]').forEach((b) =>
        b.setAttribute('aria-pressed', String(b.dataset.lgScreenMode === state.screenDropletMode)),
      );
      document.querySelectorAll('[data-lg-screen-lvl]').forEach((b) =>
        b.setAttribute('aria-pressed', String(b.dataset.lgScreenLvl === state.screenDropletLevel)),
      );

      const gv = document.getElementById('lg-exp-glow-val');
      if (gv) gv.textContent = `${state.backdropGlow}%`;
    };

    document.getElementById('lg-exp-master')?.addEventListener('click', () => {
      haptic();
      state.enabled = !state.enabled;
      saveState();
      applyExperimentState();
      if (!state.enabled && isChromiumEngine) {
        document.documentElement.dataset.glassRefract = 'chromium';
        ensureSvgFilterBank(true);
      }
      syncControlsUi();
    });

    document.querySelectorAll('[data-lg-refract]').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic();
        state.refraction = btn.dataset.lgRefract === 'medium' ? 'medium' : 'high';
        saveState();
        ensureSvgFilterBank(true);
        if (heroEngine?.place === 'front') heroEngine.reseed();
        if (screenEngine) screenEngine.configure(false);
        syncControlsUi();
      });
    });

    document.getElementById('lg-exp-glow')?.addEventListener('input', (e) => {
      state.backdropGlow = Math.min(100, Math.max(20, Number(e.target.value) || 68));
      const gv = document.getElementById('lg-exp-glow-val');
      if (gv) gv.textContent = `${state.backdropGlow}%`;
      saveState();
      scheduleBackdropRefresh();
    });

    // Hero droplets controls
    document.getElementById('lg-exp-hero-drops')?.addEventListener('click', () => {
      haptic();
      state.heroDroplets = !state.heroDroplets;
      saveState();
      syncHeroCard(true);
      syncSettingsSummary();
      syncControlsUi();
    });

    document.querySelectorAll('[data-lg-hero-place]').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic();
        state.heroDropletPlace = btn.dataset.lgHeroPlace === 'scene' ? 'scene' : 'front';
        saveState();
        syncHeroCard(true);
        syncSettingsSummary();
        syncControlsUi();
      });
    });

    document.querySelectorAll('[data-lg-hero-fmode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic();
        state.heroFrontMode = btn.dataset.lgHeroFmode === 'static' ? 'static' : 'live';
        saveState();
        syncHeroCard(true);
        syncControlsUi();
      });
    });

    document.getElementById('lg-exp-hero-rimdrip')?.addEventListener('click', () => {
      haptic();
      state.heroRimDrip = !state.heroRimDrip;
      saveState();
      syncHeroCard(true);
      syncControlsUi();
    });

    document.getElementById('lg-exp-hero-reroll')?.addEventListener('click', () => {
      haptic();
      heroEngine?.reseed?.();
    });

    document.querySelectorAll('[data-lg-hero-lvl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic();
        state.heroDropletLevel = ['light', 'medium', 'heavy'].includes(btn.dataset.lgHeroLvl) ? btn.dataset.lgHeroLvl : 'medium';
        saveState();
        syncHeroCard(true);
        syncControlsUi();
      });
    });

    document.querySelectorAll('[data-lg-hero-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic();
        state.heroDropletMode = btn.dataset.lgHeroMode === 'sync-rain' ? 'sync-rain' : 'always';
        saveState();
        syncHeroCard(true);
        syncControlsUi();
      });
    });

    // Background droplets controls
    document.getElementById('lg-exp-bg-drops')?.addEventListener('click', () => {
      haptic();
      state.bgDroplets = !state.bgDroplets;
      saveState();
      applyExperimentState();
      if (state.bgDroplets) glEngine?.reseedDroplets?.();
      syncControlsUi();
    });

    document.querySelectorAll('[data-lg-bg-lvl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic();
        state.bgDropletLevel = btn.dataset.lgBgLvl === 'light' ? 'light' : 'medium';
        saveState();
        glEngine?.reseedDroplets?.();
        syncControlsUi();
      });
    });

    // Outer-Screen real DOM-refracting droplets controls
    document.getElementById('lg-exp-screen-drops')?.addEventListener('click', () => {
      haptic();
      state.screenDroplets = !state.screenDroplets;
      saveState();
      syncScreenDroplets(true);
      syncSettingsSummary();
      syncControlsUi();
    });

    document.querySelectorAll('[data-lg-screen-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic();
        state.screenDropletMode = btn.dataset.lgScreenMode === 'live' ? 'live' : 'static';
        saveState();
        syncScreenDroplets(true);
        syncSettingsSummary();
        syncControlsUi();
      });
    });

    document.querySelectorAll('[data-lg-screen-lvl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic();
        state.screenDropletLevel = btn.dataset.lgScreenLvl === 'medium' ? 'medium' : 'light';
        saveState();
        syncScreenDroplets(true);
        syncControlsUi();
      });
    });

    document.getElementById('lg-exp-screen-reroll')?.addEventListener('click', () => {
      haptic();
      screenEngine?.reroll?.();
    });

    document.getElementById('lg-exp-tip-off-bg')?.addEventListener('click', () => {
      haptic();
      state.bgDroplets = false;
      saveState();
      applyExperimentState();
      syncControlsUi();
    });

    document.getElementById('lg-exp-done-btn')?.addEventListener('click', () => {
      haptic();
      if (core?.closeModal) {
        core.closeModal('modal-v20-studio');
      } else {
        document.getElementById('modal-v20-studio')?.classList.remove('open');
      }
      setTimeout(() => {
        if (!state.enabled) applyExperimentState();
      }, 240);
    });
  }

  function boot() {
    isChromiumEngine = detectChromium();
    loadState();
    applyExperimentState();

    document.getElementById('btn-open-glass-exp')?.addEventListener('click', () => {
      openGlassLabStudio();
    });

    const studioModal = document.getElementById('modal-v20-studio');
    if (studioModal) {
      new MutationObserver(() => {
        if (!studioModal.classList.contains('open') && !state.enabled) {
          setTimeout(() => {
            if (!studioModal.classList.contains('open') && !state.enabled) {
              applyExperimentState();
            }
          }, 240);
        }
      }).observe(studioModal, { attributes: true, attributeFilter: ['class'] });
    }
  }

  window.ChronoGlassExp = {
    openStudio: openGlassLabStudio,
    getState: () => ({
      ...state,
      chromiumRefraction: isChromiumEngine,
      bgEngineMode: glEngine?.mode || 'off',
      heroEngineMode: heroEngine
        ? heroEngine.place === 'front'
          ? `${heroEngine.mode}:${state.heroFrontMode}:${state.heroRimDrip ? 'rimdrip' : 'nodrip'}:${heroEngine.sceneId}`
          : `${heroEngine.mode}:${heroEngine.isIndoor ? 'indoor' : 'outdoor'}:${heroEngine.sceneId}`
        : 'off',
      screenEngineMode: screenEngine ? screenEngine.mode() : 'off',
    }),
    setState: (patch) => {
      state = sanitizeState({ ...state, ...patch });
      saveState();
      applyExperimentState();
      if (state.enabled) {
        if (patch.bgDroplets || patch.bgDropletLevel) glEngine?.reseedDroplets?.();
        if (
          patch.heroDroplets !== undefined ||
          patch.heroDropletPlace ||
          patch.heroFrontMode ||
          patch.heroRimDrip !== undefined ||
          patch.heroDropletLevel ||
          patch.heroDropletMode
        ) {
          syncHeroCard(true);
        }
        if (patch.screenDroplets !== undefined || patch.screenDropletMode || patch.screenDropletLevel) {
          syncScreenDroplets(true);
        }
      }
    },
    triggerHeroDemoDrip: () => heroEngine?.triggerDemoDrip?.(),
    syncHeroCard,
    refreshBackdrop: scheduleBackdropRefresh,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
