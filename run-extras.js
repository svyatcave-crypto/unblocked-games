// Extras for Run: the level maker, add-on level codes, the Admin button and Board checking.
(function () {
  const U = window.UG, S = U.store, h = U.h, R = U.run, db = S.db;
  const HEAD = 9, TAIL = 7;            // the start and finish are always solid
  const SHAPES = { square: { name: 'Square', F: 4, K: 4 }, big: { name: 'Big square', F: 4, K: 5 }, round: { name: 'Round', F: 12, K: 1 }, wide: { name: 'Big round', F: 16, K: 1 } };
  const SPEEDS = [[6.5, 'Slow'], [8, 'Normal'], [9.5, 'Fast'], [10.8, 'Super fast']];
  const LENGTHS = [[50, 'Short'], [80, 'Medium'], [120, 'Long'], [170, 'Very long']];
  const PIECES = [['1', 'Tile', '#7c8cf0'], ['2', 'Cracked', '#a9a4b8'], ['3', 'Bounce', '#ffd83d'], ['4', 'Zoom', '#ff5fa8'], ['5', 'Gem', '#ffc52e'], ['0', 'Delete', '#15132e']];

  /* ---------- level data ---------- */
  // Turns whatever was saved into a safe level the game can run.
  function open(raw) {
    const d = raw && typeof raw === 'object' ? raw : {}, int = (v, a, b, z) => Number.isInteger(v) ? Math.max(a, Math.min(b, v)) : z, real = (v, a, b, z) => typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : z;
    const F = int(d.F, 4, 16, 4), K = F * int(d.K, 1, 5, 1) > 30 ? 1 : int(d.K, 1, 5, 1), M = F * K, len = int(d.len, 30, 200, 50), cells = R.widen((typeof d.cells === 'string' ? d.cells : '').slice(0, M * len).padEnd(M * len, '0').replace(/[^0-5]/g, '0').split(''), M, len, '0');
    const t = new Uint8Array(M * len), gems = [];
    for (let i = 0; i < t.length; i++) {
      const r = Math.floor(i / M), c = +cells[i];
      if (c === 5 && r >= HEAD && r < len - TAIL && gems.length < 60) gems.push({ r, l: i % M });
      t[i] = r < HEAD || r >= len - TAIL ? 1 : c === 5 ? 1 : c;
    }
    const x = d.hero, hero = x && typeof x === 'object' && typeof x.art === 'string' && /^[0-9a-f.]{256}$/.test(x.art) && !/^\.+$/.test(x.art)
      ? { name: typeof x.name === 'string' && x.name.trim() ? x.name.trim().slice(0, 20) : 'a mystery', art: x.art, powers: Object.keys(R.POWERS).filter(p => Array.isArray(x.powers) && x.powers.includes(p)).slice(0, 2) } : null;
    return R.addGems({ n: 0, hero, F, K, M, len, t, gems, round: K === 1, speed: real(d.speed, 6, 11, 8), start: Math.floor(K / 2), hue: real(d.hue, 0, 360, 230), dark: d.dark === true });
  }
  function blank(shape, len) {
    const { F, K } = SHAPES[shape], M = F * K; let cells = '';
    for (let r = 0; r < len; r++) for (let l = 0; l < M; l++) cells += r < HEAD || r >= len - TAIL || l < 4 ? '1' : '0';
    return { F, K, len, cells, speed: 8, hue: 230, dark: false };
  }

  /* ---------- talking to Supabase ---------- */
  const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const online = () => { if (!db) throw new Error('This needs the internet. The site isn\'t connected.'); };
  const entry = () => U.STARTERS.find(g => g.id === 'run');
  async function loadInfo() {
    if (!db) return;
    const row = must(await db.from('run_info').select('title,about').maybeSingle());
    if (row) Object.assign(entry(), { title: row.title, about: row.about });
  }
  async function loadLevel(id) {
    online(); if (!/^[0-9a-f-]{36}$/.test(id)) return null;
    const row = must(await db.rpc('open_run_level', { level_id: id }));
    return row && { ...row, L: open(row.data) };
  }

  // Player levels in the order an admin added them. They come after the last built-in level.
  async function queue() { online(); return must(await db.from('run_levels').select('id').eq('status', 'added').order('added_at').order('id').limit(1000)); }

  // "Notify me": there are no accounts, so this browser remembers it and looks when the site is opened.
  const NOTE = 'unblocked-games-run-notify';
  const notify = {
    on: () => { try { return localStorage.getItem(NOTE) === '1'; } catch { return false; } },
    set: on => { try { on ? localStorage.setItem(NOTE, '1') : localStorage.removeItem(NOTE); } catch { } },
    look: async () => {
      if (!db || !notify.on() || document.querySelector('.news')) return;
      const { done } = R.load(), fresh = (await queue()).filter(r => !done.includes(r.id)).length;
      if (!fresh || !notify.on() || document.querySelector('.news')) return;
      const box = h('div', { class: 'news', role: 'status' }, h('p', null, fresh === 1 ? 'There\'s a new level in ' + entry().title + '!' : 'There are new levels in ' + entry().title + '!'),
        h('button', { type: 'button', class: 'btn main', onclick: () => { shut(); if (location.hash === '#/play/run') dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#/play/run'; } }, 'Play'), h('button', { type: 'button', class: 'btn', onclick: () => shut() }, 'Not now'));
      const shut = () => { notify.set(false); box.remove(); };
      document.body.append(box);
    },
  };

  /* ---------- pop-ups ---------- */
  function popup(title, ...kids) {
    const err = h('p', { class: 'err', role: 'alert' });
    const d = h('dialog', { class: 'dialog run-pop', onclose: () => d.remove() }, h('div', { class: 'form' }, h('h2', null, title), kids, err), h('div', { class: 'row end pop-end' }, h('button', { type: 'button', class: 'btn', onclick: () => d.close() }, 'Close')));
    document.body.append(d); d.showModal();
    // Runs a button's work and shows any problem inside the pop-up.
    d.attempt = async fn => { err.textContent = ''; try { await fn(); } catch (e) { err.textContent = e.message || 'Something went wrong. Try again.'; } };
    d.err = err;
    return d;
  }
  const form = (go, ...kids) => h('form', { class: 'form', onsubmit: e => { e.preventDefault(); go(); } }, kids);

  function addons() {
    const code = h('input', { inputmode: 'numeric', maxlength: 3, placeholder: '42', autocomplete: 'off', class: 'code' });
    const d = popup('Add-on levels', h('p', null, 'Got a code for a level? Type it in to play.'),
      form(() => d.attempt(async () => {
        online();
        const c = code.value.trim(); if (!/^\d{2,3}$/.test(c)) throw new Error('A code is 2 numbers, like 07 or 42.');
        const r = must(await db.rpc('find_run_level', { level_code: c }));
        if (!r) throw new Error('That code doesn\'t work.');
        d.close(); location.hash = '#/play/run/' + r.id;
      }), h('label', null, 'Level code', h('div', { class: 'row' }, code, h('button', { class: 'btn main' }, 'Go')))),
      h('a', { class: 'btn main', href: '#/run-maker', onclick: () => d.close() }, 'Make a level'));
  }

  // Every level in the main game that a player made: its name, its character and its number.
  function directory() {
    const list = h('ul', { class: 'directory' }, h('li', null, 'Loading…'));
    const d = popup(entry().title + ' levels', h('p', null, 'Click one to play it, or type its number in Add-on levels.'), list);
    d.classList.add('wide');
    const face = raw => {
      const cv = h('canvas', { width: 128, height: 128, 'aria-hidden': 'true' }), c = cv.getContext('2d'), hero = open({ hero: raw }).hero;
      if (hero) R.drawHero(c, hero, 64, 120, 3.1, 0, true); else R.drawAlien(c, R.ALIENS[R.load().skin], 64, 118, 2.45, .6, false, true);
      return [cv, hero ? hero.name : 'Your alien'];
    };
    d.attempt(async () => {
      try {
        online(); const rows = must(await db.from('run_levels').select('id,code,name,author,hero:data->hero').eq('status', 'added').order('added_at').order('id').limit(1000));
        list.replaceChildren(...(rows.length ? rows.map(r => { const [cv, who] = face(r.hero); return h('li', null, h('button', { type: 'button', class: 'level-card', onclick: () => { d.close(); location.hash = '#/play/run/' + r.id; } }, cv, h('span', { class: 'level-text' }, h('b', null, r.name), r.author && h('span', null, 'by ' + r.author), h('span', null, 'Character: ' + who)), h('span', { class: 'level-no' }, r.code))); }) : [h('li', null, 'No levels here yet.')]));
      } catch (e) { list.replaceChildren(); throw e; }
    });
  }

  const levelBox = now => h('input', { type: 'number', min: 1, max: 999999, required: true, value: String(now) });
  const readLevel = box => { const n = Math.round(+box.value); if (!(n >= 1 && n <= 999999)) throw new Error('Pick a level number, 1 or higher.'); return n; };

  // game: { level(), jump(n) } from the running game
  function admin(game) {
    if (!S.staff()) { const d = popup('Admins only', h('p', null, S.me.id ? 'This account isn\'t an admin.' : 'This button only works for the owner and verified admins.'), !S.me.id && h('a', { class: 'btn main', href: '#/admin', onclick: () => d.close() }, 'Sign in')); return; }
    const title = h('input', { maxlength: 40, required: true, value: entry().title }), about = h('textarea', { maxlength: 200, rows: 3, value: entry().about }), to = levelBox(game.level() + 1);
    const secret = h('input', { type: 'password', minlength: 4, maxlength: 40, required: true, autocomplete: 'new-password' });
    const d = popup('Manage the game',
      form(() => d.attempt(async () => { const n = readLevel(to); d.close(); game.jump(n); }), h('h3', null, 'Jump ahead'), h('label', null, 'You are on level ' + game.level() + '. Go to level', h('div', { class: 'row' }, to, h('button', { class: 'btn main' }, 'Go')))),
      form(() => d.attempt(async () => {
        if (!title.value.trim()) throw new Error('The game needs a title.');
        const next = { title: title.value.trim(), about: about.value.trim() }, rows = must(await db.from('run_info').update(next).eq('id', true).select('title'));
        if (!rows.length) throw new Error('That didn\'t save. Sign in again and retry.');
        Object.assign(entry(), next); d.close(); U.toast('Saved for everyone.'); dispatchEvent(new HashChangeEvent('hashchange'));
      }), h('h3', null, 'Title and description'), h('label', null, 'Title', title), h('label', null, 'What is it about?', about), h('button', { class: 'btn main' }, 'Save')),
      S.me.role === 'owner' && form(() => d.attempt(async () => { must(await db.rpc('set_checking_code', { secret: secret.value })); secret.value = ''; U.toast('Board checking code saved.'); d.close(); }), h('h3', null, 'Board checking code'), h('p', { class: 'small-text' }, 'Anyone who knows this code can skip levels. Setting a new one replaces the old one.'), h('label', null, 'New code', secret), h('button', { class: 'btn main' }, 'Save code')),
      h('a', { class: 'btn', href: '#/admin', onclick: () => d.close() }, 'All levels in Run'));
  }

  function checking(game) {
    const code = h('input', { type: 'password', required: true, maxlength: 40, autocomplete: 'off' }), box = h('div');
    const d = popup('Board checking', box);
    box.append(form(() => d.attempt(async () => {
      online(); const a = must(await db.rpc('try_checking_code', { secret: code.value }));
      if (a === 'unset') throw new Error('The owner hasn\'t set a code yet.');
      if (a === 'wait') throw new Error('Too many wrong tries. Wait 15 minutes.');
      if (a !== 'yes') { code.value = ''; throw new Error('That code is wrong.'); }
      const to = levelBox(game.level() + 1);
      box.replaceChildren(form(() => d.attempt(async () => { const n = readLevel(to); d.close(); game.jump(n); }), h('label', null, 'They are on level ' + game.level() + '. Send them to level', h('div', { class: 'row' }, to, h('button', { class: 'btn main' }, 'Go')))));
      to.focus(); to.select();
    }), h('label', null, 'Secret code', h('div', { class: 'row' }, code, h('button', { class: 'btn main' }, 'Check')))));
  }

  // Resolves false when nothing changed.
  const rename = r => new Promise(done => {
    let ok = false; const name = h('input', { maxlength: 30, required: true, value: r.name });
    const d = popup('Name this level', form(() => d.attempt(async () => {
      if (!name.value.trim()) throw new Error('The level needs a name.');
      if (!must(await db.from('run_levels').update({ name: name.value.trim() }).eq('id', r.id).select('id')).length) throw new Error('That didn\'t save. Sign in again and retry.');
      ok = true; U.toast('Name saved.'); d.close();
    }), h('label', null, 'Name', name), h('button', { class: 'btn main' }, 'Save')));
    d.addEventListener('close', () => done(ok)); name.select();
  });

  // The list on the Admin page.
  async function review(box) {
    box.replaceChildren(h('p', null, 'Loading…'));
    try {
      const rows = must(await db.from('run_levels').select('id,code,name,author,status,added_at').order('created_at').limit(1000));
      const act = (label, fn, main) => h('button', { type: 'button', class: 'btn small' + (main ? ' main' : ''), onclick: () => U.tryIt(async () => { if (await fn() === false) return; review(box); }) }, label);
      const set = (r, status) => async () => { if (!must(await db.from('run_levels').update({ status }).eq('id', r.id).select('id')).length) throw new Error('That didn\'t save. Sign in again and retry.'); U.toast(status === 'added' ? '"' + r.name + '" is in the game now.' : 'Not in the main game. Its code still works.'); };
      const row = r => h('li', null, h('span', null, h('b', null, r.name), (r.author ? ' by ' + r.author : '') + ', code ' + r.code), h('div', { class: 'row' }, h('a', { class: 'btn small', href: '#/play/run/' + r.id }, 'Play'),
        act('Name it', () => rename(r)),
        r.status !== 'added' && act('Add it', set(r, 'added'), r.status === 'waiting'), r.status !== 'no' && act(r.status === 'waiting' ? 'Say no' : 'Take out', set(r, 'no')),
        act('Delete', async () => { if (!await U.ask('Delete this level?', '"' + r.name + '" will be gone for good, and code ' + r.code + ' will stop working.', 'Delete')) return false; must(await db.from('run_levels').delete().eq('id', r.id).select('id')); })));
      const wait = rows.filter(r => r.status === 'waiting'), added = rows.filter(r => r.status === 'added').sort((a, b) => a.added_at < b.added_at ? -1 : 1), no = rows.filter(r => r.status === 'no');
      box.replaceChildren(h('h3', null, 'Waiting for you'), h('ul', { class: 'people' }, wait.length ? wait.map(row) : h('li', null, 'Nothing to check.')), h('h3', null, 'In the main game, in this order'), h('ul', { class: 'people' }, added.length ? added.map(row) : h('li', null, 'None yet.')), h('h3', null, 'You said no'), h('ul', { class: 'people' }, no.length ? no.map(row) : h('li', null, 'None.')));
    } catch (e) { box.replaceChildren(h('p', null, e.message)); }
  }

  /* ---------- the level maker ---------- */
  const KEY = 'unblocked-games-run-maker';
  function read() { let s = {}; try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { } const L = open(s.level); return { level: s.level && L.t.length === (s.level.cells || '').length ? s.level : blank('square', 80), name: typeof s.name === 'string' ? s.name : '', author: typeof s.author === 'string' ? s.author : '', key: typeof s.key === 'string' && s.key.length >= 24 ? s.key : S.newDraft({}).key, beaten: s.beaten || '', sent: Array.isArray(s.sent) ? s.sent.slice(0, 50) : [] }; }

  function maker(main) {
    const m = read(), CELL = 24, undo = [];
    let piece = '1', shape = false, down = null, stop = null, dead = false;
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { U.toast('This browser is full, so your level isn\'t saved.'); } };
    const L = () => m.level, M = () => L().F * L().K, mark = () => JSON.stringify([L().F, L().K, L().cells, L().speed, L().hero ? L().hero.powers : 0]);
    const keep = () => { undo.push(JSON.stringify(L())); if (undo.length > 60) undo.shift(); };
    const board = h('canvas', { class: 'board', 'aria-label': 'Tunnel map. The start is at the bottom.' }), c = board.getContext('2d'), scroller = h('div', { class: 'scroller run-map' }, board);
    const color = Object.fromEntries(PIECES.map(p => [p[0], p[2]]));
    function paint() {
      const { len, K, cells } = L(), n = M(), W = n * CELL, H = len * CELL;
      if (board.width !== W || board.height !== H) { board.width = W; board.height = H; board.style.width = W + 'px'; board.style.height = H + 'px'; }
      c.fillStyle = color[0]; c.fillRect(0, 0, W, H);
      for (let r = 0; r < len; r++) for (let l = 0; l < n; l++) {
        const v = cells[r * n + l], x = l * CELL, y = (len - 1 - r) * CELL, fixed = r < HEAD || r >= len - TAIL;
        if (v !== '0' || fixed) { c.fillStyle = fixed ? (r < HEAD ? '#4a4f86' : '#58d69a') : v === '5' ? color[1] : color[v]; c.fillRect(x + 1, y + 1, CELL - 2, CELL - 2); }
        else { c.fillStyle = '#2a2750'; c.fillRect(x + CELL / 2 - 1, y + CELL / 2 - 1, 2, 2); }
        if (fixed) continue;
        c.strokeStyle = 'rgba(20,14,48,.65)'; c.lineWidth = 2; c.beginPath();
        if (v === '2') { c.moveTo(x + 5, y + 4); c.lineTo(x + 12, y + 11); c.lineTo(x + 9, y + 20); c.moveTo(x + 12, y + 11); c.lineTo(x + 20, y + 14); }
        if (v === '3') { c.moveTo(x + 6, y + 15); c.lineTo(x + 12, y + 8); c.lineTo(x + 18, y + 15); }
        if (v === '4') { c.moveTo(x + 6, y + 11); c.lineTo(x + 12, y + 5); c.lineTo(x + 18, y + 11); c.moveTo(x + 6, y + 18); c.lineTo(x + 12, y + 12); c.lineTo(x + 18, y + 18); }
        c.stroke();
        if (v === '5') { c.fillStyle = color[5]; c.beginPath(); c.moveTo(x + 12, y + 4); c.lineTo(x + 18, y + 12); c.lineTo(x + 12, y + 20); c.lineTo(x + 6, y + 12); c.fill(); }
      }
      if (K > 1) { c.fillStyle = '#fff'; for (let f = 1; f < L().F; f++) c.fillRect(f * K * CELL - 1, 0, 2, H); }
      c.fillStyle = '#fff'; c.font = '800 13px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText('START', W / 2, H - 4 * CELL); c.fillStyle = '#14122b'; c.fillText('FINISH', W / 2, 4 * CELL);
      if (down && down.path) { c.fillStyle = 'rgba(255,255,255,.6)'; for (const [x, y] of U.solid(down.path)) c.fillRect(x * CELL, (len - 1 - y) * CELL, CELL, CELL); }
      const sx = Math.floor(K / 2) * CELL + CELL / 2, sy = H - CELL - 6; c.fillStyle = '#7be05a'; c.beginPath(); c.arc(sx, sy, 8, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(sx, sy, 4, 0, 7); c.fill(); c.fillStyle = '#14122b'; c.beginPath(); c.arc(sx, sy, 2, 0, 7); c.fill();
    }
    const at = e => { const b = board.getBoundingClientRect(); return [Math.max(0, Math.min(M() - 1, Math.floor((e.clientX - b.left) / CELL))), Math.max(0, Math.min(L().len - 1, L().len - 1 - Math.floor((e.clientY - b.top) / CELL)))]; };
    function dot(x0, y0, x1, y1, v) {
      const n = M(), cells = L().cells.split(''), steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= steps; i++) { const l = Math.round(x0 + (x1 - x0) * i / steps), r = Math.round(y0 + (y1 - y0) * i / steps); if (r >= HEAD && r < L().len - TAIL) cells[r * n + l] = v; }
      L().cells = cells.join(''); paint();
    }
    board.addEventListener('contextmenu', e => e.preventDefault());
    board.addEventListener('pointerdown', e => {
      e.preventDefault(); board.setPointerCapture(e.pointerId);
      if (piece === 'move') { down = { pan: true, x: e.clientX, y: e.clientY, l: scroller.scrollLeft, t: scroller.scrollTop }; return; }
      const [x, y] = at(e); down = { x, y, v: e.button === 2 ? '0' : piece };
      if (shape) { down.path = [[x, y]]; paint(); return; }
      keep(); dot(x, y, x, y, down.v);
    });
    board.addEventListener('pointermove', e => { if (!down) return; if (down.pan) { scroller.scrollLeft = down.l - e.clientX + down.x; scroller.scrollTop = down.t - e.clientY + down.y; return; } const [x, y] = at(e); if (x !== down.x || y !== down.y) { if (down.path) { down.path.push([x, y]); paint(); } else dot(down.x, down.y, x, y, down.v); down.x = x; down.y = y; } });
    const up = e => {
      const d = down; down = null; if (!d || d.pan) return;
      if (d.path) {
        if (e.type === 'pointercancel') return paint();
        keep(); const cells = L().cells.split(''); for (const [x, y] of U.solid(d.path)) if (y >= HEAD && y < L().len - TAIL) cells[y * M() + x] = d.v;
        L().cells = cells.join(''); paint();
      }
      if (d.v === '0') tidy();
      save(); side();
    };
    const tidy = () => { L().cells = R.widen(L().cells.split(''), M(), L().len, '0').join(''); paint(); };
    board.addEventListener('pointerup', up); board.addEventListener('pointercancel', up);

    const tools = h('div', { class: 'tools', role: 'group', 'aria-label': 'Pieces' }), panel = h('div', { class: 'panel' }), kinds = h('div', { class: 'tools kinds-row', role: 'group', 'aria-label': 'Tunnel shape' });
    const shapeNow = () => Object.keys(SHAPES).find(k => SHAPES[k].F === L().F && SHAPES[k].K === L().K) || 'square';
    function bar() {
      kinds.replaceChildren(h('b', null, 'Tunnel type'), ...Object.entries(SHAPES).map(([k, s]) => h('button', { type: 'button', class: 'btn small', 'aria-pressed': String(shapeNow() === k), onclick: () => { if (shapeNow() !== k) reshape(k, L().len); } }, s.name)));
      tools.replaceChildren(...[...PIECES, ['move', 'Move the map', null]].map(([k, n, col]) => h('button', { type: 'button', class: 'btn small', 'aria-pressed': String(piece === k), onclick: () => { piece = k; bar(); } }, col && h('span', { class: 'chip', style: 'background:' + col }), n)),
        h('button', { type: 'button', class: 'btn small', 'aria-pressed': String(shape), title: 'Draw around a shape and it fills up', onclick: () => { shape = !shape; if (shape && piece === 'move') piece = '1'; bar(); } }, 'Draw and fill'),
        h('button', { type: 'button', class: 'btn small', onclick: () => { if (undo.length) { m.level = JSON.parse(undo.pop()); save(); all(); } } }, 'Undo'));
    }
    function reshape(shape, len) {
      keep(); const old = L(), on = M(), next = blank(shape, len), n = SHAPES[shape].F * SHAPES[shape].K; let out = '';
      for (let r = 0; r < len; r++) for (let l = 0; l < n; l++) out += r < HEAD || r >= len - TAIL ? '1' : r < old.len - TAIL ? (l < on ? old.cells[r * on + l] : '0') : next.cells[r * n + l];
      m.level = { ...next, hero: old.hero, cells: out, speed: old.speed, hue: old.hue, dark: old.dark }; save(); all(); bottom();
    }
    const pick = (label, value, opts, go) => h('label', null, label, h('select', { onchange: e => go(e.target.value) }, opts.map(([v, n]) => h('option', { value: String(v), selected: String(v) === String(value) }, n))));
    function side() {
      const l = L(), beat = m.beaten === mark();
      panel.replaceChildren(h('section', null, h('h3', null, 'The tunnel'),
        pick('Length', l.len, LENGTHS, v => reshape(shapeNow(), +v)),
        pick('Speed', l.speed, SPEEDS, v => { l.speed = +v; save(); side(); }), pick('Color', l.hue, [[230, 'Blue'], [275, 'Purple'], [330, 'Pink'], [5, 'Red'], [28, 'Orange'], [140, 'Green'], [185, 'Teal']], v => { l.hue = +v; save(); }),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: l.dark, onchange: e => { l.dark = e.target.checked; save(); } }), 'Lights out')),
        heroPart(),
        h('section', null, h('h3', null, 'Send it in'), h('p', { class: 'small-text' }, beat ? 'You beat it! It\'s ready to send.' : 'First press "Test it" and beat your level, so we know it can be done.'),
          h('button', { type: 'button', class: 'btn main', disabled: !beat, onclick: send }, 'Get my code')),
        m.sent.length ? h('section', null, h('h3', null, 'Your codes'), h('ul', { class: 'codes' }, m.sent.map(s => h('li', null, h('b', null, String(s.code)), ' ' + s.name)))) : '');
    }
    function heroPart() {
      const l = L(), x = l.hero;
      const draw = () => U.pixels({ title: 'your character', art: x && x.art, copy: () => { const cv = h('canvas', { width: 64, height: 64 }); R.drawAlien(cv.getContext('2d'), R.ALIENS[0], 32, 62, 1.45, .6, false, true); return cv; }, save: a => { keep(); if (a) l.hero = { name: x ? x.name : '', powers: x ? x.powers : [], art: a }; else delete l.hero; save(); side(); } });
      if (!x) return h('section', null, h('h3', null, 'Your own character'), h('p', { class: 'small-text' }, 'Draw who players run as in this level, and give them special abilities.'), h('button', { type: 'button', class: 'btn small', onclick: draw }, 'Draw a character'));
      const cv = h('canvas', { width: 64, height: 64, class: 'hero-pic', 'aria-hidden': 'true' }), k = cv.getContext('2d');
      for (let i = 0; i < 256; i++) if (x.art[i] !== '.') { k.fillStyle = U.PALETTE[parseInt(x.art[i], 16)]; k.fillRect(i % 16 * 4, (i >> 4) * 4, 4, 4); }
      return h('section', null, h('h3', null, 'Your own character'), cv,
        h('label', null, 'Name', h('input', { maxlength: 20, value: x.name, placeholder: 'Zog', onchange: e => { x.name = e.target.value.trim(); save(); } })),
        h('p', { class: 'small-text' }, 'Pick up to 2 abilities. They only work in this level, and only you can use this character.'),
        Object.entries(R.POWERS).map(([p, o]) => h('label', { class: 'check', title: o.about }, h('input', { type: 'checkbox', checked: x.powers.includes(p), disabled: !x.powers.includes(p) && x.powers.length > 1, onchange: e => { keep(); x.powers = e.target.checked ? [...x.powers, p] : x.powers.filter(q => q !== p); save(); side(); } }), o.name)),
        h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn small', onclick: draw }, 'Change drawing'), h('button', { type: 'button', class: 'btn small', onclick: () => { keep(); delete l.hero; save(); side(); } }, 'Remove')));
    }
    function send() {
      const name = h('input', { maxlength: 30, required: true, value: m.name, placeholder: 'Spiral of doom' }), author = h('input', { maxlength: 24, value: m.author, placeholder: 'A nickname, not your real name' }), go = h('button', { class: 'btn main' }, 'Send it');
      const d = popup('Send your level', form(() => d.attempt(async () => {
        online(); if (!name.value.trim()) throw new Error('Give your level a name.');
        if (L().hero && !L().hero.name) throw new Error('Give your character a name first. It\'s in the settings on the right.');
        m.name = name.value.trim(); m.author = author.value.trim(); go.disabled = true;
        try {
          const l = L(), code = must(await db.rpc('send_run_level', { name: m.name, author: m.author, level: { F: l.F, K: l.K, len: l.len, cells: l.cells, speed: l.speed, hue: l.hue, dark: l.dark, hero: l.hero || null }, maker_key: m.key }));
          m.sent.unshift({ code, name: m.name }); m.name = ''; save(); side(); d.close();
          popup('Your code is', h('p', { class: 'big-code' }, code), h('p', null, 'Write it down! It works right now: open Run, click "Add-on levels" and type it in. Give it to your friends too. If an admin likes your level, it goes in the main game.'));
        } finally { go.disabled = false; }
      }), h('label', null, 'Name of the level', name), h('label', null, 'Made by', author), go));
    }
    const work = h('div', { class: 'work run-work' }, h('div', { class: 'middle' }, kinds, tools, h('p', { class: 'tip' }, 'This is the tunnel cut open and laid flat. You run from the bottom to the top. The left and right edges join up. For big shapes, turn on Draw and fill, then draw around the shape. Made a mistake? Pick Delete and click it. Holes are always at least 2 squares, and gems get added for you.'), scroller), h('aside', { class: 'right', 'aria-label': 'Settings' }, panel)), test = h('div', { class: 'testing', hidden: true });
    const testBtn = h('button', { type: 'button', class: 'btn main', onclick: () => stop ? back() : go() }, 'Test it');
    function back() { stop(); stop = null; test.replaceChildren(); test.hidden = true; work.hidden = false; testBtn.textContent = 'Test it'; side(); }
    function go() {
      tidy(); save();
      const stage = h('div'), now = mark(); test.append(stage); work.hidden = true; test.hidden = false; testBtn.textContent = 'Back to building';
      stop = R.mount(stage, { level: open(L()), name: 'Your level', auto: true, won: () => { m.beaten = now; save(); }, exit: { label: 'Back to building', go: back } });
    }
    const bottom = () => requestAnimationFrame(() => { scroller.scrollTop = scroller.scrollHeight; scroller.scrollLeft = 0; });
    const all = () => { bar(); side(); paint(); };
    U.tools.replaceChildren(h('a', { class: 'btn', href: '#/play/run' }, 'Back to ' + entry().title), testBtn);
    main.replaceChildren(h('h1', { class: 'sr' }, 'Run level maker'), work, test); all(); bottom();
    return () => { if (stop) stop(); save(); };
  }

  Object.assign(R, { open, loadInfo, loadLevel, queue, notify, directory, addons, admin, checking, review, maker });
})();
