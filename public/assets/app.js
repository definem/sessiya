(() => {
'use strict';
const KEY = 'sessiya.v1';
const PER_TEST = 30;
const $app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const SOLO = params.get('fan');           // ?fan=lotin  -> faqat bitta fan

/* ---------- kirish: qurilma raqami + aktivatsiya kodi ---------- */
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }
let DEV = ls('sessiya.dev');
if (!DEV || !/^[A-HJ-NP-Z2-9]{8}$/.test(DEV)) { const a = new Uint8Array(8); crypto.getRandomValues(a); DEV = [...a].map(x => ALPHA[x & 31]).join(''); ls('sessiya.dev', DEV); }
const devShow = DEV.slice(0, 4) + '-' + DEV.slice(4);
let CODE = ls('sessiya.code') || '';
let ACCESS = { access: 'trial', exp: null, reason: null, trialN: 30 };
let CONFIG = { price: '50 000 so‘m', contact: '', pay: '' };
const apiHeaders = () => ({ 'x-dev': DEV, 'x-code': CODE });
async function refreshAccess() {
  try { const r = await fetch('api/q', { headers: apiHeaders(), cache: 'no-store' }); if (r.ok) ACCESS = await r.json(); } catch (e) {}
}
const isFull = () => ACCESS.access === 'full';
const effTotal = sb => isFull() ? sb.total : Math.min(sb.total, ACCESS.trialN || 30);
const fmtExp = ms => new Date(ms).toLocaleDateString('uz-UZ', { day: 'numeric', month: 'long', year: 'numeric' });

const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const LET = ['A', 'B', 'C', 'D', 'E', 'F'];

/* ---------- saqlash (faqat shu brauzerning localStorage'i) ---------- */
let storageOK = true;
function load() {
  try { const r = JSON.parse(localStorage.getItem(KEY)); if (r && r.v === 1) return r; } catch (e) {}
  return { v: 1, exams: {}, names: {}, setupDone: false, subj: {} };
}
let S = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { storageOK = false; } }
try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); } catch (e) { storageOK = false; }

function st(id) {
  return S.subj[id] || (S.subj[id] = { unseen: null, q: {}, hist: [], active: null, last: null, cycles: 0 });
}

/* ---------- ma'lumot ---------- */
let SUBJECTS = [];
const QC = {};
async function loadQ(id) {
  if (QC[id]) return QC[id];
  const r = await fetch(`api/q?fan=${id}`, { headers: apiHeaders(), cache: 'no-store' });
  if (!r.ok) throw new Error('Savollar yuklanmadi');
  const j = await r.json(), list = j.list;
  ACCESS = { ...ACCESS, access: j.access, exp: j.exp, reason: j.reason };
  const by = {}; list.forEach(q => by[q.id] = q);
  QC[id] = { list, by, ids: list.map(q => q.id) };
  // sinxronlash: yangi savollar qo'shilgan/olib tashlangan bo'lsa
  const s = st(id), all = new Set(QC[id].ids);
  if (!s.unseen) s.unseen = shuffle(QC[id].ids);
  else {
    s.unseen = s.unseen.filter(x => all.has(x));
    const known = new Set([...s.unseen, ...Object.keys(s.q).map(Number), ...(s.active ? s.active.ids : [])]);
    QC[id].ids.forEach(x => { if (!known.has(x)) s.unseen.push(x); });
  }
  save();
  return QC[id];
}
const subj = id => SUBJECTS.find(s => s.id === id);
const nameOf = s => (S.names[s.id] || s.name);
const mastered = id => Object.values(st(id).q).filter(r => r.l === 1).length;
const mistakesOf = id => Object.entries(st(id).q).filter(([, r]) => r.l === 0).map(([k]) => +k);

/* ---------- vaqt va maslahatchi ---------- */
const examDate = id => { const v = S.exams[id]; if (!v) return null; const d = new Date(v); return isNaN(d) ? null : d; };
function fmtLeft(ms) {
  if (ms <= 0) return 'o‘tib ketgan';
  const m = Math.floor(ms / 60000), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mi = m % 60;
  if (d > 0) return `${d} kun ${h} soat`;
  if (h > 0) return `${h} soat ${mi} daq`;
  return `${mi} daqiqa`;
}
const fmtDate = d => d.toLocaleString('uz-UZ', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return +d; };

