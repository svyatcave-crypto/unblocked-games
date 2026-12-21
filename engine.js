// The game engine. A game is plain data (see blankGame in store.js); this file plays it and draws it.
(function () {
  const T = 32, VW = 800, VH = 448;

  const THEMES = {
    meadow: { name: 'Meadow', sky: ['#7fd4ff', '#e2f8ff'], far: '#a8dfc0', near: '#6fc58a', soil: '#9a5f3a', soil2: '#814c2c', top: '#48b847', brick: '#d9824a', liquid: '#ff6a2b', floor: ['#a5dc8c', '#9bd482'] },
    desert: { name: 'Desert', sky: ['#ffb56b', '#ffeccb'], far: '#f0b27a', near: '#dd935a', soil: '#c97b45', soil2: '#b1673a', top: '#f3cc79', brick: '#a8553a', liquid: '#ff4f2b', floor: ['#f1cd8c', '#eac37e'] },
    snow: { name: 'Snow', sky: ['#8fb7e8', '#f1f7ff'], far: '#c5d9f0', near: '#a3c1e2', soil: '#6d86ab', soil2: '#5b7397', top: '#ffffff', brick: '#8a6fb0', liquid: '#2f7fe0', floor: ['#e9f1fb', '#dde9f7'] },
    night: { name: 'Night', sky: ['#141a4a', '#3d3f92'], far: '#2b2f74', near: '#1f2359', soil: '#37407f', soil2: '#2b3269', top: '#5fe0c1', brick: '#c2508d', liquid: '#ff4d7a', floor: ['#2c3270', '#272c65'] },
    cave: { name: 'Cave', sky: ['#2a1f2e', '#57394a'], far: '#46303f', near: '#382634', soil: '#7a5a5c', soil2: '#66494c', top: '#a98074', brick: '#b2643f', liquid: '#ff7a1f', floor: ['#5d4550', '#563f4a'] },
    candy: { name: 'Candy', sky: ['#ffb3d1', '#fff0f6'], far: '#ffc9a8', near: '#ff9fc0', soil: '#b5688f', soil2: '#9c547a', top: '#fff3f8', brick: '#6fc7c2', liquid: '#8a4bd6', floor: ['#ffdbe8', '#ffd0e0'] },
  };

  // where: side = running and jumping games, top = seen from above, all = both
  const TILES = [
    { ch: 'P', name: 'Hero start', group: 'Start and finish', where: 'all', tip: 'Where your hero begins. One in each level.' },
    { ch: 'F', name: 'Flag', group: 'Start and finish', where: 'all', tip: 'Touch it to finish the level.' },
    { ch: 'w', name: 'Checkpoint', group: 'Start and finish', where: 'all', tip: 'The hero comes back here after getting hurt.' },
    { ch: '#', name: 'Ground', group: 'Blocks', where: 'all', tip: 'Solid. Stand on it.' },
    { ch: '=', name: 'Brick', group: 'Blocks', where: 'all', tip: 'Breaks when hit from below or shot.' },
    { ch: '-', name: 'Thin ledge', group: 'Blocks', where: 'side', tip: 'Jump up through it and land on top.' },
    { ch: 'i', name: 'Ice', group: 'Blocks', where: 'side', tip: 'Slippery!' },
    { ch: 'b', name: 'Bouncer', group: 'Blocks', where: 'side', tip: 'Launches the hero way up.' },
    { ch: 'C', name: 'Crumbler', group: 'Blocks', where: 'side', tip: 'Falls apart soon after you step on it.' },
    { ch: 'm', name: 'Slider', group: 'Blocks', where: 'side', tip: 'A platform that moves left and right.' },
    { ch: 'v', name: 'Lift', group: 'Blocks', where: 'side', tip: 'A platform that moves up and down.' },
    { ch: 'd', name: 'Locked door', group: 'Blocks', where: 'all', tip: 'Opens if the hero has a key.' },
    { ch: '^', name: 'Spikes', group: 'Danger', where: 'all', tip: 'Ouch.' },
    { ch: '~', name: 'Lava', group: 'Danger', where: 'all', tip: 'Sends the hero back to the checkpoint.' },
    { ch: 's', name: 'Cannon', group: 'Danger', where: 'all', tip: 'Shoots at the hero.' },
    { ch: 'e', name: 'Walker', group: 'Bad guys', where: 'all', tip: 'Walks back and forth. Jump on it.' },
    { ch: 'f', name: 'Flyer', group: 'Bad guys', where: 'all', tip: 'Flaps around in the air.' },
    { ch: 'c', name: 'Chaser', group: 'Bad guys', where: 'all', tip: 'Runs after the hero.' },
    { ch: 'B', name: 'Boss', group: 'Bad guys', where: 'all', tip: 'Big. Takes 5 hits to beat.' },
    { ch: 'o', name: 'Coin', group: 'Treasure', where: 'all', tip: 'Worth 1 point.' },
    { ch: 'g', name: 'Gem', group: 'Treasure', where: 'all', tip: 'Worth 5 points.' },
    { ch: 'k', name: 'Key', group: 'Treasure', where: 'all', tip: 'Opens one locked door.' },
    { ch: 'h', name: 'Heart', group: 'Power-ups', where: 'all', tip: 'Gives back one heart.' },
    { ch: 'j', name: 'Wings', group: 'Power-ups', where: 'side', tip: 'Jump again in mid-air.' },
    { ch: 'z', name: 'Star', group: 'Power-ups', where: 'all', tip: 'Nothing can hurt you for 7 seconds.' },
    { ch: 't', name: 'Portal', group: 'Power-ups', where: 'all', tip: 'Place two. Go in one, pop out of the other.' },
    { ch: 'T', name: 'Tree', group: 'Decoration', where: 'all', tip: 'Just for looks.' },
    { ch: 'q', name: 'Flower', group: 'Decoration', where: 'all', tip: 'Just for looks.' },
  ];
  const CHARS = new Set(TILES.map(t => t.ch).concat('.'));
  const SOLID = new Set(['#', '=', 'i', 'b', 'C', 'd', 's']);
  const MOVERS = new Set(['m', 'v']);
  const BADDIES = new Set(['e', 'f', 'c', 'B']);

  const MODES = {
    jump: { name: 'Run and jump', about: 'Run, jump and stomp to the end.' },
    maze: { name: 'Seen from above', about: 'Walk any direction. Mazes and chases.' },
    dash: { name: 'Auto dash', about: 'The hero never stops. You just jump.' },
    fly: { name: 'Flappy flyer', about: 'Tap to flap through the gaps.' },
  };
  const GOALS = {
    flag: 'Reach the flag',
    coins: 'Collect every coin and gem',
    enemies: 'Beat every bad guy',
    survive: 'Stay alive until time runs out',
  };
  // Magic rules: "When ... then ...". Only the owner and verified admins can add these.
  const WHENS = {
    start: { name: 'the level starts' },
    coins: { name: 'the hero has this many treasures', n: 5 },
    time: { name: 'this many seconds go by', n: 10 },
    beaten: { name: 'this many bad guys are beaten', n: 3 },
    check: { name: 'a checkpoint is touched' },
  };
  const THENS = {
    say: { name: 'show a message', text: true },
    doors: { name: 'open every door' },
    freeze: { name: 'turn all lava into brick' },
    wave: { name: 'three chasers appear' },
    blaster: { name: 'give the hero a blaster' },
    wings: { name: 'give the hero wings' },
    star: { name: 'give the hero a star' },
    moon: { name: 'switch to moon gravity' },
    win: { name: 'finish the level' },
  };
  const HEROES = { block: 'Blocky', cat: 'Cat', robot: 'Robot', king: 'King', ninja: 'Ninja', ghost: 'Ghost' };

  const PALETTE = ['#1d1b3a', '#ffffff', '#9aa3b8', '#5b617a', '#e8433f', '#ff8a3c', '#ffd23f', '#8fdc4b',
    '#2f9e57', '#4fd6e0', '#2b6fe8', '#7a4be0', '#ff7fb5', '#a8623a', '#f7c9a0', '#5a2f2a'];

  /* ---------- pictures ---------- */

  const INK = '#1d1b3a';
  function shapes(c) {
    return {
      r(x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); },
      rr(x, y, w, h, rad, col) { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, rad); c.fill(); },
      o(x, y, rad, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill(); },
      p(pts, col) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); },
      l(pts, col, w) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke(); },
    };
  }
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
    return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`;
  }
  const eyes = (s, x1, x2, y, r = 3.4) => { for (const x of [x1, x2]) { s.o(x, y, r, '#fff'); s.o(x + 1, y + .4, r * .52, INK); } };

  // Every picture is drawn in a 32 x 32 box.
  const PAINT = {
    '#top'(s, th) { s.r(0, 0, 32, 32, th.soil); s.r(5, 17, 7, 5, th.soil2); s.r(19, 24, 8, 4, th.soil2); s.r(0, 0, 32, 9, th.top); s.o(5, 9, 4, th.top); s.o(16, 9, 5, th.top); s.o(27, 9, 4, th.top); },
    '#'(s, th) { s.r(0, 0, 32, 32, th.soil); s.r(4, 5, 8, 5, th.soil2); s.r(18, 13, 9, 5, th.soil2); s.r(7, 23, 7, 5, th.soil2); },
    '='(s, th) { s.r(0, 0, 32, 32, shade(th.brick, -.35)); for (const [x, y, w] of [[1, 1, 18], [21, 1, 10], [1, 12, 8], [11, 12, 20], [1, 23, 18], [21, 23, 10]]) { s.r(x, y, w, 8, th.brick); s.r(x, y, w, 2, shade(th.brick, .3)); } },
    '-'(s, th) { s.r(0, 0, 32, 9, shade(th.brick, -.2)); s.r(0, 0, 32, 5, th.brick); s.r(4, 9, 4, 5, shade(th.brick, -.35)); s.r(24, 9, 4, 5, shade(th.brick, -.35)); },
    'i'(s) { s.r(0, 0, 32, 32, '#8fd3f5'); s.r(0, 0, 32, 5, '#e9fbff'); s.l([7, 23, 16, 12], '#d3f3ff', 3); s.l([17, 26, 24, 17], '#d3f3ff', 3); },
    'b'(s) { s.rr(2, 20, 28, 12, 3, '#5b617a'); s.l([8, 20, 24, 16, 8, 12, 24, 9], '#c5cbdb', 3); s.rr(0, 1, 32, 8, 4, '#ff5d8f'); s.rr(3, 2, 26, 3, 2, '#ffb3cb'); },
    'C'(s, th) { s.rr(0, 0, 32, 32, 3, shade(th.soil, .28)); s.l([9, 0, 13, 10, 7, 18, 12, 32], th.soil2, 2.5); s.l([32, 9, 22, 14, 25, 24, 20, 32], th.soil2, 2.5); },
    'd'(s) { s.rr(1, 0, 30, 32, 3, '#6b3d24'); s.r(5, 3, 9, 26, '#8f5533'); s.r(18, 3, 9, 26, '#8f5533'); s.rr(9, 11, 14, 12, 3, '#ffd23f'); s.o(16, 16, 2.4, INK); s.r(15, 16, 2, 5, INK); },
    '^'(s) { for (const x of [0, 11, 21]) { s.p([x, 32, x + 5.5, 9, x + 11, 32], '#aeb7cc'); s.p([x + 5.5, 9, x + 11, 32, x + 6, 32], '#78819b'); } },
    '~'(s, th) { s.r(0, 9, 32, 23, th.liquid); s.o(8, 11, 7, th.liquid); s.o(24, 11, 7, th.liquid); s.o(8, 9, 3, shade(th.liquid, .55)); s.o(23, 20, 3, shade(th.liquid, .4)); s.o(12, 25, 2, shade(th.liquid, .4)); },
    's'(s) { s.rr(1, 1, 30, 30, 6, '#434a63'); s.rr(4, 4, 24, 24, 5, '#646d8c'); s.o(16, 16, 8, INK); s.o(16, 16, 4, '#ff6a2b'); },
    'e'(s) { s.o(16, 18, 13, '#8c4bd0'); s.r(3, 18, 26, 9, '#8c4bd0'); s.rr(4, 26, 9, 6, 3, INK); s.rr(19, 26, 9, 6, 3, INK); eyes(s, 11, 21, 17, 4); s.l([6, 10, 13, 13], INK, 2.5); s.l([26, 10, 19, 13], INK, 2.5); },
    'f'(s) { s.p([16, 14, 1, 5, 3, 21], '#c23a55'); s.p([16, 14, 31, 5, 29, 21], '#c23a55'); s.o(16, 17, 9.5, '#f0506e'); eyes(s, 12, 20, 15); s.p([12, 22, 14.5, 27, 16, 22], '#fff'); s.p([17, 22, 19, 27, 21, 22], '#fff'); },
    'c'(s) { s.p([4, 12, 6, 1, 14, 8], '#d93636'); s.p([28, 12, 26, 1, 18, 8], '#d93636'); s.rr(3, 7, 26, 23, 8, '#f0504a'); eyes(s, 11, 21, 15, 4.2); s.r(8, 22, 16, 5, INK); for (const x of [8, 14, 20]) s.p([x, 22, x + 4, 22, x + 2, 25.5], '#fff'); },
    'B'(s) { s.p([3, 11, 2, 0, 12, 7], '#e9d9b8'); s.p([29, 11, 30, 0, 20, 7], '#e9d9b8'); s.rr(1, 6, 30, 26, 8, '#3f9b54'); s.rr(5, 18, 22, 11, 5, '#2b7440'); eyes(s, 10, 22, 13, 4); s.l([5, 7, 13, 10], INK, 2); s.l([27, 7, 19, 10], INK, 2); for (const x of [7, 12, 17, 22]) s.p([x, 19, x + 4, 19, x + 2, 24], '#fff'); },
    'o'(s) { s.o(16, 16, 10, '#d98a12'); s.o(16, 15, 9.5, '#ffd23f'); s.rr(13.5, 9, 5, 12, 2, '#f0a81c'); },
    'g'(s) { s.p([8, 7, 24, 7, 30, 14, 16, 29, 2, 14], '#19b8c9'); s.p([8, 7, 24, 7, 20, 14, 12, 14], '#a4f5f7'); s.p([12, 14, 20, 14, 16, 29], '#5fe3ea'); },
    'k'(s) { s.o(10, 16, 8, '#e0a01a'); s.o(10, 16, 6.8, '#ffd23f'); s.o(10, 16, 3, INK); s.r(17, 14, 13, 4.5, '#ffd23f'); s.r(22, 18, 3, 5, '#ffd23f'); s.r(27, 18, 3, 5, '#ffd23f'); },
    'h'(s) { for (const [d, col] of [[1.5, '#a81f3d'], [0, '#ff4d6d']]) { s.o(10.5, 12 + d, 7, col); s.o(21.5, 12 + d, 7, col); s.p([4, 15 + d, 28, 15 + d, 16, 28 + d], col); } s.o(9, 10, 2.2, '#ffc0cb'); },
    'j'(s) { for (const k of [1, -1]) { const X = x => 16 + k * x; s.p([X(1), 23, X(3), 9, X(15), 4, X(13), 13, X(10), 15, X(9), 20, X(5), 21], '#fff'); s.l([X(4), 13, X(12), 9], '#9fc4ea', 2); s.l([X(4), 18, X(8), 16], '#9fc4ea', 2); } s.o(16, 17, 4, '#2b6fe8'); },
    'z'(s) { const pts = []; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 6.5 : 14; pts.push(16 + Math.cos(a) * r, 17 + Math.sin(a) * r); } s.p(pts, '#ffd23f'); s.o(13, 16, 1.7, INK); s.o(19, 16, 1.7, INK); },
    'w'(s) { s.rr(8, 2, 4, 30, 2, '#5b617a'); s.p([12, 4, 28, 10, 12, 17], '#9aa3b8'); },
    'w!'(s) { s.rr(8, 2, 4, 30, 2, '#5b617a'); s.p([12, 4, 28, 10, 12, 17], '#8fdc4b'); },
    'F'(s) { s.rr(5, 0, 4, 32, 2, '#e6e9f2'); s.o(7, 2, 3.4, '#ffd23f'); s.r(9, 4, 20, 14, '#fff'); for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2 === 0) s.r(9 + x * 5, 4 + y * 4.67, 5, 4.67, INK); },
    't'(s) { s.o(16, 16, 15, '#7a4be0'); s.o(16, 16, 11, '#4a22a8'); s.o(16, 16, 7, '#b99bff'); s.o(16, 16, 3, '#fff'); },
    'T'(s, th) { s.r(14, 18, 5, 14, '#7a4a2c'); s.o(16, 11, 10, shade(th.top, -.18)); s.o(9, 16, 6, shade(th.top, -.18)); s.o(23, 16, 6, shade(th.top, -.18)); s.o(13, 8, 4, shade(th.top, .12)); },
    'q'(s) { s.r(15, 18, 2.5, 14, '#2f9e57'); for (let i = 0; i < 5; i++) s.o(16 + Math.cos(i * 1.257) * 5, 14 + Math.sin(i * 1.257) * 5, 3.6, '#ff7fb5'); s.o(16, 14, 3, '#ffd23f'); },
    'mover'(s) { s.rr(0, 0, 32, 14, 4, '#3b4160'); s.rr(0, 0, 32, 9, 4, '#ffb52e'); s.o(8, 4.5, 1.8, '#a86200'); s.o(24, 4.5, 1.8, '#a86200'); },
    'm'(s) { s.rr(0, 6, 32, 11, 4, '#ffb52e'); s.l([9, 25, 23, 25], INK, 2.5); s.p([3, 25, 10, 20, 10, 30], INK); s.p([29, 25, 22, 20, 22, 30], INK); },
    'v'(s) { s.rr(0, 0, 32, 10, 4, '#ffb52e'); s.l([16, 17, 16, 26], INK, 2.5); s.p([16, 12, 11, 18, 21, 18], INK); s.p([16, 32, 11, 26, 21, 26], INK); },
    'P'(s, th, g) {
      const col = g.color, k = g.hero, dark = shade(col, -.3);
      if (k === 'cat') { s.p([5, 14, 6, 0, 14, 8], col); s.p([27, 14, 26, 0, 18, 8], col); }
      if (k === 'robot') { s.r(15, 0, 2.5, 7, '#9aa3b8'); s.o(16, 2, 2.6, '#ff4d6d'); }
      if (k === 'ghost') { s.o(16, 15, 11, col); s.r(5, 15, 22, 13, col); for (const x of [8.7, 16, 23.3]) s.o(x, 28, 3.7, col); }
      else { s.rr(7, 27, 7, 5, 2, dark); s.rr(18, 27, 7, 5, 2, dark); s.rr(5, 5, 22, 24, k === 'robot' ? 3 : 7, col); s.rr(5, 23, 22, 6, 4, dark); }
      if (k === 'robot') { s.rr(8, 10, 17, 9, 3, INK); s.o(14, 14.5, 2.2, '#7ff5ff'); s.o(21, 14.5, 2.2, '#7ff5ff'); }
      else if (k === 'ninja') { s.r(5, 5, 22, 6, INK); s.r(5, 18, 22, 6, INK); s.p([5, 8, 0, 5, 0, 13], INK); eyes(s, 14, 22, 14.5, 3); }
      else eyes(s, 13.5, 21.5, 14, 3.8);
      if (k === 'cat') { s.p([16, 18, 20, 18, 18, 20.5], '#ff7fb5'); s.l([24, 20, 30, 19], INK, 1.2); s.l([24, 22, 30, 23], INK, 1.2); }
      if (k === 'king') s.p([6, 8, 5, -1, 11, 4, 16, -1, 21, 4, 27, -1, 26, 8], '#ffd23f');
      if (k === 'block' || k === 'king') s.l([15, 21, 18, 22.5, 21, 21], INK, 1.8);
    },
  };

  const cache = new Map();
  function sprite(key, g, theme) {
    const art = g.art && g.art[key[0]] && !['m', 'v'].includes(key[0]) && key !== 'mover' ? g.art[key[0]] : '';
    const id = key + '|' + theme + '|' + (key === 'P' ? g.hero + g.color : '') + '|' + art;
    let cv = cache.get(id);
    if (cv) return cv;
    if (cache.size > 600) cache.clear();
    cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const c = cv.getContext('2d');
    if (art) {
      for (let i = 0; i < 256; i++) if (art[i] !== '.') { c.fillStyle = PALETTE[parseInt(art[i], 16)]; c.fillRect(i % 16 * 4, (i >> 4) * 4, 4, 4); }
    } else { c.scale(2, 2); PAINT[key](shapes(c), THEMES[theme], g); }
    cache.set(id, cv);
    return cv;
  }
  const spriteKey = (ch, above) => ch === '#' && above !== '#' ? '#top' : ch;

  function background(c, th, w, h, camX, top) {
    if (top) {
      c.fillStyle = th.floor[0]; c.fillRect(0, 0, w, h);
      return;
    }
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, th.sky[0]); gr.addColorStop(1, th.sky[1]);
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    for (const [col, speed, size, base] of [[th.far, .15, 190, .62], [th.near, .35, 130, .8]]) {
      c.fillStyle = col;
      const off = camX * speed, step = size * 1.5;
      for (let i = Math.floor(off / step) - 1; i * step - off < w + size; i++) {
        const r = size * (.75 + .25 * Math.abs(Math.sin(i * 2.3)));
        c.beginPath(); c.arc(i * step - off, h * base + r, r, 0, 7); c.fill();
      }
      c.fillRect(0, h * base + size * .62, w, h);
    }
  }

  /* ---------- playing ---------- */

  class Game {
    constructor(def, index, emit) {
      const L = def.levels[index];
      this.def = def; this.emit = emit || (() => { });
      this.theme = L.theme; this.w = L.w; this.h = L.h;
      this.mode = def.mode; this.top = def.mode === 'maze'; this.auto = def.mode === 'dash' || def.mode === 'fly';
      this.g = L.cells.split('');
      this.t = 0; this.state = 'play'; this.why = '';
      this.score = 0; this.got = 0; this.total = 0; this.keys = 0; this.wings = !!def.rules.doubleJump; this.star = 0;
      this.hearts = this.max = def.rules.hearts || Infinity;
      this.ents = []; this.movers = []; this.shots = []; this.timers = []; this.portals = []; this.cannons = [];
      let start = [1, 1];
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        const ch = this.g[y * this.w + x];
        if (ch === 'o' || ch === 'g') this.total++;
        if (ch === 't') this.portals.push([x, y]);
        if (ch === 's') this.cannons.push([x, y]);
        if (ch === 'P') start = [x, y];
        if (MOVERS.has(ch)) this.movers.push({ x: x * T, y: y * T, x0: x * T, y0: y * T, w: 64, h: 14, vx: ch === 'm' ? 1.5 : 0, vy: ch === 'v' ? -1.3 : 0 });
        if (BADDIES.has(ch)) {
          const s = ch === 'B' ? 56 : 26;
          this.ents.push({ k: ch, w: s, h: s, x: x * T + 16 - s / 2, y: (y + 1) * T - s, x0: x * T + 3, y0: y * T + 3, vx: ch === 'e' ? -1 : 0, vy: 0, hp: ch === 'B' ? 5 : 1, inv: 0, face: -1, seed: x * 13 + y * 7 });
        }
        if (ch === 'P' || MOVERS.has(ch) || BADDIES.has(ch)) this.g[y * this.w + x] = '.';
      }
      this.baddies = this.ents.length; this.beaten = 0; this.checked = false; this.blaster = !!def.rules.shoot; this.moon = 1;
      this.magic = (L.magic || []).map(m => ({ ...m }));
      this.spawn = start;
      this.p = { w: 22, h: this.top ? 22 : 28, x: 0, y: 0, vx: 0, vy: 0, face: 1, dx: 1, dy: 0, ground: false, coyote: 0, buf: 0, air: 1, inv: 0, cool: 0, ride: -1, wasJump: false, onPortal: false };
      this.place();
      this.fx = []; this.shake = 0; this.squash = 0;
      this.cam = this.camTarget();
    }
    cell(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? '.' : this.g[y * this.w + x]; }
    set(x, y, ch) { this.g[y * this.w + x] = ch; }
    solid(x, y) {
      if (x < 0) return true;
      if (x >= this.w) return !this.auto;
      if (y < 0) { if (this.top) return true; y = 0; }
      if (y >= this.h) return this.top;
      return SOLID.has(this.g[y * this.w + x]);
    }
    place() {
      const p = this.p;
      p.x = this.spawn[0] * T + 5; p.y = (this.spawn[1] + 1) * T - p.h - (this.top ? 5 : 0);
      p.vx = p.vy = 0; p.ride = -1; p.ground = false; p.wasJump = true;
    }
    tryDoor(x, y, isP) {
      if (!isP || this.keys < 1 || this.cell(x, y) !== 'd') return false;
      this.keys--;
      const todo = [[x, y]];
      while (todo.length) {
        const [a, b] = todo.pop();
        if (this.cell(a, b) !== 'd') continue;
        this.set(a, b, '.'); this.puff(a * T + 16, b * T + 16, '#c98a5a', 8);
        todo.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]);
      }
      this.emit('door');
      return true;
    }
    move(e, dx, dy, isP) {
      e.hx = e.hy = 0;
      if (dx) {
        e.x += dx;
        const tx = dx > 0 ? Math.floor((e.x + e.w - .001) / T) : Math.floor(e.x / T);
        for (let ty = Math.floor(e.y / T); ty <= Math.floor((e.y + e.h - .001) / T); ty++) {
          if (!this.solid(tx, ty) || this.tryDoor(tx, ty, isP)) continue;
          // Dashing heroes that only just clip a corner step up onto it.
          const over = e.y + e.h - ty * T;
          if (isP && this.auto && over <= 10 && !this.solid(tx, ty - 1)) { e.y = ty * T - e.h; continue; }
          e.x = dx > 0 ? tx * T - e.w : (tx + 1) * T; e.hx = Math.sign(dx); break;
        }
      }
      if (dy) {
        const was = e.y + e.h;
        e.y += dy;
        const ty = dy > 0 ? Math.floor((e.y + e.h - .001) / T) : Math.floor(e.y / T);
        const a = Math.floor(e.x / T), b = Math.floor((e.x + e.w - .001) / T);
        for (let tx = a; tx <= b; tx++) {
          const thin = !this.top && dy > 0 && this.cell(tx, ty) === '-' && was <= ty * T + .01;
          if (!thin && (!this.solid(tx, ty) || this.tryDoor(tx, ty, isP))) continue;
          e.y = dy > 0 ? ty * T - e.h : (ty + 1) * T; e.hy = Math.sign(dy); e.hty = ty; break;
        }
      }
    }
    puff(x, y, col, n) {
      if (!this.fx) return;
      for (let i = 0; i < n; i++) this.fx.push({ x, y, vx: (Math.random() - .5) * 5, vy: (Math.random() - .7) * 5, life: 20 + Math.random() * 18, col, s: 2 + Math.random() * 4 });
    }
    hurt(reset) {
      const p = this.p;
      if (!reset && (p.inv > 0 || this.star > 0)) return;
      this.hearts--; this.shake = 10; this.emit('hurt');
      this.puff(p.x + 11, p.y + 14, this.def.color, 16);
      if (this.hearts <= 0) { this.state = 'lose'; this.why = 'Out of hearts'; return; }
      p.inv = 80;
      if (reset || this.auto || this.max === Infinity) this.place();
      else if (!this.top) { p.vy = -7; p.vx = -p.face * 4; }
    }
    hitEnemy(e) {
      if (e.inv > 0) return;
      e.hp--; e.inv = 40;
      this.puff(e.x + e.w / 2, e.y + e.h / 2, '#fff', 10); this.emit('stomp');
      if (e.hp <= 0) { e.dead = true; this.beaten++; this.score += e.k === 'B' ? 25 : 3; this.puff(e.x + e.w / 2, e.y + e.h / 2, '#ffd23f', 12); }
    }
    step(inp) {
      if (this.state !== 'play') return;
      this.t++;
      this.stepMovers();
      this.stepPlayer(inp);
      if (this.state !== 'play') return;
      this.stepCells();
      this.stepBaddies();
      this.stepShots();
      this.timers = this.timers.filter(m => {
        if (--m.n > 0) return true;
        const gone = this.cell(m.x, m.y) !== 'C';
        if (!gone) { this.set(m.x, m.y, '.'); this.puff(m.x * T + 16, m.y * T + 16, '#c9a08a', 6); m.n = 150; return true; }
        if (this.touch(this.p, { x: m.x * T, y: m.y * T, w: T, h: T })) { m.n = 10; return true; }
        this.set(m.x, m.y, 'C'); return false;
      });
      if (this.star > 0) this.star--;
      this.stepMagic();
      if (this.state !== 'play') return;
      const r = this.def.rules, limit = r.time * 60;
      if (r.goal === 'coins' && this.total && this.got >= this.total) this.win();
      else if (r.goal === 'enemies' && this.baddies && !this.ents.length) this.win();
      else if (r.goal === 'survive' && this.t >= limit) this.win();
      else if (r.goal !== 'survive' && limit && this.t >= limit) { this.state = 'lose'; this.why = 'Time ran out'; this.emit('hurt'); }
    }
    stepMagic() {
      for (const m of this.magic) {
        if (m.done) continue;
        const now = m.when === 'start' || m.when === 'coins' && this.got >= m.n || m.when === 'time' && this.t >= m.n * 60
          || m.when === 'beaten' && this.beaten >= m.n || m.when === 'check' && this.checked;
        if (!now) continue;
        m.done = true;
        const swap = (a, b) => { this.g = this.g.map(ch => ch === a ? b : ch); this.shake = 8; this.emit('door'); };
        if (m.then === 'say') this.emit('say', m.text);
        else if (m.then === 'doors') swap('d', '.');
        else if (m.then === 'freeze') swap('~', '=');
        else if (m.then === 'blaster') { this.blaster = true; this.emit('power'); }
        else if (m.then === 'wings') { this.wings = true; this.emit('power'); }
        else if (m.then === 'star') { this.star = 420; this.emit('power'); }
        else if (m.then === 'moon') { this.moon = .5; this.emit('portal'); }
        else if (m.then === 'win') { this.win(); return; }
        else if (m.then === 'wave') {
          this.emit('cannon');
          const px = Math.floor(this.p.x / T), py = Math.floor(this.p.y / T);
          let left = 3;
          for (const [ox, oy] of [[5, 0], [-5, 0], [7, -1], [-7, -1], [4, -3], [-4, -3], [8, 0], [-8, 0], [3, 3], [-3, 3]]) {
            const x = px + ox, y = py + oy;
            if (!left || x < 0 || y < 0 || x >= this.w || y >= this.h || this.solid(x, y)) continue;
            left--;
            this.ents.push({ k: 'c', w: 26, h: 26, x: x * T + 3, y: y * T + 5, x0: x * T, y0: y * T, vx: 0, vy: 0, hp: 1, inv: 0, face: 1, seed: x });
            this.puff(x * T + 16, y * T + 16, '#f0504a', 12);
          }
          this.baddies = Math.max(1, this.baddies);
        }
      }
    }
    win() { this.state = 'win'; this.emit('win'); this.puff(this.p.x + 11, this.p.y, '#ffd23f', 30); }
    touch(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
    stepMovers() {
      this.movers.forEach((m, i) => {
        const nx = m.x + m.vx, ny = m.y + m.vy;
        const blocked = m.vx ? this.solid(Math.floor((m.vx > 0 ? nx + m.w - 1 : nx) / T), Math.floor((m.y + 4) / T))
          : this.solid(Math.floor((m.x + 4) / T), Math.floor((m.vy > 0 ? ny + m.h : ny) / T)) || this.solid(Math.floor((m.x + m.w - 4) / T), Math.floor((m.vy > 0 ? ny + m.h : ny) / T));
        if (blocked || Math.abs(nx - m.x0) > 96 || Math.abs(ny - m.y0) > 96) { m.vx *= -1; m.vy *= -1; return; }
        m.x = nx; m.y = ny;
        if (this.p.ride === i) this.move(this.p, m.vx, m.vy, true);
      });
    }
    stepPlayer(inp) {
      const p = this.p, r = this.def.rules, run = 3.4 * r.speed;
      const press = inp.jump && !p.wasJump; p.wasJump = !!inp.jump;
      if (p.inv > 0) p.inv--;
      if (p.cool > 0) p.cool--;
      const ax = (inp.r ? 1 : 0) - (inp.l ? 1 : 0), ay = (inp.d ? 1 : 0) - (inp.u ? 1 : 0);
      if (this.top) {
        const k = ax && ay ? .72 : 1;
        p.vx = ax * run * .85 * k; p.vy = ay * run * .85 * k;
        if (ax || ay) { p.dx = ax; p.dy = ay; }
        if (ax) p.face = ax;
        this.move(p, p.vx, p.vy, true);
      } else {
        const dash = this.mode === 'dash', fly = this.mode === 'fly';
        const grav = (fly ? .36 : dash ? .8 : .55) * r.gravity * this.moon;
        if (this.auto) p.vx = (fly ? 2.7 : 4.6) * r.speed;
        else {
          const ice = p.ground && this.cell(Math.floor((p.x + 11) / T), Math.floor((p.y + p.h + 2) / T)) === 'i';
          const acc = ice ? .1 : p.ground ? .7 : .45, want = ax * run;
          p.vx += Math.max(-acc, Math.min(acc, want - p.vx));
          if (ax) p.face = ax;
        }
        p.dx = p.face; p.dy = 0;
        p.coyote = p.ground ? 6 : p.coyote - 1;
        p.buf = press ? 7 : p.buf - 1;
        const J = dash ? 11.8 : 11;
        if (fly) { if (press) { p.vy = -5.9; this.emit('flap'); } }
        else if (p.buf > 0 && p.coyote > 0) { p.vy = -J; p.coyote = p.buf = 0; p.cut = false; this.emit('jump'); this.squash = -8; }
        else if (press && this.wings && p.air > 0) { p.vy = -J * .92; p.air--; p.buf = 0; p.cut = false; this.emit('jump'); this.puff(p.x + 11, p.y + 28, '#fff', 6); }
        if (this.mode === 'jump' && !inp.jump && p.vy < -4 && !p.cut && !p.boing) { p.vy *= .5; p.cut = true; }
        p.vy = Math.min(p.vy + grav, 13);
        if (p.vy > 0) p.boing = false;
        const was = p.y + p.h, wasGround = p.ground;
        this.move(p, p.vx, 0, true); const hx = p.hx;
        if (hx) p.vx = 0;
        this.move(p, 0, p.vy, true);
        p.ground = p.hy > 0; p.ride = -1;
        if (!p.ground && p.vy >= 0) this.movers.forEach((m, i) => {
          if (p.x + p.w > m.x && p.x < m.x + m.w && was <= m.y + 6 && p.y + p.h >= m.y) { p.y = m.y - p.h; p.ground = true; p.ride = i; }
        });
        if (p.ground) {
          if (!wasGround && p.vy > 5) { this.squash = 8; this.puff(p.x + 11, p.y + 28, 'rgba(255,255,255,.8)', 4); }
          p.vy = 0; p.air = 1;
          if (p.ride < 0) for (const tx of new Set([Math.floor(p.x / T), Math.floor((p.x + p.w - 1) / T)])) {
            const ch = this.cell(tx, p.hty);
            if (ch === 'b') { p.vy = -15.6; p.boing = true; p.ground = false; p.coyote = 0; this.emit('boing'); this.squash = -12; }
            if (ch === 'C' && !this.timers.some(m => m.x === tx && m.y === p.hty)) this.timers.push({ x: tx, y: p.hty, n: 26 });
          }
        } else if (p.hy < 0) {
          p.vy = 0;
          const tx = Math.floor((p.x + 11) / T);
          if (this.cell(tx, p.hty) === '=') this.smash(tx, p.hty);
        }
        if (fly && p.y < 0) { p.y = 0; p.vy = 0; }
        if (this.auto && hx) return this.hurt(true);
        if (this.auto && p.x > this.w * T) { p.inv = 40; this.place(); }
        if (p.y > this.h * T + 40) return this.hurt(true);
      }
      if (this.blaster && inp.shoot && p.cool <= 0) {
        const n = Math.hypot(p.dx, p.dy) || 1;
        this.shots.push({ x: p.x + 6 + p.dx * 12, y: p.y + (this.top ? 6 : 9) + p.dy * 12, w: 10, h: 10, vx: p.dx / n * 8, vy: p.dy / n * 8, life: 60, mine: true });
        p.cool = 14; this.emit('shoot');
      }
    }
    smash(x, y) { this.set(x, y, '.'); this.puff(x * T + 16, y * T + 16, THEMES[this.theme].brick, 10); this.emit('smash'); }
    stepCells() {
      const p = this.p; let portal = false;
      for (let y = Math.floor((p.y + 2) / T); y <= Math.floor((p.y + p.h - 2) / T); y++) for (let x = Math.floor((p.x + 2) / T); x <= Math.floor((p.x + p.w - 2) / T); x++) {
        const ch = this.cell(x, y), px = x * T, py = y * T;
        const take = (snd, col) => { this.set(x, y, '.'); this.emit(snd); this.puff(px + 16, py + 16, col, 8); };
        if (ch === 'o') { this.score++; this.got++; take('coin', '#ffd23f'); }
        else if (ch === 'g') { this.score += 5; this.got++; take('gem', '#5fe3ea'); }
        else if (ch === 'k') { this.keys++; take('gem', '#ffd23f'); }
        else if (ch === 'h') { this.hearts = Math.min(this.hearts + 1, this.max); take('power', '#ff4d6d'); }
        else if (ch === 'j') { this.wings = true; take('power', '#fff'); }
        else if (ch === 'z') { this.star = 420; take('power', '#ffd23f'); }
        else if (ch === 'w') { if (this.spawn[0] !== x || this.spawn[1] !== y) { this.spawn = [x, y]; this.checked = true; this.emit('power'); this.puff(px + 16, py + 8, '#8fdc4b', 10); } }
        else if (ch === 'F' && this.def.rules.goal === 'flag') return this.win();
        else if (ch === '^' && this.touch(p, { x: px + 6, y: py + (this.top ? 6 : 14), w: 20, h: this.top ? 20 : 18 })) { this.hurt(false); if (this.state !== 'play' || this.auto) return; }
        else if (ch === '~' && this.touch(p, { x: px + 4, y: py + 10, w: 24, h: 22 })) { this.hurt(true); return; }
        else if (ch === 't') {
          portal = true;
          if (!p.onPortal && this.portals.length > 1) {
            const i = this.portals.findIndex(q => q[0] === x && q[1] === y), [a, b] = this.portals[(i + 1) % this.portals.length];
            p.x = a * T + 5; p.y = (b + 1) * T - p.h - (this.top ? 5 : 0); p.onPortal = true;
            this.emit('portal'); this.puff(p.x + 11, p.y + 14, '#b99bff', 16); return;
          }
        }
      }
      p.onPortal = portal;
    }
    stepBaddies() {
      const p = this.p;
      for (const e of this.ents) {
        if (e.inv > 0) e.inv--;
        const dx = p.x + 11 - (e.x + e.w / 2), dy = p.y + p.h / 2 - (e.y + e.h / 2), near = Math.hypot(dx, dy) < 300;
        if (this.top) {
          if (e.k === 'e') { if (!e.vx) e.vx = -1.4; this.move(e, e.vx * 1.4, 0); if (e.hx) e.vx *= -1; }
          else if (e.k === 'f') { if (!e.vy) e.vy = 2; this.move(e, 0, e.vy); if (e.hy) e.vy *= -1; }
          else {
            const v = e.k === 'B' ? .9 : near ? 1.7 : 0, n = Math.hypot(dx, dy) || 1;
            this.move(e, dx / n * v, dy / n * v);
            if (e.hx && Math.abs(dy) > 4) this.move(e, 0, Math.sign(dy) * v);
            else if (e.hy && Math.abs(dx) > 4) this.move(e, Math.sign(dx) * v, 0);
          }
        } else if (e.k === 'f') {
          const a = (this.t + e.seed) * .025, ox = e.x;
          e.x = e.x0 + Math.sin(a) * 70; e.y = e.y0 + Math.sin(a * 2.6) * 14; e.vx = e.x - ox;
        } else {
          e.vy = Math.min(e.vy + .55, 12);
          if (e.k === 'e' && e.ground) {
            const ahead = Math.floor((e.vx > 0 ? e.x + e.w + 2 : e.x - 2) / T), under = Math.floor((e.y + e.h + 4) / T);
            if (!this.solid(ahead, under) && this.cell(ahead, under) !== '-') e.vx *= -1;
          }
          if (e.k === 'c') e.vx = near && Math.abs(dx) > 6 ? Math.sign(dx) * 2 : 0;
          if (e.k === 'B') {
            if (e.ground) e.vx = 0;
            if (e.ground && near && (this.t + e.seed) % 95 === 0) { e.vy = -9.5; e.vx = Math.sign(dx) * 2.4; }
          }
          const v = e.vx;
          this.move(e, v, 0); const hx = e.hx;
          this.move(e, 0, e.vy);
          e.ground = e.hy > 0; if (e.hy) e.vy = 0;
          if (hx && e.k === 'e') e.vx = -v;
          if (hx && e.k === 'c' && e.ground) e.vy = -9.5;
          if (e.y > this.h * T + 60) e.dead = true;
        }
        if (e.k === 'B' && Math.abs(dx) < 460 && (this.t + e.seed) % 130 === 60) this.fire(e.x + e.w / 2, e.y + e.h / 2, dx, this.top ? dy : dy * .4, 3);
        if (e.vx) e.face = Math.sign(e.vx);
        if (e.k === 'c' || e.k === 'B') e.face = Math.sign(dx) || 1;
        const box = { x: e.x + 3, y: e.y + 3, w: e.w - 6, h: e.h - 4 };
        if (!e.dead && this.touch(p, box)) {
          const above = !this.top && this.mode !== 'fly' && p.y + p.h - (e.y) < Math.max(18, p.vy + 12) && p.vy > 0;
          if (this.star > 0) this.hitEnemy(e);
          else if (above) { const hit = e.inv <= 0; p.vy = p.wasJump ? -10.5 : -7.5; p.cut = true; p.air = 1; if (hit) this.hitEnemy(e); }
          else { this.hurt(false); if (this.state !== 'play') return; }
        }
      }
      this.ents = this.ents.filter(e => !e.dead);
      if (this.t % 110 === 0) for (const [x, y] of this.cannons) {
        const dx = p.x + 11 - x * T - 16, dy = p.y + 14 - y * T - 16;
        if (Math.abs(dx) > 420 || Math.abs(dy) > 420) continue;
        const flat = !this.top || Math.abs(dx) > Math.abs(dy), sx = flat ? Math.sign(dx) || 1 : 0, sy = flat ? 0 : Math.sign(dy);
        this.fire(x * T + 16 + sx * 23, y * T + 16 + sy * 23, sx, sy, 3.6);
      }
    }
    fire(x, y, dx, dy, v) {
      const n = Math.hypot(dx, dy) || 1;
      this.shots.push({ x: x - 6, y: y - 6, w: 12, h: 12, vx: dx / n * v, vy: dy / n * v, life: 240 });
      this.emit('cannon');
    }
    stepShots() {
      this.shots = this.shots.filter(b => {
        b.x += b.vx; b.y += b.vy;
        const x = Math.floor((b.x + b.w / 2) / T), y = Math.floor((b.y + b.h / 2) / T);
        if (--b.life <= 0) return false;
        if (this.solid(x, y)) { if (b.mine && this.cell(x, y) === '=') this.smash(x, y); this.puff(b.x + 5, b.y + 5, '#fff', 3); return false; }
        if (b.mine) { for (const e of this.ents) if (this.touch(b, e)) { this.hitEnemy(e); return false; } }
        else if (this.state === 'play' && this.touch(b, { x: this.p.x + 3, y: this.p.y + 3, w: this.p.w - 6, h: this.p.h - 6 })) { this.hurt(false); return false; }
        return true;
      });
      this.ents = this.ents.filter(e => !e.dead);
    }

    /* ---------- drawing the running game ---------- */
    camTarget() {
      const p = this.p, W = this.w * T, H = this.h * T;
      const ahead = this.auto ? 180 : 0;
      const x = p.x + 11 + ahead - VW / 2, y = p.y + p.h / 2 - VH / 2;
      return { x: W < VW ? (W - VW) / 2 : Math.max(0, Math.min(W - VW, x)), y: H < VH ? (H - VH) / 2 : Math.max(0, Math.min(H - VH, y)) };
    }
    draw(c, hud = true) {
      const th = THEMES[this.theme], to = this.camTarget(), far = Math.abs(to.x - this.cam.x) > 700;
      this.cam.x += (to.x - this.cam.x) * (far ? 1 : .16); this.cam.y += (to.y - this.cam.y) * (far ? 1 : .16);
      let cx = Math.round(this.cam.x), cy = Math.round(this.cam.y);
      background(c, th, VW, VH, cx, this.top);
      if (this.shake > 0) { this.shake--; if (!Game.calm) { cx += this.shake % 2 ? 4 : -4; } }
      const D = this.def, img = (k, x, y, w = T, h = T) => c.drawImage(sprite(k, D, this.theme), x, y, w, h);
      c.save(); c.translate(-cx, -cy);
      const x0 = Math.max(0, Math.floor(cx / T)), x1 = Math.min(this.w - 1, Math.floor((cx + VW) / T)), y0 = Math.max(0, Math.floor(cy / T)), y1 = Math.min(this.h - 1, Math.floor((cy + VH) / T));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const ch = this.g[y * this.w + x], px = x * T, py = y * T;
        if (this.top && (x + y) % 2) { c.fillStyle = th.floor[1]; c.fillRect(px, py, T, T); }
        if (ch === '.') continue;
        if (ch === 'o') { const k = Math.abs(Math.cos((this.t + x * 6) * .06)) * .75 + .25; img('o', px + 16 - 16 * k, py, T * k, T); }
        else if ('gkhjz'.includes(ch)) img(ch, px, py + Math.sin((this.t + x * 9) * .07) * 3);
        else if (ch === 'w') img(this.spawn[0] === x && this.spawn[1] === y ? 'w!' : 'w', px, py);
        else if (ch === 'C') { const m = this.timers.find(m => m.x === x && m.y === y); img('C', px + (m ? (m.n % 4 < 2 ? 1.5 : -1.5) : 0), py); }
        else img(spriteKey(ch, y ? this.g[(y - 1) * this.w + x] : '.'), px, py);
      }
      for (const m of this.movers) { img('mover', m.x, m.y); img('mover', m.x + 32, m.y); }
      const actor = (key, x, y, w, h, face, sx = 1, sy = 1) => {
        c.save(); c.translate(x + w / 2, y + h); c.scale(face < 0 ? -sx : sx, sy); img(key, -w / 2, -h, w, h); c.restore();
      };
      for (const e of this.ents) {
        if (e.inv > 0 && e.inv % 8 < 4) continue;
        const s = e.k === 'B' ? 64 : 32, bob = e.k === 'f' ? 1 - Math.abs(Math.sin(this.t * .2)) * .22 : 1 - Math.abs(Math.sin(this.t * .12)) * .06;
        actor(e.k, e.x + e.w / 2 - s / 2, e.y + e.h - s, s, s, e.face, 1, bob);
        if (e.k === 'B') { c.fillStyle = INK; c.fillRect(e.x, e.y - 18, 56, 8); c.fillStyle = '#ff4d6d'; c.fillRect(e.x + 2, e.y - 16, 52 * e.hp / 5, 4); }
      }
      const p = this.p;
      if (this.state !== 'lose' && !(p.inv > 0 && p.inv % 10 < 5)) {
        if (this.star > 0 && (this.star > 90 || this.star % 12 < 6)) { c.fillStyle = `hsla(${this.t * 9 % 360},95%,65%,.55)`; c.beginPath(); c.arc(p.x + 11, p.y + p.h / 2, 24, 0, 7); c.fill(); }
        this.squash *= .8;
        const q = this.squash * .02;
        c.save();
        if (this.mode === 'fly') { c.translate(p.x + 11, p.y + 14); c.rotate(Math.max(-.4, Math.min(.7, p.vy * .06))); c.translate(-p.x - 11, -p.y - 14); }
        actor('P', p.x - 5, p.y + p.h - 32 + (this.top ? 4 : 0), 32, 32, p.face, 1 + q, 1 - q);
        c.restore();
      }
      for (const b of this.shots) { c.fillStyle = INK; c.beginPath(); c.arc(b.x + b.w / 2, b.y + b.h / 2, b.w / 2 + 2, 0, 7); c.fill(); c.fillStyle = b.mine ? '#ffd23f' : '#ff6a2b'; c.beginPath(); c.arc(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, 0, 7); c.fill(); }
      this.fx = this.fx.filter(f => { f.x += f.vx; f.y += f.vy; f.vy += .2; c.fillStyle = f.col; c.fillRect(f.x, f.y, f.s, f.s); return --f.life > 0; });
      c.restore();
      if (hud) this.hud(c);
    }
    hud(c) {
      const r = this.def.rules, img = (k, x, y, s) => c.drawImage(sprite(k, { ...this.def, art: {} }, this.theme), x, y, s, s);
      c.font = '700 18px Nunito, system-ui, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'left';
      const pill = (x, w) => { c.fillStyle = 'rgba(29,27,58,.78)'; c.beginPath(); c.roundRect(x, 10, w, 32, 8); c.fill(); };
      let x = 10;
      if (this.max !== Infinity) { const w = this.max * 23 + 12; pill(x, w); for (let i = 0; i < this.max; i++) { c.globalAlpha = i < this.hearts ? 1 : .25; img('h', x + 6 + i * 23, 15, 22); } c.globalAlpha = 1; x += w + 8; }
      if (this.total) { const s = r.goal === 'coins' ? this.got + ' / ' + this.total : String(this.score); const w = c.measureText(s).width + 46; pill(x, w); img('o', x + 7, 14, 24); c.fillStyle = '#fff'; c.fillText(s, x + 36, 27); x += w + 8; }
      if (r.goal === 'enemies') { const s = this.ents.length + ' left'; const w = c.measureText(s).width + 46; pill(x, w); img('e', x + 7, 14, 24); c.fillStyle = '#fff'; c.fillText(s, x + 36, 27); x += w + 8; }
      if (this.keys) { pill(x, 14 + this.keys * 24); for (let i = 0; i < this.keys; i++) img('k', x + 7 + i * 24, 14, 24); }
      if (r.time) { const s = String(Math.max(0, Math.ceil(r.time - this.t / 60))); const w = Math.max(48, c.measureText(s).width + 24); pill(VW - 10 - w, w); c.textAlign = 'center'; c.fillStyle = r.goal !== 'survive' && +s <= 10 ? '#ff8fa3' : '#fff'; c.fillText(s, VW - 10 - w / 2, 27); }
    }
  }
  Game.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Draws a level as the editor sees it.
  function drawMap(c, def, L, grid) {
    const th = THEMES[L.theme], top = def.mode === 'maze', W = L.w * T, H = L.h * T;
    background(c, th, W, H, 0, top);
    if (grid) {
      c.fillStyle = 'rgba(29,27,58,.13)';
      for (let x = 1; x < L.w; x++) c.fillRect(x * T, 0, 1, H);
      for (let y = 1; y < L.h; y++) c.fillRect(0, y * T, W, 1);
    }
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
      const ch = L.cells[y * L.w + x];
      if (ch === '.') continue;
      const s = sprite(spriteKey(ch, y ? L.cells[(y - 1) * L.w + x] : '.'), def, L.theme);
      if (ch === 'B') c.drawImage(s, x * T - 16, y * T - 32, 64, 64);
      else if (MOVERS.has(ch)) { c.drawImage(s, x * T, y * T, T, T); c.globalAlpha = .45; c.drawImage(s, x * T + T, y * T, T, T); c.globalAlpha = 1; }
      else c.drawImage(s, x * T, y * T, T, T);
    }
  }

  window.UG = { T, VW, VH, THEMES, TILES, CHARS, MODES, GOALS, WHENS, THENS, HEROES, PALETTE, BADDIES, Game, drawMap, sprite, INK };
})();
