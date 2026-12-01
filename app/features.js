// Her Solution: features that make it unique.
// Loaded after app.js and uses its helpers ($, t, esc, store, settings, startSos, showTab, vibrate).

const SPEECH_LANG = { en: 'en-US', am: 'am-ET', om: 'om-ET' };

// =====================================================================
// 1. VOICE: speak instead of typing, listen instead of reading
//    (for women who can't read or write easily, or can't type safely)
// =====================================================================
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
document.querySelectorAll('[data-mic]').forEach(btn => {
  if (!Recognition) { btn.remove(); return; }
  btn.onclick = () => {
    const target = $(btn.dataset.mic);
    const rec = new Recognition();
    rec.lang = SPEECH_LANG[settings.lang] || 'en-US';
    rec.interimResults = false;
    btn.classList.add('listening');
    rec.onresult = e => { const said = e.results[0][0].transcript; target.value = (target.value ? target.value + ' ' : '') + said; };
    rec.onend = () => btn.classList.remove('listening');
    rec.onerror = () => btn.classList.remove('listening');
    rec.start();
  };
});

function speak(text) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const lang = SPEECH_LANG[settings.lang] || 'en-US';
  u.lang = lang;
  const voice = speechSynthesis.getVoices().find(v => v.lang && v.lang.toLowerCase().startsWith(lang.slice(0, 2)));
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
}
// Add a 🔊 button to every assistant answer.
new MutationObserver(muts => muts.forEach(m => m.addedNodes.forEach(n => {
  if (!(n instanceof HTMLElement) || !n.classList.contains('assistant') || n.classList.contains('typing') || !('speechSynthesis' in window)) return;
  const b = document.createElement('button');
  b.className = 'speak'; b.type = 'button'; b.textContent = '🔊'; b.setAttribute('aria-label', 'Read aloud');
  const text = n.firstChild ? n.firstChild.textContent : n.textContent;
  b.onclick = () => speak(text);
  n.appendChild(b);
}))).observe($('chatLog'), { childList: true });

// =====================================================================
// 2. SAFE WALK: a check-in timer that raises the SOS alert if she
//    doesn't confirm she is safe in time. Survives page reloads.
// =====================================================================
let walkTick = null;
function walkRender() {
  const end = store.get('walkEnd', 0);
  const active = end > 0;
  $('walkSetup').classList.toggle('hidden', active);
  $('walkActive').classList.toggle('hidden', !active);
  clearInterval(walkTick);
  if (!active) return;
  let warned = false;
  const tick = () => {
    const left = Math.max(0, end - Date.now());
    const m = Math.floor(left / 60000), s = Math.floor(left / 1000) % 60;
    $('walkLeft').textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    if (left < 60000 && !warned) { warned = true; vibrate([300, 200, 300]); notify(t('walkWarn')); }
    if (left === 0) { clearInterval(walkTick); store.set('walkEnd', 0); walkRender(); startSos('safe-walk'); }
  };
  tick(); walkTick = setInterval(tick, 1000);
}
function notify(msg) {
  try { if (Notification.permission === 'granted') new Notification('⏰', { body: msg, silent: false }); } catch {}
}
$('walkStart').onclick = () => {
  try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch {}
  store.set('walkEnd', Date.now() + +$('walkMins').value * 60000); log('safe walk started'); walkRender();
};
$('walkSafe').onclick = () => { store.set('walkEnd', 0); log('safe walk: arrived safely'); walkRender(); };
$('walkAdd').onclick = () => { store.set('walkEnd', store.get('walkEnd', Date.now()) + 600000); walkRender(); };
walkRender();

// =====================================================================
// 3. EVIDENCE VAULT: an encrypted incident diary (AES-GCM, key derived
//    from her password with PBKDF2). Each entry gets a SHA-256
//    fingerprint so a lawyer can show it was not edited afterwards.
// =====================================================================
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
let vaultKey = null, vaultEntries = [];

async function deriveKey(pass, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function sha256(text) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(text)))].map(b => b.toString(16).padStart(2, '0')).join(''); }

