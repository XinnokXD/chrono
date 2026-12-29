import test from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest, resetMemoryQuotaForTests } from './worker.js';

function makeReq(path, method = 'POST', body = null, headers = {}) {
  const init = {
    method,
    headers: { 'Content-Type': 'application/json', 'Origin': 'https://localhost', ...headers },
  };
  if (body !== null) init.body = JSON.stringify(body);
  return new Request(`https://chrono-ai-proxy.example.workers.dev${path}`, init);
}

test('GET /health returns ok without revealing secret', async () => {
  const res = await handleRequest(makeReq('/health', 'GET'), { GEMINI_API_KEY: 'secret-123' });
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.ok, true);
  assert.equal(json.hasKey, true);
  assert.equal(JSON.stringify(json).includes('secret-123'), false);
});

test('OPTIONS returns CORS headers', async () => {
  const res = await handleRequest(makeReq('/parse', 'OPTIONS'), {});
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'https://localhost');
});

test('POST /parse rejects missing text and image', async () => {
  resetMemoryQuotaForTests();
  const res = await handleRequest(makeReq('/parse', 'POST', {}), { GEMINI_API_KEY: 'k' });
  assert.equal(res.status, 400);
});

test('POST /parse returns structured data and falls back on 429', async () => {
  resetMemoryQuotaForTests();
  const calls = [];
  const fakeFetch = async (url) => {
    calls.push(url);
    if (url.includes('gemini-3.5-flash:')) {
      return new Response(JSON.stringify({ error: { message: 'Quota exceeded' } }), { status: 429 });
    }
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    kind: 'multi',
                    summary: 'พบ 1 งาน และ 1 วันสอบ',
                    classes: [],
                    tasks: [{ code: 'AI340', title: 'ส่ง Lab 5', dueDate: '2027-01-03', dueTime: '23:59' }],
                    exams: [{ code: 'CS301', title: 'ปลายภาค Algorithms', dateTime: '2027-01-05T09:00', room: 'SC201' }],
                  }),
                },
              ],
            },
          },
        ],
      }),
      { status: 200 }
    );
  };

  const res = await handleRequest(
    makeReq('/parse', 'POST', { text: 'ส่ง Lab 5 AI340', todayIso: '2026-12-29' }, { 'X-Chrono-Device': 'dev-1' }),
    { GEMINI_API_KEY: 'k', DAILY_LIMIT: '2' },
    fakeFetch
  );

  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.ok, true);
  assert.equal(json.model, 'gemini-3.5-flash-lite');
  assert.equal(json.remaining, 1);
  assert.equal(json.data.tasks.length, 1);
  assert.equal(json.data.exams.length, 1);
  assert.equal(calls.length, 2);
});

test('POST /parse enforces daily quota', async () => {
  resetMemoryQuotaForTests();
  const okFetch = async () =>
    new Response(
      JSON.stringify({
        candidates: [{ content: { parts: [{ text: '{"kind":"query","summary":"ว่าง","classes":[],"tasks":[],"exams":[]}' }] } }],
      }),
      { status: 200 }
    );
  const env = { GEMINI_API_KEY: 'k', DAILY_LIMIT: '1' };
  const h = { 'X-Chrono-Device': 'dev-quota', 'CF-Connecting-IP': '1.2.3.4' };

  const r1 = await handleRequest(makeReq('/parse', 'POST', { text: 'ว่างไหม' }, h), env, okFetch);
  assert.equal(r1.status, 200);
  const r2 = await handleRequest(makeReq('/parse', 'POST', { text: 'ว่างไหม' }, h), env, okFetch);
  assert.equal(r2.status, 429);
  const j2 = await r2.json();
  assert.equal(j2.code, 'QUOTA_EXCEEDED');
});