function analyse(sb) {
  const id = sb.id, s = st(id), total = effTotal(sb), ms = mastered(id);
  const mastery = total ? ms / total : 0;
  const tests = s.hist.length;
  const att = Object.values(s.q).reduce((a, r) => a + r.n, 0);
  const wr = Object.values(s.q).reduce((a, r) => a + r.w, 0);
  const acc = att ? (att - wr) / att : null;
  const last3 = s.hist.slice(-3);
  const recent = last3.length ? last3.reduce((a, h) => a + h.c, 0) / last3.reduce((a, h) => a + h.n, 0) : null;
  const R = total - ms;
  const out = { id, name: nameOf(sb), total, ms, mastery, tests, att, wr, acc, recent, R, level: 'grey', score: 0, msg: '', short: '', today: 0, plan: 0, exam: examDate(id) };
  if (!sb.ready) { out.msg = 'Savollar hali qo‘shilmagan.'; return out; }
  const doneToday = s.hist.filter(h => h.t >= startOfToday()).length;
  out.today = doneToday;
  if (!out.exam) { out.level = 'grey'; out.short = 'Sana kiritilmagan'; out.msg = 'Imtihon sanasi kiritilmagan. Sozlamalardan kiriting — shunda maslahat bera olaman.'; out.score = 0.01; return out; }
  const left = out.exam - Date.now();
  out.left = left;
  if (left <= 0) { out.level = 'grey'; out.short = 'Imtihon o‘tgan'; out.msg = 'Bu fan imtihoni o‘tib ketgan.'; return out; }
  const days = left / 864e5;
  const testsLeft = R / PER_TEST;
  const perDay = testsLeft / Math.max(days, 1);
  out.perDay = perDay;
  out.score = testsLeft / Math.max(days, 0.5);
  out.plan = R > 0 ? Math.max(1, Math.ceil(perDay)) : 0;
  const pct = Math.round(mastery * 100);
  let level = 'green';
  if (mastery < 0.9) {
    if ((days <= 3 && mastery < 0.8) || perDay > 2 || (tests === 0 && days <= 7)) level = 'red';
    else if (perDay > 0.8 || tests === 0 || mastery < 0.6 || (recent !== null && recent < 0.6)) level = 'yellow';
  }
  out.level = level;
  const left_ = fmtLeft(left);
  const weak = recent !== null && recent < 0.6 ? ` Oxirgi testlaringiz natijasi past (${Math.round(recent * 100)}%) — xatolar ustida ishlang.` : '';
  const planTxt = out.plan ? ` Bugun kamida ${Math.max(out.plan - doneToday, 0) || 'yana 1'} ta test ishlang (bugun ${doneToday} ta ishlagansiz).` : '';
  if (level === 'red') {
    out.short = 'Shoshilinch';
    out.msg = `Bu fan imtihoniga juda oz qoldi (${left_}) — tayyorlanishingiz shart! Tayyorlik ${pct}%, ${R} ta savol hali o‘zlashtirilmagan.${planTxt}${weak}`;
  } else if (level === 'yellow') {
    out.short = tests === 0 ? 'Boshlanmagan' : 'E’tibor kerak';
    out.msg = tests === 0
      ? `Hali bitta ham test ishlamagansiz. Imtihongacha ${left_} bor — bugunoq boshlang.${planTxt}`
      : `Imtihongacha ${left_}. Tayyorlik ${pct}% — yaxshiroq bo‘lishi mumkin.${planTxt}${weak}`;
  } else {
    out.short = 'Yaxshi';
    out.msg = `Yaxshi ketyapti: tayyorlik ${pct}%, imtihongacha ${left_}. Shu tempni saqlang${out.plan ? '' : ''}.`;
  }
  return out;
}
const analyseAll = () => SUBJECTS.map(analyse);
const levelRank = { red: 0, yellow: 1, green: 2, grey: 3 };
function priority(list) {
  return list.filter(a => a.level === 'red' || a.level === 'yellow').sort((a, b) => levelRank[a.level] - levelRank[b.level] || b.score - a.score);
}
const pctS = x => x === null || x === undefined ? '—' : Math.round(x * 100) + '%';
const chipFor = a => a.exam && a.left > 0 ? `<span class="chip ${a.level}" data-x="${a.id}">${esc(fmtLeft(a.left))}</span>` : `<span class="chip grey">${esc(a.short || '—')}</span>`;

const TOOTH = 'M20 8c-8 0-13 6-13 15 0 7 3 12 5 19 2 7 3 14 8 14 4 0 4-9 6-14 1-3 3-3 4 0 2 5 2 14 6 14 5 0 6-7 8-14 2-7 5-12 5-19 0-9-5-15-13-15-5 0-8 2-10 2s-4-2-8-2z';
function toothSVG(p) {
  const y = 62 - 58 * Math.min(1, Math.max(0, p));
  return `<svg class="tooth" viewBox="0 0 64 64" aria-label="Tayyorlik ${Math.round(p * 100)}%"><defs><clipPath id="tc"><rect x="0" y="${y.toFixed(1)}" width="64" height="64"/></clipPath></defs><path class="b" d="${TOOTH}"/><path class="f" d="${TOOTH}" clip-path="url(#tc)"/><path class="o" d="${TOOTH}"/></svg>`;
}
/* ---------- ko'rinishlar ---------- */
function visible() { return SOLO ? SUBJECTS.filter(s => s.id === SOLO) : SUBJECTS; }

/* ---------- ism va salomlashuv ---------- */
function renderHello() {
  const el = document.getElementById('hello'); if (!el) return;
  el.hidden = !S.name; el.textContent = S.name ? 'Xush kelibsiz, ' + S.name : '';
}
const nameBox = (title, withSkip) => `<div class="card namebox"><b>${title}</b><span class="inw"><input type="text" id="namein" maxlength="30" placeholder="Ismingiz" autocomplete="given-name" value="${esc(S.name || '')}"></span><button class="btn primary" data-act="savename">Saqlash</button>${withSkip ? '<button class="btn" data-act="skipname">Keyinroq</button>' : ''}</div>`;

function viewHome() {
  const all = visible().map(analyse);
  const pri = priority(all).slice(0, 3);
  let h = `<h1>Sessiyaga tayyorgarlik</h1><p class="sub">${SOLO ? 'Alohida fan' : 'Fanni tanlang va test ishlang'}</p>`;
  if (!S.name && !S.nameSkip) h += nameBox('Ismingiz nima?', true);
  if (!storageOK) h += `<div class="alert yellow"><b>Natijalar saqlanmaydi</b>Brauzeringiz xotirani bloklagan (maxfiy oyna bo‘lishi mumkin). Oddiy oynada oching.</div>`;
  if (!isFull()) h += `<div class="alert info"><b>${ACCESS.reason === 'expired' ? 'Kodingizning muddati tugagan' : 'Sinov rejimi'}</b>Har fandan ${ACCESS.trialN || 30} ta savol ochiq. To‘liq kirish — ${esc(CONFIG.price)}. <a href="#/kirish">Kod kiritish →</a></div>`;
  if (!S.setupDone && !all.some(a => a.exam) && Object.values(S.subj).some(x => x.hist && x.hist.length)) h += `<div class="alert info"><b>Avval imtihon sanalarini kiriting</b><a href="#/setup">Sanalarni kiritish →</a></div>`;
  if (pri.length) {
    h += `<h2 style="margin-top:6px">Bugun birinchi navbatda</h2>`;
    pri.forEach((a, i) => { h += `<div class="alert ${a.level}"><b>${i + 1}. ${esc(a.name)}</b>${esc(a.msg)} <a href="#/fan/${a.id}">Fanni ochish →</a></div>`; });
  }
  h += `<h2>Fanlar</h2><div class="grid">`;
  all.forEach(a => {
    const sb = subj(a.id);
    if (!sb.ready) { h += `<div class="card off"><h3>${esc(a.name)}</h3><div class="small">Savollar hali qo‘shilmagan</div></div>`; return; }
    h += `<a class="card" href="#/fan/${a.id}"><div class="row"><h3>${esc(a.name)}</h3>${chipFor(a)}</div>
      <div class="bar ${a.mastery >= .9 ? 'ok' : ''}"><i style="width:${Math.round(a.mastery * 100)}%"></i></div>
      <div class="small">Tayyorlik ${pctS(a.mastery)} · ${a.ms}/${a.total} o‘zlashtirilgan · ${a.tests} ta test</div></a>`;
  });
  h += `</div>`;
  $app.innerHTML = h;
}

