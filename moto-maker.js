// Moto Hills extras: the list of tracks, codes, and making your own track.
(function () {
  const U = window.UG, h = U.h, S = U.store, M = U.moto, KEY = 'unblocked-games-moto-maker';

  // The pieces people can build with, each in small, medium and big.
  const PIECES = {
    flat: ['Flat road', s => [['flat', [140, 260, 420][s]]]],
    hill: ['Hill', s => [['hill', ...[[300, 50], [400, 85], [520, 130]][s]]]],
    dip: ['Dip', s => [['dip', ...[[300, 45], [400, 80], [520, 120]][s]]]],
    roll: ['Bumps', s => [['roll', ...[[420, 30, 2], [620, 42, 3], [820, 54, 4]][s]]]],
    up: ['Climb', s => [['up', ...[[280, 60], [380, 110], [480, 160]][s]]]],
    down: ['Drop', s => [['down', ...[[280, 60], [380, 110], [480, 160]][s]]]],
    pit: ['Ramp and pit', s => [['kick', ...[[130, 40], [150, 54], [170, 68]][s]], ['gap', [130, 220, 320][s]], ['flat', 260]]],
    saw: ['Spinning wheel', s => [['saw', [18, 25, 33][s]]]],
    saws: ['Row of wheels', s => [['saws', ...[[2, 20], [3, 22], [4, 24]][s]]]],
    hop: ['Hopping wheel', s => [['hop', ...[[20, 130], [24, 140], [27, 150]][s]]]],
    slide: ['Sliding wheel', s => [['slide', ...[[20, 90], [22, 120], [24, 150]][s]]]],
    swing: ['Swinging wheel', s => [['swing', ...[[170, 20], [170, 25], [180, 30]][s]]]],
    spikes: ['Spikes', s => [['spikes', [3, 5, 8][s]]]],
    bridge: ['Falling bridge', s => [['bridge', [4, 7, 11][s]]]],
    boost: ['Boost', () => [['boost']], 1],
    spring: ['Spring', () => [['spring']], 1],
    cp: ['Checkpoint', () => [['cp']], 1],
  };
  const SIZES = ['small', 'medium', 'big'];
  const TOPS = { none: 'Plain', eyes: 'Frog eyes', ears: 'Ears', spikes: 'Spikes', horns: 'Horns', crown: 'Crown' }, COLORS = { col: 'Bike', dark: 'Frame', suit: 'Suit', helmet: 'Helmet' };
  const hex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  function cleanBike(b) {
    if (!b || typeof b !== 'object' || !Object.keys(COLORS).every(k => hex(b[k]))) return null;
    const out = { name: String(b.name || '').slice(0, 20) || 'Mystery bike', col: b.col, dark: b.dark, suit: b.suit, helmet: b.helmet, top: Object.hasOwn(TOPS, b.top) ? b.top : 'none' }; if (hex(b.glow)) out.glow = b.glow; return out;
  }
  const bikeView = b => { const cv = h('canvas', { class: 'bike-view', width: 220, height: 180, role: 'img', 'aria-label': 'Your bike' }), c = cv.getContext('2d'); c.translate(110, 132); c.scale(2.3, 2.3); M.drawBike(c, { x: -22, y: 0 }, { x: 22, y: 0 }, b, .3); return cv; };
  const clean = d => ({ look: M.TRACKS[d && d.look] ? +d.look : 0, parts: (d && Array.isArray(d.parts) ? d.parts : []).filter(p => Array.isArray(p) && Object.hasOwn(PIECES, p[0])).slice(0, 60).map(p => [p[0], [0, 1, 2].includes(p[1]) ? p[1] : 1]) });
  // Turns saved pieces into a track the game can ride. "from" remembers which piece each part came from.
  function expand(data, name) { const d = clean(data), parts = []; d.parts.forEach(([k, s], i) => PIECES[k][1](s).forEach(p => { p.from = i; parts.push(p); })); return { ...M.TRACKS[d.look], name, parts, bike: cleanBike(data.bike) }; }
  const sig = d => JSON.stringify([d.look, d.parts]);
  const all = d => sig(d) + JSON.stringify(d.bike);
  const START = [['hill', 1], ['saw', 0], ['cp', 1], ['pit', 0], ['hill', 0]];
  function load() { let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { } const c = clean(d.parts ? d : { look: 0, parts: START }); return { ...c, bike: cleanBike(d.bike), name: String(d.name || '').slice(0, 30), author: String(d.author || '').slice(0, 24), beaten: d.beaten || '', time: +d.time || 0, sent: d.sent || '', mine: Array.isArray(d.mine) ? d.mine : [] }; }
  const store = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { } };

  const toItem = r => ({ key: r.id, name: r.name, by: r.author, code: r.code, track: expand(r.data, r.name) });
  async function list() {
    if (!S.db) return [];
    const { data, error } = await S.db.from('moto_tracks').select('id,code,name,author,data').order('created_at').limit(500);
    if (error) throw new Error(error.message); return data.map(toItem);
  }
  async function find(code) {
    if (!S.db) throw new Error('Codes need the internet.');
    const { data, error } = await S.db.from('moto_tracks').select('id,code,name,author,data').eq('code', code).maybeSingle();
    if (error) throw new Error(error.message); return data && toItem(data);
  }
  function pop(...kids) {
    const d = h('dialog', { class: 'dialog wide', onclose: () => d.remove() }, kids);
    document.body.append(d); d.showModal(); d.scrollTop = 0; return d;
  }
  const secs = ms => (Math.floor(ms / 100) / 10).toFixed(1) + ' seconds', NAME_KEY = 'unblocked-games-bolts-name';
  const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

  /* ---------- times and leaderboards ---------- */

  // Tells the server a ride has started, so a made-up time can't be faster than the real clock.
  const start = key => S.db ? S.db.rpc('start_moto', { track: String(key) }).then(r => r.error ? null : r.data, () => null) : Promise.resolve(null);
  async function records() { if (!S.db) return {}; return Object.fromEntries(must(await S.db.rpc('moto_records')).map(r => [r.track, r.ms])); }
  function board(box, item, me) {
    box.replaceChildren(h('p', { class: 'small-text' }, 'Loading the leaderboard…'));
    const show = async () => {
      if (!S.db) throw 0; const rows = must(await S.db.rpc('moto_board', { track_id: String(item.key) }));
      box.replaceChildren(rows.length ? h('ol', { class: 'times' }, rows.map((r, i) => h('li', { class: me && r.name.toLowerCase() === me.toLowerCase() ? 'me' : '' }, h('b', null, (i + 1) + '.'), h('span', null, r.name), h('span', null, secs(r.ms)),
        S.staff() && h('button', { type: 'button', class: 'btn small', onclick: () => U.tryIt(async () => {
          if (!await U.ask('Remove this time?', '"' + r.name + '" will be gone from this leaderboard for good.', 'Remove it')) return;
          if (!must(await S.db.from('moto_times').delete().eq('track', String(item.key)).ilike('name', r.name.replace(/[%_\\]/g, '\\$&')).select('id')).length) throw new Error('That didn\'t work. Sign in again and retry.'); U.toast('Time removed.'); board(box, item, me);
        }) }, 'Remove')))) : h('p', null, 'Nobody has a time here yet. You could be first!'));
    };
    return show().catch(() => box.replaceChildren(h('p', { class: 'small-text' }, 'The leaderboard didn\'t load. Check your internet.')));
  }
  // Pops up after every finished track.
  function result(r) {
    let then = null; const list = h('div'), err = h('p', { class: 'err', role: 'alert' }), name = h('input', { maxlength: 16, placeholder: 'Your name', 'aria-label': 'Your name', value: localStorage.getItem(NAME_KEY) || '' }), save = h('button', { class: 'btn main' }, 'Save my time');
    const go = (text, fn, main) => h('button', { type: 'button', class: 'btn' + (main ? ' main' : ''), onclick: () => { then = fn; d.close(); } }, text);
    const form = h('form', { class: 'track-find', onsubmit: async e => {
      e.preventDefault(); const nm = name.value.trim(); if (!nm) return name.focus(); save.disabled = true; err.textContent = '';
      try { const id = await r.run; if (!id) throw new Error('This time can\'t be saved, because the internet was off when you started.'); must(await S.db.rpc('finish_moto', { run_id: id, name: nm, ms: r.ms })); try { localStorage.setItem(NAME_KEY, nm); } catch { } form.remove(); board(list, r.item, nm); }
      catch (x) { err.textContent = x.message; save.disabled = false; }
    } }, name, save);
    const d = pop(h('h2', null, r.last ? 'You beat the last track!' : 'You made it!'), h('p', { class: 'ride-time' }, secs(r.ms)), h('p', null, r.item.name + (r.item.key.length ? ' by ' + (r.item.by || 'someone') : '') + '. ' + r.facts), r.got && h('p', { class: 'new-bike' }, 'New bike unlocked: ' + r.got + '!'), form, err, h('h3', null, 'Leaderboard'), list,
      h('div', { class: 'row end' }, go('Pick a bike', r.bikes), go('Pick a track', r.pick), go('Ride again', r.again, !r.next), r.next && go('Next track', r.next, true)));
    d.addEventListener('close', () => { if (then) then(); }); board(list, r.item, name.value.trim());
  }

  // Pick a track. game: {line, canOpen, best, play, refresh}
  function pick(game) {
    const code = h('input', { class: 'track-code', inputmode: 'numeric', autocomplete: 'off', maxlength: 4, placeholder: 'Code', 'aria-label': 'Track code' }), err = h('p', { class: 'err', role: 'alert' }), mine = load().mine;
    const rows = h('ul', { class: 'track-list' }); let fastest = {};
    const d = pop(h('div', { class: 'track-top' }, h('h2', null, 'Pick a track'),
      h('form', { class: 'track-find', onsubmit: async e => {
        e.preventDefault(); err.textContent = ''; const v = code.value.trim(); if (!v) return code.focus();
        try { const it = await find(v); if (!it) { err.textContent = 'No track has that code.'; return; } d.close(); game.play(it); } catch (x) { err.textContent = x.message; }
      } }, code, h('button', { class: 'btn main' }, 'Play code'))), err, rows,
      h('div', { class: 'track-make' }, h('h3', null, 'Want your own track?'), h('p', null, 'Build it, beat it, and everyone can ride it.'), h('button', { type: 'button', class: 'btn main', onclick: () => { d.close(); maker(game); } }, 'Create a track')),
      h('div', { class: 'row end' }, h('button', { type: 'button', class: 'btn', onclick: () => d.close() }, 'Close')));
    function draw() {
      const line = game.line(), first = line.findIndex(it => it.code);
      rows.replaceChildren(...line.flatMap((it, i) => {
        const open = game.canOpen(i), best = game.best[it.key], top = fastest[it.key], show = it.code && (S.staff() || mine.includes(it.code));
        return [i === first && h('li', { class: 'track-head' }, h('h3', null, 'Tracks people made')), h('li', null, h('button', { type: 'button', class: 'track', disabled: !open, onclick: () => { d.close(); game.play(it); } }, h('i', { style: 'background:' + it.track.dirt + ';border-color:' + it.track.top }), h('b', null, it.name), h('span', null, [it.code && 'by ' + (it.by || 'someone'), top ? 'Beaten in ' + secs(top) : 'Nobody has beaten it yet', !open ? 'Beat the one before to open it' : best && 'Your best: ' + secs(best * 1000), it.track.bike && !game.best[it.key] && 'Win the bike: ' + it.track.bike.name, show && 'Code ' + it.code].filter(Boolean).join(' · '))),
          open && h('button', { type: 'button', class: 'btn small', 'aria-label': 'Leaderboard for ' + it.name, onclick: () => { const box = h('div'), p = pop(h('h2', null, it.name), h('h3', null, 'Leaderboard'), box, h('div', { class: 'row end' }, h('button', { type: 'button', class: 'btn main', onclick: () => p.close() }, 'Close'))); board(box, it); } }, 'Times'),
          it.code && S.staff() && h('button', { type: 'button', class: 'btn small', onclick: () => U.tryIt(async () => {
            if (!await U.ask('Delete this track?', '"' + it.name + '" will be gone for good.', 'Delete it')) return;
            const r = await S.db.from('moto_tracks').delete().eq('id', it.key).select('id'); if (r.error || !r.data.length) throw new Error('That didn\'t work. Sign in again and retry.');
            U.toast('Track deleted.'); await game.refresh(); draw();
          }) }, 'Delete'))].filter(Boolean);
      }));
    }
    draw(); records().then(r => { fastest = r; if (d.open) draw(); }).catch(() => { }); game.refresh().then(() => { if (d.open) draw(); }).catch(() => { if (d.open) err.textContent = 'Tracks other people made didn\'t load. Check your internet.'; });
  }

  // Build a track out of pieces.
  function maker(game) {
    const d = load(), undo = []; let at = d.parts.length - 1;
    const cv = h('canvas', { class: 'track-view', width: 800, height: 240, role: 'img', 'aria-label': 'Your track' }), c = cv.getContext('2d'), slide = h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Look along the track' });
    const name = h('input', { maxlength: 30, value: d.name, oninput: () => { d.name = name.value; store(d); state(); } }), author = h('input', { maxlength: 24, value: d.author, oninput: () => { d.author = author.value; store(d); } });
    const bike = h('div'), picked = h('div', { class: 'row picked' }), looks = h('div', { class: 'row' }), err = h('p', { class: 'err', role: 'alert' }), tell = h('p', { class: 'small-text', role: 'status' });
    const btn = (text, fn, off, main) => h('button', { type: 'button', class: 'btn small' + (main ? ' main' : ''), disabled: !!off, onclick: fn }, text);
    const test = h('button', { type: 'button', class: 'btn main', onclick: () => { store(d); box.close(); game.play({ key: 'test', test: true, name: d.name || 'Your track', track: expand(d, d.name || 'Your track') }); } }, 'Ride it');
    const send = h('button', { type: 'button', class: 'btn main', onclick: () => upload() }, 'Upload');
    const box = pop(h('h2', null, 'Create a track'), h('div', { class: 'track-names' }, h('label', null, 'Track name (if you want)', name), h('label', null, 'Your name (if you want)', author)), looks, cv, slide, picked,
      h('h3', null, 'Add a piece'), h('div', { class: 'row pieces-row' }, Object.entries(PIECES).map(([k, p]) => btn(p[0], () => change(() => { d.parts.splice(++at, 0, [k, 1]); }, d.parts.length < 60 || 'A track can have 60 pieces at most.')))), h('div', { class: 'track-bike' }, h('h3', null, 'Bike to win'), bike), err, tell,
      h('div', { class: 'row end' }, btn('Close', () => box.close()), test, send));
    // A bike people unlock by beating this track.
    function drawBikeBox() {
      const b = d.bike, set = (k, v) => { d.bike = cleanBike({ ...d.bike, [k]: v }); store(d); state(); view.replaceChildren(bikeView(d.bike)); };
      if (!b) return bike.replaceChildren(h('p', null, 'Design a bike. People unlock it by beating your track.'), btn('Design a bike', () => { d.bike = { name: 'My bike', col: '#e8433f', dark: '#1d1b3a', suit: '#1f49d8', helmet: '#ffd23f', top: 'none' }; store(d); state(); drawBikeBox(); }));
      const view = h('div', null, bikeView(b)), tops = h('div', { class: 'row' }, Object.entries(TOPS).map(([k, t]) => { const q = btn(t, () => { set('top', k); [...tops.children].forEach(o => o.setAttribute('aria-pressed', String(o === q))); }); q.setAttribute('aria-pressed', String(b.top === k)); return q; }));
      const glow = h('input', { type: 'checkbox', checked: !!b.glow, onchange: () => set('glow', glow.checked ? '#ff4fa0' : null) });
      bike.replaceChildren(h('div', { class: 'bike-box' }, view, h('div', { class: 'bike-form' }, h('label', null, 'Bike name', h('input', { maxlength: 20, value: b.name, oninput: e => set('name', e.target.value) })),
        h('div', { class: 'row' }, Object.entries(COLORS).map(([k, t]) => h('label', { class: 'paint' }, t, h('input', { type: 'color', value: b[k], oninput: e => set(k, e.target.value) })))), tops, h('label', { class: 'check' }, glow, 'Glow under the bike'),
        h('div', { class: 'row' }, btn('No bike', () => { d.bike = null; store(d); state(); drawBikeBox(); })))));
    }
    let world, scale = .42;
    function change(fn, ok = true) {
      if (ok !== true) return U.toast(ok);
      undo.push(JSON.stringify([d.look, d.parts, at])); if (undo.length > 60) undo.shift(); fn(); store(d); refresh();
    }
    // Where a piece starts and ends in the world.
    function span(i) { const m = world.c.marks, a = m.findIndex(q => q.from === i); if (a < 0) return null; let b = a; while (m[b + 1] && m[b + 1].from === i) b++; return [m[a].x, m[b + 1] ? m[b + 1].x : world.c.finish.x - 260]; }
    const wide = () => 800 / scale, most = () => Math.max(1, world.c.finish.x + 300 - wide() + 100);
    function draw() {
      const vw = wide(), vh = 240 / scale, x = -100 + slide.value / 1000 * most(), mid = M.groundAt(world.c, x + vw / 2);
      c.save(); c.scale(scale, scale); M.drawWorld(c, world, x, mid - vh * .66, M.BIKES[0], { w: vw, h: vh });
      const s = span(at); if (s) { c.fillStyle = 'rgba(255,210,63,.28)'; c.fillRect(s[0] - x, 0, s[1] - s[0], vh); c.fillStyle = '#ffd23f'; c.fillRect(s[0] - x, 0, 5, vh); c.fillRect(s[1] - x - 5, 0, 5, vh); }
      c.restore();
    }
    function state() {
      const won = d.beaten === sig(d), sent = d.sent === all(d), few = d.parts.length < 3;
      test.disabled = !d.parts.length; send.disabled = !won || sent || few;
      tell.textContent = sent ? 'This track is uploaded. Change it to make another one.' : few ? 'Add at least 3 pieces.' : !won ? 'Ride it to the finish, then you can upload it.' : 'You beat it! Ready to upload.';
      test.classList.toggle('main', !won); test.textContent = won ? 'Ride it again' : 'Ride it';
    }
    function refresh(stay) {
      at = Math.max(0, Math.min(d.parts.length - 1, at)); world = new M.World(expand(d, '')); world.t = .6;
      looks.replaceChildren(...M.TRACKS.map((t, i) => { const b = btn(['Grass', 'Desert', 'Snow', 'Neon', 'Lava', 'Candy'][i], () => change(() => { d.look = i; })); b.setAttribute('aria-pressed', String(d.look === i)); return b; }));
      const p = d.parts[at];
      picked.replaceChildren(...(p ? [h('b', null, (at + 1) + '. ' + PIECES[p[0]][0] + (PIECES[p[0]][2] ? '' : ', ' + SIZES[p[1]])),
        !PIECES[p[0]][2] && btn('Smaller', () => change(() => { p[1]--; }), p[1] === 0), !PIECES[p[0]][2] && btn('Bigger', () => change(() => { p[1]++; }), p[1] === 2),
        btn('Move left', () => change(() => { d.parts.splice(at, 1); d.parts.splice(--at, 0, p); }), at === 0), btn('Move right', () => change(() => { d.parts.splice(at, 1); d.parts.splice(++at, 0, p); }), at === d.parts.length - 1),
        btn('Delete', () => change(() => { d.parts.splice(at, 1); at--; }))] : [h('span', null, 'No pieces yet. Add one below.')]).filter(Boolean),
        btn('Undo', () => { const u = JSON.parse(undo.pop()); [d.look, d.parts, at] = u; store(d); refresh(); }, !undo.length));
      const s = span(at); if (s && !stay) slide.value = Math.max(0, Math.min(1000, ((s[0] + s[1]) / 2 + 100 - wide() / 2) / most() * 1000));
      state(); draw();
    }
    slide.addEventListener('input', draw);
    cv.addEventListener('click', e => { const r = cv.getBoundingClientRect(), x = -100 + slide.value / 1000 * most() + (e.clientX - r.left) / r.width * wide(); for (let i = 0; i < d.parts.length; i++) { const s = span(i); if (s && x >= s[0] && x < s[1]) { at = i; return refresh(true); } } });
    async function upload() {
      err.textContent = ''; send.disabled = true;
      try {
        if (!S.db) throw new Error('Uploading needs the internet.');
        const { data, error } = await S.db.rpc('send_moto_track', { name: d.name.trim(), author: d.author.trim(), track: { look: d.look, parts: d.parts, ...(d.bike && { bike: d.bike }) }, ms: Math.round(d.time * 1000) }); if (error) throw new Error(error.message);
        d.sent = all(d); d.mine = [data, ...d.mine].slice(0, 100); store(d); game.refresh().then(() => { const it = game.line().find(q => q.code === data); if (it) game.give(it); }).catch(() => { });
        box.replaceChildren(h('h2', null, 'Your track is up!'), h('p', null, 'This is its code. Friends can type it in Pick a track to ride it right away. It also comes after the last track for everyone.'), h('p', { class: 'big-code' }, data), h('div', { class: 'row end' }, h('button', { type: 'button', class: 'btn main', onclick: () => box.close() }, 'Done')));
      } catch (e) { err.textContent = e.message; state(); }
    }
    refresh(); drawBikeBox();
  }
  // Called when someone finishes a test ride.
  function beaten(track, time) { const d = load(); if (JSON.stringify(expand(d, '').parts) === JSON.stringify(track.parts) && M.TRACKS[d.look].top === track.top) { d.time = d.beaten === sig(d) && d.time ? Math.min(d.time, time) : time; d.beaten = sig(d); store(d); } }

  U.motoMaker = { list, find, pick, maker, beaten, start, result, expand, cleanBike, PIECES };
})();
