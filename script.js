'use strict';
/* Meu Futebol — diário pessoal do que fiz em cada jogo. Dados no LocalStorage. */

/* ===== Utilitários ===== */
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const KEY = 'mf_jogos', PLACES = ['Futebol ART', 'Futebol ART Atomo', 'Rei da Bola'];
const fd = d => d.split('-').reverse().join('/');
const sum = (a, k) => a.reduce((t, m) => t + m[k], 0), f1 = n => (+n).toFixed(1).replace('.', ',');
const asc = (a, b) => a.date.localeCompare(b.date) || a.id - b.id;
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const empty = '<p class="empty">Nenhum jogo ainda. Abra a aba Adicionar para registrar o primeiro.</p>';

/* ===== Estado e LocalStorage ===== */
const LKEY = 'mf_locais';
const int = v => Math.max(0, Math.floor(+v) || 0);
const name = v => typeof v == 'string' ? v.trim().slice(0, 40) : '';
const validDate = d => typeof d == 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d));
let seq = Date.now();
/* Todo jogo (salvo ou importado) passa por aqui: devolve null se não der para aproveitar */
function norm(m) {
  if (!m || !validDate(m.date) || !name(m.place)) return null;
  return { id: Number.isFinite(+m.id) && +m.id > 0 ? +m.id : ++seq, date: m.date, place: name(m.place), goals: int(m.goals), assists: int(m.assists),
    rating: Math.min(10, Math.max(0, +m.rating || 0)), gk: !!m.gk, saves: m.gk ? int(m.saves) : 0, fav: !!m.fav, notes: typeof m.notes == 'string' ? m.notes : '' };
}
const store = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
let damaged = false;
/* Se algo estiver ilegível, guarda o texto original antes que um novo salvamento o substitua */
function load() {
  const raw = read(KEY); if (!raw) return [];
  try {
    const a = JSON.parse(raw), ok = a.map(norm).filter(Boolean);
    if (ok.length < a.length) throw 0;
    return ok;
  } catch {
    damaged = true; store(KEY + '_copia_' + Date.now(), raw);
    try { return JSON.parse(raw).map(norm).filter(Boolean); } catch { return []; }
  }
}
let M = load(), page = 'home', month = '', cal = new Date();
const F = { ft: '', ff: '', fu: '', fn: '', fg: false, fa: false, fv: false };
function loadPlaces() {
  try { const a = JSON.parse(read(LKEY)); if (Array.isArray(a)) return [...new Set(a.map(name).filter(Boolean))]; } catch {}
  return [...PLACES];
}
let L = loadPlaces();
/* Locais cadastrados + os que aparecem em jogos antigos */
const allPlaces = () => [...new Set([...L, ...M.map(m => m.place)])];
const opts = (a, sel) => a.map(t => `<option ${sel == t ? 'selected' : ''}>${esc(t)}</option>`).join('');
function save() {
  const ok = store(KEY, JSON.stringify(M)) && store(LKEY, JSON.stringify(L)) && store('mf_agenda', JSON.stringify(A)) && store('mf_mapa', JSON.stringify(G)) && store('mf_end', JSON.stringify(E));
  if (!ok) toast('Não foi possível salvar. Faça um backup agora.', 1);
  return ok;
}
const cur = () => M.filter(m => !month || m.date.startsWith(month)).sort(asc);
function toast(t, err) {
  const e = $('#toast'); e.textContent = t; e.className = err ? 'err show' : 'show';
  clearTimeout(toast.t); toast.t = setTimeout(() => e.className = '', 2800);
}

