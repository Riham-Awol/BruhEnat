// ---------- storage ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem('be_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('be_' + k, JSON.stringify(v)); } catch {} },
};
const settings = Object.assign({ pin: '1234', countdown: 5, disguise: true, lang: 'en', record: true }, store.get('settings', {}));
const saveSettings = () => store.set('settings', settings);
let contacts = store.get('contacts', []);
let history = store.get('history', []);

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const t = k => (I18N[settings.lang] && I18N[settings.lang][k]) || I18N.en[k] || k;
const vibrate = p => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };

// ---------- i18n ----------
function applyLang() {
  document.documentElement.lang = settings.lang;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  $('lang').value = settings.lang;
  renderContacts(); renderHistory(); updateShakeStatus();
  if (typeof renderStarters === 'function') { renderStarters(); renderServices(); renderCases(); setAiMode(); }
}
$('lang').onchange = e => { settings.lang = e.target.value; saveSettings(); applyLang(); };

// ---------- disguise (calculator) ----------
let expr = '';
document.querySelectorAll('.calc-keys button').forEach(b => b.onclick = () => {
  const k = b.textContent;
  if (k === 'C') expr = '';
  else if (k === '=') {
    if (expr === settings.pin) { expr = ''; openApp(); }
    else {
      // Secret alarm PIN: alert responders silently, keep looking like a normal calculator.
      if (settings.duress && expr === settings.duress && window.silentAlert) window.silentAlert('duress-pin');
      const js = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
      try { expr = /^[0-9+\-*/.]+$/.test(js) ? String(+Function('return ' + js)().toFixed(8)) : ''; } catch { expr = ''; }
    }
  } else expr += k;
  $('calcDisplay').textContent = expr || '0';
});
function openApp() { if (!$('main').classList.contains('hidden')) return; $('disguise').classList.add('hidden'); $('main').classList.remove('hidden'); }
function showDisguise() { $('main').classList.add('hidden'); $('disguise').classList.remove('hidden'); }

$('quickExit').onclick = () => { showDisguise(); location.replace('https://www.google.com'); };

// ---------- tabs ----------
function showTab(name) {
  document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('active', x.dataset.tab === name));
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('hidden', x.id !== 'tab-' + name));
  window.scrollTo(0, 0);
}
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => showTab(b.dataset.tab));

// ---------- contacts ----------
function renderContacts() {
  $('contactList').innerHTML = contacts.length
    ? contacts.map((c, i) => `<li><span>${esc(c.name)} <span class="muted small">${esc(c.phone)}</span></span><button data-del="${i}" aria-label="Remove">✕</button></li>`).join('')
    : `<li class="muted small">${t('noContacts')}</li>`;
  $('contactList').querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    contacts.splice(+b.dataset.del, 1); store.set('contacts', contacts); renderContacts();
  });
}
$('contactForm').onsubmit = e => {
  e.preventDefault();
  contacts.push({ name: $('cName').value.trim(), phone: $('cPhone').value.replace(/[^\d+]/g, '') });
  store.set('contacts', contacts); e.target.reset(); renderContacts();
};

// ---------- settings ----------
$('pinInput').value = settings.pin;
$('pinInput').onchange = e => { if (/^\d{3,8}$/.test(e.target.value)) { settings.pin = e.target.value; saveSettings(); } };
$('countdownInput').value = settings.countdown;
$('countdownInput').onchange = e => { settings.countdown = Math.max(0, Math.min(30, +e.target.value || 0)); saveSettings(); };
$('disguiseToggle').checked = settings.disguise;
$('disguiseToggle').onchange = e => { settings.disguise = e.target.checked; saveSettings(); };
$('recordToggle').checked = settings.record;
$('recordToggle').onchange = e => { settings.record = e.target.checked; saveSettings(); };

// ---------- history ----------
function log(type, extra = '') {
  history.unshift({ type, time: new Date().toISOString(), extra });
  history = history.slice(0, 30); store.set('history', history); renderHistory();
}
function renderHistory() {
  $('history').innerHTML = history.length
    ? history.map(h => `<li><span>${esc(h.type)}</span><span class="muted">${new Date(h.time).toLocaleString()}</span></li>`).join('')
    : `<li class="muted">${t('noHistory')}</li>`;
}

