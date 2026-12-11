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
const empty = '<p class="empty">Nenhum jogo ainda. Toque em “Registrar jogo” para começar.</p>';

/* ===== Estado e LocalStorage ===== */
/* Jogos antigos não têm os campos novos: norm() completa com valores padrão */
const norm = m => ({ ...m, gk: !!m.gk, saves: m.gk ? Math.max(0, Math.floor(+m.saves) || 0) : 0, notes: typeof m.notes == 'string' ? m.notes : '' });
let M = load(), page = 'home', month = '', cal = new Date();
function load() { try { const a = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(a) ? a.map(norm) : []; } catch { return []; } }
const save = () => localStorage.setItem(KEY, JSON.stringify(M));
const cur = () => M.filter(m => !month || m.date.startsWith(month)).sort(asc);
function toast(t, err) {
  const e = $('#toast'); e.textContent = t; e.className = err ? 'err show' : 'show';
  clearTimeout(toast.t); toast.t = setTimeout(() => e.className = '', 2800);
}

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

/* ===== Componentes ===== */
const kp = a => `<div class="grid6">${a.map(([l, v]) => `<div class="card kpi"><b>${v}</b><span>${l}</span></div>`).join('')}</div>`;
const card = m => `<article class="match" data-open="${m.id}"><div class="mh"><span>${fd(m.date)}</span><button class="fav ${m.fav ? 'on' : ''}" data-fav="${m.id}" aria-label="Favoritar jogo">★</button></div>
<h3>${m.place}</h3><div class="pills"><span>⚽ ${m.goals} gols</span><span>🎯 ${m.assists} assist.</span>${m.gk ? `<span>🧤 ${m.saves} defesas</span>` : ''}<span class="nota">${f1(m.rating)}</span></div></article>`;

/* ===== Páginas ===== */
const P = {
  home() {
    const a = cur(), s = stats(a), L = lbl(a);
    return kp([['Jogos', s.n], ['Gols', s.g], ['Assistências', s.s], ['Nota média', s.n ? f1(s.avg) : '–'], ['Gols por jogo', s.n ? f1(s.gpm) : '–'], ['Maior nota', s.top ? f1(s.top.rating) : '–']]) +
      `<div class="cols"><div class="card"><h2>Desempenho (nota por jogo)</h2>${chart(L, [{ d: a.map(m => m.rating), c: 'a', n: 'Nota' }], 'line', 10)}</div>
      <div class="card"><h2>Gols e assistências</h2>${chart(L, [{ d: a.map(m => m.goals), c: 'a', n: 'Gols' }, { d: a.map(m => m.assists), c: 'b', n: 'Assistências' }], 'bar')}</div></div>
      <div class="cols"><div class="card"><h2>Últimos 5 jogos</h2>${a.length ? [...a].reverse().slice(0, 5).map(card).join('') : empty}</div>
      <div class="card"><h2>Melhor jogo</h2>${s.top ? card(s.top) : empty}</div></div>`;
  },
  matches() {
    return `<div class="card filt"><select id="ft"><option value="">Todos os locais</option>${PLACES.map(t => `<option>${t}</option>`).join('')}</select>
      <label>De <input type="date" id="ff"></label><label>Até <input type="date" id="fu"></label>
      <label>Nota mín. <input type="number" id="fn" min="0" max="10" step=".5" style="width:70px"></label>
      <label><input type="checkbox" id="fg"> Com gols</label><label><input type="checkbox" id="fa"> Com assistências</label><label><input type="checkbox" id="fv"> Favoritos</label></div><div id="list" class="list"></div>`;
  },
  stats() {
    const a = cur(), s = stats(a), L = lbl(a); let rs = 0;
    const run = a.map((m, i) => +((rs += m.rating) / (i + 1)).toFixed(2)), by = {};
    a.forEach(m => { const k = m.date.slice(0, 7); by[k] = (by[k] || 0) + 1; });
    const ms = Object.keys(by).sort(), rank = [...a].sort((x, y) => y.rating - x.rating).slice(0, 10);
    return kp([['Gols por jogo', s.n ? f1(s.gpm) : '–'], ['Assistências por jogo', s.n ? f1(s.apm) : '–'], ['Nota média', s.n ? f1(s.avg) : '–'], ['Melhor sequência com gols', s.st], ['Jogos favoritos', a.filter(m => m.fav).length], ['Total de defesas', s.sv], ['Partidas como goleiro', s.gkn]]) +
      `<div class="cols"><div class="card"><h2>Evolução da média de notas</h2>${chart(L, [{ d: run, c: 'a', n: 'Média' }], 'line', 10)}</div>
      <div class="card"><h2>Evolução de gols e assistências</h2>${chart(L, [{ d: a.map(m => m.goals), c: 'a', n: 'Gols' }, { d: a.map(m => m.assists), c: 'b', n: 'Assistências' }], 'line')}</div></div>
      <div class="cols"><div class="card"><h2>Jogos por mês</h2>${chart(ms.map(k => k.slice(5) + '/' + k.slice(2, 4)), [{ d: ms.map(k => by[k]), c: 'a', n: 'Jogos' }], 'bar')}</div>
      <div class="card"><h2>Melhores jogos por nota</h2>${rank.length ? '<ol>' + rank.map((m, i) => `<li data-open="${m.id}"><b>${i + 1}</b><span>${m.place} · ${fd(m.date)}</span><em>${f1(m.rating)}</em></li>`).join('') + '</ol>' : empty}</div></div>`;
  },
  calendar() {
    const y = cal.getFullYear(), mo = cal.getMonth(), first = new Date(y, mo, 1).getDay(), days = new Date(y, mo + 1, 0).getDate(), pre = `${y}-${String(mo + 1).padStart(2, '0')}-`, cnt = {};
    M.forEach(x => cnt[x.date] = (cnt[x.date] || 0) + 1);
    let h = `<div class="card"><div class="calh"><button data-cal="-1">‹</button><h2>${cal.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</h2><button data-cal="1">›</button></div><div class="cal">${[...'DSTQQSS'].map(d => `<small>${d}</small>`).join('')}${'<i></i>'.repeat(first)}`;
    for (let d = 1; d <= days; d++) { const k = pre + String(d).padStart(2, '0'); h += `<button class="day ${cnt[k] ? 'has' : ''}" ${cnt[k] ? `data-day="${k}" title="${cnt[k]} jogo(s)"` : 'disabled'}>${d}</button>`; }
    return h + '</div><p class="hint">Dias em azul têm jogos registrados. Toque em um deles para ver.</p></div>';
  }
};
const TT = { home: 'Início', matches: 'Jogos', stats: 'Estatísticas', calendar: 'Calendário' };