/* ===== Jogos marcados e mapa ===== */
const json = (k, d) => { try { return JSON.parse(read(k)) || d; } catch { return d; } };
const normAg = a => (Array.isArray(a) ? a : []).filter(g => g && validDate(g.date) && /^\d\d:\d\d$/.test(g.time) && name(g.place)).map(g => ({ id: +g.id || ++seq, date: g.date, time: g.time, place: name(g.place) }));
const normGeo = o => Object.fromEntries(Object.entries(o || {}).filter(([, p]) => Array.isArray(p) && p.length == 2 && p.every(Number.isFinite)));
const END = { 'Futebol ART': 'R. Antônio Almodova, 215 - Jardim Aquinopolis, Presidente Prudente - SP, 19061-070',
  'Futebol ART Atomo': 'Av. Mathias Mendes Cardoso, 394 - Central Park Residence, Presidente Prudente - SP, 19060-740' };
const PTS = { 'Futebol ART': [-22.1341495, -51.4098167], 'Futebol ART Atomo': [-22.1237564, -51.4202321], 'Rei da Bola': [-22.1644959, -51.4280115] };
const loadGeo = () => ({ ...PTS, ...normGeo(json('mf_mapa', {})) }), loadEnd = () => ({ ...END, ...json('mf_end', {}) });
let E = loadEnd(), A = normAg(json('mf_agenda', [])), G = loadGeo(), map = null, marking = null;

/* ===== Estatísticas ===== */
function stats(a) {
  const n = a.length, top = [...a].sort((x, y) => y.rating - x.rating || y.goals - x.goals)[0];
  let st = 0, c = 0; a.forEach(m => { c = m.goals ? c + 1 : 0; st = Math.max(st, c); });
  return { n, g: sum(a, 'goals'), s: sum(a, 'assists'), avg: n ? sum(a, 'rating') / n : 0, gpm: n ? sum(a, 'goals') / n : 0, apm: n ? sum(a, 'assists') / n : 0, top, st, gkn: a.filter(m => m.gk).length, sv: a.filter(m => m.gk).reduce((t, m) => t + m.saves, 0) };
}

/* ===== Gráficos em SVG ===== */
function chart(lb, ss, type, fix) {
  if (!lb.length) return '<p class="empty">Os gráficos aparecem quando você registrar jogos.</p>';
  const W = 600, H = 190, P = 22, mx = fix || Math.max(1, ...ss.flatMap(s => s.d)), n = lb.length, bw = (W - 2 * P) / n;
  const X = i => P + bw * (i + .5), Y = v => H - P - (H - 2 * P) * v / mx;
  let o = `<svg viewBox="0 0 ${W} ${H}" class="chart">`;
  for (let k = 0; k <= 3; k++) { const y = H - P - (H - 2 * P) * k / 3; o += `<line class="grid" x1="${P}" x2="${W - P}" y1="${y}" y2="${y}"/><text x="2" y="${y + 3}">${+(mx * k / 3).toFixed(1)}</text>`; }
  ss.forEach((s, j) => {
    if (type == 'bar') { const w = bw * .7 / ss.length; o += s.d.map((v, i) => `<rect class="${s.c}" x="${X(i) - bw * .35 + j * w}" y="${Y(v)}" width="${Math.max(w - 1, 1)}" height="${H - P - Y(v)}" rx="2"><title>${lb[i]}: ${v}</title></rect>`).join(''); }
    else o += `<polyline class="${s.c}" points="${s.d.map((v, i) => X(i) + ',' + Y(v)).join(' ')}"/>` + s.d.map((v, i) => `<circle class="${s.c}" cx="${X(i)}" cy="${Y(v)}" r="3.5"><title>${lb[i]}: ${v}</title></circle>`).join('');
  });
  lb.forEach((l, i) => { if (n <= 10 || i % Math.ceil(n / 10) == 0) o += `<text x="${X(i)}" y="${H - 6}" text-anchor="middle">${l}</text>`; });
  return o + '</svg>' + (ss.length > 1 ? '<div class="lg">' + ss.map(s => `<span><i class="${s.c}"></i>${s.n}</span>`).join('') + '</div>' : '');
}
const lbl = a => a.map(m => fd(m.date).slice(0, 5));
const last = a => a.slice(-20);

