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
      const js = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
      try { expr = /^[0-9+\-*/.]+$/.test(js) ? String(+Function('return ' + js)().toFixed(8)) : ''; } catch { expr = ''; }
    }
  } else expr += k;
  $('calcDisplay').textContent = expr || '0';
});
function openApp() { $('disguise').classList.add('hidden'); $('main').classList.remove('hidden'); }
function showDisguise() { $('main').classList.add('hidden'); $('disguise').classList.remove('hidden'); }

$('quickExit').onclick = () => { showDisguise(); location.replace('https://www.google.com'); };

// ---------- tabs ----------
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => {
  document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('active', x === b));
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('hidden', x.id !== 'tab-' + b.dataset.tab));
});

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
  openApp();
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
  // Demo: also forward to a backend / police dashboard if one is configured.
  if (window.BE_ALERT_ENDPOINT) {
    fetch(window.BE_ALERT_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trigger, lat: c?.latitude, lng: c?.longitude, time: Date.now() }) }).catch(() => {});
  }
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

// ---------- helplines ----------
$('helplines').innerHTML = HELPLINES.map(h => `<li><span>${esc(h.name)}</span><a href="tel:${h.number}">${h.number}</a></li>`).join('');

// ---------- boot ----------
if (!settings.disguise) openApp();
applyLang();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
