/* ============================================================================
 * Chrono v1.4 (Refined Minimalist Edition)
 * Keeps the clean v1.3 visual elegance while adding:
 * - Neon Accent Theme Switcher (Cyber Cyan / Matrix Emerald / Synthwave / AMOLED)
 * - Single-Button Schedule View Toggle (รายวัน <-> ตารางเต็ม) + Conflict Detector + PNG Export
 * - Flexible Score Log (บันทึกคะแนนเก็บ: เช็คชื่อ, รายงาน, Lab, Quiz หรือเพิ่มหัวข้อเองได้อิสระ)
 * - Course Hub with 1-Tap Google Drive & Quick Links + Auto-Save Notes
 * ============================================================================ */

(() => {
  'use strict';

  const THEMES = {
    cyan: { name: 'Cyber Cyan', accent: '#06b6d4', bright: '#22d3ee', bg: '#09090b' },
    emerald: { name: 'Matrix Emerald', accent: '#10b981', bright: '#34d399', bg: '#070c0a' },
    violet: { name: 'Synthwave Violet', accent: '#a855f7', bright: '#c084fc', bg: '#0a0811' },
    amoled: { name: 'AMOLED Black', accent: '#38bdf8', bright: '#7dd3fc', bg: '#000000' },
  };

  const LINK_TYPES = {
    drive: { label: 'Google Drive', color: '#3b82f6', icon: 'hard-drive' },
    classroom: { label: 'Classroom', color: '#10b981', icon: 'graduation-cap' },
    zoom: { label: 'Meet/Zoom', color: '#06b6d4', icon: 'video' },
    line: { label: 'LINE', color: '#22c55e', icon: 'message-circle' },
    web: { label: 'ลิงก์เว็บ', color: '#a855f7', icon: 'globe' },
  };

  const v14State = {
    initialized: false,
    showWeekendGrid: null,
    activeHubCode: null,
  };

  function C() {
    return window.__ChronoCore;
  }

  function formatNum(n) {
    const num = Number(n) || 0;
    return Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/\.?0+$/, '');
  }

  /* ==========================================================================
   * 1. NEON ACCENT THEME ENGINE
   * ========================================================================== */
  async function applyTheme(themeKey, persist = false) {
    if (window.ChronoV20?.applyTheme) {
      // Single source of truth: ChronoV20 owns appearance; skip routine non-persisting re-renders so active 13-theme palette is never clobbered
      if (persist) {
        window.ChronoV20.applyTheme(themeKey, true);
      }
      return;
    }
    const core = C();
    if (!core) return;
    const key = THEMES[themeKey] ? themeKey : 'cyan';
    const meta = THEMES[key];

    document.documentElement.dataset.theme = key;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', meta.bg);

    if (persist) {
      core.appState.data.theme = key;
      core.saveState(false);
    }

    core.$$('.theme-card').forEach((card) => {
      card.classList.toggle('selected', card.dataset.selectTheme === key);
    });

    if (core.isNativeAndroid() && !window.ChronoDevice) {
      const statusBar = window.Capacitor?.Plugins?.StatusBar;
      if (statusBar && typeof statusBar.setBackgroundColor === 'function') {
        try {
          await statusBar.setBackgroundColor({ color: meta.bg });
          await statusBar.setStyle({ style: 'DARK' });
        } catch (err) {
          console.warn('[Chrono v1.4] StatusBar update skipped:', err);
        }
      }
    }
  }

  /* ==========================================================================
   * 2. SCHEDULE VIEW TOGGLE (รายวัน <-> ตารางเต็ม) + CONFLICT DETECTOR + PNG EXPORT
   * ========================================================================== */
  function setScheduleViewMode(mode) {
    const core = C();
    if (!core) return;
    const next = mode === 'weekly' ? 'weekly' : 'daily';
    core.appState.scheduleViewMode = next;

    core.$('#schedule-daily-panel')?.classList.toggle('hidden', next !== 'daily');
    core.$('#schedule-weekly-panel')?.classList.toggle('hidden', next !== 'weekly');

    const toggleBtn = core.$('#btn-toggle-schedule-view');
    const lbl = core.$('#label-schedule-view-mode');
    if (lbl) lbl.textContent = next === 'weekly' ? 'รายวัน' : 'ตารางเต็ม';
    if (toggleBtn) {
      const iconSvg = next === 'weekly'
        ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-3.5 h-3.5 accent-text"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>'
        : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-3.5 h-3.5 accent-text"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>';
      toggleBtn.innerHTML = `${iconSvg}<span id="label-schedule-view-mode">${next === 'weekly' ? 'รายวัน' : 'ตารางเต็ม'}</span>`;
    }

    if (next === 'weekly') {
      renderWeeklyGrid();
    }
  }

  function renderWeeklyGrid() {
    const core = C();
    const container = core?.$('#weekly-grid-container');
    if (!core || !container) return;

    const allClasses = core.appState.data.classes || [];
    const hasWeekend = allClasses.some((c) => Number(c.day) === 0 || Number(c.day) === 6);
    const showAll7 = v14State.showWeekendGrid !== null ? v14State.showWeekendGrid : hasWeekend;
    const toggleBtn = core.$('#btn-weekly-toggle-weekend');
    if (toggleBtn) toggleBtn.textContent = showAll7 ? 'จ–อา (7 วัน)' : 'จ–ศ (5 วัน)';

    const daysToRender = showAll7 ? core.DAYS : core.DAYS.slice(0, 5);
    const todayDay = new Date().getDay();

    if (allClasses.length === 0) {
      container.innerHTML = `
        <div class="py-10 text-center space-y-2">
          <p class="text-sm font-medium text-zinc-300">ยังไม่มีรายวิชาในตารางเรียน</p>
          <p class="text-xs text-zinc-500">กด "+ เพิ่มวิชา" เพื่อสร้างตารางเรียนแบบเต็มสัปดาห์</p>
        </div>
      `;
      return;
    }

    let minHour = 8;
    let maxHour = 18;
    allClasses.forEach((c) => {
      const sH = Math.floor(core.timeToMinutes(c.startTime) / 60);
      const eH = Math.ceil(core.timeToMinutes(c.endTime) / 60);
      if (sH < minHour) minHour = Math.max(6, sH);
      if (eH > maxHour) maxHour = Math.min(23, eH);
    });
    if (maxHour <= minHour) maxHour = minHour + 8;

    const totalHours = maxHour - minHour;
    const pxPerHour = 52;
    const totalHeight = totalHours * pxPerHour;
    const colCount = daysToRender.length;
    const timeRailW = 32;
    const gridTemplate = `${timeRailW}px repeat(${colCount}, minmax(0, 1fr))`;

    let hourLinesHtml = '';
    for (let h = minHour; h <= maxHour; h++) {
      const top = (h - minHour) * pxPerHour;
      hourLinesHtml += `
        <div class="v20-week-hline" style="top:${top}px;">
          <span class="v20-week-hour font-mono-num" style="width:${timeRailW}px;">${core.pad2(h)}:00</span>
          <div class="v20-week-hrule"></div>
        </div>
      `;
    }

    const colsHtml = daysToRender
      .map((d) => {
        const isToday = d.id === todayDay;
        const dayClasses = core.getClassesForDay(d.id);
        const blocksHtml = dayClasses
          .map((cls) => {
            const startMin = core.timeToMinutes(cls.startTime);
            const endMin = core.timeToMinutes(cls.endTime);
            const topPx = Math.max(0, ((startMin - minHour * 60) / 60) * pxPerHour);
            const heightPx = Math.max(30, ((endMin - startMin) / 60) * pxPerHour - 2);
            const accent = cls.color || '#06b6d4';

            return `
              <button
                type="button"
                data-open-course-hub="${core.escapeHtml(cls.code)}"
                class="weekly-grid-block v20-week-block text-left border"
                style="top:${topPx}px; height:${heightPx}px; --blk:${accent}; background:${core.hexToRgba(accent, 0.2)}; border-color:${core.hexToRgba(accent, 0.55)}; border-left: 2.5px solid ${accent};"
                title="${core.escapeHtml(cls.code)} ${core.escapeHtml(cls.name)} (${cls.startTime}–${cls.endTime})"
              >
                <div class="v20-week-code font-mono-num">${core.escapeHtml(cls.code)}</div>
                ${heightPx >= 42 ? `<div class="v20-week-name">${core.escapeHtml(cls.name)}</div>` : ''}
                ${heightPx >= 64 && cls.room ? `<div class="v20-week-room">${core.escapeHtml(cls.room)}</div>` : ''}
              </button>
            `;
          })
          .join('');

        return `
          <div class="v20-week-col ${isToday ? 'is-today' : ''}" style="height:${totalHeight}px;">
            ${blocksHtml}
          </div>
        `;
      })
      .join('');

    const headerHtml = daysToRender
      .map((d) => {
        const isToday = d.id === todayDay;
        return `
          <div class="v20-week-hdr ${isToday ? 'accent-pill font-bold' : 'font-medium'}">
            ${d.short}
          </div>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="v20-week-inner" data-col-count="${colCount}" data-px-per-hour="${pxPerHour}" style="width:100%; min-width:100%;">
        <div class="pb-1.5" style="display:grid; grid-template-columns:${gridTemplate}; align-items:center;">
          <span></span>${headerHtml}
        </div>
        <div class="relative" style="height:${totalHeight + 10}px;">
          ${hourLinesHtml}
          <div class="relative" style="z-index:10; display:grid; grid-template-columns:${gridTemplate};">
            <span></span>${colsHtml}
          </div>
        </div>
      </div>
    `;
  }

  function checkClassConflicts() {
    const core = C();
    const warnEl = core?.$('#class-conflict-warning');
    if (!core || !warnEl) return;

    const editId = core.$('#class-id')?.value || '';
    const orderedDays = core.getOrderedSelectedDays();
    if (!orderedDays.length) {
      warnEl.classList.add('hidden');
      return;
    }

    const usePerDay = core.appState.classForm.mode === 'add' && orderedDays.length > 1 && core.appState.classForm.customPerDay;
    if (usePerDay) core.capturePerDaySlotValues();

    const conflicts = [];
    for (const dayId of orderedDays) {
      const slot = usePerDay
        ? core.appState.classForm.perDaySlots[dayId] || {}
        : {
            startTime: core.$('#class-start')?.value || '09:00',
            endTime: core.$('#class-end')?.value || '10:30',
          };
      const sMin = core.timeToMinutes(core.normalizeTimeHHMM(slot.startTime));
      const eMin = core.timeToMinutes(core.normalizeTimeHHMM(slot.endTime));
      if (eMin <= sMin) continue;

      const dayExisting = core.getClassesForDay(dayId).filter((c) => c.id !== editId);
      for (const ex of dayExisting) {
        const exS = core.timeToMinutes(ex.startTime);
        const exE = core.timeToMinutes(ex.endTime);
        if (sMin < exE && eMin > exS) {
          conflicts.push({
            dayName: core.getDayInfo(dayId).full,
            code: ex.code,
            range: `${ex.startTime}–${ex.endTime}`,
          });
        }
      }
    }

    if (conflicts.length === 0) {
      warnEl.classList.add('hidden');
      warnEl.innerHTML = '';
      return;
    }

    warnEl.innerHTML = `
      <div class="flex items-center gap-1.5 font-semibold text-amber-300">
        <i data-lucide="alert-triangle" class="w-3.5 h-3.5 shrink-0"></i>
        <span>พบเวลาเรียนชนกัน ${conflicts.length} คาบ (ยังบันทึกได้หากต้องการ)</span>
      </div>
      <ul class="space-y-0.5 pl-5 list-disc text-[11px] text-amber-200/90">
        ${conflicts
          .slice(0, 4)
          .map((cf) => `<li>${core.escapeHtml(cf.dayName)} ชนกับ <span class="font-mono-num font-bold">${core.escapeHtml(cf.code)}</span> (${cf.range})</li>`)
          .join('')}
      </ul>
    `;
    warnEl.classList.remove('hidden');
    core.refreshIcons();
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  async function exportTimetablePNG(opts = {}) {
    const shareMode = Boolean(opts && opts.share);
    const core = C();
    if (!core) return;
    const allClasses = core.appState.data.classes || [];
    if (allClasses.length === 0) {
      core.showToast('กรุณาเพิ่มรายวิชาก่อนส่งออกเป็นรูปภาพ', 'amber');
      return;
    }

    const v20Theme = window.ChronoV20?.getWidgetThemePayload?.();
    const themeKey = core.appState.data.theme || 'cyan';
    const legacy = THEMES[themeKey] || THEMES.cyan;
    const isDark = v20Theme ? Boolean(v20Theme.dark) : true;
    const bgCol = v20Theme?.bg || legacy.bg;
    const paperCol = v20Theme?.paper || (themeKey === 'amoled' ? '#070709' : '#14141a');
    const inkCol = v20Theme?.ink || (isDark ? '#fafafa' : '#142032');
    const mutedCol = v20Theme?.muted || (isDark ? '#a1a1aa' : '#536278');
    const accentCol = v20Theme?.accent || legacy.bright;
    const lineCol = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(20,32,50,0.1)';

    const W = 1080;
    const H = 1920;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = bgCol;
    ctx.fillRect(0, 0, W, H);

    if (themeKey !== 'black' && themeKey !== 'amoled') {
      const g1 = ctx.createRadialGradient(160, 180, 10, 160, 180, 560);
      g1.addColorStop(0, core.hexToRgba(accentCol, isDark ? 0.22 : 0.16));
      g1.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, W, H);

      const g2 = ctx.createRadialGradient(920, 1620, 10, 920, 1620, 520);
      g2.addColorStop(0, core.hexToRgba(accentCol, isDark ? 0.14 : 0.1));
      g2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, W, H);
    }

    const activeSem = (core.appState.data.semesters?.list || []).find(
      (s) => s.id === core.appState.data.semesters?.activeId,
    );
    const semText = activeSem?.name ? ` • ${activeSem.name}` : '';

    ctx.fillStyle = accentCol;
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.fillText(`CHRONO • CLASS TIMETABLE${semText}`, 64, 148);

    ctx.fillStyle = inkCol;
    ctx.font = '700 54px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText('ตารางเรียนประจำสัปดาห์', 64, 218);

    ctx.fillStyle = mutedCol;
    ctx.font = '500 24px "IBM Plex Sans Thai", sans-serif';
    const uniqCourses = core.getUniqueCourses();
    ctx.fillText(`${uniqCourses.length} รายวิชา • ${allClasses.length} คาบต่อสัปดาห์`, 64, 262);

    const hasWeekend = allClasses.some((c) => Number(c.day) === 0 || Number(c.day) === 6);
    const showAll7 = v14State.showWeekendGrid !== null ? v14State.showWeekendGrid : hasWeekend;
    const days = showAll7 ? core.DAYS : core.DAYS.slice(0, 5);

    let minHour = 8;
    let maxHour = 18;
    allClasses.forEach((c) => {
      minHour = Math.min(minHour, Math.max(6, Math.floor(core.timeToMinutes(c.startTime) / 60)));
      maxHour = Math.max(maxHour, Math.min(23, Math.ceil(core.timeToMinutes(c.endTime) / 60)));
    });

    const gridX = 132;
    const gridY = 368;
    const gridW = W - gridX - 54;
    const gridH = 1170;
    const colW = gridW / days.length;
    const totalHours = Math.max(6, maxHour - minHour);
    const hourH = gridH / totalHours;

    drawRoundedRect(ctx, 48, 306, W - 96, gridH + 92, 32);
    ctx.fillStyle = paperCol;
    ctx.fill();
    ctx.strokeStyle = lineCol;
    ctx.lineWidth = 2;
    ctx.stroke();

    days.forEach((d, idx) => {
      const cx = gridX + idx * colW + colW / 2;
      ctx.fillStyle = inkCol;
      ctx.font = '700 26px "IBM Plex Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(d.short, cx, 352);
    });
    ctx.textAlign = 'left';

    for (let h = minHour; h <= maxHour; h++) {
      const y = gridY + (h - minHour) * hourH;
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(gridX, y);
      ctx.lineTo(gridX + gridW, y);
      ctx.stroke();

      ctx.fillStyle = mutedCol;
      ctx.font = '600 20px "JetBrains Mono", monospace';
      ctx.fillText(`${core.pad2(h)}:00`, 62, y + 7);
    }

    for (let i = 0; i <= days.length; i++) {
      const x = gridX + i * colW;
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, gridY);
      ctx.lineTo(x, gridY + gridH);
      ctx.stroke();
    }

    const wrapLine = (text, maxW, font) => {
      ctx.font = font;
      const str = String(text || '');
      if (ctx.measureText(str).width <= maxW) return [str];
      const words = str.split(/\s+/);
      const lines = [];
      let cur = '';
      const pushLong = (token) => {
        if (ctx.measureText(token).width <= maxW) {
          cur = token;
          return;
        }
        const hIdx = token.indexOf('-');
        if (hIdx > 0 && hIdx < token.length - 1) {
          const head = token.slice(0, hIdx + 1);
          const tail = token.slice(hIdx + 1);
          if (ctx.measureText(head).width <= maxW) {
            lines.push(head);
            if (lines.length < 2) {
              if (ctx.measureText(tail).width <= maxW) cur = tail;
              else pushLong(tail);
            }
            return;
          }
        }
        let chunk = '';
        for (const ch of token) {
          const t = chunk + ch;
          if (chunk && ctx.measureText(t).width > maxW) {
            lines.push(chunk);
            chunk = ch;
            if (lines.length >= 2) break;
          } else {
            chunk = t;
          }
        }
        if (lines.length < 2) cur = chunk;
      };
      for (const w of words) {
        const test = cur ? `${cur} ${w}` : w;
        if (ctx.measureText(test).width <= maxW) cur = test;
        else {
          if (cur) lines.push(cur);
          cur = '';
          if (lines.length >= 2) break;
          pushLong(w);
        }
      }
      if (cur && lines.length < 2) lines.push(cur);
      return lines.slice(0, 2);
    };

    days.forEach((d, colIdx) => {
      core.getClassesForDay(d.id).forEach((cls) => {
        const sMin = core.timeToMinutes(cls.startTime);
        const eMin = core.timeToMinutes(cls.endTime);
        const bx = gridX + colIdx * colW + 5;
        const by = gridY + ((sMin - minHour * 60) / 60) * hourH + 3;
        const bw = colW - 10;
        const bh = Math.max(48, ((eMin - sMin) / 60) * hourH - 6);
        const blkColor = cls.color || accentCol;

        drawRoundedRect(ctx, bx, by, bw, bh, 16);
        ctx.fillStyle = core.hexToRgba(blkColor, isDark ? 0.22 : 0.14);
        ctx.fill();
        ctx.strokeStyle = core.hexToRgba(blkColor, isDark ? 0.72 : 0.55);
        ctx.lineWidth = 2.5;
        ctx.stroke();

        drawRoundedRect(ctx, bx + 2, by + 8, 6, bh - 16, 4);
        ctx.fillStyle = blkColor;
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.rect(bx + 12, by + 6, bw - 16, bh - 12);
        ctx.clip();

        ctx.fillStyle = isDark ? '#ffffff' : inkCol;
        ctx.font = days.length === 7 ? '700 18px "JetBrains Mono", monospace' : '700 22px "JetBrains Mono", monospace';
        ctx.fillText(cls.code, bx + 14, by + 30);

        let curY = by + 56;
        if (bh >= 72) {
          ctx.fillStyle = isDark ? '#e4e4e7' : inkCol;
          const nameFont = days.length === 7 ? '600 15px "IBM Plex Sans Thai", sans-serif' : '600 18px "IBM Plex Sans Thai", sans-serif';
          const nameLines = wrapLine(cls.name, bw - 22, nameFont);
          ctx.font = nameFont;
          nameLines.forEach((ln) => {
            ctx.fillText(ln, bx + 14, curY);
            curY += days.length === 7 ? 19 : 22;
          });
        }
        if (bh >= 106 && curY + 14 <= by + bh - 6) {
          ctx.fillStyle = mutedCol;
          ctx.font = days.length === 7 ? '500 13px "JetBrains Mono", monospace' : '500 16px "JetBrains Mono", monospace';
          ctx.fillText(`${cls.startTime}–${cls.endTime}`, bx + 14, curY + 2);
          curY += 22;
        }
        if (bh >= 134 && cls.room && curY + 12 <= by + bh - 4) {
          ctx.fillStyle = isDark ? '#d4d4d8' : mutedCol;
          ctx.font = days.length === 7 ? '500 13px "IBM Plex Sans Thai", sans-serif' : '500 16px "IBM Plex Sans Thai", sans-serif';
          ctx.fillText(cls.room, bx + 14, curY + 2);
        }
        ctx.restore();
      });
    });

    let legY = 1618;
    ctx.fillStyle = mutedCol;
    ctx.font = '600 22px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText('รายวิชาทั้งหมด', 64, legY);
    legY += 42;

    uniqCourses.slice(0, 8).forEach((course, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const lx = 64 + col * 490;
      const ly = legY + row * 48;
      ctx.fillStyle = course.color || accentCol;
      ctx.beginPath();
      ctx.arc(lx + 10, ly - 7, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = inkCol;
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.fillText(course.code, lx + 28, ly);
      const codeW = ctx.measureText(course.code).width;

      ctx.fillStyle = mutedCol;
      ctx.font = '500 21px "IBM Plex Sans Thai", sans-serif';
      const shortName = course.name.length > 26 ? course.name.slice(0, 26) + '…' : course.name;
      ctx.fillText(shortName, lx + Math.max(138, 28 + codeW + 16), ly);
    });

    const verLabel = window.ChronoV16?.APP_VERSION ? `v${window.ChronoV16.APP_VERSION}` : 'v2.0';
    ctx.fillStyle = mutedCol;
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText(`GENERATED BY CHRONO ${verLabel.toUpperCase()}`, 64, H - 54);

    const filename = `chrono-timetable-${new Date().toISOString().slice(0, 10)}-${Date.now().toString().slice(-4)}.png`;
    const dataUrl = canvas.toDataURL('image/png');
    const base64Data = dataUrl.split(',')[1];

    if (core.isNativeAndroid()) {
      // Explicit Share mode (secondary share button)
      if (shareMode) {
        const fsPlugin = window.Capacitor?.Plugins?.Filesystem;
        const sharePlugin = window.Capacitor?.Plugins?.Share;
        if (fsPlugin && sharePlugin) {
          try {
            const writeRes = await fsPlugin.writeFile({
              path: filename,
              data: base64Data,
              directory: 'CACHE',
            });
            await sharePlugin.share({
              title: 'ตารางเรียน Chrono',
              text: 'ตารางเรียนประจำสัปดาห์จาก Chrono',
              url: writeRes.uri,
              dialogTitle: 'แชร์ภาพตารางเรียน',
            });
          } catch (err) {
            const msg = String(err?.message || err || '').toLowerCase();
            if (!msg.includes('cancel')) {
              console.warn('[Chrono] Native PNG share failed:', err);
              core.showToast('แชร์ภาพไม่สำเร็จ กรุณาลองอีกครั้ง', 'rose');
            }
          }
          return;
        }
        core.showToast('อุปกรณ์นี้ไม่รองรับหน้าต่างแชร์', 'amber');
        return;
      }

      // Direct Save-to-Gallery mode (primary button -> Pictures/Chrono/)
      const mediaPlugin = window.Capacitor?.Plugins?.ChronoMedia;
      if (mediaPlugin && typeof mediaPlugin.saveImageToGallery === 'function') {
        try {
          const saved = await mediaPlugin.saveImageToGallery({
            base64: base64Data,
            filename,
            album: 'Chrono',
          });
          core.showToast(`บันทึกลงคลังรูปภาพแล้ว (${saved?.displayPath || 'Pictures/Chrono'})`, 'emerald');
          return;
        } catch (err) {
          console.warn('[Chrono] Native Gallery save failed:', err);
          core.showToast('บันทึกรูปไม่สำเร็จ กรุณาลองอีกครั้ง', 'rose');
          return;
        }
      }
    }

    if (window.ChronoPWA?.shareOrDownloadPng) {
      const outcome = await window.ChronoPWA.shareOrDownloadPng(dataUrl, filename, 'ตารางเรียน Chrono');
      if (outcome === 'shared') core.showToast('เลือก “บันทึกรูปภาพ” เพื่อเก็บลงเครื่องได้เลย', 'emerald');
      else if (outcome === 'downloaded') core.showToast(`ดาวน์โหลด ${filename} แล้ว`, 'emerald');
      return;
    }

    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    core.showToast(`ดาวน์โหลด ${filename} แล้ว`, 'emerald');
  }

  /* ==========================================================================
   * 3. FLEXIBLE SCORE LOG (บันทึกคะแนนเก็บ เช็คชื่อ รายงาน หรือเพิ่มหัวข้อเองได้)
   * ========================================================================== */
  function setTasksSubView(mode) {
    const core = C();
    if (!core) return;
    const target = mode === 'scores' ? 'scores' : 'tasks';
    core.appState.tasksSubView = target;

    core.$('#tasks-subview-tasks')?.classList.toggle('hidden', target !== 'tasks');
    core.$('#tasks-subview-scores')?.classList.toggle('hidden', target !== 'scores');

    const heading = core.$('#tasks-view-heading');
    if (heading) heading.textContent = target === 'scores' ? 'บันทึกคะแนนเก็บ' : 'งานและกิจกรรม';

    const toggleBtn = core.$('#btn-toggle-scores-mode');
    if (toggleBtn) {
      const iconSvg = target === 'scores'
        ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-3.5 h-3.5 text-violet-400"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>'
        : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-3.5 h-3.5 text-emerald-400"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/></svg>';
      toggleBtn.innerHTML = `${iconSvg}<span id="label-scores-mode">${target === 'scores' ? 'งาน/กิจกรรม' : 'คะแนนเก็บ'}</span>`;
    }

    const addLbl = core.$('#btn-add-task-header-label');
    if (addLbl) addLbl.textContent = target === 'scores' ? 'เพิ่มคะแนน' : 'เพิ่มรายการ';

    if (target === 'scores') renderScoresView();
  }

  const SCORE_CATEGORIES = {
    classwork: 'คะแนนเก็บ',
    quiz: 'Quiz',
    midterm: 'กลางภาค',
    final: 'ปลายภาค',
  };

  function inferScoreCategory(label, explicitCat) {
    if (SCORE_CATEGORIES[explicitCat]) return explicitCat;
    const s = String(label || '');
    if (/กลางภาค|midterm/i.test(s)) return 'midterm';
    if (/ปลายภาค|final/i.test(s)) return 'final';
    if (/quiz|สอบย่อย|ควิซ/i.test(s)) return 'quiz';
    return 'classwork';
  }

  function renderScoresView() {
    const core = C();
    const summaryEl = core?.$('#scores-summary-bar');
    const listEl = core?.$('#scores-course-list');
    if (!core || !listEl) return;

    const courses = core.getUniqueCourses();
    const scoreLogs = core.appState.data.scoreLogs || {};

    if (courses.length === 0) {
      if (summaryEl) summaryEl.innerHTML = '';
      listEl.innerHTML = `
        <div class="glass-card rounded-3xl p-8 text-center space-y-2">
          <p class="text-sm font-semibold text-zinc-200">ยังไม่มีรายวิชาสำหรับบันทึกคะแนนเก็บ</p>
          <p class="text-xs text-zinc-500">เพิ่มรายวิชาในแท็บ "ตารางเรียน" ก่อน แล้วกลับมาจดคะแนนเช็คชื่อ รายงาน หรือสอบย่อยได้ที่นี่</p>
        </div>
      `;
      return;
    }

    let totalEntries = 0;
    let coursesWithScores = 0;
    const courseRows = courses.map((course) => {
      const items = Array.isArray(scoreLogs[course.code]) ? scoreLogs[course.code] : [];
      if (items.length > 0) {
        coursesWithScores++;
        totalEntries += items.length;
      }
      const totalEarned = items.reduce((sum, it) => sum + (Number(it.earned) || 0), 0);
      const maxItems = items.filter((it) => it.max !== null && Number(it.max) > 0);
      const totalMax = maxItems.reduce((sum, it) => sum + Number(it.max), 0);
      const weightedItems = items.filter((it) => it.weight !== null && Number(it.weight) > 0 && it.max !== null && Number(it.max) > 0);
      const totalWeight = weightedItems.reduce((sum, it) => sum + Number(it.weight), 0);
      const weightedEarned = weightedItems.reduce((sum, it) => sum + (Number(it.earned) / Number(it.max)) * Number(it.weight), 0);
      const pct = totalWeight > 0
        ? Math.min(100, Math.round((weightedEarned / totalWeight) * 100))
        : totalMax > 0
        ? Math.min(100, Math.round((totalEarned / totalMax) * 100))
        : null;
      return { course, items, totalEarned, totalMax, totalWeight, weightedEarned, pct };
    });

    // Show courses that already have recorded scores first
    courseRows.sort((a, b) => b.items.length - a.items.length);

    if (summaryEl) {
      summaryEl.innerHTML = `
        <div class="glass-card rounded-2xl px-4 py-3 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="text-xs font-semibold text-zinc-100">สรุปการบันทึกคะแนน</div>
            <div class="text-[11px] text-zinc-400 mt-0.5">บันทึกแล้ว ${totalEntries} หัวข้อ ใน ${coursesWithScores} / ${courses.length} วิชา</div>
          </div>
          <button type="button" data-open-score-modal="new" class="shrink-0 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-semibold active:scale-95 transition">
            + จดคะแนน
          </button>
        </div>
      `;
    }

    listEl.innerHTML = courseRows
      .map(({ course, items, totalEarned, totalMax, totalWeight, weightedEarned, pct }) => {
        const itemsHtml = items.length
          ? items
              .map((it) => {
                const cat = inferScoreCategory(it.label, it.category);
                const catLabel = SCORE_CATEGORIES[cat] || 'คะแนนเก็บ';
                const scoreStr = it.max ? `${formatNum(it.earned)} / ${formatNum(it.max)}` : `+${formatNum(it.earned)}`;
                const hasWeight = it.weight !== null && it.weight !== undefined && Number(it.weight) > 0;
                const contrib = hasWeight && it.max ? ((Number(it.earned) / Number(it.max)) * Number(it.weight)).toFixed(1) : null;
                return `
                  <button
                    type="button"
                    data-edit-score-course="${core.escapeHtml(course.code)}"
                    data-edit-score-id="${core.escapeHtml(it.id)}"
                    class="w-full text-left flex items-center justify-between gap-2 rounded-xl bg-white/[0.035] hover:bg-white/[0.07] border border-white/[0.06] px-3 py-2 transition active:scale-[0.99]"
                  >
                    <div class="min-w-0 flex-1">
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="v20-score-cat is-${cat}">${catLabel}</span>
                        ${hasWeight ? `<span class="v20-score-weight">น้ำหนัก ${formatNum(it.weight)}%${contrib ? ` (+${contrib}%)` : ''}</span>` : ''}
                      </div>
                      <div class="text-xs font-medium text-zinc-100 truncate mt-1">${core.escapeHtml(it.label)}</div>
                      ${it.note ? `<div class="text-[10px] text-zinc-500 truncate mt-0.5">${core.escapeHtml(it.note)}</div>` : ''}
                    </div>
                    <span class="font-mono-num text-xs font-bold text-emerald-300 shrink-0">${scoreStr}</span>
                  </button>
                `;
              })
              .join('')
          : '<p class="text-[11px] text-zinc-500 py-1">ยังไม่มีรายการคะแนน — กด "+ เพิ่มหัวข้อ" หรือให้ AI ช่วยจดคะแนนได้เลย</p>';

        const totalBadge =
          items.length === 0
            ? '<span class="font-mono-num text-[11px] text-zinc-500">0 คะแนน</span>'
            : totalWeight > 0
            ? `<span class="font-mono-num text-xs font-bold text-emerald-300">ถ่วงน้ำหนัก ${formatNum(weightedEarned)} / ${formatNum(totalWeight)}% <span class="text-[10px] text-zinc-400">(${pct}%)</span></span>`
            : totalMax > 0
            ? `<span class="font-mono-num text-xs font-bold text-emerald-300">${formatNum(totalEarned)} / ${formatNum(totalMax)} <span class="text-[10px] text-zinc-400">(${pct}%)</span></span>`
            : `<span class="font-mono-num text-xs font-bold text-emerald-300">รวม ${formatNum(totalEarned)} คะแนน</span>`;

        return `
          <article class="glass-card relative overflow-hidden rounded-2xl p-4 pl-5 space-y-2.5">
            <span class="absolute left-0 top-3 bottom-3 w-1 rounded-r-full" style="background:${course.color}"></span>

            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="font-mono-num text-xs font-bold" style="color:${course.color}">${core.escapeHtml(course.code)}</span>
                  ${totalBadge}
                </div>
                <h3 class="text-sm font-semibold text-zinc-100 truncate mt-0.5">${core.escapeHtml(course.name)}</h3>
              </div>
              <button
                type="button"
                data-open-score-modal="new"
                data-score-course="${core.escapeHtml(course.code)}"
                class="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-emerald-500/15 border border-white/10 hover:border-emerald-500/35 text-zinc-300 hover:text-emerald-300 text-[11px] font-semibold active:scale-95 transition"
              >
                <i data-lucide="plus" class="w-3 h-3"></i>
                <span>เพิ่มหัวข้อ</span>
              </button>
            </div>

            ${
              pct !== null
                ? `<div class="h-1.5 rounded-full bg-white/[0.06] overflow-hidden"><div class="h-full rounded-full transition-all" style="width:${pct}%; background:${course.color}"></div></div>`
                : ''
            }

            <div class="space-y-1.5">${itemsHtml}</div>
          </article>
        `;
      })
      .join('');

    core.refreshIcons();
  }

  function openScoreModal(scoreId = null, prefillCourse = '') {
    const core = C();
    if (!core) return;
    const courses = core.getUniqueCourses();
    if (courses.length === 0) {
      core.showToast('กรุณาเพิ่มรายวิชาในตารางเรียนก่อนบันทึกคะแนนเก็บ', 'amber');
      return;
    }

    const select = core.$('#score-course');
    select.innerHTML = courses
      .map((c) => `<option value="${core.escapeHtml(c.code)}">${core.escapeHtml(c.code)} — ${core.escapeHtml(c.name)}</option>`)
      .join('');

    const delBtn = core.$('#btn-delete-score-modal');
    const catEl = core.$('#score-category');
    const weightEl = core.$('#score-weight');
    if (scoreId && scoreId !== 'new' && prefillCourse) {
      const code = prefillCourse.toUpperCase();
      const item = (core.appState.data.scoreLogs?.[code] || []).find((x) => x.id === scoreId);
      if (!item) return;
      core.$('#modal-score-title').textContent = 'แก้ไขรายการคะแนน';
      core.$('#score-id').value = item.id;
      select.value = code;
      select.dataset.prevCourse = code;
      core.$('#score-label').value = item.label || '';
      if (catEl) catEl.value = inferScoreCategory(item.label, item.category);
      if (weightEl) weightEl.value = item.weight !== null && item.weight !== undefined ? item.weight : '';
      core.$('#score-earned').value = item.earned;
      core.$('#score-max').value = item.max !== null && item.max !== undefined ? item.max : '';
      core.$('#score-note').value = item.note || '';
      delBtn.classList.remove('hidden');
    } else {
      core.$('#modal-score-title').textContent = 'บันทึกคะแนน';
      core.$('#score-id').value = '';
      select.value = prefillCourse && courses.some((c) => c.code === prefillCourse.toUpperCase())
        ? prefillCourse.toUpperCase()
        : courses[0].code;
      select.dataset.prevCourse = '';
      core.$('#score-label').value = '';
      if (catEl) catEl.value = 'classwork';
      if (weightEl) weightEl.value = '';
      core.$('#score-earned').value = '';
      core.$('#score-max').value = '';
      core.$('#score-note').value = '';
      delBtn.classList.add('hidden');
    }

    core.openModal('modal-score');
    core.refreshIcons();
  }

  function handleScoreSubmit(e) {
    e.preventDefault();
    const core = C();
    const id = core.$('#score-id').value;
    const courseCode = (core.$('#score-course').value || '').toUpperCase();
    const prevCourse = (core.$('#score-course').dataset.prevCourse || '').toUpperCase();
    const label = core.$('#score-label').value.trim();
    const category = inferScoreCategory(label, core.$('#score-category')?.value);
    const weightRaw = (core.$('#score-weight')?.value || '').trim();
    const weight = weightRaw !== '' && Number(weightRaw) > 0 ? Math.min(100, Number(weightRaw)) : null;
    const earned = Number(core.$('#score-earned').value);
    const maxRaw = core.$('#score-max').value.trim();
    const max = maxRaw !== '' && Number(maxRaw) > 0 ? Number(maxRaw) : null;
    const note = core.$('#score-note').value.trim();

    if (!courseCode || !label || Number.isNaN(earned)) return;

    if (!core.appState.data.scoreLogs) core.appState.data.scoreLogs = {};

    // If user moved entry to a different course during edit, remove from old course
    if (id && prevCourse && prevCourse !== courseCode && Array.isArray(core.appState.data.scoreLogs[prevCourse])) {
      core.appState.data.scoreLogs[prevCourse] = core.appState.data.scoreLogs[prevCourse].filter((x) => x.id !== id);
    }

    if (!Array.isArray(core.appState.data.scoreLogs[courseCode])) {
      core.appState.data.scoreLogs[courseCode] = [];
    }

    const entry = {
      id: id || core.uid('sc'),
      label,
      category,
      earned: Math.max(0, earned),
      max,
      weight,
      note,
      createdAt: new Date().toISOString(),
      isMock: false,
    };

    const arr = core.appState.data.scoreLogs[courseCode];
    const idx = id ? arr.findIndex((x) => x.id === id) : -1;
    if (idx !== -1) {
      arr[idx] = entry;
      core.showToast(`อัปเดตคะแนน "${label}" แล้ว`, 'cyan');
    } else {
      arr.push(entry);
      core.showToast(`บันทึก "${label}" (${formatNum(earned)}${max ? '/' + formatNum(max) : ''}) แล้ว`, 'emerald');
    }

    core.saveState();
    core.closeModal('modal-score');
    renderScoresView();
    if (v14State.activeHubCode === courseCode) renderCourseHubBody();
  }

  function requestDeleteScoreItem() {
    const core = C();
    const id = core.$('#score-id').value;
    const courseCode = (core.$('#score-course').dataset.prevCourse || core.$('#score-course').value || '').toUpperCase();
    if (!id || !courseCode) return;
    const item = (core.appState.data.scoreLogs?.[courseCode] || []).find((x) => x.id === id);
    if (!item) return;

    core.showConfirm({
      title: 'ลบรายการคะแนนนี้?',
      message: `ต้องการลบ "${item.label}" (${formatNum(item.earned)}${item.max ? '/' + formatNum(item.max) : ''}) ใช่หรือไม่?`,
      confirmText: 'ลบรายการ',
      confirmTone: 'rose',
      onConfirm: () => {
        core.appState.data.scoreLogs[courseCode] = (core.appState.data.scoreLogs[courseCode] || []).filter((x) => x.id !== id);
        core.saveState();
        core.closeModal('modal-score');
        renderScoresView();
        core.showToast('ลบรายการคะแนนเรียบร้อย', 'rose');
      },
    });
  }

  /* ==========================================================================
   * 4. COURSE HUB (Google Drive & Quick Links + Notes + Score Summary)
   * ========================================================================== */
  function openCourseHub(courseCode) {
    const core = C();
    if (!core || !courseCode) return;
    v14State.activeHubCode = String(courseCode).toUpperCase();
    renderCourseHubBody();
    core.openModal('modal-course-hub');
    core.refreshIcons();
  }

  function renderCourseHubBody() {
    const core = C();
    const container = core?.$('#course-hub-body');
    const code = v14State.activeHubCode;
    if (!core || !container || !code) return;

    const slots = core.appState.data.classes
      .filter((c) => c.code.toUpperCase() === code)
      .sort((a, b) => core.DAYS.findIndex((d) => d.id === a.day) - core.DAYS.findIndex((d) => d.id === b.day));
    const primary = slots[0] || { code, name: code, color: '#06b6d4', instructor: '' };
    const accent = primary.color || '#06b6d4';

    if (!core.appState.data.courseHubs) core.appState.data.courseHubs = {};
    const hub = core.appState.data.courseHubs[code] || { notes: '', links: [] };
    const scores = core.appState.data.scoreLogs?.[code] || [];
    const totalEarned = scores.reduce((s, x) => s + (Number(x.earned) || 0), 0);
    const totalMax = scores.filter((x) => x.max).reduce((s, x) => s + Number(x.max), 0);
    const pendingTasks = core.appState.data.tasks.filter((t) => !t.completed && t.courseCode.toUpperCase() === code);

    const slotsHtml = slots
      .map(
        (s) => `
          <div class="flex items-center justify-between gap-2 text-xs rounded-xl bg-white/[0.04] border border-white/[0.06] px-3 py-2">
            <div class="min-w-0">
              <span class="font-semibold text-zinc-200">${core.getDayInfo(s.day).full}</span>
              <span class="font-mono-num text-zinc-300 ml-1.5">${s.startTime}–${s.endTime}</span>
              ${s.room ? `<span class="text-zinc-400 ml-1.5">• ${core.escapeHtml(s.room)}</span>` : ''}
            </div>
            <button type="button" data-hub-edit-slot="${core.escapeHtml(s.id)}" class="text-[11px] accent-text font-medium shrink-0">แก้ไข</button>
          </div>
        `
      )
      .join('');

    const linksHtml = (hub.links || []).length
      ? hub.links
          .map((lnk) => {
            const meta = LINK_TYPES[lnk.type] || LINK_TYPES.drive;
            return `
              <div class="flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2">
                <a href="${core.escapeHtml(lnk.url)}" target="_blank" rel="noopener noreferrer" class="flex items-center gap-2 min-w-0 flex-1 text-xs font-medium text-zinc-100 hover:underline">
                  <span class="w-6 h-6 rounded-lg flex items-center justify-center shrink-0" style="background:${core.hexToRgba(meta.color, 0.16)}; color:${meta.color}">
                    <i data-lucide="${meta.icon}" class="w-3.5 h-3.5"></i>
                  </span>
                  <span class="truncate">${core.escapeHtml(lnk.label)}</span>
                  <i data-lucide="external-link" class="w-3 h-3 text-zinc-500 shrink-0"></i>
                </a>
                <button type="button" data-hub-del-link="${core.escapeHtml(lnk.id)}" aria-label="ลบลิงก์" class="w-7 h-7 rounded-lg hover:bg-rose-500/20 text-zinc-500 hover:text-rose-300 flex items-center justify-center shrink-0">
                  <i data-lucide="x" class="w-3.5 h-3.5"></i>
                </button>
              </div>
            `;
          })
          .join('')
      : '<p class="text-[11px] text-zinc-500">ยังไม่มีลิงก์ประจำวิชา แตะ “+ เพิ่มลิงก์” เพื่อแปะ Google Drive หรือ Classroom</p>';

    container.innerHTML = `
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <div class="flex items-center gap-2 mb-1">
            <span class="font-mono-num text-xs font-bold px-2 py-0.5 rounded-full accent-pill">${core.escapeHtml(code)}</span>
            <span class="text-[11px] text-zinc-400">ปัดลงตรงไหนก็ได้เพื่อปิด</span>
          </div>
          <h3 id="hub-course-name" class="text-lg font-bold text-zinc-50 leading-snug">${core.escapeHtml(primary.name)}</h3>
          ${primary.instructor ? `<p class="text-xs text-zinc-400 mt-0.5">${core.escapeHtml(primary.instructor)}</p>` : ''}
        </div>
        <button type="button" data-close-modal="modal-course-hub" class="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-zinc-400 shrink-0">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>

      <!-- Unified Theme-Matched Quick Actions -->
      <div class="grid grid-cols-2 gap-2">
        <button type="button" data-hub-add-score="${core.escapeHtml(code)}" class="py-2.5 px-3 rounded-xl accent-pill text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition">
          <i data-lucide="clipboard-list" class="w-3.5 h-3.5"></i>
          <span>จดคะแนนเก็บ ${scores.length ? `(${formatNum(totalEarned)}${totalMax ? '/' + formatNum(totalMax) : ''})` : ''}</span>
        </button>
        <button type="button" data-hub-add-task="${core.escapeHtml(code)}" class="py-2.5 px-3 rounded-xl bg-white/[0.05] border border-white/10 text-zinc-100 text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition">
          <i data-lucide="plus" class="w-3.5 h-3.5"></i>
          <span>เพิ่มงานวิชานี้</span>
        </button>
      </div>

      <!-- Links Section (Add Form Collapsed by Default!) -->
      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-xs font-semibold text-zinc-300">ลิงก์ประจำวิชา</span>
          <button type="button" id="btn-hub-toggle-link-form" class="text-xs font-semibold accent-text">+ เพิ่มลิงก์</button>
        </div>
        <div class="space-y-1.5">${linksHtml}</div>
        <form id="form-hub-add-link" class="hidden rounded-xl bg-white/[0.03] border border-white/10 p-2.5 grid grid-cols-12 gap-1.5">
          <select id="hub-link-type" class="cyber-input !py-2 !px-2 !text-xs col-span-5">
            <option value="drive">Google Drive</option>
            <option value="classroom">Classroom</option>
            <option value="zoom">Meet / Zoom</option>
            <option value="line">LINE</option>
            <option value="web">เว็บอื่นๆ</option>
          </select>
          <input id="hub-link-label" type="text" maxlength="40" placeholder="ชื่อลิงก์ (เช่น สไลด์เรียน)" class="cyber-input !py-2 !px-2.5 !text-xs col-span-7" />
          <input id="hub-link-url" type="url" required placeholder="https://drive.google.com/..." class="cyber-input !py-2 !px-2.5 !text-xs col-span-9 font-mono-num" />
          <button type="submit" class="col-span-3 py-2 rounded-xl accent-btn-primary text-xs font-bold active:scale-95 transition">เพิ่ม</button>
        </form>
      </div>

      <!-- Compact Schedule Slots -->
      <div class="space-y-1.5">
        <div class="text-xs font-semibold text-zinc-300">เวลาและห้องเรียน (${slots.length} คาบ/สัปดาห์)</div>
        <div class="rounded-xl bg-white/[0.03] border border-white/10 overflow-hidden">
          ${slots
            .map(
              (s, idx) => `
                <div class="flex items-center justify-between gap-2 text-xs px-3 py-2.5 ${idx > 0 ? 'border-t border-white/[0.06]' : ''}">
                  <div class="min-w-0 truncate">
                    <span class="font-semibold text-zinc-200">${core.getDayInfo(s.day).full}</span>
                    <span class="font-mono-num text-zinc-400 ml-1.5">${s.startTime}–${s.endTime}</span>
                    ${s.room ? `<span class="text-zinc-400 ml-1.5">• ${core.escapeHtml(s.room)}</span>` : ''}
                  </div>
                  <button type="button" data-hub-edit-slot="${core.escapeHtml(s.id)}" class="text-[11px] accent-text font-semibold shrink-0">แก้</button>
                </div>
              `,
            )
            .join('')}
        </div>
      </div>

      <!-- Quick Notes -->
      <div class="space-y-1.5">
        <div class="flex items-center justify-between">
          <label for="hub-notes-input" class="text-xs font-semibold text-zinc-300">โน้ตประจำวิชา</label>
          <span class="text-[10px] text-zinc-500">บันทึกอัตโนมัติ</span>
        </div>
        <textarea id="hub-notes-input" rows="2" maxlength="1200" placeholder="จดรหัสเข้าห้องเรียน หรือบันทึกสั้น ๆ ของวิชานี้..." class="cyber-input !text-xs">${core.escapeHtml(hub.notes || '')}</textarea>
      </div>

      ${
        pendingTasks.length
          ? `
            <div class="space-y-1.5">
              <div class="text-xs font-semibold text-zinc-300">งานค้างวิชานี้ (${pendingTasks.length})</div>
              <div class="space-y-1.5">
                ${pendingTasks
                  .map(
                    (t) => `
                      <div class="flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2">
                        <button type="button" data-hub-toggle-task="${core.escapeHtml(t.id)}" class="flex items-center gap-2 min-w-0 flex-1 text-left">
                          <span class="w-4 h-4 rounded border border-zinc-400/70 shrink-0"></span>
                          <span class="text-xs text-zinc-100 truncate">${core.escapeHtml(t.title)}</span>
                        </button>
                        <span class="font-mono-num text-[10px] text-zinc-400 shrink-0">${core.formatTaskDueShort(t.dueDate)}</span>
                      </div>
                    `,
                  )
                  .join('')}
              </div>
            </div>
          `
          : ''
      }
    `;

    core.$('#course-hub-body [data-close-modal="modal-course-hub"]')?.addEventListener('click', () => {
      core.closeModal('modal-course-hub');
    });

    core.$('#btn-hub-toggle-link-form')?.addEventListener('click', (e) => {
      const form = core.$('#form-hub-add-link');
      if (!form) return;
      const hidden = form.classList.toggle('hidden');
      e.currentTarget.textContent = hidden ? '+ เพิ่มลิงก์' : 'ซ่อน';
      if (!hidden) core.$('#hub-link-label')?.focus();
    });

    core.$('#form-hub-add-link')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const type = core.$('#hub-link-type').value || 'drive';
      const label = core.$('#hub-link-label').value.trim() || LINK_TYPES[type]?.label || 'Google Drive';
      let url = core.$('#hub-link-url').value.trim();
      if (!url) return;
      if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

      if (!core.appState.data.courseHubs[code]) core.appState.data.courseHubs[code] = { notes: '', links: [] };
      core.appState.data.courseHubs[code].links.push({ id: core.uid('lnk'), label, type, url });
      core.saveState();
      core.renderScheduleView();
      renderCourseHubBody();
      core.showToast('เพิ่มปุ่มลัดประจำวิชาแล้ว', 'emerald');
    });

    core.$('#hub-notes-input')?.addEventListener('change', (e) => {
      if (!core.appState.data.courseHubs[code]) core.appState.data.courseHubs[code] = { notes: '', links: [] };
      core.appState.data.courseHubs[code].notes = e.target.value;
      core.saveState();
    });

    core.refreshIcons();
  }

  /* ==========================================================================
   * 5. NATIVE GOOGLE SIGN-IN & GOOGLE DRIVE APPDATA SYNC (v1.5)
   * ========================================================================== */
  let driveAutoSyncTimer = null;
  let driveSyncBusy = false;

  function getGoogleDrivePlugin() {
    if (C()?.isNativeAndroid?.() && window.Capacitor?.Plugins?.ChronoGoogleDrive) {
      return window.Capacitor.Plugins.ChronoGoogleDrive;
    }
    return window.ChronoWebDrive || null;
  }

  function isNativeGoogleDriveAvailable() {
    const p = getGoogleDrivePlugin();
    return Boolean(p && typeof p.signIn === 'function');
  }

  function ensureDriveSyncConfig() {
    const core = C();
    if (!core) return null;
    if (!core.appState.data.driveSync || typeof core.appState.data.driveSync !== 'object') {
      core.appState.data.driveSync = {
        webhookUrl: '',
        token: '',
        autoSync: true,
        lastSyncedAt: null,
        provider: 'native_google',
        email: '',
        name: '',
        picture: '',
      };
    }
    const cfg = core.appState.data.driveSync;
    if (cfg.autoSync === undefined) cfg.autoSync = true;
    return cfg;
  }

  function formatSyncTimestamp(isoStr) {
    const core = C();
    if (!isoStr || !core) return '';
    const dt = new Date(isoStr);
    if (Number.isNaN(dt.getTime())) return '';
    return `${dt.getDate()}/${dt.getMonth() + 1} ${core.pad2(dt.getHours())}:${core.pad2(dt.getMinutes())}`;
  }

  function renderAvatar(el, picture, name, email) {
    if (!el) return;
    const initial = (name || email || 'G').trim().charAt(0).toUpperCase() || 'G';
    if (picture && /^https:\/\//i.test(picture)) {
      const img = document.createElement('img');
      img.src = picture;
      img.alt = name || email || 'Google';
      img.className = 'w-full h-full object-cover';
      img.onerror = () => {
        el.textContent = initial;
      };
      el.innerHTML = '';
      el.appendChild(img);
    } else {
      el.textContent = initial;
    }
  }

  function renderDriveSyncUI() {
    const core = C();
    if (!core) return;
    const cfg = ensureDriveSyncConfig();
    const connected = Boolean(cfg && cfg.email);

    const badge = core.$('#drive-sync-badge');
    const signedOutView = core.$('#drive-signed-out-view');
    const signedInView = core.$('#drive-signed-in-view');
    const statusEl = core.$('#drive-sync-status');
    const nameEl = core.$('#drive-user-name');
    const emailEl = core.$('#drive-user-email');
    const avatarEl = core.$('#drive-user-avatar');
    const inlineAuto = core.$('#drive-inline-auto');
    const modalAuto = core.$('#drive-sync-auto');
    const modalName = core.$('#modal-drive-name');
    const modalEmail = core.$('#modal-drive-email');
    const modalAvatar = core.$('#modal-drive-avatar');

    if (badge) {
      if (connected) {
        badge.textContent = cfg.autoSync ? 'AUTO SYNC' : 'CONNECTED';
        badge.className = 'shrink-0 font-mono-num text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300';
      } else {
        badge.textContent = 'ไฟล์ในเครื่อง';
        badge.className = 'shrink-0 font-mono-num text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-zinc-400';
      }
    }

    signedOutView?.classList.toggle('hidden', connected);
    signedInView?.classList.toggle('hidden', !connected);

    if (connected) {
      const displayName = cfg.name || cfg.email.split('@')[0] || 'บัญชี Google';
      if (nameEl) nameEl.textContent = displayName;
      if (emailEl) emailEl.textContent = cfg.email;
      renderAvatar(avatarEl, cfg.picture, displayName, cfg.email);

      if (modalName) modalName.textContent = displayName;
      if (modalEmail) modalEmail.textContent = cfg.email;
      renderAvatar(modalAvatar, cfg.picture, displayName, cfg.email);

      const ts = formatSyncTimestamp(cfg.lastSyncedAt);
      if (statusEl) {
        statusEl.textContent = ts
          ? `${cfg.autoSync ? 'สำรองอัตโนมัติเปิดอยู่' : 'เชื่อมต่อแล้ว'} • ล่าสุด: ${ts}`
          : `${cfg.autoSync ? 'สำรองอัตโนมัติเปิดอยู่' : 'เชื่อมต่อแล้ว'} • พร้อมสำรองข้อมูล`;
      }
    }

    if (inlineAuto) inlineAuto.checked = Boolean(cfg.autoSync);
    if (modalAuto) modalAuto.checked = Boolean(cfg.autoSync);
  }

  async function syncNativeGoogleStatus() {
    if (!isNativeGoogleDriveAvailable()) return;
    try {
      const st = await getGoogleDrivePlugin().getStatus();
      const cfg = ensureDriveSyncConfig();
      if (!cfg || !st) return;
      if (st.connected && st.email) {
        cfg.provider = C()?.isNativeAndroid?.() ? 'native_google' : 'web_google';
        cfg.email = st.email;
        cfg.name = st.name || cfg.name || '';
        cfg.picture = st.picture || cfg.picture || '';
        if (st.lastSyncedAt) cfg.lastSyncedAt = st.lastSyncedAt;
        C()?.saveState(false);
        renderDriveSyncUI();
      }
    } catch (err) {
      console.warn('[Chrono v1.5] getStatus error:', err);
    }
  }

  function openDriveSyncModal() {
    const core = C();
    if (!core) return;
    renderDriveSyncUI();
    core.openModal('modal-drive-sync');
    core.refreshIcons();
  }

  function setAutoSyncEnabled(enabled) {
    const core = C();
    const cfg = ensureDriveSyncConfig();
    if (!core || !cfg) return;
    cfg.autoSync = Boolean(enabled);
    core.saveState(false);
    renderDriveSyncUI();
    core.showToast(
      cfg.autoSync ? 'เปิดสำรองข้อมูลขึ้น Google Drive อัตโนมัติแล้ว' : 'ปิดการสำรองข้อมูลอัตโนมัติแล้ว',
      cfg.autoSync ? 'emerald' : 'amber'
    );
  }

  function applyGoogleSignInResult(res) {
    const core = C();
    const cfg = ensureDriveSyncConfig();
    if (!core || !cfg) return;
    if (!res || !res.ok) {
      if (res?.redirected) return;
      core.showToast(res?.error || 'เชื่อมต่อ Google ไม่สำเร็จ', res?.cancelled ? 'amber' : 'rose');
      return;
    }

    cfg.provider = core.isNativeAndroid?.() ? 'native_google' : 'web_google';
    cfg.email = res.email || '';
    cfg.name = res.name || '';
    cfg.picture = res.picture || '';
    cfg.autoSync = true;
    if (res.remoteFile?.updatedAt) {
      cfg.lastSyncedAt = res.remoteFile.updatedAt;
    }
    core.saveState(false);
    renderDriveSyncUI();
    core.closeModal?.('modal-onboarding');

    if (res.remoteFile?.exists) {
      const whenStr = formatSyncTimestamp(res.remoteFile.updatedAt);
      core.showConfirm({
        title: 'พบข้อมูลสำรองบน Google Drive',
        message: `บัญชี ${cfg.email} มีไฟล์สำรองข้อมูลอยู่แล้ว${whenStr ? ` (อัปเดต ${whenStr})` : ''} ต้องการกู้คืนข้อมูลลงเครื่องนี้เลยไหม?`,
        confirmText: 'กู้คืนข้อมูล',
        confirmTone: 'cyan',
        onConfirm: () => pullBackupFromDrive(true),
      });
    } else {
      core.showToast(`เชื่อมต่อ ${cfg.email} สำเร็จ! กำลังสำรองข้อมูลครั้งแรก...`, 'emerald');
      setTimeout(() => pushBackupToDrive(true, true), 400);
    }
  }

  async function handleGoogleSignIn() {
    const core = C();
    const cfg = ensureDriveSyncConfig();
    if (!core || !cfg) return;

    if (!isNativeGoogleDriveAvailable()) {
      core.showToast('ซิงก์ Google Drive ยังไม่พร้อมใช้งานบนอุปกรณ์นี้', 'amber');
      return;
    }
    if (driveSyncBusy) return;
    driveSyncBusy = true;

    const btn = core.$('#btn-google-sign-in');
    const lbl = core.$('#btn-google-sign-in-label');
    if (btn) btn.classList.add('opacity-70', 'pointer-events-none');
    if (lbl) lbl.textContent = 'กำลังเชื่อมต่อ Google...';

    try {
      const res = await getGoogleDrivePlugin().signIn();
      if (res?.redirected) return;
      applyGoogleSignInResult(res);
    } catch (err) {
      console.warn('[Chrono v1.5] Google signIn error:', err);
      core.showToast('เกิดข้อผิดพลาดระหว่างเข้าสู่ระบบ Google', 'rose');
    } finally {
      driveSyncBusy = false;
      if (btn) btn.classList.remove('opacity-70', 'pointer-events-none');
      if (lbl) lbl.textContent = 'เชื่อมต่อ Google Drive';
    }
  }

  async function pushBackupToDrive(silent = false, allowInteractive = false) {
    const core = C();
    const cfg = ensureDriveSyncConfig();
    if (!core || !cfg) return false;

    if (!isNativeGoogleDriveAvailable()) {
      if (!silent) core.showToast('การซิงก์ Google Drive ใช้งานได้บนแอป Android (APK)', 'amber');
      return false;
    }
    if (!cfg.email) {
      if (!silent) core.showToast('กรุณาเชื่อมต่อ Google ก่อนสำรองข้อมูล', 'amber');
      return false;
    }
    if (driveSyncBusy) return false;
    if (silent && typeof navigator !== 'undefined' && navigator.onLine === false) {
      return false;
    }

    driveSyncBusy = true;
    const btns = [core.$('#btn-drive-push-now'), core.$('#btn-modal-drive-push')].filter(Boolean);
    if (!silent) btns.forEach((b) => b.classList.add('opacity-60', 'pointer-events-none'));

    try {
      const payloadStr = JSON.stringify(core.buildBackupPayload());
      const res = await getGoogleDrivePlugin().uploadBackup({
        payload: payloadStr,
        interactive: Boolean(allowInteractive || !silent),
      });
      if (!res || !res.ok) {
        if (res?.needsReauth && !silent) {
          core.showConfirm({
            title: 'สิทธิ์ Google หมดอายุ',
            message: 'กรุณายืนยันการเชื่อมต่อบัญชี Google อีกครั้งเพื่อสำรองข้อมูลขึ้น Drive',
            confirmText: 'เชื่อมต่อใหม่',
            confirmTone: 'cyan',
            onConfirm: () => handleGoogleSignIn(),
          });
        } else if (!silent) {
          core.showToast(res?.error || 'สำรองขึ้น Google Drive ไม่สำเร็จ', 'rose');
        }
        return false;
      }
      const nowIso = res.savedAt || new Date().toISOString();
      cfg.lastSyncedAt = nowIso;
      core.appState.data.lastBackupAt = nowIso;
      core.saveState(false);
      renderDriveSyncUI();
      core.renderSettingsView();
      if (!silent) core.showToast('สำรองข้อมูลขึ้น Google Drive เรียบร้อยแล้ว ✓', 'emerald');
      return true;
    } catch (err) {
      console.warn('[Chrono v1.5] Drive push error:', err);
      if (!silent) core.showToast('อัปโหลดขึ้น Google Drive ไม่สำเร็จ', 'rose');
      return false;
    } finally {
      driveSyncBusy = false;
      btns.forEach((b) => b.classList.remove('opacity-60', 'pointer-events-none'));
    }
  }

  async function pullBackupFromDrive(skipConfirmIfAlreadyAsked = false) {
    const core = C();
    const cfg = ensureDriveSyncConfig();
    if (!core || !cfg) return;

    if (!isNativeGoogleDriveAvailable()) {
      core.showToast('การกู้คืนจาก Google Drive ใช้งานได้บนแอป Android (APK)', 'amber');
      return;
    }
    if (!cfg.email) {
      core.showToast('กรุณาเชื่อมต่อ Google ก่อนกู้คืนข้อมูล', 'amber');
      return;
    }
    if (driveSyncBusy) return;
    driveSyncBusy = true;

    const btns = [core.$('#btn-drive-pull-now'), core.$('#btn-modal-drive-pull')].filter(Boolean);
    btns.forEach((b) => b.classList.add('opacity-60', 'pointer-events-none'));

    try {
      const res = await getGoogleDrivePlugin().downloadBackup({ interactive: true });
      if (!res || !res.ok) {
        if (res?.needsReauth) {
          core.showConfirm({
            title: 'สิทธิ์ Google หมดอายุ',
            message: 'กรุณายืนยันการเชื่อมต่อบัญชี Google อีกครั้งเพื่อดึงข้อมูลสำรองจาก Drive',
            confirmText: 'เชื่อมต่อใหม่',
            confirmTone: 'cyan',
            onConfirm: () => handleGoogleSignIn(),
          });
        } else {
          core.showToast(res?.error || 'ดึงข้อมูลจาก Google Drive ไม่สำเร็จ', 'rose');
        }
        return;
      }
      if (!res.found || !res.data) {
        core.showToast('ยังไม่พบไฟล์สำรองข้อมูลใน Google Drive บัญชีนี้', 'amber');
        return;
      }
      const parsed = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
      if (!Array.isArray(parsed.classes) || !Array.isArray(parsed.tasks)) {
        throw new Error('invalid_backup_format');
      }

      const currentDrive = core.sanitizeDriveSync(core.appState.data.driveSync);
      if (res.updatedAt) currentDrive.lastSyncedAt = res.updatedAt;
      const sanitized = core.sanitizeImportedData(parsed);
      sanitized.driveSync = currentDrive;

      const applyRestore = () => {
        core.appState.data = sanitized;
        window.ChronoV20?.restorePrefs?.(sanitized.appearance, sanitized.theme);
        core.saveState(false);
        core.renderAll(true);
        core.closeModal('modal-drive-sync');
        core.showToast('กู้คืนข้อมูลจาก Google Drive สำเร็จ! ✓', 'emerald');
      };

      if (skipConfirmIfAlreadyAsked) {
        applyRestore();
        return;
      }

      const scoreCount = Object.values(sanitized.scoreLogs || {}).reduce((s, a) => s + a.length, 0);
      const whenStr = formatSyncTimestamp(res.updatedAt);
      core.showConfirm({
        title: 'กู้คืนข้อมูลจาก Google Drive?',
        message: `พบตารางเรียน ${sanitized.classes.length} คาบ, งาน ${sanitized.tasks.length} รายการ${scoreCount ? `, คะแนนเก็บ ${scoreCount} หัวข้อ` : ''}${whenStr ? ` (อัปเดต ${whenStr})` : ''}`,
        confirmText: 'กู้คืนข้อมูล',
        confirmTone: 'cyan',
        onConfirm: applyRestore,
      });
    } catch (err) {
      console.warn('[Chrono v1.5] Drive pull error:', err);
      core.showToast('ดึงข้อมูลจาก Google Drive ไม่สำเร็จ', 'rose');
    } finally {
      driveSyncBusy = false;
      btns.forEach((b) => b.classList.remove('opacity-60', 'pointer-events-none'));
    }
  }

  function scheduleDriveAutoSync() {
    const cfg = C()?.appState.data.driveSync;
    if (!cfg || !cfg.email || !cfg.autoSync) return;
    if (!isNativeGoogleDriveAvailable()) return;
    clearTimeout(driveAutoSyncTimer);
    driveAutoSyncTimer = setTimeout(() => {
      pushBackupToDrive(true, false);
    }, 5000);
  }

  function disconnectDriveSync() {
    const core = C();
    if (!core) return;
    const cfg = ensureDriveSyncConfig();
    core.showConfirm({
      title: 'ออกจากระบบ Google?',
      message: 'ข้อมูลในเครื่องของคุณจะยังอยู่ครบ และไฟล์สำรองบน Google Drive จะไม่ถูกลบ',
      confirmText: 'ออกจากระบบ',
      confirmTone: 'rose',
      onConfirm: async () => {
        try {
          if (isNativeGoogleDriveAvailable()) {
            await getGoogleDrivePlugin().signOut();
          }
        } catch (err) {
          console.warn('[Chrono v1.5] signOut error:', err);
        }
        cfg.email = '';
        cfg.name = '';
        cfg.picture = '';
        cfg.webhookUrl = '';
        cfg.lastSyncedAt = null;
        core.saveState(false);
        renderDriveSyncUI();
        core.closeModal('modal-drive-sync');
        core.showToast('ออกจากระบบ Google แล้ว', 'amber');
      },
    });
  }

  function buildDriveAppsScript() {
    return '';
  }

  /* ==========================================================================
   * 6. EVENT BINDINGS & LIFECYCLE HOOKS
   * ========================================================================== */
  function bindV14Events() {
    const core = C();
    if (!core) return;

    // Theme picker cards
    core.$$('[data-select-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyTheme(btn.dataset.selectTheme, true);
        core.showToast(`เปลี่ยนธีมเป็น ${THEMES[btn.dataset.selectTheme]?.name || 'Cyber'} แล้ว`, 'cyan');
      });
    });

    // Single Schedule View Toggle Button (รายวัน <-> ตารางเต็ม)
    core.$('#btn-toggle-schedule-view')?.addEventListener('click', () => {
      const next = core.appState.scheduleViewMode === 'weekly' ? 'daily' : 'weekly';
      setScheduleViewMode(next);
    });

    core.$('#btn-weekly-toggle-weekend')?.addEventListener('click', () => {
      const hasWeekend = (core.appState.data.classes || []).some((c) => Number(c.day) === 0 || Number(c.day) === 6);
      const current = v14State.showWeekendGrid !== null ? v14State.showWeekendGrid : hasWeekend;
      v14State.showWeekendGrid = !current;
      renderWeeklyGrid();
    });

    // PNG Export (direct save to device gallery; secondary button for share sheet)
    core.$('#btn-export-png')?.addEventListener('click', () => exportTimetablePNG({ share: false }));
    core.$('#btn-export-png-weekly')?.addEventListener('click', () => exportTimetablePNG({ share: false }));
    core.$('#btn-share-png-weekly')?.addEventListener('click', () => exportTimetablePNG({ share: true }));

    // Real-time Conflict Detection on class form
    ['#class-start', '#class-end'].forEach((sel) => {
      core.$(sel)?.addEventListener('change', checkClassConflicts);
      core.$(sel)?.addEventListener('input', checkClassConflicts);
    });
    core.$('#class-per-day-slots')?.addEventListener('change', checkClassConflicts);

    // Tasks <-> Score Log toggle button
    core.$('#btn-toggle-scores-mode')?.addEventListener('click', () => {
      const next = core.appState.tasksSubView === 'scores' ? 'tasks' : 'scores';
      setTasksSubView(next);
    });

    // Score Log form & suggestion presets
    core.$$('[data-score-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = core.$('#score-label');
        const catEl = core.$('#score-category');
        if (input) {
          input.value = btn.dataset.scorePreset;
          if (catEl) catEl.value = inferScoreCategory(input.value, '');
          input.focus();
        }
      });
    });
    core.$('#form-score')?.addEventListener('submit', handleScoreSubmit);
    core.$('#btn-delete-score-modal')?.addEventListener('click', requestDeleteScoreItem);

    // Native Google Sign-In & Drive AppData Sync controls
    core.$('#btn-google-sign-in')?.addEventListener('click', handleGoogleSignIn);
    core.$('#btn-open-drive-sync')?.addEventListener('click', openDriveSyncModal);
    core.$('#btn-drive-disconnect')?.addEventListener('click', disconnectDriveSync);
    core.$('#btn-drive-push-now')?.addEventListener('click', () => pushBackupToDrive(false, true));
    core.$('#btn-drive-pull-now')?.addEventListener('click', () => pullBackupFromDrive(false));
    core.$('#btn-modal-drive-push')?.addEventListener('click', () => pushBackupToDrive(false, true));
    core.$('#btn-modal-drive-pull')?.addEventListener('click', () => pullBackupFromDrive(false));
    core.$('#drive-inline-auto')?.addEventListener('change', (e) => setAutoSyncEnabled(e.target.checked));
    core.$('#drive-sync-auto')?.addEventListener('change', (e) => setAutoSyncEnabled(e.target.checked));

    // Delegated clicks
    document.addEventListener('click', (e) => {
      const target = e.target;

      const openScoreBtn = target.closest('[data-open-score-modal]');
      if (openScoreBtn) {
        openScoreModal(openScoreBtn.dataset.openScoreModal, openScoreBtn.dataset.scoreCourse || '');
        return;
      }

      const editScoreBtn = target.closest('[data-edit-score-id]');
      if (editScoreBtn) {
        openScoreModal(editScoreBtn.dataset.editScoreId, editScoreBtn.dataset.editScoreCourse || '');
        return;
      }

      const hubEditSlot = target.closest('[data-hub-edit-slot]');
      if (hubEditSlot) {
        core.closeModal('modal-course-hub');
        core.openClassModal(hubEditSlot.dataset.hubEditSlot);
        return;
      }

      const hubDelLink = target.closest('[data-hub-del-link]');
      if (hubDelLink && v14State.activeHubCode) {
        const hub = core.appState.data.courseHubs?.[v14State.activeHubCode];
        if (hub) {
          hub.links = (hub.links || []).filter((l) => l.id !== hubDelLink.dataset.hubDelLink);
          core.saveState();
          core.renderScheduleView();
          renderCourseHubBody();
        }
        return;
      }

      const hubAddScore = target.closest('[data-hub-add-score]');
      if (hubAddScore) {
        const cc = hubAddScore.dataset.hubAddScore;
        core.closeModal('modal-course-hub');
        core.switchTab('tasks');
        setTasksSubView('scores');
        openScoreModal(null, cc);
        return;
      }

      const hubAddTask = target.closest('[data-hub-add-task]');
      if (hubAddTask) {
        const cc = hubAddTask.dataset.hubAddTask;
        core.closeModal('modal-course-hub');
        core.openTaskModal(null);
        const sel = core.$('#task-course');
        if (sel) sel.value = cc;
        return;
      }

      const hubToggleTask = target.closest('[data-hub-toggle-task]');
      if (hubToggleTask) {
        core.toggleTaskCompleted(hubToggleTask.dataset.hubToggleTask);
        setTimeout(renderCourseHubBody, 160);
      }
    });
  }

  function onRenderAll() {
    applyTheme(C()?.appState.data.theme || 'cyan', false);
    renderWeeklyGrid();
    renderScoresView();
    renderDriveSyncUI();
  }

  function onSwitchTab(tabName) {
    if (tabName === 'schedule') {
      setScheduleViewMode(C()?.appState.scheduleViewMode || 'daily');
    } else if (tabName === 'tasks') {
      setTasksSubView(C()?.appState.tasksSubView || 'tasks');
    } else if (tabName === 'settings') {
      renderDriveSyncUI();
    }
  }

  function init() {
    if (v14State.initialized || !C()) return;
    v14State.initialized = true;
    bindV14Events();
    applyTheme(C().appState.data.theme || 'cyan', false);
    setScheduleViewMode('daily');
    setTasksSubView('tasks');
    onRenderAll();
    syncNativeGoogleStatus();
  }

  window.ChronoV14 = {
    init,
    onRenderAll,
    onSwitchTab,
    renderSettingsV14: () => {
      applyTheme(C()?.appState.data.theme || 'cyan', false);
      renderDriveSyncUI();
    },
    renderWeeklyGrid,
    setScheduleViewMode,
    checkClassConflicts,
    openCourseHub,
    openScoreModal,
    renderScoresView,
    setTasksSubView,
    exportTimetablePNG,
    openDriveSyncModal,
    handleGoogleSignIn,
    handleWebDriveRedirectResult: applyGoogleSignInResult,
    pushBackupToDrive,
    pullBackupFromDrive,
    scheduleDriveAutoSync,
    buildDriveAppsScript,
  };

  if (window.__ChronoCore) {
    init();
  }
})();