/* ===== Componentes ===== */
const kp = a => `<div class="grid6">${a.map(([l, v]) => `<div class="card kpi"><b>${v}</b><span>${l}</span></div>`).join('')}</div>`;
const card = m => `<article class="match" data-open="${m.id}"><div class="mh"><span>${fd(m.date)}</span><button class="fav ${m.fav ? 'on' : ''}" data-fav="${m.id}" aria-label="Favoritar jogo">★</button></div>
<h3><button class="lnk" data-open="${m.id}">${esc(m.place)}</button></h3><div class="pills"><span>⚽ ${m.goals} gols</span><span>🎯 ${m.assists} assist.</span>${m.gk ? `<span>🧤 ${m.saves} defesas</span>` : ''}<span class="nota">${f1(m.rating)}</span></div></article>`;

function byPlace(a) {
  const rows = [...new Set(a.map(m => m.place))].map(p => [p, stats(a.filter(m => m.place == p))]).sort((x, y) => y[1].avg - x[1].avg);
  if (!rows.length) return '';
  return `<div class="card tbl"><h2>Por local</h2><table><tr><th>Local</th><th>Jogos</th><th>Gols</th><th>Assist.</th><th>Gols/jogo</th><th>Assist./jogo</th><th>Nota média</th></tr>${rows.map(([p, s]) => `<tr><td>${esc(p)}</td><td>${s.n}</td><td>${s.g}</td><td>${s.s}</td><td>${f1(s.gpm)}</td><td>${f1(s.apm)}</td><td>${f1(s.avg)}</td></tr>`).join('')}</table></div>`;
}

function agenda() {
  if (!A.length) return '';
  return `<div class="card next"><h2>Jogos marcados</h2>${[...A].sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time)).map(g => `<div class="row"><span>${fd(g.date)} às ${g.time}, ${esc(g.place)}</span><button data-ics="${g.id}">Adicionar ao calendário</button><button class="pri" data-play="${g.id}">Registrar estatísticas</button><button class="dng" data-unag="${g.id}">Excluir</button></div>`).join('')}</div>`;
}

