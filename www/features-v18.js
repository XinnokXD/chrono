/* ============================================================================
 * Chrono v1.8 — Calm Single-Box AI Assistant, Back Handler & Native Gestures
 * - Zero-jargon single input box: type a command, paste LINE chat, or pick a photo
 * - Supports optional Cloudflare Worker proxy (no API key required for users!)
 * - Graceful fallback: Worker Proxy -> Personal Gemini Key (with flash-lite fallback) -> Offline Parser
 * - Plain Thai confirmation cards with Undo support (never modifies data silently)
 * - window.__chronoHandleBack() for Android hardware/gesture Back button
 * - 1:1 swipe-down-to-dismiss on bottom sheets & swipe-to-dismiss on top toast
 * ============================================================================ */
(function () {
  'use strict';

  const DEFAULT_AI_PROXY_URL = 'https://chrono-ai-proxy.xinnok-chrono.workers.dev';
  const PROXY_URL_STORAGE = 'chrono_ai_proxy_url_v1';
  const GEMINI_KEY_STORAGE = 'chrono_gemini_api_key_v1';
  const DEVICE_ID_STORAGE = 'chrono_device_id_v1';

  const DAY_NAMES = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  const DAY_SHORT = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

  let pendingPhotoDataUrl = '';
  let lastUndoSnapshot = null;

  const C = () => window.__ChronoCore;
  const esc = (s) => (C() ? C().escapeHtml(s) : String(s || ''));

  function getDeviceId() {
    try {
      let id = localStorage.getItem(DEVICE_ID_STORAGE);
      if (!id) {
        id = (crypto?.randomUUID ? crypto.randomUUID() : `d-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
        localStorage.setItem(DEVICE_ID_STORAGE, id);
      }
      return id;
    } catch {
      return 'anon';
    }
  }

  function getProxyUrl() {
    try {
      const saved = (localStorage.getItem(PROXY_URL_STORAGE) || '').trim();
      return (saved || DEFAULT_AI_PROXY_URL || '').replace(/\/+$/, '');
    } catch {
      return DEFAULT_AI_PROXY_URL;
    }
  }

  function getGeminiKey() {
    try {
      return (localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim();
    } catch {
      return '';
    }
  }

  function saveUndoSnapshot() {
    const core = C();
    if (!core) return;
    try {
      lastUndoSnapshot = JSON.parse(JSON.stringify(core.appState.data));
    } catch {
      lastUndoSnapshot = null;
    }
  }

  function notifyWithUndo(msg, tone = 'emerald') {
    const core = C();
    if (!core) return;
    if (lastUndoSnapshot && typeof core.showToast === 'function') {
      core.showToast(msg, tone, () => {
        if (!lastUndoSnapshot) return;
        core.appState.data = lastUndoSnapshot;
        lastUndoSnapshot = null;
        core.saveState?.();
        core.renderAll?.();
        core.showToast('คืนค่าเดิมเรียบร้อยแล้ว', 'cyan');
      });
    } else {
      core.showToast(msg, tone);
    }
  }

  /* ------------------------------------------------------------------------
   * 1. ANDROID HARDWARE / GESTURE BACK HANDLER
   * ------------------------------------------------------------------------ */
  window.__chronoHandleBack = function () {
    const core = C();
    const openModals = Array.from(document.querySelectorAll('.modal-overlay.open'));
    if (openModals.length > 0) {
      const top = openModals[openModals.length - 1];
      if (core?.closeModal && top.id) core.closeModal(top.id);
      else top.classList.remove('open');
      return true;
    }

    // Exit full weekly timetable back to daily view first
    const weekly = document.getElementById('schedule-weekly-panel');
    const toggleBtn = document.getElementById('btn-toggle-schedule-view');
    if (core?.appState?.activeTab === 'schedule' && weekly && !weekly.classList.contains('hidden') && toggleBtn) {
      toggleBtn.click();
      return true;
    }

    // Return to Today tab before exiting app
    if (core?.appState?.activeTab && core.appState.activeTab !== 'today' && typeof core.switchTab === 'function') {
      core.switchTab('today');
      return true;
    }
    return false;
  };

  /* ------------------------------------------------------------------------
   * 2. NATIVE-FEEL SWIPE GESTURES (Bottom Sheets & Top Toast)
   * ------------------------------------------------------------------------ */
  function attachSheetSwipeGestures() {
    document.querySelectorAll('.modal-overlay .modal-sheet').forEach((sheet) => {
      if (sheet.dataset.v18SwipeBound === '1') return;
      sheet.dataset.v18SwipeBound = '1';

      // Reuse any existing handle bar so we NEVER render double stacked bars
      let handle = sheet.querySelector('.v18-sheet-handle');
      if (!handle) {
        const legacyHandle = sheet.querySelector(':scope > div.w-10.h-1.rounded-full');
        if (legacyHandle) {
          legacyHandle.className = 'v18-sheet-handle';
          legacyHandle.setAttribute('aria-hidden', 'true');
          handle = legacyHandle;
        } else {
          handle = document.createElement('div');
          handle.className = 'v18-sheet-handle';
          handle.setAttribute('aria-hidden', 'true');
          sheet.insertBefore(handle, sheet.firstChild);
        }
      }

      let startY = null;
      let startX = null;
      let deltaY = 0;
      let startTime = 0;
      let dragging = false;
      let activePointerId = null;

      sheet.addEventListener('pointerdown', (e) => {
        if (e.button && e.button !== 0) return;
        const onHandle = Boolean(e.target.closest('.v18-sheet-handle'));
        if (!onHandle) {
          if (e.target.closest('input, textarea, select, [contenteditable], [data-no-sheet-drag]')) return;
          if (sheet.scrollTop > 2) return;
        }
        startY = e.clientY;
        startX = e.clientX;
        deltaY = 0;
        startTime = Date.now();
        dragging = onHandle;
        activePointerId = e.pointerId;
        if (onHandle) {
          sheet.classList.add('is-dragging');
          try { sheet.setPointerCapture?.(e.pointerId); } catch {}
        }
      }, { passive: true });

      sheet.addEventListener('pointermove', (e) => {
        if (startY === null || (activePointerId !== null && e.pointerId !== activePointerId)) return;
        const dy = e.clientY - startY;
        const dx = Math.abs(e.clientX - startX);
        if (!dragging) {
          if (dy > 8 && dy > dx * 1.15 && sheet.scrollTop <= 2) {
            dragging = true;
            sheet.classList.add('is-dragging');
          } else if (dy < -6 || dx > 12) {
            startY = null;
            return;
          } else {
            return;
          }
        }
        deltaY = Math.max(0, dy);
        sheet.style.transform = `translateY(${deltaY}px)`;
      }, { passive: true });

      const endDrag = () => {
        if (startY === null) return;
        const wasDragging = dragging;
        const d = deltaY;
        const velocity = d / Math.max(1, Date.now() - startTime);
        sheet.classList.remove('is-dragging');
        sheet.style.transform = '';
        if (wasDragging && (d > 92 || velocity > 0.52)) {
          const overlay = sheet.closest('.modal-overlay');
          if (overlay?.id && C()?.closeModal) C().closeModal(overlay.id);
          else overlay?.classList.remove('open');
        }
        startY = null;
        startX = null;
        deltaY = 0;
        dragging = false;
        activePointerId = null;
      };

      sheet.addEventListener('pointerup', endDrag);
      sheet.addEventListener('pointercancel', endDrag);
    });
  }

  function attachToastSwipeGesture() {
    const toast = document.getElementById('toast');
    if (!toast || toast.dataset.v18SwipeBound === '1') return;
    toast.dataset.v18SwipeBound = '1';

    let startX = null;
    let dx = 0;
    toast.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      startX = e.clientX;
      dx = 0;
      toast.style.transition = 'none';
      toast.setPointerCapture?.(e.pointerId);
    });
    toast.addEventListener('pointermove', (e) => {
      if (startX === null) return;
      dx = e.clientX - startX;
      toast.style.transform = `translate(calc(-50% + ${dx}px), 0)`;
    });
    const end = () => {
      if (startX === null) return;
      toast.style.transition = '';
      if (Math.abs(dx) > 70) {
        toast.classList.remove('toast-visible');
        toast.classList.add('toast-hidden');
      }
      toast.style.transform = '';
      startX = null;
      dx = 0;
    };
    toast.addEventListener('pointerup', end);
    toast.addEventListener('pointercancel', end);
  }

  /* ------------------------------------------------------------------------
   * 3. SIMPLE SINGLE-BOX AI ASSISTANT (Offline First + Worker Proxy + BYOK)
   * ------------------------------------------------------------------------ */
  function detectThaiDay(str) {
    if (/อาทิตย์|อา\.?/.test(str)) return 0;
    if (/จันทร์|จ\.?/.test(str)) return 1;
    if (/อังคาร|อ\.?/.test(str)) return 2;
    if (/พุธ|พ\.?(?!ฤ)/.test(str)) return 3;
    if (/พฤหัส|พฤ\.?/.test(str)) return 4;
    if (/ศุกร์|ศ\.?/.test(str)) return 5;
    if (/เสาร์|ส\.?/.test(str)) return 6;
    return null;
  }

  function nextDateForDay(dayIdx, forceNextWeek = false) {
    const core = C();
    const d = new Date();
    let diff = (dayIdx - d.getDay() + 7) % 7;
    if (diff === 0 || forceNextWeek) diff += 7;
    d.setDate(d.getDate() + diff);
    return `${d.getFullYear()}-${core.pad2(d.getMonth() + 1)}-${core.pad2(d.getDate())}`;
  }

  function parseThaiDateStr(line) {
    const months = {
      'ม.ค.': 1, 'มกรา': 1, 'ก.พ.': 2, 'กุมภา': 2, 'มี.ค.': 3, 'มีนา': 3,
      'เม.ย.': 4, 'เมษา': 4, 'พ.ค.': 5, 'พฤษภา': 5, 'มิ.ย.': 6, 'มิถุนา': 6,
      'ก.ค.': 7, 'กรกฎา': 7, 'ส.ค.': 8, 'สิงหา': 8, 'ก.ย.': 9, 'กันยา': 9,
      'ต.ค.': 10, 'ตุลา': 10, 'พ.ย.': 11, 'พฤศจิกา': 11, 'ธ.ค.': 12, 'ธันวา': 12,
    };
    const core = C();
    const now = new Date();
    for (const [k, m] of Object.entries(months)) {
      const re = new RegExp(`(\\d{1,2})\\s*${k.replace('.', '\\.')}`);
      const match = line.match(re);
      if (match) {
        const dayNum = Number(match[1]);
        let year = now.getFullYear();
        if (m < now.getMonth() + 1 - 1) year += 1;
        return `${year}-${core.pad2(m)}-${core.pad2(dayNum)}`;
      }
    }
    if (/พรุ่งนี้/.test(line)) {
      const d = new Date(now.getTime() + 86400000);
      return `${d.getFullYear()}-${core.pad2(d.getMonth() + 1)}-${core.pad2(d.getDate())}`;
    }
    if (/ศุกร์หน้า/.test(line)) return nextDateForDay(5, true);
    const dIdx = detectThaiDay(line);
    if (dIdx !== null) return nextDateForDay(dIdx, /หน้า/.test(line));
    const d = new Date(now.getTime() + 86400000 * 3);
    return `${d.getFullYear()}-${core.pad2(d.getMonth() + 1)}-${core.pad2(d.getDate())}`;
  }

  function parseOfflineSmart(rawText) {
    const core = C();
    const text = String(rawText || '').trim();
    if (!text) return null;

    // JSON pasted directly from Gemini/ChatGPT
    if (text.startsWith('[') || text.startsWith('{') || /```(?:json)?/i.test(text)) {
      const classes = window.ChronoV17?.parseScheduleTextOffline?.(text) || [];
      if (classes.length) {
        return { kind: 'multi', summary: `เจอ ${classes.length} คาบเรียน`, classes, tasks: [], exams: [] };
      }
    }

    // Simple schedule questions
    if (/พรุ่งนี้.*เรียน|วันนี้.*เรียน/.test(text)) {
      const isToday = /วันนี้/.test(text);
      const now = new Date();
      const targetDay = isToday ? now.getDay() : (now.getDay() + 1) % 7;
      const list = (core.appState.data.classes || [])
        .filter((c) => Number(c.day) === targetDay)
        .sort((a, b) => core.timeToMinutes(a.startTime) - core.timeToMinutes(b.startTime));
      return { kind: 'query', dayLabel: isToday ? 'วันนี้' : 'พรุ่งนี้', dayName: DAY_NAMES[targetDay], classes: list };
    }

    // Single-line move command
    const lines = text.split(/\r?\n/).map((l) => l.replace(/^[-•*]\s*/, '').trim()).filter(Boolean);
    if (lines.length === 1 && /ย้าย/.test(text)) {
      const cm = text.match(/\b([A-Z]{2,4}\d{3}|\d{6})\b/i);
      const tm = text.match(/(\d{1,2})\s*[:.]\s*(\d{2})\s*[-–ถึงto]+\s*(\d{1,2})\s*[:.]\s*(\d{2})/i);
      if (cm && tm) {
        return {
          kind: 'move_class',
          move: {
            code: cm[1].toUpperCase(),
            toDay: detectThaiDay(text),
            startTime: `${core.pad2(tm[1])}:${tm[2]}`,
            endTime: `${core.pad2(tm[3])}:${tm[4]}`,
          },
        };
      }
    }

    // Single-line delete command
    if (lines.length === 1 && /ลบ/.test(text)) {
      const cm = text.match(/\b([A-Z]{2,4}\d{3}|\d{6})\b/i);
      if (cm) {
        return { kind: 'delete_class', deleteTarget: { code: cm[1].toUpperCase(), day: detectThaiDay(text) } };
      }
    }

    // Multi-task extraction (LINE chat / syllabus / timetable / scores text)
    const classes = [];
    const tasks = [];
    const exams = [];
    const scores = [];
    const fallbackCodeMatch = text.match(/\b([A-Z]{2,4}\d{3}|\d{6})\b/i);
    const fallbackCode = fallbackCodeMatch ? fallbackCodeMatch[1].toUpperCase() : '';
    const uniqueCourses = core.getUniqueCourses ? core.getUniqueCourses() : [];

    function parseScoreLine(line, codeHint) {
      // Match patterns like "ได้ 26/30", "26 / 30", "ได้ 9 เต็ม 10", "ได้ 8.5 คะแนน", "18 จาก 20"
      const fracMatch = line.match(/(?:ได้\s*)?(\d+(?:\.\d+)?)\s*(?:\/|เต็ม|จาก)\s*(\d+(?:\.\d+)?)(?:\s*คะแนน)?/i);
      const singleScoreMatch = line.match(/(?:ได้|คะแนน)\s*(\d+(?:\.\d+)?)\s*(?:คะแนน|แต้ม|pt|pts)/i);
      const hasScoreCue = /คะแนน|ได้\s*\d|เต็ม\s*\d|midterm|final|quiz|แล็บ|lab|เช็คชื่อ|รายงาน|กลางภาค|ปลายภาค|สอบย่อย|ควิซ/i.test(line);
      if (!hasScoreCue || (!fracMatch && !singleScoreMatch)) return null;
      // Avoid mis-parsing dates like 10/01 or times like 09:00 as scores when "วันที่" is present without "ได้/เต็ม/คะแนน"
      if (fracMatch && /วันที่\s*\d+\/\d+/i.test(line) && !/ได้|เต็ม|คะแนน/.test(line)) return null;

      const earned = Number(fracMatch ? fracMatch[1] : singleScoreMatch[1]);
      const max = fracMatch ? Number(fracMatch[2]) : null;
      if (!Number.isFinite(earned)) return null;

      const weightMatch = line.match(/(?:น้ำหนัก|weight|คิดเป็น|สัดส่วน)?\s*(\d+(?:\.\d+)?)\s*%/i);
      const weight = weightMatch ? Math.min(100, Number(weightMatch[1])) : null;

      let code = codeHint || '';
      if (!code && uniqueCourses.length) {
        const hit = uniqueCourses.find((c) => c.name && line.toLowerCase().includes(c.name.toLowerCase().slice(0, 8)));
        if (hit) code = hit.code;
      }

      const category = /กลางภาค|midterm/i.test(line)
        ? 'midterm'
        : /ปลายภาค|final/i.test(line)
        ? 'final'
        : /quiz|สอบย่อย|ควิซ/i.test(line)
        ? 'quiz'
        : 'classwork';

      let label = line
        .replace(/\b([A-Z]{2,4}\d{3}|\d{6})\b/gi, '')
        .replace(/วิชา/g, '')
        .replace(/(?:ได้\s*)?\d+(?:\.\d+)?\s*(?:\/|เต็ม|จาก)\s*\d+(?:\.\d+)?(?:\s*คะแนน)?/gi, '')
        .replace(/(?:ได้|คะแนน)\s*\d+(?:\.\d+)?\s*(?:คะแนน|แต้ม|pt|pts)/gi, '')
        .replace(/\(?\s*(?:น้ำหนัก|weight|คิดเป็น|สัดส่วน)?\s*\d+(?:\.\d+)?\s*%\s*\)?/gi, '')
        .replace(/^(?:จด|บันทึก|เพิ่ม)(?:คะแนน)?\s*/i, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!label) {
        label = category === 'midterm' ? 'สอบกลางภาค (Midterm)' : category === 'final' ? 'สอบปลายภาค (Final)' : category === 'quiz' ? 'สอบย่อย (Quiz)' : 'คะแนนเก็บ';
      }

      return {
        code: (code || uniqueCourses[0]?.code || 'GENERAL').toUpperCase(),
        label: label.slice(0, 60),
        category,
        earned: Math.max(0, earned),
        max: max && max > 0 ? max : null,
        weight: weight && weight > 0 ? weight : null,
        note: '',
      };
    }

    function matchCourseFromLine(line, codeHint) {
      const explicitCode = line.match(/\b([A-Z]{2,4}\d{3}|\d{6})\b/i);
      if (explicitCode) return { code: explicitCode[1].toUpperCase(), matchedToken: explicitCode[1] };

      // Check explicit "วิชา <token>" phrase (e.g. "วิชา AI", "วิชา Japan's Foreign Policy")
      const subjMatch = line.match(/วิชา\s*([A-Za-z0-9ก-๙'’\-]{2,28})/i);
      if (subjMatch) {
        const token = subjMatch[1].trim();
        const tLow = token.toLowerCase();
        const hit = uniqueCourses.find(
          (c) =>
            String(c.code || '').toLowerCase() === tLow ||
            String(c.code || '').toLowerCase().startsWith(tLow) ||
            String(c.name || '').toLowerCase().includes(tLow),
        );
        if (hit) return { code: hit.code.toUpperCase(), matchedToken: `วิชา ${token}` };
        return { code: token.toUpperCase().slice(0, 16), matchedToken: `วิชา ${token}` };
      }

      // Fuzzy check against user's existing courses by code or English keyword
      const lineLow = line.toLowerCase();
      for (const c of uniqueCourses) {
        const codeLow = String(c.code || '').toLowerCase();
        if (codeLow && lineLow.includes(codeLow)) {
          return { code: c.code.toUpperCase(), matchedToken: c.code };
        }
        const nameWords = String(c.name || '').split(/[\s\-/:()]+/).filter((w) => w.length >= 3);
        const wordHit = nameWords.find((w) => lineLow.includes(w.toLowerCase()));
        if (wordHit) {
          return { code: c.code.toUpperCase(), matchedToken: wordHit };
        }
      }
      return { code: codeHint || '', matchedToken: '' };
    }

    function cleanExtractedTitle(rawLine, code, matchedToken, kind = 'task') {
      const monthRe = '(?:ม\\.?ค\\.?|ก\\.?พ\\.?|มี\\.?ค\\.?|เม\\.?ย\\.?|พ\\.?ค\\.?|มิ\\.?ย\\.?|ก\\.?ค\\.?|ส\\.?ค\\.?|ก\\.?ย\\.?|ต\\.?ค\\.?|พ\\.?ย\\.?|ธ\\.?ค\\.?|มกราคม|กุมภาพันธ์|มีนาคม|เมษายน|พฤษภาคม|มิถุนายน|กรกฎาคม|สิงหาคม|กันยายน|ตุลาคม|พฤศจิกายน|ธันวาคม)';
      let s = String(rawLine || '').trim();
      s = s.replace(/^(?:เพิ่มงาน|จดงาน|เพิ่ม|จด|ช่วยเพิ่ม|ช่วยจด|บันทึก)\s*/i, '');
      if (matchedToken) {
        const escTok = matchedToken.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        s = s.replace(new RegExp(escTok, 'gi'), ' ');
      }
      if (code) {
        const escCode = code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        s = s.replace(new RegExp(`(?:วิชา\\s*)?\\b${escCode}\\b`, 'gi'), ' ');
      }
      s = s.replace(/วิชา\s+[A-Za-z0-9]{1,12}\b/gi, ' ');
      // Strip room for exams
      if (kind === 'exam') {
        s = s.replace(/ห้อง\s*[A-Za-z0-9ก-๙\-/.]+/gi, ' ');
      }
      // Strip date & deadline phrases (already parsed into dueDate/dueTime)
      s = s.replace(new RegExp(`(?:ภายในวันที่|ส่งภายใน|ให้ส่งก่อน|ส่งก่อน|ก่อนวันที่|ภายใน|วันที่|ก่อน)?\\s*\\d{1,2}\\s*${monthRe}\\s*(?:\\d{2,4})?`, 'gi'), ' ');
      s = s.replace(/(?:ภายในวันที่|ส่งภายใน|ให้ส่งก่อน|ส่งก่อน|ก่อนวันที่|ภายใน|วันที่|ก่อน)?\s*\d{1,2}\/\d{1,2}(?:\/\d{2,4})?/gi, ' ');
      s = s.replace(/(?:ส่งภายใน|ให้ส่งก่อน|ส่งก่อน|ก่อน|ภายใน)?\s*(?:วันนี้|พรุ่งนี้|มะรืนนี้|มะรืน|(?:วัน)?(?:จันทร์|อังคาร|พุธ|พฤหัสบดี|พฤหัส|ศุกร์|เสาร์|อาทิตย์)(?:หน้า|นี้)?)/gi, ' ');
      // Strip standalone time expressions
      s = s.replace(/(?:เวลา|ตอน|ก่อน|ถึง)?\s*\b\d{1,2}:\d{2}\b\s*(?:น\.?)?/gi, ' ');
      // Strip Thai conversational wrapper words around core task noun
      s = s.replace(/\s+/g, ' ').trim();
      s = s.replace(/^(?:มี|ต้อง|ให้|ส่ง|ทำ|ช่วย|ของ)\s*/g, '');
      s = s.replace(/\s*(?:ให้ส่งก่อน|ให้ส่ง|ส่งก่อน|ส่งภายใน|ส่งด้วย|นะครับ|นะคะ|ครับ|ค่ะ|นะ)$/g, '');
      s = s.replace(/\s+/g, ' ').replace(/^[\-–•:,\s]+|[\-–•:,\s]+$/g, '').trim();
      if (!s) {
        return kind === 'exam' ? 'สอบ' : 'งานที่ต้องส่ง';
      }
      return s.slice(0, 80);
    }

    lines.forEach((line) => {
      const matched = matchCourseFromLine(line, fallbackCode);
      const code = matched.code;
      const singleTime = line.match(/\b(\d{1,2}):(\d{2})\b/);
      const timeRange = line.match(/(\d{1,2})\s*[:.]\s*(\d{2})\s*[-–ถึงto]+\s*(\d{1,2})\s*[:.]\s*(\d{2})/i);
      const thaiRoomMatch = line.match(/ห้อง\s*([A-Za-z0-9ก-๙\-/.]+)/i);
      const bldgMatch = line.match(/\b([A-Z]{2,5}\d{3,4}[A-Z]?)\b/i);
      const room = thaiRoomMatch
        ? thaiRoomMatch[1].trim()
        : bldgMatch && bldgMatch[1].toUpperCase() !== code
          ? bldgMatch[1].toUpperCase()
          : '';

      const scoreDraft = !timeRange ? parseScoreLine(line, code) : null;
      if (scoreDraft) {
        scores.push(scoreDraft);
      } else if (/สอบ/.test(line) && !/วางแผนอ่าน/.test(line)) {
        const dt = parseThaiDateStr(line);
        const tm = singleTime ? `${core.pad2(singleTime[1])}:${singleTime[2]}` : '09:00';
        const cleanTitle = cleanExtractedTitle(line, code, matched.matchedToken, 'exam');
        exams.push({
          code: code || '',
          title: cleanTitle,
          dateTime: `${dt}T${tm}`,
          type: /กลางภาค|midterm/i.test(line) ? 'midterm' : /ย่อย|quiz/i.test(line) ? 'quiz' : 'final',
          room,
        });
      } else if (/ส่ง|งาน|การบ้าน|แบบฝึกหัด|รายงาน|lab|quiz|project|present/i.test(line) && !timeRange) {
        const dt = parseThaiDateStr(line);
        const tm = singleTime ? `${core.pad2(singleTime[1])}:${singleTime[2]}` : '23:59';
        const cleanTitle = cleanExtractedTitle(line, code, matched.matchedToken, 'task');
        tasks.push({
          code: code || '',
          title: cleanTitle,
          dueDate: dt,
          dueTime: tm,
          category: 'assignment',
        });
      } else if (timeRange) {
        const parsedLine = window.ChronoV17?.parseScheduleTextOffline?.(line) || [];
        parsedLine.forEach((p) => classes.push(p));
      }
    });

    if (classes.length || tasks.length || exams.length || scores.length) {
      return { kind: 'multi', classes, tasks, exams, scores };
    }

    // Fallback single line -> clean quick task draft if user typed something short
    if (lines.length === 1 && text.length <= 120) {
      const matched = matchCourseFromLine(text, fallbackCode);
      const tm = text.match(/\b(\d{1,2}):(\d{2})\b/);
      return {
        kind: 'multi',
        classes: [],
        tasks: [
          {
            code: matched.code,
            title: cleanExtractedTitle(text, matched.code, matched.matchedToken, 'task'),
            dueDate: parseThaiDateStr(text),
            dueTime: tm ? `${core.pad2(tm[1])}:${tm[2]}` : '23:59',
            category: 'assignment',
          },
        ],
        exams: [],
        scores: [],
      };
    }

    return null;
  }

  async function callCloudAi({ text, imageBase64 }) {
    const core = C();
    const proxyUrl = getProxyUrl();
    const todayIso = new Date().toISOString().slice(0, 10);
    const coursesCtx = (core?.getUniqueCourses?.() || []).map((c) => ({ code: c.code, name: c.name }));

    // Priority 1: Cloudflare Worker Proxy (no user API key needed!)
    if (proxyUrl) {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
      try {
        const res = await fetch(`${proxyUrl}/parse`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Chrono-Device': getDeviceId(),
          },
          body: JSON.stringify({
            text: text || '',
            imageBase64: imageBase64 || '',
            mimeType: 'image/jpeg',
            todayIso,
            courses: coursesCtx,
          }),
          signal: ctrl?.signal,
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
          throw new Error(json.error || 'อ่านข้อมูลไม่สำเร็จ ลองใหม่อีกครั้ง');
        }
        return json.data;
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    // Priority 2: Optional personal Gemini API key with flash-lite fallback
    const apiKey = getGeminiKey();
    if (!apiKey) {
      throw new Error('NEEDS_SETUP');
    }

    const prompt = `คุณคือผู้ช่วยตารางเรียน Chrono (ประเทศไทย) วิเคราะห์ข้อมูลแล้วตอบเป็น JSON Object เท่านั้น:
{ "kind": "multi", "summary": "สรุปสั้นๆ", "classes": [{ "day": 1, "code": "CS301", "name": "...", "startTime": "09:30", "endTime": "11:00", "room": "" }], "tasks": [{ "code": "", "title": "ชื่อสั้นกระชับ ไม่ใส่วันที่/เวลาซ้ำ", "dueDate": "YYYY-MM-DD", "dueTime": "23:59" }], "exams": [{ "code": "", "title": "ชื่อสั้นกระชับ", "dateTime": "YYYY-MM-DDTHH:mm", "type": "final", "room": "" }], "scores": [{ "code": "CS301", "label": "สอบกลางภาค", "category": "midterm", "earned": 26, "max": 30, "weight": 25, "note": "" }] }
กติกา:
- title ของ tasks/exams ให้สรุปสั้นกระชับ เช่น "แบบฝึกหัด" หรือ "รายงาน Lab 5" ห้ามก๊อปปี้ทั้งประโยคพร้อมวันที่/เวลา/คำว่า "วิชา..."
- เทียบชื่อวิชากับรายวิชาที่มีอยู่ของผู้ใช้เพื่อใส่ code ให้ตรง: ${JSON.stringify(coursesCtx)}
- category ของ scores: "classwork" | "quiz" | "midterm" | "final"
todayIso: ${todayIso}\n${text ? `ข้อความ:\n${text}` : ''}`;

    const parts = [{ text: prompt }];
    if (imageBase64) parts.push({ inline_data: { mime_type: 'image/jpeg', data: imageBase64 } });

    const models = ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest'];
    let lastErr = 'เชื่อมต่อ AI ไม่สำเร็จ';
    for (const model of models) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: { response_mime_type: 'application/json', temperature: 0.1 },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
        const cleaned = raw.replace(/^```(?:json)?|```$/gim, '').trim();
        return JSON.parse(cleaned);
      }
      if (res.status !== 429 && res.status !== 503 && res.status !== 404) {
        const j = await res.json().catch(() => ({}));
        lastErr = j?.error?.message || `HTTP ${res.status}`;
        break;
      }
    }
    throw new Error(lastErr);
  }

  function renderSimpleResult(result) {
    const core = C();
    const out = document.getElementById('v18-ai-result');
    if (!core || !out) return;

    if (!result) {
      out.innerHTML = `<div class="text-center text-xs text-zinc-400 py-3">ลองพิมพ์สั่งสั้น ๆ หรือกดปุ่มตัวอย่างด้านบนได้เลยครับ</div>`;
      return;
    }

    // Query schedule
    if (result.kind === 'query') {
      const list = result.classes || [];
      out.innerHTML = `
        <div class="v18-ai-card space-y-2 v18-stagger">
          <div class="text-sm font-bold text-zinc-50">${esc(result.dayLabel || '')} (วัน${esc(result.dayName || '')}) มี ${list.length} คาบ</div>
          ${list.length
            ? list.map((c) => `
              <div class="rounded-xl bg-black/35 border border-white/10 p-2.5">
                <div class="text-xs font-mono-num accent-text">${esc(c.startTime)}–${esc(c.endTime)} • ${esc(c.code || '')}</div>
                <div class="text-sm font-semibold text-zinc-100">${esc(c.name)}</div>
                ${c.room ? `<div class="text-xs text-zinc-400">${esc(c.room)}</div>` : ''}
              </div>`).join('')
            : '<div class="text-xs text-zinc-400">ไม่มีคาบเรียนครับ พักผ่อนได้เลย</div>'}
        </div>`;
      return;
    }

    // Move class
    if (result.kind === 'move_class' && result.move) {
      const mv = result.move;
      const target = (core.appState.data.classes || []).find(
        (c) => String(c.code || '').toUpperCase() === String(mv.code || '').toUpperCase()
      );
      if (!target) {
        out.innerHTML = `<div class="v18-ai-card text-xs text-amber-300">ไม่พบวิชา ${esc(mv.code)} ในตารางเทอมนี้ครับ</div>`;
        return;
      }
      const newDay = mv.toDay !== null && mv.toDay !== undefined ? Number(mv.toDay) : Number(target.day);
      const s1 = core.timeToMinutes(mv.startTime);
      const e1 = core.timeToMinutes(mv.endTime);
      const clash = (core.appState.data.classes || []).find(
        (c) => c.id !== target.id && Number(c.day) === newDay && s1 < core.timeToMinutes(c.endTime) && e1 > core.timeToMinutes(c.startTime)
      );
      out.innerHTML = `
        <div class="v18-ai-card is-accent space-y-3 v18-stagger">
          <div class="text-sm font-bold text-zinc-50">จะย้ายคาบ ${esc(target.code || target.name)}</div>
          <div class="text-xs space-y-1">
            <div class="text-zinc-400 line-through">เดิม: วัน${DAY_NAMES[target.day]} ${esc(target.startTime)}–${esc(target.endTime)}</div>
            <div class="${clash ? 'text-amber-300' : 'text-emerald-300'} font-semibold text-sm">
              ใหม่: วัน${DAY_NAMES[newDay]} ${esc(mv.startTime)}–${esc(mv.endTime)} ${clash ? `(ชนกับ ${esc(clash.code || clash.name)})` : '(ไม่ชนคาบอื่น)'}
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" id="v18-ai-cancel" class="v18-ghost-btn v18-press">ไม่เปลี่ยน</button>
            <button type="button" id="v18-ai-confirm-move" class="v18-ai-submit-btn v18-press">ย้ายเลย</button>
          </div>
        </div>`;
      document.getElementById('v18-ai-cancel')?.addEventListener('click', () => { out.innerHTML = ''; });
      document.getElementById('v18-ai-confirm-move')?.addEventListener('click', () => {
        saveUndoSnapshot();
        target.day = newDay;
        target.startTime = mv.startTime;
        target.endTime = mv.endTime;
        core.saveState?.();
        core.renderAll?.();
        out.innerHTML = '';
        core.closeModal?.('modal-ai-schedule');
        notifyWithUndo(`ย้ายคาบ ${target.code || target.name} แล้ว`, 'emerald');
      });
      return;
    }

    // Delete class
    if (result.kind === 'delete_class' && result.deleteTarget) {
      const dt = result.deleteTarget;
      const target = (core.appState.data.classes || []).find(
        (c) => String(c.code || '').toUpperCase() === String(dt.code || '').toUpperCase() &&
          (dt.day === null || dt.day === undefined || Number(c.day) === Number(dt.day))
      );
      if (!target) {
        out.innerHTML = `<div class="v18-ai-card text-xs text-amber-300">ไม่พบคาบ ${esc(dt.code)} ที่ต้องการลบครับ</div>`;
        return;
      }
      out.innerHTML = `
        <div class="v18-ai-card is-danger space-y-3 v18-stagger">
          <div class="text-sm font-bold text-rose-200">ยืนยันการลบคาบเรียน</div>
          <div class="text-xs text-zinc-200">
            <div class="font-semibold line-through">${esc(target.code)} ${esc(target.name)}</div>
            <div class="text-zinc-400 mt-0.5">วัน${DAY_NAMES[target.day]} ${esc(target.startTime)}–${esc(target.endTime)}</div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" id="v18-ai-cancel" class="v18-ghost-btn v18-press">ยกเลิก</button>
            <button type="button" id="v18-ai-confirm-del" class="v18-danger-btn v18-press">ลบเลย</button>
          </div>
        </div>`;
      document.getElementById('v18-ai-cancel')?.addEventListener('click', () => { out.innerHTML = ''; });
      document.getElementById('v18-ai-confirm-del')?.addEventListener('click', () => {
        saveUndoSnapshot();
        core.appState.data.classes = (core.appState.data.classes || []).filter((c) => c.id !== target.id);
        core.saveState?.();
        core.renderAll?.();
        out.innerHTML = '';
        core.closeModal?.('modal-ai-schedule');
        notifyWithUndo(`ลบคาบ ${target.code || target.name} แล้ว`, 'amber');
      });
      return;
    }

    // Multi-item approval list (scores + tasks + exams + classes)
    const SCORE_CAT_TH = { classwork: 'คะแนนเก็บ', quiz: 'Quiz', midterm: 'กลางภาค', final: 'ปลายภาค' };
    const normScoreKey = (str) => String(str || '').toLowerCase().replace(/[\s()\-_/]+/g, '');
    const items = [];

    (result.scores || []).forEach((s) => {
      const code = String(s.code || core.getUniqueCourses?.()?.[0]?.code || 'GENERAL').toUpperCase();
      const label = String(s.label || 'คะแนนเก็บ').trim().slice(0, 60);
      const cat = SCORE_CAT_TH[s.category] ? s.category : (/กลางภาค|midterm/i.test(label) ? 'midterm' : /ปลายภาค|final/i.test(label) ? 'final' : /quiz|สอบย่อย|ควิซ/i.test(label) ? 'quiz' : 'classwork');
      const earned = Math.max(0, Number(s.earned) || 0);
      const max = s.max !== null && s.max !== undefined && Number(s.max) > 0 ? Number(s.max) : null;
      const weight = s.weight !== null && s.weight !== undefined && Number(s.weight) > 0 ? Math.min(100, Number(s.weight)) : null;

      const existingList = core.appState.data.scoreLogs?.[code] || [];
      const dupMatch = existingList.find((ex) => {
        const a = normScoreKey(ex.label);
        const b = normScoreKey(label);
        return a === b || (a && b && (a.includes(b) || b.includes(a)));
      });

      const scoreStr = max ? `${earned} / ${max}` : `+${earned} คะแนน`;
      const weightStr = weight ? ` • น้ำหนัก ${weight}%` : '';
      items.push({
        kind: 'score',
        tag: `คะแนน • ${SCORE_CAT_TH[cat]}`,
        color: '#34d399',
        raw: { ...s, code, label, category: cat, earned, max, weight },
        title: `${code} — ${label}`,
        meta: `${scoreStr}${weightStr}`,
        dupExisting: dupMatch || null,
        dupMode: dupMatch ? 'update' : 'new',
      });
    });

    (result.tasks || []).forEach((t) => items.push({ kind: 'task', tag: 'งาน', color: '#c084fc', raw: t, title: t.title || 'งานใหม่', meta: `${t.code ? t.code + ' • ' : ''}${t.dueDate || ''} ${t.dueTime || ''}`.trim() }));
    (result.exams || []).forEach((e) => items.push({ kind: 'exam', tag: 'วันสอบ', color: '#fbbf24', raw: e, title: e.title || 'วันสอบ', meta: `${e.code ? e.code + ' • ' : ''}${String(e.dateTime || '').replace('T', ' ')}${e.room ? ' • ' + e.room : ''}` }));
    (result.classes || []).forEach((c) => items.push({ kind: 'class', tag: 'คาบเรียน', color: '#22d3ee', raw: c, title: `${c.code ? c.code + ' ' : ''}${c.name || 'รายวิชา'}`, meta: `วัน${DAY_SHORT[Number(c.day) || 0]} ${c.startTime || ''}–${c.endTime || ''}${c.room ? ' • ' + c.room : ''}` }));

    if (!items.length) {
      out.innerHTML = `<div class="v18-ai-card text-xs text-zinc-300">ยังอ่านไม่เจอรายการชัดเจน ลองเขียนสั้น ๆ เช่น "CS301 กลางภาคได้ 26/30" หรือ "ส่งรายงาน AI340 ศุกร์หน้า 23:59" ครับ</div>`;
      return;
    }

    out.innerHTML = `
      <div class="space-y-2.5">
        <div class="text-xs font-semibold text-zinc-300">เจอ ${items.length} รายการ เลือกอันที่จะบันทึกได้เลย</div>
        <div class="space-y-2 max-h-64 overflow-y-auto v18-stagger">
          ${items.map((it, idx) => `
            <div class="v18-ai-card flex items-start gap-2.5">
              <input type="checkbox" checked data-v18-idx="${idx}" class="mt-1 accent-cyan-400 cursor-pointer" />
              <div class="min-w-0 flex-1">
                <div class="text-xs font-semibold" style="color:${it.color}">${it.tag}</div>
                <div class="text-sm text-zinc-100 leading-snug mt-0.5">${esc(it.title)}</div>
                ${it.meta ? `<div class="text-xs text-zinc-400 font-mono-num mt-0.5">${esc(it.meta)}</div>` : ''}
                ${it.dupExisting ? `
                  <div class="text-[10.5px] text-amber-300 mt-1">
                    พบรายการคล้ายกัน: "${esc(it.dupExisting.label)}" (${it.dupExisting.max ? `${it.dupExisting.earned}/${it.dupExisting.max}` : `+${it.dupExisting.earned}`})
                  </div>
                  <div class="v20-dup-bar">
                    <button type="button" data-v18-dup="${idx}" data-dup-mode="update" class="v20-dup-pill active">อัปเดตทับของเดิม</button>
                    <button type="button" data-v18-dup="${idx}" data-dup-mode="new" class="v20-dup-pill">เพิ่มเป็นรายการใหม่</button>
                  </div>
                ` : ''}
              </div>
            </div>`).join('')}
        </div>
        <button type="button" id="v18-ai-apply-all" class="v18-ai-submit-btn v18-press w-full !py-2.5">บันทึก ${items.length} รายการ</button>
      </div>`;

    out.querySelectorAll('[data-v18-dup]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.v18Dup);
        const mode = btn.dataset.dupMode;
        if (!items[idx]) return;
        items[idx].dupMode = mode;
        out.querySelectorAll(`[data-v18-dup="${idx}"]`).forEach((b) => {
          b.classList.toggle('active', b.dataset.dupMode === mode);
        });
      });
    });

    document.getElementById('v18-ai-apply-all')?.addEventListener('click', () => {
      const checked = Array.from(out.querySelectorAll('input[data-v18-idx]:checked')).map((el) => items[Number(el.dataset.v18Idx)]).filter(Boolean);
      if (!checked.length) {
        core.showToast('เลือกรายการก่อนนะครับ', 'amber');
        return;
      }
      saveUndoSnapshot();
      let added = 0;
      let scoreTouched = false;
      checked.forEach((it) => {
        if (it.kind === 'score') {
          const s = it.raw;
          if (!core.appState.data.scoreLogs || typeof core.appState.data.scoreLogs !== 'object') {
            core.appState.data.scoreLogs = {};
          }
          if (!Array.isArray(core.appState.data.scoreLogs[s.code])) {
            core.appState.data.scoreLogs[s.code] = [];
          }
          const arr = core.appState.data.scoreLogs[s.code];
          const entry = {
            id: it.dupExisting && it.dupMode === 'update' ? it.dupExisting.id : `sc_${Date.now()}_${added}`,
            label: s.label,
            category: s.category || 'classwork',
            earned: s.earned,
            max: s.max,
            weight: s.weight,
            note: String(s.note || 'บันทึกด้วยผู้ช่วย AI').slice(0, 100),
            createdAt: new Date().toISOString(),
            isMock: false,
          };
          if (it.dupExisting && it.dupMode === 'update') {
            const existIdx = arr.findIndex((x) => x.id === it.dupExisting.id);
            if (existIdx !== -1) arr[existIdx] = entry;
            else arr.push(entry);
          } else {
            arr.push(entry);
          }
          scoreTouched = true;
        } else if (it.kind === 'task') {
          const rawDate = String(it.raw.dueDate || parseThaiDateStr('')).trim();
          const rawTime = String(it.raw.dueTime || '23:59').trim();
          const isoDue = rawDate.includes('T') ? rawDate.slice(0, 16) : `${rawDate.slice(0, 10)}T${rawTime.slice(0, 5)}`;
          core.appState.data.tasks.unshift({
            id: `t_${Date.now()}_${added}`,
            title: String(it.raw.title || 'งานใหม่').slice(0, 120),
            courseCode: String(it.raw.code || '').toUpperCase().slice(0, 16),
            category: it.raw.category === 'activity' ? 'activity' : 'assignment',
            dueDate: isoDue,
            priority: 'normal',
            note: '',
            completed: false,
            isMock: false,
          });
        } else if (it.kind === 'exam') {
          core.appState.data.exams.push({
            id: `ex_${Date.now()}_${added}`,
            courseCode: String(it.raw.code || ''),
            code: String(it.raw.code || ''),
            title: String(it.raw.title || 'วันสอบ').slice(0, 120),
            examType: it.raw.examType || it.raw.type || 'final',
            dateTime: it.raw.dateTime || `${parseThaiDateStr('')}T09:00`,
            room: String(it.raw.room || ''),
            seat: String(it.raw.seat || ''),
            note: String(it.raw.note || ''),
          });
        } else if (it.kind === 'class') {
          const hex = typeof it.raw.color === 'string' && /^#[0-9a-f]{6}$/i.test(it.raw.color) ? it.raw.color : '#06b6d4';
          core.appState.data.classes.push({
            id: `c_${Date.now()}_${added}`,
            day: Math.min(6, Math.max(0, Number(it.raw.day) || 1)),
            code: String(it.raw.code || '').toUpperCase(),
            name: String(it.raw.name || it.raw.code || 'รายวิชา'),
            startTime: String(it.raw.startTime || '09:00'),
            endTime: String(it.raw.endTime || '10:30'),
            room: String(it.raw.room || ''),
            instructor: String(it.raw.instructor || ''),
            color: hex,
            isMock: false,
          });
        }
        added++;
      });
      core.saveState?.();
      core.renderAll?.();
      if (scoreTouched) window.ChronoV14?.renderScoresView?.();
      out.innerHTML = '';
      const ta = document.getElementById('v18-ai-input');
      if (ta) ta.value = '';
      core.closeModal?.('modal-ai-schedule');
      notifyWithUndo(`บันทึก ${added} รายการเรียบร้อยแล้ว`, 'emerald');
    });
  }

  async function handleRunSimpleAi() {
    const core = C();
    const ta = document.getElementById('v18-ai-input');
    const out = document.getElementById('v18-ai-result');
    const btn = document.getElementById('v18-ai-submit');
    const text = (ta?.value || '').trim();

    if (!text && !pendingPhotoDataUrl) {
      core?.showToast('พิมพ์บอก วางข้อความ หรือเลือกรูปก่อนนะครับ', 'amber');
      return;
    }

    const localResult = text && !pendingPhotoDataUrl ? parseOfflineSmart(text) : null;

    // Instant local commands (queries, direct move/delete) never need network
    if (localResult && ['query', 'move_class', 'delete_class'].includes(localResult.kind)) {
      renderSimpleResult(localResult);
      return;
    }

    const hasCloud = Boolean((getProxyUrl() || getGeminiKey()) && navigator.onLine !== false);
    const shouldTryCloud = Boolean(pendingPhotoDataUrl) || (hasCloud && text.length > 0 && !localResult?.scores?.length);

    if (!shouldTryCloud && localResult) {
      renderSimpleResult(localResult);
      return;
    }

    // Cloud path (Worker Proxy or optional personal Gemini Key) with graceful offline fallback!
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'กำลังวิเคราะห์...';
    }
    try {
      const base64 = pendingPhotoDataUrl ? pendingPhotoDataUrl.split(',')[1] : '';
      const data = await callCloudAi({ text, imageBase64: base64 });
      pendingPhotoDataUrl = '';
      document.getElementById('v18-ai-photo-preview-wrap')?.classList.add('hidden');
      const hasItems =
        data &&
        (['query', 'move_class', 'delete_class'].includes(data.kind) ||
          (data.classes?.length || 0) + (data.tasks?.length || 0) + (data.exams?.length || 0) + (data.scores?.length || 0) > 0);
      renderSimpleResult(hasItems ? data : localResult);
    } catch (err) {
      if (localResult && !pendingPhotoDataUrl) {
        renderSimpleResult(localResult);
      } else if (err?.message === 'NEEDS_SETUP') {
        document.getElementById('v18-ai-setup-drawer')?.classList.remove('hidden');
        if (out) {
          out.innerHTML = `<div class="v18-ai-card text-xs text-amber-200 space-y-1.5">
            <div class="font-semibold">ยังไม่ได้เปิดระบบอ่านรูปภาพครับ</div>
            <div class="text-zinc-400">ใส่ลิงก์บริการหรือคีย์ด้านล่าง หรือกด <strong>คัดลอกไปถาม Gemini/ChatGPT</strong> ฟรีได้เลย</div>
          </div>`;
        }
      } else {
        core?.showToast(err?.message || 'อ่านไม่สำเร็จ ลองพิมพ์เป็นข้อความแทนนะครับ', 'rose');
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'จัดการให้เลย';
      }
    }
  }

  function handleSimplePhotoPick(file) {
    const core = C();
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const r = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * r);
          height = Math.round(height * r);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        pendingPhotoDataUrl = canvas.toDataURL('image/jpeg', 0.82);
        const pv = document.getElementById('v18-ai-photo-preview');
        const wrap = document.getElementById('v18-ai-photo-preview-wrap');
        if (pv) pv.src = pendingPhotoDataUrl;
        wrap?.classList.remove('hidden');
        core?.showToast('เลือกรูปแล้ว กด "จัดการให้เลย" ได้เลย', 'cyan');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function bindSimpleAiEvents() {
    const input = document.getElementById('v18-ai-input');
    const proxyInput = document.getElementById('v18-proxy-url-input');
    const keyInput = document.getElementById('v18-gemini-key-input');

    if (proxyInput) proxyInput.value = getProxyUrl();
    if (keyInput) keyInput.value = getGeminiKey();

    document.getElementById('v18-ai-submit')?.addEventListener('click', handleRunSimpleAi);
    document.getElementById('v18-ai-clear')?.addEventListener('click', () => {
      if (input) input.value = '';
      pendingPhotoDataUrl = '';
      document.getElementById('v18-ai-photo-preview-wrap')?.classList.add('hidden');
      const out = document.getElementById('v18-ai-result');
      if (out) out.innerHTML = '';
    });

    document.getElementById('v18-ai-photo-input')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (f) handleSimplePhotoPick(f);
      e.target.value = '';
    });

    document.getElementById('v18-ai-photo-remove')?.addEventListener('click', () => {
      pendingPhotoDataUrl = '';
      document.getElementById('v18-ai-photo-preview-wrap')?.classList.add('hidden');
    });

    const PRESETS = {
      score: 'CS301 สอบกลางภาคได้ 26/30 น้ำหนัก 25%\nAI340 แล็บ 3 ได้ 9 เต็ม 10 (น้ำหนัก 5%)',
      move: 'ย้าย DB302 วันศุกร์เป็น 13:00-15:00',
      line: 'ประกาศอาจารย์ AI340\n- ส่งรายงาน Lab 5 วันที่ 3 ม.ค. 23:59\n- สอบกลางภาค AI340 วันที่ 10 ม.ค. 09:00 ห้อง IT304\n- เสาร์ 13:00-15:00 AI340 เรียนชดเชย ห้อง IT304',
      ask: 'พรุ่งนี้เรียนอะไรบ้าง',
    };
    document.querySelectorAll('[data-v18-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = PRESETS[btn.dataset.v18Preset];
        if (!val || !input) return;
        input.value = val;
        pendingPhotoDataUrl = '';
        document.getElementById('v18-ai-photo-preview-wrap')?.classList.add('hidden');
        handleRunSimpleAi();
      });
    });

    document.getElementById('v18-ai-toggle-setup')?.addEventListener('click', () => {
      document.getElementById('v18-ai-setup-drawer')?.classList.toggle('hidden');
    });

    document.getElementById('v18-ai-save-setup')?.addEventListener('click', () => {
      try {
        localStorage.setItem(PROXY_URL_STORAGE, (proxyInput?.value || '').trim());
        localStorage.setItem(GEMINI_KEY_STORAGE, (keyInput?.value || '').trim());
      } catch {}
      document.getElementById('v18-ai-setup-drawer')?.classList.add('hidden');
      C()?.showToast('บันทึกการตั้งค่าแล้ว ✓', 'emerald');
    });

    document.getElementById('v18-ai-copy-prompt')?.addEventListener('click', async () => {
      const prompt = 'ช่วยแปลงตารางเรียนจากรูปหรือข้อความนี้เป็น JSON Array เท่านั้น:\n[{"day":1,"code":"140107","name":"ชื่อวิชา","startTime":"09:30","endTime":"11:00","room":""}]\n(day: 1=จันทร์ ... 6=เสาร์, 0=อาทิตย์)';
      try {
        await navigator.clipboard.writeText(prompt);
        C()?.showToast('คัดลอกแล้ว! นำไปวางคู่รูปใน Gemini/ChatGPT ได้เลย', 'emerald');
      } catch {
        C()?.showToast('คัดลอกไม่สำเร็จ', 'rose');
      }
    });
  }

  function init() {
    attachSheetSwipeGestures();
    attachToastSwipeGesture();
    bindSimpleAiEvents();
  }

  window.ChronoV18 = {
    init,
    parseOfflineSmart,
    handleBack: window.__chronoHandleBack,
    DEFAULT_AI_PROXY_URL,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
