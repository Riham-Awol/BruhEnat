// Her Solution: real voices for the fake call, and secret evidence recording.
//  1. She records a trusted person's voice in advance (mom, sister, friend). When she accepts a
//     fake call, that real voice plays, so the call sounds completely genuine.
//  2. During a fake call, tapping the "audio" button secretly records what is happening around her.
//     The recording waits on the phone (IndexedDB) and goes into her encrypted evidence vault,
//     with a fingerprint, the next time she unlocks it.

// ---------- tiny IndexedDB key/value store (holds audio blobs; localStorage can't) ----------
const idb = (() => {
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('hersolution', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('kv', mode); const q = fn(t.objectStore('kv')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
  return { get: k => tx('readonly', s => s.get(k)), set: (k, v) => tx('readwrite', s => s.put(v, k)), del: k => tx('readwrite', s => s.delete(k)) };
})();

const pickMime = () => ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) || '';
async function startRecorder() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } });
  const mime = pickMime();
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const done = new Promise(res => { rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); res(new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' })); }; });
  rec.start(1000);
  return { rec, done, startedAt: Date.now() };
}
const blobToDataUrl = b => new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
const mmss = ms => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// =====================================================================
// 1. CALLER VOICE: record once, plays on every fake call
// =====================================================================
let callerUrl = null, callerAudio = null, callerRec = null, callerTick = null;
const MAX_CALLER_MS = 60000;
async function loadCaller() {
  try { const b = await idb.get('callerVoice'); callerUrl = b ? URL.createObjectURL(b) : null; } catch { callerUrl = null; }
  $('fcRecPlay').disabled = $('fcRecDel').disabled = !callerUrl;
  $('fcRecStatus').textContent = callerUrl ? t('fcRecSaved') : '';
}
$('fcRecBtn').onclick = async () => {
  if (callerRec) { callerRec.rec.stop(); return; }
  try { callerRec = await startRecorder(); }
  catch { $('fcRecStatus').textContent = t('micDenied'); return; }
  $('fcRecBtn').classList.add('recording'); $('fcRecLabel').textContent = t('fcRecStop');
  callerTick = setInterval(() => {
    const ms = Date.now() - callerRec.startedAt;
    $('fcRecStatus').textContent = '⏺ ' + mmss(ms) + ' / ' + mmss(MAX_CALLER_MS);
    if (ms >= MAX_CALLER_MS) callerRec.rec.stop();
  }, 250);
  const blob = await callerRec.done;
  clearInterval(callerTick); callerRec = null;
  $('fcRecBtn').classList.remove('recording'); $('fcRecLabel').textContent = t('fcRecAgain');
  if (blob.size < 1000) { $('fcRecStatus').textContent = t('fcRecTooShort'); return; }
  try { await idb.set('callerVoice', blob); } catch { $('fcRecStatus').textContent = t('vaultFull'); return; }
  await loadCaller();
  settings.fakeVoice = true; saveSettings(); $('fcVoice').checked = true;
};
$('fcRecPlay').onclick = () => { if (!callerUrl) return; const a = new Audio(callerUrl); a.play().catch(() => {}); };
$('fcRecDel').onclick = async () => { if (!confirm(t('fcRecDelConfirm'))) return; await idb.del('callerVoice'); if (callerUrl) URL.revokeObjectURL(callerUrl); await loadCaller(); $('fcRecLabel').textContent = t('fcRecStart'); };

// Called by fakecall.js when she accepts the call. Returns true if a recorded voice will play.
window.playCallerVoice = () => {
  if (!callerUrl || settings.fakeVoice === false) return false;
  callerAudio = new Audio(callerUrl);
  setTimeout(() => callerAudio && callerAudio.play().catch(() => {}), 900); // a natural pause after "hello"
  return true;
};

// =====================================================================
// 2. SECRET RECORDING: the in-call "audio" button records her surroundings
// =====================================================================
let secretRec = null;
async function stopSecret() {
  if (!secretRec) return;
  const r = secretRec; secretRec = null;
  $('fcAudioBtn').classList.remove('on');
  r.rec.stop();
  const blob = await r.done;
  if (blob.size < 1000) return;
  const list = (await idb.get('pendingAudio').catch(() => null)) || [];
  list.push({ at: new Date(r.startedAt).toISOString(), ms: Date.now() - r.startedAt, blob });
  try { await idb.set('pendingAudio', list); } catch {}
  window.renderPendingAudio();
}
$('fcAudioBtn').onclick = async () => {
  if (secretRec) return stopSecret();
  $('fcAudioBtn').classList.add('on'); // looks exactly like switching on the speaker
  try { secretRec = await startRecorder(); } catch { $('fcAudioBtn').classList.remove('on'); secretRec = null; }
};
window.onFakeCallEnd = () => {
  stopSecret();
  if (callerAudio) { callerAudio.pause(); callerAudio = null; }
};
$('fcMicTest').onclick = async () => {
  try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach(x => x.stop()); $('fcMicTest').textContent = '✓ ' + t('micOk'); }
  catch { $('fcMicTest').textContent = t('micDenied'); }
};

// Recordings waiting for the vault: offered as soon as she unlocks it.
window.renderPendingAudio = async () => {
  const box = $('pendingAudio'); if (!box) return;
  const list = (await idb.get('pendingAudio').catch(() => null)) || [];
  if (!list.length || !window.vaultIsOpen()) { box.innerHTML = ''; return; }
  box.innerHTML = `<div class="pending"><b>🎙️ ${t('pendingTitle').replace('{n}', list.length)}</b>
    <p class="small">${t('pendingHint')}</p><button type="button" id="pendingAdd" class="primary">${t('pendingAdd')}</button></div>`;
  $('pendingAdd').onclick = async () => {
    $('pendingAdd').disabled = true;
    const left = [];
    for (const p of list) {
      const ok = await window.vaultAdd({ at: p.at, title: t('pendingEntryTitle'), notes: t('pendingEntryNotes').replace('{d}', mmss(p.ms)), severity: 3, audio: await blobToDataUrl(p.blob) });
      if (!ok) left.push(p);
    }
    left.length ? await idb.set('pendingAudio', left) : await idb.del('pendingAudio');
    window.renderPendingAudio();
  };
};

// Wiping the phone also removes recordings.
window.onWipe = () => { try { indexedDB.deleteDatabase('hersolution'); } catch {} };

if (!window.MediaRecorder || !navigator.mediaDevices) { $('fcRecBtn').disabled = true; $('fcRecStatus').textContent = t('micUnsupported'); }
else loadCaller();
applyLang();