/* ===== Páginas ===== */
const P = {
  add() {
    return `<div class="acts"><button class="act-big pri" data-act="new"><b>Registrar jogo</b>Já joguei e quero anotar</button><button class="act-big" data-act="sch"><b>Marcar jogo</b>Vou jogar e quero o lembrete</button></div>
    <div class="cols"><div class="card"><h2>Novo campo</h2><form id="pf" class="stack"><label>Nome<input id="pn" maxlength="40" required></label><label>Endereço (opcional)<input id="pe" maxlength="160"></label><button class="pri">Adicionar campo</button></form></div>
    <div class="card"><h2>Meus campos</h2>${L.map((p, i) => `<div class="row"><span>${esc(p)}</span><button data-ren="${i}">Renomear</button><button class="dng" data-rm="${i}">Remover</button></div>`).join('') || '<p class="empty">Nenhum campo cadastrado.</p>'}</div></div>
    <div class="card gap"><h2>Seus dados</h2><div class="hr"><button data-act="exp">Baixar backup</button><button data-act="imp">Importar backup</button></div></div>`;
  },
  map() {
    return `<div class="card"><div id="map"></div><p class="hint" id="mh">Toque em “Marcar” e depois no ponto do campo.</p>${allPlaces().map(p => `<div class="row"><span><b>${esc(p)}</b><small>${esc(E[p] || '')}</small></span><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(E[p] || (G[p] ? G[p].join(',') : p + ', Presidente Prudente'))}">Rota</a><button data-mark="${esc(p)}">${G[p] ? 'Mudar ponto' : 'Marcar'}</button>${G[p] ? `<button data-see="${esc(p)}">Ver</button>` : ''}</div>`).join('')}</div>`;
  },
  home() {
    const a = cur(), s = stats(a), g = last(a), lb = lbl(g);
    return agenda() + kp([['Jogos', s.n], ['Gols', s.g], ['Assistências', s.s], ['Nota média', s.n ? f1(s.avg) : '–'], ['Gols por jogo', s.n ? f1(s.gpm) : '–'], ['Maior nota', s.top ? f1(s.top.rating) : '–']]) +
      `<div class="cols"><div class="card"><h2>Desempenho (nota por jogo)</h2>${chart(lb, [{ d: g.map(m => m.rating), c: 'a', n: 'Nota' }], 'line', 10)}</div>
      <div class="card"><h2>Gols e assistências</h2>${chart(lb, [{ d: g.map(m => m.goals), c: 'a', n: 'Gols' }, { d: g.map(m => m.assists), c: 'b', n: 'Assistências' }], 'bar')}</div></div>
      <div class="cols"><div class="card"><h2>Últimos 5 jogos</h2>${a.length ? [...a].reverse().slice(0, 5).map(card).join('') : empty}</div>
      <div class="card"><h2>Melhor jogo</h2>${s.top ? card(s.top) : empty}</div></div>`;
  },
  matches() {
    return `<div class="card filt"><select id="ft"><option value="">Todos os locais</option>${opts(allPlaces())}</select>
      <label>De <input type="date" id="ff"></label><label>Até <input type="date" id="fu"></label>
      <label>Nota mín. <input type="number" id="fn" min="0" max="10" step=".5" style="width:70px"></label>
      <label><input type="checkbox" id="fg"> Com gols</label><label><input type="checkbox" id="fa"> Com assistências</label><label><input type="checkbox" id="fv"> Favoritos</label></div><div id="list" class="list"></div>`;
  },
  stats() {
    const a = cur(), s = stats(a), g = last(a), lb = lbl(g); let rs = 0;
    const run = a.map((m, i) => +((rs += m.rating) / (i + 1)).toFixed(2)), by = {};
    a.forEach(m => { const k = m.date.slice(0, 7); by[k] = (by[k] || 0) + 1; });
    const ms = Object.keys(by).sort(), rank = [...a].sort((x, y) => y.rating - x.rating).slice(0, 10);
    return kp([['Gols por jogo', s.n ? f1(s.gpm) : '–'], ['Assistências por jogo', s.n ? f1(s.apm) : '–'], ['Nota média', s.n ? f1(s.avg) : '–'], ['Melhor sequência com gols', s.st], ['Jogos favoritos', a.filter(m => m.fav).length], ['Total de defesas', s.sv], ['Partidas como goleiro', s.gkn]]) +
      `<div class="cols"><div class="card"><h2>Evolução da média de notas</h2>${chart(lb, [{ d: last(run), c: 'a', n: 'Média' }], 'line', 10)}</div>
      <div class="card"><h2>Evolução de gols e assistências</h2>${chart(lb, [{ d: g.map(m => m.goals), c: 'a', n: 'Gols' }, { d: g.map(m => m.assists), c: 'b', n: 'Assistências' }], 'line')}</div></div>
      <div class="cols"><div class="card"><h2>Jogos por mês</h2>${chart(ms.map(k => k.slice(5) + '/' + k.slice(2, 4)), [{ d: ms.map(k => by[k]), c: 'a', n: 'Jogos' }], 'bar')}</div>
      <div class="card"><h2>Melhores jogos por nota</h2>${rank.length ? '<ol>' + rank.map((m, i) => `<li><button data-open="${m.id}"><b>${i + 1}</b><span>${esc(m.place)} · ${fd(m.date)}</span><em>${f1(m.rating)}</em></button></li>`).join('') + '</ol>' : empty}</div></div>` + byPlace(a);
  },
  calendar() {
    const y = cal.getFullYear(), mo = cal.getMonth(), first = new Date(y, mo, 1).getDay(), days = new Date(y, mo + 1, 0).getDate(), pre = `${y}-${String(mo + 1).padStart(2, '0')}-`, cnt = {};
    M.forEach(x => cnt[x.date] = (cnt[x.date] || 0) + 1);
    let h = `<div class="card"><div class="calh"><button data-cal="-1">‹</button><h2>${cal.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</h2><button data-cal="1">›</button></div><div class="cal">${[...'DSTQQSS'].map(d => `<small>${d}</small>`).join('')}${'<i></i>'.repeat(first)}`;
    for (let d = 1; d <= days; d++) { const k = pre + String(d).padStart(2, '0'); h += `<button class="day ${cnt[k] ? 'has' : ''}" ${cnt[k] ? `data-day="${k}" title="${cnt[k]} jogo(s)"` : 'disabled'}>${d}</button>`; }
    return h + '</div><p class="hint">Dias em azul têm jogos registrados. Toque em um deles para ver.</p></div>';
  }
};
const TT = { home: 'Início', matches: 'Jogos', stats: 'Estatísticas', calendar: 'Calendário', map: 'Mapa', add: 'Adicionar' };

