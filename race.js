// Race: two cars, one track. Everyone gets a random username, and friends race live by typing each other's.
(function () {
  const U = window.UG, h = U.h, S = U.store, KEY = 'unblocked-games-race', W = 864, H = 486, WW = 2400, WH = 1500, STEP = 1 / 120, PI2 = Math.PI * 2, HALF = 72, GAP = 12;
  const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- tracks ---------- */

  const LOOKS = [
    { name: 'Grass', ground: '#6cc04a', dot: '#5aa93c', road: '#5b6070', edge: '#ffffff', tree: '#2f8a3a', tree2: '#46a84f' },
    { name: 'Beach', ground: '#f3d694', dot: '#e4c078', road: '#6d6a72', edge: '#ffffff', tree: '#3aa66a', tree2: '#62c98a' },
    { name: 'Snow', ground: '#eaf4ff', dot: '#d2e4f7', road: '#7d8ba3', edge: '#e8433f', tree: '#2f7a66', tree2: '#ffffff' },
    { name: 'Night', ground: '#1f1d4a', dot: '#2b2963', road: '#3a3a55', edge: '#4fd6e0', tree: '#6a3fc4', tree2: '#ff4fa0' },
    { name: 'Lava', ground: '#4a2a2a', dot: '#6b3326', road: '#2e2a33', edge: '#ffb03a', tree: '#ff7a2f', tree2: '#ffd23f' },
  ];
  // pts: the middle of the road, in tens. things: [kind, how far around (0-999), side (-9 to 9)]. Kinds: 0 boost, 1 oil, 2 cone.
  const TRACKS = [
    { name: 'First Lap', look: 0, laps: 3, pts: [[60, 30], [120, 24], [185, 32], [212, 70], [190, 118], [125, 126], [60, 120], [28, 76]], things: [[0, 120, 0], [0, 620, 3]] },
    { name: 'Beach Bean', look: 1, laps: 3, pts: [[45, 28], [105, 30], [130, 62], [165, 40], [208, 34], [218, 85], [185, 124], [120, 108], [70, 128], [26, 100], [24, 55]], things: [[0, 60, 2], [1, 330, -3], [0, 560, 0], [2, 770, 5], [2, 790, -5]] },
    { name: 'Snow Snake', look: 2, laps: 3, pts: [[28, 26], [75, 24], [88, 62], [115, 88], [142, 58], [150, 24], [205, 24], [218, 66], [186, 84], [214, 118], [170, 130], [105, 128], [55, 122], [24, 84]], things: [[1, 160, 2], [0, 300, 0], [1, 480, -3], [0, 760, 0]] },
    { name: 'Neon Eight', look: 3, laps: 3, pts: [[50, 26], [96, 44], [128, 78], [164, 114], [204, 118], [220, 76], [200, 32], [160, 38], [122, 72], [88, 112], [46, 124], [22, 76]], things: [[0, 210, 0], [2, 400, 4], [0, 600, 0], [1, 860, 0]] },
    { name: 'Volcano Twist', look: 4, laps: 2, pts: [[24, 30], [72, 22], [104, 44], [84, 72], [104, 102], [146, 96], [140, 58], [164, 26], [214, 32], [214, 70], [186, 92], [204, 122], [150, 134], [60, 128], [24, 88]], things: [[0, 30, 0], [1, 170, 0], [2, 300, -4], [0, 430, 0], [1, 640, 3], [0, 880, 0]] },
  ];
  // Works out the smooth road from the points: an even row of spots along the middle.
  function road(data) {
    const P = data.pts.map(([x, y]) => [x * 10, y * 10]), m = P.length, raw = [];
    for (let i = 0; i < m; i++) { const a = P[(i + m - 1) % m], b = P[i], c = P[(i + 1) % m], d = P[(i + 2) % m]; for (let k = 0; k < 24; k++) { const t = k / 24, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); raw.push([f(0), f(1)]); } }
    let len = 0; const at = raw.map((p, i) => { const s = len, q = raw[(i + 1) % raw.length]; len += Math.hypot(q[0] - p[0], q[1] - p[1]); return s; }), n = Math.max(20, Math.round(len / GAP)), mid = []; let j = 0;
    for (let i = 0; i < n; i++) { const s = i * len / n; while (j + 1 < raw.length && at[j + 1] <= s) j++; const p = raw[j], q = raw[(j + 1) % raw.length], e = (j + 1 < raw.length ? at[j + 1] : len) - at[j], t = e ? (s - at[j]) / e : 0; mid.push({ x: p[0] + (q[0] - p[0]) * t, y: p[1] + (q[1] - p[1]) * t }); }
    mid.forEach((p, i) => { const a = mid[(i + n - 1) % n], b = mid[(i + 1) % n]; p.a = Math.atan2(b.y - a.y, b.x - a.x); });
    const things = (data.things || []).map(([k, s, o]) => { const p = mid[Math.floor(s / 1000 * n) % n]; return { k, x: p.x - Math.sin(p.a) * o * 6, y: p.y + Math.cos(p.a) * o * 6, a: p.a }; });
    return { data, name: data.name, look: LOOKS[data.look], laps: data.laps, mid, n, len, things };
  }

  /* ---------- driving ---------- */

  class Car {
    constructor(T, slot) {
      const back = 9 + slot * 5, p = T.mid[(T.n - back) % T.n], o = slot ? 30 : -30;
      Object.assign(this, { T, x: p.x - Math.sin(p.a) * o, y: p.y + Math.cos(p.a) * o, a: p.a, vx: 0, vy: 0, i: (T.n - back) % T.n, prog: -back, off: 0, fast: 0, slip: 0, lost: 0, slow: 0, side: 0, hits: [], skid: false });
    }
    get speed() { return Math.hypot(this.vx, this.vy); }
    get lap() { return clamp(Math.floor(this.prog / this.T.n) + 1, 1, this.T.laps); }
    reset() { const p = this.T.mid[this.i]; this.x = p.x; this.y = p.y; this.a = p.a; this.vx = this.vy = this.lost = this.fast = this.slip = 0; }
    step(inp, other) {
      const dt = STEP, T = this.T, ca = Math.cos(this.a), sa = Math.sin(this.a); let f = this.vx * ca + this.vy * sa, s = -this.vx * sa + this.vy * ca;
      this.fast -= dt; this.slip -= dt; this.slow -= dt; const grass = this.off > HALF + 6, top = this.fast > 0 ? 640 : this.slow > 0 ? 210 : grass ? 185 : 440;
      if (inp.gas) f += (this.fast > 0 ? 900 : 380) * dt * (f < top ? 1 : 0); if (inp.brake) f -= (f > 0 ? 760 : 260) * dt * (f > -130 ? 1 : 0);
      if (f > top) f -= Math.min(f - top, 900 * dt); if (!inp.gas && !inp.brake) f *= Math.exp(-dt * .9);
      const turn = (inp.right ? 1 : 0) - (inp.left ? 1 : 0); this.side += (turn - this.side) * (1 - Math.exp(-dt * 11)); this.a += this.side * 2.9 * dt * clamp(f / 150, -1, 1) * (this.fast > 0 ? .8 : 1);
      s *= Math.exp(-dt * (this.slip > 0 ? .7 : grass ? 4 : 6.5)); this.skid = Math.abs(s) > 95 || (inp.brake && f > 160);
      // Speed follows the car's nose, with a bit of sliding.
      this.vx = f * ca - s * sa; this.vy = f * sa + s * ca; this.x += this.vx * dt; this.y += this.vy * dt;
      if (this.x < 24 || this.x > WW - 24) { this.x = clamp(this.x, 24, WW - 24); this.vx *= -.4; this.hits.push('bump'); } if (this.y < 24 || this.y > WH - 24) { this.y = clamp(this.y, 24, WH - 24); this.vy *= -.4; this.hits.push('bump'); }
      if (other) { const dx = this.x - other.x, dy = this.y - other.y, d = Math.hypot(dx, dy); if (d < 34 && d > .1) { const p = (34 - d) * .5; this.x += dx / d * p; this.y += dy / d * p; this.vx += dx / d * 40; this.vy += dy / d * 40; this.hits.push('bump'); } }
      for (const q of T.things) { const dx = this.x - q.x, dy = this.y - q.y; if (dx * dx + dy * dy > 900) continue; if (q.k === 0) { if (this.fast < .5) this.hits.push('boost'); this.fast = .9; } else if (q.k === 1) { if (this.slip <= 0) this.hits.push('oil'); this.slip = .9; } else if (this.slow <= 0) { this.slow = .5; this.hits.push('cone'); } }
      // Where on the track are we? Only counts on or near the road, so cutting across the middle doesn't help.
      let best = 1e9, to = 0; for (let k = -14; k <= 14; k++) { const p = T.mid[(this.i + k + T.n) % T.n], d = (p.x - this.x) ** 2 + (p.y - this.y) ** 2; if (d < best) { best = d; to = k; } } if (best < 19600) { this.i = (this.i + to + T.n) % T.n; this.prog += to; } this.off = Math.sqrt(best);
      this.lost = this.off > 230 ? this.lost + dt : 0; if (this.lost > 1.6) { this.reset(); this.hits.push('back'); }
    }
    // Drives by itself: aims at a spot ahead and slows down for bends. skill is about .7 to 1.
    auto(skill, lane = 0) {
      const T = this.T, f = this.speed, p = T.mid[(this.i + 9 + Math.round(f / 45)) % T.n], want = Math.atan2(p.y + Math.cos(p.a) * lane - this.y, p.x - Math.sin(p.a) * lane - this.x), d = wrapA(want - this.a); let bend = 0;
      for (let k = 4; k < 30; k += 5) bend = Math.max(bend, Math.abs(wrapA(T.mid[(this.i + k + 7) % T.n].a - T.mid[(this.i + k) % T.n].a))); const top = clamp(500 - bend * 330, 170, 460) * skill;
      return { gas: f < top, brake: f > top + 70, left: d < -.06, right: d > .06 };
    }
  }

  /* ---------- pictures ---------- */

  const disc = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, PI2); c.fill(); };
  const line = (c, T) => { c.beginPath(); T.mid.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath(); };
  function paint(T, scale = 1) {
    const cv = document.createElement('canvas'); cv.width = WW * scale; cv.height = WH * scale; const c = cv.getContext('2d'), L = T.look; c.scale(scale, scale); c.fillStyle = L.ground; c.fillRect(0, 0, WW, WH); let seed = 11; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    c.fillStyle = L.dot; for (let i = 0; i < 260; i++) disc(c, r() * WW, r() * WH, 4 + r() * 16); c.lineJoin = 'round'; line(c, T);
    c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = HALF * 2 + 30; c.stroke(); c.strokeStyle = L.edge; c.lineWidth = HALF * 2 + 12; c.stroke(); c.setLineDash([26, 26]); c.strokeStyle = T.data.look === 3 ? '#ff4fa0' : '#e8433f'; c.stroke(); c.setLineDash([]); c.strokeStyle = L.road; c.lineWidth = HALF * 2; c.stroke(); c.setLineDash([22, 30]); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 4; c.stroke(); c.setLineDash([]);
    const s = T.mid[0]; c.save(); c.translate(s.x, s.y); c.rotate(s.a); for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#1b1b26' : '#fff'; c.fillRect(-12 + j * 12, -HALF + i * 12, 12, 12); } c.restore();
    for (const q of T.things) { c.save(); c.translate(q.x, q.y); c.rotate(q.a); if (q.k === 0) { c.fillStyle = '#ff4fa0'; c.beginPath(); c.roundRect(-26, -20, 52, 40, 8); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 6; for (const x of [-14, 0, 14]) { c.beginPath(); c.moveTo(x - 5, -11); c.lineTo(x + 5, 0); c.lineTo(x - 5, 11); c.stroke(); } } else if (q.k === 1) { c.fillStyle = 'rgba(12,10,24,.85)'; disc(c, 0, 0, 22); disc(c, 17, 9, 11); disc(c, -15, -10, 10); c.fillStyle = 'rgba(150,120,255,.5)'; disc(c, -5, -6, 7); } else { c.fillStyle = 'rgba(0,0,0,.25)'; disc(c, 3, 4, 14); c.fillStyle = '#ff7a2f'; disc(c, 0, 0, 13); c.fillStyle = '#fff'; disc(c, 0, 0, 8); c.fillStyle = '#ff7a2f'; disc(c, 0, 0, 4); } c.restore(); }
    for (let i = 0; i < 230; i++) { const x = r() * WW, y = r() * WH, z = 16 + r() * 18; if (T.mid.some(p => (p.x - x) ** 2 + (p.y - y) ** 2 < (HALF + 24 + z) ** 2)) continue; c.fillStyle = 'rgba(0,0,0,.2)'; disc(c, x + 6, y + 8, z); c.fillStyle = L.tree; disc(c, x, y, z); c.fillStyle = L.tree2; disc(c, x - z * .25, y - z * .3, z * .55); }
    return cv;
  }
  function drawCar(c, q, look, inp = {}) {
    c.save(); c.translate(q.x, q.y); c.rotate(q.a); c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.roundRect(-21, -9, 46, 26, 8); c.fill();
    c.fillStyle = '#1b1b26'; for (const x of [-15, 13]) for (const y of [-13, 13]) { c.save(); c.translate(x, y); if (x > 0) c.rotate((q.side || 0) * .4); c.fillRect(-6, -3.5, 12, 7); c.restore(); }
    c.fillStyle = look.col; c.beginPath(); c.roundRect(-23, -12, 46, 24, [6, 12, 12, 6]); c.fill(); c.fillStyle = look.stripe; c.fillRect(-22, -3.5, 44, 7); c.fillRect(-27, -14, 6, 28); c.fillStyle = '#d8f3ff'; c.beginPath(); c.roundRect(-6, -9, 15, 18, 5); c.fill(); c.fillStyle = '#23314f'; c.beginPath(); c.roundRect(-8, -7, 10, 14, 4); c.fill();
    c.fillStyle = '#fff3b0'; disc(c, 21, -7, 2.6); disc(c, 21, 7, 2.6); if (inp.brake) { c.fillStyle = '#ff3b3b'; c.fillRect(-25, -10, 3, 5); c.fillRect(-25, 5, 3, 5); }
    if (q.fast > 0) { c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(-27, -6); c.lineTo(-44 - Math.random() * 12, 0); c.lineTo(-27, 6); c.fill(); } c.restore();
  }
  function cover(c, w, hh) {
    const T = road(TRACKS[0]); c.save(); c.scale(w / W, hh / H); const p = T.mid[18], pic = paint(T, .5); c.translate(W / 2, H / 2); c.scale(1.7, 1.7); c.translate(-p.x, -p.y); c.drawImage(pic, 0, 0, WW, WH);
    const q = T.mid[14], s = T.mid[20]; drawCar(c, { x: q.x, y: q.y + 26, a: q.a - .08, fast: 1 }, { col: '#1f49d8', stripe: '#ffd23f' }); drawCar(c, { x: s.x, y: s.y - 24, a: s.a + .05 }, { col: '#e8433f', stripe: '#ffffff' }); c.restore();
  }

  /* ---------- usernames ---------- */

  const FIRST = 'Turbo Rocket Speedy Lucky Neon Happy Mighty Sneaky Zippy Cosmic Jumpy Fuzzy Golden Icy Bouncy Thunder Sunny Super Wild Silly Magic Pixel Shiny Crazy Brave Swift Jolly Electric Bubbly Royal'.split(' ');
  const SECOND = 'Fox Panda Tiger Taco Penguin Dragon Waffle Robot Turtle Koala Shark Noodle Falcon Pickle Otter Cookie Wolf Llama Comet Gecko Muffin Rabbit Pirate Ninja Yeti Donut Hamster Eagle Wizard Banana'.split(' ');
  const pickOne = a => a[Math.floor(Math.random() * a.length)], newName = () => pickOne(FIRST) + pickOne(SECOND) + (100 + Math.floor(Math.random() * 900));
  // Only names this game makes are allowed, so nobody can show up with a rude one.
  function goodName(v) { const m = /^([a-z]+)(\d{3})$/i.exec(String(v || '').replace(/\s/g, '')); if (!m) return ''; const low = m[1].toLowerCase(); for (const a of FIRST) if (low.startsWith(a.toLowerCase())) { const b = SECOND.find(q => a.toLowerCase() + q.toLowerCase() === low); if (b) return a + b + m[2]; } return ''; }
  const hex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v), cleanLook = q => ({ col: q && hex(q.col) ? q.col : '#e8433f', stripe: q && hex(q.stripe) ? q.stripe : '#ffffff' });
  const load = () => { let s = {}; try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { } const nice = [['#e8433f', '#ffffff'], ['#1f49d8', '#ffd23f'], ['#3fb950', '#ffffff'], ['#ff7ab8', '#6a3fc4'], ['#ffb03a', '#1d1b3a'], ['#6a3fc4', '#4fd6e0']], [col, stripe] = pickOne(nice); return { name: goodName(s.name) || newName(), car: s.car ? cleanLook(s.car) : { col, stripe }, wins: Math.max(0, Math.floor(+s.wins) || 0) }; };

  /* ---------- talking to a friend's game ---------- */

  // Each player listens on a line named after their username. A race gets its own private line with a random name.
  function phone(me, on) {
    const db = S.db, cid = crypto.randomUUID(), born = Date.now(); let mine = null, room = null, closed = false; const wait = ms => new Promise(r => setTimeout(r, ms));
    const topic = name => 'race-user-' + name.toLowerCase();
    const join = (name, setup) => new Promise((done, fail) => { const ch = db.channel(name, { config: { presence: { key: cid }, broadcast: { ack: false, self: false } } }); setup(ch); const t = setTimeout(() => { db.removeChannel(ch); fail(new Error('That took too long. Check your internet.')); }, 9000); ch.subscribe(s => { if (s === 'SUBSCRIBED') { clearTimeout(t); done(ch); } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') { clearTimeout(t); fail(new Error('Couldn\'t connect. Check your internet.')); } }); });
    async function listen() {
      if (!db) return on.line(false); const name = me.name;
      try {
        const ch = await join(topic(name), q => {
          q.on('broadcast', { event: 'ask' }, ({ payload: p }) => { const from = goodName(p && p.from); if (from && typeof p.room === 'string' && /^[0-9a-f-]{36}$/.test(p.room)) on.asked({ from, room: p.room, car: cleanLook(p.car) }); });
          // Somebody already has this name (or it's open in another tab)? Then this one gets a new name.
          q.on('presence', { event: 'sync' }, () => { const first = Object.entries(q.presenceState()).some(([k, v]) => k !== cid && v.some(m => m.owner && (m.born < born || (m.born === born && k < cid)))); if (first && mine === q) { on.taken(); } });
        });
        if (closed || me.name !== name) return db.removeChannel(ch); mine = ch; await ch.track({ owner: true, born }); on.line(true);
      } catch { if (!closed) { on.line(false); setTimeout(() => { if (!closed && !mine) listen(); }, 8000); } }
    }
    async function enter(id) { if (room) leave(); const ch = await join('race-room-' + id, q => q.on('broadcast', { event: 'm' }, ({ payload }) => { if (room && room.ch === q && payload && typeof payload === 'object') on.msg(payload); })); room = { ch, id }; }
    const say = m => { if (room) room.ch.send({ type: 'broadcast', event: 'm', payload: m }); };
    function leave() { if (!room) return; const r = room; say({ k: 'bye' }); room = null; setTimeout(() => db.removeChannel(r.ch), 400); }
    // Ask a friend to race. Resolves once their game has the message.
    async function call(name) {
      if (!db) throw new Error('Racing a friend needs the internet.'); const id = crypto.randomUUID(); await enter(id); let line = null, here = false;
      try { line = await join(topic(name), q => q.on('presence', { event: 'sync' }, () => { if (Object.values(q.presenceState()).some(v => v.some(m => m.owner))) here = true; })); for (let i = 0; i < 25 && !here; i++) await wait(160); if (!here) throw new Error(name + ' isn\'t here right now. Ask them to open Race, and check the username.'); await line.send({ type: 'broadcast', event: 'ask', payload: { from: me.name, room: id, car: me.car } }); }
      catch (e) { leave(); throw e; } finally { if (line) setTimeout(() => db.removeChannel(line), 600); }
    }
    return { listen, rename() { const m = mine; mine = null; if (m) db.removeChannel(m); return listen(); }, call, enter, say, leave, inRoom: () => !!room, close() { closed = true; leave(); if (mine) db.removeChannel(mine); mine = null; } };
  }

  /* ---------- playing ---------- */

  function mount(host) {
    const save = load(), store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } }; store();
    const canvas = h('canvas', { class: 'screen', width: W, height: H, tabindex: 0, 'aria-label': 'Game: Race' }), c = canvas.getContext('2d');
    const over = h('div', { class: 'over squish-over' }), say = h('p', { class: 'say moto-say', role: 'status', hidden: true }), pads = h('div', { class: 'pads' }), who = h('b', null, save.name), dot = h('i', { title: 'Connecting' }), corner = h('div', { class: 'race-you' }, dot, 'You are ', who);
    const small = (text, fn) => h('button', { type: 'button', class: 'btn small', onclick: fn }, text), btn = (text, fn, main) => h('button', { type: 'button', class: 'btn' + (main ? ' main' : ''), onclick: fn }, text), focus = () => canvas.focus({ preventScroll: true });
    const mute = small(U.sound.muted() ? 'Sound on' : 'Sound off', () => { mute.textContent = U.sound.toggle() ? 'Sound on' : 'Sound off'; focus(); }), quit = small('Menu', () => stop());
    const wrap = h('div', { class: 'player' }, h('div', { class: 'stage' }, canvas, corner, say, over), pads, h('div', { class: 'player-bar' }, h('span', { class: 'keys' }, 'Up to go, Down to brake, Left and Right to steer. R puts you back on the road.'), quit, mute)); host.append(wrap);
    const tone = U.sound.tone, inp = {}; let dead = false, raf = 0, last = 0, acc = 0, sayTimer = 0, hum = 0, T = road(TRACKS[0]), pic = paint(T), item = { name: T.name, T: TRACKS[0], key: 0 }, me = new Car(T, 0), foe = new Car(T, 1), marks = [], t = 0, mode = 'menu', done = null, foeDone = null, test = false, solo = true, cam = { x: 0, y: 0 }, skill = .86;
    let room = null, snaps = [], sent = 0, heard = 0, ask = null, busy = false; // room: {host, name, car}
    function talk(text, ms = 2000) { clearTimeout(sayTimer); say.textContent = text; say.hidden = false; sayTimer = setTimeout(() => { say.hidden = true; }, ms); }
    function card(...kids) { say.hidden = true; over.replaceChildren(h('div', { class: 'over-in' }, ...kids)); over.hidden = false; const b = over.querySelector('input') || over.querySelector('.btn.main') || over.querySelector('button'); if (b && matchMedia('(hover: hover)').matches) b.focus({ preventScroll: true }); }
    const letGo = () => { for (const k in inp) inp[k] = false; }, setTrack = it => { item = it; T = road({ ...it.T, name: it.name }); pic = paint(T); me = new Car(T, 0); foe = new Car(T, 1); marks = []; };

    const line = phone(save, {
      line: ok => { if (dead) return; dot.className = ok ? 'on' : ''; dot.title = ok ? 'Friends can find you' : 'Not connected'; },
      taken: () => { save.name = newName(); who.textContent = save.name; line.rename(); if (mode === 'menu' && !busy) menu(); },
      asked: q => { if (dead || q.from === save.name) return; if (room || ask || busy) { return; } ask = q; const was = mode; if (was === 'race' && solo) mode = 'hold'; tone(660, 880, .15, 'triangle', .1); tone(880, 1175, .2, 'triangle', .1, .15);
        const back = () => { ask = null; if (was === 'race' && mode === 'hold') { over.hidden = true; mode = 'race'; focus(); } else if (mode !== 'race') menu(); }; const timer = setTimeout(() => { if (ask === q) back(); }, 30000);
        document.querySelectorAll('dialog[open]').forEach(d => d.close());
        card(h('h2', null, q.from), h('p', null, 'wants to race you!'), h('div', { class: 'row' }, btn('Race!', async () => { clearTimeout(timer); busy = true; card(h('p', null, 'Joining…')); try { await line.enter(q.room); ask = null; busy = false; room = { host: false, name: q.from, car: q.car }; heard = performance.now(); line.say({ k: 'hello', name: save.name, car: save.car }); lobby(); } catch (e) { ask = null; busy = false; menu(e.message); } }, true), btn('No thanks', async () => { clearTimeout(timer); back(); if (line.inRoom()) return; busy = true; try { await line.enter(q.room); line.say({ k: 'no' }); line.leave(); } catch { } busy = false; }))); },
      msg: m => hear(m),
    });

    function menu(err) {
      mode = 'menu'; done = foeDone = null; const box = h('input', { maxlength: 24, placeholder: 'Friend\'s username', 'aria-label': 'Friend\'s username', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' }), bad = h('p', { class: 'race-err', role: 'alert' }, typeof err === 'string' ? err : '');
      card(h('h2', { class: 'run-title' }, 'Race'), h('p', null, 'You are ', h('b', { class: 'race-name' }, save.name), '. Tell a friend, or type theirs.'),
        h('form', { class: 'race-find', onsubmit: e => { e.preventDefault(); const name = goodName(box.value); if (!box.value.trim()) return box.focus(); if (!name) { bad.textContent = 'That\'s not a username. They look like TurboFox123.'; return; } if (name === save.name) { bad.textContent = 'That\'s you! Type your friend\'s username.'; return; } callFriend(name); } }, box, h('button', { class: 'btn main' }, 'Race them')), bad,
        h('div', { class: 'row' }, btn('Race the computer', () => { solo = true; begin(item.key === 'test' ? { key: 0, name: TRACKS[0].name, T: TRACKS[0] } : item); }), btn('Tracks', () => U.raceMaker.pick(game)), btn('Paint my car', garage), btn('Draw a track', () => U.raceMaker.build(game))));
    }
    async function callFriend(name) {
      busy = true; U.sound.wake(); let off = false; card(h('h2', null, 'Calling ' + name + '…'), h('div', { class: 'row' }, btn('Cancel', () => { off = true; busy = false; room = null; line.leave(); menu(); })));
      try { await line.call(name); if (off) return line.leave(); room = { host: true, name, car: null, waiting: true }; heard = performance.now(); over.querySelector('h2').textContent = 'Waiting for ' + name + ' to say yes…'; setTimeout(() => { if (room && room.waiting && room.name === name) { room = null; busy = false; line.leave(); menu(name + ' didn\'t answer.'); } }, 32000); }
      catch (e) { if (!off) { busy = false; menu(e.message); } }
    }
    const game = { play: it => { if (dead) return; if (room && room.host) { setTrack(it); sendTrack(); return lobby(); } if (room) return; solo = true; begin(it); } };
    const plain = () => ({ name: item.name, look: item.T.look, laps: item.T.laps, pts: item.T.pts, things: item.T.things || [] }), sendTrack = () => line.say({ k: 'track', track: plain() });
    function lobby(note) {
      mode = 'lobby'; busy = false; letGo(); const mini = h('canvas', { width: 240, height: 150, class: 'race-mini', role: 'img', 'aria-label': 'The track: ' + item.name }); mini.getContext('2d').drawImage(paint(T, .1), 0, 0);
      card(h('h2', null, 'You vs ' + room.name), note && h('p', null, note), mini, h('p', null, item.name + ', ' + T.laps + (T.laps === 1 ? ' lap' : ' laps')), room.host ? h('div', { class: 'row' }, btn('Start the race', startRoom, true), btn('Change track', () => U.raceMaker.pick(game)), btn('Leave', bye)) : h('div', null, h('p', null, room.name + ' picks the track and starts the race.'), h('div', { class: 'row' }, btn('Leave', bye))));
    }
    function bye() { room = null; busy = false; line.leave(); menu(); }
    function stop() { document.querySelectorAll('dialog[open]').forEach(d => d.close()); if (busy) return; if (room) return bye(); menu(); }
    function startRoom() { if (!room || !room.host) return; room.ping = performance.now(); line.say({ k: 'ping' }); setTimeout(() => { if (room && room.ping) { room.ping = 0; line.say({ k: 'start', track: plain() }); setTimeout(() => { if (room) go(); }, 60); } }, 1500); }
    function go() { document.querySelectorAll('dialog[open]').forEach(d => d.close()); solo = false; test = false; setTrack(item); if (!room.host) [me, foe] = [new Car(T, 1), new Car(T, 0)]; roll(); }
    function begin(it) { if (it !== item) setTrack(it); else { me = new Car(T, 0); foe = new Car(T, 1); marks = []; } test = !!it.test; solo = true; skill = .8 + Math.random() * .12; roll(); }
    function roll() { U.sound.wake(); letGo(); t = -3.4; done = foeDone = null; snaps = []; mode = 'race'; heard = performance.now(); over.hidden = true; say.hidden = true; cam.x = me.x; cam.y = me.y; focus(); }

    // Messages from the friend's game. Everything is checked, because it comes from another computer.
    function hear(m) {
      if (dead || !room) return; heard = performance.now();
      if (m.k === 'hello' && room.host && room.waiting) { room.waiting = false; room.car = cleanLook(m.car); sendTrack(); tone(660, 990, .2, 'triangle', .1); lobby(room.name + ' is here!'); }
      else if (m.k === 'no' && room.waiting) { const n = room.name; room = null; busy = false; line.leave(); menu(n + ' can\'t race right now.'); }
      else if (m.k === 'bye') { const n = room.name, racing = mode === 'race' && t > 0 && done === null; room = null; busy = false; line.leave(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); menu(racing ? n + ' left the race. You win!' : n + ' left.'); }
      else if (m.k === 'track' && !room.host) { const q = U.raceMaker.clean(m.track); if (q) { setTrack({ key: 'friend', name: q.name, T: q }); if (mode !== 'race') lobby(); } }
      else if (m.k === 'ping' && !room.host) line.say({ k: 'pong' });
      else if (m.k === 'pong' && room.host && room.ping) { const half = Math.min(400, (performance.now() - room.ping) / 2); room.ping = 0; line.say({ k: 'start', track: plain() }); setTimeout(() => { if (room) go(); }, half); }
      else if (m.k === 'start' && !room.host) { const q = U.raceMaker.clean(m.track); if (q) { item = { key: 'friend', name: q.name, T: q }; go(); } }
      else if (m.k === 's' && Array.isArray(m.p) && m.p.length === 6 && m.p.every(Number.isFinite)) { const [x, y, a, vx, vy, prog] = m.p; snaps.push({ at: performance.now(), x: clamp(x, 0, WW), y: clamp(y, 0, WH), a: a / 100, vx: clamp(vx, -900, 900), vy: clamp(vy, -900, 900), prog }); if (snaps.length > 12) snaps.shift(); }
      else if (m.k === 'done' && mode === 'race' && Number.isFinite(m.t)) { foeDone = clamp(m.t, 1, 3600); if (done !== null) result(); else talk(room.name + ' finished! Keep going!'); }
      else if (m.k === 'here') { /* just saying hello */ }
    }
    // The friend's car is drawn a tiny bit in the past, so it moves smoothly between messages.
    function follow(now) {
      if (!snaps.length) return; const at = now - 160; let a = snaps[0], b = null; for (const q of snaps) { if (q.at <= at) a = q; else { b = q; break; } }
      if (b && b !== a && at >= a.at) { const k = (at - a.at) / (b.at - a.at); foe.x = a.x + (b.x - a.x) * k; foe.y = a.y + (b.y - a.y) * k; foe.a = a.a + wrapA(b.a - a.a) * k; } else { const k = clamp((at - a.at) / 1000, 0, .35); foe.x += (a.x + a.vx * k - foe.x) * .35; foe.y += (a.y + a.vy * k - foe.y) * .35; foe.a += wrapA(a.a - foe.a) * .35; } foe.prog = snaps[snaps.length - 1].prog;
    }
    const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') + '.' + Math.floor(s * 10 % 10);
    function crossed() {
      done = Math.round(t * 100) / 100; [523, 659, 784, 1047].forEach((n, i) => tone(n, n, .18, 'square', .05, i * .1)); if (U.won && !test) U.won();
      if (room) { line.say({ k: 'done', t: done }); if (foeDone !== null) result(); else talk('You finished! Waiting for ' + room.name + '…', 6000); } else result();
    }
    function result() {
      const name = room ? room.name : 'the computer', tie = foeDone !== null && foeDone === done, win = foeDone === null || done < foeDone; mode = 'over'; letGo();
      if (test) { U.raceMaker.beaten(item.T); return card(h('h2', null, 'Your track works!'), h('p', null, 'Now you can upload it, so everyone can race on it.'), h('div', { class: 'row' }, btn('Upload it', () => U.raceMaker.build(game), true), btn('Drive it again', () => begin(item)), btn('Menu', () => menu()))); }
      if (win && !tie && room) { save.wins++; store(); }
      card(h('h2', null, tie ? 'It\'s a tie!' : win ? 'You win!' : (room ? name : 'The computer') + ' wins!'), h('p', null, 'Your time: ' + clock(done) + (foeDone !== null ? '. ' + (room ? name : 'The computer') + ': ' + clock(foeDone) : '') + '.'), room && h('p', null, 'You have beaten friends ' + save.wins + (save.wins === 1 ? ' time.' : ' times.')),
        h('div', { class: 'row' }, room ? (room.host ? [btn('Race again', startRoom, true), btn('Change track', () => U.raceMaker.pick(game))] : h('span', null, room.name + ' can start another race.')) : [btn('Race again', () => begin(item), true), btn('Tracks', () => U.raceMaker.pick(game))], btn(room ? 'Leave' : 'Menu', room ? bye : () => menu())));
    }
    function garage() {
      const cv = h('canvas', { width: 260, height: 130, class: 'race-mini', role: 'img', 'aria-label': 'Your car' }), k = cv.getContext('2d'), show = () => { k.fillStyle = '#5b6070'; k.fillRect(0, 0, 260, 130); k.save(); k.translate(130, 65); k.scale(3.4, 3.4); drawCar(k, { x: 0, y: 0, a: 0 }, save.car); k.restore(); store(); }, pick = (label, key) => h('label', { class: 'paint' }, label, h('input', { type: 'color', value: save.car[key], oninput: e => { save.car[key] = e.target.value; show(); } }));
      card(h('h2', null, 'Paint my car'), cv, h('div', { class: 'row' }, pick('Car', 'col'), pick('Stripe', 'stripe')), h('div', { class: 'row' }, btn('New username', () => { save.name = newName(); who.textContent = save.name; store(); line.rename(); garage(); }), btn('Done', () => menu(), true)), h('p', null, 'Your username is ' + save.name + '.')); show();
    }

    const MAP = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
    function key(e) { if (document.querySelector('dialog[open]') || mode !== 'race') return; const on = e.type === 'keydown'; if (on && !e.repeat && e.code === 'KeyR' && t > 0) return me.reset(); const m = MAP[e.code]; if (!m || e.ctrlKey || e.metaKey) return; e.preventDefault(); inp[m] = on; }
    addEventListener('keydown', key); addEventListener('keyup', key); addEventListener('blur', letGo); const gone = () => line.leave(); addEventListener('pagehide', gone);
    const pad = (k, label) => { const b = h('button', { type: 'button', class: 'pad' }, label); b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { } inp[k] = true; }); for (const ev of ['pointerup', 'pointercancel']) b.addEventListener(ev, () => { inp[k] = false; }); b.addEventListener('contextmenu', e => e.preventDefault()); return b; };
    pads.append(h('div', { class: 'pad-set' }, pad('left', 'Left'), pad('right', 'Right')), h('div', { class: 'pad-set' }, pad('brake', 'Brake'), pad('gas', 'Go')));
    // Tells the friend's game we're still here, even when this tab is in the background.
    const beat = setInterval(() => { if (!room || room.waiting) return; line.say({ k: 'here' }); if (performance.now() - heard > 12000) { const n = room.name; room = null; busy = false; line.leave(); menu('Lost the connection to ' + n + '.'); } }, 2500);

    function frame(now) {
      if (dead) return; raf = requestAnimationFrame(frame); const dt = Math.min(room ? .25 : .05, (now - (last || now)) / 1000); last = now;
      if (mode === 'race') {
        const was = t; t += dt; for (const n of [-3, -2, -1]) if (was < n && t >= n) { talk(String(-n), 900); tone(440, 440, .15, 'square', .06); } if (was < 0 && t >= 0) { talk('Go!', 900); tone(880, 880, .35, 'square', .06); }
        if (t > 0) for (acc += dt; acc >= STEP; acc -= STEP) {
          const drive = done === null ? inp : me.auto(.7); me.step(drive, snaps.length || solo ? foe : null); if (solo && !test) { foe.step(foe.auto(foeDone === null ? skill : .6, 16), me); foe.hits.length = 0; if (foeDone === null && foe.prog >= T.n * T.laps) foeDone = Math.round(t * 100) / 100; }
          for (const e of me.hits.splice(0)) { if (e === 'boost') tone(300, 1300, .3, 'sawtooth', .03); if (e === 'oil') tone(500, 180, .3, 'triangle', .08); if (e === 'cone') tone(240, 120, .08, 'square', .05); if (e === 'bump' && Math.random() < .3) tone(150, 70, .08, 'triangle', .1); if (e === 'back') talk('Back on the road!'); }
          if (me.skid && me.off < HALF + 20 && Math.random() < .25) { marks.push([me.x - Math.cos(me.a) * 14, me.y - Math.sin(me.a) * 14]); if (marks.length > 500) marks.shift(); } if (done === null && me.prog >= T.n * T.laps) { crossed(); if (mode !== 'race') break; }
        }
        if (room) { follow(now); if (now - sent > 125) { sent = now; line.say({ k: 's', p: [Math.round(me.x), Math.round(me.y), Math.round(me.a * 100), Math.round(me.vx), Math.round(me.vy), me.prog] }); } }
        if (t > 0 && done === null && now > hum) { const s = me.speed / 440; tone(60 + s * 90 + (inp.gas ? 14 : 0), 56 + s * 90, .11, 'sawtooth', .012); hum = now + 95; }
      }
      const k = 1 - Math.exp(-dt * 6), Z = 1.05, vw = W / Z, vh = H / Z; cam.x += (me.x + me.vx * .28 - cam.x) * k; cam.y += (me.y + me.vy * .28 - cam.y) * k; const x = clamp(cam.x - vw / 2, 0, WW - vw), y = clamp(cam.y - vh / 2, 0, WH - vh);
      c.save(); c.scale(Z, Z); c.drawImage(pic, x, y, vw, vh, 0, 0, vw, vh); c.translate(-x, -y); c.fillStyle = 'rgba(20,18,30,.3)'; for (const q of marks) c.fillRect(q[0] - 3, q[1] - 3, 6, 6);
      if (!test) drawCar(c, foe, room && room.car || { col: '#8b93a6', stripe: '#1b1b26' }); drawCar(c, me, save.car, inp);
      c.font = 'bold 14px Nunito, sans-serif'; c.textAlign = 'center'; const tag = (q, text) => { c.fillStyle = 'rgba(29,27,58,.7)'; const w = c.measureText(text).width + 14; c.beginPath(); c.roundRect(q.x - w / 2, q.y - 48, w, 20, 10); c.fill(); c.fillStyle = '#fff'; c.fillText(text, q.x, q.y - 33); }; if (!test && mode !== 'menu') tag(foe, room ? room.name : 'Computer'); c.restore();
      if (mode !== 'race' && mode !== 'hold') return;
      c.save(); if (canvas.clientWidth < 500) c.scale(1.6, 1.6); c.fillStyle = 'rgba(29,27,58,.72)'; c.beginPath(); c.roundRect(12, 12, 250, 34, 17); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 17px Nunito, sans-serif'; c.textAlign = 'left'; const first = me.prog >= foe.prog; c.fillText('Lap ' + me.lap + ' of ' + T.laps + '   ' + clock(Math.max(0, done === null ? t : done)) + (test ? '' : '   ' + (first ? '1st' : '2nd')), 28, 35); c.restore();
      const mx = W - 172, my = H - 112, ms = 160 / WW; c.fillStyle = 'rgba(29,27,58,.6)'; c.beginPath(); c.roundRect(mx - 6, my - 6, 172, 112, 10); c.fill(); c.save(); c.translate(mx, my); c.scale(ms, ms); line2(c, T); c.strokeStyle = '#fff'; c.lineWidth = 70; c.stroke(); if (!test) { c.fillStyle = room && room.car ? room.car.col : '#8b93a6'; disc(c, foe.x, foe.y, 75); } c.fillStyle = '#ffd23f'; disc(c, me.x, me.y, 85); c.restore();
    }
    const line2 = line0; menu(); line.listen(); raf = requestAnimationFrame(frame);
    return () => { dead = true; cancelAnimationFrame(raf); clearInterval(beat); clearTimeout(sayTimer); line.close(); wrap.remove(); removeEventListener('keydown', key); removeEventListener('keyup', key); removeEventListener('blur', letGo); removeEventListener('pagehide', gone); };
  }
  const line0 = line;

  U.race = { mount, cover, road, paint, Car, TRACKS, LOOKS, goodName, newName };
  U.STARTERS.splice(1, 0, { id: 'race', custom: true, mountGame: mount, cover, kind: 'Racing with friends', starter: true, title: 'Race', author: 'Unblocked Games', about: 'You get a random username. Tell it to a friend, type in theirs, and race each other live. You can also race the computer and draw your own tracks.', mode: 'jump' });
})();
