// Squish Drive extras: the list of courses, building a parkour, and making your own squishies.
(function () {
  const U = window.UG, h = U.h, S = U.store, Q = U.squish, KEY = 'unblocked-games-squish-maker', N = Q.COLS;
  const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const hex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v), num = (v, a, b, or) => Number.isFinite(+v) ? Math.max(a, Math.min(b, Math.round(+v))) : or;
  function pop(...kids) { const d = h('dialog', { class: 'dialog wide', onclose: () => d.remove() }, kids); document.body.append(d); d.showModal(); d.scrollTop = 0; return d; }
  const btn = (text, fn, off, main) => h('button', { type: 'button', class: 'btn' + (main ? ' main' : ''), disabled: !!off, onclick: fn }, text), small = (text, fn, off) => h('button', { type: 'button', class: 'btn small', disabled: !!off, onclick: fn }, text);

  /* ---------- squishies people make ---------- */

  const DECOR = { none: 'Plain', beads: 'Beads', stars: 'Stars', sprinkle: 'Sprinkles', bubble: 'Bubbles', foam: 'Foam', sand: 'Sand', ice: 'Ice' };
  // Checks a saved squishy and turns it into one the game can use. Anything odd is fixed or refused.
  function kind(d) {
    if (!d || typeof d !== 'object' || !hex(d.col) || !hex(d.dark) || !Array.isArray(d.hs) || d.hs.length !== N) return null;
    const data = { name: String(d.name || '').trim().slice(0, 20) || 'My squishy', col: d.col, dark: d.dark, w: num(d.w, 28, 80, 54), h: num(d.h, 20, 76, 54), rise: num(d.rise, 1, 30, 12), wob: num(d.wob, 0, 10, 3), sound: num(d.sound, 0, Q.SOUNDS - 1, 0), decor: Object.hasOwn(DECOR, d.decor) ? d.decor : 'none', face: d.face ? 1 : 0, hs: d.hs.map(v => num(v, 0, 100, 0)) };
    let id = 7; for (const ch of JSON.stringify(data)) id = (id * 31 + ch.codePointAt(0)) % 2147483647;
    return { id: 'my-' + id, data, name: data.name, col: data.col, dark: data.dark, w: data.w, h: data.h, rise: data.rise / 10, wob: data.wob / 10, sound: data.sound, face: data.face, spots: data.decor === 'none' ? undefined : data.decor, bits: data.decor !== 'none', shape: u => { const f = Math.max(0, Math.min(N - 1.001, (u + 1) / 2 * (N - 1))), i = Math.floor(f); return (data.hs[i] + (data.hs[i + 1] - data.hs[i]) * (f - i)) / 100; } };
  }
  const SHAPES = { Round: 0, Bun: 2, Cube: 4, Cat: 6, Cloud: 8, Castle: 9, Pile: 3, Bumpy: 1 };
  const shapeOf = i => Array.from({ length: N }, (_, c) => Math.round(Math.max(0, Math.min(1, Q.KINDS[i].shape(c / (N - 1) * 2 - 1))) * 100));

  function load() {
    let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { } const c = clean(d.parts ? d : { look: 0, parts: START });
    return { ...c, name: String(d.name || '').slice(0, 30), author: String(d.author || '').slice(0, 24), beaten: d.beaten || '', sent: d.sent || '', codes: Array.isArray(d.codes) ? d.codes : [], made: (Array.isArray(d.made) ? d.made : []).filter(kind).slice(0, 40) };
  }
  const store = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } };
  const mine = () => load().made.map(kind);
  const picture = k => { const cv = h('canvas', { width: 108, height: 88, 'aria-hidden': 'true' }), c = cv.getContext('2d'); new Q.Squishy(k, 0); c.translate(54, 78); const s = Math.min(46 / k.w, 66 / k.h); c.scale(s, s); new Q.Squishy(k, 0).drawAt(c, 0); return cv; };

  function squishy(game, at = -1) {
    const saved = load(), was = saved.made[at], d = was ? kind(was).data : { name: '', col: '#7ec8ff', dark: '#3f7fd6', w: 56, h: 58, rise: 12, wob: 4, sound: Math.floor(Math.random() * Q.SOUNDS), decor: 'none', face: 1, hs: shapeOf(0) };
    const view = h('canvas', { class: 'sq-view', width: 400, height: 240, role: 'img', 'aria-label': 'Your squishy. Press on it to squish it.' }), c = view.getContext('2d'), draw = h('canvas', { class: 'sq-shape', width: 400, height: 240, role: 'img', 'aria-label': 'Draw the shape here' }), k2 = draw.getContext('2d');
    let s, press = null, raf = 0, last = 0, comp = 0, demo = 0; const Z = 2.1, GY = 200;
    const remake = () => { s = new Q.Squishy(kind(d), 0); shape(); };
    const hear = (n = 1) => { const v = Q.speaker(); if (v) v.play(d.sound, n, 0); };
    function shape() { k2.clearRect(0, 0, 400, 240); k2.fillStyle = d.col; k2.beginPath(); k2.moveTo(20, 225); d.hs.forEach((v, i) => k2.lineTo(20 + i * 360 / (N - 1), 225 - v * 2)); k2.lineTo(380, 225); k2.fill(); k2.strokeStyle = d.dark; k2.lineWidth = 4; k2.beginPath(); d.hs.forEach((v, i) => k2.lineTo(20 + i * 360 / (N - 1), 225 - v * 2)); k2.stroke(); }
    function frame(now) {
      if (!box.open) return; raf = requestAnimationFrame(frame); const dt = Math.min(.04, (now - (last || now)) / 1000); last = now; let p = press;
      if (demo > 0) { demo -= dt; p = { x: 0, y: Math.max(4, d.h * Math.abs(demo - .5) * 1.8) }; }
      for (let i = 0; i < 4; i++) comp += s.step(dt / 4, p ? x => { const q = Math.abs(x - p.x); return q < 26 ? p.y + 26 - Math.sqrt(676 - q * q) : 1e9; } : null);
      if (comp > .035) { hear(Math.min(1, comp * 5)); comp = 0; } else comp *= Math.exp(-dt * 2);
      c.clearRect(0, 0, 400, 240); c.fillStyle = '#ff9cc2'; c.fillRect(0, GY, 400, 40); c.save(); c.translate(200, GY); c.scale(Z, Z); s.drawAt(c, 0); if (p) { c.fillStyle = 'rgba(58,35,72,.25)'; c.beginPath(); c.arc(p.x, -p.y - 26, 26, 0, Math.PI * 2); c.fill(); } c.restore();
    }
    const spot = (e, el) => { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 400, (e.clientY - r.top) / r.height * 240]; };
    const hold = (el, move, up) => { let on = false; el.addEventListener('pointerdown', e => { e.preventDefault(); on = true; try { el.setPointerCapture(e.pointerId); } catch { } move(...spot(e, el), true); }); el.addEventListener('pointermove', e => { if (on) move(...spot(e, el)); }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { on = false; if (up) up(); }); };
    hold(view, (x, y) => { press = { x: (x - 200) / Z, y: Math.max(3, (GY - y) / Z) }; }, () => { press = null; });
    let from = null; hold(draw, (x, y, first) => { const i = num((x - 20) / 360 * (N - 1), 0, N - 1, 0), v = num((225 - y) / 2, 0, 100, 0); if (first || !from) from = [i, v]; const [a, b] = from, n = Math.max(1, Math.abs(i - a)); for (let q = 0; q <= n; q++) d.hs[Math.round(a + (i - a) * q / n)] = Math.round(b + (v - b) * q / n); from = [i, v]; remake(); }, () => { from = null; });

    const pressed = (row, on) => [...row.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(on))));
    const chips = (list, now, fn) => { const row = h('div', { class: 'chips' }, list.map(([v, t]) => h('button', { type: 'button', class: 'btn', 'data-v': v, onclick: () => { fn(v); pressed(row, v); } }, t))); pressed(row, now); return row; };
    const shapes = h('div', { class: 'chips' }, Object.entries(SHAPES).map(([t, i]) => small(t, () => { d.hs = shapeOf(i); remake(); })));
    const bar = (label, key, a, b) => h('label', null, label, h('input', { type: 'range', min: a, max: b, value: d[key], oninput: e => { d[key] = +e.target.value; remake(); } }));
    const paint = (label, key) => h('label', { class: 'paint' }, label, h('input', { type: 'color', value: d[key], oninput: e => { d[key] = e.target.value; remake(); } }));
    const picked = h('b', null, ''), say = () => { picked.textContent = Q.soundName(d.sound); }, pickSound = n => { d.sound = n; say(); hear(); pressed(fams, Math.floor(n / 10)); pressed(ways, n % 10); };
    const fams = chips(Q.FAMS.map((f, i) => [i, f[1][0].toUpperCase() + f[1].slice(1)]), Math.floor(d.sound / 10), i => pickSound(i * 10 + d.sound % 10)), ways = chips(Q.WAYS.map((w, i) => [i, w.name]), d.sound % 10, i => pickSound(Math.floor(d.sound / 10) * 10 + i)); say();
    const name = h('input', { maxlength: 20, value: was ? d.name : '', oninput: () => { d.name = name.value; } }), face = h('input', { type: 'checkbox', checked: !!d.face, onchange: () => { d.face = face.checked ? 1 : 0; remake(); } }), err = h('p', { class: 'err', role: 'alert' });
    const list = saved.made.length ? h('div', null, h('h3', null, 'Your squishies'), h('div', { class: 'sq-mine' }, saved.made.map((m, i) => h('button', { type: 'button', class: 'btn', 'aria-pressed': String(i === at), onclick: () => { box.close(); squishy(game, i); } }, picture(kind(m)), m.name)))) : null;
    const box = pop(h('h2', null, was ? 'Change your squishy' : 'Make a squishy'), h('div', { class: 'sq-top' }, h('div', null, h('p', null, 'Press on it to squish it.'), view), h('div', null, h('p', null, 'Draw the shape, or pick one.'), draw)), shapes,
      h('div', { class: 'track-names' }, h('label', null, 'Name (if you want)', name), h('div', { class: 'row' }, paint('Top color', 'col'), paint('Bottom color', 'dark'), h('label', { class: 'check' }, face, 'Cute face'))),
      h('div', { class: 'sq-bars' }, bar('How wide', 'w', 28, 80), bar('How tall', 'h', 20, 76), bar('How jiggly', 'wob', 0, 10), bar('How slowly it rises', 'rise', 1, 30)),
      h('h3', null, 'Inside'), chips(Object.entries(DECOR), d.decor, v => { d.decor = v; remake(); }),
      h('h3', null, 'Sound: ', picked), h('p', null, 'There are ' + Q.SOUNDS + '. Pick what it is, then how it sounds.'), fams, ways, h('div', { class: 'row' }, small('Hear it', () => hear()), small('Surprise me', () => pickSound(Math.floor(Math.random() * Q.SOUNDS)))), list, err,
      h('div', { class: 'row end' }, was && btn('Delete', async () => { if (!await U.ask('Delete this squishy?', '"' + d.name + '" will be gone for good.', 'Delete it')) return; const n = load(); n.made.splice(at, 1); store(n); box.close(); game.changed(); }), btn('Close', () => box.close()), btn('Squish it', () => { demo = 1; }), btn('Save', () => {
        if (d.hs.reduce((a, b) => a + b, 0) < 250) { err.textContent = 'It\'s too flat. Draw a bigger shape.'; return; } const n = load(); if (!was && n.made.length >= 40) { err.textContent = 'You can keep 40 squishies. Delete one first.'; return; }
        const done = kind(d).data; if (was) n.made[at] = done; else n.made.push(done); if (!store(n)) { err.textContent = 'This browser is out of space for saving.'; return; } box.close(); U.toast('Saved. "' + done.name + '" will pop up in your parkours now.'); game.changed();
      }, false, true)));
    box.addEventListener('close', () => cancelAnimationFrame(raf)); remake(); raf = requestAnimationFrame(frame);
  }

  /* ---------- parkours people build ---------- */

  // Each piece: size 0-2, height -2 to 2 (up is plus), squishies 0-3 (1 on it, 2 in the jump before it).
  const PIECES = {
    plat: ['Platform', (s, y, t) => [['p', [80, 100, 125][s], y, [190, 150, 115][s], t]]],
    crumb: ['Crumbling step', (s, y, t) => [['c', [85, 100, 120][s], y, [100, 80, 60][s], t]]],
    slide: ['Sliding step', (s, y, t) => [['m', [120, 140, 150][s], y, [110, 90, 70][s], [60, 80, 100][s], 'x', t]]],
    lift: ['Lift', (s, y, t) => [['m', [100, 115, 130][s], y, [110, 90, 70][s], [40, 60, 80][s], 'y', t]]],
    bounce: ['Bouncy pad', (s, y, t) => [['b', [50, 80, 110][s], y], ['p', 70, [-140, -170, -200][s], 150, t]]],
    cp: ['Checkpoint', () => [['p', 90, 0, 150, 0], ['cp']], 2],
  };
  const START = [['plat', 0, 0, 1], ['plat', 1, 1, 2], ['cp', 1, 0, 0], ['bounce', 0, 0, 1], ['plat', 1, -1, 3]], LOOKS = ['Pink', 'Mint', 'Blue', 'Clouds', 'Night'], SIZES = ['easy', 'medium', 'hard'];
  const clean = d => ({ look: Q.COURSES[d && d.look] ? +d.look : 0, parts: (d && Array.isArray(d.parts) ? d.parts : []).filter(p => Array.isArray(p) && Object.hasOwn(PIECES, p[0])).slice(0, 50).map(p => [p[0], num(p[1], 0, 2, 1), num(p[2], -2, 2, 0), num(p[3], 0, 3, 1)]) });
  function expand(data, name) { const d = clean(data), steps = []; d.parts.forEach(([k, s, y, t], i) => PIECES[k][1](s, -y * 35, t).forEach(q => { q.from = i; steps.push(q); })); return { ...Q.COURSES[d.look], name, steps, toys: (Array.isArray(data.toys) ? data.toys : []).slice(0, 6).map(kind).filter(Boolean) }; }
  const sig = d => JSON.stringify([d.look, d.parts]);
  const item = r => ({ key: r.id, name: r.name, by: r.author, code: r.code, C: expand(r.data, r.name) });
  async function list() { return S.db ? must(await S.db.from('squish_courses').select('id,code,name,author,data').order('created_at').limit(500)).map(item) : []; }
  async function find(code) { if (!S.db) throw new Error('Codes need the internet.'); const r = must(await S.db.from('squish_courses').select('id,code,name,author,data').eq('code', code).maybeSingle()); return r && item(r); }

  function pick(game) {
    const code = h('input', { class: 'track-code', inputmode: 'numeric', autocomplete: 'off', maxlength: 4, placeholder: 'Code', 'aria-label': 'Course code' }), err = h('p', { class: 'err', role: 'alert' }), rows = h('ul', { class: 'track-list' }), codes = load().codes; let extra = [];
    const d = pop(h('div', { class: 'track-top' }, h('h2', null, 'Pick a course'), h('form', { class: 'track-find', onsubmit: async e => {
      e.preventDefault(); err.textContent = ''; const v = code.value.trim(); if (!v) return code.focus(); try { const it = await find(v); if (!it) { err.textContent = 'No parkour has that code.'; return; } d.close(); game.play(it); } catch (x) { err.textContent = x.message; }
    } }, code, h('button', { class: 'btn main' }, 'Play code'))), err, rows, h('div', { class: 'track-make' }, h('h3', null, 'Want your own?'), h('p', null, 'Build a parkour, beat it, and everyone can play it.'), h('div', { class: 'row' }, btn('Build a parkour', () => { d.close(); build(game); }, false, true), btn('Make a squishy', () => { d.close(); squishy(game); }))),
      h('div', { class: 'row end' }, btn('Close', () => d.close())));
    const row = (it, open, facts) => h('li', null, h('button', { type: 'button', class: 'track', disabled: !open, onclick: () => { d.close(); game.play(it); } }, h('i', { style: 'background:' + it.C.side + ';border-color:' + it.C.top }), h('b', null, it.name), h('span', null, facts.filter(Boolean).join(' · '))),
      it.code && S.staff() && small('Delete', () => U.tryIt(async () => { if (!await U.ask('Delete this parkour?', '"' + it.name + '" will be gone for good.', 'Delete it')) return; if (!must(await S.db.from('squish_courses').delete().eq('id', it.key).select('id')).length) throw new Error('That didn\'t work. Sign in again and retry.'); U.toast('Parkour deleted.'); extra = await list(); draw(); })));
    function draw() { rows.replaceChildren(...[...Q.COURSES.map((C, i) => row({ key: i, name: C.name, C: undefined, ...{ C } }, i <= game.open(), [i > game.open() ? 'Beat the one before to open it' : i < game.open() ? 'Beaten' : 'Not beaten yet'])), extra.length > 0 && h('li', { class: 'track-head' }, h('h3', null, 'Parkours people built')), ...extra.map(it => row(it, true, ['by ' + (it.by || 'someone'), it.C.toys.length && 'Has ' + it.C.toys.length + (it.C.toys.length === 1 ? ' homemade squishy' : ' homemade squishies'), (S.staff() || codes.includes(it.code)) && 'Code ' + it.code]))].filter(Boolean)); }
    draw(); list().then(q => { extra = q; if (d.open) draw(); }).catch(() => { if (d.open) err.textContent = 'Parkours other people built didn\'t load. Check your internet.'; });
  }

  function build(game) {
    const d = load(), undo = []; let at = d.parts.length - 1, world; const scale = .5, VW = 800 / scale, VH = 280 / scale;
    const cv = h('canvas', { class: 'track-view', width: 800, height: 280, role: 'img', 'aria-label': 'Your parkour' }), c = cv.getContext('2d'), slide = h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Look along the parkour' });
    const name = h('input', { maxlength: 30, value: d.name, oninput: () => { d.name = name.value; keep(); } }), author = h('input', { maxlength: 24, value: d.author, oninput: () => { d.author = author.value; keep(); } }), picked = h('div', { class: 'row picked' }), looks = h('div', { class: 'row' }), err = h('p', { class: 'err', role: 'alert' }), tell = h('p', { class: 'small-text', role: 'status' });
    const keep = () => store({ ...load(), look: d.look, parts: d.parts, name: d.name, author: d.author, sent: d.sent, codes: d.codes });
    const test = btn('Play it', () => { keep(); box.close(); game.play({ key: 'test', test: true, name: d.name.trim() || 'Your parkour', C: expand(d, '') }); }, false, true), send = btn('Upload', () => upload(), false, true);
    const box = pop(h('h2', null, 'Build a parkour'), h('div', { class: 'track-names' }, h('label', null, 'Parkour name (if you want)', name), h('label', null, 'Your name (if you want)', author)), looks, cv, slide, picked,
      h('h3', null, 'Add a piece'), h('div', { class: 'row pieces-row' }, Object.entries(PIECES).map(([k, p]) => small(p[0], () => { if (d.parts.length >= 50) return U.toast('A parkour can have 50 pieces at most.'); change(() => { d.parts.splice(++at, 0, [k, k === 'plat' ? 1 : 0, 0, 1]); }); }))),
      h('div', { class: 'track-bike' }, h('h3', null, 'Homemade squishies'), h('p', null, d.made.length ? 'Your newest ' + (d.made.length === 1 ? 'one goes' : Math.min(6, d.made.length) + ' go') + ' in this parkour, so other people can find and squish ' + (d.made.length === 1 ? 'it.' : 'them.') : 'Make your own squishy and people can find it in your parkour.'), h('div', { class: 'row' }, small('Make a squishy', () => { keep(); box.close(); squishy({ ...game, changed: () => build(game) }); }))), err, tell, h('div', { class: 'row end' }, btn('Close', () => box.close()), test, send));
    function change(fn) { undo.push(JSON.stringify([d.look, d.parts, at])); if (undo.length > 60) undo.shift(); fn(); keep(); refresh(); }
    const most = () => Math.max(1, world.finish.x + 260 - VW + 160), left = () => -160 + slide.value / 1000 * most();
    const of = i => world.solid.filter(o => o.from === i), mid = i => { const q = of(i); return q.length ? { x: (Math.min(...q.map(o => o.x)) + Math.max(...q.map(o => o.x + o.w))) / 2, y: Math.min(...q.map(o => o.y)) } : { x: 0, y: 300 }; };
    function draw() { const x = left(), near = world.solid.filter(o => o.x < x + VW && o.x + o.w > x), y = near.length ? (Math.min(...near.map(o => o.y)) + Math.max(...near.map(o => o.y))) / 2 : 300; c.save(); c.scale(scale, scale); Q.drawParkour(c, world, { x, y: y - VH * .56, pick: at }, Q.CARS[0], false, VW, VH); c.restore(); }
    function state() { const won = d.beaten === sig(d), sent = d.sent === sig(d), few = d.parts.length < 3; test.disabled = !d.parts.length; send.disabled = !won || sent || few; tell.textContent = sent ? 'This parkour is uploaded. Change it to make another one.' : few ? 'Add at least 3 pieces.' : !won ? 'Get to the car, then you can upload it.' : 'You beat it! Ready to upload.'; test.classList.toggle('main', !won); test.textContent = won ? 'Play it again' : 'Play it'; }
    function refresh(stay) {
      at = Math.max(0, Math.min(d.parts.length - 1, at)); world = new Q.Parkour(expand(d, ''), () => .4); world.t = .5; const p = d.parts[at], P = p && PIECES[p[0]];
      looks.replaceChildren(...LOOKS.map((t, i) => { const b = small(t, () => change(() => { d.look = i; })); b.setAttribute('aria-pressed', String(d.look === i)); return b; }));
      picked.replaceChildren(...(p ? [h('b', null, (at + 1) + '. ' + P[0] + (P[2] === 2 ? '' : ', ' + SIZES[p[1]])), P[2] !== 2 && small('Easier', () => change(() => { p[1]--; }), p[1] === 0), P[2] !== 2 && small('Harder', () => change(() => { p[1]++; }), p[1] === 2),
        !P[2] && small('Higher', () => change(() => { p[2]++; }), p[2] === 2), !P[2] && small('Lower', () => change(() => { p[2]--; }), p[2] === -2), P[2] !== 2 && small('Squishies: ' + ['none', 'on it', 'in the jump', 'both'][p[3]], () => change(() => { p[3] = (p[3] + 1) % 4; })),
        small('Move left', () => change(() => { d.parts.splice(at, 1); d.parts.splice(--at, 0, p); }), at === 0), small('Move right', () => change(() => { d.parts.splice(at, 1); d.parts.splice(++at, 0, p); }), at === d.parts.length - 1), small('Delete', () => change(() => { d.parts.splice(at, 1); at--; }))] : [h('span', null, 'No pieces yet. Add one below.')]).filter(Boolean),
        small('Undo', () => { [d.look, d.parts, at] = JSON.parse(undo.pop()); keep(); refresh(); }, !undo.length));
      if (!stay) slide.value = Math.max(0, Math.min(1000, (mid(at).x + 160 - VW / 2) / most() * 1000)); state(); draw();
    }
    slide.addEventListener('input', draw);
    cv.addEventListener('click', e => { const r = cv.getBoundingClientRect(), x = left() + (e.clientX - r.left) / r.width * VW; let best = 60; let hit = -1; d.parts.forEach((p, i) => { for (const o of of(i)) { const q = Math.max(o.x - x, x - o.x - o.w, 0); if (q < best) { best = q; hit = i; } } }); if (hit >= 0) { at = hit; refresh(true); } });
    async function upload() {
      err.textContent = ''; send.disabled = true;
      try {
        if (!S.db) throw new Error('Uploading needs the internet.');
        const code = must(await S.db.rpc('send_squish_course', { name: d.name.trim(), author: d.author.trim(), course: { look: d.look, parts: d.parts, toys: load().made.slice(-6) } }));
        d.sent = sig(d); d.codes = [code, ...d.codes].slice(0, 100); keep();
        box.replaceChildren(h('h2', null, 'Your parkour is up!'), h('p', null, 'This is its code. Friends can type it in under Courses to play it right away. Everyone can also find it in the list.'), h('p', { class: 'big-code' }, code), h('div', { class: 'row end' }, btn('Done', () => box.close(), false, true)));
      } catch (e) { err.textContent = e.message; state(); }
    }
    refresh();
  }
  // Called when someone gets to the car in their own parkour.
  function beaten(C) { const d = load(); if (JSON.stringify(expand(d, '').steps) === JSON.stringify(C.steps)) { d.beaten = JSON.stringify([d.look, d.parts]); store(d); } }

  U.squishMaker = { kind, mine, squishy, pick, build, beaten, expand, list, PIECES };
})();
