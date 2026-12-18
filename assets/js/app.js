/* =====================================================================
   마음 레시피 — 동작
   ===================================================================== */
(function(){
'use strict';
const R = window.RECIPE;
const T = R.text, S = R.settings, TYPES = R.types, KEYS = Object.keys(TYPES);
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => o[k] != null ? o[k] : '');
const pad = n => String(n).padStart(2, '0');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 문구 채우기 ---------- */
$$('[data-t]').forEach(el => { if (T[el.dataset.t] != null) el.textContent = T[el.dataset.t]; });
$$('[data-t-root]').forEach(el => { el.textContent = R[el.dataset.tRoot] || ''; });
if (T.gameLink) $('#rGame').href = T.gameLink;
if (S.logUrl) $('[data-t="privacyNote"]').hidden = false;
$('[data-chips]').innerHTML = (T.mainChips || []).map(c => `<span>${esc(c)}</span>`).join('');

/* ---------- 해 장식 ---------- */
function orn(theme, W){
  W = W || 354;
  const c = theme === 'night'
    ? {line:'#6E5E48', ray:'#C9A877', disc:'#F2D6A2'}
    : {line:'#C9B394', ray:'#B08A55', disc:'#E9C98F'};
  const cx = W/2, cy = 20, L = cx - 26; let rays = '';
  for (let i = 0; i < 16; i++){ const a = i/16*Math.PI*2, r1 = i%2 ? 11 : 15;
    rays += `M${(cx+Math.cos(a)*7.5).toFixed(2)} ${(cy+Math.sin(a)*7.5).toFixed(2)}L${(cx+Math.cos(a)*r1).toFixed(2)} ${(cy+Math.sin(a)*r1).toFixed(2)}`; }
  return `<svg viewBox="0 0 ${W} 40" preserveAspectRatio="xMidYMid meet" aria-hidden="true">`+
    `<path d="M0 20H${L-14}M${W-L+14} 20H${W}" stroke="${c.line}" stroke-width="1"/>`+
    `<path d="M${L-10} 20l4-3 4 3-4 3zM${W-L+2} 20l4-3 4 3-4 3z" fill="none" stroke="${c.ray}"/>`+
    `<circle cx="${cx-21}" cy="20" r="1.4" fill="${c.ray}"/><circle cx="${cx+21}" cy="20" r="1.4" fill="${c.ray}"/>`+
    `<circle cx="${cx}" cy="${cy}" r="11" fill="${c.disc}" opacity=".18"><animate attributeName="opacity" values=".1;.3;.1" dur="4s" repeatCount="indefinite"/></circle>`+
    `<g><circle cx="${cx}" cy="${cy}" r="17.5" fill="none" stroke="${c.ray}" stroke-width=".8" stroke-dasharray="1.5 3.2" opacity=".8"/><animateTransform attributeName="transform" type="rotate" from="360 ${cx} ${cy}" to="0 ${cx} ${cy}" dur="40s" repeatCount="indefinite"/></g>`+
    `<g><path d="${rays}" stroke="${c.ray}" stroke-linecap="round"/><animateTransform attributeName="transform" type="rotate" from="0 ${cx} ${cy}" to="360 ${cx} ${cy}" dur="24s" repeatCount="indefinite"/></g>`+
    `<circle cx="${cx}" cy="${cy}" r="5.2" fill="${c.disc}"/><circle cx="${cx}" cy="${cy}" r="2.2" fill="#FFF8EA" opacity=".7"/></svg>`;
}
$$('[data-orn]').forEach(el => { const t = el.dataset.orn; el.innerHTML = t === 'mini' ? orn('day', 60) : orn(t); });

/* ---------- 3D 잔 ---------- */
const CUPS = {
  main:{theme:'day', drink:'empty'}, mini:{theme:'day', drink:'empty'}, pour:{theme:'day', drink:'pour'},
  r1:{theme:'night', drink:'choco'}, r2:{theme:'night', drink:'capp'}
};
const SCREEN_CUPS = {main:['main'], q:['mini'], pour:['pour'], result:['r1','r2']};
function cup(id){
  const c = CUPS[id]; if (c.api !== undefined) return c.api;
  const el = $(`[data-cup="${id}"]`);
  c.api = (window.Cup3D && el) ? Cup3D.mount(el, {drink:c.drink, theme:c.theme, auto:false, zoom:1.25, cy:.22}) : null;
  return c.api;
}
function setCup(id, d){ CUPS[id].drink = d; const a = cup(id); if (a) a.set(d); }
function runCups(screen){
  Object.keys(CUPS).forEach(id => { const a = CUPS[id].api; if (a) a.stop(); });
  (SCREEN_CUPS[screen] || []).forEach(id => { const el = $(`[data-cup="${id}"]`); if (el && el.offsetParent !== null){ const a = cup(id); if (a) a.start(); } });
}
document.addEventListener('visibilitychange', () => { if (document.hidden) Object.keys(CUPS).forEach(id => { const a = CUPS[id].api; if (a) a.stop(); }); else runCups(current); });

/* 고른 재료로 층층이 쌓인 잔 */
function layered(colors, top2){
  const n = colors.length;
  if (!n) return 'empty';
  const last = colors[n-1];                 // 맨 위 층 = 방금 담은 재료
  const prev = n > 1 ? colors.slice(0, n-1) : [last];
  const pick = i => prev[Math.min(prev.length-1, Math.floor(i*prev.length/3))];
  const c = [pick(0), pick(1), pick(2), last];
  const level = -1.0 + Math.min(1, n/R.questions.length) * 1.62;
  return {level, c, s:[.3,.55,.8], top:shade(last, .12), top2:top2 || '', streamC:last};
}
function shade(hex, k){
  const v = parseInt(hex.slice(1), 16); let r = v>>16, g = v>>8&255, b = v&255;
  r = Math.round(r+(255-r)*k); g = Math.round(g+(255-g)*k); b = Math.round(b+(255-b)*k);
  return '#' + ((1<<24)|(r<<16)|(g<<8)|b).toString(16).slice(1);
}

/* ---------- 화면 이동 ---------- */
let current = 'home';
function go(name){
  $$('.screen').forEach(s => s.classList.toggle('on', s.dataset.screen === name));
  current = name;
  const scr = $(`[data-screen="${name}"]`);
  document.body.classList.toggle('is-day', scr.classList.contains('day'));
  document.querySelector('meta[name="theme-color"]').setAttribute('content', scr.classList.contains('day') ? '#F6F1E9' : '#0B0C12');
  window.scrollTo(0, 0);
  requestAnimationFrame(() => runCups(name));
}
$$('[data-go]').forEach(b => b.addEventListener('click', () => {
  const to = b.dataset.go;
  if (to === 'enter') enter(); else go(to);
}));

/* ---------- 소리 (문 종소리 · 클릭) ---------- */
let actx = null, bus = null;
function audio(){
  if (!actx){
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
    actx = new A();
    // 은은한 울림 (짧은 잔향)
    const len = Math.floor(actx.sampleRate * 1.6), ir = actx.createBuffer(2, len, actx.sampleRate);
    for (let ch = 0; ch < 2; ch++){ const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random()*2-1) * Math.pow(1 - i/len, 3.2); }
    const rev = actx.createConvolver(); rev.buffer = ir;
    const wet = actx.createGain(); wet.gain.value = .16;
    bus = actx.createGain(); bus.gain.value = 1;
    const soft = actx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 5200;
    bus.connect(soft); soft.connect(actx.destination); soft.connect(rev); rev.connect(wet); wet.connect(actx.destination);
  }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
/* 딸랑 — 작은 황동 종 여러 번 부딪히는 소리 */
function strike(t, f, vel){
  const out = actx.createGain(); out.gain.value = vel; out.connect(bus);
  const det = 1 + (Math.random() - .5) * .012;
  [[1,1,1.5],[2.02,.55,1.1],[2.76,.42,.85],[3.94,.26,.6],[5.43,.16,.42],[6.8,.09,.3]].forEach(([m, a, dec]) => {
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = 'sine'; o.frequency.value = f * m * det;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .003);
    g.gain.exponentialRampToValueAtTime(.0001, t + dec);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dec + .05);
  });
  // 부딪히는 순간의 '찰' 소리
  const n = actx.createBufferSource(), nb = actx.createBuffer(1, Math.floor(actx.sampleRate*.03), actx.sampleRate), d = nb.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random()*2-1) * Math.pow(1 - i/d.length, 6);
  n.buffer = nb; const hp = actx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5000;
  const ng = actx.createGain(); ng.gain.value = .12 * vel;
  n.connect(hp); hp.connect(ng); ng.connect(bus); n.start(t);
}
function bell(){
  if (!S.sound || !audio()) return;
  const t = actx.currentTime + .03, v = S.soundVolume == null ? .5 : S.soundVolume;
  [[0, 2093, 1], [.11, 2349, .6], [.27, 1975, .35], [.48, 2217, .18]]
    .forEach(([dt, f, a]) => strike(t + dt, f, a * v * .12));
}
/* 달칵 — 버튼 누를 때 작은 클릭 */
function click(){
  if (!S.clickSound || !audio()) return;
  const t = actx.currentTime + .005, v = (S.clickVolume == null ? .35 : S.clickVolume) * .4;
  const nb = actx.createBuffer(1, Math.floor(actx.sampleRate*.02), actx.sampleRate), d = nb.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random()*2-1) * Math.pow(1 - i/d.length, 8);
  const n = actx.createBufferSource(); n.buffer = nb;
  const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 1.4;
  const ng = actx.createGain(); ng.gain.value = v; n.connect(bp); bp.connect(ng); ng.connect(actx.destination); n.start(t);
  const o = actx.createOscillator(), g = actx.createGain(); o.type = 'triangle';
  o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(260, t + .03);
  g.gain.setValueAtTime(v * .7, t); g.gain.exponentialRampToValueAtTime(.0001, t + .045);
  o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + .06);
}
document.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  const el = e.target.closest('button, a, .opt, input');
  if (!el || el.disabled) return;
  if (el.dataset.go === 'enter') return;   // 입장 버튼은 종소리만
  click();
}, true);
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('button, a')) click(); });

