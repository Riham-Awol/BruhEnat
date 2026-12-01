// Her Solution: Home, silent alarm, healing journey, calm corner, nearest help.
// Loaded last; uses helpers from app.js and features.js.

// =====================================================================
// SILENT ALARM: the secret calculator PIN or the chat code word sends a
// live alert (with GPS) to the responder dashboard. Nothing changes on
// screen, so an abuser looking at the phone sees nothing.
// =====================================================================
let alertOutbox = store.get('alertOutbox', []);
async function postAlert(a) {
  try { await api('/api/alerts', { method: 'POST', body: JSON.stringify(a) }); return true; }
  catch (e) { if (e.status === 400 || e.status === 429) return true; return false; }
}
async function flushAlerts() {
  while (alertOutbox.length && navigator.onLine) {
    if (!(await postAlert(alertOutbox[0]))) break;
    alertOutbox.shift(); store.set('alertOutbox', alertOutbox);
  }
}
window.addEventListener('online', flushAlerts);
window.sendLiveAlert = async (trigger, coords, silent) => {
  const a = {
    trigger, silent, lat: coords?.latitude, lng: coords?.longitude, accuracy: coords?.accuracy,
    name: settings.alertName || '', phone: settings.alertPhone || '', caseId: (cases[0] && cases[0].caseId) || '', language: settings.lang,
  };
  if (!(await postAlert(a))) { alertOutbox.push(a); store.set('alertOutbox', alertOutbox); }
};
window.silentAlert = async trigger => {
  const c = await getLocation();
  window.sendLiveAlert(trigger, c, true);
};

// settings for the silent alarm
const bindSetting = (id, key, valid = () => true) => {
  $(id).value = settings[key] || '';
  $(id).onchange = e => { const v = e.target.value.trim(); if (!v || valid(v)) { settings[key] = v; saveSettings(); } else e.target.value = settings[key] || ''; };
};
bindSetting('duressInput', 'duress', v => /^\d{3,8}$/.test(v) && v !== settings.pin);
bindSetting('codeWordInput', 'codeWord', v => v.length >= 3);
bindSetting('alertNameInput', 'alertName');
bindSetting('alertPhoneInput', 'alertPhone');
$('testSilent').onclick = async () => {
  $('silentMsg').textContent = '…';
  const c = await getLocation();
  const ok = await postAlert({ trigger: 'button', silent: true, lat: c?.latitude, lng: c?.longitude, note: 'TEST ALERT', name: settings.alertName || '', phone: settings.alertPhone || '' });
  $('silentMsg').textContent = ok ? t('testSent') : t('testFailed');
};

// =====================================================================
// HOME: kind words and quick actions
// =====================================================================
const AFFIRMATIONS = {
  en: ['What happened is not your fault.', 'You deserve to feel safe and respected.', 'Asking for help is a sign of strength.',
    'Your feelings are real and they matter.', 'You have survived every hard day so far. You are stronger than you know.',
    'You are allowed to rest. Healing takes time.', 'There are people who will believe you.', 'One small step today is enough.'],
  am: ['የደረሰብሽ ነገር ያንቺ ጥፋት አይደለም።', 'ደህንነት እና ክብር ይገባሻል።', 'እርዳታ መጠየቅ የጥንካሬ ምልክት ነው።', 'ብቻሽን አይደለሽም።'],
  om: ['Wanti si irra gahe yakka kee miti.', 'Nageenyi fi kabajni siif mala.', 'Gargaarsa gaafachuun cimina.'],
};
let affirmIdx = Math.floor(Date.now() / 86400000); // a new one each day
const renderAffirm = () => { const l = AFFIRMATIONS[settings.lang] || AFFIRMATIONS.en; $('affirmation').textContent = '“' + l[affirmIdx % l.length] + '”'; };
$('newAffirm').onclick = () => { affirmIdx++; renderAffirm(); };

const scrollToEl = id => setTimeout(() => $(id).scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
  const go = b.dataset.go;
  if (go === 'calm') return scrollToEl('calm');
  if (go === 'vault') { showTab('more'); return scrollToEl('vault'); }
  if (go === 'walk') { showTab('sos'); return scrollToEl('safeWalk'); }
  if (go === 'lens' || go === 'tellonce') { showTab('more'); return scrollToEl(go); }
  showTab(go);
  if (b.dataset.near) findNearest();
});
$('sosFab').onclick = () => showTab('sos');

// =====================================================================
// NEAREST HELP: sort services by distance from her location
// =====================================================================
async function findNearest() {
  $('nearMsg').textContent = t('locating');
  const c = await getLocation();
  if (!c) { $('nearMsg').textContent = t('noLocation'); return; }
  svcHere = { lat: c.latitude, lng: c.longitude }; svcFilter = 'all';
  $('nearMsg').textContent = ''; renderServices();
}
$('nearBtn').onclick = findNearest;

