// The game maker.
(function () {
  const U = window.UG, S = U.store, h = U.h, T = U.T;

  const SIZES = [['25x14', 'One screen'], ['60x14', 'Long'], ['100x14', 'Very long'], ['25x28', 'Tall'], ['50x28', 'Big square']];
  const GIANT = [['200x14', 'Giant long'], ['100x42', 'Giant square'], ['30x60', 'Giant tower']];

  // The 16 x 16 drawing box. copy() gives a canvas to start from.
  U.pixels = ({ title, art: first, copy: source, save }) => {
      let art = (first || '.'.repeat(256)).split(''), col = 4, down = false, mirror = false;
      const cv = h('canvas', { width: 320, height: 320, class: 'pixels', 'aria-label': 'Drawing grid' }), c = cv.getContext('2d');
      const show = () => { for (let i = 0; i < 256; i++) { const x = i % 16, y = i >> 4; c.fillStyle = art[i] === '.' ? ((x + y) % 2 ? '#e4e8f3' : '#f4f6fb') : U.PALETTE[parseInt(art[i], 16)]; c.fillRect(x * 20, y * 20, 20, 20); } };
      const dot = e => { const r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 16), y = Math.floor((e.clientY - r.top) / r.height * 16); if (x < 0 || y < 0 || x > 15 || y > 15) return; const v = col < 0 ? '.' : col.toString(16); art[y * 16 + x] = v; if (mirror) art[y * 16 + 15 - x] = v; show(); };
      cv.addEventListener('pointerdown', e => { down = true; cv.setPointerCapture(e.pointerId); dot(e); });
      cv.addEventListener('pointermove', e => { if (down) dot(e); }); cv.addEventListener('pointerup', () => { down = false; }); cv.addEventListener('pointercancel', () => { down = false; });
      const colors = h('div', { class: 'swatches' });
      const showColors = () => colors.replaceChildren(...U.PALETTE.map((p, i) => h('button', { type: 'button', class: 'swatch', style: 'background:' + p, 'aria-label': 'Color ' + (i + 1), 'aria-pressed': String(col === i), onclick: () => { col = i; showColors(); } })), h('button', { type: 'button', class: 'btn small', 'aria-pressed': String(col < 0), onclick: () => { col = -1; showColors(); } }, 'Eraser'));
      // Copies the built-in picture in, snapped to our 16 colors.
      const copy = () => {
        const s = h('canvas', { width: 16, height: 16 }), sc = s.getContext('2d'); sc.drawImage(source(), 0, 0, 16, 16);
        const px = sc.getImageData(0, 0, 16, 16).data, rgb = U.PALETTE.map(p => [1, 3, 5].map(i => parseInt(p.slice(i, i + 2), 16)));
        art = Array.from({ length: 256 }, (_, i) => { if (px[i * 4 + 3] < 128) return '.'; let best = 0, bd = 1e9; rgb.forEach((q, k) => { const d = q.reduce((a, v, j) => a + (v - px[i * 4 + j]) ** 2, 0); if (d < bd) { bd = d; best = k; } }); return best.toString(16); }); show();
      };
      const d = h('dialog', { class: 'dialog', onclose: () => { const ok = d.returnValue === 'yes'; d.remove(); if (!ok) return; const a = art.join(''); save(/^\.+$/.test(a) ? '' : a); } },
        h('form', { method: 'dialog' }, h('h2', null, 'Draw: ' + title), cv, colors,
          h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn small', onclick: copy }, 'Start from the normal look'), h('button', { type: 'button', class: 'btn small', onclick: () => { art = Array(256).fill('.'); show(); } }, 'Clear')),
          h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: e => { mirror = e.target.checked; } }), 'Mirror both sides'),
          h('div', { class: 'row end' }, h('button', { class: 'btn', value: 'no' }, 'Cancel'), h('button', { class: 'btn main', value: 'yes' }, 'Use it'))));
      showColors(); if (first) show(); else copy(); document.body.append(d); d.showModal();
  };

  // Draw and fill: takes the squares someone drew over, joins the ends, and gives back every square of the solid shape.
  U.solid = path => {
    const xs = path.map(p => p[0]), ys = path.map(p => p[1]), x0 = Math.min(...xs) - 1, y0 = Math.min(...ys) - 1, w = Math.max(...xs) - x0 + 2, hh = Math.max(...ys) - y0 + 2;
    const mark = new Uint8Array(w * hh);   // 1 is the outline, 2 is outside it
    path.forEach(([ax, ay], i) => { const [bx, by] = path[(i + 1) % path.length], n = Math.max(Math.abs(bx - ax), Math.abs(by - ay), 1); for (let k = 0; k <= n; k++) mark[(Math.round(ay + (by - ay) * k / n) - y0) * w + Math.round(ax + (bx - ax) * k / n) - x0] = 1; });
    const todo = [[0, 0]];
    while (todo.length) { const [x, y] = todo.pop(); if (x < 0 || y < 0 || x >= w || y >= hh || mark[y * w + x]) continue; mark[y * w + x] = 2; todo.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
    const out = []; mark.forEach((v, i) => { if (v !== 2) out.push([i % w + x0, Math.floor(i / w) + y0]); });
    return out;
  };

  function mountEditor(main, draft) {
    const g = draft.game, pro = S.staff() || !S.online, lim = pro ? S.LIMITS.pro : S.LIMITS.basic;
    let li = 0, piece = '#', tool = 'draw', dirty = false, saveTimer = 0, stopTest = null, dead = false;
    const undo = [], redo = [];
    const L = () => g.levels[li];

    /* ---------- saving and undo ---------- */
    const state = h('span', { class: 'saved' }, 'Saved');
    const snap = () => JSON.stringify(g);
    let before = snap();
    function saveNow() {
      clearTimeout(saveTimer);
      if (!dirty) return;
      dirty = false; draft.changed = !!draft.live;
      state.textContent = S.saveDraft(draft) ? 'Saved' : 'Not saved! This browser is full.';
    }
    function changed(redraw = true) {
      const now = snap();
      if (now !== before) { undo.push(before); if (undo.length > 60) undo.shift(); redo.length = 0; before = now; dirty = true; state.textContent = 'Saving…'; clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 500); }
      if (redraw) paint();
      undoBtn.disabled = !undo.length; redoBtn.disabled = !redo.length;
    }
    function travel(from, to) {
      if (!from.length) return;
      to.push(before); before = from.pop();
      for (const k of Object.keys(g)) delete g[k];
      Object.assign(g, JSON.parse(before));
      li = Math.min(li, g.levels.length - 1);
      undoBtn.disabled = !undo.length; redoBtn.disabled = !redo.length; nameBox.value = g.title || '';
      dirty = true; saveNow(); full();
    }
    const undoBtn = h('button', { type: 'button', class: 'btn small', disabled: true, onclick: () => travel(undo, redo) }, 'Undo');
    const redoBtn = h('button', { type: 'button', class: 'btn small', disabled: true, onclick: () => travel(redo, undo) }, 'Redo');

    /* ---------- the drawing board ---------- */
    const board = h('canvas', { class: 'board', 'aria-label': 'Level map. Pick a piece, then click to place it.' }), bc = board.getContext('2d');
    const scroller = h('div', { class: 'scroller' }, board);
    let drag = null, zoom = 1, queued = false;
    function paint() {
      if (queued) return; queued = true;
      requestAnimationFrame(() => {
        queued = false; if (dead) return;
        const l = L(), W = l.w * T, H = l.h * T;
        if (board.width !== W || board.height !== H) { board.width = W; board.height = H; }
        fit();
        U.drawMap(bc, g, l, true);
        if (drag && drag.path) { bc.fillStyle = 'rgba(255,210,63,.6)'; for (const [x, y] of U.solid(drag.path)) bc.fillRect(x * T, y * T, T, T); }
        if (drag && drag.box) {
          const [x0, y0, x1, y1] = rect(drag); bc.fillStyle = 'rgba(255,210,63,.45)'; bc.strokeStyle = U.INK; bc.lineWidth = 2;
          bc.fillRect(x0 * T, y0 * T, (x1 - x0 + 1) * T, (y1 - y0 + 1) * T); bc.strokeRect(x0 * T, y0 * T, (x1 - x0 + 1) * T, (y1 - y0 + 1) * T);
        }
      });
    }
    function fit() {
      const l = L();
      zoom = Math.max(.6, Math.min(1.25, (scroller.clientHeight - 18) / (Math.min(l.h, 18) * T)));
      board.style.width = l.w * T * zoom + 'px'; board.style.height = l.h * T * zoom + 'px';
    }
    const rect = d => [Math.min(d.x0, d.x), Math.min(d.y0, d.y), Math.max(d.x0, d.x), Math.max(d.y0, d.y)];
    const at = e => { const r = board.getBoundingClientRect(), l = L(); return [Math.max(0, Math.min(l.w - 1, Math.floor((e.clientX - r.left) / r.width * l.w))), Math.max(0, Math.min(l.h - 1, Math.floor((e.clientY - r.top) / r.height * l.h)))]; };
    function put(cells, x, y, ch) {
      const l = L();
      if (ch === 'P') for (let i = 0; i < cells.length; i++) if (cells[i] === 'P') cells[i] = '.';
      cells[y * l.w + x] = ch;
    }
    function edit(fn) { const cells = L().cells.split(''); fn(cells); L().cells = cells.join(''); paint(); }
    function line(x0, y0, x1, y1, fn) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) fn(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n)); }

    board.addEventListener('contextmenu', e => e.preventDefault());
    board.addEventListener('pointerdown', e => {
      if (tool === 'move' || e.button === 1) { drag = { pan: true, sx: e.clientX, sy: e.clientY, l: scroller.scrollLeft, t: scroller.scrollTop }; board.setPointerCapture(e.pointerId); e.preventDefault(); return; }
      e.preventDefault(); board.setPointerCapture(e.pointerId);
      const [x, y] = at(e), ch = tool === 'erase' || e.button === 2 ? '.' : piece;
      if (tool === 'fill' && e.button !== 2) {
        edit(cells => {
          const l = L(), from = cells[y * l.w + x];
          if (ch === 'P') return put(cells, x, y, ch);
          if (from === ch) return;
          const todo = [[x, y]];
          while (todo.length) { const [a, b] = todo.pop(); if (a < 0 || b < 0 || a >= l.w || b >= l.h || cells[b * l.w + a] !== from) continue; cells[b * l.w + a] = ch; todo.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); }
        });
        return changed();
      }
      drag = { ch, x0: x, y0: y, x, y, box: tool === 'box' && ch !== 'P' && e.button !== 2 };
      if (tool === 'shape' && ch !== 'P') drag.path = [[x, y]];
      if (!drag.box && !drag.path) edit(c => put(c, x, y, ch)); else paint();
    });
    board.addEventListener('pointermove', e => {
      if (!drag) return;
      if (drag.pan) { scroller.scrollLeft = drag.l - (e.clientX - drag.sx); scroller.scrollTop = drag.t - (e.clientY - drag.sy); return; }
      const [x, y] = at(e); if (x === drag.x && y === drag.y) return;
      if (drag.path) drag.path.push([x, y]); else if (!drag.box) edit(c => line(drag.x, drag.y, x, y, (a, b) => put(c, a, b, drag.ch)));
      drag.x = x; drag.y = y; paint();
    });
    const drop = e => {
      const d = drag; drag = null; if (!d || d.pan) return;
      if (d.path) { if (e.type === 'pointercancel') return paint(); edit(c => { for (const [x, y] of U.solid(d.path)) if (c[y * L().w + x] !== 'P') put(c, x, y, d.ch); }); }
      if (d.box) edit(c => { const [x0, y0, x1, y1] = rect(d); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(c, x, y, d.ch); });
      changed();
    };
    board.addEventListener('pointerup', drop); board.addEventListener('pointercancel', drop);

    /* ---------- pieces and tools ---------- */
    const palette = h('div', { class: 'palette' }), tip = h('p', { class: 'tip' }), toolRow = h('div', { class: 'tools', role: 'group', 'aria-label': 'Tools' }), tabs = h('div', { class: 'tabs' }), panel = h('div', { class: 'panel' });
    function icon(ch) { const cv = h('canvas', { width: 64, height: 64, 'aria-hidden': 'true' }); cv.getContext('2d').drawImage(U.sprite(ch === '#' ? '#top' : ch, g, L().theme), 0, 0); return cv; }
    const usable = t => t.where === 'all' || g.mode !== 'maze';
    function drawPalette() {
      if (!usable(U.TILES.find(t => t.ch === piece))) piece = '#';
      const groups = [...new Set(U.TILES.map(t => t.group))];
      palette.replaceChildren(...groups.map(name => h('section', null, h('h3', null, name), h('div', { class: 'pieces' },
        U.TILES.filter(t => t.group === name && usable(t)).map(t => h('button', { type: 'button', class: 'piece', title: t.name, 'aria-label': t.name, 'aria-pressed': String(t.ch === piece && tool !== 'erase'), onclick: () => { piece = t.ch; if (tool === 'erase' || tool === 'move') tool = 'draw'; drawPalette(); } }, icon(t.ch)))))));
      const t = U.TILES.find(t => t.ch === piece);
      tip.replaceChildren(h('b', null, t.name + '. '), tool === 'shape' ? 'Draw around a shape and let go. It fills up with this. ' : t.tip + ' ', piece === 'm' || piece === 'v' ? '' : h('button', { type: 'button', class: 'link', onclick: () => drawArt(t) }, g.art[piece] ? 'Change your drawing' : 'Draw your own look'));
      toolRow.replaceChildren(...[['draw', 'Paint'], ['shape', 'Draw and fill'], ['box', 'Box'], ['fill', 'Fill'], ['erase', 'Delete'], ['move', 'Move']].map(([k, label]) => h('button', { type: 'button', class: 'btn small', 'aria-pressed': String(tool === k), onclick: () => { tool = k; board.style.cursor = k === 'move' ? 'grab' : 'crosshair'; drawPalette(); } }, label)), undoBtn, redoBtn);
    }

    /* ---------- levels ---------- */
    function drawTabs() {
      tabs.replaceChildren(...g.levels.map((_, i) => h('button', { type: 'button', class: 'btn small', 'aria-pressed': String(i === li), onclick: () => { li = i; full(); } }, 'Level ' + (i + 1))),
        g.levels.length < lim.levels && h('button', { type: 'button', class: 'btn small', onclick: () => { const l = L(); g.levels.push(U.TEMPLATES.empty(g.mode, l.w, l.h, l.theme)); li = g.levels.length - 1; changed(); full(); } }, 'Add a level') || '',
        g.levels.length > 1 ? h('button', { type: 'button', class: 'btn small', onclick: () => { g.levels.splice(li, 1); li = Math.max(0, li - 1); changed(); full(); U.toast('Level removed. Press Undo to get it back.'); } }, 'Remove level ' + (li + 1)) : '');
    }
    function resize(w, hh) {
      const l = L(), out = Array(w * hh).fill('.');
      // Keep the bottom-left corner where it is.
      for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const oy = y + l.h - hh; if (oy >= 0 && oy < l.h && x < l.w) out[y * w + x] = l.cells[oy * l.w + x]; }
      // Longer levels carry the floor on.
      if (g.mode !== 'maze') for (let y = 0; y < hh; y++) for (let x = l.w; x < w; x++) { const e = out[y * w + l.w - 1]; if (y >= hh - 2 && '#~i'.includes(e)) out[y * w + x] = e; }
      Object.assign(l, { w, h: hh, cells: out.join('') });
    }

    /* ---------- settings ---------- */
    const select = (label, value, options, set) => h('label', null, label, h('select', { onchange: e => { set(e.target.value); changed(); full(); } }, options.map(([v, n]) => h('option', { value: v, selected: v === value }, n))));
    const names = o => Object.entries(o).map(([k, v]) => [k, v.name || v]);
    const slider = (label, value, min, max, step, show, set) => { const out = h('output', null, show(value)); return h('label', null, h('span', { class: 'split' }, label, out), h('input', { type: 'range', min, max, step, value: String(value), oninput: e => { out.textContent = show(+e.target.value); }, onchange: e => { set(+e.target.value); changed(); } })); };
    const check = (label, value, set) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: value, onchange: e => { set(e.target.checked); changed(); } }), label);
    const pct = v => Math.round(v * 100) + '%';

    function drawPanel() {
      const r = g.rules, l = L(), size = l.w + 'x' + l.h, sizes = pro ? SIZES.concat(GIANT) : SIZES;
      const secs = [[0, 'No limit'], [30, '30 seconds'], [60, '1 minute'], [90, '1 and a half minutes'], [120, '2 minutes'], [180, '3 minutes'], [300, '5 minutes']];
      const timeOpts = (r.goal === 'survive' ? secs.slice(1) : secs).map(([v, n]) => [String(v), n]);
      panel.replaceChildren(
        h('section', null, h('h3', null, 'The game'),
          select('Kind of game', g.mode, names(U.MODES), v => { g.mode = v; }),
          select('How to win', r.goal, names(U.GOALS), v => { r.goal = v; if (v === 'survive' && !r.time) r.time = 30; }),
          select(r.goal === 'survive' ? 'Stay alive for' : 'Time limit', String(r.time), timeOpts, v => { r.time = +v; }),
          select('Hearts', String(r.hearts), [['0', 'Never run out'], ['1', '1'], ['2', '2'], ['3', '3'], ['5', '5'], ['7', '7'], ['9', '9']], v => { r.hearts = +v; }),
          select('Music', r.music, [['none', 'None'], ['happy', 'Happy'], ['spooky', 'Spooky'], ['action', 'Action']], v => { r.music = v; })),
        h('section', null, h('h3', null, 'The hero'),
          h('div', { class: 'heroes', role: 'group', 'aria-label': 'Hero' }, Object.entries(U.HEROES).map(([k, n]) => { const cv = h('canvas', { width: 64, height: 64, 'aria-hidden': 'true' }); cv.getContext('2d').drawImage(U.sprite('P', { ...g, hero: k, art: {} }, l.theme), 0, 0); return h('button', { type: 'button', class: 'piece', title: n, 'aria-label': n, 'aria-pressed': String(g.hero === k && !g.art.P), onclick: () => { g.hero = k; delete g.art.P; changed(); full(); } }, cv); })),
          h('div', { class: 'swatches', role: 'group', 'aria-label': 'Hero color' }, ['#ff5d3c', '#ff8a3c', '#ffd23f', '#8fdc4b', '#2f9e57', '#4fd6e0', '#2b6fe8', '#c9b6ff', '#ff7fb5', '#ffffff'].map(c => h('button', { type: 'button', class: 'swatch', style: 'background:' + c, 'aria-label': 'Color ' + c, 'aria-pressed': String(g.color === c), onclick: () => { g.color = c; changed(); full(); } }))),
          h('button', { type: 'button', class: 'btn small', onclick: () => drawArt(U.TILES[0]) }, g.art.P ? 'Change your drawing' : 'Draw your own hero'),
          slider('Speed', r.speed, .5, 2, .1, pct, v => { r.speed = v; }),
          g.mode !== 'maze' && slider('Gravity', r.gravity, .4, 1.8, .1, pct, v => { r.gravity = v; }),
          check('Has a blaster (X to shoot)', r.shoot, v => { r.shoot = v; }),
          g.mode !== 'maze' && g.mode !== 'fly' && check('Can jump twice', r.doubleJump, v => { r.doubleJump = v; })),
        h('section', null, h('h3', null, 'Level ' + (li + 1)),
          select('Place', l.theme, names(U.THEMES), v => { l.theme = v; }),
          select('Size', size, sizes.some(s => s[0] === size) ? sizes : [[size, 'Custom'], ...sizes], v => { const [w, hh] = v.split('x').map(Number); resize(w, hh); }),
          h('label', null, 'Message at the start', h('input', { type: 'text', maxlength: 120, value: l.hint, placeholder: 'Watch out for the lava!', onchange: e => { l.hint = e.target.value; changed(); } }))),
        pro && magicPanel(l));
    }
    function magicPanel(l) {
      l.magic = l.magic || [];
      const row = (m, i) => h('li', null,
        h('label', null, 'When', h('select', { onchange: e => { m.when = e.target.value; m.n = U.WHENS[m.when].n || 1; changed(); drawPanel(); } }, names(U.WHENS).map(([v, n]) => h('option', { value: v, selected: v === m.when }, n)))),
        U.WHENS[m.when].n && h('label', null, 'How many', h('input', { type: 'number', min: 1, max: 999, value: String(m.n), onchange: e => { m.n = Math.max(1, Math.min(999, Math.round(+e.target.value) || 1)); e.target.value = m.n; changed(); } })),
        h('label', null, 'Then', h('select', { onchange: e => { m.then = e.target.value; changed(); drawPanel(); } }, names(U.THENS).map(([v, n]) => h('option', { value: v, selected: v === m.then }, n)))),
        U.THENS[m.then].text && h('label', null, 'Message', h('input', { type: 'text', maxlength: 120, value: m.text, onchange: e => { m.text = e.target.value; changed(); } })),
        h('button', { type: 'button', class: 'btn small', onclick: () => { l.magic.splice(i, 1); changed(); drawPanel(); } }, 'Remove rule'));
      return h('section', { class: 'magic' }, h('h3', null, 'Magic rules'), h('p', null, 'Only the owner and verified admins have these. Each rule happens once in this level.'),
        h('ol', null, l.magic.map(row)),
        l.magic.length < 12 && h('button', { type: 'button', class: 'btn small', onclick: () => { l.magic.push({ when: 'coins', n: 5, then: 'doors', text: '' }); changed(); drawPanel(); } }, 'Add a magic rule'));
    }

    /* ---------- draw your own look ---------- */
    function drawArt(t) {
      U.pixels({ title: t.name, art: g.art[t.ch], copy: () => U.sprite(t.ch === '#' ? '#top' : t.ch, { ...g, art: {} }, L().theme), save: a => { if (a) g.art[t.ch] = a; else delete g.art[t.ch]; changed(); full(); } });
    }

    /* ---------- testing and publishing ---------- */
    const work = h('div', { class: 'work' }), test = h('div', { class: 'testing', hidden: true });
    function runTest() {
      if (!L().cells.includes('P')) return U.toast('Put a hero start in this level first.');
      saveNow(); work.hidden = true; test.hidden = false;
      const back = () => { if (stopTest) stopTest(); stopTest = null; test.replaceChildren(); test.hidden = true; work.hidden = false; testBtn.textContent = 'Test it'; testBtn.onclick = null; testGo = runTest; paint(); };
      const stage = h('div'); test.append(stage);
      stopTest = U.mountPlayer(stage, S.clean(g, pro), { level: li, auto: true, exit: { label: 'Back to building', go: back } });
      testBtn.textContent = 'Back to building'; testGo = back;
    }
    let testGo = runTest;
    const testBtn = h('button', { type: 'button', class: 'btn', onclick: () => testGo() }, 'Test it');

    function publish() {
      const bad = S.problems({ ...g, levels: g.levels.map(l => ({ magic: [], ...l })) });
      if (!pro && g.levels.some(l => l.w * l.h > lim.cells || (l.magic || []).length)) bad.push('This game uses admin powers. Sign in as an admin to publish it.');
      const title = h('input', { required: true, maxlength: 40, value: g.title, placeholder: 'Super Cat Jump' }), author = h('input', { maxlength: 24, value: g.author || S.me.name || '', placeholder: 'A nickname, not your real name' }), about = h('textarea', { maxlength: 200, rows: 3, value: g.about });
      const err = h('p', { class: 'err', role: 'alert' });
      const go = h('button', { class: 'btn main' }, draft.live ? 'Update game' : 'Publish');
      const d = h('dialog', { class: 'dialog', onclose: () => d.remove() }, bad.length
        ? h('form', { method: 'dialog' }, h('h2', null, 'Almost ready'), h('ul', null, bad.map(b => h('li', null, b))), h('div', { class: 'row end' }, h('button', { class: 'btn main' }, 'Keep building')))
        : h('form', { class: 'form', onsubmit: async e => {
          e.preventDefault(); if (!title.value.trim()) { err.textContent = 'Give your game a name.'; return; }
          g.title = title.value.trim(); g.author = author.value.trim(); g.about = about.value.trim(); nameBox.value = g.title; changed(); saveNow();
          go.disabled = true; err.textContent = '';
          try { const id = await S.publish(draft); d.close(); U.toast(S.online ? 'Your game is live. Everyone can play it!' : 'Published in this browser.'); location.hash = '#/play/' + id; } catch (x) { err.textContent = x.message; go.disabled = false; }
        } }, h('h2', null, draft.live ? 'Update your game' : 'Publish your game'), h('label', null, 'Name of the game', title), h('label', null, 'Made by', author), h('label', null, 'What is it about?', about), err,
          h('p', { class: 'small-text' }, S.online ? 'Anyone who opens the site can play it.' : 'The site isn\'t connected to Supabase yet, so only this browser will see it.'),
          h('div', { class: 'row end' }, h('button', { type: 'button', class: 'btn', onclick: () => d.close() }, 'Cancel'), go)));
      document.body.append(d); d.showModal();
    }

    /* ---------- put it together ---------- */
    const nameBox = h('input', { class: 'name', maxlength: 40, value: g.title, placeholder: 'Name your game', 'aria-label': 'Name of your game', onchange: e => { g.title = e.target.value.trim(); changed(false); } });
    U.tools.replaceChildren(nameBox, state, h('a', { class: 'btn', href: '#/mine' }, 'My games'), testBtn, h('button', { type: 'button', class: 'btn main', onclick: publish }, 'Publish'));
    function full() { drawPalette(); drawTabs(); drawPanel(); paint(); }
    work.append(h('aside', { class: 'left', 'aria-label': 'Pieces' }, palette), h('div', { class: 'middle' }, toolRow, tip, scroller, tabs), h('aside', { class: 'right', 'aria-label': 'Settings' }, panel));
    main.replaceChildren(h('h1', { class: 'sr' }, 'Game maker'), work, test);
    full();
    const keys = e => {
      if (!test.hidden || e.target.closest('input,textarea,select,dialog') || !(e.ctrlKey || e.metaKey)) return;
      if (e.code === 'KeyZ') { e.preventDefault(); e.shiftKey ? travel(redo, undo) : travel(undo, redo); }
      if (e.code === 'KeyY') { e.preventDefault(); travel(redo, undo); }
    };
    addEventListener('keydown', keys); addEventListener('resize', paint); addEventListener('pagehide', saveNow);
    // The first scroll puts tall levels at the bottom, where the hero starts.
    requestAnimationFrame(() => { if (g.mode !== 'maze') scroller.scrollTop = scroller.scrollHeight; });
    return () => { saveNow(); dead = true; if (stopTest) stopTest(); removeEventListener('keydown', keys); removeEventListener('resize', paint); removeEventListener('pagehide', saveNow); };
  }

  U.mountEditor = mountEditor;
})();