// ---------- shake detection ----------
// A "jolt" is a sudden change in acceleration. 4 jolts within 2 seconds = deliberate shake.
// Single spikes (walking, bumps) and drops (free-fall followed by impact) are ignored to avoid false alarms.
const SHAKE = { threshold: 28, joltsNeeded: 4, windowMs: 2000, minGapMs: 120, cooldownMs: 10000 };
let shakeArmed = false, lastAcc = null, jolts = [], lastJolt = 0, freefallAt = 0, cooldownUntil = 0, wakeLock = null;

function onMotion(e) {
  const a = e.accelerationIncludingGravity;
  if (!a || a.x == null) return;
  const now = Date.now();
  const mag = Math.hypot(a.x, a.y, a.z);
  if (mag < 3) freefallAt = now; // phone is falling
  if (lastAcc) {
    const delta = Math.abs(a.x - lastAcc.x) + Math.abs(a.y - lastAcc.y) + Math.abs(a.z - lastAcc.z);
    $('shakeMeter').style.width = Math.min(100, delta / SHAKE.threshold * 100) + '%';
    if (delta > SHAKE.threshold && now - lastJolt > SHAKE.minGapMs && now - freefallAt > 1000) {
      jolts.push(now); lastJolt = now;
    }
    jolts = jolts.filter(ts => now - ts < SHAKE.windowMs);
    if (jolts.length >= SHAKE.joltsNeeded && now > cooldownUntil) {
      jolts = []; cooldownUntil = now + SHAKE.cooldownMs; startSos('shake');
    }
  }
  lastAcc = { x: a.x, y: a.y, z: a.z };
}

async function armShake(on) {
  if (on) {
    if (typeof DeviceMotionEvent === 'undefined') { $('shakeToggle').checked = false; return setShakeStatus('shakeUnsupported'); }
    if (typeof DeviceMotionEvent.requestPermission === 'function') { // iOS needs explicit permission
      try { if (await DeviceMotionEvent.requestPermission() !== 'granted') throw 0; }
      catch { $('shakeToggle').checked = false; return setShakeStatus('shakeDenied'); }
    }
    window.addEventListener('devicemotion', onMotion);
    try { wakeLock = await navigator.wakeLock?.request('screen'); } catch {}
  } else {
    window.removeEventListener('devicemotion', onMotion);
    try { wakeLock && wakeLock.release(); } catch {} wakeLock = null;
    $('shakeMeter').style.width = '0';
  }
  shakeArmed = on; updateShakeStatus();
}
let shakeMsg = null;
function setShakeStatus(k) { shakeMsg = k; $('shakeStatus').textContent = t(k); }
function updateShakeStatus() { setShakeStatus(shakeArmed ? 'shakeOn' : (shakeMsg && shakeMsg !== 'shakeOn' ? shakeMsg : 'shakeOff')); }
$('shakeToggle').onchange = e => armShake(e.target.checked);
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'visible' && shakeArmed && !wakeLock) {
    try { wakeLock = await navigator.wakeLock?.request('screen'); } catch {}
  }
});

// ---------- SOS: hold button ----------
let holdTimer = null;
const sosBtn = $('sosBtn');
sosBtn.addEventListener('pointerdown', () => {
  sosBtn.classList.add('holding');
  holdTimer = setTimeout(() => { sosBtn.classList.remove('holding'); startSos('button'); }, 1200);
});
['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => sosBtn.addEventListener(ev, () => {
  sosBtn.classList.remove('holding'); clearTimeout(holdTimer);
}));
sosBtn.addEventListener('contextmenu', e => e.preventDefault());