// =====================================================================
// HEALING JOURNEY: the path to support, one gentle step at a time,
// with "what to expect" for each step so the unknown feels less scary.
// =====================================================================
const JOURNEY = [
  { id: 'safe', icon: '🛡️', act: [['sos', 'jActSos'], ['plan', 'jActPlan']] },
  { id: 'health', icon: '🩺', act: [['svc:health', 'jActHealth'], ['ask:health', 'jActAsk']] },
  { id: 'talk', icon: '💗', act: [['svc:psychosocial', 'jActTalk'], ['calm', 'jActCalm']] },
  { id: 'evidence', icon: '🔒', act: [['vault', 'jActVault']] },
  { id: 'report', icon: '📝', act: [['report', 'jActReport'], ['svc:legal', 'jActLegal']] },
  { id: 'heal', icon: '🌱', act: [['svc:psychosocial', 'jActTalk'], ['learn', 'jActLearn']] },
];
function renderJourney() {
  const done = store.get('journey', []);
  const pct = Math.round(done.length / JOURNEY.length * 100);
  $('journeyPct').textContent = pct + '%'; $('journeyBar').style.width = pct + '%';
  $('journey').innerHTML = JOURNEY.map(j => `<li class="${done.includes(j.id) ? 'done' : ''}">
    <details><summary><span class="dot">${done.includes(j.id) ? '✓' : j.icon}</span><span>${t('j_' + j.id)}</span></summary>
      <div class="expect"><b>${t('jExpect')}</b><p>${t('j_' + j.id + '_body')}</p>
      <div class="chips">${j.act.map(([a, k]) => `<button class="chip" data-jact="${a}">${t(k)}</button>`).join('')}</div>
      <label class="check"><input type="checkbox" data-jdone="${j.id}" ${done.includes(j.id) ? 'checked' : ''}><span>${t('jDone')}</span></label></div>
    </details></li>`).join('');
  $('journey').querySelectorAll('[data-jdone]').forEach(cb => cb.onchange = () => {
    const d = new Set(store.get('journey', [])); cb.checked ? d.add(cb.dataset.jdone) : d.delete(cb.dataset.jdone);
    store.set('journey', [...d]); renderJourney();
    if (cb.checked) celebrate();
  });
  $('journey').querySelectorAll('[data-jact]').forEach(b => b.onclick = () => {
    const [a, arg] = b.dataset.jact.split(':');
    if (a === 'svc') { svcFilter = arg; showTab('services'); renderServices(); }
    else if (a === 'ask') { showTab('ask'); sendChat(t('jAskHealth')); }
    else if (a === 'calm') scrollToEl('calm');
    else if (a === 'vault') { showTab('more'); scrollToEl('vault'); }
    else if (a === 'plan') { showTab('more'); $('planBox').open = true; scrollToEl('planBox'); }
    else if (a === 'learn') { showTab('more'); scrollToEl('learnCards'); }
    else showTab(a);
  });
}
function celebrate() { // a little burst of hearts for every step forward
  for (let i = 0; i < 14; i++) {
    const h = document.createElement('span'); h.className = 'heart'; h.textContent = ['💗', '🌸', '✨', '💛'][i % 4];
    h.style.left = (40 + Math.random() * 20) + 'vw'; h.style.setProperty('--dx', (Math.random() * 60 - 30) + 'vw');
    h.style.animationDelay = (Math.random() * 0.3) + 's';
    document.body.appendChild(h); setTimeout(() => h.remove(), 1800);
  }
}

// =====================================================================
// CALM CORNER: guided breathing (in 4, hold 4, out 6)
// =====================================================================
let breathTimer = null;
$('breathCircle').onclick = () => {
  const circle = $('breathCircle');
  if (breathTimer) { clearTimeout(breathTimer); breathTimer = null; circle.className = 'breath'; $('breathText').textContent = t('breathTap'); return; }
  const phases = [['in', 'breathIn', 4000], ['hold', 'breathHold', 4000], ['out', 'breathOut', 6000]];
  let i = 0;
  const step = () => {
    const [cls, key, ms] = phases[i % 3];
    circle.className = 'breath ' + cls; $('breathText').textContent = t(key);
    i++; breathTimer = setTimeout(step, ms);
  };
  step();
};

// re-render translated pieces when the language changes
$('lang').addEventListener('change', () => { renderAffirm(); renderJourney(); });
renderAffirm(); renderJourney(); flushAlerts(); applyLang();
