/* Disha & Mit · 3D wedding invitation
   No libraries. The 3D lives in style.css; this file switches classes, tilts the card and runs the widgets.
   Each block runs inside safe(), so one failure can't take the page down. */
(() => {
  'use strict';
  window.inviteReady = true;

  const root = document.documentElement;
  root.classList.add('js');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const r2 = n => Math.round(n * 100) / 100;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const safe = fn => { try { fn(); } catch (err) { console.error(err); } };
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  };
  const seeded = seed => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fxOn = () => !root.classList.contains('fx-off');
  const moving = () => fxOn() && !reduce.matches;
  const sealed = () => root.classList.contains('sealed');

  const D = window.INVITE || {};
  const CFG = Object.assign({
    couple: 'Disha & Mit', hashtag: '#DIT', siteUrl: '', muhurat: '2026-11-15T10:30:00+05:30',
    whatsapp: '', countryCode: '91', music: ''
  }, D, { venues: Object.assign({}, D.venues) });

  const hero = $('#top'), scene = $('#scene'), rig = $('#rig'), card = $('#card'), shadow = $('#shadow');
  const openBtn = $('#openBtn'), turnBtn = $('#turnBtn');

  /* ---------- animations on/off (starts off if the phone asks for reduced motion) ---------- */
  const saved = store.get('invite.fx');
  if (saved === 'off' || (saved === null && reduce.matches)) root.classList.add('fx-off');

  /* ---------- the guest: each link is /<id> (made in /admin/), and the name comes from the guest list ---------- */
  let guest = '';
  const guestId = ((location.pathname.match(/^\/([2-9a-hjkmnp-z]{6})$/i) || [])[1] || '').toLowerCase();
  const setGuest = raw => {
    guest = Array.from(String(raw).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim()).slice(0, 40).join('');
    if (!guest) return;
    root.classList.add('has-guest');
    $$('[data-guest]').forEach(n => { n.textContent = guest; });
    document.title = CFG.couple + ' · An invitation for ' + guest;
    const who = $('#rsvpName');
    if (who && !who.value) who.value = guest;
  };
  const lookUp = () => {
    const to = new URLSearchParams(location.search).get('to');
    if (to) { setGuest(to); return Promise.resolve(); }
    return !guestId ? Promise.resolve() :
      fetch('/api/guest/' + guestId, { cache: 'no-store', credentials: 'same-origin' })
        .then(r => (r.ok ? r.json() : null))
        .then(d => { if (d && d.name) setGuest(d.name); })
        .catch(() => {});
  };

  /* ---------- the loader: every picture, font and the guest's name, before the envelope appears ---------- */
  const loader = $('#loader');
  window.inviteLoader = true;   // tells the safety timer in index.html that this file is in charge of the loader
  const liftLoader = () => {
    if (!root.classList.contains('loading')) return;
    root.classList.remove('loading');
    if (!loader) return;
    loader.classList.add('is-done');
    loader.setAttribute('aria-hidden', 'true');
    setTimeout(() => loader.remove(), 1200);
  };
  setTimeout(liftLoader, 25000);   // whatever happens, never keep anyone waiting longer than this

  const assetUrls = () => {
    const urls = new Set();
    const add = (u, base) => { if (u && !/^(data:|#|%23)/i.test(u)) urls.add(new URL(u, base).href); };   // not inline art or SVG ids
    const walk = (rules, base) => {
      for (const r of rules) {
        if (r.style && !(window.CSSFontFaceRule && r instanceof CSSFontFaceRule)) {   // fonts are loaded below
          for (const m of r.style.cssText.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^'")\s]+))\s*\)/g)) add(m[1] || m[2] || m[3], base);
        }
        if (r.cssRules && r.cssRules.length) walk(r.cssRules, base);   // @media, @supports
      }
    };
    for (const s of document.styleSheets) {
      try { walk(s.cssRules, s.href || location.href); } catch (e) { /* not ours */ }
    }
    $$('img').forEach(i => add(i.getAttribute('src'), location.href));
    return [...urls];
  };
  const loadImg = src => new Promise(done => {
    const im = new Image();
    im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(done);
    im.onerror = done;
    im.src = src;
  });
  const FONTS = [['500 1em "Cormorant Garamond"'], ['italic 500 1em "Cormorant Garamond"'], ['400 1em Jost'], ['500 1em Jost'], ['400 1em "Noto Serif Gujarati"', 'શુભ વિવાહ']];
  const loadFont = ([font, text]) => (document.fonts ? document.fonts.load(font, text).catch(() => {}) : Promise.resolve());

  try {
    const bar = $('#loaderBar'), tip = $('#loaderTip'), pct = $('#loaderPct');
    const jobs = [...assetUrls().map(loadImg), ...FONTS.map(loadFont), lookUp()];
    let done = 0, shown = 0, finished = false;
    jobs.forEach(p => p.then(() => { done++; }));
    const quick = new Promise(r => setTimeout(r, moving() ? 1100 : 300));     // long enough to read, never a flash
    const cap = new Promise(r => setTimeout(r, 20000));                        // a slow phone still gets in
    Promise.all([Promise.race([Promise.all(jobs), cap]), quick]).then(() => { finished = true; });

    const paint = () => {
      bar.style.strokeDashoffset = r2(100 - shown * 100);
      tip.setAttribute('transform', `rotate(${r2(shown * 360)} 60 60)`);
      pct.textContent = Math.round(shown * 100) + '%';
    };
    const step = () => {
      const goal = finished ? 1 : (done / jobs.length) * .94;
      shown += (goal - shown) * (finished ? .16 : .07);
      if (finished && shown > .997) {
        shown = 1; paint();
        loader.classList.add('is-full');
        setTimeout(liftLoader, moving() ? 420 : 0);
        return;
      }
      paint();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  } catch (err) {
    console.error(err);
    lookUp().then(liftLoader);
  }

  /* ---------- venue links, map chips and hashtag from config ---------- */
  safe(() => {
    $$('[data-venue-card]').forEach(c => {
      const v = CFG.venues[c.dataset.venueCard];
      if (!v) return;
      const map = $('[data-map]', c), dir = $('[data-dir]', c), addr = $('.vcard__addr', c);
      if (v.map) map.href = v.map; else map.hidden = true;
      if (v.dir) dir.href = v.dir; else dir.hidden = true;
      if (v.address && addr) addr.textContent = v.address;
    });
    $$('[data-map-for]').forEach(a => {
      const v = CFG.venues[a.dataset.mapFor];
      if (v && v.map) a.href = v.map; else a.hidden = true;
    });
    $$('[data-hashtag]').forEach(t => { if (CFG.hashtag) t.textContent = CFG.hashtag; else t.hidden = true; });
  });

  /* ---------- gold dust drifting in the hero ---------- */
  safe(() => {
    const dust = $('#dust'), rs = seeded(1415);
    for (let i = 0; i < 18; i++) {
      const el = document.createElement('i');
      el.style.cssText = `left:${r2(rs() * 100)}%;top:${r2(25 + rs() * 70)}%;--s:${r2(2 + rs() * 3.5)}px;--t:${r2(7 + rs() * 7)}s;--dl:${r2(-rs() * 12)}s;--dx:${r2(-30 + rs() * 60)}px`;
      dust.appendChild(el);
    }
  });

  /* ---------- burst of gold flakes and marigold petals when the seal cracks ---------- */
  const cv = $('#burst'), ctx = cv.getContext('2d');
  const bits = [];
  const COLORS = ['#f7e2a6', '#e2bc68', '#fff3c8', '#c99742', '#f39a1c', '#ffbf3d', '#eb9aac', '#f6c3cd'];
  let W = 0, H = 0, braf = 0, blast = 0;

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawBit(p) {
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(Math.cos(p.tl), 1);
    ctx.globalAlpha = clamp(p.life / 700, 0, 1); ctx.fillStyle = p.c;
    ctx.beginPath();
    if (p.petal) {
      const s = p.s;
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * .95, -s * .45, s * .7, s * .75, 0, s);
      ctx.bezierCurveTo(-s * .7, s * .75, -s * .95, -s * .45, 0, -s);
    } else {
      ctx.rect(-p.s / 2, -p.s / 2, p.s, p.s * .6);
    }
    ctx.fill();
    ctx.restore();
  }

  function burstFrame(t) {
    braf = 0;
    const dt = blast ? Math.min(50, t - blast) : 16.7, k = dt / 16.7;
    blast = t;
    ctx.clearRect(0, 0, W, H);
    for (let i = bits.length - 1; i >= 0; i--) {
      const p = bits[i];
      p.vy = Math.min(p.vy + (p.petal ? .1 : .16) * k, p.petal ? 1.6 : 3); p.vx *= Math.pow(.985, k);
      p.x += p.vx * k + Math.sin(p.ph + p.life * .004) * (p.petal ? .5 : .15) * k; p.y += p.vy * k;
      p.rot += p.vr * k; p.tl += p.vt * k; p.life -= dt;
      if (p.life <= 0 || p.y > H + 20) bits.splice(i, 1); else drawBit(p);
    }
    if (bits.length) braf = requestAnimationFrame(burstFrame);
    else { ctx.clearRect(0, 0, W, H); blast = 0; }
  }

  function burst(x, y) {
    if (!moving()) return;
    const m = Math.random, n = innerWidth < 700 ? 60 : 90;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (m() - .5) * Math.PI * 1.5, v = 3 + m() * 9, petal = m() < .4;
      bits.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: petal ? 5 + m() * 5 : 3 + m() * 4, petal,
        rot: m() * 6.28, vr: (m() - .5) * .3, tl: m() * 6.28, vt: .05 + m() * .12, ph: m() * 6.28,
        c: COLORS[(m() * COLORS.length) | 0], life: 1800 + m() * 1500
      });
    }
    if (!braf) { blast = 0; braf = requestAnimationFrame(burstFrame); }
  }

  safe(() => {
    fit();
    let timer = 0;
    addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(fit, 200); });
  });

  /* ---------- tilt: the phone's gyroscope, a finger on the card, the mouse, or a slow idle sway ---------- */
  const T = { x: 0, y: 0, gx: 0, gy: 0, gyroAt: 0, px: null, py: null, dx: null, dy: null, raf: 0, t0: performance.now(), heroOn: true };
  const sheens = $$('.sheen', card), glares = $$('.glare', card);
  const tiltLive = () => T.heroOn && !document.hidden && moving();

  function paintTilt() {
    rig.style.transform = `rotateX(${r2(T.x)}deg) rotateY(${r2(T.y)}deg)`;
    const sx = r2(T.y * 1.5), sy = r2(-T.x * 1.5);
    sheens.forEach(s => { s.style.transform = `translate3d(${sx}%, ${sy}%, 0)`; });
    glares.forEach(g => { g.style.transform = `translate3d(${r2(-T.y * 2)}%, ${r2(T.x * 2)}%, 0)`; });
    shadow.style.transform = `translateX(${r2(-T.y * 1.6)}px) scaleX(${r2(1 - Math.abs(T.y) / 80)})`;
  }

  function tiltFrame(now) {
    T.raf = 0;
    const t = (now - T.t0) / 1000, open = !sealed();
    const ix = Math.sin(t * .8) * 2.6, iy = Math.sin(t * .55 + 1.3) * (open ? 6 : 4);
    let tx = ix, ty = iy;
    if (T.dx !== null) { tx = T.dx; ty = T.dy; }
    else if (now - T.gyroAt < 1500) { tx = T.gx + ix * .25; ty = T.gy + iy * .25; }   // phones go quiet when held very still
    else if (T.px !== null) { tx = T.px; ty = T.py; }
    if (!open) { tx *= .6; ty *= .6; }
    T.x += (tx - T.x) * .085; T.y += (ty - T.y) * .085;
    paintTilt();
    if (tiltLive()) T.raf = requestAnimationFrame(tiltFrame);
  }

  function wakeTilt() {
    if (T.raf) return;
    if (tiltLive()) { T.raf = requestAnimationFrame(tiltFrame); return; }
    T.x = T.y = 0;
    paintTilt();
  }

  safe(() => {
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => { T.heroOn = e.isIntersecting; wakeTilt(); }, { threshold: 0.02 }).observe(hero);
    }
    document.addEventListener('visibilitychange', wakeTilt);

    // mouse: the card leans towards the pointer
    hero.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = scene.getBoundingClientRect();
      T.px = clamp(-(e.clientY - (r.top + r.height / 2)) / r.height * 16, -12, 12);
      T.py = clamp((e.clientX - (r.left + r.width / 2)) / r.width * 26, -20, 20);
    });
    hero.addEventListener('pointerleave', () => { T.px = T.py = null; });
    wakeTilt();
  });

  // gyroscope (Android fires it straight away; an iPhone must ask first, from a tap: the one that opens the envelope)
  const tiltBtn = $('#tiltBtn');
  const askFirst = typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';
  let gyroSeen = false, askTilt = () => {}, offerTilt = () => {};
  safe(() => {
    let base = null, last = 0;
    const onTurn = e => {
      if (e.beta == null || e.gamma == null) return;
      let b = e.beta, g = e.gamma;
      const ang = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
      if (ang === 90) { const t = b; b = -g; g = t; } else if (ang === 270 || ang === -90) { const t = b; b = g; g = -t; }
      const now = performance.now(), k = base ? 1 - Math.exp(-Math.min(now - last, 250) / 6000) : 1;
      last = now;
      if (!base) base = { b, g };
      base.b += (b - base.b) * k; base.g += (g - base.g) * k;   // slowly (over a few seconds) forget the way the phone is held
      T.gx = clamp(-(b - base.b) * .8, -16, 16);
      T.gy = clamp((g - base.g) * 1.05, -24, 24);
      T.gyroAt = now;
      if (!gyroSeen) {
        gyroSeen = true;
        tiltBtn.hidden = false;
        tiltBtn.disabled = true;
        $('span', tiltBtn).textContent = 'Tilt your phone';
      }
      wakeTilt();
    };
    const listen = () => addEventListener('deviceorientation', onTurn);
    if (!askFirst) { if ('DeviceOrientationEvent' in window) listen(); return; }
    let asked = false;
    // a button under the card, for when there was no tap to ask from (opened already, or animations were off)
    offerTilt = () => {
      if (asked || gyroSeen || sealed() || !moving()) return;
      tiltBtn.hidden = false;
      $('span', tiltBtn).textContent = 'Tap to tilt with your phone';
    };
    askTilt = () => {
      if (asked) return;
      asked = true;
      DeviceOrientationEvent.requestPermission().then(s => {
        if (s === 'granted') listen(); else tiltBtn.hidden = true;
      }, () => { asked = false; offerTilt(); });
    };
    tiltBtn.addEventListener('click', askTilt);
    offerTilt();
  });

  // a finger on the card leans it (sideways only, so the page still scrolls)
  let dragged = false;
  safe(() => {
    let d = null;
    turnBtn.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      d = { x0: e.clientX, y0: e.clientY, id: e.pointerId };
      dragged = false;
    });
    turnBtn.addEventListener('pointermove', e => {
      if (!d || e.pointerId !== d.id) return;
      const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
      if (!dragged && Math.hypot(dx, dy) > 8) dragged = true;
      T.dy = clamp(dx * .22, -26, 26);
      T.dx = clamp(-dy * .15, -14, 14);
      wakeTilt();
    });
    const end = e => {
      if (!d || e.pointerId !== d.id) return;
      d = null; T.dx = T.dy = null;
    };
    turnBtn.addEventListener('pointerup', end);
    turnBtn.addEventListener('pointercancel', end);
  });

  /* ---------- fade-ins as sections scroll into view ---------- */
  let revealed = false;
  function startReveal() {
    if (revealed) return;
    revealed = true;
    const items = $$('.rv');
    if (!('IntersectionObserver' in window)) { items.forEach(n => n.classList.add('in')); return; }
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        io.unobserve(e.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    items.forEach(n => io.observe(n));
  }

  /* ---------- the envelope: flip it, crack the seal, lift the flap, draw out the card ---------- */
  let opened = !sealed();
  const timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const settle = () => requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.remove('instant')));
  let afterOpen = () => {};

  let byKey = false;   // opened from the keyboard, so keep focus on the card afterwards
  function finish() {
    hero.classList.add('s1', 's2', 's3', 's4', 's5');
    root.classList.remove('sealed');
    turnBtn.tabIndex = 0;
    startReveal();
    afterOpen();
    offerTilt();
    if (byKey) turnBtn.focus({ preventScroll: true });
  }

  function openEnvelope(e) {
    if (opened) return;
    opened = true;
    byKey = !!e && e.detail === 0;
    if (moving()) askTilt();   // an iPhone shows its motion prompt now, while the envelope opens
    if (!moving()) { hero.classList.add('instant'); finish(); settle(); return; }
    hero.classList.add('s1');
    later(() => {
      hero.classList.add('s2');
      const r = $('#seal').getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height / 2);
      try { if (navigator.vibrate) navigator.vibrate(16); } catch (e) { /* not supported */ }
    }, 1000);
    later(() => hero.classList.add('s3'), 1300);
    later(() => hero.classList.add('s4'), 2050);
    later(() => hero.classList.add('s5'), 3000);
    later(finish, 3800);
  }

  safe(() => {
    if (opened) { startReveal(); turnBtn.tabIndex = 0; }
    openBtn.addEventListener('click', openEnvelope);
    $('#openScene').addEventListener('click', openEnvelope);

    $('#resealBtn').addEventListener('click', () => {
      timers.forEach(clearTimeout);
      timers.length = 0;
      hero.classList.add('instant');
      card.classList.remove('is-turned');
      hero.classList.remove('s1', 's2', 's3', 's4', 's5');
      root.classList.add('sealed');
      opened = false;
      turnBtn.tabIndex = -1;
      scrollTo({ top: 0, behavior: 'instant' });
      settle();
      openBtn.focus({ preventScroll: true });
    });
  });

  /* ---------- turn the card over ---------- */
  safe(() => {
    const hint = $('#turnHint span');
    turnBtn.addEventListener('click', () => {
      if (dragged) { dragged = false; return; }
      const on = card.classList.toggle('is-turned');
      turnBtn.setAttribute('aria-pressed', String(on));
      turnBtn.setAttribute('aria-label', on ? 'Turn the card back to the front' : 'Turn the card over');
      hint.textContent = on ? 'Tap again for the front' : 'Tap the card to turn it over';
    });
  });

  /* ---------- flip clock to the muhurat ---------- */
  safe(() => {
    const target = Date.parse(CFG.muhurat);
    if (isNaN(target)) return;
    const box = $('#cd'), done = $('#cdDone'), sub = $('#countdown .sub');
    const pad = (n, u) => String(n).padStart(u === 'd' && n > 99 ? 3 : 2, '0');
    const split = t => ({ d: Math.floor(t / 86400), h: Math.floor(t % 86400 / 3600), m: Math.floor(t % 3600 / 60), s: t % 60 });
    const said = document.createElement('span');
    said.className = 'sr-only';
    box.appendChild(said);

    const units = $$('.flip', box).map(el => {
      const tile = document.createElement('div');
      tile.className = 'flip__tile';
      tile.setAttribute('aria-hidden', 'true');
      tile.innerHTML = '<span class="flip__half flip__top"><b></b></span><span class="flip__half flip__bot"><b></b></span>' +
        '<span class="flip__leaf"><span class="flip__half flip__top"><b></b></span><span class="flip__half flip__bot"><b></b></span></span>';
      $('b', el).replaceWith(tile);
      $('span', el).setAttribute('aria-hidden', 'true');
      const [top, bot, lf, lb] = $$('b', tile);
      return { el, u: el.dataset.u, top, bot, lf, lb, val: null, timer: 0 };
    });

    const set = (x, v) => {
      if (x.val === v) return;
      const old = x.val;
      x.val = v;
      if (old === null || !moving() || document.hidden) { x.top.textContent = x.bot.textContent = v; return; }
      x.lf.textContent = old; x.lb.textContent = v; x.top.textContent = v;   // the lower half keeps the old number until the leaf lands
      x.el.classList.remove('is-flipping'); void x.el.offsetWidth; x.el.classList.add('is-flipping');
      clearTimeout(x.timer);
      x.timer = setTimeout(() => { x.bot.textContent = x.val; x.el.classList.remove('is-flipping'); }, 640);
    };

    let lastSaid = '';
    const tick = () => {
      const t = Math.floor((target - Date.now()) / 1000);
      if (t <= 0) { box.hidden = true; done.hidden = false; if (sub) sub.hidden = true; return false; }
      const p = split(t);
      units.forEach(x => set(x, pad(p[x.u], x.u)));
      const words = `${p.d} days, ${p.h} hours and ${p.m} minutes to go`;
      if (words !== lastSaid) { lastSaid = words; said.textContent = words; }
      return true;
    };
    if (!tick()) return;
    const id = setInterval(() => { if (!document.hidden && !tick()) clearInterval(id); }, 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  });

  /* ---------- "next up" / "happening now" / "done" on each function ---------- */
  const events = $$('.ev[data-start]').map(li => {
    const s = Date.parse(li.dataset.start);
    return { li, id: li.dataset.id, s, e: s + (parseInt(li.dataset.mins, 10) || 120) * 60000 };
  });
  safe(() => {
    const first = Math.min(...events.map(x => x.s));
    const update = () => {
      const now = Date.now();
      let next = null;
      events.forEach(ev => {
        const live = now >= ev.s && now < ev.e, over = now >= ev.e;
        ev.li.classList.toggle('is-live', live);
        ev.li.classList.toggle('is-done', over);
        ev.li.classList.remove('is-next');
        if (!live && !over && !next) next = ev;
      });
      if (next && now >= first - 36 * 36e5) next.li.classList.add('is-next');
      events.forEach(ev => {
        const c = ev.li.classList;
        $('[data-status]', ev.li).textContent = c.contains('is-live') ? 'Happening now' : c.contains('is-done') ? 'Done' : c.contains('is-next') ? 'Next up' : '';
      });
    };
    update();
    setInterval(update, 30000);
  });

  /* ---------- the deck: fling the top card any way (left, right, up, down) to deal the next one.
     It stops at the last card, which stays put so the page scrolls on past it. ---------- */
  safe(() => {
    const deck = $('#deck'), items = $$('.ev', deck), count = $('#deckNow'), section = $('#events');
    const days = $$('.days__btn'), prev = $('[data-go="-1"]'), next = $('[data-go="1"]'), n = items.length;
    if (!n) return;
    $('#deckAll').textContent = n;
    const named = document.createElement('span');
    named.className = 'sr-only';
    count.parentNode.appendChild(named);

    // start on whatever is happening now or next
    let cur = 0;
    if (cur < 0) cur = items.findIndex(li => li.classList.contains('is-next'));
    if (cur < 0) cur = items.every(li => li.classList.contains('is-done')) ? n - 1 : 0;
    const atEnd = () => cur === n - 1;

    const pos = { x: 0, y: 0 };    // where the finger has dragged the top card
    const flying = new Map();      // cards on their way off screen → { tf: their transform }
    const thrown = new Map();      // cards already dealt → the way they went, so they come back from there
    const far = () => Math.max(innerWidth, innerHeight) * 1.1;
    const away = u => {
      const x = u.x * far(), y = u.y * far();
      return `translate3d(${r2(x)}px, ${r2(y)}px, 0) rotate(${r2(x * .03)}deg) rotateX(${r2(-y * .03)}deg) rotateY(${r2(x * .03)}deg)`;
    };

    const place = () => {
      const pull = Math.min(1, Math.hypot(pos.x, pos.y) / 180);
      items.forEach((li, i) => {
        const d = i - cur;   // 0 is on top, the rest wait underneath; below 0 have been dealt
        let tf, op = 1, z = 50 - d;
        if (flying.has(li)) { tf = flying.get(li).tf; op = 0; z = 80; }
        else if (d < 0) { tf = 'translate3d(0, 0, -120px) scale(.9)'; op = 0; z = 0; }
        else if (d === 0) {
          tf = `translate3d(${r2(pos.x)}px, ${r2(pos.y)}px, 0) rotate(${r2(pos.x * .05)}deg) rotateX(${r2(-pos.y * .06)}deg) rotateY(${r2(pos.x * .05)}deg)`;
        } else {
          const k = Math.min(d, 3) - (d === 1 ? pull : 0);   // the next card rises as the top one is pulled away
          tf = `translate3d(0, ${r2(k * 15)}px, ${r2(-k * 56)}px) rotate(${r2((d % 2 ? 1 : -1) * k * 1.7)}deg)`;
          op = d > 3 ? 0 : 1;
        }
        li.style.transform = tf;
        li.style.opacity = op;
        li.style.zIndex = String(z);
        li.classList.toggle('is-gone', d < 0 && !flying.has(li));
        const here = d === 0 && !flying.has(li);
        li.toggleAttribute('inert', !here);
        li.setAttribute('aria-hidden', here ? 'false' : 'true');
      });
      deck.classList.toggle('is-end', atEnd());
    };
    const paint = () => {
      count.textContent = cur + 1;
      named.textContent = ', ' + $('.ev__title', items[cur]).textContent;
      const day = items[cur].dataset.day;
      days.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.day === day)));
      prev.setAttribute('aria-disabled', String(cur === 0));
      next.setAttribute('aria-disabled', String(atEnd()));
      section.classList.toggle('at-end', atEnd());
    };

    // send a card off the screen in the direction (dx, dy)
    const deal = (li, dx, dy) => {
      const len = Math.hypot(dx, dy) || 1, u = { x: dx / len, y: dy / len }, f = { tf: away(u) };
      thrown.set(li, u);
      flying.set(li, f);
      setTimeout(() => { if (flying.get(li) === f) { flying.delete(li); place(); } }, 650);
    };
    // put a dealt card back where it went, ready to fly in again
    const recall = li => {
      flying.delete(li);
      li.classList.add('is-drag');
      li.classList.remove('is-gone');
      li.style.transform = away(thrown.get(li) || { x: -1, y: 0 });
      li.style.opacity = '0';
      li.style.zIndex = '80';
      void li.offsetWidth;
      li.classList.remove('is-drag');
    };
    const fling = (dx, dy) => {
      if (atEnd()) return;
      deal(items[cur], dx, dy);
      cur++;
      pos.x = pos.y = 0;
      place(); paint();
    };
    const back = () => {
      if (!cur) return;
      recall(items[--cur]);
      place(); paint();
    };
    const jump = to => {
      if (to < 0 || to === cur) return;
      for (let i = cur; i < to; i++) deal(items[i], -1, -.12);
      for (let i = to; i < cur; i++) recall(items[i]);
      cur = to;
      pos.x = pos.y = 0;
      place(); paint();
    };
    place(); paint();

    $$('[data-go]').forEach(b => b.addEventListener('click', () => { if (b.dataset.go === '1') fling(-1, -.12); else back(); }));
    days.forEach(b => b.addEventListener('click', () => jump(items.findIndex(li => li.dataset.day === b.dataset.day))));
    section.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { fling(-1, -.12); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { back(); e.preventDefault(); }
    });

    let drag = null;
    deck.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('a, button') || !items[cur].contains(e.target)) return;
      drag = { x0: e.clientX, y0: e.clientY, id: e.pointerId, on: false, t0: performance.now() };
    });
    deck.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
      if (!drag.on) {
        if (Math.hypot(dx, dy) < 8) return;
        drag.on = true;
        items.forEach(li => li.classList.add('is-drag'));
        try { deck.setPointerCapture(e.pointerId); } catch (err) { /* already released */ }
      }
      if (atEnd()) { pos.x = dx * .25; pos.y = 0; }   // the last card only gives a little, then springs back
      else { pos.x = dx; pos.y = dy; }
      place();
    });
    const end = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const { on, t0 } = drag, dist = Math.hypot(pos.x, pos.y);
      drag = null;
      items.forEach(li => li.classList.remove('is-drag'));
      if (!on) return;
      const fast = dist / Math.max(1, performance.now() - t0) > .45;
      if (!atEnd() && (dist > 90 || (dist > 28 && fast))) fling(pos.x, pos.y);
      else { pos.x = pos.y = 0; place(); }
    };
    deck.addEventListener('pointerup', end);
    deck.addEventListener('pointercancel', end);
  });

  /* ---------- add to calendar ---------- */
  safe(() => {
    const dlg = $('#calDlg'), gBtn = $('#calGoogle'), iBtn = $('#calIcs'), iLabel = $('#calIcsLabel'), name = $('#calName');
    const enc = encodeURIComponent;
    const utc = ms => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
    const when = ms => new Date(ms).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).replace(/\b[ap]m\b/, m => m.toUpperCase());
    const day = ms => new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
    const slug = CFG.couple.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'invitation';
    const prod = CFG.couple.replace(/&/g, 'and').replace(/[^\w ]/g, '').trim() || 'Wedding';

    const info = events.map(ev => {
      const v = CFG.venues[ev.li.dataset.venue] || {};
      return {
        id: ev.id, s: ev.s, e: ev.e,
        title: `${CFG.couple}: ${ev.li.dataset.title}`,
        short: ev.li.dataset.title,
        loc: [v.name, v.address].filter(Boolean).join(', '),
        note: `${CFG.couple}'s wedding celebrations. All times are IST.` + (CFG.siteUrl ? `\n${CFG.siteUrl}` : '')
      };
    });

    const esc = s => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
    const enc8 = new TextEncoder();
    const fold = line => {   // RFC 5545: lines are at most 75 octets, continuations start with a space
      if (enc8.encode(line).length <= 75) return line;
      let out = '', cur = '', bytes = 0;
      for (const ch of line) {
        const b = enc8.encode(ch).length;
        if (bytes + b > 75) { out += cur + '\r\n '; cur = ''; bytes = 1; }
        cur += ch; bytes += b;
      }
      return out + cur;
    };
    const ics = list => {
      const stamp = utc(Date.now()), L = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${prod}//Wedding invitation//EN`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
      list.forEach(e => L.push(
        'BEGIN:VEVENT', `UID:${e.id}-${utc(e.s)}@invite.local`, 'DTSTAMP:' + stamp, 'DTSTART:' + utc(e.s), 'DTEND:' + utc(e.e),
        'SUMMARY:' + esc(e.title), 'LOCATION:' + esc(e.loc), 'DESCRIPTION:' + esc(e.note),
        'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(e.short + ' starts in an hour'), 'END:VALARM', 'END:VEVENT'));
      L.push('END:VCALENDAR');
      return L.map(fold).join('\r\n') + '\r\n';
    };
    const google = e => 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + enc(e.title) +
      '&dates=' + utc(e.s) + '/' + utc(e.e) + '&details=' + enc(e.note) + '&location=' + enc(e.loc) + '&ctz=Asia%2FKolkata';

    let current = [], file = 'invitation';
    const open = id => {
      const all = id === 'all';
      current = all ? info : info.filter(x => x.id === id);
      if (!current.length) return;
      file = slug + '-' + (all ? 'all-dates' : id);
      name.textContent = all
        ? `All ${current.length} functions · ${day(current[0].s)} – ${day(current[current.length - 1].s)}`
        : `${current[0].short} · ${when(current[0].s)}`;
      gBtn.hidden = all;
      if (!all) gBtn.href = google(current[0]);
      iLabel.textContent = all ? 'Add every date (.ics file)' : 'Apple / Outlook (.ics file)';
      if (typeof dlg.showModal === 'function') dlg.showModal();
      else if (!all) window.open(google(current[0]), '_blank');
    };

    iBtn.addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob([ics(current)], { type: 'text/calendar;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url; a.download = file + '.ics';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setTimeout(() => dlg.close(), 250);
    });
    gBtn.addEventListener('click', () => setTimeout(() => dlg.close(), 250));
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-cal]');
      if (b) open(b.dataset.cal);
    });
  });

  /* ---------- RSVP over WhatsApp ---------- */
  safe(() => {
    const digits = String(CFG.whatsapp || '').replace(/\D/g, '');
    if (!digits) return;
    const phone = digits.length === 10 ? CFG.countryCode + digits : digits;
    $('#rsvp').hidden = false;
    $('#fab').hidden = false;
    $('#navRsvp').hidden = false;

    const form = $('#rsvpForm'), who = $('#rsvpName'), count = $('#ppl'), note = $('#rsvpStatus');
    let people = 1;
    if (guest) who.value = guest;

    const say = (text, href) => {
      note.textContent = text;
      if (!href) return;
      const a = document.createElement('a');
      a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'tap here';
      note.append(' If nothing happened, ', a, '.');
    };

    form.addEventListener('click', e => {
      const b = e.target.closest('[data-step]');
      if (!b) return;
      people = clamp(people + parseInt(b.dataset.step, 10), 1, 12);
      count.textContent = people;
    });

    const send = reply => {
      const me = who.value.replace(/\s+/g, ' ').trim();
      const picks = $$('input[name="fn"]:checked', form).map(i => i.value);
      const lines = [`Hi ${CFG.couple}! 🙏`];
      if (reply === 'yes') {
        if (!picks.length) { say('Please tick at least one function you will be at.'); return; }
        lines.push((me ? `This is ${me}. ` : '') + "We'd love to be there! 🎉", '', "I'll be joining for:", ...picks.map(p => '• ' + p), '', 'People coming: ' + people);
      } else {
        lines.push((me ? `This is ${me}. ` : '') + "I'm so sorry, I can't make it, but I'll be thinking of you both. 💛 Many congratulations!");
      }
      const url = `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
      say('Opening WhatsApp with your reply…', url);
      const w = window.open(url, '_blank');
      if (w) w.opener = null; else location.href = url;
    };

    form.addEventListener('submit', e => { e.preventDefault(); send('yes'); });
    $('[data-reply="no"]', form).addEventListener('click', () => send('no'));
  });

  /* ---------- round buttons (top right): animations toggle and music ---------- */
  const layoutTools = () => {   // the top bar leaves room for however many buttons are showing
    const n = $$('.tool', $('#tools')).filter(b => !b.hidden).length;
    root.style.setProperty('--tools-w', (n ? n * 36 + (n - 1) * 8 : 0) + 'px');
  };

  safe(() => {
    const fx = $('#fxBtn');
    const paint = () => {
      const on = fxOn();
      fx.setAttribute('aria-pressed', on);
      fx.setAttribute('aria-label', on ? 'Pause animations' : 'Play animations');
      fx.hidden = reduce.matches;
      layoutTools();
    };
    paint();
    fx.addEventListener('click', () => {
      root.classList.toggle('fx-off');
      store.set('invite.fx', fxOn() ? 'on' : 'off');
      if (!fxOn()) bits.length = 0;
      paint(); wakeTilt(); afterOpen(); offerTilt();
    });
    reduce.addEventListener('change', () => {
      if (reduce.matches) { root.classList.add('fx-off'); bits.length = 0; }
      paint(); wakeTilt();
    });
  });

  safe(() => {
    if (!CFG.music) return;
    const btn = $('#musicBtn');
    let audio = null;
    const paint = on => {
      btn.setAttribute('aria-pressed', on);
      btn.setAttribute('aria-label', on ? 'Pause music' : 'Play music');
    };
    btn.hidden = false;
    layoutTools();
    btn.addEventListener('click', () => {
      if (!audio) { audio = new Audio(CFG.music); audio.loop = true; }
      if (audio.paused) audio.play().then(() => paint(true), () => paint(false));
      else { audio.pause(); paint(false); }
    });
  });

  /* ---------- scrolling: top bar, section underline, venue cards rising, RSVP shortcut ---------- */
  safe(() => {
    const bar = $('#bar'), fab = $('#fab'), rsvp = $('#rsvp'), vcards = $$('.vcard'),
      links = $$('.bar__nav a').map(a => ({ a, sec: $(a.getAttribute('href')) })).filter(x => x.sec);
    let atRsvp = false, ticking = false;

    const update = () => {
      ticking = false;
      if (sealed()) return;
      const y = scrollY, vh = innerHeight;
      bar.classList.toggle('is-on', y > hero.offsetHeight * .72);
      links.forEach(({ a, sec }) => {
        const r = sec.getBoundingClientRect();
        a.classList.toggle('is-here', !sec.hidden && r.top < vh * .4 && r.bottom > vh * .4);
      });
      // venue cards stand up as they come into view
      vcards.forEach(c => {
        const t = moving() ? clamp((vh - c.getBoundingClientRect().top) / (vh * .55), 0, 1) : 1;
        c.style.setProperty('--t', t.toFixed(3));
      });
      if (!fab.hidden) {
        const away = atRsvp || y < vh * .8;
        fab.classList.toggle('is-away', away);
        fab.toggleAttribute('inert', away);
      }
    };
    const queue = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => { atRsvp = e.isIntersecting; queue(); }).observe(rsvp);
    }
    afterOpen = queue;
    update();
  });
})();