function render() {
  $('#ttl').textContent = TT[page];
  $$('[data-go]').forEach(b => b.classList.toggle('on', b.dataset.go == page));
  const sm = $('#mon'), months = [...new Set(M.map(m => m.date.slice(0, 7)))].sort().reverse();
  if (!months.includes(month)) month = '';
  sm.innerHTML = '<option value="">Todos os meses</option>' + months.map(k => `<option value="${k}">${k.slice(5)}/${k.slice(0, 4)}</option>`).join('');
  sm.value = month; sm.hidden = !['home', 'stats'].includes(page);
  const v = $('#view'); v.className = render.last == page ? '' : 'fade'; render.last = page; v.innerHTML = P[page]();
  if (map) { map.remove(); map = null; }
  marking = null;
  if (page == 'map') drawMap();
  if (page == 'add') $('#pf').onsubmit = e => { e.preventDefault(); addPlace($('#pn').value, $('#pe').value); };
  if (page == 'matches') { $$('.filt input,.filt select').forEach(i => {
    const box = i.type == 'checkbox';
    if (box) i.checked = F[i.id]; else i.value = F[i.id];
    i.oninput = () => { F[i.id] = box ? i.checked : i.value; list(); };
  }); list(); }
}

/* Histórico: filtros */
function list() {
  const v = i => F[i], c = i => F[i];
  const a = M.filter(m => (!v('ft') || m.place == v('ft')) && (!v('ff') || m.date >= v('ff')) && (!v('fu') || m.date <= v('fu')) &&
    (v('fn') === '' || m.rating >= +v('fn')) && (!c('fg') || m.goals > 0) && (!c('fa') || m.assists > 0) && (!c('fv') || m.fav)).sort((x, y) => asc(y, x));
  $('#list').innerHTML = a.length ? a.map(card).join('') : (M.length ? '<p class="empty">Nenhum jogo com esses filtros.</p>' : empty);
}

/* ===== Modal: registrar/editar e detalhes ===== */
const openD = () => { const D = $('#dlg'); if (D.open) D.close(); D.showModal(); return D; };

