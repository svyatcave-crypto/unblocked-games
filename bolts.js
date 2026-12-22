// Bolts: you are locked in a metal room. Unscrew every bolt to get out, as fast as you can.
(function () {
  const U = window.UG, h = U.h, S = U.store, W = 800, H = 448, FLOOR = 392;
  const NAME_KEY = 'unblocked-games-bolts-name', BEST_KEY = 'unblocked-games-bolts-best';

  // What each kind of bolt needs, and how long it takes to undo (seconds).
  const KINDS = {
    wing: { tool: null, time: .45 },
    cross: { tool: 'driver', time: .6 },
    hex: { tool: 'wrench', time: .7 },
    star: { tool: 'star', time: .75 },
  };
  const TOOLS = {
    driver: { name: 'screwdriver', say: 'A screwdriver! Now you can undo the screws with a cross.' },
    wrench: { name: 'wrench', say: 'A wrench! Now you can undo the six-sided bolts.' },
    oil: { name: 'oil can', say: 'An oil can! Rusty bolts will turn now.' },
    star: { name: 'star key', say: 'A star key! Now you can undo the star bolts.' },
  };
  const NEED = { driver: 'This needs a screwdriver.', wrench: 'This needs a wrench.', star: 'This needs a special star key.', oil: 'It\'s rusted stuck. Find some oil.' };

  // The room. Every player gets the same one, so the leaderboard is fair.
  // A panel is [x, y, w, h, look, bolts, what is behind it, the panel it sits behind].
  // A bolt is [x, y, kind, rusty].
  function room() {
    const at = (x, y, w, hh, i = 14) => [[x + i, y + i], [x + w - i, y + i], [x + i, y + hh - i], [x + w - i, y + hh - i]];
    const four = (x, y, w, hh, kind, rust) => at(x, y, w, hh).map(([a, b]) => [a, b, kind, rust]);
    const walls = [
      { name: 'Door', color: '#5d6b88', panels: [
        { id: 'door', x: 300, y: 92, w: 200, h: 300, look: 'door', behind: 'exit', bolts: [[318, 112, 'hex'], [400, 112, 'hex', 1], [482, 112, 'hex'], [318, 242, 'cross'], [482, 242, 'cross'], [318, 372, 'star'], [400, 372, 'cross', 1], [482, 372, 'star']] },
        { id: 'small', x: 78, y: 176, w: 124, h: 100, look: 'plate', behind: 'driver', bolts: four(78, 176, 124, 100, 'wing') },
        { id: 'fuse', x: 588, y: 118, w: 140, h: 110, look: 'box', behind: null, bolts: four(588, 118, 140, 110, 'cross') },
        { id: 'fuse2', x: 618, y: 146, w: 80, h: 54, look: 'plate', parent: 'fuse', behind: null, bolts: [[632, 173, 'wing'], [684, 173, 'wing']] },
      ] },
      { name: 'Pipes', color: '#566781', panels: [
        { id: 'vent', x: 110, y: 84, w: 190, h: 124, look: 'vent', behind: 'wrench', bolts: four(110, 84, 190, 124, 'cross') },
        { id: 'cab', x: 430, y: 84, w: 210, h: 150, look: 'box', behind: 'oil', bolts: four(430, 84, 210, 150, 'hex') },
        ...[150, 290, 430, 570].map((x, i) => ({ id: 'clamp' + i, x, y: 286, w: 64, h: 56, look: 'clamp', behind: null, bolts: [[x + 14, 314, 'star'], [x + 50, 314, i % 2 ? 'hex' : 'star', i === 3 ? 1 : 0]] })),
      ] },
      { name: 'Back', color: '#62708c', panels: [
        { id: 'big', x: 190, y: 66, w: 400, h: 270, look: 'plate', behind: null, bolts: [[206, 82, 'hex'], [390, 82, 'hex', 1], [574, 82, 'hex'], [206, 320, 'hex'], [390, 320, 'hex', 1], [574, 320, 'hex']] },
        { id: 'safe', x: 320, y: 136, w: 140, h: 130, look: 'safe', parent: 'big', behind: 'star', bolts: four(320, 136, 140, 130, 'cross', 1) },
        { id: 'poster', x: 628, y: 96, w: 120, h: 160, look: 'poster', behind: null, bolts: [[642, 110, 'wing'], [734, 110, 'wing']] },
        { id: 'hide', x: 650, y: 150, w: 76, h: 60, look: 'plate', parent: 'poster', behind: null, bolts: [[664, 180, 'star'], [712, 180, 'star']] },
        { id: 'low', x: 60, y: 300, w: 100, h: 64, look: 'plate', behind: null, bolts: four(60, 300, 100, 64, 'wing', 0) },
      ] },
      { name: 'Window', color: '#58658a', panels: [
        { id: 'window', x: 250, y: 96, w: 300, h: 200, look: 'window', behind: null, bolts: [] },
        ...['hex', 'cross', 'star'].map((kind, i) => ({ id: 'plank' + i, x: 232, y: 112 + i * 62, w: 336, h: 44, look: 'plank', behind: null, bolts: [[250, 134 + i * 62, kind], [550, 134 + i * 62, kind, i === 1 ? 1 : 0]] })),
        { id: 'hatch', x: 610, y: 306, w: 120, h: 66, look: 'vent', behind: null, bolts: four(610, 306, 120, 66, 'hex', 1) },
        { id: 'switch', x: 92, y: 150, w: 80, h: 110, look: 'box', behind: null, bolts: [[106, 164, 'cross'], [158, 164, 'cross'], [106, 246, 'wing'], [158, 246, 'wing']] },
      ] },
    ];
    for (const wall of walls) for (const p of wall.panels) {
      p.bolts = p.bolts.map(([x, y, kind, rust]) => ({ x, y, kind, rust: !!rust, turn: 0, out: false }));
      p.off = false; p.drop = null;
    }
    return walls;
  }
  const allBolts = walls => walls.flatMap(w => w.panels.flatMap(p => p.bolts));

  /* ---------- drawing ---------- */

  function rr(c, x, y, w, hh, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, hh, r) : c.rect(x, y, w, hh); }
  function drawWall(c, wall) {
    const g = c.createLinearGradient(0, 0, 0, FLOOR);
    g.addColorStop(0, shade(wall.color, -18)); g.addColorStop(1, wall.color);
    c.fillStyle = g; c.fillRect(0, 0, W, FLOOR);
    c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 2;
    for (let x = 0; x <= W; x += 160) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, FLOOR); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.16)';
    for (let x = 8; x < W; x += 160) for (let y = 14; y < FLOOR; y += 46) { c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill(); }
    const f = c.createLinearGradient(0, FLOOR, 0, H); f.addColorStop(0, '#2a2f45'); f.addColorStop(1, '#171a2b');
    c.fillStyle = f; c.fillRect(0, FLOOR, W, H - FLOOR);
    c.fillStyle = 'rgba(255,255,255,.06)'; for (let x = -40; x < W; x += 70) { c.beginPath(); c.moveTo(x, H); c.lineTo(x + 40, FLOOR); c.lineTo(x + 44, FLOOR); c.lineTo(x + 4, H); c.fill(); }
    if (wall.name === 'Pipes') {
      c.fillStyle = '#8b98ad'; c.fillRect(0, 296, W, 36); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(0, 300, W, 6); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, 324, W, 8);
      c.fillStyle = '#8b98ad'; c.fillRect(700, 0, 30, 296); c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(704, 0, 6, 296);
    }
    if (wall.name === 'Door') { c.fillStyle = '#1b6b3a'; rr(c, 360, 40, 80, 32, 6); c.fill(); c.fillStyle = '#8dffb0'; c.font = 'bold 20px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText('EXIT', 400, 63); }
  }
  function shade(hex, n) {
    const v = parseInt(hex.slice(1), 16), f = x => Math.max(0, Math.min(255, x + n));
    return 'rgb(' + f(v >> 16) + ',' + f(v >> 8 & 255) + ',' + f(v & 255) + ')';
  }
  function drawHole(c, p, won) {
    if (p.look === 'window' || p.look === 'plank' || p.look === 'clamp') return;
    if (p.behind === 'exit') {
      const g = c.createLinearGradient(0, p.y, 0, p.y + p.h); g.addColorStop(0, '#fff6c8'); g.addColorStop(1, '#ffd23f');
      c.fillStyle = won ? g : '#111322'; c.fillRect(p.x, p.y, p.w, p.h); return;
    }
    c.fillStyle = '#16182a'; c.fillRect(p.x + 4, p.y + 4, p.w - 8, p.h - 8);
    c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(p.x + 4, p.y + 4, p.w - 8, 10);
  }
  function drawPanel(c, p) {
    const { x, y, w, h: hh, look } = p;
    if (look === 'window') {
      c.fillStyle = '#0b0d26'; c.fillRect(x, y, w, hh);
      c.fillStyle = '#fff'; [[30, 30], [90, 60], [160, 25], [230, 80], [270, 40], [60, 140], [200, 160], [120, 110]].forEach(([a, b]) => c.fillRect(x + a, y + b, 2, 2));
      c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(x + 240, y + 150, 22, 0, 7); c.fill();
      c.strokeStyle = '#3a4258'; c.lineWidth = 10; c.strokeRect(x, y, w, hh); return;
    }
    if (look === 'plank') { c.fillStyle = '#9a6a3c'; rr(c, x, y, w, hh, 4); c.fill(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 20, y + 15); c.lineTo(x + w - 30, y + 15); c.moveTo(x + 50, y + 30); c.lineTo(x + w - 60, y + 30); c.stroke(); return; }
    if (look === 'poster') {
      c.fillStyle = '#f4ead2'; c.fillRect(x, y, w, hh); c.fillStyle = '#e8433f'; c.font = 'bold 22px Lilita One, sans-serif'; c.textAlign = 'center'; c.fillText('KEEP', x + w / 2, y + 58); c.fillText('CALM', x + w / 2, y + 84);
      c.fillStyle = '#1f49d8'; c.font = 'bold 14px Nunito, sans-serif'; c.fillText('and unscrew', x + w / 2, y + 112); c.fillText('everything', x + w / 2, y + 130); return;
    }
    const base = look === 'door' ? '#8e9bb4' : look === 'safe' ? '#3e4a63' : look === 'clamp' ? '#b3bccc' : look === 'box' ? '#a3acbd' : '#bcc5d4';
    c.fillStyle = 'rgba(0,0,0,.3)'; rr(c, x + 4, y + 6, w, hh, 8); c.fill();
    const g = c.createLinearGradient(x, y, x + w, y + hh); g.addColorStop(0, shade(base.length === 7 ? base : '#bcc5d4', 22)); g.addColorStop(1, base);
    c.fillStyle = g; rr(c, x, y, w, hh, 8); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; rr(c, x + 1, y + 1, w - 2, hh - 2, 7); c.stroke();
    if (look === 'vent') { c.fillStyle = 'rgba(20,24,40,.6)'; for (let yy = y + 30; yy < y + hh - 24; yy += 14) rr(c, x + 34, yy, w - 68, 7, 3), c.fill(); }
    if (look === 'door') {
      c.fillStyle = 'rgba(0,0,0,.18)'; rr(c, x + 30, y + 40, w - 60, 100, 6); c.fill(); rr(c, x + 30, y + 160, w - 60, 100, 6); c.fill();
      c.fillStyle = '#ffd23f'; rr(c, x + w - 46, y + 146, 26, 12, 6); c.fill();
    }
    if (look === 'safe') { c.strokeStyle = '#8b98ad'; c.lineWidth = 5; c.beginPath(); c.arc(x + w / 2, y + hh / 2, 24, 0, 7); c.stroke(); c.beginPath(); c.moveTo(x + w / 2, y + hh / 2); c.lineTo(x + w / 2 + 16, y + hh / 2 - 10); c.stroke(); }
    if (look === 'box') { c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(x + 26, y + hh / 2 - 2, w - 52, 4); c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(x + w / 2, y + 26); c.lineTo(x + w / 2 + 14, y + 50); c.lineTo(x + w / 2 - 14, y + 50); c.fill(); c.fillStyle = '#222'; c.fillRect(x + w / 2 - 1.5, y + 32, 3, 10); c.fillRect(x + w / 2 - 1.5, y + 44, 3, 3); }
  }
  function drawBolt(c, b, size = 1) {
    const r = 11 * size, a = b.turn * Math.PI * 6, lift = 1 + b.turn * .25;
    c.save(); c.translate(b.x, b.y); c.scale(lift, lift);
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(1.5, 2.5, r + 1, 0, 7); c.fill();
    c.rotate(a);
    const metal = b.rust ? '#b5764a' : '#dfe4ec', edge = b.rust ? '#7a4320' : '#6f7a8f';
    c.fillStyle = metal; c.strokeStyle = edge; c.lineWidth = 2;
    if (b.kind === 'hex') { c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i * Math.PI / 3) * (r + 1), Math.sin(i * Math.PI / 3) * (r + 1)); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.arc(0, 0, r * .45, 0, 7); c.stroke(); }
    else if (b.kind === 'wing') { c.beginPath(); c.ellipse(-r * .9, 0, r * .7, r * .45, 0, 0, 7); c.ellipse(r * .9, 0, r * .7, r * .45, 0, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.arc(0, 0, r * .6, 0, 7); c.fill(); c.stroke(); }
    else {
      c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.stroke(); c.strokeStyle = edge; c.lineWidth = 3;
      if (b.kind === 'cross') { c.beginPath(); c.moveTo(-r * .55, 0); c.lineTo(r * .55, 0); c.moveTo(0, -r * .55); c.lineTo(0, r * .55); c.stroke(); }
      else { c.fillStyle = edge; c.beginPath(); for (let i = 0; i < 12; i++) { const k = i % 2 ? r * .25 : r * .6; c.lineTo(Math.cos(i * Math.PI / 6) * k, Math.sin(i * Math.PI / 6) * k); } c.fill(); }
    }
    if (b.rust) { c.fillStyle = 'rgba(122,52,18,.7)'; [[-4, -3, 3], [5, 2, 2.4], [-1, 6, 2]].forEach(([x, y, s]) => { c.beginPath(); c.arc(x, y, s, 0, 7); c.fill(); }); }
    c.restore();
    if (b.turn > 0 && b.turn < 1) { c.strokeStyle = '#ffd23f'; c.lineWidth = 4; c.beginPath(); c.arc(b.x, b.y, r + 9, -Math.PI / 2, -Math.PI / 2 + b.turn * Math.PI * 2); c.stroke(); }
  }
  function drawTool(c, name, x, y, s = 1) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineCap = 'round';
    if (name === 'hand') { c.fillStyle = '#ffc999'; rr(c, -10, -6, 20, 18, 6); c.fill(); for (let i = 0; i < 4; i++) { rr(c, -10 + i * 5.3, -16, 4.4, 14, 2); c.fill(); } rr(c, 8, -4, 8, 5, 2.5); c.fill(); }
    if (name === 'driver') { c.strokeStyle = '#cfd6e2'; c.lineWidth = 3; c.beginPath(); c.moveTo(-14, 14); c.lineTo(6, -6); c.stroke(); c.strokeStyle = '#e8433f'; c.lineWidth = 8; c.beginPath(); c.moveTo(4, -4); c.lineTo(14, -14); c.stroke(); }
    if (name === 'wrench') { c.strokeStyle = '#cfd6e2'; c.lineWidth = 6; c.beginPath(); c.moveTo(-12, 12); c.lineTo(8, -8); c.stroke(); c.lineWidth = 5; c.beginPath(); c.arc(10, -10, 7, Math.PI * .1, Math.PI * 1.4); c.stroke(); }
    if (name === 'oil') { c.fillStyle = '#e8433f'; rr(c, -12, -4, 18, 18, 4); c.fill(); c.strokeStyle = '#cfd6e2'; c.lineWidth = 3; c.beginPath(); c.moveTo(4, -2); c.lineTo(16, -14); c.stroke(); c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(18, -10, 3, 0, 7); c.fill(); }
    if (name === 'star') { c.strokeStyle = '#ffd23f'; c.lineWidth = 4; c.beginPath(); c.moveTo(-10, 12); c.lineTo(-10, -10); c.lineTo(10, -10); c.stroke(); c.fillStyle = '#ffd23f'; c.beginPath(); for (let i = 0; i < 10; i++) { const k = i % 2 ? 3 : 7; c.lineTo(-10 + Math.cos(i * Math.PI / 5) * k, 14 + Math.sin(i * Math.PI / 5) * k); } c.fill(); }
    c.restore();
  }

  function cover(c, w, hh) {
    const walls = room(); c.save(); c.scale(w / W, hh / H);
    drawWall(c, walls[0]);
    for (const p of walls[0].panels) if (!p.parent) { drawPanel(c, p); p.bolts.forEach(b => drawBolt(c, b)); }
    c.fillStyle = 'rgba(29,27,58,.55)'; c.fillRect(0, 300, W, 110);
    c.fillStyle = '#ffd23f'; c.font = '86px Lilita One, sans-serif'; c.textAlign = 'center'; c.fillText('BOLTS', W / 2, 386);
    c.restore();
  }

  const clock = ms => { const s = Math.max(0, ms) / 1000, m = Math.floor(s / 60); return m + ':' + String(Math.floor(s % 60)).padStart(2, '0') + '.' + Math.floor(s * 10 % 10); };

  /* ---------- playing ---------- */

  function mount(host) {
    const canvas = h('canvas', { class: 'screen', width: W, height: H, tabindex: 0, 'aria-label': 'Game: Bolts' }), c = canvas.getContext('2d');
    const over = h('div', { class: 'over' }), say = h('p', { class: 'say bolts-say', role: 'status', hidden: true });
    const mute = h('button', { type: 'button', class: 'btn small', onclick: () => { mute.textContent = U.sound.toggle() ? 'Sound on' : 'Sound off'; } }, U.sound.muted() ? 'Sound on' : 'Sound off');
    const again = h('button', { type: 'button', class: 'btn small', onclick: () => { if (going) { going = false; menu(); } } }, 'Start over');
    const wrap = h('div', { class: 'player' }, h('div', { class: 'stage' }, canvas, say, over),
      h('div', { class: 'player-bar' }, h('span', { class: 'keys' }, 'Press and hold a bolt to unscrew it. Arrows to turn around.'), again, mute));
    host.append(wrap);

    const tone = U.sound.tone, noise = {
      tick: () => tone(1900, 1300, .02, 'square', .025), pop: () => tone(500, 900, .08, 'triangle', .09), clink: () => tone(2600, 1900, .05, 'triangle', .05),
      crash: () => { tone(160, 50, .35, 'sawtooth', .07); tone(90, 40, .3, 'square', .04, .05); }, no: () => tone(170, 120, .14, 'square', .06),
      tool: () => [660, 880, 1320].forEach((n, i) => tone(n, n, .1, 'square', .05, i * .07)), turn: () => tone(300, 200, .06, 'triangle', .04),
      win: () => [523, 659, 784, 1047, 1319].forEach((n, i) => tone(n, n, .2, 'square', .05, i * .1)),
    };
    let walls, side, have, going = false, won = false, dead = false, raf = 0, last = 0, started = 0, ended = 0, runId = null, start = null, held = null, tickAt = 0, sayTimer = 0, shake = 0, glow = 0;
    const loose = [];   // bolts and panels falling to the floor
    let best = +localStorage.getItem(BEST_KEY) || 0;
    function talk(text) { clearTimeout(sayTimer); say.textContent = text; say.hidden = false; sayTimer = setTimeout(() => { say.hidden = true; }, 2600); }
    function card(...kids) { over.replaceChildren(h('div', { class: 'over-in' }, ...kids)); over.hidden = false; const b = over.querySelector('button, input'); if (b) b.focus({ preventScroll: true }); }
    const btn = (text, fn, main) => h('button', { type: 'button', class: 'btn' + (main ? ' main' : ''), onclick: fn }, text);

    function reset() { walls = room(); side = 0; have = new Set(); loose.length = 0; won = false; held = null; glow = 0; }
    function menu() {
      reset();
      card(h('h2', { class: 'run-title' }, 'Bolts'), h('p', null, 'You are locked in a room full of bolts. Unscrew every single one to escape.'),
        h('p', null, best ? 'Your best time: ' + clock(best) : 'The clock starts when you press Start.'),
        h('div', { class: 'row' }, btn('Start', begin, true), btn('Leaderboard', () => board())));
    }
    function begin() {
      reset(); U.sound.wake(); going = true; over.hidden = true; started = performance.now(); runId = null;
      start = S.db ? S.db.rpc('start_bolts').then(r => { if (!r.error) runId = r.data; }, () => { }) : null;
      talk('Press and hold a bolt to unscrew it.'); canvas.focus({ preventScroll: true });
    }
    const panelsOn = wall => wall.panels.filter(p => !p.off && (!p.parent || wall.panels.find(q => q.id === p.parent).off));
    const left = () => allBolts(walls).filter(b => !b.out).length;
    function turn(d) { if (!going || won) return; side = (side + d + 4) % 4; held = null; noise.turn(); }

    function boltAt(x, y) {
      for (const p of panelsOn(walls[side]).reverse()) for (const b of p.bolts) if (!b.out && Math.hypot(b.x - x, b.y - y) < 22) return { b, p };
      return null;
    }
    function blocked(b) { const need = KINDS[b.kind].tool; if (need && !have.has(need)) return NEED[need]; if (b.rust && !have.has('oil')) return NEED.oil; return null; }
    function done(b, p) {
      b.out = true; b.turn = 1; noise.pop();
      loose.push({ type: 'bolt', b: { ...b }, side, vx: (Math.random() - .5) * 3, vy: -3, spin: (Math.random() - .5) * .4, a: 0, rest: false });
      if (p.bolts.every(q => q.out) && p.behind !== 'exit') {
        p.off = true; noise.crash(); shake = 8;
        loose.push({ type: 'panel', p, side, y: 0, vy: 0, a: 0, vr: (Math.random() - .5) * .03 });
        if (TOOLS[p.behind]) { have.add(p.behind); setTimeout(() => { noise.tool(); talk(TOOLS[p.behind].say); }, 250); }
        else if (p.look === 'plank' && walls[3].panels.every(q => q.look !== 'plank' || q.off)) talk('It\'s too high to climb out. Keep going!');
      }
      const n = left();
      if (!n) return escape();
      if (p.behind === 'exit' && p.bolts.every(q => q.out)) talk('The door won\'t budge. ' + n + (n === 1 ? ' bolt is' : ' bolts are') + ' still in this room!');
    }
    async function escape() {
      won = true; ended = performance.now(); held = null; side = 0;
      const door = walls[0].panels[0]; door.off = true; loose.push({ type: 'panel', p: door, side: 0, y: 0, vy: -2, a: 0, vr: .02 });
      noise.win(); shake = 12; if (U.won) U.won();
      const stopped = start && start.then(() => runId && S.db.rpc('stop_bolts', { run_id: runId })).catch(() => { });
      const mine = ended - started;
      if (!best || mine < best) { best = mine; try { localStorage.setItem(BEST_KEY, String(Math.round(mine))); } catch { } }
      await new Promise(r => setTimeout(r, 1400));
      if (dead) return;
      if (stopped) await stopped;
      const name = h('input', { type: 'text', maxlength: 16, placeholder: 'Your name', value: localStorage.getItem(NAME_KEY) || '', 'aria-label': 'Your name' });
      const send = h('button', { type: 'button', class: 'btn main' }, 'Save my time');
      const msg = h('p', { role: 'status' });
      send.onclick = async () => {
        const nm = name.value.trim(); if (!nm) return name.focus();
        send.disabled = true; msg.textContent = 'Saving…';
        try { localStorage.setItem(NAME_KEY, nm); } catch { }
        const r = await S.db.rpc('finish_bolts', { run_id: runId, name: nm });
        if (dead) return;
        if (r.error) { send.disabled = false; msg.textContent = r.error.message; return; }
        runId = null; board(nm, r.data);
      };
      name.onkeydown = e => { if (e.key === 'Enter') send.click(); };
      going = false;
      card(h('h2', null, 'You got out!'), h('p', { class: 'big-time' }, clock(mine)),
        runId ? h('div', { class: 'row' }, name, send) : h('p', null, 'The leaderboard needs the internet, so this time can\'t go on it.'), msg,
        h('div', { class: 'row' }, btn('Play again', begin), btn('Leaderboard', () => board())));
    }

    async function board(me, myMs) {
      card(h('h2', null, 'Fastest escapes'), h('p', null, 'Loading…'));
      let rows = [];
      try { const r = await S.db.rpc('bolts_board'); if (r.error) throw r.error; rows = r.data || []; }
      catch { if (!dead) card(h('h2', null, 'Fastest escapes'), h('p', null, 'The leaderboard didn\'t load. Check your internet.'), h('div', { class: 'row' }, btn('Back', menu, true))); return; }
      if (dead) return;
      const list = rows.length ? h('ol', { class: 'scores' }, rows.map((r, i) => h('li', { class: me && r.name.toLowerCase() === me.toLowerCase() ? 'me' : '' }, h('b', null, (i + 1) + '.'), h('span', null, r.name), h('span', null, clock(r.ms)))))
        : h('p', null, 'Nobody has escaped yet. You could be first!');
      card(h('h2', null, 'Fastest escapes'), myMs ? h('p', null, 'Your time: ' + clock(myMs)) : null, list,
        h('div', { class: 'row' }, btn('Play', begin, true), btn('Back', menu), S.staff() && btn('Remove a time', removeTimes)));
    }
    async function removeTimes() {
      const r = await S.db.from('bolts_times').select('id,name,ms').eq('game', 'bolts').order('ms').limit(40);
      if (dead) return;
      if (r.error) return U.toast(r.error.message);
      card(h('h2', null, 'Remove a time'), h('p', null, 'For rude names or cheaters.'),
        h('ul', { class: 'scores' }, r.data.map(t => h('li', null, h('span', null, t.name), h('span', null, clock(t.ms)), h('button', { type: 'button', class: 'btn small', onclick: async () => {
          if (!await U.ask('Remove this time?', '"' + t.name + '" ' + clock(t.ms) + ' will be gone for good.', 'Remove it')) return;
          const d = await S.db.from('bolts_times').delete().eq('id', t.id).select('id');
          if (d.error || !d.data.length) return U.toast('That didn\'t work. Sign in again and retry.');
          U.toast('Time removed.'); removeTimes();
        } }, 'Remove')))), h('div', { class: 'row' }, btn('Done', () => board(), true)));
    }

    /* pointer and keys */
    const spot = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
    function down(e) {
      if (!going || won) return;
      const [x, y] = spot(e);
      if (y > 150 && y < 300 && (x < 46 || x > W - 46)) return turn(x < 46 ? -1 : 1);
      const hit = boltAt(x, y); if (!hit) return;
      const why = blocked(hit.b); if (why) { noise.no(); shake = 3; return talk(why); }
      held = hit; try { canvas.setPointerCapture(e.pointerId); } catch { } e.preventDefault();
    }
    function move(e) { if (!held) return; const [x, y] = spot(e); if (Math.hypot(held.b.x - x, held.b.y - y) > 34) held = null; }
    const up = () => { held = null; };
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    function key(e) {
      if (e.ctrlKey || e.metaKey || e.repeat) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') { turn(-1); e.preventDefault(); }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') { turn(1); e.preventDefault(); }
    }
    canvas.addEventListener('keydown', key);

    /* each frame */
    function frame(now) {
      if (dead) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
      if (held && going && !won) {
        const k = KINDS[held.b.kind], need = k.time + (held.b.rust ? .45 : 0);
        held.b.turn = Math.min(1, held.b.turn + dt / need);
        if (now > tickAt) { noise.tick(); tickAt = now + 70; }
        if (held.b.turn >= 1) { const hb = held; held = null; done(hb.b, hb.p); }
      }
      for (const l of loose) {
        if (l.type === 'bolt' && !l.rest) {
          l.vy += .5; l.b.x += l.vx; l.b.y += l.vy; l.a += l.spin;
          if (l.b.y > FLOOR + 22 + (l.b.x % 20)) { l.b.y = FLOOR + 22 + (l.b.x % 20); if (l.vy > 2) { l.vy *= -.35; l.vx *= .6; if (l.side === side) noise.clink(); } else l.rest = true; }
        }
        if (l.type === 'panel') { l.vy += .6; l.y += l.vy; l.a += l.vr; }
      }
      for (let i = loose.length - 1; i >= 0; i--) if (loose[i].type === 'panel' && loose[i].y > H + 300) loose.splice(i, 1);
      shake *= .85; if (won) glow = Math.min(1, glow + dt);
      draw(now);
    }
    function draw(now) {
      c.save();
      if (shake > .5) c.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
      const wall = walls[side];
      drawWall(c, wall);
      for (const p of wall.panels) if (p.off) drawHole(c, p, won);
      for (const p of panelsOn(wall)) { drawPanel(c, p); }
      for (const p of panelsOn(wall)) for (const b of p.bolts) if (!b.out) drawBolt(c, b);
      for (const l of loose) if (l.side === side) {
        if (l.type === 'panel') { const p = l.p; c.save(); c.translate(p.x + p.w / 2, p.y + p.h / 2 + l.y); c.rotate(l.a); c.translate(-p.x - p.w / 2, -p.y - p.h / 2); drawPanel(c, p); c.restore(); }
        else { c.save(); c.translate(l.b.x, l.b.y); c.rotate(l.a); c.translate(-l.b.x, -l.b.y); drawBolt(c, { ...l.b, turn: 0 }, .8); c.restore(); }
      }
      if (won && side === 0) { c.fillStyle = 'rgba(255,240,180,' + (glow * .5) + ')'; c.fillRect(0, 0, W, H); }
      c.restore();
      // arrows to turn
      if (going && !won) for (const d of [-1, 1]) {
        const x = d < 0 ? 24 : W - 24; c.fillStyle = 'rgba(29,27,58,.55)'; rr(c, x - 20, 180, 40, 90, 12); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x + d * 9, 225); c.lineTo(x - d * 7, 210); c.lineTo(x - d * 7, 240); c.fill();
      }
      // top bar: time, wall, bolts left
      c.fillStyle = 'rgba(29,27,58,.7)'; rr(c, 10, 10, 140, 38, 10); c.fill(); rr(c, W - 170, 10, 160, 38, 10); c.fill(); rr(c, W / 2 - 90, 10, 180, 38, 10); c.fill();
      c.fillStyle = '#fff'; c.font = 'bold 20px Nunito, sans-serif'; c.textAlign = 'left';
      c.fillText('⏱ ' + clock(going ? now - started : won ? ended - started : 0), 22, 36);
      c.textAlign = 'right'; { const n = left(); c.fillText(n + (n === 1 ? ' bolt left' : ' bolts left'), W - 22, 36); }
      c.textAlign = 'center'; c.font = 'bold 15px Nunito, sans-serif'; c.fillText(wall.name + ' wall', W / 2, 30);
      walls.forEach((w, i) => { const n = allBolts([w]).filter(b => !b.out).length; c.fillStyle = i === side ? '#ffd23f' : n ? '#8b98ad' : '#7be05a'; c.beginPath(); c.arc(W / 2 - 27 + i * 18, 40, 4, 0, 7); c.fill(); });
      // tool belt
      const belt = ['hand', 'driver', 'wrench', 'oil', 'star'];
      c.fillStyle = 'rgba(29,27,58,.7)'; rr(c, W / 2 - 150, H - 50, 300, 42, 12); c.fill();
      belt.forEach((t, i) => {
        const x = W / 2 - 120 + i * 60, got = t === 'hand' || have.has(t);
        c.fillStyle = got ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.3)'; rr(c, x - 22, H - 46, 44, 34, 8); c.fill();
        if (got) drawTool(c, t, x, H - 29, .9); else { c.fillStyle = 'rgba(255,255,255,.3)'; c.font = 'bold 18px Nunito, sans-serif'; c.fillText('?', x, H - 22); }
      });
    }

    U.bolts.peek = () => ({ left: left(), have: [...have], side, won, out: allBolts(walls).filter(b => b.out).length });
    reset(); menu(); raf = requestAnimationFrame(frame);
    return () => { dead = true; cancelAnimationFrame(raf); clearTimeout(sayTimer); wrap.remove(); };
  }

  U.bolts = { mount, cover, room, KINDS, TOOLS };
  U.STARTERS.splice(1, 0, { id: 'bolts', custom: true, mountGame: mount, cover, kind: 'Escape room', starter: true, title: 'Bolts', author: 'Unblocked Games', about: 'You are locked in a room full of bolts. Find the tools, unscrew every single one and escape. Can you get on the leaderboard?', mode: 'maze' });
})();
