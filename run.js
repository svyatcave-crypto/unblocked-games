// Run: a small alien, tunnels in space, and a lot of nothing underneath.
// Levels are made from their number, so there is always another one.
(function () {
  const U = window.UG, h = U.h, W = 800, H = 448;
  const VOID = 0, TILE = 1, CRUMBLE = 2, PAD = 3, BOOST = 4;
  const GRAV = 18, JUMP = 7, SIDE = 6.2, FOOT = .2;

  const ALIENS = [
    { name: 'Bip', cost: 0, col: '#7be05a', dark: '#3f9a3a', eyes: 1, about: 'Small, green and in a hurry.' },
    { name: 'Nova', cost: 15, col: '#b07bff', dark: '#6a3fc4', eyes: 3, about: 'Three eyes. Still can\'t find the way home.' },
    { name: 'Cosmo', cost: 40, col: '#58b8ff', dark: '#2468b8', eyes: 2, about: 'Never takes the helmet off.' },
    { name: 'Ember', cost: 80, col: '#ff8142', dark: '#c23c1e', eyes: 2, about: 'Hot feet. Leaves sparks behind.' },
    { name: 'Goldie', cost: 150, col: '#ffd23f', dark: '#c98a12', eyes: 1, about: 'The fanciest alien in the galaxy.' },
  ];

  // What a drawn character can do. They only work in the level the character belongs to.
  const POWERS = {
    long: { name: 'Long jump', about: 'Jumps much farther.' },
    high: { name: 'High jump', about: 'Jumps higher.' },
    double: { name: 'Double jump', about: 'Jumps again in mid-air.' },
    glide: { name: 'Glide', about: 'Hold jump to float down.' },
    quick: { name: 'Quick feet', about: 'Moves sideways faster.' },
    light: { name: 'Light feet', about: 'Cracked tiles hold much longer.' },
  };

  /* ---------- making a level ---------- */

  function random(seed) {
    let a = (seed * 2654435761) >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  // A hole that is only one square becomes two squares long. Works on tile numbers and on saved letters.
  function widen(t, M, len, none = 0) {
    const empty = (r, l) => +t[r * M + (l + M) % M] === 0;
    for (let r = 9; r < len - 7; r++) for (let l = 0; l < M; l++) {
      if (!empty(r, l) || empty(r + 1, l) || empty(r - 1, l) || empty(r, l + 1) || empty(r, l - 1)) continue;
      const fits = [r + 1, r - 1].filter(q => q >= 9 && q < len - 7), q = fits.find(q => +t[q * M + l] !== 5);
      t[(q === undefined ? fits[0] : q) * M + l] = none;
    }
    return t;
  }
  // Adds gems along a way through, wherever a stretch of the level has none.
  function addGems(L) {
    const good = ([r, l]) => r > 9 && r < L.len - 7 && L.t[r * L.M + l] !== VOID, want = Math.max(2, Math.min(8, Math.round(L.len / 25)));
    let spots = (findWay(L) || []).filter(good);
    if (!spots.length) for (let i = 0; i < L.t.length; i++) { const p = [Math.floor(i / L.M), i % L.M]; if (good(p)) spots.push(p); }
    const from = 10, size = (L.len - 17) / want;
    for (let i = 0; i < want; i++) {
      const a = from + i * size, b = a + size, mid = (a + b) / 2;
      if (L.gems.some(g => g.r >= a && g.r < b)) continue;
      const near = spots.filter(([r]) => r >= a && r < b).sort((x, y) => Math.abs(x[0] - mid) - Math.abs(y[0] - mid))[0];
      if (near) L.gems.push({ r: near[0], l: near[1] });
    }
    return L;
  }
  function makeLevel(n) {
    for (let attempt = 0; attempt < 60; attempt++) {
      const L = sketch(n, attempt); widen(L.t, L.M, L.len); const way = findWay(L);
      if (!way) continue;
      // Gems sit along a way that is known to work.
      const R = random(n * 77 + 5), spots = way.filter(([r]) => r > 9 && r < L.len - 7);
      L.gems = [];
      for (let i = 0; i < 3 && spots.length; i++) { const [r, l] = spots[Math.floor((i + .2 + R() * .6) * spots.length / 3)]; L.gems.push({ r, l }); }
      return L;
    }
    const L = sketch(n, 0); L.t.fill(TILE); L.gems = []; return L;
  }
  function sketch(n, attempt) {
    const R = random(n * 131 + attempt * 7919 + 3), hard = 1 - Math.exp(-n / 22), int = (a, b) => a + Math.floor(R() * (b - a + 1));
    // Square tunnels have 4 walls that are several tiles wide. Round ones have lots of thin walls.
    const round = n % 2 === 1;
    const F = round ? int(11, 15) : n > 7 && R() < .25 ? 6 : 4, K = round ? 1 : F === 6 ? 2 : int(3, 5), M = F * K;
    const len = Math.round(56 + 60 * hard + R() * 16), t = new Uint8Array(len * M);
    const set = (r, l, v) => { if (r >= 0 && r < len) t[r * M + ((l % M) + M) % M] = v; };
    const fill = (r0, r1, v = TILE) => { for (let r = r0; r < r1; r++) for (let l = 0; l < M; l++) set(r, l, v); };
    let r = 9, lane = Math.floor(K / 2);
    const kinds = ['patches', 'path', 'rings', 'walls'];
    if (n > 1) kinds.push('crumble', 'steps'); if (n > 4) kinds.push('spiral', 'crumblePath');
    let last = '';
    while (r < len - 7) {
      let kind; do kind = kinds[Math.floor(R() * kinds.length)]; while (kind === last); last = kind;
      const size = int(9, 16), end = Math.min(len - 7, r + size), full = .74 - .36 * hard;
      if (kind === 'patches' || kind === 'crumble') {
        const long = int(1, 3);
        for (let l = 0; l < M; l++) for (let q = r; q < end; q += long) if (R() < full) for (let i = 0; i < long; i++) set(Math.min(q + i, end - 1), l, kind === 'crumble' && R() < .75 ? CRUMBLE : TILE);
      } else if (kind === 'path' || kind === 'crumblePath') {
        for (let b = 0; b < (hard < .4 ? 3 : 2); b++) {
          let l = lane + b * Math.floor(M / 3), wide = hard < .5 ? 2 : 1;
          for (let q = r; q < end; q++) { if (R() < .28) l += R() < .5 ? 1 : -1; if (R() > .16 + hard * .14) for (let i = 0; i <= wide; i++) set(q, l + i, kind === 'path' ? TILE : CRUMBLE); }
        }
      } else if (kind === 'rings') {
        for (let q = r; q < end;) { const solid = int(1, 3), gap = int(2, hard > .5 ? 4 : 3); for (let l = 0; l < M; l++) if (R() > hard * .35) for (let i = 0; i < solid; i++) if (q + i < end) set(q + i, l, TILE); q += solid + gap; }
      } else if (kind === 'walls') {
        const step = K > 1 ? K : 3, off = int(0, 1);
        for (let l = 0; l < M; l++) if ((Math.floor(l / step) + off) % 2 === 0 || R() < .1) for (let q = r; q < end; q++) if (R() > .08 + hard * .2) set(q, l, TILE);
      } else if (kind === 'steps') {
        for (let q = r, k = 0; q < end; q += 3, k++) for (let l = 0; l < M; l++) if (Math.floor(l / 2 + k) % 2 === 0) { set(q, l, TILE); set(q + 1, l, R() < hard * .5 ? CRUMBLE : TILE); }
      } else if (kind === 'spiral') {
        const dir = R() < .5 ? 1 : -1, arms = 2;
        for (let q = r; q < end; q++) for (let a = 0; a < arms; a++) for (let i = 0; i < 3; i++) set(q, lane + a * Math.floor(M / arms) + i + dir * Math.floor((q - r) * .45), TILE);
      }
      // A few surprises on top of ordinary tiles.
      for (let i = 0; i < size * M * .025; i++) {
        const q = int(r, end - 1), l = int(0, M - 1);
        if (t[q * M + l] === TILE) { if (n > 2 && R() < .5) set(q, l, PAD); else if (n > 5) set(q, l, BOOST); }
      }
      // A little breathing room between parts.
      r = end; if (r < len - 7 && R() < .8 - hard * .4) { for (let l = 0; l < M; l++) if (R() > hard * .4) set(r, l, TILE); r++; }
    }
    fill(0, 9); fill(len - 7, len);
    const speed = 7 + 3.4 * hard;
    return { n, F, K, M, len, t, round, speed, start: Math.floor(K / 2), hue: (200 + n * 47) % 360, dark: n > 9 && n % 6 === 4 };
  }
  // Looks for a safe way through using only moves the alien can easily make.
  function findWay(L) {
    const { M, len, t } = L, from = new Int32Array(len * M).fill(-1), ok = (r, l) => { const v = t[r * M + ((l % M) + M) % M]; return v === TILE || v === CRUMBLE; };
    from[L.start] = -2;
    for (let r = 0; r < len; r++) for (let l = 0; l < M; l++) {
      if (from[r * M + l] === -1) continue;
      const go = (d, s) => { const q = r + d, k = ((l + s) % M + M) % M; if (q < len && ok(q, k) && from[q * M + k] === -1) from[q * M + k] = r * M + l; };
      go(1, 0);
      for (const s of [-1, 1]) if (r + 2 < len && ok(r + 1, l) && ok(r + 1, l + s)) go(2, s);
      go(2, 0);
      for (const s of [0, -1, 1]) { go(3, s); go(4, s); }
      for (const s of [0, -1, 1, -2, 2]) go(5, s);
    }
    for (let l = 0; l < M; l++) if (from[(len - 1) * M + l] !== -1) {
      const way = []; for (let i = (len - 1) * M + l; i !== -2; i = from[i]) way.push([Math.floor(i / M), i % M]);
      return way.reverse();
    }
    return null;
  }

  /* ---------- the rules of running ---------- */

  class Run {
    constructor(L, emit) {
      this.L = L; this.emit = emit || (() => { });
      this.u = L.start + .5; this.z = 1; this.h = 0; this.vh = 0; this.vu = 0; this.ground = true; this.coyote = 0; this.buf = 0; this.was = true; this.cut = true; this.boost = 0;
      this.state = 'run'; this.time = 0; this.falling = new Map(); this.taken = new Set();
      const A = L.K / 2 / Math.tan(Math.PI / L.F); this.A = A; this.pow = new Set(L.hero ? L.hero.powers : []); this.air = 1; this.leap = false; this.bounce = Math.sqrt(2 * GRAV * Math.min(2.3, A * .95));
    }
    tile(r, l) {
      const L = this.L; if (r < 0 || r >= L.len) return TILE;
      const i = r * L.M + ((l % L.M) + L.M) % L.M, f = this.falling.get(i);
      return f !== undefined && f > .32 ? VOID : L.t[i];
    }
    under() {
      // Toes count: standing half off a tile is still standing.
      let best = null;
      for (const dz of [0, .12, -.12]) for (const du of [0, FOOT, -FOOT]) {
        const r = Math.floor(this.z + dz), l = Math.floor(this.u + du), v = this.tile(r, l);
        if (v !== VOID) { if (!best) best = { r, l, v }; }
      }
      return best;
    }
    step(dt, inp) {
      this.time += dt;
      for (const [i, f] of this.falling) {
        this.falling.set(i, f + dt);
        if (f < .24 && f + dt >= .24) this.spread(i);
      }
      const L = this.L;
      if (this.state === 'fall') { this.vh -= GRAV * dt; this.h += this.vh * dt; this.z += L.speed * .5 * dt; if (this.h < -7) this.state = 'dead'; return; }
      if (this.state !== 'run') return;
      if (this.boost > 0) this.boost -= dt;
      this.z += L.speed * (this.boost > 0 ? 1.45 : 1) * (this.leap && !this.ground ? 1.4 : 1) * dt;
      const want = ((inp.r ? 1 : 0) - (inp.l ? 1 : 0)) * SIDE * (this.pow.has('quick') ? 1.5 : 1), acc = (this.ground ? 60 : 38) * dt;
      this.vu += Math.max(-acc, Math.min(acc, want - this.vu)); this.u += this.vu * dt;
      const press = inp.jump && !this.was; this.was = !!inp.jump;
      this.buf = press ? .13 : this.buf - dt;
      if (this.buf > 0 && (this.ground || this.coyote > 0)) { this.vh = this.pow.has('high') ? Math.min(8.8, Math.sqrt(2 * GRAV * this.A * .92)) : JUMP; this.leap = this.pow.has('long'); this.ground = false; this.coyote = this.buf = 0; this.cut = false; this.emit('jump'); }
      else if (press && !this.ground && this.air > 0 && this.pow.has('double')) { this.air--; this.vh = JUMP * .9; this.buf = 0; this.cut = false; this.emit('jump'); }
      if (!inp.jump && !this.cut && this.vh > 2.6) { this.vh = 2.6; this.cut = true; }
      if (this.ground) {
        const s = this.under();
        if (!s) { this.ground = false; this.coyote = .08; this.vh = 0; }
        else this.land(s);
      } else {
        this.coyote -= dt;
        this.vh -= GRAV * (this.pow.has('glide') && inp.jump && this.vh < 0 ? .3 : 1) * dt; this.h += this.vh * dt;
        if (this.h > this.A * .95) { this.h = this.A * .95; this.vh = Math.min(0, this.vh); }
        if (this.h <= 0 && this.vh <= 0) {
          const s = this.under();
          if (s && this.h > -.3) { this.h = 0; this.vh = 0; this.ground = true; this.cut = true; this.emit('land'); this.land(s); }
          else if (this.h < -.3) { this.state = 'fall'; this.emit('fall'); return; }
        }
      }
      L.gems.forEach((g, i) => { if (!this.taken.has(i) && Math.abs(g.r + .5 - this.z) < .6 && this.h < 1.3) { let d = Math.abs(((g.l + .5 - this.u) % L.M + L.M) % L.M); d = Math.min(d, L.M - d); if (d < .75) { this.taken.add(i); this.emit('gem'); } } });
      if (this.z >= L.len - .5) { this.state = 'done'; this.emit('done'); }
    }
    land(s) {
      this.air = 1; this.leap = false;
      const i = s.r * this.L.M + ((s.l % this.L.M) + this.L.M) % this.L.M;
      if (s.v === CRUMBLE && s.r >= 0 && s.r < this.L.len && !this.falling.has(i)) { this.falling.set(i, this.pow.has('light') ? -.9 : 0); this.emit('crack'); }
      if (s.v === PAD) { this.vh = this.bounce; this.ground = false; this.cut = true; this.coyote = 0; this.emit('bounce'); }
      if (s.v === BOOST && this.boost < .5) { this.boost = .8; this.emit('boost'); }
    }
    // A falling tile takes its neighbors with it, a moment later.
    spread(i) {
      const M = this.L.M, r = Math.floor(i / M), l = i % M;
      for (const [q, k] of [[r + 1, l], [r - 1, l], [r, l + 1], [r, l - 1]]) { const j = q * M + (k + M) % M; if (q >= 0 && q < this.L.len && this.L.t[j] === CRUMBLE && !this.falling.has(j)) this.falling.set(j, 0); }
    }
  }

  /* ---------- drawing ---------- */

  function drawAlien(c, a, x, y, s, phase, air, front) {
    c.save(); c.translate(x, y); c.scale(s, s);
    const o = (X, Y, rx, ry, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(X, Y, rx, ry, 0, 0, 7); c.fill(); };
    const l = (pts, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke(); };
    const st = Math.sin(phase), lift = air ? 0 : Math.abs(Math.cos(phase)) * 1.6;
    // Drawn 36 tall, with the feet at 0.
    const foot = k => { const up = air ? 4 + k * 2 : Math.max(0, st * k) * 7; l([k * 4.5, -10 - lift, k * 5.5, -1.8 - up], a.dark, 4); o(k * 6, -1.6 - up, 3.8, 2.2, a.dark); };
    foot(1); foot(-1);
    c.translate(0, -lift);
    const arm = k => l([k * 9, -18, k * 13, air ? -25 : -13 + st * k * 4], a.dark, 3.4); arm(1); arm(-1);
    if (a.name === 'Ember') { c.fillStyle = '#ffd23f'; for (const [px, w, top] of [[-6, 5, -38], [0, 6, -43], [6, 5, -38]]) { c.beginPath(); c.moveTo(px - w, -27); c.lineTo(px + st * 1.5, top); c.lineTo(px + w, -27); c.fill(); } }
    else { const sway = st * 1.6; for (const k of a.name === 'Nova' ? [0] : [1, -1]) { l([k * 4, -29, k * 7 + sway, -37], a.dark, 2.2); o(k * 7 + sway, -38, 2.7, 2.7, a.name === 'Cosmo' ? '#ff5d8f' : a.col); } }
    o(0, -19, 11, 12.5, a.col); o(0, -11.5, 8.5, 4.5, a.dark);
    if (a.name === 'Nova') { o(-6, -15, 1.6, 1.6, '#e3ccff'); o(7, -19, 1.4, 1.4, '#e3ccff'); o(4, -12, 1.2, 1.2, '#e3ccff'); }
    if (a.name === 'Goldie') { c.fillStyle = '#ff5d8f'; c.beginPath(); for (const p of [[-8, -28], [-9, -37], [-4, -32], [0, -39], [4, -32], [9, -37], [8, -28]]) c.lineTo(...p); c.fill(); }
    if (front) {
      const eye = (X, Y, r) => { o(X, Y, r, r, '#fff'); o(X, Y + .3, r * .5, r * .5, '#14122b'); };
      if (a.eyes === 1) eye(0, -21, 6); else if (a.eyes === 2) { eye(-4.6, -21, 4); eye(4.6, -21, 4); } else { eye(-6, -20, 3); eye(6, -20, 3); eye(0, -24, 3.2); }
      l([-3, -13, 0, -12, 3, -13], '#14122b', 1.5);
    } else if (a.name === 'Cosmo') { c.fillStyle = '#e8eefc'; c.beginPath(); c.roundRect(-6, -21, 12, 11, 3); c.fill(); o(-3, -9, 2, 2.6, '#ffb52e'); o(3, -9, 2, 2.6, '#ffb52e'); }
    else o(-4, -24, 2.6, 3.6, 'rgba(255,255,255,.35)');
    if (a.name === 'Cosmo') { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.6; c.fillStyle = 'rgba(200,230,255,.2)'; c.beginPath(); c.arc(0, -22, 13, 0, 7); c.fill(); c.stroke(); }
    c.restore();
  }

  const pictures = new Map();
  // A drawn character: 16 x 16 squares, feet at the bottom.
  function drawHero(c, hero, x, y, s, phase, air) {
    let cv = pictures.get(hero.art);
    if (!cv) {
      if (pictures.size > 40) pictures.clear();
      cv = document.createElement('canvas'); cv.width = cv.height = 64; const k = cv.getContext('2d');
      for (let i = 0; i < 256; i++) if (hero.art[i] !== '.') { k.fillStyle = U.PALETTE[parseInt(hero.art[i], 16)]; k.fillRect(i % 16 * 4, (i >> 4) * 4, 4, 4); }
      pictures.set(hero.art, cv);
    }
    const hop = air ? 0 : Math.abs(Math.sin(phase)) * 3, q = air ? 1.06 : 1 - Math.abs(Math.cos(phase)) * .07;
    c.save(); c.translate(x, y - hop * s); c.rotate(air ? 0 : Math.sin(phase) * .06); c.scale(s / q, s * q); c.imageSmoothingEnabled = false; c.drawImage(cv, -18, -36, 36, 36); c.restore();
  }

  const SEE = 30;      // how many rows ahead are drawn
  function tint(L) {
    // Every color is worked out once per level: kind, checker, then distance.
    const far = L.dark ? 9 : SEE, out = [];
    const base = { [TILE]: [L.hue, 62, 62], [CRUMBLE]: [(L.hue + 28) % 360, 18, 72], [PAD]: [50, 100, 58], [BOOST]: [330, 95, 64], 5: [150, 85, 66] };
    for (const k in base) out[k] = [0, 1].map(ch => Array.from({ length: SEE + 6 }, (_, d) => { const f = Math.max(0, 1 - Math.max(0, d - 4) / far), [H, S, Li] = base[k]; return `hsl(${H},${S}%,${(5 + (Li - ch * 7 - 5) * f).toFixed(1)}%)`; }));
    return out;
  }
  let stars = null;
  function sky(c, turn) {
    if (!stars) {
      stars = document.createElement('canvas'); stars.width = stars.height = 1000; const s = stars.getContext('2d'), R = random(9);
      s.fillStyle = '#0b0a1f'; s.fillRect(0, 0, 1000, 1000);
      for (let i = 0; i < 260; i++) { const b = R(); s.fillStyle = b > .93 ? '#ffe9a8' : b > .6 ? '#c9d4ff' : '#6d74b0'; const z = b > .93 ? 3.4 : b > .6 ? 2 : 1.4; s.beginPath(); s.arc(R() * 1000, R() * 1000, z / 1.4, 0, 7); s.fill(); }
      s.fillStyle = '#3a2f78'; s.beginPath(); s.arc(760, 270, 52, 0, 7); s.fill(); s.strokeStyle = '#8f7be0'; s.lineWidth = 7; s.beginPath(); s.ellipse(760, 270, 86, 18, -.4, 0, 7); s.stroke();
      s.fillStyle = '#4b2550'; s.beginPath(); s.arc(230, 690, 30, 0, 7); s.fill();
    }
    c.save(); c.translate(W / 2, H / 2); c.rotate(-turn); c.drawImage(stars, -500, -500); c.restore();
  }
  const angleOf = (L, u) => L.K === 1 ? (u - .5) / L.F * Math.PI * 2 : Math.floor(u / L.K) / L.F * Math.PI * 2;

  function render(c, run, view, alien) {
    const L = run.L, A = run.A, M = L.M, K = L.K;
    sky(c, view.turn * .5);
    // Where a point on the tunnel wall ends up once the camera has turned with the alien.
    const at = (u, up) => {
      const f = Math.floor(u / K), x = u - f * K - K / 2, th = f / L.F * Math.PI * 2 - view.turn, d = A - up;
      return [Math.sin(th) * d + Math.cos(th) * x, -Math.cos(th) * d + Math.sin(th) * x];
    };
    const me = at(((run.u % M) + M) % M, run.h);
    const camX = me[0] * .45, camY = -A + Math.min(A * .95, 1.65) + Math.max(-.6, run.h) * .35, camZ = run.z - 4, f = H * .92;
    const px = (X, z) => W / 2 + f * (X - camX) / Math.max(.3, z - camZ), py = (Y, z) => H * .5 - f * (Y - camY) / Math.max(.3, z - camZ);
    const edge = []; for (let l = 0; l < M; l++) { const th = Math.floor(l / K) / L.F * Math.PI * 2 - view.turn, x = l % K - K / 2, s = Math.sin(th), q = Math.cos(th); edge.push([s, q, x + .03, x + .97]); }
    const first = Math.floor(camZ), mine = Math.floor(run.z);
    const alienNow = () => {
      const x = px(me[0], run.z), y = py(me[1], run.z), size = f / (run.z - camZ) / 36 * .92;
      if (run.h > -.3) { const g = at(((run.u % M) + M) % M, 0); if (run.under() && run.state === 'run') { c.fillStyle = 'rgba(5,4,20,.35)'; c.beginPath(); c.ellipse(px(g[0], run.z), py(g[1], run.z), 26 * (1 - run.h * .25), 7 * (1 - run.h * .25), 0, 0, 7); c.fill(); } }
      const lean = Math.max(-.22, Math.min(.22, run.vu * .03)), th = L.K > 1 ? Math.floor(run.u / K) / L.F * Math.PI * 2 - view.turn : 0;
      c.save(); c.translate(x, y); c.rotate(lean - Math.atan2(Math.sin(th), Math.cos(th)));
      if (L.hero) drawHero(c, L.hero, 0, 0, size, run.z * 3.1, !run.ground); else drawAlien(c, alien, 0, 0, size, run.z * 3.1, !run.ground, false);
      c.restore();
    };
    for (let r = Math.min(L.len + 3, first + SEE + 3); r >= first; r--) {
      if (run.h < -.05 && r === mine - 1) alienNow();
      const depth = Math.max(0, r - first), z0 = r + .03, z1 = r + .97;
      if (z1 - camZ < .3) continue;
      const goal = r >= L.len - 1;
      for (let l = 0; l < M; l++) {
        const i = r * M + l, v = r < 0 ? TILE : r >= L.len ? (r < L.len + 3 ? 5 : 0) : L.t[i];
        if (!v) continue;
        const drop = run.falling.get(i) || 0, fall = drop > .3 ? (drop - .3) * (drop - .3) * 9 : 0;
        if (fall > 9) continue;
        const [s, q, xa, xb] = edge[l], d = A + fall, wob = drop && !fall ? Math.sin(drop * 90) * .03 : 0;
        const ax = s * d + q * (xa + wob), ay = -q * d + s * (xa + wob), bx = s * d + q * (xb + wob), by = -q * d + s * (xb + wob);
        c.fillStyle = view.colors[goal ? 5 : v][(r + l) & 1][Math.min(depth, SEE + 5)];
        c.beginPath(); c.moveTo(px(ax, z0), py(ay, z0)); c.lineTo(px(bx, z0), py(by, z0)); c.lineTo(px(bx, z1), py(by, z1)); c.lineTo(px(ax, z1), py(ay, z1)); c.fill();
        if (v > TILE && v < 5 && depth < 13) {
          const P = (a, b) => { const x = xa + (xb - xa) * a, z = z0 + (z1 - z0) * b, X = s * d + q * x, Y = -q * d + s * x; return [px(X, z), py(Y, z)]; };
          c.strokeStyle = 'rgba(20,14,48,.6)'; c.lineWidth = Math.max(1, 13 / (r - camZ + 1)); c.beginPath();
          const marks = v === CRUMBLE ? [[[.1, .1], [.4, .45], [.3, .9]], [[.4, .45], [.9, .6]]] : v === PAD ? [[[.2, .35], [.5, .7], [.8, .35]], [[.25, .2], [.75, .2]]] : [[[.2, .15], [.5, .5], [.8, .15]], [[.2, .5], [.5, .85], [.8, .5]]];
          for (const m of marks) m.forEach((p, j) => { const [X, Y] = P(...p); j ? c.lineTo(X, Y) : c.moveTo(X, Y); });
          c.stroke();
        }
      }
      L.gems.forEach((g, i) => {
        if (g.r !== r || run.taken.has(i) || depth > SEE - 3) return;
        const [X, Y] = at(g.l + .5, .55 + Math.sin(run.time * 4 + i) * .08), x = px(X, r + .5), y = py(Y, r + .5), s = f / Math.max(.4, r + .5 - camZ) * .2, k = Math.abs(Math.cos(run.time * 2.5 + i)) * .6 + .4;
        c.fillStyle = '#fff3b0'; c.beginPath(); c.moveTo(x, y - s * 1.35); c.lineTo(x + s * k, y); c.lineTo(x, y + s * 1.35); c.lineTo(x - s * k, y); c.fill();
        c.fillStyle = '#ffc52e'; c.beginPath(); c.moveTo(x, y - s * 1.35); c.lineTo(x + s * k, y); c.lineTo(x, y + s * 1.35); c.fill();
      });
    }
    if (run.h >= -.05) alienNow();
  }

  /* ---------- the game on the page ---------- */

  const heroText = hero => 'You are ' + hero.name + '.' + hero.powers.map(p => ' ' + POWERS[p].name + ': ' + POWERS[p].about).join('');
  const LAST = 50;   // after this one come the levels players made
  const KEY = 'unblocked-games-run';
  function load() {
    let s = {}; try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { }
    const whole = (v, max) => Number.isInteger(v) && v >= 0 ? Math.min(v, max) : 0;
    const ids = v => Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(-2000) : [];
    // done: player levels finished this time round. paid: ones that already gave their gems.
    s = { done: ids(s.done), paid: ids(s.paid), level: Math.max(1, whole(s.level, LAST + 1)), best: Math.max(1, whole(s.best, LAST + 1)), gems: whole(s.gems, 1e6), skin: whole(s.skin, ALIENS.length - 1) };
    if (ALIENS[s.skin].cost > s.gems) s.skin = 0;
    return s;
  }
  function mountRun(host, opts = {}) {
    const save = load(), store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };
    const canvas = h('canvas', { class: 'screen', width: W, height: H, tabindex: 0, 'aria-label': 'Game: Run' }), c = canvas.getContext('2d');
    const over = h('div', { class: 'over' }), say = h('p', { class: 'say high', role: 'status', hidden: true });
    const mute = h('button', { type: 'button', class: 'btn small', onclick: () => { mute.textContent = U.sound.toggle() ? 'Sound on' : 'Sound off'; canvas.focus({ preventScroll: true }); } }, U.sound.muted() ? 'Sound on' : 'Sound off');
    const pauseBtn = h('button', { type: 'button', class: 'btn small', onclick: () => pause(!paused) }, 'Pause'), pads = h('div', { class: 'pads' });
    const wrap = h('div', { class: 'player' }, h('div', { class: 'stage' }, canvas, say, over), pads, h('div', { class: 'player-bar' }, h('span', { class: 'keys' }, 'Left and right to move, Space to jump. P to pause.'), pauseBtn, mute));
    host.append(wrap);

    const tone = U.sound.tone, noise = {
      jump: () => tone(300, 620, .13, 'triangle', .1), land: () => tone(150, 90, .05, 'triangle', .08), gem: () => { tone(880, 880, .06); tone(1320, 1320, .16, 'square', .05, .06); },
      crack: () => tone(110, 60, .1, 'sawtooth', .04), bounce: () => tone(200, 950, .25, 'triangle', .13), boost: () => tone(300, 1200, .3, 'sawtooth', .03), fall: () => tone(500, 50, .7, 'triangle', .12), done: () => [523, 784, 1047].forEach((n, i) => tone(n, n, .16, 'square', .05, i * .08)),
    };
    const held = new Set(), inp = {}, sparks = [];
    let run, view, paused = true, going = false, dead = false, raf = 0, last = 0, acc = 0, flash = 0, wait = 0, sayTimer = 0, beat = 0, beatAt = 0;
    const HINTS = { 1: 'Jump over the void. You can run up the walls too!', 3: 'Cracked tiles fall when you step on them. Keep moving!', 4: 'Yellow tiles bounce you up high.', 6: 'Pink tiles make you zoom.' };
    function talk(text) { clearTimeout(sayTimer); say.textContent = text || ''; say.hidden = !text; if (text) sayTimer = setTimeout(() => { say.hidden = true; }, 4200); }
    const own = opts.level;   // an add-on level opened by its code
    let cur = null;           // the player level that is up now, once past the last built-in one
    let busy = false;         // nothing to run right now: loading, or the end screen
    const newGems = () => cur ? !save.paid.includes(cur.id) : save.level >= save.best;
    const hello = () => own ? own.hero && heroText(own.hero) : cur ? '"' + cur.name + '"' + (cur.author ? ' by ' + cur.author : '') + '.' + (cur.L.hero ? ' ' + heroText(cur.L.hero) : '') : HINTS[save.level];
    function card(title, text, ...buttons) {
      over.replaceChildren(h('div', { class: 'over-in' }, h('h2', null, title), h('p', { role: 'status' }, text), h('div', { class: 'row' }, buttons)));
      over.hidden = false; const b = over.querySelector('button'); if (b) b.focus({ preventScroll: true });
    }
    // Starts whichever level is up next.
    async function next() {
      if (save.level <= LAST) { cur = null; begin(true); play(); return; }
      cur = null; busy = paused = true; card('Run', 'Loading the next level…');
      try {
        let row = null;
        for (const r of await U.run.queue()) { if (save.done.includes(r.id)) continue; row = await U.run.loadLevel(r.id); if (row) break; }
        if (dead) return;
        if (!row) return end();
        cur = row; begin(true); going = true; if (document.hidden) menu(); else { play(); talk(hello()); }
      } catch (e) { if (!dead) card('That didn\'t load', e.message || 'Check your internet.', btn('Try again', next, true), btn('Menu', menu)); }
    }
    function end() {
      const tell = btn(U.run.notify.on() ? 'We\'ll tell you' : 'Notify me', () => { U.run.notify.set(true); tell.disabled = true; tell.textContent = 'We\'ll tell you'; over.querySelector('p').textContent = 'Done! When there\'s a new level, you\'ll see a message when you open this site.'; }, true);
      tell.disabled = U.run.notify.on();
      card('You ran out of levels!', 'You beat every single one. Want to know when there\'s a new one?', tell, h('a', { class: 'btn', href: '#/run-maker' }, 'Make a level'), btn('Menu', menu));
    }
    function begin(fresh) {
      const L = own || (fresh || !run ? cur ? cur.L : makeLevel(Math.min(save.level, LAST)) : run.L);
      run = new Run(L, (name, x) => { if (noise[name]) noise[name](x); });
      const turn = angleOf(L, run.u); view = { turn, colors: fresh || !view ? tint(L) : view.colors };
      acc = 0; inp.jump = false; flash = 1; busy = false;
      if (fresh && going && !own) talk(hello());
    }
    function finish() {
      if (own) {
        busy = paused = true; if (opts.won) opts.won();
        over.replaceChildren(h('div', { class: 'over-in' }, h('h2', null, 'You beat it!'), h('p', null, 'Gems: ' + run.taken.size + ' of ' + own.gems.length), h('div', { class: 'row' }, btn('Play again', () => { begin(true); play(); }, true), opts.exit && btn(opts.exit.label, opts.exit.go))));
        over.hidden = false; over.querySelector('button').focus({ preventScroll: true }); return;
      }
      if (newGems()) {
        const had = save.gems; save.gems += run.taken.size; if (cur) save.paid.push(cur.id); else save.best = save.level + 1;
        const got = ALIENS.find(a => a.cost > had && a.cost <= save.gems);
        if (got) U.toast('New alien unlocked: ' + got.name + '! Pause to pick it.');
      }
      if (cur) save.done.push(cur.id); else if (++save.level > LAST && U.won) U.won();
      store(); if (save.level > LAST) next(); else begin(true);
    }
    const btn = (label, go, main) => h('button', { type: 'button', class: 'btn' + (main ? ' main' : ''), onclick: go }, label);
    // For admins and Board checking.
    const game = {
      level: () => save.level <= LAST ? save.level : LAST + 1 + save.done.length,
      jump: async n => {
        try {
          const line = n > LAST ? await U.run.queue() : [], k = Math.min(n - LAST, line.length);
          if (dead) return;
          if (n > LAST + line.length) U.toast('There aren\'t that many levels yet, so this is the last one.');
          save.level = Math.min(n, k > 0 ? LAST + 1 : LAST); save.done = k > 0 ? line.slice(0, k - 1).map(r => r.id) : []; save.best = Math.max(save.best, save.level); store(); next();
        } catch (e) { U.toast(e.message || 'That didn\'t work. Try again.'); }
      },
    };
    const resume = () => !own && save.level > LAST && !cur ? next() : play();
    function menu() {
      if (own) {
        over.replaceChildren(h('div', { class: 'over-in' }, h('h2', null, opts.name), opts.by && h('p', null, 'by ' + opts.by), own.hero && h('p', null, heroText(own.hero)), h('div', { class: 'row' }, btn(going ? 'Keep running' : 'Run', play, true), !own.hero && btn('Pick your alien', skins), opts.exit && btn(opts.exit.label, opts.exit.go))));
        over.hidden = false; over.querySelector('button').focus({ preventScroll: true }); return;
      }
      over.replaceChildren(h('div', { class: 'over-in' }, h('h2', { class: 'run-title' }, U.STARTERS.find(g => g.id === 'run').title), h('p', null, going ? (cur || save.level <= LAST ? 'Paused. You are on level ' + game.level() + '.' : 'Paused.') : 'The way home is long. Don\'t look down.'),
        h('div', { class: 'row' }, btn(going || save.level > 1 ? 'Keep running' : 'Run', resume, true), btn('Pick your alien', skins), (going || save.level > 1) && btn('Start over', async () => { if (await U.ask('Start from the beginning?', 'You go back to the first tunnel. You keep your gems and aliens.', 'Start over')) { save.level = 1; save.done = []; store(); going = true; next(); } })),
        h('div', { class: 'row' }, btn('Add-on levels', () => U.run.addons()), btn('Board checking', () => U.run.checking(game)), btn('Admin', () => U.run.admin(game)))));
      over.hidden = false; over.querySelector('button').focus({ preventScroll: true });
    }
    function skins() {
      over.replaceChildren(h('div', { class: 'over-in' }, h('h2', null, 'Pick your alien'), h('p', null, 'You have ' + save.gems + (save.gems === 1 ? ' gem' : ' gems') + '. Finish tunnels with gems to unlock more.'),
        h('div', { class: 'aliens' }, ALIENS.map((a, i) => {
          const open = save.gems >= a.cost, cv = h('canvas', { width: 128, height: 128, 'aria-hidden': 'true' }), k = cv.getContext('2d');
          drawAlien(k, open ? a : { ...a, col: '#4a4870', dark: '#34325a' }, 64, 118, 2.45, .6, false, open);
          return h('button', { type: 'button', class: 'alien', disabled: !open, title: a.about, 'aria-pressed': String(save.skin === i), onclick: () => { save.skin = i; store(); skins(); } }, cv, h('b', null, a.name), h('span', null, !open ? a.cost + ' gems' : save.skin === i ? 'Running' : 'Pick'));
        })), h('div', { class: 'row' }, btn('Done', menu, true))));
      over.hidden = false;
    }
    function play() { U.sound.wake(); const first = !going; going = true; paused = false; over.hidden = true; pauseBtn.textContent = 'Pause'; canvas.focus({ preventScroll: true }); if (first) talk(hello()); }
    function pause(on) { if (!going || busy || on === paused) return; if (on) { paused = true; pauseBtn.textContent = 'Keep running'; menu(); } else play(); }

    const SONG = [57, 0, 64, 0, 69, 0, 67, 64, 55, 0, 62, 0, 67, 0, 66, 62, 53, 0, 60, 0, 65, 0, 64, 60, 52, 0, 59, 0, 64, 67, 71, 0];
    function frame(now) {
      if (dead) return; raf = requestAnimationFrame(frame);
      const dt = Math.min(.1, (now - last) / 1000); last = now;
      const scale = Math.max(1, Math.min(1.5, canvas.clientWidth * devicePixelRatio / W)), w = Math.round(W * scale);
      if (canvas.width !== w) { canvas.width = w; canvas.height = Math.round(H * scale); }
      c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      if (!paused && document.querySelector('dialog[open]')) pause(true);
      if (!paused) {
        acc += dt; for (let n = 0; acc >= 1 / 120 && n < 14; n++) { acc -= 1 / 120; run.step(1 / 120, inp); }
        if (now >= beatAt) { const n = SONG[beat++ % SONG.length]; beatAt = Math.max(beatAt + 150, now); if (n) tone(440 * Math.pow(2, (n - 69) / 12), 440 * Math.pow(2, (n - 69) / 12), .24, 'triangle', .035); }
        if (run.state === 'dead') { wait += dt; if (wait > .25) { wait = 0; begin(false); } }
        if (run.state === 'done') finish();
      }
      const to = angleOf(run.L, run.u), k = 1 - Math.exp(-dt * 11); view.turn += (to - view.turn) * k;
      const alien = ALIENS[save.skin];
      render(c, run, view, alien);
      if (!paused && !U.Game.calm && (!run.L.hero && save.skin >= 3 || run.boost > 0) && run.ground) sparks.push({ x: W / 2 + (Math.random() - .5) * 30, y: H * .87, vx: (Math.random() - .5) * 3, vy: 1 + Math.random() * 2, n: 18 });
      for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.x += s.vx; s.y += s.vy; if (--s.n < 0) { sparks.splice(i, 1); continue; } c.globalAlpha = s.n / 18; c.fillStyle = alien.name === 'Ember' ? '#ff9d3c' : '#ffe27a'; c.fillRect(s.x, s.y, 4, 4); } c.globalAlpha = 1;
      if (flash > 0) { c.fillStyle = `rgba(11,10,31,${flash})`; c.fillRect(0, 0, W, H); flash -= dt * 3.2; }
      if (going) { c.font = '700 18px Nunito, system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#ffc52e'; c.beginPath(); c.moveTo(22, 14); c.lineTo(30, 26); c.lineTo(22, 38); c.lineTo(14, 26); c.fill(); c.fillStyle = '#fff'; c.fillText(own ? run.taken.size : save.gems + (newGems() && !busy ? run.taken.size : 0), 38, 27); }
    }
    const MAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump' };
    function key(e) {
      if (e.target.closest && e.target.closest('input,textarea,select,dialog')) return;
      const on = e.type === 'keydown'; if (on && e.code === 'KeyP' && !e.repeat) return pause(!paused);
      const m = MAP[e.code]; if (!m || e.ctrlKey || e.metaKey || (paused && on)) return;
      e.preventDefault(); on ? held.add(e.code) : held.delete(e.code); inp[m] = Object.entries(MAP).some(([k, v]) => v === m && held.has(k));
    }
    const blur = () => { held.clear(); for (const k in inp) inp[k] = false; pause(true); }, hide = () => { if (document.hidden) blur(); };
    addEventListener('keydown', key); addEventListener('keyup', key); addEventListener('blur', blur); document.addEventListener('visibilitychange', hide);
    const pad = (k, label) => { const b = h('button', { type: 'button', class: 'pad' }, label); b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); inp[k] = true; }); for (const ev of ['pointerup', 'pointercancel']) b.addEventListener(ev, () => { inp[k] = false; }); b.addEventListener('contextmenu', e => e.preventDefault()); return b; };
    pads.append(h('div', { class: 'pad-set' }, pad('l', 'Left'), pad('r', 'Right')), h('div', { class: 'pad-set' }, pad('jump', 'Jump')));
    begin(true); flash = 0; if (opts.auto) play(); else menu(); raf = requestAnimationFrame(t => { last = t; frame(t); });
    return () => { dead = true; cancelAnimationFrame(raf); clearTimeout(sayTimer); wrap.remove(); removeEventListener('keydown', key); removeEventListener('keyup', key); removeEventListener('blur', blur); document.removeEventListener('visibilitychange', hide); };
  }
  function runCover(c, w, hh) {
    const L = makeLevel(4), run = new Run(L); run.z = 8; run.h = .75; run.ground = false;
    c.save(); const k = Math.max(w / W, hh / H); c.translate((w - W * k) / 2, (hh - H * k) / 2); c.scale(k, k); render(c, run, { turn: angleOf(L, run.u), colors: tint(L) }, ALIENS[0]); c.restore();
  }

  U.run = { mount: mountRun, cover: runCover, load, LAST, makeLevel, widen, addGems, Run, ALIENS, POWERS, drawAlien, drawHero };
  U.STARTERS.unshift({ id: 'run', custom: true, showLevels: () => U.run.directory(), kind: 'Tunnel runner', starter: true, title: 'Run', author: 'Unblocked Games', about: 'You are a small alien a long way from home. Run through square and round tunnels, jump over the void, and don\'t trust the cracked tiles.', mode: 'dash' });
})();