function examForm(id) {
  const v = S.exams[id] || '';
  return `<label class="f">Imtihon sanasi va vaqti<span class="inw"><input type="datetime-local" data-exam="${id}" value="${esc(v)}"></span></label>`;
}

async function viewSubject(id) {
  const sb = subj(id); if (!sb || !sb.ready) return viewHome();
  const a = analyse(sb), s = st(id);
  const mis = mistakesOf(id).length, seen = Object.keys(s.q).length;
  const active = s.active;
  let h = `${SOLO ? '' : '<a href="#/" class="small">← Barcha fanlar</a>'}<div class="hero" style="margin-top:10px">${toothSVG(a.mastery)}<div><h1>${esc(a.name)}</h1><div class="small">Tayyorlik ${pctS(a.mastery)}</div></div></div>`;
  h += `<div class="alert ${a.level === 'grey' ? 'info' : a.level}"><b>${esc(a.short || 'Maslahat')}${a.exam ? ' · ' + esc(fmtDate(a.exam)) : ''}</b>${esc(a.msg)}</div>`;
  h += `<div class="stats">
    <div class="stat"><b>${pctS(a.mastery)}</b><span>Tayyorlik</span></div>
    <div class="stat"><b>${seen}/${a.total}</b><span>Ko‘rilgan savol</span></div>
    <div class="stat"><b>${a.tests}</b><span>Test ishlangan</span></div>
    <div class="stat"><b>${pctS(a.acc)}</b><span>Aniqlik</span></div></div>`;
  h += `<div class="btns">`;
  if (active) h += `<a class="btn primary" href="#/test/${id}/${active.mode}">Testni davom ettirish (${Object.keys(active.ans).length}/${active.ids.length})</a>
    <a class="btn" href="#/yangi/${id}/normal">Yangi test boshlash</a>`;
  else h += `<a class="btn primary" href="#/test/${id}/normal">Yangi test (${PER_TEST} ta savol)</a>`;
  h += `<a class="btn ${mis ? '' : ''}" ${mis ? `href="#/yangi/${id}/xato"` : 'style="opacity:.45;pointer-events:none"'}>Xatolarim ustida ishlash (${mis})</a></div>`;
  h += `<p class="hint">${s.unseen ? s.unseen.length : a.total} ta savol hali ko‘rilmagan — barcha ${a.total} ta savol tugamaguncha savollar takrorlanmaydi.</p>`;
  h += `<h2>Imtihon vaqti</h2><div class="card">${examForm(id)}</div>`;
  $app.innerHTML = h;
}

async function viewStart(id, mode, forceNew) {
  const sb = subj(id); if (!sb || !sb.ready) return viewHome();
  $app.innerHTML = '<p class="loading">Yuklanmoqda…</p>';
  const Qd = await loadQ(id), s = st(id);
  if (forceNew && s.active) abandon(id);
  if (s.active && s.active.mode !== mode) abandon(id);
  if (!s.active) {
    let ids;
    if (mode === 'xato') {
      ids = shuffle(mistakesOf(id).filter(x => Qd.by[x])).slice(0, PER_TEST);
      if (!ids.length) { location.hash = '#/fan/' + id; return; }
    } else {
      ids = s.unseen.splice(0, Math.min(PER_TEST, s.unseen.length));
      if (ids.length < PER_TEST) {            // doira tugadi — yangi doira
        const rest = shuffle(Qd.ids.filter(x => !ids.includes(x)));
        ids.push(...rest.splice(0, PER_TEST - ids.length));
        s.unseen = rest; s.cycles++;
      }
    }
    const ord = {};
    ids.forEach(x => ord[x] = shuffle(Qd.by[x].o.map((_, i) => i)));
    s.active = { mode, ids, ord, ans: {}, idx: 0 };
    save();
  }
  const target = '#/test/' + id + '/' + mode;
  if (location.hash === target) return viewTest(id, mode);
  location.replace(target);
}
function abandon(id) {
  const s = st(id), a = s.active; if (!a) return;
  if (a.mode === 'normal') s.unseen.unshift(...a.ids.filter(x => !(x in a.ans)));
  s.active = null; save();
}

