// Squish Drive: do parkour to collect squishies, then drive over them slowly. Made to be calm, with soft sounds.
(function () {
  const U = window.UG, h = U.h, KEY = 'unblocked-games-squish', W = 864, H = 486, STEP = 1 / 120, PI2 = Math.PI * 2;

  /* ---------- squishies ---------- */

  // shape: how tall it is from left (-1) to right (1). rise: seconds to puff back up. wob: how much it jiggles. sound: see squishSound.
  const round = u => Math.pow(Math.max(0, 1 - u * u), .5), box = u => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 7)), .5);
  const bump = (u, at, wide) => Math.max(0, 1 - Math.abs(u - at) / wide);
  const KINDS = [
    { id: 'jelly', name: 'Jelly Blob', col: '#ff6fa3', dark: '#d63f7b', w: 52, h: 58, rise: .35, wob: 1, sound: 'jelly', shape: round, face: 1, clear: 1 },
    { id: 'bubble', name: 'Bubble Wrap', col: '#bfe6ff', dark: '#7db8e0', w: 74, h: 34, rise: 2.6, wob: 0, sound: 'pop', shape: u => box(u) * (.72 + .28 * Math.abs(Math.sin((u + 1) * Math.PI * 3))), spots: 'bubble', clear: 1 },
    { id: 'mochi', name: 'Mochi Bun', col: '#f7f1e4', dark: '#d9c8a8', w: 50, h: 50, rise: 1.6, wob: .2, sound: 'soft', shape: u => Math.pow(Math.max(0, 1 - u * u), .4), face: 1, blush: 1 },
    { id: 'slime', name: 'Slime Pile', col: '#7ee05a', dark: '#3fa52e', w: 70, h: 46, rise: 1.1, wob: .7, sound: 'slime', shape: u => round(u) * (.62 + .38 * Math.exp(-u * u * 7)), clear: 1, goo: 1 },
    { id: 'marsh', name: 'Marshmallow', col: '#ffffff', dark: '#e8cfe0', w: 44, h: 60, rise: 1.9, wob: .15, sound: 'soft', shape: box, face: 1 },
    { id: 'beads', name: 'Bead Ball', col: '#ffe28a', dark: '#e0aa3a', w: 50, h: 56, rise: 1.2, wob: .35, sound: 'beads', shape: round, spots: 'beads', bits: 1 },
    { id: 'cat', name: 'Cat Loaf', col: '#ffb469', dark: '#d9803a', w: 58, h: 60, rise: 1.4, wob: .3, sound: 'squeak', shape: u => Math.max(box(u) * .74, .7 + .3 * bump(u, -.62, .24) - (Math.abs(u + .62) > .24 ? 9 : 0), .7 + .3 * bump(u, .62, .24) - (Math.abs(u - .62) > .24 ? 9 : 0)), face: 1, blush: 1 },
    { id: 'foam', name: 'Crunchy Foam', col: '#c9a6ff', dark: '#8d62d6', w: 56, h: 50, rise: 2.2, wob: 0, sound: 'crunch', shape: u => box(u) * (.86 + .14 * Math.sin(u * 19)), spots: 'foam', bits: 1 },
    { id: 'cloud', name: 'Cloud Dough', col: '#dff4ff', dark: '#a4cfe8', w: 76, h: 54, rise: 2.4, wob: .1, sound: 'soft', shape: u => Math.max(.62 * round((u + .55) / .45), round(u / .5), .7 * round((u - .52) / .48), .4 * box(u)), face: 1 },
    { id: 'sand', name: 'Soft Sand Castle', col: '#f0cf8e', dark: '#c59a4e', w: 62, h: 62, rise: 3, wob: 0, sound: 'sand', shape: u => box(u) * (Math.abs(u) < .42 ? (Math.sin(u * 22) > 0 ? 1 : .86) : (Math.sin(u * 22) > 0 ? .7 : .58)), spots: 'sand', bits: 1 },
    { id: 'donut', name: 'Squishy Donut', col: '#ff9ccf', dark: '#c9793f', w: 60, h: 44, rise: 1.7, wob: .25, sound: 'soft', shape: u => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 3)), .5), spots: 'sprinkle' },
    { id: 'ice', name: 'Crackle Ice', col: '#a8f0ff', dark: '#58bcd8', w: 54, h: 48, rise: 2.8, wob: 0, sound: 'crackle', shape: u => box(u) * (.8 + .2 * Math.abs(((u + 1) * 2.5 % 1) - .5) * 2), spots: 'ice', clear: 1, bits: 1 },
    { id: 'rainbow', name: 'Rainbow Puff', col: '#ff8a8a', dark: '#b07bff', w: 66, h: 64, rise: 1.3, wob: .6, sound: 'chime', shape: round, face: 1, bands: ['#ff7a7a', '#ffb45c', '#ffe46b', '#86e07a', '#6fc3ff', '#b58bff'], rare: 1 },
    { id: 'galaxy', name: 'Galaxy Goo', col: '#5a3fb8', dark: '#23184f', w: 68, h: 58, rise: 1, wob: .9, sound: 'chime', shape: u => round(u) * (.75 + .25 * Math.exp(-u * u * 6)), spots: 'stars', face: 1, goo: 1, rare: 1 },
  ];
  const kindOf = id => KINDS.find(k => k.id === id) || KINDS[0];
  const COLS = 41, SPOT = { beads: ['#ff5f8f', '#4fc3ff', '#7ee05a', '#fff', '#b07bff'], sprinkle: ['#fff', '#ffe46b', '#6fc3ff', '#86e07a'], stars: ['#fff', '#ffd9ff', '#8fe3ff'], foam: ['#b088f5', '#dcc6ff'], sand: ['#dcb56b', '#fbe3b4'], ice: ['#fff', '#d6faff'], bubble: ['#e9f8ff'] };

  // One squishy on the ground. Each column of it can be pressed down on its own, so it really changes shape under a wheel.
  class Squishy {
    constructor(kind, x) {
      this.k = kind; this.x = x; this.wide = 1; this.bulge = 0; this.j = 0; this.jv = 0; this.flat = 0; this.done = false; this.comp = 0;
      this.rest = Float32Array.from({ length: COLS }, (_, i) => Math.max(0, kind.shape((i / (COLS - 1)) * 2 - 1)) * kind.h); this.hs = Float32Array.from(this.rest);
      this.area = this.rest.reduce((a, b) => a + b, 0); this.spots = [];
      const list = SPOT[kind.spots]; if (list) { let n = kind.id.length * 97 + 5; const r = () => (n = (n * 16807) % 2147483647) / 2147483647, count = { bubble: 14, sprinkle: 22, beads: 60, stars: 34, sand: 60, foam: 46, ice: 16 }[kind.spots]; for (let i = 0; i < count; i++) this.spots.push({ u: r() * 1.8 - .9, v: kind.spots === 'sprinkle' ? .55 + r() * .38 : .06 + r() * .84, r: { bubble: 5, beads: 3.6, stars: 1.6, sand: 1.4, foam: 2.6, ice: 3, sprinkle: 2 }[kind.spots] * (.7 + r() * .6), a: r() * 3, col: list[Math.floor(r() * list.length)] }); }
    }
    colX(i) { return this.x + ((i / (COLS - 1)) * 2 - 1) * this.k.w * this.wide; }
    // limit(x) is the lowest thing above that spot. Returns how much got pressed this step.
    step(dt, limit) {
      let pressed = 0, lost = 0; const up = 1 - Math.exp(-dt * 2.2 / this.k.rise), puff = 1 + this.bulge * .55 + this.j;
      for (let i = 0; i < COLS; i++) {
        const want = this.rest[i] * puff, lim = limit ? limit(this.colX(i)) : 1e9; let y = this.hs[i] + (want - this.hs[i]) * (this.hs[i] > want ? 1 - Math.exp(-dt * 14) : up);
        if (y > lim) { pressed += Math.max(0, this.hs[i] - lim); y = Math.max(1, lim); } this.hs[i] = y; lost += Math.max(0, this.rest[i] - y);
      }
      this.flat = lost / this.area; const soft = 1 - Math.exp(-dt * 12); this.wide += (1 + this.flat * .3 - this.wide) * soft; this.bulge += (this.flat * .7 - this.bulge) * soft;
      if (this.k.wob) { if (pressed) this.jv -= pressed / this.area * 5 * this.k.wob; this.jv += (-this.j * 260 - this.jv * 5) * dt; this.j = Math.max(-.22, Math.min(.22, this.j + this.jv * dt)); }
      return pressed / this.area;
    }
    drawAt(c, y) {
      const k = this.k, n = COLS, X = i => this.colX(i) - this.x, x0 = this.x; c.save(); c.translate(x0, y);
      const at = u => { const f = Math.max(0, Math.min(n - 1.001, (u + 1) / 2 * (n - 1))), i = Math.floor(f); return this.hs[i] + (this.hs[i + 1] - this.hs[i]) * (f - i); }, wide = k.w * this.wide;
      const path = (m = 1) => { c.beginPath(); c.moveTo(X(0), 0); for (let i = 0; i < n - 1; i++) { const a = -this.hs[i] * m, b = -this.hs[i + 1] * m; c.quadraticCurveTo(X(i), a, (X(i) + X(i + 1)) / 2, (a + b) / 2); } c.lineTo(X(n - 1), -this.hs[n - 1] * m); c.lineTo(X(n - 1), 0); c.closePath(); };
      c.fillStyle = 'rgba(40,25,70,.16)'; c.beginPath(); c.ellipse(0, 2, wide * 1.06, 6, 0, 0, PI2); c.fill();
      const top = Math.max(8, ...this.hs), g = c.createLinearGradient(0, -top, 0, 0); g.addColorStop(0, k.col); g.addColorStop(1, k.dark);
      c.globalAlpha = k.clear ? .9 : 1; path(); c.fillStyle = g; c.fill(); c.globalAlpha = 1; c.save(); path(); c.clip();
      if (k.bands) k.bands.forEach((col, b) => { path(1 - b / k.bands.length); c.fillStyle = col; c.fill(); });
      if (k.id === 'donut') { c.fillStyle = '#d99a5b'; path(.42); c.fill(); }
      for (const s of this.spots) { const x = s.u * wide, yy = -s.v * at(s.u); c.fillStyle = s.col; if (k.spots === 'sprinkle') { c.save(); c.translate(x, yy); c.rotate(s.a); c.fillRect(-4, -1.5, 8, 3); c.restore(); } else if (k.spots === 'ice') { c.beginPath(); c.moveTo(x - s.r * 2, yy); c.lineTo(x, yy - s.r * 1.6); c.lineTo(x + s.r, yy + s.r); c.fill(); } else { c.beginPath(); c.arc(x, yy, s.r, 0, PI2); if (k.spots === 'bubble') { c.globalAlpha = .55; c.fill(); c.globalAlpha = 1; c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.stroke(); } else c.fill(); } }
      // shine along the top
      c.globalAlpha = .5; c.strokeStyle = '#fff'; c.lineWidth = 4.5; c.lineCap = 'round'; c.beginPath(); for (let u = -.66; u <= -.18; u += .08) c.lineTo(u * wide, -at(u) * .84); c.stroke(); c.globalAlpha = 1; c.restore();
      if (k.face) {
        const ink = k.id === 'galaxy' ? '#fff' : '#3a2348', hh = at(0), tight = Math.min(at(-.24), at(.24)) < k.h * .5; c.fillStyle = c.strokeStyle = ink; c.lineWidth = 2.4;
        for (const s of [-1, 1]) { const x = s * .24 * wide, yy = -Math.max(8, at(s * .24) * .56); if (tight) { c.beginPath(); c.moveTo(x - 4 * s, yy - 3); c.lineTo(x + 3 * s, yy); c.lineTo(x - 4 * s, yy + 3); c.stroke(); } else { c.beginPath(); c.arc(x, yy, 3.6, 0, PI2); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 1.2, yy - 1.3, 1.2, 0, PI2); c.fill(); c.fillStyle = ink; } if (k.blush) { c.fillStyle = 'rgba(255,110,140,.45)'; c.beginPath(); c.ellipse(s * .43 * wide, -at(s * .43) * .44, 5, 3, 0, 0, PI2); c.fill(); c.fillStyle = ink; } }
        if (hh > 15) { c.beginPath(); if (tight) c.ellipse(0, -hh * .4, 3.4, 2.6, 0, 0, PI2); else c.arc(0, -hh * .5, 4, .25, Math.PI - .25); tight ? c.fill() : c.stroke(); }
      }
      c.restore();
    }
  }
  const SHOW = {}; // still copies, for pick-ups and lists
  function drawKind(c, kind, x, y, scale) { const s = SHOW[kind.id] || (SHOW[kind.id] = new Squishy(kind, 0)); c.save(); c.translate(x, y); c.scale(scale, scale); s.drawAt(c, 0); c.restore(); }

  /* ---------- parkour ---------- */

  // Steps, going right: gap, how much higher (minus is up), width, squishies (1 on it, 2 in the jump before it, 3 both).
  const COURSES = [
    { name: 'Pillow Path', sky: ['#ffd9e8', '#fff3d6'], far: '#ffc4dc', top: '#ff9cc2', side: '#e8739f', water: '#ffffff', steps: [['p', 80, 0, 190, 1], ['p', 90, -40, 150, 2], ['p', 100, -30, 150, 1], ['p', 110, 40, 170, 3], ['cp'], ['b', 30, 0], ['p', 60, -170, 170, 1], ['p', 120, 40, 140, 2], ['p', 110, 60, 200, 1], ['p', 100, -50, 160, 3], ['p', 120, 0, 160, 1]] },
    { name: 'Kitchen Climb', sky: ['#c9f2e4', '#fdf6d8'], far: '#a5e0cc', top: '#58c9a0', side: '#2f9a78', water: '#fff6c9', steps: [['p', 100, -50, 130, 1], ['c', 90, -30, 90, 2], ['c', 90, -30, 90, 0], ['p', 100, 20, 150, 1], ['cp'], ['m', 150, 0, 90, 90, 'x', 1], ['p', 150, -20, 150, 2], ['p', 100, -50, 130, 0], ['b', 50, 0], ['p', 70, -180, 170, 1], ['cp'], ['c', 100, 30, 80, 2], ['m', 90, 30, 90, 60, 'y', 1], ['p', 110, 20, 150, 3], ['p', 120, -50, 130, 1]] },
    { name: 'Bubble Bath', sky: ['#bfe9ff', '#e9dcff'], far: '#9fd6f5', top: '#6cb8ff', side: '#3f86d6', water: '#f2fbff', steps: [['b', 60, 0], ['p', 70, -180, 110, 3], ['b', 90, 60], ['p', 80, -180, 120, 1], ['cp'], ['m', 130, 40, 80, 70, 'x', 2], ['m', 160, 0, 80, 70, 'y', 1], ['p', 120, 20, 130, 1], ['cp'], ['p', 100, -50, 130, 0], ['b', 50, 0], ['p', 70, -180, 150, 1], ['c', 110, 40, 70, 2], ['c', 100, 0, 70, 0], ['c', 100, 0, 70, 2], ['p', 100, -30, 160, 1], ['b', 80, 30], ['p', 70, -180, 150, 3]] },
    { name: 'Cloud Loft', sky: ['#8fb6ff', '#ffd3ec'], far: '#b9cfff', top: '#ffffff', side: '#bccdf5', water: '#ffe9f6', steps: [['m', 140, -20, 80, 90, 'x', 1], ['m', 150, -30, 80, 60, 'y', 2], ['p', 110, -20, 110, 1], ['cp'], ['p', 100, -50, 130, 0], ['b', 50, 0], ['p', 70, -180, 110, 1], ['c', 120, 0, 60, 2], ['b', 90, 20], ['c', 80, -170, 70, 1], ['c', 110, -20, 60, 0], ['p', 110, 20, 130, 3], ['cp'], ['m', 150, 20, 70, 110, 'x', 1], ['c', 150, -10, 70, 2], ['p', 100, -50, 130, 0], ['b', 50, 0], ['p', 70, -180, 160, 1], ['p', 130, 20, 110, 2], ['p', 130, -40, 150, 1]] },
    { name: 'Midnight Sky', sky: ['#241c5c', '#7a4fb0'], far: '#372a7a', top: '#b58bff', side: '#6d46c4', water: '#4c3a9e', night: 1, steps: [['c', 120, -30, 70, 1], ['c', 120, -30, 60, 2], ['m', 140, 0, 70, 100, 'x', 1], ['p', 140, -30, 110, 1], ['cp'], ['p', 100, -50, 130, 0], ['b', 50, 0], ['p', 70, -180, 110, 1], ['b', 110, 30], ['m', 90, -170, 80, 80, 'x', 1], ['c', 130, -30, 60, 2], ['p', 120, 0, 110, 1], ['cp'], ['m', 150, 0, 70, 90, 'y', 2], ['m', 140, 0, 70, 90, 'y', 1], ['c', 120, 0, 60, 0], ['p', 100, -50, 130, 0], ['b', 50, 0], ['p', 70, -180, 120, 1], ['c', 130, 10, 60, 2], ['b', 100, 20], ['p', 90, -180, 150, 3], ['p', 130, 0, 150, 1]] },
  ];
  const PW = 11, PH = 36, RUN = 250, JUMP = 570, GRAV = 1500;

  class Parkour {
    constructor(n, rnd = Math.random, extra = []) {
      const C = this.C = typeof n === 'object' ? n : COURSES[n], lv = typeof n === 'object' ? 2 : n;
      this.n = n; this.t = 0; this.events = []; this.falls = 0; this.solid = []; this.toys = []; this.cps = []; this.state = 'run';
      let x = 0, y = 300, from = -1; const S = this.solid, add = o => { o.from = from; S.push(o); return o; }, usual = [...KINDS.filter(k => !k.rare), ...extra, ...(C.toys || [])], rare = KINDS.filter(k => k.rare); let bag = [];
      // Random squishies, but no kind comes twice until they have all come up. Homemade ones come up first.
      const toy = (tx, ty, on) => { if (!bag.length) bag = usual.map(k => [rnd() + (k.data ? .7 : 0), k]).sort((a, b) => a[0] - b[0]).map(q => q[1]); this.toys.push({ x: tx, y: ty, on, dx: on ? tx - on.x : 0, dy: on ? ty - on.y : 0, k: rnd() < .06 + lv * .02 ? rare[Math.floor(rnd() * rare.length)] : bag.pop(), got: false }); };
      add({ kind: 'p', x: -260, y, w: 470, h: 40 }); x = 210; this.cps.push({ x: 40, y });
      for (const st of C.steps) {
        const [kind, a, b, w, s, d, e] = st; from = st.from;
        if (kind === 'cp') { const o = S[S.length - 1]; this.cps.push({ x: o.x + o.w / 2, y: o.y }); continue; }
        const wide = kind === 'b' ? 64 : w, many = kind === 'b' ? 0 : kind === 'm' ? e : s; x += a; y += b;
        const o = add({ kind, x, y, w: wide, h: kind === 'p' ? 40 : 16 }); if (kind === 'm') { o.ox = x; o.oy = y; o.amp = s; o.axis = d; if (d === 'x') { o.x = o.ox = x + s * .25; x += s * .5; } }
        if (many & 1) toy(o.x + wide / 2, y - 24, o); if (many & 2) toy(o.x - a / 2, Math.min(y, y - b) - 92); x += wide;
      }
      from = -1; add({ kind: 'p', x: x + 90, y, w: 420, h: 40 }); this.finish = { x: x + 330, y }; this.low = Math.max(...S.map(o => o.y)) + 170; this.cp = 0; this.spawn();
    }
    say(name, data) { this.events.push([name, data]); }
    spawn() { const q = this.cps[this.cp]; Object.assign(this, { x: q.x, y: q.y, vx: 0, vy: 0, on: null, coy: 0, buf: 0, face: 1, held: false, state: 'run', wait: 0 }); for (const o of this.solid) if (o.kind === 'c') { o.hit = 0; o.gone = 0; } }
    get got() { return this.toys.filter(q => q.got); }
    copy() { const w = Object.assign(Object.create(Parkour.prototype), this); w.events = []; w.solid = this.solid.map(o => ({ ...o })); w.on = this.on && w.solid[this.solid.indexOf(this.on)]; w.toys = this.toys.map(q => ({ ...q, on: q.on && w.solid[this.solid.indexOf(q.on)] })); return w; }
    floorAt(o, x) { return x > o.x - PW + 1 && x < o.x + o.w + PW - 1 && !o.gone; }
    step(inp) {
      const dt = STEP; this.t += dt;
      for (const o of this.solid) {
        if (o.kind === 'm') { const v = Math.sin(this.t * 1.5 + o.ox) * o.amp, px = o.x, py = o.y; if (o.axis === 'x') o.x = o.ox + v; else o.y = o.oy + v; if (this.on === o) { this.x += o.x - px; this.y += o.y - py; } }
        if (o.kind === 'c' && o.hit) { o.hit += dt; if (o.hit > .75 && !o.gone) { o.gone = 1; if (this.on === o) this.on = null; this.say('crumb', o); } if (o.hit > 3) { o.hit = 0; o.gone = 0; } }
      }
      for (const q of this.toys) if (q.on) { q.x = q.on.x + q.dx; q.y = q.on.y + q.dy; }
      if (this.state === 'fall') { this.vy = 60; this.y += 60 * dt; if ((this.wait -= dt) <= 0) this.spawn(); return; }
      if (this.state !== 'run') return;
      const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0); if (dir) this.face = dir; this.coy -= dt; this.buf -= dt; if (this.on) this.coy = .1; if (inp.press) this.buf = .13;
      { const want = dir * RUN, k = (this.on ? 2600 : 1700) * dt; this.vx += Math.max(-k, Math.min(k, want - this.vx)); }
      if (this.buf > 0 && this.coy > 0) { this.vy = -JUMP; this.on = null; this.coy = this.buf = 0; this.held = true; this.say('jump'); }
      if (this.held && !inp.jump && this.vy < -240) this.vy = -240; if (this.vy >= 0) this.held = false;
      if (!this.on) this.vy = Math.min(760, this.vy + GRAV * dt);
      const oy = this.y; this.x += this.vx * dt;
      if (this.on) { if (!this.floorAt(this.on, this.x)) this.on = null; else this.y = this.on.y; }
      if (!this.on) {
        const fast = this.vy; this.y += this.vy * dt;
        for (const o of this.solid) {
          if (!this.floorAt(o, this.x)) continue;
          if (this.vy >= 0 && oy <= o.y + 5 && this.y >= o.y) { this.y = o.y; if (o.kind === 'b') { this.vy = -860; this.held = false; o.squash = this.t; this.say('boing'); break; } this.vy = 0; this.on = o; if (o.kind === 'c' && !o.hit) o.hit = .001; if (fast > 200) this.say('land'); break; }
        }
      }
      for (const q of this.toys) if (!q.got && Math.abs(q.x - this.x) < 34 && Math.abs(q.y - 14 - (this.y - PH / 2)) < 42) { q.got = true; this.say('toy', q); }
      while (this.cp + 1 < this.cps.length && this.on && this.x > this.cps[this.cp + 1].x - 30) { this.cp++; this.say('cp'); }
      if (this.y > this.low) { this.state = 'fall'; this.wait = .7; this.falls++; this.vx = 0; this.say('plop'); }
      if (this.on && this.x > this.finish.x) { this.state = 'won'; this.say('won'); }
    }
  }

  /* ---------- driving ---------- */

  // Beating a course unlocks the next car. ws: wheels as [where along the car, size]. low: how high the bottom of the car is.
  const CARS = [
    { name: 'Bubble Car', col: '#ff6b6b', dark: '#c93c4c', ws: [[-52, 25], [52, 25]], low: 25, nose: 92, body: 'mini' },
    { name: 'Ice Cream Van', col: '#ffd1e8', dark: '#e58ab8', ws: [[-62, 26], [62, 26]], low: 27, nose: 104, body: 'van' },
    { name: 'Donut Car', col: '#8a5a3c', dark: '#5f3a24', ws: [[-56, 34], [56, 34]], low: 34, nose: 98, body: 'mini', tire: 'donut' },
    { name: 'Monster Truck', col: '#4fc3a1', dark: '#22806a', ws: [[-66, 46], [66, 46]], low: 56, nose: 100, body: 'truck' },
    { name: 'Steamroller', col: '#ffd23f', dark: '#c4920f', ws: [[-58, 34], [58, 48]], low: 34, nose: 108, body: 'roller', tire: 'drum' },
    { name: 'Moon Limo', col: '#3a2d80', dark: '#1d1450', ws: [[-108, 26], [-4, 26], [104, 26]], low: 26, nose: 146, body: 'limo' },
  ];
  class Drive {
    constructor(kinds, car, endless) {
      this.car = car; this.x = 0; this.v = 0; this.t = 0; this.spin = 0; this.lift = car.ws.map(() => 0); this.items = []; this.events = []; this.squished = 0; this.endless = endless && kinds; this.next = 300; this.state = 'drive';
      if (!endless) { kinds.forEach(k => this.put(k)); this.end = this.next + 260; } this.fill(); this.total = this.items.length;
    }
    put(k) { this.next += k.w; this.items.push(new Squishy(k, this.next)); this.next += k.w + 46; }
    fill() { if (this.endless) { while (this.next < this.x + 1100) this.put(this.endless[Math.floor(Math.random() * this.endless.length)]); this.items = this.items.filter(q => q.x > this.x - 1400); } }
    limit(x) {
      const car = this.car, d = x - this.x; let y = 1e9;
      car.ws.forEach(([at, r], i) => { const q = d - at; if (Math.abs(q) < r) y = Math.min(y, this.lift[i] + r - Math.sqrt(r * r - q * q)); });
      const low = car.low + 4; if (d > -car.nose && d < car.nose) y = Math.min(y, low); else y = Math.min(y, low + (Math.abs(d) - car.nose) * 2.4); return y;
    }
    step(dt, inp) {
      this.t += dt; const want = inp.go ? 125 : inp.back ? -105 : 0; this.v += (want - this.v) * (1 - Math.exp(-dt * (want ? 1.8 : 3.2))); let nx = this.x + this.v * dt; if (nx < -60 || !this.endless && nx > this.end + 60) { nx = this.x; this.v = 0; } if (this.endless) nx = Math.max(nx, this.next - 2600);
      this.spin += nx - this.x; this.x = nx;
      this.car.ws.forEach(([at, r], i) => { let up = 0; const wx = this.x + at; for (const q of this.items) { const u = (wx - q.x) / (q.k.w * q.wide); if (Math.abs(u) < 1) up = Math.max(up, 3 + q.k.h * .12 * Math.pow(1 - u * u, .5)); } this.lift[i] += (up - this.lift[i]) * (1 - Math.exp(-dt * 16)); });
      for (const q of this.items) {
        if (Math.abs(q.x - this.x) > 700) continue; const p = q.step(dt, Math.abs(q.x - this.x) < 330 ? x => this.limit(x) : null); q.comp += p;
        if (q.comp > .035) { this.events.push(['squish', q, Math.min(1, q.comp * 5)]); q.comp = 0; } else q.comp *= Math.exp(-dt * 2);
        if (!q.done && this.car.ws.some(([at]) => Math.abs(this.x + at - q.x) < 8)) { q.done = true; this.squished++; this.events.push(['new', q]); }
      }
      if (!this.endless && this.state === 'drive' && this.squished === this.total && this.x > this.end) { this.state = 'done'; this.events.push(['done']); } this.fill();
    }
  }

  /* ---------- pictures ---------- */

  const disc = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, PI2); };
  const slab = (c, x, y, w, hh, r) => { c.beginPath(); c.roundRect(x, y, w, hh, r); };
  function backdrop(c, sky, cx, night, t, cy = 0, W = 864, H = 486) {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]); c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (night) { c.fillStyle = '#fff'; for (let i = 0; i < 50; i++) { c.globalAlpha = .3 + .3 * Math.sin(t + i); disc(c, ((i * 173 - cx * .05) % W + W) % W, (i * 97) % (H * .8), 1 + i % 3 * .6); c.fill(); } c.globalAlpha = 1; }
    for (let layer = 0; layer < 2; layer++) { c.fillStyle = 'rgba(255,255,255,' + (night ? .07 : .4) * (layer + 1) * .7 + ')'; const f = .12 + layer * .14, gap = 330; for (let i = -1; i < W / gap + 1.4; i++) { const x = i * gap + (gap - (cx * f % gap)) - gap / 2, y = 90 + layer * 90 + (i * 53 + 200) % 70 - cy * f * .5; for (const [dx, dy, r] of [[-38, 8, 26], [0, 0, 38], [42, 8, 28]]) { disc(c, x + dx, y + dy, r); c.fill(); } } }
  }
  // The little driver.
  function drawKid(c, x, y, face, run, air, car) {
    c.save(); c.translate(x, y); c.scale(face, 1); const a = air ? .7 : Math.sin(run) * .8; c.lineCap = 'round'; c.strokeStyle = '#3a2d80'; c.lineWidth = 7;
    for (const s of [1, -1]) { c.beginPath(); c.moveTo(0, -13); c.lineTo(Math.sin(a * s) * 10, -3 - (s > 0 && air ? 4 : 0)); c.stroke(); }
    c.fillStyle = car.col; slab(c, -9, -27, 18, 17, 7); c.fill(); c.strokeStyle = car.dark; c.lineWidth = 5; c.beginPath(); c.moveTo(0, -23); c.lineTo(air ? 11 : -a * 10, air ? -31 : -15); c.stroke();
    c.fillStyle = '#ffdcbc'; disc(c, 1, -33, 10); c.fill(); c.fillStyle = car.dark; c.beginPath(); c.arc(1, -35, 10.5, Math.PI, 0); c.fill(); c.fillRect(1, -37, 16, 3.5); c.fillStyle = '#3a2348'; disc(c, 6, -31, 1.8); c.fill(); c.restore();
  }
  function drawParkour(c, w, cam, car, hideKid, W = 864, H = 486) {
    const C = w.C; backdrop(c, C.sky, cam.x, C.night, w.t, cam.y, W, H); c.save(); c.translate(-cam.x, -cam.y); const see = o => o.x < cam.x + W + 60 && o.x + o.w > cam.x - 60;
    for (const o of w.solid) {
      if (!see(o)) continue; let y = o.y, x = o.x; if (o.kind === 'c') { if (o.gone) continue; if (o.hit) x += Math.sin(o.hit * 60) * 2; }
      if (o.kind === 'b') { const s = o.squash === undefined ? 0 : Math.max(0, 1 - (w.t - o.squash) * 3) * Math.cos((w.t - o.squash) * 26) * .5; c.fillStyle = '#ff6fa3'; c.beginPath(); c.ellipse(x + o.w / 2, y + 12, o.w / 2 * (1 + s * .3), 14 * (1 - s), 0, 0, PI2); c.fill(); c.fillStyle = '#ffd1e2'; c.beginPath(); c.ellipse(x + o.w / 2, y + 7, o.w / 2.8, 5 * (1 - s), 0, 0, PI2); c.fill(); continue; }
      c.fillStyle = C.side; slab(c, x, y, o.w, o.h, Math.min(14, o.h / 2)); c.fill();
      c.fillStyle = o.kind === 'c' ? '#ffe08a' : o.kind === 'm' ? '#9be8ff' : C.top; slab(c, x, y, o.w, o.kind === 'p' ? 18 : 11, 9); c.fill(); c.fillStyle = 'rgba(255,255,255,.45)'; slab(c, x + 8, y + 3, o.w - 16, 3.5, 2); c.fill();
      if (o.kind === 'c') { c.fillStyle = 'rgba(180,120,20,.5)'; for (let q = x + 12; q < x + o.w - 8; q += 18) { disc(c, q, y + 9, 2); c.fill(); } }
    }
    w.cps.forEach((q, i) => { if (!i || q.x < cam.x - 60 || q.x > cam.x + W + 60) return; const on = i <= w.cp; c.fillStyle = '#6b5a8a'; c.fillRect(q.x - 2, q.y - 62, 4, 62); c.fillStyle = on ? '#58d68a' : '#fff'; disc(c, q.x, q.y - 66, on ? 13 : 10); c.fill(); if (on) { c.fillStyle = '#fff'; disc(c, q.x - 4, q.y - 70, 3); c.fill(); } });
    for (const q of w.toys) if (!q.got && q.x > cam.x - 60 && q.x < cam.x + W + 60) { const y = q.y + Math.sin(w.t * 2.6 + q.x) * 4; c.fillStyle = 'rgba(255,255,255,.55)'; disc(c, q.x, y - 14, q.k.rare ? 30 : 26); c.fill(); drawKind(c, q.k, q.x, y, .46); }
    if (w.finish.x < cam.x + W + 200) drawCar(c, { x: w.finish.x + 70, car, lift: car.ws.map(() => 0), spin: 0 }, w.finish.y);
    if (cam.pick !== undefined) for (const o of w.solid) if (o.from === cam.pick) { c.strokeStyle = '#ffd23f'; c.lineWidth = 6; slab(c, o.x - 5, o.y - 5, o.w + 10, o.h + 10, 14); c.stroke(); }
    if (!hideKid && w.state !== 'won') drawKid(c, w.x, w.y, w.face, w.x * .09, !w.on, car);
    // the foam sea below
    c.fillStyle = C.water; for (let x = Math.floor((cam.x - 40) / 46) * 46; x < cam.x + W + 40; x += 46) { disc(c, x, w.low + 26 + Math.sin(x * .7 + w.t) * 5, 32); c.fill(); } c.fillRect(cam.x, w.low + 26, W, 900); c.restore();
  }
  function drawWheel(c, x, y, r, spin, tire, front) {
    c.save(); c.translate(x, y); c.rotate(spin / r);
    if (tire === 'donut') { c.fillStyle = '#d99a5b'; disc(c, 0, 0, r); c.fill(); c.fillStyle = '#ff9ccf'; disc(c, 0, 0, r - 3); c.fill(); for (let i = 0; i < 12; i++) { c.save(); c.rotate(i * PI2 / 12); c.translate(r * (.62 + i % 2 * .14), 0); c.rotate(i); c.fillStyle = SPOT.sprinkle[i % 4]; c.fillRect(-3, -1.2, 6, 2.6); c.restore(); } c.fillStyle = '#d99a5b'; disc(c, 0, 0, r * .36); c.fill(); c.fillStyle = '#5f3a24'; disc(c, 0, 0, r * .26); c.fill(); }
    else if (tire === 'drum' && front) { c.fillStyle = '#8b93a6'; disc(c, 0, 0, r); c.fill(); c.fillStyle = '#c4cad8'; disc(c, 0, 0, r - 5); c.fill(); c.fillStyle = '#8b93a6'; for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); disc(c, r * .55, 0, 4); c.fill(); } disc(c, 0, 0, 8); c.fill(); }
    else { c.fillStyle = '#2b2740'; disc(c, 0, 0, r); c.fill(); c.strokeStyle = '#443e63'; c.lineWidth = 3; c.setLineDash([r > 40 ? 11 : 6, r > 40 ? 9 : 5]); disc(c, 0, 0, r - 2); c.stroke(); c.setLineDash([]); c.fillStyle = '#f3f0ff'; disc(c, 0, 0, r * .52); c.fill(); c.fillStyle = '#b9b2dd'; for (let i = 0; i < 5; i++) { c.rotate(PI2 / 5); disc(c, r * .32, 0, r * .1); c.fill(); } }
    c.restore();
  }
  function drawCar(c, d, ground) {
    const k = d.car, ws = k.ws, a = d.lift[0], b = d.lift[ws.length - 1], span = ws[ws.length - 1][0] - ws[0][0], tilt = Math.atan2(a - b, span), base = -k.low;
    c.save(); c.translate(d.x, ground - (a + b) / 2); c.save(); c.rotate(tilt); const body = (x, y, w, hh, r, col) => { c.fillStyle = col; slab(c, x, y, w, hh, r); c.fill(); }, N = k.nose;
    const glass = '#d8f3ff', kid = (x, y) => { c.fillStyle = '#ffdcbc'; disc(c, x, y, 10); c.fill(); c.fillStyle = k.dark; c.beginPath(); c.arc(x, y - 2, 10.5, Math.PI, 0); c.fill(); c.fillRect(x, y - 4, 15, 3); c.fillStyle = '#3a2348'; disc(c, x + 5, y + 2, 1.7); c.fill(); };
    if (k.body === 'mini') { body(-58, base - 78, 112, 60, [40, 40, 6, 6], k.dark); body(-49, base - 70, 44, 40, [30, 6, 4, 4], glass); body(1, base - 70, 44, 40, [6, 30, 4, 4], glass); kid(16, base - 42); body(-N, base - 40, N * 2, 40, [22, 26, 10, 10], k.col); if (k.tire) { c.fillStyle = '#ff9ccf'; slab(c, -N + 4, base - 40, N * 2 - 8, 13, 9); c.fill(); } }
    if (k.body === 'van') { body(-N, base - 104, 150, 104, [16, 10, 8, 10], '#fff7fb'); body(-N + 134, base - 74, 74, 74, [8, 34, 12, 4], k.col); body(-N + 146, base - 66, 44, 32, [6, 24, 4, 4], glass); kid(56, base - 44); body(-N, base - 30, N * 2, 30, [0, 0, 10, 10], k.col); for (let i = 0; i < 6; i++) body(-N + 10 + i * 21, base - 92, 21, 14, [0, 0, 8, 8], i % 2 ? '#fff' : k.dark); body(-N + 20, base - 76, 90, 34, 4, glass); c.fillStyle = '#e8a860'; c.beginPath(); c.moveTo(-44, base - 104); c.lineTo(-30, base - 132); c.lineTo(-58, base - 132); c.fill(); c.fillStyle = '#ff9ccf'; disc(c, -44, base - 138, 15); c.fill(); }
    if (k.body === 'truck') { c.fillStyle = '#6b6488'; c.fillRect(-60, base, 120, 9); body(-20, base - 72, 72, 48, [18, 26, 4, 4], k.dark); body(-12, base - 64, 56, 32, [12, 20, 4, 4], glass); kid(20, base - 40); body(-N, base - 38, N * 2, 38, [10, 20, 10, 10], k.col); c.fillStyle = '#ffd23f'; c.beginPath(); for (let i = 0; i < 10; i++) { const q = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 5 : 12; c.lineTo(-54 + Math.cos(q) * r, base - 19 + Math.sin(q) * r); } c.fill(); }
    if (k.body === 'roller') { body(-66, base - 112, 88, 10, 5, k.dark); c.fillStyle = k.dark; c.fillRect(-60, base - 106, 6, 70); c.fillRect(8, base - 106, 6, 70); kid(-20, base - 58); body(-34, base - 48, 28, 20, 6, k.dark); body(-94, base - 40, 118, 40, [14, 10, 8, 8], k.col); c.strokeStyle = k.dark; c.lineWidth = 9; c.beginPath(); c.moveTo(18, base - 26); c.lineTo(58, base - 26); c.lineTo(58, base - 12); c.stroke(); }
    if (k.body === 'limo') { body(-104, base - 74, 200, 56, [28, 36, 4, 4], k.dark); for (let i = 0; i < 4; i++) body(-94 + i * 46, base - 66, 40, 34, [i ? 5 : 20, i === 3 ? 24 : 5, 4, 4], glass); kid(66, base - 40); body(-N, base - 36, N * 2, 36, [16, 24, 10, 10], k.col); c.fillStyle = '#fff'; for (let i = 0; i < 14; i++) { disc(c, -N + 16 + i * 20, base - 14 - i % 3 * 6, 1.6); c.fill(); } }
    c.fillStyle = '#fff3b0'; c.beginPath(); c.ellipse((k.body === 'roller' ? 22 : N - 7), base - 24, 5, 7, 0, 0, PI2); c.fill(); c.restore();
    c.translate(0, (a + b) / 2); ws.forEach(([x, r], i) => drawWheel(c, x, -r - d.lift[i], r, d.spin, k.tire, i === ws.length - 1)); c.restore();
  }
  const ROAD = 372;
  function drawDrive(c, d, cx, bits, sky) {
    backdrop(c, sky.sky, cx, sky.night, d.t); const Z = 1.18; c.save(); c.translate(0, ROAD); c.scale(Z, Z); c.translate(-cx, 0); const x0 = cx - 60, x1 = cx + W / Z + 60;
    c.fillStyle = sky.far; for (let x = Math.floor(cx * .5 / 260) * 260 - 260; x < cx * .5 + W + 260; x += 260) { c.beginPath(); c.ellipse(x + cx * .5, 4, 190, 74 + Math.abs(x / 260 % 3) * 16, 0, Math.PI, 0); c.fill(); }
    c.fillStyle = sky.side; c.fillRect(x0, 0, x1 - x0, 200); c.fillStyle = sky.top; c.fillRect(x0, 0, x1 - x0, 15); c.fillStyle = 'rgba(255,255,255,.35)'; for (let x = Math.floor(x0 / 70) * 70; x < x1; x += 70) { slab(c, x, 32, 38, 7, 4); c.fill(); }
    for (const q of d.items) if (q.x > x0 - 90 && q.x < x1 + 90) q.drawAt(c, 0);
    drawCar(c, d, 0);
    for (const q of bits) { c.globalAlpha = Math.max(0, Math.min(1, q.n * 2)); c.fillStyle = q.col; disc(c, q.x, q.y, q.r); c.fill(); } c.globalAlpha = 1; c.restore();
  }
  function cover(c, w, hh) {
    c.save(); c.scale(w / W, hh / H); const list = ['jelly', 'cat', 'marsh', 'rainbow', 'beads'].map(kindOf), d = new Drive(list, CARS[0]); d.x = d.items[1].x - 52; for (let i = 0; i < 160; i++) d.step(1 / 120, {});
    drawDrive(c, d, d.x - 330, [], COURSES[0]); c.restore();
  }

  /* ---------- sounds ---------- */

  // 20 families of sound, each played 10 ways: 200 sounds. A squishy keeps its number (family * 10 + way).
  const FAMS = [['jelly', 'jelly'], ['slime', 'slime'], ['pop', 'bubble wrap'], ['soft', 'pillow'], ['beads', 'beads'], ['crunch', 'foam crunch'], ['crackle', 'ice crackle'], ['sand', 'sand'], ['squeak', 'squeaky toy'], ['chime', 'sparkle'],
    ['bubbles', 'bubbles'], ['keys', 'keyboard'], ['tap', 'tapping'], ['paper', 'paper'], ['drip', 'raindrops'], ['wood', 'wood block'], ['bell', 'little bell'], ['thumb', 'music box'], ['purr', 'cat purr'], ['zip', 'zipper']];
  const PLAIN = { p: 1, d: 1, v: 1 }, WAYS = [{ name: 'Soft', p: .92, d: 1.35, v: .75 }, { name: 'Tiny', p: 1.75, d: .6, v: .8 }, { name: 'Bright', p: 1.35, d: 1, v: 1 }, { name: 'Deep', p: .55, d: 1.4, v: 1.15 }, { name: 'Giant', p: .34, d: 2, v: 1.3 },
    { name: 'Slow', p: .84, d: 2.4, v: .9 }, { name: 'Quick', p: 1.15, d: .4, v: 1.1 }, { name: 'Wet', p: 1, d: 1.1, v: .9, wet: 1 }, { name: 'Double', p: 1.05, d: .8, v: .9, again: [.1] }, { name: 'Echo', p: 1, d: 1, v: .9, again: [.17, .34, .51] }];
  const SOUNDS = FAMS.length * WAYS.length, soundName = n => WAYS[n % 10].name + ' ' + FAMS[Math.floor(n / 10)][1];

  // Everything soft is made here from short bursts of filtered noise and little sine drops, panned to where the squishy is.
  let box1 = null;
  function speaker() {
    const ac = U.sound.wake(); if (box1 || !ac) return box1; let V = PLAIN, late = 0; const out = ac.createGain(), soft = ac.createDynamicsCompressor(), room = ac.createConvolver(), wet = ac.createGain();
    const len = Math.floor(ac.sampleRate * .9), ir = ac.createBuffer(2, len, ac.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); for (let i = 0; i < len; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4); }
    room.buffer = ir; out.gain.value = 1.5; wet.gain.value = .16; out.connect(soft); out.connect(room).connect(wet).connect(soft); soft.connect(ac.destination);
    const noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const live = () => !U.sound.muted() && ac.state === 'running';
    const env = (g, t, vol, dur, rise = .006) => { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(.0001, t + rise + dur); };
    const place = pan => { const p = ac.createStereoPanner(); p.pan.value = Math.max(-.8, Math.min(.8, pan)); p.connect(out); return p; };
    function hiss(pan, type, f0, f1, q, vol, dur, delay = 0, rise) { if (!live()) return; [f0, f1] = [f0, f1].map(q => Math.max(60, Math.min(15000, q * V.p))); dur *= V.d; vol *= V.v; const t = ac.currentTime + delay + late, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); env(g, t, vol, dur, rise); s.connect(f).connect(g).connect(place(pan)); s.start(t, Math.random() * 1.5); s.stop(t + dur + .1); }
    function drop(pan, f0, f1, vol, dur, delay = 0) { if (!live()) return; [f0, f1] = [f0, f1].map(q => Math.max(32, Math.min(12000, q * V.p))); dur *= V.d; vol *= V.v; const t = ac.currentTime + delay + late, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); env(g, t, vol, dur, .004); o.connect(g).connect(place(pan)); o.start(t); o.stop(t + dur + .06); }
    const R = (a, b) => a + Math.random() * (b - a), many = (n, fn) => { for (let i = 0; i < n; i++) fn(i, Math.random() * .09); };
    const SQUISH = {
      jelly: (p, a) => { drop(p, R(210, 330), R(90, 130), .11 * a, .13); hiss(p, 'bandpass', R(500, 800), R(1100, 1700), 4, .1 * a, .1); },
      slime: (p, a) => { hiss(p, 'bandpass', R(300, 520), R(900, 1500), 7, .24 * a, .15); hiss(p, 'lowpass', 700, 260, 2, .1 * a, .16); if (Math.random() < .5) drop(p, R(160, 240), R(380, 620), .06 * a, .07, .04); },
      pop: (p, a) => many(1 + Math.round(a * 2), (i, d) => { const f = R(700, 1500); drop(p, f, f * .35, .16, .03, d); hiss(p, 'highpass', 2600, 2200, 1, .09, .018, d, .001); }),
      soft: (p, a) => { hiss(p, 'lowpass', R(900, 1300), 260, .8, .2 * a, .22, 0, .04); drop(p, R(120, 160), 70, .08 * a, .16); },
      beads: (p, a) => many(3 + Math.round(a * 5), (i, d) => { const f = R(2100, 4600); drop(p, f, f * .8, .03, .022, d); hiss(p, 'bandpass', f, f, 9, .07, .02, d, .001); }),
      crunch: (p, a) => many(2 + Math.round(a * 4), (i, d) => hiss(p, 'bandpass', R(1500, 3800), R(1200, 2600), 2.2, .11, R(.012, .035), d, .001)),
      crackle: (p, a) => many(2 + Math.round(a * 4), (i, d) => { hiss(p, 'highpass', R(3000, 5200), 2800, 2, .08, .014, d, .001); if (i % 2) drop(p, R(1700, 2900), R(1200, 1600), .03, .035, d); }),
      sand: (p, a) => { hiss(p, 'bandpass', R(2600, 3600), R(1600, 2200), .9, .11 * a, .17, 0, .03); many(2, (i, d) => hiss(p, 'highpass', 4200, 3600, 1, .04, .015, d, .001)); },
      squeak: (p, a) => { hiss(p, 'lowpass', 1100, 300, 1, .15 * a, .17, 0, .03); if (Math.random() < .3) drop(p, R(520, 620), R(760, 860), .035, .15); },
      chime: (p, a) => { hiss(p, 'lowpass', 1000, 300, 1, .13 * a, .2, 0, .03); if (Math.random() < .45) { const f = [523, 587, 659, 784, 880, 1047][Math.floor(Math.random() * 6)]; drop(p, f, f, .055, .7); } },
      bubbles: (p, a) => many(2 + Math.round(a * 2), (i, d) => { const f = R(260, 620); drop(p, f, f * 2.3, .09, .06, d); }),
      keys: (p, a) => many(1 + Math.round(a), (i, d) => { hiss(p, 'bandpass', R(2000, 3000), 1500, 3, .22, .016, d, .001); drop(p, R(190, 240), 150, .1, .035, d); }),
      tap: (p, a) => many(1 + Math.round(a * 2), (i, d) => { const f = R(780, 1150); drop(p, f, f * .7, .1, .028, d); hiss(p, 'highpass', 3000, 2500, 1, .05, .01, d, .001); }),
      paper: (p, a) => many(2 + Math.round(a * 3), (i, d) => hiss(p, 'bandpass', R(2600, 6000), R(2000, 4800), 1.1, .09, R(.03, .08), d, .008)),
      drip: (p, a) => many(1 + Math.round(a * 3), (i, d) => { const f = R(1100, 2300); drop(p, f, f * 1.35, .05, .03, d); hiss(p, 'highpass', 3600, 3000, 1, .03, .02, d, .001); }),
      wood: (p, a) => { const f = R(360, 470); drop(p, f, f * .92, .16 * a, .07); drop(p, f * 2.7, f * 2.6, .05 * a, .03); hiss(p, 'bandpass', 1200, 900, 3, .1 * a, .012, 0, .001); },
      bell: (p, a) => { if (Math.random() < .6) { const f = [1047, 1175, 1319, 1568][Math.floor(Math.random() * 4)]; drop(p, f, f, .05 * a, .9); drop(p, f * 2.76, f * 2.76, .018 * a, .4); } },
      thumb: (p, a) => { if (Math.random() < .7) { const f = [392, 440, 523, 587, 659, 784][Math.floor(Math.random() * 6)]; drop(p, f, f, .1 * a, .45); drop(p, f * 3, f * 3, .015, .08); hiss(p, 'bandpass', 1800, 1400, 2, .05, .01, 0, .001); } },
      purr: (p, a) => { for (let i = 0; i < 4; i++) hiss(p, 'lowpass', 260, 170, 2, .34 * a, .026, i * .04, .008); },
      zip: (p, a) => { for (let i = 0; i < 6; i++) hiss(p, 'bandpass', 1700 + i * 260, 1500 + i * 260, 6, .15 * a, .012, i * .016, .001); },    };
    // Gentle rain, or no background at all.
    let rain = null;
    function setRain(on) { if (on && !rain) { const s = ac.createBufferSource(), a = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; a.type = 'lowpass'; a.frequency.value = 900; g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(.028, ac.currentTime + 1.5); s.connect(a).connect(g).connect(ac.destination); s.start(); rain = { s, g }; } else if (!on && rain) { const r = rain; rain = null; r.g.gain.cancelScheduledValues(ac.currentTime); r.g.gain.setTargetAtTime(0, ac.currentTime, .2); r.s.stop(ac.currentTime + 1); } }
    function play(sound, amount, pan) {
      const a = .45 + amount * .55; if (typeof sound !== 'number') return SQUISH[sound](pan, a);
      const go = SQUISH[FAMS[Math.floor(sound / 10)][0]]; V = WAYS[sound % 10]; go(pan, a); if (V.wet) hiss(pan, 'bandpass', R(320, 520), R(900, 1400), 7, .2 * a, .13);
      if (V.again) { const base = V; V.again.forEach((t, i) => { late = t; V = { ...base, v: base.v * Math.pow(.55, i + 1) }; go(pan, a); }); late = 0; } V = PLAIN;
    }
    return box1 = { play, squish: (kind, a, pan) => play(kind.sound, a, pan), drop, hiss, rain: setRain, close() { setRain(false); } };
  }
  /* ---------- playing ---------- */

  const load = () => { let s = {}; try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { } const got = {}; const extra = (Array.isArray(s.extra) ? s.extra : []).map(q => U.squishMaker.kind(q)).filter(Boolean).slice(-60); for (const k of [...KINDS, ...extra]) if (s.got && +s.got[k.id] > 0) got[k.id] = +s.got[k.id]; const open = Math.max(0, Math.min(COURSES.length, Math.floor(+s.open) || 0)); return { got, extra, open, car: CARS[s.car] && s.car <= open ? +s.car : 0, rain: !!s.rain }; };

  function mount(host) {
    const save = load(), store = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...save, extra: save.extra.map(k => k.data) })); } catch { } };
    const canvas = h('canvas', { class: 'screen', width: W, height: H, tabindex: 0, 'aria-label': 'Game: Squish Drive' }), c = canvas.getContext('2d');
    const over = h('div', { class: 'over squish-over' }), say = h('p', { class: 'say moto-say', role: 'status', hidden: true }), pads = h('div', { class: 'pads' }), keys = h('span', { class: 'keys' });
    const small = (text, fn) => h('button', { type: 'button', class: 'btn small', onclick: fn }, text), btn = (text, fn, main) => h('button', { type: 'button', class: 'btn' + (main ? ' main' : ''), onclick: fn }, text), focus = () => canvas.focus({ preventScroll: true });
    const mute = small(U.sound.muted() ? 'Sound on' : 'Sound off', () => { mute.textContent = U.sound.toggle() ? 'Sound on' : 'Sound off'; setRain(); focus(); });
    const rainBtn = small('', () => { save.rain = !save.rain; store(); wake(); setRain(); focus(); }), pauseBtn = small('Pause', () => pause(!paused)), autoBtn = small('Drive by itself', () => { auto = !auto; showAuto(); focus(); });
    const wrap = h('div', { class: 'player' }, h('div', { class: 'stage' }, canvas, say, over), pads, h('div', { class: 'player-bar' }, keys, autoBtn, pauseBtn, rainBtn, mute)); host.append(wrap);

    const inp = {}; let mode = 'menu', w = new Parkour(Math.min(save.open, COURSES.length - 1)), d = null, course = { key: 0, name: COURSES[0].name }, haul = [], paused = true, dead = false, raf = 0, last = 0, acc = 0, bits = [], cam = { x: -120, y: 0 }, dcx = 0, sayTimer = 0, press = false, auto = false, sp = null, wait = 0, fresh = [], won = null;
    function setRain() { rainBtn.textContent = save.rain ? 'Rain off' : 'Rain on'; if (sp) sp.rain(save.rain && !paused && !U.sound.muted()); }
    function showAuto() { autoBtn.hidden = mode !== 'drive'; autoBtn.textContent = auto ? 'I\'ll drive' : 'Drive by itself'; keys.textContent = mode === 'drive' ? 'Hold Right to drive, Left to back up and squish again.' : 'Arrows to run, Space to jump. R to go back to the checkpoint.'; padSets.run.hidden = mode === 'drive'; padSets.drive.hidden = mode !== 'drive'; }
    const wake = () => { U.sound.wake(); if (!sp) sp = speaker(); };
    function talk(text) { clearTimeout(sayTimer); say.textContent = text; say.hidden = false; sayTimer = setTimeout(() => { say.hidden = true; }, 2200); }
    function card(...kids) { over.replaceChildren(h('div', { class: 'over-in' }, ...kids)); over.hidden = false; const b = over.querySelector('.btn.main') || over.querySelector('button'); if (b) b.focus({ preventScroll: true }); }
    const letGo = () => { for (const k in inp) inp[k] = false; press = false; };
    const mine = () => U.squishMaker.mine(), owned = () => [...KINDS.filter(k => save.got[k.id]), ...mine(), ...save.extra.filter(k => !mine().some(q => q.id === k.id))], car = () => CARS[save.car];

    function menu() {
      paused = true; setRain(); const any = owned().length, busy = mode !== 'menu';
      card(h('h2', { class: 'run-title' }, 'Squish Drive'), h('p', null, busy ? 'Paused.' : 'Do parkour to collect squishies. Then drive over them, nice and slow.'),
        h('div', { class: 'row' }, busy ? btn('Keep going', play, true) : btn(any ? 'Get more squishies' : 'Get squishies', () => parkour(Math.min(save.open, COURSES.length - 1)), true), any > 0 && btn('Just relax and squish', relax)),
        h('div', { class: 'row' }, btn('Courses', () => U.squishMaker.pick(game)), btn('Cars', cars), btn('My squishies', shelf)),
        h('div', { class: 'row' }, btn('Build a parkour', () => U.squishMaker.build(game)), btn('Make a squishy', () => U.squishMaker.squishy(game))));
    }
    // What the course list and the builders can do here.
    const game = { open: () => save.open, play: it => { if (!dead) parkour(it); }, changed: () => { if (!dead && mode === 'menu') menu(); } };
    const pic = (draw) => { const cv = h('canvas', { width: 144, height: 144, 'aria-hidden': 'true' }), k = cv.getContext('2d'); draw(k); return cv; };
    function cars() {
      card(h('h2', null, 'Pick a car'), h('p', null, 'Beat a course to unlock the next car.'), h('div', { class: 'aliens' }, CARS.map((q, i) => { const open = i <= save.open; return h('button', { type: 'button', class: 'alien', disabled: !open, 'aria-pressed': String(save.car === i), onclick: () => { save.car = i; store(); if (d) { d.car = CARS[i]; d.lift = d.car.ws.map(() => 0); } cars(); } }, pic(k => { if (!open) k.globalAlpha = .35; const s = 66 / q.nose; k.translate(72, 118); k.scale(s, s); drawCar(k, { x: 0, car: q, lift: q.ws.map(() => 0), spin: 0 }, 0); }), h('b', null, q.name), h('span', null, !open ? 'Beat ' + COURSES[i - 1].name : save.car === i ? 'Driving' : 'Pick')); })), h('div', { class: 'row' }, btn('Done', menu, true)));
    }
    function shelf() {
      card(h('h2', null, 'My squishies'), h('p', null, KINDS.filter(k => save.got[k.id]).length + ' of ' + KINDS.length + ' kinds found.' + (owned().some(k => k.data) ? ' Ones people made come last.' : '')), h('div', { class: 'aliens shelf-list' }, [...KINDS, ...owned().filter(k => k.data)].map(q => { const n = save.got[q.id] || (q.data ? 'made' : 0); return h('div', { class: 'alien shelf' }, pic(k => { if (!n) k.globalAlpha = .25; drawKind(k, q, 72, 118, 60 / q.w); }), h('b', null, n ? q.name : '???'), h('span', null, n === 'made' ? 'You made it' : n ? 'Got ' + n : q.rare ? 'Rare' : 'Not yet')); })), h('div', { class: 'row' }, btn('Back', menu, true)));
    }
    function play() { wake(); letGo(); paused = false; over.hidden = true; pauseBtn.textContent = 'Pause'; showAuto(); setRain(); focus(); }
    function pause(on) { if (mode === 'menu' || on === paused || wait > 0) return; if (on) { pauseBtn.textContent = 'Keep going'; menu(); } else if (d && d.state === 'done') return; else play(); }
    function parkour(it) { if (typeof it === 'number') it = { key: it, name: COURSES[it].name }; course = it; mode = 'run'; auto = false; d = null; bits = []; fresh = []; won = null; wait = 0; w = new Parkour(it.C || it.key, Math.random, it.C ? [] : mine()); cam = { x: w.x - 300, y: w.y - 330 }; play(); talk(it.key ? it.name : 'Grab the squishies and get to the car!'); }
    function drive(kinds, endless) { mode = 'drive'; bits = []; wait = 0; d = new Drive(kinds, car(), endless); dcx = d.x - 250; play(); talk('Hold Right and listen.'); }
    const relax = () => { haul = []; drive(owned(), true); };
    function beat() {
      if (course.test) { U.squishMaker.beaten(course.C); haul = w.got.map(q => q.k); if (!haul.length) haul = [KINDS[0]]; paused = true; mode = 'menu'; setRain(); return card(h('h2', null, 'You beat your parkour!'), h('p', null, 'Now you can upload it, so everyone can play it.'), h('div', { class: 'row' }, btn('Upload it', () => U.squishMaker.build(game), true), btn('Squish what you got', () => drive(haul)), btn('Menu', menu))); }
      const first = course.key === save.open && save.open < COURSES.length; if (first) save.open++; haul = w.got.map(q => q.k); if (!haul.length) haul = [KINDS[0], KINDS[2]];
      won = { first, unlocked: first && CARS[save.open], fresh: [...fresh] }; store(); paused = true; mode = 'menu'; setRain(); if (course.key === COURSES.length - 1 && U.won) U.won();
      const got = w.got.length;
      card(h('h2', null, 'You made it to the car!'), h('p', null, 'You got ' + got + ' of ' + w.toys.length + ' squishies.' + (won.fresh.length ? ' New kinds: ' + won.fresh.join(', ') + '.' : '')), won.unlocked && h('p', { class: 'new-bike squish-new' }, 'New car unlocked: ' + won.unlocked.name + '!'),
        h('div', { class: 'row' }, btn('Squish them!', () => drive(haul), true), won.unlocked && btn('Use the new car', () => { save.car = save.open; store(); drive(haul); })));
    }
    function done() {
      paused = true; mode = 'menu'; setRain(); const more = typeof course.key === 'number' && course.key + 1 < COURSES.length && course.key < save.open;
      card(h('h2', null, 'All squished!'), h('p', null, 'Every one of them puffed back up.'), h('div', { class: 'row' }, more && btn('Next course', () => parkour(course.key + 1), true), btn('Squish them again', () => drive(haul), !more), btn('Just relax and squish', relax), btn('Menu', () => { d = null; menu(); })));
    }

    const puff = (n, x, y, cols, power) => { if (U.Game.calm) n = Math.min(n, 2); for (let i = 0; i < n; i++) bits.push({ x, y, vx: (Math.random() - .5) * power, vy: -Math.random() * power * .8, r: 1.6 + Math.random() * 2.6, n: .4 + Math.random() * .5, col: cols[Math.floor(Math.random() * cols.length)] }); };
    function hear([name, data, amount]) {
      if (name === 'squish') { const pan = (data.x - d.x) / 420; if (sp) sp.squish(data.k, amount, pan); if ((data.k.bits || data.k.goo) && Math.random() < .5) puff(data.k.goo ? 1 : 2, data.x + (Math.random() - .5) * data.k.w * 1.6, -8, SPOT[data.k.spots] || [data.k.col], 90); return; }
      if (name === 'done') return done(); if (name === 'new') return; if (!sp) return;
      if (name === 'jump') sp.drop(0, 260, 420, .07, .1); if (name === 'land') sp.hiss(0, 'lowpass', 700, 200, 1, .16, .1); if (name === 'boing') { sp.drop(0, 170, 520, .13, .28); sp.drop(0, 340, 700, .04, .2, .05); }
      if (name === 'crumb') sp.squish(kindOf('foam'), .8, 0); if (name === 'cp') { talk('Checkpoint!'); [523, 784].forEach((f, i) => sp.drop(0, f, f, .07, .4, i * .1)); }
      if (name === 'plop') { sp.drop(0, 420, 110, .15, .2); sp.hiss(0, 'lowpass', 900, 250, 1, .2, .35); talk('Plop! Back to the checkpoint.'); puff(16, w.x, w.low, [w.C.water, '#fff'], 260); }
      if (name === 'toy') { sp.squish(data.k, 1, 0); sp.drop(0, 660, 990, .06, .14, .03); puff(8, data.x, data.y - 12, [data.k.col, '#fff'], 160); if (!save.got[data.k.id]) { fresh.push(data.k.name); talk('New: ' + data.k.name + '!'); } save.got[data.k.id] = (save.got[data.k.id] || 0) + 1; if (data.k.data && !save.extra.some(k => k.id === data.k.id) && !mine().some(k => k.id === data.k.id)) save.extra = [...save.extra, data.k].slice(-60); store(); }
      if (name === 'won') { [523, 659, 784].forEach((f, i) => sp.drop(0, f, f, .07, .5, i * .12)); wait = .7; }
    }

    const MAP = { ArrowRight: 'right', KeyD: 'right', ArrowLeft: 'left', KeyA: 'left', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump' };
    function key(e) {
      if (document.querySelector('dialog[open]')) return; const on = e.type === 'keydown'; if (on && !e.repeat && e.code === 'KeyP') return pause(!paused);
      if (on && !e.repeat && e.code === 'KeyR' && !paused && mode === 'run' && w.state === 'run') return w.spawn();
      const m = MAP[e.code]; if (!m || e.ctrlKey || e.metaKey || paused) return; e.preventDefault(); if (m === 'jump' && on && !e.repeat) press = true; inp[m] = on; if (on && mode === 'drive' && m !== 'jump' && auto) { auto = false; showAuto(); }
    }
    const blur = () => { letGo(); pause(true); }, hide = () => { if (document.hidden) blur(); };
    addEventListener('keydown', key); addEventListener('keyup', key); addEventListener('blur', blur); document.addEventListener('visibilitychange', hide);
    const pad = (k, label) => { const b = h('button', { type: 'button', class: 'pad' }, label); b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { } if (paused) return; inp[k] = true; if (k === 'jump') press = true; if (mode === 'drive' && auto) { auto = false; showAuto(); } }); for (const ev of ['pointerup', 'pointercancel']) b.addEventListener(ev, () => { inp[k] = false; }); b.addEventListener('contextmenu', e => e.preventDefault()); return b; };
    const set = (...sides) => h('div', { class: 'pad-both' }, sides.map(q => h('div', { class: 'pad-set' }, q))), padSets = { run: set([pad('left', 'Left'), pad('right', 'Right')], [pad('jump', 'Jump')]), drive: set([pad('left', 'Back')], [pad('right', 'Drive')]) }; pads.append(padSets.run, padSets.drive);

    function hud(text, right) { c.fillStyle = 'rgba(45,30,80,.55)'; slab(c, 12, 12, c.measureText(text).width + 28, 32, 16); c.font = 'bold 17px Nunito, sans-serif'; slab(c, 12, 12, c.measureText(text).width + 28, 32, 16); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(text, 26, 34); if (right) { c.fillStyle = 'rgba(45,30,80,.55)'; const n = c.measureText(right).width + 28; slab(c, W - 12 - n, 12, n, 32, 16); c.fill(); c.fillStyle = '#fff'; c.fillText(right, W + 2 - n, 34); } }
    function frame(now) {
      if (dead) return; raf = requestAnimationFrame(frame); const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
      if (!paused && document.querySelector('dialog[open]')) pause(true);
      if (!paused) {
        for (acc += dt; acc >= STEP && !paused; acc -= STEP) { if (mode === 'run') { w.step({ left: inp.left, right: inp.right, jump: inp.jump, press }); press = false; for (const e of w.events.splice(0)) hear(e); } else if (mode === 'drive') { d.step(STEP, { go: inp.right || auto, back: inp.left }); for (const e of d.events.splice(0)) hear(e); } }
        for (const q of bits) { q.vy += 420 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.n -= dt; } bits = bits.filter(q => q.n > 0);
        if (wait > 0 && (wait -= dt) <= 0) beat();
      }
      if (d) {
        dcx += (d.x - 250 + d.v * .3 - dcx) * (1 - Math.exp(-dt * 4)); drawDrive(c, d, dcx, bits, d.endless ? COURSES[0] : w.C); hud(d.endless ? 'Squished ' + d.squished : d.squished + ' of ' + d.total + ' squished');
      } else {
        const tx = w.x - 330 + w.face * 60, ty = Math.min(w.y - 310, w.low - 420), k = 1 - Math.exp(-dt * 5); cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; drawParkour(c, w, cam, car());
        c.save(); c.translate(-cam.x, -cam.y); for (const q of bits) { c.globalAlpha = Math.max(0, Math.min(1, q.n * 2)); c.fillStyle = q.col; disc(c, q.x, q.y, q.r); c.fill(); } c.restore(); c.globalAlpha = 1;
        if (mode === 'run') hud(w.got.length + ' of ' + w.toys.length + ' squishies', course.name);
      }
    }
    showAuto(); setRain(); menu(); raf = requestAnimationFrame(frame);
    return () => { dead = true; cancelAnimationFrame(raf); clearTimeout(sayTimer); if (sp) sp.close(); wrap.remove(); removeEventListener('keydown', key); removeEventListener('keyup', key); removeEventListener('blur', blur); document.removeEventListener('visibilitychange', hide); };
  }

  U.squish = { mount, cover, Parkour, Drive, Squishy, KINDS, COURSES, CARS, COLS, SPOT, FAMS, WAYS, SOUNDS, soundName, speaker, drawParkour, drawKind };
  U.STARTERS.splice(1, 0, { id: 'squish-drive', custom: true, mountGame: mount, cover, kind: 'ASMR', starter: true, title: 'Squish Drive', author: 'Unblocked Games', about: 'Do parkour to collect random squishies, then slowly drive over them. Build your own parkour and make your own squishies with 200 sounds. Best with headphones.', mode: 'jump' });
})();
