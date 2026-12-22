// Race extras: the list of tracks, codes, and drawing your own track.
(function () {
  const U = window.UG, h = U.h, S = U.store, R = U.race, KEY = 'unblocked-games-race-maker';
  const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
  function pop(...kids) { const d = h('dialog', { class: 'dialog wide', onclose: () => d.remove() }, kids); document.body.append(d); d.showModal(); d.scrollTop = 0; return d; }
  const btn = (text, fn, off, main) => h('button', { type: 'button', class: 'btn' + (main ? ' main' : ''), disabled: !!off, onclick: fn }, text), small = (text, fn, off) => h('button', { type: 'button', class: 'btn small', disabled: !!off, onclick: fn }, text);

  // Checks a track that came from somewhere else. Gives back a safe copy, or null.
  function clean(d) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.pts) || d.pts.length < 6 || d.pts.length > 48 || !d.pts.every(p => Array.isArray(p) && whole(p[0], 8, 232) && whole(p[1], 8, 142))) return null;
    return { name: String(d.name || 'Track').slice(0, 30), look: whole(d.look, 0, 4) ? d.look : 0, laps: whole(d.laps, 1, 5) ? d.laps : 3, pts: d.pts.map(p => [p[0], p[1]]), things: (Array.isArray(d.things) ? d.things : []).filter(q => Array.isArray(q) && whole(q[0], 0, 2) && whole(q[1], 0, 999) && whole(q[2], -9, 9)).slice(0, 20).map(q => [q[0], q[1], q[2]]) };
  }
  const START = R.TRACKS[0], sig = d => JSON.stringify([d.look, d.laps, d.pts, d.things]);
  function load() { let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { } const c = clean(d) || clean(START); return { ...c, name: String(d.name || '').slice(0, 30), author: String(d.author || '').slice(0, 24), beaten: d.beaten || '', sent: d.sent || '', codes: Array.isArray(d.codes) ? d.codes : [] }; }
  const store = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { } };
  const item = r => { const T = clean({ ...r.data, name: r.name }); return T && { key: r.id, name: r.name, by: r.author, code: r.code, T }; };
  async function list() { return S.db ? must(await S.db.from('race_tracks').select('id,code,name,author,data').order('created_at').limit(500)).map(item).filter(Boolean) : []; }
  async function find(code) { if (!S.db) throw new Error('Codes need the internet.'); const r = must(await S.db.from('race_tracks').select('id,code,name,author,data').eq('code', code).maybeSingle()); return r && item(r); }

  // A tiny map of a track for the list.
  function map(T) { const cv = h('canvas', { width: 96, height: 60, class: 'race-dot', 'aria-hidden': 'true' }), c = cv.getContext('2d'), L = R.LOOKS[T.look]; c.fillStyle = L.ground; c.fillRect(0, 0, 96, 60); c.scale(.04, .04); c.beginPath(); R.road(T).mid.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath(); c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.lineWidth = 190; c.stroke(); c.strokeStyle = L.road; c.lineWidth = 120; c.stroke(); return cv; }
  function pick(game) {
    const code = h('input', { class: 'track-code', inputmode: 'numeric', autocomplete: 'off', maxlength: 4, placeholder: 'Code', 'aria-label': 'Track code' }), err = h('p', { class: 'err', role: 'alert' }), rows = h('ul', { class: 'track-list' }), codes = load().codes; let extra = [];
    const d = pop(h('div', { class: 'track-top' }, h('h2', null, 'Pick a track'), h('form', { class: 'track-find', onsubmit: async e => {
      e.preventDefault(); err.textContent = ''; const v = code.value.trim(); if (!v) return code.focus(); try { const it = await find(v); if (!it) { err.textContent = 'No track has that code.'; return; } d.close(); game.play(it); } catch (x) { err.textContent = x.message; }
    } }, code, h('button', { class: 'btn main' }, 'Use code'))), err, rows, h('div', { class: 'track-make' }, h('h3', null, 'Want your own track?'), h('p', null, 'Draw it with your mouse or finger, then race on it.'), btn('Draw a track', () => { d.close(); build(game); }, false, true)), h('div', { class: 'row end' }, btn('Close', () => d.close())));
    const row = (it, facts) => h('li', null, h('button', { type: 'button', class: 'track race-track', onclick: () => { d.close(); game.play(it); } }, map(it.T), h('b', null, it.name), h('span', null, facts.filter(Boolean).join(' · '))),
      it.code && S.staff() && small('Delete', () => U.tryIt(async () => { if (!await U.ask('Delete this track?', '"' + it.name + '" will be gone for good.', 'Delete it')) return; if (!must(await S.db.from('race_tracks').delete().eq('id', it.key).select('id')).length) throw new Error('That didn\'t work. Sign in again and retry.'); U.toast('Track deleted.'); extra = await list(); draw(); })));
    const laps = T => T.laps + (T.laps === 1 ? ' lap' : ' laps');
    function draw() { rows.replaceChildren(...[...R.TRACKS.map((T, i) => row({ key: i, name: T.name, T }, [laps(T)])), extra.length > 0 && h('li', { class: 'track-head' }, h('h3', null, 'Tracks people drew')), ...extra.map(it => row(it, ['by ' + (it.by || 'someone'), laps(it.T), (S.staff() || codes.includes(it.code)) && 'Code ' + it.code]))].filter(Boolean)); }
    draw(); list().then(q => { extra = q; if (d.open) draw(); }).catch(() => { if (d.open) err.textContent = 'Tracks other people drew didn\'t load. Check your internet.'; });
  }

  // Turns a wobbly drawn line into a smooth loop of points. Gives back null when it's too small.
  function smooth(raw) {
    let len = 0; const n0 = raw.length; if (n0 < 8) return null; const at = raw.map((p, i) => { const s = len, q = raw[(i + 1) % n0]; len += Math.hypot(q[0] - p[0], q[1] - p[1]); return s; }); if (len < 260) return null;
    const n = Math.max(12, Math.min(44, Math.round(len / 17))); let P = [], j = 0; for (let i = 0; i < n; i++) { const s = i * len / n; while (j + 1 < n0 && at[j + 1] <= s) j++; const p = raw[j], q = raw[(j + 1) % n0], e = (j + 1 < n0 ? at[j + 1] : len) - at[j], t = e ? (s - at[j]) / e : 0; P.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    for (let k = 0; k < 3; k++) P = P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n]; return [(a[0] + b[0] + p[0] * 2) / 4, (a[1] + b[1] + p[1] * 2) / 4]; });
    P = P.map(([x, y]) => [Math.max(12, Math.min(228, Math.round(x))), Math.max(12, Math.min(138, Math.round(y)))]); const xs = P.map(p => p[0]), ys = P.map(p => p[1]); return Math.max(...xs) - Math.min(...xs) < 40 || Math.max(...ys) - Math.min(...ys) < 34 ? null : P;
  }
  function build(game) {
    const d = load(), undo = []; let tool = 'road', raw = null, T; const TOOLS = [['road', 'Draw the road'], [0, 'Boost'], [1, 'Oil'], [2, 'Cone'], ['rub', 'Erase']];
    const cv = h('canvas', { class: 'race-draw', width: 960, height: 600, role: 'img', 'aria-label': 'Draw your track here' }), c = cv.getContext('2d'), name = h('input', { maxlength: 30, value: d.name, oninput: () => { d.name = name.value; store(d); } }), author = h('input', { maxlength: 24, value: d.author, oninput: () => { d.author = author.value; store(d); } });
    const tools = h('div', { class: 'chips' }), looks = h('div', { class: 'chips' }), laps = h('div', { class: 'chips' }), err = h('p', { class: 'err', role: 'alert' }), tell = h('p', { class: 'small-text', role: 'status' }), hint = h('p', null);
    const test = btn('Drive it', () => { store(d); box.close(); game.play({ key: 'test', test: true, name: d.name.trim() || 'Your track', T: clean({ ...d, name: d.name.trim() || 'Your track' }) }); }, false, true), send = btn('Upload', () => upload(), false, true), back = small('Undo', () => { Object.assign(d, JSON.parse(undo.pop())); store(d); refresh(); });
    const box = pop(h('h2', null, 'Draw a track'), h('div', { class: 'track-names' }, h('label', null, 'Track name (if you want)', name), h('label', null, 'Your name (if you want)', author)), tools, hint, cv, h('div', { class: 'row' }, back), h('h3', null, 'Place'), looks, h('h3', null, 'Laps'), laps, err, tell, h('div', { class: 'row end' }, btn('Close', () => box.close()), test, send));
    function change(fn) { undo.push(JSON.stringify({ look: d.look, laps: d.laps, pts: d.pts, things: d.things })); if (undo.length > 60) undo.shift(); fn(); store(d); refresh(); }
    const chips = (row, all, now, fn) => row.replaceChildren(...all.map(([v, t]) => { const b = small(t, () => fn(v)); b.setAttribute('aria-pressed', String(v === now)); return b; }));
    function draw() {
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(T.pic, 0, 0, 960, 600); const s = T.mid[0], e = T.mid[Math.min(T.n - 1, 14)]; c.scale(.4, .4); c.strokeStyle = '#ffd23f'; c.lineWidth = 14; c.lineCap = 'round'; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(e.x, e.y); const a = e.a; c.moveTo(e.x - Math.cos(a - .6) * 40, e.y - Math.sin(a - .6) * 40); c.lineTo(e.x, e.y); c.lineTo(e.x - Math.cos(a + .6) * 40, e.y - Math.sin(a + .6) * 40); c.stroke();
      if (raw) { c.fillStyle = 'rgba(29,27,58,.45)'; c.fillRect(0, 0, 2400, 1500); c.strokeStyle = '#fff'; c.lineWidth = 60; c.lineJoin = 'round'; c.beginPath(); raw.forEach(([x, y], i) => i ? c.lineTo(x * 10, y * 10) : c.moveTo(x * 10, y * 10)); c.stroke(); }
    }
    function refresh() {
      T = R.road(clean({ ...d, name: 'x' })); T.pic = R.paint(T, .4); chips(tools, TOOLS, tool, v => { tool = v; refresh(); }); chips(looks, R.LOOKS.map((q, i) => [i, q.name]), d.look, v => change(() => { d.look = v; })); chips(laps, [1, 2, 3, 4, 5].map(n => [n, String(n)]), d.laps, v => change(() => { d.laps = v; }));
      hint.textContent = tool === 'road' ? 'Drag on the picture to draw one big loop. It becomes your road.' : tool === 'rub' ? 'Tap something on the road to take it off.' : 'Tap the road to put one down.'; back.disabled = !undo.length;
      const won = d.beaten === sig(d), sent = d.sent === sig(d); send.disabled = !won || sent; test.classList.toggle('main', !won); test.textContent = won ? 'Drive it again' : 'Drive it'; tell.textContent = sent ? 'This track is uploaded. Change it to make another one.' : won ? 'You finished it! Ready to upload.' : 'Drive it to the finish, then you can upload it.'; draw();
    }
    const spot = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 240, (e.clientY - r.top) / r.height * 150]; };
    cv.addEventListener('pointerdown', e => {
      e.preventDefault(); err.textContent = ''; const [x, y] = spot(e); if (tool === 'road') { raw = [[x, y]]; try { cv.setPointerCapture(e.pointerId); } catch { } return draw(); }
      if (tool === 'rub') { let best = 7, hit = -1; T.things.forEach((q, i) => { const s = Math.hypot(q.x / 10 - x, q.y / 10 - y); if (s < best) { best = s; hit = i; } }); if (hit >= 0) change(() => { d.things.splice(hit, 1); }); return; }
      let best = 1e9, at = 0; T.mid.forEach((p, i) => { const s = Math.hypot(p.x - x * 10, p.y - y * 10); if (s < best) { best = s; at = i; } }); if (best > 90) { err.textContent = 'Tap on the road.'; return; } if (at < 24 || at > T.n - 16) { err.textContent = 'That\'s too close to the start line.'; return; } if (d.things.length >= 20) { err.textContent = 'A track can have 20 things on it.'; return; }
      const p = T.mid[at], o = Math.max(-9, Math.min(9, Math.round((-(x * 10 - p.x) * Math.sin(p.a) + (y * 10 - p.y) * Math.cos(p.a)) / 6))); change(() => { d.things.push([tool, Math.min(999, Math.ceil(at / T.n * 1000)), o || 0]); });
    });
    cv.addEventListener('pointermove', e => { if (!raw) return; const p = spot(e), q = raw[raw.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 2 && raw.length < 900) { raw.push(p); draw(); } });
    const up = () => { if (!raw) return; const pts = smooth(raw); raw = null; if (!pts) { err.textContent = 'Draw a bigger loop, all the way around.'; return draw(); } change(() => { d.pts = pts; d.things = []; }); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    async function upload() {
      err.textContent = ''; send.disabled = true;
      try {
        if (!S.db) throw new Error('Uploading needs the internet.'); const code = must(await S.db.rpc('send_race_track', { name: d.name.trim(), author: d.author.trim(), track: { look: d.look, laps: d.laps, pts: d.pts, things: d.things } })); d.sent = sig(d); d.codes = [code, ...d.codes].slice(0, 100); store(d);
        box.replaceChildren(h('h2', null, 'Your track is up!'), h('p', null, 'This is its code. Friends can type it in under Tracks. Everyone can also find it in the list.'), h('p', { class: 'big-code' }, code), h('div', { class: 'row end' }, btn('Done', () => box.close(), false, true)));
      } catch (e) { err.textContent = e.message; refresh(); }
    }
    refresh();
  }
  // Called when someone finishes a drive on their own track.
  function beaten(T) { const d = load(); if (sig(d) === sig(T)) { d.beaten = sig(d); store(d); } }

  U.raceMaker = { clean, pick, build, beaten, list, smooth };
})();