async function viewTest(id, mode) {
  const s = st(id);
  if (!s.active || s.active.mode !== mode) return viewStart(id, mode);
  const Qd = await loadQ(id), A = s.active;
  if (A.idx >= A.ids.length) return finish(id);
  const qid = A.ids[A.idx], q = Qd.by[qid], ord = A.ord[qid];
  const done = qid in A.ans, chosen = A.ans[qid];
  let h = `<div class="tbar"><button class="btn x" data-act="exit" data-id="${id}">✕ Chiqish</button><div class="bar"><i style="width:${Math.round(A.idx / A.ids.length * 100)}%"></i></div><b class="small">${A.idx + 1}/${A.ids.length}</b></div>`;
  h += `<div class="q">${esc(q.q)}</div><div class="opts">`;
  ord.forEach((oi, pos) => {
    let cls = '';
    if (done) cls = oi === q.a ? 'right' : (oi === chosen ? 'wrong' : '');
    h += `<button class="opt ${cls}" data-act="ans" data-o="${oi}" ${done ? 'disabled' : ''}><span class="k">${LET[pos]}</span><span>${esc(q.o[oi])}</span></button>`;
  });
  h += `</div>`;
  if (done) h += `<div class="verdict ${chosen === q.a ? 'ok' : 'bad'}">${chosen === q.a ? '✓ To‘g‘ri!' : '✗ Noto‘g‘ri. To‘g‘ri javob yashil bilan ko‘rsatilgan.'}</div>`;
  else h += `<div class="verdict"></div>`;
  const last = A.idx === A.ids.length - 1;
  h += `<div class="foot"><button class="btn primary" data-act="next" ${done ? '' : 'disabled'}>${last ? 'Natijani ko‘rish' : 'Keyingi savol →'}</button></div>`;
  $app.innerHTML = h;
  window.scrollTo(0, 0);
}

function answer(id, o) {
  const s = st(id), A = s.active, Qd = QC[id], qid = A.ids[A.idx];
  if (qid in A.ans) return;
  const q = Qd.by[qid];
  A.ans[qid] = o;
  const r = s.q[qid] || (s.q[qid] = { l: 0, n: 0, w: 0 });
  r.n++; r.l = o === q.a ? 1 : 0; if (!r.l) r.w++;
  save();
  viewTest(id, A.mode);
}
function next(id) {
  const A = st(id).active; if (!A || !(A.ids[A.idx] in A.ans)) return;
  A.idx++; save();
  viewTest(id, A.mode);
}
function finish(id) {
  const s = st(id), A = s.active;
  const c = A.ids.filter(x => A.ans[x] === QC[id].by[x].a).length;
  s.hist.push({ t: Date.now(), m: A.mode, n: A.ids.length, c });
  s.last = { mode: A.mode, ids: A.ids, ans: A.ans, ord: A.ord, c, t: Date.now() };
  s.active = null; save();
  location.replace('#/natija/' + id);
}

async function viewResult(id) {
  const s = st(id), L = s.last; if (!L) return viewSubject(id);
  const Qd = await loadQ(id), n = L.ids.length, p = Math.round(L.c / n * 100);
  const msg = p >= 90 ? 'Ajoyib natija!' : p >= 70 ? 'Yaxshi, lekin yana mashq qiling.' : p >= 50 ? 'O‘rtacha. Xatolar ustida ishlang.' : 'Past natija — mavzuni qayta takrorlang.';
  let h = `<h1>${esc(nameOf(subj(id)))}</h1><p class="sub">${L.mode === 'xato' ? 'Xatolar ustida ishlash' : 'Test'} natijasi</p>
    <div class="card"><div class="score">${L.c}<span class="small" style="font-size:22px"> / ${n}</span></div><p style="margin:6px 0 0"><b>${p}%</b> — ${msg}</p></div>
    <div class="btns two"><a class="btn primary" href="#/yangi/${id}/normal">Yana test</a><a class="btn" href="#/fan/${id}">Fan sahifasi</a></div>`;
  if (!S.setupDone && !Object.keys(S.exams).length) h += `<div class="alert info" style="margin-top:12px"><b>Imtihon sanalarini kiriting</b>Qaysi fanga shoshilish kerakligini aytib turaman. <a href="#/setup">Sanalarni kiritish →</a></div>`;
  const wrong = L.ids.filter(x => L.ans[x] !== Qd.by[x].a);
  if (wrong.length) {
    h += `<h2>Xatolaringiz (${wrong.length})</h2>`;
    wrong.forEach(x => { const q = Qd.by[x]; h += `<div class="rev"><div><b>${esc(q.q)}</b></div><div class="b">${esc(q.o[L.ans[x]])}</div><div class="a">✓ ${esc(q.o[q.a])}</div></div>`; });
  } else h += `<div class="alert green"><b>Xatosiz!</b>Barcha javoblar to‘g‘ri.</div>`;
  $app.innerHTML = h;
  window.scrollTo(0, 0);
}

