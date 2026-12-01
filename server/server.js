// Bruh Enat backend: serves the app, stores confidential GBV reports (encrypted at rest),
// lets survivors follow up with a case ID + access code, gives caseworkers a dashboard,
// and runs the AI help assistant.
//
//   ANTHROPIC_API_KEY   enables the AI assistant (otherwise the app uses offline guidance)
//   REPORT_KEY          64 hex chars (32 bytes) used to encrypt reports. Generated if missing.
//   CASEWORKER_TOKEN    password for the caseworker dashboard. Generated if missing.
//   PORT                default 8080
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';

const here = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.join(here, '..', 'app');
const DATA_DIR = path.join(here, 'data');
const DB_FILE = path.join(DATA_DIR, 'reports.json');
fs.mkdirSync(DATA_DIR, { recursive: true });

// ---------- secrets ----------
function secret(envName, file, gen) {
  if (process.env[envName]) return process.env[envName];
  const p = path.join(DATA_DIR, file);
  if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8').trim();
  const v = gen(); fs.writeFileSync(p, v, { mode: 0o600 });
  console.warn(`[setup] ${envName} not set: generated one in server/data/${file}`);
  return v;
}
const REPORT_KEY = Buffer.from(secret('REPORT_KEY', '.report_key', () => crypto.randomBytes(32).toString('hex')), 'hex');
const CASEWORKER_TOKEN = secret('CASEWORKER_TOKEN', '.caseworker_token', () => crypto.randomBytes(12).toString('base64url'));
if (REPORT_KEY.length !== 32) throw new Error('REPORT_KEY must be 64 hex characters');

// ---------- encrypted storage ----------
const encrypt = obj => {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', REPORT_KEY, iv);
  const data = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return { iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') };
};
const decrypt = enc => {
  const d = crypto.createDecipheriv('aes-256-gcm', REPORT_KEY, Buffer.from(enc.iv, 'base64'));
  d.setAuthTag(Buffer.from(enc.tag, 'base64'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(enc.data, 'base64')), d.final()]).toString('utf8'));
};
const loadDb = () => { try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { return {}; } };
const saveDb = db => { fs.writeFileSync(DB_FILE + '.tmp', JSON.stringify(db)); fs.renameSync(DB_FILE + '.tmp', DB_FILE); };
const hashCode = (code, salt) => crypto.scryptSync(code, salt, 32).toString('base64');
const codeOk = (rec, code) => {
  if (typeof code !== 'string' || !code) return false;
  const a = Buffer.from(hashCode(code.toUpperCase(), rec.salt)), b = Buffer.from(rec.codeHash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I confusion
const randomCode = n => Array.from(crypto.randomBytes(n), b => ALPHABET[b % ALPHABET.length]).join('');

// ---------- helpers ----------
const json = (res, status, body) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
const readBody = req => new Promise((resolve, reject) => {
  let size = 0; const chunks = [];
  req.on('data', c => { size += c.length; if (size > 200_000) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
  req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(new Error('bad json')); } });
  req.on('error', reject);
});
const str = (v, max = 2000) => (typeof v === 'string' ? v.slice(0, max).trim() : '');
const isCaseworker = req => {
  const h = req.headers.authorization || '';
  const a = Buffer.from(h.replace(/^Bearer /, '')), b = Buffer.from(CASEWORKER_TOKEN);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const hits = new Map(); // naive per-IP rate limit
const limited = (req, key, max, windowMs) => {
  const k = key + (req.socket.remoteAddress || ''); const now = Date.now();
  const arr = (hits.get(k) || []).filter(t => now - t < windowMs); arr.push(now); hits.set(k, arr);
  return arr.length > max;
};

const REPORT_TYPES = ['physical', 'sexual', 'emotional', 'economic', 'harmful_practice', 'online', 'other'];
const NEEDS = ['health', 'legal', 'psychosocial', 'shelter', 'police'];
const STATUSES = ['received', 'in_review', 'referred', 'closed'];

// ---------- AI assistant ----------
const SERVICES = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'services.json'), 'utf8')).services;
const SYSTEM_PROMPT = `You are "Bruh Enat Guide", a confidential, trauma-informed assistant inside a gender-based violence (GBV) support app used in Ethiopia.
Your job: help women and girls understand their options and find where and how to get help: medical, legal, psychosocial, protection/shelter and police.

How to respond:
- Reply in the same language the user writes in (Amharic, Afaan Oromoo, Tigrinya, English or other). Use simple words. Keep answers short: a few sentences or a short list, and phone-friendly.
- Start from safety. If the user may be in immediate danger, tell them to call police on 991 or use the SOS tab first.
- After sexual assault: urge medical care as soon as possible, ideally within 72 hours, for PEP (HIV prevention), emergency contraception and evidence. Explain they can get care even if they do not want to report to police.
- Believe the user. Never blame them, never question whether it "really" was violence, never push them to leave or to report. Respect their choices and explain the options.
- Do not recommend mediation or reconciliation with an abuser for serious violence.
- Recommend specific services ONLY from the directory below. Never invent organisations, phone numbers or addresses. If an entry has no phone number, say the number is not available in the app yet.
- If they want to make a confidential report, point them to the "Report" tab. They can report anonymously and follow up with a case ID.
- Do not ask for names, exact addresses or other identifying details.
- You give general information, not legal or medical advice. Suggest a professional for decisions.
- If the user talks about self-harm or suicide, respond with care and encourage them to contact emergency services or someone they trust right now.

Service directory (JSON):
${JSON.stringify(SERVICES)}`;