/* ---------- 00-1 입장 ---------- */
let enterT = 0;
function enter(){
  bell();
  const s = $('[data-screen="enter"]');
  s.classList.remove('play'); go('enter'); void s.offsetWidth; s.classList.add('play');
  clearTimeout(enterT);
  enterT = setTimeout(() => { s.classList.remove('play'); go('main'); }, reduce ? 400 : 2650);
}

/* ---------- 01-1 닉네임 ---------- */
const nick = $('#nick'), MAXN = S.nameMax || T.nameMax || 8;
nick.maxLength = MAXN; nick.placeholder = T.namePlaceholder;
let userName = '';
function syncName(){
  const v = nick.value.trim();
  $('#nickCount').textContent = `${[...nick.value].length} / ${MAXN}`;
  const sample = v || (T.namePlaceholder || '').replace(/^예:\s*/, '') || '디미';
  $('#nickNote').innerHTML = `결과에는 “<b>${esc(fmt(T.resultLead, {name:sample}))}</b>”처럼 표시됩니다.`;
}
nick.addEventListener('input', syncName); syncName();
function startQuiz(name){ userName = name || T.guestName; answers = []; order = []; qi = 0; showQ(); }
$('#nameForm').addEventListener('submit', e => { e.preventDefault(); startQuiz(nick.value.trim()); });
$('#nameGo').addEventListener('click', () => startQuiz(nick.value.trim()));
$('#nameSkip').addEventListener('click', () => startQuiz(''));