// ---------- SOS flow ----------
let countTimer = null;
function startSos(trigger) {
  if (!$('countdown').classList.contains('hidden') || !$('sent').classList.contains('hidden')) return;
  openApp(); showTab('sos');
  let n = settings.countdown;
  if (n <= 0) return fireAlert(trigger);
  $('countNum').textContent = n; $('countdown').classList.remove('hidden'); vibrate(300);
  countTimer = setInterval(() => {
    n--; $('countNum').textContent = n; vibrate(200);
    if (n <= 0) { clearInterval(countTimer); $('countdown').classList.add('hidden'); fireAlert(trigger); }
  }, 1000);
}
$('cancelSos').onclick = () => { clearInterval(countTimer); $('countdown').classList.add('hidden'); log('cancelled'); };

function getLocation() {
  return new Promise(res => {
    if (!navigator.geolocation) return res(null);
    navigator.geolocation.getCurrentPosition(p => res(p.coords), () => res(null), { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 });
  });
}

let recorder = null;
async function startRecording() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const chunks = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = () => {
      stream.getTracks().forEach(tr => tr.stop());
      const url = URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType }));
      const a = $('recLink'); a.href = url; a.download = `evidence-${Date.now()}.webm`; a.classList.remove('hidden');
      $('stopRec').classList.add('hidden');
    };
    recorder.start();
    $('stopRec').classList.remove('hidden');
    setTimeout(() => recorder && recorder.state === 'recording' && recorder.stop(), 5 * 60 * 1000); // max 5 min
  } catch { recorder = null; }
}
$('stopRec').onclick = () => recorder && recorder.state === 'recording' && recorder.stop();

async function fireAlert(trigger) {
  vibrate([500, 200, 500]);
  $('recLink').classList.add('hidden');
  $('sentInfo').textContent = t('locating');
  $('sent').classList.remove('hidden');
  if (settings.record) startRecording();

  const c = await getLocation();
  const where = c ? `https://maps.google.com/?q=${c.latitude.toFixed(6)},${c.longitude.toFixed(6)}` : t('noLocation');
  const body = `${t('smsBody')} ${where} (${new Date().toLocaleTimeString()})`;
  const numbers = contacts.map(x => x.phone).join(',');
  $('smsLink').href = `sms:${numbers}?&body=${encodeURIComponent(body)}`;
  $('sentInfo').textContent = body + (settings.record && recorder ? ' · ' + t('recording') : '');
  log('SOS (' + trigger + ')', where);
  // Also send a live alert to the responder dashboard.
  if (window.sendLiveAlert) window.sendLiveAlert(trigger, c, false);
}
$('closeSent').onclick = () => $('sent').classList.add('hidden');

// ---------- fake call ----------
let ringTimer = null;
$('fakeCallBtn').onclick = () => {
  setTimeout(() => {
    $('fakeCall').classList.remove('hidden');
    vibrate([800, 400, 800, 400, 800]);
    ringTimer = setInterval(() => vibrate([800, 400, 800]), 2400);
  }, 3000);
};
const endCall = () => { clearInterval(ringTimer); vibrate(0); $('fakeCall').classList.add('hidden'); };
$('declineCall').onclick = endCall;
$('answerCall').onclick = endCall;

// ---------- learn + quiz ----------
$('learnCards').innerHTML = LEARN.map(c => `<details><summary>${c.title}</summary><p>${c.body}</p></details>`).join('');
let qi = 0;
function renderQuiz() {
  const q = QUIZ[qi];
  $('quiz').innerHTML = `<p>${esc(q.q)}</p>` + q.options.map((o, i) => `<button class="quiz-opt" data-i="${i}">${esc(o)}</button>`).join('');
  $('quiz').querySelectorAll('.quiz-opt').forEach(b => b.onclick = () => {
    $('quiz').querySelectorAll('.quiz-opt').forEach(x => { x.disabled = true; if (+x.dataset.i === q.answer) x.classList.add('right'); });
    if (+b.dataset.i !== q.answer) b.classList.add('wrong');
    setTimeout(() => { qi = (qi + 1) % QUIZ.length; renderQuiz(); }, 1800);
  });
}
renderQuiz();