function render() {
  $('#ttl').textContent = TT[page];
  $$('[data-go]').forEach(b => b.classList.toggle('on', b.dataset.go == page));
  $('#mon').hidden = $('#clr').hidden = !['home', 'stats'].includes(page);
  const v = $('#view'); v.className = ''; void v.offsetWidth; v.className = 'fade'; v.innerHTML = P[page]();
  if (page == 'matches') { $$('.filt input,.filt select').forEach(i => i.oninput = list); list(); }
}

/* Histórico: filtros */
function list() {
  const v = i => $('#' + i).value, c = i => $('#' + i).checked;
  const a = M.filter(m => (!v('ft') || m.place == v('ft')) && (!v('ff') || m.date >= v('ff')) && (!v('fu') || m.date <= v('fu')) &&
    (v('fn') === '' || m.rating >= +v('fn')) && (!c('fg') || m.goals > 0) && (!c('fa') || m.assists > 0) && (!c('fv') || m.fav)).sort((x, y) => asc(y, x));
  $('#list').innerHTML = a.length ? a.map(card).join('') : (M.length ? '<p class="empty">Nenhum jogo com esses filtros.</p>' : empty);
}

/* ===== Modal: registrar/editar e detalhes ===== */
const openD = () => { const D = $('#dlg'); if (D.open) D.close(); D.showModal(); return D; };