function form(m, ag) {
  m = m || {};
  const num = (n, l, v, x = '') => `<label>${l}<input type="number" name="${n}" min="0" ${x} required value="${v ?? ''}"></label>`;
  $('#dlg').innerHTML = `<form id="fm"><h2>${m.id ? 'Editar jogo' : 'Registrar jogo'}</h2><div class="fg">
    <label>Quando foi<input type="date" name="date" required value="${m.date || today()}"></label>
    <label>Qual futebol<select name="place">${opts(m.place && !L.includes(m.place) ? [m.place, ...L] : L, m.place)}</select></label>
    ${num('goals', 'Gols que marquei', m.goals ?? 0)}${num('assists', 'Assistências que dei', m.assists ?? 0)}
    ${num('rating', 'Minha nota (0 a 10)', m.rating, 'max="10" step="0.1"')}
    <label>Atuei como goleiro?<select name="gk" id="gk"><option value="0">Não</option><option value="1" ${m.gk ? 'selected' : ''}>Sim</option></select></label>
    <label id="svl" hidden>Defesas realizadas<input type="number" name="saves" id="sv" min="0" step="1" inputmode="numeric" required value="${m.gk ? m.saves : 0}"></label>
    <label class="full">Anotações da partida<textarea name="notes" rows="4" placeholder="Ex.: preciso melhorar minha finalização; fui bem na criação de jogadas…">${esc(m.notes)}</textarea></label></div>
    <p class="err" id="ferr"></p><div class="act"><button type="button" data-x>Cancelar</button><button class="pri">Salvar jogo</button></div></form>`;
  const D = openD(), gk = () => { const on = $('#gk').value == '1'; $('#svl').hidden = !on; $('#sv').disabled = !on; };
  $('#gk').onchange = gk; gk();
  $('#fm').onsubmit = e => {
    e.preventDefault(); if (!L.length && !m.place) return $('#ferr').textContent = 'Cadastre um local antes (aba Adicionar).';
    const f = Object.fromEntries(new FormData(e.target));
    ['goals', 'assists'].forEach(k => f[k] = Math.floor(+f[k])); f.rating = Math.round(+f.rating * 10) / 10;
    if (f.rating < 0 || f.rating > 10) return $('#ferr').textContent = 'A nota precisa ficar entre 0 e 10.';
    f.gk = f.gk == '1'; f.notes = (f.notes || '').trim();
    if (f.gk && !/^\d+$/.test(f.saves)) return $('#ferr').textContent = 'As defesas precisam ser um número inteiro, zero ou maior.';
    f.saves = f.gk ? +f.saves : 0;
    const rec = { ...m, ...f };
    if (m.id) M = M.map(x => x.id == m.id ? rec : x); else { rec.id = Date.now(); rec.fav = false; M.push(rec); }
    if (ag) A = A.filter(g => g.id != ag);
    D.close(); if (save()) toast(m.id ? 'Jogo atualizado.' : 'Jogo salvo.'); render();
  };
}

function detail(id) {
  const m = M.find(x => x.id == id); if (!m) return;
  $('#dlg').innerHTML = `<div class="det"><div class="mh"><h2>${esc(m.place)}</h2><button data-x aria-label="Fechar">×</button></div>
    <p class="mut">${fd(m.date)}</p>
    <h3>Desempenho na partida</h3><div class="pills"><span>⚽ ${m.goals} gols</span><span>🎯 ${m.assists} assist.</span><span class="nota">Nota ${f1(m.rating)}</span></div>
    ${m.gk ? `<h3>Estatísticas de goleiro</h3><div class="pills"><span>🧤 Atuei como goleiro</span><span>🛡️ ${m.saves} ${m.saves == 1 ? 'defesa' : 'defesas'}</span></div>` : ''}
    ${m.notes ? `<h3>Anotações pessoais</h3><p class="notes">${esc(m.notes)}</p>` : ''}
    <div class="act"><button data-fav="${m.id}">${m.fav ? '★ Favorito' : '☆ Favoritar'}</button><button data-edit="${m.id}">Editar</button><button class="dng" data-del="${m.id}">Excluir</button></div></div>`;
  openD();
}

