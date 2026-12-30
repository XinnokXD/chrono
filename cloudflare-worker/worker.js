/**
 * Chrono AI Proxy — Cloudflare Worker
 * ------------------------------------------------------------
 * Lets everyday Chrono users parse schedule screenshots, LINE chats,
 * syllabi, and short Thai/English commands WITHOUT setting up an API key.
 *
 * Privacy-first:
 * - No user images, prompts, or schedule data are logged or persisted.
 * - Only an optional hashed rate-limit counter per day is stored (KV or memory).
 *
 * Required secret:
 *   wrangler secret put GEMINI_API_KEY
 *
 * Optional vars (wrangler.toml):
 *   DAILY_LIMIT     = "10"
 *   GEMINI_MODELS   = "gemini-2.5-flash,gemini-2.5-flash-lite"
 *   ALLOWED_ORIGINS = "https://localhost,capacitor://localhost,http://localhost,https://xinnokxd.github.io"
 *
 * Optional KV binding:
 *   RATE_LIMIT (stores only sha256(clientId+day) -> count with 24h TTL)
 */

const MAX_IMAGE_BASE64_CHARS = 5_500_000; // ~4 MB binary image
const MAX_TEXT_CHARS = 8_000;
const memoryRateMap = new Map();

const SYSTEM_PROMPT = `คุณคือผู้ช่วยจัดการตารางเรียนของแอป Chrono (ประเทศไทย)
หน้าที่ของคุณคือวิเคราะห์ข้อความหรือรูปภาพ (ตารางเรียน, ประกาศใน LINE, Syllabus, ตารางสอบ, หรือคำสั่งสั้นๆ) แล้วตอบกลับเป็น JSON Object เดียวเท่านั้น ตามรูปแบบนี้:
{
  "kind": "multi" | "move_class" | "delete_class" | "query" | "unknown",
  "summary": "สรุปภาษาไทยสั้นๆ 1 ประโยคที่เข้าใจง่าย ไม่ใช้ศัพท์เทคนิค",
  "classes": [
    { "day": 1, "code": "140107", "name": "Anti-corruption", "startTime": "09:30", "endTime": "11:00", "room": "PSB1309", "instructor": "" }
  ],
  "tasks": [
    { "code": "AI340", "title": "ส่งรายงาน Lab 5", "dueDate": "2027-01-03", "dueTime": "23:59", "category": "assignment" }
  ],
  "exams": [
    { "code": "CS301", "title": "สอบปลายภาค Algorithms", "dateTime": "2027-01-05T09:00", "type": "final", "room": "SC201", "seat": "", "note": "" }
  ],
  "scores": [
    { "code": "CS301", "label": "สอบกลางภาค", "category": "midterm", "earned": 26, "max": 30, "weight": 25, "note": "" }
  ],
  "move": { "code": "DB302", "fromDay": null, "toDay": 5, "startTime": "13:00", "endTime": "15:00" },
  "deleteTarget": { "code": "EN204", "day": 2 }
}
กติกา:
- day: 0=อาทิตย์, 1=จันทร์, 2=อังคาร, 3=พุธ, 4=พฤหัสบดี, 5=ศุกร์, 6=เสาร์
- เวลาเป็นรูปแบบ 24 ชั่วโมง HH:mm
- วันที่อ้างอิงจาก todayIso ที่ให้มา (ถ้ามีคำว่า "พรุ่งนี้", "ศุกร์หน้า")
- ถ้าวิชาเดียวเรียนหลายวัน ให้แยก object ตามวัน
- scores.category ใช้ค่า: "classwork" | "quiz" | "midterm" | "final" (weight เป็นตัวเลข % เช่น 20 หรือ null ถ้าไม่ระบุ)
- title ของ tasks และ exams ให้สรุปสั้นกระชับ (เช่น "แบบฝึกหัด", "รายงาน Lab 5", "สอบกลางภาค") ห้ามก๊อปปี้ทั้งประโยคพร้อมวันที่/เวลา/คำว่า "วิชา..." ลงใน title
- ถ้ามีรายชื่อวิชา courses แนบมา ให้เทียบชื่อวิชาให้ตรงกับ code จริงของผู้ใช้
- ใส่เฉพาะ array ที่มีข้อมูลจริง อันไหนไม่มีให้เป็น []
- ถ้าเป็นคำสั่งย้ายคาบ ให้ตั้ง kind="move_class" และเติม move
- ถ้าเป็นคำสั่งลบคาบ ให้ตั้ง kind="delete_class" และเติม deleteTarget
- ถ้าเป็นคำถามเช่น "พรุ่งนี้เรียนอะไร" ให้ตั้ง kind="query" และสรุปใน summary`;

