// Games uploaded from other sites, and the visit counts under each game.
(function () {
  const U = window.UG, h = U.h, S = U.store, MAX = 4000000, COLS = 'id,title,author,about,kind,status';
  const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

  /* ---------- playing an uploaded game ---------- */

  // The game runs in a sealed box: it can't see this site, your saves or an admin's sign-in, and can't open windows.
  // Sealed pages have no saved data of their own, so games that expect it get a pretend one.
  const HELP = '<script>(function(){function box(){var m={};return{getItem:function(k){return Object.prototype.hasOwnProperty.call(m,k)?m[k]:null},setItem:function(k,v){m[k]=String(v)},removeItem:function(k){delete m[k]},clear:function(){m={}},key:function(i){return Object.keys(m)[i]||null},get length(){return Object.keys(m).length}}}["localStorage","sessionStorage"].forEach(function(n){try{window[n].length}catch(e){try{Object.defineProperty(window,n,{value:box(),configurable:true})}catch(x){}}})})()<\/script>';
  const ready = html => { const m = /^\s*<!doctype[^>]*>/i.exec(html); return m ? m[0] + HELP + html.slice(m[0].length) : HELP + html; };
  function frame(kind, body, title) {
    const f = h('iframe', { class: 'upload-frame', title, allow: 'autoplay; fullscreen; gamepad' });
    if (kind === 'scratch') { f.setAttribute('sandbox', 'allow-scripts allow-same-origin'); f.src = 'https://scratch.mit.edu/projects/' + encodeURIComponent(body) + '/embed'; }
    else { f.setAttribute('sandbox', 'allow-scripts allow-pointer-lock'); f.srcdoc = ready(body); }
    return f;
  }
  function mount(host, kind, body, title) {
    let f = frame(kind, body, title); const stage = h('div', { class: 'stage' }, f), small = (t, fn) => h('button', { type: 'button', class: 'btn small', onclick: fn }, t);
    const wrap = h('div', { class: 'player' }, stage, h('div', { class: 'player-bar' }, h('span', { class: 'keys' }, 'Click the game first if the keys don\'t work.'), small('Restart', () => { const n = frame(kind, body, title); f.replaceWith(n); f = n; }), f.requestFullscreen && small('Full screen', () => f.requestFullscreen().catch(() => { }))));
    host.append(wrap); return () => wrap.remove();
  }
  function cover(title) {
    return (c, w, hh) => {
      let n = 7; for (const ch of title) n = (n * 31 + ch.codePointAt(0)) % 360;
      c.fillStyle = 'hsl(' + n + ' 60% 38%)'; c.fillRect(0, 0, w, hh); c.fillStyle = 'hsl(' + (n + 40) % 360 + ' 75% 58%)';
      for (let i = 0; i < 5; i++) { c.beginPath(); c.arc((n * (i + 3) * 17) % w, (n * (i + 2) * 23) % hh, 26 + i * 14, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(20,18,58,.55)'; c.fillRect(0, hh * .28, w, hh * .44); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      let size = 54; do { c.font = size + 'px Lilita One, sans-serif'; size -= 3; } while (c.measureText(title).width > w - 50 && size > 16); c.fillText(title, w / 2, hh / 2);
    };
  }
  const game = r => ({ id: 'u-' + r.id, upload: r.id, custom: true, title: r.title, author: r.author, about: r.about, status: r.status, mode: 'jump', kind: r.kind === 'scratch' ? 'Scratch game' : 'Uploaded game', cover: cover(r.title), mountGame: r.body && (host => mount(host, r.kind, r.body, r.title)) });
  async function list(q = '') {
    if (!S.db) return [];
    const s = q.toLowerCase(); return must(await S.db.from('uploads').select(COLS).eq('status', 'live').order('created_at', { ascending: false }).limit(200)).map(game).filter(g => (g.title + ' ' + g.about).toLowerCase().includes(s));
  }
  async function load(id) { if (!S.db || !/^[0-9a-f-]{36}$/.test(id)) return null; const r = must(await S.db.from('uploads').select(COLS + ',body').eq('id', id).maybeSingle()); return r && game(r); }

  async function setLive(id, on) { if (!must(await S.db.from('uploads').update({ status: on ? 'live' : 'waiting' }).eq('id', id).select('id')).length) throw new Error('That didn\'t work. Sign in again and retry.'); }
  async function remove(id, title) {
    if (!await U.ask('Delete this game?', '"' + title + '" will be gone for good.', 'Delete it')) return false;
    if (!must(await S.db.from('uploads').delete().eq('id', id).select('id')).length) throw new Error('That didn\'t work. Sign in again and retry.');
    U.toast('Game deleted.'); return true;
  }
  const small = (t, fn, main) => h('button', { type: 'button', class: 'btn small' + (main ? ' main' : ''), onclick: () => U.tryIt(fn) }, t);
  const controls = (g, after) => [g.status === 'live' ? small('Take it off', async () => { await setLive(g.upload, false); U.toast('It\'s off the list.'); after(); }) : small('Add it', async () => { await setLive(g.upload, true); U.toast('Everyone can play it now.'); after(); }, true),
    small('Delete', async () => { if (await remove(g.upload, g.title)) after(true); })];
  const staffRow = (g, after) => h('div', { class: 'row staff' }, h('span', null, g.status === 'live' ? 'Everyone can see this.' : 'Waiting for an admin. Only admins can see it.'), controls(g, after));

  // The admin's list of uploads, the ones waiting first.
  async function review(box) {
    try {
      const rows = must(await S.db.from('uploads').select(COLS).order('created_at', { ascending: false }).limit(200)).map(game).sort((a, b) => (a.status === 'live') - (b.status === 'live'));
      box.replaceChildren(rows.length ? h('ul', { class: 'people' }, rows.map(g => h('li', null, h('span', null, g.title + (g.author ? ' by ' + g.author : '') + (g.status === 'live' ? ' (on the list)' : ' (waiting for you)')), h('div', { class: 'row' }, h('a', { class: 'btn small', href: '#/play/' + g.id }, 'Play'), controls(g, () => review(box)))))) : h('p', null, 'No uploaded games yet.'));
    } catch (e) { box.replaceChildren(h('p', null, e.message)); }
  }

  /* ---------- the upload page ---------- */

  function page(main) {
    let kind = 'html', body = '', stop = null;
    const title = h('input', { maxlength: 40, required: true }), author = h('input', { maxlength: 24 }), about = h('textarea', { maxlength: 200, rows: 2 });
    const file = h('input', { type: 'file', accept: '.html,.htm,text/html' }), link = h('input', { type: 'url', placeholder: 'https://scratch.mit.edu/projects/…' }), err = h('p', { class: 'warn', role: 'alert' }), stage = h('div', { class: 'upload-try' });
    const fileBox = h('label', null, 'The game file (one .html file, 4 MB at most)', file), linkBox = h('label', { hidden: true }, 'The Scratch project link. It has to be shared on Scratch.', link);
    const kinds = [['html', 'Game file'], ['scratch', 'Scratch link']].map(([k, t]) => h('button', { type: 'button', class: 'btn', 'aria-pressed': String(k === kind), onclick: e => { kind = k; kinds.forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); fileBox.hidden = k !== 'html'; linkBox.hidden = k !== 'scratch'; err.textContent = ''; } }, t));
    async function read() {
      if (kind === 'scratch') { const m = /scratch\.mit\.edu\/projects\/(\d{1,12})/.exec(link.value); if (!m) throw new Error('Paste the link to a Scratch project. It looks like scratch.mit.edu/projects/ and a number.'); return m[1]; }
      const f = file.files[0]; if (!f) throw new Error('Pick your game file first.');
      if (!/\.html?$/i.test(f.name)) throw new Error('It has to be one .html file. If your game is a zip, export it as a single HTML file.');
      if (f.size > MAX) throw new Error('That file is too big. It can be 4 MB at most.');
      const t = await f.text(); if (!/<(html|head|body|script|canvas|svg|div)\b/i.test(t)) throw new Error('That file doesn\'t look like a game page.'); return t;
    }
    const run = fn => async () => { err.textContent = ''; try { await fn(); } catch (e) { err.textContent = e.message; } };
    const tryOut = run(async () => { body = await read(); if (stop) stop(); stop = mount(stage, kind, body, title.value || 'Your game'); stage.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
    const send = h('button', { class: 'btn main' }, 'Send it in');
    main.replaceChildren(h('div', { class: 'page' }, h('h1', null, 'Upload a game'), h('p', null, 'Made a game on a different site? Put it here. ' + (S.staff() ? 'You\'re an admin, so it goes on the list right away.' : 'An admin checks it before it goes on the list.')),
      h('form', { class: 'form', onsubmit: async e => { e.preventDefault(); send.disabled = true; await run(async () => {
        if (!S.db) throw new Error('Uploading needs the internet.'); body = await read(); send.textContent = 'Sending…';
        const how = must(await S.db.rpc('send_upload', { title: title.value.trim(), author: author.value.trim(), about: about.value.trim(), kind, body }));
        if (stop) stop(); main.replaceChildren(h('div', { class: 'note' }, h('h1', null, how === 'live' ? 'It\'s on the list!' : 'Sent!'), h('p', null, how === 'live' ? 'Everyone can play it now.' : 'An admin will check your game. Then it shows up on the front page.'), h('a', { class: 'btn main', href: '#/' }, 'See all games')));
      })(); send.disabled = false; send.textContent = 'Send it in'; } },
        h('div', { class: 'row' }, kinds), fileBox, linkBox, h('label', null, 'Game name', title), h('label', null, 'Made by', author), h('label', null, 'What is it about?', about),
        h('p', null, 'Only upload games you made or are allowed to share.'), err, h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', onclick: tryOut }, 'Try it first'), send)), stage));
    return () => { if (stop) stop(); };
  }

  /* ---------- visits and finishes ---------- */

  // A random number for this browser, so one person finishing twice counts once.
  function browser() { let v = ''; try { v = localStorage.getItem('unblocked-games-visitor') || ''; if (!/^[0-9a-f]{32}$/.test(v)) { v = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('unblocked-games-visitor', v); } } catch { } return v; }
  const local = /^(localhost|127\.)/.test(location.hostname);   // trying the site out at home doesn't count
  // The More part under a game. Counts this visit, and gives back a function to call when the game is finished.
  function more(box, g) {
    if (!S.db || g.local || g.hidden || g.status === 'waiting') return () => { };
    const visits = h('b', null, '…'), done = h('b', null, '…');
    box.replaceChildren(h('h2', null, 'More'), h('dl', { class: 'counts' }, h('div', null, h('dt', null, 'Visits'), h('dd', null, visits)), h('div', null, h('dt', null, 'People who finished it'), h('dd', null, g.upload ? h('small', null, 'Can\'t tell for uploaded games') : done))));
    async function note(finished) {
      try {
        if (!local) must(await S.db.rpc('note_game', { game_id: g.id, browser: browser(), done: finished }));
        const r = must(await S.db.from('game_stats').select('visits,finished').eq('game', g.id).maybeSingle()); visits.textContent = (r ? r.visits : 0).toLocaleString(); done.textContent = (r ? r.finished : 0).toLocaleString();
      } catch { if (!finished) box.replaceChildren(); }
    }
    note(false); return () => note(true);
  }

  U.uploads = { list, load, page, review, staffRow }; U.more = more;
})();
