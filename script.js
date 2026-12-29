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
    rating: Math.min(10, Math.max(0, +m.rating || 0)), gk: !!m.gk, saves: m.gk ? int(m.saves) : 0, fav: !!m.fav, notes: typeof m.notes == 'string' ? m.notes : '',
    res: ['V', 'E', 'D'].includes(m.res) ? m.res : '', paid: m.paid === null || m.paid === '' || m.paid === undefined || !Number.isFinite(+m.paid) ? null : Math.max(0, +m.paid),
    body: Object.fromEntries(['d', 'e', 'c', 'p'].map(k => [k, int(m.body?.[k])])),
    net: (Array.isArray(m.net) ? m.net : []).filter(k => k && Number.isFinite(k.gx) && Number.isFinite(k.gy)).slice(0, int(m.goals)).map(k => ({ b: ['d', 'e', 'c', 'p'].includes(k.b) ? k.b : '', gx: k.gx, gy: k.gy })),
    kicks: (Array.isArray(m.kicks) ? m.kicks : []).filter(k => k && Number.isFinite(k.x) && Number.isFinite(k.y)).slice(0, int(m.goals)).map(k => ({ b: ['d', 'e', 'c', 'p'].includes(k.b) ? k.b : '', x: k.x, y: k.y })) };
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
/* cópia única dos dados como estavam antes da V3 */
if (read(KEY) && !read(KEY + '_antes_v3')) store(KEY + '_antes_v3', read(KEY));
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
<h3><button class="lnk" data-open="${m.id}">${esc(m.place)}</button></h3><div class="pills"><span>⚽ ${m.goals} gols</span><span>🎯 ${m.assists} assist.</span>${m.gk ? `<span>🧤 ${m.saves} defesas</span>` : ''}<span class="nota">${f1(m.rating)}</span>${m.res ? `<span class="res ${m.res}">${RES[m.res]}</span>` : ''}</div></article>`;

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
    const r = results(a);
    return hero(career()) + agenda() + kp([['Jogos', s.n], ['V · E · D', `${r.v}·${r.e}·${r.d}`], ['Gols', s.g], ['Assistências', s.s], ['Nota média', s.n ? f1(s.avg) : '–'], ['Aproveitamento', r.ap], ['Gasto no mês atual', money(spend().mon)]]) +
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
      <div class="card"><h2>Melhores jogos por nota</h2>${rank.length ? '<ol>' + rank.map((m, i) => `<li><button data-open="${m.id}"><b>${i + 1}</b><span>${esc(m.place)} · ${fd(m.date)}</span><em>${f1(m.rating)}</em></button></li>`).join('') + '</ol>' : empty}</div></div>` + extras(a) + byPlace(a);
  },
  calendar() {
    const y = cal.getFullYear(), mo = cal.getMonth(), first = new Date(y, mo, 1).getDay(), days = new Date(y, mo + 1, 0).getDate(), pre = `${y}-${String(mo + 1).padStart(2, '0')}-`, cnt = {};
    M.forEach(x => cnt[x.date] = (cnt[x.date] || 0) + 1);
    let h = `<div class="card"><div class="calh"><button data-cal="-1">‹</button><h2>${cal.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</h2><button data-cal="1">›</button></div><div class="cal">${[...'DSTQQSS'].map(d => `<small>${d}</small>`).join('')}${'<i></i>'.repeat(first)}`;
    for (let d = 1; d <= days; d++) { const k = pre + String(d).padStart(2, '0'); h += `<button class="day ${cnt[k] ? 'has' : ''}" ${cnt[k] ? `data-day="${k}" title="${cnt[k]} jogo(s)"` : 'disabled'}>${d}</button>`; }
    return h + '</div><p class="hint">Dias destacados têm jogos registrados. Toque em um deles para ver.</p></div>';
  }
};
const TT = { home: 'Início', matches: 'Jogos', stats: 'Estatísticas', calendar: 'Calendário', map: 'Locais', add: 'Adicionar', career: 'Minha carreira', ach: 'Conquistas', gmap: 'Mapa do Gol', money: 'Quanto você gasta', more: 'Mais' };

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
    <div class="full" id="gd" hidden><b>Com o que você fez os gols?</b><div class="fg">${Object.entries(PART).map(([k, v]) => `<label>${v}<input type="number" name="b_${k}" min="0" step="1" inputmode="numeric" placeholder="0" value="${m.body?.[k] || ''}"></label>`).join('')}</div><p class="hint" id="gs" role="status"></p>
    <div id="gf" hidden><label>Marcando agora o gol de<select id="kb"></select></label><p class="hint">Toque no lugar do gol onde a bola entrou. Toque num marcador para removê-lo.</p><div id="fp"></div></div></div>
    ${num('rating', 'Minha nota (0 a 10)', m.rating, 'max="10" step="0.1"')}
    <label>Atuei como goleiro?<select name="gk" id="gk"><option value="0">Não</option><option value="1" ${m.gk ? 'selected' : ''}>Sim</option></select></label>
    <label id="svl" hidden>Defesas realizadas<input type="number" name="saves" id="sv" min="0" step="1" inputmode="numeric" required value="${m.gk ? m.saves : 0}"></label>
    <label>Resultado<select name="res"><option value="">Não informado</option>${Object.entries(RES).map(([k, v]) => `<option value="${k}" ${m.res == k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label>Quanto paguei (R$)<input type="number" name="paid" min="0" step="0.01" inputmode="decimal" value="${m.paid ?? ''}"></label>
    <label class="full">Anotações da partida<textarea name="notes" rows="4" placeholder="Ex.: preciso melhorar minha finalização; fui bem na criação de jogadas…">${esc(m.notes)}</textarea></label></div>
    <p class="err" id="ferr"></p><div class="act"><button type="button" data-x>Cancelar</button><button class="pri">Salvar jogo</button></div></form>`;
  const D = openD(), gk = () => { const on = $('#gk').value == '1'; $('#svl').hidden = !on; $('#sv').disabled = !on; };
  $('#gk').onchange = gk; gk();
  const K = (m.net || []).map(k => ({ ...k }));
  const draw = () => {
    const fm = $('#fm'), g = int(fm.elements.goals.value), body = Object.keys(PART).map(k => [k, int(fm.elements['b_' + k].value)]), sb = body.reduce((t, x) => t + x[1], 0);
    const used = k => K.filter(x => x.b == k).length, ok = g > 0 && sb == g;
    $('#gd').hidden = !g;
    $('#gs').textContent = ok ? `${K.length} de ${g} marcados no gol.` : `${sb} de ${g} gols informados. ${sb > g ? 'Diminua algum valor.' : 'Complete para marcar no gol.'}`;
    $('#gf').hidden = !ok; if (!ok) return;
    body.forEach(([k, n]) => { while (used(k) > n) K.splice(K.map(x => x.b).lastIndexOf(k), 1); });
    while (K.length > g) K.pop();
    const left = body.filter(([k, n]) => n > used(k)), sel = $('#kb').value;
    $('#kb').innerHTML = left.map(([k, n]) => `<option value="${k}" ${k == sel ? 'selected' : ''}>${PART[k]} (falta ${n - used(k)})</option>`).join('') || '<option value="">Todos marcados</option>';
    $('#fp').innerHTML = pitch(K, 'fs');
    $('#fs').onclick = e => {
      e.stopPropagation(); const p = e.target.closest('[data-pin]');
      if (p) K.splice(+p.dataset.pin, 1);
      else {
        if (K.length >= g) return toast('Todos os gols já foram marcados.', 1);
        const q = new DOMPoint(e.clientX, e.clientY).matrixTransform($('#fs').getScreenCTM().inverse()), lim = (v, a, b) => +Math.min(b, Math.max(a, v)).toFixed(1);
        K.push({ b: $('#kb').value, gx: lim(q.x, 4, 96), gy: lim(q.y, 4, 38) });
      }
      draw();
    };
  };
  ['goals', ...Object.keys(PART).map(k => 'b_' + k)].forEach(n => $('#fm').elements[n].oninput = draw);
  draw();
  $('#fm').onsubmit = e => {
    e.preventDefault(); if (!L.length && !m.place) return $('#ferr').textContent = 'Cadastre um local antes (aba Adicionar).';
    const f = Object.fromEntries(new FormData(e.target));
    ['goals', 'assists'].forEach(k => f[k] = Math.floor(+f[k])); f.rating = Math.round(+f.rating * 10) / 10;
    if (f.rating < 0 || f.rating > 10) return $('#ferr').textContent = 'A nota precisa ficar entre 0 e 10.';
    f.gk = f.gk == '1'; f.notes = (f.notes || '').trim();
    if (f.gk && !/^\d+$/.test(f.saves)) return $('#ferr').textContent = 'As defesas precisam ser um número inteiro, zero ou maior.';
    f.saves = f.gk ? +f.saves : 0;
    f.body = {}; Object.keys(PART).forEach(k => f.body[k] = f.goals ? int(f['b_' + k]) : 0);
    if (!f.goals) K.length = 0;
    const sb = Object.values(f.body).reduce((t, v) => t + v, 0);
    if (!sb && f.goals && (!m.id || f.goals != m.goals)) return $('#ferr').textContent = 'Informe com o que você fez os gols.';
    if (sb && sb != f.goals) return $('#ferr').textContent = `A soma por parte do corpo (${sb}) precisa ser igual aos gols (${f.goals}).`;
    if (K.length > f.goals) return $('#ferr').textContent = 'Há mais marcadores do que gols.';
    if (sb && Object.keys(PART).some(k => K.filter(x => x.b == k).length > f.body[k])) return $('#ferr').textContent = 'Os tipos marcados no gol não batem com o detalhamento.';
    f.net = K;
    const before = career(), rec = norm({ ...m, ...f, id: m.id || Date.now(), fav: !!m.fav });
    if (m.id) M = M.map(x => x.id == m.id ? rec : x); else M.push(rec);
    if (ag) A = A.filter(g => g.id != ag);
    D.close(); if (save()) toast(m.id ? 'Jogo atualizado.' : 'Jogo salvo.'); render(); celebrate(before);
  };
}

function detail(id) {
  const m = M.find(x => x.id == id); if (!m) return;
  $('#dlg').innerHTML = `<div class="det"><div class="mh"><h2>${esc(m.place)}</h2><button data-x aria-label="Fechar">×</button></div>
    <p class="mut">${fd(m.date)}</p>
    <h3>Desempenho na partida</h3><div class="pills"><span>⚽ ${m.goals} gols</span><span>🎯 ${m.assists} assist.</span><span class="nota">Nota ${f1(m.rating)}</span></div>
    ${m.gk ? `<h3>Estatísticas de goleiro</h3><div class="pills"><span>🧤 Atuei como goleiro</span><span>🛡️ ${m.saves} ${m.saves == 1 ? 'defesa' : 'defesas'}</span></div>` : ''}
    <h3>Partida</h3><p>${RES[m.res] || 'Resultado não informado'}. ${m.paid == null ? 'Valor não informado' : 'Paguei ' + money(m.paid)}.</p>
    ${Object.values(m.body).some(Boolean) ? `<h3>Gols</h3><p>${Object.keys(PART).filter(k => m.body[k]).map(k => PART[k] + ': ' + m.body[k]).join(', ')}</p>` : ''}${m.net.length ? pitch(m.net, 'dp') : ''}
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
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'meu-futebol', v: 6, agenda: A, geo: G, end: E, places: L, matches: M })], { type: 'application/json' }));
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

/* ===== V3: resultado, XP, conquistas, finanças e Mapa do Gol ===== */
const RES = { V: 'Vitória', E: 'Empate', D: 'Derrota' }, PART = { d: 'Perna direita', e: 'Perna esquerda', c: 'Cabeça', p: 'Peito' };
const LV = [['Várzea', 0], ['Amador', 300], ['Promessa', 900], ['Destaque', 2000], ['Craque', 4000], ['Fenômeno', 7000], ['Lenda', 12000]];
const XP = m => 50 + 20 * m.goals + 15 * m.assists;
const money = n => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const ACH = [['j', '👟', 'jogo', [1, 10, 25, 50, 100]], ['g', '⚽', 'gol', [1, 5, 10, 25, 50, 100]], ['a', '🎯', 'assistência', [1, 10, 25, 50]]]
  .flatMap(([k, i, n, ts]) => ts.map(t => ({ k, i, t, n: t == 1 ? 'Primeiro registro: ' + n : `${t} ${n == 'gol' ? 'gols' : n + 's'}`, d: `Alcance ${t} em ${n}.`, r: t >= 100 ? 3 : t >= 50 ? 2 : t >= 10 ? 1 : 0 })))
  .concat([{ k: 'hat', i: '🎩', t: 3, n: 'Primeiro hat-trick', d: '3 gols na mesma partida.', r: 2 }, { k: 'v', i: '🏆', t: 1, n: 'Primeira vitória', d: 'Vença uma partida.', r: 0 },
    { k: 'vs', i: '🔥', t: 5, n: '5 vitórias seguidas', d: 'Cinco vitórias consecutivas.', r: 3 }, { k: 'gs', i: '⚡', t: 5, n: 'Artilheiro em série', d: 'Marque em 5 jogos seguidos.', r: 2 }]);
const RAR = ['Comum', 'Raro', 'Épico', 'Lendário'];
/* Tudo é recalculado dos jogos, em ordem de data: editar ou excluir nunca duplica nada */
function career() {
  const s = { j: 0, g: 0, a: 0, v: 0, hat: 0, vs: 0, gs: 0 }, got = {}, ev = [], lvd = [];
  let xp = 0, lv = 0, cv = 0, cg = 0, bg = null, br = null;
  [...M].sort(asc).forEach(m => {
    s.j++; s.g += m.goals; s.a += m.assists; if (m.res == 'V') s.v++;
    cv = m.res == 'V' ? cv + 1 : 0; cg = m.goals ? cg + 1 : 0;
    s.vs = Math.max(s.vs, cv); s.gs = Math.max(s.gs, cg); s.hat = Math.max(s.hat, m.goals);
    if (m.goals && (!bg || m.goals > bg.goals)) { if (bg) ev.push([m.date, '📈', 'Novo recorde de gols', `${m.goals} gols em um jogo`]); bg = m; }
    if (!br || m.rating > br.rating) { if (br) ev.push([m.date, '⭐', 'Nova melhor avaliação', 'Nota ' + f1(m.rating)]); br = m; }
    ACH.forEach((x, i) => { if (!got[i] && s[x.k] >= x.t) { got[i] = m.date; ev.push([m.date, x.i, x.n, x.d]); } });
    xp += XP(m);
    while (lv < 6 && xp >= LV[lv + 1][1]) { lv++; lvd[lv] = m.date; ev.push([m.date, '⬆️', 'Subiu para ' + LV[lv][0], `${xp} XP acumulados`]); }
  });
  return { s, got, ev, lvd, xp, lv, bg, br };
}
const bar = (v, t) => `<div class="pb"><i style="width:${Math.min(100, t ? v / t * 100 : 0)}%"></i></div>`;
function hero(c) {
  const nx = LV[c.lv + 1], b = LV[c.lv][1];
  return `<div class="card hero"><small>Nível ${c.lv + 1} de 7</small><h2>${LV[c.lv][0]}</h2><b>${c.xp} XP</b>${nx ? bar(c.xp - b, nx[1] - b) + `<small>Faltam ${nx[1] - c.xp} XP para ${nx[0]}</small>` : bar(1, 1) + '<small>Nível máximo</small>'}</div>`;
}
function results(a) {
  const r = a.filter(m => m.res).sort(asc), n = k => r.filter(m => m.res == k).length;
  let c = 0, best = 0, cur = 0, last = '';
  r.forEach(m => { c = m.res == 'V' ? c + 1 : 0; best = Math.max(best, c); cur = m.res == last ? cur + 1 : 1; last = m.res; });
  return { v: n('V'), e: n('E'), d: n('D'), ap: r.length ? Math.round((3 * n('V') + n('E')) / (3 * r.length) * 100) + '%' : '–', best, seq: last ? `${cur} ${RES[last].toLowerCase()}${cur > 1 ? 's' : ''}` : '–', h: r.slice(-30) };
}
function extras(a) {
  const r = results(a), t = Object.keys(PART).map(k => [k, a.reduce((x, m) => x + m.body[k], 0)]), tot = t.reduce((x, p) => x + p[1], 0), top = [...t].sort((x, y) => y[1] - x[1])[0];
  return `<div class="cols"><div class="card"><h2>Resultados</h2>${kp([['Vitórias', r.v], ['Empates', r.e], ['Derrotas', r.d], ['Aproveitamento', r.ap]])}<p class="hint">Sequência atual: ${r.seq}. Maior sequência de vitórias: ${r.best}.</p><div class="dots">${r.h.map(m => `<button class="res ${m.res}" data-open="${m.id}" title="${fd(m.date)}: ${RES[m.res]}">${m.res}</button>`).join('')}</div></div>
  <div class="card"><h2>Como fiz os gols</h2>${tot ? `<p class="hint">Mais usada: ${PART[top[0]]}</p>` + t.map(([k, v]) => `<p>${PART[k]}: ${v} (${Math.round(v / tot * 100)}%)</p>${bar(v, tot)}`).join('') : '<p class="empty">Detalhe os gols ao registrar ou editar um jogo.</p>'}</div></div>`;
}
function where(k) {
  const lado = k.gx < 33 ? 'esquerdo' : k.gx > 67 ? 'direito' : 'meio', alt = k.gy < 14 ? 'no alto' : k.gy > 28 ? 'rasteiro' : 'a meia altura';
  return `Bola ${alt}, ${lado == 'meio' ? 'no meio do gol' : 'no lado ' + lado}`;
}
const NET = Array.from({ length: 19 }, (_, i) => `M${11 + (i + 1) * 3.9} 9V36`).join('') + Array.from({ length: 6 }, (_, i) => `M11 ${9 + (i + 1) * 3.86}H89`).join('') +
  Array.from({ length: 9 }, (_, i) => { const t = (i + 1) / 10; return `M${100 * t} 0L${11 + 78 * t} 9M0 ${42 * t}L11 ${9 + 27 * t}M100 ${42 * t}L89 ${9 + 27 * t}`; }).join('');
const pitch = (pins, id) => `<svg id="${id}" class="pitch goal" viewBox="-9 -9 118 62" role="img" aria-label="Gol visto de frente"><rect x="-9" y="-9" width="118" height="62" class="turf"/><ellipse cx="50" cy="42" rx="56" ry="7" fill="#0003"/><path class="net" d="${NET}"/><path class="back" d="M11 9H89V36H11ZM0 0L11 9M100 0L89 9M0 42L11 36M100 42L89 36"/><path class="post" d="M0 42V0H100V42"/>${pins.map((k, i) => `<g class="pin ${k.b}" data-pin="${i}" transform="translate(${k.gx} ${k.gy})"><circle r="4"/><text y="1.6">${(k.b || '•').toUpperCase()}</text></g>`).join('')}</svg>`;
const allKicks = () => [...M].sort(asc).flatMap(m => m.net.map(k => ({ ...k, m })));
P.gmap = () => { const k = allKicks(); return `<div class="card">${pitch(k, 'gm')}<p class="hint">Gol visto de frente. D direita, E esquerda, C cabeça, P peito.</p><p class="notes" id="pinfo">${k.length ? 'Toque em um marcador para ver o gol.' : 'Nenhum gol marcado. Edite um jogo e toque no desenho do gol.'}</p></div>`; };
P.career = () => {
  const c = career(), ic = { bg: c.bg, br: c.br };
  return hero(c) + `<div class="card gap"><h2>Evolução</h2><p class="hint">Jogo: 50 XP. Gol: 20 XP. Assistência: 15 XP.</p>${LV.map(([n, x], i) => `<div class="row ${i > c.lv ? 'off' : ''}"><span>${n}<small>${x} XP</small></span><small>${i == 0 ? (M.length ? 'Início' : '') : c.lvd[i] ? fd(c.lvd[i]) : 'Bloqueado'}</small></div>`).join('')}</div>
  <div class="card gap"><h2>Minha trajetória</h2>${c.ev.length ? '<div class="tl">' + [...c.ev].reverse().map(([d, i, t, x]) => `<div><i>${i}</i><small>${fd(d)}</small><b>${t}</b><p>${x}</p></div>`).join('') + '</div>' : empty}</div>`;
};
P.ach = () => {
  const c = career(), rec = (l, v, m) => `<div class="row"><span>${l}<small>${m ? fd(m.date) + ', ' + esc(m.place) : ''}</small></span><b>${v}</b></div>`;
  return `<div class="card"><h2>Recordes</h2>${rec('Melhor avaliação', c.br ? f1(c.br.rating) : '–', c.br)}${rec('Mais gols em um jogo', c.bg ? c.bg.goals : 0, c.bg)}${rec('Maior sequência marcando', c.s.gs)}${rec('Maior sequência de vitórias', c.s.vs)}</div>
  <div class="list gap">${ACH.map((x, i) => `<div class="card ach r${x.r} ${c.got[i] ? '' : 'off'}"><i>${x.i}</i><h3>${x.n}</h3><small>${RAR[x.r]}</small><p>${x.d}</p>${c.got[i] ? `<b>Desbloqueada em ${fd(c.got[i])}</b>` : bar(c.s[x.k], x.t) + `<small>Bloqueada: ${Math.min(c.s[x.k], x.t)} de ${x.t}</small>`}</div>`).join('')}</div>`;
};
function spend() {
  const a = M.filter(m => m.paid != null).sort(asc), by = {};
  a.forEach(m => { const k = m.date.slice(0, 7); by[k] = (by[k] || 0) + m.paid; });
  const tot = a.reduce((t, m) => t + m.paid, 0), inY = a.filter(m => m.date.startsWith(today().slice(0, 4))).reduce((t, m) => t + m.paid, 0);
  return { a, by, tot, inY, mon: by[today().slice(0, 7)] || 0 };
}
const mlb = k => k.slice(5) + '/' + k.slice(2, 4);
P.money = () => {
  const f = spend(), ks = Object.keys(f.by).sort(), top = [...ks].sort((x, y) => f.by[y] - f.by[x])[0];
  return kp([['Neste mês', money(f.mon)], ['Neste ano', money(f.inY)], ['Total', money(f.tot)], ['Média por jogo pago', f.a.length ? money(f.tot / f.a.length) : '–'], ['Mês de maior gasto', top ? mlb(top) : '–']]) +
    `<div class="cols"><div class="card"><h2>Gastos por mês</h2>${chart(ks.slice(-12).map(mlb), [{ d: ks.slice(-12).map(k => f.by[k]), c: 'a' }], 'bar')}${ks.slice().reverse().map(k => `<div class="row"><span>${mlb(k)}</span><b>${money(f.by[k])}</b></div>`).join('')}</div>
    <div class="card"><h2>Histórico</h2>${M.length ? [...M].sort((x, y) => asc(y, x)).map(m => `<div class="row"><span>${esc(m.place)}<small>${fd(m.date)}</small></span><b>${m.paid == null ? 'Sem valor' : money(m.paid)}</b><button data-edit="${m.id}">Editar</button></div>`).join('') : empty}</div></div>`;
};
P.more = () => `<div class="acts">${['stats', 'ach', 'gmap', 'money', 'calendar', 'map'].map(k => `<button class="act-big" data-go="${k}"><b>${TT[k]}</b></button>`).join('')}</div>`;
function celebrate(b) {
  const c = career(), n = ACH.filter((x, i) => c.got[i] && !b.got[i]);
  if (c.lv <= b.lv && !n.length) return;
  $('#dlg').innerHTML = `<div class="det party"><i>${c.lv > b.lv ? '⬆️' : '🏅'}</i><h2>${c.lv > b.lv ? 'Novo nível: ' + LV[c.lv][0] : 'Conquista desbloqueada'}</h2>${n.map(x => `<p>${x.i} ${x.n}</p>`).join('')}<button class="pri" data-x>Continuar</button></div>`;
  openD();
}

/* ===== Eventos ===== */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-go],[data-fav],[data-open],[data-edit],[data-del],[data-x],[data-cal],[data-day],[data-ren],[data-rm],[data-ics],[data-play],[data-unag],[data-mark],[data-see],[data-act],[data-pin]'); if (!t) return;
  const d = t.dataset, D = $('#dlg');
  if (d.pin) { if (t.closest('#gm')) { const k = allKicks()[d.pin]; $('#pinfo').textContent = `${fd(k.m.date)}, ${k.m.place}. ${PART[k.b] || 'Tipo não informado'}. ${where(k)}.`; } }
  else if (d.go) { page = d.go; render(); }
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