async function vaultSave() {
  const v = store.get('vault', null);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, vaultKey, enc.encode(JSON.stringify(vaultEntries)));
  try { localStorage.setItem('be_vault', JSON.stringify({ salt: v.salt, iv: b64(iv), data: b64(data) })); }
  catch { alert(t('vaultFull')); throw new Error('quota'); }
}
$('vaultUnlock').onsubmit = async e => {
  e.preventDefault();
  if (!crypto.subtle) { $('vaultMsg').textContent = 'Needs HTTPS.'; return; }
  const pass = $('vaultPass').value;
  let v = store.get('vault', null);
  try {
    if (!v) { // first use: create the vault with this password
      const salt = crypto.getRandomValues(new Uint8Array(16));
      store.set('vault', { salt: b64(salt) }); v = store.get('vault');
      vaultKey = await deriveKey(pass, salt); vaultEntries = []; await vaultSave();
      $('vaultMsg').textContent = t('vaultCreated');
    } else {
      vaultKey = await deriveKey(pass, unb64(v.salt));
      vaultEntries = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(v.iv) }, vaultKey, unb64(v.data))));
      $('vaultMsg').textContent = '';
    }
  } catch { vaultKey = null; $('vaultMsg').textContent = t('vaultWrong'); return; }
  $('vaultPass').value = '';
  $('vaultUnlock').classList.add('hidden'); $('vaultOpen').classList.remove('hidden');
  const now = new Date(); now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  $('vaultForm').at.value = now.toISOString().slice(0, 16);
  renderVault();
};
function lockVault() {
  vaultKey = null; vaultEntries = []; if (window.onVaultChange) window.onVaultChange();
  $('vaultOpen').classList.add('hidden'); $('vaultUnlock').classList.remove('hidden'); $('vaultList').innerHTML = '';
}
$('vaultLock').onclick = lockVault;
document.addEventListener('visibilitychange', () => { if (document.hidden) lockVault(); }); // auto-lock when she leaves the app
$('quickExit').addEventListener('click', lockVault);

function shrinkImage(file) { // keep photos small so they fit on the phone
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = img.width * scale; c.height = img.height * scale;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src); resolve(c.toDataURL('image/jpeg', 0.7));
    };
    img.onerror = () => resolve(null);
    img.src = URL.createObjectURL(file);
  });
}
$('vaultForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target;
  const photos = (await Promise.all([...f.photos.files].slice(0, 4).map(shrinkImage))).filter(Boolean);
  const entry = await makeEntry({ at: new Date(f.at.value).toISOString(), title: f.title.value.trim(), notes: f.notes.value.trim(), photos, severity: +f.severity.value });
  if (!(await addEntry(entry))) return;
  f.title.value = ''; f.notes.value = ''; f.photos.value = '';
  renderVault();
};
async function makeEntry({ at, title, notes, photos = [], severity = 3, audio = null }) {
  const entry = { at, title, notes, photos, severity, savedAt: new Date().toISOString() };
  if (audio) entry.audio = audio; // data: URL of a voice recording
  entry.sha256 = await sha256(JSON.stringify([entry.at, entry.title, entry.notes, entry.photos, entry.savedAt, entry.severity].concat(audio ? [audio] : [])));
  return entry;
}
async function addEntry(entry) {
  vaultEntries.push(entry); vaultEntries.sort((a, b) => a.at.localeCompare(b.at));
  try { await vaultSave(); } catch { vaultEntries = vaultEntries.filter(x => x !== entry); return false; }
  renderVault(); return true;
}
// Used by Pattern Lens and Tell It Once (insight.js).
window.vaultIsOpen = () => !!vaultKey;
window.vaultAll = () => (vaultKey ? vaultEntries.map(({ photos, audio, ...x }) => ({ ...x, photoCount: photos.length, hasAudio: !!audio })) : null);
window.vaultAdd = async e => vaultKey ? addEntry(await makeEntry(e)) : false;
function renderVault() {
  if (window.onVaultChange) window.onVaultChange();
  if (window.renderPendingAudio) window.renderPendingAudio();
  $('vaultList').innerHTML = vaultEntries.length ? vaultEntries.map((x, i) => `<li><span><b>${esc(new Date(x.at).toLocaleString())}</b><br>${esc(x.title)}${x.photos.length ? ` · 📷${x.photos.length}` : ''}${x.audio ? ' · 🎙️' : ''}
    ${x.audio ? `<audio controls preload="none" src="${x.audio}"></audio>` : ''}<br><span class="hash">#${x.sha256.slice(0, 16)}…</span></span><button data-vdel="${i}" aria-label="Delete">✕</button></li>`).join('') : `<li class="muted small">${t('vaultEmpty')}</li>`;
  $('vaultList').querySelectorAll('[data-vdel]').forEach(b => b.onclick = async () => {
    if (!confirm(t('vaultDelete'))) return;
    vaultEntries.splice(+b.dataset.vdel, 1); await vaultSave(); renderVault();
  });
}
$('vaultExport').onclick = () => {
  const w = window.open('', '_blank');
  if (!w) return alert('Allow pop-ups to export.');
  w.document.write(`<!doctype html><meta charset="utf-8"><title>Incident record</title>
  <style>body{font:14px/1.5 system-ui,"Noto Sans Ethiopic",sans-serif;max-width:800px;margin:24px auto;padding:0 16px;color:#111}
  .e{border-top:1px solid #ccc;padding:12px 0;page-break-inside:avoid}.h{font:11px monospace;color:#555;word-break:break-all}img{max-width:48%;margin:4px 4px 0 0;border:1px solid #ddd}</style>
  <h1>Incident record</h1><p>Exported ${esc(new Date().toLocaleString())} from Her Solution. ${vaultEntries.length} entries.
  Each fingerprint is a SHA-256 hash of the entry as it was saved; any later change would change it.</p>
  ${vaultEntries.map((x, i) => `<div class="e"><h3>${i + 1}. ${esc(new Date(x.at).toLocaleString())}: ${esc(x.title)}</h3>
    <p style="white-space:pre-wrap">${esc(x.notes)}</p>${x.photos.map(p => `<img src="${p}">`).join('')}${x.audio ? `<p>🎙️ Audio recording:<br><audio controls src="${x.audio}"></audio></p>` : ''}
    <div class="h">Recorded ${esc(new Date(x.savedAt).toLocaleString())} · SHA-256 ${x.sha256}</div></div>`).join('')}
  <script>setTimeout(()=>print(),400)<\/script>`);
  w.document.close();
};
// Used by the report form: share only dates, titles and fingerprints, never photos or notes.
window.vaultFingerprints = () => vaultKey ? vaultEntries.map(x => ({ at: x.at, title: x.title, sha256: x.sha256 })) : null;

