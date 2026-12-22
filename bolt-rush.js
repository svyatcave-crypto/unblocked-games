// Bolt Rush: you are a tiny worker in a giant room. Bolts on the floor, the ceiling and every wall.
// Each bolt pays $1. Spend it on better tools and drones, unscrew every last one, then run for the door.
(function () {
  const U = window.UG, h = U.h, S = U.store, W = 800, H = 448;
  const RW = 1800, CEIL = 36, FLOOR = 408, LEFT = 30, RIGHT = RW - 30;
  const NAME_KEY = 'unblocked-games-bolts-name', BEST_KEY = 'unblocked-games-rush-best', GAME = 'rush';
  const DOOR = { x: 1690, y: 300, w: 64, h: 108 };
  // Shelves and crates you can stand on. You can jump up through them from below.
  const LEDGES = [
    { x: 190, y: 342, w: 76, crate: 1 }, { x: 320, y: 272, w: 120 }, { x: 500, y: 202, w: 120 }, { x: 660, y: 134, w: 110 },
    { x: 760, y: 348, w: 84, crate: 1 }, { x: 900, y: 280, w: 140 }, { x: 1090, y: 210, w: 120 }, { x: 1270, y: 140, w: 110 },
    { x: 1430, y: 336, w: 84, crate: 1 }, { x: 1540, y: 262, w: 110 }, { x: 1400, y: 196, w: 90 },
  ];
  const BASE_TIME = .9;   // seconds for one bolt with the basic screwdriver

  // The shop. Each upgrade has levels: what you get, and what the next one costs.
  const SHOP = {
    range: { name: 'Longer reach', about: 'Reach bolts farther away.', vals: [70, 100, 140, 190, 250, 330], cost: [5, 12, 25, 45, 70] },
    many: { name: 'More at once', about: 'Undo more bolts at the same time.', vals: [1, 2, 3, 5, 8], cost: [6, 15, 30, 55] },
    power: { name: 'Power tool', about: 'Undo bolts faster.', vals: [1, 2.5, 5], names: ['Basic screwdriver', 'Electric screwdriver', 'Super drill'], cost: [20, 60] },
    drone: { name: 'Drone', about: 'Flies around and undoes bolts for you.', vals: [0, 1, 2, 3], cost: [35, 70, 120] },
  };

  function random(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // Every player gets the same room, so the leaderboard is fair.
  function room() {
    const bolts = [], rnd = random(4242), add = (x, y, surf) => bolts.push({ x, y, surf, turn: 0, out: false, by: null });
    for (let x = 60; x < RIGHT - 20; x += 30) if (x < DOOR.x - 10 || x > DOOR.x + DOOR.w + 10) add(x, FLOOR - 3, 'floor');
    for (let x = 64; x < RIGHT - 20; x += 36) add(x, CEIL + 3, 'ceil');
    for (let y = 70; y < FLOOR - 10; y += 32) { add(LEFT + 3, y, 'left'); add(RIGHT - 3, y, 'right'); }
    for (const l of LEDGES) for (let x = l.x + 18; x < l.x + l.w - 10; x += 34) add(x, l.y - 3, 'floor');
    let tries = 0;
    while (bolts.filter(b => b.surf === 'back').length < 90 && tries++ < 5000) {
      const x = 60 + rnd() * (RW - 120), y = 66 + rnd() * (FLOOR - 100);
      if (x > DOOR.x - 30 && x < DOOR.x + DOOR.w + 30 && y > DOOR.y - 30) continue;
      if (LEDGES.some(l => x > l.x - 14 && x < l.x + l.w + 14 && y > l.y - 16 && y < (l.crate ? FLOOR : l.y + 16))) continue;
      if (bolts.some(b => Math.hypot(b.x - x, b.y - y) < 34)) continue;
      add(Math.round(x), Math.round(y), 'back');
    }
    return bolts;
  }

  /* ---------- drawing ---------- */

  function rr(c, x, y, w, hh, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, hh, r) : c.rect(x, y, w, hh); }
  function drawRoom(c, cam, open) {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#46506e'); g.addColorStop(1, '#5c6888');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.save(); c.translate(-cam, 0);
    c.strokeStyle = 'rgba(0,0,0,.16)'; c.lineWidth = 2;
    const from = Math.floor(cam / 150) * 150;
    for (let x = from; x < cam + W + 150; x += 150) { c.beginPath(); c.moveTo(x, CEIL); c.lineTo(x, FLOOR); c.stroke(); }
    c.beginPath(); c.moveTo(cam, 222); c.lineTo(cam + W, 222); c.stroke();
    // the door
    c.fillStyle = open ? '#ffe680' : '#2b3048'; rr(c, DOOR.x, DOOR.y, DOOR.w, DOOR.h, 6); c.fill();
    if (!open) { c.fillStyle = '#ffd23f'; rr(c, DOOR.x + 22, DOOR.y + 44, 20, 16, 3); c.fill(); c.strokeStyle = '#ffd23f'; c.lineWidth = 4; c.beginPath(); c.arc(DOOR.x + 32, DOOR.y + 44, 7, Math.PI, 0); c.stroke(); }
    c.fillStyle = open ? '#1b6b3a' : '#7a2630'; rr(c, DOOR.x + 2, DOOR.y - 30, 60, 22, 5); c.fill();
    c.fillStyle = '#fff'; c.font = 'bold 15px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText('EXIT', DOOR.x + 32, DOOR.y - 14);
    // ledges
    for (const l of LEDGES) {
      if (l.crate) { c.fillStyle = '#9a6a3c'; c.fillRect(l.x, l.y, l.w, FLOOR - l.y); c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 3; c.strokeRect(l.x + 2, l.y + 2, l.w - 4, FLOOR - l.y - 4); c.beginPath(); c.moveTo(l.x + 4, l.y + 4); c.lineTo(l.x + l.w - 4, FLOOR - 4); c.stroke(); }
      else { c.fillStyle = '#8b98ad'; c.fillRect(l.x, l.y, l.w, 10); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(l.x, l.y + 10, l.w, 4); c.fillStyle = '#6f7a8f'; c.fillRect(l.x + 8, l.y + 10, 6, 18); c.fillRect(l.x + l.w - 14, l.y + 10, 6, 18); }
    }
    c.restore();
    // floor, ceiling and side walls
    c.fillStyle = '#2a2f45'; c.fillRect(0, FLOOR, W, H - FLOOR); c.fillStyle = '#232740'; c.fillRect(0, 0, W, CEIL);
    c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(0, FLOOR, W, 3); c.fillRect(0, CEIL - 3, W, 3);
    c.fillStyle = '#323853'; if (cam < LEFT) c.fillRect(0, 0, LEFT - cam, H); if (cam + W > RIGHT) c.fillRect(RIGHT - cam, 0, W, H);
  }
  function drawBolt(c, b) {
    const r = 8, lift = 1 + b.turn * .3;
    c.save(); c.translate(b.x, b.y); c.scale(lift, lift);
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.arc(1, 1.5, r + 1, 0, 7); c.fill();
    c.rotate(b.turn * Math.PI * 6);
    c.fillStyle = '#dfe4ec'; c.strokeStyle = '#6f7a8f'; c.lineWidth = 2;
    c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i * Math.PI / 3) * r, Math.sin(i * Math.PI / 3) * r); c.closePath(); c.fill(); c.stroke();
    c.lineWidth = 2.5; c.beginPath(); c.moveTo(-4, 0); c.lineTo(4, 0); c.moveTo(0, -4); c.lineTo(0, 4); c.stroke();
    c.restore();
    if (b.turn > 0) { c.strokeStyle = '#ffd23f'; c.lineWidth = 3; c.beginPath(); c.arc(b.x, b.y, 13, -Math.PI / 2, -Math.PI / 2 + b.turn * Math.PI * 2); c.stroke(); }
  }
  function drawGuy(c, p, t) {
    const x = p.x, y = p.y, step = p.ground && Math.abs(p.vx) > 10 ? Math.sin(t / 60) * 4 : 0;
    c.save(); c.translate(x, y);
    c.fillStyle = '#1d1b3a'; c.fillRect(-6 - step / 2, -8, 5, 8); c.fillRect(1 + step / 2, -8, 5, 8);
    c.fillStyle = '#ff8a3c'; rr(c, -8, -22, 16, 15, 4); c.fill();
    c.fillStyle = '#ffd23f'; rr(c, -9, -32, 18, 12, 5); c.fill(); c.fillRect(-11, -26, 22, 3);
    c.fillStyle = '#ffc999'; c.fillRect(-6, -24, 12, 3);
    c.fillStyle = '#1d1b3a'; c.fillRect(p.face > 0 ? 1 : -4, -24, 3, 3);
    c.strokeStyle = '#cfd6e2'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(p.face * 7, -14); c.lineTo(p.face * 15, -18); c.stroke();
    c.restore();
  }
  function drawDrone(c, d, t) {
    c.save(); c.translate(d.x, d.y);
    c.fillStyle = '#4fd6e0'; rr(c, -9, -5, 18, 10, 4); c.fill(); c.fillStyle = '#1d1b3a'; c.fillRect(-3, -2, 6, 3);
    c.fillStyle = 'rgba(255,255,255,.7)'; const s = 6 + Math.sin(t / 30) * 3;
    c.fillRect(-13 - s / 2, -8, s, 2); c.fillRect(13 - s / 2, -8, s, 2);
    c.fillStyle = '#8b98ad'; c.fillRect(-13, -8, 2, 5); c.fillRect(11, -8, 2, 5);
    c.restore();
  }
  function cover(c, w, hh) {
    const bolts = room(); c.save(); c.scale(w / W, hh / H);
    drawRoom(c, 120, false); c.save(); c.translate(-120, 0); bolts.forEach(b => drawBolt(c, b)); drawGuy(c, { x: 380, y: FLOOR, face: 1, ground: true, vx: 0 }, 0); drawDrone(c, { x: 560, y: 160 }, 0); c.restore();
    c.fillStyle = 'rgba(29,27,58,.6)'; c.fillRect(0, 150, W, 120);
    c.fillStyle = '#ffd23f'; c.font = '84px Lilita One, sans-serif'; c.textAlign = 'center'; c.fillText('BOLT RUSH', W / 2, 240);
    c.restore();
  }

  const clock = ms => { const s = Math.max(0, ms) / 1000, m = Math.floor(s / 60); return m + ':' + String(Math.floor(s % 60)).padStart(2, '0') + '.' + Math.floor(s * 10 % 10); };

  /* ---------- playing ---------- */

  function mount(host) {
    const canvas = h('canvas', { class: 'screen', width: W, height: H, tabindex: 0, 'aria-label': 'Game: Bolt Rush' }), c = canvas.getContext('2d');
    const over = h('div', { class: 'over' }), say = h('p', { class: 'say rush-say', role: 'status', hidden: true }), pads = h('div', { class: 'pads' });
    const mute = h('button', { type: 'button', class: 'btn small', onclick: () => { mute.textContent = U.sound.toggle() ? 'Sound on' : 'Sound off'; } }, U.sound.muted() ? 'Sound on' : 'Sound off');
    const shopBtn = h('button', { type: 'button', class: 'btn small main', onclick: () => shop() }, 'Shop');
    const again = h('button', { type: 'button', class: 'btn small', onclick: () => { if (going) { going = false; menu(); } } }, 'Start over');
    const wrap = h('div', { class: 'player' }, h('div', { class: 'stage' }, canvas, say, over), pads,
      h('div', { class: 'player-bar' }, h('span', { class: 'keys' }, 'Arrows or A and D to walk, Up or Space to jump. Get close to bolts to undo them. B for the shop.'), shopBtn, again, mute));
    host.append(wrap);

    const tone = U.sound.tone, noise = {
      tick: () => tone(1900, 1300, .02, 'square', .02), pop: () => tone(500, 950, .07, 'triangle', .07), jump: () => tone(300, 560, .1, 'triangle', .07),
      buy: () => [660, 990].forEach((n, i) => tone(n, n, .1, 'square', .05, i * .07)), no: () => tone(170, 120, .14, 'square', .06),
      open: () => [392, 523, 659, 784].forEach((n, i) => tone(n, n, .14, 'square', .05, i * .08)),
      win: () => [523, 659, 784, 1047, 1319].forEach((n, i) => tone(n, n, .2, 'square', .05, i * .1)),
    };
    const inp = {}, held = new Set();
    let bolts, p, lv, money, drones, pops, cam = 0, going = false, won = false, open = false, inShop = false, dead = false;
    let raf = 0, last = 0, started = 0, ended = 0, runId = null, start = null, tickAt = 0, sayTimer = 0;
    let best = +localStorage.getItem(BEST_KEY) || 0;
    function talk(text) { clearTimeout(sayTimer); say.textContent = text; say.hidden = false; sayTimer = setTimeout(() => { say.hidden = true; }, 3000); }
    function card(...kids) { over.replaceChildren(h('div', { class: 'over-in' }, ...kids)); over.hidden = false; const b = over.querySelector('button, input'); if (b) b.focus({ preventScroll: true }); }
    const btn = (text, fn, main) => h('button', { type: 'button', class: 'btn' + (main ? ' main' : ''), onclick: fn }, text);
    const val = k => SHOP[k].vals[lv[k]];
    const left = () => bolts.filter(b => !b.out).length;

    function reset() {
      bolts = room(); p = { x: 90, y: FLOOR, vx: 0, vy: 0, ground: true, face: 1 };
      lv = { range: 0, many: 0, power: 0, drone: 0 }; money = 0; drones = []; pops = []; won = open = inShop = false; cam = 0;
    }
    function menu() {
      reset(); shopBtn.disabled = true;
      card(h('h2', { class: 'run-title' }, 'Bolt Rush'), h('p', null, 'You are tiny, and the room is full of bolts: floor, ceiling and every wall. Each bolt pays $1. Buy better tools and drones, undo every bolt, then run for the door.'),
        h('p', null, best ? 'Your best time: ' + clock(best) : 'The clock starts when you press Start. It keeps going in the shop!'),
        h('div', { class: 'row' }, btn('Start', begin, true), btn('Leaderboard', () => board())));
    }
    function begin() {
      reset(); U.sound.wake(); going = true; over.hidden = true; shopBtn.disabled = false; started = performance.now(); runId = null;
      start = S.db ? S.db.rpc('start_bolts', { which: GAME }).then(r => { if (!r.error) runId = r.data; }, () => { }) : null;
      talk('Walk up to a bolt and your screwdriver undoes it.'); canvas.focus({ preventScroll: true });
    }

    function shop() {
      if (!going || won) return;
      inShop = true; held.clear(); Object.keys(inp).forEach(k => { inp[k] = false; });
      const rows = Object.entries(SHOP).map(([k, s]) => {
        const n = lv[k], maxed = n >= s.cost.length, cost = s.cost[n];
        const now = k === 'power' ? s.names[n] : k === 'range' ? 'Reach ' + s.vals[n] : k === 'many' ? s.vals[n] + ' at once' : s.vals[n] + (s.vals[n] === 1 ? ' drone' : ' drones');
        return h('li', null, h('span', null, h('b', null, k === 'power' && !maxed ? s.names[n + 1] : s.name), h('small', null, s.about + ' Now: ' + now + '.')),
          h('button', { type: 'button', class: 'btn small' + (!maxed && money >= cost ? ' main' : ''), disabled: maxed || money < cost, onclick: () => buy(k) }, maxed ? 'Maxed' : '$' + cost));
      });
      card(h('h2', null, 'Shop'), h('p', null, 'You have $' + money + '. The clock is still going!'), h('ul', { class: 'scores shop' }, rows), h('div', { class: 'row' }, btn('Back to work', closeShop, true)));
    }
    function buy(k) {
      const cost = SHOP[k].cost[lv[k]];
      if (cost === undefined || money < cost) return noise.no();
      money -= cost; lv[k]++; noise.buy();
      if (k === 'drone') drones.push({ x: p.x, y: p.y - 60, target: null });
      shop();
    }
    function closeShop() { inShop = false; over.hidden = true; canvas.focus({ preventScroll: true }); }

    function grab(b) {
      b.out = true; money++; noise.pop();
      pops.push({ x: b.x, y: b.y, vy: -1.6, life: 1 });
      if (!left() && !open) { open = true; noise.open(); talk('Every bolt is out! The door is open. Run!'); }
    }
    async function escape() {
      won = true; going = false; ended = performance.now(); shopBtn.disabled = true; noise.win(); if (U.won) U.won();
      const stopped = start && start.then(() => runId && S.db.rpc('stop_bolts', { run_id: runId })).catch(() => { });
      const mine = ended - started;
      if (!best || mine < best) { best = mine; try { localStorage.setItem(BEST_KEY, String(Math.round(mine))); } catch { } }
      if (stopped) await stopped;
      if (dead) return;
      const name = h('input', { type: 'text', maxlength: 16, placeholder: 'Your name', value: localStorage.getItem(NAME_KEY) || '', 'aria-label': 'Your name' });
      const send = h('button', { type: 'button', class: 'btn main' }, 'Save my time'), msg = h('p', { role: 'status' });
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
      card(h('h2', null, 'You got out!'), h('p', { class: 'big-time' }, clock(mine)),
        runId ? h('div', { class: 'row' }, name, send) : h('p', null, 'The leaderboard needs the internet, so this time can\'t go on it.'), msg,
        h('div', { class: 'row' }, btn('Play again', begin), btn('Leaderboard', () => board())));
    }
    async function board(me, myMs) {
      card(h('h2', null, 'Fastest escapes'), h('p', null, 'Loading…'));
      let rows = [];
      try { const r = await S.db.rpc('bolts_board', { which: GAME }); if (r.error) throw r.error; rows = r.data || []; }
      catch { if (!dead) card(h('h2', null, 'Fastest escapes'), h('p', null, 'The leaderboard didn\'t load. Check your internet.'), h('div', { class: 'row' }, btn('Back', menu, true))); return; }
      if (dead) return;
      const list = rows.length ? h('ol', { class: 'scores' }, rows.map((r, i) => h('li', { class: me && r.name.toLowerCase() === me.toLowerCase() ? 'me' : '' }, h('b', null, (i + 1) + '.'), h('span', null, r.name), h('span', null, clock(r.ms)))))
        : h('p', null, 'Nobody has escaped yet. You could be first!');
      card(h('h2', null, 'Fastest escapes'), myMs ? h('p', null, 'Your time: ' + clock(myMs)) : null, list,
        h('div', { class: 'row' }, btn('Play', begin, true), btn('Back', menu), S.staff() && btn('Remove a time', removeTimes)));
    }
    async function removeTimes() {
      const r = await S.db.from('bolts_times').select('id,name,ms').eq('game', GAME).order('ms').limit(40);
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

    /* keys and touch */
    const MAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump' };
    function key(e) {
      if (e.target && e.target.tagName === 'INPUT') return;
      const on = e.type === 'keydown';
      if (on && e.code === 'KeyB' && !e.repeat && going) { inShop ? closeShop() : shop(); return; }
      const m = MAP[e.code]; if (!m || e.ctrlKey || e.metaKey || !going || inShop) return;
      e.preventDefault(); inp[m] = on;
    }
    const blur = () => Object.keys(inp).forEach(k => { inp[k] = false; });
    addEventListener('keydown', key); addEventListener('keyup', key); addEventListener('blur', blur);
    const pad = (k, label) => { const b = h('button', { type: 'button', class: 'pad' }, label); b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { } inp[k] = true; }); for (const ev of ['pointerup', 'pointercancel']) b.addEventListener(ev, () => { inp[k] = false; }); b.addEventListener('contextmenu', e => e.preventDefault()); return b; };
    pads.append(h('div', { class: 'pad-set' }, pad('l', 'Left'), pad('r', 'Right')), h('div', { class: 'pad-set' }, pad('jump', 'Jump')));

    /* each step */
    function step(dt, now) {
      // walking and jumping
      const want = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
      p.vx = want * 190; if (want) p.face = want;
      if (inp.jump && p.ground) { p.vy = -440; p.ground = false; noise.jump(); }
      p.vy = Math.min(900, p.vy + 1150 * dt);
      const oldY = p.y;
      p.x = Math.max(LEFT + 9, Math.min(RIGHT - 9, p.x + p.vx * dt)); p.y += p.vy * dt; p.ground = false;
      if (p.y >= FLOOR) { p.y = FLOOR; p.vy = 0; p.ground = true; }
      else if (p.vy >= 0) for (const l of LEDGES) if (p.x > l.x - 6 && p.x < l.x + l.w + 6 && oldY <= l.y + .5 && p.y >= l.y) { p.y = l.y; p.vy = 0; p.ground = true; }
      if (p.y < CEIL + 34) { p.y = CEIL + 34; p.vy = Math.max(0, p.vy); }
      cam = Math.max(0, Math.min(RW - W, p.x - W / 2));
      if (open && p.x > DOOR.x && p.x < DOOR.x + DOOR.w && p.y > DOOR.y) return escape();

      // your screwdriver: the closest bolts in reach
      const reach = val('range'), cx = p.x, cy = p.y - 16, speed = val('power') / BASE_TIME;
      const near = bolts.filter(b => !b.out && Math.hypot(b.x - cx, b.y - cy) <= reach).sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy)).slice(0, val('many'));
      held.clear(); near.forEach(b => held.add(b));
      // drones pick their own bolts
      for (const d of drones) {
        if (d.target && d.target.out) d.target = null;
        if (!d.target) {
          let bestD = Infinity;
          for (const b of bolts) if (!b.out && !held.has(b) && !drones.some(o => o.target === b)) { const k = Math.hypot(b.x - d.x, b.y - d.y); if (k < bestD) { bestD = k; d.target = b; } }
        }
        if (!d.target) { d.x += (p.x - d.x) * dt * 2; d.y += (p.y - 70 - d.y) * dt * 2; continue; }
        const dx = d.target.x - d.x, dy = d.target.y - 16 - d.y, k = Math.hypot(dx, dy);
        if (k > 4) { const v = Math.min(k, 260 * dt); d.x += dx / k * v; d.y += dy / k * v; }
        else held.add(d.target);
      }
      if (held.size && now > tickAt) { noise.tick(); tickAt = now + 80; }
      for (const b of held) { b.turn = Math.min(1, b.turn + dt * speed); if (b.turn >= 1) grab(b); }
      for (const q of pops) { q.y += q.vy; q.life -= dt * 1.2; }
      pops = pops.filter(q => q.life > 0);
    }
    function draw(now) {
      drawRoom(c, cam, open);
      c.save(); c.translate(-cam, 0);
      for (const b of bolts) if (!b.out && b.x > cam - 20 && b.x < cam + W + 20) drawBolt(c, b);
      if (going) {
        c.strokeStyle = 'rgba(255,210,63,.18)'; c.lineWidth = 2; c.setLineDash([6, 6]); c.beginPath(); c.arc(p.x, p.y - 16, val('range'), 0, 7); c.stroke(); c.setLineDash([]);
        c.strokeStyle = 'rgba(255,210,63,.7)'; c.lineWidth = 2;
        for (const b of held) { const d = drones.find(o => o.target === b); c.beginPath(); c.moveTo(d ? d.x : p.x + p.face * 14, d ? d.y + 4 : p.y - 18); c.lineTo(b.x, b.y); c.stroke(); }
      }
      drawGuy(c, p, now);
      for (const d of drones) drawDrone(c, d, now);
      c.fillStyle = '#7be05a'; c.font = 'bold 16px Nunito, sans-serif'; c.textAlign = 'center';
      for (const q of pops) { c.globalAlpha = Math.max(0, q.life); c.fillText('+$1', q.x, q.y - 10); } c.globalAlpha = 1;
      c.restore();
      // top bar
      c.fillStyle = 'rgba(29,27,58,.75)'; rr(c, 10, 3, 130, 30, 9); c.fill(); rr(c, W - 170, 3, 160, 30, 9); c.fill(); rr(c, W / 2 - 55, 3, 110, 30, 9); c.fill();
      c.fillStyle = '#fff'; c.font = 'bold 17px Nunito, sans-serif'; c.textAlign = 'left';
      c.fillText('⏱ ' + clock(going ? now - started : won ? ended - started : 0), 20, 24);
      c.textAlign = 'right'; const n = left(); c.fillText(n + (n === 1 ? ' bolt left' : ' bolts left'), W - 20, 24);
      c.textAlign = 'center'; c.fillStyle = '#7be05a'; c.fillText('$' + money, W / 2, 24);
      // where you are in the room
      c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(W / 2 - 100, 428, 200, 4); c.fillStyle = '#ffd23f'; c.fillRect(W / 2 - 100 + p.x / RW * 196, 426, 4, 8);
    }
    function frame(now) {
      if (dead) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
      if (going && !won && !inShop) step(dt, now);
      draw(now);
    }

    U.rush.peek = () => ({ near: held.size, left: left(), money, lv: { ...lv }, x: p.x, y: p.y, won, open });
    reset(); menu(); raf = requestAnimationFrame(frame);
    return () => { dead = true; cancelAnimationFrame(raf); clearTimeout(sayTimer); wrap.remove(); removeEventListener('keydown', key); removeEventListener('keyup', key); removeEventListener('blur', blur); };
  }

  U.rush = { mount, cover, room, SHOP, LEDGES };
  U.STARTERS.splice(2, 0, { id: 'bolt-rush', custom: true, mountGame: mount, cover, kind: 'Escape room', starter: true, title: 'Bolt Rush', author: 'Unblocked Games', about: 'You are tiny and the room is full of bolts. Each one pays $1. Buy better screwdrivers and drones, undo every bolt and run for the door.', mode: 'jump' });
})();