/* ---------- 02 문항 ---------- */
const Q = R.questions, N = Q.length;
let qi = 0, answers = [], order = [], picked = null;
const check = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M6 10.4l2.6 2.6 5.4-5.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function colorOf(a){ return a === 'N' ? R.neutral.color : TYPES[a].color; }
function ingOf(a){ return a === 'N' ? R.neutral.ingredient : TYPES[a].ingredient; }
function showQ(){
  const q = Q[qi];
  if (!order[qi]){
    const idx = q.options.map((_, i) => i);
    if (S.shuffleOptions) for (let i = idx.length-1; i > 0; i--){ const j = Math.floor(Math.random()*(i+1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    order[qi] = idx;
  }
  $('#qNum').textContent = pad(qi+1); $('#qTotal').textContent = '/ ' + pad(N);
  $('#qSub').textContent = qi ? `재료 ${qi}가지가 담겼습니다` : '아직 빈 잔입니다';
  $('#qBar').style.width = (qi/N*100) + '%';
  $('#qSituation').textContent = q.situation;
  picked = null; $('#qNext').disabled = true;
  const box = $('#qOptions'); box.innerHTML = '';
  order[qi].forEach(i => box.appendChild(optBtn(q.options[i].text, q.options[i].type)));
  box.appendChild(optBtn(R.neutral.text, 'N', true));
  setCup('mini', layered(answers.map(colorOf)));
  go('q');
}
function optBtn(text, type, neutral){
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'opt' + (neutral ? ' neutral' : ''); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false');
  b.innerHTML = `<span>${esc(text)}</span>${neutral ? '' : check}`;
  b.addEventListener('click', () => {
    picked = type; $$('#qOptions .opt').forEach(x => x.setAttribute('aria-checked', String(x === b)));
    $('#qNext').disabled = false;
  });
  return b;
}
$('#qNext').addEventListener('click', () => { if (picked) pour(picked); });
$('#qBack').addEventListener('click', () => {
  if (qi === 0){ go('name'); return; }
  qi--; answers.pop(); showQ();
});

/* ---------- 03 재료 추가 ---------- */
let pourT = 0;
function pour(a){
  answers.push(a);
  $('#pNum').textContent = pad(answers.length); $('#pTotal').textContent = '/ ' + pad(N);
  $('#pBar').style.width = (answers.length/N*100) + '%';
  $('#pIng').textContent = ingOf(a);
  $('#pDot').style.background = `radial-gradient(circle at 35% 35%, ${shade(colorOf(a), .35)}, ${colorOf(a)})`;
  setCup('pour', layered(answers.map(colorOf), 'stream'));
  go('pour');
  clearTimeout(pourT);
  pourT = setTimeout(() => {
    if (answers.length >= N){ showResult(); logResult(); }
    else { qi = answers.length; showQ(); }
  }, S.pourMs || 1400);
}

/* ---------- 결과 계산 ---------- */
function score(){
  const cnt = {}; KEYS.forEach(k => cnt[k] = 0); let neutral = 0;
  answers.forEach(a => { if (a === 'N') neutral++; else cnt[a]++; });
  const max = Math.max(...KEYS.map(k => cnt[k]));
  const tops = KEYS.filter(k => cnt[k] === max);
  let kind = 'single';
  if (neutral >= S.houseNeutralMin || max <= S.houseTopMax || tops.length >= 3) kind = 'house';
  else if (tops.length === 2) kind = 'blend';
  return {cnt, neutral, max, tops, kind};
}
let last = null;
function resultInfo(sc){
  if (sc.kind === 'house'){ const h = R.house;
    return {kind:'house', eyebrow:h.eyebrow, name:h.drink, label:h.label, en:h.en, one:h.oneLiner, cups:['house'], rethink:h.rethink, note:h.note, shareLines:h.drink.split(' ')}; }
  if (sc.kind === 'blend'){ const [a, b] = sc.tops, A = TYPES[a], B = TYPES[b];
    return {kind:'blend', eyebrow:R.blend.eyebrow, name:fmt(R.blend.name, {A:A.drink, B:B.drink}), label:`${A.label} · ${B.label}`, en:'Blend',
      one:R.blend.oneLiner, cups:[A.cup, B.cup], pair:[a, b], rethink:[R.results[a].rethink[0], R.results[b].rethink[0]],
      shareLines:[A.drink, '× ' + B.drink, '블렌드']}; }
  const k = sc.tops[0], t = TYPES[k], r = R.results[k];
  return {kind:'single', key:k, eyebrow:'YOUR DRINK', name:t.drink, label:t.label, en:t.en, one:r.oneLiner, cups:[t.cup], rethink:r.rethink,
    note:r.note, thoughts:r.thoughts, shareLines:t.drink.split(' ')};
}

/* ---------- 04 결과 화면 ---------- */
function showResult(){
  const sc = score(), info = resultInfo(sc); last = {sc, info};
  $('#rEyebrow').textContent = info.eyebrow;
  $('#rLead').innerHTML = esc(fmt(T.resultLead, {name:'\u0000'})).replace('\u0000', `<b>${esc(userName)}</b>`);
  const cupsBox = $('#rCups'); cupsBox.classList.toggle('two', info.cups.length === 2);
  $('[data-cup="r2"]').hidden = info.cups.length < 2;
  setCup('r1', info.cups[0]); if (info.cups[1]) setCup('r2', info.cups[1]);
  $('#rName').textContent = info.name;
  $('#rType').textContent = info.kind === 'single' ? `${info.label} · ${info.en}` : info.label;
  $('#rOne').textContent = info.one;
  // 재료 막대
  const rows = KEYS.map(k => ({name:TYPES[k].ingredient, n:sc.cnt[k]}));
  if (sc.neutral) rows.push({name:R.neutral.ingredient, n:sc.neutral});
  rows.sort((a, b) => b.n - a.n);
  const mx = Math.max(1, rows[0].n);
  $('#rBars').innerHTML = rows.map((r, i) => `<div class="r-bar${i === 0 && r.n ? ' top' : ''}"><span>${esc(r.name)}</span><span class="tr"><i style="width:${(r.n/mx*100).toFixed(0)}%;animation-delay:${i*.07}s"></i></span><b>${r.n}</b></div>`).join('');
  // 블렌드 카드
  $('#rBlendCards').innerHTML = info.kind === 'blend' ? info.pair.map(k => `<div class="r-card"><small>${esc(TYPES[k].label)} · ${sc.cnt[k]}</small><b>${esc(TYPES[k].drink)}</b><p>${esc(R.results[k].note)}</p></div>`).join('') : '';
  $('#rNoteSec').hidden = !info.note; if (info.note) $('#rNote').textContent = info.note;
  $('#rThoughtSec').hidden = !info.thoughts;
  if (info.thoughts) $('#rThoughts').innerHTML = info.thoughts.map(t => `<p>“${esc(t)}”</p>`).join('');
  $('#rRethink').innerHTML = info.rethink.map(t => `<p>${esc(t)}</p>`).join('');
  go('result');
  fitLine($('#rName'));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fitLine($('#rName')));
}
/* 한 줄에 다 들어가도록 글자 크기 줄이기 */
function fitLine(el){
  el.style.fontSize = '';
  const base = parseFloat(getComputedStyle(el).fontSize), min = 18;
  const cs = getComputedStyle(el.parentElement);
  const box = el.parentElement.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 4;
  let fs = base; el.style.fontSize = fs + 'px';
  while (el.scrollWidth > box && fs > min){ fs -= 1; el.style.fontSize = fs + 'px'; }
}
addEventListener('resize', () => { if (current === 'result') fitLine($('#rName')); });

$('#rAgain').addEventListener('click', () => { answers = []; order = []; qi = 0; nick.value = ''; syncName(); go('main'); });

/* ---------- 결과 이미지 (1080 × 1920) ---------- */
const img = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const svgImg = svg => img('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')));
function snap(drink){
  if (!window.Cup3D) return null;
  const c = document.createElement('canvas');
  const a = Cup3D.mount(c, {drink, theme:'night', auto:false, capture:true, dpr:1.5, w:640, h:600, zoom:1.25, cy:.22, dot:4.6});
  if (!a) return null; a.renderAt(1.2); return c;
}
async function makeShare(){
  const {sc, info} = last;
  try { await Promise.race([Promise.all(["700 40px '출애'", '700 40px "Pretendard Variable"', '600 40px "Pretendard Variable"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 1500))]); } catch(_){}
  const W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  const SANS = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", sans-serif';
  const DISP = `'출애', ${SANS}`;
  const font = (w, s, f, ls) => { x.font = `${w} ${s}px ${f || SANS}`; if ('letterSpacing' in x) x.letterSpacing = (ls || 0) + 'px'; };
  // 바탕
  x.fillStyle = '#0B0C12'; x.fillRect(0, 0, W, H);
  const g = x.createRadialGradient(W*.72, H*.3, 0, W*.72, H*.3, W*.75);
  g.addColorStop(0, '#3A2A1C'); g.addColorStop(.62, '#14131A'); g.addColorStop(1, '#0B0C12');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // 테두리 + 해 장식
  x.strokeStyle = '#6E5E48'; x.lineWidth = 3;
  x.beginPath(); x.moveTo(61.5, 96); x.lineTo(61.5, 1824); x.moveTo(W-61.5, 96); x.lineTo(W-61.5, 1824); x.stroke();
  const o = await svgImg(orn('night', 320).replace(/<animate[^>]*\/>/g, '').replace(/<animateTransform[^>]*\/>/g, ''));
  if (o){ x.drawImage(o, 60, 36, 960, 120); x.drawImage(o, 60, 1764, 960, 120); }
  // 머리
  const team = await img('assets/logo-team-gold.png'), game = await img('assets/logo-game.png');
  if (team) x.drawImage(team, 116, 155, 150, 150*team.height/team.width);
  x.textBaseline = 'alphabetic'; x.textAlign = 'right';
  font(700, 22, SANS, 6.6); x.fillStyle = '#C9A877'; x.fillText('MIND RECIPE', W-116, 196);
  // 잔
  const snaps = info.cups.map(snap).filter(Boolean);
  if (snaps.length === 1) x.drawImage(snaps[0], 430, 300, 640, 600);
  else if (snaps.length === 2){ x.drawImage(snaps[1], 640, 420, 420, 394); x.drawImage(snaps[0], 500, 300, 420, 394); }
  // 이름 블록
  x.textAlign = 'left';
  font(700, 24, SANS, 9.6); x.fillStyle = '#C9A877'; x.fillText(info.eyebrow, 116, 324);
  font(800, 40, SANS); x.fillStyle = '#F6E3BF'; x.fillText(userName, 116, 400);
  const nw = x.measureText(userName).width; x.fillStyle = '#C9A877'; x.fillRect(116, 410, nw, 3);
  font(600, 40, SANS); x.fillStyle = '#EDE6DA'; x.fillText('님의', 116 + nw + 4, 400);
  const leadRest = fmt(T.resultLead, {name:'\u0000'}).split('\u0000')[1].replace(/^님의\s*/, '');
  x.fillText(leadRest, 116, 454);
  // 음료 이름 (줄마다 자동 크기)
  const lines = info.shareLines.filter(Boolean);
  font(700, 120, DISP, -4.8);
  let fs = 120; const widest = () => Math.max(...lines.map(l => x.measureText(l).width));
  const maxW = snaps.length === 2 ? 430 : 560;
  while (widest() > maxW && fs > 56){ fs -= 4; font(700, fs, DISP, -fs*.04); }
  x.fillStyle = '#F6E3BF'; let y = 540 + fs*.9;
  lines.forEach(l => { x.fillText(l, 116, y); y += fs*1.06; });
  // 유형 칩
  const chip = info.kind === 'single' ? `${info.label} · ${info.en}` : info.label;
  font(400, 28, SANS); const cw = x.measureText(chip).width + 60, cy = y - fs*.5 + 16;
  x.strokeStyle = '#8C7656'; x.lineWidth = 2; roundRect(x, 116, cy, cw, 56, 28); x.stroke();
  x.fillStyle = '#E2CFA9'; x.fillText(chip, 146, cy + 38);
  // 한 줄 설명
  let ty = Math.max(cy + 140, 980);
  font(400, 40, SANS); x.fillStyle = '#D8D0C3';
  info.one.split('\n').forEach(l => { wrap(x, l, 848).forEach(w => { x.fillText(w, 116, ty); ty += 64; }); });
  // 티켓
  font(600, 40, SANS); let rl = wrap(x, info.rethink[0], 520), rfs = 40;
  if (rl.length > 3){ rfs = 34; font(600, rfs, SANS); rl = wrap(x, info.rethink[0], 520); }
  rl = rl.slice(0, 4);
  const th = Math.max(300, 150 + rl.length * rfs * 1.45), tk = Math.min(Math.max(ty + 40, 1250), 1570 - th);
  x.fillStyle = 'rgba(22,23,31,.7)'; roundRect(x, 116, tk, 848, th, 26); x.fill();
  x.strokeStyle = '#6E5E48'; x.lineWidth = 2; roundRect(x, 116, tk, 848, th, 26); x.stroke();
  x.setLineDash([8, 8]); x.strokeStyle = '#4A3F30'; x.beginPath(); x.moveTo(728, tk+20); x.lineTo(728, tk+th-20); x.stroke(); x.setLineDash([]);
  [tk, tk+th].forEach(yy => { x.fillStyle = '#0D0D13'; x.beginPath(); x.arc(728, yy, 17, 0, Math.PI*2); x.fill(); x.strokeStyle = '#6E5E48'; x.beginPath(); x.arc(728, yy, 17, yy === tk ? 0 : Math.PI, yy === tk ? Math.PI : Math.PI*2); x.stroke(); });
  font(700, 24, SANS, 8.6); x.fillStyle = '#C9A877'; x.fillText('RE:THINK', 166, tk + 70);
  font(600, rfs, SANS); x.fillStyle = '#F6EEDF';
  let ry = tk + 132; rl.forEach(l => { x.fillText(l, 166, ry); ry += rfs * 1.45; });
  // 해 문양
  const sx = 846, sy = tk + th/2;
  x.strokeStyle = '#C9A877'; x.lineWidth = 1.6; x.beginPath(); x.arc(sx, sy, 68, 0, Math.PI*2); x.stroke();
  x.fillStyle = '#F6E3BF'; x.beginPath(); x.arc(sx, sy, 26, 0, Math.PI*2); x.fill();
  x.lineWidth = 2; x.lineCap = 'round';
  for (let i = 0; i < 8; i++){ const a = i*Math.PI/4 + .2; x.beginPath(); x.moveTo(sx+Math.cos(a)*38, sy+Math.sin(a)*38); x.lineTo(sx+Math.cos(a)*48, sy+Math.sin(a)*48); x.stroke(); }
  // 바닥
  if (game) x.drawImage(game, 96, 1600, 210, 210*game.height/game.width);
  x.textAlign = 'right';
  font(700, 20, SANS, 6); x.fillStyle = '#8E877B'; x.fillText(T.exhibition, W-116, 1672);
  font(700, 20, SANS, 2.4); x.fillStyle = '#C9A877'; x.fillText('LUCENTRA 부스 체험', W-116, 1708);
  return cv;
}
function roundRect(x, X, Y, w, h, r){ x.beginPath(); x.moveTo(X+r, Y); x.arcTo(X+w, Y, X+w, Y+h, r); x.arcTo(X+w, Y+h, X, Y+h, r); x.arcTo(X, Y+h, X, Y, r); x.arcTo(X, Y, X+w, Y, r); x.closePath(); }
function wrap(x, text, maxW){
  const out = []; let line = '';
  for (const word of String(text).split(' ')){
    const t = line ? line + ' ' + word : word;
    if (x.measureText(t).width <= maxW || !line) line = t; else { out.push(line); line = word; }
  }
  if (line) out.push(line); return out;
}

const modal = $('#saveModal'); let blobUrl = '', blobFile = null;
$('#rSave').addEventListener('click', async () => {
  modal.hidden = false; $('#saveImg').removeAttribute('src'); $('#saveWait').hidden = false; $('#saveShare').hidden = true;
  const cv = await makeShare();
  cv.toBlob(b => {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = URL.createObjectURL(b);
    const fname = `마음레시피_${userName}.png`.replace(/[\\/:*?"<>|]/g, '');
    blobFile = new File([b], fname, {type:'image/png'});
    $('#saveImg').src = blobUrl; $('#saveWait').hidden = true;
    const dl = $('#saveDl'); dl.href = blobUrl; dl.download = fname;
    $('#saveShare').hidden = !(navigator.canShare && navigator.canShare({files:[blobFile]}));
  }, 'image/png');
});
$('#saveShare').addEventListener('click', () => { if (blobFile) navigator.share({files:[blobFile], title:'마음 레시피'}).catch(() => {}); });
$('#saveClose').addEventListener('click', () => { modal.hidden = true; });
modal.addEventListener('click', e => { if (e.target === modal) modal.hidden = true; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) modal.hidden = true; });

/* ---------- 공유 (카카오톡 · 링크 복사) ---------- */
const SH = R.share || {};
const shareUrl = () => SH.url || (location.origin + location.pathname);
function shareText(){
  const {info} = last;
  return fmt(SH.text || '', {name:userName, drink:info.name, type:info.label, one:info.one.replace(/\n/g, ' ')});
}
let toastT = 0;
function toast(msg){
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2400);
}
async function copyText(s){
  try { await navigator.clipboard.writeText(s); return true; } catch(_){}
  const ta = document.createElement('textarea'); ta.value = s; ta.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch(_){}
  ta.remove(); return ok;
}
async function copyShare(){
  if (await copyText(shareText() + '\n' + shareUrl())) toast(T.copied || '복사되었습니다.');
}
// 카카오 SDK (키가 있을 때만 불러옴)
let kakaoReady = null;
function kakao(){
  if (!SH.kakaoKey) return Promise.resolve(false);
  if (!kakaoReady) kakaoReady = new Promise(res => {
    const s = document.createElement('script');
    s.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.8.2/kakao.min.js';
    s.onload = () => { try { if (!Kakao.isInitialized()) Kakao.init(SH.kakaoKey); res(true); } catch(_){ res(false); } };
    s.onerror = () => res(false);
    document.head.appendChild(s);
  });
  return kakaoReady;
}
if (SH.kakaoKey) kakao();
$('#rShare').addEventListener('click', async () => {
  const text = shareText(), url = shareUrl();
  if (await kakao()){
    try {
      Kakao.Share.sendDefault({ objectType:'text', text:text.slice(0, 200),
        link:{mobileWebUrl:url, webUrl:url}, buttonTitle:SH.button || '나도 주문하기' });
      return;
    } catch(_){}
  }
  if (navigator.share){ try { await navigator.share({title:SH.title || document.title, text, url}); } catch(_){} return; }
  copyShare();
});
$('#rCopy').addEventListener('click', copyShare);

/* ---------- 결과 수집 (settings.logUrl 이 있을 때만) ---------- */
const SID = Math.random().toString(36).slice(2, 10);
function logResult(){
  if (!S.logUrl || !last) return;
  const {sc, info} = last;
  const w = innerWidth;
  const row = {
    time: new Date().toISOString(), sid: SID,
    name: S.logName === false ? '' : (userName === T.guestName ? '' : userName),
    kind: info.kind, drink: info.name, type: info.label,
    neutral: sc.neutral, answers: answers.join(','),
    device: w < 768 ? 'mobile' : (w < 1200 ? 'tablet' : 'desktop')
  };
  KEYS.forEach(k => row[k] = sc.cnt[k]);
  try { fetch(S.logUrl, {method:'POST', mode:'no-cors', keepalive:true, headers:{'Content-Type':'text/plain;charset=utf-8'}, body:JSON.stringify(row)}); } catch(_){}
}

/* ---------- 시작 ---------- */
go('home');
window.MindRecipe = {go, showResult, setAnswers:(a, n) => { answers = a; userName = n || T.guestName; }};
})();