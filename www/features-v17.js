/* ============================================================================
 * Chrono v1.7 — Power Suite
 * 1. Multi-Semester Manager & GPA / GPAX Calculator (with Score Log grade hints)
 * 2. Exam Countdown (Today strip + dedicated tab) & Focus / Pomodoro Timer
 *    (native Keep Screen On, Web Audio chime, background-safe target timestamp)
 * 3. AI Schedule Assistant (Offline Thai/EN Smart Parser + Optional BYOK Gemini
 *    Vision photo-to-schedule + Copy-Prompt JSON importer + Exam Study Planner)
 * 4. QR Code & Share Schedule (Offline QR via qrcode.js, branded QR PNG export,
 *    CHRONO1: share code, gallery QR scanner via BarcodeDetector, conflict merge)
 * ============================================================================ */

(() => {
  'use strict';

  const GEMINI_KEY_STORAGE = 'chrono_gemini_api_key_v1';
  const TIMER_STATE_STORAGE = 'chrono_focus_timer_state_v1';
  const RING_CIRCUMFERENCE = 2 * Math.PI * 94; // r = 94

  const GRADE_POINTS = {
    A: 4.0,
    'B+': 3.5,
    B: 3.0,
    'C+': 2.5,
    C: 2.0,
    'D+': 1.5,
    D: 1.0,
    F: 0.0,
  };
  const GRADE_OPTIONS = ['', 'A', 'B+', 'B', 'C+', 'C', 'D+', 'D', 'F', 'S', 'U', 'W'];

  const EXAM_TYPE_META = {
    midterm: { label: 'กลางภาค', color: '#f59e0b' },
    final: { label: 'ปลายภาค', color: '#f43f5e' },
    quiz: { label: 'สอบย่อย', color: '#06b6d4' },
    other: { label: 'ทดสอบ', color: '#a855f7' },
  };

  const TIMER_PRESETS = {
    '25/5': { focus: 25, short: 5, long: 15 },
    '50/10': { focus: 50, short: 10, long: 20 },
    '15/3': { focus: 15, short: 3, long: 10 },
  };

  const v17State = {
    initialized: false,
    syncingSemester: false,
    editingExamId: null,
    aiTab: 'text', // 'text' | 'photo' | 'planner'
    aiParsedItems: [],
    aiPhotoDataUrl: '',
    shareTab: 'export', // 'export' | 'import'
    shareImportItems: [],
    shareCodeCurrent: '',
    timer: {
      mode: 'focus', // 'focus' | 'short' | 'long'
      preset: '25/5',
      focusMin: 25,
      shortMin: 5,
      longMin: 15,
      running: false,
      endAt: null,
      remainingMs: 25 * 60 * 1000,
      courseCode: '',
      keepScreenOn: false,
      sessionsInCycle: 0,
    },
  };

  function C() {
    return window.__ChronoCore;
  }

  function deepClone(obj) {
    try {
      return JSON.parse(JSON.stringify(obj));
    } catch {
      return obj;
    }
  }

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${C().pad2(d.getMonth() + 1)}-${C().pad2(d.getDate())}`;
  }

  function defaultTermName() {
    const d = new Date();
    const beYear = d.getFullYear() + 543;
    const m = d.getMonth() + 1;
    // Thai academic year convention: Jun-Oct = Sem 1, Nov-Mar = Sem 2, Apr-May = Summer
    if (m >= 6 && m <= 10) return `1/${beYear}`;
    if (m >= 11) return `2/${beYear}`;
    if (m <= 3) return `2/${beYear - 1}`;
    return `ฤดูร้อน/${beYear - 1}`;
  }

  /* ==========================================================================
   * 1. MULTI-SEMESTER MANAGER & GPA / GPAX CALCULATOR
   * ========================================================================== */
  function snapshotActiveFields(data) {
    return {
      classes: deepClone(data.classes || []),
      tasks: deepClone(data.tasks || []),
      scoreLogs: deepClone(data.scoreLogs || {}),
      courseHubs: deepClone(data.courseHubs || {}),
      grades: deepClone(data.grades || {}),
      exams: deepClone(data.exams || []),
    };
  }

  function ensureSemesters() {
    const core = C();
    if (!core?.appState?.data) return null;
    const data = core.appState.data;
    if (!data.grades || typeof data.grades !== 'object') data.grades = {};
    if (!Array.isArray(data.exams)) data.exams = [];
    if (!data.focusStats || typeof data.focusStats !== 'object') {
      data.focusStats = { totalMinutes: 0, totalSessions: 0, byDate: {}, byCourse: {} };
    }

    if (!data.semesters || !Array.isArray(data.semesters.list) || data.semesters.list.length === 0) {
      const id = `sem_${Date.now().toString(36)}`;
      data.semesters = {
        activeId: id,
        list: [
          {
            id,
            name: defaultTermName(),
            archived: false,
            createdAt: new Date().toISOString(),
            ...snapshotActiveFields(data),
          },
        ],
      };
    }

    let active = data.semesters.list.find((s) => s.id === data.semesters.activeId);
    if (!active) {
      active = data.semesters.list[0];
      data.semesters.activeId = active.id;
    }
    return data.semesters;
  }

  function syncActiveSemesterSnapshot() {
    if (v17State.syncingSemester) return;
    const core = C();
    if (!core?.appState?.data) return;
    const sem = ensureSemesters();
    if (!sem) return;
    const active = sem.list.find((s) => s.id === sem.activeId);
    if (!active) return;

    const snap = snapshotActiveFields(core.appState.data);
    active.classes = snap.classes;
    active.tasks = snap.tasks;
    active.scoreLogs = snap.scoreLogs;
    active.courseHubs = snap.courseHubs;
    active.grades = snap.grades;
    active.exams = snap.exams;
  }

  function getActiveSemester() {
    const sem = ensureSemesters();
    if (!sem) return null;
    return sem.list.find((s) => s.id === sem.activeId) || sem.list[0] || null;
  }

  function switchSemester(semId) {
    const core = C();
    const sem = ensureSemesters();
    if (!core || !sem) return;
    if (semId === sem.activeId) {
      core.closeModal('modal-semesters');
      return;
    }
    const target = sem.list.find((s) => s.id === semId);
    if (!target) return;

    syncActiveSemesterSnapshot();
    v17State.syncingSemester = true;
    try {
      sem.activeId = target.id;
      core.appState.data.classes = deepClone(target.classes || []);
      core.appState.data.tasks = deepClone(target.tasks || []);
      core.appState.data.scoreLogs = deepClone(target.scoreLogs || {});
      core.appState.data.courseHubs = deepClone(target.courseHubs || {});
      core.appState.data.grades = deepClone(target.grades || {});
      core.appState.data.exams = deepClone(target.exams || []);
    } finally {
      v17State.syncingSemester = false;
    }

    core.saveState(true);
    core.renderAll(true);
    renderSemestersModalBody();
    core.closeModal('modal-semesters');
    core.showToast(`สลับเป็นเทอม ${target.name} แล้ว ✓`, 'cyan');
  }

  function createSemester(name, cloneCourses) {
    const core = C();
    const sem = ensureSemesters();
    if (!core || !sem) return;
    const trimmed = String(name || '').trim().slice(0, 32);
    if (!trimmed) {
      core.showToast('กรุณากรอกชื่อเทอม เช่น 2/2569', 'amber');
      return;
    }

    syncActiveSemesterSnapshot();
    const current = getActiveSemester();
    const clonedClasses = cloneCourses && current
      ? deepClone(current.classes || []).map((c) => ({ ...c, id: core.uid('cls'), isMock: false }))
      : [];

    const newSem = {
      id: core.uid('sem'),
      name: trimmed,
      archived: false,
      createdAt: new Date().toISOString(),
      classes: clonedClasses,
      tasks: [],
      scoreLogs: {},
      courseHubs: cloneCourses && current ? deepClone(current.courseHubs || {}) : {},
      grades: {},
      exams: [],
    };
    sem.list.unshift(newSem);
    switchSemester(newSem.id);
  }

  function renameSemester(semId) {
    const core = C();
    const sem = ensureSemesters();
    if (!core || !sem) return;
    const target = sem.list.find((s) => s.id === semId);
    if (!target) return;
    const nextName = window.prompt('ตั้งชื่อเทอมใหม่:', target.name);
    if (nextName === null) return;
    const trimmed = nextName.trim().slice(0, 32);
    if (!trimmed) return;
    target.name = trimmed;
    core.saveState(true);
    renderSemesterBadges();
    renderSemestersModalBody();
    core.showToast(`เปลี่ยนชื่อเป็น "${trimmed}" แล้ว`, 'emerald');
  }

  function deleteSemester(semId) {
    const core = C();
    const sem = ensureSemesters();
    if (!core || !sem) return;
    if (sem.list.length <= 1) {
      core.showToast('ต้องเหลืออย่างน้อย 1 เทอมครับ', 'amber');
      return;
    }
    const target = sem.list.find((s) => s.id === semId);
    if (!target) return;

    core.showConfirm({
      title: `ลบเทอม "${target.name}"?`,
      message: 'ตารางเรียน งาน คะแนนเก็บ และเกรดของเทอมนี้จะถูกลบออกทั้งหมด',
      confirmText: 'ลบเทอม',
      confirmTone: 'rose',
      onConfirm: () => {
        sem.list = sem.list.filter((s) => s.id !== semId);
        if (sem.activeId === semId) {
          const fallback = sem.list[0];
          v17State.syncingSemester = true;
          try {
            sem.activeId = fallback.id;
            core.appState.data.classes = deepClone(fallback.classes || []);
            core.appState.data.tasks = deepClone(fallback.tasks || []);
            core.appState.data.scoreLogs = deepClone(fallback.scoreLogs || {});
            core.appState.data.courseHubs = deepClone(fallback.courseHubs || {});
            core.appState.data.grades = deepClone(fallback.grades || {});
            core.appState.data.exams = deepClone(fallback.exams || []);
          } finally {
            v17State.syncingSemester = false;
          }
        }
        core.saveState(true);
        core.renderAll(true);
        renderSemestersModalBody();
        core.showToast(`ลบเทอม "${target.name}" แล้ว`, 'amber');
      },
    });
  }

  function suggestGradeFromPct(pct) {
    if (pct === null || Number.isNaN(pct)) return '';
    if (pct >= 80) return 'A';
    if (pct >= 75) return 'B+';
    if (pct >= 70) return 'B';
    if (pct >= 65) return 'C+';
    if (pct >= 60) return 'C';
    if (pct >= 55) return 'D+';
    if (pct >= 50) return 'D';
    return 'F';
  }

  function computeTermGPA(classesArr, gradesMap) {
    const seen = new Set();
    let totalPoints = 0;
    let totalGradedCredits = 0;
    let totalEarnedCredits = 0;
    let gradedCount = 0;

    (classesArr || []).forEach((cls) => {
      const code = String(cls.code || cls.name || '').trim().toUpperCase();
      if (!code || seen.has(code)) return;
      seen.add(code);
      const entry = gradesMap?.[code] || { credits: 3, grade: '' };
      const cr = Math.max(0, Number(entry.credits) || 0);
      const g = String(entry.grade || '').toUpperCase();
      if (Object.prototype.hasOwnProperty.call(GRADE_POINTS, g) && cr > 0) {
        totalPoints += GRADE_POINTS[g] * cr;
        totalGradedCredits += cr;
        gradedCount++;
        if (g !== 'F') totalEarnedCredits += cr;
      } else if (g === 'S' && cr > 0) {
        totalEarnedCredits += cr;
      }
    });

    // Also include manually saved grades that may no longer have class rows
    Object.keys(gradesMap || {}).forEach((code) => {
      if (seen.has(code)) return;
      const entry = gradesMap[code];
      const cr = Math.max(0, Number(entry?.credits) || 0);
      const g = String(entry?.grade || '').toUpperCase();
      if (Object.prototype.hasOwnProperty.call(GRADE_POINTS, g) && cr > 0) {
        totalPoints += GRADE_POINTS[g] * cr;
        totalGradedCredits += cr;
        gradedCount++;
        if (g !== 'F') totalEarnedCredits += cr;
      } else if (g === 'S' && cr > 0) {
        totalEarnedCredits += cr;
      }
    });

    return {
      gpa: totalGradedCredits > 0 ? totalPoints / totalGradedCredits : null,
      totalPoints,
      totalGradedCredits,
      totalEarnedCredits,
      gradedCount,
    };
  }

  function computeCumulativeGPAX() {
    syncActiveSemesterSnapshot();
    const sem = ensureSemesters();
    if (!sem) return { gpax: null, earnedCredits: 0, gradedCredits: 0, termCount: 0 };

    let totalPoints = 0;
    let totalGradedCredits = 0;
    let totalEarnedCredits = 0;
    let termsWithGrades = 0;

    sem.list.forEach((term) => {
      const res = computeTermGPA(term.classes || [], term.grades || {});
      if (res.totalGradedCredits > 0) termsWithGrades++;
      totalPoints += res.totalPoints;
      totalGradedCredits += res.totalGradedCredits;
      totalEarnedCredits += res.totalEarnedCredits;
    });

    return {
      gpax: totalGradedCredits > 0 ? totalPoints / totalGradedCredits : null,
      earnedCredits: totalEarnedCredits,
      gradedCredits: totalGradedCredits,
      termCount: sem.list.length,
      termsWithGrades,
    };
  }

  function renderSemesterBadges() {
    const core = C();
    const active = getActiveSemester();
    const sem = ensureSemesters();
    if (!core || !active || !sem) return;

    const schedLbl = core.$('#schedule-semester-label');
    if (schedLbl) schedLbl.textContent = `เทอม ${active.name}`;

    const todayLbl = core.$('#today-semester-pill-text');
    if (todayLbl) todayLbl.textContent = `เทอม ${active.name}`;

    const countLbl = core.$('#schedule-semester-count');
    if (countLbl) {
      countLbl.textContent = sem.list.length > 1 ? `${sem.list.length} เทอม` : 'สลับ/เพิ่มเทอม';
    }
  }

  function renderSemestersModalBody() {
    const core = C();
    const listEl = core?.$('#semesters-list');
    const gpaxEl = core?.$('#semesters-gpax-summary');
    const sem = ensureSemesters();
    if (!core || !listEl || !sem) return;

    syncActiveSemesterSnapshot();
    const overall = computeCumulativeGPAX();

    if (gpaxEl) {
      gpaxEl.innerHTML = `
        <div class="v17-gpa-grid">
          <div class="v17-gpa-stat">
            <div class="v17-gpa-num accent-text">${overall.gpax !== null ? overall.gpax.toFixed(2) : '—'}</div>
            <div class="v17-gpa-lbl">GPAX สะสม</div>
          </div>
          <div class="v17-gpa-stat">
            <div class="v17-gpa-num text-emerald-400">${overall.earnedCredits}</div>
            <div class="v17-gpa-lbl">หน่วยกิตผ่าน</div>
          </div>
          <div class="v17-gpa-stat">
            <div class="v17-gpa-num text-violet-400">${overall.termCount}</div>
            <div class="v17-gpa-lbl">เทอมทั้งหมด</div>
          </div>
        </div>
      `;
    }

    listEl.innerHTML = sem.list
      .map((term) => {
        const isActive = term.id === sem.activeId;
        const termGPA = computeTermGPA(term.classes || [], term.grades || {});
        const courseCount = new Set((term.classes || []).map((c) => c.code || c.name)).size;
        return `
          <div class="v17-sem-card ${isActive ? 'active' : ''}">
            <button type="button" data-sem-switch="${core.escapeHtml(term.id)}" class="flex-1 min-w-0 text-left">
              <div class="flex items-center gap-2">
                <span class="text-sm font-semibold text-zinc-100 truncate">เทอม ${core.escapeHtml(term.name)}</span>
                ${isActive ? '<span class="text-[10px] font-mono-num px-1.5 py-0.5 rounded-full accent-pill shrink-0">ใช้งานอยู่</span>' : ''}
              </div>
              <div class="text-[11px] text-zinc-400 mt-0.5 font-mono-num">
                ${courseCount} วิชา • ${(term.classes || []).length} คาบ${termGPA.gpa !== null ? ` • GPA ${termGPA.gpa.toFixed(2)}` : ''}
              </div>
            </button>
            <div class="flex items-center gap-1 shrink-0">
              <button type="button" data-sem-rename="${core.escapeHtml(term.id)}" title="เปลี่ยนชื่อเทอม" class="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 flex items-center justify-center">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
              </button>
              ${sem.list.length > 1 ? `
              <button type="button" data-sem-delete="${core.escapeHtml(term.id)}" title="ลบเทอม" class="w-8 h-8 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 flex items-center justify-center">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
              </button>` : ''}
            </div>
          </div>
        `;
      })
      .join('');
  }

  function openSemestersModal() {
    const core = C();
    if (!core) return;
    renderSemestersModalBody();
    core.openModal('modal-semesters');
    core.refreshIcons();
  }

  function renderGPAPanel() {
    const core = C();
    const container = core?.$('#gpa-summary-panel');
    if (!core || !container) return;

    const active = getActiveSemester();
    const courses = core.getUniqueCourses();
    const grades = core.appState.data.grades || {};
    const scoreLogs = core.appState.data.scoreLogs || {};

    const termStats = computeTermGPA(core.appState.data.classes || [], grades);
    const overall = computeCumulativeGPAX();

    if (courses.length === 0) {
      container.innerHTML = '';
      return;
    }

    const rowsHtml = courses
      .map((course) => {
        const code = String(course.code || course.name || '').trim().toUpperCase();
        const saved = grades[code] || { credits: 3, grade: '' };
        const items = Array.isArray(scoreLogs[course.code]) ? scoreLogs[course.code] : [];
        const earned = items.reduce((s, it) => s + (Number(it.earned) || 0), 0);
        const maxSum = items.filter((it) => it.max !== null && Number(it.max) > 0).reduce((s, it) => s + Number(it.max), 0);
        const pct = maxSum > 0 ? Math.min(100, Math.round((earned / maxSum) * 100)) : null;
        const hint = pct !== null ? suggestGradeFromPct(pct) : '';

        const crOptions = [0.5, 1, 1.5, 2, 3, 4, 5, 6]
          .map((cr) => `<option value="${cr}" ${Number(saved.credits) === cr ? 'selected' : ''}>${cr} นก.</option>`)
          .join('');
        const gOptions = GRADE_OPTIONS
          .map((g) => `<option value="${g}" ${String(saved.grade || '') === g ? 'selected' : ''}>${g || 'เกรด'}</option>`)
          .join('');

        return `
          <div class="v17-grade-row">
            <div class="min-w-0 flex-1 pr-1">
              <div class="flex items-start gap-1.5">
                <span class="w-2 h-2 rounded-full shrink-0 mt-1.5" style="background:${core.escapeHtml(course.color || '#06b6d4')}"></span>
                <span class="v18-gpa-title text-xs font-semibold text-zinc-100">${core.escapeHtml(course.name || course.code)}</span>
              </div>
              <div class="v18-gpa-sub truncate font-mono-num">
                ${core.escapeHtml(course.code || '')}${hint ? ` • <span class="text-emerald-300 font-sans">คะแนน ${pct}% ≈ ${hint}</span>` : ''}
              </div>
            </div>
            <div class="v17-grade-controls">
              <select data-grade-credit="${core.escapeHtml(code)}" class="v17-mini-select" aria-label="หน่วยกิต">
                ${crOptions}
              </select>
              <select data-grade-letter="${core.escapeHtml(code)}" class="v17-mini-select" aria-label="เกรด">
                ${gOptions}
              </select>
            </div>
          </div>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="glass-card rounded-2xl p-4 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-semibold text-zinc-100">คำนวณเกรด &amp; GPA</h3>
            <p class="text-[11px] text-zinc-400">เทอม ${core.escapeHtml(active?.name || '')} • เทียบเกรดจากคะแนนเก็บอัตโนมัติ</p>
          </div>
          <button type="button" data-open-semesters="1" class="v17-chip-btn">
            <span>สลับเทอม</span>
          </button>
        </div>
        <div class="v17-gpa-grid">
          <div class="v17-gpa-stat">
            <div class="v17-gpa-num accent-text">${termStats.gpa !== null ? termStats.gpa.toFixed(2) : '—'}</div>
            <div class="v17-gpa-lbl">GPA เทอมนี้</div>
          </div>
          <div class="v17-gpa-stat">
            <div class="v17-gpa-num text-emerald-400">${overall.gpax !== null ? overall.gpax.toFixed(2) : '—'}</div>
            <div class="v17-gpa-lbl">GPAX สะสม</div>
          </div>
          <div class="v17-gpa-stat">
            <div class="v17-gpa-num text-violet-400">${termStats.totalGradedCredits}</div>
            <div class="v17-gpa-lbl">หน่วยกิตคิดเกรด</div>
          </div>
        </div>
        <div class="space-y-1.5">${rowsHtml}</div>
      </div>
    `;
  }

  /* ==========================================================================
   * 2. EXAM COUNTDOWN & FOCUS / POMODORO TIMER
   * ========================================================================== */
  function formatCountdownParts(targetDateTime, now = new Date()) {
    const dt = C().parseLocalDatetime(targetDateTime);
    if (!dt) return { num: '?', unit: 'ไม่ระบุ', ms: Number.MAX_SAFE_INTEGER, status: 'normal', label: 'ไม่ระบุวันสอบ' };
    const diffMs = dt.getTime() - now.getTime();
    if (diffMs < 0) {
      const daysPast = Math.floor(Math.abs(diffMs) / 86400000);
      return {
        num: 'ผ่าน',
        unit: daysPast === 0 ? 'วันนี้' : `${daysPast} วันก่อน`,
        ms: diffMs,
        status: 'past',
        label: 'สอบผ่านไปแล้ว',
      };
    }
    const totalHours = Math.floor(diffMs / 3600000);
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;
    const mins = Math.floor((diffMs % 3600000) / 60000);

    if (days >= 1) {
      return {
        num: String(days),
        unit: `วัน ${hours} ชม.`,
        ms: diffMs,
        status: days <= 3 ? 'urgent' : days <= 7 ? 'soon' : 'normal',
        label: `อีก ${days} วัน ${hours} ชม.`,
      };
    }
    if (hours >= 1) {
      return {
        num: `${hours}`,
        unit: `ชม. ${mins} น.`,
        ms: diffMs,
        status: 'urgent',
        label: `อีก ${hours} ชม. ${mins} นาที`,
      };
    }
    return {
      num: String(Math.max(1, mins)),
      unit: 'นาที',
      ms: diffMs,
      status: 'urgent',
      label: `อีก ${Math.max(1, mins)} นาที`,
    };
  }

  function renderTodayExamStrip(now = new Date()) {
    const core = C();
    const el = core?.$('#today-exam-strip');
    if (!core || !el) return;

    const exams = (core.appState.data.exams || [])
      .map((ex) => ({ ex, cd: formatCountdownParts(ex.dateTime, now) }))
      .filter((x) => x.cd.status !== 'past')
      .sort((a, b) => a.cd.ms - b.cd.ms);

    if (exams.length === 0) {
      el.innerHTML = '';
      el.classList.add('hidden');
      return;
    }

    el.classList.remove('hidden');
    const next = exams[0];
    const meta = EXAM_TYPE_META[next.ex.examType] || EXAM_TYPE_META.final;
    const numColor = next.cd.status === 'urgent' ? 'text-rose-400' : next.cd.status === 'soon' ? 'text-amber-300' : 'accent-text';

    el.innerHTML = `
      <button type="button" data-jump-tab="focus" class="w-full v17-exam-card ${next.cd.status === 'urgent' ? 'is-urgent' : next.cd.status === 'soon' ? 'is-soon' : ''} text-left">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5 mb-0.5">
            <span class="text-[10px] font-mono-num px-1.5 py-0.5 rounded-full" style="background:${meta.color}22;color:${meta.color};border:1px solid ${meta.color}44;">นับถอยหลัง${meta.label}</span>
            ${exams.length > 1 ? `<span class="text-[10px] text-zinc-400">+อีก ${exams.length - 1} วิชา</span>` : ''}
          </div>
          <div class="text-sm font-semibold text-zinc-100 truncate">${core.escapeHtml(next.ex.courseCode ? `${next.ex.courseCode} • ` : '')}${core.escapeHtml(next.ex.title)}</div>
          <div class="text-[11px] text-zinc-400 truncate mt-0.5">${core.formatTaskDueShort(next.ex.dateTime)}${next.ex.room ? ` • ห้อง ${core.escapeHtml(next.ex.room)}` : ''}</div>
        </div>
        <div class="v17-countdown-pill">
          <div class="v17-countdown-num ${numColor}">${core.escapeHtml(next.cd.num)}</div>
          <div class="v17-countdown-unit">${core.escapeHtml(next.cd.unit)}</div>
        </div>
      </button>
    `;
  }

  function renderExamsList(now = new Date()) {
    const core = C();
    const el = core?.$('#focus-exams-list');
    if (!core || !el) return;

    const exams = (core.appState.data.exams || []).map((ex) => ({ ex, cd: formatCountdownParts(ex.dateTime, now) }));
    const upcoming = exams.filter((x) => x.cd.status !== 'past').sort((a, b) => a.cd.ms - b.cd.ms);
    const past = exams.filter((x) => x.cd.status === 'past').sort((a, b) => b.cd.ms - a.cd.ms);

    if (exams.length === 0) {
      el.innerHTML = `
        <div class="glass-card v20-exam-empty">
          <div class="v20-exam-empty-icon">
            <i data-lucide="calendar-clock" class="w-5 h-5"></i>
          </div>
          <p class="v20-exam-empty-title">ยังไม่มีกำหนดการสอบ</p>
          <p class="v20-exam-empty-desc">เพิ่มวันสอบกลางภาค / ปลายภาค เพื่อดูตัวนับถอยหลังและให้ AI ช่วยวางแผนอ่านหนังสือ</p>
          <button type="button" data-open-exam-modal="new" class="v20-exam-empty-btn">
            <i data-lucide="plus" class="w-3.5 h-3.5"></i>
            <span>เพิ่มวันสอบแรก</span>
          </button>
        </div>
      `;
      core.refreshIcons?.();
      return;
    }

    const renderCard = ({ ex, cd }) => {
      const meta = EXAM_TYPE_META[ex.examType] || EXAM_TYPE_META.final;
      const numColor = cd.status === 'past' ? 'text-zinc-500' : cd.status === 'urgent' ? 'text-rose-400' : cd.status === 'soon' ? 'text-amber-300' : 'accent-text';
      return `
        <button type="button" data-edit-exam="${core.escapeHtml(ex.id)}" class="w-full v17-exam-card ${cd.status === 'urgent' ? 'is-urgent' : cd.status === 'soon' ? 'is-soon' : ''} ${cd.status === 'past' ? 'opacity-60' : ''} text-left">
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1.5 flex-wrap mb-1">
              <span class="text-[10px] font-mono-num px-1.5 py-0.5 rounded-full" style="background:${meta.color}22;color:${meta.color};border:1px solid ${meta.color}44;">${meta.label}</span>
              ${ex.courseCode ? `<span class="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-zinc-300">${core.escapeHtml(ex.courseCode)}</span>` : ''}
            </div>
            <div class="text-sm font-semibold text-zinc-100 truncate">${core.escapeHtml(ex.title)}</div>
            <div class="text-[11px] text-zinc-400 mt-0.5 truncate">
              ${core.formatTaskDueShort(ex.dateTime)}${ex.room ? ` • ห้อง ${core.escapeHtml(ex.room)}` : ''}${ex.seat ? ` • ที่นั่ง ${core.escapeHtml(ex.seat)}` : ''}
            </div>
          </div>
          <div class="v17-countdown-pill">
            <div class="v17-countdown-num ${numColor}">${core.escapeHtml(cd.num)}</div>
            <div class="v17-countdown-unit">${core.escapeHtml(cd.unit)}</div>
          </div>
        </button>
      `;
    };

    let html = upcoming.map(renderCard).join('');
    if (past.length > 0) {
      html += `
        <div class="pt-2">
          <div class="text-[11px] font-mono-num uppercase tracking-wider text-zinc-500 mb-2">สอบผ่านไปแล้ว (${past.length})</div>
          <div class="space-y-2">${past.map(renderCard).join('')}</div>
        </div>
      `;
    }
    el.innerHTML = html;
  }

  function populateExamCourseSelect(selectedCode = '') {
    const core = C();
    const sel = core?.$('#exam-course');
    if (!core || !sel) return;
    const courses = core.getUniqueCourses();
    sel.innerHTML = `<option value="">ไม่ระบุวิชา</option>` + courses
      .map((c) => `<option value="${core.escapeHtml(c.code)}" ${c.code === selectedCode ? 'selected' : ''}>${core.escapeHtml(c.code)} — ${core.escapeHtml(c.name)}</option>`)
      .join('');
  }

  function openExamModal(examId = null) {
    const core = C();
    if (!core) return;
    v17State.editingExamId = examId && examId !== 'new' ? examId : null;
    const exam = v17State.editingExamId
      ? (core.appState.data.exams || []).find((x) => x.id === v17State.editingExamId)
      : null;

    core.$('#modal-exam-title').textContent = exam ? 'แก้ไขกำหนดการสอบ' : 'เพิ่มวันสอบใหม่';
    populateExamCourseSelect(exam?.courseCode || '');
    core.$('#exam-title').value = exam?.title || '';
    core.$('#exam-type').value = exam?.examType || 'final';
    const defDt = new Date(Date.now() + 7 * 86400000);
    defDt.setHours(9, 0, 0, 0);
    core.$('#exam-datetime').value = exam?.dateTime || core.formatLocalDatetimeInput(defDt);
    core.$('#exam-room').value = exam?.room || '';
    core.$('#exam-seat').value = exam?.seat || '';
    core.$('#exam-note').value = exam?.note || '';
    core.$('#btn-delete-exam-modal')?.classList.toggle('hidden', !exam);

    core.openModal('modal-exam');
    core.refreshIcons();
  }

  function handleExamSubmit(e) {
    e.preventDefault();
    const core = C();
    if (!core) return;
    const title = (core.$('#exam-title')?.value || '').trim();
    const dateTime = (core.$('#exam-datetime')?.value || '').trim();
    if (!title || !dateTime) {
      core.showToast('กรุณากรอกชื่อการสอบและวันเวลาสอบ', 'amber');
      return;
    }

    if (!Array.isArray(core.appState.data.exams)) core.appState.data.exams = [];
    const entry = {
      id: v17State.editingExamId || core.uid('exm'),
      courseCode: (core.$('#exam-course')?.value || '').trim().toUpperCase(),
      title,
      examType: core.$('#exam-type')?.value || 'final',
      dateTime,
      room: (core.$('#exam-room')?.value || '').trim(),
      seat: (core.$('#exam-seat')?.value || '').trim(),
      note: (core.$('#exam-note')?.value || '').trim(),
    };

    if (v17State.editingExamId) {
      const idx = core.appState.data.exams.findIndex((x) => x.id === v17State.editingExamId);
      if (idx >= 0) core.appState.data.exams[idx] = entry;
    } else {
      core.appState.data.exams.push(entry);
    }

    core.saveState(true);
    core.closeModal('modal-exam');
    renderExamsList();
    renderTodayExamStrip();
    core.showToast(v17State.editingExamId ? 'แก้ไขวันสอบแล้ว ✓' : 'เพิ่มวันสอบเรียบร้อยแล้ว ✓', 'emerald');
  }

  function deleteCurrentExam() {
    const core = C();
    if (!core || !v17State.editingExamId) return;
    const id = v17State.editingExamId;
    core.showConfirm({
      title: 'ลบกำหนดการสอบนี้?',
      message: 'รายการนับถอยหลังสอบจะถูกลบออกจากเทอมนี้',
      confirmText: 'ลบ',
      confirmTone: 'rose',
      onConfirm: () => {
        core.appState.data.exams = (core.appState.data.exams || []).filter((x) => x.id !== id);
        core.saveState(true);
        core.closeModal('modal-exam');
        renderExamsList();
        renderTodayExamStrip();
        core.showToast('ลบกำหนดการสอบแล้ว', 'amber');
      },
    });
  }

  /* --- Pomodoro Timer --- */
  function loadTimerState() {
    try {
      const raw = localStorage.getItem(TIMER_STATE_STORAGE);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved && typeof saved === 'object') {
        Object.assign(v17State.timer, saved);
        if (v17State.timer.running && v17State.timer.endAt) {
          const left = v17State.timer.endAt - Date.now();
          if (left > 0) {
            v17State.timer.remainingMs = left;
          } else {
            v17State.timer.running = false;
            v17State.timer.endAt = null;
            v17State.timer.remainingMs = getModeDurationMs(v17State.timer.mode);
          }
        }
      }
    } catch {}
  }

  function persistTimerState() {
    try {
      localStorage.setItem(TIMER_STATE_STORAGE, JSON.stringify(v17State.timer));
    } catch {}
  }

  function getModeDurationMs(mode) {
    const t = v17State.timer;
    if (mode === 'short') return Math.max(1, t.shortMin) * 60 * 1000;
    if (mode === 'long') return Math.max(1, t.longMin) * 60 * 1000;
    return Math.max(1, t.focusMin) * 60 * 1000;
  }

  function playChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const notes = [523.25, 659.25, 783.99];
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.14);
          gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + i * 0.14 + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.55);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ctx.currentTime + i * 0.14);
          osc.stop(ctx.currentTime + i * 0.14 + 0.6);
        });
      }
    } catch {}
    try {
      navigator.vibrate?.([220, 120, 220]);
    } catch {}
  }

  const FOCUS_AUDIO_STORAGE = 'chrono_focus_audio_v1';
  const FOCUS_ISLAND_STORAGE = 'chrono_focus_island_v1';
  const CLOUD_BASE_URL = 'https://pub-f0e126f5c51e4c4a8570cfccb73ecf37.r2.dev';
  const CLOUD_PLAYLIST_URL = `${CLOUD_BASE_URL}/playlist.json`;
  const CLOUD_AUDIO_CACHE = 'chrono-flow-audio-v1';
  const FOCUS_SOUND_LABELS = {
    off: 'ปิดอยู่',
    rain: 'ฝนตก',
    brown: 'โฟกัสลึก',
    cafe: 'คาเฟ่',
    lofi: 'Lo-Fi',
    cloud: 'คลาวด์',
    custom: 'เพลงฉัน',
  };

  const DEFAULT_CLOUD_TRACKS = [
    { id: 'midnight-study', title: 'Midnight Study', artist: 'ห้องสมุดยามค่ำ • Lo-Fi', mood: 'lofi', file: 'Midnight Study (3a3caf21).m4a' },
    { id: 'rainy-night-study', title: 'Rainy Night Study', artist: 'ห้องอ่านหนังสือวันฝนตก', mood: 'rain', file: 'Rainy Night Study (343a25e4).m4a' },
    { id: 'silent-focus', title: 'Silent Focus', artist: 'โฟกัสลึก • ติวสอบ', mood: 'focus', file: 'Silent Focus (14c6c8fc).m4a' },
    { id: 'morning-light', title: 'Morning Light', artist: 'เช้าวันเรียนสบาย ๆ', mood: 'acoustic', file: 'Morning Light (a917fc4d).m4a' },
    { id: 'sakura-breeze', title: 'Sakura Breeze', artist: 'คาเฟ่ฤดูซากุระ • Jazzhop', mood: 'cafe', file: 'Sakura Breeze (e9c5ce32).m4a' },
    { id: 'whispering-calm', title: 'Whispering Calm', artist: 'พักสายตา • รีเซ็ตสมอง', mood: 'break', file: 'Whispering Calm (08027488).m4a' },
  ];

  const focusAudio = {
    preset: 'off',
    volume: 60,
    autoSync: true,
    customUrl: '',
    customName: '',
    cloudTrackId: '',
    cloudTrackTitle: '',
    cloudTracks: [],
    cloudStatus: 'idle', // 'idle' | 'loading' | 'ready' | 'empty'
    cachedUrls: new Set(),
    playing: false,
    previewing: false,
    ctx: null,
    masterGain: null,
    nodes: [],
    chordTimer: null,
    htmlAudio: null,
    objectUrl: '',
  };

  let focusIslandEnabled = false;
  let lastFocusNativeState = '';

  function resolveCloudTrackUrl(track, baseUrl) {
    if (!track) return '';
    if (track.url && /^https?:\/\//i.test(track.url)) return track.url;
    const base = String(baseUrl || CLOUD_BASE_URL).replace(/\/+$/, '');
    const file = String(track.file || '').replace(/^\/+/, '');
    if (!file) return '';
    const encodedPath = file
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    return `${base}/${encodedPath}`;
  }

  function normalizeCloudTracks(list, baseUrl) {
    return (Array.isArray(list) ? list : [])
      .map((tr, i) => {
        const url = resolveCloudTrackUrl(tr, baseUrl);
        return url ? {
          id: String(tr.id || `tr-${i}`),
          title: String(tr.title || tr.file || `Track ${i + 1}`).slice(0, 48),
          artist: String(tr.artist || 'Chrono Flow').slice(0, 36),
          mood: String(tr.mood || 'lofi'),
          duration: Number(tr.duration) || 0,
          url,
        } : null;
      })
      .filter(Boolean);
  }

  focusAudio.cloudTracks = normalizeCloudTracks(DEFAULT_CLOUD_TRACKS, CLOUD_BASE_URL);

  function formatTrackDuration(sec) {
    const n = Number(sec);
    if (!Number.isFinite(n) || n <= 0) return '';
    const m = Math.floor(n / 60);
    const s = Math.floor(n % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  async function refreshCloudCacheStatus() {
    focusAudio.cachedUrls = new Set();
    if (typeof caches === 'undefined') return;
    try {
      const cache = await caches.open(CLOUD_AUDIO_CACHE);
      const keys = await cache.keys();
      keys.forEach((req) => focusAudio.cachedUrls.add(req.url));
    } catch {}
  }

  async function loadCloudPlaylist(force = false) {
    if (!force && (focusAudio.cloudStatus === 'loading' || focusAudio.cloudStatus === 'ready')) {
      renderCloudPlaylistUI();
      return;
    }
    focusAudio.cloudStatus = 'loading';
    renderCloudPlaylistUI();
    await refreshCloudCacheStatus();
    try {
      const res = await fetch(`${CLOUD_PLAYLIST_URL}?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const base = json?.baseUrl || CLOUD_BASE_URL;
      const parsed = normalizeCloudTracks(json?.tracks, base);
      if (parsed.length) {
        focusAudio.cloudTracks = parsed;
        try {
          localStorage.setItem('chrono_cloud_playlist_cache', JSON.stringify(parsed));
        } catch {}
      }
      focusAudio.cloudStatus = 'ready';
    } catch {
      // If playlist.json is not uploaded yet or user is offline, use cached or built-in verified R2 catalog!
      try {
        const saved = JSON.parse(localStorage.getItem('chrono_cloud_playlist_cache') || '[]');
        if (Array.isArray(saved) && saved.length) {
          focusAudio.cloudTracks = saved;
        } else {
          focusAudio.cloudTracks = normalizeCloudTracks(DEFAULT_CLOUD_TRACKS, CLOUD_BASE_URL);
        }
      } catch {
        focusAudio.cloudTracks = normalizeCloudTracks(DEFAULT_CLOUD_TRACKS, CLOUD_BASE_URL);
      }
      focusAudio.cloudStatus = focusAudio.cloudTracks.length ? 'ready' : 'empty';
    }
    renderCloudPlaylistUI();
  }

  async function toggleCacheCloudTrack(track) {
    if (!track?.url || typeof caches === 'undefined') {
      C()?.showToast?.('เครื่องนี้ยังไม่รองรับการเก็บไฟล์ออฟไลน์', 'amber');
      return;
    }
    try {
      const cache = await caches.open(CLOUD_AUDIO_CACHE);
      if (focusAudio.cachedUrls.has(track.url)) {
        await cache.delete(track.url);
        focusAudio.cachedUrls.delete(track.url);
        C()?.showToast?.(`ลบแคช "${track.title}" แล้ว`, 'cyan');
      } else {
        C()?.showToast?.(`กำลังโหลด "${track.title}" ไว้ฟังออฟไลน์...`, 'cyan');
        const res = await fetch(track.url);
        if (!res.ok) throw new Error('fetch failed');
        await cache.put(track.url, res.clone());
        focusAudio.cachedUrls.add(track.url);
        C()?.showToast?.(`เก็บ "${track.title}" ไว้ฟังออฟไลน์แล้ว ✓`, 'emerald');
      }
    } catch {
      C()?.showToast?.('ดาวน์โหลดเก็บออฟไลน์ไม่สำเร็จ ลองเช็กอินเทอร์เน็ตนะครับ', 'rose');
    }
    renderCloudPlaylistUI();
  }

  function renderCloudPlaylistUI() {
    const listEl = document.getElementById('focus-cloud-list');
    if (!listEl) return;
    const esc = C()?.escapeHtml || ((s) => String(s ?? ''));

    if (focusAudio.cloudStatus === 'loading' && !focusAudio.cloudTracks.length) {
      listEl.innerHTML = `<div class="v20-cloud-empty">กำลังดึงเพลย์ลิสต์จาก Cloudflare R2...</div>`;
      return;
    }
    if (!focusAudio.cloudTracks.length) {
      listEl.innerHTML = `<div class="v20-cloud-empty">ยังไม่มีเพลงบนคลาวด์ หรือออฟไลน์อยู่ — ใช้เสียงบรรยากาศออฟไลน์ด้านบนได้ทันที</div>`;
      return;
    }

    const playSvg = '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M8 5.14v14l11-7-11-7z"/></svg>';
    const pauseSvg = '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><rect x="6" y="5" width="4.5" height="14" rx="1"/><rect x="13.5" y="5" width="4.5" height="14" rx="1"/></svg>';
    const dlSvg = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
    const chkSvg = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

    listEl.innerHTML = focusAudio.cloudTracks
      .map((tr) => {
        const isActive = focusAudio.preset === 'cloud' && focusAudio.cloudTrackId === tr.id;
        const isCached = focusAudio.cachedUrls.has(tr.url);
        const dur = formatTrackDuration(tr.duration);
        return `
          <div class="v20-cloud-row ${isActive ? 'is-active' : ''}">
            <button type="button" class="v20-cloud-play" data-cloud-play="${esc(tr.id)}">
              <span class="v20-cloud-play-ico">${isActive && focusAudio.playing ? pauseSvg : playSvg}</span>
              <span class="min-w-0 flex-1">
                <div class="v20-cloud-title">${esc(tr.title)}</div>
                <div class="v20-cloud-meta">${esc(tr.artist)}${dur ? ` • ${dur}` : ''}${isCached ? ' • ออฟไลน์พร้อม' : ''}</div>
              </span>
            </button>
            <button type="button" class="v20-cloud-save ${isCached ? 'is-cached' : ''}" data-cloud-cache="${esc(tr.id)}">
              ${isCached ? `${chkSvg}<span>เก็บแล้ว</span>` : `${dlSvg}<span>เก็บไว้</span>`}
            </button>
          </div>
        `;
      })
      .join('');

    listEl.querySelectorAll('[data-cloud-play]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tr = focusAudio.cloudTracks.find((x) => x.id === btn.dataset.cloudPlay);
        if (!tr) return;
        const isSame = focusAudio.preset === 'cloud' && focusAudio.cloudTrackId === tr.id;
        if (isSame && focusAudio.playing) {
          stopFocusAudioNodes(false);
          return;
        }
        focusAudio.preset = 'cloud';
        focusAudio.cloudTrackId = tr.id;
        focusAudio.cloudTrackTitle = tr.title;
        saveFocusAudioPrefs();
        startFocusAudio(!v17State.timer.running);
      });
    });

    listEl.querySelectorAll('[data-cloud-cache]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tr = focusAudio.cloudTracks.find((x) => x.id === btn.dataset.cloudCache);
        if (tr) toggleCacheCloudTrack(tr);
      });
    });
  }

  function loadFocusExtras() {
    try {
      const raw = localStorage.getItem(FOCUS_AUDIO_STORAGE);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && typeof s === 'object') {
          if (FOCUS_SOUND_LABELS[s.preset]) focusAudio.preset = s.preset;
          if (Number.isFinite(Number(s.volume))) focusAudio.volume = Math.max(5, Math.min(100, Number(s.volume)));
          if (typeof s.autoSync === 'boolean') focusAudio.autoSync = s.autoSync;
          if (typeof s.customUrl === 'string') focusAudio.customUrl = s.customUrl;
          if (typeof s.customName === 'string') focusAudio.customName = s.customName;
          if (typeof s.cloudTrackId === 'string') focusAudio.cloudTrackId = s.cloudTrackId;
          if (typeof s.cloudTrackTitle === 'string') focusAudio.cloudTrackTitle = s.cloudTrackTitle;
        }
      }
    } catch {}
    try {
      focusIslandEnabled = localStorage.getItem(FOCUS_ISLAND_STORAGE) === '1';
    } catch {}
  }

  function saveFocusAudioPrefs() {
    try {
      localStorage.setItem(
        FOCUS_AUDIO_STORAGE,
        JSON.stringify({
          preset: focusAudio.preset,
          volume: focusAudio.volume,
          autoSync: focusAudio.autoSync,
          customUrl: focusAudio.customUrl,
          customName: focusAudio.customName,
          cloudTrackId: focusAudio.cloudTrackId,
          cloudTrackTitle: focusAudio.cloudTrackTitle,
        }),
      );
    } catch {}
  }

  function getChronoFocusPlugin() {
    return window.Capacitor?.Plugins?.ChronoFocus || null;
  }

  function triggerFocusFeedback(isStarting) {
    try {
      if (window.ChronoDevice?.feedback) window.ChronoDevice.feedback();
      else navigator.vibrate?.(isStarting ? 16 : 10);
    } catch {}

    const btn = document.getElementById('btn-focus-toggle');
    if (btn) {
      btn.classList.remove('is-pop');
      void btn.offsetWidth;
      btn.classList.add('is-pop');
      clearTimeout(btn._popTimer);
      btn._popTimer = setTimeout(() => btn.classList.remove('is-pop'), 360);
    }

    if (isStarting) {
      const ripple = document.getElementById('focus-timer-ripple');
      if (ripple) {
        ripple.classList.remove('is-burst');
        void ripple.offsetWidth;
        ripple.classList.add('is-burst');
        clearTimeout(ripple._burstTimer);
        ripple._burstTimer = setTimeout(() => ripple.classList.remove('is-burst'), 720);
      }
    }
  }

  function stopFocusAudioNodes(immediate = false) {
    if (focusAudio.chordTimer) {
      clearInterval(focusAudio.chordTimer);
      focusAudio.chordTimer = null;
    }
    if (focusAudio.masterGain && focusAudio.ctx) {
      try {
        const now = focusAudio.ctx.currentTime;
        focusAudio.masterGain.gain.cancelScheduledValues(now);
        if (immediate) {
          focusAudio.masterGain.gain.setValueAtTime(0.0001, now);
        } else {
          focusAudio.masterGain.gain.setValueAtTime(Math.max(0.0001, focusAudio.masterGain.gain.value), now);
          focusAudio.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
        }
      } catch {}
    }
    const oldNodes = focusAudio.nodes.slice();
    focusAudio.nodes = [];
    setTimeout(() => {
      oldNodes.forEach((n) => {
        try { n.stop?.(); } catch {}
        try { n.disconnect?.(); } catch {}
      });
    }, immediate ? 0 : 380);

    if (focusAudio.htmlAudio) {
      try { focusAudio.htmlAudio.pause(); } catch {}
    }
    focusAudio.playing = false;
    focusAudio.previewing = false;
    renderFocusAudioUI();
  }

  function createNoiseBuffer(ctx, mode = 'pink', seconds = 3) {
    const sampleRate = ctx.sampleRate;
    const len = sampleRate * seconds;
    const buffer = ctx.createBuffer(2, len, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const out = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, lastOut = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        if (mode === 'brown') {
          lastOut = (lastOut + 0.02 * white) / 1.02;
          out[i] = lastOut * 2.8;
        } else {
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
          b6 = white * 0.115926;
        }
      }
    }
    return buffer;
  }

  function startFocusAudio(isPreview = false) {
    if (focusAudio.preset === 'off') {
      stopFocusAudioNodes(true);
      return;
    }
    stopFocusAudioNodes(true);

    const vol = Math.max(0.05, Math.min(1, focusAudio.volume / 100));

    if (focusAudio.preset === 'cloud') {
      const tr = focusAudio.cloudTracks.find((x) => x.id === focusAudio.cloudTrackId) || focusAudio.cloudTracks[0];
      if (!tr || !tr.url) {
        loadCloudPlaylist(true);
        focusAudio.preset = 'lofi';
        C()?.showToast?.('ยังไม่พบเพลงคลาวด์ — สลับไปเสียง Lo-Fi ออฟไลน์ให้ก่อนนะครับ', 'cyan');
      } else {
        focusAudio.cloudTrackId = tr.id;
        focusAudio.cloudTrackTitle = tr.title;
        const playFromUrl = async () => {
          let srcUrl = tr.url;
          if (typeof caches !== 'undefined') {
            try {
              const cache = await caches.open(CLOUD_AUDIO_CACHE);
              const hit = await cache.match(tr.url);
              if (hit) {
                const blob = await hit.blob();
                if (focusAudio.objectUrl) {
                  try { URL.revokeObjectURL(focusAudio.objectUrl); } catch {}
                }
                focusAudio.objectUrl = URL.createObjectURL(blob);
                srcUrl = focusAudio.objectUrl;
              }
            } catch {}
          }
          if (!focusAudio.htmlAudio) {
            focusAudio.htmlAudio = new Audio();
            focusAudio.htmlAudio.loop = true;
            focusAudio.htmlAudio.playsInline = true;
          }
          focusAudio.htmlAudio.src = srcUrl;
          focusAudio.htmlAudio.volume = vol;
          try {
            await focusAudio.htmlAudio.play();
            focusAudio.playing = true;
            focusAudio.previewing = isPreview;
            renderFocusAudioUI();
            renderCloudPlaylistUI();
          } catch {
            C()?.showToast?.('เล่นเพลงคลาวด์ไม่ได้ — สลับไปเสียง Lo-Fi ออฟไลน์ให้แทน', 'amber');
            focusAudio.preset = 'lofi';
            startFocusAudio(isPreview);
          }
        };
        playFromUrl();
        return;
      }
    }

    if (focusAudio.preset === 'custom') {
      const src = focusAudio.objectUrl || focusAudio.customUrl;
      if (!src) {
        C()?.showToast?.('กรุณาวางลิงก์เสียง หรือเลือกไฟล์เพลงในเครื่องก่อนนะครับ', 'amber');
        renderFocusAudioUI();
        return;
      }
      if (!focusAudio.htmlAudio) {
        focusAudio.htmlAudio = new Audio();
        focusAudio.htmlAudio.loop = true;
        focusAudio.htmlAudio.playsInline = true;
      }
      if (focusAudio.htmlAudio.src !== src) {
        focusAudio.htmlAudio.src = src;
      }
      focusAudio.htmlAudio.volume = vol;
      focusAudio.htmlAudio
        .play()
        .then(() => {
          focusAudio.playing = true;
          focusAudio.previewing = isPreview;
          renderFocusAudioUI();
        })
        .catch(() => {
          C()?.showToast?.('ไม่สามารถเล่นไฟล์เสียงนี้ได้ ลองตรวจสอบลิงก์หรือเลือกไฟล์ใหม่', 'rose');
          focusAudio.playing = false;
          focusAudio.previewing = false;
          renderFocusAudioUI();
        });
      return;
    }

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!focusAudio.ctx) focusAudio.ctx = new AudioCtx();
      const ctx = focusAudio.ctx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(vol * 0.42, ctx.currentTime + 0.5);
      master.connect(ctx.destination);
      focusAudio.masterGain = master;

      const nodes = [];
      if (focusAudio.preset === 'rain') {
        const src = ctx.createBufferSource();
        src.buffer = createNoiseBuffer(ctx, 'pink', 3);
        src.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1150;
        bp.Q.value = 0.55;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 3400;
        src.connect(bp);
        bp.connect(lp);
        lp.connect(master);
        src.start();
        nodes.push(src, bp, lp);
      } else if (focusAudio.preset === 'brown') {
        const src = ctx.createBufferSource();
        src.buffer = createNoiseBuffer(ctx, 'brown', 4);
        src.loop = true;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 320;
        src.connect(lp);
        lp.connect(master);
        src.start();
        nodes.push(src, lp);
      } else if (focusAudio.preset === 'cafe') {
        const src = ctx.createBufferSource();
        src.buffer = createNoiseBuffer(ctx, 'brown', 4);
        src.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 520;
        bp.Q.value = 0.9;
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.22;
        lfoGain.gain.value = 120;
        lfo.connect(lfoGain);
        lfoGain.connect(bp.frequency);
        src.connect(bp);
        bp.connect(master);
        src.start();
        lfo.start();
        nodes.push(src, bp, lfo, lfoGain);
      } else if (focusAudio.preset === 'lofi') {
        // Warm offline procedural Lo-Fi Rhodes pad + subtle vinyl texture (0 KB!)
        const vinyl = ctx.createBufferSource();
        vinyl.buffer = createNoiseBuffer(ctx, 'pink', 3);
        vinyl.loop = true;
        const vFilter = ctx.createBiquadFilter();
        vFilter.type = 'highpass';
        vFilter.frequency.value = 1800;
        const vGain = ctx.createGain();
        vGain.gain.value = 0.06;
        vinyl.connect(vFilter);
        vFilter.connect(vGain);
        vGain.connect(master);
        vinyl.start();
        nodes.push(vinyl, vFilter, vGain);

        const chords = [
          [261.63, 329.63, 392.0, 493.88], // Cmaj7
          [220.0, 261.63, 329.63, 392.0],  // Am7
          [174.61, 220.0, 261.63, 329.63], // Fmaj7
          [196.0, 246.94, 293.66, 392.0],  // G6
        ];
        let step = 0;
        const playPad = () => {
          if (!focusAudio.playing || !focusAudio.ctx || !focusAudio.masterGain) return;
          const chord = chords[step % chords.length];
          step++;
          const now = ctx.currentTime;
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 920;
          lp.connect(master);
          chord.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = idx === 0 ? 'triangle' : 'sine';
            osc.frequency.value = freq;
            g.gain.setValueAtTime(0.0001, now);
            g.gain.linearRampToValueAtTime(0.09, now + 0.65);
            g.gain.exponentialRampToValueAtTime(0.0001, now + 3.95);
            osc.connect(g);
            g.connect(lp);
            osc.start(now);
            osc.stop(now + 4.05);
          });
        };
        focusAudio.playing = true;
        playPad();
        focusAudio.chordTimer = setInterval(playPad, 4000);
      }

      focusAudio.nodes = nodes;
      focusAudio.playing = true;
      focusAudio.previewing = isPreview;
      renderFocusAudioUI();
    } catch {
      focusAudio.playing = false;
      focusAudio.previewing = false;
      renderFocusAudioUI();
    }
  }

  function updateFocusAudioVolume() {
    const vol = Math.max(0.05, Math.min(1, focusAudio.volume / 100));
    if (focusAudio.htmlAudio) focusAudio.htmlAudio.volume = vol;
    if (focusAudio.masterGain && focusAudio.ctx) {
      try {
        focusAudio.masterGain.gain.setTargetAtTime(vol * 0.42, focusAudio.ctx.currentTime, 0.08);
      } catch {}
    }
  }

  function syncFocusAudioWithTimer() {
    if (!focusAudio.autoSync) return;
    const t = v17State.timer;
    if (t.running && focusAudio.preset !== 'off') {
      if (!focusAudio.playing) startFocusAudio(false);
    } else if (!focusAudio.previewing && focusAudio.playing) {
      stopFocusAudioNodes(false);
    }
  }

  function renderFocusAudioUI() {
    const box = document.getElementById('focus-audio-panel');
    const status = document.getElementById('focus-audio-status');
    const volEl = document.getElementById('focus-audio-volume');
    const volLbl = document.getElementById('focus-audio-vol-lbl');
    const syncChk = document.getElementById('focus-audio-autosync');
    const customWrap = document.getElementById('focus-custom-audio-wrap');
    const customUrlEl = document.getElementById('focus-custom-url');
    const customNameEl = document.getElementById('focus-custom-track-name');
    const previewBtn = document.getElementById('btn-focus-audio-preview');

    if (box) box.classList.toggle('is-playing', focusAudio.playing);
    if (status) {
      const lbl =
        focusAudio.preset === 'cloud' && focusAudio.cloudTrackTitle
          ? focusAudio.cloudTrackTitle
          : FOCUS_SOUND_LABELS[focusAudio.preset] || 'ปิดอยู่';
      status.textContent = focusAudio.playing ? `${lbl} • ${focusAudio.volume}%` : lbl;
    }
    if (volEl) volEl.value = String(focusAudio.volume);
    if (volLbl) volLbl.textContent = `${focusAudio.volume}%`;
    if (syncChk) syncChk.checked = Boolean(focusAudio.autoSync);
    if (customWrap) customWrap.classList.toggle('hidden', focusAudio.preset !== 'custom');
    if (customUrlEl && !customUrlEl.matches(':focus')) customUrlEl.value = focusAudio.customUrl || '';
    if (customNameEl) {
      customNameEl.textContent = focusAudio.customName || (focusAudio.customUrl ? 'ใช้ลิงก์เสียงออนไลน์' : 'ยังไม่ได้เลือกเพลง');
    }
    if (previewBtn) previewBtn.textContent = focusAudio.playing ? 'หยุดฟัง' : 'ทดลองฟัง';

    document.querySelectorAll('[data-focus-sound]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.focusSound === focusAudio.preset);
    });
    renderCloudPlaylistUI();
    window.ChronoFocus3D?.syncTimer?.({ musicOn: Boolean(focusAudio.playing) });
  }

  function syncNativeFocusService(force = false) {
    const plugin = getChronoFocusPlugin();
    if (!C()?.isNativeAndroid?.() || !plugin) return;
    const t = v17State.timer;
    const totalMs = getModeDurationMs(t.mode);
    const remMs = Math.max(0, t.running && t.endAt ? t.endAt - Date.now() : t.remainingMs);
    const isBreak = t.mode !== 'focus';
    const modeLabel = t.mode === 'focus' ? 'โหมดโฟกัส' : t.mode === 'short' ? 'พักสั้น' : 'พักยาว';
    const accentHex = window.ChronoV20?.getWidgetThemePayload?.()?.accent || (isBreak ? '#34d399' : '#22d3ee');

    const sig = `${t.running}|${t.mode}|${t.courseCode}|${t.endAt || Math.round(remMs / 1000)}|${focusIslandEnabled}|${accentHex}`;
    if (!force && sig === lastFocusNativeState) return;
    lastFocusNativeState = sig;

    if (t.running && t.endAt) {
      plugin.startFocusTimer?.({
        endAt: t.endAt,
        remainingMs: remMs,
        totalMs,
        running: true,
        isBreak,
        title: t.courseCode ? `${modeLabel} • ${t.courseCode}` : modeLabel,
        islandEnabled: focusIslandEnabled,
        accentColor: accentHex,
      }).catch(() => {});
    } else if (remMs > 0 && remMs < totalMs) {
      plugin.pauseFocusTimer?.({
        remainingMs: remMs,
        totalMs,
        isBreak,
        title: t.courseCode ? `${modeLabel} • ${t.courseCode}` : modeLabel,
        islandEnabled: focusIslandEnabled,
        accentColor: accentHex,
      }).catch(() => {});
    } else {
      plugin.stopFocusTimer?.().catch(() => {});
    }
  }

  function applyKeepScreenOn(enabled) {
    const plugin = C()?.getChronoWidgetPlugin?.();
    if (C()?.isNativeAndroid?.() && plugin && typeof plugin.setKeepScreenOn === 'function') {
      plugin.setKeepScreenOn({ enabled: Boolean(enabled) }).catch(() => {});
    }
  }

  function populateFocusCourseSelect() {
    const core = C();
    const sel = core?.$('#focus-course-select');
    if (!core || !sel) return;
    const courses = core.getUniqueCourses();
    const current = v17State.timer.courseCode || '';
    sel.innerHTML = `<option value="">อ่านหนังสือทั่วไป</option>` + courses
      .map((c) => `<option value="${core.escapeHtml(c.code)}" ${c.code === current ? 'selected' : ''}>${core.escapeHtml(c.code)} — ${core.escapeHtml(c.name)}</option>`)
      .join('');
  }

  function renderFocusTimerUI() {
    const core = C();
    if (!core) return;
    const t = v17State.timer;
    const card = core.$('#focus-timer-card');
    const display = core.$('#focus-timer-display');
    const sub = core.$('#focus-timer-sub');
    const ring = core.$('#focus-timer-ring');
    const playBtn = core.$('#btn-focus-toggle');
    const playIcon = core.$('#btn-focus-toggle-icon');
    const playLbl = core.$('#btn-focus-toggle-label');
    const keepChk = core.$('#focus-keep-screen-on');
    const islandChk = core.$('#focus-island-toggle');

    const totalMs = getModeDurationMs(t.mode);
    const remMs = Math.max(0, t.running && t.endAt ? t.endAt - Date.now() : t.remainingMs);
    const isPausedMid = !t.running && remMs < totalMs && remMs > 0;
    const totalSec = Math.ceil(remMs / 1000);
    const mm = Math.floor(totalSec / 60);
    const ss = totalSec % 60;

    if (display) display.textContent = `${core.pad2(mm)}:${core.pad2(ss)}`;
    if (sub) {
      const modeName = t.mode === 'focus' ? 'โฟกัส' : t.mode === 'short' ? 'พักสั้น' : 'พักยาว';
      const stateTag = t.running ? '● ' : isPausedMid ? '❚❚ พัก • ' : '';
      sub.textContent = `${stateTag}${modeName}${t.courseCode ? ` • ${t.courseCode}` : ''} • รอบ ${t.sessionsInCycle % 4 || (t.running ? 1 : 0)}/4`;
    }

    const isBreak = t.mode !== 'focus';
    if (card) {
      card.classList.toggle('is-running', Boolean(t.running));
      card.classList.toggle('is-paused', isPausedMid);
      card.classList.toggle('is-break', isBreak);
    }
    if (ring) {
      ring.setAttribute('stroke-dasharray', String(RING_CIRCUMFERENCE));
      const remainingRatio = totalMs > 0 ? Math.min(1, Math.max(0, remMs / totalMs)) : 1;
      ring.setAttribute('stroke-dashoffset', String(RING_CIRCUMFERENCE * (1 - remainingRatio)));
      ring.classList.toggle('is-break', isBreak);
      ring.classList.toggle('is-idle', !t.running && remMs >= totalMs);
    }

    if (playBtn) {
      playBtn.classList.toggle('is-break', isBreak);
      playBtn.classList.toggle('is-running', Boolean(t.running));
    }
    if (playIcon) {
      playIcon.innerHTML = t.running
        ? '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><rect x="6" y="5" width="4.5" height="14" rx="1.2"/><rect x="13.5" y="5" width="4.5" height="14" rx="1.2"/></svg>'
        : '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M8 5.14v14l11-7-11-7z"/></svg>';
    }
    if (playLbl) playLbl.textContent = t.running ? 'หยุดชั่วคราว' : (isPausedMid ? 'ทำต่อ' : 'เริ่มโฟกัส');
    if (keepChk) keepChk.checked = Boolean(t.keepScreenOn);
    if (islandChk) islandChk.checked = Boolean(focusIslandEnabled);

    core.$$('[data-focus-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.focusMode === t.mode);
    });
    core.$$('[data-focus-preset]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.focusPreset === t.preset);
    });

    // Focus stats
    const stats = core.appState.data.focusStats || { totalMinutes: 0, totalSessions: 0, byDate: {}, byCourse: {} };
    const todayKey = getTodayKey();
    const todayMin = Number(stats.byDate?.[todayKey] || 0);
    const todayEl = core.$('#focus-stat-today');
    const sessEl = core.$('#focus-stat-sessions');
    const totalEl = core.$('#focus-stat-total');
    if (todayEl) todayEl.textContent = `${todayMin} น.`;
    if (sessEl) sessEl.textContent = `${stats.totalSessions || 0}`;
    if (totalEl) totalEl.textContent = stats.totalMinutes >= 60 ? `${(stats.totalMinutes / 60).toFixed(1)} ชม.` : `${stats.totalMinutes || 0} น.`;

    window.ChronoFocus3D?.syncTimer?.({
      timeStr: `${core.pad2(mm)}:${core.pad2(ss)}`,
      running: Boolean(t.running),
      mode: t.mode,
      musicOn: Boolean(focusAudio.playing),
      subText: sub ? sub.textContent : '',
    });
  }

  function completeCurrentTimerSession(autoCompleted = true) {
    const core = C();
    const t = v17State.timer;
    t.running = false;
    t.endAt = null;
    applyKeepScreenOn(false);
    stopFocusAudioNodes(false);

    if (t.mode === 'focus' && autoCompleted) {
      if (!core.appState.data.focusStats || typeof core.appState.data.focusStats !== 'object') {
        core.appState.data.focusStats = { totalMinutes: 0, totalSessions: 0, byDate: {}, byCourse: {} };
      }
      const stats = core.appState.data.focusStats;
      const mins = Math.max(1, Number(t.focusMin) || 25);
      const todayKey = getTodayKey();
      stats.totalMinutes = (Number(stats.totalMinutes) || 0) + mins;
      stats.totalSessions = (Number(stats.totalSessions) || 0) + 1;
      stats.byDate[todayKey] = (Number(stats.byDate[todayKey]) || 0) + mins;
      if (t.courseCode) {
        stats.byCourse[t.courseCode] = (Number(stats.byCourse[t.courseCode]) || 0) + mins;
      }
      t.sessionsInCycle++;
      core.saveState(true);
      playChime();
      core.showToast(`โฟกัสครบ ${mins} นาทีแล้ว! พักสายตาสักครู่ 🎉`, 'emerald');
      t.mode = t.sessionsInCycle % 4 === 0 ? 'long' : 'short';
    } else {
      playChime();
      if (autoCompleted) core.showToast('หมดเวลาพักแล้ว กลับมารับรอบโฟกัสถัดไปกันครับ 💪', 'cyan');
      t.mode = 'focus';
    }

    t.remainingMs = getModeDurationMs(t.mode);
    persistTimerState();
    renderFocusTimerUI();
    syncNativeFocusService(true);
  }

  function toggleFocusTimer() {
    const t = v17State.timer;
    const willStart = !t.running;
    if (t.running) {
      t.remainingMs = Math.max(1000, t.endAt - Date.now());
      t.endAt = null;
      t.running = false;
      applyKeepScreenOn(false);
    } else {
      t.endAt = Date.now() + Math.max(1000, t.remainingMs);
      t.running = true;
      if (t.keepScreenOn) applyKeepScreenOn(true);
    }
    triggerFocusFeedback(willStart);
    persistTimerState();
    renderFocusTimerUI();
    syncFocusAudioWithTimer();
    syncNativeFocusService(true);
  }

  function resetFocusTimer() {
    const t = v17State.timer;
    t.running = false;
    t.endAt = null;
    t.remainingMs = getModeDurationMs(t.mode);
    applyKeepScreenOn(false);
    if (!focusAudio.previewing && focusAudio.playing) stopFocusAudioNodes(false);
    persistTimerState();
    renderFocusTimerUI();
    syncNativeFocusService(true);
  }

  function setFocusMode(mode) {
    if (!['focus', 'short', 'long'].includes(mode)) return;
    v17State.timer.mode = mode;
    resetFocusTimer();
  }

  function setFocusPreset(presetKey) {
    const p = TIMER_PRESETS[presetKey];
    if (!p) return;
    v17State.timer.preset = presetKey;
    v17State.timer.focusMin = p.focus;
    v17State.timer.shortMin = p.short;
    v17State.timer.longMin = p.long;
    resetFocusTimer();
  }

  /* ==========================================================================
   * 3. AI SCHEDULE ASSISTANT (OFFLINE PARSER + BYOK GEMINI VISION + PLANNER)
   * ========================================================================== */
  const DAY_PATTERNS = [
    { day: 1, re: /(วันจันทร์|จันทร์|mon(?:day)?|(?<![a-zก-๙])จ\.?(?![a-zก-๙]))/gi },
    { day: 2, re: /(วันอังคาร|อังคาร|tue(?:s(?:day)?)?|(?<![a-zก-๙])อ\.?(?![a-zก-๙]))/gi },
    { day: 3, re: /(วันพุธ|พุธ|wed(?:nesday)?|(?<![a-zก-๙])พ\.?(?!ฤ)(?![a-zก-๙]))/gi },
    { day: 4, re: /(วันพฤหัสบดี|พฤหัสบดี|พฤหัส|thu(?:r(?:s(?:day)?)?)?|(?<![a-zก-๙])พฤ\.?(?![a-zก-๙]))/gi },
    { day: 5, re: /(วันศุกร์|ศุกร์|fri(?:day)?|(?<![a-zก-๙])ศ\.?(?![a-zก-๙]))/gi },
    { day: 6, re: /(วันเสาร์|เสาร์|sat(?:urday)?|(?<![a-zก-๙])ส\.?(?![a-zก-๙]))/gi },
    { day: 0, re: /(วันอาทิตย์|อาทิตย์|sun(?:day)?|(?<![a-zก-๙])อา\.?(?![a-zก-๙]))/gi },
  ];

  function padTime(h, m) {
    const hh = Math.min(23, Math.max(0, parseInt(h, 10) || 0));
    const mm = Math.min(59, Math.max(0, parseInt(m, 10) || 0));
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  function pickPaletteColor(index) {
    const palette = C()?.SUBJECT_COLORS || ['#06b6d4', '#8b5cf6', '#10b981', '#f59e0b', '#f43f5e', '#3b82f6'];
    const entry = palette[index % palette.length];
    return typeof entry === 'string' ? entry : (entry?.hex || '#06b6d4');
  }

  function normalizeParsedClass(item, colorIdx = 0) {
    const core = C();
    const day = Number(item.day);
    const validDay = Number.isInteger(day) && day >= 0 && day <= 6 ? day : 1;
    const startTime = core.normalizeTimeHHMM(item.startTime || '09:00') || '09:00';
    let endTime = core.normalizeTimeHHMM(item.endTime || '10:30') || '10:30';
    if (core.timeToMinutes(endTime) <= core.timeToMinutes(startTime)) {
      const m = Math.min(23 * 60 + 55, core.timeToMinutes(startTime) + 90);
      endTime = `${core.pad2(Math.floor(m / 60))}:${core.pad2(m % 60)}`;
    }
    const rawColor = typeof item.color === 'string' ? item.color : item.color?.hex;
    const color = /^#[0-9a-fA-F]{6}$/.test(rawColor || '') ? rawColor : pickPaletteColor(colorIdx);
    return {
      selected: true,
      day: validDay,
      code: String(item.code || '').trim().toUpperCase().slice(0, 20),
      name: String(item.name || item.code || 'รายวิชา').trim().slice(0, 80),
      startTime,
      endTime,
      room: String(item.room || '').trim().slice(0, 48),
      instructor: String(item.instructor || '').trim().slice(0, 60),
      color,
    };
  }

  function parseScheduleTextOffline(rawText) {
    const lines = String(rawText || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const results = [];
    const colorMap = new Map();

    // First check if user pasted JSON directly!
    const jsonExtracted = tryParseJsonSchedule(rawText);
    if (jsonExtracted && jsonExtracted.length > 0) {
      return jsonExtracted;
    }

    lines.forEach((origLine) => {
      let line = origLine.replace(/\t+/g, ' ').replace(/\|/g, ' ').trim();

      // Match time range: 09:30-11:00, 9.30 - 11.00, 14:30–16:00
      const timeMatch = line.match(/(\d{1,2})\s*[:.]\s*(\d{2})\s*[-–—~ถึงto]+\s*(\d{1,2})\s*[:.]\s*(\d{2})/i);
      if (!timeMatch) return;

      const startTime = padTime(timeMatch[1], timeMatch[2]);
      const endTime = padTime(timeMatch[3], timeMatch[4]);
      line = line.replace(timeMatch[0], ' ');

      // Match days
      const daysFound = [];
      DAY_PATTERNS.forEach(({ day, re }) => {
        if (re.test(line)) {
          if (!daysFound.includes(day)) daysFound.push(day);
          line = line.replace(re, ' ');
        }
      });
      if (daysFound.length === 0) daysFound.push(1); // default Monday if omitted

      // Match room (e.g., ห้องประชุม 50 ปี, ห้อง 402, PSB1309, CB1220, SC-201)
      let room = '';
      const thaiRoom = line.match(/(ห้อง[^\s,;]*\s*\d*\s*ปี?|ห้อง\s*[A-Za-z0-9ก-๙\-/.]+)/i);
      if (thaiRoom) {
        room = thaiRoom[0].trim();
        line = line.replace(thaiRoom[0], ' ');
      } else {
        const bldgMatch = line.match(/\b([A-Z]{2,5}\s*-?\s*\d{3,4}[A-Z]?)\b/);
        if (bldgMatch) {
          room = bldgMatch[1].replace(/\s+/g, '');
          line = line.replace(bldgMatch[0], ' ');
        }
      }

      // Match course code (e.g., 140107, CS301, 211-100)
      let code = '';
      const codeMatch = line.match(/\b([A-Z]{2,4}\s?-?\d{3}|\d{6})\b/i);
      if (codeMatch) {
        code = codeMatch[1].replace(/\s+/g, '').toUpperCase();
        line = line.replace(codeMatch[0], ' ');
      }

      // Cleanup separators -> course name
      const name = line
        .replace(/[,/•·;()]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim() || code || 'รายวิชา';

      const colorKey = code || name;
      if (!colorMap.has(colorKey)) {
        colorMap.set(colorKey, pickPaletteColor(colorMap.size));
      }
      const color = colorMap.get(colorKey);

      daysFound.forEach((d) => {
        results.push(normalizeParsedClass({ day: d, code, name, startTime, endTime, room, color }));
      });
    });

    return results;
  }

  function tryParseJsonSchedule(rawText) {
    const cleaned = String(rawText || '').trim();
    const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fence ? fence[1].trim() : cleaned;
    if (!candidate.startsWith('[') && !candidate.startsWith('{')) return null;

    try {
      const parsed = JSON.parse(candidate);
      const arr = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.classes)
          ? parsed.classes
          : [];
      if (!arr.length) return null;

      const colorMap = new Map();
      return arr
        .filter((it) => it && typeof it === 'object' && (it.name || it.code))
        .map((it) => {
          const k = String(it.code || it.name).toUpperCase();
          if (!colorMap.has(k)) colorMap.set(k, pickPaletteColor(colorMap.size));
          return normalizeParsedClass({ ...it, color: it.color || colorMap.get(k) });
        });
    } catch {
      return null;
    }
  }

  function hasConflictWithSchedule(item, existingClasses) {
    const core = C();
    const s1 = core.timeToMinutes(item.startTime);
    const e1 = core.timeToMinutes(item.endTime);
    return (existingClasses || []).find((c) => {
      if (Number(c.day) !== Number(item.day)) return false;
      const s2 = core.timeToMinutes(c.startTime);
      const e2 = core.timeToMinutes(c.endTime);
      return s1 < e2 && e1 > s2;
    });
  }

  function renderAiPreview() {
    const core = C();
    const wrap = core?.$('#ai-preview-wrap');
    const listEl = core?.$('#ai-preview-list');
    const countEl = core?.$('#ai-preview-count');
    if (!core || !wrap || !listEl) return;

    const items = v17State.aiParsedItems || [];
    wrap.classList.toggle('hidden', items.length === 0);
    if (items.length === 0) return;

    const existing = core.appState.data.classes || [];
    const selectedCount = items.filter((i) => i.selected).length;
    if (countEl) countEl.textContent = `พบ ${items.length} คาบ (เลือก ${selectedCount})`;

    listEl.innerHTML = items
      .map((item, idx) => {
        const dayInfo = core.getDayInfo(item.day);
        const conflict = hasConflictWithSchedule(item, existing);
        return `
          <label class="v17-preview-item ${conflict ? 'has-conflict' : ''} cursor-pointer">
            <input type="checkbox" data-ai-check="${idx}" ${item.selected ? 'checked' : ''} class="w-4 h-4 accent-cyan-400 mt-1 shrink-0" />
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="w-2 h-2 rounded-full shrink-0" style="background:${core.escapeHtml(item.color)}"></span>
                <span class="text-[11px] font-mono-num px-1.5 py-0.5 rounded bg-white/10 text-zinc-200">${dayInfo.short} ${core.escapeHtml(item.startTime)}-${core.escapeHtml(item.endTime)}</span>
                ${item.code ? `<span class="text-[10.5px] font-mono-num accent-text">${core.escapeHtml(item.code)}</span>` : ''}
              </div>
              <div class="text-xs font-semibold text-zinc-100 mt-1 truncate">${core.escapeHtml(item.name)}</div>
              ${item.room ? `<div class="text-[10.5px] text-zinc-400">ห้อง ${core.escapeHtml(item.room)}</div>` : ''}
              ${conflict ? `<div class="text-[10.5px] text-amber-300 mt-0.5">⚠️ ชนกับ ${core.escapeHtml(conflict.code || conflict.name)} (${conflict.startTime}-${conflict.endTime})</div>` : ''}
            </div>
          </label>
        `;
      })
      .join('');
  }

  function importAiPreviewItems(replaceAll = false) {
    const core = C();
    const chosen = (v17State.aiParsedItems || []).filter((i) => i.selected);
    if (!core || chosen.length === 0) {
      core?.showToast('กรุณาเลือกอย่างน้อย 1 คาบเพื่อนำเข้า', 'amber');
      return;
    }

    const doImport = () => {
      if (replaceAll) core.appState.data.classes = [];
      chosen.forEach((it) => {
        core.appState.data.classes.push({
          id: core.uid('cls'),
          day: it.day,
          code: it.code,
          name: it.name,
          startTime: it.startTime,
          endTime: it.endTime,
          room: it.room,
          instructor: it.instructor || '',
          color: it.color,
          isMock: false,
        });
      });
      core.saveState(true);
      core.renderAll(true);
      v17State.aiParsedItems = [];
      renderAiPreview();
      core.closeModal('modal-ai-schedule');
      core.switchTab('schedule');
      core.showToast(`เพิ่มเข้าตารางเรียนแล้ว ${chosen.length} คาบ ✓`, 'emerald');
    };

    if (replaceAll) {
      core.showConfirm({
        title: 'แทนที่ตารางเรียนเทอมนี้?',
        message: `ตารางเดิมจะถูกแทนที่ด้วย ${chosen.length} คาบที่เลือกไว้`,
        confirmText: 'แทนที่เลย',
        confirmTone: 'amber',
        onConfirm: doImport,
      });
    } else {
      doImport();
    }
  }

  function setAiTab(tab) {
    const core = C();
    if (!core) return;
    v17State.aiTab = ['text', 'photo', 'planner'].includes(tab) ? tab : 'text';
    core.$$('[data-ai-tab]').forEach((b) => b.classList.toggle('active', b.dataset.aiTab === v17State.aiTab));
    core.$('#ai-panel-text')?.classList.toggle('hidden', v17State.aiTab !== 'text');
    core.$('#ai-panel-photo')?.classList.toggle('hidden', v17State.aiTab !== 'photo');
    core.$('#ai-panel-planner')?.classList.toggle('hidden', v17State.aiTab !== 'planner');
    if (v17State.aiTab === 'planner') renderSmartStudyPlanner();
  }

  function buildAiExternalPrompt() {
    return `ช่วยแปลงตารางเรียนจากรูปหรือข้อความนี้เป็น JSON Array เท่านั้น (ไม่ต้องอธิบายเพิ่ม) ตามรูปแบบ:
[
  {
    "day": 1,
    "code": "140107",
    "name": "Anti-corruption",
    "startTime": "09:30",
    "endTime": "11:00",
    "room": "PSB1309",
    "instructor": ""
  }
]
โดย day ใช้ตัวเลข: 1=จันทร์, 2=อังคาร, 3=พุธ, 4=พฤหัสบดี, 5=ศุกร์, 6=เสาร์, 0=อาทิตย์ และเวลาใช้รูปแบบ 24 ชั่วโมง HH:mm ถ้าวิชาเดียวเรียนหลายวัน ให้แยกเป็นคนละ object ตามวันครับ`;
  }

  async function copyAiPrompt() {
    const core = C();
    const text = buildAiExternalPrompt();
    try {
      await navigator.clipboard.writeText(text);
      core?.showToast('คัดลอก Prompt แล้ว! นำไปส่งพร้อมรูปใน Gemini/ChatGPT ได้เลย', 'emerald');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      core?.showToast('คัดลอก Prompt แล้ว!', 'emerald');
    }
  }

  async function handleAiPhotoSelected(file) {
    const core = C();
    if (!file || !core) return;
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      // Resize to max 1400px JPEG for faster, reliable API calls
      const resized = await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1400;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          canvas.getContext('2d').drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        };
        img.onerror = () => resolve(dataUrl);
        img.src = dataUrl;
      });

      v17State.aiPhotoDataUrl = resized;
      const preview = core.$('#ai-photo-preview');
      if (preview) {
        preview.src = resized;
        preview.classList.remove('hidden');
      }
      core.showToast('โหลดรูปตารางเรียนแล้ว — กด "ให้ AI แกะตาราง" ได้เลย', 'cyan');
    } catch {
      core.showToast('เปิดไฟล์รูปไม่สำเร็จ', 'rose');
    }
  }

  async function runGeminiPhotoParse() {
    const core = C();
    if (!core) return;
    const keyInput = core.$('#ai-gemini-key');
    const apiKey = (keyInput?.value || localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim();
    if (!v17State.aiPhotoDataUrl) {
      core.showToast('กรุณาเลือกรูปตารางเรียนก่อนครับ', 'amber');
      return;
    }
    if (!apiKey) {
      core.showToast('ใส่ Gemini API Key ของคุณก่อน หรือกด "คัดลอก Prompt" เพื่อใช้ฟรีผ่านแอป Gemini/ChatGPT ได้เลยครับ', 'amber');
      return;
    }

    try {
      localStorage.setItem(GEMINI_KEY_STORAGE, apiKey);
    } catch {}

    const btn = core.$('#btn-ai-run-photo');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'AI กำลังอ่านตาราง...';
    }

    try {
      const base64 = v17State.aiPhotoDataUrl.split(',')[1];
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: buildAiExternalPrompt() },
                { inline_data: { mime_type: 'image/jpeg', data: base64 } },
              ],
            },
          ],
          generationConfig: { response_mime_type: 'application/json' },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || `HTTP ${res.status}`);
      }
      const txt = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const parsed = tryParseJsonSchedule(txt);
      if (!parsed || parsed.length === 0) {
        throw new Error('AI ไม่พบคาบเรียนในภาพ ลองใช้ภาพที่คมชัดขึ้น');
      }
      v17State.aiParsedItems = parsed;
      renderAiPreview();
      core.showToast(`AI แกะได้ ${parsed.length} คาบ! ตรวจสอบแล้วกดนำเข้าได้เลย`, 'emerald');
    } catch (err) {
      console.warn('[Chrono v1.7] Gemini parse error:', err);
      core.showToast(`แกะรูปไม่สำเร็จ: ${err.message || 'ตรวจสอบ API Key'}`, 'rose');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = '✨ ให้ AI แกะตารางจากรูป';
      }
    }
  }

  function renderSmartStudyPlanner() {
    const core = C();
    const el = core?.$('#ai-planner-list');
    if (!core || !el) return;

    const now = new Date();
    const exams = (core.appState.data.exams || [])
      .map((ex) => ({ ex, cd: formatCountdownParts(ex.dateTime, now) }))
      .filter((x) => x.cd.status !== 'past')
      .sort((a, b) => a.cd.ms - b.cd.ms)
      .slice(0, 4);

    if (exams.length === 0) {
      el.innerHTML = `<div class="text-center py-4 text-xs text-zinc-400">เพิ่มวันสอบในแท็บ <strong class="text-amber-300">สอบ/โฟกัส</strong> ก่อน แล้วระบบจะจัดช่วงเวลาอ่านหนังสือตามช่องว่างของตารางเรียนให้อัตโนมัติครับ</div>`;
      return;
    }

    // Find free slots in upcoming 7 days (evening/afternoon windows that don't overlap classes)
    const classes = core.appState.data.classes || [];
    const candidateSlots = [
      { start: '16:30', end: '17:30' },
      { start: '18:30', end: '19:30' },
      { start: '20:00', end: '21:00' },
      { start: '10:00', end: '11:00' },
      { start: '13:30', end: '14:30' },
    ];

    const plan = [];
    for (let i = 0; i < Math.min(exams.length, 4); i++) {
      const targetDayOffset = i + 1;
      const d = new Date(now.getTime() + targetDayOffset * 86400000);
      const dayOfWeek = d.getDay();
      const dayClasses = classes.filter((c) => Number(c.day) === dayOfWeek);
      const freeSlot = candidateSlots.find((sl) => {
        const s1 = core.timeToMinutes(sl.start);
        const e1 = core.timeToMinutes(sl.end);
        return !dayClasses.some((c) => s1 < core.timeToMinutes(c.endTime) && e1 > core.timeToMinutes(c.startTime));
      }) || candidateSlots[2];

      const dtStr = `${d.getFullYear()}-${core.pad2(d.getMonth() + 1)}-${core.pad2(d.getDate())}T${freeSlot.start}`;
      plan.push({
        exam: exams[i].ex,
        cd: exams[i].cd,
        dayName: core.getDayInfo(dayOfWeek).name,
        slot: freeSlot,
        dateTime: dtStr,
      });
    }

    el.innerHTML = plan
      .map((p, idx) => `
        <div class="v17-preview-item justify-between items-center">
          <div class="min-w-0 flex-1">
            <div class="text-[11px] font-mono-num text-cyan-300">${core.escapeHtml(p.dayName)} • ${p.slot.start}-${p.slot.end}</div>
            <div class="text-xs font-semibold text-zinc-100 truncate mt-0.5">ทบทวน ${core.escapeHtml(p.exam.courseCode ? `${p.exam.courseCode} ` : '')}${core.escapeHtml(p.exam.title)}</div>
            <div class="text-[10.5px] text-zinc-400">สอบใน ${core.escapeHtml(p.cd.label)}</div>
          </div>
          <button type="button" data-plan-add="${idx}" data-plan-title="${core.escapeHtml(`ทบทวนสอบ: ${p.exam.title}`)}" data-plan-course="${core.escapeHtml(p.exam.courseCode || '')}" data-plan-dt="${core.escapeHtml(p.dateTime)}" class="v17-chip-btn shrink-0">+ ใส่งาน</button>
        </div>
      `)
      .join('');
  }

  function openAiScheduleModal(defaultTab = 'text') {
    const core = C();
    if (!core) return;
    const savedKey = localStorage.getItem(GEMINI_KEY_STORAGE) || '';
    const keyInput = core.$('#ai-gemini-key');
    if (keyInput && !keyInput.value && savedKey) keyInput.value = savedKey;
    setAiTab(defaultTab);
    renderAiPreview();
    core.openModal('modal-ai-schedule');
    core.refreshIcons();
  }

  /* ==========================================================================
   * 4. QR CODE & SHARE SCHEDULE (OFFLINE QR + MERGE IMPORTER)
   * ========================================================================== */
  function utf8ToBase64Url(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64UrlToUtf8(b64url) {
    let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function buildCompactGroupedSchedule() {
    const core = C();
    const active = getActiveSemester();
    const classes = core.appState.data.classes || [];
    const groups = new Map();
    classes.forEach((c) => {
      const key = `${c.code || ''}|${c.name || ''}|${c.startTime || ''}|${c.endTime || ''}|${c.room || ''}`;
      if (!groups.has(key)) {
        groups.set(key, {
          d: [],
          c: String(c.code || ''),
          n: String(c.name || ''),
          s: String(c.startTime || '').replace(':', ''),
          e: String(c.endTime || '').replace(':', ''),
          r: String(c.room || ''),
        });
      }
      const dNum = Number(c.day);
      const g = groups.get(key);
      if (!g.d.includes(dNum)) g.d.push(dNum);
    });
    return {
      v: 2,
      t: active?.name || defaultTermName(),
      g: Array.from(groups.values()).map((x) => [x.d.join(''), x.c, x.n, x.s, x.e, x.r]),
    };
  }

  function expandGroupedSchedule(json) {
    const expanded = [];
    const colorMap = new Map();
    (json.g || []).forEach((arr) => {
      const dayDigits = String(arr[0] || '').split('').map((ch) => parseInt(ch, 10)).filter((n) => !Number.isNaN(n) && n >= 0 && n <= 6);
      const code = String(arr[1] || '');
      const name = String(arr[2] || '');
      const fmtT = (t) => {
        const s = String(t || '').replace(/\D/g, '').padStart(4, '0');
        return `${s.slice(0, 2)}:${s.slice(2, 4)}`;
      };
      const startTime = fmtT(arr[3]);
      const endTime = fmtT(arr[4]);
      const room = String(arr[5] || '');
      const colorKey = code || name;
      if (!colorMap.has(colorKey)) colorMap.set(colorKey, pickPaletteColor(colorMap.size));
      const color = colorMap.get(colorKey);
      dayDigits.forEach((day) => {
        expanded.push(normalizeParsedClass({ day, code, name, startTime, endTime, room, color }));
      });
    });
    return { termName: json.t || '', classes: expanded };
  }

  function bytesToBase64Url(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64UrlToBytes(b64url) {
    let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function buildShareCode() {
    const grouped = buildCompactGroupedSchedule();
    return `CHRONO1:${utf8ToBase64Url(JSON.stringify(grouped))}`;
  }

  async function buildBestShareCodeAsync() {
    const groupedStr = JSON.stringify(buildCompactGroupedSchedule());
    const plain = `CHRONO1:${utf8ToBase64Url(groupedStr)}`;
    if (typeof CompressionStream === 'function') {
      try {
        const cs = new CompressionStream('deflate-raw');
        const writer = cs.writable.getWriter();
        writer.write(new TextEncoder().encode(groupedStr));
        writer.close();
        const buf = await new Response(cs.readable).arrayBuffer();
        const compressed = `CHRONO2:${bytesToBase64Url(new Uint8Array(buf))}`;
        return compressed.length < plain.length ? compressed : plain;
      } catch {
        return plain;
      }
    }
    return plain;
  }

  function parseShareCode(raw) {
    const text = String(raw || '').trim();
    if (!text) return null;

    if (text.startsWith('CHRONO1:')) {
      try {
        const json = JSON.parse(base64UrlToUtf8(text.slice(8).trim()));
        if (Array.isArray(json.g)) {
          return expandGroupedSchedule(json);
        }
        if (!Array.isArray(json.c)) return null;
        return {
          termName: json.t || '',
          classes: json.c.map((arr, i) => normalizeParsedClass({
            day: arr[0],
            code: arr[1],
            name: arr[2],
            startTime: arr[3],
            endTime: arr[4],
            room: arr[5],
            color: arr[6] || pickPaletteColor(i),
          }, i)),
        };
      } catch {
        return null;
      }
    }

    // Fallback: raw Chrono JSON backup / schedule export
    try {
      const json = JSON.parse(text);
      if (Array.isArray(json.g)) {
        return expandGroupedSchedule(json);
      }
      if (Array.isArray(json.classes)) {
        return {
          termName: json.termName || '',
          classes: json.classes.map((c, i) => normalizeParsedClass(c, i)),
        };
      }
    } catch {}
    return null;
  }

  async function parseShareCodeAsync(raw) {
    const text = String(raw || '').trim();
    if (text.startsWith('CHRONO2:') && typeof DecompressionStream === 'function') {
      try {
        const bytes = base64UrlToBytes(text.slice(8).trim());
        const ds = new DecompressionStream('deflate-raw');
        const writer = ds.writable.getWriter();
        writer.write(bytes);
        writer.close();
        const plain = await new Response(ds.readable).text();
        const json = JSON.parse(plain);
        if (Array.isArray(json.g)) return expandGroupedSchedule(json);
      } catch {
        return null;
      }
    }
    return parseShareCode(text);
  }

  async function renderQRCode() {
    const core = C();
    const frame = core?.$('#share-qr-frame');
    const meta = core?.$('#share-qr-meta');
    if (!core || !frame) return;

    const classes = core.appState.data.classes || [];
    const active = getActiveSemester();

    if (classes.length === 0) {
      v17State.shareCodeCurrent = '';
      frame.innerHTML = `<div style="color:#52525b;font-size:12px;text-align:center;padding:12px;">ยังไม่มีวิชาในตารางเทอมนี้</div>`;
      if (meta) meta.textContent = 'เพิ่มรายวิชาก่อนสร้าง QR Code';
      return;
    }

    const codeStr = await buildBestShareCodeAsync();
    v17State.shareCodeCurrent = codeStr;

    if (typeof window.qrcode !== 'function') {
      frame.innerHTML = `<div style="color:#ef4444;font-size:12px;text-align:center;">ไม่พบโมดูล QR Code</div>`;
      return;
    }

    const tryMake = (level) => {
      window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs['UTF-8'];
      const qr = window.qrcode(0, level);
      qr.addData(codeStr);
      qr.make();
      return qr;
    };

    try {
      let qr;
      try {
        qr = tryMake('M');
      } catch {
        qr = tryMake('L');
      }
      const count = qr.getModuleCount();
      const size = 440;
      const margin = 4;
      const cell = size / (count + margin * 2);

      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#09090B';
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (qr.isDark(r, c)) {
            ctx.fillRect(Math.floor((c + margin) * cell), Math.floor((r + margin) * cell), Math.ceil(cell), Math.ceil(cell));
          }
        }
      }
      frame.innerHTML = '';
      frame.appendChild(canvas);
      if (meta) meta.textContent = `เทอม ${active?.name || ''} • ${classes.length} คาบ (${codeStr.length} chars) • ไม่มีข้อมูลส่วนตัว`;
    } catch (err) {
      console.warn('[Chrono v1.7] QR too large, fallback to share code:', err);
      frame.innerHTML = `<div style="color:#52525b;font-size:11.5px;text-align:center;padding:12px;">ตารางมีข้อมูลจำนวนมาก กรุณากด "คัดลอกโค้ดแชร์" ด้านล่างแทนครับ</div>`;
      if (meta) meta.textContent = `${classes.length} คาบ • ใช้โค้ดแชร์แทน`;
    }
  }

  async function exportShareQRPng() {
    const core = C();
    const qrCanvas = core?.$('#share-qr-frame canvas');
    if (!core || !qrCanvas) {
      core?.showToast('ยังไม่มี QR Code ให้บันทึก', 'amber');
      return;
    }
    const active = getActiveSemester();
    const classes = core.appState.data.classes || [];

    const W = 720;
    const H = 880;
    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');

    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(36, 36, W - 72, H - 72);
    ctx.strokeStyle = 'rgba(34,211,238,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, W - 72, H - 72);

    ctx.fillStyle = '#22d3ee';
    ctx.font = '700 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CHRONO • SHARE SCHEDULE', W / 2, 112);

    ctx.fillStyle = '#f4f4f5';
    ctx.font = '700 34px sans-serif';
    ctx.fillText(`ตารางเรียน เทอม ${active?.name || ''}`, W / 2, 162);

    ctx.fillStyle = '#a1a1aa';
    ctx.font = '500 20px sans-serif';
    ctx.fillText(`${classes.length} คาบเรียน • สแกน/อัปโหลดในเมนูแชร์ของ Chrono`, W / 2, 202);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(110, 240, 500, 500);
    ctx.drawImage(qrCanvas, 130, 260, 460, 460);

    ctx.fillStyle = '#71717a';
    ctx.font = '500 18px monospace';
    ctx.fillText('xinnokxd.github.io/chrono', W / 2, 796);

    const dataUrl = out.toDataURL('image/png');
    const filename = `chrono-qr-${(active?.name || 'term').replace(/[^\wก-๙-]+/g, '-')}.png`;

    if (core.isNativeAndroid()) {
      const media = window.Capacitor?.Plugins?.ChronoMedia;
      if (media && typeof media.saveImageToGallery === 'function') {
        try {
          const saved = await media.saveImageToGallery({
            base64: dataUrl.split(',')[1],
            filename,
            album: 'Chrono',
          });
          core.showToast(`บันทึกรูป QR ลงคลังรูปภาพแล้ว (${saved?.displayPath || 'Pictures/Chrono'})`, 'emerald');
          return;
        } catch (err) {
          console.warn('[Chrono] Native QR gallery save failed:', err);
          core.showToast('บันทึกรูป QR ไม่สำเร็จ กรุณาลองอีกครั้ง', 'rose');
          return;
        }
      }
    }

    if (window.ChronoPWA?.shareOrDownloadPng) {
      const outcome = await window.ChronoPWA.shareOrDownloadPng(dataUrl, filename, 'QR ตารางเรียน Chrono');
      if (outcome === 'shared') core.showToast('เลือก “บันทึกรูปภาพ” เพื่อเก็บ QR ลงเครื่องได้เลย', 'emerald');
      else if (outcome === 'downloaded') core.showToast('บันทึกรูป QR ตารางเรียนแล้ว ✓', 'emerald');
      return;
    }

    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    core.showToast('บันทึกรูป QR ตารางเรียนแล้ว ✓', 'emerald');
  }

  async function copyShareCode() {
    const core = C();
    const code = v17State.shareCodeCurrent || buildShareCode();
    try {
      await navigator.clipboard.writeText(code);
      core?.showToast('คัดลอกโค้ดแชร์ตารางเรียนแล้ว! ส่งให้เพื่อนวางนำเข้าได้เลย', 'emerald');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = code;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      core?.showToast('คัดลอกโค้ดแชร์แล้ว!', 'emerald');
    }
  }

  function renderShareImportPreview() {
    const core = C();
    const wrap = core?.$('#share-import-preview-wrap');
    const listEl = core?.$('#share-import-preview-list');
    if (!core || !wrap || !listEl) return;

    const items = v17State.shareImportItems || [];
    wrap.classList.toggle('hidden', items.length === 0);
    if (!items.length) return;

    const existing = core.appState.data.classes || [];
    listEl.innerHTML = items
      .map((it) => {
        const d = core.getDayInfo(it.day);
        const dup = existing.some((c) => Number(c.day) === Number(it.day) && c.startTime === it.startTime && c.endTime === it.endTime && (c.code === it.code || c.name === it.name));
        const conflict = !dup && hasConflictWithSchedule(it, existing);
        return `
          <div class="v17-preview-item ${conflict ? 'has-conflict' : ''}">
            <span class="w-2 h-2 rounded-full mt-1.5 shrink-0" style="background:${core.escapeHtml(it.color)}"></span>
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-mono-num text-zinc-300">${d.short} ${it.startTime}-${it.endTime} ${it.code ? `• ${core.escapeHtml(it.code)}` : ''}</div>
              <div class="text-xs font-semibold text-zinc-100 truncate">${core.escapeHtml(it.name)}</div>
              ${dup ? '<div class="text-[10.5px] text-zinc-400">มีคาบนี้อยู่แล้ว (จะข้ามเมื่อกดเพิ่มเฉพาะที่ไม่ซ้ำ)</div>' : ''}
              ${conflict ? `<div class="text-[10.5px] text-amber-300">⚠️ ชนกับ ${core.escapeHtml(conflict.code || conflict.name)}</div>` : ''}
            </div>
          </div>
        `;
      })
      .join('');
  }

  async function scanQrFromImageFile(file) {
    const core = C();
    if (!file || !core) return;
    if (typeof window.BarcodeDetector !== 'function') {
      core.showToast('อุปกรณ์นี้ไม่รองรับการสแกน QR จากรูปโดยตรง — ให้เพื่อนส่ง "โค้ดแชร์" มาวางช่องด้านล่างแทนได้ครับ', 'amber');
      return;
    }
    try {
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      const bmp = await createImageBitmap(file);
      const barcodes = await detector.detect(bmp);
      if (!barcodes.length || !barcodes[0].rawValue) {
        core.showToast('ไม่พบ QR Code ในรูปภาพนี้', 'amber');
        return;
      }
      const input = core.$('#share-import-input');
      if (input) input.value = barcodes[0].rawValue;
      const parsed = await parseShareCodeAsync(barcodes[0].rawValue);
      if (!parsed || !parsed.classes.length) {
        core.showToast('QR Code นี้ไม่ใช่ข้อมูลตารางเรียน Chrono', 'rose');
        return;
      }
      v17State.shareImportItems = parsed.classes;
      renderShareImportPreview();
      core.showToast(`อ่าน QR สำเร็จ! พบ ${parsed.classes.length} คาบ`, 'emerald');
    } catch (err) {
      console.warn('[Chrono v1.7] BarcodeDetector error:', err);
      core.showToast('สแกนรูปไม่สำเร็จ กรุณาลองวางโค้ดแชร์แทนครับ', 'amber');
    }
  }

  function applyShareImport(mode = 'merge') {
    const core = C();
    const items = v17State.shareImportItems || [];
    if (!core || !items.length) return;

    const execute = () => {
      if (mode === 'replace') core.appState.data.classes = [];
      let added = 0;
      const existing = core.appState.data.classes;
      items.forEach((it) => {
        if (mode === 'merge') {
          const dup = existing.some((c) => Number(c.day) === Number(it.day) && c.startTime === it.startTime && c.endTime === it.endTime && (c.code === it.code || c.name === it.name));
          if (dup) return;
        }
        existing.push({
          id: core.uid('cls'),
          day: it.day,
          code: it.code,
          name: it.name,
          startTime: it.startTime,
          endTime: it.endTime,
          room: it.room,
          instructor: it.instructor || '',
          color: it.color,
          isMock: false,
        });
        added++;
      });
      core.saveState(true);
      core.renderAll(true);
      v17State.shareImportItems = [];
      renderShareImportPreview();
      core.closeModal('modal-share-schedule');
      core.showToast(added > 0 ? `นำเข้าตารางเพื่อนสำเร็จ ${added} คาบ ✓` : 'ไม่มีคาบใหม่ (มีครบอยู่แล้ว)', 'emerald');
    };

    if (mode === 'replace') {
      core.showConfirm({
        title: 'แทนที่ตารางเรียนด้วยของเพื่อน?',
        message: `ตารางเทอมนี้จะถูกแทนที่ด้วย ${items.length} คาบจากเพื่อน`,
        confirmText: 'แทนที่เลย',
        confirmTone: 'amber',
        onConfirm: execute,
      });
    } else {
      execute();
    }
  }

  function setShareTab(tab) {
    const core = C();
    if (!core) return;
    v17State.shareTab = tab === 'import' ? 'import' : 'export';
    core.$$('[data-share-tab]').forEach((b) => b.classList.toggle('active', b.dataset.shareTab === v17State.shareTab));
    core.$('#share-panel-export')?.classList.toggle('hidden', v17State.shareTab !== 'export');
    core.$('#share-panel-import')?.classList.toggle('hidden', v17State.shareTab !== 'import');
    if (v17State.shareTab === 'export') renderQRCode();
  }

  function openShareScheduleModal(defaultTab = 'export') {
    const core = C();
    if (!core) return;
    setShareTab(defaultTab);
    renderShareImportPreview();
    core.openModal('modal-share-schedule');
    core.refreshIcons();
  }

  /* ==========================================================================
   * 5. EVENT BINDINGS & LIFECYCLE
   * ========================================================================== */
  function bindV17Events() {
    const core = C();
    if (!core) return;

    // Semesters
    core.$('#btn-open-semesters')?.addEventListener('click', openSemestersModal);
    core.$('#btn-today-semester-pill')?.addEventListener('click', openSemestersModal);
    core.$('#form-new-semester')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = core.$('#new-semester-name')?.value || '';
      const clone = Boolean(core.$('#new-semester-clone')?.checked);
      createSemester(name, clone);
      if (core.$('#new-semester-name')) core.$('#new-semester-name').value = '';
    });

    // AI Assistant
    core.$('#btn-ai-schedule')?.addEventListener('click', () => openAiScheduleModal('text'));
    core.$$('[data-ai-tab]').forEach((btn) => btn.addEventListener('click', () => setAiTab(btn.dataset.aiTab)));
    core.$('#btn-ai-parse-text')?.addEventListener('click', () => {
      const txt = core.$('#ai-text-input')?.value || '';
      if (!txt.trim()) {
        core.showToast('วางข้อความตารางเรียนก่อนนะครับ', 'amber');
        return;
      }
      const parsed = parseScheduleTextOffline(txt);
      if (!parsed.length) {
        core.showToast('ไม่พบรูปแบบเวลาเรียน (เช่น จ. 09:30-11:00 ชื่อวิชา)', 'amber');
        return;
      }
      v17State.aiParsedItems = parsed;
      renderAiPreview();
      core.showToast(`แยกได้ ${parsed.length} คาบ! ตรวจสอบแล้วกดนำเข้าได้เลย`, 'emerald');
    });
    core.$('#btn-ai-sample-text')?.addEventListener('click', () => {
      const box = core.$('#ai-text-input');
      if (box) {
        box.value = [
          'จ. 09:30-11:00 140107 Anti-corruption PSB1309',
          'อ., ศ. 14:30-16:00 126349 Japan Foreign Policy PSB1204',
          'Mon/Thu 11:00-12:30 211100 Eating Well CB1220',
        ].join('\n');
      }
    });
    core.$('#btn-ai-copy-prompt')?.addEventListener('click', copyAiPrompt);
    core.$('#ai-photo-input')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) handleAiPhotoSelected(file);
      e.target.value = '';
    });
    core.$('#btn-ai-run-photo')?.addEventListener('click', runGeminiPhotoParse);
    core.$('#btn-ai-clear-key')?.addEventListener('click', () => {
      try {
        localStorage.removeItem(GEMINI_KEY_STORAGE);
      } catch {}
      if (core.$('#ai-gemini-key')) core.$('#ai-gemini-key').value = '';
      core.showToast('ลบ Gemini API Key ออกจากเครื่องแล้ว', 'amber');
    });
    core.$('#btn-ai-import-merge')?.addEventListener('click', () => importAiPreviewItems(false));
    core.$('#btn-ai-import-replace')?.addEventListener('click', () => importAiPreviewItems(true));

    // QR Share & Import
    core.$('#btn-share-schedule')?.addEventListener('click', () => openShareScheduleModal('export'));
    core.$$('[data-share-tab]').forEach((btn) => btn.addEventListener('click', () => setShareTab(btn.dataset.shareTab)));
    core.$('#btn-share-download-qr')?.addEventListener('click', exportShareQRPng);
    core.$('#btn-share-copy-code')?.addEventListener('click', copyShareCode);
    core.$('#share-qr-file-input')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) scanQrFromImageFile(file);
      e.target.value = '';
    });
    core.$('#btn-share-parse-code')?.addEventListener('click', async () => {
      const raw = core.$('#share-import-input')?.value || '';
      const parsed = await parseShareCodeAsync(raw);
      if (!parsed || !parsed.classes.length) {
        core.showToast('โค้ดหรือ JSON ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง', 'rose');
        return;
      }
      v17State.shareImportItems = parsed.classes;
      renderShareImportPreview();
      core.showToast(`พบตารางเรียน ${parsed.classes.length} คาบ!`, 'emerald');
    });
    core.$('#btn-share-apply-merge')?.addEventListener('click', () => applyShareImport('merge'));
    core.$('#btn-share-apply-replace')?.addEventListener('click', () => applyShareImport('replace'));

    // Exams & Focus Pomodoro
    core.$('#btn-add-exam-header')?.addEventListener('click', () => openExamModal(null));
    core.$('#form-exam')?.addEventListener('submit', handleExamSubmit);
    core.$('#btn-delete-exam-modal')?.addEventListener('click', deleteCurrentExam);

    core.$$('[data-focus-mode]').forEach((b) => b.addEventListener('click', () => setFocusMode(b.dataset.focusMode)));
    core.$$('[data-focus-preset]').forEach((b) => b.addEventListener('click', () => setFocusPreset(b.dataset.focusPreset)));
    core.$('#btn-focus-toggle')?.addEventListener('click', toggleFocusTimer);
    core.$('#btn-focus-reset')?.addEventListener('click', resetFocusTimer);
    core.$('#btn-focus-skip')?.addEventListener('click', () => completeCurrentTimerSession(false));
    core.$('#focus-course-select')?.addEventListener('change', (e) => {
      v17State.timer.courseCode = e.target.value || '';
      persistTimerState();
      renderFocusTimerUI();
    });
    core.$('#focus-keep-screen-on')?.addEventListener('change', (e) => {
      v17State.timer.keepScreenOn = Boolean(e.target.checked);
      if (v17State.timer.running) applyKeepScreenOn(v17State.timer.keepScreenOn);
      persistTimerState();
    });

    // Floating Dynamic Island toggle (requests Android Overlay permission cleanly if needed)
    core.$('#focus-island-toggle')?.addEventListener('change', async (e) => {
      const want = Boolean(e.target.checked);
      if (want && core.isNativeAndroid?.()) {
        const plugin = getChronoFocusPlugin();
        try {
          const perm = await plugin?.checkOverlayPermission?.();
          if (perm && !perm.granted) {
            focusIslandEnabled = true;
            try { localStorage.setItem(FOCUS_ISLAND_STORAGE, '1'); } catch {}
            core.showToast('กรุณาเปิดสิทธิ์ "แสดงทับแอปอื่น" เพื่อโชว์แคปซูลลอยเวลาออกจากแอป', 'cyan');
            await plugin?.requestOverlayPermission?.();
            return;
          }
        } catch {}
      }
      focusIslandEnabled = want;
      try { localStorage.setItem(FOCUS_ISLAND_STORAGE, want ? '1' : '0'); } catch {}
      getChronoFocusPlugin()?.setIslandEnabled?.({ enabled: want }).catch(() => {});
      syncNativeFocusService(true);
      core.showToast(want ? 'เปิดแคปซูลลอย (Island) เมื่อออกจากแอปแล้ว' : 'ปิดแคปซูลลอยแล้ว (ยังแสดงแถบแจ้งเตือนปกติ)', 'cyan');
    });

    // Hybrid Focus Audio Bar controls
    core.$('#btn-focus-audio-expand')?.addEventListener('click', (e) => {
      const btn = e.currentTarget;
      const body = core.$('#focus-audio-body');
      if (!body) return;
      const open = body.classList.toggle('hidden') === false;
      btn.setAttribute('aria-expanded', String(open));
      if (open && focusAudio.cloudStatus === 'idle') loadCloudPlaylist(false);
      core.refreshIcons?.();
    });

    core.$('#btn-focus-cloud-refresh')?.addEventListener('click', () => {
      loadCloudPlaylist(true);
    });

    core.$$('[data-focus-sound]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.focusSound;
        if (!FOCUS_SOUND_LABELS[next]) return;
        focusAudio.preset = next;
        saveFocusAudioPrefs();
        if (next === 'off') {
          stopFocusAudioNodes(false);
        } else if (v17State.timer.running || focusAudio.playing) {
          startFocusAudio(focusAudio.previewing);
        } else {
          renderFocusAudioUI();
        }
      });
    });

    core.$('#focus-audio-volume')?.addEventListener('input', (e) => {
      focusAudio.volume = Math.max(5, Math.min(100, Number(e.target.value) || 60));
      saveFocusAudioPrefs();
      updateFocusAudioVolume();
      renderFocusAudioUI();
    });

    core.$('#focus-audio-autosync')?.addEventListener('change', (e) => {
      focusAudio.autoSync = Boolean(e.target.checked);
      saveFocusAudioPrefs();
    });

    core.$('#btn-focus-audio-preview')?.addEventListener('click', () => {
      if (focusAudio.playing) {
        stopFocusAudioNodes(false);
      } else {
        if (focusAudio.preset === 'off') {
          focusAudio.preset = 'rain';
          saveFocusAudioPrefs();
        }
        startFocusAudio(true);
      }
    });

    core.$('#btn-focus-custom-save')?.addEventListener('click', () => {
      const url = (core.$('#focus-custom-url')?.value || '').trim();
      if (!url || !/^https?:\/\//i.test(url)) {
        core.showToast('กรุณาวางลิงก์ http:// หรือ https:// ของไฟล์เสียงครับ', 'amber');
        return;
      }
      if (focusAudio.objectUrl) {
        try { URL.revokeObjectURL(focusAudio.objectUrl); } catch {}
        focusAudio.objectUrl = '';
      }
      focusAudio.customUrl = url;
      focusAudio.customName = url.split('/').pop()?.split('?')[0]?.slice(0, 28) || 'เพลงออนไลน์';
      focusAudio.preset = 'custom';
      saveFocusAudioPrefs();
      startFocusAudio(!v17State.timer.running);
      core.showToast('บันทึกลิงก์เพลงโฟกัสแล้ว ✓', 'emerald');
    });

    core.$('#focus-custom-file')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (focusAudio.objectUrl) {
        try { URL.revokeObjectURL(focusAudio.objectUrl); } catch {}
      }
      focusAudio.objectUrl = URL.createObjectURL(file);
      focusAudio.customName = file.name.slice(0, 30);
      focusAudio.preset = 'custom';
      saveFocusAudioPrefs();
      startFocusAudio(!v17State.timer.running);
      core.showToast(`เลือกเพลง "${focusAudio.customName}" แล้ว`, 'emerald');
    });

    // Listen to native Android Notification / Floating Island button events!
    window.addEventListener('chronoFocusAction', (ev) => {
      const action = ev?.detail?.action || ev?.detail;
      if (action === 'toggle') {
        toggleFocusTimer();
      } else if (action === 'stop') {
        resetFocusTimer();
      } else if (action === 'complete') {
        completeCurrentTimerSession(true);
      }
    });

    // Delegated clicks & changes
    document.addEventListener('click', (e) => {
      const t = e.target;
      if (t.closest('[data-open-semesters]')) {
        openSemestersModal();
        return;
      }
      const sw = t.closest('[data-sem-switch]');
      if (sw) {
        switchSemester(sw.dataset.semSwitch);
        return;
      }
      const rn = t.closest('[data-sem-rename]');
      if (rn) {
        renameSemester(rn.dataset.semRename);
        return;
      }
      const dl = t.closest('[data-sem-delete]');
      if (dl) {
        deleteSemester(dl.dataset.semDelete);
        return;
      }
      const openEx = t.closest('[data-open-exam-modal]');
      if (openEx) {
        openExamModal(null);
        return;
      }
      const editEx = t.closest('[data-edit-exam]');
      if (editEx) {
        openExamModal(editEx.dataset.editExam);
        return;
      }
      const planAdd = t.closest('[data-plan-add]');
      if (planAdd) {
        core.appState.data.tasks.push({
          id: core.uid('tsk'),
          category: 'activity',
          title: planAdd.dataset.planTitle,
          courseCode: planAdd.dataset.planCourse,
          dueDate: planAdd.dataset.planDt,
          priority: 'normal',
          completed: false,
          note: 'สร้างจาก AI Study Planner',
          isMock: false,
        });
        core.saveState(true);
        core.renderAll(true);
        core.showToast('เพิ่มแผนอ่านหนังสือเข้าแท็บงานแล้ว ✓', 'emerald');
        planAdd.disabled = true;
        planAdd.textContent = 'เพิ่มแล้ว ✓';
        return;
      }
    });

    document.addEventListener('change', (e) => {
      const t = e.target;
      if (t.matches('[data-ai-check]')) {
        const idx = Number(t.dataset.aiCheck);
        if (v17State.aiParsedItems[idx]) {
          v17State.aiParsedItems[idx].selected = Boolean(t.checked);
          renderAiPreview();
        }
        return;
      }
      if (t.matches('[data-grade-credit]') || t.matches('[data-grade-letter]')) {
        const code = t.dataset.gradeCredit || t.dataset.gradeLetter;
        if (!core.appState.data.grades) core.appState.data.grades = {};
        if (!core.appState.data.grades[code]) core.appState.data.grades[code] = { credits: 3, grade: '' };
        if (t.matches('[data-grade-credit]')) {
          core.appState.data.grades[code].credits = Number(t.value) || 3;
        } else {
          core.appState.data.grades[code].grade = t.value || '';
        }
        core.saveState(true);
        renderGPAPanel();
      }
    });
  }

  function onRenderAll() {
    ensureSemesters();
    renderSemesterBadges();
    renderGPAPanel();
    renderTodayExamStrip();
    renderExamsList();
    populateFocusCourseSelect();
    renderFocusTimerUI();
  }

  function onSwitchTab(tabName) {
    if (tabName === 'focus') {
      renderExamsList();
      populateFocusCourseSelect();
      renderFocusTimerUI();
    } else if (tabName === 'tasks') {
      renderGPAPanel();
    } else if (tabName === 'schedule') {
      renderSemesterBadges();
    }
  }

  function onTick(now) {
    const t = v17State.timer;
    if (t.running && t.endAt) {
      const left = t.endAt - Date.now();
      if (left <= 0) {
        completeCurrentTimerSession(true);
      } else {
        t.remainingMs = left;
        renderFocusTimerUI();
      }
    }
    if (now.getSeconds() === 0) {
      renderTodayExamStrip(now);
      if (C()?.appState.activeTab === 'focus') {
        renderExamsList(now);
      }
    }
  }

  function init() {
    if (v17State.initialized || !C()) return;
    v17State.initialized = true;
    ensureSemesters();
    loadTimerState();
    loadFocusExtras();
    bindV17Events();
    onRenderAll();
    renderFocusAudioUI();
    syncNativeFocusService(true);
  }

  function startOrResumeFocusFromGap({ preset = '25/5', startNow = false } = {}) {
    const core = C();
    if (!core) return { status: 'error' };
    const t = v17State.timer;
    const totalMs = getModeDurationMs(t.mode);
    const remMs = t.running && t.endAt ? Math.max(0, t.endAt - Date.now()) : t.remainingMs;
    const hasActiveSession = t.running || (remMs > 0 && remMs < totalMs);

    core.switchTab('focus');

    if (hasActiveSession) {
      renderFocusTimerUI();
      core.showToast('กำลังมีรอบโฟกัสค้างอยู่ — แสดงรอบเดิมให้แล้ว', 'cyan');
      return { status: 'resumed_existing', running: t.running };
    }

    const p = TIMER_PRESETS[preset] ? preset : '25/5';
    t.mode = 'focus';
    t.preset = p;
    t.focusMin = TIMER_PRESETS[p].focus;
    t.shortMin = TIMER_PRESETS[p].short;
    t.longMin = TIMER_PRESETS[p].long;
    t.remainingMs = getModeDurationMs('focus');
    t.running = false;
    t.endAt = null;

    if (startNow) {
      t.endAt = Date.now() + Math.max(1000, t.remainingMs);
      t.running = true;
      if (t.keepScreenOn) applyKeepScreenOn(true);
      triggerFocusFeedback(true);
      syncFocusAudioWithTimer();
    }

    persistTimerState();
    renderFocusTimerUI();
    syncNativeFocusService(true);
    return { status: startNow ? 'started' : 'prepared', preset: p, running: t.running };
  }

  window.ChronoV17 = {
    init,
    beforeSaveState: syncActiveSemesterSnapshot,
    onRenderAll,
    onSwitchTab,
    onTick,
    openSemestersModal,
    openExamModal,
    openAiScheduleModal,
    openShareScheduleModal,
    startOrResumeFocusFromGap,
    parseScheduleTextOffline,
    buildShareCode,
    parseShareCode,
    buildBestShareCodeAsync,
    parseShareCodeAsync,
  };

  if (window.__ChronoCore) {
    init();
  }
})();
