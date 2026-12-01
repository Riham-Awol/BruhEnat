// Her Solution: fake incoming call. A realistic phone call screen with a ringtone and vibration,
// an in-call screen with a running timer, and (optionally) a voice speaking when she answers,
// so the people around her believe she has to leave.

const FC_VOICE = {
  en: "Hello? Where are you? You need to come home right now, it's urgent. I'm waiting for you.",
  am: 'ሄሎ? የት ነሽ? አሁኑኑ ወደ ቤት ነይ፣ አስቸኳይ ነው። እየጠበቅኩሽ ነው።',
  om: 'Haloo? Eessa jirta? Amma mana kottu, hatattamaa dha. Si eegaa jira.',
};
const fcDefaults = { en: 'Mom', am: 'እማዬ', om: 'Haadha koo' };
let fcAudio = null, fcRingTimer = null, fcCallTimer = null, fcPending = null;

// settings
$('fcNameInput').value = settings.fakeName || '';
$('fcNameInput').placeholder = fcDefaults[settings.lang] || 'Mom';
$('fcNameInput').onchange = e => { settings.fakeName = e.target.value.trim(); saveSettings(); };
$('fcDelay').value = String(settings.fakeDelay || 5);
$('fcDelay').onchange = e => { settings.fakeDelay = +e.target.value; saveSettings(); };
$('fcVoice').checked = settings.fakeVoice !== false;
$('fcVoice').onchange = e => { settings.fakeVoice = e.target.checked; saveSettings(); };

// A classic phone ring made with the Web Audio API (two tones, ring-ring, pause).
function startRingtone() {
  try {
    fcAudio = fcAudio || new (window.AudioContext || window.webkitAudioContext)();
    fcAudio.resume();
    const ringOnce = () => {
      const t0 = fcAudio.currentTime;
      [0, 0.55].forEach(off => {
        const g = fcAudio.createGain(); g.connect(fcAudio.destination);
        g.gain.setValueAtTime(0, t0 + off); g.gain.linearRampToValueAtTime(0.18, t0 + off + 0.03);
        g.gain.setValueAtTime(0.18, t0 + off + 0.4); g.gain.linearRampToValueAtTime(0, t0 + off + 0.45);
        [1046.5, 1318.5].forEach(f => { // a bright, phone-like two-tone chirp
          const o = fcAudio.createOscillator(); o.type = 'sine'; o.frequency.value = f;
          const tremolo = fcAudio.createOscillator(), depth = fcAudio.createGain();
          tremolo.frequency.value = 20; depth.gain.value = 0.5; tremolo.connect(depth); depth.connect(g.gain);
          o.connect(g); o.start(t0 + off); o.stop(t0 + off + 0.45); tremolo.start(t0 + off); tremolo.stop(t0 + off + 0.45);
        });
      });
    };
    ringOnce(); fcRingTimer = setInterval(() => { ringOnce(); vibrate([400, 150, 400]); }, 2600);
  } catch {}
  vibrate([400, 150, 400]);
}
function stopRingtone() { clearInterval(fcRingTimer); fcRingTimer = null; vibrate(0); }

function showCall() {
  const name = settings.fakeName || fcDefaults[settings.lang] || 'Mom';
  const now = new Date();
  $('fcClock').textContent = now.getHours() % 12 || 12; $('fcClock').textContent += ':' + String(now.getMinutes()).padStart(2, '0');
  $('fcName').textContent = name; $('fcAvatar').textContent = [...name][0].toUpperCase();
  $('fcSub').textContent = 'mobile';
  $('fcRinging').classList.remove('hidden'); $('fcActive').classList.add('hidden');
  $('fakeCall').classList.remove('hidden'); document.body.classList.add('in-call');
  startRingtone();
}
function endFakeCall() {
  stopRingtone(); clearInterval(fcCallTimer); clearTimeout(fcPending);
  if (window.onFakeCallEnd) window.onFakeCallEnd();
  try { speechSynthesis.cancel(); } catch {}
  $('fakeCall').classList.add('hidden'); document.body.classList.remove('in-call');
}

$('fakeCallBtn').onclick = () => {
  // unlock audio inside the tap, so the ringtone can play later
  try { fcAudio = fcAudio || new (window.AudioContext || window.webkitAudioContext)(); fcAudio.resume(); } catch {}
  const delay = (settings.fakeDelay || 5) * 1000;
  $('fakeCallBtn').textContent = '✓ ' + t('fcScheduled').replace('{s}', settings.fakeDelay || 5);
  setTimeout(() => { $('fakeCallBtn').textContent = t('fakeCall'); }, 2500);
  clearTimeout(fcPending); fcPending = setTimeout(showCall, delay);
};
$('declineCall').onclick = endFakeCall;
$('endCall').onclick = endFakeCall;
$('answerCall').onclick = () => {
  stopRingtone();
  $('fcRinging').classList.add('hidden'); $('fcActive').classList.remove('hidden');
  const start = Date.now();
  const tick = () => { const s = Math.floor((Date.now() - start) / 1000); $('fcSub').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  tick(); fcCallTimer = setInterval(tick, 1000);
  if (window.playCallerVoice && window.playCallerVoice()) { /* her recorded caller voice is playing */ }
  else if (settings.fakeVoice !== false && 'speechSynthesis' in window) {
    setTimeout(() => {
      const lang = settings.lang in FC_VOICE ? settings.lang : 'en';
      const u = new SpeechSynthesisUtterance(FC_VOICE[lang]);
      u.lang = SPEECH_LANG[lang] || 'en-US'; u.rate = 0.95; u.volume = 1;
      const v = speechSynthesis.getVoices().find(x => x.lang && x.lang.toLowerCase().startsWith(u.lang.slice(0, 2)) && /female|woman|samantha|zira|google/i.test(x.name))
        || speechSynthesis.getVoices().find(x => x.lang && x.lang.toLowerCase().startsWith(u.lang.slice(0, 2)));
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    }, 1200);
  }
};
document.querySelectorAll('.ios-minis button').forEach(b => b.onclick = endFakeCall); // like a real phone: these dismiss the call
document.querySelectorAll('.ios-tool').forEach(b => b.onclick = () => b.classList.toggle('on'));