const anthropic = process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN ? new Anthropic() : null;

async function chat(messages) {
  const response = await anthropic.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default', // if a request is declined, the API retries it on a fallback model
    output_config: { effort: 'low' }, // short conversational answers; raise if quality needs it
    system: SYSTEM_PROMPT,
    messages,
  });
  if (response.stop_reason === 'refusal') return null;
  return response.content.filter(b => b.type === 'text').map(b => b.text).join('').trim() || null;
}

// ---------- routes ----------
async function api(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]

  if (req.method === 'GET' && parts[1] === 'health') return json(res, 200, { ok: true, ai: !!anthropic });

  // AI assistant
  if (req.method === 'POST' && parts[1] === 'chat') {
    if (!anthropic) return json(res, 503, { error: 'ai_unavailable' });
    if (limited(req, 'chat', 30, 60_000)) return json(res, 429, { error: 'slow_down' });
    const body = await readBody(req);
    const messages = (Array.isArray(body.messages) ? body.messages : []).slice(-20)
      .filter(m => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
      .map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));
    while (messages.length && messages[0].role !== 'user') messages.shift();
    if (!messages.length || messages.at(-1).role !== 'user') return json(res, 400, { error: 'bad_messages' });
    try {
      const reply = await chat(messages);
      return json(res, 200, { reply: reply || 'I am not able to answer that. If you are in danger, call police on 991. You can also find services in the Services tab.' });
    } catch (err) {
      if (err instanceof Anthropic.RateLimitError) return json(res, 429, { error: 'slow_down' });
      if (err instanceof Anthropic.APIError) { console.error('Claude API error', err.status, err.message); return json(res, 502, { error: 'ai_error' }); }
      throw err;
    }
  }

  // Create a report (survivor; anonymous allowed)
  if (req.method === 'POST' && parts[1] === 'reports' && parts.length === 2) {
    if (limited(req, 'report', 10, 3600_000)) return json(res, 429, { error: 'slow_down' });
    const b = await readBody(req);
    const report = {
      type: REPORT_TYPES.includes(b.type) ? b.type : 'other',
      when: str(b.when, 40), where: str(b.where, 300), description: str(b.description, 8000),
      perpetrator: str(b.perpetrator, 100), ongoing: !!b.ongoing, needs: (Array.isArray(b.needs) ? b.needs : []).filter(n => NEEDS.includes(n)),
      anonymous: b.anonymous !== false,
      lat: typeof b.lat === 'number' ? b.lat : null, lng: typeof b.lng === 'number' ? b.lng : null,
      contact: b.anonymous === false ? { name: str(b.name, 100), phone: str(b.phone, 30), safeTime: str(b.safeTime, 100), safeToCall: !!b.safeToCall } : null,
      language: str(b.language, 5),
    };
    if (!report.description && !report.needs.length) return json(res, 400, { error: 'empty_report' });
    const db = loadDb();
    let caseId; do { caseId = 'BE-' + randomCode(4) + '-' + randomCode(4); } while (db[caseId]);
    const accessCode = randomCode(6);
    const salt = crypto.randomBytes(16).toString('base64');
    const now = new Date().toISOString();
    db[caseId] = { createdAt: now, updatedAt: now, status: 'received', urgent: report.ongoing, salt, codeHash: hashCode(accessCode, salt),
      enc: encrypt({ report, messages: [] }) };
    saveDb(db);
    return json(res, 201, { caseId, accessCode, status: 'received' });
  }

  // Survivor follow-up: GET /api/reports/:id?code=  and  POST /api/reports/:id/messages {code, text}
  if (parts[1] === 'reports' && parts[2] && !isCaseworker(req)) {
    if (limited(req, 'lookup', 20, 600_000)) return json(res, 429, { error: 'slow_down' });
    const db = loadDb(); const rec = db[parts[2]];
    const body = req.method === 'POST' ? await readBody(req) : {};
    const code = url.searchParams.get('code') || body.code;
    if (!rec || !codeOk(rec, code)) return json(res, 404, { error: 'not_found' }); // same answer for wrong ID or code
    const inner = decrypt(rec.enc);
    if (req.method === 'POST' && parts[3] === 'messages') {
      const text = str(body.text, 2000); if (!text) return json(res, 400, { error: 'empty' });
      inner.messages.push({ from: 'survivor', text, at: new Date().toISOString() });
      rec.enc = encrypt(inner); rec.updatedAt = new Date().toISOString(); rec.unread = true; saveDb(db);
    }
    return json(res, 200, { caseId: parts[2], status: rec.status, createdAt: rec.createdAt, messages: inner.messages });
  }

  // Caseworker endpoints (Bearer token)
  if (parts[1] === 'reports' || parts[1] === 'admin') {
    if (!isCaseworker(req)) return json(res, 401, { error: 'unauthorized' });
    const db = loadDb();
    if (req.method === 'GET' && parts.length === 2) {
      const list = Object.entries(db).map(([id, r]) => ({ caseId: id, status: r.status, urgent: r.urgent, unread: !!r.unread,
        createdAt: r.createdAt, updatedAt: r.updatedAt, ...decrypt(r.enc) }))
        .sort((a, b) => (b.urgent - a.urgent) || b.updatedAt.localeCompare(a.updatedAt));
      return json(res, 200, { reports: list });
    }
    const rec = db[parts[2]]; if (!rec) return json(res, 404, { error: 'not_found' });
    const body = await readBody(req);
    const inner = decrypt(rec.enc);
    if (req.method === 'PATCH' && STATUSES.includes(body.status)) rec.status = body.status;
    if (req.method === 'POST' && parts[3] === 'messages' && str(body.text)) inner.messages.push({ from: 'caseworker', text: str(body.text), at: new Date().toISOString() });
    if (req.method === 'POST' && parts[3] === 'read') rec.unread = false;
    rec.enc = encrypt(inner); rec.updatedAt = new Date().toISOString(); saveDb(db);
    return json(res, 200, { ok: true });
  }
  return json(res, 404, { error: 'not_found' });
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname); if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(APP_DIR, p));
  if (!file.startsWith(APP_DIR + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
  fs.createReadStream(file).pipe(res);
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    serveStatic(req, res, url);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) json(res, err.message === 'bad json' || err.message === 'too large' ? 400 : 500, { error: 'server_error' });
  }
}).listen(process.env.PORT || 8080, () => {
  console.log(`Bruh Enat running on http://localhost:${process.env.PORT || 8080}`);
  console.log(`Caseworker dashboard: http://localhost:${process.env.PORT || 8080}/dashboard.html`);
  console.log(`AI assistant: ${anthropic ? 'enabled' : 'disabled (set ANTHROPIC_API_KEY) — app falls back to offline guidance'}`);
});
