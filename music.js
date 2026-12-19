'use strict';
/* MaTabApp: music logic (no DOM). Song files are ChordPro text.
   Extra over plain ChordPro: [G:2] = this chord lasts 2 beats. */
const Music = (() => {
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const KEY_MAJ = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const KEY_MIN = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];
  const FLAT_KEYS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm']);
  const LATIN = { C: 'Do', D: 'Ré', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
  const mod = n => ((n % 12) + 12) % 12;

  /* quality -> intervals in semitones, and the ones a guitar may leave out */
  const Q = {
    '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], dim: [0, 3, 6], aug: [0, 4, 8],
    sus2: [0, 2, 7], sus4: [0, 5, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], '6/9': [0, 4, 7, 9, 14],
    7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], mmaj7: [0, 3, 7, 11],
    dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], '7sus4': [0, 5, 7, 10], '7sus2': [0, 2, 7, 10],
    add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], add11: [0, 4, 7, 17],
    9: [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14], '9sus4': [0, 5, 7, 10, 14],
    '7b9': [0, 4, 7, 10, 13], '7#9': [0, 4, 7, 10, 15], '7b5': [0, 4, 6, 10], '7#5': [0, 4, 8, 10],
    'maj7#5': [0, 4, 8, 11], 'maj7b5': [0, 4, 6, 11],
    11: [0, 4, 7, 10, 14, 17], m11: [0, 3, 7, 10, 14, 17], maj11: [0, 4, 7, 11, 14, 17],
    13: [0, 4, 7, 10, 14, 21], m13: [0, 3, 7, 10, 14, 21], maj13: [0, 4, 7, 11, 14, 21],
    '7#11': [0, 4, 7, 10, 18], 'maj7#11': [0, 4, 7, 11, 18], '7b13': [0, 4, 7, 10, 20]
  };
  const ALIAS = {
    M: '', maj: '', major: '', min: 'm', mi: 'm', '-': 'm', minor: 'm', '+': 'aug', '°': 'dim', o: 'dim',
    '°7': 'dim7', o7: 'dim7', 'ø': 'm7b5', 'ø7': 'm7b5', 'm7-5': 'm7b5', m7b5: 'm7b5', min7b5: 'm7b5',
    sus: 'sus4', 4: 'sus4', 2: 'sus2', '7sus': '7sus4', '9sus': '9sus4', sus47: '7sus4', '7+': '7#5', '+7': '7#5', aug7: '7#5',
    M7: 'maj7', Maj7: 'maj7', ma7: 'maj7', 'Δ': 'maj7', 'Δ7': 'maj7', '7M': 'maj7', j7: 'maj7', major7: 'maj7',
    M9: 'maj9', M11: 'maj11', M13: 'maj13', min7: 'm7', '-7': 'm7', mi7: 'm7', min9: 'm9', '-9': 'm9', min6: 'm6', '-6': 'm6', min11: 'm11',
    mM7: 'mmaj7', 'm7M': 'mmaj7', mMaj7: 'mmaj7', minmaj7: 'mmaj7', 69: '6/9', add2: 'add9', madd2: 'madd9', add4: 'add11',
    '7-9': '7b9', '7+9': '7#9', '7-5': '7b5', '7+5': '7#5', maj6: '6', M6: '6', '(add9)': 'add9', 'm(add9)': 'madd9', dom7: '7'
  };

  function parseChord(name) {
    const m = /^([A-G])([#b♯♭]?)(.*)$/.exec(String(name).trim());
    if (!m) return null;
    const acc = m[2].replace('♯', '#').replace('♭', 'b');
    let rest = m[3].replace(/♯/g, '#').replace(/♭/g, 'b'), bass = null;
    const b = /\/([A-G])([#b]?)$/.exec(rest);
    if (b) { bass = b[1] + b[2]; rest = rest.slice(0, b.index); }
    let q = rest in Q ? rest : rest in ALIAS ? ALIAS[rest] : null;
    if (q === null) { const r = rest.replace(/[()\s,]/g, ''); q = r in Q ? r : r in ALIAS ? ALIAS[r] : null; }
    return { root: m[1] + acc, rest, q, bass, pc: pcOf(m[1] + acc), bassPc: bass ? pcOf(bass) : pcOf(m[1] + acc) };
  }
  const pcOf = n => mod(PC[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0));
  const isChord = n => { const c = parseChord(n); return !!c && c.q !== null; };

  function transpose(name, semis, flat) {
    const c = parseChord(name);
    if (!c || mod(semis) === 0) return name;
    const N = flat ? FLAT : SHARP;
    return N[mod(c.pc + semis)] + c.rest + (c.bass ? '/' + N[mod(c.bassPc + semis)] : '');
  }
  function transposeKey(key, semis) {
    const c = parseChord(key);
    if (!c) return key;
    if (mod(semis) === 0) return key;
    return (/^m(?!aj)/.test(c.rest) ? KEY_MIN : KEY_MAJ)[mod(c.pc + semis)];
  }
  const usesFlats = key => FLAT_KEYS.has(key);
  const latin = name => {
    const c = parseChord(name);
    if (!c) return name;
    const f = n => LATIN[n[0]] + n.slice(1);
    return f(c.root) + c.rest + (c.bass ? '/' + f(c.bass) : '');
  };

  /* Notes with correct letters: Cm = C Eb G, never C D# G */
  function chordNotes(c) {
    if (!c || c.q === null) return [];
    const L = 'CDEFGAB', STEP = { 0: 0, 2: 1, 3: 2, 4: 2, 5: 3, 6: 4, 7: 4, 8: 4, 9: 5, 10: 6, 11: 6, 13: 1, 14: 1, 15: 1, 17: 3, 18: 3, 20: 5, 21: 5 };
    return Q[c.q].map(iv => {
      const step = c.q === 'dim7' && iv === 9 ? 6 : STEP[iv];
      const l = L[(L.indexOf(c.root[0]) + step) % 7], pc = mod(c.pc + iv);
      let d = mod(pc - PC[l]); if (d > 6) d -= 12;
      const name = Math.abs(d) > 1 ? SHARP[pc] : l + (d === 1 ? '#' : d === -1 ? 'b' : '');
      return { iv, pc, name };
    });
  }

  /* ---------- guitar ---------- */
  const TUNE = [40, 45, 50, 55, 59, 64];
  const OPEN = {
    C: 'x32010', D: 'xx0232', E: '022100', F: '133211', G: '320003', A: 'x02220', B: 'x24442',
    Am: 'x02210', Bm: 'x24432', Dm: 'xx0231', Em: '022000', Fm: '133111', Cm: 'x35543', Gm: '355333',
    A7: 'x02020', B7: 'x21202', C7: 'x32310', D7: 'xx0212', E7: '020100', F7: '131211', G7: '320001',
    Am7: 'x02010', Bm7: 'x20202', Dm7: 'xx0211', Em7: '022030', Cmaj7: 'x32000', Dmaj7: 'xx0222', Emaj7: '021100', Fmaj7: 'xx3210', Gmaj7: '320002', Amaj7: 'x02120',
    Dsus4: 'xx0233', Dsus2: 'xx0230', Asus4: 'x02230', Asus2: 'x02200', Esus4: '022200', Gsus4: '330013', Csus4: 'x33011',
    E7sus4: '020200', A7sus4: 'x02030', D7sus4: 'xx0213', Cadd9: 'x32030', G6: '320000', A6: 'x02222', E6: '022120', E5: '022xxx', A5: 'x022xx', D5: 'xx023x',
    'D/F#': '200232', 'G/B': 'x20003', 'C/G': '332010', 'C/E': '032010', 'Am/G': '302210', 'A/C#': 'x42220', 'D/A': 'x00232', 'F/C': 'x33211', 'E/G#': '422100', 'Am/C': 'x32210'
  };
  const MOVE = {
    '': ['022100', 'x02220'], m: ['022000', 'x02210'], 7: ['020100', 'x02020'], m7: ['020000', 'x02010'], maj7: ['021100', 'x02120'],
    sus4: ['022200', 'x02230'], sus2: ['x02200'], '7sus4': ['020200', 'x02030'], 5: ['022xxx', 'x022xx'], m7b5: ['x0101x'], dim7: ['xx0101']
  };
  const toFrets = s => [...s].map(ch => ch === 'x' ? -1 : +ch);

  function fingers(fr) {
    const p = fr.filter(f => f > 0);
    if (!p.length) return { n: 0, barre: null };
    const lo = Math.min(...p), at = fr.map((f, i) => f === lo ? i : -1).filter(i => i >= 0);
    const a = at[0], b = at[at.length - 1];
    const can = at.length > 1 && fr.slice(a, b + 1).every(f => f >= lo);
    return can && p.length > 4 ? { n: p.length - at.length + 1, barre: { fret: lo, from: a, to: b } } : { n: p.length, barre: null };
  }

  const vcache = new Map();
  function guitarVoicings(name) {
    const c = parseChord(name);
    if (!c || c.q === null) return [];
    const ck = c.pc + '|' + c.q + '|' + c.bassPc;
    if (vcache.has(ck)) return vcache.get(ck);
    const out = [], seen = new Set();
    const add = fr => { const k = fr.join(); if (!seen.has(k)) { seen.add(k); out.push(fr); } };
    for (const [n, s] of Object.entries(OPEN)) {
      const o = parseChord(n);
      if (o.pc === c.pc && o.q === c.q && o.bassPc === c.bassPc) add(toFrets(s));
    }
    if (c.bassPc === c.pc) {
      const mv = (MOVE[c.q] || []).map(s => {
        const fr = toFrets(s), base = fr[0] >= 0 ? 4 : fr[1] >= 0 ? 9 : 2, sh = mod(c.pc - base);
        return fr.map(f => f < 0 ? f : f + sh);
      });
      mv.sort((a, b) => Math.max(...a) - Math.max(...b)).forEach(add);
    }
    if (out.length < 5) search(c).slice(0, 5 - out.length + 3).forEach(v => { if (out.length < 5) add(v); });
    vcache.set(ck, out);
    return out;
  }
  function search(c) {
    const ivs = Q[c.q], tones = new Set(ivs.map(i => mod(c.pc + i)));
    const need = ivs.filter(i => !(ivs.length > 3 && i === 7) && !(ivs.length > 5 && i === 14) && !(ivs.length > 5 && i === 0)).map(i => mod(c.pc + i));
    const found = [];
    for (let base = 1; base <= 9; base++) {
      const opt = TUNE.map(t => {
        const o = [-1];
        if (tones.has(mod(t)) || mod(t) === c.bassPc) o.push(0);
        for (let f = base; f < base + 4; f++) if (tones.has(mod(t + f)) || mod(t + f) === c.bassPc) o.push(f);
        return o;
      });
      const fr = [];
      const rec = s => {
        if (s === 6) {
          const snd = fr.map((f, i) => f < 0 ? null : mod(TUNE[i] + f)).filter(x => x !== null);
          if (snd.length < (ivs.length < 3 ? 2 : 4) || snd[0] !== c.bassPc) return;
          if (!need.every(n => snd.includes(n))) return;
          if (!tones.has(c.bassPc) && snd.slice(1).includes(c.bassPc)) return;
          const g = fingers(fr); if (g.n > 4) return;
          const p = fr.filter(f => f > 0), hi = p.length ? Math.max(...p) : 0, lo = p.length ? Math.min(...p) : 0;
          if (lo > 4 && fr.includes(0)) return;
          found.push({ fr: fr.slice(), s: lo * 1.2 + (hi - lo) * 1.5 + g.n + fr.filter(f => f < 0).length * 1.3 + (fr[5] < 0 ? 1 : 0) });
          return;
        }
        for (const f of opt[s]) {
          if (f < 0 && fr.some(x => x >= 0)) { if (s < 5) continue; }
          fr[s] = f; rec(s + 1); fr.length = s;
        }
      };
      rec(0);
    }
    const u = new Map(); found.sort((a, b) => a.s - b.s).forEach(v => { const k = v.fr.join(); if (!u.has(k)) u.set(k, v.fr); });
    return [...u.values()];
  }
  const guitarMidi = fr => fr.map((f, i) => f < 0 ? null : TUNE[i] + f).filter(x => x !== null);

  /* ---------- piano: root position and inversions ---------- */
  function pianoVoicings(name) {
    const c = parseChord(name);
    if (!c || c.q === null) return [];
    const base = 48 + c.pc, up = Q[c.q].map(i => base + i), out = [];
    const withBass = v => {
      if (c.bassPc === c.pc) return v;
      let b = 48 + c.bassPc; const v2 = v.filter(n => true);
      while (b >= Math.min(...v2)) { for (let i = 0; i < v2.length; i++) v2[i] += 12; }
      return [b, ...v2];
    };
    const n = Math.min(up.length, 4);
    for (let k = 0; k < n; k++) {
      let v = up.map((x, i) => i < k ? x + 12 : x).sort((a, b) => a - b);
      v = withBass([...new Set(v)]);
      while (Math.min(...v) >= 60) v = v.map(x => x - 12);
      out.push(v);
    }
    return out;
  }

  /* ---------- song files ---------- */
  const META = { t: 'title', st: 'artist', subtitle: 'artist', su: 'artist', bpm: 'tempo' };
  function parse(text) {
    const meta = {}, lines = []; let off = 0, tab = null, nChord = 0;
    for (const raw of text.split('\n')) {
      const start = off; off += raw.length + 1;
      const ln = raw.replace(/\r$/, ''), d = /^\s*\{\s*([a-zA-Z_]+)\s*(?::\s*(.*?))?\s*\}\s*$/.exec(ln);
      if (d) {
        const k = d[1].toLowerCase(), v = d[2] || '';
        if (/^(sot|start_of_tab)$/.test(k)) { tab = { type: 'tab', rows: [], start }; lines.push(tab); }
        else if (/^(eot|end_of_tab)$/.test(k)) tab = null;
        else if (/^(soc|start_of_chorus)$/.test(k)) lines.push({ type: 'section', text: v || 'Chorus', start });
        else if (/^(sov|start_of_verse)$/.test(k)) lines.push({ type: 'section', text: v || 'Verse', start });
        else if (/^(sob|start_of_bridge)$/.test(k)) lines.push({ type: 'section', text: v || 'Bridge', start });
        else if (/^(c|comment|ci|comment_italic)$/.test(k)) lines.push({ type: 'section', text: v, start });
        else if (!/^(eoc|eov|eob|end_of_)/.test(k)) meta[META[k] || k] = v;
        continue;
      }
      if (tab) { tab.rows.push(ln); continue; }
      if (/^#/.test(ln)) continue;
      if (!ln.trim()) { lines.push({ type: 'blank', start }); continue; }
      const chunks = []; let last = 0, cur = null, m; const re = /\[([^\[\]]+)\]/g;
      const push = (a, b) => { if (cur || b > a) chunks.push({ chord: cur, text: ln.slice(a, b), start: start + a }); };
      while ((m = re.exec(ln))) {
        push(last, m.index);
        const p = /^(.*?)(?::(\d+(?:\.\d+)?))?$/.exec(m[1]);
        cur = { name: p[1].trim(), beats: p[2] ? +p[2] : null, start: start + m.index, end: start + re.lastIndex, i: nChord++ };
        last = re.lastIndex;
      }
      push(last, ln.length);
      lines.push({ type: 'lyric', chunks, start });
    }
    while (lines.length && lines[0].type === 'blank') lines.shift();
    while (lines.length && lines[lines.length - 1].type === 'blank') lines.pop();
    return { meta, lines };
  }
  const barBeats = meta => Math.max(1, parseInt(meta.time, 10) || 4);
  const tempoOf = meta => Math.min(300, Math.max(20, parseFloat(meta.tempo) || 90));
  const capoOf = meta => Math.min(11, Math.max(0, parseInt(meta.capo, 10) || 0));

  function timeline(song) {
    const bar = barBeats(song.meta), def = parseFloat(song.meta.chord_beats) || bar, ev = []; let t = 0, chord = null;
    song.lines.forEach((l, li) => {
      const add = (dur, c) => { ev.push({ beat: t, dur, line: li, chord: c, name: c ? c.name : chord }); t += dur; };
      if (l.type === 'tab') {
        const r = l.rows.find(x => x.includes('|')); add(bar * Math.max(1, r ? (r.match(/\|+/g) || []).length - 1 : 1), null);
      } else if (l.type === 'lyric') {
        const cs = l.chunks.filter(x => x.chord);
        if (!cs.length) add(def, null);
        cs.forEach(x => { chord = x.chord.name; add(x.chord.beats || def, x.chord); });
      }
    });
    return { events: ev, total: t, bar };
  }

  function guessKey(names) {
    const cs = names.map(parseChord).filter(c => c && c.q !== null);
    if (!cs.length) return null;
    const minor = c => /^m(?!aj)/.test(c.q) || c.q.startsWith('dim');
    let best = null;
    for (let k = 0; k < 12; k++) for (const mi of [false, true]) {
      const set = mi ? { 0: 'm', 3: 'M', 5: 'm', 7: 'mM', 8: 'M', 10: 'M' } : { 0: 'M', 2: 'm', 4: 'm', 5: 'M', 7: 'M', 9: 'm' };
      const ok = c => (set[mod(c.pc - k)] || '').includes(minor(c) ? 'm' : 'M');
      const ton = c => c.pc === k && minor(c) === mi;
      let s = cs.filter(ok).length / cs.length * 10 + cs.filter(ton).length / cs.length * 3;
      if (ton(cs[0])) s += 1.5; if (ton(cs[cs.length - 1])) s += 2;
      if (!best || s > best.s) best = { s, key: (mi ? KEY_MIN : KEY_MAJ)[k] };
    }
    return best.key;
  }
  const chordNames = song => song.lines.flatMap(l => l.type === 'lyric' ? l.chunks.filter(c => c.chord).map(c => c.chord.name) : []);
  const keyOf = song => (song.meta.key && parseChord(song.meta.key) ? song.meta.key : guessKey(chordNames(song)));

  function setMeta(text, key, val) {
    val = String(val ?? '').replace(/[{}\n\r]/g, ' ').trim();
    const ls = text.split('\n');
    const i = ls.findIndex(l => { const d = /^\s*\{\s*([a-zA-Z_]+)\s*:/.exec(l); return d && (META[d[1].toLowerCase()] || d[1].toLowerCase()) === key; });
    if (i >= 0) { if (val) ls[i] = `{${key}: ${val}}`; else ls.splice(i, 1); }
    else if (val) { let at = 0; while (at < ls.length && /^\s*\{\s*(title|artist|key|tempo|time|capo|chord_beats|link)\s*:/i.test(ls[at])) at++; ls.splice(at, 0, `{${key}: ${val}}`); }
    return ls.join('\n');
  }
  const token = (name, beats) => `[${name}${beats ? ':' + beats : ''}]`;
  const clean = n => String(n).replace(/[\[\]{}:\n]/g, '').trim();
  const replaceRange = (t, a, b, s) => t.slice(0, a) + s + t.slice(b);
  function moveChord(text, c, dir) {
    const tok = text.slice(c.start, c.end), rest = replaceRange(text, c.start, c.end, '');
    let p = c.start;
    if (dir > 0) {
      if (p >= rest.length || rest[p] === '\n') return null;
      if (rest[p] === '[') p = rest.indexOf(']', p) + 1; else p++;
    } else {
      if (p === 0 || rest[p - 1] === '\n') return null;
      if (rest[p - 1] === ']') p = rest.lastIndexOf('[', p - 1); else p--;
    }
    return { text: replaceRange(rest, p, p, tok), at: p };
  }

  /* ---------- pasted text (chords above lyrics) -> song file ---------- */
  const LAT = { Do: 'C', 'Ré': 'D', Re: 'D', Mi: 'E', Fa: 'F', Sol: 'G', La: 'A', Si: 'B' };
  function readToken(tok) {
    const t = tok.replace(/^[(|]+|[)|,*]+$/g, '');
    if (isChord(t)) return t;
    const m = /^(Do|Ré|Re|Mi|Fa|Sol|La|Si)([#b♯♭]?)([^\/]*)(?:\/(Do|Ré|Re|Mi|Fa|Sol|La|Si)([#b]?))?$/.exec(t);
    if (m) { const n = LAT[m[1]] + m[2] + m[3] + (m[4] ? '/' + LAT[m[4]] + m[5] : ''); if (isChord(n)) return n; }
    return /^N\.?C\.?$/i.test(t) ? 'N.C.' : null;
  }
  const FILL = /^(\|+:?|:?\|+|\(?x\d+\)?|\(?\d+x\)?|-+|–|%|\/+|\.+)$/i;
  function chordLine(l) {
    const t = l.trim().split(/\s+/); if (!l.trim()) return false;
    let n = 0; for (const x of t) { if (readToken(x)) n++; else if (!FILL.test(x)) return false; }
    return n > 0;
  }
  const tabLine = l => /^\s*[eEBGDAbgda][#b]?\s*[|:]?[-|].*-.*$/.test(l) && (l.match(/-/g) || []).length > 3;
  const SECT = /^\(?(intro|verse|couplet|refrain|chorus|pre-?chorus|pr[ée]-?refrain|pont|bridge|outro|solo|interlude|instrumental|coda|hook|ending|final|fin|break)\b[\s\d.()x-]*:?\s*$/i;

  function convert(src, given = {}) {
    let ls = src.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').replace(/[\u200b\ufeff]/g, '').split('\n')
      .map(l => { let o = ''; for (const ch of l) o += ch === '\t' ? ' '.repeat(8 - o.length % 8) : ch; return o.replace(/\s+$/, ''); });
    const meta = {}, out = [];
    ls = ls.flatMap(l => {
      const s = /^\s*\[([^\]]+)\]\s*(.*)$/.exec(l);
      if (s && !isChord(s[1].replace(/:\d+(\.\d+)?$/, '')) && !/^N\.?C/i.test(s[1])) return ['{comment: ' + s[1].replace(/[{}]/g, '') + '}', ...(s[2] ? [s[2]] : [])];
      return [l];
    });
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i]; let m;
      if ((m = /^\s*\{\s*(title|t|artist|subtitle|st|key|tempo|bpm|time|capo|chord_beats|link)\s*:\s*(.*?)\s*\}\s*$/i.exec(l))) { const k = m[1].toLowerCase(); meta[META[k] || k] = m[2]; continue; }
      if (/^\s*\{/.test(l)) { out.push(l.trim()); if (/^\s*\{(sot|start_of_tab)/i.test(l)) while (++i < ls.length) { out.push(ls[i]); if (/^\s*\{(eot|end_of_tab)/i.test(ls[i])) break; } continue; }
      if ((m = /^\s*capo\b\D{0,12}(\d{1,2})/i.exec(l))) { meta.capo ??= m[1]; continue; }
      if (/^\s*(no capo|capo\s*:?\s*(no|none|0)\b)/i.test(l)) continue;
      if ((m = /^\s*(?:key|tonalit[ée])\s*:\s*([A-G][#b]?m?)\b/i.exec(l))) { meta.key ??= m[1]; continue; }
      if ((m = /^\s*(?:tempo|bpm)\s*[:=]?\s*(\d{2,3})\b/i.exec(l) || /^\s*(\d{2,3})\s*bpm\s*$/i.exec(l))) { meta.tempo ??= m[1]; continue; }
      if (SECT.test(l)) { out.push(`{comment: ${l.trim().replace(/:$/, '')}}`); continue; }
      if (tabLine(l)) { out.push('{start_of_tab}'); while (i < ls.length && tabLine(ls[i])) out.push(ls[i++]); i--; out.push('{end_of_tab}'); continue; }
      if (chordLine(l)) {
        const nx = ls[i + 1];
        const lyric = nx !== undefined && nx.trim() && !chordLine(nx) && !tabLine(nx) && !SECT.test(nx) && !/^\s*[\[{]/.test(nx);
        if (lyric) {
          let t = nx.replace(/\[([^\]]*)\]/g, '($1)'); const toks = [...l.matchAll(/\S+/g)].map(x => [x.index, readToken(x[0])]).filter(x => x[1]);
          t = t.padEnd(toks[toks.length - 1][0]);
          for (const [at, n] of toks.reverse()) t = t.slice(0, at) + `[${n}]` + t.slice(at);
          out.push(t.replace(/\s+$/, '')); i++;
        } else out.push(l.trim().split(/\s+/).map(x => { const n = readToken(x); return n ? `[${n}]` : x; }).join(' '));
        continue;
      }
      out.push(l.replace(/\[([^\]]*)\]/g, (a, b) => isChord(b.replace(/:\d+(\.\d+)?$/, '')) || /^N\.?C/i.test(b) ? a : `(${b})`));
    }
    const all = { ...meta, ...Object.fromEntries(Object.entries(given).filter(([, v]) => v)) };
    const head = ['title', 'artist', 'key', 'tempo', 'time', 'capo', 'chord_beats', 'link'].filter(k => all[k]).map(k => `{${k}: ${String(all[k]).replace(/[{}\n]/g, ' ').trim()}}`);
    return head.join('\n') + '\n\n' + out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  return { Q, TUNE, mod, parseChord, isChord, transpose, transposeKey, usesFlats, latin, chordNotes, guitarVoicings, guitarMidi, fingers, pianoVoicings,
    parse, timeline, guessKey, chordNames, keyOf, barBeats, tempoOf, capoOf, setMeta, token, clean, replaceRange, moveChord, convert };
})();
if (typeof module !== 'undefined') module.exports = Music;
