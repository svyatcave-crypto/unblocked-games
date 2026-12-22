// Runs a game on the page: keys, touch buttons, sound and the win and lose screens.
(function () {
  const U = window.UG;

  // Builds an element. Text is always added as text, never as HTML.
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k === 'value' || k === 'checked') el[k] = v;
      else if (v === true) el.setAttribute(k, '');
      else if (v !== false && v != null) el.setAttribute(k, v);
    }
    el.append(...kids.flat().filter(k => k != null && k !== false));
    return el;
  }
  U.h = h;

  /* ---------- sound ---------- */
  let ac = null, muted = false;
  try { muted = localStorage.getItem('unblocked-games-muted') === '1'; } catch { }
  const audio = () => { try { ac = ac || new AudioContext(); if (ac.state === 'suspended') ac.resume(); } catch { } return ac; };
  function tone(f0, f1, dur, type = 'square', vol = .06, delay = 0) {
    if (muted || !ac || ac.state !== 'running') return;
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
  }
  U.sound = { tone, wake: audio, muted: () => muted, toggle: () => { muted = !muted; audio(); try { localStorage.setItem('unblocked-games-muted', muted ? '1' : '0'); } catch { } return muted; } };
  const SOUND = {
    jump: () => tone(260, 560, .14), flap: () => tone(330, 480, .09, 'triangle', .1), boing: () => tone(180, 900, .28, 'triangle', .14),
    coin: () => { tone(990, 990, .06); tone(1320, 1320, .16, 'square', .05, .06); }, gem: () => { tone(780, 780, .07); tone(1040, 1040, .07, 'square', .05, .07); tone(1560, 1560, .2, 'square', .05, .14); },
    power: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .12, 'triangle', .1, i * .07)), portal: () => tone(300, 1400, .35, 'sine', .1),
    stomp: () => tone(420, 90, .16, 'square', .08), smash: () => tone(220, 50, .18, 'sawtooth', .07), shoot: () => tone(900, 240, .1, 'square', .04), cannon: () => tone(160, 60, .2, 'sawtooth', .06),
    door: () => tone(140, 420, .3, 'triangle', .13), hurt: () => tone(400, 60, .4, 'sawtooth', .09),
    win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, .22, 'square', .06, i * .11)),
  };
  const N = n => 440 * Math.pow(2, (n - 69) / 12);
  const SONGS = {
    happy: { ms: 165, lead: [72, 0, 76, 0, 79, 0, 76, 74, 72, 0, 74, 0, 76, 0, 0, 0, 77, 0, 76, 0, 74, 0, 72, 74, 76, 0, 72, 0, 67, 0, 0, 0], bass: [48, 0, 55, 0, 48, 0, 55, 0, 45, 0, 52, 0, 45, 0, 52, 0, 41, 0, 48, 0, 43, 0, 50, 0, 48, 0, 55, 0, 43, 0, 47, 0] },
    spooky: { ms: 230, lead: [69, 0, 0, 72, 0, 0, 71, 0, 68, 0, 0, 0, 64, 0, 0, 0, 69, 0, 0, 74, 0, 0, 72, 0, 71, 0, 0, 0, 0, 0, 0, 0], bass: [45, 0, 0, 0, 45, 0, 0, 0, 44, 0, 0, 0, 40, 0, 0, 0, 41, 0, 0, 0, 41, 0, 0, 0, 40, 0, 0, 0, 40, 0, 44, 0] },
    action: { ms: 125, lead: [64, 64, 0, 67, 0, 64, 0, 71, 69, 0, 67, 0, 64, 0, 62, 0, 64, 64, 0, 67, 0, 69, 0, 71, 74, 0, 71, 0, 69, 0, 67, 0], bass: [40, 40, 52, 40, 40, 40, 52, 40, 36, 36, 48, 36, 36, 36, 48, 36, 43, 43, 55, 43, 43, 43, 55, 43, 38, 38, 50, 38, 47, 47, 45, 43] },
  };

  const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'jump', KeyX: 'shoot', KeyF: 'shoot' };

  // opts: level (start here), once (stop after one level), exit {label, go}
  function mount(host, game, opts = {}) {
    const canvas = h('canvas', { class: 'screen', width: U.VW, height: U.VH, tabindex: 0, 'aria-label': 'Game: ' + game.title });
    const over = h('div', { class: 'over', hidden: true });
    const say = h('p', { class: 'say', role: 'status', hidden: true });
    const pads = h('div', { class: 'pads' });
    const muteBtn = h('button', { type: 'button', class: 'btn small', onclick: () => { muted = !muted; audio(); try { localStorage.setItem('unblocked-games-muted', muted ? '1' : '0'); } catch { } muteBtn.textContent = muted ? 'Sound on' : 'Sound off'; canvas.focus(); } }, muted ? 'Sound on' : 'Sound off');
    const pauseBtn = h('button', { type: 'button', class: 'btn small', onclick: () => togglePause() }, 'Pause');
    const wrap = h('div', { class: 'player' }, h('div', { class: 'stage' }, canvas, say, over), pads,
      h('div', { class: 'player-bar' }, h('span', { class: 'keys' }, controls(game)), pauseBtn,
        h('button', { type: 'button', class: 'btn small', onclick: () => begin(index) }, 'Restart level'), muteBtn));
    host.append(wrap);
    const c = canvas.getContext('2d');
    const inp = {}, held = new Set();
    let index = opts.level || 0, run, raf = 0, last = 0, acc = 0, total = 0, paused = true, started = false, sayTimer = 0, beat = 0, beatAt = 0, dead = false;

    function talk(text) {
      clearTimeout(sayTimer); say.textContent = text; say.hidden = !text;
      if (text) sayTimer = setTimeout(() => { say.hidden = true; }, 4500);
    }
    function begin(i) {
      index = i; run = new U.Game(game, i, (name, text) => name === 'say' ? talk(text) : SOUND[name] && SOUND[name]());
      for (const k in inp) inp[k] = false;
      held.clear(); acc = 0; talk(''); over.hidden = true; paused = false; pauseBtn.textContent = 'Pause'; started = true;
      talk(game.levels[i].hint); canvas.focus({ preventScroll: true });
    }
    function card(title, text, ...buttons) {
      over.replaceChildren(h('div', { class: 'over-in' }, h('h2', null, title), text && h('p', null, text), h('div', { class: 'row' }, buttons)));
      over.hidden = false; const b = over.querySelector('button'); if (b) b.focus({ preventScroll: true });
    }
    const button = (label, go, main = true) => h('button', { type: 'button', class: 'btn' + (main ? ' main' : ''), onclick: go }, label);
    const exit = () => opts.exit && button(opts.exit.label, opts.exit.go, false);
    function togglePause(on = !paused) {
      if (!started || run.state !== 'play' || on === paused) return;
      paused = on; pauseBtn.textContent = on ? 'Keep playing' : 'Pause';
      if (on) card('Paused', '', button('Keep playing', () => togglePause(false)), exit()); else { over.hidden = true; canvas.focus({ preventScroll: true }); }
    }
    function finished() {
      const won = run.state === 'win', more = index + 1 < game.levels.length;
      paused = true;
      if (!won) return card(run.why, 'So close. Give it another go.', button('Try again', () => begin(index)), exit());
      const score = total + run.score;
      if (more && !opts.once) return card('Level ' + (index + 1) + ' done!', 'Score so far: ' + score, button('Next level', () => { total = score; begin(index + 1); }), exit());
      if (U.won && !opts.once) U.won();
      card('You win!', 'Final score: ' + score, button('Play again', () => { total = 0; begin(opts.level || 0); }), exit());
    }
    function frame(now) {
      if (dead) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(100, now - last); last = now;
      const scale = Math.max(1, Math.min(1.6, canvas.clientWidth * devicePixelRatio / U.VW)), w = Math.round(U.VW * scale);
      if (canvas.width !== w) { canvas.width = w; canvas.height = Math.round(U.VH * scale); }
      c.setTransform(canvas.width / U.VW, 0, 0, canvas.height / U.VH, 0, 0);
      if (!paused) {
        acc += dt;
        for (let n = 0; acc >= 1000 / 60 && n < 6; n++) { acc -= 1000 / 60; run.step(inp); }
        const song = SONGS[game.rules.music];
        if (song && run.state === 'play' && now >= beatAt) {
          const i = beat++ % song.lead.length; beatAt = Math.max(beatAt + song.ms, now);
          if (song.lead[i]) tone(N(song.lead[i]), N(song.lead[i]), .15, 'square', .016);
          if (song.bass[i]) tone(N(song.bass[i]), N(song.bass[i]), .2, 'triangle', .05);
        }
        if (run.state !== 'play') { paused = true; setTimeout(() => { if (!dead && run.state !== 'play') finished(); }, 650); }
      }
      run.draw(c);
    }
    const press = (k, on) => { if (on) audio(); inp[k] = on; if (k === 'u' && game.mode !== 'maze') inp.jump = on || held.has('Space'); };
    function key(e) {
      if (e.target.closest && e.target.closest('input,textarea,select,dialog')) return;
      const on = e.type === 'keydown';
      if (on && e.code === 'KeyP' && !e.repeat) return togglePause();
      if (on && e.code === 'KeyR' && !e.repeat && started) return begin(index);
      const k = KEYS[e.code];
      if (!k || e.ctrlKey || e.metaKey) return;
      if (paused && on) return;           // let Space and arrows work on the menu buttons
      e.preventDefault(); on ? held.add(e.code) : held.delete(e.code);
      press(k, Object.entries(KEYS).some(([code, v]) => v === k && held.has(code)));
    }
    const blur = () => { held.clear(); for (const k in inp) inp[k] = false; if (started) togglePause(true); };
    const hide = () => { if (document.hidden) blur(); };
    addEventListener('keydown', key); addEventListener('keyup', key); addEventListener('blur', blur); document.addEventListener('visibilitychange', hide);

    if (game.mode === 'dash' || game.mode === 'fly') {
      canvas.addEventListener('pointerdown', e => { e.preventDefault(); canvas.focus({ preventScroll: true }); if (!paused) press('jump', true); });
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) canvas.addEventListener(ev, () => press('jump', false));
    }
    const pad = (k, label, cls) => {
      const b = h('button', { type: 'button', class: 'pad ' + cls, 'aria-label': label }, label);
      b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); press(k, true); });
      for (const ev of ['pointerup', 'pointercancel']) b.addEventListener(ev, () => press(k, false));
      b.addEventListener('contextmenu', e => e.preventDefault());
      return b;
    };
    const shoots = game.rules.shoot || game.levels.some(L => (L.magic || []).some(m => m.then === 'blaster'));
    if (game.mode === 'jump' || game.mode === 'maze') pads.append(h('div', { class: 'pad-set' }, pad('l', 'Left', 'a'), game.mode === 'maze' && h('div', { class: 'pad-col' }, pad('u', 'Up', 'b'), pad('d', 'Down', 'b')), pad('r', 'Right', 'a')));
    pads.append(h('div', { class: 'pad-set' }, shoots && pad('shoot', 'Shoot', 'a'), game.mode !== 'maze' && pad('jump', game.mode === 'fly' ? 'Flap' : 'Jump', 'a')));

    run = new U.Game(game, index);
    raf = requestAnimationFrame(frame);
    if (opts.auto) { audio(); begin(index); }
    else card(game.title, U.GOALS[game.rules.goal], button('Play', () => { audio(); begin(index); }));
    return () => {
      dead = true; cancelAnimationFrame(raf); clearTimeout(sayTimer); wrap.remove();
      removeEventListener('keydown', key); removeEventListener('keyup', key); removeEventListener('blur', blur); document.removeEventListener('visibilitychange', hide);
    };
  }

  function controls(g) {
    const move = { jump: 'Arrow keys to move, Space to jump', maze: 'Arrow keys to walk', dash: 'Space or click to jump', fly: 'Space or click to flap' }[g.mode];
    return move + (g.rules.shoot ? ', X to shoot' : '') + '. P to pause.';
  }

  U.mountPlayer = mount;
})();
