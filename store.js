// Loading and saving. Drafts live in this browser; published games live in Supabase.
(function () {
  const U = window.UG, cfg = window.UG_CONFIG || {};
  const db = cfg.url && cfg.publishableKey && window.supabase ? window.supabase.createClient(cfg.url, cfg.publishableKey) : null;
  const LIMITS = { basic: { levels: 5, cells: 1400 }, pro: { levels: 30, cells: 4800 } };
  const me = { id: null, name: '', role: null };
  const staff = () => me.role === 'owner' || me.role === 'admin';

  const str = (v, max, d = '') => typeof v === 'string' ? v.slice(0, max) : d;
  const num = (v, lo, hi, d) => typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d;
  const pick = (v, set, d) => Object.hasOwn(set, v) ? v : d;

  // Turns anything into a safe, playable game, so a broken or sneaky one can't harm the page.
  function clean(raw, pro) {
    const g = raw && typeof raw === 'object' ? raw : {}, r = g.rules || {}, lim = pro ? LIMITS.pro : LIMITS.basic;
    const mode = pick(g.mode, U.MODES, 'jump'), art = {};
    for (const t of U.TILES) { const a = g.art && g.art[t.ch]; if (typeof a === 'string' && /^[0-9a-f.]{256}$/.test(a)) art[t.ch] = a; }
    const levels = (Array.isArray(g.levels) ? g.levels : []).slice(0, lim.levels).map(L => {
      const w = Math.round(num(L.w, 25, 200, 25)), h = Math.round(num(L.h, 14, 60, 14));
      let cells = str(L.cells, w * h).replace(/[^]/g, ch => U.CHARS.has(ch) ? ch : '.').padEnd(w * h, '.');
      const magic = (pro && Array.isArray(L.magic) ? L.magic : []).slice(0, 12).map(m => ({ when: pick(m.when, U.WHENS, 'start'), n: Math.round(num(m.n, 1, 999, 1)), then: pick(m.then, U.THENS, 'say'), text: str(m.text, 120) }));
      return { w, h, theme: pick(L.theme, U.THEMES, 'meadow'), hint: str(L.hint, 120), cells, magic };
    }).filter(L => L.w * L.h <= lim.cells);
    if (!levels.length) levels.push(U.TEMPLATES[mode]());
    return {
      title: str(g.title, 40), author: str(g.author, 24), about: str(g.about, 200), mode,
      hero: pick(g.hero, U.HEROES, 'block'), color: /^#[0-9a-f]{6}$/i.test(g.color) ? g.color : '#ff5d3c', art,
      rules: { goal: pick(r.goal, U.GOALS, 'flag'), hearts: Math.round(num(r.hearts, 0, 9, 3)), time: Math.round(num(r.time, 0, 600, 0)), speed: num(r.speed, .5, 2, 1), gravity: num(r.gravity, .4, 1.8, 1), shoot: r.shoot === true, doubleJump: r.doubleJump === true, music: pick(r.music, { none: 1, happy: 1, spooky: 1, action: 1 }, 'none') },
      levels,
    };
  }

  // What still has to be fixed before a game can be published.
  function problems(g) {
    const out = [], need = { flag: ['F', 'a flag'], coins: ['og', 'a coin or gem'], enemies: ['efcB', 'a bad guy'] }[g.rules.goal];
    if (g.rules.goal === 'survive' && !g.rules.time) out.push('Pick how many seconds the player has to stay alive.');
    g.levels.forEach((L, i) => {
      const n = g.levels.length > 1 ? 'Level ' + (i + 1) : 'Your level';
      const magicWin = L.magic.some(m => m.then === 'win');
      if (!L.cells.includes('P')) out.push(n + ' needs a hero start.');
      if (need && !magicWin && ![...need[0]].some(ch => L.cells.includes(ch))) out.push(n + ' needs ' + need[1] + ', so people can win.');
    });
    return out;
  }

  /* ---------- drafts in this browser ---------- */
  const KEY = 'unblocked-games-drafts';
  function drafts() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }
  function write(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch { return false; }
  }
  const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  const getDraft = id => drafts().find(d => d.id === id);
  function saveDraft(d) {
    const list = drafts().filter(x => x.id !== d.id);
    d.updated = Date.now(); list.unshift(d);
    return write(list);
  }
  const newDraft = game => ({ id: uid(), key: uid(), cloudId: null, live: false, updated: Date.now(), game });
  const dropDraft = id => write(drafts().filter(d => d.id !== id));

  /* ---------- published games ---------- */
  const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const LIST = 'id,title,author,about,mode,pro,hidden,reports,created_at,hero:data->hero,color:data->color,art:data->art,rules:data->rules,cover:data->levels->0';
  const fromRow = r => ({ ...clean(r.data || { ...r, levels: [r.cover] }, r.pro), id: r.id, title: r.title, author: r.author, pro: r.pro, hidden: r.hidden, reports: r.reports, owner: r.owner });
  const localLive = () => drafts().filter(d => d.live && !d.cloudId).map(d => ({ ...clean(d.live, true), id: d.id, local: true }));

  async function list(search, from = 0, size = 40) {
    if (!db) { const q = search.toLowerCase(); return localLive().filter(g => (g.title + ' ' + g.author).toLowerCase().includes(q)); }
    let q = db.from('games').select(LIST).order('created_at', { ascending: false }).range(from, from + size - 1);
    const s = search.replace(/[%_\\]/g, '\\$&').trim();
    if (s) q = q.ilike('title', '%' + s + '%');
    return must(await q).map(fromRow);
  }
  // The front page order admins picked, as a list of game ids.
  async function order() { if (!db) return []; const row = must(await db.from('site_order').select('ids').maybeSingle()); return row ? row.ids : []; }
  async function setOrder(ids) { if (!must(await db.from('site_order').update({ ids: ids.slice(0, 500) }).eq('id', true).select('id')).length) throw new Error('That didn\'t save. Sign in again and retry.'); }
  async function some(ids) { return ids.length ? must(await db.from('games').select(LIST).in('id', ids)).map(fromRow) : []; }
  async function load(id) {
    const st = U.STARTERS.find(g => g.id === id);
    if (st) return st;
    const mine = localLive().find(g => g.id === id);
    if (mine) return mine;
    if (!db || !/^[0-9a-f-]{36}$/.test(id)) return null;
    const row = must(await db.from('games').select('id,title,author,pro,hidden,reports,owner,data').eq('id', id).maybeSingle());
    return row && fromRow(row);
  }
  async function publish(d) {
    const g = clean(d.game, staff() || !db);
    if (db) {
      d.cloudId = must(await db.rpc('save_game', { game_id: d.cloudId, edit_key: d.key, game: g }));
      d.live = true;
    } else d.live = g;
    d.changed = false;
    if (!saveDraft(d)) throw new Error('This browser is out of space for saving games.');
    return d.cloudId || d.id;
  }
  async function unpublish(d) {
    if (d.cloudId && db) must(await db.rpc('delete_game', { game_id: d.cloudId, edit_key: d.key }));
    d.cloudId = null; d.live = false; saveDraft(d);
  }
  const report = async id => must(await db.rpc('report_game', { game_id: id }));
  const setHidden = async (id, hidden) => must(await db.from('games').update(hidden ? { hidden } : { hidden, reports: 0 }).eq('id', id).select('id'));
  const remove = async id => must(await db.from('games').delete().eq('id', id).select('id'));

  /* ---------- owner and admin accounts ---------- */
  async function loadMe() {
    Object.assign(me, { id: null, name: '', role: null });
    if (!db) return me;
    const { data } = await db.auth.getSession();
    if (!data.session) return me;
    me.id = data.session.user.id;
    const { data: row } = await db.from('members').select('name,role').eq('user_id', me.id).maybeSingle();
    if (row) Object.assign(me, row);
    return me;
  }
  async function signIn(email, password) {
    const { error } = await db.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'That email or password is wrong.' : error.message);
    return loadMe();
  }
  async function signOut() { await db.auth.signOut(); return loadMe(); }
  async function accounts(body) {
    const { data, error } = await db.functions.invoke('accounts', { body });
    if (error) throw new Error('The accounts helper is not answering. Try again in a minute.');
    if (data.error) throw new Error(data.error);
    return data;
  }

  Object.assign(U, { store: { db, online: !!db, me, staff, LIMITS, clean, problems, drafts, getDraft, saveDraft, newDraft, dropDraft, list, order, setOrder, some, load, publish, unpublish, report, setHidden, remove, loadMe, signIn, signOut, accounts } });
})();