/* ===== Locais ===== */
const exists = (n, skip) => allPlaces().some(p => p != skip && p.toLowerCase() == n.toLowerCase());
function addPlace(v, end) {
  const n = name(v); if (!n) return;
  if (L.includes(n) || exists(n, n)) return toast('Esse local já existe.', 1);
  L.push(n); if (end.trim()) E[n] = end.trim().slice(0, 160); delete G[n];
  if (save()) toast('Campo adicionado. Marque o ponto no mapa.'); page = 'map'; render();
}
function renPlace(i) {
  const old = L[i], n = name(prompt('Novo nome do local (os jogos dele também mudam):', old));
  if (!n || n == old) return;
  if (exists(n, old)) return toast('Esse local já existe.', 1);
  L[i] = n; A.forEach(g => { if (g.place == old) g.place = n; }); if (G[old]) G[n] = G[old]; if (E[old]) E[n] = E[old]; M.forEach(m => { if (m.place == old) m.place = n; }); if (F.ft == old) F.ft = n;
  save(); render();
}
function rmPlace(i) {
  if (!confirm(`Remover “${L[i]}” da lista? Os jogos já registrados continuam salvos.`)) return;
  L.splice(i, 1); save(); render();
}

/* ===== Marcar jogo e .ics ===== */
function schedule() {
  if (!L.length) return toast('Cadastre um local antes.', 1);
  $('#dlg').innerHTML = `<form id="fm"><h2>Marcar jogo</h2><div class="fg"><label>Dia<input type="date" name="date" min="${today()}" value="${today()}" required></label><label>Horário<input type="time" name="time" required></label><label class="full">Local<select name="place">${opts(L)}</select></label></div><div class="act"><button type="button" data-x>Cancelar</button><button class="pri">Marcar jogo</button></div></form>`;
  const D = openD();
  $('#fm').onsubmit = e => {
    e.preventDefault(); A.push({ id: Date.now(), ...Object.fromEntries(new FormData(e.target)) });
    D.close(); if (save()) toast('Jogo marcado.'); page = 'home'; render();
  };
}
function download(text, type, file) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = file; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
/* Horário local (sem fuso) e alarme 1h antes */
function ics(id) {
  const g = A.find(x => x.id == id); if (!g) return;
  const txt = t => t.replace(/[\\;,]/g, '\\$&').replace(/[\r\n]+/g, ' ');
  const start = g.date.replace(/-/g, '') + 'T' + g.time.replace(':', '') + '00';
  const now = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  download(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Meu Futebol//PT-BR', 'BEGIN:VEVENT', `UID:${g.id}@meu-futebol`, `DTSTAMP:${now}`, `DTSTART:${start}`, 'DURATION:PT1H',
    `SUMMARY:${txt('Futebol: ' + g.place)}`, `LOCATION:${txt(E[g.place] || g.place)}`, ...(G[g.place] ? [`GEO:${G[g.place].join(';')}`] : []),
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Jogo em 1 hora', 'TRIGGER:-PT1H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n'), 'text/calendar', `jogo-${g.date}.ics`);
}

/* ===== Mapa (Leaflet + OpenStreetMap) ===== */
function drawMap() {
  if (!window.L_) { $('#map').textContent = 'O mapa precisa de internet para carregar.'; return; }
  map = L_.map('map').setView([-22.1256, -51.3889], 13);
  L_.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
  Object.entries(G).filter(([p]) => allPlaces().includes(p)).forEach(([p, pos]) => L_.circleMarker(pos, { radius: 9 }).addTo(map).bindTooltip(esc(p), { permanent: true }));
  map.on('click', e => { if (!marking) return; G[marking] = [e.latlng.lat, e.latlng.lng]; save(); render(); });
}

/* ===== Backup JSON ===== */
function exportar() {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'meu-futebol', v: 5, agenda: A, geo: G, end: E, places: L, matches: M })], { type: 'application/json' }));
  a.download = 'meu-futebol-backup-' + today() + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); toast('Backup exportado.');
}
async function importar(file) {
  try {
    const j = JSON.parse(await file.text()); if (!Array.isArray(j.matches)) throw 0;
    const ok = j.matches.map(norm).filter(Boolean), bad = j.matches.length - ok.length;
    if (!ok.length) return toast('O arquivo não tem nenhum jogo válido. Nada foi alterado.', 1);
    const ids = new Set(); ok.forEach(m => { while (ids.has(m.id)) m.id = ++seq; ids.add(m.id); });
    if (!confirm(`${ok.length} jogo(s) válido(s) e ${bad} ignorado(s). Substituir os ${M.length} jogo(s) atuais?`)) return;
    M = ok; if (j.agenda) A = normAg(j.agenda); if (j.geo) G = { ...PTS, ...normGeo(j.geo) }; if (j.end) E = { ...END, ...j.end }; if (Array.isArray(j.places)) L = [...new Set(j.places.map(name).filter(Boolean))];
    L = [...new Set([...L, ...M.map(m => m.place)])];
    if (save()) toast('Backup importado.'); render();
  } catch { toast('Arquivo de backup inválido.', 1); }
}

