/* Guest list (admin/): add guests, send each one their own link, see who has opened it.
   Talks to /api/ (api/app.py on the server). No libraries. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const icon = id => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true');
    u.setAttribute('href', '#' + id);
    s.append(u);
    return s;
  };
  const chip = (label, ico, onclick, cls = '') => {
    const b = el('button', 'chip ' + cls);
    b.type = 'button';
    if (ico) b.append(icon(ico));
    b.append(label);
    if (onclick) b.addEventListener('click', onclick);
    return b;
  };
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  };

  const MSG_KEY = 'invite3d.msg.v1';
  const DEFAULT_MSG = "Hi {name}! 🌼 We're getting married on 14–15 November and it wouldn't be the same without you. Here's your invitation: {link}";

  const wait = $('#wait'), login = $('#login'), app = $('#app'), outBtn = $('#outBtn');
  const list = $('#list'), stats = $('#stats'), q = $('#q'), msg = $('#msg'), toast = $('#toast');
  const loginForm = $('#loginForm'), pw = $('#pw'), loginErr = $('#loginErr');
  const addForm = $('#addForm'), names = $('#names'), addErr = $('#addErr');

  let guests = [], fresh = new Set(), editing = null;

  const say = text => {
    toast.textContent = text;
    toast.classList.add('on');
    clearTimeout(say.t);
    say.t = setTimeout(() => toast.classList.remove('on'), 1900);
  };

  /* ---------- the API ---------- */
  class SignedOut extends Error {}
  const api = async (method, path, body) => {
    const opt = { method, credentials: 'same-origin', cache: 'no-store', headers: {} };
    if (method !== 'GET') { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body || {}); }
    let res;
    try { res = await fetch('/api/' + path, opt); } catch (e) { throw new Error('No connection. Check the internet and try again.'); }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && path !== 'login') { show('login'); throw new SignedOut(data.error || 'Please sign in again'); }
    if (!res.ok) throw new Error(data.error || `Something went wrong (${res.status})`);
    return data;
  };
  const oops = err => { if (!(err instanceof SignedOut)) say(err.message); };

  const show = which => {
    wait.hidden = true;
    login.hidden = which !== 'login';
    app.hidden = which !== 'app';
    outBtn.hidden = which !== 'app';
    if (which === 'login') setTimeout(() => pw.focus(), 50);
  };

  const load = async () => {
    guests = (await api('GET', 'guests')).guests;
    show('app');
    render();
  };

  /* ---------- one guest ---------- */
  const linkFor = g => location.origin + '/' + g.id;
  const message = g => {
    const tpl = msg.value.trim() || DEFAULT_MSG, link = linkFor(g);
    const text = tpl.split('{name}').join(g.name).split('{link}').join(link);
    return tpl.includes('{link}') ? text : text + ' ' + link;
  };
  const ago = s => {
    const d = Date.now() / 1000 - s;
    if (d < 60) return 'just now';
    if (d < 3600) return Math.floor(d / 60) + ' min ago';
    if (d < 86400) return Math.floor(d / 3600) + ' h ago';
    const days = Math.floor(d / 86400);
    if (days < 7) return days === 1 ? 'yesterday' : days + ' days ago';
    return new Date(s * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  };
  const copy = async (text, done) => {
    try { await navigator.clipboard.writeText(text); }
    catch (e) {
      const t = el('textarea');
      t.value = text; t.style.cssText = 'position:fixed;top:0;opacity:0';
      document.body.append(t); t.select();
      try { document.execCommand('copy'); } catch (err) { /* nothing more to try */ }
      t.remove();
    }
    say(done);
  };

  const editor = (li, g) => {
    const f = el('form', 'g__edit'), inp = el('input'), btns = el('div', 'g__btns');
    inp.value = g.name; inp.maxLength = 40; inp.setAttribute('aria-label', 'Name on the invitation'); inp.autocomplete = 'off';
    const save = chip('Save', null, null, 'chip--gold');
    save.type = 'submit';
    let armed = 0;
    const del = chip('Delete', 'i-trash', async () => {
      if (!armed) {
        del.classList.add('is-armed'); del.lastChild.textContent = 'Tap again to delete';
        armed = setTimeout(() => { armed = 0; del.classList.remove('is-armed'); del.lastChild.textContent = 'Delete'; }, 3500);
        return;
      }
      clearTimeout(armed);
      try {
        await api('DELETE', 'guests/' + g.id);
        guests = guests.filter(x => x.id !== g.id);
        editing = null; render();
        say(`${g.name} removed. Their link now opens the invitation without a name.`);
      } catch (err) { oops(err); }
    }, 'chip--del');
    btns.append(save, chip('Cancel', null, () => { editing = null; render(); }), del);
    f.append(inp, btns);
    f.addEventListener('submit', async e => {
      e.preventDefault();
      if (!inp.value.trim()) { inp.focus(); return; }
      save.disabled = true;
      try {
        const { guest } = await api('PATCH', 'guests/' + g.id, { name: inp.value });
        guests = guests.map(x => (x.id === g.id ? guest : x));
        editing = null; render();
        say('Saved. The same link now shows the new name.');
      } catch (err) { save.disabled = false; oops(err); }
    });
    f.addEventListener('keydown', e => { if (e.key === 'Escape') { editing = null; render(); } });
    li.append(f);
    setTimeout(() => { inp.focus(); inp.select(); }, 30);
  };

  const row = g => {
    const li = el('li', 'g' + (fresh.has(g.id) ? ' is-new' : ''));
    const head = el('div', 'g__head');
    const seen = g.opens
      ? `Opened ${g.opens > 1 ? g.opens + ' times · last ' : '· '}${ago(g.last_open)}`
      : 'Not opened yet';
    head.append(el('p', 'g__name', g.name), el('span', 'g__seen' + (g.opens ? ' is-on' : ''), seen));
    li.append(head);
    if (editing === g.id) { editor(li, g); return li; }

    const link = linkFor(g), a = el('a', 'g__link', link.replace(/^https?:\/\//, ''));
    a.href = link; a.target = '_blank'; a.rel = 'noopener';
    a.title = 'Preview (your own visits are not counted)';
    const btns = el('div', 'g__btns'), text = message(g);
    const wa = el('a', 'chip chip--gold');
    wa.href = 'https://wa.me/?text=' + encodeURIComponent(text); wa.target = '_blank'; wa.rel = 'noopener';
    wa.append(icon('i-wa'), 'WhatsApp');
    btns.append(wa);
    if (navigator.share) btns.append(chip('Share', 'i-share', () => navigator.share({ text }).catch(() => {})));
    btns.append(
      chip('Copy link', 'i-copy', () => copy(link, 'Link copied')),
      chip('Edit', 'i-edit', () => { editing = g.id; render(); })
    );
    li.append(a, btns);
    return li;
  };

  /* ---------- the whole list ---------- */
  const render = () => {
    const term = q.value.trim().toLowerCase();
    const shown = term ? guests.filter(g => g.name.toLowerCase().includes(term) || g.id.includes(term)) : guests;
    const opened = guests.filter(g => g.opens > 0).length;
    stats.replaceChildren();
    if (guests.length) {
      stats.append(el('b', '', String(guests.length)), guests.length === 1 ? ' guest · ' : ' guests · ', el('b', '', String(opened)), ' opened their invitation');
    } else {
      stats.textContent = 'No one on the list yet.';
    }
    list.replaceChildren(...shown.map(row));
    if (!shown.length) {
      list.append(el('li', 'empty', guests.length ? `No one called “${q.value.trim()}”.` : 'Add the first name above to get their link.'));
    }
  };

  /* ---------- signing in and out ---------- */
  loginForm.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = $('button', loginForm);
    loginErr.textContent = '';
    btn.disabled = true;
    try {
      await api('POST', 'login', { password: pw.value });
      pw.value = '';
      await load();
    } catch (err) {
      loginErr.textContent = err.message;
      pw.select();
    } finally {
      btn.disabled = false;
    }
  });

  outBtn.addEventListener('click', async () => {
    try { await api('POST', 'logout'); } catch (err) { /* signed out either way */ }
    guests = []; editing = null;
    show('login');
  });

  /* ---------- adding guests ---------- */
  addForm.addEventListener('submit', async e => {
    e.preventDefault();
    const list = names.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    addErr.textContent = '';
    if (!list.length) { addErr.textContent = 'Type a name first.'; names.focus(); return; }
    const btn = $('button', addForm);
    btn.disabled = true;
    try {
      const { guests: added } = await api('POST', 'guests', { names: list });
      guests = [...added, ...guests];
      fresh = new Set(added.map(g => g.id));
      setTimeout(() => fresh.clear(), 3000);   // glow once, not on every redraw
      names.value = ''; q.value = ''; editing = null;
      render();
      say(added.length === 1 ? `${added[0].name} added. Their link is ready.` : `${added.length} guests added`);
    } catch (err) {
      if (!(err instanceof SignedOut)) addErr.textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  });
  names.addEventListener('keydown', e => {   // Ctrl/⌘ + Enter adds, plain Enter starts the next name
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) addForm.requestSubmit();
  });

  /* ---------- message, search, refresh ---------- */
  msg.value = store.get(MSG_KEY) || DEFAULT_MSG;
  let typing = 0;
  msg.addEventListener('input', () => {
    store.set(MSG_KEY, msg.value);
    clearTimeout(typing);
    typing = setTimeout(render, 250);
  });
  q.addEventListener('input', () => { fresh.clear(); render(); });
  // coming back to the tab picks up new "opened" marks
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !app.hidden && !editing) load().catch(() => {});
  });

  api('GET', 'session')
    .then(d => (d.admin ? load() : show('login')))
    .catch(err => { show('login'); if (!(err instanceof SignedOut)) loginErr.textContent = err.message; });
})();