// ---------- risk check ----------
$('riskForm').innerHTML = RISK_QUESTIONS.map((r, i) => `<label class="risk-q"><input type="checkbox" value="${i}"><span>${r.q}</span></label>`).join('');
$('riskBtn').onclick = () => {
  const checked = [...$('riskForm').querySelectorAll('input:checked')].map(x => RISK_QUESTIONS[+x.value]);
  const score = checked.reduce((s, r) => s + r.w, 0);
  const critical = checked.some(r => r.w >= 4);
  const level = critical || score >= 9 ? 'high' : score >= 4 ? 'medium' : 'low';
  $('riskResult').innerHTML = `<div class="result ${level}">${t('risk' + level[0].toUpperCase() + level.slice(1))}</div>`;
};

// ---------- API ----------
// The app can be hosted by server/server.js (same origin) or elsewhere with window.BE_API set.
const API = window.BE_API || '';
async function api(path, opts = {}) {
  const r = await fetch(API + path, { ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(body.error || r.status); e.status = r.status; throw e; }
  return body;
}

// ---------- services directory ----------
let SERVICES = [], svcFilter = 'all', svcHere = null; // svcHere = her location when she asks for nearest help
const kmBetween = (a, b) => { const R = 6371, r = x => x * Math.PI / 180, dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const CATS = ['all', 'health', 'legal', 'psychosocial', 'shelter', 'protection', 'police'];
fetch('services.json').then(r => r.json()).then(d => { SERVICES = d.services; renderServices(); }).catch(() => {});
function serviceCard(s) {
  const phone = s.phone ? `<a href="tel:${esc(s.phone)}">📞 ${t('call')} ${esc(s.phone)}</a>` : `<a aria-disabled="true">${t('noPhone')}</a>`;
  return `<div class="svc"><h4>${esc(s.name)} <span class="badge ${s.verified ? 'ok' : ''}">${t(s.verified ? 'verified' : 'sample')}</span></h4>
    <div class="small muted">${esc(t('cat_' + s.category))} · ${esc(s.hours)} · ${esc(s.area)}</div>
    <ul>${s.offers.map(o => `<li>${esc(o)}</li>`).join('')}</ul>
    ${s._km != null ? `<div class="dist">📍 ${s._km < 1 ? Math.round(s._km * 1000) + ' m' : s._km.toFixed(1) + ' km'} · <a target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}">${t('directions')}</a></div>` : ''}
    <div class="actions">${phone}<button data-ask="${esc(s.id)}">💬 ${t('askAbout')}</button></div></div>`;
}
function renderServices() {
  $('serviceFilters').innerHTML = CATS.map(c => `<button class="chip ${c === svcFilter ? 'active' : ''}" data-cat="${c}">${t('cat_' + c)}</button>`).join('');
  $('serviceFilters').querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { svcFilter = b.dataset.cat; renderServices(); });
  let list = SERVICES.filter(s => svcFilter === 'all' || s.category === svcFilter)
    .map(s => ({ ...s, _km: svcHere && s.lat != null ? kmBetween(svcHere, s) : null }));
  if (svcHere) list = list.sort((a, b) => (a._km ?? (a.area === 'Nationwide' ? -1 : 1e9)) - (b._km ?? (b.area === 'Nationwide' ? -1 : 1e9)));
  $('serviceList').innerHTML = list.map(serviceCard).join('');
  $('serviceList').querySelectorAll('[data-ask]').forEach(b => b.onclick = () => {
    const s = SERVICES.find(x => x.id === b.dataset.ask);
    showTab('ask'); sendChat(`Tell me about "${s.name}": what they can help with and how I can reach them.`);
  });
}

// ---------- AI assistant ----------
let chatHistory = []; // kept in memory only, never stored
let aiAvailable = null;
function setAiMode() { $('aiMode').textContent = aiAvailable ? t('aiOnline') : aiAvailable === false ? t('aiOffline') : ''; }
api('/api/health').then(h => { aiAvailable = !!h.ai; setAiMode(); }).catch(() => { aiAvailable = false; setAiMode(); });
function renderStarters() {
  const list = STARTERS[settings.lang] || STARTERS.en;
  $('starters').innerHTML = list.map(q => `<button class="chip">${esc(q)}</button>`).join('');
  $('starters').querySelectorAll('.chip').forEach(b => b.onclick = () => sendChat(b.textContent));
}
function addBubble(role, text, extraHtml = '') {
  const d = document.createElement('div');
  d.className = 'bubble ' + role; d.textContent = text;
  if (extraHtml) d.insertAdjacentHTML('beforeend', extraHtml);
  $('chatLog').appendChild(d); d.scrollIntoView({ behavior: 'smooth', block: 'end' });
  return d;
}
function offlineAnswer(q) {
  const lower = q.toLowerCase();
  const hit = OFFLINE_GUIDE.find(r => r.keys.some(k => /^[a-z ]+$/.test(k) ? new RegExp('\\b' + k).test(lower) : lower.includes(k)));
  if (!hit) return { text: OFFLINE_DEFAULT, services: [] };
  return { text: hit.answer, services: hit.services.map(id => SERVICES.find(s => s.id === id)).filter(Boolean) };
}
async function sendChat(text) {
  text = text.trim(); if (!text) return;
  if (settings.codeWord && text.toLowerCase().includes(settings.codeWord.toLowerCase()) && window.silentAlert) window.silentAlert('code-word');
  addBubble('user', text);
  chatHistory.push({ role: 'user', content: text });
  const pending = addBubble('assistant typing', t('thinking'));
  let reply = null;
  if (aiAvailable !== false && navigator.onLine) {
    try { reply = (await api('/api/chat', { method: 'POST', body: JSON.stringify({ messages: chatHistory }) })).reply; }
    catch { aiAvailable = false; setAiMode(); }
  }
  pending.remove();
  if (reply) { addBubble('assistant', reply); chatHistory.push({ role: 'assistant', content: reply }); return; }
  const o = offlineAnswer(text);
  const extra = o.services.length ? `<div class="small" style="margin-top:8px"><b>${t('seeService')}</b>${o.services.map(s =>
    `<div>• ${esc(s.name)}${s.phone ? ` — <a href="tel:${esc(s.phone)}">${esc(s.phone)}</a>` : ''}</div>`).join('')}</div>` : '';
  addBubble('assistant', o.text, extra);
  chatHistory.push({ role: 'assistant', content: o.text });
}
$('chatForm').onsubmit = e => { e.preventDefault(); const v = $('chatText').value; $('chatText').value = ''; sendChat(v); };

// ---------- confidential reporting ----------
let cases = store.get('cases', []);     // [{caseId, code, createdAt, status}]
let outbox = store.get('outbox', []);   // reports waiting for a connection
const f = $('reportForm');
f.anonymous.onchange = () => $('contactFields').classList.toggle('hidden', f.anonymous.checked);

f.onsubmit = async e => {
  e.preventDefault();
  const report = {
    reporter: f.reporter.value, type: f.type.value, when: f.when.value, where: f.where.value, perpetrator: f.perpetrator.value,
    description: f.description.value, ongoing: f.ongoing.checked, anonymous: f.anonymous.checked,
    needs: [...f.querySelectorAll('[name=needs]:checked')].map(x => x.value), language: settings.lang,
  };
  if (!report.anonymous) Object.assign(report, { name: f.name.value, phone: f.phone.value, safeTime: f.safeTime.value, safeToCall: f.safeToCall.checked });
  if (!report.description.trim() && !report.needs.length) return alert(t('reportEmpty'));
  if (f.attachVault.checked) {
    const ev = window.vaultFingerprints && window.vaultFingerprints();
    if (!ev) { alert(t('vaultUnlockFirst')); return; }
    report.evidence = ev;
  }
  if (f.shareLoc.checked) { const c = await getLocation(); if (c) { report.lat = c.latitude; report.lng = c.longitude; } }
  f.querySelector('button.primary').disabled = true;
  try {
    const r = await api('/api/reports', { method: 'POST', body: JSON.stringify(report) });
    saveCase(r); showReceipt(r);
  } catch (err) {
    if (err.status === 400) alert(t('reportEmpty'));
    else { outbox.push(report); store.set('outbox', outbox); showQueued(); }
  } finally { f.querySelector('button.primary').disabled = false; }
};
function saveCase(r) {
  cases.unshift({ caseId: r.caseId, code: r.accessCode, status: r.status, createdAt: new Date().toISOString() });
  store.set('cases', cases); renderCases();
}
function showReceipt(r) {
  f.reset(); f.anonymous.checked = true; $('contactFields').classList.add('hidden');
  $('reportDone').innerHTML = `<div class="case-box"><p>${t('reportSent')}</p>
    <div>${t('caseId')}: <code>${esc(r.caseId)}</code></div><div>${t('code')}: <code>${esc(r.accessCode)}</code></div></div>`;
  $('reportDone').classList.remove('hidden'); $('reportDone').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function showQueued() {
  f.reset(); f.anonymous.checked = true;
  $('reportDone').innerHTML = `<div class="case-box">${t('reportQueued')}</div>`; $('reportDone').classList.remove('hidden'); renderCases();
}
async function flushOutbox() {
  while (outbox.length && navigator.onLine) {
    try { const r = await api('/api/reports', { method: 'POST', body: JSON.stringify(outbox[0]) }); saveCase(r); }
    catch (err) { if (err.status !== 400) break; }
    outbox.shift(); store.set('outbox', outbox);
  }
  renderCases();
}
window.addEventListener('online', flushOutbox);

function renderCases() {
  const pending = outbox.map(() => `<li><span class="muted">—</span><span class="status">${t('status_pending')}</span></li>`);
  const rows = cases.map(c => `<li><button class="link" data-case="${esc(c.caseId)}">${esc(c.caseId)}</button><span class="status">${t('status_' + c.status)}</span></li>`);
  $('caseList').innerHTML = pending.concat(rows).join('') || `<li class="muted small">${t('noCases')}</li>`;
  $('caseList').querySelectorAll('[data-case]').forEach(b => b.onclick = () => { const c = cases.find(x => x.caseId === b.dataset.case); openCase(c.caseId, c.code); });
}
async function openCase(caseId, code) {
  try {
    const r = await api(`/api/reports/${encodeURIComponent(caseId)}?code=${encodeURIComponent(code)}`);
    const known = cases.find(c => c.caseId === caseId);
    if (known) known.status = r.status; else cases.unshift({ caseId, code, status: r.status, createdAt: r.createdAt });
    store.set('cases', cases); renderCases();
    const msgs = r.messages.length ? r.messages.map(m => `<div class="msg ${m.from}"><div class="small muted">${m.from === 'caseworker' ? '👩‍⚕️ Caseworker' : 'You'} · ${new Date(m.at).toLocaleString()}</div>${esc(m.text)}</div>`).join('')
      : `<p class="small muted">${t('noMessages')}</p>`;
    $('caseView').innerHTML = `<div class="case-box"><b>${esc(caseId)}</b> <span class="status">${t('status_' + r.status)}</span>${msgs}
      <form id="replyForm" class="row"><input name="text" required><button>${t('reply')}</button></form></div>`;
    $('replyForm').onsubmit = async e => {
      e.preventDefault();
      await api(`/api/reports/${encodeURIComponent(caseId)}/messages`, { method: 'POST', body: JSON.stringify({ code, text: e.target.text.value }) });
      openCase(caseId, code);
    };
  } catch { $('caseView').innerHTML = `<p class="small">${t('caseNotFound')}</p>`; }
}
$('caseLookup').onsubmit = e => { e.preventDefault(); openCase(e.target.caseId.value.trim().toUpperCase(), e.target.code.value.trim().toUpperCase()); };

// ---------- wipe ----------
$('wipeBtn').onclick = () => {
  if (!confirm(t('wipeConfirm'))) return;
  try { Object.keys(localStorage).filter(k => k.startsWith('be_')).forEach(k => localStorage.removeItem(k)); } catch {}
  location.reload();
};

// ---------- boot ----------
if (!settings.disguise) openApp();
applyLang();
flushOutbox();
if ('serviceWorker' in navigator) {
  // When a new version takes over from an older one, reload once so the new design and features appear.
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
}