function form(m) {
  m = m || {};
  const num = (n, l, v, x = '') => `<label>${l}<input type="number" name="${n}" min="0" ${x} required value="${v ?? ''}"></label>`;
  $('#dlg').innerHTML = `<form id="fm"><h2>${m.id ? 'Editar jogo' : 'Registrar jogo'}</h2><div class="fg">
    <label>Quando foi<input type="date" name="date" required value="${m.date || today()}"></label>
    <label>Qual futebol<select name="place">${PLACES.map(t => `<option ${m.place == t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    ${num('goals', 'Gols que marquei', m.goals ?? 0)}${num('assists', 'Assistências que dei', m.assists ?? 0)}
    ${num('rating', 'Minha nota (0 a 10)', m.rating, 'max="10" step="0.1"')}
    <label>Atuei como goleiro?<select name="gk" id="gk"><option value="0">Não</option><option value="1" ${m.gk ? 'selected' : ''}>Sim</option></select></label>
    <label id="svl" hidden>Defesas realizadas<input type="number" name="saves" id="sv" min="0" step="1" inputmode="numeric" required value="${m.gk ? m.saves : 0}"></label>
    <label class="full">Anotações da partida<textarea name="notes" rows="4" placeholder="Ex.: preciso melhorar minha finalização; fui bem na criação de jogadas…">${esc(m.notes)}</textarea></label></div>
    <p class="err" id="ferr"></p><div class="act"><button type="button" data-x>Cancelar</button><button class="pri">Salvar jogo</button></div></form>`;
  const D = openD(), gk = () => { const on = $('#gk').value == '1'; $('#svl').hidden = !on; $('#sv').disabled = !on; };
  $('#gk').onchange = gk; gk();
  $('#fm').onsubmit = e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    ['goals', 'assists'].forEach(k => f[k] = Math.floor(+f[k])); f.rating = Math.round(+f.rating * 10) / 10;
    if (f.rating < 0 || f.rating > 10) return $('#ferr').textContent = 'A nota precisa ficar entre 0 e 10.';
    f.gk = f.gk == '1'; f.notes = (f.notes || '').trim();
    if (f.gk && !/^\d+$/.test(f.saves)) return $('#ferr').textContent = 'As defesas precisam ser um número inteiro, zero ou maior.';
    f.saves = f.gk ? +f.saves : 0;
    const rec = { ...m, ...f };
    if (m.id) M = M.map(x => x.id == m.id ? rec : x); else { rec.id = Date.now(); rec.fav = false; M.push(rec); }
    save(); D.close(); toast(m.id ? 'Jogo atualizado.' : 'Jogo salvo.'); render();
  };
}

function detail(id) {
  const m = M.find(x => x.id == id); if (!m) return;
  $('#dlg').innerHTML = `<div class="det"><div class="mh"><h2>${m.place}</h2><button data-x aria-label="Fechar">×</button></div>
    <p class="mut">${fd(m.date)}</p>
    <h3>Desempenho na partida</h3><div class="pills"><span>⚽ ${m.goals} gols</span><span>🎯 ${m.assists} assist.</span><span class="nota">Nota ${f1(m.rating)}</span></div>
    ${m.gk ? `<h3>Estatísticas de goleiro</h3><div class="pills"><span>🧤 Atuei como goleiro</span><span>🛡️ ${m.saves} ${m.saves == 1 ? 'defesa' : 'defesas'}</span></div>` : ''}
    ${m.notes ? `<h3>Anotações pessoais</h3><p class="notes">${esc(m.notes)}</p>` : ''}
    <div class="act"><button data-fav="${m.id}">${m.fav ? '★ Favorito' : '☆ Favoritar'}</button><button data-edit="${m.id}">Editar</button><button class="dng" data-del="${m.id}">Excluir</button></div></div>`;
  openD();
}

/* ===== Backup JSON ===== */
function exportar() {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'meu-futebol', v: 3, matches: M })], { type: 'application/json' }));
  a.download = 'meu-futebol-backup-' + today() + '.json'; a.click(); toast('Backup exportado.');
}
async function importar(file) {
  try {
    const j = JSON.parse(await file.text()); if (!Array.isArray(j.matches)) throw 0;
    const ok = j.matches.filter(m => m && m.date && PLACES.includes(m.place)).map(m => norm({ fav: false, goals: 0, assists: 0, rating: 0, id: Date.now() + Math.random(), ...m }));
    if (!confirm('Importar substitui todos os dados atuais. Continuar?')) return;
    M = ok; save(); toast('Backup importado.'); render();
  } catch { toast('Arquivo de backup inválido.', 1); }
}

/* ===== Eventos ===== */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-go],[data-fav],[data-open],[data-edit],[data-del],[data-x],[data-cal],[data-day]'); if (!t) return;
  const d = t.dataset, D = $('#dlg');
  if (d.go) { page = d.go; render(); }
  else if (d.fav) { const m = M.find(x => x.id == d.fav); m.fav = !m.fav; save(); render(); if (D.open && $('.det')) detail(m.id); }
  else if (d.open) detail(d.open);
  else if (d.edit) form(M.find(x => x.id == d.edit));
  else if (d.del) {
    if (!confirm('Excluir este jogo? Essa ação não pode ser desfeita.')) return;
    M = M.filter(x => x.id != d.del); save(); D.close(); toast('Jogo excluído.'); render();
  }
  else if ('x' in d) D.close();
  else if (d.cal) { cal = new Date(cal.getFullYear(), cal.getMonth() + +d.cal, 1); render(); }
  else if (d.day) { page = 'matches'; render(); $('#ff').value = $('#fu').value = d.day; list(); }
});
$('#dlg').addEventListener('click', e => { if (e.target.id == 'dlg') e.target.close(); });
$('#new').onclick = () => form();
$('#mon').onchange = e => { month = e.target.value; render(); };
$('#clr').onclick = () => { month = ''; $('#mon').value = ''; render(); };
$('#exp').onclick = exportar;
$('#impb').onclick = () => $('#imp').click();
$('#imp').onchange = e => { if (e.target.files[0]) importar(e.target.files[0]); e.target.value = ''; };

/* Tema: escuro por padrão */
document.documentElement.dataset.theme = localStorage.getItem('mf_theme') || 'dark';
$('#thm').onclick = () => { const t = document.documentElement.dataset.theme == 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; localStorage.setItem('mf_theme', t); };

render();