function getAllowedOrigins(env) {
  const raw = env?.ALLOWED_ORIGINS || 'https://localhost,capacitor://localhost,http://localhost,https://xinnokxd.github.io';
  return raw.split(',').map((s) => s.trim()).filter(Boolean);
}

function buildCorsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const allowed = getAllowedOrigins(env);
  const allowOrigin = !origin
    ? '*'
    : allowed.some((a) => origin === a || origin.startsWith(a + ':'))
      ? origin
      : allowed[0] || '';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Chrono-Device',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}

function jsonResponse(data, status, corsHeaders) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders,
    },
  });
}

async function hashKey(raw) {
  const bytes = new TextEncoder().encode(raw);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function checkAndIncrementQuota(request, env) {
  const limit = Math.max(1, parseInt(env?.DAILY_LIMIT || '10', 10) || 10);
  const day = new Date().toISOString().slice(0, 10);
  const device = (request.headers.get('X-Chrono-Device') || '').trim().slice(0, 64);
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const bucketKey = `q:${day}:${await hashKey(`${device}|${ip}`)}`;

  // Use Cloudflare KV when bound, else fallback to per-isolate memory map
  if (env?.RATE_LIMIT && typeof env.RATE_LIMIT.get === 'function') {
    const current = parseInt((await env.RATE_LIMIT.get(bucketKey)) || '0', 10) || 0;
    if (current >= limit) {
      return { ok: false, used: current, limit };
    }
    await env.RATE_LIMIT.put(bucketKey, String(current + 1), { expirationTtl: 86400 });
    return { ok: true, used: current + 1, limit };
  }

  // Prune old days lightly
  if (memoryRateMap.size > 5000) {
    for (const k of memoryRateMap.keys()) {
      if (!k.startsWith(`q:${day}:`)) memoryRateMap.delete(k);
    }
  }
  const current = memoryRateMap.get(bucketKey) || 0;
  if (current >= limit) {
    return { ok: false, used: current, limit };
  }
  memoryRateMap.set(bucketKey, current + 1);
  return { ok: true, used: current + 1, limit };
}

function extractJsonObject(text) {
  const cleaned = String(text || '').trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fence ? fence[1].trim() : cleaned;
  const parsed = JSON.parse(candidate);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid JSON structure from model');
  }
  return {
    kind: typeof parsed.kind === 'string' ? parsed.kind : 'multi',
    summary: typeof parsed.summary === 'string' ? parsed.summary.slice(0, 280) : '',
    classes: Array.isArray(parsed.classes) ? parsed.classes.slice(0, 40) : [],
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks.slice(0, 30) : [],
    exams: Array.isArray(parsed.exams) ? parsed.exams.slice(0, 20) : [],
    scores: Array.isArray(parsed.scores) ? parsed.scores.slice(0, 30) : [],
    move: parsed.move && typeof parsed.move === 'object' ? parsed.move : null,
    deleteTarget: parsed.deleteTarget && typeof parsed.deleteTarget === 'object' ? parsed.deleteTarget : null,
  };
}