// =====================================================================
// 4. SAFETY PLAN BUILDER: guided questions, then a printable plan
// =====================================================================
const PLAN_Q = [
  ['safePlace', 'planSafePlace', 'Where can I go if I need to leave quickly?'],
  ['people', 'planPeople', 'Who can I call or go to? (names / numbers)'],
  ['codeWord', 'planCodeWord', 'A code word I will text a friend that means "call for help"'],
  ['bag', 'planBag', 'Where I will hide an emergency bag (ID, money, medicine, phone charger)'],
  ['kids', 'planKids', 'Plan for my children (who takes them, what I tell them)'],
  ['route', 'planRoute', 'The safest way out of my home'],
];
$('planForm').innerHTML = PLAN_Q.map(([k, key, def]) => `<label class="col"><span data-i18n="${key}">${def}</span><input name="${k}"></label>`).join('');
$('planBtn').onclick = () => {
  const f = $('planForm');
  const rows = PLAN_Q.map(([k, key]) => [t(key), f[k].value.trim()]).filter(([, v]) => v);
  const w = window.open('', '_blank');
  if (!w) return;
  w.document.write(`<!doctype html><meta charset="utf-8"><title>My safety plan</title>
  <style>body{font:16px/1.5 system-ui,"Noto Sans Ethiopic",sans-serif;max-width:700px;margin:24px auto;padding:0 16px}li{margin:10px 0}</style>
  <h1>${esc(t('planTitle'))}</h1><ol>${rows.map(([q, a]) => `<li><b>${esc(q)}</b><br>${esc(a)}</li>`).join('')}</ol>
  <h3>${esc(t('planAlways'))}</h3><ul><li>Police: 991</li><li>Ambulance: 907</li><li>${esc(t('planTip1'))}</li><li>${esc(t('planTip2'))}</li><li>${esc(t('planTip3'))}</li></ul>
  <script>setTimeout(()=>print(),400)<\/script>`);
  w.document.close();
  f.reset();
};
applyLang(); // translate the elements created above
