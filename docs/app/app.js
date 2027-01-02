/* ============================================================================
 * Chrono — Mobile-First Class Schedule, Assignments & Activities PWA
 * Vanilla JavaScript • LocalStorage Persistence • Offline Ready
 * ============================================================================ */

(() => {
  'use strict';

  /* --------------------------------------------------------------------------
   * 1. CONSTANTS & CONFIGURATION
   * -------------------------------------------------------------------------- */
  const STORAGE_KEY = 'chrono_pwa_data_v1';
  const SCHEMA_VERSION = 2;

  // Ordered Monday -> Sunday for Thai academic schedule
  const DAYS = [
    { id: 1, short: 'จ', full: 'วันจันทร์', en: 'MON' },
    { id: 2, short: 'อ', full: 'วันอังคาร', en: 'TUE' },
    { id: 3, short: 'พ', full: 'วันพุธ', en: 'WED' },
    { id: 4, short: 'พฤ', full: 'วันพฤหัสบดี', en: 'THU' },
    { id: 5, short: 'ศ', full: 'วันศุกร์', en: 'FRI' },
    { id: 6, short: 'ส', full: 'วันเสาร์', en: 'SAT' },
    { id: 0, short: 'อา', full: 'วันอาทิตย์', en: 'SUN' },
  ];

  const THAI_MONTHS_SHORT = [
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
  ];

  const SUBJECT_COLORS = [
    { hex: '#06b6d4', name: 'Cyan' },
    { hex: '#8b5cf6', name: 'Violet' },
    { hex: '#f59e0b', name: 'Amber' },
    { hex: '#10b981', name: 'Emerald' },
    { hex: '#f43f5e', name: 'Rose' },
    { hex: '#3b82f6', name: 'Blue' },
  ];

  /* --------------------------------------------------------------------------
   * 2. APPLICATION STATE
   * -------------------------------------------------------------------------- */
  const appState = {
    activeTab: 'today',
    selectedDay: new Date().getDay(),
    taskCategoryFilter: 'all', // 'all' | 'assignment' | 'activity'
    taskStatusFilter: 'all',   // 'all' | 'pending' | 'completed'
    scheduleViewMode: 'daily', // 'daily' | 'weekly'
    tasksSubView: 'tasks',     // 'tasks' | 'scores'
    data: {
      schemaVersion: SCHEMA_VERSION,
      lastUpdated: new Date().toISOString(),
      classes: [],
      tasks: [],
      scoreLogs: {},
      courseHubs: {},
      theme: 'cyan',
    },
    heroKey: null,
    classForm: {
      mode: 'add', // 'add' | 'edit'
      selectedDays: [new Date().getDay()],
      customPerDay: false,
      perDaySlots: {},
    },
    deferredInstallPrompt: null,
    toastTimer: null,
    confirmCallback: null,
  };

  /* --------------------------------------------------------------------------
   * 3. UTILITY HELPERS (Time, Formatting, Escaping, IDs)
   * -------------------------------------------------------------------------- */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function pad2(n) {
    return String(Math.max(0, Math.floor(n))).padStart(2, '0');
  }

  function normalizeTimeHHMM(hhmm, fallback = '09:00') {
    if (!hhmm || typeof hhmm !== 'string') return fallback;
    const match = /^(\d{1,2}):(\d{1,2})/.exec(hhmm.trim());
    if (!match) return fallback;
    const h = Math.min(23, Math.max(0, Number(match[1])));
    const m = Math.min(59, Math.max(0, Number(match[2])));
    return `${pad2(h)}:${pad2(m)}`;
  }

  function timeToMinutes(hhmm) {
    if (!hhmm || typeof hhmm !== 'string') return 0;
    const [h, m] = hhmm.split(':').map(Number);
    return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
  }

  function formatDurationThai(startStr, endStr) {
    const diff = Math.max(0, timeToMinutes(endStr) - timeToMinutes(startStr));
    const hrs = Math.floor(diff / 60);
    const mins = diff % 60;
    if (hrs > 0 && mins > 0) return `${hrs} ชม. ${mins} น.`;
    if (hrs > 0) return `${hrs} ชม.`;
    return `${mins} นาที`;
  }

  function formatCountdownHMS(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    return `${pad2(hrs)}:${pad2(mins)}:${pad2(secs)}`;
  }

  function formatCountdownWithDays(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    if (s >= 86400) {
      const days = Math.floor(s / 86400);
      return `${days} วัน ${formatCountdownHMS(s % 86400)}`;
    }
    return formatCountdownHMS(s);
  }

  function getDayInfo(dayId) {
    return DAYS.find((d) => d.id === Number(dayId)) || DAYS[0];
  }

  function formatThaiDateFull(date) {
    const dayObj = getDayInfo(date.getDay());
    const d = date.getDate();
    const m = THAI_MONTHS_SHORT[date.getMonth()];
    const beYear = date.getFullYear() + 543;
    return `${dayObj.full}ที่ ${d} ${m} ${beYear}`;
  }

  function formatLocalDatetimeInput(date) {
    const y = date.getFullYear();
    const m = pad2(date.getMonth() + 1);
    const d = pad2(date.getDate());
    const hh = pad2(date.getHours());
    const mm = pad2(date.getMinutes());
    return `${y}-${m}-${d}T${hh}:${mm}`;
  }

  function parseLocalDatetime(str) {
    if (!str) return null;
    // Handle YYYY-MM-DDTHH:MM reliably in local timezone
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(str);
    if (match) {
      return new Date(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]),
        Number(match[4]),
        Number(match[5]),
        0,
        0
      );
    }
    const parsed = new Date(str);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  function formatTaskDueShort(dueStr) {
    const dt = parseLocalDatetime(dueStr);
    if (!dt) return 'ไม่ระบุเวลา';
    const d = dt.getDate();
    const m = THAI_MONTHS_SHORT[dt.getMonth()];
    const hh = pad2(dt.getHours());
    const mm = pad2(dt.getMinutes());
    return `${d} ${m} • ${hh}:${mm}`;
  }

  function getRelativeDueBadge(dueStr, completed) {
    if (completed) {
      return { text: 'เสร็จแล้ว', tone: 'emerald' };
    }
    const dt = parseLocalDatetime(dueStr);
    if (!dt) return { text: 'ไม่กำหนด', tone: 'zinc' };

    const now = new Date();
    const diffMs = dt.getTime() - now.getTime();
    const diffMins = Math.round(diffMs / 60000);

    if (diffMs < 0) {
      const absMins = Math.abs(diffMins);
      if (absMins < 60) return { text: `เลยกำหนด ${absMins} น.`, tone: 'rose' };
      const absHrs = Math.round(absMins / 60);
      if (absHrs < 48) return { text: `เลยกำหนด ${absHrs} ชม.`, tone: 'rose' };
      return { text: `เลยกำหนด ${Math.round(absHrs / 24)} วัน`, tone: 'rose' };
    }

    if (diffMins < 60) return { text: `อีก ${Math.max(1, diffMins)} น.`, tone: 'rose' };
    const diffHrs = Math.floor(diffMins / 60);
    if (diffHrs < 24) return { text: `อีก ${diffHrs} ชม.`, tone: 'amber' };
    if (diffHrs < 48) return { text: `อีก ${diffHrs} ชม.`, tone: 'cyan' };
    const diffDays = Math.ceil(diffHrs / 24);
    return { text: `อีก ${diffDays} วัน`, tone: 'zinc' };
  }

  function getGreetingThai(hour) {
    if (hour >= 5 && hour < 12) return 'อรุณสวัสดิ์ พร้อมลุยวันนี้';
    if (hour >= 12 && hour < 17) return 'สวัสดีตอนบ่าย โฟกัสกันต่อ';
    if (hour >= 17 && hour < 21) return 'สวัสดีตอนเย็น สรุปงานวันนี้';
    return 'ดึกแล้วนะ อย่าลืมพักผ่อน';
  }

  function hexToRgba(hex, alpha) {
    const clean = (hex || '#06b6d4').replace('#', '');
    const full = clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean.padEnd(6, '0').slice(0, 6);
    const num = parseInt(full, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  /* --------------------------------------------------------------------------
   * 4. DYNAMIC MOCK DATA GENERATOR (Anchored to Current Time)
   * -------------------------------------------------------------------------- */
  function createMockData() {
    const now = new Date();
    const hoursFromNow = (h, snapMinutes = null) => {
      const d = new Date(now.getTime() + h * 3600 * 1000);
      if (snapMinutes !== null) d.setMinutes(snapMinutes, 0, 0);
      return formatLocalDatetimeInput(d);
    };

    const classes = [
      {
        id: 'mock_c1',
        day: 1,
        code: 'CS301',
        name: 'การออกแบบและวิเคราะห์อัลกอริทึม',
        startTime: '09:00',
        endTime: '10:30',
        room: 'ตึกวิศวะ 3 ห้อง 304',
        instructor: 'อ.ดร.สมชาย วัฒนากูล',
        color: '#06b6d4',
        isMock: true,
      },
      {
        id: 'mock_c2',
        day: 1,
        code: 'UX210',
        name: 'การออกแบบส่วนติดต่อผู้ใช้ (UI/UX)',
        startTime: '13:00',
        endTime: '15:00',
        room: 'อาคารนวัตกรรม ห้อง 502',
        instructor: 'อ.พิมพ์ชนก ศรีสุวรรณ',
        color: '#8b5cf6',
        isMock: true,
      },
      {
        id: 'mock_c3',
        day: 2,
        code: 'DB302',
        name: 'ระบบฐานข้อมูลขั้นสูง',
        startTime: '09:30',
        endTime: '11:30',
        room: 'อาคารวิทยาการ ห้อง 201',
        instructor: 'ผศ.ดร.ธนพล เกียรติสกุล',
        color: '#f59e0b',
        isMock: true,
      },
      {
        id: 'mock_c4',
        day: 2,
        code: 'EN204',
        name: 'ภาษาอังกฤษเพื่อการสื่อสารทางวิชาชีพ',
        startTime: '14:00',
        endTime: '16:00',
        room: 'อาคารศิลปศาสตร์ ห้อง 412',
        instructor: 'Aj. Sarah Jenkins',
        color: '#10b981',
        isMock: true,
      },
      {
        id: 'mock_c5',
        day: 3,
        code: 'CS301',
        name: 'การออกแบบและวิเคราะห์อัลกอริทึม',
        startTime: '09:00',
        endTime: '10:30',
        room: 'ตึกวิศวะ 3 ห้อง 304',
        instructor: 'อ.ดร.สมชาย วัฒนากูล',
        color: '#06b6d4',
        isMock: true,
      },
      {
        id: 'mock_c6',
        day: 3,
        code: 'SE315',
        name: 'วิศวกรรมซอฟต์แวร์ประยุกต์',
        startTime: '13:30',
        endTime: '16:00',
        room: 'ห้องปฏิบัติการคอมฯ Lab 4',
        instructor: 'รศ.ดร.วิชิต พงศ์ไพบูลย์',
        color: '#3b82f6',
        isMock: true,
      },
      {
        id: 'mock_c7',
        day: 4,
        code: 'AI340',
        name: 'ปัญญาประดิษฐ์และการเรียนรู้ของเครื่อง',
        startTime: '09:00',
        endTime: '11:30',
        room: 'อาคารนวัตกรรม ห้อง 601',
        instructor: 'อ.ดร.ณัฐพล วงศ์ประเสริฐ',
        color: '#f43f5e',
        isMock: true,
      },
      {
        id: 'mock_c8',
        day: 4,
        code: 'UX210',
        name: 'การออกแบบส่วนติดต่อผู้ใช้ (UI/UX)',
        startTime: '13:30',
        endTime: '15:30',
        room: 'อาคารนวัตกรรม ห้อง 502',
        instructor: 'อ.พิมพ์ชนก ศรีสุวรรณ',
        color: '#8b5cf6',
        isMock: true,
      },
      {
        id: 'mock_c9',
        day: 4,
        code: 'GE112',
        name: 'การคิดเชิงระบบและนวัตกรรมดิจิทัล',
        startTime: '16:00',
        endTime: '17:30',
        room: 'หอประชุมย่อย B2',
        instructor: 'อ.กิตติศักดิ์ มั่นคง',
        color: '#f59e0b',
        isMock: true,
      },
      {
        id: 'mock_c10',
        day: 5,
        code: 'DB302',
        name: 'ระบบฐานข้อมูลขั้นสูง',
        startTime: '10:00',
        endTime: '12:00',
        room: 'อาคารวิทยาการ ห้อง 201',
        instructor: 'ผศ.ดร.ธนพล เกียรติสกุล',
        color: '#f59e0b',
        isMock: true,
      },
      {
        id: 'mock_c11',
        day: 5,
        code: 'SE315',
        name: 'วิศวกรรมซอฟต์แวร์ประยุกต์',
        startTime: '13:30',
        endTime: '15:30',
        room: 'ห้องปฏิบัติการคอมฯ Lab 4',
        instructor: 'รศ.ดร.วิชิต พงศ์ไพบูลย์',
        color: '#3b82f6',
        isMock: true,
      },
      {
        id: 'mock_c12',
        day: 6,
        code: 'DEV01',
        name: 'Workshop: Full-Stack & PWA Lab',
        startTime: '10:00',
        endTime: '12:30',
        room: 'Co-Working Space ชั้น 2',
        instructor: 'ชมรม Cyber Dev Club',
        color: '#10b981',
        isMock: true,
      },
    ];

    const tasks = [
      {
        id: 'mock_t1',
        category: 'assignment',
        title: 'ส่ง Lab 4: Dynamic Programming & Memoization',
        courseCode: 'CS301',
        dueDate: hoursFromNow(5, 59),
        priority: 'urgent',
        completed: false,
        note: 'ส่งไฟล์โค้ด .py พร้อมรายงานวิเคราะห์ Big-O ใน Classroom',
        isMock: true,
      },
      {
        id: 'mock_t2',
        category: 'activity',
        title: 'ประชุมทีมโปรเจกต์ Sprint #3 & Demo UI',
        courseCode: 'SE315',
        dueDate: hoursFromNow(18, 0),
        priority: 'normal',
        completed: false,
        note: 'ห้อง Meeting Room B ชั้น 3 หรือ Discord ห้อง Dev',
        isMock: true,
      },
      {
        id: 'mock_t3',
        category: 'assignment',
        title: 'ออกแบบ Prototype แอปมือถือใน Figma ครบ 5 หน้า',
        courseCode: 'UX210',
        dueDate: hoursFromNow(30, 0),
        priority: 'urgent',
        completed: false,
        note: 'แนบลิงก์ Interactive Prototype + Design System Tokens',
        isMock: true,
      },
      {
        id: 'mock_t4',
        category: 'activity',
        title: 'ซ้อมวิ่งชมรม 5K & ยืดเหยียดกล้ามเนื้อ',
        courseCode: '',
        dueDate: hoursFromNow(41, 30),
        priority: 'normal',
        completed: false,
        note: 'สนามกีฬากลาง ฝั่งอัฒจันทร์ตะวันออก',
        isMock: true,
      },
      {
        id: 'mock_t5',
        category: 'assignment',
        title: 'สรุปบทที่ 5 Indexing & Query Optimization',
        courseCode: 'DB302',
        dueDate: hoursFromNow(96, 0),
        priority: 'normal',
        completed: false,
        note: 'เตรียมความพร้อมสำหรับ Quiz ต้นคาบสัปดาห์หน้า',
        isMock: true,
      },
      {
        id: 'mock_t6',
        category: 'assignment',
        title: 'อ่านสไลด์บทนำ Neural Networks และทำแบบฝึกหัดย่อย',
        courseCode: 'AI340',
        dueDate: hoursFromNow(-4, 0),
        priority: 'normal',
        completed: true,
        note: 'สรุปโน้ตและส่งคำตอบเรียบร้อยแล้ว',
        isMock: true,
      },
    ];

    const scoreLogs = {
      CS301: [
        {
          id: 'mock_sc_1',
          label: 'เช็คชื่อเข้าเรียน',
          earned: 9,
          max: 10,
          note: 'เข้าเรียน 9 จาก 10 ครั้ง',
          createdAt: now.toISOString(),
          isMock: true,
        },
        {
          id: 'mock_sc_2',
          label: 'รายงาน / Lab 1–3',
          earned: 18.5,
          max: 20,
          note: 'ส่งครบตรงเวลา',
          createdAt: now.toISOString(),
          isMock: true,
        },
      ],
      DB302: [
        {
          id: 'mock_sc_3',
          label: 'เช็คชื่อเข้าเรียน',
          earned: 10,
          max: 10,
          note: 'ไม่เคยขาด',
          createdAt: now.toISOString(),
          isMock: true,
        },
        {
          id: 'mock_sc_4',
          label: 'รายงาน ER Diagram',
          earned: 14,
          max: 15,
          note: 'งานกลุ่มรอบแรก',
          createdAt: now.toISOString(),
          isMock: true,
        },
      ],
    };

    const courseHubs = {
      CS301: {
        notes: 'เน้นบท Dynamic Programming และ Graph สำหรับเก็บคะแนนและสอบ',
        links: [
          { id: 'lnk_1', label: 'Google Drive วิชา CS301', type: 'drive', url: 'https://drive.google.com' },
          { id: 'lnk_2', label: 'Google Classroom', type: 'classroom', url: 'https://classroom.google.com' },
        ],
      },
      DB302: {
        notes: 'ไฟล์สไลด์และโจทย์ Lab SQL อยู่ใน Google Drive ประจำวิชา',
        links: [
          { id: 'lnk_3', label: 'Google Drive สไลด์เรียน', type: 'drive', url: 'https://drive.google.com' },
        ],
      },
    };

    return {
      schemaVersion: SCHEMA_VERSION,
      lastUpdated: new Date().toISOString(),
      classes,
      tasks,
      scoreLogs,
      courseHubs,
      theme: 'cyan',
    };
  }

  /* --------------------------------------------------------------------------
   * 5. LOCAL STORAGE PERSISTENCE & VALIDATION
   * -------------------------------------------------------------------------- */
  let bootedFromEmptyStorage = false;

  const DEFAULT_DRIVE_SYNC = {
    webhookUrl: '',
    token: '',
    autoSync: false,
    lastSyncedAt: null,
  };

  function sanitizeDriveSync(rawSync) {
    const d = rawSync && typeof rawSync === 'object' ? rawSync : {};
    return {
      webhookUrl: String(d.webhookUrl || '').trim().slice(0, 320),
      token: String(d.token || '').trim().slice(0, 80),
      autoSync: Boolean(d.autoSync),
      lastSyncedAt: d.lastSyncedAt || null,
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        bootedFromEmptyStorage = true;
        appState.data = createMockData();
        saveState(false);
        return;
      }
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.classes) && Array.isArray(parsed.tasks)) {
        appState.data = sanitizeImportedData(parsed);
      } else {
        bootedFromEmptyStorage = true;
        appState.data = createMockData();
        saveState(false);
      }
    } catch (err) {
      console.warn('[Chrono] Failed to parse localStorage, loading mock data:', err);
      bootedFromEmptyStorage = true;
      appState.data = createMockData();
      saveState(false);
    }
  }

  const DEFAULT_NOTIFICATIONS = {
    enabled: false,
    classEnabled: true,
    classLeadMinutes: 15,
    taskEnabled: true,
    taskLeadMinutes: 60,
  };

  function sanitizeNotifications(rawNotif) {
    const n = rawNotif && typeof rawNotif === 'object' ? rawNotif : {};
    const classLead = [5, 10, 15, 30, 60].includes(Number(n.classLeadMinutes)) ? Number(n.classLeadMinutes) : 15;
    const taskLead = [30, 60, 180, 1440].includes(Number(n.taskLeadMinutes)) ? Number(n.taskLeadMinutes) : 60;
    return {
      enabled: Boolean(n.enabled),
      classEnabled: n.classEnabled !== false,
      classLeadMinutes: classLead,
      taskEnabled: n.taskEnabled !== false,
      taskLeadMinutes: taskLead,
    };
  }

  function mirrorStateToNativeAndroid() {
    const plugin = getChronoWidgetPlugin();
    if (!isNativeAndroid() || !plugin || typeof plugin.saveFullBackupMirror !== 'function') return;
    try {
      if (bootedFromEmptyStorage && appState.data.classes.every((c) => c.isMock) && appState.data.tasks.every((t) => t.isMock)) {
        return;
      }
      plugin.saveFullBackupMirror({ payload: JSON.stringify(appState.data) }).catch(() => {});
    } catch {}
  }

  async function recoverFromNativeBackupMirror() {
    if (!bootedFromEmptyStorage) return;
    const plugin = getChronoWidgetPlugin();
    if (!isNativeAndroid() || !plugin || typeof plugin.loadFullBackupMirror !== 'function') return;
    try {
      const res = await plugin.loadFullBackupMirror();
      if (!res?.payload) return;
      const parsed = JSON.parse(res.payload);
      if (parsed && Array.isArray(parsed.classes) && Array.isArray(parsed.tasks)) {
        const hasRealData =
          parsed.classes.some((c) => !c.isMock) ||
          parsed.tasks.some((t) => !t.isMock) ||
          Object.keys(parsed.scoreLogs || {}).length > 0 ||
          (Array.isArray(parsed.exams) && parsed.exams.length > 0) ||
          (Array.isArray(parsed.semesters?.list) && parsed.semesters.list.length > 1) ||
          Boolean(parsed.driveSync?.email) ||
          Boolean(parsed.driveSync?.webhookUrl);
        if (hasRealData) {
          bootedFromEmptyStorage = false;
          appState.data = sanitizeImportedData(parsed);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(appState.data));
          renderAll(true);
          showToast('กู้คืนข้อมูลอัตโนมัติจากสำรองในเครื่องเรียบร้อย ✓', 'emerald');
        }
      }
    } catch (err) {
      console.warn('[Chrono] Native backup recovery skipped:', err);
    }
  }

  function saveState(updateTimestamp = true) {
    if (updateTimestamp) {
      bootedFromEmptyStorage = false;
      appState.data.lastUpdated = new Date().toISOString();
    }
    if (!appState.data.notifications) {
      appState.data.notifications = { ...DEFAULT_NOTIFICATIONS };
    }
    if (!appState.data.scoreLogs || typeof appState.data.scoreLogs !== 'object') {
      appState.data.scoreLogs = {};
    }
    if (!appState.data.courseHubs || typeof appState.data.courseHubs !== 'object') {
      appState.data.courseHubs = {};
    }
    if (!appState.data.driveSync || typeof appState.data.driveSync !== 'object') {
      appState.data.driveSync = { ...DEFAULT_DRIVE_SYNC };
    }
    if (!appState.data.grades || typeof appState.data.grades !== 'object') {
      appState.data.grades = {};
    }
    if (!Array.isArray(appState.data.exams)) {
      appState.data.exams = [];
    }
    if (!appState.data.focusStats || typeof appState.data.focusStats !== 'object') {
      appState.data.focusStats = { totalMinutes: 0, totalSessions: 0, byDate: {}, byCourse: {} };
    }
    window.ChronoV17?.beforeSaveState?.();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appState.data));
    } catch (err) {
      console.error('[Chrono] Failed to save localStorage:', err);
      showToast('ไม่สามารถบันทึกข้อมูลลงเครื่องได้ (พื้นที่เต็ม)', 'rose');
    }
    mirrorStateToNativeAndroid();
    scheduleNotificationSync();
    syncAndroidWidget(false);
    if (updateTimestamp) {
      window.ChronoV14?.scheduleDriveAutoSync?.();
    }
  }

  function sanitizeClassesArray(arr) {
    const validColors = new Set(SUBJECT_COLORS.map((c) => c.hex));
    return (Array.isArray(arr) ? arr : [])
      .filter((c) => c && typeof c === 'object' && c.name && c.startTime && c.endTime)
      .map((c) => ({
        id: typeof c.id === 'string' && c.id ? c.id : uid('cls'),
        day: Number.isInteger(Number(c.day)) && Number(c.day) >= 0 && Number(c.day) <= 6 ? Number(c.day) : 1,
        code: String(c.code || 'SUBJ').trim().toUpperCase().slice(0, 16),
        name: String(c.name || '').trim().slice(0, 80),
        startTime: normalizeTimeHHMM(String(c.startTime || '09:00'), '09:00'),
        endTime: normalizeTimeHHMM(String(c.endTime || '10:30'), '10:30'),
        room: String(c.room || '').trim().slice(0, 60),
        instructor: String(c.instructor || '').trim().slice(0, 60),
        color: validColors.has(c.color) ? c.color : '#06b6d4',
        isMock: Boolean(c.isMock),
      }));
  }

  function sanitizeTasksArray(arr) {
    return (Array.isArray(arr) ? arr : [])
      .filter((t) => t && typeof t === 'object' && t.title)
      .map((t) => ({
        id: typeof t.id === 'string' && t.id ? t.id : uid('tsk'),
        category: t.category === 'activity' ? 'activity' : 'assignment',
        title: String(t.title || '').trim().slice(0, 100),
        courseCode: String(t.courseCode || '').trim().toUpperCase().slice(0, 16),
        dueDate: String(t.dueDate || formatLocalDatetimeInput(new Date())).slice(0, 16),
        priority: t.priority === 'urgent' ? 'urgent' : 'normal',
        completed: Boolean(t.completed),
        note: String(t.note || '').trim().slice(0, 140),
        isMock: Boolean(t.isMock),
      }));
  }

  function sanitizeScoreLogsMap(rawScores) {
    const out = {};
    if (!rawScores || typeof rawScores !== 'object') return out;
    const validCats = new Set(['classwork', 'quiz', 'midterm', 'final']);
    Object.entries(rawScores).forEach(([k, arr]) => {
      if (!k || !Array.isArray(arr)) return;
      const code = String(k).trim().toUpperCase().slice(0, 16);
      out[code] = arr
        .filter((item) => item && typeof item === 'object' && item.label)
        .map((item) => ({
          id: typeof item.id === 'string' && item.id ? item.id : uid('sc'),
          label: String(item.label || '').trim().slice(0, 60),
          category: validCats.has(item.category) ? item.category : 'classwork',
          earned: Math.max(0, Math.min(1000, Number(item.earned) || 0)),
          max: item.max !== '' && item.max !== null && item.max !== undefined && Number(item.max) > 0
            ? Math.min(1000, Number(item.max))
            : null,
          weight: item.weight !== '' && item.weight !== null && item.weight !== undefined && Number(item.weight) > 0
            ? Math.min(100, Number(item.weight))
            : null,
          note: String(item.note || '').trim().slice(0, 100),
          createdAt: item.createdAt || new Date().toISOString(),
          isMock: Boolean(item.isMock),
        }));
    });
    return out;
  }

  function sanitizeCourseHubsMap(rawHubs) {
    const out = {};
    if (!rawHubs || typeof rawHubs !== 'object') return out;
    const validTypes = new Set(['drive', 'classroom', 'zoom', 'line', 'web']);
    Object.entries(rawHubs).forEach(([k, h]) => {
      if (!k || !h || typeof h !== 'object') return;
      const code = String(k).trim().toUpperCase().slice(0, 16);
      const links = (Array.isArray(h.links) ? h.links : [])
        .filter((l) => l && typeof l === 'object' && l.url)
        .map((l) => ({
          id: typeof l.id === 'string' && l.id ? l.id : uid('lnk'),
          label: String(l.label || 'Google Drive').trim().slice(0, 48),
          type: validTypes.has(l.type) ? l.type : 'drive',
          url: String(l.url || '').trim().slice(0, 300),
        }));
      out[code] = {
        notes: String(h.notes || '').slice(0, 1200),
        links,
      };
    });
    return out;
  }

  function sanitizeImportedData(raw) {
    const classes = sanitizeClassesArray(raw.classes);
    const tasks = sanitizeTasksArray(raw.tasks);
    const scoreLogs = sanitizeScoreLogsMap(raw.scoreLogs);
    const courseHubs = sanitizeCourseHubsMap(raw.courseHubs);
    const legacyMap = { amoled: 'black', campus: 'light', midnight: 'dark' };
    const validThemes = new Set([
      'amber', 'matcha', 'arctic', 'lavender', 'light', 'dark',
      'cyan', 'emerald', 'violet', 'black', 'sakura', 'sunset', 'ocean',
    ]);
    const mappedTheme = legacyMap[raw.theme] || raw.theme;
    const theme = validThemes.has(mappedTheme) ? mappedTheme : 'cyan';
    const appearance = raw.appearance && typeof raw.appearance === 'object' && !Array.isArray(raw.appearance)
      ? { ...raw.appearance }
      : null;

    const grades = raw.grades && typeof raw.grades === 'object' && !Array.isArray(raw.grades) ? raw.grades : {};
    const exams = Array.isArray(raw.exams)
      ? raw.exams
          .filter((ex) => ex && typeof ex === 'object' && ex.title)
          .map((ex) => ({
            id: typeof ex.id === 'string' && ex.id ? ex.id : uid('exm'),
            courseCode: String(ex.courseCode || '').trim().toUpperCase().slice(0, 24),
            title: String(ex.title || '').trim().slice(0, 120),
            examType: ['midterm', 'final', 'quiz', 'other'].includes(ex.examType) ? ex.examType : 'final',
            dateTime: String(ex.dateTime || '').trim().slice(0, 24),
            room: String(ex.room || '').trim().slice(0, 60),
            seat: String(ex.seat || '').trim().slice(0, 32),
            note: String(ex.note || '').trim().slice(0, 240),
          }))
      : [];
    const focusRaw = raw.focusStats && typeof raw.focusStats === 'object' ? raw.focusStats : {};
    const focusStats = {
      totalMinutes: Math.max(0, Number(focusRaw.totalMinutes) || 0),
      totalSessions: Math.max(0, Number(focusRaw.totalSessions) || 0),
      byDate: focusRaw.byDate && typeof focusRaw.byDate === 'object' && !Array.isArray(focusRaw.byDate) ? focusRaw.byDate : {},
      byCourse: focusRaw.byCourse && typeof focusRaw.byCourse === 'object' && !Array.isArray(focusRaw.byCourse) ? focusRaw.byCourse : {},
    };
    const semesters = raw.semesters && typeof raw.semesters === 'object' && Array.isArray(raw.semesters.list)
      ? raw.semesters
      : null;

    return {
      schemaVersion: SCHEMA_VERSION,
      lastUpdated: raw.lastUpdated || new Date().toISOString(),
      lastBackupAt: raw.lastBackupAt || null,
      classes,
      tasks,
      scoreLogs,
      courseHubs,
      grades,
      exams,
      focusStats,
      semesters,
      theme,
      appearance,
      notifications: sanitizeNotifications(raw.notifications),
      driveSync: sanitizeDriveSync(raw.driveSync),
    };
  }

  /* --------------------------------------------------------------------------
   * 6. SCHEDULE & COURSE QUERY ENGINE
   * -------------------------------------------------------------------------- */
  function getClassesForDay(dayId) {
    return appState.data.classes
      .filter((c) => Number(c.day) === Number(dayId))
      .sort((a, b) => {
        const diffStart = timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
        if (diffStart !== 0) return diffStart;
        return timeToMinutes(a.endTime) - timeToMinutes(b.endTime);
      });
  }

  function getCourseDays(courseCode) {
    if (!courseCode) return [];
    const upper = courseCode.toUpperCase();
    const daySet = new Set(
      appState.data.classes
        .filter((c) => c.code.toUpperCase() === upper)
        .map((c) => Number(c.day))
    );
    return DAYS.filter((d) => daySet.has(d.id)).map((d) => d.id);
  }

  function getUniqueCourses() {
    const map = new Map();
    for (const c of appState.data.classes) {
      const key = c.code.toUpperCase();
      if (!map.has(key)) {
        map.set(key, { code: key, name: c.name, color: c.color });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code));
  }

  function getCourseMeta(courseCode) {
    if (!courseCode) return null;
    const upper = courseCode.toUpperCase();
    const match = appState.data.classes.find((c) => c.code.toUpperCase() === upper);
    if (!match) return { code: upper, name: '', color: '#06b6d4' };
    return { code: match.code, name: match.name, color: match.color };
  }

  /**
   * Computes real-time class Hero Status with exact-second accuracy:
   * - 'live': Currently inside a class session right now
   * - 'next-today': Waiting for an upcoming class later today
   * - 'next-day': Finished today (or free day), shows next scheduled day's first class
   * - 'empty': No classes exist in the schedule at all
   */
  function computeLiveClassStatus(now = new Date()) {
    const todayDay = now.getDay();
    const nowSeconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    const todayClasses = getClassesForDay(todayDay);

    // 1. Check if currently inside a class
    for (const cls of todayClasses) {
      const startSec = timeToMinutes(cls.startTime) * 60;
      const endSec = timeToMinutes(cls.endTime) * 60;
      if (endSec > startSec && nowSeconds >= startSec && nowSeconds < endSec) {
        const totalSec = endSec - startSec;
        const elapsedSec = nowSeconds - startSec;
        const remainingSec = endSec - nowSeconds;
        const percent = Math.min(100, Math.max(0, (elapsedSec / totalSec) * 100));
        return {
          mode: 'live',
          key: `live:${cls.id}:${cls.startTime}:${cls.endTime}`,
          cls,
          percent,
          remainingSec,
          elapsedMin: Math.floor(elapsedSec / 60),
          totalMin: Math.round(totalSec / 60),
        };
      }
    }

    // 2. Check for next upcoming class later today (accurate waiting progress)
    let hasPrevClass = false;
    let prevEndSec = 0;
    for (const cls of todayClasses) {
      const startSec = timeToMinutes(cls.startTime) * 60;
      const endSec = timeToMinutes(cls.endTime) * 60;
      if (nowSeconds < startSec) {
        const waitSec = startSec - nowSeconds;
        let percent = 0;
        let waitSubtitle = 'รอเข้าเรียนคาบแรกของวัน';

        if (hasPrevClass && startSec > prevEndSec) {
          const gapTotal = startSec - prevEndSec;
          const gapElapsed = Math.max(0, nowSeconds - prevEndSec);
          percent = Math.min(100, Math.max(0, (gapElapsed / gapTotal) * 100));
          waitSubtitle = 'ช่วงพักระหว่างคาบ';
        } else if (waitSec <= 3600) {
          percent = Math.min(100, Math.max(0, ((3600 - waitSec) / 3600) * 100));
          waitSubtitle = 'ใกล้ถึงเวลาเข้าเรียน (ภายใน 1 ชม.)';
        } else {
          percent = Math.min(100, Math.max(0, (nowSeconds / Math.max(1, startSec)) * 100));
          waitSubtitle = 'รอเข้าเรียนคาบแรกของวัน';
        }

        return {
          mode: 'next-today',
          key: `next:${cls.id}:${cls.startTime}:${hasPrevClass ? 'gap' : 'first'}`,
          cls,
          percent,
          remainingSec: waitSec,
          waitSubtitle,
          hasPrevClass,
        };
      }
      hasPrevClass = true;
      prevEndSec = Math.max(prevEndSec, endSec);
    }

    // 3. Look ahead up to 7 days for the next scheduled class
    for (let offset = 1; offset <= 7; offset++) {
      const checkDay = (todayDay + offset) % 7;
      const list = getClassesForDay(checkDay);
      if (list.length > 0) {
        const nextCls = list[0];
        const [h, m] = normalizeTimeHHMM(nextCls.startTime).split(':').map(Number);
        const targetDate = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() + offset,
          h || 0,
          m || 0,
          0,
          0
        );
        const waitSec = Math.max(0, Math.floor((targetDate.getTime() - now.getTime()) / 1000));
        return {
          mode: 'next-day',
          key: `future:${checkDay}:${nextCls.id}:${nextCls.startTime}`,
          cls: nextCls,
          offsetDays: offset,
          hadClassesToday: todayClasses.length > 0,
          dayInfo: getDayInfo(checkDay),
          remainingSec: waitSec,
        };
      }
    }

    return { mode: 'empty', key: 'empty' };
  }

  /* --------------------------------------------------------------------------
   * 7. RENDER ENGINE — TODAY / OVERVIEW VIEW
   * -------------------------------------------------------------------------- */
  function renderTodayHeader(now = new Date()) {
    $('#today-greeting').textContent = getGreetingThai(now.getHours());
    $('#today-date').textContent = formatThaiDateFull(now);
    $('#live-clock').textContent = `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
    $('#live-day-short').textContent = `${getDayInfo(now.getDay()).en} • LIVE`;
  }

  /**
   * Renders or smoothly ticks the Hero Card.
   * Returns true if the hero state transitioned (e.g. waiting -> live or live -> next).
   */
  function renderHeroCard(now = new Date(), forceRender = false) {
    if (document.documentElement.dataset.v20 === '1' && window.ChronoV20?.renderHero) {
      window.ChronoV20.renderHero(now);
      return false;
    }
    const status = computeLiveClassStatus(now);
    const container = $('#hero-card-container');
    const stateChanged = appState.heroKey !== status.key;

    // Fast path: update only dynamic countdown numbers & progress bar without thrashing DOM
    if (!forceRender && !stateChanged) {
      const countdownEl = $('#hero-countdown');
      const progressEl = $('#hero-progress-bar');
      const pctEl = $('#hero-progress-pct');
      const elapsedEl = $('#hero-elapsed-label');
      const waitSubEl = $('#hero-wait-subtitle');

      if (status.mode === 'live') {
        if (countdownEl) countdownEl.textContent = formatCountdownHMS(status.remainingSec);
        if (progressEl) progressEl.style.width = `${status.percent.toFixed(2)}%`;
        if (pctEl) pctEl.textContent = `${Math.round(status.percent)}%`;
        if (elapsedEl) elapsedEl.textContent = `เรียนไปแล้ว ${status.elapsedMin} / ${status.totalMin} นาที`;
      } else if (status.mode === 'next-today') {
        if (countdownEl) countdownEl.textContent = formatCountdownHMS(status.remainingSec);
        if (progressEl) progressEl.style.width = `${status.percent.toFixed(2)}%`;
        if (waitSubEl) waitSubEl.textContent = status.waitSubtitle;
      } else if (status.mode === 'next-day' && countdownEl) {
        countdownEl.textContent = formatCountdownWithDays(status.remainingSec);
      }
      return false;
    }

    appState.heroKey = status.key;

    if (status.mode === 'live') {
      const { cls, percent, remainingSec, elapsedMin, totalMin } = status;
      const accent = cls.color || '#06b6d4';
      container.innerHTML = `
        <article class="glass-hero rounded-3xl p-5" style="border-color: ${hexToRgba(accent, 0.35)}">
          <div class="pointer-events-none absolute -top-12 -right-12 w-40 h-40 rounded-full blur-3xl opacity-25" style="background: ${accent}"></div>

          <div class="relative z-10 space-y-4">
            <!-- Status Top Bar -->
            <div class="flex items-center justify-between gap-2">
              <span class="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wide bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                <span class="live-dot w-2 h-2 rounded-full bg-cyan-400"></span>
                <span>กำลังเรียนอยู่ตอนนี้</span>
              </span>
              <span class="font-mono-num text-xs font-semibold px-2.5 py-1 rounded-lg border" style="background:${hexToRgba(accent, 0.14)}; color:${accent}; border-color:${hexToRgba(accent, 0.32)}">
                ${escapeHtml(cls.code)}
              </span>
            </div>

            <!-- Subject Details -->
            <div>
              <h2 class="text-lg font-bold text-zinc-50 leading-snug">
                ${escapeHtml(cls.name)}
              </h2>
              <div class="flex flex-wrap items-center gap-x-3.5 gap-y-1 mt-2 text-xs text-zinc-400">
                <span class="inline-flex items-center gap-1.5 font-mono-num text-zinc-200">
                  <i data-lucide="clock" class="w-3.5 h-3.5 text-cyan-400"></i>
                  ${escapeHtml(cls.startTime)} – ${escapeHtml(cls.endTime)}
                </span>
                ${cls.room ? `
                  <span class="inline-flex items-center gap-1">
                    <i data-lucide="map-pin" class="w-3.5 h-3.5 text-zinc-500"></i>
                    ${escapeHtml(cls.room)}
                  </span>` : ''}
                ${cls.instructor ? `
                  <span class="inline-flex items-center gap-1">
                    <i data-lucide="user" class="w-3.5 h-3.5 text-zinc-500"></i>
                    ${escapeHtml(cls.instructor)}
                  </span>` : ''}
              </div>
            </div>

            <!-- Countdown & Progress Bar -->
            <div class="pt-1 space-y-2">
              <div class="flex items-end justify-between gap-2">
                <div>
                  <div class="text-[11px] text-zinc-400">เหลือเวลาเรียนอีก</div>
                  <div id="hero-countdown" class="font-mono-num text-2xl font-bold tracking-tight text-zinc-50 leading-tight">
                    ${formatCountdownHMS(remainingSec)}
                  </div>
                </div>
                <div class="text-right">
                  <div id="hero-progress-pct" class="font-mono-num text-sm font-semibold" style="color: ${accent}">
                    ${Math.round(percent)}%
                  </div>
                  <div id="hero-elapsed-label" class="text-[10px] font-mono-num text-zinc-400">
                    เรียนไปแล้ว ${elapsedMin} / ${totalMin} นาที
                  </div>
                </div>
              </div>

              <div class="h-2 w-full rounded-full bg-zinc-800/90 overflow-hidden p-[1px]">
                <div
                  id="hero-progress-bar"
                  class="progress-fill h-full rounded-full"
                  style="width: ${percent.toFixed(2)}%; background: linear-gradient(90deg, ${accent}, #22d3ee); box-shadow: 0 0 14px ${hexToRgba(accent, 0.6)}"
                ></div>
              </div>
            </div>
          </div>
        </article>
      `;
    } else if (status.mode === 'next-today') {
      const { cls, percent, remainingSec, waitSubtitle } = status;
      const accent = cls.color || '#06b6d4';
      container.innerHTML = `
        <article class="glass-hero rounded-3xl p-5" style="border-color: ${hexToRgba(accent, 0.28)}">
          <div class="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full blur-3xl opacity-20" style="background: ${accent}"></div>

          <div class="relative z-10 space-y-4">
            <div class="flex items-center justify-between gap-2">
              <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <i data-lucide="timer" class="w-3.5 h-3.5"></i>
                <span>รอเข้าเรียน • วิชาถัดไปวันนี้</span>
              </span>
              <span class="font-mono-num text-xs font-semibold px-2.5 py-1 rounded-lg border" style="background:${hexToRgba(accent, 0.14)}; color:${accent}; border-color:${hexToRgba(accent, 0.3)}">
                ${escapeHtml(cls.code)}
              </span>
            </div>

            <div>
              <h2 class="text-lg font-bold text-zinc-50 leading-snug">
                ${escapeHtml(cls.name)}
              </h2>
              <div class="flex flex-wrap items-center gap-x-3.5 gap-y-1 mt-2 text-xs text-zinc-400">
                <span class="inline-flex items-center gap-1.5 font-mono-num text-zinc-200">
                  <i data-lucide="clock" class="w-3.5 h-3.5 text-amber-400"></i>
                  ${escapeHtml(cls.startTime)} – ${escapeHtml(cls.endTime)}
                </span>
                ${cls.room ? `
                  <span class="inline-flex items-center gap-1">
                    <i data-lucide="map-pin" class="w-3.5 h-3.5 text-zinc-500"></i>
                    ${escapeHtml(cls.room)}
                  </span>` : ''}
                ${cls.instructor ? `
                  <span class="inline-flex items-center gap-1">
                    <i data-lucide="user" class="w-3.5 h-3.5 text-zinc-500"></i>
                    ${escapeHtml(cls.instructor)}
                  </span>` : ''}
              </div>
            </div>

            <div class="pt-1 space-y-2">
              <div class="flex items-end justify-between gap-2">
                <div>
                  <div class="text-[11px] text-zinc-400">เริ่มเรียนในอีก</div>
                  <div id="hero-countdown" class="font-mono-num text-2xl font-bold tracking-tight text-amber-300 leading-tight">
                    ${formatCountdownHMS(remainingSec)}
                  </div>
                </div>
                <div class="text-right">
                  <div class="font-mono-num text-xs font-semibold text-zinc-200">
                    เริ่ม ${escapeHtml(cls.startTime)} น.
                  </div>
                  <div class="text-[10px] text-zinc-500 font-mono-num">
                    ระยะเวลา ${formatDurationThai(cls.startTime, cls.endTime)}
                  </div>
                </div>
              </div>

              <div class="h-1.5 w-full rounded-full bg-zinc-800/90 overflow-hidden">
                <div
                  id="hero-progress-bar"
                  class="progress-fill h-full rounded-full"
                  style="width: ${percent.toFixed(2)}%; background: linear-gradient(90deg, #f59e0b, ${accent});"
                ></div>
              </div>
              <div id="hero-wait-subtitle" class="text-[10px] text-zinc-500">
                ${escapeHtml(waitSubtitle)}
              </div>
            </div>
          </div>
        </article>
      `;
    } else if (status.mode === 'next-day') {
      const { cls, offsetDays, hadClassesToday, dayInfo, remainingSec } = status;
      const accent = cls.color || '#06b6d4';
      const countdownDisplay = formatCountdownWithDays(remainingSec);
      const dayLabel = offsetDays === 1 ? 'พรุ่งนี้' : dayInfo.full;

      container.innerHTML = `
        <article class="glass-hero rounded-3xl p-5">
          <div class="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full blur-3xl opacity-15" style="background: ${accent}"></div>

          <div class="relative z-10 space-y-3.5">
            <div class="flex items-center justify-between gap-2">
              <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                <i data-lucide="check-circle-2" class="w-3.5 h-3.5"></i>
                <span>${hadClassesToday ? 'เรียนครบทุกคาบวันนี้แล้ว' : 'ไม่มีคาบเรียนวันนี้'}</span>
              </span>
              <span class="font-mono-num text-[11px] text-zinc-400">FREE TIME</span>
            </div>

            <div class="rounded-2xl bg-black/35 border border-white/[0.07] p-3.5 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-[11px] text-zinc-400">คาบถัดไป (${escapeHtml(dayLabel)})</span>
                  <span class="font-mono-num text-[11px] font-semibold px-1.5 py-0.5 rounded" style="background:${hexToRgba(accent, 0.16)}; color:${accent}">
                    ${escapeHtml(cls.code)}
                  </span>
                </div>
                <div class="text-sm font-semibold text-zinc-100 truncate">
                  ${escapeHtml(cls.name)}
                </div>
                <div class="text-xs text-zinc-400 mt-1 flex items-center gap-2.5 font-mono-num">
                  <span>${escapeHtml(cls.startTime)} – ${escapeHtml(cls.endTime)}</span>
                  ${cls.room ? `<span class="font-sans text-zinc-500 truncate">• ${escapeHtml(cls.room)}</span>` : ''}
                </div>
              </div>
              <div class="text-right shrink-0">
                <div class="text-[10px] text-zinc-500">เริ่มในอีก</div>
                <div id="hero-countdown" class="font-mono-num text-xs font-semibold text-cyan-300">
                  ${countdownDisplay}
                </div>
              </div>
            </div>
          </div>
        </article>
      `;
    } else {
      container.innerHTML = `
        <article class="glass-hero rounded-3xl p-5 text-center space-y-3">
          <div class="w-11 h-11 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 mx-auto flex items-center justify-center">
            <i data-lucide="calendar-plus" class="w-5 h-5"></i>
          </div>
          <div>
            <h2 class="text-base font-semibold text-zinc-100">ยังไม่มีตารางเรียนในระบบ</h2>
            <p class="text-xs text-zinc-400 mt-1">เพิ่มรายวิชาแรกของคุณเพื่อเปิดใช้งานสถานะเรียนแบบ Real-time</p>
          </div>
          <button
            type="button"
            data-quick-add-class="true"
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500 text-zinc-950 text-xs font-semibold hover:bg-cyan-400 active:scale-95 transition"
          >
            <i data-lucide="plus" class="w-4 h-4"></i>
            <span>เพิ่มวิชาเรียน</span>
          </button>
        </article>
      `;
    }

    refreshIcons();
    return stateChanged;
  }

  function renderTodayOverview() {
    const now = new Date();
    const todayClasses = getClassesForDay(now.getDay());
    const pendingTasks = appState.data.tasks.filter((t) => !t.completed);
    const pendingAssignments = pendingTasks.filter((t) => t.category === 'assignment');

    // Upcoming within next 48 hours (plus overdue uncompleted items so nothing slips!)
    const cutoff48h = now.getTime() + 48 * 3600 * 1000;
    const upcoming48h = pendingTasks
      .filter((t) => {
        const dt = parseLocalDatetime(t.dueDate);
        return dt && dt.getTime() <= cutoff48h;
      })
      .sort((a, b) => {
        const da = parseLocalDatetime(a.dueDate)?.getTime() || 0;
        const db = parseLocalDatetime(b.dueDate)?.getTime() || 0;
        return da - db;
      });

    // Update quick stats
    $('#stat-classes-today').textContent = todayClasses.length;
    $('#stat-pending-assignments').textContent = pendingAssignments.length;
    $('#stat-due-48h').textContent = upcoming48h.length;

    // Render Upcoming 48h list (keep Today scannable: top 1 priority task + compact 'view all' pill)
    const upcomingContainer = $('#today-upcoming-list');
    if (upcoming48h.length === 0) {
      upcomingContainer.innerHTML = `
        <div class="glass-card rounded-2xl p-5 text-center space-y-2">
          <div class="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 mx-auto flex items-center justify-center">
            <i data-lucide="sparkles" class="w-5 h-5"></i>
          </div>
          <p class="text-sm font-medium text-zinc-200">เคลียร์หมดแล้วใน 48 ชั่วโมงนี้</p>
          <p class="text-xs text-zinc-500">ไม่มีงานด่วนหรือกิจกรรมที่ใกล้ถึงกำหนดส่ง</p>
        </div>
      `;
    } else {
      const moreCount = upcoming48h.length - 1;
      upcomingContainer.innerHTML =
        renderTaskCardHTML(upcoming48h[0], true) +
        (moreCount > 0
          ? `<button type="button" data-jump-tab="tasks" class="w-full glass-card rounded-2xl px-4 py-2.5 flex items-center justify-between text-xs font-semibold active:scale-[0.99] transition" style="color:var(--muted);">
               <span>และอีก <strong style="color:var(--ink);">${moreCount}</strong> รายการใน 48 ชม.</span>
               <span class="accent-text inline-flex items-center gap-0.5">ดูทั้งหมด <i data-lucide="chevron-right" class="w-3.5 h-3.5"></i></span>
             </button>`
          : '');
    }

    // Render Today's Mini Schedule Timeline
    const miniContainer = $('#today-schedule-mini');
    if (document.documentElement.dataset.v20 === '1' && window.ChronoV20?.renderTodayMini) {
      window.ChronoV20.renderTodayMini(now);
    } else if (todayClasses.length === 0) {
      miniContainer.innerHTML = `
        <div class="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-zinc-400">
              <i data-lucide="coffee" class="w-4 h-4"></i>
            </div>
            <div>
              <p class="text-xs font-medium text-zinc-200">วันนี้ไม่มีคาบเรียน</p>
              <p class="text-[11px] text-zinc-500">เหมาะสำหรับเคลียร์งานค้างหรือพักผ่อน</p>
            </div>
          </div>
          <button type="button" data-quick-add-class="true" class="text-xs text-cyan-400 font-medium px-2.5 py-1.5 rounded-lg bg-cyan-500/10">
            + เพิ่ม
          </button>
        </div>
      `;
    } else {
      const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
      const nextUpcoming = todayClasses.find((c) => nowSec < timeToMinutes(c.startTime) * 60);
      miniContainer.innerHTML = todayClasses
        .map((cls) => {
          const startSec = timeToMinutes(cls.startTime) * 60;
          const endSec = timeToMinutes(cls.endTime) * 60;
          const isLive = nowSec >= startSec && nowSec < endSec;
          const isPast = nowSec >= endSec;
          const isNext = !isLive && nextUpcoming && nextUpcoming.id === cls.id;
          return `
            <div
              data-open-course-hub="${escapeHtml(cls.code)}"
              class="glass-card rounded-2xl px-3.5 py-3 flex items-center gap-3 cursor-pointer transition hover:border-white/15 active:scale-[0.99] ${isPast ? 'opacity-50' : ''}"
            >
              <span class="w-1 h-9 rounded-full shrink-0" style="background:${cls.color}; box-shadow: 0 0 10px ${hexToRgba(cls.color, 0.55)}"></span>
              <div class="font-mono-num text-xs text-zinc-300 shrink-0 w-[86px]">
                <div class="font-semibold text-zinc-100">${escapeHtml(cls.startTime)}</div>
                <div class="text-[10px] text-zinc-500">${escapeHtml(cls.endTime)}</div>
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5">
                  <span class="font-mono-num text-[11px] font-semibold" style="color:${cls.color}">${escapeHtml(cls.code)}</span>
                  ${isLive ? '<span class="text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300">LIVE</span>' : ''}
                  ${isNext ? '<span class="text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">NEXT</span>' : ''}
                  ${isPast ? '<span class="text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-500">DONE</span>' : ''}
                </div>
                <div class="text-xs font-medium text-zinc-100 truncate mt-0.5">${escapeHtml(cls.name)}</div>
                ${cls.room ? `<div class="text-[11px] text-zinc-500 truncate">${escapeHtml(cls.room)}</div>` : ''}
              </div>
              <i data-lucide="chevron-right" class="w-4 h-4 text-zinc-600 shrink-0"></i>
            </div>
          `;
        })
        .join('');
    }

    refreshIcons();
  }

  /* --------------------------------------------------------------------------
   * 8. RENDER ENGINE — CLASS SCHEDULE VIEW
   * -------------------------------------------------------------------------- */
  function renderScheduleView() {
    const todayDay = new Date().getDay();
    const selDay = appState.selectedDay;

    // Day selector strip (Mon - Sun)
    const dayStrip = $('#day-selector');
    dayStrip.innerHTML = DAYS.map((d) => {
      const isSelected = d.id === selDay;
      const isToday = d.id === todayDay;
      const hasClasses = getClassesForDay(d.id).length > 0;

      const baseClass = isSelected
        ? 'bg-cyan-500 text-zinc-950 font-bold shadow-[0_6px_20px_-4px_rgba(6,182,212,0.65)]'
        : isToday
        ? 'bg-cyan-500/[0.12] text-cyan-300 border border-cyan-500/35 font-semibold'
        : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/5';

      const dotColor = hasClasses
        ? isSelected
          ? 'bg-white'
          : 'bg-cyan-400'
        : 'bg-transparent';

      return `
        <button
          type="button"
          role="tab"
          aria-selected="${isSelected}"
          data-select-day="${d.id}"
          class="relative flex flex-col items-center justify-center py-2 rounded-xl transition active:scale-95 ${baseClass}"
        >
          <span class="text-xs leading-none">${d.short}</span>
          <span class="w-1 h-1 rounded-full mt-1.5 ${dotColor}"></span>
        </button>
      `;
    }).join('');

    // Selected day meta header
    const dayInfo = getDayInfo(selDay);
    const dayClasses = getClassesForDay(selDay);
    $('#schedule-selected-label').textContent = dayInfo.full;
    $('#schedule-day-count').textContent = `${dayClasses.length} คาบ`;

    const isViewingToday = selDay === todayDay;
    $('#schedule-today-badge').classList.toggle('hidden', !isViewingToday);
    $('#btn-jump-today-day').classList.toggle('hidden', isViewingToday);

    // Class cards list
    const listEl = $('#schedule-list');
    if (dayClasses.length === 0) {
      listEl.innerHTML = `
        <div class="glass-card rounded-3xl p-8 text-center space-y-3">
          <div class="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/10 text-zinc-400 mx-auto flex items-center justify-center">
            <i data-lucide="calendar-off" class="w-5 h-5"></i>
          </div>
          <div>
            <p class="text-sm font-semibold text-zinc-200">ไม่มีตารางเรียนใน${escapeHtml(dayInfo.full)}</p>
            <p class="text-xs text-zinc-500 mt-1">กดปุ่มด้านล่างเพื่อเพิ่มรายวิชาสำหรับวันนี้</p>
          </div>
          <button
            type="button"
            data-quick-add-class="true"
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 text-xs font-semibold hover:bg-cyan-500/25 active:scale-95 transition"
          >
            <i data-lucide="plus" class="w-4 h-4"></i>
            <span>เพิ่มวิชาใน${escapeHtml(dayInfo.full)}</span>
          </button>
        </div>
      `;
      refreshIcons();
      return;
    }

    const now = new Date();
    const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    const nextUpcomingToday = isViewingToday
      ? dayClasses.find((c) => nowSec < timeToMinutes(c.startTime) * 60)
      : null;

    listEl.innerHTML = dayClasses
      .map((cls) => {
        const startSec = timeToMinutes(cls.startTime) * 60;
        const endSec = timeToMinutes(cls.endTime) * 60;
        const isLive = isViewingToday && nowSec >= startSec && nowSec < endSec;
        const isNext = isViewingToday && !isLive && nextUpcomingToday && nextUpcomingToday.id === cls.id;
        const accent = cls.color || '#06b6d4';
        const courseDays = getCourseDays(cls.code);
        const multiDaysLabel = courseDays.length > 1
          ? courseDays.map((d) => getDayInfo(d).short).join(' · ')
          : '';

        return `
          <article
            class="glass-card relative overflow-hidden rounded-2xl p-4 pl-5 transition hover:border-white/15"
            style="${isLive ? `border-color: ${hexToRgba(accent, 0.45)};` : ''}"
          >
            <!-- Left Vertical Neon Subject Accent Bar -->
            <span
              class="absolute left-0 top-3 bottom-3 w-1 rounded-r-full"
              style="background: ${accent}; box-shadow: 0 0 12px ${hexToRgba(accent, 0.7)};"
            ></span>

            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0 flex-1 cursor-pointer" data-open-course-hub="${escapeHtml(cls.code)}">
                <div class="flex items-center flex-wrap gap-2 mb-1.5">
                  <span
                    class="font-mono-num text-xs font-bold px-2 py-0.5 rounded-lg border"
                    style="background:${hexToRgba(accent, 0.14)}; color:${accent}; border-color:${hexToRgba(accent, 0.3)}"
                  >
                    ${escapeHtml(cls.code)}
                  </span>
                  <span class="font-mono-num text-xs text-zinc-200 font-medium inline-flex items-center gap-1">
                    <i data-lucide="clock" class="w-3.5 h-3.5 text-zinc-500"></i>
                    ${escapeHtml(cls.startTime)} – ${escapeHtml(cls.endTime)}
                  </span>
                  <span class="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-zinc-400">
                    ${formatDurationThai(cls.startTime, cls.endTime)}
                  </span>
                  ${multiDaysLabel ? `
                    <span class="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-zinc-300 border border-white/10" title="วันที่มีสอนวิชานี้">
                      ${escapeHtml(multiDaysLabel)}
                    </span>` : ''}
                  ${isLive ? `
                    <span class="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/35">
                      <span class="w-1.5 h-1.5 rounded-full bg-cyan-400 live-dot"></span>
                      กำลังเรียน
                    </span>` : ''}
                  ${isNext ? `
                    <span class="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      รอเข้าเรียน
                    </span>` : ''}
                </div>

                <h3 class="text-[15px] font-semibold text-zinc-50 leading-snug">
                  ${escapeHtml(cls.name)}
                </h3>

                <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2.5 text-xs text-zinc-400">
                  <span class="inline-flex items-center gap-1.5">
                    <i data-lucide="map-pin" class="w-3.5 h-3.5 text-zinc-500 shrink-0"></i>
                    <span>${escapeHtml(cls.room || 'ไม่ระบุห้องเรียน')}</span>
                  </span>
                  <span class="inline-flex items-center gap-1.5">
                    <i data-lucide="user" class="w-3.5 h-3.5 text-zinc-500 shrink-0"></i>
                    <span>${escapeHtml(cls.instructor || 'ไม่ระบุอาจารย์')}</span>
                  </span>
                  ${(() => {
                    const links = appState.data.courseHubs?.[cls.code.toUpperCase()]?.links || [];
                    const driveLink = links.find((l) => l.type === 'drive') || links[0];
                    if (!driveLink) return '';
                    return `
                      <a
                        href="${escapeHtml(driveLink.url)}"
                        target="_blank"
                        rel="noopener noreferrer"
                        onclick="event.stopPropagation()"
                        class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-500/15 border border-blue-500/30 text-blue-300 text-[10px] font-semibold hover:bg-blue-500/25 transition"
                      >
                        <i data-lucide="hard-drive" class="w-3 h-3"></i>
                        <span>${driveLink.type === 'drive' ? 'Drive' : escapeHtml(driveLink.label.slice(0, 14))}</span>
                        <i data-lucide="external-link" class="w-2.5 h-2.5"></i>
                      </a>
                    `;
                  })()}
                </div>
              </div>

              <!-- Quick Edit / Delete Actions -->
              <div class="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  data-edit-class="${escapeHtml(cls.id)}"
                  aria-label="แก้ไขรายวิชา"
                  class="w-8 h-8 rounded-xl bg-white/[0.04] hover:bg-white/10 text-zinc-400 hover:text-zinc-100 flex items-center justify-center transition"
                >
                  <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                </button>
                <button
                  type="button"
                  data-delete-class="${escapeHtml(cls.id)}"
                  aria-label="ลบรายวิชา"
                  class="w-8 h-8 rounded-xl bg-white/[0.04] hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 flex items-center justify-center transition"
                >
                  <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    window.ChronoV14?.renderWeeklyGrid?.();
    refreshIcons();
  }

  /* --------------------------------------------------------------------------
   * 9. RENDER ENGINE — TASKS & ACTIVITIES VIEW
   * -------------------------------------------------------------------------- */
  function renderTaskCardHTML(task, compact = false) {
    const isAssignment = task.category === 'assignment';
    const isUrgent = task.priority === 'urgent';
    const course = getCourseMeta(task.courseCode);
    const dueBadge = getRelativeDueBadge(task.dueDate, task.completed);

    const catStyle = isAssignment
      ? 'bg-violet-500/15 text-violet-300 border-violet-500/30'
      : 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    const catLabel = isAssignment ? 'งาน/การบ้าน' : 'กิจกรรม';

    const toneMap = {
      rose: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
      amber: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      cyan: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
      emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      zinc: 'bg-white/5 text-zinc-400 border-white/10',
    };

    const checkAccent = isAssignment ? '#8b5cf6' : '#f59e0b';

    return `
      <article
        data-task-card="${escapeHtml(task.id)}"
        class="task-card glass-card rounded-2xl p-3.5 flex items-start gap-3 ${task.completed ? 'task-completed' : ''}"
      >
        <!-- Tactile Animated Checkbox -->
        <button
          type="button"
          data-toggle-task="${escapeHtml(task.id)}"
          aria-label="${task.completed ? 'ยกเลิกเครื่องหมายเสร็จแล้ว' : 'ทำเครื่องหมายว่าเสร็จแล้ว'}"
          class="custom-check mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
            task.completed ? 'checked text-zinc-950' : 'border-zinc-600 bg-black/40 hover:border-zinc-400'
          }"
          style="${
            task.completed
              ? `background:${checkAccent}; border-color:${checkAccent}; box-shadow: 0 0 12px ${hexToRgba(checkAccent, 0.55)};`
              : ''
          }"
        >
          ${task.completed ? '<i data-lucide="check" class="w-3.5 h-3.5 stroke-[3]"></i>' : ''}
        </button>

        <!-- Content -->
        <div class="min-w-0 flex-1">
          <!-- Meta Pills -->
          <div class="flex items-center flex-wrap gap-1.5 mb-1.5">
            <span class="text-[10px] font-semibold px-2 py-0.5 rounded-md border ${catStyle}">
              ${catLabel}
            </span>

            ${course ? `
              <span
                class="font-mono-num text-[10px] font-semibold px-2 py-0.5 rounded-md border inline-flex items-center gap-1"
                style="background:${hexToRgba(course.color, 0.12)}; color:${course.color}; border-color:${hexToRgba(course.color, 0.28)}"
              >
                <span class="w-1.5 h-1.5 rounded-full" style="background:${course.color}"></span>
                ${escapeHtml(course.code)}
              </span>` : ''}

            ${isUrgent && !task.completed ? `
              <span class="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-300 border border-rose-500/35 inline-flex items-center gap-1">
                <i data-lucide="alert-circle" class="w-3 h-3"></i>
                ด่วนมาก
              </span>` : ''}
          </div>

          <!-- Title with Smooth Multi-line Strikethrough -->
          <h3 class="text-sm font-medium text-zinc-100 leading-snug break-words">
            <span class="task-title-text">${escapeHtml(task.title)}</span>
          </h3>

          ${!compact && task.note ? `
            <p class="text-xs text-zinc-400 mt-1 leading-relaxed line-clamp-2">
              ${escapeHtml(task.note)}
            </p>` : ''}

          <!-- Footer Due Date & Relative Countdown -->
          <div class="flex items-center flex-wrap gap-2 mt-2">
            <span class="font-mono-num text-[11px] text-zinc-400 inline-flex items-center gap-1">
              <i data-lucide="calendar-clock" class="w-3 h-3 text-zinc-500"></i>
              ${formatTaskDueShort(task.dueDate)}
            </span>
            <span class="font-mono-num text-[10px] font-medium px-2 py-0.5 rounded-full border ${toneMap[dueBadge.tone]}">
              ${dueBadge.text}
            </span>
          </div>
        </div>

        <!-- Edit / Delete Controls -->
        ${!compact ? `
          <div class="flex flex-col gap-1 shrink-0">
            <button
              type="button"
              data-edit-task="${escapeHtml(task.id)}"
              aria-label="แก้ไขรายการ"
              class="w-7 h-7 rounded-lg bg-white/[0.04] hover:bg-white/10 text-zinc-400 hover:text-zinc-100 flex items-center justify-center transition"
            >
              <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
            </button>
            <button
              type="button"
              data-delete-task="${escapeHtml(task.id)}"
              aria-label="ลบรายการ"
              class="w-7 h-7 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 flex items-center justify-center transition"
            >
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>
          </div>` : `
          <button
            type="button"
            data-edit-task="${escapeHtml(task.id)}"
            aria-label="แก้ไขรายการ"
            class="w-7 h-7 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-white/5 flex items-center justify-center shrink-0 transition"
          >
            <i data-lucide="more-vertical" class="w-4 h-4"></i>
          </button>`}
      </article>
    `;
  }

  function renderTasksView() {
    // Update category segmented tab styles
    $$('.task-cat-btn').forEach((btn) => {
      const active = btn.dataset.taskCat === appState.taskCategoryFilter;
      btn.className = `task-cat-btn py-2 px-2 rounded-xl text-xs font-medium transition text-center flex items-center justify-center gap-1.5 ${
        active
          ? 'bg-white/[0.12] text-zinc-50 font-semibold shadow-sm border border-white/10'
          : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
      }`;
    });

    // Update status filter chips
    $$('.task-status-btn').forEach((btn) => {
      const active = btn.dataset.taskStatus === appState.taskStatusFilter;
      btn.className = `task-status-btn px-3 py-1.5 rounded-full text-xs font-medium border transition shrink-0 ${
        active
          ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
          : 'bg-white/[0.03] border-white/10 text-zinc-400 hover:text-zinc-200'
      }`;
    });

    // Filter tasks
    const filtered = appState.data.tasks
      .filter((t) => {
        if (appState.taskCategoryFilter !== 'all' && t.category !== appState.taskCategoryFilter) {
          return false;
        }
        if (appState.taskStatusFilter === 'pending' && t.completed) return false;
        if (appState.taskStatusFilter === 'completed' && !t.completed) return false;
        return true;
      })
      .sort((a, b) => {
        // Pending first, then completed; within group sort by dueDate ascending (urgent tiebreaker)
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const da = parseLocalDatetime(a.dueDate)?.getTime() || Infinity;
        const db = parseLocalDatetime(b.dueDate)?.getTime() || Infinity;
        if (da !== db) return da - db;
        return (b.priority === 'urgent' ? 1 : 0) - (a.priority === 'urgent' ? 1 : 0);
      });

    $('#tasks-visible-count').textContent = `${filtered.length} รายการ`;

    const container = $('#tasks-list');
    if (filtered.length === 0) {
      const emptyLabel = appState.taskStatusFilter === 'completed'
        ? 'ยังไม่มีรายการที่ทำเสร็จแล้ว'
        : 'ไม่มีรายการในหมวดหมู่นี้';
      container.innerHTML = `
        <div class="glass-card rounded-3xl p-8 text-center space-y-3">
          <div class="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/10 text-zinc-400 mx-auto flex items-center justify-center">
            <i data-lucide="check-circle" class="w-5 h-5"></i>
          </div>
          <div>
            <p class="text-sm font-semibold text-zinc-200">${emptyLabel}</p>
            <p class="text-xs text-zinc-500 mt-1">กดปุ่ม + เพื่อเพิ่มงานการบ้านหรือกิจกรรมใหม่</p>
          </div>
          <button
            type="button"
            data-quick-add-task="true"
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-500/15 border border-violet-500/35 text-violet-300 text-xs font-semibold hover:bg-violet-500/25 active:scale-95 transition"
          >
            <i data-lucide="plus" class="w-4 h-4"></i>
            <span>เพิ่มงาน / กิจกรรม</span>
          </button>
        </div>
      `;
    } else {
      container.innerHTML = filtered.map((t) => renderTaskCardHTML(t, false)).join('');
    }

    refreshIcons();
  }

  /* --------------------------------------------------------------------------
   * 10. RENDER ENGINE — SETTINGS & NAV BADGES
   * -------------------------------------------------------------------------- */
  function renderSettingsView() {
    const classCount = appState.data.classes.length;
    const taskCount = appState.data.tasks.length;
    const rawStr = localStorage.getItem(STORAGE_KEY) || '';
    const sizeKb = Math.max(0.1, (new Blob([rawStr]).size / 1024)).toFixed(1);

    $('#settings-class-count').textContent = classCount;
    $('#settings-task-count').textContent = taskCount;
    $('#settings-storage-size').textContent = `${sizeKb} KB`;

    // Last updated & Last backup
    const updated = new Date(appState.data.lastUpdated);
    if (!Number.isNaN(updated.getTime())) {
      $('#last-updated-label').textContent =
        `อัปเดตล่าสุด: ${formatThaiDateFull(updated)} ${pad2(updated.getHours())}:${pad2(updated.getMinutes())}`;
    }
    const backupLbl = $('#last-backup-label');
    if (backupLbl) {
      const bDt = appState.data.lastBackupAt ? new Date(appState.data.lastBackupAt) : null;
      if (bDt && !Number.isNaN(bDt.getTime())) {
        backupLbl.textContent = `สำรอง: ${bDt.getDate()}/${bDt.getMonth() + 1} ${pad2(bDt.getHours())}:${pad2(bDt.getMinutes())}`;
        backupLbl.className = 'shrink-0 text-emerald-400';
      } else {
        backupLbl.textContent = 'สำรอง: ยังไม่เคย';
        backupLbl.className = 'shrink-0 text-zinc-400';
      }
    }

    // Mock data count (classes + tasks + mock scoreLogs)
    const mockClasses = appState.data.classes.filter((c) => c.isMock).length;
    const mockTasks = appState.data.tasks.filter((t) => t.isMock).length;
    const mockScores = Object.values(appState.data.scoreLogs || {})
      .flat()
      .filter((s) => s && s.isMock).length;
    const totalMock = mockClasses + mockTasks + mockScores;

    $('#mock-count-pill').textContent = `${totalMock} รายการ`;
    const btnClearMock = $('#btn-clear-mock');
    if (totalMock === 0) {
      $('#mock-status-desc').textContent = 'ล้างข้อมูลตัวอย่างออกเรียบร้อยแล้ว';
      btnClearMock.classList.add('opacity-40', 'pointer-events-none');
    } else {
      $('#mock-status-desc').textContent = `มีข้อมูลตัวอย่างอยู่ ${mockClasses} วิชา และ ${mockTasks} งาน/กิจกรรม`;
      btnClearMock.classList.remove('opacity-40', 'pointer-events-none');
    }

    // Standalone PWA / Native Android check
    const isNative = isNativeAndroid();
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    const pwaCard = $('#pwa-install-card');
    if (isNative) {
      pwaCard?.classList.add('hidden');
      const swText = $('#sw-status-text');
      if (swText) swText.textContent = 'แอป Android Native • 3 วิดเจ็ต + แจ้งเตือนสั่งการได้';
    } else if (isStandalone) {
      $('#pwa-install-hint').innerHTML = `
        <p class="text-emerald-300 font-medium flex items-center gap-1.5">
          <i data-lucide="check-circle-2" class="w-4 h-4"></i>
          <span>เปิดใช้งานในโหมดแอป PWA เต็มจอแล้ว</span>
        </p>
      `;
    }

    renderNotificationSettingsUI();
    renderWidgetSettingsUI();
    window.ChronoV14?.renderSettingsV14?.();
    refreshIcons();
  }

  function updateGlobalBadges() {
    const pendingCount = appState.data.tasks.filter((t) => !t.completed).length;
    const badge = $('#nav-tasks-badge');
    if (pendingCount > 0) {
      badge.textContent = pendingCount > 99 ? '99+' : pendingCount;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
    updateHeaderNotifPill();
  }

  function renderAll(forceHero = true) {
    const now = new Date();
    renderTodayHeader(now);
    renderHeroCard(now, forceHero);
    renderTodayOverview();
    renderScheduleView();
    renderTasksView();
    renderSettingsView();
    updateGlobalBadges();
    window.ChronoV14?.onRenderAll?.();
    window.ChronoV17?.onRenderAll?.();
  }

  /* --------------------------------------------------------------------------
   * 11. NAVIGATION & TAB SWITCHING (Clean v1.7 5-Tab Layout)
   * -------------------------------------------------------------------------- */
  function switchTab(tabName) {
    const validTabs = ['today', 'schedule', 'tasks', 'focus', 'settings'];
    if (!validTabs.includes(tabName)) tabName = 'today';

    appState.activeTab = tabName;

    $$('.view-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `view-${tabName}`);
    });

    $$('.nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    // Contextual FAB visibility & style
    const fab = $('#fab-add');
    if (tabName === 'settings') {
      fab.classList.add('scale-0', 'pointer-events-none', 'opacity-0');
    } else {
      fab.classList.remove('scale-0', 'pointer-events-none', 'opacity-0');
      if (tabName === 'tasks') {
        fab.className = 'fab-position fixed right-4 sm:right-[calc(50%-224px)] z-30 w-[52px] h-[52px] rounded-2xl bg-gradient-to-br from-violet-400 to-violet-600 text-white shadow-[0_10px_28px_-4px_rgba(139,92,246,0.6)] flex items-center justify-center hover:brightness-110 active:scale-90 transition';
      } else if (tabName === 'focus') {
        fab.className = 'fab-position fixed right-4 sm:right-[calc(50%-224px)] z-30 w-[52px] h-[52px] rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-zinc-950 shadow-[0_10px_28px_-4px_rgba(245,158,11,0.55)] flex items-center justify-center hover:brightness-110 active:scale-90 transition';
      } else {
        fab.className = 'fab-position fixed right-4 sm:right-[calc(50%-224px)] z-30 w-[52px] h-[52px] rounded-2xl accent-btn-primary flex items-center justify-center hover:brightness-110 active:scale-90 transition';
      }
    }

    if (tabName === 'settings') renderSettingsView();
    window.ChronoV14?.onSwitchTab?.(tabName);
    window.ChronoV17?.onSwitchTab?.(tabName);
    window.ChronoFocus3D?.onSwitchTab?.(tabName);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  /* --------------------------------------------------------------------------
   * 12. MODALS, FORMS & CRUD CONTROLLERS
   * -------------------------------------------------------------------------- */
  function openModal(modalId) {
    const modal = $(`#${modalId}`);
    if (!modal) return;
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
    window.ChronoFocus3D?.onModalChange?.();
  }

  function closeModal(modalId) {
    const modal = $(`#${modalId}`);
    if (!modal) return;
    modal.classList.remove('open');
    if (!$$('.modal-overlay.open').length) {
      document.body.style.overflow = '';
    }
    window.ChronoFocus3D?.onModalChange?.();
  }

  function showConfirm({ title, message, confirmText = 'ยืนยัน', confirmTone = 'rose', onConfirm }) {
    $('#confirm-title').textContent = title;
    $('#confirm-message').textContent = message;
    const okBtn = $('#confirm-ok');
    okBtn.textContent = confirmText;

    const toneClasses = {
      rose: 'bg-rose-500 hover:bg-rose-400 text-white',
      amber: 'bg-amber-500 hover:bg-amber-400 text-zinc-950',
      cyan: 'bg-cyan-500 hover:bg-cyan-400 text-zinc-950',
    };
    okBtn.className = `py-3 px-4 rounded-xl text-sm font-semibold active:scale-[0.98] transition ${toneClasses[confirmTone] || toneClasses.rose}`;

    appState.confirmCallback = onConfirm;
    openModal('modal-confirm');
  }

  // ---- Class Form Helpers (Multi-Day + Per-Day Custom Slots) ----
  function initClassFormPickers() {
    // Day buttons
    const dayPicker = $('#class-day-picker');
    dayPicker.innerHTML = DAYS.map(
      (d) => `
        <button
          type="button"
          data-form-day="${d.id}"
          class="form-day-btn py-2 rounded-xl border border-white/10 bg-white/[0.03] text-xs font-medium text-zinc-400 transition"
        >
          ${d.short}
        </button>
      `
    ).join('');

    // Color swatches
    const colorPicker = $('#class-color-picker');
    colorPicker.innerHTML = SUBJECT_COLORS.map(
      (c) => `
        <button
          type="button"
          data-form-color="${c.hex}"
          aria-label="${c.name}"
          class="color-swatch"
          style="background:${c.hex}; color:${c.hex};"
        ></button>
      `
    ).join('');
  }

  function getOrderedSelectedDays() {
    const selectedSet = new Set(appState.classForm.selectedDays.map(Number));
    return DAYS.filter((d) => selectedSet.has(d.id)).map((d) => d.id);
  }

  function capturePerDaySlotValues() {
    $$('[data-slot-day]').forEach((row) => {
      const dayId = Number(row.dataset.slotDay);
      const startInput = row.querySelector('[data-slot-field="startTime"]');
      const endInput = row.querySelector('[data-slot-field="endTime"]');
      const roomInput = row.querySelector('[data-slot-field="room"]');
      appState.classForm.perDaySlots[dayId] = {
        startTime: startInput?.value || $('#class-start').value || '09:00',
        endTime: endInput?.value || $('#class-end').value || '10:30',
        room: roomInput?.value ?? $('#class-room').value ?? '',
      };
    });
  }

  function renderPerDaySlotsUI() {
    const container = $('#class-per-day-slots');
    if (!container) return;
    const orderedDays = getOrderedSelectedDays();
    const defaultStart = $('#class-start').value || '09:00';
    const defaultEnd = $('#class-end').value || '10:30';
    const defaultRoom = $('#class-room').value || '';

    container.innerHTML = orderedDays
      .map((dayId) => {
        const dInfo = getDayInfo(dayId);
        const slot = appState.classForm.perDaySlots[dayId] || {
          startTime: defaultStart,
          endTime: defaultEnd,
          room: defaultRoom,
        };
        appState.classForm.perDaySlots[dayId] = slot;

        return `
          <div data-slot-day="${dayId}" class="rounded-2xl bg-black/35 border border-white/10 p-3 space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-cyan-300">${escapeHtml(dInfo.full)}</span>
              <span class="font-mono-num text-[10px] text-zinc-500">${dInfo.en}</span>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block text-[10px] text-zinc-500 mb-1">เวลาเริ่ม *</label>
                <input type="time" required data-slot-field="startTime" value="${escapeHtml(slot.startTime)}" class="cyber-input font-mono-num !py-2 !text-sm" />
              </div>
              <div>
                <label class="block text-[10px] text-zinc-500 mb-1">เวลาเลิก *</label>
                <input type="time" required data-slot-field="endTime" value="${escapeHtml(slot.endTime)}" class="cyber-input font-mono-num !py-2 !text-sm" />
              </div>
            </div>
            <div>
              <input type="text" maxlength="60" data-slot-field="room" value="${escapeHtml(slot.room)}" placeholder="ห้องเรียน / ตึก (เช่น ตึก 3 ห้อง 304)" class="cyber-input !py-2 !text-sm" />
            </div>
          </div>
        `;
      })
      .join('');
  }

  function syncClassFormDayUI() {
    const isAddMode = appState.classForm.mode === 'add';
    const orderedDays = getOrderedSelectedDays();
    const selectedSet = new Set(orderedDays);

    $('#class-day').value = orderedDays.join(',');

    // Highlight selected day buttons
    $$('.form-day-btn').forEach((btn) => {
      const dId = Number(btn.dataset.formDay);
      const selected = selectedSet.has(dId);
      btn.className = `form-day-btn py-2 rounded-xl border text-xs font-semibold transition active:scale-95 ${
        selected
          ? 'bg-cyan-500 text-zinc-950 border-cyan-400 shadow-[0_4px_14px_-4px_rgba(6,182,212,0.65)]'
          : 'bg-white/[0.03] text-zinc-400 border-white/10 hover:text-zinc-200'
      }`;
    });

    // Summary badge & hints
    const summaryEl = $('#class-days-summary');
    const hintEl = $('#class-day-hint');
    const presetsEl = $('#class-day-presets');
    const customWrap = $('#class-custom-slots-wrap');
    const customToggle = $('#class-custom-slots-toggle');
    const sharedSlot = $('#class-shared-slot');
    const perDayContainer = $('#class-per-day-container');
    const submitBtn = $('#btn-submit-class');

    if (hintEl) hintEl.textContent = isAddMode ? '(เลือกได้หลายวัน)' : '(เลือกวันเรียน)';
    if (presetsEl) presetsEl.classList.toggle('hidden', !isAddMode);

    if (summaryEl) {
      if (orderedDays.length > 1) {
        const names = orderedDays.map((d) => getDayInfo(d).short).join(', ');
        summaryEl.textContent = `เลือก ${orderedDays.length} วัน (${names})`;
      } else if (orderedDays.length === 1) {
        summaryEl.textContent = getDayInfo(orderedDays[0]).full;
      } else {
        summaryEl.textContent = '';
      }
    }

    // Highlight matching day preset button
    const currentKey = orderedDays.join(',');
    $$('.day-preset-btn').forEach((btn) => {
      const presetKey = btn.dataset.dayPreset;
      const isMatch = isAddMode && presetKey === currentKey;
      btn.className = `day-preset-btn px-2.5 py-1 rounded-lg border text-[11px] shrink-0 transition ${
        isMatch
          ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-200 font-semibold'
          : 'bg-white/5 hover:bg-cyan-500/15 border-white/10 hover:border-cyan-500/35 text-zinc-300 hover:text-cyan-200'
      }`;
    });

    // Per-day custom time/room mode only applies when adding 2+ days
    const canCustomPerDay = isAddMode && orderedDays.length > 1;
    if (!canCustomPerDay) {
      appState.classForm.customPerDay = false;
      if (customToggle) customToggle.checked = false;
    }
    if (customWrap) customWrap.classList.toggle('hidden', !canCustomPerDay);

    const usePerDay = canCustomPerDay && appState.classForm.customPerDay;
    if (sharedSlot) sharedSlot.classList.toggle('hidden', usePerDay);
    if (perDayContainer) perDayContainer.classList.toggle('hidden', !usePerDay);

    // Prevent hidden required inputs from blocking submit
    $('#class-start').required = !usePerDay;
    $('#class-end').required = !usePerDay;

    if (usePerDay) {
      renderPerDaySlotsUI();
    }

    if (submitBtn) {
      if (isAddMode && orderedDays.length > 1) {
        submitBtn.textContent = `บันทึกรายวิชา (${orderedDays.length} วัน)`;
      } else {
        submitBtn.textContent = 'บันทึกรายวิชา';
      }
    }
    window.ChronoV14?.checkClassConflicts?.();
  }

  function handleFormDayClick(dayId) {
    if (appState.classForm.mode === 'edit') {
      appState.classForm.selectedDays = [dayId];
      syncClassFormDayUI();
      return;
    }

    // Multi-day toggle in Add mode
    if (appState.classForm.customPerDay) capturePerDaySlotValues();
    const list = appState.classForm.selectedDays.map(Number);
    const idx = list.indexOf(dayId);
    if (idx !== -1) {
      if (list.length === 1) {
        showToast('ต้องเลือกอย่างน้อย 1 วันเรียน', 'amber');
        return;
      }
      list.splice(idx, 1);
    } else {
      list.push(dayId);
    }
    appState.classForm.selectedDays = list;
    syncClassFormDayUI();
  }

  function applyDayPreset(presetStr) {
    if (appState.classForm.mode !== 'add') return;
    if (appState.classForm.customPerDay) capturePerDaySlotValues();
    const days = presetStr
      .split(',')
      .map(Number)
      .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
    if (days.length > 0) {
      appState.classForm.selectedDays = days;
      syncClassFormDayUI();
    }
  }

  function setClassFormColor(hex) {
    $('#class-color').value = hex;
    $$('.color-swatch').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.formColor === hex);
    });
  }

  function openClassModal(classId = null, prefillCourse = null) {
    const errEl = $('#class-form-error');
    errEl.classList.add('hidden');
    errEl.textContent = '';

    const deleteBtn = $('#btn-delete-class-modal');
    const siblingsBox = $('#class-edit-siblings-box');
    const syncLabel = $('#class-sync-siblings-label');

    appState.classForm.customPerDay = false;
    appState.classForm.perDaySlots = {};
    if ($('#class-custom-slots-toggle')) $('#class-custom-slots-toggle').checked = false;

    if (classId) {
      const cls = appState.data.classes.find((c) => c.id === classId);
      if (!cls) return;
      appState.classForm.mode = 'edit';
      appState.classForm.selectedDays = [Number(cls.day)];

      $('#modal-class-title').textContent = 'แก้ไขรายวิชา';
      $('#class-id').value = cls.id;
      $('#class-code').value = cls.code;
      $('#class-name').value = cls.name;
      $('#class-start').value = normalizeTimeHHMM(cls.startTime, '09:00');
      $('#class-end').value = normalizeTimeHHMM(cls.endTime, '10:30');
      $('#class-room').value = cls.room || '';
      $('#class-instructor').value = cls.instructor || '';
      $('#class-instructor-multi').value = cls.instructor || '';
      setClassFormColor(cls.color || '#06b6d4');
      deleteBtn.classList.remove('hidden');

      // Show multi-day info & quick "+ เพิ่มวันอื่น" button
      const siblings = appState.data.classes.filter(
        (c) => c.id !== cls.id && c.code.toUpperCase() === cls.code.toUpperCase()
      );
      if (siblingsBox) {
        siblingsBox.classList.remove('hidden');
        if (siblings.length > 0) {
          const allDays = getCourseDays(cls.code).map((d) => getDayInfo(d).short).join(', ');
          $('#class-edit-siblings-text').textContent = `วิชานี้เรียนสัปดาห์ละ ${siblings.length + 1} วัน (${allDays})`;
          syncLabel?.classList.remove('hidden');
          if ($('#class-sync-siblings')) $('#class-sync-siblings').checked = true;
        } else {
          $('#class-edit-siblings-text').textContent = 'ต้องการเพิ่มวันเรียนอื่นให้วิชานี้ไหม?';
          syncLabel?.classList.add('hidden');
        }
      }
    } else {
      appState.classForm.mode = 'add';
      siblingsBox?.classList.add('hidden');
      deleteBtn.classList.add('hidden');
      $('#class-id').value = '';

      if (prefillCourse) {
        // Switching from Edit -> "+ เพิ่มวันอื่น"
        $('#modal-class-title').textContent = `เพิ่มวันเรียนวิชา ${prefillCourse.code}`;
        const existingDays = new Set(getCourseDays(prefillCourse.code));
        // Suggest next unscheduled weekday if possible
        const suggested = DAYS.find((d) => !existingDays.has(d.id))?.id ?? appState.selectedDay;
        appState.classForm.selectedDays = [suggested];
        $('#class-code').value = prefillCourse.code;
        $('#class-name').value = prefillCourse.name;
        $('#class-start').value = normalizeTimeHHMM(prefillCourse.startTime, '09:00');
        $('#class-end').value = normalizeTimeHHMM(prefillCourse.endTime, '10:30');
        $('#class-room').value = prefillCourse.room || '';
        $('#class-instructor').value = prefillCourse.instructor || '';
        $('#class-instructor-multi').value = prefillCourse.instructor || '';
        setClassFormColor(prefillCourse.color || '#06b6d4');
      } else {
        $('#modal-class-title').textContent = 'เพิ่มรายวิชาใหม่';
        appState.classForm.selectedDays = [Number(appState.selectedDay)];
        $('#class-code').value = '';
        $('#class-name').value = '';
        $('#class-start').value = '09:00';
        $('#class-end').value = '10:30';
        $('#class-room').value = '';
        $('#class-instructor').value = '';
        $('#class-instructor-multi').value = '';
        setClassFormColor(SUBJECT_COLORS[appState.data.classes.length % SUBJECT_COLORS.length].hex);
      }
    }

    syncClassFormDayUI();
    openModal('modal-class');
    refreshIcons();
  }

  function handleClassSubmit(e) {
    e.preventDefault();
    const id = $('#class-id').value;
    const code = $('#class-code').value.trim().toUpperCase();
    const name = $('#class-name').value.trim();
    const color = $('#class-color').value || '#06b6d4';
    const errEl = $('#class-form-error');
    errEl.classList.add('hidden');

    if (!code || !name) {
      errEl.textContent = 'กรุณากรอกรหัสวิชาและชื่อวิชาให้ครบถ้วน';
      errEl.classList.remove('hidden');
      return;
    }

    if (id) {
      // Edit single session
      const day = getOrderedSelectedDays()[0] ?? appState.selectedDay;
      const startTime = normalizeTimeHHMM($('#class-start').value);
      const endTime = normalizeTimeHHMM($('#class-end').value);
      const room = $('#class-room').value.trim();
      const instructor = $('#class-instructor').value.trim();

      if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
        errEl.textContent = 'เวลาเลิกเรียนต้องมากกว่าเวลาเริ่มเรียน';
        errEl.classList.remove('hidden');
        return;
      }

      const idx = appState.data.classes.findIndex((c) => c.id === id);
      if (idx !== -1) {
        const prevCode = appState.data.classes[idx].code.toUpperCase();
        appState.data.classes[idx] = {
          ...appState.data.classes[idx],
          day,
          code,
          name,
          startTime,
          endTime,
          room,
          instructor,
          color,
          isMock: false,
        };

        // Optionally sync shared metadata across sibling days of the same course
        if ($('#class-sync-siblings')?.checked) {
          appState.data.classes.forEach((c) => {
            if (c.id !== id && c.code.toUpperCase() === prevCode) {
              c.code = code;
              c.name = name;
              c.instructor = instructor;
              c.color = color;
              c.isMock = false;
            }
          });
        }
      }
      appState.selectedDay = day;
      showToast(`อัปเดตวิชา ${code} เรียบร้อย`, 'cyan');
    } else {
      // Add new class across 1 or multiple selected days
      const orderedDays = getOrderedSelectedDays();
      if (orderedDays.length === 0) {
        errEl.textContent = 'กรุณาเลือกวันเรียนอย่างน้อย 1 วัน';
        errEl.classList.remove('hidden');
        return;
      }

      const usePerDay = orderedDays.length > 1 && appState.classForm.customPerDay;
      if (usePerDay) capturePerDaySlotValues();

      const instructor = (usePerDay ? $('#class-instructor-multi').value : $('#class-instructor').value).trim();
      const entriesToAdd = [];

      for (const dayId of orderedDays) {
        const slot = usePerDay
          ? appState.classForm.perDaySlots[dayId] || {}
          : {
              startTime: $('#class-start').value,
              endTime: $('#class-end').value,
              room: $('#class-room').value,
            };

        const startTime = normalizeTimeHHMM(slot.startTime);
        const endTime = normalizeTimeHHMM(slot.endTime);
        const room = String(slot.room || '').trim();

        if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
          errEl.textContent = `เวลาเลิกเรียนต้องมากกว่าเวลาเริ่มเรียน (${getDayInfo(dayId).full})`;
          errEl.classList.remove('hidden');
          return;
        }

        entriesToAdd.push({
          id: uid('cls'),
          day: dayId,
          code,
          name,
          startTime,
          endTime,
          room,
          instructor,
          color,
          isMock: false,
        });
      }

      appState.data.classes.push(...entriesToAdd);

      // Jump to today if included in selected days, otherwise first selected day
      const todayId = new Date().getDay();
      appState.selectedDay = orderedDays.includes(todayId) ? todayId : orderedDays[0];

      if (entriesToAdd.length > 1) {
        const dayNames = orderedDays.map((d) => getDayInfo(d).short).join(', ');
        showToast(`เพิ่มวิชา ${code} ลงตาราง ${entriesToAdd.length} วัน (${dayNames}) แล้ว`, 'cyan');
      } else {
        showToast(`เพิ่มวิชา ${code} ลงตารางเรียนแล้ว`, 'cyan');
      }
    }

    saveState();
    closeModal('modal-class');
    renderAll(true);
  }

  function requestDeleteClass(classId) {
    const cls = appState.data.classes.find((c) => c.id === classId);
    if (!cls) return;
    showConfirm({
      title: `ลบวิชา ${cls.code}?`,
      message: `ต้องการลบ "${cls.name}" (${getDayInfo(cls.day).full} ${cls.startTime}–${cls.endTime}) ออกจากตารางเรียนใช่หรือไม่?`,
      confirmText: 'ลบรายวิชา',
      confirmTone: 'rose',
      onConfirm: () => {
        const snapshot = { ...cls };
        appState.data.classes = appState.data.classes.filter((c) => c.id !== classId);
        saveState();
        closeModal('modal-class');
        renderAll(true);
        showToast(`ลบวิชา ${snapshot.code} แล้ว`, 'rose', () => {
          appState.data.classes.push(snapshot);
          saveState();
          renderAll(true);
        });
      },
    });
  }

  // ---- Task Form Helpers ----
  function populateTaskCourseDropdown(selectedCode = '') {
    const select = $('#task-course');
    const courses = getUniqueCourses();
    const opts = ['<option value="">ไม่ระบุวิชา / ส่วนตัว</option>'];

    let foundSelected = !selectedCode;
    for (const c of courses) {
      const isSel = selectedCode && c.code.toUpperCase() === selectedCode.toUpperCase();
      if (isSel) foundSelected = true;
      opts.push(
        `<option value="${escapeHtml(c.code)}" ${isSel ? 'selected' : ''}>${escapeHtml(c.code)} — ${escapeHtml(c.name)}</option>`
      );
    }

    if (selectedCode && !foundSelected) {
      opts.push(`<option value="${escapeHtml(selectedCode)}" selected>${escapeHtml(selectedCode)}</option>`);
    }

    select.innerHTML = opts.join('');
  }

  function setTaskFormCategory(cat) {
    $('#task-category').value = cat;
    $$('.form-cat-btn').forEach((btn) => {
      const active = btn.dataset.formCat === cat;
      if (btn.dataset.formCat === 'assignment') {
        btn.className = `form-cat-btn py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition ${
          active
            ? 'bg-violet-500/20 border-violet-500/50 text-violet-200'
            : 'bg-white/[0.03] border-white/10 text-zinc-400 hover:text-zinc-200'
        }`;
      } else {
        btn.className = `form-cat-btn py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition ${
          active
            ? 'bg-amber-500/20 border-amber-500/50 text-amber-200'
            : 'bg-white/[0.03] border-white/10 text-zinc-400 hover:text-zinc-200'
        }`;
      }
    });
  }

  function setTaskFormPriority(priority) {
    $('#task-priority').value = priority;
    $$('.form-priority-btn').forEach((btn) => {
      const active = btn.dataset.formPriority === priority;
      if (btn.dataset.formPriority === 'urgent') {
        btn.className = `form-priority-btn py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
          active
            ? 'bg-rose-500/20 border-rose-500/50 text-rose-200'
            : 'bg-white/[0.03] border-white/10 text-zinc-400 hover:text-zinc-200'
        }`;
      } else {
        btn.className = `form-priority-btn py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
          active
            ? 'bg-white/[0.12] border-white/25 text-zinc-100'
            : 'bg-white/[0.03] border-white/10 text-zinc-400 hover:text-zinc-200'
        }`;
      }
    });
  }

  function applyDuePreset(preset) {
    const d = new Date();
    if (preset === 'today2359') {
      d.setHours(23, 59, 0, 0);
    } else if (preset === 'tomorrow1800') {
      d.setDate(d.getDate() + 1);
      d.setHours(18, 0, 0, 0);
    } else if (preset === 'plus2d') {
      d.setDate(d.getDate() + 2);
      d.setHours(23, 59, 0, 0);
    } else if (preset === 'plus7d') {
      d.setDate(d.getDate() + 7);
      d.setHours(23, 59, 0, 0);
    }
    $('#task-due').value = formatLocalDatetimeInput(d);
  }

  function openTaskModal(taskId = null) {
    const deleteBtn = $('#btn-delete-task-modal');

    if (taskId) {
      const task = appState.data.tasks.find((t) => t.id === taskId);
      if (!task) return;
      $('#modal-task-title').textContent = 'แก้ไขรายการ';
      $('#task-id').value = task.id;
      setTaskFormCategory(task.category);
      $('#task-title').value = task.title;
      populateTaskCourseDropdown(task.courseCode || '');
      $('#task-due').value = task.dueDate;
      setTaskFormPriority(task.priority || 'normal');
      $('#task-note').value = task.note || '';
      deleteBtn.classList.remove('hidden');
    } else {
      $('#modal-task-title').textContent = 'เพิ่มงานหรือกิจกรรมใหม่';
      $('#task-id').value = '';
      const defaultCat = appState.taskCategoryFilter === 'activity' ? 'activity' : 'assignment';
      setTaskFormCategory(defaultCat);
      $('#task-title').value = '';
      populateTaskCourseDropdown('');
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(23, 59, 0, 0);
      $('#task-due').value = formatLocalDatetimeInput(tomorrow);
      setTaskFormPriority('normal');
      $('#task-note').value = '';
      deleteBtn.classList.add('hidden');
    }

    openModal('modal-task');
    refreshIcons();
  }

  function handleTaskSubmit(e) {
    e.preventDefault();
    const id = $('#task-id').value;
    const category = $('#task-category').value === 'activity' ? 'activity' : 'assignment';
    const title = $('#task-title').value.trim();
    const courseCode = $('#task-course').value.trim().toUpperCase();
    const dueDate = $('#task-due').value;
    const priority = $('#task-priority').value === 'urgent' ? 'urgent' : 'normal';
    const note = $('#task-note').value.trim();

    if (!title || !dueDate) return;

    if (id) {
      const idx = appState.data.tasks.findIndex((t) => t.id === id);
      if (idx !== -1) {
        appState.data.tasks[idx] = {
          ...appState.data.tasks[idx],
          category,
          title,
          courseCode,
          dueDate,
          priority,
          note,
          isMock: false,
        };
      }
      showToast('อัปเดตรายการเรียบร้อยแล้ว', 'violet');
    } else {
      appState.data.tasks.push({
        id: uid('tsk'),
        category,
        title,
        courseCode,
        dueDate,
        priority,
        completed: false,
        note,
        isMock: false,
      });
      showToast(category === 'assignment' ? 'เพิ่มงาน/การบ้านแล้ว' : 'เพิ่มกิจกรรมแล้ว', category === 'assignment' ? 'violet' : 'amber');
    }

    saveState();
    closeModal('modal-task');
    renderAll(false);
  }

  function toggleTaskCompleted(taskId) {
    const task = appState.data.tasks.find((t) => t.id === taskId);
    if (!task) return;

    const prevState = task.completed;
    task.completed = !task.completed;
    saveState();
    updateGlobalBadges();

    // Animate inline smoothly before any filtered re-render removes it
    const cards = $$(`[data-task-card="${CSS.escape(taskId)}"]`);
    cards.forEach((card) => {
      card.classList.toggle('task-completed', task.completed);
      const btn = card.querySelector(`[data-toggle-task="${CSS.escape(taskId)}"]`);
      if (btn) {
        const accent = task.category === 'assignment' ? '#8b5cf6' : '#f59e0b';
        if (task.completed) {
          btn.classList.add('checked', 'text-zinc-950');
          btn.style.background = accent;
          btn.style.borderColor = accent;
          btn.style.boxShadow = `0 0 12px ${hexToRgba(accent, 0.55)}`;
          btn.innerHTML = '<i data-lucide="check" class="w-3.5 h-3.5 stroke-[3]"></i>';
        } else {
          btn.classList.remove('checked', 'text-zinc-950');
          btn.style.background = '';
          btn.style.borderColor = '';
          btn.style.boxShadow = '';
          btn.innerHTML = '';
        }
      }
    });
    refreshIcons();

    showToast(
      task.completed ? 'ทำเครื่องหมายว่าเสร็จแล้ว' : 'ย้ายกลับไปรายการกำลังทำ',
      task.completed ? 'emerald' : 'cyan',
      () => {
        task.completed = prevState;
        saveState();
        renderAll(false);
      }
    );

    // Allow strikethrough sweep (380ms) to finish cleanly before resorting/filtering
    setTimeout(() => {
      renderTodayOverview();
      renderTasksView();
      renderSettingsView();
    }, 430);
  }

  function requestDeleteTask(taskId) {
    const task = appState.data.tasks.find((t) => t.id === taskId);
    if (!task) return;
    showConfirm({
      title: 'ลบรายการนี้?',
      message: `ต้องการลบ "${task.title}" ออกจากรายการใช่หรือไม่?`,
      confirmText: 'ลบรายการ',
      confirmTone: 'rose',
      onConfirm: () => {
        const snapshot = { ...task };
        appState.data.tasks = appState.data.tasks.filter((t) => t.id !== taskId);
        saveState();
        closeModal('modal-task');
        renderAll(false);
        showToast('ลบรายการเรียบร้อยแล้ว', 'rose', () => {
          appState.data.tasks.push(snapshot);
          saveState();
          renderAll(false);
        });
      },
    });
  }

  /* --------------------------------------------------------------------------
   * 13. BACKUP (EXPORT / IMPORT JSON) & SAMPLE DATA MANAGEMENT
   * -------------------------------------------------------------------------- */
  function buildBackupPayload() {
    window.ChronoV17?.beforeSaveState?.();
    return {
      app: 'Chrono',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      classes: appState.data.classes,
      tasks: appState.data.tasks,
      scoreLogs: appState.data.scoreLogs || {},
      courseHubs: appState.data.courseHubs || {},
      grades: appState.data.grades || {},
      exams: appState.data.exams || [],
      focusStats: appState.data.focusStats || { totalMinutes: 0, totalSessions: 0, byDate: {}, byCourse: {} },
      semesters: appState.data.semesters || null,
      theme: window.ChronoV20?.getPrefs?.()?.palette || appState.data.theme || 'cyan',
      appearance: window.ChronoV20?.getPrefs?.() || appState.data.appearance || null,
      notifications: sanitizeNotifications(appState.data.notifications),
    };
  }

  async function exportBackupJSON() {
    const payload = buildBackupPayload();
    const jsonStr = JSON.stringify(payload, null, 2);
    const now = new Date();
    const filename = `chrono-backup-${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}.json`;

    const markBackedUp = () => {
      appState.data.lastBackupAt = new Date().toISOString();
      saveState(false);
      renderSettingsView();
    };

    // Native Android APK: write to cache & open native Share sheet (Save to Google Drive / Files)
    const fsPlugin = window.Capacitor?.Plugins?.Filesystem;
    const sharePlugin = window.Capacitor?.Plugins?.Share;
    if (isNativeAndroid() && fsPlugin && sharePlugin) {
      try {
        const res = await fsPlugin.writeFile({
          path: filename,
          data: jsonStr,
          directory: 'CACHE',
          encoding: 'utf8',
        });
        await sharePlugin.share({
          title: 'สำรองข้อมูล Chrono (.JSON)',
          text: `ไฟล์สำรองตารางเรียน งาน คะแนนเก็บ และลิงก์ Drive (${filename})`,
          url: res.uri,
          dialogTitle: 'เลือก "บันทึกลงไดรฟ์ (Google Drive)" หรือแชร์ไฟล์สำรอง',
        });
        markBackedUp();
        showToast(`ส่งออกไฟล์สำรอง ${filename} แล้ว`, 'emerald');
        return;
      } catch (err) {
        console.warn('[Chrono] Native share fallback:', err);
      }
    }

    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    markBackedUp();
    showToast(`ดาวน์โหลดไฟล์สำรอง ${filename} แล้ว`, 'emerald');
  }

  function handleImportFile(event) {
    const file = event.target.files?.[0];
    event.target.value = ''; // allow re-importing same file
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!parsed || !Array.isArray(parsed.classes) || !Array.isArray(parsed.tasks)) {
          showToast('ไฟล์ JSON ไม่ถูกต้อง (ไม่พบข้อมูลตารางเรียน/งาน)', 'rose');
          return;
        }
        const currentDriveSync = sanitizeDriveSync(appState.data.driveSync);
        const sanitized = sanitizeImportedData(parsed);
        if (!sanitized.driveSync.email && currentDriveSync.email) {
          sanitized.driveSync = currentDriveSync;
        } else if (!sanitized.driveSync.webhookUrl && currentDriveSync.webhookUrl) {
          sanitized.driveSync = currentDriveSync;
        }
        const scoreTotal = Object.values(sanitized.scoreLogs || {}).reduce((s, a) => s + a.length, 0);
        const extraMsg = scoreTotal > 0 ? `, คะแนนเก็บ ${scoreTotal} หัวข้อ` : '';
        showConfirm({
          title: 'กู้คืนข้อมูลสำรอง (.JSON)?',
          message: `พบตารางเรียน ${sanitized.classes.length} คาบ, งาน/กิจกรรม ${sanitized.tasks.length} รายการ${extraMsg} ข้อมูลชุดนี้จะแทนที่ข้อมูลปัจจุบันในเครื่อง`,
          confirmText: 'กู้คืนข้อมูล',
          confirmTone: 'cyan',
          onConfirm: () => {
            appState.data = sanitized;
            window.ChronoV20?.restorePrefs?.(sanitized.appearance, sanitized.theme);
            saveState();
            renderAll(true);
            showToast('กู้คืนข้อมูลจากไฟล์สำรองสำเร็จ!', 'emerald');
          },
        });
      } catch (err) {
        console.error('[Chrono] Import error:', err);
        showToast('อ่านไฟล์ไม่สำเร็จ กรุณาเลือกไฟล์ .json ที่ถูกต้อง', 'rose');
      }
    };
    reader.readAsText(file);
  }

  function handleClearMockData() {
    const mockScores = Object.values(appState.data.scoreLogs || {})
      .flat()
      .filter((s) => s && s.isMock).length;
    const mockCount =
      appState.data.classes.filter((c) => c.isMock).length +
      appState.data.tasks.filter((t) => t.isMock).length +
      mockScores;

    if (mockCount === 0) {
      showToast('ไม่มีข้อมูลตัวอย่างเหลืออยู่แล้ว', 'cyan');
      return;
    }

    showConfirm({
      title: 'ล้างข้อมูลตัวอย่างทั้งหมด?',
      message: `ระบบจะลบเฉพาะข้อมูลตัวอย่างจำนวน ${mockCount} รายการออก ส่วนรายวิชา งาน และคะแนนเก็บที่คุณเพิ่มเองจะยังคงอยู่ครบถ้วน`,
      confirmText: 'ล้างข้อมูลตัวอย่าง',
      confirmTone: 'amber',
      onConfirm: () => {
        appState.data.classes = appState.data.classes.filter((c) => !c.isMock);
        appState.data.tasks = appState.data.tasks.filter((t) => !t.isMock);
        const cleanedScores = {};
        Object.entries(appState.data.scoreLogs || {}).forEach(([k, arr]) => {
          const kept = (arr || []).filter((s) => !s.isMock);
          if (kept.length) cleanedScores[k] = kept;
        });
        appState.data.scoreLogs = cleanedScores;
        saveState();
        renderAll(true);
        showToast('ล้างข้อมูลตัวอย่างเรียบร้อย พร้อมเริ่มใช้งานจริง!', 'emerald');
      },
    });
  }

  function handleLoadMockData() {
    showConfirm({
      title: 'โหลดข้อมูลตัวอย่างใหม่?',
      message: 'ระบบจะเพิ่มชุดตารางเรียน งาน และคะแนนเก็บตัวอย่างกลับเข้ามาใหม่ (ไม่ลบรายการที่คุณสร้างไว้เอง)',
      confirmText: 'โหลดตัวอย่าง',
      confirmTone: 'cyan',
      onConfirm: () => {
        const mock = createMockData();
        const existingClassIds = new Set(appState.data.classes.map((c) => c.id));
        const existingTaskIds = new Set(appState.data.tasks.map((t) => t.id));

        mock.classes.forEach((c) => {
          if (!existingClassIds.has(c.id)) appState.data.classes.push(c);
        });
        mock.tasks.forEach((t) => {
          if (!existingTaskIds.has(t.id)) appState.data.tasks.push(t);
        });
        if (!appState.data.scoreLogs) appState.data.scoreLogs = {};
        Object.entries(mock.scoreLogs || {}).forEach(([k, arr]) => {
          if (!appState.data.scoreLogs[k]) appState.data.scoreLogs[k] = arr;
        });
        if (!appState.data.courseHubs) appState.data.courseHubs = {};
        Object.entries(mock.courseHubs || {}).forEach(([k, v]) => {
          if (!appState.data.courseHubs[k]) appState.data.courseHubs[k] = v;
        });

        saveState();
        renderAll(true);
        showToast('โหลดข้อมูลตัวอย่างเรียบร้อยแล้ว', 'cyan');
      },
    });
  }

  function handleResetAllData() {
    showConfirm({
      title: 'ล้างข้อมูลทั้งหมดในเครื่อง?',
      message: 'รายวิชา งาน กิจกรรม และคะแนนเก็บทั้งหมดจะถูกลบถาวร แนะนำให้กด Export .JSON สำรองไว้ก่อนดำเนินการ',
      confirmText: 'ลบข้อมูลทั้งหมด',
      confirmTone: 'rose',
      onConfirm: () => {
        const curTheme = appState.data.theme || 'cyan';
        const curNotif = sanitizeNotifications(appState.data.notifications);
        appState.data = {
          schemaVersion: SCHEMA_VERSION,
          lastUpdated: new Date().toISOString(),
          classes: [],
          tasks: [],
          scoreLogs: {},
          courseHubs: {},
          theme: curTheme,
          notifications: curNotif,
        };
        saveState();
        renderAll(true);
        showToast('ล้างข้อมูลทั้งหมดเรียบร้อยแล้ว', 'rose');
      },
    });
  }

  /* --------------------------------------------------------------------------
   * 14. TOAST NOTIFICATIONS
   * -------------------------------------------------------------------------- */
  function showToast(message, tone = 'cyan', undoCallback = null) {
    const toast = $('#toast');
    const dot = $('#toast-dot');
    const text = $('#toast-text');
    const actionBtn = $('#toast-action');

    const dotMap = {
      cyan: 'bg-cyan-400',
      violet: 'bg-violet-400',
      amber: 'bg-amber-400',
      emerald: 'bg-emerald-400',
      rose: 'bg-rose-400',
    };

    dot.className = `w-2 h-2 rounded-full shrink-0 ${dotMap[tone] || dotMap.cyan}`;
    text.textContent = message;

    if (undoCallback) {
      actionBtn.classList.remove('hidden');
      actionBtn.onclick = () => {
        undoCallback();
        hideToast();
      };
    } else {
      actionBtn.classList.add('hidden');
      actionBtn.onclick = null;
    }

    toast.classList.remove('toast-hidden');
    toast.classList.add('toast-visible');

    clearTimeout(appState.toastTimer);
    appState.toastTimer = setTimeout(hideToast, undoCallback ? 4200 : 2800);
  }

  function hideToast() {
    const toast = $('#toast');
    toast.classList.remove('toast-visible');
    toast.classList.add('toast-hidden');
  }

  /* --------------------------------------------------------------------------
   * 15. PWA SERVICE WORKER, NETWORK STATUS & INSTALL PROMPT
   * -------------------------------------------------------------------------- */
  function updateNetworkIndicator() {
    const pill = $('#network-pill');
    if (!pill) return;
    if (navigator.onLine) {
      pill.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono-num whitespace-nowrap shrink-0 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
      pill.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span><span>ONLINE</span>';
    } else {
      pill.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono-num whitespace-nowrap shrink-0 bg-amber-500/15 text-amber-300 border border-amber-500/30';
      pill.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span><span>OFFLINE</span>';
    }
  }

  function setupPWA() {
    updateNetworkIndicator();
    window.addEventListener('online', () => {
      updateNetworkIndicator();
      showToast('กลับมาออนไลน์แล้ว', 'emerald');
    });
    window.addEventListener('offline', () => {
      updateNetworkIndicator();
      showToast('โหมดออฟไลน์ — ข้อมูลยังใช้งานได้ตามปกติ', 'amber');
    });

    // Capture native Android install prompt
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      appState.deferredInstallPrompt = e;
      $('#btn-install-pwa')?.classList.remove('hidden');
    });

    window.addEventListener('appinstalled', () => {
      appState.deferredInstallPrompt = null;
      $('#btn-install-pwa')?.classList.add('hidden');
      showToast('ติดตั้ง Chrono ลงหน้าจอหลักเรียบร้อย!', 'emerald');
      renderSettingsView();
    });

    $('#btn-install-pwa')?.addEventListener('click', async () => {
      const promptEvent = appState.deferredInstallPrompt;
      if (!promptEvent) return;
      promptEvent.prompt();
      await promptEvent.userChoice;
      appState.deferredInstallPrompt = null;
      $('#btn-install-pwa')?.classList.add('hidden');
    });

    // Register Service Worker (only on web http/https, skipped inside native Capacitor APK)
    if (!isNativeAndroid() && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('./sw.js')
          .then((reg) => {
            const swText = $('#sw-status-text');
            if (swText) swText.textContent = 'PWA พร้อมใช้งาน Offline • บันทึกอัตโนมัติในเครื่อง';
            reg.addEventListener('updatefound', () => {
              const newWorker = reg.installing;
              newWorker?.addEventListener('statechange', () => {
                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                  showToast('อัปเดตเวอร์ชันใหม่พร้อมใช้งานแล้ว', 'cyan');
                }
              });
            });
          })
          .catch((err) => {
            console.warn('[Chrono] Service Worker registration skipped:', err);
          });
      });
    }
  }

  /* --------------------------------------------------------------------------
   * 15B. SMART NOTIFICATIONS & NATIVE ANDROID SHELL (CAPACITOR + WEB FALLBACK)
   * -------------------------------------------------------------------------- */
  const NOTIF_CHANNEL_ID = 'chrono_reminders';
  let notifSyncTimer = null;
  let lastScheduledNotifCount = 0;
  const firedWebNotifKeys = new Set();

  function isNativeAndroid() {
    try {
      return Boolean(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
    } catch {
      return false;
    }
  }

  function getLocalNotifPlugin() {
    return window.Capacitor?.Plugins?.LocalNotifications || null;
  }

  function getNotifConfig() {
    if (!appState.data.notifications) {
      appState.data.notifications = { ...DEFAULT_NOTIFICATIONS };
    }
    return appState.data.notifications;
  }

  function hashNotifId(keyStr) {
    let hash = 2166136261;
    for (let i = 0; i < keyStr.length; i++) {
      hash ^= keyStr.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return 1000 + (Math.abs(hash) % 2000000000);
  }

  function formatLeadLabel(mins) {
    const m = Number(mins);
    if (m >= 1440) return `${Math.round(m / 1440)} วัน`;
    if (m >= 60) return `${Math.round(m / 60)} ชม.`;
    return `${m} นาที`;
  }

  function updateHeaderNotifPill() {
    const pill = $('#header-notif-pill');
    if (!pill) return;
    const cfg = getNotifConfig();
    if (cfg.enabled) {
      pill.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono-num whitespace-nowrap shrink-0 bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/25 transition';
      pill.innerHTML = '<i data-lucide="bell-ring" class="w-2.5 h-2.5"></i><span>ON</span>';
    } else {
      pill.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono-num whitespace-nowrap shrink-0 bg-white/5 text-zinc-400 border border-white/10 hover:border-cyan-500/35 transition';
      pill.innerHTML = '<i data-lucide="bell-off" class="w-2.5 h-2.5"></i><span>OFF</span>';
    }
    refreshIcons();
  }

  function renderNotificationSettingsUI() {
    const cfg = getNotifConfig();
    const enabledEl = $('#notif-enabled');
    const classEnEl = $('#notif-class-enabled');
    const classLeadEl = $('#notif-class-lead');
    const taskEnEl = $('#notif-task-enabled');
    const taskLeadEl = $('#notif-task-lead');
    const optionsBody = $('#notif-options-body');
    const engineBadge = $('#notif-engine-badge');
    const statusText = $('#notif-scheduled-status');

    if (enabledEl) enabledEl.checked = cfg.enabled;
    if (classEnEl) classEnEl.checked = cfg.classEnabled;
    if (classLeadEl) classLeadEl.value = String(cfg.classLeadMinutes);
    if (taskEnEl) taskEnEl.checked = cfg.taskEnabled;
    if (taskLeadEl) taskLeadEl.value = String(cfg.taskLeadMinutes);

    if (optionsBody) {
      optionsBody.classList.toggle('opacity-40', !cfg.enabled);
      optionsBody.classList.toggle('pointer-events-none', !cfg.enabled);
    }

    if (engineBadge) {
      if (isNativeAndroid()) {
        engineBadge.textContent = 'ANDROID NATIVE';
        engineBadge.className = 'font-mono-num text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
      } else {
        engineBadge.textContent = 'WEB PWA';
        engineBadge.className = 'font-mono-num text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/25';
      }
    }

    if (statusText) {
      if (!cfg.enabled) {
        statusText.textContent = 'ปิดอยู่ — แตะสวิตช์เพื่อรับแจ้งเตือนก่อนเข้าเรียนและส่งงาน';
      } else if (isNativeAndroid()) {
        statusText.textContent = `เปิดอยู่ • ตั้งเวลาแจ้งเตือนไว้ ${lastScheduledNotifCount} รายการ`;
      } else {
        statusText.textContent = `เปิดอยู่ • เตือนก่อนเรียน ${cfg.classLeadMinutes} น. / งาน ${formatLeadLabel(cfg.taskLeadMinutes)}`;
      }
    }
  }

  const ACTION_TYPE_TASK = 'CHRONO_TASK_ACTIONS';
  const ACTION_TYPE_CLASS = 'CHRONO_CLASS_ACTIONS';

  async function ensureNativeNotifChannel() {
    const plugin = getLocalNotifPlugin();
    if (!plugin) return;
    if (typeof plugin.createChannel === 'function') {
      try {
        await plugin.createChannel({
          id: NOTIF_CHANNEL_ID,
          name: 'แจ้งเตือนตารางเรียน งาน และสอบ',
          description: 'แจ้งเตือนก่อนเข้าเรียน งานการบ้าน กิจกรรม วันสอบ และโหมดโฟกัสจาก Chrono',
          importance: 4,
          visibility: 1,
          vibration: true,
          lights: true,
          lightColor: '#06b6d4',
        });
      } catch (err) {
        console.warn('[Chrono] createChannel skipped:', err);
      }
    }
    if (typeof plugin.registerActionTypes === 'function') {
      try {
        await plugin.registerActionTypes({
          types: [
            {
              id: ACTION_TYPE_TASK,
              actions: [
                { id: 'mark_done', title: '✓ ทำเสร็จแล้ว' },
                { id: 'snooze_10', title: '⏰ เลื่อน 10 นาที' },
              ],
            },
            {
              id: ACTION_TYPE_CLASS,
              actions: [
                { id: 'snooze_5', title: '⏰ เตือนอีก 5 นาที' },
                { id: 'open_schedule', title: '📅 ดูตารางเรียน' },
              ],
            },
          ],
        });
      } catch (err) {
        console.warn('[Chrono] registerActionTypes skipped:', err);
      }
    }
  }

  async function requestNotificationPermission() {
    const plugin = getLocalNotifPlugin();
    if (isNativeAndroid() && plugin) {
      try {
        const perm = await plugin.requestPermissions();
        return perm?.display === 'granted';
      } catch (err) {
        console.warn('[Chrono] Native permission request error:', err);
        return false;
      }
    }
    if ('Notification' in window) {
      if (Notification.permission === 'granted') return true;
      if (Notification.permission === 'denied') return false;
      const result = await Notification.requestPermission();
      return result === 'granted';
    }
    return false;
  }

  function buildScheduledNotifications() {
    const cfg = getNotifConfig();
    const notifications = [];
    const now = new Date();

    // 1. Recurring weekly class reminders (with Actionable Buttons)
    if (cfg.classEnabled) {
      const lead = Number(cfg.classLeadMinutes) || 15;
      for (const cls of appState.data.classes) {
        const startMin = timeToMinutes(cls.startTime);
        let triggerMin = startMin - lead;
        let triggerDay = Number(cls.day);
        if (triggerMin < 0) {
          triggerDay = (triggerDay + 6) % 7;
          triggerMin += 1440;
        }
        const hour = Math.floor(triggerMin / 60);
        const minute = triggerMin % 60;
        const capWeekday = triggerDay + 1;

        notifications.push({
          id: hashNotifId(`cls:${cls.id}:${triggerDay}:${hour}:${minute}`),
          title: `🔔 อีก ${lead} นาที: ${cls.code} ${cls.name}`,
          body: `เวลา ${cls.startTime}–${cls.endTime}${cls.room ? ' • ' + cls.room : ''}`,
          channelId: NOTIF_CHANNEL_ID,
          actionTypeId: ACTION_TYPE_CLASS,
          smallIcon: 'ic_stat_chrono',
          iconColor: cls.color || '#06b6d4',
          schedule: {
            on: { weekday: capWeekday, hour, minute },
            repeats: true,
            allowWhileIdle: true,
          },
          extra: {
            tab: 'schedule',
            day: cls.day,
            courseCode: cls.code,
            classTitle: `${cls.code} ${cls.name}`,
            classBody: `เริ่ม ${cls.startTime}${cls.room ? ' • ' + cls.room : ''}`,
          },
        });
      }
    }

    // 2. One-shot reminders for upcoming uncompleted tasks & activities
    if (cfg.taskEnabled) {
      const leadMins = Number(cfg.taskLeadMinutes) || 60;
      const taskAlarms = [];

      for (const task of appState.data.tasks) {
        if (task.completed) continue;
        const dueDt = parseLocalDatetime(task.dueDate);
        if (!dueDt || dueDt.getTime() <= now.getTime()) continue;

        const isAssignment = task.category === 'assignment';
        const isUrgent = task.priority === 'urgent';
        const courseTag = task.courseCode ? `[${task.courseCode}] ` : '';

        const leadDt = new Date(dueDt.getTime() - leadMins * 60000);
        if (leadDt.getTime() > now.getTime() + 10000) {
          taskAlarms.push({
            atMs: leadDt.getTime(),
            item: {
              id: hashNotifId(`tsk_lead:${task.id}:${leadMins}`),
              title: `${isUrgent ? '🔥 ด่วนมาก: ' : isAssignment ? '📚 ใกล้ส่งงาน: ' : '✨ กิจกรรม: '}${task.title}`,
              body: `${courseTag}กำหนด ${formatTaskDueShort(task.dueDate)} (อีก ${formatLeadLabel(leadMins)})`,
              channelId: NOTIF_CHANNEL_ID,
              actionTypeId: ACTION_TYPE_TASK,
              smallIcon: 'ic_stat_chrono',
              iconColor: isUrgent ? '#f43f5e' : isAssignment ? '#8b5cf6' : '#f59e0b',
              schedule: { at: leadDt, allowWhileIdle: true },
              extra: { tab: 'tasks', taskId: task.id, taskTitle: task.title },
            },
          });
        }

        if (isUrgent && leadMins < 1440) {
          const dayBeforeDt = new Date(dueDt.getTime() - 24 * 3600000);
          if (dayBeforeDt.getTime() > now.getTime() + 10000) {
            taskAlarms.push({
              atMs: dayBeforeDt.getTime(),
              item: {
                id: hashNotifId(`tsk_24h:${task.id}`),
                title: `⚠️ พรุ่งนี้ถึงกำหนด (ด่วนมาก): ${task.title}`,
                body: `${courseTag}กำหนดส่ง ${formatTaskDueShort(task.dueDate)}`,
                channelId: NOTIF_CHANNEL_ID,
                actionTypeId: ACTION_TYPE_TASK,
                smallIcon: 'ic_stat_chrono',
                iconColor: '#f43f5e',
                schedule: { at: dayBeforeDt, allowWhileIdle: true },
                extra: { tab: 'tasks', taskId: task.id, taskTitle: task.title },
              },
            });
          }
        }

        taskAlarms.push({
          atMs: dueDt.getTime(),
          item: {
            id: hashNotifId(`tsk_due:${task.id}`),
            title: `⏰ ถึงกำหนดแล้ว: ${task.title}`,
            body: `${courseTag}${task.note || (isAssignment ? 'ครบกำหนดส่งงานแล้ว' : 'ถึงเวลากิจกรรมแล้ว')}`,
            channelId: NOTIF_CHANNEL_ID,
            actionTypeId: ACTION_TYPE_TASK,
            smallIcon: 'ic_stat_chrono',
            iconColor: isAssignment ? '#8b5cf6' : '#f59e0b',
            schedule: { at: dueDt, allowWhileIdle: true },
            extra: { tab: 'tasks', taskId: task.id, taskTitle: task.title },
          },
        });
      }

      taskAlarms
        .sort((a, b) => a.atMs - b.atMs)
        .slice(0, 40)
        .forEach((entry) => notifications.push(entry.item));
    }

    return notifications;
  }

  async function syncNotifications(showFeedback = false) {
    const cfg = getNotifConfig();
    const plugin = getLocalNotifPlugin();

    if (isNativeAndroid() && plugin) {
      try {
        // Preserve reserved IDs >= 900000 (snooze one-shots)
        const pending = await plugin.getPending();
        const toCancel = (pending?.notifications || []).filter((n) => Number(n.id) < 900000);
        if (toCancel.length) {
          await plugin.cancel({
            notifications: toCancel.map((n) => ({ id: n.id })),
          });
        }

        if (!cfg.enabled) {
          lastScheduledNotifCount = 0;
          renderNotificationSettingsUI();
          updateHeaderNotifPill();
          return;
        }

        await ensureNativeNotifChannel();
        const toSchedule = buildScheduledNotifications();
        if (toSchedule.length > 0) {
          await plugin.schedule({ notifications: toSchedule });
        }
        lastScheduledNotifCount = toSchedule.length;
        renderNotificationSettingsUI();
        updateHeaderNotifPill();
        if (showFeedback) {
          showToast(`ตั้งเวลาแจ้งเตือนแล้ว ${toSchedule.length} รายการ`, 'emerald');
        }
      } catch (err) {
        console.error('[Chrono] Failed to schedule native notifications:', err);
        if (showFeedback) showToast('ไม่สามารถตั้งเวลาแจ้งเตือนได้ กรุณาตรวจสิทธิ์แอป', 'rose');
      }
      return;
    }

    lastScheduledNotifCount = cfg.enabled ? buildScheduledNotifications().length : 0;
    renderNotificationSettingsUI();
    updateHeaderNotifPill();
  }

  function scheduleNotificationSync() {
    clearTimeout(notifSyncTimer);
    notifSyncTimer = setTimeout(() => {
      syncNotifications(false);
    }, 350);
  }

  async function fireWebNotification(title, body, tab = 'today') {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(title, {
            body,
            icon: './icon-192.png',
            badge: './icon-192.png',
            vibrate: [180, 90, 180],
            data: { tab },
          });
          return;
        }
      }
      new Notification(title, { body, icon: './icon-192.png' });
    } catch (err) {
      console.warn('[Chrono] Web notification fallback error:', err);
    }
  }

  // Web PWA foreground minute check (native APK uses OS AlarmManager directly)
  function checkWebNotifications(now) {
    if (isNativeAndroid()) return;
    const cfg = getNotifConfig();
    if (!cfg.enabled) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const dateStamp = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
    const nowMin = now.getHours() * 60 + now.getMinutes();

    if (cfg.classEnabled) {
      const lead = Number(cfg.classLeadMinutes) || 15;
      for (const cls of getClassesForDay(now.getDay())) {
        const targetMin = timeToMinutes(cls.startTime) - lead;
        if (nowMin === targetMin) {
          const key = `wcls:${dateStamp}:${cls.id}:${lead}`;
          if (!firedWebNotifKeys.has(key)) {
            firedWebNotifKeys.add(key);
            fireWebNotification(
              `🔔 อีก ${lead} นาที: ${cls.code} ${cls.name}`,
              `เวลา ${cls.startTime}–${cls.endTime}${cls.room ? ' • ' + cls.room : ''}`,
              'schedule'
            );
          }
        }
      }
    }

    if (cfg.taskEnabled) {
      const leadMins = Number(cfg.taskLeadMinutes) || 60;
      for (const task of appState.data.tasks) {
        if (task.completed) continue;
        const dueDt = parseLocalDatetime(task.dueDate);
        if (!dueDt) continue;
        const diffMin = Math.round((dueDt.getTime() - now.getTime()) / 60000);
        if (diffMin === leadMins) {
          const key = `wtsk:${task.id}:lead:${leadMins}`;
          if (!firedWebNotifKeys.has(key)) {
            firedWebNotifKeys.add(key);
            fireWebNotification(
              `📚 ใกล้ถึงกำหนด: ${task.title}`,
              `อีก ${formatLeadLabel(leadMins)} (${formatTaskDueShort(task.dueDate)})`,
              'tasks'
            );
          }
        } else if (diffMin === 0) {
          const key = `wtsk:${task.id}:due`;
          if (!firedWebNotifKeys.has(key)) {
            firedWebNotifKeys.add(key);
            fireWebNotification(
              `⏰ ถึงกำหนดแล้ว: ${task.title}`,
              task.note || formatTaskDueShort(task.dueDate),
              'tasks'
            );
          }
        }
      }
    }
  }

  async function sendTestNotification() {
    const granted = await requestNotificationPermission();
    if (!granted) {
      showToast('กรุณาอนุญาตสิทธิ์การแจ้งเตือนในตั้งค่ามือถือ/เบราว์เซอร์ก่อน', 'rose');
      return;
    }

    const plugin = getLocalNotifPlugin();
    if (isNativeAndroid() && plugin) {
      try {
        await ensureNativeNotifChannel();
        const fireAt = new Date(Date.now() + 3000);
        const ver = window.ChronoV16?.APP_VERSION ? `v${window.ChronoV16.APP_VERSION}` : 'v2.0';
        const accentHex = window.ChronoV20?.getWidgetThemePayload?.()?.accent || '#f5b74c';
        await plugin.schedule({
          notifications: [
            {
              id: 999001,
              title: `🔔 ทดสอบการแจ้งเตือน Chrono ${ver} สำเร็จ!`,
              body: 'ลองกดปุ่ม "✓ ทำเสร็จแล้ว" หรือ "⏰ เลื่อน 10 นาที" ด้านล่างได้เลย',
              channelId: NOTIF_CHANNEL_ID,
              actionTypeId: ACTION_TYPE_TASK,
              smallIcon: 'ic_stat_chrono',
              iconColor: accentHex,
              schedule: { at: fireAt, allowWhileIdle: true },
              extra: { tab: 'today', taskTitle: 'ทดสอบการแจ้งเตือน Chrono' },
            },
          ],
        });
        showToast('จะส่งการแจ้งเตือนพร้อมปุ่มกดในอีก 3 วินาที!', 'cyan');
      } catch (err) {
        console.error('[Chrono] Test native notification error:', err);
        showToast('ส่งแจ้งเตือนทดสอบไม่สำเร็จ กรุณาตรวจสอบสิทธิ์แจ้งเตือน', 'rose');
      }
      return;
    }

    const webVer = window.ChronoV16?.APP_VERSION ? `v${window.ChronoV16.APP_VERSION}` : 'v2.0';
    showToast('จะส่งการแจ้งเตือนในอีก 3 วินาที...', 'cyan');
    setTimeout(() => {
      fireWebNotification(
        `🔔 ทดสอบการแจ้งเตือน Chrono ${webVer} สำเร็จ!`,
        'ระบบแจ้งเตือนตารางเรียน งาน และวันสอบพร้อมใช้งานแล้ว',
        'today'
      );
    }, 3000);
  }

  async function handleNotificationAction(action) {
    const actionId = action?.actionId || 'tap';
    const extra = action?.notification?.extra || {};
    const plugin = getLocalNotifPlugin();

    if (actionId === 'mark_done') {
      if (extra.taskId) {
        const task = appState.data.tasks.find((t) => t.id === extra.taskId);
        if (task && !task.completed) {
          task.completed = true;
          saveState();
          renderAll(false);
          showToast(`ทำเครื่องหมาย "${task.title}" เสร็จแล้วจากแจ้งเตือน ✓`, 'emerald');
        }
      } else {
        showToast('รับคำสั่ง "ทำเสร็จแล้ว ✓" จากแถบแจ้งเตือนเรียบร้อย!', 'emerald');
      }
      return;
    }

    if (actionId === 'snooze_10' || actionId === 'snooze_5') {
      const mins = actionId === 'snooze_5' ? 5 : 10;
      if (plugin) {
        try {
          await ensureNativeNotifChannel();
          const snoozeAt = new Date(Date.now() + mins * 60000);
          const title = extra.classTitle
            ? `⏰ เตือนซ้ำ (${mins} น.): ${extra.classTitle}`
            : `⏰ เตือนซ้ำ (${mins} น.): ${extra.taskTitle || 'รายการจาก Chrono'}`;
          const body = extra.classBody || 'ครบเวลาที่เลื่อนแจ้งเตือนไว้แล้ว';
          await plugin.schedule({
            notifications: [
              {
                id: 950000 + Math.floor(Math.random() * 40000),
                title,
                body,
                channelId: NOTIF_CHANNEL_ID,
                actionTypeId: actionId === 'snooze_5' ? ACTION_TYPE_CLASS : ACTION_TYPE_TASK,
                smallIcon: 'ic_stat_chrono',
                iconColor: '#f59e0b',
                schedule: { at: snoozeAt, allowWhileIdle: true },
                extra,
              },
            ],
          });
          showToast(`เลื่อนแจ้งเตือนออกไปอีก ${mins} นาทีแล้ว ⏰`, 'amber');
        } catch (err) {
          console.warn('[Chrono] Snooze schedule failed:', err);
        }
      }
      return;
    }

    if (actionId === 'open_schedule' || extra.tab === 'schedule') {
      if (Number.isInteger(Number(extra.day))) appState.selectedDay = Number(extra.day);
      renderScheduleView();
      switchTab('schedule');
    } else if (extra.tab === 'tasks') {
      switchTab('tasks');
    } else {
      switchTab('today');
    }
  }

  async function consumeNativeWidgetActions() {
    const plugin = getChronoWidgetPlugin();
    if (!isNativeAndroid() || !plugin || typeof plugin.consumePendingActions !== 'function') return;
    try {
      const res = await plugin.consumePendingActions();
      const ids = Array.isArray(res?.completedTaskIds) ? res.completedTaskIds : [];
      if (ids.length > 0) {
        let changed = 0;
        ids.forEach((tid) => {
          const task = appState.data.tasks.find((t) => t.id === tid);
          if (task && !task.completed) {
            task.completed = true;
            changed++;
          }
        });
        if (changed > 0) {
          saveState();
          renderAll(false);
          showToast(`ซิงก์งานที่ติ๊กเสร็จจากวิดเจ็ตแล้ว ${changed} รายการ ✓`, 'emerald');
        }
      }
    } catch (err) {
      console.warn('[Chrono] consumePendingActions error:', err);
    }
  }

  async function setupNativeAndroidShell() {
    if (!isNativeAndroid()) return;

    // 1. Style Android status bar to match active theme (skip when Edge-to-Edge ChronoDevice is active)
    const statusBar = window.Capacitor?.Plugins?.StatusBar;
    if (statusBar && !window.ChronoDevice) {
      try {
        const bgMap = { cyan: '#09090b', emerald: '#070c0a', violet: '#0a0811', amoled: '#000000' };
        await statusBar.setBackgroundColor({ color: bgMap[appState.data.theme] || '#09090b' });
        await statusBar.setStyle({ style: 'DARK' });
      } catch (err) {
        console.warn('[Chrono] StatusBar config skipped:', err);
      }
    }

    // 2. Handle Android hardware Back button & app resume
    const appPlugin = window.Capacitor?.Plugins?.App;
    if (appPlugin && typeof appPlugin.addListener === 'function') {
      appPlugin.addListener('backButton', () => {
        const openModals = $$('.modal-overlay.open');
        if (openModals.length > 0) {
          openModals.forEach((m) => closeModal(m.id));
          return;
        }
        if (appState.activeTab !== 'today') {
          switchTab('today');
          return;
        }
        if (typeof appPlugin.minimizeApp === 'function') {
          appPlugin.minimizeApp();
        } else {
          appPlugin.exitApp?.();
        }
      });

      appPlugin.addListener('appStateChange', ({ isActive }) => {
        if (isActive) {
          consumeNativeWidgetActions();
        }
      });
    }

    // 3. Handle tapping or acting on scheduled notifications
    const notifPlugin = getLocalNotifPlugin();
    if (notifPlugin && typeof notifPlugin.addListener === 'function') {
      await ensureNativeNotifChannel();
      notifPlugin.addListener('localNotificationActionPerformed', handleNotificationAction);
    }

    // 4. Listen for Home Screen Widget tap deep-links & resume sync
    window.addEventListener('chronoOpenTab', (ev) => {
      const targetTab = ev?.detail;
      if (targetTab === 'tasks_add') {
        switchTab('tasks');
        window.ChronoV14?.setTasksSubView?.('tasks');
        setTimeout(() => openTaskModal(null), 120);
        return;
      }
      if (['today', 'schedule', 'tasks', 'focus', 'settings'].includes(targetTab)) {
        switchTab(targetTab);
      }
    });

    window.addEventListener('chronoAppResumed', () => {
      consumeNativeWidgetActions();
      checkLastPinnedWidget();
      renderWidgetSettingsUI();
    });

    window.addEventListener('chronoWidgetPinned', (ev) => {
      const wt = ev?.detail?.widgetType || '';
      if (wt) handleWidgetPinConfirmed(wt);
    });

    await recoverFromNativeBackupMirror();
    consumeNativeWidgetActions();
    checkLastPinnedWidget();
  }

  /* --------------------------------------------------------------------------
   * 15C. HOME SCREEN WIDGET BRIDGE (6 NATIVE ANDROID APPWIDGETS)
   * -------------------------------------------------------------------------- */
  const WIDGET_LABEL_MAP = {
    hero: 'การ์ดฉากคาบถัดไป (4×2)',
    hero_schedule: 'ตารางฉาก & คาบเรียน (4×3)',
    schedule: 'ตารางเรียนวันนี้ (4×3)',
    mini: 'วิชาถัดไป Mini (2×2)',
    tasks: 'เช็กลิสต์งานด่วน (4×2)',
    exam: 'นับถอยหลังวันสอบ (2×2)',
  };

  const WIDGET_COUNT_KEY = {
    hero: 'heroCount',
    hero_schedule: 'heroScheduleCount',
    schedule: 'scheduleCount',
    mini: 'miniCount',
    tasks: 'tasksCount',
    exam: 'examCount',
  };

  let widgetPinLockUntil = 0;
  let widgetPinLockTimer = null;
  let lastPinConfirmedAt = 0;
  let pinBannerHideTimer = null;

  function getChronoWidgetPlugin() {
    return window.Capacitor?.Plugins?.ChronoWidget || null;
  }

  function setWidgetPinButtonsLocked(locked, activeType = '') {
    $$('[data-pin-widget]').forEach((btn) => {
      btn.disabled = Boolean(locked);
      btn.classList.toggle('is-pin-busy', Boolean(locked && btn.dataset.pinWidget === activeType));
      btn.classList.toggle('is-pin-locked', Boolean(locked));
    });
  }

  function showWidgetPinBanner(message, isSuccess = true) {
    const banner = $('#v20-widget-pin-banner');
    const textEl = $('#v20-widget-pin-banner-text');
    if (!banner || !textEl) return;
    textEl.textContent = message;
    banner.dataset.tone = isSuccess ? 'ok' : 'info';
    banner.classList.remove('hidden');
    if (pinBannerHideTimer) clearTimeout(pinBannerHideTimer);
    pinBannerHideTimer = setTimeout(() => {
      banner.classList.add('hidden');
    }, 6500);
  }

  async function handleWidgetPinConfirmed(widgetType) {
    const now = Date.now();
    if (now - lastPinConfirmedAt < 1200) return;
    lastPinConfirmedAt = now;
    const type = WIDGET_LABEL_MAP[widgetType] ? widgetType : 'schedule';
    const label = WIDGET_LABEL_MAP[type];
    try { window.ChronoDevice?.feedback?.(); } catch {}
    const plugin = getChronoWidgetPlugin();
    let total = 0;
    try {
      if (plugin?.getWidgetStatus) {
        const st = await plugin.getWidgetStatus();
        total = Number(st?.installedCount || 0);
      }
    } catch {}
    const totalSuffix = total > 0 ? ` (วางรวม ${total} จุด)` : '';
    showWidgetPinBanner(`✓ เพิ่ม “${label}” ลงหน้าจอหลักแล้ว${totalSuffix}`, true);
    showToast(`เพิ่ม “${label}” ลงหน้าจอหลักเรียบร้อยแล้ว!`, 'emerald');
    renderWidgetSettingsUI();
  }

  async function checkLastPinnedWidget() {
    const plugin = getChronoWidgetPlugin();
    if (!isNativeAndroid() || !plugin || typeof plugin.consumeLastPinnedWidget !== 'function') return;
    try {
      const res = await plugin.consumeLastPinnedWidget();
      if (res?.widgetType) {
        handleWidgetPinConfirmed(res.widgetType);
      }
    } catch {}
  }

  async function syncAndroidWidget(showFeedback = false) {
    const plugin = getChronoWidgetPlugin();
    if (!isNativeAndroid() || !plugin || typeof plugin.syncWidgetData !== 'function') {
      if (showFeedback) {
        showToast('ฟีเจอร์วิดเจ็ตหน้าจอหลักทำงานบนแอป Android (APK)', 'amber');
      }
      return;
    }
    try {
      const widgetTheme = window.ChronoV20?.getWidgetThemePayload?.() || null;
      const res = await plugin.syncWidgetData({
        payload: JSON.stringify({
          classes: appState.data.classes,
          tasks: appState.data.tasks,
          exams: appState.data.exams || [],
          theme: appState.data.theme || 'cyan',
          widgetTheme,
        }),
      });
      await window.ChronoV20?.captureAndSyncHeroScene?.(Boolean(showFeedback));
      if (showFeedback) {
        const count = Number(res?.installedCount || 0);
        showToast(
          count > 0
            ? `ซิงก์ธีม ฉาก และวิดเจ็ตทั้ง ${count} จุดเรียบร้อยแล้ว`
            : 'ซิงก์ข้อมูลเตรียมพร้อมสำหรับวิดเจ็ตทั้ง 6 แบบแล้ว',
          'emerald'
        );
      }
      renderWidgetSettingsUI();
      window.ChronoV20?.renderWidgetPreview?.();
    } catch (err) {
      console.warn('[Chrono] syncWidgetData failed:', err);
      if (showFeedback) showToast('ไม่สามารถซิงก์วิดเจ็ตได้', 'rose');
    }
  }

  async function executePinAndroidWidget(type, beforeTypeCount = 0) {
    const label = WIDGET_LABEL_MAP[type] || 'วิดเจ็ต Chrono';
    const countKey = WIDGET_COUNT_KEY[type] || 'scheduleCount';
    const plugin = getChronoWidgetPlugin();
    if (!plugin || typeof plugin.pinWidget !== 'function') return;

    const lockMs = 2600;
    widgetPinLockUntil = Date.now() + lockMs;
    setWidgetPinButtonsLocked(true, type);
    if (widgetPinLockTimer) clearTimeout(widgetPinLockTimer);
    widgetPinLockTimer = setTimeout(() => {
      setWidgetPinButtonsLocked(false);
    }, lockMs);

    try {
      await syncAndroidWidget(false);
      const pinStartedAt = Date.now();
      const res = await plugin.pinWidget({ widgetType: type });
      if (res?.requested) {
        showWidgetPinBanner(`ส่งคำขอเพิ่ม “${label}” ไปยังหน้าจอหลักแล้ว...`, false);
        showToast(`กำลังเพิ่ม ${label} ลงหน้าจอหลัก...`, 'cyan');

        // Fallback count-diff detection for launchers that drop silently without firing successCallback
        const verifyPlaced = async () => {
          if (lastPinConfirmedAt >= pinStartedAt) return;
          try {
            const st = await plugin.getWidgetStatus?.();
            const afterCount = Number(st?.[countKey] || 0);
            if (afterCount > beforeTypeCount) {
              handleWidgetPinConfirmed(type);
              return;
            }
          } catch {}
          renderWidgetSettingsUI();
        };
        setTimeout(verifyPlaced, 1150);
        setTimeout(verifyPlaced, 2400);
      } else {
        setWidgetPinButtonsLocked(false);
        widgetPinLockUntil = 0;
        showToast('Launcher ไม่รองรับการปักหมุดอัตโนมัติ กรุณากดค้างหน้าโฮม → วิดเจ็ต → Chrono', 'amber');
      }
    } catch (err) {
      setWidgetPinButtonsLocked(false);
      widgetPinLockUntil = 0;
      console.warn('[Chrono] pinWidget failed:', err);
      showToast('กรุณากดค้างที่ว่างบนหน้าจอหลัก → วิดเจ็ต → เลือก Chrono', 'amber');
    }
  }

  async function pinAndroidWidget(widgetType = 'schedule') {
    const type = WIDGET_LABEL_MAP[widgetType] ? widgetType : 'schedule';
    const label = WIDGET_LABEL_MAP[type];
    if (Date.now() < widgetPinLockUntil) {
      return;
    }
    const plugin = getChronoWidgetPlugin();
    if (!isNativeAndroid() || !plugin || typeof plugin.pinWidget !== 'function') {
      showToast(`ติดตั้ง Chrono APK บน Android เพื่อวางวิดเจ็ต "${label}"`, 'cyan');
      return;
    }

    let existingCount = 0;
    try {
      if (typeof plugin.getWidgetStatus === 'function') {
        const st = await plugin.getWidgetStatus();
        existingCount = Number(st?.[WIDGET_COUNT_KEY[type]] || 0);
      }
    } catch {}

    if (existingCount > 0) {
      showConfirm({
        title: 'มีวิดเจ็ตนี้บนหน้าโฮมแล้ว',
        message: `คุณวาง “${label}” บนหน้าจอหลักอยู่แล้ว ×${existingCount} — ต้องการเพิ่มอีกอันไหม?`,
        confirmText: 'เพิ่มอีกอัน',
        confirmTone: 'cyan',
        onConfirm: () => executePinAndroidWidget(type, existingCount),
      });
      return;
    }

    executePinAndroidWidget(type, existingCount);
  }

  function applyWidgetButtonBadges(statusObj) {
    Object.entries(WIDGET_COUNT_KEY).forEach(([type, key]) => {
      const n = Number(statusObj?.[key] || 0);
      const btn = document.querySelector(`[data-pin-widget="${type}"]`);
      const badge = document.querySelector(`[data-pin-status="${type}"]`);
      if (btn) btn.classList.toggle('is-placed', n > 0);
      if (badge) {
        if (n > 0) {
          badge.textContent = `วางแล้ว ×${n}`;
          badge.classList.add('is-placed');
          badge.classList.remove('hidden');
        } else if (type === 'hero' || type === 'hero_schedule') {
          badge.textContent = 'NEW';
          badge.classList.remove('is-placed', 'hidden');
        } else {
          badge.textContent = '';
          badge.classList.remove('is-placed');
          badge.classList.add('hidden');
        }
      }
    });
  }

  async function renderWidgetSettingsUI() {
    const previewEl = $('#widget-live-mini-preview');
    const badgeEl = $('#widget-status-badge');
    const descEl = $('#widget-status-desc');

    if (previewEl && typeof window.ChronoV20?.renderWidgetPreview === 'function') {
      window.ChronoV20.renderWidgetPreview();
    }

    const plugin = getChronoWidgetPlugin();
    if (isNativeAndroid() && plugin && typeof plugin.getWidgetStatus === 'function') {
      try {
        const st = await plugin.getWidgetStatus();
        const count = Number(st?.installedCount || 0);
        applyWidgetButtonBadges(st);
        if (badgeEl) {
          if (count > 0) {
            badgeEl.textContent = `ACTIVE ×${count}`;
            badgeEl.className = 'font-mono-num text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
          } else {
            badgeEl.textContent = '6 WIDGETS';
            badgeEl.className = 'font-mono-num text-[9px] px-1.5 py-0.5 rounded accent-pill border';
          }
        }
        if (descEl) {
          descEl.textContent =
            count > 0
              ? `วางบนหน้าโฮมแล้ว ${count} จุด • ซิงก์ธีม ฉาก และข้อมูลอัตโนมัติ`
              : 'ซิงก์ธีม สีเน้น ฉาก วอลเปเปอร์ และความโปร่งใสอัตโนมัติ';
        }
      } catch (err) {
        console.warn('[Chrono] getWidgetStatus error:', err);
      }
    } else {
      applyWidgetButtonBadges({});
      if (badgeEl) {
        badgeEl.textContent = 'APK • 6 แบบ';
      }
    }
  }

  /* --------------------------------------------------------------------------
   * 16. EVENT DELEGATION & LISTENERS
   * -------------------------------------------------------------------------- */
  function bindEvents() {
    // Bottom navigation tabs
    $$('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Contextual FAB
    $('#fab-add').addEventListener('click', () => {
      if (appState.activeTab === 'schedule') {
        openClassModal(null);
      } else if (appState.activeTab === 'tasks' && appState.tasksSubView === 'scores') {
        window.ChronoV14?.openScoreModal?.(null);
      } else if (appState.activeTab === 'focus') {
        window.ChronoV17?.openExamModal?.(null);
      } else {
        openTaskModal(null);
      }
    });

    // Header add buttons
    $('#btn-add-class-header').addEventListener('click', () => openClassModal(null));
    $('#btn-add-task-header').addEventListener('click', () => {
      if (appState.tasksSubView === 'scores') {
        window.ChronoV14?.openScoreModal?.(null);
      } else {
        openTaskModal(null);
      }
    });

    // Jump to today in schedule
    $('#btn-jump-today-day').addEventListener('click', () => {
      appState.selectedDay = new Date().getDay();
      renderScheduleView();
    });

    // Task category & status filters
    $$('.task-cat-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        appState.taskCategoryFilter = btn.dataset.taskCat;
        renderTasksView();
      });
    });

    $$('.task-status-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        appState.taskStatusFilter = btn.dataset.taskStatus;
        renderTasksView();
      });
    });

    // Home Screen Widget controls (all 3 widget styles!)
    $$('[data-pin-widget]').forEach((btn) => {
      btn.addEventListener('click', () => pinAndroidWidget(btn.dataset.pinWidget));
    });
    $('#btn-refresh-widget')?.addEventListener('click', () => syncAndroidWidget(true));

    // Smart Notifications controls
    $('#notif-enabled')?.addEventListener('change', async (e) => {
      const cfg = getNotifConfig();
      if (e.target.checked) {
        const granted = await requestNotificationPermission();
        if (!granted) {
          e.target.checked = false;
          cfg.enabled = false;
          saveState(false);
          renderNotificationSettingsUI();
          showToast('ยังไม่ได้รับสิทธิ์การแจ้งเตือน กรุณาอนุญาตในการตั้งค่าเครื่อง', 'rose');
          return;
        }
        cfg.enabled = true;
        saveState(false);
        await syncNotifications(true);
      } else {
        cfg.enabled = false;
        saveState(false);
        await syncNotifications(false);
        showToast('ปิดการแจ้งเตือนแล้ว', 'amber');
      }
    });

    $('#notif-class-enabled')?.addEventListener('change', (e) => {
      getNotifConfig().classEnabled = e.target.checked;
      saveState(false);
      syncNotifications(true);
    });

    $('#notif-class-lead')?.addEventListener('change', (e) => {
      getNotifConfig().classLeadMinutes = Number(e.target.value) || 15;
      saveState(false);
      syncNotifications(true);
    });

    $('#notif-task-enabled')?.addEventListener('change', (e) => {
      getNotifConfig().taskEnabled = e.target.checked;
      saveState(false);
      syncNotifications(true);
    });

    $('#notif-task-lead')?.addEventListener('change', (e) => {
      getNotifConfig().taskLeadMinutes = Number(e.target.value) || 60;
      saveState(false);
      syncNotifications(true);
    });

    $('#btn-test-notif')?.addEventListener('click', sendTestNotification);

    // Settings backup & mock controls
    $('#btn-export-json').addEventListener('click', exportBackupJSON);
    $('#btn-import-json').addEventListener('click', () => $('#input-import-file').click());
    $('#input-import-file').addEventListener('change', handleImportFile);
    $('#btn-clear-mock').addEventListener('click', handleClearMockData);
    $('#btn-load-mock').addEventListener('click', handleLoadMockData);
    $('#btn-reset-all').addEventListener('click', handleResetAllData);

    // Multi-day per-day custom slots toggle
    $('#class-custom-slots-toggle')?.addEventListener('change', (e) => {
      if (e.target.checked) {
        $('#class-instructor-multi').value = $('#class-instructor').value;
        appState.classForm.customPerDay = true;
      } else {
        capturePerDaySlotValues();
        $('#class-instructor').value = $('#class-instructor-multi').value;
        appState.classForm.customPerDay = false;
      }
      syncClassFormDayUI();
    });

    // Edit Mode -> "+ เพิ่มวันอื่น" switches smoothly to Add mode prefilled with this course
    $('#btn-add-more-days-course')?.addEventListener('click', () => {
      const id = $('#class-id').value;
      const cls = appState.data.classes.find((c) => c.id === id);
      if (!cls) return;
      openClassModal(null, {
        code: $('#class-code').value.trim().toUpperCase() || cls.code,
        name: $('#class-name').value.trim() || cls.name,
        startTime: $('#class-start').value || cls.startTime,
        endTime: $('#class-end').value || cls.endTime,
        room: $('#class-room').value.trim() || cls.room,
        instructor: $('#class-instructor').value.trim() || cls.instructor,
        color: $('#class-color').value || cls.color,
      });
    });

    // Forms submit
    $('#form-class').addEventListener('submit', handleClassSubmit);
    $('#form-task').addEventListener('submit', handleTaskSubmit);

    // Modal delete buttons
    $('#btn-delete-class-modal').addEventListener('click', () => {
      const id = $('#class-id').value;
      if (id) requestDeleteClass(id);
    });
    $('#btn-delete-task-modal').addEventListener('click', () => {
      const id = $('#task-id').value;
      if (id) requestDeleteTask(id);
    });

    // Confirm modal actions
    $('#confirm-cancel').addEventListener('click', () => {
      appState.confirmCallback = null;
      closeModal('modal-confirm');
    });
    $('#confirm-ok').addEventListener('click', () => {
      const cb = appState.confirmCallback;
      appState.confirmCallback = null;
      closeModal('modal-confirm');
      if (typeof cb === 'function') cb();
    });

    // Close modals via X buttons or backdrop click
    $$('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    $$('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeModal(overlay.id);
      });
    });

    // Keyboard Escape closes open modal
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        $$('.modal-overlay.open').forEach((m) => closeModal(m.id));
      }
    });

    // Global delegated clicks for dynamically rendered elements
    document.addEventListener('click', (e) => {
      const target = e.target;

      // Quick jump tabs (from Today stat cards & section links)
      const jumpBtn = target.closest('[data-jump-tab]');
      if (jumpBtn) {
        if (jumpBtn.dataset.jumpFilter) {
          appState.taskCategoryFilter = jumpBtn.dataset.jumpFilter;
          appState.taskStatusFilter = 'pending';
          renderTasksView();
        }
        switchTab(jumpBtn.dataset.jumpTab);
        return;
      }

      // Day selector button
      const dayBtn = target.closest('[data-select-day]');
      if (dayBtn) {
        appState.selectedDay = Number(dayBtn.dataset.selectDay);
        renderScheduleView();
        return;
      }

      // Form day / quick day presets / color / category / priority / due presets
      const formDayBtn = target.closest('[data-form-day]');
      if (formDayBtn) {
        handleFormDayClick(Number(formDayBtn.dataset.formDay));
        return;
      }
      const dayPresetBtn = target.closest('[data-day-preset]');
      if (dayPresetBtn) {
        applyDayPreset(dayPresetBtn.dataset.dayPreset);
        return;
      }
      const colorBtn = target.closest('[data-form-color]');
      if (colorBtn) {
        setClassFormColor(colorBtn.dataset.formColor);
        return;
      }
      const formCatBtn = target.closest('[data-form-cat]');
      if (formCatBtn) {
        setTaskFormCategory(formCatBtn.dataset.formCat);
        return;
      }
      const formPriBtn = target.closest('[data-form-priority]');
      if (formPriBtn) {
        setTaskFormPriority(formPriBtn.dataset.formPriority);
        return;
      }
      const duePresetBtn = target.closest('[data-due-preset]');
      if (duePresetBtn) {
        applyDuePreset(duePresetBtn.dataset.duePreset);
        return;
      }

      // Quick add triggers from empty states
      if (target.closest('[data-quick-add-class]')) {
        openClassModal(null);
        return;
      }
      if (target.closest('[data-quick-add-task]')) {
        openTaskModal(null);
        return;
      }

      // Delete class
      const delClassBtn = target.closest('[data-delete-class]');
      if (delClassBtn) {
        requestDeleteClass(delClassBtn.dataset.deleteClass);
        return;
      }

      // Edit class
      const editClassBtn = target.closest('[data-edit-class]');
      if (editClassBtn) {
        openClassModal(editClassBtn.dataset.editClass);
        return;
      }

      // Toggle task completion
      const toggleTaskBtn = target.closest('[data-toggle-task]');
      if (toggleTaskBtn) {
        toggleTaskCompleted(toggleTaskBtn.dataset.toggleTask);
        return;
      }

      // Delete task
      const delTaskBtn = target.closest('[data-delete-task]');
      if (delTaskBtn) {
        requestDeleteTask(delTaskBtn.dataset.deleteTask);
        return;
      }

      // Edit task
      const editTaskBtn = target.closest('[data-edit-task]');
      if (editTaskBtn) {
        openTaskModal(editTaskBtn.dataset.editTask);
        return;
      }

      // Open Course Hub on class card tap
      const openHubEl = target.closest('[data-open-course-hub]');
      if (openHubEl) {
        window.ChronoV14?.openCourseHub?.(openHubEl.dataset.openCourseHub);
        return;
      }
    });
  }

  /* --------------------------------------------------------------------------
   * 17. REAL-TIME TICK LOOP & BOOTSTRAP
   * -------------------------------------------------------------------------- */
  let lastMinuteMarker = -1;
  let lastDateKey = '';

  function tickLive() {
    const now = new Date();
    const dateKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;

    // Handle midnight day rollover cleanly
    if (lastDateKey && dateKey !== lastDateKey) {
      const prevDay = (now.getDay() + 6) % 7;
      if (appState.selectedDay === prevDay) {
        appState.selectedDay = now.getDay();
      }
      lastDateKey = dateKey;
      renderAll(true);
      return;
    }
    lastDateKey = dateKey;

    renderTodayHeader(now);
    const heroTransitioned = renderHeroCard(now, false);
    window.ChronoV14?.onTick?.(now);
    window.ChronoV17?.onTick?.(now);

    // Sync timeline & schedule immediately when a class starts/ends or every minute boundary
    const minuteMarker = now.getHours() * 60 + now.getMinutes();
    if (heroTransitioned || minuteMarker !== lastMinuteMarker) {
      lastMinuteMarker = minuteMarker;
      renderTodayOverview();
      renderScheduleView();
      checkWebNotifications(now);
    }
  }

  function exposeCoreAPI() {
    window.__ChronoCore = {
      appState,
      DAYS,
      SUBJECT_COLORS,
      THAI_MONTHS_SHORT,
      STORAGE_KEY,
      NOTIF_CHANNEL_ID,
      $,
      $$,
      uid,
      escapeHtml,
      pad2,
      timeToMinutes,
      normalizeTimeHHMM,
      formatThaiDateFull,
      formatLocalDatetimeInput,
      parseLocalDatetime,
      formatTaskDueShort,
      hexToRgba,
      getDayInfo,
      getClassesForDay,
      getCourseDays,
      getUniqueCourses,
      getCourseMeta,
      computeLiveClassStatus,
      saveState,
      renderAll,
      renderScheduleView,
      renderTasksView,
      renderTodayOverview,
      renderSettingsView,
      switchTab,
      openModal,
      closeModal,
      showConfirm,
      showToast,
      refreshIcons,
      openClassModal,
      openTaskModal,
      toggleTaskCompleted,
      isNativeAndroid,
      getLocalNotifPlugin,
      getChronoWidgetPlugin,
      ensureNativeNotifChannel,
      syncAndroidWidget,
      pinAndroidWidget,
      renderWidgetSettingsUI,
      syncNotifications,
      getOrderedSelectedDays,
      capturePerDaySlotValues,
      buildBackupPayload,
      sanitizeImportedData,
      sanitizeDriveSync,
    };
  }

  function init() {
    exposeCoreAPI();
    loadState();
    initClassFormPickers();
    bindEvents();
    setupPWA();
    setupNativeAndroidShell();
    window.ChronoV14?.init?.();
    window.ChronoV17?.init?.();

    // Respect manifest shortcut URL hash (#schedule, #tasks, #focus, #settings)
    const initialHash = location.hash.replace('#', '');
    if (['today', 'schedule', 'tasks', 'focus', 'settings'].includes(initialHash)) {
      switchTab(initialHash);
    }

    const now = new Date();
    lastDateKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
    lastMinuteMarker = now.getHours() * 60 + now.getMinutes();
    renderAll(true);
    syncNotifications(false);
    syncAndroidWidget(false);

    // Start 1-second real-time clock & countdown loop
    setInterval(tickLive, 1000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