async function callGeminiWithFallback({ apiKey, models, parts, fetchImpl }) {
  let lastError = 'AI service unavailable';
  let lastStatus = 502;

  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          response_mime_type: 'application/json',
          temperature: 0.1,
        },
      }),
    });

    if (res.ok) {
      const payload = await res.json();
      const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const result = extractJsonObject(rawText);
      return { ok: true, model, result };
    }

    lastStatus = res.status;
    let errMsg = `HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      errMsg = errBody?.error?.message || errMsg;
    } catch {}
    lastError = errMsg;

    // Only retry next fallback model on transient/quota/deprecated-model errors
    if (res.status !== 429 && res.status !== 503 && res.status !== 404 && res.status !== 500) {
      break;
    }
  }

  return { ok: false, status: lastStatus, error: lastError };
}

export function resetMemoryQuotaForTests() {
  memoryRateMap.clear();
}

export async function handleRequest(request, env = {}, fetchImpl = fetch) {
  const cors = buildCorsHeaders(request, env);
  const url = new URL(request.url);

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors });
  }

  if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
    return jsonResponse({ ok: true, service: 'chrono-ai-proxy', hasKey: Boolean(env?.GEMINI_API_KEY) }, 200, cors);
  }

  if (request.method !== 'POST' || url.pathname !== '/parse') {
    return jsonResponse({ ok: false, error: 'Not found' }, 404, cors);
  }

  const apiKey = (env?.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return jsonResponse({ ok: false, error: 'ยังไม่ได้ตั้งค่า GEMINI_API_KEY บน Worker' }, 503, cors);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: 'รูปแบบข้อมูลไม่ถูกต้อง' }, 400, cors);
  }

  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  const imageBase64 = typeof body?.imageBase64 === 'string' ? body.imageBase64.replace(/^data:image\/[a-z+]+;base64,/i, '').trim() : '';
  const mimeType = typeof body?.mimeType === 'string' && /^image\/(jpeg|jpg|png|webp)$/i.test(body.mimeType) ? body.mimeType : 'image/jpeg';
  const todayIso = typeof body?.todayIso === 'string' ? body.todayIso.slice(0, 10) : new Date().toISOString().slice(0, 10);

  if (!text && !imageBase64) {
    return jsonResponse({ ok: false, error: 'กรุณาส่งข้อความหรือรูปภาพ' }, 400, cors);
  }
  if (text.length > MAX_TEXT_CHARS) {
    return jsonResponse({ ok: false, error: 'ข้อความยาวเกินไป (สูงสุด 8,000 ตัวอักษร)' }, 413, cors);
  }
  if (imageBase64.length > MAX_IMAGE_BASE64_CHARS) {
    return jsonResponse({ ok: false, error: 'ไฟล์รูปใหญ่เกินไป (สูงสุด ~4 MB)' }, 413, cors);
  }

  const quota = await checkAndIncrementQuota(request, env);
  if (!quota.ok) {
    return jsonResponse(
      {
        ok: false,
        code: 'QUOTA_EXCEEDED',
        error: `วันนี้ใช้โควต้าอ่านด้วย AI ครบ ${quota.limit} ครั้งแล้ว ลองใหม่พรุ่งนี้หรือใช้วิธีวางข้อความแบบออฟไลน์ได้เลย`,
        remaining: 0,
        limit: quota.limit,
      },
      429,
      cors
    );
  }

  const models = (env?.GEMINI_MODELS || 'gemini-3.5-flash,gemini-3.5-flash-lite,gemini-flash-lite-latest')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);

  const coursesList = Array.isArray(body?.courses)
    ? body.courses
        .slice(0, 30)
        .map((c) => ({ code: String(c?.code || '').slice(0, 16), name: String(c?.name || '').slice(0, 80) }))
        .filter((c) => c.code || c.name)
    : [];
  const coursesHint = coursesList.length ? `\nรายวิชาในตารางของผู้ใช้: ${JSON.stringify(coursesList)}` : '';

  const parts = [{ text: `${SYSTEM_PROMPT}\ntodayIso: ${todayIso}${coursesHint}` }];
  if (text) parts.push({ text: `ข้อความจากผู้ใช้:\n${text}` });
  if (imageBase64) parts.push({ inline_data: { mime_type: mimeType, data: imageBase64 } });

  try {
    const out = await callGeminiWithFallback({ apiKey, models, parts, fetchImpl });
    if (!out.ok) {
      return jsonResponse(
        {
          ok: false,
          error: 'ระบบ AI ไม่ว่างชั่วคราว ลองใหม่อีกครั้งหรือใช้วิธีวางข้อความแทน',
          upstreamStatus: out.status,
        },
        502,
        cors
      );
    }

    return jsonResponse(
      {
        ok: true,
        model: out.model,
        remaining: Math.max(0, quota.limit - quota.used),
        limit: quota.limit,
        data: out.result,
      },
      200,
      cors
    );
  } catch {
    return jsonResponse({ ok: false, error: 'เกิดข้อผิดพลาดระหว่างวิเคราะห์ข้อมูล' }, 502, cors);
  }
}

export default {
  async fetch(request, env) {
    return handleRequest(request, env, fetch);
  },
};