/* ===== Eventos ===== */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-go],[data-fav],[data-open],[data-edit],[data-del],[data-x],[data-cal],[data-day],[data-ren],[data-rm],[data-ics],[data-play],[data-unag],[data-mark],[data-see],[data-act]'); if (!t) return;
  const d = t.dataset, D = $('#dlg');
  if (d.go) { page = d.go; render(); }
  else if (d.fav) { const m = M.find(x => x.id == d.fav); if (!m) return; m.fav = !m.fav; save(); render(); if (D.open && $('.det')) detail(m.id); }
  else if (d.open) detail(d.open);
  else if (d.edit) form(M.find(x => x.id == d.edit));
  else if (d.del) {
    if (!confirm('Excluir este jogo? Essa ação não pode ser desfeita.')) return;
    M = M.filter(x => x.id != d.del); D.close(); if (save()) toast('Jogo excluído.'); render();
  }
  else if (d.act) ({ new: () => form(), sch: schedule, exp: exportar, imp: () => $('#imp').click() })[d.act]();
  else if (d.ics) ics(d.ics);
  else if (d.play) { const g = A.find(x => x.id == d.play); if (g) form({ date: g.date, place: g.place }, g.id); }
  else if (d.unag) { if (!confirm('Excluir este jogo marcado? Se já adicionou ao calendário, apague lá também.')) return; A = A.filter(g => g.id != d.unag); save(); render(); }
  else if (d.mark) { marking = d.mark; $('#mh').textContent = `Agora toque no mapa onde fica ${marking}.`; $('#map').scrollIntoView({ block: 'center' }); }
  else if (d.see) { map?.setView(G[d.see], 17); $('#map').scrollIntoView({ block: 'center' }); }
  else if (d.ren) renPlace(+d.ren);
  else if (d.rm) rmPlace(+d.rm);
  else if ('x' in d) D.close();
  else if (d.cal) { cal = new Date(cal.getFullYear(), cal.getMonth() + +d.cal, 1); render(); }
  else if (d.day) { Object.assign(F, { ft: '', ff: d.day, fu: d.day, fn: '', fg: false, fa: false, fv: false }); page = 'matches'; render(); }
});
$('#dlg').addEventListener('click', e => { if (e.target.id == 'dlg' && !$('#fm')) e.target.close(); });
$('#dlg').addEventListener('cancel', e => { if ($('#fm') && !confirm('Descartar o que você digitou?')) e.preventDefault(); });
$('#mon').onchange = e => { month = e.target.value; render(); };
$('#imp').onchange = e => { if (e.target.files[0]) importar(e.target.files[0]); e.target.value = ''; };

/* Tema: escuro por padrão */
document.documentElement.dataset.theme = read('mf_theme') || 'dark';
$('#thm').onclick = () => { const t = document.documentElement.dataset.theme == 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; store('mf_theme', t); };

window.addEventListener('storage', () => { M = load(); L = loadPlaces(); A = normAg(json('mf_agenda', [])); G = loadGeo(); E = loadEnd(); render(); });
render();
if (damaged) toast('Havia dados com problema. Guardei uma cópia do original.', 1);
