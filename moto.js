// Moto Hills: ride a motorcycle over hills, jump spinning wheels, pits and spikes, and reach the finish.
// World is the game itself with no drawing in it, so tracks can be tested without a screen.
(function () {
  const U = window.UG, h = U.h, W = 800, H = 448, KEY = 'unblocked-games-moto';
  const R = 13, BASE = 44, G = 1050, STEP = 1 / 120, TOP = 430, ACC = 950, JUMP = 440, PIT = 420;

  // Beating a track unlocks the next bike.
  const BIKES = [
    { name: 'Rusty', col: '#e8433f', dark: '#9c2320', suit: '#1f49d8', helmet: '#ffd23f' },
    { name: 'Froggy', col: '#8fdc4b', dark: '#4c8a1f', suit: '#2b3048', helmet: '#8fdc4b', top: 'eyes' },
    { name: 'Sandstorm', col: '#e8a23c', dark: '#8f5a1b', suit: '#6b3f22', helmet: '#f4e2b8', top: 'spikes' },
    { name: 'Ice Fox', col: '#4fd6e0', dark: '#1d8a94', suit: '#ffffff', helmet: '#ffffff', top: 'ears' },
    { name: 'Neon', col: '#b07bff', dark: '#5a2fae', suit: '#1d1b3a', helmet: '#4fd6e0', glow: '#ff4fa0' },
    { name: 'Dragon', col: '#3a2030', dark: '#ff7a2f', suit: '#9c2320', helmet: '#ff7a2f', top: 'horns' },
    { name: 'Gold King', col: '#ffd23f', dark: '#b07d10', suit: '#6a3fc4', helmet: '#ffffff', top: 'crown' },
  ];

  // Each track is a list of pieces, laid down from left to right.
  const TRACKS = [
    { name: 'Green Hills', sky: ['#7fd0ff', '#dff4ff'], far: '#a5dba0', near: '#79c472', dirt: '#8a5a34', top: '#4fae3f', deco: 'tree', parts: [
      ['hill', 420, 50], ['hill', 380, 80], ['flat', 120], ['saw', 20], ['hill', 400, 70], ['cp'], ['roll', 640, 34, 3], ['saw', 24], ['flat', 160], ['kick', 150, 46], ['gap', 150], ['flat', 260], ['cp'],
      ['up', 320, 90], ['saw', 24], ['down', 380, 130], ['boost'], ['flat', 80], ['kick', 160, 60], ['gap', 240], ['flat', 320], ['cp'], ['saw', 26], ['hill', 380, 60], ['bridge', 5], ['flat', 120], ['dip', 420, 60], ['saw', 22], ['spring'], ['cp'], ['roll', 700, 44, 3], ['saws', 2, 20], ['flat', 80], ['kick', 160, 60], ['gap', 220], ['flat', 280], ['hill', 460, 110], ['saw', 26]] },
    { name: 'Cactus Canyon', sky: ['#ffb868', '#ffe9c2'], far: '#e39a5c', near: '#cf7c43', dirt: '#a0522d', top: '#e8b05c', deco: 'cactus', parts: [
      ['hill', 380, 70], ['spikes', 4], ['dip', 420, 70], ['saws', 2, 20], ['cp'], ['kick', 150, 50], ['gap', 200], ['flat', 280], ['hop', 22, 135], ['hill', 420, 90], ['cp'],
      ['bridge', 7], ['flat', 180], ['saw', 28], ['up', 340, 110], ['spikes', 5], ['down', 360, 110], ['cp'], ['spring'], ['roll', 560, 40, 3], ['hop', 24, 140], ['flat', 160], ['kick', 150, 56], ['gap', 230], ['flat', 280], ['cp'], ['slide', 20, 100], ['dip', 460, 90], ['saws', 2, 22], ['boost'], ['flat', 60], ['kick', 170, 64], ['gap', 320], ['flat', 340], ['cp'], ['spikes', 5], ['hill', 420, 100], ['bridge', 8], ['flat', 160], ['hop', 24, 140]] },
    { name: 'Snowy Peaks', sky: ['#8fb8ec', '#f1f7ff'], far: '#c3d6f0', near: '#a3bde0', dirt: '#5d6f94', top: '#ffffff', deco: 'pine', parts: [
      ['up', 420, 130], ['saw', 26], ['down', 380, 150], ['slide', 20, 120], ['cp'], ['roll', 720, 46, 4], ['saws', 3, 18], ['kick', 160, 60], ['gap', 250], ['flat', 280], ['cp'],
      ['swing', 170, 24], ['hill', 460, 110], ['spikes', 6], ['bridge', 8], ['flat', 200], ['cp'], ['hop', 24, 140], ['flat', 120], ['hop', 24, 140], ['down', 420, 140], ['boost'], ['flat', 60], ['kick', 170, 66], ['gap', 330], ['flat', 340], ['cp'], ['saws', 2, 24], ['roll', 640, 56, 3], ['swing', 170, 24], ['kick', 150, 56], ['gap', 240], ['flat', 260], ['cp'], ['spring'], ['spikes', 6], ['dip', 440, 100], ['slide', 22, 120], ['bridge', 9], ['flat', 180]] },
    { name: 'Neon Night', sky: ['#120f38', '#4a2a7c'], far: '#2c2160', near: '#3b2b7a', dirt: '#231a4d', top: '#4fd6e0', deco: 'lamp', parts: [
      ['boost'], ['hill', 460, 90], ['flat', 260], ['saws', 2, 24], ['swing', 170, 24], ['cp'], ['kick', 150, 56], ['gap', 230], ['flat', 230], ['spikes', 5], ['flat', 140], ['slide', 22, 130], ['cp'],
      ['up', 380, 140], ['bridge', 9], ['flat', 180], ['saw', 30], ['down', 420, 170], ['cp'], ['hop', 26, 145], ['roll', 620, 50, 3], ['swing', 180, 26], ['cp'], ['saws', 3, 22], ['flat', 120], ['spikes', 6], ['spring'], ['kick', 160, 60], ['gap', 260], ['flat', 300], ['cp'], ['hop', 26, 145], ['flat', 80], ['slide', 22, 130], ['hill', 440, 120], ['saws', 2, 28], ['cp'], ['swing', 170, 24], ['bridge', 10], ['flat', 160], ['boost'], ['flat', 60], ['kick', 170, 68], ['gap', 350], ['flat', 320]] },
    { name: 'Lava Ridge', sky: ['#3a0f17', '#c24a21'], far: '#5a1d1c', near: '#7a2a1e', dirt: '#2b1a1f', top: '#5c4048', deco: 'rock', lava: true, parts: [
      ['hill', 380, 80], ['kick', 140, 50], ['gap', 220], ['flat', 220], ['saws', 2, 26], ['cp'], ['bridge', 8], ['flat', 180], ['hop', 26, 145], ['flat', 110], ['spikes', 7], ['cp'],
      ['up', 360, 130], ['slide', 24, 140], ['kick', 150, 56], ['gap', 250], ['flat', 260], ['swing', 180, 28], ['cp'], ['roll', 640, 54, 3], ['saws', 3, 24], ['down', 420, 160], ['boost'], ['flat', 60], ['kick', 170, 70], ['gap', 360], ['flat', 320], ['cp'], ['swing', 170, 26], ['bridge', 10], ['flat', 200], ['saw', 34], ['cp'], ['spring'], ['roll', 620, 58, 3], ['hop', 26, 145], ['spikes', 7], ['cp'], ['slide', 24, 140], ['flat', 60], ['kick', 150, 58], ['gap', 260], ['flat', 280], ['saws', 3, 24], ['swing', 180, 28]] },
    { name: 'Candy Crusher', sky: ['#ff9fd0', '#ffe9f5'], far: '#ffc4e2', near: '#f7a0cc', dirt: '#a8508a', top: '#ffffff', deco: 'lolly', parts: [
      ['spring'], ['saws', 2, 24], ['roll', 560, 50, 3], ['hop', 26, 145], ['cp'], ['swing', 170, 26], ['flat', 60], ['swing', 170, 26], ['cp'], ['kick', 150, 56], ['gap', 240], ['flat', 180], ['spikes', 7], ['flat', 150], ['saw', 34], ['bridge', 9], ['flat', 180], ['cp'],
      ['slide', 24, 140], ['up', 380, 150], ['saws', 3, 24], ['down', 380, 150], ['hop', 26, 145], ['flat', 110], ['hop', 26, 145], ['cp'], ['boost'], ['flat', 60], ['kick', 170, 70], ['gap', 380], ['flat', 300], ['swing', 180, 28], ['spikes', 7], ['flat', 150], ['bridge', 11], ['flat', 220], ['cp'], ['saws', 3, 26], ['hop', 26, 145], ['roll', 640, 60, 3], ['slide', 24, 140], ['cp'], ['spring'], ['swing', 170, 26], ['kick', 150, 58], ['gap', 260], ['flat', 280], ['saw', 34], ['bridge', 9], ['flat', 200], ['spikes', 7]] },
  ];

  /* ---------- laying a track ---------- */

  function build(track) {
    const pts = [{ x: -200, y: 300 }], things = [], pits = [], coins = [], cps = [];
    let x = -200, y = 300;
    const to = (nx, ny) => { x = nx; y = ny; pts.push({ x, y }); };
    const curve = (len, f) => { const x0 = x, y0 = y, n = Math.max(4, Math.round(len / 18)); for (let i = 1; i <= n; i++) to(x0 + len * i / n, y0 - f(i / n)); };
    const flat = len => to(x + len, y);
    const arc = (cx, wide, base, lift) => { for (let i = -2; i <= 2; i++) coins.push({ x: cx + i * wide / 5, y: base - lift + i * i * 7 }); };
    const line = (x0, n) => { for (let i = 0; i < n; i++) coins.push({ x: x0 + i * 34, lift: 26 }); };
    const wave = k => (1 - Math.cos(k * Math.PI * 2)) / 2, ease = k => (1 - Math.cos(k * Math.PI)) / 2;
    const pit = w => { const top = y; pits.push({ x0: x, x1: x + w, y: top }); to(x + 1, top + PIT); to(x + w - 2, top + PIT); return top; };
    const make = {
      flat, hill: (n, a) => { line(x + n / 2 - 34, 3); curve(n, k => a * wave(k)); }, dip: (n, a) => curve(n, k => -a * wave(k)), roll: (n, a, times) => curve(n, k => a * wave(k * times % 1 || (k ? 1 : 0))),
      up: (n, a) => curve(n, k => a * ease(k)), down: (n, a) => curve(n, k => -a * ease(k)),
      kick: (n, a) => { flat(130); make.kick.base = y; curve(n, k => a * k * k); },
      gap: n => { const base = make.kick.base; arc(x + n / 2, n * .7, y, 62); pit(n); to(x + 1, base); },
      saw: r => make.saws(1, r),
      saws: (n, r) => { flat(240); arc(x + (n - 1) * r, 130 + n * r, y, 98); for (let i = 0; i < n; i++) { things.push({ kind: 'saw', x: x, y: y - r * .35, r }); if (i < n - 1) flat(r * 2); } flat(170); },
      hop: (r, up) => { flat(170); things.push({ kind: 'saw', move: 'hop', x0: x, y0: y - r * .3, up, r }); flat(170); },
      slide: (r, w) => { flat(170 + w / 2); things.push({ kind: 'saw', move: 'slide', x0: x, y0: y - r * .35, w: w / 2, r }); flat(170 + w / 2); },
      swing: (len, r) => { flat(230); things.push({ kind: 'saw', move: 'swing', px: x, py: y - len - r - 8, len, r }); flat(230); },
      spikes: n => { flat(230); arc(x + n * 7, 120 + n * 8, y, 90); things.push({ kind: 'spikes', x, y, w: n * 14 }); flat(n * 14); flat(170); },
      boost: () => { flat(60); things.push({ kind: 'boost', x, y, w: 70 }); flat(70); line(x + 20, 3); flat(120); },
      spring: () => { flat(120); things.push({ kind: 'spring', x, y, w: 50 }); arc(x + 190, 200, y, 200); flat(680); },
      bridge: n => { flat(60); line(x + 60, n); const top = y; for (let i = 0; i < n; i++) things.push({ kind: 'plank', x: x + i * 40, y: top, w: 40, hit: -1 }); pit(n * 40); to(x + 1, top); flat(60); },
      cp: () => { flat(130); cps.push({ x, y }); flat(130); },
    };
    flat(480);
    const marks = [];
    for (const p of track.parts) { marks.push({ x, from: p.from }); make[p[0]](...p.slice(1)); }
    flat(260); const finish = { x, y }; flat(1200);
    const course = { pts, things, pits, coins, cps, finish, track, marks };
    for (const q of coins) if (q.lift) q.y = groundAt(course, q.x) - q.lift;
    return course;
  }
  function segAt(pts, x) { let a = 0, b = pts.length - 2; while (a < b) { const m = (a + b + 1) >> 1; if (pts[m].x <= x) a = m; else b = m - 1; } return a; }
  function groundAt(c, x) { const i = segAt(c.pts, x), p = c.pts[i], q = c.pts[i + 1]; return q.x === p.x ? q.y : p.y + (q.y - p.y) * Math.max(0, Math.min(1, (x - p.x) / (q.x - p.x))); }
  // Where a spinning wheel is at time t.
  function where(o, t) {
    if (o.move === 'hop') return { x: o.x0, y: o.y0 - o.up * (1 - Math.cos(t * 2.3)) / 2 };
    if (o.move === 'slide') return { x: o.x0 + Math.sin(t * 1.9) * o.w, y: o.y0 };
    if (o.move === 'swing') { const a = Math.sin(t * 2) * 1.15; return { x: o.px + Math.sin(a) * o.len, y: o.py + Math.cos(a) * o.len }; }
    return o;
  }

  /* ---------- riding ---------- */

  class World {
    constructor(n) { this.c = build(TRACKS[n] || n); this.t = 0; this.cp = -1; this.got = new Set(); this.crashes = 0; this.flips = 0; this.events = []; this.spawn(); }
    copy() {
      const w = Object.create(World.prototype); Object.assign(w, this); w.a = { ...this.a }; w.b = { ...this.b }; w.planks = { ...this.planks }; w.got = new Set(this.got); w.events = []; return w;
    }
    spawn() {
      const at = this.cp < 0 ? { x: 60 } : this.c.cps[this.cp], y = groundAt(this.c, at.x) - R;
      this.a = { x: at.x - BASE / 2, y, vx: 0, vy: 0, on: false }; this.b = { x: at.x + BASE / 2, y, vx: 0, vy: 0, on: false };
      this.air = 0; this.want = 0; this.fast = 0; this.turned = 0; this.state = 'ride'; this.why = ''; this.planks = {}; this.jumped = this.flip = this.held = false;
    }
    get x() { return (this.a.x + this.b.x) / 2; }
    get y() { return (this.a.y + this.b.y) / 2; }
    get angle() { return Math.atan2(this.b.y - this.a.y, this.b.x - this.a.x); }
    say(name, data) { this.events.push([name, data]); }
    crash(why) { if (this.state !== 'ride') return; this.state = 'crash'; this.why = why; this.crashes++; this.say('crash'); }
    // The nearest bit of ground to a round thing. Returns how to push it out.
    touch(px, py, r) {
      const P = this.c.pts; let best = null, bd = r * r;
      for (let i = segAt(P, px - r); i < P.length - 1 && P[i].x <= px + r; i++) {
        const p = P[i], q = P[i + 1], dx = q.x - p.x, dy = q.y - p.y, l = dx * dx + dy * dy; if (!l) continue;
        const k = Math.max(0, Math.min(1, ((px - p.x) * dx + (py - p.y) * dy) / l)), cx = p.x + dx * k, cy = p.y + dy * k, d = (px - cx) ** 2 + (py - cy) ** 2;
        if (d < bd) { bd = d; best = { cx, cy, d: Math.sqrt(d) }; }
      }
      if (!best || best.d < .001) return null;
      return { nx: (px - best.cx) / best.d, ny: (py - best.cy) / best.d, deep: r - best.d };
    }
    step(inp) {
      const dt = STEP, { a, b, c } = this; this.t += dt;
      if (this.state !== 'ride') return;
      const wheels = [a, b], grounded = a.on || b.on;
      this.air = grounded ? 0 : this.air + dt;
      this.want = inp.jump ? .12 : Math.max(0, this.want - dt); this.fast = Math.max(0, this.fast - dt);
      if (grounded) this.jumped = false;
      // Only a fresh press in the air starts a backflip, so braking over a bump never tips you over.
      if (!inp.brake) this.flip = false; else if (!this.held && this.air > .12) this.flip = true;
      this.held = !!inp.brake;

      // engine and brakes work on the wheels that touch the ground
      const n = (a.on ? 1 : 0) + (b.on ? 1 : 0);
      for (const w of wheels) if (w.on) {
        const tx = -w.ny, ty = w.nx, s = w.vx * tx + w.vy * ty, top = this.fast ? 640 : TOP; let f = -s * .25;
        if (inp.gas && !inp.brake) f = s < top ? (this.fast ? 1500 : ACC) * 2 / n : -(s - top) * 2;
        if (inp.brake) f = s > 0 ? -1200 : s > -170 ? -500 : 0;
        w.vx += tx * f * dt; w.vy += ty * f * dt;
      }
      if (this.want > 0 && !this.jumped && this.air < .1) {
        for (const w of wheels) { w.vy = Math.min(w.vy, 60) - JUMP; w.on = false; }
        this.want = 0; this.jumped = true; this.air = .1; this.say('jump');
      } else if (!grounded && this.air > .06) {
        // turning in the air: lean by hand, or the bike levels itself for the landing
        const dx = b.x - a.x, dy = b.y - a.y, vx = (a.vx + b.vx) / 2, vy = (a.vy + b.vy) / 2;
        let w = (dx * (b.vy - a.vy) - dy * (b.vx - a.vx)) / (BASE * BASE), goal;
        if (this.flip) goal = -7.5; else if (inp.lean) goal = 6;
        else {
          const ax = this.x + vx * .2, slope = Math.max(-.6, Math.min(.6, Math.atan2(groundAt(c, ax + 20) - groundAt(c, ax - 20), 40)));
          let off = (Math.abs(slope) > .59 ? 0 : slope) - this.angle; off = Math.atan2(Math.sin(off), Math.cos(off)); goal = Math.max(-5.5, Math.min(5.5, off * 6));
        }
        w += (goal - w) * Math.min(1, 11 * dt); this.turned += w * dt;
        a.vx = vx + dy / 2 * w; a.vy = vy - dx / 2 * w; b.vx = vx - dy / 2 * w; b.vy = vy + dx / 2 * w;
      }

      for (const w of wheels) { w.vy += G * dt; w.ox = w.x; w.oy = w.y; w.x += w.vx * dt; w.y += w.vy * dt; w.on = false; }
      for (let k = 0; k < 4; k++) {
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - BASE) / d / 2;
        a.x += dx * f; a.y += dy * f; b.x -= dx * f; b.y -= dy * f;
        for (const w of wheels) {
          const hit = this.touch(w.x, w.y, R);
          if (hit) { w.x += hit.nx * hit.deep; w.y += hit.ny * hit.deep; if (hit.ny < -.3) { w.on = true; w.nx = hit.nx; w.ny = hit.ny; } }
          for (let i = 0; i < c.things.length; i++) {
            const o = c.things[i]; if (o.kind !== 'plank' || w.x < o.x || w.x >= o.x + o.w) continue;
            const since = this.planks[i]; if (since !== undefined && this.t - since > .3) continue;
            if (w.y + R > o.y && w.oy + R < o.y + 9) { w.y = o.y - R; w.on = true; w.nx = 0; w.ny = -1; if (since === undefined) { this.planks[i] = this.t; this.say('plank'); } }
          }
        }
      }
      for (const w of wheels) { w.x = Math.max(-150, w.x); w.vx = (w.x - w.ox) / dt; w.vy = (w.y - w.oy) / dt; }
      if (a.on || b.on) {
        if (!grounded && this.air > .25) { this.say('land', this.air); const k = Math.round(Math.abs(this.turned) / (Math.PI * 2) - .15); if (k > 0) { this.flips += k; this.say('flip', { k, back: this.turned < 0 }); } }
        this.turned = 0;
      }

      // the rider
      const an = this.angle, ux = Math.sin(an), uy = -Math.cos(an), mx = this.x, my = this.y;
      const body = [[a.x, a.y, R - 3], [b.x, b.y, R - 3], [mx + ux * 18, my + uy * 18, 9], [mx + ux * 36, my + uy * 36, 7]];
      if (this.touch(body[3][0], body[3][1], 7) || this.touch(body[2][0], body[2][1], 6)) return this.crash('You tipped over!');
      for (const p of c.pits) for (const w of wheels) if (w.x > p.x0 && w.x < p.x1 && w.y > p.y + 110) return this.crash('Into the pit!');
      for (const o of c.things) {
        if (o.kind === 'saw') { const q = where(o, this.t); if (Math.abs(q.x - mx) > 110) continue; for (const [x, y, r] of body) if (Math.hypot(q.x - x, q.y - y) < r + o.r - 3) return this.crash('Hit by a spinning wheel!'); }
        else if (o.kind === 'spikes') { for (const w of wheels) if (w.x + 7 > o.x && w.x - 7 < o.x + o.w && w.y + R > o.y - 13) return this.crash('Ouch, spikes!'); }
        else if (o.kind === 'boost') { if (b.on && b.x > o.x && b.x < o.x + o.w) { if (!this.fast) this.say('boost'); this.fast = 1.1; } }
        else if (o.kind === 'spring') { if (b.on && b.x > o.x && b.x < o.x + o.w) { for (const w of wheels) { w.vy = -690; w.on = false; } this.jumped = true; this.air = .1; this.say('spring'); } }
      }
      c.coins.forEach((q, i) => { if (Math.abs(q.x - mx) < 50 && !this.got.has(i) && body.some(([x, y, r]) => Math.hypot(q.x - x, q.y - y) < r + 15)) { this.got.add(i); this.say('coin'); } });
      while (this.cp + 1 < c.cps.length && mx > c.cps[this.cp + 1].x) { this.cp++; this.say('cp'); }
      if (mx > c.finish.x) { this.state = 'won'; this.say('won'); }
    }
  }

  /* ---------- drawing ---------- */

  function disc(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, 7); }
  function drawSaw(c, x, y, r, a) {
    c.save(); c.translate(x, y); c.rotate(a);
    c.fillStyle = '#dfe4ec'; c.strokeStyle = '#4a5268'; c.lineWidth = 2; c.beginPath();
    for (let i = 0; i < 12; i++) { const k = i * Math.PI / 6; c.lineTo(Math.cos(k) * r * .8, Math.sin(k) * r * .8); c.lineTo(Math.cos(k + .38) * (r + 2), Math.sin(k + .38) * (r + 2)); }
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#e8433f'; disc(c, 0, 0, r * .42); c.fill(); c.stroke();
    c.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { disc(c, Math.cos(i * 2.094) * r * .24, Math.sin(i * 2.094) * r * .24, r * .08); c.fill(); }
    c.restore();
  }
  function drawBike(c, a, b, bike, spin, lean = 0) {
    const an = Math.atan2(b.y - a.y, b.x - a.x);
    for (const w of [a, b]) {
      c.fillStyle = '#1b1b26'; disc(c, w.x, w.y, R); c.fill(); c.fillStyle = '#c9d0dd'; disc(c, w.x, w.y, R - 5); c.fill();
      c.strokeStyle = '#1b1b26'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i < 3; i++) { const k = spin + i * Math.PI / 3; c.moveTo(w.x + Math.cos(k) * 8, w.y + Math.sin(k) * 8); c.lineTo(w.x - Math.cos(k) * 8, w.y - Math.sin(k) * 8); } c.stroke();
    }
    c.save(); c.translate((a.x + b.x) / 2, (a.y + b.y) / 2); c.rotate(an); c.lineCap = c.lineJoin = 'round';
    const l = (col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); p.forEach(([x, y]) => c.lineTo(x, y)); c.stroke(); };
    l('#8b93a6', 4, [22, 0], [13, -20]); l(bike.dark, 5, [-22, 0], [-4, -6], [12, -12]);
    c.fillStyle = '#5b6377'; c.fillRect(-8, -9, 15, 10); l('#aab2c4', 3, [-4, 2], [-24, -4]);
    c.fillStyle = bike.col; c.beginPath(); c.moveTo(-28, -19); c.lineTo(-10, -15); c.lineTo(2, -22); c.lineTo(15, -20); c.lineTo(11, -10); c.lineTo(-8, -8); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(14, -15); c.lineTo(32, -14); c.lineTo(16, -20); c.fill();
    c.fillStyle = '#1b1b26'; c.fillRect(-20, -20, 17, 4); l('#1b1b26', 3, [13, -20], [10, -28]);
    // rider
    const hx = 1 + lean * 4;
    l(bike.dark, 5, [-9, -20], [2, -13], [-2, -3]); l(bike.suit, 9, [-9, -22], [hx - 4, -33]); l(bike.suit, 4, [hx - 4, -32], [4, -25], [10, -28]);
    c.fillStyle = bike.helmet; disc(c, hx, -41, 8); c.fill(); c.fillStyle = '#1b1b26'; c.fillRect(hx + 1, -44, 8, 5);
    const shape = (col, ...p) => { c.fillStyle = col; c.beginPath(); p.forEach(([x, y]) => c.lineTo(hx + x, y)); c.fill(); };
    if (bike.top === 'eyes') for (const x of [-4, 4]) { c.fillStyle = '#fff'; disc(c, hx + x, -50, 4); c.fill(); c.fillStyle = '#1b1b26'; disc(c, hx + x + 1, -50, 2); c.fill(); }
    if (bike.top === 'ears') for (const x of [-7, 1]) shape(bike.col, [x, -46], [x + 2, -57], [x + 6, -47]);
    if (bike.top === 'spikes') for (const x of [-8, -3, 2]) shape(bike.dark, [x, -46], [x + 1, -55], [x + 5, -47]);
    if (bike.top === 'horns') { shape('#fff', [-7, -45], [-12, -56], [-2, -48]); shape('#fff', [3, -48], [11, -56], [7, -45]); }
    if (bike.top === 'crown') shape('#ffd23f', [-7, -47], [-8, -57], [-3, -52], [0, -59], [3, -52], [8, -57], [7, -47]);
    if (bike.glow) { c.globalAlpha = .55; l(bike.glow, 4, [-20, 9], [20, 9]); c.globalAlpha = 1; }
    c.restore();
  }
  function drawDeco(c, kind, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s);
    const box = (col, a, b, w, hh) => { c.fillStyle = col; c.fillRect(a, b, w, hh); }, tri = (col, a, b, w, hh) => { c.fillStyle = col; c.beginPath(); c.moveTo(a, b); c.lineTo(a + w, b); c.lineTo(a + w / 2, b - hh); c.fill(); };
    if (kind === 'tree') { box('#7a4a28', -4, -34, 8, 36); c.fillStyle = '#3c9440'; for (const [a, b, r] of [[-12, -42, 16], [12, -42, 16], [0, -58, 19]]) { disc(c, a, b, r); c.fill(); } }
    if (kind === 'cactus') { c.strokeStyle = '#3f8f4e'; c.lineCap = 'round'; c.lineWidth = 11; c.beginPath(); c.moveTo(0, 2); c.lineTo(0, -52); c.stroke(); c.lineWidth = 8; c.beginPath(); c.moveTo(0, -20); c.lineTo(15, -20); c.lineTo(15, -36); c.moveTo(0, -28); c.lineTo(-14, -28); c.lineTo(-14, -44); c.stroke(); }
    if (kind === 'pine') { box('#6b4630', -4, -14, 8, 16); tri('#3a7a66', -24, -12, 48, 34); tri('#458d76', -19, -32, 38, 30); tri('#fff', -9, -48, 18, 14); }
    if (kind === 'lamp') { box('#6f62b8', -2, -66, 4, 68); c.fillStyle = 'rgba(255,122,184,.25)'; disc(c, 0, -70, 20); c.fill(); c.fillStyle = '#ff7ab8'; disc(c, 0, -70, 8); c.fill(); }
    if (kind === 'rock') { c.fillStyle = '#47303a'; c.beginPath(); c.moveTo(-26, 2); c.lineTo(-16, -26); c.lineTo(2, -38); c.lineTo(18, -18); c.lineTo(28, 2); c.fill(); }
    if (kind === 'lolly') { box('#fff', -2.5, -48, 5, 50); c.fillStyle = '#4fd6e0'; disc(c, 0, -58, 18); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.arc(0, -58, 11, 0, 4.6); c.stroke(); c.beginPath(); c.arc(0, -58, 4, 2, 6); c.stroke(); }
    c.restore();
  }
  // Draws the world as seen from (cx, cy), its top left corner.
  function drawWorld(c, w, cx, cy, bike, view = {}) {
    const W = view.w || 800, H = view.h || 448, T = w.c.track, P = w.c.pts, g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, T.sky[0]); g.addColorStop(1, T.sky[1]); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = T.deco === 'lamp' ? '#fff3c4' : 'rgba(255,255,255,.75)'; disc(c, 640, 84, 30); c.fill();
    for (const [col, k, base, tall] of [[T.far, .15, 270, 60], [T.near, .35, 330, 45]]) {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
      for (let x = 0; x <= W; x += 20) { const q = x + cx * k; c.lineTo(x, base - cy * k * .3 - Math.sin(q / 130) * tall - Math.sin(q / 53 + 2) * tall * .3); }
      c.lineTo(W, H); c.fill();
    }
    c.save(); c.translate(-cx, -cy);
    const from = segAt(P, cx - 60), x1 = cx + W + 60;
    for (let i = Math.floor((cx - 60) / 190); i * 190 < x1; i++) {
      const x = i * 190 + (i * 7919 % 97), gy = groundAt(w.c, x);
      if (!w.c.pits.some(p => x > p.x0 - 30 && x < p.x1 + 30)) drawDeco(c, T.deco, x, gy + 2, .8 + (Math.abs(i) * 31 % 10) / 18);
    }
    for (const p of w.c.pits) if (p.x1 > cx && p.x0 < x1) { c.fillStyle = T.lava ? '#ff7a2f' : 'rgba(20,16,40,.55)'; c.fillRect(p.x0, p.y + (T.lava ? 130 + Math.sin(w.t * 3) * 4 : 20), p.x1 - p.x0, PIT); }
    for (const o of w.c.things) if (o.move === 'swing' && Math.abs(o.px - cx - W / 2) < 700) {
      const q = where(o, w.t); c.strokeStyle = '#4a5268'; c.lineWidth = 6; c.beginPath(); c.moveTo(o.px, o.py - 14); c.lineTo(o.px, cy - 10); c.stroke(); c.lineWidth = 3; c.setLineDash([7, 4]); c.beginPath(); c.moveTo(o.px, o.py); c.lineTo(q.x, q.y); c.stroke(); c.setLineDash([]); c.fillStyle = '#4a5268'; disc(c, o.px, o.py, 9); c.fill();
      drawSaw(c, q.x, q.y, o.r, w.t * 9);
    }
    // wheels on the ground go behind the dirt, so they look half buried
    for (const o of w.c.things) if (o.kind === 'saw' && o.move !== 'swing') { const q = where(o, w.t); if (q.x > cx - 60 && q.x < x1) { if (o.move === 'hop') { c.strokeStyle = 'rgba(74,82,104,.7)'; c.lineWidth = 5; c.beginPath(); c.moveTo(o.x0, o.y0); c.lineTo(o.x0, o.y0 - o.up); c.stroke(); } drawSaw(c, q.x, q.y, o.r, -w.t * 9); } }
    c.beginPath(); c.moveTo(P[from].x, cy + H + 40); let last = from;
    for (let i = from; i < P.length; i++) { c.lineTo(P[i].x, P[i].y); last = i; if (P[i].x > x1) break; }
    c.lineTo(P[last].x, cy + H + 40); c.closePath(); c.fillStyle = T.dirt; c.fill();
    c.strokeStyle = T.top; c.lineWidth = 9; c.lineJoin = 'round'; c.beginPath();
    for (let i = from; i < last; i++) if (Math.abs(P[i + 1].x - P[i].x) > 3 && P[i].y - Math.min(P[i + 1].y, P[i].y) < 200 && !w.c.pits.some(p => P[i].x >= p.x0 && P[i + 1].x <= p.x1)) { c.moveTo(P[i].x, P[i].y + 4); c.lineTo(P[i + 1].x, P[i + 1].y + 4); }
    c.stroke();
    w.c.things.forEach((o, i) => {
      if (o.x === undefined || o.x < cx - 120 || o.x > x1) return;
      if (o.kind === 'spikes') { c.fillStyle = '#dfe4ec'; c.strokeStyle = '#4a5268'; c.lineWidth = 1.5; for (let x = o.x; x < o.x + o.w; x += 14) { c.beginPath(); c.moveTo(x, o.y + 1); c.lineTo(x + 7, o.y - 19); c.lineTo(x + 14, o.y + 1); c.fill(); c.stroke(); } }
      if (o.kind === 'boost') { c.fillStyle = '#ff4fa0'; c.fillRect(o.x, o.y - 3, o.w, 7); c.fillStyle = '#fff'; for (let k = 0; k < 3; k++) { const x = o.x + (k * 23 + w.t * 60) % (o.w - 12); c.beginPath(); c.moveTo(x, o.y - 3); c.lineTo(x + 12, o.y + .5); c.lineTo(x, o.y + 4); c.fill(); } }
      if (o.kind === 'spring') { c.strokeStyle = '#8b93a6'; c.lineWidth = 3; c.beginPath(); for (let k = 0; k < 6; k++) c.lineTo(o.x + 8 + k * 7, o.y - (k % 2 ? 8 : 0)); c.stroke(); c.fillStyle = '#ffd23f'; c.fillRect(o.x, o.y - 12, o.w, 6); }
      if (o.kind === 'plank') { const s = w.planks[i], d = s === undefined ? 0 : Math.max(0, w.t - s - .3), y = o.y + d * d * 700; if (y < cy + H) { c.fillStyle = '#b07a42'; c.fillRect(o.x + 1, y, o.w - 2, 10); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(o.x + 1, y + 7, o.w - 2, 3); } }
    });
    w.c.coins.forEach((q, i) => { if (w.got.has(i) || q.x < cx - 20 || q.x > x1) return; c.fillStyle = '#b07d10'; disc(c, q.x, q.y + 1, 9); c.fill(); c.fillStyle = '#ffd23f'; disc(c, q.x, q.y, 8); c.fill(); c.fillStyle = '#fff3b0'; disc(c, q.x - 2, q.y - 2, 3); c.fill(); });
    w.c.cps.forEach((q, i) => { if (q.x < cx - 60 || q.x > x1) return; const on = i <= w.cp; c.fillStyle = '#4a5268'; c.fillRect(q.x - 2, q.y - 78, 5, 79); c.fillStyle = on ? '#3fd46a' : '#e8433f'; const f = on ? 0 : 30, s = Math.sin(w.t * 6) * 3; c.beginPath(); c.moveTo(q.x + 3, q.y - 78 + f); c.quadraticCurveTo(q.x + 20, q.y - 76 + f + s, q.x + 38, q.y - 64 + f); c.lineTo(q.x + 3, q.y - 50 + f); c.fill(); });
    const F = w.c.finish; if (F.x > cx - 60 && F.x < x1) { c.fillStyle = '#4a5268'; c.fillRect(F.x - 3, F.y - 120, 6, 121); c.fillRect(F.x + 77, F.y - 120, 6, 121); for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) { c.fillStyle = (i + j) % 2 ? '#1b1b26' : '#fff'; c.fillRect(F.x + i * 10, F.y - 120 + j * 10, 10, 10); } }
    for (const q of view.bits || []) { c.globalAlpha = Math.max(0, Math.min(1, q.n * 2)); c.fillStyle = q.col; disc(c, q.x, q.y, q.r); c.fill(); } c.globalAlpha = 1;
    if (!view.hide) drawBike(c, w.a, w.b, bike, view.spin || 0, view.lean || 0);
    c.restore();
  }
  function cover(c, w, hh) {
    const world = new World(0), saw = world.c.things.find(o => o.kind === 'saw'); c.save(); c.scale(w / W, hh / H);
    world.a = { x: saw.x - 48, y: saw.y - 92 }; world.b = { x: saw.x - 7, y: saw.y - 107 }; world.t = .2;
    c.save(); c.translate(-W * .3, -H * .3); c.scale(1.6, 1.6); drawWorld(c, world, saw.x - 400, saw.y - 260, BIKES[0], { spin: .4 }); c.restore();
    c.restore();
  }

  const load = () => { let s = {}; try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { } const best = s.best || {}, mine = {}; for (const [k, b] of Object.entries(s.mine || {})) { const q = U.motoMaker.cleanBike(b); if (q) mine[k] = q; }
    return { mine, open: Math.max(1, Math.min(TRACKS.length, +s.open || 1)), bike: typeof s.bike === 'string' && mine[s.bike] ? s.bike : BIKES[s.bike] && (!+s.bike || best[s.bike - 1]) ? +s.bike : 0, best }; };
  const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') + '.' + Math.floor(s * 10 % 10);

  /* ---------- playing ---------- */

  function mount(host) {
    const save = load(), store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };
    // Bikes are ours (a number) or one a player designed (the id of the track that unlocked it).
    const riding = () => cur && cur.test && cur.track.bike || save.mine[save.bike] || BIKES[save.bike] || BIKES[0];
    const canvas = h('canvas', { class: 'screen', width: W, height: H, tabindex: 0, 'aria-label': 'Game: Moto Hills' }), c = canvas.getContext('2d');
    const over = h('div', { class: 'over' }), say = h('p', { class: 'say moto-say', role: 'status', hidden: true }), pads = h('div', { class: 'pads' });
    const small = (text, fn) => h('button', { type: 'button', class: 'btn small', onclick: fn }, text), btn = (text, fn, main) => h('button', { type: 'button', class: 'btn' + (main ? ' main' : ''), onclick: fn }, text);
    const mute = small(U.sound.muted() ? 'Sound on' : 'Sound off', () => { mute.textContent = U.sound.toggle() ? 'Sound on' : 'Sound off'; canvas.focus({ preventScroll: true }); });
    const pauseBtn = small('Pause', () => pause(!paused));
    const wrap = h('div', { class: 'player' }, h('div', { class: 'stage' }, canvas, say, over), pads,
      h('div', { class: 'player-bar' }, h('span', { class: 'keys' }, 'Right to go, Left to brake, Space to jump. Press Left in the air for a backflip. R to go back to the checkpoint.'), pauseBtn, mute));
    host.append(wrap);

    const tone = U.sound.tone, noise = {
      jump: () => tone(260, 560, .14, 'triangle', .1), land: () => tone(130, 70, .08, 'triangle', .1), coin: () => { tone(990, 990, .05, 'square', .04); tone(1480, 1480, .1, 'square', .04, .05); }, plank: () => tone(200, 120, .05, 'square', .03),
      crash: () => { tone(220, 40, .4, 'sawtooth', .08); tone(90, 50, .3, 'square', .05, .05); }, cp: () => [659, 988].forEach((n, i) => tone(n, n, .12, 'square', .05, i * .1)), boost: () => tone(300, 1300, .35, 'sawtooth', .03), spring: () => tone(180, 900, .25, 'triangle', .12),
      flip: () => [784, 988, 1319].forEach((n, i) => tone(n, n, .08, 'square', .05, i * .06)), won: () => [523, 659, 784, 1047].forEach((n, i) => tone(n, n, .18, 'square', .05, i * .1)),
    };
    const inp = {}; let cur = null, run = null, w = new World(save.open - 1), paused = true, going = false, dead = false, raf = 0, last = 0, acc = 0, wait = 0, spin = 0, hum = 0, bits = [], cam = { x: w.x - 260, y: 60 }, sayTimer = 0, press = false;
    function talk(text) { clearTimeout(sayTimer); say.textContent = text; say.hidden = false; sayTimer = setTimeout(() => { say.hidden = true; }, 1900); }
    function card(...kids) { over.replaceChildren(h('div', { class: 'over-in' }, ...kids)); over.hidden = false; const b = over.querySelector('.btn.main') || over.querySelector('button'); if (b) b.focus({ preventScroll: true }); }

    function menu() {
      paused = true;
      card(h('h2', { class: 'run-title' }, 'Moto Hills'), h('p', null, going ? 'Paused.' : 'Jump the spinning wheels. Don\'t fall in the pits.'),
        h('div', { class: 'row' }, going && btn('Keep riding', play, true), !going && btn('Ride', () => begin(upNext()), true), btn('Pick a track', tracks), btn('Pick a bike', bikes)));
    }
    // Every track in order: ours first, then the ones people made.
    let extra = [];
    const line = () => [...TRACKS.map((t, i) => ({ key: i, name: t.name, track: t })), ...extra];
    const canOpen = i => i < TRACKS.length ? i < save.open : !!save.best[line()[i - 1].key];
    const refresh = async () => { extra = await U.motoMaker.list(); };
    const upNext = () => line().find((it, i) => !save.best[it.key] && canOpen(i)) || line()[0];
    const game = { line, canOpen, best: save.best, give: it => { if (it.track.bike && !save.mine[it.key]) { save.mine[it.key] = it.track.bike; store(); return true; } }, play: it => { if (!dead) begin(it); }, refresh };
    const tracks = () => U.motoMaker.pick(game);
    function bikes() {
      card(h('h2', null, 'Pick a bike'), h('p', null, 'Beat a track to unlock its bike.'), h('div', { class: 'aliens' }, [...BIKES.map((b, i) => [i, b]), ...Object.entries(save.mine)].map(([i, b]) => {
        const open = !i || typeof i === 'string' || !!save.best[i - 1], cv = h('canvas', { width: 128, height: 128, 'aria-hidden': 'true' }), k = cv.getContext('2d'), grey = { col: '#4a4870', dark: '#34325a', suit: '#4a4870', helmet: '#5d5a88', top: b.top };
        k.translate(64, 96); k.scale(1.55, 1.55); drawBike(k, { x: -22, y: 0 }, { x: 22, y: 0 }, open ? b : grey, .3);
        return h('button', { type: 'button', class: 'alien', disabled: !open, 'aria-pressed': String(save.bike === i), onclick: () => { save.bike = i; store(); bikes(); } }, cv, h('b', null, b.name), h('span', null, !open ? 'Beat ' + TRACKS[i - 1].name : save.bike === i ? 'Riding' : 'Pick'));
      })), h('div', { class: 'row' }, btn('Done', menu, true)));
    }
    function begin(it) { cur = it; w = new World(it.track); going = true; run = it.test ? null : U.motoMaker.start(it.key); bits = []; wait = 0; cam = { x: w.x - 260, y: w.y - 270 }; play(); talk(it.key ? it.name : 'Hold Right to go. Press Space to jump.'); }
    const letGo = () => { for (const k in inp) inp[k] = false; press = false; };
    function play() { U.sound.wake(); letGo(); paused = false; over.hidden = true; pauseBtn.textContent = 'Pause'; canvas.focus({ preventScroll: true }); }
    function pause(on) { if (!going || w.state === 'won' || on === paused) return; if (on) { pauseBtn.textContent = 'Keep riding'; menu(); } else play(); }
    function back() { if (going && !paused && w.state !== 'won') { w.spawn(); wait = 0; bits = []; } }
    function won() {
      going = false; paused = true;
      if (cur.test) { U.motoMaker.beaten(cur.track, w.t); return card(h('h2', null, 'You beat your track!'), h('p', null, 'Now you can upload it, so everyone can ride it.'), h('div', { class: 'row' }, btn('Upload it', () => U.motoMaker.maker(game), true), btn('Ride again', () => begin(cur)), btn('Menu', menu))); }
      const it = cur, was = save.best[it.key], at = line().findIndex(q => q.key === it.key), ours = at >= 0 && at < TRACKS.length, more = at >= 0 && line()[at + 1], got = ours ? !was && BIKES[at + 1] : game.give(it) && it.track.bike;
      if (ours) { save.open = Math.max(save.open, Math.min(TRACKS.length, at + 2)); if (at === TRACKS.length - 1 && U.won) U.won(); }
      if (!was || w.t < was) save.best[it.key] = Math.round(w.t * 100) / 100; store(); menu();
      U.motoMaker.result({ item: it, ms: Math.round(w.t * 1000), run, last: at >= 0 && !more, got: got && got.name,
        facts: [was && w.t < was && 'New best time!', w.got.size + ' of ' + w.c.coins.length + ' coins', w.crashes ? w.crashes + (w.crashes === 1 ? ' crash' : ' crashes') : 'No crashes!', w.flips && w.flips + (w.flips === 1 ? ' flip' : ' flips')].filter(Boolean).join(' · '),
        next: more && (() => begin(more)), again: () => begin(it), pick: tracks, bikes });
    }
    function puff(n, x, y, col, power) { if (U.Game.calm) n = Math.min(n, 3); for (let i = 0; i < n; i++) bits.push({ x, y, vx: (Math.random() - .5) * power, vy: -Math.random() * power * .7, r: 2 + Math.random() * 3, n: .4 + Math.random() * .5, col }); }
    function hear([name, data]) {
      if (noise[name]) noise[name]();
      if (name === 'crash') { talk(w.why); wait = .9; puff(12, w.x, w.y - 15, riding().col, 420); puff(8, w.x, w.y, '#5b6377', 380); }
      if (name === 'cp') talk('Checkpoint!'); if (name === 'land') puff(6, w.x, w.y + R, w.c.track.top, 130);
      if (name === 'flip') talk((data.k > 1 ? data.k + ' ' : '') + (data.back ? 'Backflip' : 'Front flip') + (data.k > 1 ? 's!' : '!'));
      if (name === 'won') wait = 1;
    }

    const MAP = { ArrowRight: 'gas', KeyD: 'gas', ArrowLeft: 'brake', KeyA: 'brake', ArrowDown: 'lean', KeyS: 'lean', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump' };
    function key(e) {
      if (document.querySelector('dialog[open]')) return; const on = e.type === 'keydown';
      if (on && !e.repeat && e.code === 'KeyP') return pause(!paused); if (on && !e.repeat && e.code === 'KeyR') return back();
      const m = MAP[e.code]; if (!m || e.ctrlKey || e.metaKey || paused) return;
      e.preventDefault(); if (m === 'jump' && on && !e.repeat) press = true; inp[m] = on;
    }
    const blur = () => { letGo(); pause(true); }, hide = () => { if (document.hidden) blur(); };
    addEventListener('keydown', key); addEventListener('keyup', key); addEventListener('blur', blur); document.addEventListener('visibilitychange', hide);
    const pad = (k, label) => { const b = h('button', { type: 'button', class: 'pad' }, label); b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { } if (paused) return; inp[k] = true; if (k === 'jump') press = true; }); for (const ev of ['pointerup', 'pointercancel']) b.addEventListener(ev, () => { inp[k] = false; }); b.addEventListener('contextmenu', e => e.preventDefault()); return b; };
    pads.append(h('div', { class: 'pad-set' }, pad('brake', 'Brake'), pad('jump', 'Jump')), h('div', { class: 'pad-set' }, pad('gas', 'Go')));

    function frame(now) {
      if (dead) return; raf = requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
      if (!paused && document.querySelector('dialog[open]')) pause(true);
      if (!paused) {
        for (acc += dt; acc >= STEP; acc -= STEP) { w.step({ gas: inp.gas, brake: inp.brake, lean: inp.lean, jump: press }); press = false; for (const e of w.events.splice(0)) hear(e); }
        const v = w.a.vx; if (w.state === 'ride') spin += v * dt / R;
        if (w.state === 'ride' && now > hum) { const s = Math.abs(v) / 430; tone(55 + s * 60 + (inp.gas ? 18 : 0), 50 + s * 60, .11, 'sawtooth', .012); hum = now + 95; }
        if (inp.gas && w.a.on && w.state === 'ride' && Math.random() < .3 && !U.Game.calm) puff(1, w.a.x - 8, w.a.y + 8, w.c.track.top, 70);
        for (const q of bits) { q.vy += 700 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.n -= dt; } bits = bits.filter(q => q.n > 0);
        if (wait > 0 && (wait -= dt) <= 0) { if (w.state === 'crash') { w.spawn(); } else if (w.state === 'won') won(); }
      }
      const tx = w.x - 260 + Math.max(0, w.a.vx) * .12, ty = Math.min(groundAt(w.c, w.x) - 310, w.y - 170), pit = w.c.pits.find(p => w.x > p.x0 && w.x < p.x1);
      const k = 1 - Math.exp(-dt * (Math.abs(tx - cam.x) > 900 ? 60 : 7)); cam.x += (tx - cam.x) * k; cam.y += ((pit ? Math.min(pit.y - 300, w.y - 170) : ty) - cam.y) * k;
      drawWorld(c, w, cam.x, cam.y, riding(), { spin, bits, hide: w.state === 'crash', lean: inp.gas ? 1 : inp.brake ? -1 : 0 });
      if (!going && w.state !== 'won') return;
      c.fillStyle = 'rgba(29,27,58,.72)'; c.fillRect(0, 0, W, 34); c.fillStyle = '#fff'; c.font = 'bold 17px Nunito, sans-serif'; c.textAlign = 'left'; c.fillText(clock(w.t), 14, 23);
      c.fillStyle = '#ffd23f'; disc(c, 100, 17, 7); c.fill(); c.fillStyle = '#fff'; c.fillText(w.got.size, 113, 23); c.textAlign = 'right'; c.fillText(w.crashes + (w.crashes === 1 ? ' crash' : ' crashes'), W - 14, 23);
      const bar = x => 200 + 440 * Math.max(0, Math.min(1, x / w.c.finish.x)); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(200, 15, 440, 4); w.c.cps.forEach((q, i) => { c.fillStyle = i <= w.cp ? '#3fd46a' : '#fff'; c.fillRect(bar(q.x) - 2, 10, 4, 14); }); c.fillStyle = '#ffd23f'; disc(c, bar(w.x), 17, 7); c.fill();
    }
    menu(); refresh().catch(() => { }); raf = requestAnimationFrame(frame);
    return () => { dead = true; cancelAnimationFrame(raf); clearTimeout(sayTimer); wrap.remove(); removeEventListener('keydown', key); removeEventListener('keyup', key); removeEventListener('blur', blur); document.removeEventListener('visibilitychange', hide); };
  }

  U.moto = { drawWorld, drawBike, groundAt, mount, cover, World, TRACKS, BIKES };
  U.STARTERS.splice(3, 0, { id: 'moto-hills', custom: true, mountGame: mount, cover, kind: 'Motorcycle', starter: true, title: 'Moto Hills', author: 'Unblocked Games', about: 'Ride your motorcycle over the hills. Jump spinning wheels, spikes and pits, do backflips, and grab the checkpoints.', mode: 'jump' });
})();
