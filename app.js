// The pages: game list, play, my games, sign in and admin.
(function () {
  const U = window.UG, S = U.store, h = U.h, main = document.querySelector('main'), tools = document.getElementById('tools');
  let visit = 0, leave = null;

  const toastEl = document.getElementById('toast'); let toastTimer;
  U.toast = text => { clearTimeout(toastTimer); toastEl.textContent = text; toastEl.hidden = false; toastTimer = setTimeout(() => { toastEl.hidden = true; }, 4000); };

  // Small pop-up. Resolves true when the main button is pressed.
  U.ask = (title, text, yes) => new Promise(done => {
    const d = h('dialog', { class: 'dialog', onclose: () => { d.remove(); done(d.returnValue === 'yes'); } },
      h('form', { method: 'dialog' }, h('h2', null, title), h('p', null, text),
        h('div', { class: 'row end' }, h('button', { class: 'btn', value: 'no' }, 'Cancel'), h('button', { class: 'btn main', value: 'yes' }, yes))));
    document.body.append(d); d.showModal();
  });

  // Draws the opening scene of a game as its picture.
  function cover(g) {
    const cv = h('canvas', { width: 480, height: 270, 'aria-hidden': 'true' }), c = cv.getContext('2d');
    if (g.custom) { (g.cover || U.run.cover)(c, 480, 270); return cv; }
    try {
      const run = new U.Game({ ...g, rules: { ...g.rules } }, 0), k = 270 / U.VH;
      // Show a little further in, where the level gets interesting.
      if (g.mode !== 'maze') { run.cam.x = Math.max(0, Math.min(run.w * U.T - U.VW, run.p.x - 60)); run.camTarget = () => run.cam; }
      c.scale(k, k); c.translate(g.mode === 'maze' ? -((U.VW - 480 / k) / 2) : 0, 0); run.draw(c, false);
    } catch { }
    return cv;
  }
  function tile(g, extra) {
    return h('li', { class: 'tile' + (g.hidden ? ' is-hidden' : '') },
      h('a', { href: '#/play/' + g.id, class: 'tile-a' }, cover(g),
        h('span', { class: 'tile-t' }, g.title || 'Untitled game'),
        h('span', { class: 'tile-s' }, (g.kind || U.MODES[g.mode].name) + (g.author ? ' · by ' + g.author : '') + (g.pro ? ' (verified)' : ''))), extra);
  }
  const note = (text, ...more) => h('div', { class: 'note' }, h('p', null, text), more);
  const oops = e => note('That didn\'t load. ' + (e.message || 'Check your internet and try again.'), h('button', { type: 'button', class: 'btn main', onclick: route }, 'Try again'));

  /* ---------- pages ---------- */

  async function home(my) {
    const search = h('input', { type: 'search', placeholder: 'Find a game', 'aria-label': 'Find a game', maxlength: 40 });
    // Any built-in game can have a levels button here: give it a showLevels function.
    const levelButtons = () => U.STARTERS.filter(g => g.showLevels).map(g => h('button', { type: 'button', class: 'btn', onclick: () => g.showLevels() }, g.title + ' levels'));
    const normalTools = () => tools.replaceChildren(search, ...levelButtons(), ...(S.staff() ? [h('button', { type: 'button', class: 'btn', onclick: () => tryIt(rearrange) }, 'Rearrange')] : []), h('a', { class: 'btn', href: '#/mine' }, 'My games'), h('a', { class: 'btn main', href: '#/new' }, 'Make a game'));
    normalTools();
    const grid = h('ul', { class: 'grid' }), foot = h('div', { class: 'foot' });
    main.replaceChildren(h('h1', { class: 'sr' }, 'Games'), grid, foot);
    let run = 0, got = 0, shown = [], saved = [];
    async function fill(more) {
      const turn = ++run, q = search.value.trim();
      const st = U.STARTERS.filter(g => (g.title + ' ' + g.about).toLowerCase().includes(q.toLowerCase()));
      if (!more) { got = 0; if (!q) grid.replaceChildren(...st.map(g => tile(g))); }
      foot.replaceChildren();
      try {
        const [rows, ids, ups] = await Promise.all([S.list(q, got), q || more ? saved : S.order().catch(() => []), more ? [] : U.uploads.list(q).catch(() => [])]);
        // Games an admin placed can be older than the first page of new ones.
        const extra = q || more || rows.length < 40 ? [] : await S.some(ids.filter(id => /^[0-9a-f-]{36}$/.test(id) && !rows.some(g => g.id === id)).slice(0, 60)).catch(() => []);
        if (turn !== run || my !== visit) return;
        saved = ids;
        if (more) { const next = rows.filter(g => !shown.some(s => s.id === g.id)); shown.push(...next); grid.append(...next.map(g => tile(g))); }
        else { shown = q ? mix([...ups, ...rows], st) : sorted(mix([...ups, ...rows, ...extra], st), ids); grid.replaceChildren(...shown.map(g => tile(g))); }
        got += rows.length;
        if (!grid.children.length) foot.append(note('No games called "' + q + '" yet.', h('a', { class: 'btn main', href: '#/new' }, 'Make it')));
        else if (S.online && rows.length === 40) foot.append(h('button', { type: 'button', class: 'btn', onclick: () => fill(true) }, 'Show more games'));
      } catch (e) {
        if (turn !== run || my !== visit) return;
        grid.replaceChildren(...st.map(g => tile(g)));
        foot.replaceChildren(oops(e));
      }
    }
    // New games first, with the first built-in game kept in the big spot.
    const mix = (rows, st) => [...st.slice(0, 1), ...rows, ...st.slice(1)];
    // The admins' order comes first. Games they haven't placed yet go right after the big one.
    function sorted(games, ids) {
      const placed = ids.map(id => games.find(g => g.id === id)).filter(Boolean), rest = games.filter(g => !ids.includes(g.id));
      return placed.length ? [...placed.slice(0, 1), ...rest, ...placed.slice(1)] : games;
    }
    async function rearrange() {
      if (search.value) { search.value = ''; await fill(); if (my !== visit) return; }
      run++; const list = [...shown];
      foot.replaceChildren();
      const done = () => { normalTools(); fill(); };
      tools.replaceChildren(h('span', { class: 'saved' }, 'The first game gets the big spot.'), h('button', { type: 'button', class: 'btn', onclick: done }, 'Cancel'),
        h('button', { type: 'button', class: 'btn main', onclick: () => tryIt(async () => { const now = list.map(g => g.id); await S.setOrder([...now, ...saved.filter(id => !now.includes(id))]); U.toast('Saved. Everyone sees this order now.'); if (my === visit) done(); }) }, 'Save order'));
      const tiles = new Map(list.map(g => [g, null]));
      const move = (g, to, label) => { const from = list.indexOf(g); list.splice(from, 1); list.splice(Math.max(0, Math.min(list.length, to(from))), 0, g); draw(); const b = [...tiles.get(g).querySelectorAll('button')].find(b => b.textContent === label && !b.disabled) || tiles.get(g).querySelector('button:not(:disabled)'); if (b) b.focus(); };
      function draw() {
        list.forEach((g, i) => {
          let t = tiles.get(g);
          if (!t) { t = tile(g, h('div', { class: 'row moves' })); t.querySelector('a').addEventListener('click', e => e.preventDefault()); tiles.set(g, t); }
          const b = (label, to, off) => h('button', { type: 'button', class: 'btn small', disabled: off, 'aria-label': label + ': ' + g.title, onclick: () => move(g, to, label) }, label);
          t.querySelector('.moves').replaceChildren(b('To front', () => 0, i === 0), b('Earlier', n => n - 1, i === 0), b('Later', n => n + 1, i === list.length - 1));
        });
        grid.replaceChildren(...list.map(g => tiles.get(g)));
      }
      draw();
    }
    let wait; search.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(() => fill(), 250); });
    await fill();
  }

  async function play(my, id, extra) {
    backBar('All games', '#/');
    main.replaceChildren(h('p', { class: 'loading' }, 'Loading the game…'));
    const [g, addon] = await Promise.all([/^u-/.test(id) ? U.uploads.load(id.slice(2)) : S.load(id), id === 'run' && extra ? U.run.loadLevel(extra) : null]);
    U.won = null;
    if (my !== visit) return;
    if (extra && id === 'run' && !addon) return main.replaceChildren(note('That level isn\'t here any more.', h('a', { class: 'btn main', href: '#/play/run' }, 'Play Run')));
    if (!g) return main.replaceChildren(note('That game isn\'t here any more.', h('a', { class: 'btn main', href: '#/' }, 'See all games')));
    document.title = g.title + ' | Unblocked Games';
    const stage = h('div'), moreBox = h('section', { class: 'more' }), own = S.drafts().find(d => d.id === id || d.cloudId === id), canEdit = own || (S.me.id && (g.owner === S.me.id || S.me.role === 'owner'));
    const openCopy = async () => {
      let d = own;
      if (!d) {
        d = S.newDraft(S.clean(g, S.staff() || !S.online));
        if (canEdit) { d.cloudId = g.id; d.live = true; } else { d.game.title = (g.title + ' remix').slice(0, 40); d.game.author = ''; }
        if (!S.saveDraft(d)) return U.toast('This browser is out of space for saving games.');
      }
      location.hash = '#/make/' + d.id;
    };
    const staffRow = S.staff() && g.upload ? U.uploads.staffRow(g, gone => { if (gone) location.hash = '#/'; else route(); }) : S.staff() && !g.starter && !g.local && h('div', { class: 'row staff' },
      h('span', null, g.hidden ? 'Hidden from everyone but admins.' : 'Everyone can see this.', g.reports ? ' Reported ' + g.reports + ' times.' : ''),
      h('button', { type: 'button', class: 'btn small', onclick: () => tryIt(async () => { await S.setHidden(g.id, !g.hidden); U.toast(g.hidden ? 'Game is back on the list.' : 'Game hidden.'); route(); }) }, g.hidden ? 'Show it' : 'Hide it'),
      h('button', { type: 'button', class: 'btn small', onclick: () => tryIt(async () => { if (!await U.ask('Delete this game?', '"' + g.title + '" will be gone for good.', 'Delete it')) return; await S.remove(g.id); U.toast('Game deleted.'); location.hash = '#/'; }) }, 'Delete'));
    main.replaceChildren(h('div', { class: 'play' }, stage,
      h('div', { class: 'play-info' }, h('div', null, h('h1', null, g.title), h('p', { class: 'by' }, 'by ' + (g.author || 'someone') + (g.pro ? ' (verified)' : '')), g.about && h('p', null, g.about)),
        h('div', { class: 'row' }, !g.custom && h('button', { type: 'button', class: 'btn main', onclick: openCopy }, canEdit ? 'Edit this game' : 'Remix it'),
          S.online && !g.starter && !g.upload && !g.local && !canEdit && !S.staff() && h('button', { type: 'button', class: 'btn', onclick: e => { const b = e.target; tryIt(async () => { await S.report(g.id); b.disabled = true; b.textContent = 'Reported'; U.toast('Thanks. An admin will look at it.'); }); } }, 'Report'))), staffRow, moreBox));
    if (!addon) U.won = U.more(moreBox, g);
    leave = g.mountGame ? g.mountGame(stage) : g.custom ? U.run.mount(stage, addon ? { level: addon.L, name: addon.name, by: addon.author, exit: S.staff() ? { label: 'All levels', go: () => { location.hash = '#/admin'; } } : { label: 'Leave this level', go: () => { location.hash = '#/play/run'; } } } : {}) : U.mountPlayer(stage, g, { exit: { label: 'All games', go: () => { location.hash = '#/'; } } });
  }

  function newGame() {
    backBar('All games', '#/');
    const pics = { jump: 'Run, jump, stomp on bad guys.', maze: 'Mazes, keys and chases. Walk any way you like.', dash: 'The hero never stops running. One button.', fly: 'Flap through gaps. One button.' };
    main.replaceChildren(h('div', { class: 'page' }, h('h1', null, 'What kind of game?'), h('p', null, 'Pick one to start. You can change it later. No account needed.'),
      h('ul', { class: 'kinds' }, Object.keys(U.MODES).map(mode => {
        const g = S.clean({ mode, hero: { jump: 'cat', maze: 'ninja', dash: 'robot', fly: 'ghost' }[mode], color: { jump: '#ff8a3c', maze: '#e8433f', dash: '#4fd6e0', fly: '#c9b6ff' }[mode], rules: { hearts: mode === 'dash' || mode === 'fly' ? 0 : 3, music: mode === 'dash' ? 'action' : mode === 'fly' ? 'spooky' : 'happy' } });
        return h('li', null, h('button', { type: 'button', class: 'kind', onclick: () => { const d = S.newDraft(g); if (S.saveDraft(d)) location.hash = '#/make/' + d.id; else U.toast('This browser won\'t let the site save games.'); } }, cover(g), h('span', { class: 'tile-t' }, U.MODES[mode].name), h('span', { class: 'tile-s' }, pics[mode])));
      })), h('section', { class: 'upload-more' }, h('h2', null, 'Made a game somewhere else?'), h('p', null, 'You can put bigger games here too, like ones you made on another site.'), h('a', { class: 'btn main', href: '#/upload' }, 'Upload a game from a different site'))));
  }

  function mine() {
    backBar('All games', '#/', h('a', { class: 'btn main', href: '#/new' }, 'Make a game'));
    const list = S.drafts();
    main.replaceChildren(h('div', { class: 'page' }, h('h1', null, 'My games'),
      list.length ? h('p', null, 'These are saved in this browser. If you clear your browser or switch computers, you can\'t edit them any more.') : note('You haven\'t made a game yet.', h('a', { class: 'btn main', href: '#/new' }, 'Make your first one')),
      h('ul', { class: 'kinds' }, list.map(d => {
        const g = S.clean(d.game, true);
        return h('li', { class: 'mine' }, h('a', { class: 'kind', href: '#/make/' + d.id }, cover(g), h('span', { class: 'tile-t' }, g.title || 'Untitled game'), h('span', { class: 'tile-s' }, d.live ? (d.changed ? 'Published, with new changes' : 'Published') : 'Only you can see it')),
          h('div', { class: 'row' }, h('a', { class: 'btn small', href: '#/make/' + d.id }, 'Edit'),
            d.live && h('button', { type: 'button', class: 'btn small', onclick: () => tryIt(async () => { if (!await U.ask('Take it off the list?', 'People won\'t be able to play it. You keep your copy.', 'Take it off')) return; await S.unpublish(d); mine(); }) }, 'Unpublish'),
            !d.live && h('button', { type: 'button', class: 'btn small', onclick: async () => { if (await U.ask('Delete this game?', '"' + (g.title || 'Untitled game') + '" will be gone for good.', 'Delete it')) { S.dropDraft(d.id); mine(); } } }, 'Delete')));
      }))));
  }

  function admin(my) {
    backBar('All games', '#/');
    if (!S.online) return main.replaceChildren(note('Admin accounts work once the site is connected to Supabase.'));
    if (!S.me.id) {
      const email = h('input', { type: 'email', required: true, autocomplete: 'username' }), pass = h('input', { type: 'password', required: true, autocomplete: 'current-password' });
      return main.replaceChildren(h('div', { class: 'page narrow' }, h('h1', null, 'Admin sign in'), h('p', null, 'Only for the owner and verified admins. Everyone else can play and build without an account.'),
        h('form', { class: 'form', onsubmit: e => { e.preventDefault(); tryIt(async () => { await S.signIn(email.value, pass.value); route(); }); } },
          h('label', null, 'Email', email), h('label', null, 'Password', pass), h('button', { class: 'btn main' }, 'Sign in'))));
    }
    const uploaded = h('div', { class: 'review' }), runLevels = h('div', { class: 'review' }), people = h('div'), reported = h('ul', { class: 'kinds' });
    main.replaceChildren(h('div', { class: 'page' }, h('h1', null, S.me.role === 'owner' ? 'Owner' : S.me.role === 'admin' ? 'Admin' : 'Not an admin'),
      h('div', { class: 'row' }, h('p', null, S.staff() ? 'Signed in' + (S.me.name ? ' as ' + S.me.name : '') + '. Your game maker has magic rules, giant levels and up to 30 levels.' : 'This account has no admin powers.'),
        h('button', { type: 'button', class: 'btn', onclick: () => tryIt(async () => { await S.signOut(); route(); }) }, 'Sign out')),
      S.staff() && [h('h2', null, 'Uploaded games'), uploaded, h('h2', null, 'Hidden and reported games'), reported, h('h2', null, 'All levels in ' + U.STARTERS.find(g => g.id === 'run').title), runLevels], S.me.role === 'owner' && [h('h2', null, 'Verified admins'), people]));
    if (S.staff()) { U.run.review(runLevels); U.uploads.review(uploaded); }
    if (S.staff()) S.list('', 0, 200).then(rows => {
      if (my !== visit) return;
      const bad = rows.filter(g => g.hidden || g.reports);
      reported.replaceChildren(...(bad.length ? bad.map(g => tile(g, h('p', { class: 'tile-s' }, (g.hidden ? 'Hidden. ' : '') + 'Reports: ' + (g.reports || 0)))) : [h('li', null, 'Nothing to check. All good.')]));
    }).catch(e => reported.replaceChildren(h('li', null, e.message)));
    if (S.me.role === 'owner') showPeople(people);
  }
  async function showPeople(box) {
    const name = h('input', { required: true, maxlength: 24 }), email = h('input', { type: 'email', required: true, autocomplete: 'off' }), pass = h('input', { type: 'password', required: true, minlength: 8, autocomplete: 'new-password' });
    const list = h('ul', { class: 'people' }, h('li', null, 'Loading…'));
    box.replaceChildren(list, h('form', { class: 'form', onsubmit: e => { e.preventDefault(); tryIt(async () => { await S.accounts({ action: 'create', name: name.value, email: email.value, password: pass.value }); U.toast('Admin added.'); showPeople(box); }); } },
      h('h3', null, 'Add a verified admin'), h('label', null, 'Name', name), h('label', null, 'Email', email), h('label', null, 'Password (8 letters or more)', pass), h('button', { class: 'btn main' }, 'Add admin')));
    try {
      const { accounts } = await S.accounts({ action: 'list' });
      list.replaceChildren(...(accounts.length ? accounts.map(a => h('li', null, h('span', null, a.name + ' (' + a.email + ')'), h('button', { type: 'button', class: 'btn small', onclick: () => tryIt(async () => { if (!await U.ask('Remove this admin?', a.name + ' won\'t be able to sign in any more.', 'Remove')) return; await S.accounts({ action: 'delete', user_id: a.user_id }); showPeople(box); }) }, 'Remove'))) : [h('li', null, 'Just you for now.')]));
    } catch (e) { list.replaceChildren(h('li', null, e.message)); }
  }

  /* ---------- moving between pages ---------- */

  function backBar(label, href, ...more) { tools.replaceChildren(h('a', { class: 'btn', href }, label), ...more); }
  async function tryIt(fn) { try { await fn(); } catch (e) { U.toast(e.message || 'Something went wrong. Try again.'); } }
  U.tryIt = tryIt; U.tools = tools;

  async function route() {
    const my = ++visit;
    if (leave) { leave(); leave = null; } U.won = null;
    document.querySelectorAll('dialog').forEach(d => d.close());
    document.title = 'Unblocked Games';
    const [, page, id, extra] = location.hash.split('/');
    document.body.className = page === 'run-maker' ? 'on-make' : 'on-' + (page || 'home');
    scrollTo(0, 0);
    try {
      if (page === 'play') await play(my, id, extra);
      else if (page === 'run-maker') leave = U.run.maker(main);
      else if (page === 'new') newGame();
      else if (page === 'upload') { backBar('Make a game', '#/new'); leave = U.uploads.page(main); }
      else if (page === 'mine') mine();
      else if (page === 'admin') admin(my);
      else if (page === 'make') {
        const d = S.getDraft(id);
        if (!d) { backBar('All games', '#/'); main.replaceChildren(note('That game isn\'t saved in this browser.', h('a', { class: 'btn main', href: '#/mine' }, 'My games'))); }
        else leave = U.mountEditor(main, d);
      } else await home(my);
    } catch (e) { if (my === visit) main.replaceChildren(oops(e)); }
  }
  addEventListener('hashchange', route);
  // The saved title is nice to have, so a slow answer doesn't hold up the page.
  const info = Promise.race([U.run.loadInfo().catch(() => { }), new Promise(r => setTimeout(r, 1500))]);
  Promise.all([S.loadMe().catch(() => { }), info]).then(route);
  const look = () => U.run.notify.look().catch(() => { });
  info.then(look); document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); });
})();
