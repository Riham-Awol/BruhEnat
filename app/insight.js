// Her Solution: Pattern Lens and Tell It Once.
//  • Pattern Lens: reads a message she received and shows the hidden warning signs of abuse
//    (threats, coercive control, isolation, stalking…), plus an escalation meter built from her
//    own evidence-vault diary that shows whether the violence is getting more frequent or severe.
//  • Tell It Once: turns her own words and her vault diary into one clear, factual statement
//    in her language and in English, so she doesn't have to retell the trauma at every office.
// Both use the AI when online and fall back to built-in rules on the phone when offline.

const SIGNAL_ICON = {
  strangulation: '⛔', weapon: '🔪', physical_violence: '👊',
  threat_to_kill: '☠️', threat_of_violence: '⚠️', coercive_control: '🕸️', isolation: '🚪', monitoring_stalking: '👁️',
  jealousy_possessiveness: '🔗', humiliation_insults: '💔', economic_control: '💰', sexual_coercion: '🚫', blame_shifting: '🔄',
  apology_cycle: '🔁', threats_about_children: '🧒', self_harm_threat: '🆘',
};
// Offline rules (English + Amharic + Afaan Oromoo keywords). Rough, but they work with no connection.
const LENS_RULES = [
  // Physical danger first: choking and weapons are among the strongest predictors of being killed.
  ['strangulation', /\b(chok(e|ed|es|ing)|strangl\w*|throttl\w*|squeez\w* (my|your|her) (neck|throat)|hands? (around|on) (my|your|her) (neck|throat)|can'?t breathe|suffocat\w*|smother\w*)\b|አንቆ|አነቀ|ማነቅ|አንቅሽ|እንቅሽ|አንገቴን|አንገትሽን|ትንፋሽ|morma (koo|kee|ishee)|hudhe|hudhuu|afuura/i],
  ['weapon', /\b(knife|knives|gun|pistol|rifle|machete|axe|blade|acid|petrol|stab\w*|shoot|shot|with a (stick|rod|bottle|pipe|belt|cable|stone))\b|ቢላ|ካራ|ሽጉጥ|ጠመንጃ|ገጀራ|መጥረቢያ|አሲድ|ቤንዚን|ዱላ|በዱላ|billaa|qawwee|shuguxii|ulee|asiidii/i],
  ['physical_violence', /\b(hit(s|ting)?|beat(s|ing|en)?|slap\w*|punch\w*|kick\w*|push(ed|es|ing)?|shov\w*|drag\w*|pull\w* (my|your|her) hair|bit(e|es|ten)|smack\w*|whip\w*|burn\w*|threw|throw\w* (things|it|her|me)|thrash\w*|slam\w*|bruis\w*|black eye|bleed\w*|injur\w*)\b|መታ|ይመታ|እመታ|መምታት|ደበደ|እደበድ|ድብደባ|በጥፊ|ጥፊ|ረገጠ|እረግጥ|ገፋ|ጎተተ|አቃጠለ|ቆሰለ|ደማ|rukut|dhaha|dhaane|kabal|dhiit|dhiib|gubaa|madaa|dhiiga/i],
  ['threat_to_kill', /\b(kill|murder|dead|end you|bury you)\b|ይገድ|እገድል|ቀብር|ni ajjeesa|si ajjeesa/i],
  ['threats_about_children', /\b(the (kids|children)|take the (kids|children)|never see (the )?(kids|children))\b|ልጆች|ijoollee/i],
  ['threat_of_violence', /\b(beat you|hit you|hurt you|you will (regret|pay|see)|break your|teach you a lesson)\b|እመታ|ትጸጸ|ታያለሽ|si rukuta|ni gaabbatta/i],
  ['monitoring_stalking', /\b(where (are|were) you|who (are|were) you with|send (me )?(your )?location|i saw you|i('m| am) watching|check(ed)? your phone|password)\b|የት ነበርሽ|ከማን ጋር|eessa turte|eenyuun waliin/i],
  ['isolation', /\b(don'?t (talk|speak|go|see)|stop (talking|seeing)|your (family|friends|sister|mother)|stay home|not allowed)\b|ቤተሰብሽ|ጓደኞችሽ|አትሂጂ|maatii kee|hin deemin/i],
  ['jealousy_possessiveness', /\b(you('re| are) mine|belong to me|jealous|no one else|only mine)\b|የኔ ብቻ|kan koo qofa/i],
  ['humiliation_insults', /\b(stupid|ugly|useless|worthless|whore|slut|nobody|idiot|disgusting)\b|ደደብ|ሞኝ|ዋጋ ቢስ|gowwaa|faayidaa hin qabdu/i],
  ['economic_control', /\b(your (salary|money|wage)|give me (the |your )?money|no money for you|you can'?t work|quit your job)\b|ደሞዝሽ|ገንዘብሽን|maallaqa kee/i],
  ['sexual_coercion', /\b(you have to sleep with|your duty|force you|whether you want or not)\b|ግዴታሽ ነው|በግድ/i],
  ['blame_shifting', /\b(your fault|you made me|because of you|you deserve(d)? it|look what you made)\b|ያንቺ ጥፋት|ባንቺ ምክንያት|yakka kee/i],
  ['apology_cycle', /\b(sorry|never (again|happen again)|i promise|i love you|forgive me)\b|ይቅርታ|ዳግም አይደገም|dhiifama/i],
  ['self_harm_threat', /\b(kill myself|i('ll| will) die|end my life)\b|ራሴን እገድላለሁ|of ajjeesa/i],
];
function lensOffline(text) {
  const signals = [];
  for (const [type, re] of LENS_RULES) { const m = text.match(re); if (m) signals.push({ type, quote: m[0], explanation: t('sig_' + type + '_why') }); }
  const types = signals.map(s => s.type);
  const risk = types.some(x => ['threat_to_kill', 'threats_about_children', 'strangulation', 'weapon'].includes(x)) ? 'critical'
    : types.some(x => ['physical_violence', 'threat_of_violence', 'sexual_coercion'].includes(x)) || signals.length >= 3 ? 'high' : signals.length ? 'medium' : 'low';
  return { risk_level: risk, signals, summary: signals.length ? t('lensOfflineSummary') : t('lensNone'), advice: signals.length ? [t('lensAdv1'), t('lensAdv2'), t('lensAdv3')] : [], offline: true };
}
const RISK_COLORS = { low: 'r-low', medium: 'r-medium', high: 'r-high', critical: 'r-critical' };
const SEV_FROM_RISK = { low: 1, medium: 2, high: 4, critical: 5 };
let lastLens = null;

$('lensBtn').onclick = async () => {
  const text = $('lensText').value.trim(); if (!text) return;
  $('lensBtn').disabled = true; $('lensResult').innerHTML = `<p class="small muted">${t('thinking')}</p>`;
  let r = null;
  if (navigator.onLine) { try { r = await api('/api/lens', { method: 'POST', body: JSON.stringify({ text, language: settings.lang }) }); } catch {} }
  if (!r) r = lensOffline(text);
  $('lensBtn').disabled = false; lastLens = { text, r };
  // Highlight the quoted words inside her message.
  let shown = esc(text);
  r.signals.forEach(s => { const q = esc(s.quote); if (q && shown.includes(q)) shown = shown.split(q).join(`<mark>${q}</mark>`); });
  $('lensResult').innerHTML = `
    <div class="lens-out ${RISK_COLORS[r.risk_level]}">
      <div class="lens-risk">${t('riskWord')}: <b>${t('risk_' + r.risk_level)}</b>${r.offline ? ` <span class="badge">${t('offlineTag')}</span>` : ''}</div>
      <blockquote>${shown}</blockquote>
      ${r.signals.map(s => `<div class="sig"><span class="sig-i">${SIGNAL_ICON[s.type] || '•'}</span><div><b>${t('sig_' + s.type)}</b>${s.quote ? ` · <q>${esc(s.quote)}</q>` : ''}<br><span class="small">${esc(s.explanation)}</span></div></div>`).join('')}
      <p>${esc(r.summary)}</p>
      ${r.advice.length ? `<ul>${r.advice.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
      ${r.risk_level === 'critical' ? `<a class="tile danger-tile" href="tel:991">📞 ${t('callPolice')}</a>` : ''}
      ${r.signals.length ? `<button id="lensSave" class="ghost">🔒 ${t('lensSave')}</button>` : ''}
    </div>`;
  if ($('lensSave')) $('lensSave').onclick = async () => {
    if (!window.vaultIsOpen()) { alert(t('vaultUnlockFirst')); showTab('more'); $('vault').scrollIntoView({ behavior: 'smooth' }); return; }
    const ok = await window.vaultAdd({ at: new Date().toISOString(), title: t('lensEntryTitle'), notes: lastLens.text + '\n\n— ' + lastLens.r.signals.map(s => t('sig_' + s.type)).join(', '), severity: SEV_FROM_RISK[lastLens.r.risk_level] });
    if (ok) $('lensSave').outerHTML = `<p class="small">✓ ${t('lensSaved')}</p>`;
  };
};

// ---------- Escalation meter (from the vault diary; computed on the phone) ----------
window.onVaultChange = () => {
  const entries = window.vaultAll && window.vaultAll();
  if (!entries) { $('escBody').textContent = t('escLocked'); return; }
  if (entries.length < 2) { $('escBody').textContent = t('escNeedMore'); return; }
  const WEEK = 7 * 86400000, now = Date.now(), weeks = 12;
  const buckets = Array.from({ length: weeks }, () => ({ n: 0, max: 0 }));
  entries.forEach(e => {
    const w = Math.floor((now - new Date(e.at).getTime()) / WEEK);
    if (w >= 0 && w < weeks) { const b = buckets[weeks - 1 - w]; b.n++; b.max = Math.max(b.max, e.severity || 3); }
  });
  const recent = entries.filter(e => now - new Date(e.at) < 30 * 86400000), before = entries.filter(e => { const d = now - new Date(e.at); return d >= 30 * 86400000 && d < 60 * 86400000; });
  const avg = l => l.length ? l.reduce((s, e) => s + (e.severity || 3), 0) / l.length : 0;
  const worse = recent.length > before.length || avg(recent) > avg(before) + 0.4 || recent.some(e => (e.severity || 0) >= 5);
  const better = !worse && recent.length < before.length;
  const maxN = Math.max(1, ...buckets.map(b => b.n));
  $('escBody').innerHTML = `
    <div class="esc-chart" role="img" aria-label="${t('escAria')}">${buckets.map((b, i) => `<div class="esc-col"><div class="esc-bar sev${b.max}" style="height:${b.n ? 12 + b.n / maxN * 70 : 2}px" title="${b.n}"></div><span>${i === weeks - 1 ? t('escNow') : ''}</span></div>`).join('')}</div>
    <p class="esc-verdict ${worse ? 'worse' : better ? 'better' : ''}">${worse ? t('escWorse') : better ? t('escBetter') : t('escSame')}</p>
    <p class="small muted">${t('escStats').replace('{a}', recent.length).replace('{b}', before.length)}</p>
    ${worse ? `<div class="chips"><button class="chip" data-esc="plan">🛡️ ${t('planTitle').replace('🛡️ ', '')}</button><button class="chip" data-esc="ask">💬 ${t('qAsk')}</button></div>` : ''}`;
  $('escBody').classList.remove('muted');
  $('escBody').querySelectorAll('[data-esc]').forEach(b => b.onclick = () => {
    if (b.dataset.esc === 'plan') { $('planBox').open = true; $('planBox').scrollIntoView({ behavior: 'smooth' }); }
    else { showTab('ask'); sendChat(t('escAskAi')); }
  });
};

// ---------- Tell It Once ----------
function statementOffline(entries, story) {
  const fmt = d => { const x = new Date(d); return isNaN(x) ? d : x.toLocaleDateString(); };
  const timeline = entries.map(e => ({ date: fmt(e.at), event: e.title }));
  const body = [
    story,
    ...entries.map(e => `${fmt(e.at)}: ${e.title}.${e.notes ? ' ' + e.notes : ''}`),
  ].filter(Boolean).join('\n\n');
  const text = `${body}\n\n${t('tellTrue')}`;
  return { timeline, injuries: [], threats: [], witnesses: [], statement_local: text, statement_en: '', offline: true };
}
$('tellBtn').onclick = async () => {
  const story = $('tellStory').value.trim();
  let entries = [];
  if ($('tellUseVault').checked) {
    const all = window.vaultAll();
    if (!all) { if (!story) { alert(t('vaultUnlockFirst')); return; } }
    else entries = all.map(({ at, title, notes, severity }) => ({ at, title, notes, severity }));
  }
  if (!story && !entries.length) { alert(t('tellEmpty')); return; }
  $('tellBtn').disabled = true; $('tellResult').innerHTML = `<p class="small muted">${t('tellWorking')}</p>`;
  let r = null;
  if (navigator.onLine) { try { r = await api('/api/statement', { method: 'POST', body: JSON.stringify({ story, entries, language: settings.lang }) }); } catch {} }
  if (!r) r = statementOffline(entries, story);
  $('tellBtn').disabled = false;
  const list = (title, arr) => arr.length ? `<h4>${title}</h4><ul>${arr.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  const twoLang = settings.lang !== 'en' && r.statement_en && r.statement_en.trim() !== r.statement_local.trim();
  $('tellResult').innerHTML = `
    <div class="statement">
      ${r.offline ? `<p class="small"><span class="badge">${t('offlineTag')}</span> ${t('tellOffline')}</p>` : ''}
      ${r.timeline.length ? `<h4>${t('tellTimeline')}</h4><ol class="tl">${r.timeline.map(x => `<li><b>${esc(x.date)}</b> ${esc(x.event)}</li>`).join('')}</ol>` : ''}
      ${list(t('tellInjuries'), r.injuries)}${list(t('tellThreats'), r.threats)}${list(t('tellWitnesses'), r.witnesses)}
      ${twoLang ? `<div class="seg mini"><label><input type="radio" name="stLang" value="local" checked><span>${esc(document.querySelector('#lang option:checked').textContent)}</span></label><label><input type="radio" name="stLang" value="en"><span>English</span></label></div>` : ''}
      <div id="stText" class="st-text">${esc(r.statement_local)}</div>
      <p class="small muted">${t('tellCheck')}</p>
      <div class="grid2"><button id="stPrint" class="tile">🖨️ ${t('tellPrint')}</button><button id="stCopy" class="tile">📋 ${t('tellCopy')}</button></div>
    </div>`;
  let current = r.statement_local;
  document.querySelectorAll('[name=stLang]').forEach(x => x.onchange = () => { current = x.value === 'en' ? r.statement_en : r.statement_local; $('stText').textContent = current; });
  $('stCopy').onclick = async () => { try { await navigator.clipboard.writeText(current); $('stCopy').textContent = '✓ ' + t('tellCopied'); } catch {} };
  $('stPrint').onclick = () => {
    const w = window.open('', '_blank'); if (!w) return;
    w.document.write(`<!doctype html><meta charset="utf-8"><title>Statement</title><style>body{font:15px/1.6 system-ui,"Noto Sans Ethiopic",sans-serif;max-width:720px;margin:32px auto;padding:0 18px;color:#111}
      h1{font-size:20px}.st{white-space:pre-wrap}.sig{margin-top:60px;border-top:1px solid #999;width:260px;padding-top:4px;font-size:13px}</style>
      <h1>${esc(t('tellDocTitle'))}</h1>${r.timeline.length ? `<h3>${esc(t('tellTimeline'))}</h3><ol>${r.timeline.map(x => `<li><b>${esc(x.date)}</b> ${esc(x.event)}</li>`).join('')}</ol>` : ''}
      <h3>${esc(t('tellStatement'))}</h3><div class="st">${esc(r.statement_local)}</div>
      ${twoLang ? `<h3>Statement (English)</h3><div class="st">${esc(r.statement_en)}</div>` : ''}
      <div class="sig">${esc(t('tellSign'))}</div><div class="sig">${esc(t('tellDate'))}</div><script>setTimeout(()=>print(),400)<\/script>`);
    w.document.close();
  };
  $('tellResult').scrollIntoView({ behavior: 'smooth', block: 'start' });
};

window.onVaultChange();
applyLang();