function spark(vals) {
  if (vals.length < 2) return '<span class="small">Dinamika uchun kamida 2 ta test kerak</span>';
  const w = 300, hgt = 44, pts = vals.map((v, i) => `${(i / (vals.length - 1) * (w - 8) + 4).toFixed(1)},${(hgt - 4 - v * (hgt - 8)).toFixed(1)}`);
  return `<svg class="spark" viewBox="0 0 ${w} ${hgt}" preserveAspectRatio="none"><polyline points="${pts.join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
}

function viewStat() {
  const all = visible().filter(sb => sb.ready).map(analyse);
  const T = all.reduce((o, a) => (o.tests += a.tests, o.att += a.att, o.wr += a.wr, o), { tests: 0, att: 0, wr: 0 });
  let h = `<h1>Statistika</h1><p class="sub">Faqat shu qurilmadagi natijalaringiz</p>
    <div class="stats"><div class="stat"><b>${T.tests}</b><span>Jami test</span></div><div class="stat"><b>${T.att - T.wr}</b><span>To‘g‘ri javob</span></div><div class="stat"><b>${T.wr}</b><span>Xato javob</span></div><div class="stat"><b>${T.att ? Math.round((T.att - T.wr) / T.att * 100) + '%' : '—'}</b><span>Aniqlik</span></div></div>`;
  const pri = priority(all);
  if (pri.length) {
    h += `<h2>Maslahat</h2>`;
    pri.forEach(a => h += `<div class="alert ${a.level}"><b>${esc(a.name)}</b>${esc(a.msg)}</div>`);
  }
  const good = all.filter(a => a.level === 'green' && a.tests > 0);
  if (good.length) h += `<div class="alert green"><b>Yaxshi ketayotgan fanlar</b>${good.map(a => esc(a.name)).join(', ')}</div>`;
  h += `<h2>Fanlar bo‘yicha</h2><div class="scroll"><table><tr><th>Fan</th><th>Test</th><th>To‘g‘ri</th><th>Xato</th><th>Aniqlik</th><th>Tayyorlik</th></tr>`;
  all.forEach(a => h += `<tr><td><a href="#/fan/${a.id}">${esc(a.name)}</a></td><td>${a.tests}</td><td>${a.att - a.wr}</td><td>${a.wr}</td><td>${pctS(a.acc)}</td><td>${pctS(a.mastery)}</td></tr>`);
  h += `</table></div>`;
  all.filter(a => a.tests).forEach(a => {
    const hist = st(a.id).hist.slice(-12).map(x => x.c / x.n);
    h += `<h2>${esc(a.name)} — test natijalari dinamikasi</h2><div class="card">${spark(hist)}<div class="small">Oxirgi ${hist.length} ta test: ${hist.map(v => Math.round(v * 100) + '%').join(' · ')}</div></div>`;
  });
  if (!all.some(a => a.tests)) h += `<div class="alert info">Hali test ishlanmagan. Statistika birinchi testdan keyin paydo bo‘ladi.</div>`;
  $app.innerHTML = h;
}

function viewSetup() {
  let h = `<h1>Imtihon sanalari</h1><p class="sub">Har bir fan imtihoni qachon va soat nechada? Shunga qarab qaysi fanga shoshilish kerakligini aytaman.</p><div class="setup">`;
  SUBJECTS.forEach(sb => {
    h += `<div class="card"><label class="f">Fan nomi<span class="inw"><input type="text" data-name="${sb.id}" value="${esc(nameOf(sb))}"></span></label>${examForm(sb.id)}</div>`;
  });
  h += `</div><div class="btns"><button class="btn primary" data-act="setupdone">Saqlash</button><button class="btn" data-act="setupskip">Keyinroq</button></div>`;
  $app.innerHTML = h;
}

function botLink(name) {
  const u = String(name).replace(/^@/, '').trim();
  if (!/^[A-Za-z0-9_]{4,64}$/.test(u)) return '<b>' + esc(name) + '</b>';
  return '<a href="https://t.me/' + u + '" target="_blank" rel="noopener" style="font-weight:700;text-decoration:underline">@' + u + '</a>';
}

function viewAccess(msg) {
  let h = `<h1>To‘liq kirish</h1>`;
  if (isFull()) h += `<div class="alert green"><b>Kirish faol</b>Kodingiz ${esc(fmtExp(ACCESS.exp))} kunigacha amal qiladi.</div><div class="btns"><a class="btn primary" href="#/">Fanlarga o‘tish</a></div>`;
  else {
    h += `<p class="sub">Barcha fanlar to‘liq — <b>${esc(CONFIG.price)}</b></p>`;
    if (ACCESS.reason === 'expired') h += `<div class="alert red"><b>Kodingizning muddati tugagan</b>Yangi kod olish uchun pastdagi raqamni yuboring.</div>`;
    if (msg) h += `<div class="alert red"><b>${esc(msg)}</b></div>`;
    h += `<div class="card"><b>1. To‘lov qiling</b><p class="small" style="margin:6px 0 0">${esc(CONFIG.pay)}</p></div>
      <div class="card" style="margin-top:12px"><b>2. Qurilma raqamingizni yuboring</b>
        <div class="devid">${esc(devShow)}</div>
        <p class="small" style="margin:0 0 10px">To‘lov chekini <b>rasm</b> qilib ${CONFIG.contact ? 'Telegram’da ' + botLink(CONFIG.contact) + ' botiga' : 'botga'} yuboring va rasm tagiga shu raqamni yozing. Kod botning o‘zidan keladi.</p>
        <button class="btn" data-act="copydev">Raqamni nusxalash</button></div>
      <div class="card" style="margin-top:12px"><b>3. Olgan kodingizni kiriting</b>
        <label class="f" style="margin-top:10px"><span class="inw"><input type="text" id="codein" placeholder="261231-XXXXX-XXXXX" autocomplete="off" autocapitalize="characters"></span></label>
        <button class="btn primary block" data-act="activate">Faollashtirish</button></div>
      <p class="hint">Kod faqat shu qurilmada ishlaydi. Boshqa qurilmada (masalan kompyuterda) ochsangiz, u yerdagi raqamni ham yuboring. Brauzer ma’lumotlari tozalansa raqam o‘zgaradi — yangi kod so‘rang.</p>`;
  }
  $app.innerHTML = h;
}
async function activate() {
  const v = (document.getElementById('codein').value || '').trim(); if (!v) return;
  const prev = CODE; CODE = v; await refreshAccess();
  if (isFull()) { ls('sessiya.code', v); Object.keys(QC).forEach(k => delete QC[k]); location.hash = '#/'; route(); return; }
  CODE = prev; viewAccess(ACCESS.reason === 'expired' ? 'Bu kodning muddati tugagan' : 'Kod noto‘g‘ri yoki bu qurilma uchun emas');
}
function viewSettings() {
  let h = `<h1>Sozlamalar</h1><p class="sub">Natijalaringiz faqat shu brauzerda saqlanadi — boshqa hech kim ko‘rmaydi.</p>
    <div class="btns"><a class="btn" href="#/kirish">${isFull() ? `To‘liq kirish faol · ${esc(fmtExp(ACCESS.exp))} gacha` : 'To‘liq kirish / kod kiritish'}</a><a class="btn" href="#/setup">Imtihon sanalari va fan nomlari</a></div>
    <h2>Ko‘rinish</h2><div class="card"><div class="small" style="margin-bottom:8px">Rang mavzusi</div>
    <div class="seg" style="margin-bottom:14px">${[['auto','Avto'],['light','Yorug‘'],['dark','Qorong‘i']].map(([k,l]) => `<button class="btn ${(S.theme||'auto')===k?'on':''}" data-act="theme" data-v="${k}">${l}</button>`).join('')}</div>
    <div class="small" style="margin-bottom:8px">Matn o‘lchami</div>
    <div class="seg">${[[0,'Oddiy'],[1,'Katta'],[2,'Juda katta']].map(([k,l]) => `<button class="btn ${(S.fs||0)===k?'on':''}" data-act="fs" data-v="${k}">${l}</button>`).join('')}</div>
    <div class="small" style="margin:14px 0 8px">Qor effekti</div>
    <div class="seg">${[[true,'Qor yog‘sin'],[false,'O‘chiq']].map(([k,l]) => `<button class="btn ${(S.snow!==false)===k?'on':''}" data-act="snow" data-v="${k}">${l}</button>`).join('')}</div></div>
    <h2>Ismingiz</h2>${nameBox('Salomlashuvda ko‘rinadigan ism', false)}
    <h2>Zaxira nusxa</h2><div class="card"><p class="small" style="margin-top:0">Telefondagi natijani kompyuterga o‘tkazish yoki brauzer tozalanganda yo‘qolmasligi uchun faylga saqlab qo‘ying.</p>
    <div class="btns two"><button class="btn" data-act="export">Yuklab olish</button><button class="btn" data-act="import">Tiklash</button></div>
    <input type="file" id="file" accept="application/json,.json" hidden></div>
    <h2>Xavfli zona</h2><div class="card"><button class="btn danger" data-act="reset">Barcha natijalarni o‘chirish</button></div>`;
  $app.innerHTML = h;
}

/* ---------- marshrutlash ---------- */
async function route() {
  const parts = (location.hash.replace(/^#\/?/, '') || '').split('/');
  const [r, a, b] = parts;
  document.querySelectorAll('nav a').forEach(x => x.classList.toggle('on', x.dataset.r === ({ '': 'home', fan: 'home', test: 'home', natija: 'home', yangi: 'home', setup: 'sozlama', kirish: 'sozlama' }[r] ?? r)));
  try {
    if (r === 'fan') await viewSubject(a);
    else if (r === 'test') await viewTest(a, b || 'normal');
    else if (r === 'yangi') await viewStart(a, b || 'normal', true);
    else if (r === 'natija') await viewResult(a);
    else if (r === 'stat') viewStat();
    else if (r === 'setup') viewSetup();
    else if (r === 'sozlama') viewSettings();
    else if (r === 'kirish') viewAccess();
    else if (SOLO && subj(SOLO)) await viewSubject(SOLO);
    else viewHome();
  } catch (e) {
    $app.innerHTML = `<div class="alert red"><b>Xatolik</b>${esc(e.message)}. Sahifani yangilab ko‘ring.</div>`;
  }
}

/* ---------- hodisalar ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const act = t.dataset.act, hash = location.hash.split('/');
  const id = t.dataset.id || hash[2];
  if (act === 'ans') answer(id, +t.dataset.o);
  else if (act === 'next') next(id);
  else if (act === 'exit') { if (confirm('Testdan chiqasizmi? Keyin davom ettirishingiz mumkin.')) location.hash = '#/fan/' + id; }
  else if (act === 'theme') { S.theme = t.dataset.v; save(); applyLook(); viewSettings(); }
  else if (act === 'snow') { S.snow = t.dataset.v === 'true'; save(); applyLook(); viewSettings(); }
  else if (act === 'fs') { S.fs = +t.dataset.v; save(); applyLook(); viewSettings(); }
  else if (act === 'savename') { const v = (document.getElementById('namein').value || '').trim().slice(0, 30); if (!v) return; S.name = v; save(); renderHello(); route(); }
  else if (act === 'skipname') { S.nameSkip = true; save(); route(); }
  else if (act === 'activate') activate();
  else if (act === 'copydev') { try { navigator.clipboard.writeText(devShow); t.textContent = 'Nusxalandi ✓'; } catch (_) {} }
  else if (act === 'setupdone') { S.setupDone = true; save(); location.hash = '#/'; }
  else if (act === 'setupskip') { S.setupDone = true; save(); location.hash = '#/'; }
  else if (act === 'export') {
    const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'sessiya-natijalar-' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
  }
  else if (act === 'import') document.getElementById('file').click();
  else if (act === 'reset') { if (confirm('Barcha natijalar va sanalar o‘chadi. Davom etasizmi?')) { S = { v: 1, exams: {}, names: {}, setupDone: false, subj: {} }; Object.keys(QC).forEach(k => delete QC[k]); save(); location.hash = '#/'; route(); } }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.exam) { if (t.value) S.exams[t.dataset.exam] = t.value; else delete S.exams[t.dataset.exam]; save(); if (location.hash.startsWith('#/fan')) route(); }
  else if (t.dataset.name) { const sb = subj(t.dataset.name), v = t.value.trim(); if (v && v !== sb.name) S.names[sb.id] = v; else delete S.names[sb.id]; save(); }
  else if (t.id === 'file' && t.files[0]) {
    t.files[0].text().then(txt => {
      const d = JSON.parse(txt);
      if (!d || d.v !== 1 || typeof d.subj !== 'object') throw new Error('Noto‘g‘ri fayl');
      if (!confirm('Hozirgi natijalar almashtiriladi. Davom etasizmi?')) return;
      S = d; Object.keys(QC).forEach(k => delete QC[k]); save(); alert('Tiklandi ✓'); location.hash = '#/'; route();
    }).catch(() => alert('Faylni o‘qib bo‘lmadi.'));
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'namein') { e.preventDefault(); document.querySelector('[data-act=savename]').click(); return; }
  if (!location.hash.startsWith('#/test/')) return;
  const id = location.hash.split('/')[2], A = st(id).active; if (!A || !QC[id]) return;
  const qid = A.ids[A.idx];
  if (e.key >= '1' && e.key <= '9' && !(qid in A.ans)) { const o = A.ord[qid][+e.key - 1]; if (o !== undefined) answer(id, o); }
  else if ((e.key === 'Enter' || e.key === 'ArrowRight') && qid in A.ans) next(id);
});
window.addEventListener('hashchange', route);
// qolgan vaqt har daqiqada yangilanadi (testda emas)
setInterval(() => { document.querySelectorAll('.chip[data-x]').forEach(c => { const sb = subj(c.dataset.x); if (!sb) return; const a = analyse(sb); if (a.exam && a.left > 0) c.textContent = fmtLeft(a.left); else route(); }); }, 60000);

/* ❄ yog'ayotgan qor (fon): har xil shakldagi qor parchalari (kristallar) */
function flakeSprite(type, r, dpr) {
  const S = Math.ceil((r + 3) * 2 * dpr), c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'); g.scale(dpr, dpr); g.translate(S / 2 / dpr, S / 2 / dpr);
  g.lineCap = g.lineJoin = 'round';
  const lw = Math.max(1, r * .17);
  const arm = () => {
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r);
    const pair = (f, b) => { const y = -r * f; g.moveTo(0, y); g.lineTo(-b, y - b); g.moveTo(0, y); g.lineTo(b, y - b); };
    if (type === 0) { pair(.42, r * .3); pair(.7, r * .22); }                       // shoxli dendrit
    else if (type === 1) { pair(.72, r * .3); }                                      // uchida vilka
    else if (type === 2) { pair(.28, r * .2); pair(.5, r * .24); pair(.74, r * .18); } // paporotnik
    else if (type === 3) { for (const f of [.5, .8]) { const y = -r * f, w = r * .17; g.moveTo(-w, y); g.lineTo(w, y); } } // ko'ndalang chiziqchalar
    else if (type === 4) { const y = -r * .78, w = r * .22; g.moveTo(-w, y + w * .3); g.lineTo(0, -r); g.lineTo(w, y + w * .3); } // o'q uchi
    else { pair(.55, r * .26); }
    g.stroke();
  };
  for (let pass = 0; pass < 2; pass++) {
    g.strokeStyle = pass ? '#fff' : 'rgba(125,92,60,.45)'; g.lineWidth = pass ? lw : lw + 1.6;
    for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); arm(); g.restore(); }
    if (type >= 5 || type === 3) {                                                   // olti burchakli halqa
      g.beginPath(); for (let j = 0; j < 6; j++) { const t = j * Math.PI / 3, k = type === 3 ? .34 : .42; g.lineTo(Math.sin(t) * r * k, -Math.cos(t) * r * k); } g.closePath(); g.stroke();
    }
  }
  return c;
}
function snowfall() {
  if (document.getElementById('snowfall') || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const c = document.createElement('canvas'); c.id = 'snowfall'; document.body.prepend(c);
  const x = c.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 2);
  const SIZES = [3.6, 4.8, 6.4, 8, 10], TYPES = 6;
  const spr = SIZES.map(r => Array.from({ length: TYPES }, (_, t) => flakeSprite(t, r, dpr)));
  let W, H, F = [];
  const mk = top => {
    const b = Math.random() < .5 ? (Math.random() * 2 | 0) : (Math.random() * SIZES.length | 0);   // kichiklari ko'proq
    return { x: Math.random() * W, y: top ? -20 : Math.random() * H, b, t: Math.random() * TYPES | 0, a: Math.random() * 6.28,
      w: (Math.random() - .5) * .02, v: .3 + b * .16 + Math.random() * .35, ph: Math.random() * 6.28, sw: .006 + Math.random() * .012, al: .6 + b * .08 };
  };
  const size = () => { W = innerWidth; H = innerHeight; c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); const n = Math.min(60, Math.round(W / 18)); while (F.length < n) F.push(mk(false)); F.length = n; };
  size(); addEventListener('resize', size);
  (function loop() {
    if (!document.hidden && !document.body.classList.contains('nosnow')) {
      x.clearRect(0, 0, W, H);
      for (const f of F) {
        f.y += f.v; f.a += f.w; f.ph += f.sw; f.x += Math.sin(f.ph) * .45;
        if (f.y > H + 20) Object.assign(f, mk(true));
        const s = spr[f.b][f.t], d = s.width / dpr;
        x.globalAlpha = f.al; x.save(); x.translate(f.x, f.y); x.rotate(f.a); x.drawImage(s, -d / 2, -d / 2, d, d); x.restore();
      }
      x.globalAlpha = 1;
    }
    requestAnimationFrame(loop);
  })();
}
/* ❄ elementlar ustidagi qor: har biri o'ziga xos shaklda, sekin yig'iladi, tegilganda bo'laklab tushadi */
const SNOW_SEL = '.card:not(.off),.btn,.stat,.alert,.opt,.chip,.inw,nav a,.brand';
const SNOW_SKIP = '.foot .btn,.tbar .x,.seg .btn';
const snowMem = new Map();
const hashStr = t => { let h = 2166136261; for (const c of t) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const capK = (w, h) => Math.min(1, Math.max(.45, Math.min(w / 300, h / 70)));   // kichik element — yupqaroq qor
function capURL(w, r, k) {
  const H = 24 * k, B = Math.round(29 * k);                              // balandlik, tagi element ichiga kiradi
  const x0 = (4 + r() * 14) * k, x1 = w - (4 + r() * 14) * k;
  const pts = [[x0, H + 1]];
  let x = x0 + (10 + r() * 10) * k;
  while (x < x1 - 10 * k) {
    const t = (x - x0) / (x1 - x0), taper = Math.pow(Math.sin(Math.PI * t), .6);
    const big = r() < .22 ? 1.5 : 1;                 // ba'zi joylarda qalinroq uyum
    pts.push([x, H - (4 + r() * 15 * big) * taper * k]);
    x += (11 + r() * 26) * k;
  }
  pts.push([x1, H + 1]);
  let d = `M${pts[0][0].toFixed(1)},${B}L${pts[0][0].toFixed(1)},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {            // Catmull-Rom -> Bezier (silliq to'lqin)
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  d += `L${x1.toFixed(1)},${B}Z`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${B}" viewBox="0 0 ${w} ${B}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#efe3d3"/></linearGradient></defs><path d="${d}" fill="url(#g)"/></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
const GROW = 20;                                   // soniya: qor to'liq yig'ilishi
const snowNow = m => Math.min(1, m.f0 + (Date.now() - m.t0) / (GROW * 1000) * (1 - m.f0));
function attachSnow(root = $app, prefix = location.hash) {
  let i = 0;
  root.querySelectorAll(SNOW_SEL).forEach(el => {
    if (el.classList.contains('sn') || el.matches(SNOW_SKIP) || el.offsetWidth < 40) return;
    const key = prefix + '#' + (i++), r = rng(hashStr(key)), w = el.offsetWidth, k = capK(w, el.offsetHeight), B = Math.round(29 * k);
    el.style.setProperty('--cap', `url("${capURL(w, r, k)}")`);
    el.style.setProperty('--chh', B + 'px'); el.style.setProperty('--ct', -(B - 5) + 'px');
    const m = snowMem.get(key) || { f0: .6, t0: Date.now() }, f = snowNow(m);
    snowMem.set(key, m); el._m = m;
    el.style.setProperty('--s', f.toFixed(2)); el.style.setProperty('--d', ((1 - f) * GROW).toFixed(1) + 's');
    el.classList.add('sn', 'start');
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('start')));
  });
}
function burst(el, f) {
  const R = el.getBoundingClientRect(), n = Math.max(2, Math.round(2 + 14 * f));
  for (let k = 0; k < n; k++) {
    const d = document.createElement('i'), s = 4 + Math.random() * 11 * (.6 + f * .5), q = () => 40 + Math.random() * 20;
    d.className = 'flk';
    d.style.cssText = `left:${R.left + 8 + Math.random() * Math.max(10, R.width - 16)}px;top:${R.top - 6 - Math.random() * 8}px;width:${s}px;height:${s * (.7 + Math.random() * .3)}px;border-radius:${q()}% ${q()}% ${q() + 8}% ${q() + 8}%`;
    document.body.appendChild(d);
    const dy = 60 + Math.random() * 140, dx = (Math.random() - .5) * 50, rot = (Math.random() - .5) * 140;
    d.animate([
      { transform: 'translate(0,0) rotate(0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * .35}px,${dy * .3}px) rotate(${rot * .4}deg) scale(1)`, opacity: 1, offset: .5 },
      { transform: `translate(${dx}px,${dy}px) rotate(${rot}deg) scale(.5)`, opacity: 0 }
    ], { duration: 600 + Math.random() * 800, delay: Math.random() * 280, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'both' }).onfinish = () => d.remove();
  }
}
function shed(el) {
  if (!el.classList.contains('sn') || el._busy || document.body.classList.contains('nosnow')) return;
  const f = snowNow(el._m);                              // qancha yig'ilgan bo'lsa ham tushadi
  el._busy = true; el.classList.add('shed'); burst(el, f);
  setTimeout(() => {                                    // qor shundan keyin asta-sekin qayta yig'iladi
    el._m.f0 = .04; el._m.t0 = Date.now();
    el.style.setProperty('--d', GROW + 's'); el.classList.remove('shed'); el._busy = false;
  }, 1500);
}
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return;
  const el = e.target.closest(SNOW_SEL); if (el && !el.contains(e.relatedTarget)) shed(el);
});
document.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') return;
  const el = e.target.closest(SNOW_SEL); if (el) shed(el);
}, { passive: true });
let snowQ = 0;
new MutationObserver(() => { cancelAnimationFrame(snowQ); snowQ = requestAnimationFrame(() => attachSnow()); }).observe($app, { childList: true, subtree: true });

function applyLook() {
  document.body.classList.toggle('nosnow', S.snow === false);
  const r = document.documentElement;
  if (S.theme === 'light' || S.theme === 'dark') r.dataset.theme = S.theme; else delete r.dataset.theme;
  r.style.fontSize = ['100%', '112%', '125%'][S.fs || 0];
  const m = document.querySelector('meta[name=theme-color]');
  if (m) m.content = getComputedStyle(r).getPropertyValue('--bg').trim() || '#f7f0e6';
}
/* ---------- boshlanish ---------- */
(async () => {
  try {
    const r = await fetch('fanlar/index.json'); SUBJECTS = await r.json();
    try { CONFIG = { ...CONFIG, ...(await (await fetch('config.json', { cache: 'no-store' })).json()) }; } catch (e) {}
    await refreshAccess();
  } catch (e) { $app.innerHTML = '<div class="alert red"><b>Fanlar ro‘yxati yuklanmadi</b>Saytni oddiy fayl sifatida emas, server orqali oching (Vercel yoki <code>npx serve</code>).</div>'; return; }
  applyLook(); renderHello(); snowfall(); attachSnow(document.querySelector('header.top'), 'hdr');
  route();
})();
})();
