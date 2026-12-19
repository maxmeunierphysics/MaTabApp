'use strict';
{
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const M = Music, PRE = 'matabapp:';

  /* ---------- storage: one entry per song, on this device only ---------- */
  const mem = {};
  const get = k => { try { const v = localStorage.getItem(PRE + k); return v === null ? mem[k] : v; } catch { return mem[k]; } };
  const put = (k, v) => { mem[k] = v; try { localStorage.setItem(PRE + k, v); return true; } catch { toast('Could not save: storage is full or blocked'); return false; } };
  const drop = k => { delete mem[k]; try { localStorage.removeItem(PRE + k); } catch {} };
  const json = (s, d) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  const cfg = Object.assign({ inst: 'guitar', fs: 18, left: false, latin: false, metro: false, countin: true, charts: true, sort: 'title', filter: 'all', voic: {} }, json(get('settings'), {}));
  const saveCfg = () => put('settings', JSON.stringify(cfg));

  const songs = new Map();
  function load(id, rec) {
    const p = M.parse(rec.text);
    songs.set(id, { id, text: rec.text, fav: !!rec.fav, view: rec.view || {}, p, title: p.meta.title || 'Untitled', artist: p.meta.artist || '' });
    return songs.get(id);
  }
  const save = s => put('song:' + s.id, JSON.stringify({ text: s.text, fav: s.fav, view: s.view }));
  const setText = (s, text) => { const v = load(s.id, { ...s, text }); save(v); return v; };

  const SAMPLES = [
`{title: Amazing Grace}
{artist: John Newton (traditional)}
{key: G}
{tempo: 84}
{time: 3/4}

{comment: Intro}
[G] [C] [G] [D7]

{comment: Verse 1}
A[G]mazing [G7]grace, how [C]sweet the [G]sound
That [G]saved a [Em]wretch like [D]me[D7]
I [G]once was [G7]lost, but [C]now am [G]found
Was [Em]blind, but [D7]now I [G:6]see

{comment: Verse 2}
'Twas [G]grace that [G7]taught my [C]heart to [G]fear
And [G]grace my [Em]fears re[D]lieved[D7]
How [G]precious [G7]did that [C]grace ap[G]pear
The [Em]hour I [D7]first be[G:6]lieved
`,
`{title: Auld Lang Syne}
{artist: Robert Burns (traditional)}
{key: G}
{tempo: 96}
{time: 4/4}

{comment: Verse}
Should [G]auld acquaintance [D]be forgot
And [G]never brought to [C]mind?
Should [G]auld acquaintance [D]be forgot
And [C:2]days of [D:2]auld lang [G]syne?

{comment: Chorus}
For [G]auld lang [D]syne, my dear
For [G]auld lang [C]syne
We'll [G]tak a cup o' [D]kindness yet
For [C:2]days of [D:2]auld lang [G]syne
`,
`{title: Scarborough Fair}
{artist: Traditional English}
{key: Am}
{tempo: 110}
{time: 3/4}

{comment: Picking pattern}
{start_of_tab}
e|---------0---|---------0---|
B|-----1-------|-----0-------|
G|---2-----2---|---0-----0---|
D|-------------|-------------|
A|-0-----------|-------------|
E|-------------|-3-----------|
{end_of_tab}

{comment: Verse 1}
[Am:6]Are you going to [G]Scarborough [Am:6]Fair?
[C]Parsley, [Am]sage, rose[C]mary [D]and [Am:6]thyme
Re[Am]member [C:6]me to one who lives [G:6]there
[Am]She once [G:6]was a true love of [Am:6]mine
`];
  for (let i = 0, ks = []; ; i++) {
    let n = 0; try { n = localStorage.length; } catch {}
    if (i < n) { ks.push(localStorage.key(i)); continue; }
    for (const k of ks) if (k.startsWith(PRE + 'song:')) { const r = json(localStorage.getItem(k), null); if (r && typeof r.text === 'string') load(k.slice((PRE + 'song:').length), r); }
    break;
  }
  if (!songs.size && !get('seeded')) SAMPLES.forEach((t, i) => save(load('sample-' + (i + 1), { text: t, fav: i === 0 })));
  put('seeded', '1');

  /* ---------- small helpers ---------- */
  let toastT;
  function toast(t) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2600); }
  const press = (box, v) => $(box).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
  const seg = (box, fn) => $(box).addEventListener('click', e => { const b = e.target.closest('button'); if (b) fn(b.dataset.v); });
  let dlgDo = {};
  function dialog(html, acts = {}) { $('dlgF').innerHTML = html; dlgDo = acts; if (!$('dlg').open) $('dlg').showModal(); $('dlg').scrollTop = 0; }
  const closeDlg = () => $('dlg').open && $('dlg').close();
  $('dlgF').addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b) return; e.preventDefault(); if (b.dataset.do === 'close') closeDlg(); else dlgDo[b.dataset.do]?.(b); });
  $('dlgF').addEventListener('submit', e => { e.preventDefault(); dlgDo.submit?.(); });
  $('dlg').addEventListener('click', e => { if (e.target === $('dlg') && !$('dlgF').querySelector('textarea')) closeDlg(); });
  const acts = (...h) => `<div class="acts">${h.join('')}</div>`;
  const btn = (d, t, c = '') => `<button type="button" data-do="${d}" class="${c}">${t}</button>`;

  /* ---------- library ---------- */
  const col = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true, ignorePunctuation: true });
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function drawList() {
    press('filter', cfg.filter); press('sort', cfg.sort);
    const q = plain($('search').value.trim());
    const all = [...songs.values()].filter(s => (cfg.filter === 'all' || s.fav) && (!q || plain(s.title + ' ' + s.artist + ' ' + s.text.replace(/\[[^\]]*\]/g, '')).includes(q)));
    const by = cfg.sort, other = by === 'title' ? 'artist' : 'title';
    all.sort((a, b) => col.compare(a[by] || '\uffff', b[by] || '\uffff') || col.compare(a[other], b[other]));
    let last = null;
    $('list').innerHTML = all.map(s => {
      const g = by === 'artist' ? s.artist || 'Unknown artist' : (plain(s.title)[0] || '#').toUpperCase().replace(/[^A-Z]/, '#');
      const h = g !== last ? `<h3>${esc(g)}</h3>` : ''; last = g;
      return h + `<div class="item"><button class="go" data-id="${esc(s.id)}"><span><b>${esc(s.title)}</b><small>${esc(s.artist || 'Unknown artist')}</small></span><small>${esc(show(M.keyOf(s.p) || ''))} · ${M.tempoOf(s.p.meta)} bpm</small></button><button class="star" data-fav="${esc(s.id)}" aria-pressed="${s.fav}" aria-label="Favourite: ${esc(s.title)}">★</button></div>`;
    }).join('') || `<div class="empty"><p>${q ? 'No song matches this search.' : cfg.filter === 'fav' ? 'No favourites yet. Tap the star next to a song to keep it here.' : 'Your songbook is empty. Paste a chord sheet to add your first song.'}</p>${q || cfg.filter === 'fav' ? '' : '<button class="main" data-add="1">Add song</button>'}</div>`;
  }
  $('list').addEventListener('click', e => {
    const f = e.target.closest('[data-fav]'), g = e.target.closest('[data-id]');
    if (f) { const s = songs.get(f.dataset.fav); s.fav = !s.fav; save(s); drawList(); }
    else if (g) open(g.dataset.id); else if (e.target.closest('[data-add]')) addSong();
  });
  seg('filter', v => { cfg.filter = v; saveCfg(); drawList(); });
  seg('sort', v => { cfg.sort = v; saveCfg(); drawList(); });
  $('search').addEventListener('input', drawList);
  $('add').onclick = () => addSong();

  /* ---------- current song ---------- */
  let S = null, tl = null, els = [], editing = false, textMode = false, undo = [], loop = null, focusEv = 0;
  const show = n => cfg.latin ? M.latin(n) : n;
  const shift = () => S.view.shift || 0;
  const fileCapo = () => M.capoOf(S.p.meta);
  const capo = () => S.view.capo ?? fileCapo();
  /* Written shapes + file capo = real pitch. Guitar shows shapes for the chosen capo, piano shows real pitch. */
  const offset = () => editing ? 0 : fileCapo() + shift() - (cfg.inst === 'guitar' ? capo() : 0);
  const soundKey = () => { const k = M.keyOf(S.p); return k ? M.transposeKey(k, fileCapo() + shift()) : ''; };
  const flats = () => { const k = M.keyOf(S.p); return k ? M.usesFlats(M.transposeKey(k, offset())) : false; };
  const disp = n => M.transpose(n, offset(), flats());
  const bpm = () => S.view.bpm || M.tempoOf(S.p.meta);

  function open(id) { location.hash = 's-' + id; }
  function route() {
    const id = decodeURIComponent(location.hash).replace(/^#s-/, '');
    if (location.hash.startsWith('#s-') && songs.has(id)) {
      if (S && S.id === id && !$('song').hidden) return;
      stop(); S = songs.get(id); editing = textMode = false; undo = []; loop = null; pos = 0; focusEv = 0; cancelTap();
      $('library').hidden = true; $('song').hidden = false; drawSong(); $('sheet').scrollTop = 0;
    } else { if (S) leaveText(); stop(); S = null; $('song').hidden = true; $('library').hidden = false; drawList(); }
  }
  addEventListener('hashchange', route);
  $('back').onclick = () => { leaveText(); history.replaceState(null, '', '#'); route(); };

  const sup = c => c.beats && editing ? `<sub>${c.beats}</sub>` : '';
  function drawSheet() {
    const fl = flats(), off = offset();
    let secStart = 0;
    const html = S.p.lines.map((l, li) => {
      if (l.type === 'blank') return '<div class="blank"></div>';
      if (l.type === 'section') return `<div class="sec">${esc(l.text)}${editing ? '' : `<button data-loop="${li}" aria-pressed="${loop?.line === li}">${loop?.line === li ? 'Repeating' : 'Repeat'}</button>`}</div>`;
      if (l.type === 'tab') return `<div class="tab" data-l="${li}">${l.rows.map(esc).join('\n')}</div>`;
      const has = l.chunks.some(c => c.chord), only = l.chunks.every(c => !c.text.trim());
      /* words stay whole even when a chord sits in the middle of one */
      const words = [[]];
      for (const c of l.chunks) {
        const parts = c.text.match(/\s*\S+\s*|\s+/g) || ['']; let at = c.start;
        parts.forEach((t, i) => {
          if (i || (words.at(-1).length && /\s$/.test(words.at(-1).at(-1).t))) words.push([]);
          words.at(-1).push({ c: i ? null : c.chord, t, at }); at += t.length;
        });
      }
      return `<div class="ln${has ? '' : ' nochord'}${only ? ' only' : ''}" data-l="${li}">` + words.filter(w => w.length).map(w => `<span class="w">${w.map(x =>
        `<span class="c"><span class="ch"${x.c ? ` data-c="${x.c.i}" role="button" tabindex="0"` : ''}>${x.c ? esc(show(M.transpose(x.c.name, off, fl))) + sup(x.c) : ''}</span><span class="tx" data-at="${x.at}">${esc(x.t) || ' '}</span></span>`).join('')}</span>`).join('') + '</div>';
    }).join('');
    const m = S.p.meta, info = [soundKey() && 'Key ' + show(soundKey()), m.time, fileCapo() && cfg.inst === 'piano' ? 'real pitch, no capo needed' : ''].filter(Boolean).map(esc);
    if (/^https:\/\//i.test(m.link || '')) info.push(`<a href="${esc(m.link)}" target="_blank" rel="noopener noreferrer">Listen</a>`);
    $('sheet').className = 'scrolly' + (editing ? ' editing' : '');
    $('sheet').innerHTML = `<p class="info">${editing ? 'Tap a chord to change it. Tap a word to add a chord above it.' : info.join(' · ')}</p>` + html + '<div class="pad"></div>';
    tl = M.timeline(S.p);
    const byC = {}, byL = {};
    $('sheet').querySelectorAll('[data-c]').forEach(e => byC[e.dataset.c] = e);
    $('sheet').querySelectorAll('[data-l]').forEach(e => byL[e.dataset.l] = e);
    els = tl.events.map(e => ({ ch: e.chord ? byC[e.chord.i] : null, ln: byL[e.line] }));
    lastNow = -1; measure();
  }
  function drawSong() {
    $('sTitle').textContent = S.title; $('sArtist').textContent = S.artist;
    $('star').setAttribute('aria-pressed', S.fav); $('edit').textContent = editing ? 'Done' : 'Edit'; $('edit').className = editing ? 'main' : '';
    $('tools').hidden = editing; $('editTools').hidden = !editing; $('capoBox').hidden = cfg.inst !== 'guitar';
    press('inst', cfg.inst); document.documentElement.style.setProperty('--fs', cfg.fs + 'px');
    $('trVal').textContent = shift() ? (shift() > 0 ? '+' : '−') + Math.abs(shift()) + ' st' : soundKey() ? 'Key ' + show(soundKey()) : 'Key';
    $('cpVal').textContent = capo() ? 'Capo ' + capo() : 'No capo'; $('bpmVal').textContent = bpm() + ' bpm';
    $('undo').disabled = !undo.length; $('eText').textContent = textMode ? 'Back to sheet' : 'Edit as text';
    $('eDetails').disabled = $('eTap').disabled = textMode; $('dock').hidden = editing && !tap;
    $('transport').hidden = !!tap; $('tapbar').hidden = !tap;
    if (textMode) { if (!$('source')) { $('sheet').innerHTML = '<textarea id="source" spellcheck="false" autocapitalize="off" aria-label="Song file"></textarea>'; $('source').value = S.text; } return; }
    drawSheet(); drawCharts();
  }
  $('star').onclick = () => { S.fav = !S.fav; save(S); drawSong(); };
  const setView = (k, v) => { const y = $('sheet').scrollTop; S.view[k] = v; save(S); drawSong(); $('sheet').scrollTop = y; };
  $('trUp').onclick = () => setView('shift', shift() + 1);
  $('trDown').onclick = () => setView('shift', shift() - 1);
  $('trVal').onclick = () => { setView('shift', 0); toast('Original key'); };
  $('cpUp').onclick = () => setView('capo', Math.min(11, capo() + 1));
  $('cpDown').onclick = () => setView('capo', Math.max(0, capo() - 1));
  $('cpVal').onclick = () => setView('capo', undefined);
  seg('inst', v => { cfg.inst = v; saveCfg(); const y = $('sheet').scrollTop; drawSong(); $('sheet').scrollTop = y; });

  /* ---------- chord charts ---------- */
  const NS = n => n.toFixed(1);
  function guitarSvg(fr) {
    const p = fr.filter(f => f > 0), hi = Math.max(0, ...p), lo = p.length ? Math.min(...p) : 1, base = hi <= 4 ? 1 : lo, f = M.fingers(fr);
    const X = i => 18 + (cfg.left ? 5 - i : i) * 13, Y = r => 18 + r * 19; let s = '';
    for (let i = 0; i < 6; i++) s += `<line class="l" x1="${X(i)}" x2="${X(i)}" y1="18" y2="94"/>`;
    for (let r = 0; r < 5; r++) s += `<line class="${r === 0 && base === 1 ? 'nut' : 'l'}" x1="18" x2="83" y1="${Y(r)}" y2="${Y(r)}"/>`;
    if (base > 1) s += `<text x="7" y="32">${base}</text>`;
    if (f.barre) { const a = X(f.barre.from), b = X(f.barre.to); s += `<rect class="d" x="${Math.min(a, b) - 5}" y="${Y(f.barre.fret - base) + 4.5}" width="${Math.abs(b - a) + 10}" height="10" rx="5"/>`; }
    fr.forEach((v, i) => {
      if (v < 0) s += `<path class="x" d="M${X(i) - 3.5} 5l7 7m0-7l-7 7"/>`;
      else if (v === 0) s += `<circle class="x" cx="${X(i)}" cy="8.5" r="3.6"/>`;
      else s += `<circle class="d" cx="${X(i)}" cy="${Y(v - base) + 9.5}" r="5.4"/>`;
    });
    return `<svg viewBox="0 0 92 97" aria-hidden="true">${s}</svg>`;
  }
  function pianoSvg(v, name) {
    const nm = {}; M.chordNotes(M.parseChord(name)).forEach(n => nm[n.pc] = n.name);
    const c = M.parseChord(name); if (c.bass) nm[c.bassPc] ??= c.bass;
    const lo = Math.floor(Math.min(...v) / 12) * 12, oct = Math.max(2, Math.ceil((Math.max(...v) + 1 - lo) / 12)), W = 14, blk = [1, 3, 6, 8, 10], on = new Set(v);
    let w = '', b = '', x = 1;
    for (let n = lo; n < lo + oct * 12; n++) {
      const pc = n % 12, o = on.has(n), t = show(nm[pc] || '');
      if (blk.includes(pc)) b += `<rect class="${o ? 'on' : 'bk'}" x="${NS(x - 4.8)}" y="1" width="9.6" height="50" rx="1.5"/>` + (o ? `<text class="kt" x="${NS(x)}" y="46" ${t.length > 2 ? 'textLength="9" lengthAdjust="spacingAndGlyphs"' : ''}>${t}</text>` : '');
      else { w += `<rect class="${o ? 'on' : 'wk'}" x="${x}" y="1" width="${W}" height="80" rx="2"/>` + (o ? `<text class="kt" x="${x + W / 2}" y="75" ${t.length > 2 ? 'textLength="12" lengthAdjust="spacingAndGlyphs"' : ''}>${t}</text>` : ''); x += W; }
    }
    return `<svg viewBox="0 0 ${oct * 7 * W + 2} 82" aria-hidden="true">${w}${b}</svg>`;
  }
  const voicings = n => cfg.inst === 'guitar' ? M.guitarVoicings(n) : M.pianoVoicings(n);
  const vkey = n => cfg.inst[0] + ':' + n;
  const vidx = n => { const v = voicings(n); return v.length ? (cfg.voic[vkey(n)] || 0) % v.length : 0; };
  function chart(n, now, label) {
    const v = voicings(n), i = vidx(n), g = cfg.inst === 'guitar';
    const pic = v.length ? (g ? guitarSvg(v[i]) : pianoSvg(v[i], n)) : '<small>no chart</small>';
    return `<button class="chart ${g ? 'g' : 'p'}${now ? ' now' : ''}" data-n="${esc(n)}" aria-label="${esc(n)} chart, tap for sound and other positions">${label ? `<small>${label}</small>` : ''}<strong>${esc(show(n))}</strong>${pic}</button>`;
  }
  let chartSig = '';
  function drawCharts(force = true) {
    $('charts').hidden = !cfg.charts; if (!cfg.charts || !tl) return;
    let items;
    if (playing) {
      const i = Math.max(0, nowIdx()), seq = [tl.events[i]?.name];
      for (let j = i + 1; j < tl.events.length && seq.length < 4; j++) if (tl.events[j].chord && tl.events[j].name !== seq.at(-1)) seq.push(tl.events[j].name);
      items = seq.filter(Boolean).map((n, k) => [disp(n), k === 0, k === 0 ? 'Now' : k === 1 ? 'Next' : 'Then']);
    } else {
      const cur = tl.events[focusEv]?.name;
      items = [...new Set(M.chordNames(S.p).map(disp))].filter(M.parseChord).map(n => [n, cur && disp(cur) === n, '']);
    }
    const sig = JSON.stringify(items) + playing; if (!force && sig === chartSig) return; chartSig = sig;
    $('charts').className = playing ? 'live' : ''; $('charts').innerHTML = items.map(a => chart(...a)).join('');
    if (!playing) { const e = $('charts').querySelector('.now'); if (e) $('charts').scrollLeft = e.offsetLeft - $('charts').offsetLeft - 60; } else $('charts').scrollLeft = 0;
  }
  function chordSheet(n) {
    const v = voicings(n), notes = M.chordNotes(M.parseChord(n)).map(x => show(x.name)).join(' – ');
    const draw = () => dialog(`<h2 id="dlgT">${esc(show(n))}</h2><p>${esc(notes)}</p><div class="chips">${v.map((x, i) =>
      `<button type="button" data-do="pick" data-i="${i}" class="chart ${cfg.inst === 'guitar' ? 'g' : 'p'}${i === vidx(n) ? ' now' : ''}" aria-label="Position ${i + 1}">${cfg.inst === 'guitar' ? guitarSvg(x) : pianoSvg(x, n)}</button>`).join('') || '<p>No chart for this chord name.</p>'}</div><p>Tap a position to hear it and make it your default.</p>` + acts(btn('close', 'Close', 'main')), {
      pick: b => { cfg.voic[vkey(n)] = +b.dataset.i; saveCfg(); sound(v[+b.dataset.i]); draw(); drawCharts(); }
    });
    draw(); if (v.length) sound(v[vidx(n)]);
  }
  $('charts').addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) { if (playing) pause(); chordSheet(b.dataset.n); } });

  /* ---------- sound ---------- */
  let ac = null;
  function audio() { try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume().catch(() => {}); } catch {} return ac; }
  function sound(v) {
    const a = audio(); if (!a) return;
    (cfg.inst === 'guitar' ? M.guitarMidi(v) : v).forEach((m, i) => {
      const t = a.currentTime + .03 + (cfg.inst === 'guitar' ? i * .035 : 0), f = 440 * 2 ** ((m - 69) / 12);
      for (const [k, g] of [[1, .13], [2, .045], [3, .02]]) {
        const o = a.createOscillator(), e = a.createGain(); o.frequency.value = f * k; o.type = k === 1 ? 'triangle' : 'sine';
        e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + .008); e.gain.exponentialRampToValueAtTime(.0005, t + 1.9 / k); o.connect(e).connect(a.destination); o.start(t); o.stop(t + 2);
      }
    });
  }
  function click(dt, strong) {
    if (!ac) return; const t = ac.currentTime + Math.max(0, dt), o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = strong ? 1600 : 1050; g.gain.setValueAtTime(.22, t); g.gain.exponentialRampToValueAtTime(.001, t + .05); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .06);
  }

  /* ---------- play: the sheet follows the beat ---------- */
  let playing = false, pos = 0, startAt = 0, lastT = 0, nextClick = 0, lastNow = -1, ys = [], hold = 0, lock = null, raf = 0;
  function nowIdx() { const e = tl.events; let a = 0, b = e.length - 1; if (pos < 0 || !e.length) return 0; while (a < b) { const m = (a + b + 1) >> 1; if (e[m].beat <= pos + 1e-6) a = m; else b = m - 1; } return a; }
  function measure() {
    const top = $('sheet').getBoundingClientRect().top - $('sheet').scrollTop;
    ys = els.map(e => (e.ch || e.ln) ? (e.ch || e.ln).getBoundingClientRect().top - top : 0);
  }
  function mark(i) {
    if (i === lastNow) return; lastNow = i;
    $('sheet').querySelectorAll('.now').forEach(e => e.classList.remove('now'));
    const e = els[i]; if (e) { e.ch?.classList.add('now'); e.ln?.classList.add('now'); }
  }
  function frame(t) {
    if (!playing) return;
    const dt = Math.min(.25, (t - lastT) / 1000); lastT = t; const rate = bpm() / 60; pos += dt * rate;
    const end = loop ? loop.to : tl.total;
    if (pos >= end) { if (loop) { pos = loop.from + (pos - end); nextClick = Math.ceil(pos - 1e-6); } else { stop(); drawCharts(); return; } }
    while (nextClick <= pos + .12 * rate && nextClick < end) {
      if (cfg.metro || nextClick < startAt) click((nextClick - pos) / rate, M.mod12(nextClick, tl.bar)); nextClick++;
    }
    const i = nowIdx(), ev = tl.events[i];
    $('play').textContent = pos < startAt ? String(Math.ceil(startAt - pos)) : 'Pause';
    mark(i); if (i !== focusEv) { focusEv = i; drawCharts(false); }
    if (t > hold && ev) {
      const n = i + 1 < ys.length ? i + 1 : i, k = Math.min(1, Math.max(0, (pos - ev.beat) / ev.dur)), box = $('sheet');
      const want = Math.max(0, ys[i] + (ys[n] - ys[i]) * k - box.clientHeight * .3), d = want - scr;
      scr += d * Math.min(1, dt * 3); box.scrollTop = scr;
    } else scr = $('sheet').scrollTop;
    raf = requestAnimationFrame(frame);
  }
  let scr = 0;
  M.mod12 = (n, bar) => ((Math.round(n) % bar) + bar) % bar === 0;
  async function wake(on) { try { if (on) lock = await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch {} }
  function play() {
    if (!tl?.events.length) return toast('Add chords first');
    audio(); if (pos < 0 || pos >= tl.total) pos = 0; if (loop && (pos < loop.from || pos >= loop.to)) pos = loop.from;
    startAt = pos; if (cfg.countin) pos -= tl.bar; nextClick = Math.ceil(pos - 1e-6); playing = true; $('song').classList.add('playing'); lastT = performance.now(); hold = 0; scr = $('sheet').scrollTop; measure();
    focusEv = nowIdx(); drawCharts(); measure(); wake(true); raf = requestAnimationFrame(frame);
  }
  function pause() { if (!playing) return; playing = false; $('song').classList.remove('playing'); cancelAnimationFrame(raf); pos = Math.max(pos, startAt); wake(false); $('play').textContent = 'Play'; drawCharts(); }
  function stop() { if (playing) { playing = false; $('song').classList.remove('playing'); cancelAnimationFrame(raf); wake(false); } pos = loop ? loop.from : 0; focusEv = 0; $('play').textContent = 'Play'; if (tl) mark(-1); }
  $('play').onclick = () => playing ? pause() : play();
  $('restart').onclick = () => { const p = playing; stop(); $('sheet').scrollTop = 0; scr = 0; if (p) play(); else drawCharts(); };
  for (const ev of ['wheel', 'touchmove']) $('sheet').addEventListener(ev, () => { hold = performance.now() + 2500; }, { passive: true });
  addEventListener('resize', () => S && tl && !textMode && measure());
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  const setBpm = v => { S.view.bpm = Math.min(300, Math.max(20, Math.round(v))); if (S.view.bpm === M.tempoOf(S.p.meta)) delete S.view.bpm; save(S); $('bpmVal').textContent = bpm() + ' bpm'; };
  $('bpmUp').onclick = () => setBpm(bpm() + 2); $('bpmDown').onclick = () => setBpm(bpm() - 2);

  function tempoDlg() {
    let taps = [];
    const base = () => M.tempoOf(S.p.meta);
    dialog(`<h2 id="dlgT">Tempo</h2><label>Speed<input id="tR" type="range" min="30" max="240" value="${bpm()}"></label><p id="tV"></p>
      <div class="acts">${btn('tap', 'Tap the beat')}${btn('reset', 'Back to song tempo')}${btn('base', 'Save as song tempo')}</div>
      <label class="chk"><input type="checkbox" id="tM" ${cfg.metro ? 'checked' : ''}>Metronome click while playing</label>
      <label class="chk"><input type="checkbox" id="tC" ${cfg.countin ? 'checked' : ''}>Count in one bar before starting</label>${acts(btn('close', 'Done', 'main'))}`, {
      tap: () => { const n = performance.now(); if (taps.length && n - taps.at(-1) > 2500) taps = []; taps.push(n); if (taps.length > 8) taps.shift(); if (taps.length > 2) { setBpm(60000 * (taps.length - 1) / (n - taps[0])); upd(); } },
      reset: () => { setBpm(base()); upd(); },
      base: () => { const v = bpm(); S = setText(S, M.setMeta(S.text, 'tempo', v)); setBpm(v); drawSong(); upd(); toast('Song tempo saved'); }
    });
    const upd = () => { $('tR').value = bpm(); $('tV').textContent = `${bpm()} bpm, ${Math.round(bpm() / base() * 100)}% of the song tempo (${base()})`; }; upd();
    $('tR').oninput = e => { setBpm(+e.target.value); upd(); };
    $('tM').onchange = e => { cfg.metro = e.target.checked; saveCfg(); }; $('tC').onchange = e => { cfg.countin = e.target.checked; saveCfg(); };
  }
  $('bpmVal').onclick = tempoDlg;

  $('more').onclick = () => {
    dialog(`<h2 id="dlgT">Options</h2><label>Text size<input id="oF" type="range" min="13" max="32" value="${cfg.fs}"></label>
      ${[['charts', 'Show chord charts'], ['left', 'Left-handed guitar charts'], ['latin', 'Name chords Do Ré Mi']].map(([k, t]) => `<label class="chk"><input type="checkbox" data-k="${k}" ${cfg[k] ? 'checked' : ''}>${t}</label>`).join('')}${acts(btn('close', 'Done', 'main'))}`);
    $('oF').oninput = e => { cfg.fs = +e.target.value; saveCfg(); document.documentElement.style.setProperty('--fs', cfg.fs + 'px'); measure(); };
    $('dlgF').querySelectorAll('[data-k]').forEach(i => i.onchange = () => { cfg[i.dataset.k] = i.checked; saveCfg(); drawSong(); });
  };

  /* ---------- tapping the sheet ---------- */
  function tapSheet(e) {
    const ch = e.target.closest('[data-c]'), tx = e.target.closest('.tx'), lp = e.target.closest('[data-loop]');
    if (tap || textMode) return;
    if (lp) {
      const li = +lp.dataset.loop, next = S.p.lines.findIndex((l, i) => i > li && l.type === 'section');
      const ev = tl.events.filter(x => x.line > li && (next < 0 || x.line < next));
      if (loop?.line === li) loop = null;
      else if (ev.length) { loop = { line: li, from: ev[0].beat, to: ev.at(-1).beat + ev.at(-1).dur }; if (!playing) pos = loop.from; toast('This section repeats in play mode'); }
      else return toast('Nothing to play in this section');
      const y = $('sheet').scrollTop; drawSheet(); $('sheet').scrollTop = y; return;
    }
    if (editing) { if (ch) chordDlg(+ch.dataset.c); else if (tx) { const own = tx.parentNode.querySelector('[data-c]'); if (own) chordDlg(+own.dataset.c); else chordDlg(null, +tx.dataset.at); } return; }
    if (ch) {
      const i = tl.events.findIndex(x => x.chord && x.chord.i === +ch.dataset.c); pos = startAt = tl.events[i].beat; focusEv = i; mark(i);
      if (playing) nextClick = Math.ceil(pos); else { const n = disp(tl.events[i].name), v = voicings(n); if (v.length) sound(v[vidx(n)]); }
      drawCharts();
    }
  }
  $('sheet').addEventListener('click', tapSheet);
  $('sheet').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-c]')) { e.preventDefault(); tapSheet(e); } });
  addEventListener('keydown', e => {
    if (!S || editing || $('dlg').open || /INPUT|TEXTAREA|BUTTON/.test(e.target.tagName) || e.target.closest('[data-c]')) return;
    const f = { ' ': () => $('play').click(), ArrowUp: () => $('trUp').click(), ArrowDown: () => $('trDown').click(), ArrowLeft: () => $('bpmDown').click(), ArrowRight: () => $('bpmUp').click() }[e.key];
    if (f) { e.preventDefault(); f(); }
  });

  /* ---------- edit mode ---------- */
  function change(text) { undo.push(S.text); if (undo.length > 100) undo.shift(); loop = null; const y = $('sheet').scrollTop; S = setText(S, text); pos = 0; focusEv = 0; drawSong(); $('sheet').scrollTop = y; }
  function leaveText() { if (textMode && $('source')) { const v = $('source').value; textMode = false; if (v !== S.text) change(v); } textMode = false; }
  $('edit').onclick = () => { stop(); leaveText(); editing = !editing; const y = $('sheet').scrollTop; drawSong(); $('sheet').scrollTop = y; };
  $('undo').onclick = () => { if (!undo.length) return; S = setText(S, undo.pop()); if ($('source')) $('source').value = S.text; const y = $('sheet').scrollTop; drawSong(); $('sheet').scrollTop = y; };
  $('eText').onclick = () => { if (textMode) leaveText(); else textMode = true; drawSong(); };
  addEventListener('pagehide', leaveText);
  const findChord = i => { for (const l of S.p.lines) if (l.type === 'lyric') for (const c of l.chunks) if (c.chord?.i === i) return c.chord; return null; };
  const chordAt = p => { for (const l of S.p.lines) if (l.type === 'lyric') for (const c of l.chunks) if (c.chord?.start === p) return c.chord; return null; };

  function chordDlg(i, at) {
    let c = i === null ? null : findChord(i); const used = [...new Set(M.chordNames(S.p))].slice(0, 18), def = parseFloat(S.p.meta.chord_beats) || M.barBeats(S.p.meta);
    dialog(`<h2 id="dlgT">${c ? 'Change chord' : 'Add a chord'}</h2><label>Chord<input id="cN" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" value="${esc(c?.name || '')}" placeholder="Am7, D/F#, Bb…"></label>
      <div class="chips">${used.map(n => `<button type="button" data-do="use" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div><div id="cP" class="chips"></div>
      <label>Beats it lasts<input id="cB" inputmode="decimal" value="${c?.beats || ''}" placeholder="${def} (default)"></label>
      ${c ? `<div class="acts"><span class="l">Move</span>${btn('left', '‹ Left')}${btn('right', 'Right ›')}</div>` : ''}${acts(c ? btn('del', 'Remove', 'l') : '', btn('close', 'Cancel'), btn('ok', 'Save', 'main'))}`, {
      use: b => { $('cN').value = b.dataset.n; prev(); },
      del: () => { closeDlg(); change(M.replaceRange(S.text, c.start, c.end, '')); },
      left: () => mv(-1), right: () => mv(1), ok, submit: ok
    });
    function mv(d) { const r = M.moveChord(S.text, c, d); if (!r) return toast('Already at the edge of the line'); change(r.text); c = chordAt(r.at); const e = c && $('sheet').querySelector(`[data-c="${c.i}"]`); e?.scrollIntoView({ block: 'center' }); }
    function prev() { const n0 = $('cN').value.trim(), n = n0 && n0[0].toUpperCase() + n0.slice(1), v = M.isChord(n) ? voicings(n) : []; $('cP').innerHTML = v.length ? `<div class="chart ${cfg.inst === 'guitar' ? 'g' : 'p'}">${cfg.inst === 'guitar' ? guitarSvg(v[vidx(n)]) : pianoSvg(v[vidx(n)], n)}</div>` : n ? '<p>No chart for this name. It will still be shown.</p>' : ''; }
    function ok() {
      let n = M.clean($('cN').value); if (!n) return toast('Type a chord name'); n = n[0].toUpperCase() + n.slice(1);
      const b = parseFloat($('cB').value.replace(',', '.')), tok = M.token(n, b > 0 ? b : null); closeDlg();
      change(c ? M.replaceRange(S.text, c.start, c.end, tok) : M.replaceRange(S.text, at + (S.text.slice(at).match(/^[ ]*(?=\S)/)?.[0].length || 0), at + (S.text.slice(at).match(/^[ ]*(?=\S)/)?.[0].length || 0), tok));
    }
    $('cN').oninput = prev; prev(); if (!c) $('cN').focus();
  }

  const FIELDS = [['title', 'Title'], ['artist', 'Artist'], ['key', 'Key (as written)'], ['tempo', 'Tempo (bpm)'], ['time', 'Time signature'], ['capo', 'Capo fret'], ['chord_beats', 'Beats per chord'], ['link', 'Link to listen (https)']];
  $('eDetails').onclick = () => {
    const m = S.p.meta, ph = { key: M.keyOf(S.p) || '', tempo: '90', time: '4/4', capo: '0', chord_beats: String(M.barBeats(m)) };
    const ok = () => { let t = S.text; for (const [k] of [...FIELDS].reverse()) { const v = $('f_' + k).value.trim(); if (v !== (m[k] || '')) t = M.setMeta(t, k, v); } delete S.view.bpm; delete S.view.capo; closeDlg(); if (t !== S.text) change(t); };
    dialog(`<h2 id="dlgT">Song details</h2><div class="two">${FIELDS.map(([k, t]) => `<label>${t}<input id="f_${k}" value="${esc(m[k] || '')}" placeholder="${esc(ph[k] || '')}" autocomplete="off"></label>`).join('')}</div>${acts(btn('close', 'Cancel'), btn('ok', 'Save', 'main'))}`, { ok, submit: ok });
  };
  $('eDelete').onclick = () => dialog(`<h2 id="dlgT">Delete “${esc(S.title)}”?</h2><p>The song file is removed from this device. This cannot be undone.</p>${acts(btn('close', 'Keep it'), btn('yes', 'Delete song', 'main'))}`, {
    yes: () => { closeDlg(); const id = S.id; textMode = editing = false; songs.delete(id); drop('song:' + id); S = null; history.replaceState(null, '', '#'); route(); toast('Song deleted'); }
  });

  /* tap timing: listen to the real song and tap at every chord change */
  let tap = null;
  function cancelTap() { tap = null; $('dock').hidden = false; }
  $('eTap').onclick = () => dialog(`<h2 id="dlgT">Tap timing</h2><p>Play the real recording on another device. Tap once at every chord change. The app then stores how many beats each chord lasts, so the scrolling follows the song.</p><p>The song tempo is ${M.tempoOf(S.p.meta)} bpm. Set it correctly first, in Details or with “Tap the beat”.</p>${acts(btn('close', 'Cancel'), btn('go', 'Start', 'main'))}`, {
    go: () => { const cs = tl.events.filter(e => e.chord); if (cs.length < 2) return toast('Add chords first'); closeDlg(); tap = { cs, t: [] }; drawSong(); $('sheet').scrollTop = 0; tapShow(); }
  });
  function tapShow() { const k = tap.t.length, e = tap.cs[k]; $('tapHit').textContent = k ? `Next: ${show(e?.name || 'end')} (${k}/${tap.cs.length})` : 'Tap on the first chord'; if (e) { const i = tl.events.findIndex(x => x.chord?.i === e.chord.i); mark(i); els[i].ch?.scrollIntoView({ block: 'center' }); } $('tapDone').disabled = k < 2; }
  $('tapHit').addEventListener('pointerdown', e => { if (!tap) return; tap.t.push(e.timeStamp || performance.now()); if (tap.t.length > tap.cs.length) return finishTap(); tapShow(); });
  $('tapHit').addEventListener('keydown', e => { if (tap && !e.repeat && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); tap.t.push(performance.now()); tap.t.length > tap.cs.length ? finishTap() : tapShow(); } });
  function finishTap() {
    const r = M.tempoOf(S.p.meta) / 60000, { cs, t } = tap; let text = S.text;
    for (let k = t.length - 2; k >= 0; k--) { const c = cs[k].chord; text = M.replaceRange(text, c.start, c.end, M.token(c.name, Math.max(1, Math.round((t[k + 1] - t[k]) * r)))); }
    cancelTap(); change(text); toast(`Timing saved for ${t.length - 1} chords`);
  }
  $('tapDone').onclick = () => tap && tap.t.length > 1 && finishTap();
  $('tapCancel').onclick = () => { cancelTap(); drawSong(); };

  /* ---------- add a song ---------- */
  function addSong() {
    dialog(`<h2 id="dlgT">Add a song</h2><div class="two"><label>Title<input id="nT" autocomplete="off"></label><label>Artist<input id="nA" autocomplete="off"></label></div>
      <p><a id="nS" href="https://www.google.com/search?q=chords" target="_blank" rel="noopener noreferrer">Search the web for this song’s chords</a>, copy the sheet, then paste it here.</p>
      <label>Chord sheet<textarea id="nX" spellcheck="false" autocapitalize="off" placeholder="G           D&#10;Chords above the lyrics,&#10;or [G]inside the [D]lyrics"></textarea></label><p id="nI">Leave it empty to start from a blank sheet.</p>
      <label>Or open a file<input id="nF" type="file" accept=".txt,.cho,.chopro,.crd,.pro,.chordpro,text/plain"></label>${acts(btn('close', 'Cancel'), btn('ok', 'Create song', 'main'))}`, { ok, submit: ok });
    const link = () => { $('nS').href = 'https://www.google.com/search?q=' + encodeURIComponent(($('nT').value + ' ' + $('nA').value + ' chords').trim()); };
    $('nT').oninput = $('nA').oninput = link;
    const look = () => { const x = $('nX').value; if (!x.trim()) { $('nI').textContent = 'Leave it empty to start from a blank sheet.'; return; } const p = M.parse(M.convert(x)), n = M.chordNames(p); $('nI').textContent = n.length ? `Found ${n.length} chords, key of ${M.keyOf(p) || '?'}: ${[...new Set(n)].slice(0, 12).join(', ')}` : 'No chords recognised yet. You can add them in edit mode.'; if (!$('nT').value && p.meta.title) $('nT').value = p.meta.title; if (!$('nA').value && p.meta.artist) $('nA').value = p.meta.artist; };
    $('nX').oninput = look;
    $('nF').onchange = async e => { const f = e.target.files[0]; if (f) { $('nX').value = await f.text(); look(); } };
    function ok() {
      const title = $('nT').value.trim(), x = $('nX').value; if (!title && !x.trim()) return toast('Give the song a title');
      const text = M.convert(x.trim() ? x : '[Verse 1]\nTap Edit as text to type your lyrics', { title: title || 'Untitled', artist: $('nA').value.trim() });
      const s = load(newId(), { text }); if (save(s)) navigator.storage?.persist?.().catch(() => {}); closeDlg(); open(s.id);
      if (!x.trim()) setTimeout(() => { editing = textMode = true; drawSong(); }, 60);
    }
  }

  /* ---------- backup ---------- */
  const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); };
  $('libMenu').onclick = () => {
    const data = JSON.stringify({ app: 'MaTabApp', version: 1, songs: [...songs.values()].map(s => ({ id: s.id, text: s.text, fav: s.fav, view: s.view })) }, null, 1), framed = self !== top;
    dialog(`<h2 id="dlgT">Backup</h2><p>Your ${songs.size} songs live only on this device. Save a copy from time to time, and use it to move songs to another device.</p><div class="acts">${framed ? '' : btn('file', 'Save backup file')}${btn('copy', 'Copy backup')}</div>
      <label>Restore from a file<input id="bF" type="file" accept=".json,.txt,.cho,.chordpro,application/json,text/plain" multiple></label><label>Or paste a backup<textarea id="bX" spellcheck="false"></textarea></label>${acts(btn('close', 'Close'), btn('restore', 'Restore pasted backup', 'main'))}`, {
      file: async () => {
        const f = new File([data], `MaTabApp-${today()}.json`, { type: 'application/json' });
        if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
        const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      },
      copy: async () => { try { await navigator.clipboard.writeText(data); toast('Backup copied'); } catch { $('bX').value = data; $('bX').select(); toast('Select all and copy the text below'); } },
      restore: () => { const n = restore($('bX').value); if (n) { closeDlg(); drawList(); toast(n + ' songs restored'); } else toast('This is not a MaTabApp backup'); }
    });
    $('bF').onchange = async e => { let n = 0; for (const f of e.target.files) { const t = await f.text(); const k = restore(t); if (k) n += k; else if (!/\.json$/i.test(f.name) && t.trim()) { const p = M.parse(t); save(load(newId(), { text: M.convert(t, { title: p.meta.title || f.name.replace(/\.\w+$/, '') }) })); n++; } } closeDlg(); drawList(); toast(n ? n + ' songs added' : 'No song found in this file'); };
  };
  function restore(t) {
    const d = json(t, null); if (!d || !Array.isArray(d.songs)) return 0; let n = 0;
    for (const r of d.songs) {
      if (!r || typeof r.text !== 'string') continue; const v = r.view || {}, num = x => Number.isFinite(x) ? x : undefined;
      save(load(/^[\w-]{1,40}$/.test(r.id) ? r.id : newId(), { text: r.text, fav: r.fav, view: { shift: num(v.shift), capo: num(v.capo), bpm: num(v.bpm) } })); n++;
    }
    return n;
  }

  route();
  if (self === top && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
